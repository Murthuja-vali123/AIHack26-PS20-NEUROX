from typing import Any, Dict, List
import asyncio

from app.services.aqi_calculator import compute_cpcb_aqi
from app.services.open_meteo import fetch_air_quality, fetch_weather

COMPARISON_CITIES = [
    {"city": "Kurnool", "latitude": 15.8281, "longitude": 78.0373},
    {"city": "Hyderabad", "latitude": 17.385, "longitude": 78.4867},
    {"city": "Vijayawada", "latitude": 16.5062, "longitude": 80.648},
    {"city": "Bengaluru", "latitude": 12.9716, "longitude": 77.5946},
    {"city": "New Delhi", "latitude": 28.6139, "longitude": 77.209},
]


async def get_hotspots_for_city(lat: float, lon: float, city: str) -> Dict[str, Any]:
    """
    Return the city center modelled air-quality data (from Open-Meteo),
    clearly labeled illustrative micro-zone nodes around the city, and a multi-city comparison.
    Never invents real street-level sensor measurements.
    """
    city_aq, city_weather = await asyncio.gather(
        fetch_air_quality(lat, lon, city),
        fetch_weather(lat, lon, city),
    )

    base_pm25 = float(city_aq["current"].get("pm2_5") or 34.0)
    base_pm10 = float(city_aq["current"].get("pm10") or 60.0)
    base_no2 = float(city_aq["current"].get("nitrogen_dioxide") or 22.0)

    # Central Open-Meteo grid cell + 4 clearly labeled simulated urban micro-zones
    zone_specs = [
        {
            "id": "city-center",
            "name": f"{city} City Center (Modelled Grid)",
            "dlat": 0.0,
            "dlon": 0.0,
            "data_type": "modelled",
            "factor": 1.0,
            "description": "Open-Meteo CAMS regional atmospheric model cell for the selected city.",
        },
        {
            "id": "nh-corridor",
            "name": f"{city} Highway / Transit Corridor (Simulated)",
            "dlat": 0.018,
            "dlon": -0.014,
            "data_type": "simulated",
            "factor": 1.28,
            "description": "Illustrative simulated heavy-traffic corridor (+28% relative load; not a physical sensor).",
        },
        {
            "id": "bus-terminal",
            "name": f"{city} Central Junction (Simulated)",
            "dlat": -0.011,
            "dlon": 0.015,
            "data_type": "simulated",
            "factor": 1.18,
            "description": "Illustrative simulated urban commercial junction (+18% relative load; not a physical sensor).",
        },
        {
            "id": "industrial-belt",
            "name": f"{city} Industrial Perimeter (Simulated)",
            "dlat": 0.022,
            "dlon": 0.021,
            "data_type": "simulated",
            "factor": 1.24,
            "description": "Illustrative simulated industrial edge zone (+24% relative load; not a physical sensor).",
        },
        {
            "id": "green-buffer",
            "name": f"{city} Greenbelt / Residential Zone (Simulated)",
            "dlat": -0.02,
            "dlon": -0.018,
            "data_type": "simulated",
            "factor": 0.78,
            "description": "Illustrative simulated low-traffic residential green zone (-22% relative load).",
        },
    ]

    hotspots: List[Dict[str, Any]] = []
    for z in zone_specs:
        pm25 = round(base_pm25 * z["factor"], 1)
        pm10 = round(base_pm10 * z["factor"], 1)
        no2 = round(base_no2 * z["factor"], 1)
        cpcb = compute_cpcb_aqi(pm2_5=pm25, pm10=pm10, no2=no2)
        hotspots.append(
            {
                "id": z["id"],
                "name": z["name"],
                "city": city,
                "latitude": round(lat + z["dlat"], 5),
                "longitude": round(lon + z["dlon"], 5),
                "data_type": z["data_type"],
                "pm2_5": pm25,
                "pm10": pm10,
                "no2": no2,
                "cpcb_aqi": cpcb["value"],
                "category": cpcb["category"],
                "color_hex": cpcb["color_hex"],
                "description": z["description"],
            }
        )

    # Fetch real Open-Meteo comparison for reference cities
    comp_tasks = [
        asyncio.gather(
            fetch_air_quality(c["latitude"], c["longitude"], c["city"]),
            fetch_weather(c["latitude"], c["longitude"], c["city"]),
        )
        for c in COMPARISON_CITIES
    ]
    comp_results = await asyncio.gather(*comp_tasks, return_exceptions=True)

    city_comparison = []
    for c_meta, res in zip(COMPARISON_CITIES, comp_results):
        if isinstance(res, Exception):
            continue
        aq_r, w_r = res
        city_comparison.append(
            {
                "city": c_meta["city"],
                "latitude": c_meta["latitude"],
                "longitude": c_meta["longitude"],
                "cpcb_aqi": aq_r["cpcb_aqi"]["value"],
                "category": aq_r["cpcb_aqi"]["category"],
                "pm2_5": aq_r["current"].get("pm2_5"),
                "temperature_c": w_r["current"].get("temperature_c"),
                "wind_speed_kmh": w_r["current"].get("wind_speed_kmh"),
                "source_type": "Demo fallback" if aq_r["is_demo"] else "Modelled (Open-Meteo)",
            }
        )

    return {
        "city": city,
        "center": {"latitude": lat, "longitude": lon},
        "current_weather": city_weather["current"],
        "hotspots": hotspots,
        "city_comparison": city_comparison,
        "disclaimer": (
            "City-level values come from Open-Meteo's modelled atmospheric grid. Sub-city corridor "
            "markers labeled 'Simulated' are illustrative spatial scenarios, not physical ground sensors."
        ),
    }
