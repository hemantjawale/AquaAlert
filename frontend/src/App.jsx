import React, { useEffect, useState } from "react";
import { AlertTriangle, Droplets, Layers } from "lucide-react";
import { api } from "./api";
import AuthorityDashboard from "./components/AuthorityDashboard";
import CitizenReportPanel from "./components/CitizenReportPanel";
import FloodMap from "./components/FloodMap";
import RoutePlanner from "./components/RoutePlanner";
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
  const [nodes, setNodes] = useState([]);
  const [reports, setReports] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [authorityData, setAuthorityData] = useState(null);
  const [routeData, setRouteData] = useState(null);
  const [lastRouteQuery, setLastRouteQuery] = useState(null);

  const [selectedStreetId, setSelectedStreetId] = useState("ST-01");
  const [activeTab, setActiveTab] = useState("streets");
  const [showSensors, setShowSensors] = useState(true);
  const [showHistory, setShowHistory] = useState(true);

  const refreshOperationalState = async (rainVal, tideVal) => {
    try {
      const [net, alts, auth] = await Promise.all([
        api.getNetwork(rainVal, tideVal, true),
        api.getAlerts(),
        api.getAuthorityRecommendations(rainVal, tideVal),
      ]);
      setNetwork(net);
      setAlerts(alts);
      setAuthorityData(auth);

      if (lastRouteQuery) {
        const rt = await api.getRoute(
          lastRouteQuery.origin,
          lastRouteQuery.destination,
          rainVal,
          tideVal
        );
        setRouteData(rt);
      }
    } catch (err) {
      console.error("Failed to refresh state:", err);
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
    api.getNodes().then(setNodes).catch(console.error);
    api.getReports().then(setReports).catch(console.error);
  }, []);

  useEffect(() => {
    refreshOperationalState(rainfall, highTide);
  }, [rainfall, highTide]);

  const handleReportSubmit = async (formData) => {
    const res = await api.submitReport(formData);
    const updatedReports = await api.getReports();
    setReports(updatedReports);
    await refreshOperationalState(rainfall, highTide);
    return res;
  };

  const handleResolveAlert = async (alertId) => {
    await api.resolveAlert(alertId);
    setAlerts(await api.getAlerts());
  };

  const handleDispatch = async (unitId, streetId, action) => {
    await api.dispatchUnit(unitId, streetId, action);
    setAuthorityData(await api.getAuthorityRecommendations(rainfall, highTide));
  };

  const handleFindRoute = async (origin, destination) => {
    const rt = await api.getRoute(origin, destination, rainfall, highTide);
    setRouteData(rt);
    setLastRouteQuery({ origin, destination });
  };

  const selectedStreet =
    network.streets.find((s) => s.id === selectedStreetId) || network.streets[0] || null;
  const sortedStreets = [...network.streets].sort((a, b) => b.risk_score - a.risk_score);
  const topAlert = alerts[0];

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <Droplets size={24} color="#38bdf8" />
          <div>
            <h1>AquaAlert — Vashi, Navi Mumbai</h1>
            <div className="brand-sub">
              Which street will flood, how badly, and what to do about it
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {topAlert && (
            <button
              className="pill"
              style={{
                background: "rgba(239, 68, 68, 0.18)",
                color: "#fca5a5",
                borderColor: "rgba(239, 68, 68, 0.45)",
                cursor: "pointer",
              }}
              onClick={() => setActiveTab("authority")}
            >
              <AlertTriangle size={13} />
              {alerts.length} Active Alert{alerts.length > 1 ? "s" : ""}: {topAlert.sector}
            </button>
          )}
          <span className="pill simulated">Simulated Drainage &amp; Sensors</span>
          <span className="pill">SRTM + Open-Meteo + RF</span>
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

          {network.model_note && (
            <div style={{ fontSize: "0.69rem", color: "#64748b", padding: "0 4px" }}>
              {network.model_note}
            </div>
          )}
        </aside>

        <FloodMap
          streets={network.streets}
          sensors={network.sensors}
          reports={reports}
          historicalSpots={network.historical_spots}
          selectedStreetId={selectedStreetId}
          onSelectStreet={(st) => setSelectedStreetId(st.id)}
          routeData={routeData}
          showSensors={showSensors}
          showHistory={showHistory}
        />

        <aside className="sidebar-right">
          <div className="tabs" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            <button
              className={`tab ${activeTab === "streets" ? "active" : ""}`}
              onClick={() => setActiveTab("streets")}
            >
              Streets
            </button>
            <button
              className={`tab ${activeTab === "citizen" ? "active" : ""}`}
              onClick={() => setActiveTab("citizen")}
            >
              Citizen ({reports.length})
            </button>
            <button
              className={`tab ${activeTab === "authority" ? "active" : ""}`}
              onClick={() => setActiveTab("authority")}
            >
              Authority ({alerts.length})
            </button>
            <button
              className={`tab ${activeTab === "route" ? "active" : ""}`}
              onClick={() => setActiveTab("route")}
            >
              Safe Route
            </button>
          </div>

          {activeTab === "streets" && (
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
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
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
          )}

          {activeTab === "citizen" && (
            <CitizenReportPanel
              streets={network.streets}
              reports={reports}
              rainfall={rainfall}
              highTide={highTide}
              onSubmitReport={handleReportSubmit}
            />
          )}

          {activeTab === "authority" && (
            <AuthorityDashboard
              alerts={alerts}
              onResolveAlert={handleResolveAlert}
              authorityData={authorityData}
              onDispatch={handleDispatch}
            />
          )}

          {activeTab === "route" && (
            <RoutePlanner
              nodes={nodes}
              routeData={routeData}
              onFindRoute={handleFindRoute}
              onClearRoute={() => {
                setRouteData(null);
                setLastRouteQuery(null);
              }}
            />
          )}
        </aside>
      </main>
    </>
  );
}
