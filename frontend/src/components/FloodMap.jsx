import React from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
} from "react-leaflet";

const VASHI_CENTER = [19.0745, 72.9995];

export default function FloodMap({
  streets,
  sensors,
  reports,
  historicalSpots,
  selectedStreetId,
  onSelectStreet,
  routeData,
  showSensors,
  showHistory,
}) {
  return (
    <div className="map-container">
      <MapContainer center={VASHI_CENTER} zoom={15} scrollWheelZoom={true}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* Street segments colored by flood severity */}
        {streets.map((st) => {
          const isSelected = st.id === selectedStreetId;
          return (
            <Polyline
              key={st.id}
              positions={st.coordinates}
              pathOptions={{
                color: st.color,
                weight: isSelected ? 9 : 6,
                opacity: isSelected ? 1.0 : 0.85,
              }}
              eventHandlers={{
                click: () => onSelectStreet(st),
              }}
            >
              <Tooltip sticky>
                <div style={{ fontSize: "12px", lineHeight: 1.4 }}>
                  <strong>{st.name}</strong> ({st.severity} — {st.risk_score}/100)
                  <br />
                  Depth: ~{st.predicted_depth_cm} cm | Drain: {st.drain_load_pct}%
                  <br />
                  <em>{st.reason}</em>
                </div>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Standard shortest route (dashed red/orange if unsafe) */}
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
                  Water Level: <strong>{s.water_level_cm} cm</strong> ({s.status.toUpperCase()})
                  <br />
                  Warn: {s.warning_threshold_cm} cm | Crit: {s.critical_threshold_cm} cm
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
                fillOpacity: 0.8,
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

        {/* Citizen Reports */}
        {reports.map((r) => (
          <CircleMarker
            key={r.id}
            center={[r.lat, r.lon]}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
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
              <div style={{ color: "#0f172a", fontSize: "12px", maxWidth: "230px" }}>
                <strong>Citizen Report ({r.verification_status.toUpperCase()})</strong>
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
        <div style={{ fontWeight: 700, marginBottom: "2px" }}>Vashi Street Flood Risk</div>
        <div className="legend-row">
          <span className="swatch" style={{ background: "#22c55e" }} /> Low (&lt;30)
          <span className="swatch" style={{ background: "#eab308", marginLeft: 8 }} /> Medium (30-54)
        </div>
        <div className="legend-row">
          <span className="swatch" style={{ background: "#f97316" }} /> High (55-74)
          <span className="swatch" style={{ background: "#ef4444", marginLeft: 8 }} /> Severe (75+)
        </div>
        <div className="legend-row" style={{ color: "#94a3b8", marginTop: 2 }}>
          <span>● Cyan/Red: IoT Sensor</span>
          <span style={{ marginLeft: 8 }}>● Purple: Past Hotspot</span>
        </div>
      </div>
    </div>
  );
}
