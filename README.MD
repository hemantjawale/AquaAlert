# AquaAlert — Street-Level Flood Intelligence for Vashi, Navi Mumbai

**AquaAlert** is a unified flood-intelligence web platform built for **Vashi, Navi Mumbai** (`19.0771° N, 72.9986° E`) that answers three operational questions in real time:
1. **Which street will flood?** — 24 mapped street segments across Vashi Sectors 1–19, Palm Beach Road, Sion-Panvel Expressway, and APMC Market.
2. **How badly?** — Street-level **Low / Medium / High / Severe** risk scores, predicted water depth (cm), and human-readable explanations (e.g., *"Low elevation (2.2m), drain at 100% capacity (simulated), 75 mm/hr rain, creek high-tide backflow"*).
3. **What to do about it?** — Automated locality alerts, NMMC dewatering pump & rescue team dispatch recommendations, and flood-safe Dijkstra routing that detours around inundated streets.

---

## Architecture & Tech Stack

- **Frontend:** React 18, Vite, Leaflet (`react-leaflet`), Lucide icons
- **Backend:** FastAPI, SQLAlchemy, GeoAlchemy2
- **Database:** PostgreSQL + PostGIS (`docker-compose.yml`), with automatic zero-config SQLite fallback for local development
- **Prediction:** Physics/drainage rule-based scorer blended (60/40) with a `scikit-learn` Random Forest regressor
- **Weather:** Live hourly rainfall forecast from **Open-Meteo** with interactive storm & high-tide simulation controls

---

## Data Transparency & Simulation Notes

- **Drainage & IoT Sensors (Simulated):** Ward-level stormwater drain capacities, baseline silt/load percentages, and ultrasonic water-level sensor readings are **simulated** and explicitly labeled as simulated in both the API and UI.
- **ML Model Labels (Synthetic):** The Random Forest regressor is trained on synthetic scenarios derived from the domain elevation/drainage heuristics to demonstrate ensemble feature weighting. Because it is not trained on historical municipal gauge records, synthetic validation accuracy is deliberately **not** quoted as real-world accuracy.
- **Elevation & Streets:** Street alignments reflect Vashi's real road network and SRTM-inspired coastal elevations (2.2m–9.5m).

---

## Quickstart

### 1. Optional: Start PostgreSQL + PostGIS
```bash
docker compose up -d
# Then set DATABASE_URL=postgresql+psycopg2://aquaalert:aquaalert_dev@localhost:5432/aquaalert
```
*(If `DATABASE_URL` is omitted, the backend automatically uses a local SQLite database `backend/aquaalert.db`.)*

### 2. Run the FastAPI Backend
```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Run the React + Leaflet Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 4. Run Backend Tests
```bash
cd backend
python -m pytest -v
```

---

## Demo Walkthrough

1. **Storm Simulation:** Drag the **Simulated Rainfall** slider up to `75 mm/hr` (or click *Cloudburst*) and toggle **Vashi Creek High Tide**. Low-lying streets (APMC Underpass, Palm Beach Mini Seashore, Turbhe Naka) immediately turn Orange/Red with updated reasons and water depths.
2. **Street-Level Explainability:** Click any street on the map or in the **Streets** tab to inspect its elevation, simulated drain load bar, rule vs. Random Forest score, and recommended action.
3. **Citizen Report & Auto-Verification:** Open the **Citizen** tab, select a street, enter water depth + description (with optional photo), and submit. The backend cross-verifies the report against nearby reports, IoT sensor levels, rainfall intensity, and elevation—and fires a **Locality Alert** if corroborated.
4. **Authority Dispatch:** Open the **Authority** tab to view active locality alerts and ranked NMMC pump/rescue deployment suggestions, then click **Dispatch** to assign units.
5. **Flood-Safe Routing:** Open the **Safe Route** tab (e.g., *Vashi Railway Station* → *APMC Grain Market East*) to compare the standard shortest path (dashed red) against the flood-avoiding detour (solid cyan) and see which flooded streets were avoided.
