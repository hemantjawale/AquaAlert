import React, { useEffect, useMemo, useState } from "react";
import {
  Waves,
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
import { simulate, DECISION, END, FLOOD_CM } from "./storm";
import "./demo.css";

const baseline = simulate(roads);
const bounds = roads.flatMap((s) => s.coordinates);
const levels = [
  [0, "#43dfbc", "<5"],
  [5, "#ffd968", "5–10"],
  [FLOOD_CM, "#ff913d", "10–20"],
  [20, "#ff5269", "20+ cm"],
];
function color(depth) {
  return levels.filter(([min]) => depth >= min).at(-1)[1];
}

function FitWard() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [32, 32], animate: false });
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function StormMap({ frame, selected, select, crossings }) {
  return (
    <MapContainer bounds={bounds} zoomSnap={0.25} scrollWheelZoom={false}>
      <FitWard />
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {crossings.map(({ road, d }) => (
        <Polyline
          key={frame.tick + road.id}
          positions={road.coordinates}
          interactive={false}
          pathOptions={{
            className: "threshold-flash",
            color: d >= FLOOD_CM ? "#ffaf65" : "#43dfbc",
            weight: 19,
            opacity: 0.45,
          }}
        />
      ))}
      {roads.map((s, i) => (
        <Polyline
          key={s.id}
          positions={s.coordinates}
          pathOptions={{
            color: color(frame.depth[i]),
            weight: selected === i ? 13 : 5 + Math.min(5, frame.depth[i] / 4),
            opacity: selected === null || selected === i ? 1 : 0.52,
          }}
          eventHandlers={{ click: () => select(i === selected ? null : i) }}
        >
          <Tooltip sticky>
            {s.name} · {frame.depth[i].toFixed(1)} cm
          </Tooltip>
        </Polyline>
      ))}
      {frame.pumps.map(({ site }, i) => {
        const line = roads[site].coordinates;
        const mid =
          line.length === 2
            ? line[0].map((v, j) => (v + line[1][j]) / 2)
            : line[Math.floor(line.length / 2)];
        return (
          <CircleMarker
            eventHandlers={{
              click: () => select(selected === site ? null : site),
            }}
            key={site}
            center={mid}
            radius={10}
            pathOptions={{
              color: "#fff",
              fillColor: "#0077d1",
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

function DepthChart({ frames, tick, deployed }) {
  const line = (series) =>
    series
      .slice(0, tick + 1)
      .map((f, i) => [i * 10, 94 - f.mean * 3])
      .join(" ");
  return (
    <svg
      className="depth-chart"
      viewBox="0 0 360 100"
      role="img"
      aria-label="Average depth over three hours, from zero to 30 centimetres"
    >
      {[4, 34, 64, 94].map((y) => (
        <path key={y} d={"M0 " + y + "h360"} stroke="#2b4054" />
      ))}
      <polyline
        points={line(baseline)}
        stroke="#ff8979"
        fill="none"
        strokeWidth="3"
      />
      {deployed !== null && tick >= deployed && (
        <>
          <path
            d={"M" + deployed * 10 + " 0v94"}
            stroke="#a6b7cb"
            strokeDasharray="3 4"
          />
          <polyline
            points={line(frames)}
            stroke="#42dec6"
            strokeWidth="3"
            fill="none"
          />
        </>
      )}
      <circle
        cx={tick * 10}
        cy={94 - frames[tick].mean * 3}
        r="4"
        fill="white"
      />
    </svg>
  );
}

export default function Demo() {
  const [tick, seek] = useState(0);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [deployed, deploy] = useState(null);
  const [compare, showBaseline] = useState(false);
  const [selected, select] = useState(null);
  const frames = useMemo(
    () => (deployed === null ? baseline : simulate(roads, deployed)),
    [deployed],
  );
  const actual = frames[tick],
    base = baseline[tick];
  const active = actual.pumps.length > 0;
  const frame = compare && active ? base : actual;
  const finished = tick === END;
  const decision = tick === DECISION && deployed === null && !playing;
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const next = tick + 1;
      seek(next);
      if (next === END || (next === DECISION && deployed === null)) play(false);
    }, 1200 / speed);
    return () => clearTimeout(timer);
  }, [tick, speed, playing, deployed]);
  function restart(run = false) {
    seek(0);
    play(run);
    deploy(null);
    showBaseline(false);
    select(null);
  }
  const previous = (frame === base ? baseline : frames)[Math.max(0, tick - 1)];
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
  const title = finished
    ? "Storm complete"
    : decision
      ? "Decision point"
      : !tick
        ? "Ready for rainfall"
        : active
          ? "Pumps deployed"
          : tick > 20
            ? "Rain easing"
            : "Storm building";
  return (
    <main className="demo">
      <header>
        <div className="brand">
          <Waves size={30} /> Jalrakshak <b>AI</b>
        </div>
        <span>Vashi · Hackathon demo</span>
        <a href="./">
          <X size={17} /> Exit demo
        </a>
      </header>
      <div className="demo-grid">
        <section className="demo-map">
          <div className="demo-stats">
            <span>
              <CloudRain size={20} />
              {frame.rain} mm/hr
            </span>
            <span>
              {frame.flooded} / {roads.length} flooded
            </span>
            <span>
              {active && compare ? "No pumps" : frame.pumps.length + " pumps"}
            </span>
          </div>
          <StormMap {...{ frame, selected, select, crossings }} />
          <div className="depth-key">
            {levels.map(([min, c, label]) => (
              <span key={min}>
                <i style={{ background: c }} />
                {label}
              </span>
            ))}
          </div>
        </section>
        <aside>
          <h2>
            {title}
            <small>+{tick * 5} min</small>
          </h2>
          <p className="cue">
            {finished
              ? active
                ? base.flooded -
                  actual.flooded +
                  " fewer streets flooded than without pumps."
                : "Replay with pumps to compare the same storm."
              : decision
                ? "Deploy four pumps at the deepest streets or continue without intervention."
                : active
                  ? "Pumps drain each site and its connected streets. Compare both maps below."
                  : deployed !== null
                    ? "Pumps scheduled at +" + deployed * 5 + " min."
                    : "Watch for streets crossing 10 cm. Playback pauses at 90 minutes for deployment."}
          </p>
          <button
            className="deploy"
            disabled={deployed !== null || !tick || finished}
            onClick={() => {
              deploy(tick);
              select(null);
              play(true);
            }}
          >
            <Droplets size={18} />
            {deployed === null
              ? "Deploy 4 pumps"
              : (active ? "Deployed" : "Scheduled") +
                " at +" +
                deployed * 5 +
                " min"}
          </button>
          <h3>Mean water depth {active && "· Select a map"}</h3>
          <div className="compare-depth">
            <button
              aria-pressed={!active || compare}
              disabled={!active}
              onClick={() => showBaseline(true)}
            >
              Without pumps<b>{base.mean.toFixed(1)} cm</b>
            </button>
            <button
              aria-pressed={active && !compare}
              disabled={!active}
              onClick={() => showBaseline(false)}
            >
              With pumps<b>{active ? actual.mean.toFixed(1) + " cm" : "—"}</b>
            </button>
          </div>
          <DepthChart {...{ frames, tick, deployed }} />
          <div className="chart-axis">
            <span>0 min</span>
            <span>90 min</span>
            <span>180 min</span>
          </div>
          <h3>
            {selected !== null
              ? "Selected street"
              : crossings.length
                ? "Threshold crossings · " + crossings.length
                : "Deepest street"}
          </h3>
          <p className="focus">
            {roads[focus].name} · {frame.depth[focus].toFixed(1)} cm
          </p>
          {frame.pumps.map(
            ({ site, rate }, index) =>
              site === focus && (
                <p key={site}>
                  Pump P{index + 1} · {rate.toLocaleString("en-IN")} L/min
                </p>
              ),
          )}
          <p>
            Incoming overflow this step · {frame.inflow[focus].toFixed(2)} cm
          </p>
          {ranked.map(({ road, i, d, change }) => (
            <button
              className="demo-road"
              key={road.id}
              aria-pressed={selected === i}
              onClick={() => select(i === selected ? null : i)}
            >
              <span>{road.name}</span>
              <b style={{ color: color(d) }}>
                {change > 0.05 ? "↑" : change < -0.05 ? "↓" : "·"}{" "}
                {d.toFixed(1)} cm
              </b>
            </button>
          ))}
        </aside>
      </div>
      <footer>
        <button
          className="run"
          onClick={() => (finished ? restart(true) : play(!playing))}
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
          {finished
            ? "Replay"
            : playing
              ? "Pause"
              : tick
                ? "Continue"
                : "Start storm"}
        </button>
        <button onClick={() => restart()} aria-label="Reset demo">
          <RotateCcw size={17} />
        </button>
        <input
          type="range"
          aria-label="Storm timeline"
          aria-valuetext={tick * 5 + " minutes"}
          min={0}
          max={END}
          value={tick}
          onChange={(e) => {
            play(false);
            seek(+e.target.value);
          }}
        />
        <b>+{tick * 5} min</b>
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
      </footer>
      <p className="demo-note">
        Illustrative simulation · Flooded at 10 cm · No live dispatch
      </p>
    </main>
  );
}
