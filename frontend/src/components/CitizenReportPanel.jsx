import React, { useState } from "react";
import { Camera, CheckCircle2, Send } from "lucide-react";

export default function CitizenReportPanel({
  streets,
  reports,
  rainfall,
  highTide,
  onSubmitReport,
}) {
  const [streetId, setStreetId] = useState("ST-03");
  const [depthCm, setDepthCm] = useState(45);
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
      fd.append("reported_depth_cm", String(depthCm));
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
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <form className="card" onSubmit={handleSubmit}>
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Camera size={15} color="#38bdf8" />
            Report Waterlogging
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div>
            <label className="field-label">Street / Pocket</label>
            <select
              className="select"
              value={streetId}
              onChange={(e) => setStreetId(e.target.value)}
            >
              {streets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.sector})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <label className="field-label">Water Depth (cm)</label>
              <input
                className="input"
                type="number"
                min="5"
                max="200"
                value={depthCm}
                onChange={(e) => setDepthCm(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <label className="field-label">Your Name</label>
              <input
                className="input"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Observation</label>
            <textarea
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label">Photo Evidence (optional)</label>
            <input
              type="file"
              accept="image/*"
              style={{ fontSize: "0.75rem", color: "#94a3b8" }}
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={submitting}>
            <Send size={14} />
            {submitting ? "Verifying against sensors & rain..." : "Submit & Auto-Verify"}
          </button>
        </div>

        {lastResult?.report && (
          <div
            style={{
              marginTop: 10,
              padding: 9,
              borderRadius: 8,
              background: "rgba(15, 23, 42, 0.8)",
              border: "1px solid #334155",
              fontSize: "0.76rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontWeight: 700 }}>
                <CheckCircle2 size={14} color="#38bdf8" />
                Verification Result
              </span>
              <span className={`badge badge-${lastResult.report.verification_status}`}>
                {lastResult.report.verification_status.toUpperCase()}
              </span>
            </div>
            <div style={{ color: "#cbd5e1", marginTop: 4 }}>
              {lastResult.report.verification_reason}
            </div>
            {lastResult.alert_triggered && (
              <div style={{ color: "#fca5a5", marginTop: 5, fontWeight: 600 }}>
                Alert fired: {lastResult.alert_triggered.title} ({lastResult.alert_triggered.severity})
              </div>
            )}
          </div>
        )}
      </form>

      <div className="card">
        <div className="card-title">Recent Citizen Reports ({reports.length})</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {reports.map((r) => (
            <div key={r.id} className="street-list-item">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "0.78rem" }}>{r.sector}</strong>
                <span className={`badge badge-${r.verification_status}`}>
                  {r.verification_status} ({Math.round(r.confidence_score * 100)}%)
                </span>
              </div>
              <div style={{ fontSize: "0.75rem", color: "#e2e8f0", marginTop: 3 }}>
                ~{r.reported_depth_cm} cm — {r.description}
              </div>
              <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: 3 }}>
                {r.verification_reason}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
