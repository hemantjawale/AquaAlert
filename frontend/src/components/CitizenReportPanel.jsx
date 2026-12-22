import React, { useState } from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Input,
  Select,
  SelectItem,
  Textarea,
} from "@heroui/react";
import { Camera, CheckCircle2, Send } from "lucide-react";

const STATUS_COLOR = {
  verified: "success",
  pending: "warning",
  flagged: "danger",
};

export default function CitizenReportPanel({
  streets,
  reports,
  rainfall,
  highTide,
  onSubmitReport,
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
      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold flex items-center gap-2 pb-1">
          <Camera size={15} className="text-sky-400" />
          Report Waterlogging
        </CardHeader>
        <CardBody className="pt-2">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
            <Select
              size="sm"
              label="Street / Pocket"
              selectedKeys={streetId ? [streetId] : []}
              onSelectionChange={(keys) => {
                const first = Array.from(keys)[0];
                if (first) setStreetId(String(first));
              }}
            >
              {streets.map((s) => (
                <SelectItem key={s.id} textValue={`${s.name} (${s.sector})`}>
                  {s.name} ({s.sector})
                </SelectItem>
              ))}
            </Select>

            <div className="grid grid-cols-2 gap-2">
              <Input
                size="sm"
                type="number"
                label="Water Depth (cm)"
                value={depthCm}
                onValueChange={setDepthCm}
                min={5}
                max={200}
                isRequired
              />
              <Input
                size="sm"
                label="Your Name"
                value={reporterName}
                onValueChange={setReporterName}
              />
            </div>

            <Textarea
              size="sm"
              label="Observation"
              minRows={2}
              value={description}
              onValueChange={setDescription}
              isRequired
            />

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Photo Evidence (optional)
              </label>
              <input
                type="file"
                accept="image/*"
                className="text-xs text-slate-400"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              />
            </div>

            <Button
              type="submit"
              color="primary"
              size="sm"
              isLoading={submitting}
              startContent={!submitting && <Send size={14} />}
            >
              {submitting ? "Verifying..." : "Submit & Auto-Verify"}
            </Button>
          </form>

          {lastResult?.report && (
            <div className="mt-3 p-2.5 rounded-lg bg-slate-950/80 border border-slate-700 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-slate-100">
                  <CheckCircle2 size={14} className="text-sky-400" />
                  Verification Result
                </span>
                <Chip
                  size="sm"
                  variant="flat"
                  color={STATUS_COLOR[lastResult.report.verification_status] || "default"}
                  className="font-bold uppercase"
                >
                  {lastResult.report.verification_status}
                </Chip>
              </div>
              <div className="text-slate-300 mt-1">{lastResult.report.verification_reason}</div>
              {lastResult.alert_triggered && (
                <div className="text-red-300 mt-1.5 font-semibold">
                  Alert fired: {lastResult.alert_triggered.title} (
                  {lastResult.alert_triggered.severity})
                </div>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold pb-1">
          Recent Citizen Reports ({reports.length})
        </CardHeader>
        <CardBody className="gap-2 pt-2">
          {reports.map((r) => (
            <div
              key={r.id}
              className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
            >
              <div className="flex justify-between items-center gap-2">
                <strong className="text-slate-100">{r.sector}</strong>
                <Chip
                  size="sm"
                  variant="flat"
                  color={STATUS_COLOR[r.verification_status] || "default"}
                  className="font-bold"
                >
                  {r.verification_status} ({Math.round(r.confidence_score * 100)}%)
                </Chip>
              </div>
              <div className="text-slate-200 mt-1">
                ~{r.reported_depth_cm} cm — {r.description}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{r.verification_reason}</div>
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
