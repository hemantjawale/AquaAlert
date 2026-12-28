import React, { useEffect, useRef, useState } from "react";
import { Waves, MapPin, Bell, CloudRain, Gauge, TriangleAlert, Radio, Search, SlidersHorizontal, Map, Navigation, Siren, MessageSquarePlus, ArrowLeft, Layers } from "lucide-react";
import { api } from "./api";
import AuthorityDashboard from "./components/AuthorityDashboard";
import CitizenReportPanel from "./components/CitizenReportPanel";
import FloodMap from "./components/FloodMap";
import RoutePlanner from "./components/RoutePlanner";
import StormControls from "./components/StormControls";
import StreetInspector from "./components/StreetInspector";

const initial = { rainfall: 25, highTide: false, blockedDrains: false, pumpFailure: false, preventiveIntervention: false };
const tabs = [
  ["streets", "Overview", Map], ["storm", "Simulate", SlidersHorizontal],
  ["citizen", "Reports", MessageSquarePlus], ["authority", "Response", Siren], ["route", "Routes", Navigation]
];

export default function App() {
  const [scenario, setScenario] = useState(initial);
  const { rainfall, highTide, pumpFailure, blockedDrains } = scenario;
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ streets: [], sensors: [], historical_spots: [], alerts: [], reports: [], nodes: [] });
  const { streets, sensors, alerts, reports, nodes, routeData, delta } = data;
  const [route, setRoute] = useState(null);
  const [revision, refresh] = React.useReducer(n => n + 1, 0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(true);
  const [tab, setTab] = useState("streets");
  const [selected, select] = useState(null);
  const [query, search] = useState("");
  const [severity, filter] = useState("All");
  const [gauges, showGauges] = useState(true);
  const [history, showHistory] = useState(false);
  const panel = useRef(null);

  function openTab(id, street = null) {
    select(street);
    setTab(id);
    panel.current.scrollTop = 0;
  }

  async function syncWeather() {
    setLoading(true);
    try { setWeather(await api.getWeather()); }
    catch { setWeather(null); }
    finally { setLoading(false); }
  }
  useEffect(() => { syncWeather(); }, []);

  useEffect(() => {
    let cancelled = false;
    setPending(true);
    async function update() {
      try {
        const [network, authority, comparison, incidents, places, path] = await Promise.all([
          api.getNetwork(rainfall, highTide, true, scenario),
          api.getAuthorityRecommendations(scenario),
          api.compareSimulation(rainfall, highTide, pumpFailure, blockedDrains),
          api.getReports(), api.getNodes(),
          route && api.getRoute(...route, scenario),
        ]);
        const warnings = await api.getAlerts();
        if (cancelled) return;
        setData({ ...network, authority, delta: comparison, reports: incidents, nodes: places,
          alerts: warnings, routeData: path, updated: new Date() });
        setError("");
      } catch (e) {
        if (!cancelled) setError("Refresh failed. Showing last available data. " + e.message);
      } finally {
        if (!cancelled) setPending(false);
      }
    }
    const timer = setTimeout(update, 220);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [scenario, route, revision]);

  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
    return () => clearInterval(timer);
  }, []);

  const mutate = action => async (...args) => {
    try {
      const result = await action(...args);
      refresh();
      return result;
    } catch (e) {
      setError("Could not save changes. " + e.message);
      throw e;
    }
  };
  const street = streets.find(s => s.id === selected);
  const ranked = [...streets].sort((a,b) => b.risk_score - a.risk_score)
    .filter(s => (severity === "All" || (severity === "Elevated" && s.risk_score >= 55) || s.severity === severity) &&
      (s.name + " " + s.sector).toLowerCase().includes(query.trim().toLowerCase()));
  const metrics = [
    [CloudRain, "Rainfall", rainfall, "mm/hr", "#55c5ff", "storm"],
    [TriangleAlert, "High or severe", streets.filter(s => s.risk_score >= 55).length, "streets", "#ff9176", "streets"],
    [Gauge, "Peak depth", Math.max(0,...streets.map(s=>s.predicted_depth_cm)), "cm", "#ffca68", "streets"],
    [Radio, "Sensor warnings", sensors.filter(s=>s.status !== "normal").length, "/ " + sensors.length, "#41d8bc", "storm"]
  ];
  return <>
    <header className="topbar">
      <div className="brand"><Waves size={32}/>Jalrakshak <b>AI</b></div>
      <nav>{tabs.map(([id,label,Icon]) =>
        <button key={id} aria-pressed={tab===id} onClick={()=>openTab(id)}><Icon size={17}/>{label}</button>)}</nav>
      <button className="alerts" onClick={()=>openTab("authority")} aria-live="polite"><Bell size={16}/>{alerts.length} alerts</button>
    </header>
    {error && <button role="alert" className="bg-red-950 text-sm p-2" onClick={refresh}>{error} · Retry</button>}
    <main className="dashboard">
      <div className="heading">
        <h1><MapPin size={18}/>Vashi, Navi Mumbai</h1>
        <span>Simulation · {pending ? "Updating…" : data.updated?.toLocaleTimeString() || "Disconnected"}</span>
      </div>
      <div className="metrics">{metrics.map(([Icon,title,value,unit,color,id]) =>
        <button key={title} onClick={()=>{
          if(id==="streets"){filter(title==="High or severe" ? "Elevated":"All");search("");}
          openTab(id);
        }}>
          <Icon style={{color,background:color+"16"}}/>
          <div>{title}<strong>{value} <small>{unit}</small></strong></div>
        </button>)}</div>
      <div className="workspace">
        <section className="map-card">
          <div className="map-head"><h2>Flood risk map</h2>
            <Layers size={15}/>
            <label><input type="checkbox" checked={gauges} onChange={()=>showGauges(!gauges)}/> Sensors</label>
            <label><input type="checkbox" checked={history} onChange={()=>showHistory(!history)}/> History</label>
          </div>
          <FloodMap streets={streets} sensors={sensors} reports={reports} historicalSpots={data.historical_spots}
            selectedStreetId={selected} onSelectStreet={st=>openTab("streets",st.id)}
            routeData={route && routeData} showSensors={gauges} showHistory={history}/>
        </section>
        <aside ref={panel}>
          {tab==="streets" && (street ? <>
            <button className="back" onClick={()=>openTab("streets")}><ArrowLeft size={16}/> Street ranking</button>
            <StreetInspector street={street} onUpdateDrain={mutate((id,load)=>api.updateStreet(id,{baseline_drain_load_pct:load}))}/>
            {delta?.street_impacts[street.id] && <div className="impact">
              <h2>Preventive action</h2>
              <p>Estimated depth before → after</p>
              <strong>{delta.street_impacts[street.id].baseline_depth_cm} → {delta.street_impacts[street.id].mitigated_depth_cm} cm</strong>
              <button onClick={()=>openTab("storm")}>Compare scenarios</button>
            </div>}
            <p>{data.model_note}</p>
          </> : <>
            <h2>Street risk ranking <small>{ranked.length} of {streets.length}</small></h2>
            <div className="filters">
              <label><Search size={16}/><input aria-label="Search streets" placeholder="Street or sector" value={query} onChange={e=>search(e.target.value)}/></label>
              <select aria-label="Risk level" value={severity} onChange={e=>filter(e.target.value)}>
                {["All","Elevated","Severe","High","Medium","Low"].map(s=><option key={s} value={s}>{s==="All"?"All risks":s==="Elevated"?"High + severe":s}</option>)}
              </select>
            </div>
            {ranked.map(st=><button className="street" key={st.id} onClick={()=>openTab("streets",st.id)}>
              <div><b>{st.name}</b><p>{st.sector} · {st.predicted_depth_cm} cm</p></div>
              <div style={{color:st.color}}><strong>{st.risk_score}</strong>{st.severity}</div>
            </button>)}
            {!ranked.length && <p>{pending?"Loading streets…":"No matching streets."}</p>}
          </>)}
          {tab==="storm" && <StormControls {...{scenario,setScenario,initial,weather,loading,syncWeather,delta,sensors}}/>}
          {tab==="citizen" && <CitizenReportPanel {...{streets,reports,rainfall,highTide}}
            onSubmitReport={mutate(fd=>{
              for(const [key,value] of Object.entries(api.modifiers(scenario))) fd.set(key,value);
              return api.submitReport(fd);
            })}
            onUpdateReportStatus={mutate((id,status)=>api.updateReport(id,{verification_status:status}))}
            onDeleteReport={mutate(api.deleteReport)}/>}
          {tab==="authority" && <AuthorityDashboard alerts={alerts} authorityData={data.authority}
            onResolveAlert={mutate(api.resolveAlert)} onDeleteAlert={mutate(api.deleteAlert)}
            onCreateAlert={mutate(api.createAlert)} onDispatch={mutate(api.dispatchUnit)}/>}
          <div hidden={tab!=="route"}><RoutePlanner nodes={nodes} routeData={route && routeData}
            onFindRoute={(a,b)=>setRoute([a,b])} onClearRoute={()=>setRoute(null)}/></div>
        </aside>
      </div>
    </main>
  </>;
}
