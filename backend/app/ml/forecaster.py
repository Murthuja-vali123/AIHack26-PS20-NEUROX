from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List
import math
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

from app.services.aqi_calculator import compute_cpcb_aqi

DATASETS_DIR = Path(__file__).resolve().parents[3] / "datasets"
DEMO_DATASET_PATH = DATASETS_DIR / "kurnool_air_quality_sample.csv"

FEATURE_COLS = [
    "hour_sin",
    "hour_cos",
    "day_of_week",
    "pm25_lag_1",
    "pm25_lag_3",
    "pm25_roll_mean_6",
    "temperature_c",
    "humidity",
    "wind_speed_kmh",
]


def ensure_demonstration_dataset() -> Path:
    """Create a reproducible demonstration hourly dataset in datasets/ if absent."""
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    if DEMO_DATASET_PATH.exists():
        return DEMO_DATASET_PATH

    rng = np.random.default_rng(42)
    n_hours = 24 * 30  # 30 days = 720 hourly demonstration samples
    start = datetime(2026, 10, 1, 0, 0, tzinfo=timezone.utc)
    rows = []

    pm25_prev = 38.0
    for i in range(n_hours):
        ts = start + timedelta(hours=i)
        hour = ts.hour
        diurnal = math.sin((hour - 6) / 24 * 2 * math.pi)
        rush_peak = 10.0 * math.exp(-((hour - 9) ** 2) / 6.0) + 12.0 * math.exp(-((hour - 20) ** 2) / 7.0)
        temp = 28.0 + 6.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + rng.normal(0, 1.0)
        humidity = np.clip(58.0 - 15.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + rng.normal(0, 3.0), 20, 95)
        wind = np.clip(9.5 + 4.0 * math.cos(hour / 24 * 2 * math.pi) + rng.normal(0, 1.5), 1.5, 28.0)

        # Simulated urban PM2.5 dynamics: persistence + rush hour + wind dispersion + humidity retention
        target_pm25 = (
            0.65 * pm25_prev
            + 0.35 * (24.0 + rush_peak + 0.14 * humidity - 0.85 * wind + 3.5 * diurnal)
            + rng.normal(0, 2.4)
        )
        pm25 = float(np.clip(target_pm25, 8.0, 220.0))
        pm10 = float(np.clip(pm25 * 1.72 + rng.normal(0, 4.0), 14.0, 350.0))
        pm25_prev = pm25

        # Introduce 2% missing values to test real imputation preprocessing
        pm25_val = None if rng.random() < 0.02 else round(pm25, 2)
        rows.append(
            {
                "timestamp": ts.isoformat(),
                "pm2_5": pm25_val,
                "pm10": round(pm10, 2),
                "temperature_c": round(float(temp), 2),
                "humidity": round(float(humidity), 1),
                "wind_speed_kmh": round(float(wind), 2),
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(DEMO_DATASET_PATH, index=False)
    return DEMO_DATASET_PATH


def _build_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    df = df.sort_values("timestamp").reset_index(drop=True)

    # Handle missing values cleanly (time-aware forward fill + median imputation fallback)
    df["pm2_5"] = df["pm2_5"].ffill().bfill()
    imputer = SimpleImputer(strategy="median")
    for col in ["pm2_5", "pm10", "temperature_c", "humidity", "wind_speed_kmh"]:
        df[col] = imputer.fit_transform(df[[col]])[:, 0]

    hours = df["timestamp"].dt.hour
    df["hour_sin"] = np.sin(2 * np.pi * hours / 24.0)
    df["hour_cos"] = np.cos(2 * np.pi * hours / 24.0)
    df["day_of_week"] = df["timestamp"].dt.day_of_week
    df["pm25_lag_1"] = df["pm2_5"].shift(1)
    df["pm25_lag_3"] = df["pm2_5"].shift(3)
    df["pm25_roll_mean_6"] = df["pm2_5"].rolling(6, min_periods=1).mean().shift(1)
    df = df.dropna().reset_index(drop=True)
    return df


def train_and_evaluate_forecaster() -> Dict[str, Any]:
    """Train RandomForestRegressor on time-ordered split and compare against lag-1 persistence baseline."""
    dataset_path = ensure_demonstration_dataset()
    raw_df = pd.read_csv(dataset_path)
    feat_df = _build_features(raw_df)

    # Strict chronological 80/20 train/test split (respects time order)
    split_idx = int(len(feat_df) * 0.8)
    train_df = feat_df.iloc[:split_idx]
    test_df = feat_df.iloc[split_idx:]

    X_train = train_df[FEATURE_COLS]
    y_train = train_df["pm2_5"].values
    X_test = test_df[FEATURE_COLS]
    y_test = test_df["pm2_5"].values

    # Baseline model: persistence (next hour = previous hour PM2.5)
    baseline_pred = test_df["pm25_lag_1"].values
    baseline_mae = float(mean_absolute_error(y_test, baseline_pred))
    baseline_rmse = float(root_mean_squared_error(y_test, baseline_pred))

    # CPU-friendly ML model
    model = RandomForestRegressor(n_estimators=80, max_depth=8, random_state=42, n_jobs=1)
    model.fit(X_train, y_train)
    model_pred = model.predict(X_test)

    model_mae = float(mean_absolute_error(y_test, model_pred))
    model_rmse = float(root_mean_squared_error(y_test, model_pred))
    residual_std = float(np.std(y_test - model_pred))

    return {
        "model": model,
        "residual_std": max(residual_std, 2.0),
        "metrics": {
            "model_name": "Random Forest Regressor (80 trees, max_depth=8)",
            "baseline_name": "Persistence Lag-1 Baseline (PM2.5[t-1])",
            "model_mae": round(model_mae, 2),
            "model_rmse": round(model_rmse, 2),
            "baseline_mae": round(baseline_mae, 2),
            "baseline_rmse": round(baseline_rmse, 2),
            "train_samples": int(len(train_df)),
            "test_samples": int(len(test_df)),
            "dataset_label": "Kurnool Synthetic Demonstration Hourly Dataset (720 hrs)",
            "is_demonstration_data": True,
            "notes": (
                "Trained and evaluated chronologically (80% train / 20% test) on a demonstration "
                "hourly dataset in datasets/kurnool_air_quality_sample.csv. Use as a prototype ML "
                "pipeline; validate on local CPCB station archives before operational deployment."
            ),
        },
    }


# Train once at startup (takes <0.5s on CPU)
_TRAINED_BUNDLE = train_and_evaluate_forecaster()


def generate_forecast(
    aq_data: Dict[str, Any],
    weather_data: Dict[str, Any],
    horizon_hours: int = 24,
) -> Dict[str, Any]:
    """Generate 24h/48h/72h iterative PM2.5 predictions combining recent Open-Meteo history + ML model."""
    horizon = max(12, min(horizon_hours, 72))
    model: RandomForestRegressor = _TRAINED_BUNDLE["model"]
    residual_std: float = _TRAINED_BUNDLE["residual_std"]
    metrics = _TRAINED_BUNDLE["metrics"]

    # Extract recent PM2.5 history from Open-Meteo air quality hourly data
    aq_hourly = aq_data.get("hourly", [])
    past_points = [p for p in aq_hourly if not p.get("is_forecast") and p.get("pm2_5") is not None]
    recent_pm25 = [float(p["pm2_5"]) for p in past_points[-6:]] or [
        float(aq_data.get("current", {}).get("pm2_5") or 35.0)
    ]
    while len(recent_pm25) < 6:
        recent_pm25.insert(0, recent_pm25[0])

    # Extract upcoming weather hourly series
    w_hourly = [p for p in weather_data.get("hourly", []) if p.get("is_forecast")]
    if len(w_hourly) < horizon:
        w_hourly = weather_data.get("hourly", [])[-horizon:]

    now_utc = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    history_buf = list(recent_pm25)
    baseline_anchor = history_buf[-1]
    points: List[Dict[str, Any]] = []

    for h_idx in range(1, horizon + 1):
        w_point = w_hourly[h_idx - 1] if (h_idx - 1) < len(w_hourly) else {}
        ts_str = w_point.get("time") or (now_utc + timedelta(hours=h_idx)).isoformat()
        try:
            ts = pd.to_datetime(ts_str)
        except Exception:
            ts = now_utc + timedelta(hours=h_idx)

        temp_c = float(w_point.get("temperature_c") if w_point.get("temperature_c") is not None else 28.0)
        hum = float(w_point.get("humidity") if w_point.get("humidity") is not None else 55.0)
        wind = float(w_point.get("wind_speed_kmh") if w_point.get("wind_speed_kmh") is not None else 10.0)

        features_df = pd.DataFrame(
            [
                {
                    "hour_sin": math.sin(2 * math.pi * ts.hour / 24.0),
                    "hour_cos": math.cos(2 * math.pi * ts.hour / 24.0),
                    "day_of_week": ts.day_of_week,
                    "pm25_lag_1": history_buf[-1],
                    "pm25_lag_3": history_buf[-3],
                    "pm25_roll_mean_6": float(np.mean(history_buf[-6:])),
                    "temperature_c": temp_c,
                    "humidity": hum,
                    "wind_speed_kmh": wind,
                }
            ]
        )

        raw_pred = float(model.predict(features_df)[0])
        # Blend slightly toward current city observation regime at short horizons so city scale stays realistic
        anchor_weight = max(0.0, 0.35 - 0.015 * h_idx)
        pred_pm25 = round(max(5.0, (1 - anchor_weight) * raw_pred + anchor_weight * baseline_anchor), 1)
        pred_pm10 = round(pred_pm25 * 1.72, 1)

        # Uncertainty grows modestly with horizon
        band = round(residual_std * (1.0 + 0.02 * h_idx), 1)
        lower = round(max(3.0, pred_pm25 - band), 1)
        upper = round(pred_pm25 + band, 1)

        cpcb = compute_cpcb_aqi(pm2_5=pred_pm25, pm10=pred_pm10)
        points.append(
            {
                "time": ts.isoformat(),
                "hour_offset": h_idx,
                "predicted_pm25": pred_pm25,
                "predicted_pm10": pred_pm10,
                "baseline_pm25": round(baseline_anchor, 1),
                "cpcb_aqi": cpcb["value"],
                "category": cpcb["category"],
                "lower_bound_pm25": lower,
                "upper_bound_pm25": upper,
                "temperature_c": round(temp_c, 1),
                "humidity": round(hum, 0),
                "wind_speed_kmh": round(wind, 1),
            }
        )
        history_buf.append(pred_pm25)

    avg_wind = float(np.mean([p["wind_speed_kmh"] or 10.0 for p in points]))
    avg_hum = float(np.mean([p["humidity"] or 55.0 for p in points]))
    weather_summary = (
        f"Forecasted mean wind speed is {avg_wind:.1f} km/h and mean humidity is {avg_hum:.0f}%. "
        + (
            "Calm winds may slow pollutant dispersion during night and early morning hours."
            if avg_wind < 8.0
            else "Moderate-to-brisk winds should assist daytime particulate dispersion."
        )
    )

    return {
        "location": aq_data["location"],
        "horizon_hours": horizon,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "metrics": metrics,
        "points": points,
        "weather_influence_summary": weather_summary,
        "disclaimer": (
            "Forecast generated by a prototype Scikit-learn Random Forest model trained on a "
            "demonstration dataset and seeded with Open-Meteo hourly inputs. Treat as an educational "
            "forecast prototype rather than an official regulatory advisory."
        ),
    }
