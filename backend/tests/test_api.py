from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["tagline"] == "Forecast the air, simulate the policy."


def test_traffic_emissions_formula():
    payload = {
        "vehicles": [
            {
                "category": "car",
                "label": "Cars",
                "count": 100,
                "distance_km": 10,
                "fuel_type": "Petrol",
                "emission_factor_g_per_km": 150,
            }
        ]
    }
    res = client.post("/api/traffic-emissions", json=payload)
    assert res.status_code == 200
    body = res.json()
    # 100 * 10 * 150 = 150,000 g = 150.0 kg
    assert body["total_emissions_g"] == 150000.0
    assert body["total_emissions_kg"] == 150.0


def test_what_if_policy_reduction():
    payload = {
        "scenario_name": "20% Reduction Test",
        "traffic_reduction_percent": 20,
        "vehicles": [
            {
                "category": "car",
                "label": "Cars",
                "count": 100,
                "distance_km": 10,
                "fuel_type": "Petrol",
                "emission_factor_g_per_km": 150,
            }
        ],
    }
    res = client.post("/api/what-if", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["baseline_emissions_kg"] == 150.0
    assert body["scenario_emissions_kg"] == 120.0
    assert body["absolute_reduction_kg"] == 30.0
    assert body["percentage_reduction"] == 20.0
    assert "dispersion" in body["scientific_disclaimer"].lower()


def test_forecast_ml_evaluation_and_horizon():
    res = client.get("/api/forecast?lat=15.8281&lon=78.0373&city=Kurnool&horizon_hours=24")
    assert res.status_code == 200
    body = res.json()
    assert len(body["points"]) == 24
    metrics = body["metrics"]
    assert metrics["is_demonstration_data"] is True
    assert metrics["model_mae"] >= 0
    assert metrics["model_rmse"] >= 0
    assert metrics["baseline_mae"] >= 0
    assert metrics["train_samples"] > metrics["test_samples"]


def test_air_quality_and_weather_kurnool():
    aq = client.get("/api/air-quality?lat=15.8281&lon=78.0373&city=Kurnool")
    assert aq.status_code == 200
    aq_body = aq.json()
    assert aq_body["cpcb_aqi"]["standard"] == "CPCB"
    assert aq_body["us_aqi_summary"]["standard"] == "US_EPA"
    assert len(aq_body["hourly"]) >= 24

    weather = client.get("/api/weather?lat=15.8281&lon=78.0373&city=Kurnool")
    assert weather.status_code == 200
    assert "temperature_c" in weather.json()["current"]


def test_hotspots_and_reports():
    hotspots = client.get("/api/hotspots?lat=15.8281&lon=78.0373&city=Kurnool")
    assert hotspots.status_code == 200
    h_body = hotspots.json()
    assert any(h["data_type"] == "modelled" for h in h_body["hotspots"])
    assert any(h["data_type"] == "simulated" for h in h_body["hotspots"])

    report_payload = {
        "city": "Kurnool",
        "source": "Open-Meteo",
        "cpcb_summary": "85 (Satisfactory)",
        "us_summary": "72 (Moderate)",
        "current_metrics": {"PM2.5": {"value": 28.4, "unit": "ug/m3"}},
    }
    csv_res = client.post("/api/reports/csv", json=report_payload)
    assert csv_res.status_code == 200
    assert b"BreatheIQ" in csv_res.content

    pdf_res = client.post("/api/reports/pdf", json=report_payload)
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF")


def test_local_auth_register_login_me_and_logout():
    import uuid

    unique_email = f"lokesh_{uuid.uuid4().hex[:8]}@example.com"
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Lokesh Test",
            "email": unique_email,
            "password": "password1234",
        },
    )
    assert reg.status_code == 200
    reg_body = reg.json()
    assert reg_body["profile"]["email"] == unique_email
    assert "password" not in str(reg_body["profile"]).lower()
    token = reg_body["token"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["profile"]["full_name"] == "Lokesh Test"

    logout = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout.status_code == 200

    me_after = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401

    login = client.post(
        "/api/auth/login",
        json={"email": unique_email, "password": "password1234"},
    )
    assert login.status_code == 200
    assert login.json()["profile"]["email"] == unique_email
    new_token = login.json()["token"]

    upd = client.put(
        "/api/auth/profile",
        headers={"Authorization": f"Bearer {new_token}"},
        json={"simple_view": True, "theme": "light", "language": "te"},
    )
    assert upd.status_code == 200
    assert upd.json()["profile"]["theme"] == "light"


def test_voice_assistant_english_telugu_hindi_and_explain_metric():
    en_res = client.post(
        "/api/voice-assistant",
        json={
            "message": "Is the air safe today?",
            "language": "en",
            "city": "Kurnool",
            "latitude": 15.8281,
            "longitude": 78.0373,
        },
    )
    assert en_res.status_code == 200
    en_body = en_res.json()
    assert "Kurnool" in en_body["reply"]
    assert en_body["spoken_text"]

    te_res = client.post(
        "/api/voice-assistant",
        json={
            "message": "Explain PM2.5",
            "language": "te",
            "city": "Kurnool",
            "latitude": 15.8281,
            "longitude": 78.0373,
            "context_snapshot": {"explain_metric": "pm2_5"},
        },
    )
    assert te_res.status_code == 200
    assert "PM2.5" in te_res.json()["reply"]

    hi_res = client.post(
        "/api/voice-assistant",
        json={
            "message": "Emergency chest pain cannot breathe",
            "language": "hi",
            "city": "Kurnool",
            "latitude": 15.8281,
            "longitude": 78.0373,
        },
    )
    assert hi_res.status_code == 200
    assert hi_res.json()["data_type"] == "सुरक्षा सूचना"

    city_res = client.post(
        "/api/voice-assistant",
        json={
            "message": "How is the air in Hyderabad?",
            "language": "en",
            "city": "Kurnool",
            "latitude": 15.8281,
            "longitude": 78.0373,
        },
    )
    assert city_res.status_code == 200
    assert "Hyderabad" in city_res.json()["reply"]

    math_res = client.post(
        "/api/voice-assistant",
        json={"message": "what is 125 * 4", "language": "en", "city": "Kurnool"},
    )
    assert math_res.status_code == 200
    assert "500" in math_res.json()["reply"]

    gen_res = client.post(
        "/api/voice-assistant",
        json={"message": "What is photosynthesis?", "language": "en", "city": "Kurnool"},
    )
    assert gen_res.status_code == 200
    gen_reply = gen_res.json()["reply"].lower()
    assert "light" in gen_reply or "plant" in gen_reply or "photosynthesis" in gen_reply


def test_neurox_ml_overview_explain_and_simulate():
    overview = client.get("/api/ml/overview")
    assert overview.status_code == 200
    ov = overview.json()
    assert ov["ready"] is True
    assert "Delhi" in ov["trained_cities"]
    assert len(ov["benchmark_results"]) >= 6

    delhi_exp = client.get("/api/ml/explain?city=Delhi&lat=28.6139&lon=77.2090&day=1")
    assert delhi_exp.status_code == 200
    d_json = delhi_exp.json()
    assert d_json["is_trained_city"] is True
    assert len(d_json["top_factors"]) > 0

    kurnool_exp = client.get("/api/ml/explain?city=Kurnool&lat=15.8281&lon=78.0373&day=1")
    assert kurnool_exp.status_code == 200
    k_json = kurnool_exp.json()
    assert k_json["is_trained_city"] is False
    assert len(k_json["top_factors"]) > 0

    sim_res = client.post(
        "/api/ml/simulate-aqi",
        json={
            "city": "Delhi",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "traffic_cut_pct": 20,
            "day": 1,
        },
    )
    assert sim_res.status_code == 200
    s_json = sim_res.json()
    assert s_json["traffic_cut_pct"] == 20
    assert "aqi_before" in s_json and "aqi_after" in s_json
    assert "assumption" in s_json["disclaimer"].lower()

    te_exercise = client.post(
        "/api/voice-assistant",
        json={
            "message": "Is the air safe for outdoor exercise?",
            "language": "te",
            "city": "Hyderabad",
            "latitude": 17.385,
            "longitude": 78.4867,
        },
    )
    assert te_exercise.status_code == 200
    te_json = te_exercise.json()
    assert "Reduce prolonged" not in te_json["reply"]
    assert "సూచన:" in te_json["reply"]
    assert "మధ్యస్థం" in te_json["reply"] or "బయటి" in te_json["reply"] or "గాలి" in te_json["reply"]
    assert all("?" in p for p in te_json["follow_up_prompts"])
