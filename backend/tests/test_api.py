"""End-to-end API tests for AquaAlert backend."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.db import SessionLocal
from app.models import ReportPhoto


def test_report_photo_persists_and_is_deleted_with_report():
    data = {"street_id": "ST-03", "reported_depth_cm": 12, "description": "Test"}
    with TestClient(app) as client:
        response = client.post(
            "/api/reports", data=data, files={"photo": ("photo.jpg", b"evidence", "image/jpeg")}
        )
        assert response.status_code == 200
        report_id = response.json()["report"]["id"]
        with SessionLocal() as db:
            assert db.get(ReportPhoto, report_id).content == b"evidence"
        assert client.delete(f"/api/reports/{report_id}").status_code == 200
        with SessionLocal() as db:
            assert db.get(ReportPhoto, report_id) is None
        oversized = ("large.jpg", bytes(3 * 1024 * 1024 + 1), "image/jpeg")
        assert client.post("/api/reports", data=data, files={"photo": oversized}).status_code == 413


def test_storm_escalation_changes_street_severity():
    with TestClient(app) as client:
        low_rain = client.get("/api/network?rainfall_mm_hr=5&high_tide=false").json()
        heavy_rain = client.get("/api/network?rainfall_mm_hr=85&high_tide=true").json()

        assert len(low_rain["streets"]) == 24
        assert heavy_rain["summary"]["Severe"] > low_rain["summary"]["Severe"]

        apmc = next(s for s in heavy_rain["streets"] if s["id"] == "ST-01")
        assert apmc["severity"] == "Severe"
        assert "elevation" in apmc["reason"].lower()
        assert "drain" in apmc["reason"].lower()


def test_citizen_report_verification_and_alert():
    with TestClient(app) as client:
        # Verified report during heavy storm on low-lying street with sensor
        res = client.post(
            "/api/reports",
            data={
                "street_id": "ST-03",
                "reported_depth_cm": 55,
                "description": "Knee-deep water near Mini Seashore Palm Beach stretch",
                "reporter_name": "Priya S.",
                "rainfall_mm_hr": 65,
                "high_tide": "true",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["report"]["verification_status"] == "verified"
        assert body["report"]["confidence_score"] >= 0.55
        assert body["alert_triggered"] is not None
        assert body["alert_triggered"]["severity"] == "Severe"

        # Dry-weather anomalous report on high-elevation street should be flagged
        dry_res = client.post(
            "/api/reports",
            data={
                "street_id": "ST-24",
                "reported_depth_cm": 90,
                "description": "Claiming deep flood on elevated highway link",
                "reporter_name": "Test",
                "rainfall_mm_hr": 0,
                "high_tide": "false",
            },
        )
        assert dry_res.status_code == 200
        assert dry_res.json()["report"]["verification_status"] == "flagged"


def test_flood_safe_routing_avoids_flooded_streets():
    with TestClient(app) as client:
        res = client.get(
            "/api/route?origin=N_VASHI_STN&destination=N_APMC_E&rainfall_mm_hr=80&high_tide=true"
        )
        assert res.status_code == 200
        data = res.json()
        assert len(data["normal_route"]["coordinates"]) >= 2
        assert len(data["safe_route"]["coordinates"]) >= 2
        # Safe route should have equal or fewer flooded segments than normal route
        assert len(data["safe_route"]["flooded_segments"]) <= len(
            data["normal_route"]["flooded_segments"]
        )


def test_authority_recommendations_and_dispatch():
    with TestClient(app) as client:
        rec = client.get("/api/authority/recommendations?rainfall_mm_hr=75&high_tide=true").json()
        assert rec["at_risk_count"] > 0
        assert len(rec["recommendations"]) > 0
        first_rec = rec["recommendations"][0]
        unit_id = first_rec["suggested_unit"]["id"]

        disp = client.post(
            "/api/authority/dispatch",
            json={"unit_id": unit_id, "street_id": first_rec["street_id"], "action": "dispatch"},
        )
        assert disp.status_code == 200
        assert disp.json()["status"] == "dispatched"

        recall = client.post(
            "/api/authority/dispatch",
            json={"unit_id": unit_id, "action": "recall"},
        )
        assert recall.status_code == 200
        assert recall.json()["status"] == "standby"


def test_dry_weather_zero_depth_and_crud_endpoints():
    with TestClient(app) as client:
        # 0 mm/hr rain + no high tide should keep streets dry (Low/Medium, 0 cm on un-reported streets)
        dry = client.get("/api/network?rainfall_mm_hr=0&high_tide=false&sync_alerts=true").json()
        assert dry["summary"]["Severe"] == 0
        assert dry["summary"]["High"] == 0
        s9 = next(s for s in dry["streets"] if s["id"] == "ST-17")
        assert s9["predicted_depth_cm"] == 0.0

        # Street CRUD: update drain load & verify
        patch_st = client.patch("/api/streets/ST-05", json={"baseline_drain_load_pct": 25.0})
        assert patch_st.status_code == 200
        assert patch_st.json()["baseline_drain_load_pct"] == 25.0

        # Alert CRUD: create, update, delete
        alt = client.post(
            "/api/alerts",
            json={
                "sector": "Sector 17",
                "severity": "High",
                "title": "Manual Test Alert",
                "message": "Testing alert CRUD",
            },
        )
        assert alt.status_code == 200
        alt_id = alt.json()["id"]
        assert client.patch(f"/api/alerts/{alt_id}", json={"active": False}).status_code == 200
        assert client.delete(f"/api/alerts/{alt_id}").status_code == 200


def test_digital_twin_pump_failure_and_uncertainty():
    with TestClient(app) as client:
        base = client.get("/api/network?rainfall_mm_hr=30&high_tide=false").json()
        stressed = client.get(
            "/api/network?rainfall_mm_hr=30&high_tide=false&pump_failure=true&blocked_drains=true"
        ).json()

        pbm_base = next(s for s in base["streets"] if s["id"] == "ST-04")
        pbm_stress = next(s for s in stressed["streets"] if s["id"] == "ST-04")
        assert pbm_stress["risk_score"] > pbm_base["risk_score"]
        assert "uncertainty_margin" in pbm_base
        assert 50 <= pbm_base["confidence_pct"] <= 100

        comp = client.get(
            "/api/simulate/compare?rainfall_mm_hr=65&high_tide=true&pump_failure=true&blocked_drains=true"
        ).json()
        assert comp["streets_protected"] >= 1
        assert comp["depth_reduction_cm"] > 0.0


def test_interventions_and_response_match_active_network():
    params = dict(rainfall_mm_hr=26, high_tide=True, blocked_drains=True, pump_failure=True)
    with TestClient(app) as client:
        impacts = client.get("/api/simulate/compare", params=params).json()["street_impacts"]
        for enabled, key in [(False, "baseline"), (True, "mitigated")]:
            scenario = dict(params, preventive_intervention=enabled)
            network = client.get("/api/network", params=scenario).json()
            response = client.get("/api/authority/recommendations", params=scenario).json()
            assert response["at_risk_count"] == sum(
                s["risk_score"] >= 55 for s in network["streets"]
            )
            for street in network["streets"]:
                impact = impacts[street["id"]]
                assert impact[f"{key}_score"] == street["risk_score"]
                assert impact[f"{key}_depth_cm"] == street["predicted_depth_cm"]
