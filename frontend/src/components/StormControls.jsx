import React from "react";
import { CloudRain, RefreshCw, Waves } from "lucide-react";

export default function StormControls({
  rainfall,
  onRainfallChange,
  highTide,
  onHighTideChange,
  weather,
  onSyncWeather,
  summary,
  loadingWeather,
}) {
  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <CloudRain size={16} color="#38bdf8" />
          Storm Simulator & Open-Meteo
        </span>
        <button
          className="btn"
          style={{ padding: "4px 8px", fontSize: "0.72rem" }}
          onClick={onSyncWeather}
          disabled={loadingWeather}
          title="Sync with live Open-Meteo rainfall for Vashi"
        >
          <RefreshCw size={12} />
          {loadingWeather ? "Syncing..." : "Live Sync"}
        </button>
      </div>

      {weather && (
        <div
          style={{
            fontSize: "0.74rem",
            color: "#94a3b8",
            marginBottom: 10,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>
            Open-Meteo: <strong style={{ color: "#e2e8f0" }}>{weather.current_rain_mm_hr} mm/hr</strong>{" "}
            (6h peak: {weather.peak_next_6h_mm_hr} mm/hr)
          </span>
          <span>{weather.temperature_c}°C</span>
        </div>
      )}

      <div className="slider-row">
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
          <span>Simulated Rainfall</span>
          <strong style={{ color: "#38bdf8" }}>{rainfall} mm/hr</strong>
        </div>
        <input
          type="range"
          min="0"
          max="140"
          step="5"
          value={rainfall}
          onChange={(e) => onRainfallChange(Number(e.target.value))}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { label: "Light (10)", val: 10 },
            { label: "Moderate (35)", val: 35 },
            { label: "Cloudburst (75)", val: 75 },
            { label: "Extreme (110)", val: 110 },
          ].map((p) => (
            <button
              key={p.val}
              className="btn"
              style={{
                padding: "4px 8px",
                fontSize: "0.7rem",
                borderColor: rainfall === p.val ? "#38bdf8" : undefined,
              }}
              onClick={() => onRainfallChange(p.val)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginTop: 10,
          fontSize: "0.8rem",
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={highTide}
          onChange={(e) => onHighTideChange(e.target.checked)}
        />
        <Waves size={15} color="#38bdf8" />
        <span>Vashi Creek High Tide (+4.5m backflow)</span>
      </label>

      {summary && (
        <div className="stat-grid" style={{ marginTop: 12 }}>
          <div className="stat-box">
            <div className="stat-val" style={{ color: "#4ade80" }}>{summary.Low}</div>
            <div className="stat-lbl">Low</div>
          </div>
          <div className="stat-box">
            <div className="stat-val" style={{ color: "#fde047" }}>{summary.Medium}</div>
            <div className="stat-lbl">Med</div>
          </div>
          <div className="stat-box">
            <div className="stat-val" style={{ color: "#fb923c" }}>{summary.High}</div>
            <div className="stat-lbl">High</div>
          </div>
          <div className="stat-box">
            <div className="stat-val" style={{ color: "#f87171" }}>{summary.Severe}</div>
            <div className="stat-lbl">Severe</div>
          </div>
        </div>
      )}
    </div>
  );
}
