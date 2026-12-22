import React, { useEffect, useState } from "react";
import { Droplets, Layers } from "lucide-react";
import { api } from "./api";
import FloodMap from "./components/FloodMap";
import StormControls from "./components/StormControls";
import StreetInspector from "./components/StreetInspector";

export default function App() {
  const [rainfall, setRainfall] = useState(25);
  const [highTide, setHighTide] = useState(false);
  const [weather, setWeather] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [network, setNetwork] = useState({
    streets: [],
    sensors: [],
    historical_spots: [],
    summary: null,
    model_note: "",
  });
  const [reports, setReports] = useState([]);
  const [selectedStreetId, setSelectedStreetId] = useState("ST-01");
  const [showSensors, setShowSensors] = useState(true);
  const [showHistory, setShowHistory] = useState(true);

  const loadNetwork = async (rainVal, tideVal) => {
    try {
      const data = await api.getNetwork(rainVal, tideVal, true);
      setNetwork(data);
    } catch (err) {
      console.error("Failed to load network:", err);
    }
  };

  const syncWeather = async () => {
    setLoadingWeather(true);
    try {
      const w = await api.getWeather();
      setWeather(w);
      if (typeof w.current_rain_mm_hr === "number") {
        setRainfall(Math.round(w.current_rain_mm_hr));
      }
    } catch (err) {
      console.error("Weather fetch failed:", err);
    } finally {
      setLoadingWeather(false);
    }
  };

  useEffect(() => {
    syncWeather();
    api.getReports().then(setReports).catch(console.error);
  }, []);

  useEffect(() => {
    loadNetwork(rainfall, highTide);
  }, [rainfall, highTide]);

  const selectedStreet =
    network.streets.find((s) => s.id === selectedStreetId) || network.streets[0] || null;

  const sortedStreets = [...network.streets].sort((a, b) => b.risk_score - a.risk_score);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <Droplets size={24} color="#38bdf8" />
          <div>
            <h1>AquaAlert — Vashi, Navi Mumbai</h1>
            <div className="brand-sub">
              Street-Level Flood Prediction, Citizen Verification & Emergency Dispatch
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="pill simulated">Simulated Drainage &amp; IoT Sensors</span>
          <span className="pill">SRTM + Open-Meteo + RF Ensemble</span>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          <StormControls
            rainfall={rainfall}
            onRainfallChange={setRainfall}
            highTide={highTide}
            onHighTideChange={setHighTide}
            weather={weather}
            onSyncWeather={syncWeather}
            summary={network.summary}
            loadingWeather={loadingWeather}
          />

          <div className="card">
            <div className="card-title">
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Layers size={15} color="#38bdf8" />
                Map Layers
              </span>
            </div>
            <div style={{ display: "flex", gap: 14, fontSize: "0.78rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showSensors}
                  onChange={(e) => setShowSensors(e.target.checked)}
                />
                IoT Sensors ({network.sensors.length})
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showHistory}
                  onChange={(e) => setShowHistory(e.target.checked)}
                />
                Past Hotspots ({network.historical_spots.length})
              </label>
            </div>
          </div>

          <StreetInspector street={selectedStreet} />
        </aside>

        <FloodMap
          streets={network.streets}
          sensors={network.sensors}
          reports={reports}
          historicalSpots={network.historical_spots}
          selectedStreetId={selectedStreetId}
          onSelectStreet={(st) => setSelectedStreetId(st.id)}
          routeData={null}
          showSensors={showSensors}
          showHistory={showHistory}
        />

        <aside className="sidebar-right">
          <div className="card">
            <div className="card-title">
              <span>Risk-Ranked Streets ({sortedStreets.length})</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sortedStreets.map((st) => (
                <div
                  key={st.id}
                  className={`street-list-item ${st.id === selectedStreetId ? "selected" : ""}`}
                  onClick={() => setSelectedStreetId(st.id)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "0.8rem" }}>{st.name}</strong>
                    <span className={`badge badge-${st.severity}`}>{st.severity}</span>
                  </div>
                  <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginTop: 3 }}>
                    {st.reason}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
