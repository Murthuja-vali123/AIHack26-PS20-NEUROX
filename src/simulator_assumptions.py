# src/simulator_assumptions.py
# ASSUMPTION: share of each pollutant that comes from road traffic.
# These are simulated scenario values, not real measurements.
# Sources vary by city; values are illustrative and configurable.

TRAFFIC_SHARE = {
    "NO2": 0.50,
    "CO": 0.60,
    "PM2.5": 0.30,
    "PM10": 0.20,
}


def apply_traffic_cut(pollutants, traffic_cut):
    """
    pollutants: dict like {"NO2": 80, "CO": 1.2, "PM2.5": 150, "PM10": 220}
    traffic_cut: fraction between 0 and 1 (0.20 = 20% less traffic)
    returns: new dict with reduced pollutant values
    """
    traffic_cut = max(0.0, min(float(traffic_cut), 1.0))
    result = dict(pollutants)
    for name, share in TRAFFIC_SHARE.items():
        if name in result:
            result[name] = result[name] * (1 - share * traffic_cut)
    return result


if __name__ == "__main__":
    sample = {"NO2": 100, "CO": 2.0, "PM2.5": 200, "PM10": 300}
    print("Before:", sample)
    print("After 20% traffic cut:", apply_traffic_cut(sample, 0.20))