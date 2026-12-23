import React, { useEffect, useState } from "react";
import { AlertTriangle, Layers, Shield } from "lucide-react";
import { api } from "./api";
import AuthorityDashboard from "./components/AuthorityDashboard";
import CitizenReportPanel from "./components/CitizenReportPanel";
import FloodMap from "./components/FloodMap";
import RoutePlanner from "./components/RoutePlanner";
import StormControls from "./components/StormControls";
import StreetInspector from "./components/StreetInspector";

const SEVERITY_BADGE = {
  Low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  Medium: "bg-yellow-500/15 text-yellow-300 border-yellow-500/40",
  High: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  Severe: "bg-red-500/15 text-red-300 border-red-500/40",
};

export default function App() {
  const [rainfall, setRainfall] = useState(25);
  const [highTide, setHighTide] = useState(false);
  const [pumpFailure, setPumpFailure] = useState(false);
  const [blockedDrains, setBlockedDrains] = useState(false);
  const [preventiveIntervention, setPreventiveIntervention] = useState(false);
  const [interventionDelta, setInterventionDelta] = useState(null);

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

  const refreshOperationalState = async (rainVal, tideVal, pFail, bDrains, prevInt) => {
    try {
      const [net, alts, auth, delta] = await Promise.all([
        api.getNetwork(rainVal, tideVal, true, {
          pumpFailure: pFail,
          blockedDrains: bDrains,
          preventiveIntervention: prevInt,
        }),
        api.getAlerts(),
        api.getAuthorityRecommendations(rainVal, tideVal),
        api.compareSimulation(rainVal, tideVal, pFail, bDrains),
      ]);
      setNetwork(net);
      setAlerts(alts);
      setAuthorityData(auth);
      setInterventionDelta(delta);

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
    refreshOperationalState(
      rainfall,
      highTide,
      pumpFailure,
      blockedDrains,
      preventiveIntervention
    );
  }, [rainfall, highTide, pumpFailure, blockedDrains, preventiveIntervention]);

  const handleReportSubmit = async (formData) => {
    const res = await api.submitReport(formData);
    setReports(await api.getReports());
    await refreshOperationalState(
      rainfall,
      highTide,
      pumpFailure,
      blockedDrains,
      preventiveIntervention
    );
    return res;
  };

  const handleUpdateReportStatus = async (reportId, verification_status) => {
    await api.updateReport(reportId, { verification_status });
    setReports(await api.getReports());
    await refreshOperationalState(
      rainfall,
      highTide,
      pumpFailure,
      blockedDrains,
      preventiveIntervention
    );
  };

  const handleDeleteReport = async (reportId) => {
    await api.deleteReport(reportId);
    setReports(await api.getReports());
    await refreshOperationalState(
      rainfall,
      highTide,
      pumpFailure,
      blockedDrains,
      preventiveIntervention
    );
  };

  const handleUpdateDrain = async (streetId, baseline_drain_load_pct) => {
    await api.updateStreet(streetId, { baseline_drain_load_pct });
    await refreshOperationalState(
      rainfall,
      highTide,
      pumpFailure,
      blockedDrains,
      preventiveIntervention
    );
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
      <header className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d] gap-4 z-[1000]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
            <Shield size={18} className="text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wide text-slate-100 uppercase">
                Jalrakshak AI
              </h1>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#0d1117] border border-[#30363d] text-slate-300 font-medium">
                Vashi Ward Pilot • PS-04
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              01 Predict → 02 Simulate Drainage Twin → 03 Coordinate Response
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {topAlert && (
            <button
              type="button"
              onClick={() => setActiveTab("authority")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold bg-red-600 text-white hover:bg-red-500"
            >
              <AlertTriangle size={13} />
              {alerts.length} Active Alert{alerts.length > 1 ? "s" : ""}: {topAlert.sector}
            </button>
          )}
          <span className="px-2 py-0.5 rounded text-[11px] bg-[#0d1117] text-slate-300 border border-[#30363d]">
            Simulated Drainage &amp; Sensors
          </span>
          <span className="px-2 py-0.5 rounded text-[11px] bg-[#0d1117] text-slate-300 border border-[#30363d]">
            SRTM + Open-Meteo + ML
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
            pumpFailure={pumpFailure}
            onPumpFailureChange={setPumpFailure}
            blockedDrains={blockedDrains}
            onBlockedDrainsChange={setBlockedDrains}
            preventiveIntervention={preventiveIntervention}
            onPreventiveChange={setPreventiveIntervention}
            interventionDelta={interventionDelta}
            weather={weather}
            onSyncWeather={syncWeather}
            summary={network.summary}
            loadingWeather={loadingWeather}
          />

          <div className="ops-panel">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200 mb-2">
              <Layers size={14} className="text-blue-400 shrink-0" />
              <span>GIS Map Layers</span>
            </div>
            <div className="flex gap-5 text-xs text-slate-200">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSensors}
                  onChange={(e) => setShowSensors(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 rounded cursor-pointer shrink-0"
                />
                <span>IoT Sensors ({network.sensors.length})</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showHistory}
                  onChange={(e) => setShowHistory(e.target.checked)}
                  className="w-4 h-4 accent-purple-500 rounded cursor-pointer shrink-0"
                />
                <span>Past Hotspots ({network.historical_spots.length})</span>
              </label>
            </div>
          </div>

          <StreetInspector street={selectedStreet} onUpdateDrain={handleUpdateDrain} />

          {network.model_note && (
            <div className="text-[11px] text-slate-400 px-1 pb-2 leading-relaxed">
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
          <div className="grid grid-cols-4 gap-1 p-1 rounded bg-[#0d1117] border border-[#30363d] shrink-0">
            {[
              { id: "streets", label: "Risk Rank" },
              { id: "citizen", label: `Reports (${reports.length})` },
              { id: "authority", label: `Response (${alerts.length})` },
              { id: "route", label: "Routing" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1.5 px-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  activeTab === t.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:text-white hover:bg-[#161b22]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "streets" && (
            <div className="ops-panel flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <span className="ops-section-label">
                  03 Respond • Vulnerable Streets ({sortedStreets.length})
                </span>
              </div>
              {sortedStreets.map((st) => (
                <div
                  key={st.id}
                  onClick={() => setSelectedStreetId(st.id)}
                  className={`p-2.5 rounded cursor-pointer transition-colors border ${
                    st.id === selectedStreetId
                      ? "bg-[#161b22] border-blue-500"
                      : "bg-[#161b22]/50 border-[#30363d] hover:border-slate-500"
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <strong className="text-xs text-slate-100 leading-snug">{st.name}</strong>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-slate-200 bg-[#0d1117] border border-[#30363d] px-1.5 py-0.5 rounded">
                        {st.risk_score}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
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
