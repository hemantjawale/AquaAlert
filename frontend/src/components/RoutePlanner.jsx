import React, { useState } from "react";
import { Button, Card, CardBody, CardHeader, Chip, Select, SelectItem } from "@heroui/react";
import { Navigation, ShieldCheck } from "lucide-react";

export default function RoutePlanner({ nodes, routeData, onFindRoute, onClearRoute }) {
  const [origin, setOrigin] = useState("N_VASHI_STN");
  const [destination, setDestination] = useState("N_APMC_E");
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onFindRoute(origin, destination);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Card className="bg-slate-900/90 border border-slate-700/80">
        <CardHeader className="flex justify-between items-center pb-1">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Navigation size={15} className="text-sky-400" />
            Flood-Safe Route Finder
          </span>
          {routeData && (
            <Button size="sm" variant="bordered" className="h-6 text-xs px-2" onPress={onClearRoute}>
              Clear
            </Button>
          )}
        </CardHeader>

        <CardBody className="pt-2">
          <form onSubmit={handleSearch} className="flex flex-col gap-2.5">
            <Select
              size="sm"
              label="Origin"
              selectedKeys={origin ? [origin] : []}
              onSelectionChange={(keys) => {
                const first = Array.from(keys)[0];
                if (first) setOrigin(String(first));
              }}
            >
              {nodes.map((n) => (
                <SelectItem key={n.id} textValue={n.label}>
                  {n.label}
                </SelectItem>
              ))}
            </Select>

            <Select
              size="sm"
              label="Destination"
              selectedKeys={destination ? [destination] : []}
              onSelectionChange={(keys) => {
                const first = Array.from(keys)[0];
                if (first) setDestination(String(first));
              }}
            >
              {nodes.map((n) => (
                <SelectItem key={n.id} textValue={n.label}>
                  {n.label}
                </SelectItem>
              ))}
            </Select>

            <Button
              type="submit"
              color="primary"
              size="sm"
              isLoading={loading}
              isDisabled={origin === destination}
            >
              Compare Standard vs. Safe Route
            </Button>
          </form>
        </CardBody>
      </Card>

      {routeData && (
        <Card className="bg-slate-900/90 border border-slate-700/80 text-xs">
          <CardHeader className="flex justify-between items-center pb-1">
            <span className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck size={15} className="text-emerald-400" />
              Route Comparison
            </span>
            <Chip
              size="sm"
              variant="flat"
              color={routeData.safe_route.is_safe ? "success" : "warning"}
              className="font-bold"
            >
              {routeData.safe_route.is_safe ? "Flood-Free Detour" : "Partial Risk"}
            </Chip>
          </CardHeader>

          <CardBody className="gap-3 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 text-center">
                <div className="text-[11px] font-bold text-rose-400">Standard Shortest</div>
                <div className="text-base font-extrabold mt-0.5">
                  {(routeData.normal_route.distance_m / 1000).toFixed(2)} km
                </div>
                <div className="text-[11px] text-slate-400">
                  ETA {routeData.normal_route.eta_min} min •{" "}
                  {routeData.normal_route.flooded_segments.length} flooded
                </div>
              </div>

              <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 text-center">
                <div className="text-[11px] font-bold text-sky-400">Safe Detour (Cyan)</div>
                <div className="text-base font-extrabold mt-0.5">
                  {(routeData.safe_route.distance_m / 1000).toFixed(2)} km
                </div>
                <div className="text-[11px] text-slate-400">
                  ETA {routeData.safe_route.eta_min} min •{" "}
                  {routeData.safe_route.flooded_segments.length} flooded
                </div>
              </div>
            </div>

            {routeData.avoided_flooded_streets.length > 0 ? (
              <div>
                <strong className="text-orange-300">Avoided Flooded Streets:</strong>
                <ul className="list-disc pl-4 mt-1 text-slate-300 space-y-1">
                  {routeData.avoided_flooded_streets.map((s) => (
                    <li key={s.id}>
                      <strong>{s.name}</strong> ({s.severity}) — {s.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="text-emerald-400">
                Standard shortest path is currently clear of High/Severe flooding.
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
