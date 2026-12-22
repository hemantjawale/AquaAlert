import React from "react";
import { Card, CardBody, CardHeader, Chip, Divider, Progress } from "@heroui/react";
import { Info } from "lucide-react";

const SEVERITY_CHIP = {
  Low: "success",
  Medium: "warning",
  High: "warning",
  Severe: "danger",
};

export default function StreetInspector({ street }) {
  if (!street) {
    return (
      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold">Street-Level Prediction</CardHeader>
        <CardBody className="text-xs text-slate-400 pt-0">
          Click any street on the Vashi map or list to inspect elevation, simulated drain load,
          ML vs. rule scores, and the flood-risk reason.
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900/90 border border-slate-700/80">
      <CardHeader className="flex justify-between items-start gap-2 pb-1">
        <div>
          <div className="text-sm font-bold text-slate-100 leading-snug">{street.name}</div>
          <div className="text-xs text-slate-400">
            {street.sector} • {street.length_m}m • Elev {street.elevation_m}m (SRTM)
          </div>
        </div>
        <Chip
          size="sm"
          variant="flat"
          color={SEVERITY_CHIP[street.severity] || "default"}
          className={street.severity === "High" ? "bg-orange-500/20 text-orange-300 font-bold" : "font-bold"}
        >
          {street.severity}
        </Chip>
      </CardHeader>

      <CardBody className="gap-3 pt-2">
        <div className="rounded-lg bg-slate-950/70 border border-sky-500/30 p-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-sky-300 mb-1">
            <Info size={14} />
            Why this street is {street.severity}:
          </div>
          <div className="text-slate-200">{street.reason}</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 text-center">
            <div className="text-lg font-extrabold" style={{ color: street.color }}>
              {street.risk_score}
            </div>
            <div className="text-[11px] uppercase text-slate-400">Ensemble Risk / 100</div>
          </div>
          <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 text-center">
            <div className="text-lg font-extrabold text-sky-400">
              ~{street.predicted_depth_cm} cm
            </div>
            <div className="text-[11px] uppercase text-slate-400">Est. Water Depth</div>
          </div>
        </div>

        <Progress
          size="sm"
          label={`Simulated Drain Load (${street.drain_capacity_mm_hr} mm/hr cap)`}
          value={Math.min(100, street.drain_load_pct)}
          showValueLabel={true}
          color={
            street.drain_load_pct >= 80
              ? "danger"
              : street.drain_load_pct >= 55
              ? "warning"
              : "success"
          }
          classNames={{ label: "text-xs text-slate-400", value: "text-xs text-slate-200 font-bold" }}
        />

        <div className="text-xs text-slate-400">
          Rule Score: <strong className="text-slate-200">{street.rule_score}</strong> | Random
          Forest (synthetic): <strong className="text-slate-200">{street.ml_score}</strong>
        </div>

        <Divider className="bg-slate-800" />
        <div className="text-xs text-slate-300">
          <strong>Action:</strong> {street.recommended_action}
        </div>
      </CardBody>
    </Card>
  );
}
