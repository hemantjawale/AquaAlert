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
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <AlertTriangle size={15} className="text-orange-700 shrink-0" />
            Locality Alerts ({alerts.length})
          </span>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-sky-500/15 text-sky-700 border border-sky-500/35 hover:bg-sky-500/25"
          >
            <Plus size={12} /> {showCreate ? "Cancel" : "New Alert"}
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-2 text-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Sector (e.g. Sector 17)"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
                className="px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-slate-900"
              />
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-slate-900"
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
              className="px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-slate-900"
            />
            <textarea
              rows={2}
              placeholder="Advisory / action message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-slate-900"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              Publish Locality Alert
            </button>
          </form>
        )}

        {alerts.length === 0 ? (
          <div className="text-xs text-slate-600">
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
                  <strong className="text-slate-900">{a.title}</strong>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                      a.severity === "Severe"
                        ? "bg-red-500/20 text-red-700 border-red-500/40"
                        : "bg-orange-500/20 text-orange-700 border-orange-500/40"
                    }`}
                  >
                    {a.severity}
                  </span>
                </div>
                <div className="text-slate-800 mt-1">{a.message}</div>
                <div className="flex justify-between items-center mt-2 gap-2">
                  <span className="text-xs text-slate-600">
                    Source: {a.trigger_source}
                  </span>
                  {a.trigger_source !== "simulation" && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onResolveAlert(a.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-slate-800 border border-slate-200 text-xs font-semibold hover:border-emerald-400"
                      >
                        <Check size={11} /> Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(a.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-700 border border-red-500/30 text-xs font-semibold hover:bg-red-500/25"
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

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldAlert size={15} className="text-sky-700 shrink-0" />
          <span>NMMC Pump &amp; Rescue Dispatch</span>
        </div>

        {recommendations.length === 0 ? (
          <div className="text-xs text-slate-600">
            No high or severe streets in this scenario.
          </div>
        ) : (
          recommendations.map((rec) => (
            <div
              key={rec.street_id}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
            >
              <div className="flex justify-between items-center gap-2">
                <strong className="text-slate-900">
                  #{rec.priority} {rec.street_name}
                </strong>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                    rec.severity === "Severe"
                      ? "bg-red-500/20 text-red-700 border-red-500/40"
                      : "bg-orange-500/20 text-orange-700 border-orange-500/40"
                  }`}
                >
                  {rec.severity} ({rec.risk_score})
                </span>
              </div>
              <div className="text-slate-600 mt-1">
                ~{rec.predicted_depth_cm} cm • {rec.reason}
              </div>
              <div className="flex justify-between items-center gap-2 mt-2">
                <span className="text-slate-800">{rec.action_summary}</span>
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                  >
                    <Truck size={12} /> Dispatch
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
        <div className="text-sm font-bold text-slate-900">
          Fleet Status ({units.length} Units)
        </div>
        {units.map((u) => (
          <div
            key={u.id}
            className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-50 border border-slate-200"
          >
            <div>
              <strong className="text-slate-900">{u.name}</strong>
              <div className="text-xs text-slate-600">
                {u.unit_type.toUpperCase()} • {u.capacity_label}
                {u.assigned_street_id ? ` • At ${u.assigned_street_id}` : ""}
              </div>
            </div>
            {u.status === "dispatched" ? (
              <button
                type="button"
                onClick={() => onDispatch(u.id, null, "recall")}
                className="px-2 py-0.5 rounded bg-red-500/20 text-red-700 border border-red-500/35 text-xs font-semibold hover:bg-red-500/30"
              >
                Recall
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 text-xs font-bold">
                Standby
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
