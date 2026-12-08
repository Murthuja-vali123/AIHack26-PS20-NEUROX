# src/train_model.py
# Cleans station-day data (7 cities), trains persistence baseline + LightGBM (day+1,+2,+3).
import json, os
import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error

POLLUTANTS = ["PM2.5", "PM10", "NO2", "CO", "SO2", "O3"]
CUTOFF = "2019-07-01"                        # train before, test after
BINS = [-1, 50, 100, 200, 300, 400, 10000]   # CPCB AQI bands

os.makedirs("models", exist_ok=True)
os.makedirs("data/processed", exist_ok=True)

# ---------- 1. Load + clean ----------
raw = pd.read_excel("data/raw/station_day.xlsx", sheet_name="Filled Data (Top 25)")
raw["Date"] = pd.to_datetime(raw["Date"])
raw["AQI"] = raw["AQI"].clip(upper=500)      # CPCB scale max is 500

# station-wise -> one row per city per day (mean of stations)
df = (raw.groupby(["City", "Date"], as_index=False)[["AQI"] + POLLUTANTS].mean()
         .sort_values(["City", "Date"]).reset_index(drop=True))
df.to_csv("data/processed/clean.csv", index=False)
print("Cities:", sorted(df["City"].unique()))

# ---------- 2. Features + targets ----------
city_map = {c: i for i, c in enumerate(sorted(df["City"].unique()))}
json.dump(city_map, open("models/cities.json", "w"))

g = df.groupby("City")
for lag in [1, 2, 3, 7]:
    df[f"AQI_lag{lag}"] = g["AQI"].shift(lag)
df["AQI_roll7"] = g["AQI"].transform(lambda s: s.rolling(7).mean())
df["month"] = df["Date"].dt.month
df["dayofweek"] = df["Date"].dt.dayofweek
df["city_code"] = df["City"].map(city_map)

LAGS = [f"AQI_lag{l}" for l in [1, 2, 3, 7]]
FEATURES = ["AQI"] + POLLUTANTS + LAGS + ["AQI_roll7", "month", "dayofweek", "city_code"]
for h in [1, 2, 3]:
    df[f"target_day{h}"] = g["AQI"].shift(-h)
df = df.dropna(subset=["AQI"] + LAGS + ["AQI_roll7", "target_day1", "target_day2", "target_day3"])

train = df[df["Date"] < CUTOFF]
test = df[df["Date"] >= CUTOFF]
print("Train rows:", len(train), "| Test rows:", len(test))

def cat(x):
    return pd.cut(pd.Series(np.asarray(x)), BINS, labels=False)

# ---------- 3. Baseline + LightGBM ----------
rows = []
for h in [1, 2, 3]:
    y_train, y_test = train[f"target_day{h}"], test[f"target_day{h}"]
    base_pred = test["AQI"].values                      # persistence baseline
    model = LGBMRegressor(n_estimators=300, learning_rate=0.05, num_leaves=31,
                          random_state=42, verbose=-1)
    model.fit(train[FEATURES], y_train)
    pred = model.predict(test[FEATURES])
    for name, p in [("Persistence", base_pred), ("LightGBM", pred)]:
        rows.append({
            "horizon": f"+{h} day ({h*24}h)", "model": name,
            "RMSE": round(float(np.sqrt(mean_squared_error(y_test, p))), 2),
            "MAE": round(float(mean_absolute_error(y_test, p)), 2),
            "category_acc": round(float((cat(y_test).values == cat(p).values).mean()), 3),
        })
    joblib.dump(model, f"models/model_day{h}.pkl")

results = pd.DataFrame(rows)
print(results.to_string(index=False))
results.to_csv("models/results.csv", index=False)
json.dump(FEATURES, open("models/features.json", "w"))
print("Saved models, results.csv, features.json, cities.json")