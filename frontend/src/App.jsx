import React, { useEffect, useState } from "react";
import { AlertTriangle, Droplets, Layers } from "lucide-react";
import { api } from "./api";
import AuthorityDashboard from "./components/AuthorityDashboard";
import CitizenReportPanel from "./components/CitizenReportPanel";
import FloodMap from "./components/FloodMap";
import RoutePlanner from "./components/RoutePlanner";
import StormControls from "./components/StormControls";
import StreetInspector from "./components/StreetInspector";

const SEVERITY_BADGE = {
  Low: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  Medium: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  High: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  Severe: "bg-red-500/20 text-red-300 border-red-500/40",
};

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
    setReports(await api.getReports());
    await refreshOperationalState(rainfall, highTide);
    return res;
  };

  const handleUpdateReportStatus = async (reportId, verification_status) => {
    await api.updateReport(reportId, { verification_status });
    setReports(await api.getReports());
    await refreshOperationalState(rainfall, highTide);
  };

  const handleDeleteReport = async (reportId) => {
    await api.deleteReport(reportId);
    setReports(await api.getReports());
    await refreshOperationalState(rainfall, highTide);
  };

  const handleUpdateDrain = async (streetId, baseline_drain_load_pct) => {
    await api.updateStreet(streetId, { baseline_drain_load_pct });
    await refreshOperationalState(rainfall, highTide);
  };

  const handleCreateAlert = async (payload) => {
    await api.createAlert(payload);
    setAlerts(await api.getAlerts());
  };

  const handleResolveAlert = async (alertId) => {
    await api.resolveAlert(alertId);
    setAlerts(await api.getAlerts());
  };

  const handleDeleteAlert = async (alertId) => {
    await api.deleteAlert(alertId);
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
      <header className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 gap-4 z-[1000]">
        <div className="flex items-center gap-2.5">
          <Droplets size={24} className="text-sky-400 shrink-0" />
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-100">
              AquaAlert — Vashi, Navi Mumbai
            </h1>
            <div className="text-xs text-slate-300">
              Street-level flood prediction, crowdsourced verification &amp; emergency routing
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {topAlert && (
            <button
              type="button"
              onClick={() => setActiveTab("authority")}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-600 text-white shadow-sm hover:bg-red-500"
            >
              <AlertTriangle size={13} />
              {alerts.length} Active Alert{alerts.length > 1 ? "s" : ""}: {topAlert.sector}
            </button>
          )}
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
            Simulated Drainage &amp; Sensors
          </span>
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
            SRTM + Open-Meteo + RF
          </span>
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

          <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100 mb-2.5">
              <Layers size={15} className="text-sky-400 shrink-0" />
              <span>Map Layers</span>
            </div>
            <div className="flex gap-5 text-xs text-slate-200">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSensors}
                  onChange={(e) => setShowSensors(e.target.checked)}
                  className="w-4 h-4 accent-sky-400 rounded cursor-pointer shrink-0"
                />
                <span>IoT Sensors ({network.sensors.length})</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showHistory}
                  onChange={(e) => setShowHistory(e.target.checked)}
                  className="w-4 h-4 accent-purple-400 rounded cursor-pointer shrink-0"
                />
                <span>Past Hotspots ({network.historical_spots.length})</span>
              </label>
            </div>
          </div>

          <StreetInspector street={selectedStreet} onUpdateDrain={handleUpdateDrain} />

          {network.model_note && (
            <div className="text-[11px] text-slate-300 px-1 pb-2 leading-relaxed">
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
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 shrink-0">
            {[
              { id: "streets", label: "Streets" },
              { id: "citizen", label: `Citizen (${reports.length})` },
              { id: "authority", label: `Alerts (${alerts.length})` },
              { id: "route", label: "Route" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  activeTab === t.id
                    ? "bg-sky-600 text-white shadow"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "streets" && (
            <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-2">
              <div className="text-sm font-bold text-slate-100">
                Risk-Ranked Streets ({sortedStreets.length})
              </div>
              {sortedStreets.map((st) => (
                <div
                  key={st.id}
                  onClick={() => setSelectedStreetId(st.id)}
                  className={`p-2.5 rounded-lg cursor-pointer transition-colors border ${
                    st.id === selectedStreetId
                      ? "bg-slate-800/95 border-sky-400"
                      : "bg-slate-950/70 border-slate-800 hover:border-slate-600"
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <strong className="text-xs text-slate-100 leading-snug">{st.name}</strong>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-extrabold text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">
                        {st.risk_score}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          SEVERITY_BADGE[st.severity] || ""
                        }`}
                      >
                        {st.severity}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">{st.reason}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "citizen" && (
            <CitizenReportPanel
              streets={network.streets}
              reports={reports}
              rainfall={rainfall}
              highTide={highTide}
              onSubmitReport={handleReportSubmit}
              onUpdateReportStatus={handleUpdateReportStatus}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {activeTab === "authority" && (
            <AuthorityDashboard
              alerts={alerts}
              onResolveAlert={handleResolveAlert}
              onDeleteAlert={handleDeleteAlert}
              onCreateAlert={handleCreateAlert}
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
