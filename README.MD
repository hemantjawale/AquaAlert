# JALRAKSHAK AI — Street-Level Flood Intelligence & Digital Twin (PS-04)

**Team:** JSHS (HackCrypt 2.0) • **Pilot Ward:** Vashi, Navi Mumbai (`19.0771° N, 72.9986° E`)

**Jalrakshak AI** is a shared operating picture for citizens, municipal teams, and emergency responders:
- **01 PREDICT:** Combines Open-Meteo rainfall forecasts, SRTM-inspired elevation, simulated IoT drain levels, and verified citizen reports to score street-level flood risk **with uncertainty (`±`) & confidence (`%`)**.
- **02 SIMULATE (Drainage Digital Twin):** Models drain overflow and lets operators test **pump failures**, **silt-blocked drains**, and **before-vs-after preventive interventions** before deployment.
- **03 RESPOND:** Ranks vulnerable corridors, dispatches dewatering pumps & rescue squads, fires corroborated locality alerts, and computes **flood-safe emergency/commuter routes**.

---

## Technical Flow (Signals → Action)

1. **Data Sources:** Open-Meteo API, simulated IoT drain gauges, SRTM terrain, simulated storm drainage capacities, and crowdsourced citizen reports.
2. **Data Pipeline:** FastAPI ingestion, validation, geotagging, and PostGIS/SQLite persistence with full CRUD APIs.
3. **Risk Forecast:** 60/40 ensemble of transparent drainage/elevation rules + tree-ensemble ML producing risk score, severity (`Low` / `Medium` / `High` / `Severe`), and confidence interval.
4. **Drainage Twin:** Interactive scenario testing (`pump_failure`, `blocked_drains`, `preventive_intervention`, `/api/simulate/compare`).
5. **Decision Engine:** Risk-weighted Dijkstra routing and pump/rescue dispatch optimization.
6. **Action Layer:** Municipal GIS command-center dashboard with verified alerts and feedback loop.

---

## Data Transparency

- **Simulated Drainage & IoT Sensors:** Ward-level storm drain capacities and ultrasonic sensor telemetry are simulated and explicitly labeled in the UI and API.
- **Synthetic ML Scenarios:** The tree-ensemble model is trained on synthetic rule-derived scenarios; synthetic validation accuracy is deliberately not quoted as real-world gauge accuracy.

---

## Quickstart

```powershell
# Backend (FastAPI)
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (React + Vite + Leaflet)
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173/`.
