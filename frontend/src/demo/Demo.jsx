import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  ArrowLeft,
  MapPin,
  PanelLeft,
  Maximize,
  Minimize,
  Play,
  Pause,
  RotateCcw,
  X,
  CloudRain,
  Droplets,
} from "lucide-react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Tooltip,
  CircleMarker,
  useMap,
} from "react-leaflet";
import roads from "./streets.json";
import {
  simulate,
  changeRain,
  changePumps,
  togglePump,
  manualRate,
  rainAt,
  MAX_RAIN,
  deepestSites,
  pumpRates,
  defaultSites,
  startDrainage,
  OPENING,
  END,
  FLOOD_CM,
} from "./storm";
import Brand from "../components/Brand";
import WaterLayer from "./WaterLayer";
import "./demo.css";

const preset = defaultSites(roads);
const bounds = roads.flatMap((s) => s.coordinates);
const wardFit = {
  paddingTopLeft: [13, 13],
  paddingBottomRight: [13, 25],
  animate: false,
};
const levels = [
  [0, "#06786e", "Below 5 cm"],
  [5, "#886107", "5–10 cm"],
  [FLOOD_CM, "#b45210", "10–20 cm"],
  [20, "#bf3048", "20+ cm"],
];
function color(depth) {
  return levels.filter(([min]) => depth >= min).at(-1)[1];
}

function FitWard({ sync }) {
  const map = useMap();
  useEffect(() => {
    const group = sync.current;
    group.maps.add(map);
    function mirror() {
      if (group.moving) return;
      group.moving = true;
      try {
        for (const other of group.maps) {
          if (other !== map)
            other.setView(map.getCenter(), map.getZoom(), { animate: false });
        }
      } finally {
        group.moving = false;
      }
    }
    map.on("move", mirror);
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      map.fitBounds(bounds, wardFit);
    });
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
      map.off("move", mirror);
      group.maps.delete(map);
    };
  }, [map]);
  return null;
}

function StormMap({
  frames,
  tick,
  clock,
  playing,
  rain,
  selected,
  select,
  sync,
  markers = [],
  preview = false,
  live = false,
}) {
  const frame = frames[tick];
  return (
    <MapContainer bounds={bounds} zoomSnap={0.05} scrollWheelZoom={false}>
      <FitWard sync={sync} />
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <WaterLayer
        {...{ frames, tick, clock, playing, rain }}
        intakes={preview ? [] : markers}
      />
      {roads.map((s, i) => (
        <Polyline
          key={s.id}
          positions={s.coordinates}
          pathOptions={{
            color: selected === i ? "#fff6a3" : "#b9d4e2",
            weight: 13,
            opacity: selected === i ? 0.24 : 0.12,
            dashArray: selected === i ? "5 5" : null,
          }}
          eventHandlers={{ click: () => select(i) }}
        >
          <Tooltip sticky>
            {s.name} · {frame.depth[i].toFixed(1)} cm
            {live && (
              <>
                <br />
                {!preview && markers.includes(i)
                  ? "Click to remove pump"
                  : !preview &&
                      markers.filter((site) => site !== null).length ===
                        pumpRates.length
                    ? "Remove a pump first"
                    : "Click to deploy pump"}
              </>
            )}
          </Tooltip>
        </Polyline>
      ))}
      {markers.map((site, i) => {
        if (site === null) return null;
        const line = roads[site].coordinates;
        const mid =
          line.length === 2
            ? line[0].map((v, j) => (v + line[1][j]) / 2)
            : line[Math.floor(line.length / 2)];
        return (
          <CircleMarker
            eventHandlers={{
              click: () => select(site),
            }}
            key={site}
            center={mid}
            radius={10}
            pathOptions={{
              color: "#fff",
              fillColor: preview ? "#334155" : "#0077d1",
              dashArray: preview ? "3 3" : undefined,
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Tooltip permanent direction="center" className="pump-label">
              P{i + 1}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

function DepthChart({ frames, tick, deployed, baseline }) {
  const span = baseline.length - 1;
  const x = (t) => (360 * t) / span;
  const maxDepth = Math.max(
    30,
    ...baseline.slice(0, tick + 1).map((f) => Math.ceil(f.mean / 10) * 10),
  );
  const ordinate = (depth) => 94 - (depth * 90) / maxDepth;
  const line = (series) =>
    series
      .slice(0, tick + 1)
      .map((f, i) => [x(i), ordinate(f.mean)])
      .join(" ");
  return (
    <svg
      className="depth-chart"
      viewBox="0 0 360 100"
      role="img"
      aria-label={`Average depth over ${span * 5} minutes, from zero to ${maxDepth} centimetres`}
    >
      {[4, 34, 64, 94].map((y) => (
        <path key={y} d={"M0 " + y + "h360"} stroke="#dce4ed" />
      ))}
      <polyline
        points={line(baseline)}
        stroke="#ef5b53"
        fill="none"
        strokeWidth="3"
      />
      {deployed !== null && tick >= deployed && (
        <>
          <path
            d={"M" + x(deployed) + " 0v94"}
            stroke="#a6b7cb"
            strokeDasharray="3 4"
          />
          <polyline
            points={line(frames)}
            stroke="#008d84"
            strokeWidth="3"
            fill="none"
          />
        </>
      )}
      <circle
        cx={x(tick)}
        cy={ordinate(frames[tick].mean)}
        r="4"
        fill="#10213c"
      />
    </svg>
  );
}

export default function Demo() {
  const [displayTime, setDisplayTime] = useState(OPENING);
  const tick = Math.floor(displayTime);
  const [pumpTrack, setPumpTrack] = useState([]);
  const clock = useRef({ position: OPENING, sky: 0 });
  function seek(t) {
    clock.current.position = t;
    clock.current.sky = t * 1.2;
    setDisplayTime(t);
  }
  const [end, setEnd] = useState(END);
  const [drainStart, setDrainStart] = useState(null);
  const [expanded, expand] = useState(true);
  const stage = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [screenError, setScreenError] = useState(false);
  useEffect(() => {
    function syncFullscreen() {
      setFullscreen(document.fullscreenElement === stage.current);
      setScreenError(false);
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);
  async function toggleFullscreen() {
    setScreenError(false);
    try {
      if (document.fullscreenElement === stage.current) {
        await document.exitFullscreen();
      } else {
        expand(true);
        await stage.current.requestFullscreen();
      }
    } catch {
      setScreenError(true);
    }
  }
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [deployed, deploy] = useState(0);
  const [sites, setSites] = useState(preset);
  const [saved, setSaved] = useState(null);
  const [query, search] = useState("");
  const editing = saved !== null;
  const panel = useRef(null);
  const sync = useRef({ maps: new Set(), moving: false });
  const [limit, setLimit] = useState(false);
  const [selected, select] = useState(null);
  const [rainTrack, setRainTrack] = useState([]);
  const [instantRate, setInstantRate] = useState(undefined);
  const rainTimer = useRef(null);
  const pending = useRef([]);
  useEffect(() => () => clearTimeout(rainTimer.current), []);
  const override =
    instantRate === undefined
      ? manualRate(rainTrack, clock.current.position)
      : instantRate;
  const rain = override ?? rainAt(tick);

  // Show every slider movement immediately. Coalesce the heavier spatial
  // calculations while dragging, retaining the time of each change.
  function commitRain() {
    clearTimeout(rainTimer.current);
    rainTimer.current = null;
    setRainTrack(pending.current);
    setInstantRate(undefined);
  }
  function setRain(rate) {
    if (clock.current.position >= end) return;
    pending.current = changeRain(
      pending.current,
      clock.current.position,
      rate,
      end,
    );
    setInstantRate(rate);
    if (rainTimer.current === null)
      rainTimer.current = setTimeout(commitRain, 80);
    if (!editing) play(true);
  }
  const baseline = useMemo(
    () => simulate(roads, null, null, rainTrack, end),
    [rainTrack, end],
  );
  const frames = useMemo(
    () =>
      sites.length
        ? simulate(roads, deployed, sites, rainTrack, end, pumpTrack)
        : baseline,
    [deployed, sites, rainTrack, baseline, end, pumpTrack],
  );
  const actual = frames[tick],
    base = baseline[tick];
  const livePlan = pumpTrack.findLast((event) => event.time <= displayTime);
  const slots = livePlan?.slots ?? sites;
  const assigned = slots.filter((site) => site !== null).length;
  const scheduled = !livePlan && tick < deployed;
  const active = !scheduled && assigned > 0;
  const frame = actual;
  const finished = tick === end;
  const draining = drainStart !== null && tick >= drainStart;
  const dry = actual.depth.every((d) => d < 0.05);
  useEffect(() => {
    if (!playing) return;
    let id,
      previous = performance.now();
    function advance(now) {
      const elapsed = Math.min(150, Math.max(0, now - previous));
      previous = now;
      // Accelerate scenario time independently of the apparent fall speed.
      clock.current.sky += elapsed / 1000;
      const prior = clock.current.position;
      clock.current.position = Math.min(
        end,
        clock.current.position + (elapsed * speed) / 1200,
      );
      if (
        Math.floor(clock.current.position) !== Math.floor(prior) ||
        pumpTrack.some(
          (event) => event.time > prior && event.time <= clock.current.position,
        )
      )
        setDisplayTime(clock.current.position);
      if (clock.current.position >= end) play(false);
      else id = requestAnimationFrame(advance);
    }
    id = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(id);
  }, [speed, playing, end, pumpTrack]);
  function showDrainage() {
    clearFocus();
    setSaved(null);
    const plan = startDrainage(
      pending.current,
      clock.current.position,
      deployed,
      end,
    );
    pending.current = plan.track;
    commitRain();
    setDrainStart(plan.start);
    setEnd(plan.end);
    if (!livePlan) deploy(plan.deployed);
    play(true);
  }
  function clearFocus() {
    select(null);
    search("");
    setLimit(false);
    panel.current?.scrollTo(0, 0);
  }
  function restart() {
    clearFocus();
    setDrainStart(null);
    setEnd(END);
    pending.current = [];
    commitRain();
    seek(OPENING);
    play(false);
    deploy(0);
    setSites(preset);
    setPumpTrack([]);
    setSaved(null);
    sync.current.maps.values().next().value?.fitBounds(bounds, wardFit);
  }
  function togglePlayback() {
    if (finished)
      seek(
        Math.floor(
          Math.min(
            OPENING,
            rainTrack[0]?.time ?? OPENING,
            pumpTrack[0]?.time ?? OPENING,
          ),
        ),
      );
    play(!playing);
  }
  function updatePumps(next, site = null) {
    const now = clock.current.position;
    if (now >= end) return;
    if (next === slots) {
      setLimit(true);
      return;
    }
    clearFocus();
    select(site);
    setDisplayTime(now);
    setPumpTrack((track) => changePumps(track, now, next));
    if (!next.some((i) => i !== null)) setDrainStart(null);
  }
  function toggleSite(i) {
    updatePumps(togglePump(scheduled ? [] : slots, i), i);
  }
  function choose(i) {
    setLimit(false);
    if (!editing) {
      select(selected === i ? null : i);
      panel.current?.scrollTo(0, 0);
      return;
    }
    if (sites.includes(i)) setSites(sites.filter((site) => site !== i));
    else if (sites.length < pumpRates.length) setSites([...sites, i]);
    else {
      setLimit(true);
      panel.current?.scrollTo(0, 0);
    }
  }
  function editPlan() {
    play(false);
    clearFocus();
    setSaved({ sites, deployed, pumpTrack });
    setPumpTrack([]);
    setSites(slots.filter((site) => site !== null));
  }
  function closePlan(cancel) {
    if (cancel) {
      setPumpTrack(saved.pumpTrack);
      setSites(saved.sites);
      deploy(saved.deployed);
    }
    if (!cancel) setDrainStart(null);
    setSaved(null);
    clearFocus();
  }
  const previous = frames[Math.max(0, tick - 1)];
  const ranked = roads
    .map((road, i) => ({
      road,
      i,
      d: frame.depth[i],
      change: frame.depth[i] - previous.depth[i],
    }))
    .sort((a, b) => b.d - a.d);
  const crossings = ranked.filter(
    ({ i, d }) => d >= FLOOD_CM !== previous.depth[i] >= FLOOD_CM,
  );
  const focus = selected ?? crossings[0]?.i ?? ranked[0].i;
  const filtered = ranked.filter(({ road }) =>
    road.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const spill = base.transfers.reduce(
    (top, flow) => (!top || flow.amount > top.amount ? flow : top),
    null,
  );
  const difference = base.flooded - actual.flooded;
  const startLabel = livePlan
    ? "assigned live"
    : deployed === 0
      ? "from the start"
      : "from minute " + deployed * 5;
  const guidance = livePlan
    ? "Click a street on the right map to deploy a pump. Click a pump to remove it."
    : !sites.length
      ? "Select streets to see a pump plan."
      : tick < deployed
        ? "Both maps match until pumps start at minute " + deployed * 5 + "."
        : tick === deployed
          ? "Pumps just started. Play to see water levels change."
          : "Same rain on both maps. Pumps run only on the right.";
  const planControls = (
    <>
      {" "}
      <label className="start-when">
        Start pumps
        <select value={deployed} onChange={(e) => deploy(+e.target.value)}>
          {[...new Set([0, 9, 18, deployed, Math.min(tick, end - 1)])]
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "From the start" : "At " + n * 5 + " min"}
              </option>
            ))}
        </select>
      </label>
      <div className="plan-head">
        <b>
          {sites.length} / {pumpRates.length} assigned
        </b>
        <button
          onClick={() => {
            setSites(deepestSites(base.depth));
            setLimit(false);
          }}
          disabled={!tick}
        >
          Auto-pick
        </button>
        <button
          disabled={!sites.length}
          onClick={() => {
            setSites([]);
            setLimit(false);
          }}
        >
          Clear all
        </button>
      </div>
    </>
  );
  const pumpActions = (
    <>
      {" "}
      <select
        className="live-pumps"
        aria-label="Live pump controls"
        value=""
        disabled={finished}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "clear") updatePumps([]);
          else if (value === "auto") updatePumps(deepestSites(actual.depth));
          else toggleSite(Number(value));
        }}
      >
        <option value="" disabled>
          Live pumps · {active ? assigned : 0}/{pumpRates.length}
        </option>
        <option value="clear" disabled={!assigned}>
          Remove all pumps
        </option>
        <option value="auto">Deploy to deepest streets</option>
        {roads.map((road, i) => (
          <option key={road.id} value={i}>
            {active && slots.includes(i)
              ? "Remove P" + (slots.indexOf(i) + 1)
              : "Deploy"}{" "}
            · {road.name}
          </option>
        ))}
      </select>
      <button
        className="drain-demo"
        disabled={!assigned || (dry && rain === 0) || (draining && playing)}
        onClick={() => {
          if (draining && !finished) play(true);
          else showDrainage();
        }}
      >
        {dry && rain === 0
          ? "No pooled water left"
          : draining && playing
            ? "Pumps running"
            : draining
              ? "Continue draining"
              : expanded
                ? "Watch drainage"
                : "Watch pumps drain the streets"}
      </button>
    </>
  );
  const applyControls = (
    <div className="apply-row">
      <button
        className="deploy"
        disabled={!sites.length}
        onClick={() => closePlan(false)}
      >
        Apply plan
      </button>
      <button onClick={() => closePlan(true)}>Cancel</button>
    </div>
  );
  return (
    <main ref={stage} className={expanded ? "demo expanded" : "demo"}>
      <header>
        <Brand />
        <div className="location">
          <MapPin size={16} />
          Vashi &amp; Sanpada
        </div>
        <span className="simulation-tag">Flood simulation</span>
        <button
          className="expand"
          aria-label={expanded ? "Show details" : "Expand maps"}
          aria-expanded={!expanded}
          onClick={() => expand(!expanded)}
        >
          <PanelLeft size={16} />
          {expanded ? "Show details" : "Expand maps"}
        </button>
        <button
          className="expand present"
          onClick={toggleFullscreen}
          aria-label="Fullscreen"
          title="Fullscreen"
        >
          <Maximize size={16} /> Fullscreen
        </button>
        <a href="./" aria-label="Dashboard">
          <ArrowLeft size={17} /> Dashboard
        </a>
      </header>
      {screenError && (
        <button
          className="screen-error"
          role="alert"
          onClick={() => setScreenError(false)}
        >
          Browser fullscreen unavailable.{" "}
          {fullscreen ? "Press Esc to exit." : "Using the full window."}{" "}
          <X size={14} />
        </button>
      )}
      <div className="demo-grid">
        {expanded && editing ? (
          <div className="quick-plan">
            <select
              aria-label="Add or remove a pump site"
              value=""
              onChange={(e) => choose(Number(e.target.value))}
            >
              <option value="" disabled>
                Choose a street
              </option>
              {roads.map((road, i) => (
                <option key={road.id} value={i}>
                  {sites.includes(i)
                    ? "Remove P" + (sites.indexOf(i) + 1) + " · "
                    : "+ "}
                  {road.name}
                </option>
              ))}
            </select>
            {planControls}
            {applyControls}
          </div>
        ) : (
          <div className="demo-stats">
            <label className="rain-label" htmlFor="rain-rate">
              <CloudRain size={22} /> Rainfall{" "}
              <strong>
                {rain} <small>mm/hr</small>
              </strong>
            </label>
            <input
              type="range"
              id="rain-rate"
              aria-label="Rainfall intensity"
              aria-valuetext={rain + " millimetres per hour"}
              min="0"
              max={MAX_RAIN}
              step="1"
              value={rain}
              disabled={finished || editing}
              onChange={(e) => setRain(Number(e.target.value))}
            />
            <div className="rain-buttons">
              {[
                [0, "Stop rain"],
                [15, "15"],
                [45, "45"],
                [120, "120"],
                [null, "Auto"],
              ].map(([rate, label]) => (
                <button
                  key={label}
                  disabled={finished || editing}
                  aria-pressed={override === rate}
                  title={
                    rate === null
                      ? "Resume the automatic storm"
                      : rate + " mm/hr"
                  }
                  onClick={() => setRain(rate)}
                >
                  {label}
                </button>
              ))}
            </div>
            {expanded && <div className="quick-actions">{pumpActions}</div>}
          </div>
        )}
        <section className="demo-map">
          <div className="paired">
            {[baseline, frames].map((series, index) => {
              const current = series[tick];
              const trend = current.mean - series[Math.max(0, tick - 1)].mean;
              const trendText =
                Math.abs(trend) < 0.05
                  ? "Steady"
                  : (trend > 0 ? "↑ " : "↓ ") +
                    Math.abs(trend).toFixed(1) +
                    " cm";
              return (
                <section key={index} className="scenario">
                  <div className="map-title">
                    <div className="scenario-name">
                      <i />
                      {index ? "With pumps" : "Without pumps"}
                      <span>
                        {index
                          ? active
                            ? assigned + " active"
                            : scheduled
                              ? "Start at " + deployed * 5 + " min"
                              : "No sites"
                          : "Baseline"}
                      </span>
                    </div>
                    <div className="scenario-values">
                      <div>
                        <strong>
                          {current.flooded}
                          <small> / {roads.length}</small>
                        </strong>
                        Flooded streets
                      </div>
                      <div>
                        <strong>
                          {current.mean.toFixed(1)}
                          <small> cm</small>
                        </strong>
                        Avg. depth
                      </div>
                      <em className={trend > 0.05 ? "rising" : "falling"}>
                        {trendText}
                        <small>Last 5 min</small>
                      </em>
                    </div>
                  </div>
                  {index === 1 && !editing && !finished && (
                    <div className="live-hint">
                      {active && assigned === pumpRates.length
                        ? "All pumps in use · Click a pump to free it"
                        : active
                          ? "Click street to deploy · Click pump to remove"
                          : "Click a street to deploy a pump now"}
                    </div>
                  )}
                  <StormMap
                    frames={series}
                    playing={playing}
                    clock={clock}
                    rain={rain}
                    tick={tick}
                    sync={sync}
                    selected={selected}
                    select={
                      index && !editing && !finished ? toggleSite : choose
                    }
                    live={Boolean(index && !editing && !finished)}
                    markers={index ? slots : []}
                    preview={scheduled}
                  />
                </section>
              );
            })}
          </div>
          <div className="flow-note">
            <div>
              <b>Largest overflow</b>
              {spill
                ? roads[spill.from].name + " → " + roads[spill.to].name
                : "No overflow between streets"}
            </div>
            <div>
              <b>Water pumped in the last 5 min</b>
              {actual.pumpedLitres.toLocaleString("en-IN")} L
            </div>
          </div>
          {expanded ? (
            <div className="map-status" role="status">
              {editing ? (
                limit ? (
                  "All pumps assigned. Remove a pump first."
                ) : (
                  "Paused · Click a street on either map to add or remove a pump."
                )
              ) : limit ? (
                <button onClick={() => setLimit(false)}>
                  All four pumps are in use. Click a pump on the right to free
                  it. <X size={14} />
                </button>
              ) : selected !== null ? (
                <button onClick={() => select(null)}>
                  {active && slots.includes(selected)
                    ? "P" + (slots.indexOf(selected) + 1) + " · "
                    : ""}
                  {roads[selected].name} · Without{" "}
                  {base.depth[selected].toFixed(1)} cm · With{" "}
                  {actual.depth[selected].toFixed(1)} cm <X size={14} />
                </button>
              ) : finished ? (
                "Replay or rewind to change rainfall."
              ) : !active ? (
                guidance
              ) : (
                <>
                  <b>{difference} fewer flooded streets</b>
                  <span>
                    {(base.mean - actual.mean).toFixed(1)} cm lower average
                    depth
                  </span>
                  <span>
                    {actual.pumpedLitres.toLocaleString("en-IN")} L pumped in 5
                    min
                  </span>
                </>
              )}
            </div>
          ) : (
            <div className="depth-key">
              <span>
                <i className="water-swatch" />
                Pooled water
              </span>
              <span>Wider &amp; darker = deeper</span>
              <span>
                <i className="intake-swatch" />
                Pump intake
              </span>
            </div>
          )}
        </section>
        {!expanded && (
          <aside ref={panel}>
            {selected !== null && !editing && (
              <div className="chosen">
                <button
                  aria-label="Clear street selection"
                  onClick={() => select(null)}
                >
                  <X size={16} />
                </button>
                <b>{roads[selected].name}</b>
                <p>
                  Without {base.depth[selected].toFixed(1)} cm · With{" "}
                  {actual.depth[selected].toFixed(1)} cm
                </p>
              </div>
            )}
            <h2>{editing ? "Choose pump sites" : "Pump impact"}</h2>
            {!editing && (
              <div className="impact-summary">
                <div>
                  <strong>{Math.max(0, difference)}</strong>Fewer flooded
                  streets
                </div>
                <div>
                  <strong>{(base.mean - actual.mean).toFixed(1)} cm</strong>
                  Lower avg. depth
                </div>
              </div>
            )}
            <p className="cue" role="status">
              {editing
                ? limit
                  ? "All four pumps are assigned. Remove one or clear the list first."
                  : "Applying a starting plan replaces live changes. Cancel to keep them."
                : limit
                  ? "All pumps in use. Click a pump on the right to free it."
                  : draining
                    ? "Adjust rainfall while pumps run. Water can still rise if rain exceeds drainage."
                    : guidance}
            </p>
            {editing ? (
              <>{planControls}</>
            ) : (
              <>
                {pumpActions}
                <button className="schedule-plan" onClick={editPlan}>
                  <Droplets size={16} /> Edit starting plan (pauses)
                </button>
                {draining && (
                  <p className="drain-status" role="status">
                    Average depth with pumps
                    <br />
                    <strong>
                      {frames[drainStart].mean.toFixed(1)} cm →{" "}
                      {actual.mean.toFixed(1)} cm
                    </strong>
                  </p>
                )}
                <h3>
                  {assigned} {assigned === 1 ? "pump" : "pumps"} {startLabel}
                </h3>
              </>
            )}
            <div className="assignments">
              {slots.map(
                (site, k) =>
                  site !== null && (
                    <button
                      key={site}
                      onClick={() => choose(site)}
                      aria-label={
                        (editing ? "Remove " : "Inspect ") + roads[site].name
                      }
                    >
                      <b>P{k + 1}</b>
                      <span>{roads[site].name}</span>
                      <small>
                        {pumpRates[k].toLocaleString("en-IN")} L/min
                      </small>
                      {editing && <X size={14} />}
                    </button>
                  ),
              )}
            </div>
            {editing ? (
              applyControls
            ) : (
              <>
                <h3>Mean water depth</h3>
                <div className="chart-key">
                  <span>Without pumps</span>
                  <span>With pumps</span>
                </div>
                <DepthChart
                  frames={frames}
                  tick={tick}
                  baseline={baseline}
                  deployed={Math.min(deployed, pumpTrack[0]?.time ?? deployed)}
                />
                <div className="chart-axis">
                  <span>0 min</span>
                  <span>{end * 2.5} min</span>
                  <span>{end * 5} min</span>
                </div>
                {selected === null && (
                  <>
                    <h3>
                      {crossings.length ? "Crossing 10 cm" : "Deepest street"}
                    </h3>
                    <p className="focus">{roads[focus].name}</p>
                    <p className="depth-pair">
                      Without {base.depth[focus].toFixed(1)} cm · With{" "}
                      {actual.depth[focus].toFixed(1)} cm
                    </p>
                  </>
                )}
              </>
            )}
            <input
              className="street-search"
              type="search"
              aria-label="Search streets"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder={"Search " + roads.length + " streets"}
            />
            {!filtered.length && <p>No matching streets.</p>}
            {filtered.map(({ road, i, d, change }) => (
              <button
                className="demo-road"
                key={road.id}
                aria-pressed={editing ? sites.includes(i) : selected === i}
                onClick={() => choose(i)}
              >
                <span>
                  {editing &&
                    (sites.includes(i)
                      ? "P" + (sites.indexOf(i) + 1) + " · "
                      : "+ ")}
                  {road.name}
                </span>
                <b style={{ color: color(d) }}>
                  {change > 0.05 ? "↑" : change < -0.05 ? "↓" : "·"}{" "}
                  {d.toFixed(1)} cm
                </b>
              </button>
            ))}
          </aside>
        )}
      </div>
      <footer>
        <button className="run" disabled={editing} onClick={togglePlayback}>
          {playing ? <Pause size={17} /> : <Play size={17} />}
          {finished ? "Replay" : playing ? "Pause" : "Play storm"}
        </button>
        <button
          onClick={restart}
          title="Reset to the opening comparison"
          aria-label="Reset demo"
        >
          <RotateCcw size={17} />
        </button>
        <input
          type="range"
          aria-label="Storm timeline"
          aria-valuetext={tick * 5 + " minutes"}
          min={0}
          max={end}
          value={tick}
          onChange={(e) => {
            play(false);
            setLimit(false);
            seek(+e.target.value);
          }}
        />
        <b>
          {tick * 5} <small>/ {end * 5} min</small>
        </b>
        <select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => setSpeed(+e.target.value)}
        >
          {[0.5, 1, 2, 4].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
        {fullscreen && (
          <button
            onClick={toggleFullscreen}
            aria-label="Exit fullscreen"
            title="Exit fullscreen (Esc)"
          >
            <Minimize size={17} />
          </button>
        )}
      </footer>
      <p className="demo-note">
        {finished
          ? "Replay or rewind to change rainfall."
          : editing
            ? "Apply or cancel your pump plan to adjust rain."
            : override === null
              ? "Automatic storm · Move the slider to control rainfall on both maps."
              : "Manual rain · Select Auto to resume the storm forecast."}{" "}
        Flooded at 10 cm · Simulated data
      </p>
    </main>
  );
}
