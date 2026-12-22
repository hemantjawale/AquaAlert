import React from "react";
import { Info } from "lucide-react";

export default function StreetInspector({ street }) {
  if (!street) {
    return (
      <div className="card">
        <div className="card-title">Street-Level Prediction</div>
        <p style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
          Click any street on the Vashi map or list to inspect elevation, simulated drain load,
          ML vs. rule scores, and the flood-risk reason.
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-title">
        <span>{street.name}</span>
        <span className={`badge badge-${street.severity}`}>{street.severity}</span>
      </div>
      <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: 8 }}>
        {street.sector} • {street.length_m}m • Elevation {street.elevation_m}m (SRTM)
      </div>

      <div
        style={{
          background: "rgba(15, 23, 42, 0.75)",
          border: "1px solid rgba(56, 189, 248, 0.25)",
          borderRadius: 8,
          padding: 9,
          fontSize: "0.8rem",
          marginBottom: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 3 }}>
          <Info size={14} color="#38bdf8" />
          Why this street is {street.severity}:
        </div>
        <div style={{ color: "#e2e8f0" }}>{street.reason}</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: "0.78rem" }}>
        <div className="stat-box">
          <div className="stat-val" style={{ color: street.color }}>{street.risk_score}</div>
          <div className="stat-lbl">Ensemble Risk / 100</div>
        </div>
        <div className="stat-box">
          <div className="stat-val" style={{ color: "#38bdf8" }}>~{street.predicted_depth_cm} cm</div>
          <div className="stat-lbl">Est. Water Depth</div>
        </div>
      </div>

      <div style={{ marginTop: 10, fontSize: "0.75rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "#94a3b8" }}>
          <span>Simulated Drain Load ({street.drain_capacity_mm_hr} mm/hr cap)</span>
          <strong style={{ color: "#f8fafc" }}>{street.drain_load_pct}%</strong>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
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

      <div style={{ marginTop: 8, fontSize: "0.73rem", color: "#94a3b8" }}>
        Rule Score: <strong>{street.rule_score}</strong> | Random Forest (synthetic):{" "}
        <strong>{street.ml_score}</strong>
      </div>

      <div
        style={{
          marginTop: 10,
          paddingTop: 8,
          borderTop: "1px solid #334155",
          fontSize: "0.76rem",
          color: "#cbd5e1",
        }}
      >
        <strong>Action:</strong> {street.recommended_action}
      </div>
    </div>
  );
}
