import csv
from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import pandas as pd

ROOT_DIR = Path(__file__).resolve().parents[3]
MODELS_DIR = ROOT_DIR / "models"
DATA_CLEAN_PATH = ROOT_DIR / "data" / "processed" / "clean.csv"

POLLUTANTS = ["PM2.5", "PM10", "NO2", "CO", "SO2", "O3"]

# From src/simulator_assumptions.py (illustrative configurable assumptions)
DEFAULT_TRAFFIC_SHARE: Dict[str, float] = {
    "NO2": 0.50,
    "CO": 0.60,
    "PM2.5": 0.30,
    "PM10": 0.20,
}

FEATURE_LABELS: Dict[str, str] = {
    "AQI": "Today's AQI",
    "AQI_lag1": "AQI yesterday",
    "AQI_lag2": "AQI 2 days ago",
    "AQI_lag3": "AQI 3 days ago",
    "AQI_lag7": "AQI 7 days ago",
    "AQI_roll7": "7-day average AQI",
    "PM2.5": "Fine dust (PM2.5)",
    "PM10": "Coarse dust (PM10)",
    "NO2": "Nitrogen dioxide (NO₂)",
    "CO": "Carbon monoxide (CO)",
    "SO2": "Sulphur dioxide (SO₂)",
    "O3": "Ozone (O₃)",
    "month": "Time of year (month)",
    "dayofweek": "Day of week",
    "city_code": "City profile",
}


class NeuroXEngine:
    """Loads pre-trained LightGBM +1/+2/+3 day models, city-day dataset, and benchmark metrics."""

    def __init__(self) -> None:
        self.cities: Dict[str, int] = {}
        self.features: List[str] = []
        self.results: List[Dict[str, Any]] = []
        self.models: Dict[int, Any] = {}
        self.clean_df: Optional[pd.DataFrame] = None
        self._load_assets()

    def _load_assets(self) -> None:
        cities_path = MODELS_DIR / "cities.json"
        features_path = MODELS_DIR / "features.json"
        results_path = MODELS_DIR / "results.csv"

        if cities_path.exists():
            self.cities = json.loads(cities_path.read_text(encoding="utf-8"))
        if features_path.exists():
            self.features = json.loads(features_path.read_text(encoding="utf-8"))
        if results_path.exists():
            with results_path.open("r", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                self.results = [
                    {
                        "horizon": row["horizon"],
                        "model": row["model"],
                        "rmse": float(row["RMSE"]),
                        "mae": float(row["MAE"]),
                        "category_acc": float(row["category_acc"]),
                    }
                    for row in reader
                ]

        for day in (1, 2, 3):
            model_path = MODELS_DIR / f"model_day{day}.pkl"
            if model_path.exists():
                self.models[day] = joblib.load(model_path)

        if DATA_CLEAN_PATH.exists():
            df = pd.read_csv(DATA_CLEAN_PATH, parse_dates=["Date"])
            self.clean_df = df.sort_values(["City", "Date"]).reset_index(drop=True)

    @property
    def is_ready(self) -> bool:
        return bool(self.models and self.features)

    def _build_city_row(
        self, city: str, live_aq: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Return (row_df, date_str, source_mode) for either a trained dataset city or live Open-Meteo city."""
        matched_city = next(
            (c for c in self.cities if c.lower() == city.strip().lower()),
            None,
        )

        if matched_city and self.clean_df is not None:
            df = self.clean_df.copy()
            g = df.groupby("City")
            for lag in (1, 2, 3, 7):
                df[f"AQI_lag{lag}"] = g["AQI"].shift(lag)
            df["AQI_roll7"] = g["AQI"].transform(lambda s: s.rolling(7).mean())
            df["month"] = df["Date"].dt.month
            df["dayofweek"] = df["Date"].dt.dayofweek
            df["city_code"] = df["City"].map(self.cities)
            city_rows = df[df["City"] == matched_city].dropna(subset=["AQI_lag7", "AQI_roll7"])
            if not city_rows.empty:
                latest = city_rows.tail(1)
                return {
                    "row": latest,
                    "date": str(latest["Date"].iloc[0].date()),
                    "source_mode": f"Trained station-day archive ({matched_city})",
                    "is_trained_city": True,
                }

        # Fallback for any live Open-Meteo city (e.g., Kurnool, Hyderabad, Bengaluru)
        cur = (live_aq or {}).get("current", {})
        cpcb_val = float((live_aq or {}).get("cpcb_aqi", {}).get("value") or 110.0)
        hourly = (live_aq or {}).get("hourly", [])
        past_aqis = [float(h["cpcb_aqi"]) for h in hourly if not h.get("is_forecast") and h.get("cpcb_aqi") is not None]
        roll_avg = float(sum(past_aqis[-24:]) / len(past_aqis[-24:])) if past_aqis else cpcb_val
        now = datetime.now(timezone.utc)

        # Regional city_code proxy: Amaravati (1) for Andhra/South India cities
        proxy_code = self.cities.get("Amaravati", 1)
        row_dict = {
            "AQI": cpcb_val,
            "PM2.5": float(cur.get("pm2_5") or 30.0),
            "PM10": float(cur.get("pm10") or 55.0),
            "NO2": float(cur.get("nitrogen_dioxide") or 18.0),
            # Note: clean.csv CO is in mg/m3; Open-Meteo CO is ug/m3
            "CO": float(cur.get("carbon_monoxide") or 400.0) / 1000.0,
            "SO2": float(cur.get("sulphur_dioxide") or 8.0),
            "O3": float(cur.get("ozone") or 65.0),
            "AQI_lag1": past_aqis[-2] if len(past_aqis) >= 2 else cpcb_val,
            "AQI_lag2": past_aqis[-6] if len(past_aqis) >= 6 else roll_avg,
            "AQI_lag3": past_aqis[-12] if len(past_aqis) >= 12 else roll_avg,
            "AQI_lag7": roll_avg,
            "AQI_roll7": roll_avg,
            "month": now.month,
            "dayofweek": now.weekday(),
            "city_code": proxy_code,
        }
        return {
            "row": pd.DataFrame([row_dict]),
            "date": str(now.date()),
            "source_mode": f"Live Open-Meteo seeded ({city} via Amaravati regional proxy)",
            "is_trained_city": False,
        }

    def explain_forecast(
        self,
        city: str,
        day: int = 1,
        top_n: int = 5,
        live_aq: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        day_idx = day if day in (1, 2, 3) else 1
        model = self.models.get(day_idx)
        if model is None or not self.features:
            raise RuntimeError("Pre-trained LightGBM models are not available.")

        built = self._build_city_row(city, live_aq=live_aq)
        X = built["row"][self.features]
        forecast = float(model.predict(X)[0])
        # Exact TreeSHAP contributions natively from LightGBM
        contribs = model.predict(X, pred_contrib=True)[0]
        shap_vals = contribs[:-1]
        base_val = float(contribs[-1])

        factors = []
        for feat_name, feat_val, shap_v in zip(self.features, X.iloc[0].values, shap_vals):
            impact = float(shap_v)
            factors.append(
                {
                    "feature": feat_name,
                    "label": FEATURE_LABELS.get(feat_name, feat_name),
                    "value": round(float(feat_val), 1),
                    "impact": round(impact, 1),
                    "direction": "raises AQI" if impact > 0 else "lowers AQI",
                }
            )
        factors.sort(key=lambda item: abs(item["impact"]), reverse=True)

        return {
            "city": city,
            "date": built["date"],
            "horizon_hours": day_idx * 24,
            "forecast_aqi": max(0, min(500, round(forecast))),
            "average_aqi": round(base_val),
            "source_mode": built["source_mode"],
            "is_trained_city": built["is_trained_city"],
            "top_factors": factors[:top_n],
        }

    def simulate_traffic_cut(
        self,
        city: str,
        traffic_cut_pct: float,
        day: int = 1,
        custom_shares: Optional[Dict[str, float]] = None,
        live_aq: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        day_idx = day if day in (1, 2, 3) else 1
        model = self.models.get(day_idx)
        if model is None or not self.features:
            raise RuntimeError("Pre-trained LightGBM models are not available.")

        cut_frac = max(0.0, min(float(traffic_cut_pct) / 100.0, 1.0))
        shares = {**DEFAULT_TRAFFIC_SHARE, **(custom_shares or {})}

        built = self._build_city_row(city, live_aq=live_aq)
        row = built["row"].copy()
        before_aqi = float(model.predict(row[self.features])[0])

        pollutants_before = {p: float(row[p].iloc[0]) for p in ["NO2", "CO", "PM2.5", "PM10"]}
        pollutants_after = {}
        for name, val in pollutants_before.items():
            share = max(0.0, min(float(shares.get(name, 0.0)), 1.0))
            pollutants_after[name] = val * (1.0 - share * cut_frac)

        row_after = row.copy()
        for name, new_val in pollutants_after.items():
            row_after[name] = new_val

        non_zero = [p for p in pollutants_before if pollutants_before[p] > 0]
        avg_reduction = (
            sum(1.0 - pollutants_after[p] / pollutants_before[p] for p in non_zero) / len(non_zero)
            if non_zero
            else 0.0
        )
        for col in ["AQI", "AQI_lag1", "AQI_lag2", "AQI_lag3", "AQI_roll7"]:
            row_after[col] = row_after[col] * (1.0 - avg_reduction)

        after_aqi = float(model.predict(row_after[self.features])[0])

        return {
            "city": city,
            "date": built["date"],
            "source_mode": built["source_mode"],
            "traffic_cut_pct": round(cut_frac * 100, 1),
            "horizon_hours": day_idx * 24,
            "aqi_before": max(0, min(500, round(before_aqi))),
            "aqi_after": max(0, min(500, round(after_aqi))),
            "change": round(after_aqi - before_aqi),
            "pollutants_before": {k: round(v, 2) for k, v in pollutants_before.items()},
            "pollutants_after": {k: round(v, 2) for k, v in pollutants_after.items()},
            "traffic_share_assumptions": shares,
            "disclaimer": (
                "Assumption-driven LightGBM scenario (illustrating configurable traffic-share "
                "assumptions: NO2 50%, CO 60%, PM2.5 30%, PM10 20%). Not a calibrated atmospheric dispersion model."
            ),
        }


neurox_engine = NeuroXEngine()
