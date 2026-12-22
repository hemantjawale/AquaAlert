import React from "react";
import { Info, Wrench } from "lucide-react";

const BADGE_STYLE = {
  Low: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  Medium: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  High: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  Severe: "bg-red-500/20 text-red-300 border-red-500/40",
};

export default function StreetInspector({ street, onUpdateDrain }) {
  if (!street) {
    return (
      <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5">
        <div className="text-sm font-bold text-slate-100 mb-1">Street-Level Prediction</div>
        <p className="text-xs text-slate-300">
          Click any street on the Vashi map or list to inspect elevation, simulated drain load,
          ML vs. rule scores, and the flood-risk reason.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-3">
      <div className="flex justify-between items-start gap-2">
        <div>
          <div className="text-sm font-bold text-slate-100 leading-snug">{street.name}</div>
          <div className="text-xs text-slate-300 mt-0.5">
            {street.sector} • Length: {Math.round(street.length_m)} m • Elev: {street.elevation_m} m
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
            BADGE_STYLE[street.severity] || ""
          }`}
        >
          {street.severity}
        </span>
      </div>

      <div className="rounded-lg bg-slate-950/80 border border-sky-500/30 p-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-sky-300 mb-1">
          <Info size={14} className="shrink-0" />
          <span>Why this street is {street.severity}:</span>
        </div>
        <div className="text-slate-100">{street.reason}</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2 text-center">
          <div className="text-lg font-extrabold" style={{ color: street.color }}>
            {street.risk_score}
          </div>
          <div className="text-[11px] uppercase text-slate-300">Ensemble Risk / 100</div>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2 text-center">
          <div className="text-lg font-extrabold text-sky-400">
            ~{street.predicted_depth_cm} cm
          </div>
          <div className="text-[11px] uppercase text-slate-300">Est. Water Depth</div>
        </div>
      </div>

      <div className="text-xs">
        <div className="flex justify-between text-slate-300 mb-1">
          <span>Simulated Drain Load ({street.drain_capacity_mm_hr} mm/hr cap)</span>
          <strong className="text-white">{street.drain_load_pct}%</strong>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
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

      <div className="text-xs text-slate-300">
        Rule Score: <strong className="text-white">{street.rule_score}</strong> | Random Forest
        (synthetic): <strong className="text-white">{street.ml_score}</strong>
      </div>

      <div className="pt-2 border-t border-slate-800 text-xs text-slate-200">
        <strong>Action:</strong> {street.recommended_action}
      </div>

      {onUpdateDrain && (
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 25)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25"
          >
            <Wrench size={12} /> Desilt Drain (25%)
          </button>
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 90)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-orange-500/15 text-orange-300 border border-orange-500/35 hover:bg-orange-500/25"
          >
            Simulate Silt (90%)
          </button>
        </div>
      )}
    </div>
  );
}
