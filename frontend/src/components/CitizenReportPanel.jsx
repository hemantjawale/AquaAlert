import React, { useState } from "react";
import { Camera, Check, CheckCircle2, Flag, Send, Trash2 } from "lucide-react";

const STATUS_BADGE = {
  verified: "bg-emerald-500/20 text-emerald-700 border-emerald-500/40",
  pending: "bg-yellow-500/20 text-yellow-700 border-yellow-500/40",
  flagged: "bg-red-500/20 text-red-700 border-red-500/40",
};

export default function CitizenReportPanel({
  streets,
  reports,
  rainfall,
  highTide,
  onSubmitReport,
  onUpdateReportStatus,
  onDeleteReport,
}) {
  const [streetId, setStreetId] = useState("ST-03");
  const [depthCm, setDepthCm] = useState("45");
  const [reporterName, setReporterName] = useState("Aarav M.");
  const [description, setDescription] = useState(
    "Waterlogging near curb and storm drain overflowing onto carriageway."
  );
  const [photo, setPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("street_id", streetId);
      fd.append("reported_depth_cm", String(Number(depthCm) || 30));
      fd.append("reporter_name", reporterName);
      fd.append("description", description);
      fd.append("rainfall_mm_hr", String(rainfall));
      fd.append("high_tide", String(highTide));
      if (photo) fd.append("photo", photo);

      const res = await onSubmitReport(fd);
      setLastResult(res);
      setPhoto(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2.5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Camera size={15} className="text-sky-700 shrink-0" />
          <span>Report Waterlogging</span>
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1 font-medium">Street / Pocket</label>
          <select
            value={streetId}
            onChange={(e) => setStreetId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            {streets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.sector})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-slate-600 mb-1 font-medium">
              Water Depth (cm)
            </label>
            <input
              type="number"
              min="5"
              max="200"
              value={depthCm}
              onChange={(e) => setDepthCm(e.target.value)}
              required
              className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1 font-medium">Your Name</label>
            <input
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1 font-medium">Observation</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1 font-medium">
            Photo Evidence (optional, up to 3 MiB)
          </label>
          <input
            type="file"
            accept="image/*"
            className="text-xs text-slate-600"
            onChange={(e) => {
              const file = e.target.files?.[0];
              const tooLarge = file && file.size > 3 * 1024 * 1024;
              e.target.setCustomValidity(tooLarge ? "Choose a photo up to 3 MiB." : "");
              setPhoto(tooLarge ? null : file || null);
              if (tooLarge) e.target.reportValidity();
            }}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
        >
          <Send size={14} />
          {submitting ? "Verifying against sensors & rain..." : "Submit & Auto-Verify"}
        </button>

        {lastResult?.report && (
          <div className="mt-1 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-slate-900">
                <CheckCircle2 size={14} className="text-sky-700" />
                Verification Result
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold border uppercase ${
                  STATUS_BADGE[lastResult.report.verification_status] || ""
                }`}
              >
                {lastResult.report.verification_status}
              </span>
            </div>
            <div className="text-slate-800 mt-1">{lastResult.report.verification_reason}</div>
            {lastResult.alert_triggered && (
              <div className="text-red-700 mt-1.5 font-semibold">
                Alert fired: {lastResult.alert_triggered.title} (
                {lastResult.alert_triggered.severity})
              </div>
            )}
          </div>
        )}
      </form>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2">
        <div className="text-sm font-bold text-slate-900">
          Recent Citizen Reports ({reports.length})
        </div>
        {reports.map((r) => (
          <div
            key={r.id}
            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-col gap-1"
          >
            <div className="flex justify-between items-center gap-2">
              <strong className="text-slate-900">{r.sector}</strong>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                  STATUS_BADGE[r.verification_status] || ""
                }`}
              >
                {r.verification_status} ({Math.round(r.confidence_score * 100)}%)
              </span>
            </div>
            <div className="text-slate-800">
              ~{r.reported_depth_cm} cm — {r.description}
            </div>
            <div className="text-xs text-slate-500">{r.verification_reason}</div>
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onUpdateReportStatus(r.id, "verified")}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 text-xs font-semibold hover:bg-emerald-500/25"
              >
                <Check size={11} /> Verify
              </button>
              <button
                type="button"
                onClick={() => onUpdateReportStatus(r.id, "flagged")}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-500/15 text-yellow-700 border border-yellow-500/30 text-xs font-semibold hover:bg-yellow-500/25"
              >
                <Flag size={11} /> Flag
              </button>
              <button
                type="button"
                onClick={() => onDeleteReport(r.id)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-700 border border-red-500/30 text-xs font-semibold hover:bg-red-500/25 ml-auto"
              >
                <Trash2 size={11} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
