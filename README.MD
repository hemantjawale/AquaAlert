<div align="center">

# Jalrakshak AI

**Street-level flood prediction and response for Navi Mumbai**

Team JSHS · HackCrypt 2.0 · PS-04 · AquaAlert

[**Open the live dashboard ↗**](https://aqua-alert-navy.vercel.app/) &nbsp; · &nbsp; [**Run the flood simulation ↗**](https://aqua-alert-navy.vercel.app/?demo)

</div>

Where should four pumps go when a downpour hits Vashi? Jalrakshak AI lets you test that decision. Run the same storm on two maps, move pumps between streets and watch how the water depth changes at nearby junctions.

[![Floodwater spreads across both maps in steady rain. Four pumps start on the right, where water recedes while flooding continues to spread on the left.](docs/flood-response.gif)](https://aqua-alert-navy.vercel.app/?demo)

**Same storm, different response.** In this recording, rain holds steady at **60 mm/hr**. When four pumps start around minute 55, both maps show 22 flooded streets. By minute 95, the count drops to **10 with pumps** and climbs to **32 without pumps**. The simulation counts a street as flooded at 10 cm of water.

[Try the interactive demo](https://aqua-alert-navy.vercel.app/?demo) · [View a still image of the default 90 mm/hr scenario](docs/storm.jpg)

> [!IMPORTANT]
> This is a hackathon prototype with sample streets, simulated sensors and synthetic training data. Use official alerts and emergency guidance for real floods. The app cannot dispatch real crews.

## Try it in one minute

1. Open the [flood simulation](https://aqua-alert-navy.vercel.app/?demo) and select **Fullscreen**. The left map is the baseline. Your actions affect the right map.
2. Choose **Live pumps → Remove all pumps**, then press **120** to start a downpour. Watch water collect and spread through connected streets.
3. Click a flooded street on the **right map** to deploy a pump. Click its numbered marker to free it, then choose another street. Rain and playback continue throughout.
4. Switch to **45 mm/hr**. Compare the selected street’s depth on both maps. At heavier rainfall, a pump can slow the rise even when it cannot drain the street completely.
5. Select **Stop rain** to watch the remaining water recede. **Auto** resumes the scripted rainfall and **Reset** restores the opening comparison.

White streaks show overflow between streets. Green currents mark pump intakes. Use **Show details** outside fullscreen to inspect the depth chart and individual pump assignments.

## Explore the dashboard

[![Jalrakshak AI dashboard with a Vashi street risk map, ranked locations, rainfall, peak water depth and sensor warnings](docs/dashboard.jpg)](https://aqua-alert-navy.vercel.app/)

| View | What to try |
| --- | --- |
| **Overview** | Search for APMC, select a street and inspect its risk drivers, drain load and estimated depth. |
| **Simulate** | Block drains, change rainfall or simulate a pump failure. Compare the result with preventive desilting and pumping. |
| **Reports** | Review how location, reported depth and nearby sensor readings affect verification. |
| **Response** | Inspect locality alerts, available units and recommended pump or rescue assignments. |
| **Routes** | Compare the shortest route with a risk-weighted alternative and check remaining high-risk segments. |

The dashboard refreshes every 30 seconds while visible. Its first load may take longer while the API wakes up. The [interactive storm](https://aqua-alert-navy.vercel.app/?demo) runs in the browser independently of the API. Both views need internet access for map tiles.

## How the models work

**Dashboard · 24 Vashi streets.** [The risk model](backend/app/services/predictor.py) combines a rules-based score (60%) with a random forest trained on synthetic scenarios (40%). Inputs include rainfall, elevation, drainage capacity, historical flooding and tide conditions. Open-Meteo supplies forecasts, with sample data available if the forecast service is unavailable. Confidence estimates have not been calibrated against local gauge observations.

**Storm simulation · 36 street segments.** [The storm model](frontend/src/demo/storm.js) extends the dashboard network with 12 illustrative links around Sanpada, Turbhe and nearby sectors. It advances in five-minute steps, exchanges overflow at shared junctions and applies pump withdrawals to each intake and its neighbors. Moving a pump preserves the water it already removed.

<details>
<summary><strong>Simulation assumptions and controls</strong></summary>

- The default storm lasts three simulated hours. At 1× speed, each five-minute step takes 1.2 seconds. Manual rainfall ranges from 0 to 150 mm/hr.
- Each street uses a 350 m² pooling area. The animation distributes pooled water along 25 sections per street. Water widths are exaggerated for readability.
- **Watch drainage** keeps the current rainfall and extends playback if needed. Pumped volume covers the last completed five-minute interval.
- Rewind to revisit a decision. Changing an earlier pump assignment replaces later pump changes. The demo does not write reports, alerts or dispatches to the shared database.

</details>

## Run locally

Clone [AquaAlert](https://github.com/hemantjawale/AquaAlert) and open two terminals at the repository root. Use Python 3.12 and a current Node.js LTS release with npm.

**Terminal 1 · FastAPI**

```sh
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 · React and Vite**

```sh
cd frontend
npm ci
npm run dev
```

Open the [local dashboard](http://localhost:5173/), [local simulation](http://localhost:5173/?demo) or [API documentation](http://localhost:8000/docs). The simulation only needs Terminal 2. The API seeds a local SQLite database when `DATABASE_URL` is unset.

<details>
<summary><strong>Run tests and build the frontend</strong></summary>

Run these commands from the repository root. Use a disposable local database for API tests because they create and modify records.

```sh
cd backend
python -m pytest -q
cd ../frontend
node --test src/demo/storm.test.js src/demo/water.test.js src/demo/rain.test.js
npm run build
```

After editing the seed network, run `python export_demo.py` from `backend` to refresh the bundled street graph.

</details>

## Deploy with Neon, Render and Vercel

Use a dedicated demo database. This prototype has unauthenticated write, dispatch and delete endpoints. Use sample data only and add access controls before sharing sensitive information. Local SQLite data and previous files in `backend/uploads` are not copied to Neon.

### 1. Set up Neon

Create a [Neon project](https://console.neon.tech/) near the API service (Singapore by default). Select the intended branch and database in the SQL Editor and run the [PostGIS setup](https://neon.com/docs/extensions/postgis).

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Version();
```

Choose **Connect**, turn off pooling for a direct connection and copy the PostgreSQL URL including SSL options. Use a role that can create tables. The backend selects psycopg2 automatically. Keep this URL in Render's secret settings only.

### 2. Deploy FastAPI on Render

1. In [Render](https://dashboard.render.com/), choose **New → Blueprint** and connect the GitHub repository on branch `main`.
2. Review [render.yaml](render.yaml). It defines a free Python web service in Singapore with `backend` as the root, Uvicorn as the server and `/api/health` as the health check.
3. Set **DATABASE_URL** to the direct Neon URL, without quotes or a variable name prefix. Apply the Blueprint. The first startup creates tables and seeds an empty street network.
4. Open `https://YOUR-SERVICE.onrender.com/api/health`. Check for `"status":"ok"` and `"database":"postgresql+postgis"`. Open `/api/network?rainfall_mm_hr=25&high_tide=false` to verify a database-backed request.

Render requires a PostgreSQL URL. Local development still uses SQLite when the URL is unset. New report photos are stored in the database with a 3 MiB limit per image and count toward your storage quota.

### 3. Deploy React on Vercel

1. [Import the repository](https://vercel.com/new) and select **frontend** as the Root Directory and **Vite** as the framework.
2. Add **RENDER_API_ORIGIN** for Production and any enabled Preview deployments. Use the public Render origin, for example `https://YOUR-SERVICE.onrender.com`, without `/api`. Preview deployments using the same origin share production data.
3. Deploy. [frontend/vercel.json](frontend/vercel.json) configures the static Vite build. Vite includes the public Render URL in the bundle so the browser calls Render directly. Redeploy after changing the origin. Keep database credentials on Render only.
4. Check `/api/health` on the **Render** domain. On the **Vercel** domain, open `/` and verify the dashboard loads streets, then check `/?demo`. The simulation runs in the browser, so it can work even if API routing is broken. Open the dashboard ahead of judging to wake the free API service.

---

Built by **Team JSHS** for **HackCrypt 2.0** · [Live dashboard](https://aqua-alert-navy.vercel.app/) · [Flood simulation](https://aqua-alert-navy.vercel.app/?demo) · Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
