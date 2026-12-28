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

Open [Hackathon demo](http://localhost:5173/?demo) or use the dashboard button. The opening comparison shows minute 50 of a three-hour simulated storm, with 90 mm/hr of rain. Four pumps have run since minute zero on the right map. The left map has no pumps.

1. Point out the flooded street counts. At the opening, 13 of 36 streets have reached 10 cm on the left, compared with 1 on the right. Click a street to compare its water depths.
2. Press **Play storm** to continue. Both maps share rainfall, time, zoom and position. Choose **Expand maps** to hide the sidebar for a larger comparison. The arrows show how much average depth changed in the last five simulated minutes. Drag the timeline back to minute zero to see the dry start. **Reset** restores the opening comparison and default pump sites.
3. Press **Change pump sites**. Use **Clear all**, then select up to four streets on the maps or search for a location such as Sanpada. The first selected street receives the highest-capacity pump. Tap a site again to remove it. **Auto-pick** selects the deepest streets in the current no-pump frame.
4. Leave **Start pumps** set to **From the start** for an immediate comparison. Try 90 minutes to illustrate delayed intervention. The maps match up to the deployment time and diverge as water is removed in subsequent five-minute steps. Press **Apply plan** and resume playback, or **Cancel** to restore the prior plan.

### Live rainfall walkthrough

1. Press **120** to start a 120 mm/hr downpour, or move the slider anywhere from 0 to 150 mm/hr. Playback starts automatically. Both maps receive the same rainfall. Streaks follow gusts and impacts form small ripples over standing water.
2. Let the rain build for about five seconds at 1×. Press **Stop rain** and leave playback running. Rain stops immediately while existing water keeps moving through junctions and draining. Compare the flooded street counts and mean depths.
3. Press **Auto** to resume the scripted storm at the current time. Changing rainfall after rewinding replaces later rainfall choices. **Reset** clears those choices and restores the opening comparison.

Playback compresses three simulated hours into 36 five-minute steps. Each step lasts 1.2 seconds at 1×. The slider changes the simulated rainfall rate, independently of the playback speed. At minute 180, replay or rewind before adjusting rain again. Apply or cancel any pump edits first.

**Watch pumps drain the streets** keeps the current rainfall settings on both maps. Switch between **15**, **45** and **120** mm/hr while the pumps run. Watch the change in average depth and litres removed. Heavy rain can still raise water levels even as pumps slow the rise. **Stop rain** is a separate control. Your selected pumps start immediately if they were scheduled for later. The left map drains naturally. The right map also removes water through pumps and shows the change in average depth. The timeline extends when needed to allow at least 90 minutes of drainage. White currents show junction overflow. Green currents and contracting rings indicate pump intake. The readouts show the largest street transfer on the left and litres removed on the right during the last completed five-minute interval.

Each street has 25 simulated sections. Water collects in illustrative low spots, enters at shared junctions and recedes toward pump intakes. The sections preserve the street model’s total water volume at each step. Animated widths are exaggerated for visibility and do not represent surveyed flood boundaries.

The demo bundles the original 24 Vashi segments plus 12 illustrative links around Sanpada, Turbhe and nearby sectors. Map tiles need internet access. The street network and calculations work without the weather API or database. The demo does not write reports, alerts or dispatches. The model uses equal 350 m² pooling areas, elevation-based catchment factors and simplified overflow at shared junctions. Each pump drains its own site and adjacent segments. The results are uncalibrated and unsuitable for operational planning.

Run `node --test src/demo/storm.test.js src/demo/water.test.js src/demo/rain.test.js` from `frontend` to verify the simulation. Run `python export_demo.py` from `backend` to refresh the bundled street graph after seed changes.

## Vashi demo walkthrough

1. Search for APMC in **Overview**. Select a street to inspect risk drivers, drainage load and estimated water depth. **Watch this street** pins its status in this browser.
2. Open **Simulate** and enable blocked drains at 25 mm/hr. Compare street counts and average depth before and after intervention. Enable **Desilt drains + add pumps** to see the resulting map.
3. Choose **Now** or an hourly forecast to apply its rainfall. Weather refresh preserves manual settings. A sample forecast appears when Open-Meteo is unavailable.
4. Submit an observation in **Reports** and inspect its verification result. **Response** shows locality warnings, fleet assignments and dispatch recommendations.
5. In **Routes**, compare the shortest and risk-weighted paths. Check for remaining high-risk segments on both paths.

The dashboard refreshes every 30 seconds while visible. A severe street or two high-risk streets in one sector trigger a local simulation warning. Reports, dispatches, street drain edits and manual alerts persist in the shared database. Street watch is an in-app indicator only. This prototype uses sample street geometry and synthetic training data. It has no validated flood forecast or real emergency dispatch integration.
