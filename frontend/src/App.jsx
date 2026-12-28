import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Maximize2,
  Minimize2,
  ChevronRight,
  MapPin,
  Bell,
  CloudRain,
  Gauge,
  TriangleAlert,
  Radio,
  Search,
  SlidersHorizontal,
  Map as MapIcon,
  Navigation,
  Siren,
  MessageSquarePlus,
  ArrowLeft,
  Layers,
} from "lucide-react";
import { api } from "./api";
import AuthorityDashboard from "./components/AuthorityDashboard";
import CitizenReportPanel from "./components/CitizenReportPanel";
import Brand from "./components/Brand";
import FloodMap from "./components/FloodMap";
import RoutePlanner from "./components/RoutePlanner";
import StormControls from "./components/StormControls";
import StreetInspector from "./components/StreetInspector";

const initial = {
  rainfall: 25,
  highTide: false,
  blockedDrains: false,
  pumpFailure: false,
  preventiveIntervention: false,
};
const tabs = [
  ["streets", "Overview", MapIcon],
  ["storm", "Simulate", SlidersHorizontal],
  ["citizen", "Reports", MessageSquarePlus],
  ["authority", "Response", Siren],
  ["route", "Routes", Navigation],
];

// Keep what-if warnings local so one operator cannot clear another operator's alerts.
function forecastAlerts(streets) {
  const sectors = new Map();
  for (const street of streets) {
    if (street.risk_score < 55) continue;
    if (!sectors.has(street.sector)) sectors.set(street.sector, []);
    sectors.get(street.sector).push(street);
  }
  return Array.from(sectors, ([sector, roads]) => {
    const top = roads.reduce((a, b) => (a.risk_score > b.risk_score ? a : b));
    if (top.severity !== "Severe" && roads.length < 2) return null;
    return {
      id: "forecast-" + sector,
      title: sector,
      severity: top.severity,
      trigger_source: "simulation",
      message:
        top.name +
        " · " +
        top.predicted_depth_cm +
        " cm. " +
        top.recommended_action,
    };
  }).filter(Boolean);
}

export default function App() {
  const [scenario, setScenario] = useState(initial);
  const { rainfall, highTide, pumpFailure, blockedDrains } = scenario;
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    streets: [],
    sensors: [],
    historical_spots: [],
    alerts: [],
    reports: [],
    nodes: [],
  });
  const { streets, sensors, alerts, reports, nodes, routeData, delta } = data;
  const [route, setRoute] = useState(null);
  const [revision, refresh] = React.useReducer((n) => n + 1, 0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(true);
  const [tab, setTab] = useState("streets");
  const [watched, watch] = useState(() =>
    localStorage.getItem("watchedStreet"),
  );
  const [selected, select] = useState(null);
  const [query, search] = useState("");
  const [severity, filter] = useState("All");
  const [gauges, showGauges] = useState(true);
  const [showRanks, setShowRanks] = useState(true);
  const [history, showHistory] = useState(false);
  const panel = useRef(null);
  const [fullMap, setFullMap] = useState(false);
  const [hovered, setHovered] = useState(null);

  function openTab(id, street = null) {
    setFullMap(false);
    setHovered(null);
    select(street);
    setTab(id);
    panel.current.scrollTop = 0;
    if (window.matchMedia("(max-width: 850px)").matches) {
      requestAnimationFrame(() =>
        panel.current?.scrollIntoView({ block: "start" }),
      );
    }
  }

  async function syncWeather() {
    setLoading(true);
    try {
      setWeather(await api.getWeather());
    } catch {
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    syncWeather();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPending(true);
    async function update() {
      try {
        const [network, authority, comparison, incidents, places, path] =
          await Promise.all([
            api.getNetwork(rainfall, highTide, false, scenario),
            api.getAuthorityRecommendations(scenario),
            api.compareSimulation(
              rainfall,
              highTide,
              pumpFailure,
              blockedDrains,
            ),
            api.getReports(),
            api.getNodes(),
            route &&
              api
                .getRoute(...route, scenario)
                .catch((e) => ({ error: e.message })),
          ]);
        const warnings = await api.getAlerts();
        if (cancelled) return;
        setData({
          ...network,
          authority,
          delta: comparison,
          reports: incidents,
          nodes: places,
          alerts: [
            ...forecastAlerts(network.streets),
            ...warnings.filter((a) => a.trigger_source !== "storm_prediction"),
          ],
          routeData: path?.error ? null : path,
          updated: new Date(),
        });
        setError(path?.error ? "Route unavailable. " + path.error : "");
      } catch (e) {
        if (!cancelled)
          setError("Refresh failed. Showing last available data. " + e.message);
      } finally {
        if (!cancelled) setPending(false);
      }
    }
    const timer = setTimeout(update, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scenario, route, revision]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const mutate =
    (action) =>
    async (...args) => {
      try {
        const result = await action(...args);
        refresh();
        return result;
      } catch (e) {
        setError("Could not save changes. " + e.message);
        throw e;
      }
    };
  const street = streets.find((s) => s.id === selected);
  const monitored = streets.find((s) => s.id === watched);
  const ranked = [...streets]
    .sort((a, b) => b.risk_score - a.risk_score)
    .filter(
      (s) =>
        (severity === "All" ||
          (severity === "Elevated" && s.risk_score >= 55) ||
          s.severity === severity) &&
        (s.name + " " + s.sector)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  const categories = ["Severe", "High", "Medium", "Low"];
  const counts = categories.map(
    (level) => streets.filter((s) => s.severity === level).length,
  );
  const metrics = [
    [CloudRain, "Rainfall", rainfall, "mm/hr", "#2964e9", "storm"],
    [
      TriangleAlert,
      "High or severe",
      streets.filter((s) => s.risk_score >= 55).length,
      "streets",
      "#de4054",
      "streets",
    ],
    [
      Gauge,
      "Peak depth",
      Math.max(0, ...streets.map((s) => s.predicted_depth_cm)),
      "cm",
      "#6953dc",
      "streets",
    ],
    [
      Radio,
      "Sensor warnings",
      sensors.filter((s) => s.status !== "normal").length,
      "/ " + sensors.length,
      "#008984",
      "storm",
    ],
  ];
  return (
    <div className={"operations" + (fullMap ? " full-map" : "")}>
      <header className="topbar">
        <Brand />
        <div className="location">
          <MapPin size={16} /> Vashi, Navi Mumbai
        </div>
        <div className="sync-info">
          <i />
          Simulation{" "}
          <span>
            {pending
              ? "Updating…"
              : data.updated
                ? "Updated " + data.updated.toLocaleTimeString()
                : "Disconnected"}
          </span>
        </div>
        <button
          className="alerts"
          onClick={() => openTab("authority")}
          aria-live="polite"
          aria-label={alerts.length + " alerts"}
        >
          <Bell size={18} />
          <b>{alerts.length}</b>
        </button>
        <a className="demo-link" href="?demo">
          <Play size={15} fill="currentColor" />
          Run demo
        </a>
      </header>
      <nav aria-label="Main navigation">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => openTab(id)}
          >
            <Icon size={21} />
            {label}
          </button>
        ))}
      </nav>
      <main className="dashboard">
        {error && (
          <button
            role="alert"
            className="bg-red-950 text-sm p-2"
            onClick={refresh}
          >
            {error} · Retry
          </button>
        )}
        {monitored && (
          <button
            className="watch"
            aria-live="polite"
            style={{ color: monitored.color }}
            onClick={() => openTab("streets", watched)}
          >
            Watching {monitored.name} · {monitored.severity} risk ·{" "}
            {monitored.predicted_depth_cm} cm
          </button>
        )}
        <div className="heading">
          <h1>
            {
              {
                streets: "Flood overview",
                storm: "Storm simulation",
                citizen: "Incident reports",
                authority: "Emergency response",
                route: "Route planner",
              }[tab]
            }
          </h1>
          <button onClick={() => openTab("storm")}>
            <SlidersHorizontal size={16} /> Adjust conditions
          </button>
        </div>
        <div className="metrics">
          {metrics.map(([Icon, title, value, unit, color, id]) => (
            <button
              key={title}
              onClick={() => {
                if (id === "streets") {
                  filter(title === "High or severe" ? "Elevated" : "All");
                  search("");
                }
                openTab(id);
              }}
            >
              <Icon style={{ color, background: color + "11" }} />
              <div>
                {title}
                <strong>
                  {value} <small>{unit}</small>
                </strong>
              </div>
            </button>
          ))}
        </div>
        <div className="workspace">
          <section className="map-card">
            <div className="map-head">
              <h2>Street risk map</h2>
              <Layers size={15} />
              {tab === "streets" && !street && (
                <label>
                  <input
                    type="checkbox"
                    checked={showRanks}
                    onChange={(event) => setShowRanks(event.target.checked)}
                  />
                  Ranks
                </label>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={gauges}
                  onChange={() => showGauges(!gauges)}
                />{" "}
                Sensors
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={history}
                  onChange={() => showHistory(!history)}
                />{" "}
                History
              </label>
              <button
                className="fit-map"
                aria-label={fullMap ? "Show street panel" : "Expand map"}
                onClick={() => setFullMap(!fullMap)}
              >
                {fullMap ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            </div>
            <FloodMap
              highlighted={hovered}
              pins={showRanks && tab === "streets" && !street ? ranked.slice(0, 4) : []}
              expanded={fullMap}
              streets={streets}
              sensors={sensors}
              reports={reports}
              historicalSpots={data.historical_spots}
              selectedStreetId={selected}
              onSelectStreet={(st) => openTab("streets", st.id)}
              routeData={tab === "route" && route && routeData}
              showSensors={gauges}
              showHistory={history}
            />
          </section>
          <aside ref={panel}>
            {tab === "streets" &&
              (street ? (
                <>
                  <button className="back" onClick={() => openTab("streets")}>
                    <ArrowLeft size={16} /> Street ranking
                  </button>
                  <button
                    className="back mb-3"
                    onClick={() => {
                      const next = watched === selected ? "" : selected;
                      localStorage.setItem("watchedStreet", next);
                      watch(next);
                    }}
                  >
                    <Bell size={16} />
                    {watched === selected
                      ? "Stop watching"
                      : "Watch this street"}
                  </button>
                  <StreetInspector
                    street={street}
                    onUpdateDrain={mutate((id, load) =>
                      api.updateStreet(id, { baseline_drain_load_pct: load }),
                    )}
                  />
                  {delta?.street_impacts[street.id] && (
                    <div className="impact">
                      <h2>Preventive action</h2>
                      <p>Estimated depth before → after</p>
                      <strong>
                        {delta.street_impacts[street.id].baseline_depth_cm} →{" "}
                        {delta.street_impacts[street.id].mitigated_depth_cm} cm
                      </strong>
                      <button onClick={() => openTab("storm")}>
                        Compare scenarios
                      </button>
                    </div>
                  )}
                  <p>{data.model_note}</p>
                </>
              ) : (
                <>
                  <h2>
                    Street priorities{" "}
                    <small>
                      {ranked.length} of {streets.length}
                    </small>
                  </h2>
                  <div className="risk-summary">
                    <div className="risk-strip">
                      {categories.map((level, i) => (
                        <i
                          key={level}
                          data-level={level}
                          style={{ flex: counts[i] }}
                        />
                      ))}
                    </div>
                    <div className="risk-buttons">
                      {categories.map((level, i) => (
                        <button
                          key={level}
                          aria-pressed={severity === level}
                          onClick={() =>
                            filter(severity === level ? "All" : level)
                          }
                        >
                          <i data-level={level} />
                          {level} <b>{counts[i]}</b>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="filters">
                    <label>
                      <Search size={16} />
                      <input
                        aria-label="Search streets"
                        placeholder="Street or sector"
                        value={query}
                        onChange={(e) => search(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Risk level"
                      value={severity}
                      onChange={(e) => filter(e.target.value)}
                    >
                      {[
                        "All",
                        "Elevated",
                        "Severe",
                        "High",
                        "Medium",
                        "Low",
                      ].map((s) => (
                        <option key={s} value={s}>
                          {s === "All"
                            ? "All risks"
                            : s === "Elevated"
                              ? "High + severe"
                              : s}
                        </option>
                      ))}
                    </select>
                  </div>
                  {ranked.map((st, index) => (
                    <button
                      className="street"
                      key={st.id}
                      onMouseEnter={() => setHovered(st.id)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered(st.id)}
                      onBlur={() => setHovered(null)}
                      onClick={() => openTab("streets", st.id)}
                    >
                      <span className="place-number">{index + 1}</span>
                      <div className="street-name">
                        <b>{st.name}</b>
                        <p>
                          {st.sector} · {st.predicted_depth_cm} cm
                        </p>
                      </div>
                      <div className="rating" data-level={st.severity}>
                        <strong>{st.risk_score}</strong>
                        <span>{st.severity}</span>
                      </div>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                  {!ranked.length && (
                    <p>
                      {pending ? "Loading streets…" : "No matching streets."}
                    </p>
                  )}
                </>
              ))}
            {tab === "storm" && (
              <StormControls
                {...{
                  scenario,
                  setScenario,
                  initial,
                  weather,
                  loading,
                  syncWeather,
                  delta,
                  sensors,
                }}
              />
            )}
            {tab === "citizen" && (
              <CitizenReportPanel
                {...{ streets, reports, rainfall, highTide }}
                onSubmitReport={mutate((fd) => {
                  for (const [key, value] of Object.entries(
                    api.modifiers(scenario),
                  ))
                    fd.set(key, value);
                  return api.submitReport(fd);
                })}
                onUpdateReportStatus={mutate((id, status) =>
                  api.updateReport(id, { verification_status: status }),
                )}
                onDeleteReport={mutate(api.deleteReport)}
              />
            )}
            {tab === "authority" && (
              <AuthorityDashboard
                alerts={alerts}
                authorityData={data.authority}
                onResolveAlert={mutate(api.resolveAlert)}
                onDeleteAlert={mutate(api.deleteAlert)}
                onCreateAlert={mutate(api.createAlert)}
                onDispatch={mutate(api.dispatchUnit)}
              />
            )}
            <div hidden={tab !== "route"}>
              <RoutePlanner
                nodes={nodes}
                routeData={route && routeData}
                onFindRoute={(a, b) => setRoute([a, b])}
                onClearRoute={() => setRoute(null)}
              />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
