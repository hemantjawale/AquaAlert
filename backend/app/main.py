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
    ReportPhoto,
    StreetSegment,
    WaterSensor,
)
from app.seed_data import NODES, seed_database
from app.services.alerts import fire_report_alert, sync_storm_alerts
from app.services.authority import build_authority_recommendations
from app.services.predictor import compare_interventions, score_network
from app.services.routing import compute_routes
from app.services.verification import verify_citizen_report
from app.services.weather import fetch_open_meteo_forecast

MAX_PHOTO_BYTES = 3 * 1024 * 1024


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
    title="Jalrakshak AI — Navi Mumbai Flood Intelligence (PS-04)",
    version="1.1.0",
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


class StreetCreate(BaseModel):
    id: str | None = None
    name: str
    sector: str
    from_node: str
    to_node: str
    coordinates: list[list[float]]
    length_m: float
    elevation_m: float
    drain_capacity_mm_hr: float = 45.0
    baseline_drain_load_pct: float = 50.0
    past_flood_score: float = 1.0
    is_critical_corridor: bool = False


class StreetUpdate(BaseModel):
    name: str | None = None
    sector: str | None = None
    elevation_m: float | None = None
    drain_capacity_mm_hr: float | None = None
    baseline_drain_load_pct: float | None = None
    past_flood_score: float | None = None
    is_critical_corridor: bool | None = None


class ReportUpdate(BaseModel):
    verification_status: str | None = None  # verified | pending | flagged
    reported_depth_cm: float | None = None
    description: str | None = None


class AlertCreate(BaseModel):
    sector: str
    severity: str = "High"
    title: str
    message: str
    street_ids: list[str] = []


class AlertUpdate(BaseModel):
    severity: str | None = None
    title: str | None = None
    message: str | None = None
    active: bool | None = None


class SensorCreate(BaseModel):
    id: str | None = None
    name: str
    street_id: str
    sector: str
    lat: float
    lon: float
    baseline_level_cm: float = 15.0
    warning_threshold_cm: float = 45.0
    critical_threshold_cm: float = 80.0


class SensorUpdate(BaseModel):
    name: str | None = None
    baseline_level_cm: float | None = None
    warning_threshold_cm: float | None = None
    critical_threshold_cm: float | None = None


class UnitCreate(BaseModel):
    id: str | None = None
    unit_type: str = "pump"
    name: str
    capacity_label: str
    base_sector: str
    base_lat: float = 19.0771
    base_lon: float = 72.9986


def _score_current(
    db: Session,
    rainfall_mm_hr: float,
    high_tide: bool,
    pump_failure: bool = False,
    blocked_drains: bool = False,
    preventive_intervention: bool = False,
) -> dict[str, Any]:
    streets = db.query(StreetSegment).all()
    sensors = db.query(WaterSensor).all()
    reports = db.query(CitizenReport).all()
    return score_network(
        streets=streets,
        sensors=sensors,
        reports=reports,
        rainfall_mm_hr=rainfall_mm_hr,
        high_tide=high_tide,
        pump_failure=pump_failure,
        blocked_drains=blocked_drains,
        preventive_intervention=preventive_intervention,
    )


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "platform": "Jalrakshak AI",
        "team": "JSHS (PS-04)",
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
    pump_failure: bool = Query(False),
    blocked_drains: bool = Query(False),
    preventive_intervention: bool = Query(False),
    sync_alerts: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(
        db,
        rainfall_mm_hr=rainfall_mm_hr,
        high_tide=high_tide,
        pump_failure=pump_failure,
        blocked_drains=blocked_drains,
        preventive_intervention=preventive_intervention,
    )
    if sync_alerts:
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


@app.get("/api/simulate/compare")
def simulate_compare(
    rainfall_mm_hr: float = Query(40.0, ge=0.0, le=200.0),
    high_tide: bool = Query(False),
    pump_failure: bool = Query(False),
    blocked_drains: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compare_interventions(
        streets=db.query(StreetSegment).all(),
        sensors=db.query(WaterSensor).all(),
        reports=db.query(CitizenReport).all(),
        rainfall_mm_hr=rainfall_mm_hr,
        high_tide=high_tide,
        pump_failure=pump_failure,
        blocked_drains=blocked_drains,
    )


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
    pump_failure: bool = Form(False),
    blocked_drains: bool = Form(False),
    preventive_intervention: bool = Form(False),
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
    content = None
    if photo and photo.filename:
        content = await photo.read(MAX_PHOTO_BYTES + 1)
        if len(content) > MAX_PHOTO_BYTES:
            raise HTTPException(status_code=413, detail="Photo must be 3 MiB or smaller")
        safe_ext = Path(photo.filename).suffix[:10] or ".jpg"
        photo_name = f"rep_{uuid.uuid4().hex[:8]}{safe_ext}"

    scored = _score_current(
        db, rainfall_mm_hr, high_tide, pump_failure, blocked_drains, preventive_intervention
    )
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
    if content is not None:
        db.flush()
        db.add(ReportPhoto(report_id=report.id, content=content))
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
    pump_failure: bool = Query(False),
    blocked_drains: bool = Query(False),
    preventive_intervention: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(
        db, rainfall_mm_hr, high_tide, pump_failure, blocked_drains, preventive_intervention
    )
    try:
        return compute_routes(origin=origin, destination=destination, scored_streets=scored["streets"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/authority/recommendations")
def get_authority_recommendations(
    rainfall_mm_hr: float = Query(18.0, ge=0.0, le=200.0),
    high_tide: bool = Query(False),
    pump_failure: bool = Query(False),
    blocked_drains: bool = Query(False),
    preventive_intervention: bool = Query(False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    scored = _score_current(
        db, rainfall_mm_hr, high_tide, pump_failure, blocked_drains, preventive_intervention
    )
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


# ---------------- Street Segments CRUD ----------------

@app.get("/api/streets")
def list_streets(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return [
        {
            "id": s.id,
            "name": s.name,
            "sector": s.sector,
            "from_node": s.from_node,
            "to_node": s.to_node,
            "coordinates": s.coordinates,
            "length_m": s.length_m,
            "elevation_m": s.elevation_m,
            "drain_capacity_mm_hr": s.drain_capacity_mm_hr,
            "baseline_drain_load_pct": s.baseline_drain_load_pct,
            "past_flood_score": s.past_flood_score,
            "is_critical_corridor": s.is_critical_corridor,
        }
        for s in db.query(StreetSegment).all()
    ]


@app.post("/api/streets")
def create_street(payload: StreetCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    sid = payload.id or f"ST-{uuid.uuid4().hex[:6].upper()}"
    if db.query(StreetSegment).filter(StreetSegment.id == sid).first():
        raise HTTPException(status_code=409, detail="Street ID already exists")
    kwargs: dict[str, Any] = {
        "id": sid,
        "name": payload.name,
        "sector": payload.sector,
        "from_node": payload.from_node,
        "to_node": payload.to_node,
        "coordinates": payload.coordinates,
        "length_m": payload.length_m,
        "elevation_m": payload.elevation_m,
        "drain_capacity_mm_hr": payload.drain_capacity_mm_hr,
        "baseline_drain_load_pct": payload.baseline_drain_load_pct,
        "past_flood_score": payload.past_flood_score,
        "is_critical_corridor": payload.is_critical_corridor,
    }
    if USING_POSTGRES and len(payload.coordinates) >= 2:
        wkt = "LINESTRING(" + ", ".join(f"{lon} {lat}" for lat, lon in payload.coordinates) + ")"
        kwargs["geom"] = f"SRID=4326;{wkt}"
    street = StreetSegment(**kwargs)
    db.add(street)
    db.commit()
    db.refresh(street)
    return {"id": street.id, "name": street.name, "sector": street.sector}


@app.patch("/api/streets/{street_id}")
def update_street(
    street_id: str, payload: StreetUpdate, db: Session = Depends(get_db)
) -> dict[str, Any]:
    street = db.query(StreetSegment).filter(StreetSegment.id == street_id).first()
    if not street:
        raise HTTPException(status_code=404, detail="Street segment not found")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(street, field, val)
    db.commit()
    db.refresh(street)
    return {
        "id": street.id,
        "name": street.name,
        "drain_capacity_mm_hr": street.drain_capacity_mm_hr,
        "baseline_drain_load_pct": street.baseline_drain_load_pct,
    }


@app.delete("/api/streets/{street_id}")
def delete_street(street_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    street = db.query(StreetSegment).filter(StreetSegment.id == street_id).first()
    if not street:
        raise HTTPException(status_code=404, detail="Street segment not found")
    db.delete(street)
    db.commit()
    return {"deleted": street_id}


# ---------------- Citizen Reports Update & Delete ----------------

@app.patch("/api/reports/{report_id}")
def update_report(
    report_id: str, payload: ReportUpdate, db: Session = Depends(get_db)
) -> dict[str, Any]:
    report = db.query(CitizenReport).filter(CitizenReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if payload.verification_status is not None:
        if payload.verification_status not in ("verified", "pending", "flagged"):
            raise HTTPException(status_code=400, detail="Invalid verification_status")
        report.verification_status = payload.verification_status
        report.verification_reason = f"Manually updated to '{payload.verification_status}' by operator."
    if payload.reported_depth_cm is not None:
        report.reported_depth_cm = payload.reported_depth_cm
    if payload.description is not None:
        report.description = payload.description
    db.commit()
    db.refresh(report)
    return {
        "id": report.id,
        "verification_status": report.verification_status,
        "reported_depth_cm": report.reported_depth_cm,
    }


@app.delete("/api/reports/{report_id}")
def delete_report(report_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    report = db.query(CitizenReport).filter(CitizenReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    # SQLite does not enforce foreign key cascades by default.
    db.query(ReportPhoto).filter_by(report_id=report_id).delete()
    db.delete(report)
    db.commit()
    return {"deleted": report_id}


# ---------------- Locality Alerts Create, Update & Delete ----------------

@app.post("/api/alerts")
def create_alert(payload: AlertCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    alert = LocalityAlert(
        id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
        sector=payload.sector,
        severity=payload.severity,
        title=payload.title,
        message=payload.message,
        trigger_source="authority_manual",
        street_ids=payload.street_ids,
        active=True,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return {
        "id": alert.id,
        "sector": alert.sector,
        "severity": alert.severity,
        "title": alert.title,
        "active": alert.active,
    }


@app.patch("/api/alerts/{alert_id}")
def update_alert(
    alert_id: str, payload: AlertUpdate, db: Session = Depends(get_db)
) -> dict[str, Any]:
    alert = db.query(LocalityAlert).filter(LocalityAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(alert, field, val)
    db.commit()
    db.refresh(alert)
    return {"id": alert.id, "severity": alert.severity, "active": alert.active}


@app.delete("/api/alerts/{alert_id}")
def delete_alert(alert_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    alert = db.query(LocalityAlert).filter(LocalityAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    db.delete(alert)
    db.commit()
    return {"deleted": alert_id}


# ---------------- IoT Sensors CRUD ----------------

@app.get("/api/sensors")
def list_sensors(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return [
        {
            "id": s.id,
            "name": s.name,
            "street_id": s.street_id,
            "sector": s.sector,
            "lat": s.lat,
            "lon": s.lon,
            "baseline_level_cm": s.baseline_level_cm,
            "warning_threshold_cm": s.warning_threshold_cm,
            "critical_threshold_cm": s.critical_threshold_cm,
        }
        for s in db.query(WaterSensor).all()
    ]


@app.post("/api/sensors")
def create_sensor(payload: SensorCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    sid = payload.id or f"SNS-{uuid.uuid4().hex[:5].upper()}"
    kwargs: dict[str, Any] = {
        "id": sid,
        "name": payload.name,
        "street_id": payload.street_id,
        "sector": payload.sector,
        "lat": payload.lat,
        "lon": payload.lon,
        "baseline_level_cm": payload.baseline_level_cm,
        "warning_threshold_cm": payload.warning_threshold_cm,
        "critical_threshold_cm": payload.critical_threshold_cm,
    }
    if USING_POSTGRES:
        kwargs["geom"] = f"SRID=4326;POINT({payload.lon} {payload.lat})"
    sensor = WaterSensor(**kwargs)
    db.add(sensor)
    db.commit()
    return {"id": sensor.id, "name": sensor.name}


@app.patch("/api/sensors/{sensor_id}")
def update_sensor(
    sensor_id: str, payload: SensorUpdate, db: Session = Depends(get_db)
) -> dict[str, Any]:
    sensor = db.query(WaterSensor).filter(WaterSensor.id == sensor_id).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(sensor, field, val)
    db.commit()
    return {"id": sensor.id, "baseline_level_cm": sensor.baseline_level_cm}


@app.delete("/api/sensors/{sensor_id}")
def delete_sensor(sensor_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    sensor = db.query(WaterSensor).filter(WaterSensor.id == sensor_id).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")
    db.delete(sensor)
    db.commit()
    return {"deleted": sensor_id}


# ---------------- Dispatch Units CRUD ----------------

@app.get("/api/authority/units")
def list_units(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return [
        {
            "id": u.id,
            "unit_type": u.unit_type,
            "name": u.name,
            "capacity_label": u.capacity_label,
            "base_sector": u.base_sector,
            "status": u.status,
            "assigned_street_id": u.assigned_street_id,
        }
        for u in db.query(DispatchUnit).all()
    ]


@app.post("/api/authority/units")
def create_unit(payload: UnitCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    uid = payload.id or f"UNIT-{uuid.uuid4().hex[:5].upper()}"
    unit = DispatchUnit(
        id=uid,
        unit_type=payload.unit_type,
        name=payload.name,
        capacity_label=payload.capacity_label,
        base_sector=payload.base_sector,
        base_lat=payload.base_lat,
        base_lon=payload.base_lon,
    )
    db.add(unit)
    db.commit()
    return {"id": unit.id, "name": unit.name, "status": unit.status}


@app.delete("/api/authority/units/{unit_id}")
def delete_unit(unit_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    unit = db.query(DispatchUnit).filter(DispatchUnit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=404, detail="Unit not found")
    db.delete(unit)
    db.commit()
    return {"deleted": unit_id}
