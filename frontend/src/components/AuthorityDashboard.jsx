import React from "react";
import { Button, Card, CardBody, CardHeader, Chip } from "@heroui/react";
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
    <div className="flex flex-col gap-3">
      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold flex items-center gap-2 pb-1">
          <AlertTriangle size={15} className="text-orange-400" />
          Locality Alerts ({alerts.length})
        </CardHeader>
        <CardBody className="gap-2 pt-2">
          {alerts.length === 0 ? (
            <div className="text-xs text-slate-400">No active locality alerts.</div>
          ) : (
            alerts.map((a) => (
              <div
                key={a.id}
                className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/35 text-xs"
              >
                <div className="flex justify-between items-center gap-2">
                  <strong className="text-slate-100">{a.title}</strong>
                  <Chip
                    size="sm"
                    variant="flat"
                    color={a.severity === "Severe" ? "danger" : "warning"}
                    className="font-bold"
                  >
                    {a.severity}
                  </Chip>
                </div>
                <div className="text-slate-300 mt-1">{a.message}</div>
                <div className="flex justify-between items-center mt-2">
                  <span className="text-[11px] text-slate-400">Source: {a.trigger_source}</span>
                  <Button
                    size="sm"
                    variant="bordered"
                    className="h-6 text-[11px] px-2"
                    startContent={<Check size={12} />}
                    onPress={() => onResolveAlert(a.id)}
                  >
                    Resolve
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold flex items-center gap-2 pb-1">
          <ShieldAlert size={15} className="text-sky-400" />
          NMMC Pump &amp; Rescue Dispatch
        </CardHeader>
        <CardBody className="gap-2 pt-2">
          {recommendations.length === 0 ? (
            <div className="text-xs text-slate-400">
              No High/Severe streets right now. All pumps on standby.
            </div>
          ) : (
            recommendations.map((rec) => (
              <div
                key={rec.street_id}
                className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
              >
                <div className="flex justify-between items-center gap-2">
                  <strong className="text-slate-100">
                    #{rec.priority} {rec.street_name}
                  </strong>
                  <Chip
                    size="sm"
                    variant="flat"
                    color={rec.severity === "Severe" ? "danger" : "warning"}
                    className="font-bold"
                  >
                    {rec.severity}
                  </Chip>
                </div>
                <div className="text-slate-400 mt-1">
                  ~{rec.predicted_depth_cm} cm • {rec.reason}
                </div>
                <div className="flex justify-between items-center gap-2 mt-2">
                  <span className="text-slate-200">{rec.action_summary}</span>
                  {rec.suggested_unit && (
                    <Button
                      size="sm"
                      color="primary"
                      className="h-7 text-xs shrink-0"
                      startContent={<Truck size={12} />}
                      onPress={() => onDispatch(rec.suggested_unit.id, rec.street_id, "dispatch")}
                    >
                      Dispatch
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>

      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="text-sm font-bold pb-1">
          Fleet Status ({units.length} Units)
        </CardHeader>
        <CardBody className="gap-1.5 pt-2">
          {units.map((u) => (
            <div
              key={u.id}
              className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-950/60 border border-slate-800/70"
            >
              <div>
                <strong className="text-slate-100">{u.name}</strong>
                <div className="text-[11px] text-slate-400">
                  {u.unit_type.toUpperCase()} • {u.capacity_label}
                  {u.assigned_street_id ? ` • At ${u.assigned_street_id}` : ""}
                </div>
              </div>
              {u.status === "dispatched" ? (
                <Button
                  size="sm"
                  color="danger"
                  variant="flat"
                  className="h-6 text-[11px] px-2"
                  onPress={() => onDispatch(u.id, null, "recall")}
                >
                  Recall
                </Button>
              ) : (
                <Chip size="sm" variant="flat" color="success" className="font-bold">
                  Standby
                </Chip>
              )}
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
