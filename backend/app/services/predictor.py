"""Street-level flood risk prediction combining physics/rule heuristics and Random Forest.

Transparency note:
The Random Forest regressor is trained on synthetic scenarios generated from the
domain heuristic formula so the ensemble demonstrates ML feature-weighting alongside
transparent rule-based explainability. Accuracy metrics on synthetic labels are
deliberately NOT reported as real-world validation.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from app.models import CitizenReport, StreetSegment, WaterSensor


SEVERITY_COLORS = {
    "Low": "#22c55e",
    "Medium": "#eab308",
    "High": "#f97316",
    "Severe": "#ef4444",
}


def classify_severity(score: float) -> str:
    if score >= 75.0:
        return "Severe"
    if score >= 55.0:
        return "High"
    if score >= 30.0:
        return "Medium"
    return "Low"


def _compute_rule_score(
    elevation_m: float,
    drain_capacity_mm_hr: float,
    baseline_drain_load_pct: float,
    past_flood_score: float,
    rainfall_mm_hr: float,
    high_tide: bool,
    verified_reports_count: int = 0,
) -> tuple[float, float, float]:
    """Return (rule_score_0_100, effective_drain_load_pct, runoff_ratio)."""
    # Effective drain capacity drops during high tide in coastal Vashi (< 4m)
    tide_penalty = 0.22 if (high_tide and elevation_m < 4.0) else (0.08 if high_tide else 0.0)
    effective_capacity = max(12.0, drain_capacity_mm_hr * (1.0 - tide_penalty))

    # Rain intensity factor (0 when dry, scales up to 1.0+ during heavy rain)
    rain_factor = min(1.3, rainfall_mm_hr / 40.0)

    # Drain load: baseline silt/flow plus incoming rainwater
    rain_load_pct = (rainfall_mm_hr / effective_capacity) * 58.0
    effective_drain_load = min(100.0, baseline_drain_load_pct * (0.35 + 0.35 * min(1.0, rain_factor)) + rain_load_pct)

    # Elevation vulnerability (2m -> ~1.0, 9m -> ~0.05)
    elev_factor = max(0.0, min(1.0, (9.5 - elevation_m) / 7.5))

    # Runoff overflow ratio when rain exceeds remaining drain capacity
    remaining_cap = max(4.0, effective_capacity * (1.0 - baseline_drain_load_pct / 180.0))
    overflow_ratio = max(0.0, (rainfall_mm_hr - remaining_cap * 0.75) / remaining_cap)

    # At 0 mm/hr rain and no high tide, roads are dry (susceptibility baseline <= 25)
    active_driver = max(rain_factor, 0.38 if (high_tide and elevation_m < 3.5) else 0.0)

    score = (
        elev_factor * (8.0 + 22.0 * active_driver)
        + (effective_drain_load / 100.0) * (10.0 + 24.0 * min(1.0, active_driver + 0.15))
        + min(1.6, overflow_ratio) * 24.0
        + (past_flood_score / 5.0) * (4.0 + 10.0 * active_driver)
        + (12.0 if (high_tide and elevation_m < 3.6) else 0.0)
        + min(16.0, verified_reports_count * 8.0)
    )
    return round(min(100.0, max(0.0, score)), 1), round(effective_drain_load, 1), round(overflow_ratio, 2)


@dataclass
class _MLModelWrapper:
    model: RandomForestRegressor

    @classmethod
    def train_synthetic(cls) -> "_MLModelWrapper":
        rng = np.random.default_rng(42)
        n = 650
        elev = rng.uniform(2.0, 10.0, n)
        cap = rng.uniform(25.0, 88.0, n)
        base_load = rng.uniform(20.0, 92.0, n)
        past = rng.uniform(0.0, 5.0, n)
        rain = rng.uniform(0.0, 140.0, n)
        tide = rng.integers(0, 2, n)
        reports = rng.integers(0, 3, n)

        X = np.column_stack([elev, cap, base_load, past, rain, tide, reports])
        y = np.array(
            [
                _compute_rule_score(
                    float(elev[i]),
                    float(cap[i]),
                    float(base_load[i]),
                    float(past[i]),
                    float(rain[i]),
                    bool(tide[i]),
                    int(reports[i]),
                )[0]
                + float(rng.normal(0.0, 2.2))
                for i in range(n)
            ]
        )
        y = np.clip(y, 0.0, 100.0)

        rf = RandomForestRegressor(n_estimators=45, max_depth=8, random_state=42)
        rf.fit(X, y)
        return cls(model=rf)

    def predict_one_with_uncertainty(
        self,
        elevation_m: float,
        drain_capacity_mm_hr: float,
        baseline_drain_load_pct: float,
        past_flood_score: float,
        rainfall_mm_hr: float,
        high_tide: bool,
        verified_reports_count: int,
    ) -> tuple[float, float]:
        """Return (mean_ml_score, tree_std_dev) across Random Forest estimators."""
        features = np.array(
            [
                [
                    elevation_m,
                    drain_capacity_mm_hr,
                    baseline_drain_load_pct,
                    past_flood_score,
                    rainfall_mm_hr,
                    1 if high_tide else 0,
                    verified_reports_count,
                ]
            ]
        )
        tree_preds = np.array([tree.predict(features)[0] for tree in self.model.estimators_])
        mean_val = float(np.clip(np.mean(tree_preds), 0.0, 100.0))
        std_val = float(np.std(tree_preds))
        return round(mean_val, 1), round(std_val, 1)


_ML_MODEL = _MLModelWrapper.train_synthetic()


def _build_reason(
    street: StreetSegment,
    rainfall_mm_hr: float,
    high_tide: bool,
    drain_load_pct: float,
    sensor_cm: float | None,
    verified_reports_count: int,
) -> str:
    reasons: list[str] = []
    if street.elevation_m <= 3.2:
        reasons.append(f"low elevation ({street.elevation_m:.1f}m)")
    elif street.elevation_m <= 5.0:
        reasons.append(f"moderate elevation ({street.elevation_m:.1f}m)")

    if drain_load_pct >= 75.0:
        reasons.append(f"drain at {drain_load_pct:.0f}% capacity (simulated)")
    elif drain_load_pct >= 55.0:
        reasons.append(f"drain load {drain_load_pct:.0f}% (simulated)")

    if rainfall_mm_hr >= 1.0:
        reasons.append(f"{rainfall_mm_hr:.0f} mm/hr rain")

    if high_tide and street.elevation_m < 4.0:
        reasons.append("creek high-tide backflow")

    if sensor_cm is not None and sensor_cm >= 45.0:
        reasons.append(f"sensor at {sensor_cm:.0f} cm")

    if street.past_flood_score >= 3.5:
        reasons.append("past monsoon hotspot")

    if verified_reports_count > 0:
        reasons.append(f"{verified_reports_count} verified citizen report(s)")

    if not reasons:
        return f"Adequate elevation ({street.elevation_m:.1f}m) and spare drainage capacity"
    # Capitalize first phrase cleanly
    joined = ", ".join(reasons)
    return joined[0].upper() + joined[1:]


def _recommended_action(severity: str, street: StreetSegment) -> str:
    if severity == "Severe":
        return f"Close {street.name} to light vehicles; deploy dewatering pump & rescue barricade immediately."
    if severity == "High":
        return f"Pre-position mobile suction pump near {street.sector}; issue commuter diversion advisory."
    if severity == "Medium":
        return "Clear stormwater gratings and monitor IoT drain gauge every 15 mins."
    return "Normal traffic flow; routine drainage monitoring."


def score_network(
    streets: list[StreetSegment],
    sensors: list[WaterSensor],
    reports: list[CitizenReport],
    rainfall_mm_hr: float,
    high_tide: bool = False,
    pump_failure: bool = False,
    blocked_drains: bool = False,
    preventive_intervention: bool = False,
) -> dict[str, Any]:
    """Score every street segment and simulated sensor for the given Digital Twin scenario."""
    sensor_by_street = {s.street_id: s for s in sensors}
    verified_counts: dict[str, int] = {}
    for r in reports:
        if r.verification_status == "verified":
            verified_counts[r.street_id] = verified_counts.get(r.street_id, 0) + 1

    scored_streets: list[dict[str, Any]] = []
    scored_sensors: list[dict[str, Any]] = []

    for st in streets:
        v_count = verified_counts.get(st.id, 0)

        # Digital Twin scenario modifiers (02 SIMULATE)
        eff_cap = st.drain_capacity_mm_hr
        eff_base_load = st.baseline_drain_load_pct
        if blocked_drains:
            eff_base_load = min(98.0, eff_base_load + 22.0)
        if pump_failure and st.elevation_m < 4.5:
            eff_cap = max(14.0, eff_cap * 0.65)
        if preventive_intervention:
            eff_base_load = max(15.0, eff_base_load - 28.0)
            eff_cap = eff_cap * 1.25

        rule_score, drain_load_pct, overflow_ratio = _compute_rule_score(
            elevation_m=st.elevation_m,
            drain_capacity_mm_hr=eff_cap,
            baseline_drain_load_pct=eff_base_load,
            past_flood_score=st.past_flood_score,
            rainfall_mm_hr=rainfall_mm_hr,
            high_tide=high_tide,
            verified_reports_count=v_count,
        )
        ml_score, tree_std = _ML_MODEL.predict_one_with_uncertainty(
            elevation_m=st.elevation_m,
            drain_capacity_mm_hr=eff_cap,
            baseline_drain_load_pct=eff_base_load,
            past_flood_score=st.past_flood_score,
            rainfall_mm_hr=rainfall_mm_hr,
            high_tide=high_tide,
            verified_reports_count=v_count,
        )
        # Blend 60% transparent rule score + 40% ML ensemble
        ensemble_score = round(0.6 * rule_score + 0.4 * ml_score, 1)
        severity = classify_severity(ensemble_score)

        # Confidence & uncertainty margin (higher when IoT sensor or verified report corroborates)
        has_sensor = st.id in sensor_by_street
        base_conf = 74.0 + (10.0 if has_sensor else 0.0) + min(10.0, v_count * 5.0)
        confidence_pct = round(max(62.0, min(96.0, base_conf - tree_std * 0.6)), 0)
        uncertainty_margin = round(max(2.5, min(14.0, tree_std * 0.85 + (0.0 if has_sensor else 2.0))), 1)

        # Estimated standing water depth (cm): 0 cm when dry unless high-tide coastal backflow or verified report
        if rainfall_mm_hr < 1.0 and not (high_tide and st.elevation_m < 3.5) and v_count == 0:
            predicted_depth_cm = 0.0
        else:
            predicted_depth_cm = round(
                max(0.0, (ensemble_score - 28.0) * 1.15 + overflow_ratio * 18.0 + v_count * 6.0),
                1,
            )

        sensor = sensor_by_street.get(st.id)
        sensor_reading_cm: float | None = None
        if sensor is not None:
            rain_sensor_rise = (rainfall_mm_hr / 100.0) * 30.0
            tide_sensor_rise = 14.0 if (high_tide and st.elevation_m < 3.5) else 0.0
            sensor_reading_cm = round(
                sensor.baseline_level_cm + rain_sensor_rise + tide_sensor_rise + predicted_depth_cm * 0.65,
                1,
            )
            sensor_status = (
                "critical"
                if sensor_reading_cm >= sensor.critical_threshold_cm
                else ("warning" if sensor_reading_cm >= sensor.warning_threshold_cm else "normal")
            )
            scored_sensors.append(
                {
                    "id": sensor.id,
                    "name": sensor.name,
                    "street_id": sensor.street_id,
                    "sector": sensor.sector,
                    "lat": sensor.lat,
                    "lon": sensor.lon,
                    "water_level_cm": sensor_reading_cm,
                    "warning_threshold_cm": sensor.warning_threshold_cm,
                    "critical_threshold_cm": sensor.critical_threshold_cm,
                    "status": sensor_status,
                    "simulated": True,
                }
            )

        reason = _build_reason(
            street=st,
            rainfall_mm_hr=rainfall_mm_hr,
            high_tide=high_tide,
            drain_load_pct=drain_load_pct,
            sensor_cm=sensor_reading_cm,
            verified_reports_count=v_count,
        )
        if pump_failure and st.elevation_m < 4.5:
            reason = f"{reason}; pump outage (-35% cap)"
        if blocked_drains:
            reason = f"{reason}; silt-blocked drains"

        scored_streets.append(
            {
                "id": st.id,
                "name": st.name,
                "sector": st.sector,
                "from_node": st.from_node,
                "to_node": st.to_node,
                "coordinates": st.coordinates,
                "length_m": st.length_m,
                "elevation_m": st.elevation_m,
                "drain_capacity_mm_hr": round(eff_cap, 1),
                "drain_load_pct": drain_load_pct,
                "past_flood_score": st.past_flood_score,
                "is_critical_corridor": st.is_critical_corridor,
                "rule_score": rule_score,
                "ml_score": ml_score,
                "risk_score": ensemble_score,
                "uncertainty_margin": uncertainty_margin,
                "confidence_pct": confidence_pct,
                "severity": severity,
                "color": SEVERITY_COLORS[severity],
                "predicted_depth_cm": predicted_depth_cm,
                "verified_reports_count": v_count,
                "reason": reason,
                "recommended_action": _recommended_action(severity, st),
                "simulated_drainage": True,
            }
        )

    counts = {"Low": 0, "Medium": 0, "High": 0, "Severe": 0}
    for s in scored_streets:
        counts[s["severity"]] += 1

    return {
        "rainfall_mm_hr": rainfall_mm_hr,
        "high_tide": high_tide,
        "pump_failure": pump_failure,
        "blocked_drains": blocked_drains,
        "preventive_intervention": preventive_intervention,
        "summary": counts,
        "model_note": (
            "Ensemble = 60% drainage rule score + 40% tree-ensemble ML trained on "
            "synthetic rule-derived scenarios (not real-world gauge accuracy). "
            "Drainage capacities and sensor readings are simulated."
        ),
        "streets": scored_streets,
        "sensors": scored_sensors,
    }


def compare_interventions(
    streets: list[StreetSegment],
    sensors: list[WaterSensor],
    reports: list[CitizenReport],
    rainfall_mm_hr: float,
    high_tide: bool,
    pump_failure: bool,
    blocked_drains: bool,
) -> dict[str, Any]:
    """Compare current scenario vs. preventive intervention (desilting + mobile pump boost)."""
    baseline = score_network(
        streets, sensors, reports, rainfall_mm_hr, high_tide, pump_failure, blocked_drains, False
    )
    mitigated = score_network(
        streets, sensors, reports, rainfall_mm_hr, high_tide, pump_failure, blocked_drains, True
    )
    base_high_sev = baseline["summary"]["High"] + baseline["summary"]["Severe"]
    mit_high_sev = mitigated["summary"]["High"] + mitigated["summary"]["Severe"]
    base_avg_depth = round(
        sum(s["predicted_depth_cm"] for s in baseline["streets"]) / max(1, len(baseline["streets"])), 1
    )
    mit_avg_depth = round(
        sum(s["predicted_depth_cm"] for s in mitigated["streets"]) / max(1, len(mitigated["streets"])), 1
    )
    return {
        "street_impacts": {
            before["id"]: {
                "baseline_depth_cm": before["predicted_depth_cm"],
                "mitigated_depth_cm": after["predicted_depth_cm"],
                "baseline_score": before["risk_score"],
                "mitigated_score": after["risk_score"],
            }
            for before, after in zip(baseline["streets"], mitigated["streets"])
        },
        "baseline_high_severe_streets": base_high_sev,
        "mitigated_high_severe_streets": mit_high_sev,
        "streets_protected": max(0, base_high_sev - mit_high_sev),
        "baseline_avg_depth_cm": base_avg_depth,
        "mitigated_avg_depth_cm": mit_avg_depth,
        "depth_reduction_cm": round(max(0.0, base_avg_depth - mit_avg_depth), 1),
    }
