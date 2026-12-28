import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  Plus,
  ShieldAlert,
  Trash2,
  Truck,
} from "lucide-react";

export default function AuthorityDashboard({
  alerts,
  onResolveAlert,
  onDeleteAlert,
  onCreateAlert,
  authorityData,
  onDispatch,
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [sector, setSector] = useState("Sector 17");
  const [severity, setSeverity] = useState("High");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const recommendations = authorityData?.recommendations || [];
  const units = authorityData?.units || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    await onCreateAlert({ sector, severity, title, message });
    setTitle("");
    setMessage("");
    setShowCreate(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <AlertTriangle size={15} className="text-orange-400 shrink-0" />
            Locality Alerts ({alerts.length})
          </span>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25"
          >
            <Plus size={12} /> {showCreate ? "Cancel" : "New Alert"}
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-700 flex flex-col gap-2 text-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Sector (e.g. Sector 17)"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
              />
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
              >
                <option value="High">High</option>
                <option value="Severe">Severe</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Alert title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
            <textarea
              rows={2}
              placeholder="Advisory / action message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
            >
              Publish Locality Alert
            </button>
          </form>
        )}

        {alerts.length === 0 ? (
          <div className="text-xs text-slate-300">
            No active locality alerts. Increase rainfall or submit a report to
            trigger alerts.
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {alerts.map((a) => (
              <div
                key={a.id}
                className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/35 text-xs"
              >
                <div className="flex justify-between items-center gap-2">
                  <strong className="text-slate-100">{a.title}</strong>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      a.severity === "Severe"
                        ? "bg-red-500/20 text-red-300 border-red-500/40"
                        : "bg-orange-500/20 text-orange-300 border-orange-500/40"
                    }`}
                  >
                    {a.severity}
                  </span>
                </div>
                <div className="text-slate-200 mt-1">{a.message}</div>
                <div className="flex justify-between items-center mt-2 gap-2">
                  <span className="text-[11px] text-slate-300">
                    Source: {a.trigger_source}
                  </span>
                  {a.trigger_source !== "simulation" && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onResolveAlert(a.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-600 text-[11px] font-semibold hover:border-emerald-400"
                      >
                        <Check size={11} /> Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(a.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/30 text-[11px] font-semibold hover:bg-red-500/25"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <ShieldAlert size={15} className="text-sky-400 shrink-0" />
          <span>NMMC Pump &amp; Rescue Dispatch</span>
        </div>

        {recommendations.length === 0 ? (
          <div className="text-xs text-slate-300">
            No high or severe streets in this scenario.
          </div>
        ) : (
          recommendations.map((rec) => (
            <div
              key={rec.street_id}
              className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
            >
              <div className="flex justify-between items-center gap-2">
                <strong className="text-slate-100">
                  #{rec.priority} {rec.street_name}
                </strong>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    rec.severity === "Severe"
                      ? "bg-red-500/20 text-red-300 border-red-500/40"
                      : "bg-orange-500/20 text-orange-300 border-orange-500/40"
                  }`}
                >
                  {rec.severity} ({rec.risk_score})
                </span>
              </div>
              <div className="text-slate-300 mt-1">
                ~{rec.predicted_depth_cm} cm • {rec.reason}
              </div>
              <div className="flex justify-between items-center gap-2 mt-2">
                <span className="text-slate-200">{rec.action_summary}</span>
                {rec.suggested_unit && (
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch(
                        rec.suggested_unit.id,
                        rec.street_id,
                        "dispatch",
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold shrink-0"
                  >
                    <Truck size={12} /> Dispatch
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 p-3.5 flex flex-col gap-2">
        <div className="text-sm font-bold text-slate-100">
          Fleet Status ({units.length} Units)
        </div>
        {units.map((u) => (
          <div
            key={u.id}
            className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-950/70 border border-slate-800"
          >
            <div>
              <strong className="text-slate-100">{u.name}</strong>
              <div className="text-[11px] text-slate-300">
                {u.unit_type.toUpperCase()} • {u.capacity_label}
                {u.assigned_street_id ? ` • At ${u.assigned_street_id}` : ""}
              </div>
            </div>
            {u.status === "dispatched" ? (
              <button
                type="button"
                onClick={() => onDispatch(u.id, null, "recall")}
                className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/35 text-[11px] font-semibold hover:bg-red-500/30"
              >
                Recall
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                Standby
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
