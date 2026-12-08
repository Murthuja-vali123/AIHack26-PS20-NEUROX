# src/simulator.py
# What-if simulator: applies a traffic cut to the pollutant inputs and
# re-runs the trained model to get the new AQI forecast.
import json

import joblib

from src.features import get_row
from src.simulator_assumptions import apply_traffic_cut

FEATURES = json.load(open("models/features.json"))


def simulate(city, traffic_cut, day=1, date=None):
    """
    traffic_cut: 0.0 to 1.0 (0.20 = 20% less traffic)
    day: 1, 2 or 3 (24h / 48h / 72h forecast)
    returns dict with AQI before and after the cut
    """
    row = get_row(city, date)
    model = joblib.load(f"models/model_day{day}.pkl")
    before = float(model.predict(row[FEATURES])[0])

    pollutants = {p: float(row[p].iloc[0]) for p in ["NO2", "CO", "PM2.5", "PM10"]}
    new_values = apply_traffic_cut(pollutants, traffic_cut)
    row_after = row.copy()
    for name, value in new_values.items():
        row_after[name] = value

    # The model also uses recent AQI as input. AQI is made of these pollutants,
    # so scale the AQI history by the average % reduction (assumption).
    avg_reduction = sum(1 - new_values[p] / pollutants[p]
                        for p in pollutants if pollutants[p] > 0) / len(pollutants)
    for col in ["AQI", "AQI_lag1", "AQI_lag2", "AQI_lag3", "AQI_roll7"]:
        row_after[col] = row_after[col] * (1 - avg_reduction)

    after = float(model.predict(row_after[FEATURES])[0])

    return {
        "city": city,
        "traffic_cut_pct": round(traffic_cut * 100),
        "horizon_hours": day * 24,
        "aqi_before": round(before),
        "aqi_after": round(after),
        "change": round(after - before),
    }


if __name__ == "__main__":
    for cut in [0.1, 0.2, 0.4]:
        print(simulate("Delhi", cut))