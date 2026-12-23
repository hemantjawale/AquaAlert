import React from "react";
import { Info, Wrench } from "lucide-react";

const BADGE_STYLE = {
  Low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  Medium: "bg-yellow-500/15 text-yellow-300 border-yellow-500/40",
  High: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  Severe: "bg-red-500/15 text-red-300 border-red-500/40",
};

export default function StreetInspector({ street, onUpdateDrain }) {
  if (!street) {
    return (
      <div className="ops-panel">
        <div className="ops-section-label mb-1">Street Telemetry</div>
        <p className="text-xs text-slate-300">
          Select a street segment on the map or risk ranking to inspect elevation, simulated drain
          load, uncertainty bounds, and recommended action.
        </p>
      </div>
    );
  }

  return (
    <div className="ops-panel flex flex-col gap-2.5">
      <div className="flex justify-between items-start gap-2">
        <div>
          <div className="text-sm font-bold text-slate-100 leading-snug">{street.name}</div>
          <div className="text-xs text-slate-300 mt-0.5">
            {street.sector} • Length: {Math.round(street.length_m)} m • Elev: {street.elevation_m} m
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-bold border shrink-0 ${
            BADGE_STYLE[street.severity] || ""
          }`}
        >
          {street.severity}
        </span>
      </div>

      <div className="rounded bg-[#161b22] border border-[#30363d] p-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-blue-400 mb-1">
          <Info size={13} className="shrink-0" />
          <span>Explainable Risk Drivers</span>
        </div>
        <div className="text-slate-100">{street.reason}</div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div className="rounded bg-[#161b22] border border-[#30363d] p-2 text-center">
          <div className="text-base font-bold" style={{ color: street.color }}>
            {street.risk_score}
            <span className="text-[10px] text-slate-400 font-normal">
              {" "}
              ±{street.uncertainty_margin ?? 4.0}
            </span>
          </div>
          <div className="text-[10px] uppercase text-slate-400">Risk / 100</div>
        </div>
        <div className="rounded bg-[#161b22] border border-[#30363d] p-2 text-center">
          <div className="text-base font-bold text-blue-400">~{street.predicted_depth_cm} cm</div>
          <div className="text-[10px] uppercase text-slate-400">Est. Depth</div>
        </div>
        <div className="rounded bg-[#161b22] border border-[#30363d] p-2 text-center">
          <div className="text-base font-bold text-emerald-400">
            {street.confidence_pct ?? 84}%
          </div>
          <div className="text-[10px] uppercase text-slate-400">Confidence</div>
        </div>
      </div>

      <div className="text-xs">
        <div className="flex justify-between text-slate-300 mb-1">
          <span>Simulated Drain Load ({street.drain_capacity_mm_hr} mm/hr cap)</span>
          <strong className="text-white">{street.drain_load_pct}%</strong>
        </div>
        <div className="w-full h-1.5 rounded bg-[#21262d] overflow-hidden">
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.min(100, street.drain_load_pct)}%`,
              background:
                street.drain_load_pct >= 80
                  ? "#ef4444"
                  : street.drain_load_pct >= 55
                  ? "#f59e0b"
                  : "#22c55e",
            }}
          />
        </div>
      </div>

      <div className="text-[11px] text-slate-300">
        Rule Score: <strong className="text-white">{street.rule_score}</strong> | ML Ensemble
        (synthetic): <strong className="text-white">{street.ml_score}</strong>
      </div>

      <div className="pt-2 border-t border-[#30363d] text-xs text-slate-200">
        <strong>Action:</strong> {street.recommended_action}
      </div>

      {onUpdateDrain && (
        <div className="flex gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 25)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-[#161b22] text-emerald-300 border border-[#30363d] hover:border-emerald-500"
          >
            <Wrench size={11} /> Desilt (25%)
          </button>
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 90)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-[#161b22] text-orange-300 border border-[#30363d] hover:border-orange-500"
          >
            Block Drain (90%)
          </button>
        </div>
      )}
    </div>
  );
}
