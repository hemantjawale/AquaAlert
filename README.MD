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

# Frontend (open a second terminal at the repository root)
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173/`.

## Hackathon presentation

Open [Hackathon demo](http://localhost:5173/?demo) or use the dashboard button. The animation takes about 43 seconds at 1x, plus time for discussion.

1. Press **Start storm**. Rain builds to 90 mm/hr. Each step represents five minutes. Watch streets light up as they cross the demo threshold of 10 cm. Select any street to follow its depth and incoming overflow.
2. At the automatic 90-minute pause, 20 of 24 streets have flooded. Invite a judge to pick one to four streets on either map or in the ranked list. The right map previews the plan. The first site receives the highest-capacity pump. Tap a site again to remove it, or use **Auto-pick deepest** to fill all four slots.
3. Click **Deploy** to resume. Compare the two maps side by side. They share rainfall, time, zoom and position. The left map always shows the storm without pumps. Select a street after deployment to compare its depth on both maps.
4. At 180 minutes, use **Edit plan** to return to the original deployment time. Change the sites and deploy again. For a reference run, auto-picking at 90 minutes produces a final mean depth of 4.3 cm and 1 flooded street, compared with 25.5 cm and 24 streets without pumps. Manual choices can produce different outcomes.
5. Reset to try an earlier deployment, or press **Continue** at the pause to skip deployment. Scrub the timeline to revisit a moment.

The browser uses bundled Vashi seed streets. Map tiles need internet access, but street geometry, controls and calculations work without the weather API or database. No reports, alerts or fleet assignments are written. The illustrative model uses equal 350 m² pooling areas, elevation-based catchment factors and simplified overflow at shared junctions. Each pump removes water from its own site and adjacent segments. Results are uncalibrated and unsuitable for operational planning.

Run `node --test src/demo/storm.test.js` from `frontend` to verify the simulation. Run `python export_demo.py` from `backend` to refresh the bundled street graph after seed changes.

## Vashi demo walkthrough

1. Search for APMC in **Overview**. Select a street to inspect risk drivers, drainage load and estimated water depth. **Watch this street** pins its status in this browser.
2. Open **Simulate** and enable blocked drains at 25 mm/hr. Compare street counts and average depth before and after intervention. Enable **Desilt drains + add pumps** to see the resulting map.
3. Choose **Now** or an hourly forecast to apply its rainfall. Weather refresh preserves manual settings. A sample forecast appears when Open-Meteo is unavailable.
4. Submit an observation in **Reports** and inspect its verification result. **Response** shows locality warnings, fleet assignments and dispatch recommendations.
5. In **Routes**, compare the shortest and risk-weighted paths. Check for remaining high-risk segments on both paths.

The dashboard refreshes every 30 seconds while visible. A severe street or two high-risk streets in one sector trigger a local simulation warning. Reports, dispatches, street drain edits and manual alerts persist in the shared database. Street watch is an in-app indicator only. This prototype uses sample street geometry and synthetic training data. It has no validated flood forecast or real emergency dispatch integration.
