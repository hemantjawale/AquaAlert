import React, { useEffect, useState } from "react";
import { Card, CardBody, CardHeader, Checkbox, Chip, Tab, Tabs } from "@heroui/react";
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
      <header className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 gap-4 z-[1000]">
        <div className="flex items-center gap-2.5">
          <Droplets size={24} className="text-sky-400" />
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-100">
              AquaAlert — Vashi, Navi Mumbai
            </h1>
            <div className="text-xs text-slate-400">
              Which street will flood, how badly, and what to do about it
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {topAlert && (
            <Chip
              size="sm"
              color="danger"
              variant="flat"
              startContent={<AlertTriangle size={13} />}
              className="cursor-pointer font-semibold"
              onClick={() => setActiveTab("authority")}
            >
              {alerts.length} Active Alert{alerts.length > 1 ? "s" : ""}: {topAlert.sector}
            </Chip>
          )}
          <Chip size="sm" color="warning" variant="flat" className="font-semibold">
            Simulated Drainage &amp; Sensors
          </Chip>
          <Chip size="sm" color="primary" variant="flat" className="font-semibold">
            SRTM + Open-Meteo + RF
          </Chip>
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

          <Card className="bg-slate-900/90 border border-slate-700/80">
            <CardHeader className="text-sm font-bold flex items-center gap-2 pb-1">
              <Layers size={15} className="text-sky-400" />
              Map Layers
            </CardHeader>
            <CardBody className="flex-row gap-4 pt-1">
              <Checkbox size="sm" isSelected={showSensors} onValueChange={setShowSensors}>
                <span className="text-xs">IoT Sensors ({network.sensors.length})</span>
              </Checkbox>
              <Checkbox size="sm" isSelected={showHistory} onValueChange={setShowHistory}>
                <span className="text-xs">Past Hotspots ({network.historical_spots.length})</span>
              </Checkbox>
            </CardBody>
          </Card>

          <StreetInspector street={selectedStreet} />

          {network.model_note && (
            <div className="text-[11px] text-slate-500 px-1">{network.model_note}</div>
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
          <Tabs
            fullWidth
            size="sm"
            color="primary"
            selectedKey={activeTab}
            onSelectionChange={(key) => setActiveTab(String(key))}
          >
            <Tab key="streets" title="Streets" />
            <Tab key="citizen" title={`Citizen (${reports.length})`} />
            <Tab key="authority" title={`Authority (${alerts.length})`} />
            <Tab key="route" title="Safe Route" />
          </Tabs>

          {activeTab === "streets" && (
            <Card className="bg-slate-900/90 border border-slate-700/80">
              <CardHeader className="text-sm font-bold pb-1">
                Risk-Ranked Streets ({sortedStreets.length})
              </CardHeader>
              <CardBody className="gap-2 pt-2">
                {sortedStreets.map((st) => (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStreetId(st.id)}
                    className={`p-2.5 rounded-lg cursor-pointer transition-colors border ${
                      st.id === selectedStreetId
                        ? "bg-slate-800/90 border-sky-400"
                        : "bg-slate-950/60 border-slate-800 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <strong className="text-xs text-slate-100">{st.name}</strong>
                      <Chip
                        size="sm"
                        variant="flat"
                        color={
                          st.severity === "Severe"
                            ? "danger"
                            : st.severity === "Low"
                            ? "success"
                            : "warning"
                        }
                        className={
                          st.severity === "High"
                            ? "bg-orange-500/20 text-orange-300 font-bold"
                            : "font-bold"
                        }
                      >
                        {st.severity}
                      </Chip>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{st.reason}</div>
                  </div>
                ))}
              </CardBody>
            </Card>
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
