import React, { useState } from "react";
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
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <form className="card" onSubmit={handleSearch}>
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Navigation size={15} color="#38bdf8" />
            Flood-Safe Route Finder
          </span>
          {routeData && (
            <button
              type="button"
              className="btn"
              style={{ padding: "3px 8px", fontSize: "0.7rem" }}
              onClick={onClearRoute}
            >
              Clear
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div>
            <label className="field-label">Origin</label>
            <select
              className="select"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Destination</label>
            <select
              className="select"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <button className="btn btn-primary" type="submit" disabled={loading || origin === destination}>
            {loading ? "Computing safe path..." : "Compare Standard vs. Safe Route"}
          </button>
        </div>
      </form>

      {routeData && (
        <div className="card" style={{ fontSize: "0.77rem" }}>
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={15} color="#4ade80" />
              Route Comparison
            </span>
            <span className={`badge ${routeData.safe_route.is_safe ? "badge-Low" : "badge-High"}`}>
              {routeData.safe_route.is_safe ? "Flood-Free Detour" : "Partial Risk"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
            <div className="stat-box">
              <div style={{ fontSize: "0.7rem", color: "#f43f5e", fontWeight: 700 }}>
                Standard Shortest
              </div>
              <div style={{ fontWeight: 800, fontSize: "0.95rem", marginTop: 2 }}>
                {(routeData.normal_route.distance_m / 1000).toFixed(2)} km
              </div>
              <div style={{ color: "#94a3b8", fontSize: "0.7rem" }}>
                ETA {routeData.normal_route.eta_min} min •{" "}
                {routeData.normal_route.flooded_segments.length} flooded
              </div>
            </div>

            <div className="stat-box">
              <div style={{ fontSize: "0.7rem", color: "#38bdf8", fontWeight: 700 }}>
                Safe Detour (Cyan)
              </div>
              <div style={{ fontWeight: 800, fontSize: "0.95rem", marginTop: 2 }}>
                {(routeData.safe_route.distance_m / 1000).toFixed(2)} km
              </div>
              <div style={{ color: "#94a3b8", fontSize: "0.7rem" }}>
                ETA {routeData.safe_route.eta_min} min •{" "}
                {routeData.safe_route.flooded_segments.length} flooded
              </div>
            </div>
          </div>

          {routeData.avoided_flooded_streets.length > 0 ? (
            <div>
              <strong style={{ color: "#fb923c" }}>Avoided Flooded Streets:</strong>
              <ul style={{ paddingLeft: 16, marginTop: 4, color: "#cbd5e1" }}>
                {routeData.avoided_flooded_streets.map((s) => (
                  <li key={s.id} style={{ marginBottom: 3 }}>
                    <strong>{s.name}</strong> ({s.severity}) — {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div style={{ color: "#4ade80" }}>
              Standard shortest path is currently clear of High/Severe flooding.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
