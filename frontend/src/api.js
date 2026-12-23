const API_BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API request failed");
  }
  return res.json();
}

export const api = {
  getWeather: () => request("/weather"),
  getNodes: () => request("/nodes"),
  getNetwork: (
    rainfall,
    highTide,
    syncAlerts = false,
    { pumpFailure = false, blockedDrains = false, preventiveIntervention = false } = {}
  ) =>
    request(
      `/network?rainfall_mm_hr=${encodeURIComponent(
        rainfall
      )}&high_tide=${highTide}&pump_failure=${pumpFailure}&blocked_drains=${blockedDrains}&preventive_intervention=${preventiveIntervention}&sync_alerts=${syncAlerts}`
    ),
  compareSimulation: (rainfall, highTide, pumpFailure, blockedDrains) =>
    request(
      `/simulate/compare?rainfall_mm_hr=${encodeURIComponent(
        rainfall
      )}&high_tide=${highTide}&pump_failure=${pumpFailure}&blocked_drains=${blockedDrains}`
    ),
  updateStreet: (streetId, payload) =>
    request(`/streets/${encodeURIComponent(streetId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getReports: () => request("/reports"),
  submitReport: (formData) =>
    request("/reports", {
      method: "POST",
      body: formData,
    }),
  updateReport: (reportId, payload) =>
    request(`/reports/${encodeURIComponent(reportId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  deleteReport: (reportId) =>
    request(`/reports/${encodeURIComponent(reportId)}`, { method: "DELETE" }),
  getAlerts: () => request("/alerts"),
  createAlert: (payload) =>
    request("/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  resolveAlert: (id) =>
    request(`/alerts/${encodeURIComponent(id)}/resolve`, { method: "POST" }),
  deleteAlert: (id) =>
    request(`/alerts/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getRoute: (origin, destination, rainfall, highTide) =>
    request(
      `/route?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(
        destination
      )}&rainfall_mm_hr=${encodeURIComponent(rainfall)}&high_tide=${highTide}`
    ),
  getAuthorityRecommendations: (rainfall, highTide) =>
    request(
      `/authority/recommendations?rainfall_mm_hr=${encodeURIComponent(
        rainfall
      )}&high_tide=${highTide}`
    ),
  dispatchUnit: (unitId, streetId, action = "dispatch") =>
    request("/authority/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unit_id: unitId, street_id: streetId, action }),
    }),
};
