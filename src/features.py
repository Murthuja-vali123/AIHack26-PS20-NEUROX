# src/features.py
# Rebuilds the same features that train_model.py used, for any city/day.
import json
import pandas as pd

POLLUTANTS = ["PM2.5", "PM10", "NO2", "CO", "SO2", "O3"]


def load_clean():
    df = pd.read_csv("data/processed/clean.csv", parse_dates=["Date"])
    return df.sort_values(["City", "Date"]).reset_index(drop=True)


def build_features(df):
    """Adds lag/rolling/calendar features to the clean city-day table."""
    city_map = json.load(open("models/cities.json"))
    df = df.copy()
    g = df.groupby("City")
    for lag in [1, 2, 3, 7]:
        df[f"AQI_lag{lag}"] = g["AQI"].shift(lag)
    df["AQI_roll7"] = g["AQI"].transform(lambda s: s.rolling(7).mean())
    df["month"] = df["Date"].dt.month
    df["dayofweek"] = df["Date"].dt.dayofweek
    df["city_code"] = df["City"].map(city_map)
    return df


def get_row(city, date=None):
    """One-row DataFrame for a city (latest day if date is None)."""
    df = build_features(load_clean())
    df = df[df["City"] == city].dropna(subset=["AQI_lag7", "AQI_roll7"])
    if date is not None:
        df = df[df["Date"] <= pd.to_datetime(date)]
    return df.tail(1)