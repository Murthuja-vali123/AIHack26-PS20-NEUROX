from typing import Any, Dict, List


# Illustrative tailpipe CO2-equivalent emission factors (g/km) inspired by typical Indian fleet averages
# (ARAI / EEA reference ranges). Explicitly labeled as illustrative assumptions.
DEFAULT_EMISSION_FACTORS: Dict[str, Dict[str, Any]] = {
    "two_wheeler": {
        "label": "Two-wheelers",
        "default_fuel": "Petrol",
        "default_factor_g_per_km": 38.0,
        "fuel_options": {"Petrol": 38.0, "Electric (Tailpipe)": 0.0},
    },
    "auto_rickshaw": {
        "label": "Auto-rickshaws",
        "default_fuel": "CNG",
        "default_factor_g_per_km": 78.0,
        "fuel_options": {"CNG": 78.0, "LPG": 92.0, "Diesel": 115.0, "Electric (Tailpipe)": 0.0},
    },
    "car": {
        "label": "Cars",
        "default_fuel": "Petrol",
        "default_factor_g_per_km": 152.0,
        "fuel_options": {"Petrol": 152.0, "Diesel": 168.0, "CNG": 122.0, "Electric (Tailpipe)": 0.0},
    },
    "bus": {
        "label": "Buses",
        "default_fuel": "Diesel",
        "default_factor_g_per_km": 740.0,
        "fuel_options": {"Diesel": 740.0, "CNG": 590.0, "Electric (Tailpipe)": 0.0},
    },
    "truck": {
        "label": "Trucks",
        "default_fuel": "Diesel",
        "default_factor_g_per_km": 860.0,
        "fuel_options": {"Diesel": 860.0, "LNG/CNG": 720.0},
    },
}


def calculate_traffic_emissions(vehicles: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Calculate estimated emissions using:
    Total emissions = Number of vehicles * Distance travelled * Emission factor
    """
    breakdown = []
    total_g = 0.0

    for item in vehicles:
        count = max(0, float(item.get("count", 0)))
        distance_km = max(0.0, float(item.get("distance_km", 0)))
        factor = max(0.0, float(item.get("emission_factor_g_per_km", 0)))
        emissions_g = count * distance_km * factor
        total_g += emissions_g
        breakdown.append(
            {
                "category": item.get("category", "car"),
                "label": item.get("label", item.get("category", "Vehicle")),
                "count": int(count),
                "distance_km": round(distance_km, 2),
                "fuel_type": item.get("fuel_type", "Petrol"),
                "emission_factor_g_per_km": round(factor, 2),
                "emissions_g": round(emissions_g, 2),
                "emissions_kg": round(emissions_g / 1000.0, 3),
                "share_percent": 0.0,
            }
        )

    for row in breakdown:
        row["share_percent"] = round((row["emissions_g"] / total_g * 100.0) if total_g > 0 else 0.0, 1)

    return {
        "total_emissions_g": round(total_g, 2),
        "total_emissions_kg": round(total_g / 1000.0, 3),
        "breakdown": breakdown,
        "unit": "kg CO2-eq (grams / 1000)",
        "assumptions": [
            "Formula: Total Emissions = Number of vehicles × Average distance travelled (km) × Emission factor (g CO2-eq/km).",
            "Default emission factors are illustrative assumptions based on typical Indian urban fleet averages (tailpipe only; electric vehicles shown as 0 g/km tailpipe).",
            "Cold-start penalties, road grade, idling congestion multipliers, and lifecycle electricity generation emissions are excluded.",
        ],
        "scientific_note": (
            "Important: Estimated tailpipe traffic emissions (kg CO2-eq) do NOT directly equal a measured "
            "ambient PM2.5 concentration or AQI score."
        ),
    }


def simulate_what_if_policy(
    scenario_name: str,
    vehicles: List[Dict[str, Any]],
    traffic_reduction_percent: float,
) -> Dict[str, Any]:
    """Compare baseline traffic emissions against a policy traffic-reduction scenario."""
    reduction_pct = max(0.0, min(100.0, float(traffic_reduction_percent)))
    scale = 1.0 - (reduction_pct / 100.0)

    baseline = calculate_traffic_emissions(vehicles)
    scaled_vehicles = [
        {**v, "count": max(0, round(float(v.get("count", 0)) * scale))}
        for v in vehicles
    ]
    scenario = calculate_traffic_emissions(scaled_vehicles)

    base_kg = baseline["total_emissions_kg"]
    scen_kg = scenario["total_emissions_kg"]
    abs_red = round(max(0.0, base_kg - scen_kg), 3)
    pct_red = round((abs_red / base_kg * 100.0) if base_kg > 0 else 0.0, 1)

    breakdown = []
    for b_row, s_row in zip(baseline["breakdown"], scenario["breakdown"]):
        breakdown.append(
            {
                "label": b_row["label"],
                "baseline_kg": b_row["emissions_kg"],
                "scenario_kg": s_row["emissions_kg"],
                "reduction_kg": round(max(0.0, b_row["emissions_kg"] - s_row["emissions_kg"]), 3),
            }
        )

    return {
        "scenario_name": scenario_name or f"{reduction_pct:.0f}% Traffic Reduction Policy",
        "traffic_reduction_percent": reduction_pct,
        "baseline_emissions_kg": base_kg,
        "scenario_emissions_kg": scen_kg,
        "absolute_reduction_kg": abs_red,
        "percentage_reduction": pct_red,
        "breakdown": breakdown,
        "assumptions": [
            f"Uniform {reduction_pct:.1f}% vehicle volume reduction applied across entered road-segment traffic (rounded to nearest whole vehicle).",
            "Average trip distance and per-vehicle emission factors held constant unless modified by the user.",
            "Represents road-segment tailpipe emission estimates using illustrative fleet emission factors.",
        ],
        "scientific_disclaimer": (
            "Scientific Limitation: Reducing traffic emissions does NOT translate 1:1 into an ambient AQI "
            "or PM2.5 percentage drop. Ambient air quality depends on atmospheric dispersion, wind speed, "
            "mixing height, background regional pollution, and non-traffic sources."
        ),
    }
