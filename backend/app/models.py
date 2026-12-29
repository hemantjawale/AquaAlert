"""SQLAlchemy + PostGIS-compatible ORM models for AquaAlert."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, USING_POSTGRES

if USING_POSTGRES:
    from geoalchemy2 import Geometry


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StreetSegment(Base):
    """A street segment in Vashi, Navi Mumbai with elevation, drain & flood metadata."""

    __tablename__ = "street_segments"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False)
    from_node: Mapped[str] = mapped_column(String(32), nullable=False)
    to_node: Mapped[str] = mapped_column(String(32), nullable=False)
    # List of [lat, lon] coordinate pairs representing the street polyline
    coordinates: Mapped[list[list[float]]] = mapped_column(JSON, nullable=False)
    length_m: Mapped[float] = mapped_column(Float, nullable=False)
    # SRTM-derived elevation in meters above mean sea level
    elevation_m: Mapped[float] = mapped_column(Float, nullable=False)
    # Simulated drainage capacity (mm/hr) and baseline blockage/load (%)
    drain_capacity_mm_hr: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_drain_load_pct: Mapped[float] = mapped_column(Float, nullable=False)
    # Historical flood frequency (0-5 scale) & critical infrastructure flag
    past_flood_score: Mapped[float] = mapped_column(Float, default=0.0)
    is_critical_corridor: Mapped[bool] = mapped_column(Boolean, default=False)
    surface_type: Mapped[str] = mapped_column(String(32), default="asphalt")

    if USING_POSTGRES:
        geom: Mapped[Any] = mapped_column(
            Geometry(geometry_type="LINESTRING", srid=4326), nullable=True
        )


class WaterSensor(Base):
    """Simulated IoT ultrasonic water-level sensor in storm drains / underpasses."""

    __tablename__ = "water_sensors"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    street_id: Mapped[str] = mapped_column(String(32), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_level_cm: Mapped[float] = mapped_column(Float, default=12.0)
    warning_threshold_cm: Mapped[float] = mapped_column(Float, default=45.0)
    critical_threshold_cm: Mapped[float] = mapped_column(Float, default=80.0)

    if USING_POSTGRES:
        geom: Mapped[Any] = mapped_column(
            Geometry(geometry_type="POINT", srid=4326), nullable=True
        )


class HistoricalFloodSpot(Base):
    """Known past waterlogging hotspots in Vashi, Navi Mumbai."""

    __tablename__ = "historical_flood_spots"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    street_id: Mapped[str] = mapped_column(String(32), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    max_recorded_depth_cm: Mapped[float] = mapped_column(Float, nullable=False)
    last_year: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="")


class CitizenReport(Base):
    """Citizen-submitted waterlogging report with automated verification status."""

    __tablename__ = "citizen_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    street_id: Mapped[str] = mapped_column(String(32), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    reporter_name: Mapped[str] = mapped_column(String(80), default="Anonymous Citizen")
    reported_depth_cm: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    photo_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verification_status: Mapped[str] = mapped_column(
        String(24), default="pending"
    )  # verified | pending | flagged
    confidence_score: Mapped[float] = mapped_column(Float, default=0.0)
    verification_reason: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    if USING_POSTGRES:
        geom: Mapped[Any] = mapped_column(
            Geometry(geometry_type="POINT", srid=4326), nullable=True
        )


class ReportPhoto(Base):
    """Keep evidence out of the report rows loaded for every risk calculation."""

    __tablename__ = "report_photos"
    report_id: Mapped[str] = mapped_column(
        ForeignKey("citizen_reports.id", ondelete="CASCADE"), primary_key=True
    )
    content: Mapped[bytes] = mapped_column(LargeBinary)


class LocalityAlert(Base):
    """Active flood alerts fired for Vashi sectors/localities."""

    __tablename__ = "locality_alerts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    sector: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)  # High | Severe
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    trigger_source: Mapped[str] = mapped_column(String(48), nullable=False)
    street_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DispatchUnit(Base):
    """NMMC dewatering pumps and rescue teams available for deployment."""

    __tablename__ = "dispatch_units"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    unit_type: Mapped[str] = mapped_column(String(24), nullable=False)  # pump | rescue
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    capacity_label: Mapped[str] = mapped_column(String(64), nullable=False)
    base_sector: Mapped[str] = mapped_column(String(64), nullable=False)
    base_lat: Mapped[float] = mapped_column(Float, nullable=False)
    base_lon: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default="standby"
    )  # standby | dispatched
    assigned_street_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    assigned_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
