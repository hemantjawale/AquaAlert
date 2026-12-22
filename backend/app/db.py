"""Database configuration supporting PostgreSQL+PostGIS with zero-config SQLite fallback."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'aquaalert.db').as_posix()}"

RAW_DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
USING_POSTGRES = RAW_DATABASE_URL.startswith("postgresql")
DATABASE_URL = RAW_DATABASE_URL if USING_POSTGRES else DEFAULT_SQLITE_URL

connect_args = {"check_same_thread": False} if not USING_POSTGRES else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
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
