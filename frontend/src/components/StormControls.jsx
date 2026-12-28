import React from "react";
import { RefreshCw } from "lucide-react";

export default function StormControls({
  scenario,
  setScenario,
  initial,
  weather,
  loading,
  syncWeather,
  delta,
  sensors,
}) {
  const change = (key, value) =>
    setScenario((prev) => ({ ...prev, [key]: value }));
  const rain = (value) => change("rainfall", Math.min(200, value));
  return (
    <div className="storm">
      <h2>
        Storm simulation{" "}
        <button onClick={() => setScenario(initial)}>Reset</button>
      </h2>
      <label>
        Rainfall intensity <b>{scenario.rainfall} mm/hr</b>
      </label>
      <input
        type="range"
        aria-label="Rainfall intensity"
        min="0"
        max="200"
        step="0.1"
        value={scenario.rainfall}
        onChange={(e) => rain(+e.target.value)}
      />
      <div className="presets">
        {[0, 15, 25, 40, 75, 110].map((n) => (
          <button
            key={n}
            aria-pressed={scenario.rainfall === n}
            onClick={() => rain(n)}
          >
            {n}
          </button>
        ))}
      </div>
      {Object.entries({
        highTide: "High tide",
        pumpFailure: "Pump failure",
        blockedDrains: "Blocked drains",
        preventiveIntervention: "Desilt drains + add pumps",
      }).map(([key, name]) => (
        <label key={key}>
          {name}
          <input
            type="checkbox"
            checked={scenario[key]}
            onChange={(e) => change(key, e.target.checked)}
          />
        </label>
      ))}
      {delta && (
        <div className="impact">
          <h2>Before → after intervention</h2>
          High or severe streets{" "}
          <b>
            {delta.baseline_high_severe_streets} →{" "}
            {delta.mitigated_high_severe_streets}
          </b>
          <br />
          Average depth{" "}
          <b>
            {delta.baseline_avg_depth_cm} → {delta.mitigated_avg_depth_cm} cm
          </b>
        </div>
      )}
      <h2>
        {weather?.source === "open-meteo-live"
          ? "Open-Meteo · IST"
          : "Sample forecast"}
        <button disabled={loading} onClick={syncWeather}>
          <RefreshCw size={14} /> {loading ? "Loading" : "Refresh"}
        </button>
      </h2>
      {weather ? (
        <>
          <p>Choose an hour to simulate rainfall (mm/hr).</p>
          <div className="presets">
            {[
              { time: "Now", rain_mm_hr: weather.current_rain_mm_hr },
              ...weather.hourly,
            ].map((h) => (
              <button
                key={h.time}
                title={h.time}
                onClick={() => rain(h.rain_mm_hr)}
              >
                {h.time.split("T").pop()}
                <br />
                <b>{h.rain_mm_hr}</b>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>{loading ? "Fetching forecast…" : "Weather unavailable"}</p>
      )}
      <h2>Simulated water levels</h2>
      {sensors.map((s) => (
        <label key={s.id}>
          {s.name}
          <b>
            {s.water_level_cm} cm · {s.status}
          </b>
        </label>
      ))}
    </div>
  );
}
