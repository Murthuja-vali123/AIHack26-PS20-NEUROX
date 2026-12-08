from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class VehicleItemSchema(BaseModel):
    category: str = Field(..., description="two_wheeler, car, bus, truck, or auto_rickshaw")
    label: str = Field(..., min_length=1)
    count: int = Field(..., ge=0, le=10000000)
    distance_km: float = Field(..., ge=0, le=10000)
    fuel_type: str = Field(default="Petrol")
    emission_factor_g_per_km: float = Field(..., ge=0, le=10000)


class TrafficEmissionsRequest(BaseModel):
    vehicles: List[VehicleItemSchema] = Field(..., min_length=1)


class WhatIfSimulationRequest(BaseModel):
    scenario_name: str = Field(default="Traffic Reduction Policy", max_length=120)
    vehicles: List[VehicleItemSchema] = Field(..., min_length=1)
    traffic_reduction_percent: float = Field(..., ge=0, le=100)


class ReportExportRequest(BaseModel):
    city: str = Field(default="Kurnool")
    source: Optional[str] = None
    cpcb_summary: Optional[str] = None
    us_summary: Optional[str] = None
    current_metrics: Dict[str, Any] = Field(default_factory=dict)
    forecast_points: List[Dict[str, Any]] = Field(default_factory=list)
    ml_metrics: Optional[Dict[str, Any]] = None
    simulation: Optional[Dict[str, Any]] = None
    limitations: Optional[str] = None


class LocalRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=8, max_length=200)


class LocalLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=200)


class LocalPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=8, max_length=200)


class LocalProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    default_city: Optional[str] = None
    default_lat: Optional[float] = None
    default_lon: Optional[float] = None
    temperature_unit: Optional[str] = None
    language: Optional[str] = None
    theme: Optional[str] = None
    simple_view: Optional[bool] = None
    accessibility_preferences: Optional[Dict[str, Any]] = None
    notification_preferences: Optional[Dict[str, Any]] = None


class LocalLocationRequest(BaseModel):
    city_name: str
    admin1: Optional[str] = None
    country: Optional[str] = None
    latitude: float
    longitude: float


class LocalSearchRequest(BaseModel):
    city_name: str
    latitude: float
    longitude: float


class LocalSimulationRequest(BaseModel):
    scenario_name: str
    city_name: str
    baseline_emissions_kg: float
    scenario_emissions_kg: float
    reduction_percent: float
    payload: Dict[str, Any] = Field(default_factory=dict)


class LocalReportRequest(BaseModel):
    report_title: str
    city_name: str
    format: str


class VoiceAssistantRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=800)
    language: str = Field(default="en")
    city: str = Field(default="Kurnool", min_length=1, max_length=100)
    latitude: float = Field(default=15.8281, ge=-90, le=90)
    longitude: float = Field(default=78.0373, ge=-180, le=180)
    context_snapshot: Optional[Dict[str, Any]] = None


class NeuroXSimulateRequest(BaseModel):
    city: str = Field(default="Delhi", min_length=1, max_length=100)
    latitude: float = Field(default=28.6139, ge=-90, le=90)
    longitude: float = Field(default=77.209, ge=-180, le=180)
    traffic_cut_pct: float = Field(default=20.0, ge=0, le=100)
    day: int = Field(default=1, ge=1, le=3)
    traffic_share: Optional[Dict[str, float]] = None
