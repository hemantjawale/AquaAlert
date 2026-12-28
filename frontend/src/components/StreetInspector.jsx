import React from "react";
import { Info, Wrench } from "lucide-react";

const BADGE_STYLE = {
  Low: "bg-emerald-500/15 text-emerald-700 border-emerald-500/40",
  Medium: "bg-yellow-500/15 text-yellow-700 border-yellow-500/40",
  High: "bg-orange-500/15 text-orange-700 border-orange-500/40",
  Severe: "bg-red-500/15 text-red-700 border-red-500/40",
};

export default function StreetInspector({ street, onUpdateDrain }) {
  if (!street) {
    return (
      <div className="ops-panel">
        <div className="ops-section-label mb-1">Street Telemetry</div>
        <p className="text-xs text-slate-600">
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
          <div className="text-sm font-bold text-slate-900 leading-snug">{street.name}</div>
          <div className="text-xs text-slate-600 mt-0.5">
            {street.sector} • Length: {Math.round(street.length_m)} m • Elev: {street.elevation_m} m
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-xs font-bold border shrink-0 ${
            BADGE_STYLE[street.severity] || ""
          }`}
        >
          {street.severity}
        </span>
      </div>

      <div className="rounded bg-slate-50 border border-slate-200 p-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-blue-700 mb-1">
          <Info size={13} className="shrink-0" />
          <span>Explainable Risk Drivers</span>
        </div>
        <div className="text-slate-900">{street.reason}</div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div className="rounded bg-slate-50 border border-slate-200 p-2 text-center">
          <div className="text-base font-bold" style={{ color: street.color }}>
            {street.risk_score}
            <span className="text-xs text-slate-500 font-normal">
              {" "}
              ±{street.uncertainty_margin ?? 4.0}
            </span>
          </div>
          <div className="text-xs uppercase text-slate-500">Risk / 100</div>
        </div>
        <div className="rounded bg-slate-50 border border-slate-200 p-2 text-center">
          <div className="text-base font-bold text-blue-700">~{street.predicted_depth_cm} cm</div>
          <div className="text-xs uppercase text-slate-500">Est. Depth</div>
        </div>
        <div className="rounded bg-slate-50 border border-slate-200 p-2 text-center">
          <div className="text-base font-bold text-emerald-700">
            {street.confidence_pct ?? 84}%
          </div>
          <div className="text-xs uppercase text-slate-500">Confidence</div>
        </div>
      </div>

      <div className="text-xs">
        <div className="flex justify-between text-slate-600 mb-1">
          <span>Simulated Drain Load ({street.drain_capacity_mm_hr} mm/hr cap)</span>
          <strong className="text-slate-900">{street.drain_load_pct}%</strong>
        </div>
        <div className="w-full h-1.5 rounded bg-slate-200 overflow-hidden">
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

      <div className="text-xs text-slate-600">
        Rule Score: <strong className="text-slate-900">{street.rule_score}</strong> | ML Ensemble
        (synthetic): <strong className="text-slate-900">{street.ml_score}</strong>
      </div>

      <div className="pt-2 border-t border-slate-200 text-xs text-slate-800">
        <strong>Action:</strong> {street.recommended_action}
      </div>

      {onUpdateDrain && (
        <div className="flex gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 25)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-slate-50 text-emerald-700 border border-slate-200 hover:border-emerald-500"
          >
            <Wrench size={11} /> Desilt (25%)
          </button>
          <button
            type="button"
            onClick={() => onUpdateDrain(street.id, 90)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-slate-50 text-orange-700 border border-slate-200 hover:border-orange-500"
          >
            Block Drain (90%)
          </button>
        </div>
      )}
    </div>
  );
}
