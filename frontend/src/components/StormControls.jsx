import React from "react";
import { CloudRain, Cpu, RefreshCw, ShieldCheck, Waves } from "lucide-react";

export default function StormControls({
  rainfall,
  onRainfallChange,
  highTide,
  onHighTideChange,
  pumpFailure,
  onPumpFailureChange,
  blockedDrains,
  onBlockedDrainsChange,
  preventiveIntervention,
  onPreventiveChange,
  interventionDelta,
  weather,
  onSyncWeather,
  summary,
  loadingWeather,
}) {
  return (
    <div className="ops-panel flex flex-col gap-3">
      {/* 01 PREDICT */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
          <CloudRain size={15} className="text-blue-400 shrink-0" />
          <span>01 Predict • Rainfall &amp; Tide</span>
        </div>
        <button
          type="button"
          onClick={onSyncWeather}
          disabled={loadingWeather}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-semibold bg-[#161b22] text-slate-200 border border-[#30363d] hover:border-blue-400 disabled:opacity-50"
        >
          <RefreshCw size={11} className={loadingWeather ? "animate-spin" : ""} />
          {loadingWeather ? "Syncing..." : "Open-Meteo Sync"}
        </button>
      </div>

      {weather && (
        <div className="flex justify-between text-[11px] text-slate-300 bg-[#161b22] px-2.5 py-1.5 rounded border border-[#30363d]">
          <span>
            Live: <strong className="text-white">{weather.current_rain_mm_hr} mm/hr</strong> (6h
            peak: {weather.peak_next_6h_mm_hr} mm/hr)
          </span>
          <span>{weather.temperature_c}°C</span>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-300">Rainfall Intensity</span>
          <strong className="text-blue-400 font-mono text-sm">{rainfall} mm/hr</strong>
        </div>
        <input
          type="range"
          min="0"
          max="140"
          step="5"
          value={rainfall}
          onChange={(e) => onRainfallChange(Number(e.target.value))}
          className="w-full h-1.5 rounded accent-blue-500 cursor-pointer bg-[#21262d]"
        />
        <div className="flex gap-1 flex-wrap pt-1">
          {[
            { label: "Dry (0)", val: 0 },
            { label: "Light (15)", val: 15 },
            { label: "Mod (40)", val: 40 },
            { label: "Heavy (75)", val: 75 },
            { label: "Ext (110)", val: 110 },
          ].map((p) => (
            <button
              key={p.val}
              type="button"
              onClick={() => onRainfallChange(p.val)}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                rainfall === p.val
                  ? "bg-blue-600 text-white border-blue-500"
                  : "bg-[#161b22] text-slate-300 border-[#30363d] hover:border-slate-500"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-200 select-none">
        <input
          type="checkbox"
          checked={highTide}
          onChange={(e) => onHighTideChange(e.target.checked)}
          className="w-4 h-4 accent-blue-500 rounded cursor-pointer shrink-0"
        />
        <Waves size={14} className="text-blue-400 shrink-0" />
        <span>Vashi Creek High Tide (+4.5m backflow)</span>
      </label>

      {/* 02 SIMULATE (Drainage Digital Twin) */}
      <div className="pt-2.5 border-t border-[#30363d] flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
          <Cpu size={14} className="text-emerald-400 shrink-0" />
          <span>02 Simulate • Drainage Digital Twin</span>
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-200 select-none">
          <input
            type="checkbox"
            checked={pumpFailure}
            onChange={(e) => onPumpFailureChange(e.target.checked)}
            className="w-4 h-4 accent-red-500 rounded cursor-pointer shrink-0"
          />
          <span>Test Pump Failure (-35% coastal capacity)</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-200 select-none">
          <input
            type="checkbox"
            checked={blockedDrains}
            onChange={(e) => onBlockedDrainsChange(e.target.checked)}
            className="w-4 h-4 accent-orange-500 rounded cursor-pointer shrink-0"
          />
          <span>Test Silt-Blocked Drains (+22% load)</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-emerald-300 font-medium select-none">
          <input
            type="checkbox"
            checked={preventiveIntervention}
            onChange={(e) => onPreventiveChange(e.target.checked)}
            className="w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
          />
          <ShieldCheck size={14} className="shrink-0" />
          <span>Apply Preventive Desilting + Mobile Pumps</span>
        </label>

        {interventionDelta && interventionDelta.baseline_high_severe_streets > 0 && (
          <div className="text-[11px] bg-[#161b22] border border-[#30363d] rounded p-2 text-slate-200">
            <div className="font-semibold text-emerald-400">
              Preventive Impact Analysis:
            </div>
            <div>
              Protects <strong>{interventionDelta.streets_protected}</strong> High/Severe street(s) (
              {interventionDelta.baseline_high_severe_streets} →{" "}
              {interventionDelta.mitigated_high_severe_streets}) • Avg depth{" "}
              <strong>-{interventionDelta.depth_reduction_cm} cm</strong>
            </div>
          </div>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          <div className="rounded bg-[#161b22] border border-[#30363d] py-1 text-center">
            <div className="text-sm font-bold text-emerald-400">{summary.Low}</div>
            <div className="text-[10px] uppercase text-slate-400">Low</div>
          </div>
          <div className="rounded bg-[#161b22] border border-[#30363d] py-1 text-center">
            <div className="text-sm font-bold text-yellow-300">{summary.Medium}</div>
            <div className="text-[10px] uppercase text-slate-400">Med</div>
          </div>
          <div className="rounded bg-[#161b22] border border-[#30363d] py-1 text-center">
            <div className="text-sm font-bold text-orange-400">{summary.High}</div>
            <div className="text-[10px] uppercase text-slate-400">High</div>
          </div>
          <div className="rounded bg-[#161b22] border border-[#30363d] py-1 text-center">
            <div className="text-sm font-bold text-red-400">{summary.Severe}</div>
            <div className="text-[10px] uppercase text-slate-400">Severe</div>
          </div>
        </div>
      )}
    </div>
  );
}
