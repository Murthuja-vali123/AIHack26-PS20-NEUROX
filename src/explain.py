# src/explain.py
# SHAP explanation: which factors push the forecast AQI up or down.
import json

import joblib
import shap

from src.features import get_row

FEATURES = json.load(open("models/features.json"))

NAMES = {
    "AQI": "Today's AQI",
    "AQI_lag1": "AQI yesterday",
    "AQI_lag2": "AQI 2 days ago",
    "AQI_lag3": "AQI 3 days ago",
    "AQI_lag7": "AQI 7 days ago",
    "AQI_roll7": "7-day average AQI",
    "PM2.5": "PM2.5 level",
    "PM10": "PM10 level",
    "NO2": "NO2 level",
    "CO": "CO level",
    "SO2": "SO2 level",
    "O3": "Ozone (O3) level",
    "month": "Time of year (month)",
    "dayofweek": "Day of week",
    "city_code": "City",
}


def explain(city, date=None, day=1, top_n=5):
    """
    Returns the forecast and the top factors behind it.
    day: 1, 2 or 3 (24h / 48h / 72h model)
    """
    row = get_row(city, date)
    model = joblib.load(f"models/model_day{day}.pkl")
    X = row[FEATURES]
    forecast = float(model.predict(X)[0])

    explainer = shap.TreeExplainer(model)
    vals = explainer.shap_values(X)[0]
    base = float(explainer.expected_value if not hasattr(explainer.expected_value, "__len__")
                 else explainer.expected_value[0])

    factors = []
    for name, v, shap_v in zip(FEATURES, X.iloc[0].values, vals):
        factors.append({
            "feature": name,
            "label": NAMES.get(name, name),
            "value": round(float(v), 1),
            "impact": round(float(shap_v), 1),
            "direction": "raises AQI" if shap_v > 0 else "lowers AQI",
        })
    factors.sort(key=lambda f: abs(f["impact"]), reverse=True)

    return {
        "city": city,
        "date": str(row["Date"].iloc[0].date()),
        "horizon_hours": day * 24,
        "forecast_aqi": round(forecast),
        "average_aqi": round(base),
        "top_factors": factors[:top_n],
    }


if __name__ == "__main__":
    out = explain("Delhi")
    print(f"{out['city']} {out['date']}: forecast AQI in {out['horizon_hours']}h = "
          f"{out['forecast_aqi']} (average {out['average_aqi']})")
    for f in out["top_factors"]:
        print(f"  {f['label']} = {f['value']}  ->  {f['direction']} by {abs(f['impact'])}")