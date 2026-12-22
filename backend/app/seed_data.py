"""Geospatial seed data for Vashi, Navi Mumbai (19.0771° N, 72.9986° E).

Note on data provenance:
- Street alignments and landmark nodes reflect Vashi's real road network.
- Elevations are inspired by SRTM 30m DEM values for coastal Vashi (2.1m - 12.8m).
- Storm drain capacities and baseline blockage loads are SIMULATED (public ward-level
  drainage telemetry is unavailable) and explicitly labeled as simulated in the UI.
"""

from __future__ import annotations

import math
from typing import Any

from sqlalchemy.orm import Session

from app.db import USING_POSTGRES
from app.models import (
    CitizenReport,
    DispatchUnit,
    HistoricalFloodSpot,
    LocalityAlert,
    StreetSegment,
    WaterSensor,
)

# Graph intersection nodes (lat, lon, human label)
NODES: dict[str, dict[str, Any]] = {
    "N_VASHI_STN": {"lat": 19.0634, "lon": 72.9986, "label": "Vashi Railway Station"},
    "N_INORBIT": {"lat": 19.0655, "lon": 73.0012, "label": "Inorbit / Palm Beach Jn"},
    "N_PALM_S": {"lat": 19.0628, "lon": 72.9912, "label": "Palm Beach South (Sector 19)"},
    "N_PALM_M": {"lat": 19.0708, "lon": 72.9905, "label": "Palm Beach Mid (Mini Seashore)"},
    "N_PALM_N": {"lat": 19.0792, "lon": 72.9910, "label": "Palm Beach North (Arenja Corner)"},
    "N_SEC17": {"lat": 19.0705, "lon": 72.9985, "label": "Sector 17 Market Plaza"},
    "N_SHIVAJI": {"lat": 19.0748, "lon": 72.9988, "label": "Shivaji Chowk (Sector 17/10)"},
    "N_SEC14": {"lat": 19.0736, "lon": 72.9938, "label": "Sector 14 / Mini Seashore Rd"},
    "N_SEC10": {"lat": 19.0785, "lon": 72.9965, "label": "Sector 10A / Fortis Hospital"},
    "N_SEC9": {"lat": 19.0816, "lon": 72.9992, "label": "Sector 9 Market / Sacred Heart"},
    "N_VASHI_PLAZA": {"lat": 19.0756, "lon": 73.0046, "label": "Vashi Plaza / Sion-Panvel Hwy"},
    "N_HWY_S": {"lat": 19.0668, "lon": 73.0062, "label": "Sion-Panvel Hwy (Vashi Creek)"},
    "N_HWY_N": {"lat": 19.0842, "lon": 73.0055, "label": "Sion-Panvel Hwy (Turbhe Flyover)"},
    "N_APMC_W": {"lat": 19.0825, "lon": 73.0092, "label": "APMC Market Underpass West"},
    "N_APMC_E": {"lat": 19.0818, "lon": 73.0154, "label": "APMC Grain Market East"},
    "N_TURBHE": {"lat": 19.0762, "lon": 73.0168, "label": "Turbhe Naka Junction"},
    "N_SEC1": {"lat": 19.0858, "lon": 72.9978, "label": "Sector 1 / NMMC Ward Office"},
}


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def _coords_for(u: str, v: str, midpoints: list[list[float]] | None = None) -> tuple[list[list[float]], float]:
    nu, nv = NODES[u], NODES[v]
    pts = [[nu["lat"], nu["lon"]]]
    if midpoints:
        pts.extend(midpoints)
    pts.append([nv["lat"], nv["lon"]])
    total = sum(
        _haversine_m(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
        for i in range(len(pts) - 1)
    )
    return pts, round(total, 1)


STREET_SPECS: list[dict[str, Any]] = [
    {
        "id": "ST-01",
        "name": "APMC Market Underpass Road",
        "sector": "APMC / Sector 19",
        "u": "N_HWY_N",
        "v": "N_APMC_W",
        "elevation_m": 2.2,
        "drain_capacity_mm_hr": 28.0,
        "baseline_drain_load_pct": 88.0,
        "past_flood_score": 4.8,
        "is_critical_corridor": True,
        "mid": [[19.0835, 73.0074]],
    },
    {
        "id": "ST-02",
        "name": "APMC Grain Market Spine",
        "sector": "APMC / Sector 19",
        "u": "N_APMC_W",
        "v": "N_APMC_E",
        "elevation_m": 2.6,
        "drain_capacity_mm_hr": 32.0,
        "baseline_drain_load_pct": 82.0,
        "past_flood_score": 4.5,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-03",
        "name": "Palm Beach Road (Mini Seashore Stretch)",
        "sector": "Sector 14 / Palm Beach",
        "u": "N_PALM_S",
        "v": "N_PALM_M",
        "elevation_m": 2.3,
        "drain_capacity_mm_hr": 35.0,
        "baseline_drain_load_pct": 76.0,
        "past_flood_score": 4.4,
        "is_critical_corridor": True,
        "mid": [[19.0668, 72.9903]],
    },
    {
        "id": "ST-04",
        "name": "Palm Beach Road (Arenja Corner Stretch)",
        "sector": "Sector 10 / Palm Beach",
        "u": "N_PALM_M",
        "v": "N_PALM_N",
        "elevation_m": 3.1,
        "drain_capacity_mm_hr": 44.0,
        "baseline_drain_load_pct": 65.0,
        "past_flood_score": 3.5,
        "is_critical_corridor": True,
        "mid": [[19.0750, 72.9904]],
    },
    {
        "id": "ST-05",
        "name": "Sector 17 Market Plaza Road",
        "sector": "Sector 17",
        "u": "N_VASHI_STN",
        "v": "N_SEC17",
        "elevation_m": 2.9,
        "drain_capacity_mm_hr": 34.0,
        "baseline_drain_load_pct": 79.0,
        "past_flood_score": 4.2,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-06",
        "name": "Sector 17 - Shivaji Chowk Boulevard",
        "sector": "Sector 17",
        "u": "N_SEC17",
        "v": "N_SHIVAJI",
        "elevation_m": 3.8,
        "drain_capacity_mm_hr": 48.0,
        "baseline_drain_load_pct": 60.0,
        "past_flood_score": 2.8,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-07",
        "name": "Vashi Station - Palm Beach Link",
        "sector": "Sector 19 / Station",
        "u": "N_VASHI_STN",
        "v": "N_PALM_S",
        "elevation_m": 2.7,
        "drain_capacity_mm_hr": 36.0,
        "baseline_drain_load_pct": 74.0,
        "past_flood_score": 3.9,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-08",
        "name": "Vashi Station - Inorbit Approach",
        "sector": "Sector 30A / Station",
        "u": "N_VASHI_STN",
        "v": "N_INORBIT",
        "elevation_m": 4.6,
        "drain_capacity_mm_hr": 55.0,
        "baseline_drain_load_pct": 48.0,
        "past_flood_score": 1.6,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-09",
        "name": "Sion-Panvel Expy (Creek Bridge - Vashi Plaza)",
        "sector": "Vashi Highway Corridor",
        "u": "N_HWY_S",
        "v": "N_VASHI_PLAZA",
        "elevation_m": 8.4,
        "drain_capacity_mm_hr": 82.0,
        "baseline_drain_load_pct": 32.0,
        "past_flood_score": 0.4,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-10",
        "name": "Sion-Panvel Expy (Vashi Plaza - Turbhe Flyover)",
        "sector": "Vashi Highway Corridor",
        "u": "N_VASHI_PLAZA",
        "v": "N_HWY_N",
        "elevation_m": 9.2,
        "drain_capacity_mm_hr": 85.0,
        "baseline_drain_load_pct": 28.0,
        "past_flood_score": 0.3,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-11",
        "name": "Inorbit - Highway Ramp",
        "sector": "Sector 30A",
        "u": "N_INORBIT",
        "v": "N_HWY_S",
        "elevation_m": 6.1,
        "drain_capacity_mm_hr": 65.0,
        "baseline_drain_load_pct": 40.0,
        "past_flood_score": 1.0,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-12",
        "name": "Sector 14 Mini Seashore Cross Road",
        "sector": "Sector 14",
        "u": "N_PALM_M",
        "v": "N_SEC14",
        "elevation_m": 2.5,
        "drain_capacity_mm_hr": 30.0,
        "baseline_drain_load_pct": 81.0,
        "past_flood_score": 4.3,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-13",
        "name": "Sector 14 - Sector 17 Link",
        "sector": "Sector 14",
        "u": "N_SEC14",
        "v": "N_SEC17",
        "elevation_m": 3.4,
        "drain_capacity_mm_hr": 42.0,
        "baseline_drain_load_pct": 64.0,
        "past_flood_score": 3.1,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-14",
        "name": "Shivaji Chowk - Vashi Plaza Road",
        "sector": "Sector 17",
        "u": "N_SHIVAJI",
        "v": "N_VASHI_PLAZA",
        "elevation_m": 5.5,
        "drain_capacity_mm_hr": 60.0,
        "baseline_drain_load_pct": 45.0,
        "past_flood_score": 1.4,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-15",
        "name": "Fortis Hospital - Palm Beach North Rd",
        "sector": "Sector 10A",
        "u": "N_PALM_N",
        "v": "N_SEC10",
        "elevation_m": 4.2,
        "drain_capacity_mm_hr": 52.0,
        "baseline_drain_load_pct": 54.0,
        "past_flood_score": 2.1,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-16",
        "name": "Sector 10A - Sector 14 Internal Spine",
        "sector": "Sector 10A",
        "u": "N_SEC10",
        "v": "N_SEC14",
        "elevation_m": 4.8,
        "drain_capacity_mm_hr": 50.0,
        "baseline_drain_load_pct": 50.0,
        "past_flood_score": 1.8,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-17",
        "name": "Sector 9 - Sector 10A High Ridge Road",
        "sector": "Sector 9",
        "u": "N_SEC10",
        "v": "N_SEC9",
        "elevation_m": 7.6,
        "drain_capacity_mm_hr": 72.0,
        "baseline_drain_load_pct": 35.0,
        "past_flood_score": 0.6,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-18",
        "name": "Shivaji Chowk - Sector 9 Avenue",
        "sector": "Sector 9",
        "u": "N_SHIVAJI",
        "v": "N_SEC9",
        "elevation_m": 6.4,
        "drain_capacity_mm_hr": 62.0,
        "baseline_drain_load_pct": 42.0,
        "past_flood_score": 1.2,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-19",
        "name": "Sector 9 - Turbhe Flyover Connector",
        "sector": "Sector 9",
        "u": "N_SEC9",
        "v": "N_HWY_N",
        "elevation_m": 7.9,
        "drain_capacity_mm_hr": 70.0,
        "baseline_drain_load_pct": 34.0,
        "past_flood_score": 0.7,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-20",
        "name": "Sector 1 NMMC Ward Office Road",
        "sector": "Sector 1",
        "u": "N_SEC9",
        "v": "N_SEC1",
        "elevation_m": 8.8,
        "drain_capacity_mm_hr": 76.0,
        "baseline_drain_load_pct": 30.0,
        "past_flood_score": 0.5,
        "is_critical_corridor": True,
    },
    {
        "id": "ST-21",
        "name": "Sector 1 - Palm Beach North Bypass",
        "sector": "Sector 1",
        "u": "N_PALM_N",
        "v": "N_SEC1",
        "elevation_m": 5.8,
        "drain_capacity_mm_hr": 58.0,
        "baseline_drain_load_pct": 46.0,
        "past_flood_score": 1.5,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-22",
        "name": "Turbhe Naka Low-Lying Underpass",
        "sector": "Turbhe / Sector 19",
        "u": "N_VASHI_PLAZA",
        "v": "N_TURBHE",
        "elevation_m": 2.4,
        "drain_capacity_mm_hr": 29.0,
        "baseline_drain_load_pct": 84.0,
        "past_flood_score": 4.6,
        "is_critical_corridor": True,
        "mid": [[19.0754, 73.0108]],
    },
    {
        "id": "ST-23",
        "name": "APMC East - Turbhe Naka Link",
        "sector": "APMC / Sector 19",
        "u": "N_APMC_E",
        "v": "N_TURBHE",
        "elevation_m": 3.0,
        "drain_capacity_mm_hr": 38.0,
        "baseline_drain_load_pct": 71.0,
        "past_flood_score": 3.6,
        "is_critical_corridor": False,
    },
    {
        "id": "ST-24",
        "name": "Sector 1 - Highway North Link",
        "sector": "Sector 1",
        "u": "N_SEC1",
        "v": "N_HWY_N",
        "elevation_m": 9.5,
        "drain_capacity_mm_hr": 80.0,
        "baseline_drain_load_pct": 26.0,
        "past_flood_score": 0.2,
        "is_critical_corridor": True,
    },
]


def seed_database(db: Session) -> None:
    """Populate initial Navi Mumbai (Vashi) geospatial & operational data if empty."""
    if db.query(StreetSegment).count() > 0:
        return

    for spec in STREET_SPECS:
        coords, length_m = _coords_for(spec["u"], spec["v"], spec.get("mid"))
        wkt_line = "LINESTRING(" + ", ".join(f"{lon} {lat}" for lat, lon in coords) + ")"
        kwargs: dict[str, Any] = {
            "id": spec["id"],
            "name": spec["name"],
            "sector": spec["sector"],
            "from_node": spec["u"],
            "to_node": spec["v"],
            "coordinates": coords,
            "length_m": length_m,
            "elevation_m": spec["elevation_m"],
            "drain_capacity_mm_hr": spec["drain_capacity_mm_hr"],
            "baseline_drain_load_pct": spec["baseline_drain_load_pct"],
            "past_flood_score": spec["past_flood_score"],
            "is_critical_corridor": spec["is_critical_corridor"],
        }
        if USING_POSTGRES:
            kwargs["geom"] = f"SRID=4326;{wkt_line}"
        db.add(StreetSegment(**kwargs))

    sensors = [
        ("SNS-01", "APMC Underpass Drain Gauge", "ST-01", "APMC / Sector 19", 19.0835, 73.0074, 24.0),
        ("SNS-02", "Palm Beach Mini Seashore Culvert", "ST-03", "Sector 14 / Palm Beach", 19.0668, 72.9903, 21.0),
        ("SNS-03", "Sector 17 Plaza Storm Nalla", "ST-05", "Sector 17", 19.0672, 72.9985, 18.0),
        ("SNS-04", "Turbhe Naka Nalla Sensor", "ST-22", "Turbhe / Sector 19", 19.0754, 73.0108, 22.0),
        ("SNS-05", "Sector 14 Coastal Drain", "ST-12", "Sector 14", 19.0722, 72.9922, 19.0),
        ("SNS-06", "Fortis Hospital Approach Drain", "ST-15", "Sector 10A", 19.0789, 72.9938, 12.0),
        ("SNS-07", "Vashi Station Subway Sensor", "ST-07", "Sector 19 / Station", 19.0631, 72.9949, 17.0),
        ("SNS-08", "Sector 9 Ridge Storm Box", "ST-17", "Sector 9", 19.0801, 72.9978, 8.0),
    ]
    for sid, name, street_id, sector, lat, lon, base_cm in sensors:
        s_kwargs: dict[str, Any] = {
            "id": sid,
            "name": name,
            "street_id": street_id,
            "sector": sector,
            "lat": lat,
            "lon": lon,
            "baseline_level_cm": base_cm,
        }
        if USING_POSTGRES:
            s_kwargs["geom"] = f"SRID=4326;POINT({lon} {lat})"
        db.add(WaterSensor(**s_kwargs))

    historical_spots = [
        ("HIST-01", "APMC Underpass Monsoon Bottleneck", "ST-01", "APMC / Sector 19", 19.0835, 73.0074, 115.0, 2025, "Frequent truck & bus stall during high tide + >50mm/hr rain"),
        ("HIST-02", "Palm Beach Mini Seashore Pocket", "ST-03", "Sector 14 / Palm Beach", 19.0668, 72.9903, 82.0, 2025, "Creek backflow during 4.5m+ high tide"),
        ("HIST-03", "Sector 17 Market Basement Inundation", "ST-05", "Sector 17", 19.0701, 72.9985, 68.0, 2024, "Choked stormwater gratings near commercial shops"),
        ("HIST-04", "Turbhe Naka Junction Waterlogging", "ST-22", "Turbhe / Sector 19", 19.0754, 73.0108, 94.0, 2025, "Runoff from Parsik Hill & industrial belt converges here"),
        ("HIST-05", "Sector 14 Low-Lying Crossroad", "ST-12", "Sector 14", 19.0722, 72.9922, 62.0, 2024, "Slow gravity drainage during peak monsoon"),
    ]
    for hid, title, street_id, sector, lat, lon, depth, year, notes in historical_spots:
        db.add(
            HistoricalFloodSpot(
                id=hid,
                title=title,
                street_id=street_id,
                sector=sector,
                lat=lat,
                lon=lon,
                max_recorded_depth_cm=depth,
                last_year=year,
                notes=notes,
            )
        )

    units = [
        ("PUMP-01", "pump", "NMMC Dewatering Pump Unit P-1", "12,000 LPM High-Head", "Sector 1", 19.0858, 72.9978),
        ("PUMP-02", "pump", "NMMC Mobile Suction Unit P-2", "8,500 LPM", "Sector 17", 19.0748, 72.9988),
        ("PUMP-03", "pump", "APMC Fire-Cum-Drain Pump P-3", "10,000 LPM", "APMC / Sector 19", 19.0818, 73.0154),
        ("PUMP-04", "pump", "CIDCO Coastal Pump Unit P-4", "9,000 LPM", "Sector 10A", 19.0785, 72.9965),
        ("RESC-01", "rescue", "NDRF / NMMC Flood Rescue Squad Alpha", "2 Inflatable Boats + 8 Crew", "Sector 1", 19.0858, 72.9978),
        ("RESC-02", "rescue", "Vashi Fire Station Rapid Response", "1 Rescue Van + 6 Crew", "Sector 9", 19.0816, 72.9992),
        ("RESC-03", "rescue", "Traffic & Evac Barricade Team", "4 Personnel + Tow Unit", "Vashi Highway Corridor", 19.0756, 73.0046),
    ]
    for uid, utype, name, cap, sector, lat, lon in units:
        db.add(
            DispatchUnit(
                id=uid,
                unit_type=utype,
                name=name,
                capacity_label=cap,
                base_sector=sector,
                base_lat=lat,
                base_lon=lon,
            )
        )

    # Seed 1 initial baseline citizen report so the map/verification demo has context
    db.add(
        CitizenReport(
            id="REP-SEED-01",
            street_id="ST-01",
            sector="APMC / Sector 19",
            lat=19.0835,
            lon=73.0074,
            reporter_name="Rohan K. (APMC Trader)",
            reported_depth_cm=22.0,
            description="Water pooling near APMC gate 2 culvert; drain grating partially blocked.",
            verification_status="verified",
            confidence_score=0.86,
            verification_reason="Corroborated by SNS-01 sensor baseline + historical hotspot HIST-01.",
        )
    )

    db.add(
        LocalityAlert(
            id="ALT-SEED-01",
            sector="APMC / Sector 19",
            severity="High",
            title="Pre-Monsoon Drain Bottleneck Advisory",
            message="APMC Underpass drain operating at 88% baseline load. Monitor closely if rainfall exceeds 35 mm/hr.",
            trigger_source="sensor_and_drain_baseline",
            street_ids=["ST-01", "ST-02"],
            active=True,
        )
    )

    db.commit()
