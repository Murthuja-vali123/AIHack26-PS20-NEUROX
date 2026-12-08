import asyncio
from typing import Optional
from fastapi import APIRouter, Header, HTTPException, Query, Request
from fastapi.responses import Response

from app.ml.forecaster import generate_forecast
from app.schemas.requests import (
    LocalLocationRequest,
    LocalLoginRequest,
    LocalPasswordRequest,
    LocalProfileUpdateRequest,
    LocalRegisterRequest,
    LocalReportRequest,
    LocalSearchRequest,
    LocalSimulationRequest,
    NeuroXSimulateRequest,
    ReportExportRequest,
    TrafficEmissionsRequest,
    VoiceAssistantRequest,
    WhatIfSimulationRequest,
)
from app.services.emissions import (
    DEFAULT_EMISSION_FACTORS,
    calculate_traffic_emissions,
    simulate_what_if_policy,
)
from app.services.hotspots import get_hotspots_for_city
from app.services.neurox_engine import DEFAULT_TRAFFIC_SHARE, neurox_engine
from app.services.voice_assistant import check_rate_limit, generate_voice_assistant_reply
from app.services.local_auth import (
    add_local_recent_search,
    add_local_report,
    add_local_saved_location,
    add_local_simulation,
    get_session_bundle,
    login_local_user,
    logout_local_user,
    register_local_user,
    remove_local_saved_location,
    update_local_password,
    update_local_profile,
)
from app.services.open_meteo import fetch_air_quality, fetch_weather, search_cities
from app.services.reports import generate_csv_bytes, generate_pdf_bytes

router = APIRouter(prefix="/api")


@router.get("/geocoding", tags=["Location"])
async def geocoding_search(q: str = Query(..., min_length=2, max_length=80)):
    return await search_cities(q)


@router.get("/air-quality", tags=["Air Quality"])
async def get_air_quality(
    lat: float = Query(15.8281, ge=-90, le=90),
    lon: float = Query(78.0373, ge=-180, le=180),
    city: str = Query("Kurnool", min_length=1, max_length=100),
):
    return await fetch_air_quality(lat, lon, city)


@router.get("/weather", tags=["Weather"])
async def get_weather(
    lat: float = Query(15.8281, ge=-90, le=90),
    lon: float = Query(78.0373, ge=-180, le=180),
    city: str = Query("Kurnool", min_length=1, max_length=100),
):
    return await fetch_weather(lat, lon, city)


@router.get("/forecast", tags=["Forecasting"])
async def get_forecast(
    lat: float = Query(15.8281, ge=-90, le=90),
    lon: float = Query(78.0373, ge=-180, le=180),
    city: str = Query("Kurnool", min_length=1, max_length=100),
    horizon_hours: int = Query(24, ge=12, le=72),
):
    aq_data, weather_data = await asyncio.gather(
        fetch_air_quality(lat, lon, city),
        fetch_weather(lat, lon, city),
    )
    return generate_forecast(aq_data, weather_data, horizon_hours=horizon_hours)


@router.get("/traffic-emissions/defaults", tags=["Traffic Emissions"])
async def get_emission_defaults():
    return {
        "categories": DEFAULT_EMISSION_FACTORS,
        "note": "Default emission factors are illustrative assumptions for urban hackathon modeling.",
    }


@router.post("/traffic-emissions", tags=["Traffic Emissions"])
async def post_traffic_emissions(payload: TrafficEmissionsRequest):
    vehicles = [v.model_dump() for v in payload.vehicles]
    return calculate_traffic_emissions(vehicles)


@router.post("/what-if", tags=["What-If Simulation"])
async def post_what_if(payload: WhatIfSimulationRequest):
    vehicles = [v.model_dump() for v in payload.vehicles]
    return simulate_what_if_policy(
        scenario_name=payload.scenario_name,
        vehicles=vehicles,
        traffic_reduction_percent=payload.traffic_reduction_percent,
    )


@router.get("/hotspots", tags=["Pollution Hotspots"])
async def get_hotspots(
    lat: float = Query(15.8281, ge=-90, le=90),
    lon: float = Query(78.0373, ge=-180, le=180),
    city: str = Query("Kurnool", min_length=1, max_length=100),
):
    return await get_hotspots_for_city(lat, lon, city)


@router.post("/reports/csv", tags=["Reports"])
async def export_csv_report(payload: ReportExportRequest):
    try:
        data = generate_csv_bytes(payload.model_dump())
        safe_city = "".join(c for c in payload.city if c.isalnum() or c in ("-", "_")) or "city"
        return Response(
            content=data,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="BreatheIQ_{safe_city}_Report.csv"'},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"CSV generation error: {exc}")


@router.post("/reports/pdf", tags=["Reports"])
async def export_pdf_report(payload: ReportExportRequest):
    try:
        data = generate_pdf_bytes(payload.model_dump())
        safe_city = "".join(c for c in payload.city if c.isalnum() or c in ("-", "_")) or "city"
        return Response(
            content=data,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="BreatheIQ_{safe_city}_Report.pdf"'},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"PDF generation error: {exc}")


def _extract_bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing session token.")
    return authorization.split(" ", 1)[1].strip()


@router.post("/auth/register", tags=["Local Auth"])
async def auth_register(payload: LocalRegisterRequest):
    try:
        return register_local_user(payload.full_name, payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/auth/login", tags=["Local Auth"])
async def auth_login(payload: LocalLoginRequest):
    try:
        return login_local_user(payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.get("/auth/me", tags=["Local Auth"])
async def auth_me(authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    bundle = get_session_bundle(token)
    if not bundle:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    return bundle


@router.post("/auth/logout", tags=["Local Auth"])
async def auth_logout(authorization: Optional[str] = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        logout_local_user(authorization.split(" ", 1)[1].strip())
    return {"status": "ok"}


@router.put("/auth/profile", tags=["Local Auth"])
async def auth_update_profile(
    payload: LocalProfileUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    try:
        return {"profile": update_local_profile(token, payload.model_dump(exclude_none=True))}
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.put("/auth/password", tags=["Local Auth"])
async def auth_update_password(
    payload: LocalPasswordRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    try:
        update_local_password(token, payload.new_password)
        return {"status": "ok"}
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.post("/auth/locations", tags=["Local Auth"])
async def auth_add_location(
    payload: LocalLocationRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    return add_local_saved_location(token, payload.model_dump())


@router.delete("/auth/locations/{loc_id}", tags=["Local Auth"])
async def auth_delete_location(loc_id: str, authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    remove_local_saved_location(token, loc_id)
    return {"status": "ok"}


@router.post("/auth/searches", tags=["Local Auth"])
async def auth_add_search(
    payload: LocalSearchRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    add_local_recent_search(token, payload.city_name, payload.latitude, payload.longitude)
    return {"status": "ok"}


@router.post("/auth/simulations", tags=["Local Auth"])
async def auth_add_simulation(
    payload: LocalSimulationRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    return add_local_simulation(token, payload.model_dump())


@router.post("/auth/reports", tags=["Local Auth"])
async def auth_add_report(
    payload: LocalReportRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    return add_local_report(token, payload.model_dump())


@router.post("/voice-assistant", tags=["Voice Assistant"])
async def post_voice_assistant(payload: VoiceAssistantRequest, request: Request):
    client_ip = request.client.host if request.client else "unknown"
    if not check_rate_limit(client_ip):
        raise HTTPException(
            status_code=429,
            detail="Too many voice assistant requests. Please wait a moment and try again.",
        )
    return await generate_voice_assistant_reply(
        message=payload.message,
        language=payload.language,
        city=payload.city,
        lat=payload.latitude,
        lon=payload.longitude,
        context_snapshot=payload.context_snapshot,
    )


@router.get("/ml/overview", tags=["LightGBM & SHAP"])
async def get_ml_overview():
    return {
        "ready": neurox_engine.is_ready,
        "trained_cities": sorted(neurox_engine.cities.keys()),
        "benchmark_results": neurox_engine.results,
        "default_traffic_share": DEFAULT_TRAFFIC_SHARE,
    }


@router.get("/ml/explain", tags=["LightGBM & SHAP"])
async def get_ml_explain(
    city: str = Query("Kurnool", min_length=1, max_length=100),
    lat: float = Query(15.8281, ge=-90, le=90),
    lon: float = Query(78.0373, ge=-180, le=180),
    day: int = Query(1, ge=1, le=3),
):
    is_trained = any(c.lower() == city.strip().lower() for c in neurox_engine.cities)
    live_aq = None if is_trained else await fetch_air_quality(lat, lon, city)
    return neurox_engine.explain_forecast(city=city, day=day, top_n=5, live_aq=live_aq)


@router.post("/ml/simulate-aqi", tags=["LightGBM & SHAP"])
async def post_ml_simulate_aqi(payload: NeuroXSimulateRequest):
    is_trained = any(c.lower() == payload.city.strip().lower() for c in neurox_engine.cities)
    live_aq = None if is_trained else await fetch_air_quality(payload.latitude, payload.longitude, payload.city)
    return neurox_engine.simulate_traffic_cut(
        city=payload.city,
        traffic_cut_pct=payload.traffic_cut_pct,
        day=payload.day,
        custom_shares=payload.traffic_share,
        live_aq=live_aq,
    )
