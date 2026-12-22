"""Automated citizen waterlogging report verification against sensors, nearby reports & rain."""

from __future__ import annotations

import math
from typing import Any

from app.models import CitizenReport, StreetSegment


def _distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def verify_citizen_report(
    street: StreetSegment,
    lat: float,
    lon: float,
    reported_depth_cm: float,
    rainfall_mm_hr: float,
    scored_sensors: list[dict[str, Any]],
    existing_reports: list[CitizenReport],
) -> tuple[str, float, str]:
    """Cross-verify a citizen report using nearby reports, IoT sensors, rain, and elevation.

    Returns (status, confidence_score, verification_reason).
    """
    score = 0.0
    signals: list[str] = []

    # 1. Nearby citizen reports within 500m
    nearby_reports = [
        r for r in existing_reports if _distance_m(lat, lon, r.lat, r.lon) <= 500.0
    ]
    if nearby_reports:
        score += 0.28
        signals.append(f"{len(nearby_reports)} nearby report(s) within 500m")

    # 2. Nearby IoT water-level sensor within 400m or on same street
    matching_sensors = [
        s
        for s in scored_sensors
        if s["street_id"] == street.id or _distance_m(lat, lon, s["lat"], s["lon"]) <= 400.0
    ]
    elevated_sensors = [
        s for s in matching_sensors if s["water_level_cm"] >= 30.0 or s["status"] != "normal"
    ]
    if elevated_sensors:
        top_s = max(elevated_sensors, key=lambda x: x["water_level_cm"])
        score += 0.32
        signals.append(f"sensor {top_s['id']} at {top_s['water_level_cm']:.0f} cm ({top_s['status']})")
    elif matching_sensors and reported_depth_cm <= 25.0:
        score += 0.12
        signals.append(f"sensor {matching_sensors[0]['id']} nearby")

    # 3. Current / simulated rainfall intensity
    if rainfall_mm_hr >= 35.0:
        score += 0.28
        signals.append(f"heavy rain ({rainfall_mm_hr:.0f} mm/hr)")
    elif rainfall_mm_hr >= 12.0:
        score += 0.18
        signals.append(f"moderate rain ({rainfall_mm_hr:.0f} mm/hr)")
    elif rainfall_mm_hr < 3.0 and reported_depth_cm > 30.0:
        score -= 0.25
        signals.append("dry-weather anomaly (rain < 3 mm/hr)")

    # 4. Elevation / historical flood spot corroboration
    if street.elevation_m <= 3.5 or street.past_flood_score >= 3.5:
        score += 0.18
        signals.append(f"low-lying/historical spot ({street.elevation_m:.1f}m)")

    confidence = round(max(0.05, min(0.99, score)), 2)

    if confidence >= 0.55:
        status = "verified"
    elif confidence >= 0.30:
        status = "pending"
    else:
        status = "flagged"

    reason = (
        f"Status '{status}' ({int(confidence * 100)}% confidence): "
        + (", ".join(signals) if signals else "insufficient corroborating telemetry")
        + "."
    )
    return status, confidence, reason
