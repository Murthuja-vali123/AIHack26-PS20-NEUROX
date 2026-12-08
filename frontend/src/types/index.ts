export type TemperatureUnit = 'C' | 'F';
export type ThemePreference = 'dark' | 'light';
export type LanguageCode = 'en' | 'te' | 'hi';
export type AqiStandard = 'CPCB' | 'US_EPA';

export interface CityLocation {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  label?: string;
}

export interface PollutantCurrent {
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  carbon_monoxide: number | null;
  ozone: number | null;
  sulphur_dioxide: number | null;
  us_aqi: number | null;
  european_aqi: number | null;
}

export interface AqiSummary {
  value: number;
  standard: AqiStandard;
  standard_label: string;
  category: string;
  health_risk: string;
  color_hex: string;
  dominant_pollutant: string;
}

export interface HourlyAirQualityPoint {
  time: string;
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  carbon_monoxide: number | null;
  ozone: number | null;
  sulphur_dioxide: number | null;
  us_aqi: number | null;
  cpcb_aqi: number | null;
  is_forecast: boolean;
}

export interface AirQualityResponse {
  location: CityLocation;
  source: string;
  is_demo: boolean;
  last_updated: string;
  current: PollutantCurrent;
  cpcb_aqi: AqiSummary;
  us_aqi_summary: AqiSummary;
  hourly: HourlyAirQualityPoint[];
  health_tips: string[];
  disclaimer: string;
}

export interface HourlyWeatherPoint {
  time: string;
  temperature_c: number | null;
  humidity: number | null;
  wind_speed_kmh: number | null;
  wind_direction_deg: number | null;
  weather_code: number | null;
  weather_summary: string;
  is_forecast: boolean;
}

export interface WeatherResponse {
  location: CityLocation;
  source: string;
  is_demo: boolean;
  last_updated: string;
  current: {
    temperature_c: number | null;
    humidity: number | null;
    wind_speed_kmh: number | null;
    wind_direction_deg: number | null;
    wind_direction_cardinal: string;
    weather_code: number | null;
    weather_summary: string;
  };
  hourly: HourlyWeatherPoint[];
}

export interface ForecastPoint {
  time: string;
  hour_offset: number;
  predicted_pm25: number;
  predicted_pm10: number;
  baseline_pm25: number;
  cpcb_aqi: number;
  category: string;
  lower_bound_pm25: number;
  upper_bound_pm25: number;
  temperature_c: number | null;
  humidity: number | null;
  wind_speed_kmh: number | null;
}

export interface ModelMetrics {
  model_name: string;
  baseline_name: string;
  model_mae: number;
  model_rmse: number;
  baseline_mae: number;
  baseline_rmse: number;
  train_samples: number;
  test_samples: number;
  dataset_label: string;
  is_demonstration_data: boolean;
  notes: string;
}

export interface ForecastResponse {
  location: CityLocation;
  horizon_hours: number;
  generated_at: string;
  metrics: ModelMetrics;
  points: ForecastPoint[];
  weather_influence_summary: string;
  disclaimer: string;
}

export type VehicleCategory =
  | 'two_wheeler'
  | 'car'
  | 'bus'
  | 'truck'
  | 'auto_rickshaw';

export interface VehicleInput {
  category: VehicleCategory;
  label: string;
  count: number;
  distance_km: number;
  fuel_type: string;
  emission_factor_g_per_km: number;
}

export interface TrafficEmissionsResult {
  total_emissions_g: number;
  total_emissions_kg: number;
  breakdown: {
    category: VehicleCategory;
    label: string;
    count: number;
    distance_km: number;
    fuel_type: string;
    emission_factor_g_per_km: number;
    emissions_g: number;
    emissions_kg: number;
    share_percent: number;
  }[];
  unit: string;
  assumptions: string[];
  scientific_note: string;
}

export interface WhatIfScenarioResult {
  scenario_name: string;
  traffic_reduction_percent: number;
  baseline_emissions_kg: number;
  scenario_emissions_kg: number;
  absolute_reduction_kg: number;
  percentage_reduction: number;
  breakdown: {
    label: string;
    baseline_kg: number;
    scenario_kg: number;
    reduction_kg: number;
  }[];
  assumptions: string[];
  scientific_disclaimer: string;
}

export interface HotspotLocation {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  data_type: 'modelled' | 'simulated' | 'reference';
  pm2_5: number | null;
  pm10: number | null;
  no2: number | null;
  cpcb_aqi: number;
  category: string;
  color_hex: string;
  description: string;
}

export interface AccessibilityPreferences {
  large_text: boolean;
  high_contrast_focus: boolean;
  reduced_motion: boolean;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  default_city: string;
  default_lat: number;
  default_lon: number;
  temperature_unit: TemperatureUnit;
  language: LanguageCode;
  theme: ThemePreference;
  simple_view?: boolean;
  accessibility_preferences?: AccessibilityPreferences;
  notification_preferences: {
    aqi_alerts: boolean;
    daily_forecast: boolean;
    policy_updates: boolean;
    alert_threshold_aqi: number;
  };
}

export interface SavedLocationRecord {
  id: string;
  city_name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  created_at: string;
}

export interface RecentSearchRecord {
  id: string;
  city_name: string;
  latitude: number;
  longitude: number;
  searched_at: string;
}

export interface SimulationHistoryRecord {
  id: string;
  scenario_name: string;
  city_name: string;
  baseline_emissions_kg: number;
  scenario_emissions_kg: number;
  reduction_percent: number;
  created_at: string;
  payload: Record<string, unknown>;
}

export interface DownloadedReportRecord {
  id: string;
  report_title: string;
  city_name: string;
  format: 'PDF' | 'CSV' | 'PNG';
  created_at: string;
}
