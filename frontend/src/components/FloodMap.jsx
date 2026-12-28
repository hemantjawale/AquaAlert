import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";

const VASHI_CENTER = [19.0745, 73.001];

function FitBounds({ streets, selectedStreetId, expanded }) {
  const map = useMap();
  const previous = useRef();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      if (!selectedStreetId && streets.length)
        map.fitBounds(
          streets.flatMap((s) => s.coordinates),
          { padding: [32, 32], animate: false },
        );
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, expanded, selectedStreetId, streets.length]);

  useEffect(() => {
    if (previous.current === selectedStreetId || !streets.length) return;
    const selected = streets.find((s) => s.id === selectedStreetId);
    previous.current = selectedStreetId;
    if (selected) {
      map.fitBounds(selected.coordinates, { padding: [50, 50], maxZoom: 16 });
      return;
    }
    const allPoints = streets.flatMap((s) => s.coordinates || []);
    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, {
        paddingTopLeft: [14, 14],
        paddingBottomRight: [14, 26],
      });
    }
  }, [streets, map, selectedStreetId]);

  return null;
}

export default function FloodMap({
  streets,
  pins,
  highlighted,
  expanded,
  sensors,
  reports,
  historicalSpots,
  selectedStreetId,
  onSelectStreet,
  routeData,
  showSensors,
  showHistory,
}) {
  const [legendOpen, setLegendOpen] = useState(false);

  return (
    <div className="map-container">
      <MapContainer
        center={VASHI_CENTER}
        zoom={15}
        zoomSnap={0.05}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds
          expanded={expanded}
          streets={streets}
          selectedStreetId={selectedStreetId}
        />

        {streets.map((st) => (
          <Polyline
            key={"outline" + st.id}
            positions={st.coordinates}
            interactive={false}
            pathOptions={{
              color: highlighted === st.id ? "#142d58" : "white",
              weight: highlighted === st.id ? 12 : 9,
              opacity: 0.93,
            }}
          />
        ))}
        {pins.map((st, i) => {
          const coords = st.coordinates;
          const mid =
            coords.length === 2
              ? coords[0].map((n, k) => (n + coords[1][k]) / 2)
              : coords[Math.floor(coords.length / 2)];
          return (
            <Marker
              key={st.id}
              position={mid}
              title={st.name}
              icon={L.divIcon({
                className:
                  "rank-pin" + (highlighted === st.id ? " active" : ""),
                html: String(i + 1),
                iconSize: [27, 27],
              })}
              eventHandlers={{ click: () => onSelectStreet(st) }}
            />
          );
        })}
        {/* Street segments colored by flood severity */}
        {streets.map((st) => {
          const isSelected = st.id === selectedStreetId;
          return (
            <Polyline
              key={st.id}
              positions={st.coordinates}
              pathOptions={{
                color: st.color,
                weight: isSelected ? 9 : 5,
                opacity: highlighted && highlighted !== st.id ? 0.5 : 1,
              }}
              eventHandlers={{
                click: () => onSelectStreet(st),
              }}
            >
              <Tooltip sticky>
                <div style={{ fontSize: "12px", lineHeight: 1.4 }}>
                  <strong>{st.name}</strong> ({st.severity} — {st.risk_score}
                  /100)
                  <br />
                  Depth: ~{st.predicted_depth_cm} cm | Drain:{" "}
                  {st.drain_load_pct}%
                  <br />
                  <em>{st.reason}</em>
                </div>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Standard shortest route (dashed red if unsafe) */}
        {routeData?.normal_route?.coordinates?.length > 1 && (
          <Polyline
            positions={routeData.normal_route.coordinates}
            pathOptions={{
              color: routeData.normal_route.is_safe ? "#38bdf8" : "#f43f5e",
              weight: 4,
              dashArray: "8 8",
              opacity: 0.9,
            }}
          />
        )}

        {/* Flood-safe recommended route (solid cyan) */}
        {routeData?.safe_route?.coordinates?.length > 1 && (
          <Polyline
            positions={routeData.safe_route.coordinates}
            pathOptions={{
              color: "#38bdf8",
              weight: 5,
              opacity: 0.95,
            }}
          />
        )}

        {/* Simulated IoT Water Sensors */}
        {showSensors &&
          sensors.map((s) => (
            <CircleMarker
              key={s.id}
              center={[s.lat, s.lon]}
              radius={7}
              pathOptions={{
                color: "#0f172a",
                weight: 2,
                fillColor:
                  s.status === "critical"
                    ? "#ef4444"
                    : s.status === "warning"
                      ? "#f59e0b"
                      : "#38bdf8",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div style={{ color: "#0f172a", fontSize: "12px" }}>
                  <strong>{s.name}</strong> (Simulated IoT)
                  <br />
                  Water Level: <strong>{s.water_level_cm} cm</strong> (
                  {s.status.toUpperCase()})
                  <br />
                  Warn: {s.warning_threshold_cm} cm | Crit:{" "}
                  {s.critical_threshold_cm} cm
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Historical Flood Spots */}
        {showHistory &&
          historicalSpots.map((h) => (
            <CircleMarker
              key={h.id}
              center={[h.lat, h.lon]}
              radius={6}
              pathOptions={{
                color: "#c084fc",
                weight: 2,
                fillColor: "#7e22ce",
                fillOpacity: 0.85,
              }}
            >
              <Popup>
                <div style={{ color: "#0f172a", fontSize: "12px" }}>
                  <strong>Past Hotspot: {h.title}</strong>
                  <br />
                  Max Recorded: {h.max_recorded_depth_cm} cm ({h.last_year})
                  <br />
                  {h.notes}
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Citizen Reports (white-ringed markers) */}
        {reports.map((r) => (
          <CircleMarker
            key={r.id}
            center={[r.lat, r.lon]}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              weight: 2.5,
              fillColor:
                r.verification_status === "verified"
                  ? "#22c55e"
                  : r.verification_status === "pending"
                    ? "#eab308"
                    : "#ef4444",
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div
                style={{
                  color: "#0f172a",
                  fontSize: "12px",
                  maxWidth: "230px",
                }}
              >
                <strong>
                  Citizen Report ({r.verification_status.toUpperCase()})
                </strong>
                <br />
                Reporter: {r.reporter_name} | Depth: {r.reported_depth_cm} cm
                <br />
                {r.description}
                <br />
                <em style={{ color: "#334155" }}>{r.verification_reason}</em>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="map-legend">
        <button
          type="button"
          onClick={() => setLegendOpen((v) => !v)}
          className="flex items-center justify-between gap-4 font-bold text-slate-900 w-full text-left"
        >
          <span className="flex gap-3">
            {["Low", "Medium", "High", "Severe"].map((label, i) => (
              <span key={label}>
                <i
                  className="swatch"
                  style={{
                    background: ["#22c55e", "#eab308", "#f97316", "#ef4444"][i],
                  }}
                />{" "}
                {label}
              </span>
            ))}
          </span>
          {legendOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>

        {legendOpen && (
          <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-200">
            <div className="legend-row">
              <span className="swatch" style={{ background: "#22c55e" }} /> Low
              (&lt;30)
              <span
                className="swatch ml-2"
                style={{ background: "#eab308" }}
              />{" "}
              Medium (30-54)
            </div>
            <div className="legend-row">
              <span className="swatch" style={{ background: "#f97316" }} /> High
              (55-74)
              <span
                className="swatch ml-2"
                style={{ background: "#ef4444" }}
              />{" "}
              Severe (75+)
            </div>
            <div className="text-xs text-slate-600 space-y-0.5 pt-1">
              <div>
                <span className="text-sky-700">●</span> Cyan /{" "}
                <span className="text-amber-700">●</span> Orange /{" "}
                <span className="text-red-700">●</span> Red dot: IoT Drain
                Sensor
              </div>
              <div>
                <span className="text-purple-700">●</span> Purple dot: Past
                Flood Hotspot
              </div>
              <div>
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white align-middle mr-1" />
                White-ringed dot: Citizen Report (green/yellow/red)
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
