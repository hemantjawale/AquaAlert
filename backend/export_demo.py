"""Run from backend to refresh the offline hackathon street graph."""
import json
from pathlib import Path

from app.seed_data import STREET_SPECS, _coords_for


def export_street(spec):
    coordinates, _ = _coords_for(spec["u"], spec["v"], spec.get("mid"))
    return {
        "id": spec["id"],
        "name": spec["name"],
        "nodes": [spec["u"], spec["v"]],
        "coordinates": coordinates,
        "elevation": spec["elevation_m"],
        "capacity": spec["drain_capacity_mm_hr"],
        "load": spec["baseline_drain_load_pct"],
    }


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[1] / "frontend/src/demo/streets.json"
    rows = [json.dumps(export_street(s)) for s in STREET_SPECS]
    target.write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8")

