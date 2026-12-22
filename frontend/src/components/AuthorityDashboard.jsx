import React from "react";
import { AlertTriangle, Check, ShieldAlert, Truck } from "lucide-react";

export default function AuthorityDashboard({
  alerts,
  onResolveAlert,
  authorityData,
  onDispatch,
}) {
  const recommendations = authorityData?.recommendations || [];
  const units = authorityData?.units || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Active Locality Alerts */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <AlertTriangle size={15} color="#f97316" />
            Locality Alerts ({alerts.length})
          </span>
        </div>
        {alerts.length === 0 ? (
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
            No active locality alerts.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {alerts.map((a) => (
              <div
                key={a.id}
                style={{
                  padding: 9,
                  borderRadius: 8,
                  background: "rgba(239, 68, 68, 0.08)",
                  border: "1px solid rgba(239, 68, 68, 0.35)",
                  fontSize: "0.76rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{a.title}</strong>
                  <span className={`badge badge-${a.severity}`}>{a.severity}</span>
                </div>
                <div style={{ color: "#cbd5e1", marginTop: 4 }}>{a.message}</div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, alignItems: "center" }}>
                  <span style={{ fontSize: "0.69rem", color: "#94a3b8" }}>
                    Source: {a.trigger_source}
                  </span>
                  <button
                    className="btn"
                    style={{ padding: "3px 8px", fontSize: "0.7rem" }}
                    onClick={() => onResolveAlert(a.id)}
                  >
                    <Check size={12} /> Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pump & Rescue Action Queue */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <ShieldAlert size={15} color="#38bdf8" />
            NMMC Pump &amp; Rescue Dispatch
          </span>
        </div>

        {recommendations.length === 0 ? (
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
            No High/Severe streets right now. All pumps on standby.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recommendations.map((rec) => (
              <div key={rec.street_id} className="street-list-item">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: "0.78rem" }}>
                    #{rec.priority} {rec.street_name}
                  </strong>
                  <span className={`badge badge-${rec.severity}`}>{rec.severity}</span>
                </div>
                <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginTop: 3 }}>
                  ~{rec.predicted_depth_cm} cm • {rec.reason}
                </div>
                <div
                  style={{
                    marginTop: 6,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: "0.73rem", color: "#e2e8f0" }}>
                    {rec.action_summary}
                  </span>
                  {rec.suggested_unit && (
                    <button
                      className="btn btn-primary"
                      style={{ padding: "4px 9px", fontSize: "0.71rem", whiteSpace: "nowrap" }}
                      onClick={() => onDispatch(rec.suggested_unit.id, rec.street_id, "dispatch")}
                    >
                      <Truck size={12} /> Dispatch
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fleet Status */}
      <div className="card">
        <div className="card-title">Fleet Status ({units.length} Units)</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {units.map((u) => (
            <div
              key={u.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: "0.74rem",
                padding: "6px 8px",
                background: "rgba(15, 23, 42, 0.55)",
                borderRadius: 6,
              }}
            >
              <div>
                <strong>{u.name}</strong>
                <div style={{ color: "#94a3b8", fontSize: "0.69rem" }}>
                  {u.unit_type.toUpperCase()} • {u.capacity_label}
                  {u.assigned_street_id ? ` • At ${u.assigned_street_id}` : ""}
                </div>
              </div>
              {u.status === "dispatched" ? (
                <button
                  className="btn btn-danger"
                  style={{ padding: "3px 8px", fontSize: "0.69rem" }}
                  onClick={() => onDispatch(u.id, null, "recall")}
                >
                  Recall
                </button>
              ) : (
                <span className="badge badge-Low">Standby</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
