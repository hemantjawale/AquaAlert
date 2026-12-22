"""AquaAlert FastAPI backend for Vashi, Navi Mumbai flood prediction & response."""

from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db import USING_POSTGRES, get_db, init_db, SessionLocal
from app.models import (
    CitizenReport,
    DispatchUnit,
    HistoricalFloodSpot,
    LocalityAlert,
    StreetSegment,
    WaterSensor,
)
from app.seed_data import NODES, seed_database
from app.services.alerts import fire_report_alert, sync_storm_alerts
from app.services.authority import build_authority_recommendations
from app.services.predictor import score_network
from app.services.routing import compute_routes
from app.services.verification import verify_citizen_report
from app.services.weather import fetch_open_meteo_forecast

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="AquaAlert — Navi Mumbai Flood Intelligence",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DispatchRequest(BaseModel):
    unit_id: str
    street_id: str | None = None
    action: str = "dispatch"  # dispatch | recall


def _score_current(db: Session, rainfall_mm_hr: float, high_tide: bool) -> dict[str, Any]:
    streets = db.query(StreetSegment).all()
    sensors = db.query(WaterSensor).all()
    reports = db.query(CitizenReport).all()
    return score_network(
        streets=streets,
        sensors=sensors,
        reports=reports,
        rainfall_mm_hr=rainfall_mm_hr,
        high_tide=high_tide,
    )


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "locality": "Vashi, Navi Mumbai",
        "database": "postgresql+postgis" if USING_POSTGRES else "sqlite-fallback",
    }


@app.get("/api/weather")
def get_weather() -> dict[str, Any]:
    return fetch_open_meteo_forecast()


@app.get("/api/nodes")
def get_nodes() -> list[dict[str, Any]]:
    return [{"id": nid, **info} for nid, info in NODES.items()]


@app.get("/api/network")
def get_network(
    rainfall_mm_hr: float = Query(18.0, ge=0.0, le=200.0),
    high_tide: bool = Query(False),
    sync_alerts: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(db, rainfall_mm_hr=rainfall_mm_hr, high_tide=high_tide)
    if sync_alerts and rainfall_mm_hr >= 35.0:
        sync_storm_alerts(db, scored["streets"], rainfall_mm_hr)

    spots = db.query(HistoricalFloodSpot).all()
    scored["historical_spots"] = [
        {
            "id": h.id,
            "title": h.title,
            "street_id": h.street_id,
            "sector": h.sector,
            "lat": h.lat,
            "lon": h.lon,
            "max_recorded_depth_cm": h.max_recorded_depth_cm,
            "last_year": h.last_year,
            "notes": h.notes,
        }
        for h in spots
    ]
    return scored


@app.get("/api/reports")
def list_reports(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    reports = db.query(CitizenReport).order_by(CitizenReport.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "street_id": r.street_id,
            "sector": r.sector,
            "lat": r.lat,
            "lon": r.lon,
            "reporter_name": r.reporter_name,
            "reported_depth_cm": r.reported_depth_cm,
            "description": r.description,
            "photo_filename": r.photo_filename,
            "verification_status": r.verification_status,
            "confidence_score": r.confidence_score,
            "verification_reason": r.verification_reason,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reports
    ]


@app.post("/api/reports")
async def submit_report(
    street_id: str = Form(...),
    reported_depth_cm: float = Form(...),
    description: str = Form(...),
    reporter_name: str = Form("Citizen Reporter"),
    rainfall_mm_hr: float = Form(18.0),
    high_tide: bool = Form(False),
    lat: float | None = Form(None),
    lon: float | None = Form(None),
    photo: UploadFile | None = File(None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    street = db.query(StreetSegment).filter(StreetSegment.id == street_id).first()
    if not street:
        raise HTTPException(status_code=404, detail="Street segment not found")

    coords = street.coordinates
    mid = (
        coords[len(coords) // 2]
        if len(coords) >= 3
        else [(coords[0][0] + coords[-1][0]) / 2.0, (coords[0][1] + coords[-1][1]) / 2.0]
    )
    rep_lat = float(lat if lat is not None else mid[0])
    rep_lon = float(lon if lon is not None else mid[1])

    photo_name: str | None = None
    if photo and photo.filename:
        safe_ext = Path(photo.filename).suffix[:10] or ".jpg"
        photo_name = f"rep_{uuid.uuid4().hex[:8]}{safe_ext}"
        content = await photo.read()
        (UPLOAD_DIR / photo_name).write_bytes(content)

    scored = _score_current(db, rainfall_mm_hr=rainfall_mm_hr, high_tide=high_tide)
    existing = db.query(CitizenReport).all()

    status, confidence, reason = verify_citizen_report(
        street=street,
        lat=rep_lat,
        lon=rep_lon,
        reported_depth_cm=reported_depth_cm,
        rainfall_mm_hr=rainfall_mm_hr,
        scored_sensors=scored["sensors"],
        existing_reports=existing,
    )

    rep_kwargs: dict[str, Any] = {
        "id": f"REP-{uuid.uuid4().hex[:8].upper()}",
        "street_id": street.id,
        "sector": street.sector,
        "lat": rep_lat,
        "lon": rep_lon,
        "reporter_name": reporter_name.strip() or "Citizen Reporter",
        "reported_depth_cm": reported_depth_cm,
        "description": description.strip(),
        "photo_filename": photo_name,
        "verification_status": status,
        "confidence_score": confidence,
        "verification_reason": reason,
    }
    if USING_POSTGRES:
        rep_kwargs["geom"] = f"SRID=4326;POINT({rep_lon} {rep_lat})"

    report = CitizenReport(**rep_kwargs)
    db.add(report)
    db.commit()
    db.refresh(report)

    alert = fire_report_alert(
        db=db,
        street=street,
        reported_depth_cm=reported_depth_cm,
        verification_status=status,
        rainfall_mm_hr=rainfall_mm_hr,
    )

    return {
        "report": {
            "id": report.id,
            "street_id": report.street_id,
            "sector": report.sector,
            "lat": report.lat,
            "lon": report.lon,
            "reporter_name": report.reporter_name,
            "reported_depth_cm": report.reported_depth_cm,
            "description": report.description,
            "photo_filename": report.photo_filename,
            "verification_status": report.verification_status,
            "confidence_score": report.confidence_score,
            "verification_reason": report.verification_reason,
            "created_at": report.created_at.isoformat() if report.created_at else None,
        },
        "alert_triggered": (
            {
                "id": alert.id,
                "sector": alert.sector,
                "severity": alert.severity,
                "title": alert.title,
                "message": alert.message,
            }
            if alert
            else None
        ),
    }


@app.get("/api/alerts")
def list_alerts(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    alerts = (
        db.query(LocalityAlert)
        .filter(LocalityAlert.active.is_(True))
        .order_by(LocalityAlert.created_at.desc())
        .all()
    )
    return [
        {
            "id": a.id,
            "sector": a.sector,
            "severity": a.severity,
            "title": a.title,
            "message": a.message,
            "trigger_source": a.trigger_source,
            "street_ids": a.street_ids,
            "active": a.active,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in alerts
    ]


@app.post("/api/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    alert = db.query(LocalityAlert).filter(LocalityAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.active = False
    db.commit()
    return {"id": alert.id, "active": False}


@app.get("/api/route")
def get_route(
    origin: str = Query(...),
    destination: str = Query(...),
    rainfall_mm_hr: float = Query(18.0, ge=0.0, le=200.0),
    high_tide: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(db, rainfall_mm_hr=rainfall_mm_hr, high_tide=high_tide)
    try:
        return compute_routes(origin=origin, destination=destination, scored_streets=scored["streets"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/authority/recommendations")
def get_authority_recommendations(
    rainfall_mm_hr: float = Query(18.0, ge=0.0, le=200.0),
    high_tide: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(db, rainfall_mm_hr=rainfall_mm_hr, high_tide=high_tide)
    units = db.query(DispatchUnit).all()
    return build_authority_recommendations(scored_streets=scored["streets"], units=units)


@app.post("/api/authority/dispatch")
def dispatch_unit(payload: DispatchRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    unit = db.query(DispatchUnit).filter(DispatchUnit.id == payload.unit_id).first()
    if not unit:
        raise HTTPException(status_code=404, detail="Dispatch unit not found")

    if payload.action == "recall":
        unit.status = "standby"
        unit.assigned_street_id = None
        unit.assigned_at = None
    else:
        if not payload.street_id:
            raise HTTPException(status_code=400, detail="street_id is required to dispatch")
        street = db.query(StreetSegment).filter(StreetSegment.id == payload.street_id).first()
        if not street:
            raise HTTPException(status_code=404, detail="Street segment not found")
        unit.status = "dispatched"
        unit.assigned_street_id = street.id
        unit.assigned_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(unit)
    return {
        "id": unit.id,
        "name": unit.name,
        "status": unit.status,
        "assigned_street_id": unit.assigned_street_id,
    }
