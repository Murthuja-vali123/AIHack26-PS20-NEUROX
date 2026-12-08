from typing import Dict, List, Optional, Tuple


# Indian CPCB National AQI breakpoints: (C_low, C_high, I_low, I_high)
CPCB_BREAKPOINTS: Dict[str, List[Tuple[float, float, int, int]]] = {
    "pm2_5": [
        (0, 30, 0, 50),
        (31, 60, 51, 100),
        (61, 90, 101, 200),
        (91, 120, 201, 300),
        (121, 250, 301, 400),
        (251, 500, 401, 500),
    ],
    "pm10": [
        (0, 50, 0, 50),
        (51, 100, 51, 100),
        (101, 250, 101, 200),
        (251, 350, 201, 300),
        (351, 430, 301, 400),
        (431, 600, 401, 500),
    ],
    "no2": [
        (0, 40, 0, 50),
        (41, 80, 51, 100),
        (81, 180, 101, 200),
        (181, 280, 201, 300),
        (281, 400, 301, 400),
        (401, 800, 401, 500),
    ],
    "o3": [
        (0, 50, 0, 50),
        (51, 100, 51, 100),
        (101, 168, 101, 200),
        (169, 208, 201, 300),
        (209, 748, 301, 400),
        (749, 1000, 401, 500),
    ],
    "so2": [
        (0, 40, 0, 50),
        (41, 80, 51, 100),
        (81, 380, 101, 200),
        (381, 800, 201, 300),
        (801, 1600, 301, 400),
        (1601, 2400, 401, 500),
    ],
    # CO in mg/m3 for CPCB
    "co_mg": [
        (0.0, 1.0, 0, 50),
        (1.1, 2.0, 51, 100),
        (2.1, 10.0, 101, 200),
        (10.1, 17.0, 201, 300),
        (17.1, 34.0, 301, 400),
        (34.1, 50.0, 401, 500),
    ],
}


def _linear_subindex(val: float, bps: List[Tuple[float, float, int, int]]) -> int:
    for c_low, c_high, i_low, i_high in bps:
        if val <= c_high:
            if c_high == c_low:
                return i_high
            score = ((i_high - i_low) / (c_high - c_low)) * (max(val, c_low) - c_low) + i_low
            return int(round(score))
    return 500


def cpcb_category(aqi: int) -> Tuple[str, str, str]:
    """Return (category, health_risk, color_hex) for Indian CPCB AQI."""
    if aqi <= 50:
        return ("Good", "Clean air with minimal health impact.", "#A3D977")
    if aqi <= 100:
        return ("Satisfactory", "Generally safe; sensitive individuals may notice minor discomfort.", "#A3D977")
    if aqi <= 200:
        return ("Moderate", "People with asthma, lung, or heart conditions may feel mild breathing discomfort.", "#F4C95D")
    if aqi <= 300:
        return ("Poor", "Most people may experience breathing discomfort on prolonged outdoor activity.", "#E98248")
    if aqi <= 400:
        return ("Very Poor", "Higher risk of respiratory irritation for everyone on prolonged exposure.", "#D95757")
    return ("Severe", "Serious air pollution affecting healthy people and sensitive groups.", "#D95757")


def us_aqi_category(aqi: int) -> Tuple[str, str, str]:
    """Return (category, health_risk, color_hex) for US EPA AQI."""
    if aqi <= 50:
        return ("Good", "Air quality is clean with little or no health risk.", "#A3D977")
    if aqi <= 100:
        return ("Moderate", "Acceptable air quality; very sensitive individuals may notice mild effects.", "#F4C95D")
    if aqi <= 150:
        return ("Unhealthy for Sensitive Groups", "Children, older adults, and people with lung or heart conditions should reduce prolonged outdoor activity.", "#E98248")
    if aqi <= 200:
        return ("Unhealthy", "Everyone may begin to experience irritation; sensitive groups should stay indoors.", "#E98248")
    if aqi <= 300:
        return ("Very Unhealthy", "Health alert: everyone faces increased respiratory risk.", "#D95757")
    return ("Hazardous", "Emergency health warning: avoid outdoor exposure.", "#D95757")


def compute_cpcb_aqi(
    pm2_5: Optional[float] = None,
    pm10: Optional[float] = None,
    no2: Optional[float] = None,
    o3: Optional[float] = None,
    so2: Optional[float] = None,
    co_ug: Optional[float] = None,
) -> Dict:
    """Calculate Indian CPCB AQI using available pollutant concentrations."""
    subindices: Dict[str, int] = {}
    if pm2_5 is not None:
        subindices["PM2.5"] = _linear_subindex(max(0.0, pm2_5), CPCB_BREAKPOINTS["pm2_5"])
    if pm10 is not None:
        subindices["PM10"] = _linear_subindex(max(0.0, pm10), CPCB_BREAKPOINTS["pm10"])
    if no2 is not None:
        subindices["NO2"] = _linear_subindex(max(0.0, no2), CPCB_BREAKPOINTS["no2"])
    if o3 is not None:
        subindices["O3"] = _linear_subindex(max(0.0, o3), CPCB_BREAKPOINTS["o3"])
    if so2 is not None:
        subindices["SO2"] = _linear_subindex(max(0.0, so2), CPCB_BREAKPOINTS["so2"])
    if co_ug is not None:
        # Convert ug/m3 to mg/m3
        subindices["CO"] = _linear_subindex(max(0.0, co_ug / 1000.0), CPCB_BREAKPOINTS["co_mg"])

    if not subindices:
        aqi_val = 0
        dominant = "N/A"
    else:
        dominant = max(subindices, key=lambda k: subindices[k])
        aqi_val = subindices[dominant]

    category, risk, color = cpcb_category(aqi_val)
    return {
        "value": aqi_val,
        "standard": "CPCB",
        "standard_label": "Indian CPCB National AQI (0–500)",
        "category": category,
        "health_risk": risk,
        "color_hex": color,
        "dominant_pollutant": dominant,
    }


def summarize_us_aqi(us_aqi_val: Optional[float], dominant: str = "PM2.5") -> Dict:
    val = int(round(us_aqi_val)) if us_aqi_val is not None else 0
    category, risk, color = us_aqi_category(val)
    return {
        "value": val,
        "standard": "US_EPA",
        "standard_label": "US EPA AQI (0–500)",
        "category": category,
        "health_risk": risk,
        "color_hex": color,
        "dominant_pollutant": dominant,
    }


def get_health_tips(cpcb_aqi_val: int) -> List[str]:
    """Return informational health guidance based on CPCB AQI level."""
    if cpcb_aqi_val <= 50:
        return [
            "Air quality is generally clean; outdoor exercise and ventilation are safe for most people.",
            "Keep monitoring daily trends if you live near high-traffic corridors.",
        ]
    if cpcb_aqi_val <= 100:
        return [
            "Air quality is satisfactory; individuals with asthma or severe respiratory sensitivity should pace intense outdoor exertion.",
            "Ventilate indoor spaces during mid-afternoon when wind dispersion is typically stronger.",
        ]
    if cpcb_aqi_val <= 200:
        return [
            "Reduce prolonged or heavy outdoor exercise near busy roads during peak morning and evening traffic.",
            "Sensitive groups (children, older adults, asthma/heart patients) should monitor symptoms and take breaks indoors.",
            "Avoid burning waste or biomass locally to prevent indoor/neighbourhood spikes.",
        ]
    if cpcb_aqi_val <= 300:
        return [
            "Limit outdoor physical exertion; move workouts indoors where possible.",
            "Keep windows closed during peak pollution hours and use clean-air indoor circulation if available.",
            "Consider a well-fitting particulate-filtering mask (N95/KN95) when commuting outdoors.",
        ]
    return [
        "Avoid prolonged outdoor exposure; keep children, older adults, and sensitive individuals indoors.",
        "Keep windows and doors sealed during peak haze hours and run HEPA air filtration if available.",
        "Wear a well-fitting N95/FFP2 particulate mask whenever outdoor travel is unavoidable.",
    ]
