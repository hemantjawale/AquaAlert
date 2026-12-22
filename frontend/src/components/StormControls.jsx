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
    <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-3">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <CloudRain size={16} className="text-sky-400 shrink-0" />
          <span>Storm Simulator &amp; Open-Meteo</span>
        </div>
        <button
          type="button"
          onClick={onSyncWeather}
          disabled={loadingWeather}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25 disabled:opacity-50"
        >
          <RefreshCw size={12} className={loadingWeather ? "animate-spin" : ""} />
          {loadingWeather ? "Syncing..." : "Live Sync"}
        </button>
      </div>

      {weather && (
        <div className="flex justify-between text-xs text-slate-300">
          <span>
            Open-Meteo:{" "}
            <strong className="text-white">{weather.current_rain_mm_hr} mm/hr</strong> (6h peak:{" "}
            {weather.peak_next_6h_mm_hr} mm/hr)
          </span>
          <span>{weather.temperature_c}°C</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-200 font-medium">Simulated Rainfall</span>
          <strong className="text-sky-400 text-sm">{rainfall} mm/hr</strong>
        </div>
        <input
          type="range"
          min="0"
          max="140"
          step="5"
          value={rainfall}
          onChange={(e) => onRainfallChange(Number(e.target.value))}
          className="w-full h-2 rounded-lg accent-sky-400 cursor-pointer bg-slate-800"
        />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>0 mm (Dry)</span>
          <span>50 mm</span>
          <span>100 mm</span>
          <span>140 mm</span>
        </div>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {[
          { label: "Dry (0)", val: 0 },
          { label: "Light (15)", val: 15 },
          { label: "Moderate (40)", val: 40 },
          { label: "Cloudburst (75)", val: 75 },
          { label: "Extreme (110)", val: 110 },
        ].map((p) => (
          <button
            key={p.val}
            type="button"
            onClick={() => onRainfallChange(p.val)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
              rainfall === p.val
                ? "bg-sky-600 text-white border-sky-400"
                : "bg-slate-800 text-slate-200 border-slate-700 hover:border-sky-400"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-200 pt-0.5 select-none">
        <input
          type="checkbox"
          checked={highTide}
          onChange={(e) => onHighTideChange(e.target.checked)}
          className="w-4 h-4 accent-sky-400 rounded cursor-pointer shrink-0"
        />
        <Waves size={15} className="text-sky-400 shrink-0" />
        <span>Vashi Creek High Tide (+4.5m backflow)</span>
      </label>

      {summary && (
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 py-1.5 text-center">
            <div className="text-sm font-extrabold text-emerald-400">{summary.Low}</div>
            <div className="text-[10px] uppercase text-slate-300">Low</div>
          </div>
          <div className="rounded-lg bg-yellow-500/15 border border-yellow-500/30 py-1.5 text-center">
            <div className="text-sm font-extrabold text-yellow-300">{summary.Medium}</div>
            <div className="text-[10px] uppercase text-slate-300">Med</div>
          </div>
          <div className="rounded-lg bg-orange-500/15 border border-orange-500/30 py-1.5 text-center">
            <div className="text-sm font-extrabold text-orange-400">{summary.High}</div>
            <div className="text-[10px] uppercase text-slate-300">High</div>
          </div>
          <div className="rounded-lg bg-red-500/15 border border-red-500/30 py-1.5 text-center">
            <div className="text-sm font-extrabold text-red-400">{summary.Severe}</div>
            <div className="text-[10px] uppercase text-slate-300">Severe</div>
          </div>
        </div>
      )}
    </div>
  );
}
