"""Database configuration supporting PostgreSQL+PostGIS with zero-config SQLite fallback."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'aquaalert.db').as_posix()}"

def database_url(raw: str, *, hosted: bool) -> URL:
    if not raw.strip() and not hosted:
        return make_url(DEFAULT_SQLITE_URL)
    try:
        url = make_url(raw.strip())
        if url.drivername in {"postgres", "postgresql", "postgresql+psycopg2"} and url.host and url.database:
            # Preserve Neon SSL and channel binding options across SQLAlchemy versions.
            return url.set(drivername="postgresql+psycopg2")
    except (ArgumentError, ValueError):
        pass
    raise RuntimeError("Set DATABASE_URL to the PostgreSQL connection string from Neon.")

DATABASE_URL = database_url(os.getenv("DATABASE_URL", ""), hosted=os.getenv("RENDER") == "true")
USING_POSTGRES = DATABASE_URL.get_backend_name() == "postgresql"
connect_args = {"check_same_thread": False} if not USING_POSTGRES else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=USING_POSTGRES)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    """Create tables and enable PostGIS extension when using PostgreSQL."""
    if USING_POSTGRES:
        with engine.begin() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis;"))
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
