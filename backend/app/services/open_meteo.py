from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import math
import httpx

from app.core.config import get_settings
from app.services.aqi_calculator import compute_cpcb_aqi, get_health_tips, summarize_us_aqi

WMO_WEATHER_CODES: Dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    80: "Rain showers",
    81: "Moderate showers",
    95: "Thunderstorm",
}


def degrees_to_cardinal(deg: Optional[float]) -> str:
    if deg is None:
        return "N/A"
    dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
    idx = int((deg + 22.5) // 45) % 8
    return dirs[idx]


def _fallback_cities(query: str) -> List[Dict[str, Any]]:
    presets = [
        {"name": "Kurnool", "admin1": "Andhra Pradesh", "country": "India", "latitude": 15.8281, "longitude": 78.0373},
        {"name": "Hyderabad", "admin1": "Telangana", "country": "India", "latitude": 17.385, "longitude": 78.4867},
        {"name": "Vijayawada", "admin1": "Andhra Pradesh", "country": "India", "latitude": 16.5062, "longitude": 80.648},
        {"name": "Bengaluru", "admin1": "Karnataka", "country": "India", "latitude": 12.9716, "longitude": 77.5946},
        {"name": "Chennai", "admin1": "Tamil Nadu", "country": "India", "latitude": 13.0827, "longitude": 80.2707},
        {"name": "Mumbai", "admin1": "Maharashtra", "country": "India", "latitude": 19.076, "longitude": 72.8777},
        {"name": "New Delhi", "admin1": "Delhi", "country": "India", "latitude": 28.6139, "longitude": 77.209},
        {"name": "Pune", "admin1": "Maharashtra", "country": "India", "latitude": 18.5204, "longitude": 73.8567},
    ]
    q = query.lower().strip()
    matches = [c for c in presets if q in c["name"].lower() or q in c["admin1"].lower()]
    return matches or presets[:3]


async def search_cities(query: str) -> Dict[str, Any]:
    settings = get_settings()
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                settings.open_meteo_geocoding_url,
                params={"name": query, "count": 8, "language": "en", "format": "json"},
            )
            resp.raise_for_status()
            data = resp.json()
            raw_results = data.get("results") or []
            results = [
                {
                    "name": item.get("name", ""),
                    "admin1": item.get("admin1", ""),
                    "country": item.get("country", ""),
                    "latitude": float(item["latitude"]),
                    "longitude": float(item["longitude"]),
                    "label": ", ".join(
                        [p for p in [item.get("name"), item.get("admin1"), item.get("country")] if p]
                    ),
                }
                for item in raw_results
            ]
            return {"results": results, "is_demo": False}
    except Exception:
        return {"results": _fallback_cities(query), "is_demo": True}


def _demo_air_quality(lat: float, lon: float, city: str) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    hourly = []
    for offset in range(-24, 72):
        ts = now + timedelta(hours=offset)
        diurnal = math.sin((ts.hour - 6) / 24 * 2 * math.pi)
        pm25 = round(36 + 12 * diurnal + ((abs(lat) % 5) * 1.5), 1)
        pm10 = round(pm25 * 1.75, 1)
        no2 = round(24 + 8 * diurnal, 1)
        co = round(480 + 120 * diurnal, 1)
        o3 = round(58 - 14 * diurnal, 1)
        so2 = round(11 + 3 * diurnal, 1)
        cpcb = compute_cpcb_aqi(pm25, pm10, no2, o3, so2, co)
        us_aqi = int(round(pm25 * 2.4))
        hourly.append(
            {
                "time": ts.isoformat(),
                "pm2_5": pm25,
                "pm10": pm10,
                "nitrogen_dioxide": no2,
                "carbon_monoxide": co,
                "ozone": o3,
                "sulphur_dioxide": so2,
                "us_aqi": us_aqi,
                "cpcb_aqi": cpcb["value"],
                "is_forecast": offset > 0,
            }
        )

    cur = hourly[24]
    cpcb_summary = compute_cpcb_aqi(
        cur["pm2_5"], cur["pm10"], cur["nitrogen_dioxide"], cur["ozone"], cur["sulphur_dioxide"], cur["carbon_monoxide"]
    )
    return {
        "location": {"name": city, "latitude": lat, "longitude": lon, "label": city},
        "source": "Fallback Demonstration Data (Open-Meteo Air Quality API unreachable)",
        "is_demo": True,
        "last_updated": now.isoformat(),
        "current": {
            "pm2_5": cur["pm2_5"],
            "pm10": cur["pm10"],
            "nitrogen_dioxide": cur["nitrogen_dioxide"],
            "carbon_monoxide": cur["carbon_monoxide"],
            "ozone": cur["ozone"],
            "sulphur_dioxide": cur["sulphur_dioxide"],
            "us_aqi": cur["us_aqi"],
            "european_aqi": None,
        },
        "cpcb_aqi": cpcb_summary,
        "us_aqi_summary": summarize_us_aqi(cur["us_aqi"], cpcb_summary["dominant_pollutant"]),
        "hourly": hourly,
        "health_tips": get_health_tips(cpcb_summary["value"]),
        "disclaimer": (
            "Demonstration fallback data shown because the live Open-Meteo API could not be reached. "
            "Health tips are general informational guidance and not a medical diagnosis."
        ),
    }


async def fetch_air_quality(lat: float, lon: float, city: str) -> Dict[str, Any]:
    settings = get_settings()
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
        "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi",
        "past_days": 1,
        "forecast_days": 3,
        "timezone": "auto",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(settings.open_meteo_air_quality_url, params=params)
            resp.raise_for_status()
            payload = resp.json()

        current = payload.get("current", {})
        hourly_raw = payload.get("hourly", {})
        times = hourly_raw.get("time", [])

        current_time_str = current.get("time") or (times[24] if len(times) > 24 else datetime.now(timezone.utc).isoformat())

        hourly: List[Dict[str, Any]] = []
        for idx, t in enumerate(times):
            pm25 = hourly_raw.get("pm2_5", [None])[idx] if idx < len(hourly_raw.get("pm2_5", [])) else None
            pm10 = hourly_raw.get("pm10", [None])[idx] if idx < len(hourly_raw.get("pm10", [])) else None
            no2 = hourly_raw.get("nitrogen_dioxide", [None])[idx] if idx < len(hourly_raw.get("nitrogen_dioxide", [])) else None
            co = hourly_raw.get("carbon_monoxide", [None])[idx] if idx < len(hourly_raw.get("carbon_monoxide", [])) else None
            o3 = hourly_raw.get("ozone", [None])[idx] if idx < len(hourly_raw.get("ozone", [])) else None
            so2 = hourly_raw.get("sulphur_dioxide", [None])[idx] if idx < len(hourly_raw.get("sulphur_dioxide", [])) else None
            us_aqi = hourly_raw.get("us_aqi", [None])[idx] if idx < len(hourly_raw.get("us_aqi", [])) else None

            cpcb = compute_cpcb_aqi(pm25, pm10, no2, o3, so2, co)
            hourly.append(
                {
                    "time": t,
                    "pm2_5": pm25,
                    "pm10": pm10,
                    "nitrogen_dioxide": no2,
                    "carbon_monoxide": co,
                    "ozone": o3,
                    "sulphur_dioxide": so2,
                    "us_aqi": us_aqi,
                    "cpcb_aqi": cpcb["value"],
                    "is_forecast": t > current_time_str,
                }
            )

        cpcb_summary = compute_cpcb_aqi(
            current.get("pm2_5"),
            current.get("pm10"),
            current.get("nitrogen_dioxide"),
            current.get("ozone"),
            current.get("sulphur_dioxide"),
            current.get("carbon_monoxide"),
        )
        us_summary = summarize_us_aqi(current.get("us_aqi"), cpcb_summary["dominant_pollutant"])

        return {
            "location": {"name": city, "latitude": lat, "longitude": lon, "label": city},
            "source": "Open-Meteo Air Quality API (CAMS Global Atmospheric Model)",
            "is_demo": False,
            "last_updated": current_time_str,
            "current": {
                "pm2_5": current.get("pm2_5"),
                "pm10": current.get("pm10"),
                "nitrogen_dioxide": current.get("nitrogen_dioxide"),
                "carbon_monoxide": current.get("carbon_monoxide"),
                "ozone": current.get("ozone"),
                "sulphur_dioxide": current.get("sulphur_dioxide"),
                "us_aqi": current.get("us_aqi"),
                "european_aqi": current.get("european_aqi"),
            },
            "cpcb_aqi": cpcb_summary,
            "us_aqi_summary": us_summary,
            "hourly": hourly,
            "health_tips": get_health_tips(cpcb_summary["value"]),
            "disclaimer": (
                "Atmospheric model estimates from Open-Meteo / CAMS. Health recommendations are general "
                "informational guidance and do not constitute medical advice or a clinical diagnosis."
            ),
        }
    except Exception:
        return _demo_air_quality(lat, lon, city)


def _demo_weather(lat: float, lon: float, city: str) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    hourly = []
    for offset in range(-24, 72):
        ts = now + timedelta(hours=offset)
        temp = round(29 + 5 * math.sin((ts.hour - 9) / 24 * 2 * math.pi), 1)
        hum = round(55 - 12 * math.sin((ts.hour - 9) / 24 * 2 * math.pi), 0)
        wind = round(10 + 3 * math.cos(ts.hour / 24 * 2 * math.pi), 1)
        hourly.append(
            {
                "time": ts.isoformat(),
                "temperature_c": temp,
                "humidity": hum,
                "wind_speed_kmh": wind,
                "wind_direction_deg": 245,
                "weather_code": 1,
                "weather_summary": "Mainly clear",
                "is_forecast": offset > 0,
            }
        )
    cur = hourly[24]
    return {
        "location": {"name": city, "latitude": lat, "longitude": lon, "label": city},
        "source": "Fallback Demonstration Data (Open-Meteo Weather API unreachable)",
        "is_demo": True,
        "last_updated": now.isoformat(),
        "current": {
            "temperature_c": cur["temperature_c"],
            "humidity": cur["humidity"],
            "wind_speed_kmh": cur["wind_speed_kmh"],
            "wind_direction_deg": cur["wind_direction_deg"],
            "wind_direction_cardinal": degrees_to_cardinal(cur["wind_direction_deg"]),
            "weather_code": 1,
            "weather_summary": "Mainly clear",
        },
        "hourly": hourly,
    }


async def fetch_weather(lat: float, lon: float, city: str) -> Dict[str, Any]:
    settings = get_settings()
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code",
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code",
        "past_days": 1,
        "forecast_days": 3,
        "timezone": "auto",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(settings.open_meteo_weather_url, params=params)
            resp.raise_for_status()
            payload = resp.json()

        current = payload.get("current", {})
        hourly_raw = payload.get("hourly", {})
        times = hourly_raw.get("time", [])
        current_time_str = current.get("time") or (times[24] if len(times) > 24 else datetime.now(timezone.utc).isoformat())

        hourly = []
        for idx, t in enumerate(times):
            wcode = hourly_raw.get("weather_code", [None])[idx] if idx < len(hourly_raw.get("weather_code", [])) else None
            hourly.append(
                {
                    "time": t,
                    "temperature_c": hourly_raw.get("temperature_2m", [None])[idx] if idx < len(hourly_raw.get("temperature_2m", [])) else None,
                    "humidity": hourly_raw.get("relative_humidity_2m", [None])[idx] if idx < len(hourly_raw.get("relative_humidity_2m", [])) else None,
                    "wind_speed_kmh": hourly_raw.get("wind_speed_10m", [None])[idx] if idx < len(hourly_raw.get("wind_speed_10m", [])) else None,
                    "wind_direction_deg": hourly_raw.get("wind_direction_10m", [None])[idx] if idx < len(hourly_raw.get("wind_direction_10m", [])) else None,
                    "weather_code": wcode,
                    "weather_summary": WMO_WEATHER_CODES.get(wcode, "Fair") if wcode is not None else "Fair",
                    "is_forecast": t > current_time_str,
                }
            )

        wcode_cur = current.get("weather_code")
        wind_deg = current.get("wind_direction_10m")

        return {
            "location": {"name": city, "latitude": lat, "longitude": lon, "label": city},
            "source": "Open-Meteo Weather Forecast API",
            "is_demo": False,
            "last_updated": current_time_str,
            "current": {
                "temperature_c": current.get("temperature_2m"),
                "humidity": current.get("relative_humidity_2m"),
                "wind_speed_kmh": current.get("wind_speed_10m"),
                "wind_direction_deg": wind_deg,
                "wind_direction_cardinal": degrees_to_cardinal(wind_deg),
                "weather_code": wcode_cur,
                "weather_summary": WMO_WEATHER_CODES.get(wcode_cur, "Clear / Fair")
                if wcode_cur is not None
                else "Clear / Fair",
            },
            "hourly": hourly,
        }
    except Exception:
        return _demo_weather(lat, lon, city)
