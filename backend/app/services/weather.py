"""Open-Meteo live rainfall forecast integration for Vashi, Navi Mumbai."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import httpx

VASHI_LAT = 19.0771
VASHI_LON = 72.9986
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


def fetch_open_meteo_forecast(lat: float = VASHI_LAT, lon: float = VASHI_LON) -> dict[str, Any]:
    """Fetch live current & next-6h rainfall forecast from Open-Meteo.

    Falls back gracefully to a realistic monsoon baseline if offline or rate-limited.
    """
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "rain,precipitation,temperature_2m",
        "hourly": "rain,precipitation_probability",
        "forecast_hours": 7,
        "timezone": "Asia/Kolkata",
    }
    try:
        with httpx.Client(timeout=4.0) as client:
            resp = client.get(OPEN_METEO_URL, params=params)
            resp.raise_for_status()
            data = resp.json()

        current_rain = float(data.get("current", {}).get("rain", 0.0) or 0.0)
        temp_c = float(data.get("current", {}).get("temperature_2m", 28.5) or 28.5)
        hourly = data.get("hourly", {})
        times = hourly.get("time", [])[1:7]
        rains = [float(x or 0.0) for x in hourly.get("rain", [])[1:7]]
        probs = [int(x or 0) for x in hourly.get("precipitation_probability", [])[1:7]]

        if not len(times) == len(rains) == len(probs) == 6:
            raise ValueError("Incomplete forecast")
        peak_next_6h = max(rains) if rains else current_rain
        return {
            "source": "open-meteo-live",
            "locality": "Vashi, Navi Mumbai",
            "lat": lat,
            "lon": lon,
            "current_rain_mm_hr": round(current_rain, 1),
            "peak_next_6h_mm_hr": round(peak_next_6h, 1),
            "temperature_c": round(temp_c, 1),
            "hourly": [
                {"time": t, "rain_mm_hr": r, "probability_pct": p}
                for t, r, p in zip(times, rains, probs)
            ],
            "fetched_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        return {
            "source": "offline-fallback",
            "locality": "Vashi, Navi Mumbai",
            "lat": lat,
            "lon": lon,
            "current_rain_mm_hr": 18.0,
            "peak_next_6h_mm_hr": 24.0,
            "temperature_c": 27.8,
            "hourly": [
                {"time": "+1h", "rain_mm_hr": 18.0, "probability_pct": 70},
                {"time": "+2h", "rain_mm_hr": 22.0, "probability_pct": 80},
                {"time": "+3h", "rain_mm_hr": 24.0, "probability_pct": 85},
                {"time": "+4h", "rain_mm_hr": 16.0, "probability_pct": 65},
                {"time": "+5h", "rain_mm_hr": 12.0, "probability_pct": 55},
                {"time": "+6h", "rain_mm_hr": 8.0, "probability_pct": 45},
            ],
            "fallback_reason": str(exc),
            "fetched_at": datetime.now(timezone.utc).isoformat(),
        }
