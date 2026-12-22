"""Authority response optimizer: pump & rescue team deployment recommendations."""

from __future__ import annotations

import math
from typing import Any

from app.models import DispatchUnit


def _distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def _midpoint(coords: list[list[float]]) -> tuple[float, float]:
    mid = coords[len(coords) // 2]
    return float(mid[0]), float(mid[1])


def build_authority_recommendations(
    scored_streets: list[dict[str, Any]],
    units: list[DispatchUnit],
) -> dict[str, Any]:
    """Rank top flooded streets and suggest optimal pump and rescue deployments."""
    severity_rank = {"Severe": 3, "High": 2, "Medium": 1, "Low": 0}
    priority_streets = sorted(
        [s for s in scored_streets if s["severity"] in ("High", "Severe")],
        key=lambda s: (
            severity_rank[s["severity"]],
            1 if s["is_critical_corridor"] else 0,
            s["risk_score"],
        ),
        reverse=True,
    )

    pumps = [u for u in units if u.unit_type == "pump"]
    rescues = [u for u in units if u.unit_type == "rescue"]

    recommendations: list[dict[str, Any]] = []
    used_units: set[str] = set()

    for idx, st in enumerate(priority_streets[:6]):
        slat, slon = _midpoint(st["coordinates"])
        needed_type = "rescue" if (st["severity"] == "Severe" and st["is_critical_corridor"] and idx % 2 == 1) else "pump"
        pool = rescues if needed_type == "rescue" else pumps
        standby_pool = [u for u in pool if u.status == "standby" and u.id not in used_units]
        candidate = None
        if standby_pool:
            candidate = min(standby_pool, key=lambda u: _distance_km(u.base_lat, u.base_lon, slat, slon))
            used_units.add(candidate.id)

        recommendations.append(
            {
                "priority": idx + 1,
                "street_id": st["id"],
                "street_name": st["name"],
                "sector": st["sector"],
                "severity": st["severity"],
                "risk_score": st["risk_score"],
                "predicted_depth_cm": st["predicted_depth_cm"],
                "reason": st["reason"],
                "recommended_unit_type": needed_type,
                "suggested_unit": (
                    {
                        "id": candidate.id,
                        "name": candidate.name,
                        "capacity_label": candidate.capacity_label,
                        "distance_km": _distance_km(candidate.base_lat, candidate.base_lon, slat, slon),
                    }
                    if candidate
                    else None
                ),
                "action_summary": (
                    f"Deploy {candidate.name} ({_distance_km(candidate.base_lat, candidate.base_lon, slat, slon)} km away)"
                    if candidate
                    else f"All {needed_type} units currently deployed; escalate to NMMC central reserve."
                ),
            }
        )

    unit_list = [
        {
            "id": u.id,
            "unit_type": u.unit_type,
            "name": u.name,
            "capacity_label": u.capacity_label,
            "base_sector": u.base_sector,
            "status": u.status,
            "assigned_street_id": u.assigned_street_id,
        }
        for u in units
    ]

    return {
        "at_risk_count": len(priority_streets),
        "recommendations": recommendations,
        "units": unit_list,
    }
