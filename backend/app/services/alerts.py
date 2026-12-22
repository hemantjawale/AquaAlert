"""Locality alert generation for high-risk Vashi sectors and verified citizen reports."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.models import LocalityAlert, StreetSegment


def fire_report_alert(
    db: Session,
    street: StreetSegment,
    reported_depth_cm: float,
    verification_status: str,
    rainfall_mm_hr: float,
) -> LocalityAlert | None:
    """Fire a locality alert immediately when a verified or severe report arrives."""
    if verification_status == "flagged":
        return None

    severity = "Severe" if (reported_depth_cm >= 45.0 or rainfall_mm_hr >= 55.0) else "High"
    alert = LocalityAlert(
        id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
        sector=street.sector,
        severity=severity,
        title=f"Waterlogging Alert: {street.sector}",
        message=(
            f"Citizen report ({verification_status}) on {street.name} reporting "
            f"~{reported_depth_cm:.0f} cm waterlogging during {rainfall_mm_hr:.0f} mm/hr rainfall. "
            f"Avoid low-lying stretches and deploy NMMC drainage unit."
        ),
        trigger_source="citizen_report_verified" if verification_status == "verified" else "citizen_report_pending",
        street_ids=[street.id],
        active=True,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def sync_storm_alerts(
    db: Session,
    scored_streets: list[dict[str, Any]],
    rainfall_mm_hr: float,
) -> list[LocalityAlert]:
    """Generate/return active alerts for sectors with Severe or multiple High streets."""
    by_sector: dict[str, list[dict[str, Any]]] = {}
    for st in scored_streets:
        if st["severity"] in ("High", "Severe"):
            by_sector.setdefault(st["sector"], []).append(st)

    existing_active = db.query(LocalityAlert).filter(LocalityAlert.active.is_(True)).all()
    existing_sectors = {a.sector for a in existing_active}

    for sector, sts in by_sector.items():
        has_severe = any(s["severity"] == "Severe" for s in sts)
        if (has_severe or len(sts) >= 2) and sector not in existing_sectors:
            top = max(sts, key=lambda x: x["risk_score"])
            alert = LocalityAlert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                sector=sector,
                severity="Severe" if has_severe else "High",
                title=f"{'Severe' if has_severe else 'High'} Flood Risk in {sector}",
                message=(
                    f"{len(sts)} street(s) at elevated risk under {rainfall_mm_hr:.0f} mm/hr rain. "
                    f"Worst: {top['name']} ({top['reason']})."
                ),
                trigger_source="storm_prediction",
                street_ids=[s["id"] for s in sts],
                active=True,
            )
            db.add(alert)
            existing_sectors.add(sector)

    # Auto-clear storm_prediction alerts for sectors that are no longer High/Severe
    active_risky_sectors = {
        sector
        for sector, sts in by_sector.items()
        if any(s["severity"] == "Severe" for s in sts) or len(sts) >= 2
    }
    for alert in existing_active:
        if alert.trigger_source == "storm_prediction" and alert.sector not in active_risky_sectors:
            alert.active = False

    db.commit()
    return (
        db.query(LocalityAlert)
        .filter(LocalityAlert.active.is_(True))
        .order_by(LocalityAlert.created_at.desc())
        .all()
    )
