import React, { useState } from "react";
import { Navigation, ShieldCheck } from "lucide-react";

export default function RoutePlanner({
  nodes,
  routeData,
  onFindRoute,
  onClearRoute,
}) {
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
      <form
        onSubmit={handleSearch}
        className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-2.5"
      >
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Navigation size={15} className="text-sky-700 shrink-0" />
            Route comparison
          </span>
          {routeData && (
            <button
              type="button"
              onClick={onClearRoute}
              className="px-2 py-0.5 rounded bg-white border border-slate-200 text-xs text-slate-800 hover:border-sky-400"
            >
              Clear
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1 font-medium">
            Origin
          </label>
          <select
            value={origin}
            onChange={(e) => {
              onClearRoute();
              setOrigin(e.target.value);
            }}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1 font-medium">
            Destination
          </label>
          <select
            value={destination}
            onChange={(e) => {
              onClearRoute();
              setDestination(e.target.value);
            }}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading || origin === destination}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
        >
          {loading ? "Comparing routes..." : "Compare routes"}
        </button>
      </form>

      {routeData && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col gap-3 text-xs">
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck size={15} className="text-emerald-700 shrink-0" />
              Route Comparison
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                routeData.safe_route.is_safe
                  ? "bg-emerald-500/20 text-emerald-700 border-emerald-500/40"
                  : "bg-orange-500/20 text-orange-700 border-orange-500/40"
              }`}
            >
              {routeData.safe_route.is_safe
                ? "No high-risk segments"
                : "Partial Risk"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 text-center">
              <div className="text-xs font-bold text-rose-700">
                Standard Shortest
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {(routeData.normal_route.distance_m / 1000).toFixed(2)} km
              </div>
              <div className="text-xs text-slate-600">
                ETA {routeData.normal_route.eta_min} min •{" "}
                {routeData.normal_route.flooded_segments.length} flooded
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 text-center">
              <div className="text-xs font-bold text-sky-700">
                Risk-weighted (cyan)
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {(routeData.safe_route.distance_m / 1000).toFixed(2)} km
              </div>
              <div className="text-xs text-slate-600">
                ETA {routeData.safe_route.eta_min} min •{" "}
                {routeData.safe_route.flooded_segments.length} flooded
              </div>
            </div>
          </div>

          <p>{routeData.safe_route.street_names.join(" → ")}</p>
          {!routeData.safe_route.is_safe && (
            <p className="text-orange-700">
              Remaining high-risk stretches:{" "}
              {routeData.safe_route.flooded_segments
                .map((s) => s.name)
                .join(", ")}
            </p>
          )}
          <p>Simulated network. Check official advisories before travel.</p>
          {routeData.avoided_flooded_streets.length > 0 ? (
            <div>
              <strong className="text-orange-700">
                Avoided Flooded Streets:
              </strong>
              <ul className="list-disc pl-4 mt-1 text-slate-800 space-y-1">
                {routeData.avoided_flooded_streets.map((s) => (
                  <li key={s.id}>
                    <strong>{s.name}</strong> ({s.severity}) — {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : !routeData.normal_route.is_safe ? (
            <p className="text-orange-700">
              Both routes include high-risk streets.
            </p>
          ) : (
            <div className="text-emerald-700 font-medium">
              Standard shortest path is currently clear of High/Severe flooding.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
