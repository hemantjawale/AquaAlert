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
  getNetwork: (rainfall, highTide, syncAlerts = false) =>
    request(
      `/network?rainfall_mm_hr=${encodeURIComponent(rainfall)}&high_tide=${highTide}&sync_alerts=${syncAlerts}`
    ),
  getReports: () => request("/reports"),
  submitReport: (formData) =>
    request("/reports", {
      method: "POST",
      body: formData,
    }),
  getAlerts: () => request("/alerts"),
  resolveAlert: (id) =>
    request(`/alerts/${encodeURIComponent(id)}/resolve`, { method: "POST" }),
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
