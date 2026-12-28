"""Run from backend to refresh the offline hackathon street graph."""
import json
from pathlib import Path

from app.seed_data import NODES, STREET_SPECS, _coords_for

# Illustrative demo extensions only. These are not surveyed roads or dispatch routes.
EXTRA_NODES = {
    "N_SANPADA": [19.0657, 73.0127],
    "N_SEC30": [19.0614, 73.0050],
    "N_SEC19": [19.0793, 73.0100],
    "N_SEC15": [19.0680, 72.9941],
    "N_SEC7": [19.0837, 72.9934],
    "N_TURBHE_STN": [19.0710, 73.0164],
}
# Name, endpoints, elevation, drain capacity, existing load.
EXTRA_LINKS = [
    ("Sanpada Station Approach", "N_HWY_S", "N_SANPADA", 3.2, 42, 76),
    ("Sanpada - Turbhe Station Road", "N_SANPADA", "N_TURBHE_STN", 4.3, 50, 60),
    ("Turbhe Station - Naka Road", "N_TURBHE_STN", "N_TURBHE", 3.1, 41, 72),
    ("Sector 30A - Inorbit Road", "N_SEC30", "N_INORBIT", 4.6, 54, 45),
    ("Sector 30A - Sanpada Link", "N_SEC30", "N_SANPADA", 5.3, 65, 37),
    ("APMC West - Sector 19 Road", "N_APMC_W", "N_SEC19", 2.7, 33, 77),
    ("Sector 19 - Vashi Plaza Link", "N_SEC19", "N_VASHI_PLAZA", 4.7, 54, 55),
    ("Sector 19 - Grain Market Road", "N_SEC19", "N_APMC_E", 3.3, 39, 68),
    ("Sector 15 - Seashore Link", "N_SEC15", "N_PALM_M", 2.8, 36, 74),
    ("Sector 15 - Market Road", "N_SEC15", "N_SEC17", 3.5, 44, 64),
    ("Sector 7 - Sector 9 Link", "N_SEC7", "N_SEC9", 5.4, 65, 47),
    ("Sector 7 - Palm Beach Approach", "N_SEC7", "N_PALM_N", 4.0, 48, 58),
]


def extra_streets():
    points = {key: [n["lat"], n["lon"]] for key, n in NODES.items()}
    points.update(EXTRA_NODES)
    for index, (name, u, v, elevation, capacity, load) in enumerate(EXTRA_LINKS, 1):
        yield {
            "id": f"DEMO-{index:02d}",
            "name": name,
            "nodes": [u, v],
            "coordinates": [points[u], points[v]],
            "elevation": elevation,
            "capacity": capacity,
            "load": load,
        }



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
    rows.extend(json.dumps(s) for s in extra_streets())
    target.write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8")

