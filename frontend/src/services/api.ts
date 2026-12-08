import {
  AirQualityResponse,
  CityLocation,
  ForecastResponse,
  HotspotLocation,
  TrafficEmissionsResult,
  VehicleInput,
  WeatherResponse,
  WhatIfScenarioResult,
} from '../types';

const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
// In dev/tunnel mode, prefer same-origin `/api` proxy unless pointing explicitly to localhost
const API_BASE =
  import.meta.env.DEV && rawApiBase.includes('trycloudflare.com')
    ? ''
    : rawApiBase || (import.meta.env.DEV ? '' : 'http://localhost:8000');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errJson = await response.json();
      detail = errJson.detail || errJson.message || detail;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  return response.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{ status: string; service: string; tagline: string; timestamp: string }>(
      '/api/health'
    ),

  searchCities: (query: string) =>
    request<{ results: CityLocation[]; is_demo: boolean }>(
      `/api/geocoding?q=${encodeURIComponent(query)}`
    ),

  getAirQuality: (lat: number, lon: number, city: string) =>
    request<AirQualityResponse>(
      `/api/air-quality?lat=${lat}&lon=${lon}&city=${encodeURIComponent(city)}`
    ),

  getWeather: (lat: number, lon: number, city: string) =>
    request<WeatherResponse>(
      `/api/weather?lat=${lat}&lon=${lon}&city=${encodeURIComponent(city)}`
    ),

  getForecast: (lat: number, lon: number, city: string, horizonHours = 24) =>
    request<ForecastResponse>(
      `/api/forecast?lat=${lat}&lon=${lon}&city=${encodeURIComponent(
        city
      )}&horizon_hours=${horizonHours}`
    ),

  calculateTrafficEmissions: (vehicles: VehicleInput[]) =>
    request<TrafficEmissionsResult>('/api/traffic-emissions', {
      method: 'POST',
      body: JSON.stringify({ vehicles }),
    }),

  simulateWhatIf: (payload: {
    scenario_name: string;
    vehicles: VehicleInput[];
    traffic_reduction_percent: number;
  }) =>
    request<WhatIfScenarioResult>('/api/what-if', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getHotspots: (lat: number, lon: number, city: string) =>
    request<{
      city: string;
      center: { latitude: number; longitude: number };
      hotspots: HotspotLocation[];
      city_comparison: {
        city: string;
        latitude: number;
        longitude: number;
        cpcb_aqi: number;
        category: string;
        pm2_5: number | null;
        temperature_c: number | null;
        wind_speed_kmh: number | null;
        source_type: string;
      }[];
      disclaimer: string;
    }>(`/api/hotspots?lat=${lat}&lon=${lon}&city=${encodeURIComponent(city)}`),

  downloadPdfReport: async (payload: Record<string, unknown>): Promise<Blob> => {
    const response = await fetch(`${API_BASE}/api/reports/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(`Failed to generate PDF report (${response.status})`);
    }
    return response.blob();
  },

  downloadCsvReport: async (payload: Record<string, unknown>): Promise<Blob> => {
    const response = await fetch(`${API_BASE}/api/reports/csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(`Failed to generate CSV report (${response.status})`);
    }
    return response.blob();
  },

  localRegister: (fullName: string, email: string, password: string) =>
    request<{ token: string; profile: import('../types').UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name: fullName, email, password }),
    }),

  localLogin: (email: string, password: string) =>
    request<{ token: string; profile: import('../types').UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  localMe: (token: string) =>
    request<{
      profile: import('../types').UserProfile;
      saved_locations: import('../types').SavedLocationRecord[];
      recent_searches: import('../types').RecentSearchRecord[];
      simulations: import('../types').SimulationHistoryRecord[];
      downloaded_reports: import('../types').DownloadedReportRecord[];
    }>('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  localLogout: (token: string) =>
    request<{ status: string }>('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  localUpdateProfile: (token: string, updates: Record<string, unknown>) =>
    request<{ profile: import('../types').UserProfile }>('/api/auth/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(updates),
    }),

  localUpdatePassword: (token: string, newPassword: string) =>
    request<{ status: string }>('/api/auth/password', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ new_password: newPassword }),
    }),

  localAddLocation: (token: string, loc: Record<string, unknown>) =>
    request<import('../types').SavedLocationRecord>('/api/auth/locations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(loc),
    }),

  localRemoveLocation: (token: string, id: string) =>
    request<{ status: string }>(`/api/auth/locations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }),

  localAddSearch: (token: string, city_name: string, latitude: number, longitude: number) =>
    request<{ status: string }>('/api/auth/searches', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ city_name, latitude, longitude }),
    }),

  localAddSimulation: (token: string, sim: Record<string, unknown>) =>
    request<import('../types').SimulationHistoryRecord>('/api/auth/simulations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(sim),
    }),

  localAddReport: (token: string, report: Record<string, unknown>) =>
    request<import('../types').DownloadedReportRecord>('/api/auth/reports', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(report),
    }),

  askVoiceAssistant: (payload: {
    message: string;
    language: string;
    city: string;
    latitude: number;
    longitude: number;
    context_snapshot?: Record<string, unknown>;
  }) =>
    request<{
      reply: string;
      spoken_text: string;
      language: string;
      data_type: string;
      suggested_route: string | null;
      disclaimer: string;
      follow_up_prompts: string[];
      timestamp: string;
    }>('/api/voice-assistant', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMlOverview: () =>
    request<{
      ready: boolean;
      trained_cities: string[];
      benchmark_results: {
        horizon: string;
        model: string;
        rmse: number;
        mae: number;
        category_acc: number;
      }[];
      default_traffic_share: Record<string, number>;
    }>('/api/ml/overview'),

  getMlExplain: (city: string, lat: number, lon: number, day = 1) =>
    request<{
      city: string;
      date: string;
      horizon_hours: number;
      forecast_aqi: number;
      average_aqi: number;
      source_mode: string;
      is_trained_city: boolean;
      top_factors: {
        feature: string;
        label: string;
        value: number;
        impact: number;
        direction: 'raises AQI' | 'lowers AQI';
      }[];
    }>(
      `/api/ml/explain?city=${encodeURIComponent(city)}&lat=${lat}&lon=${lon}&day=${day}`
    ),

  simulateMlAqi: (payload: {
    city: string;
    latitude: number;
    longitude: number;
    traffic_cut_pct: number;
    day: number;
    traffic_share?: Record<string, number>;
  }) =>
    request<{
      city: string;
      date: string;
      source_mode: string;
      traffic_cut_pct: number;
      horizon_hours: number;
      aqi_before: number;
      aqi_after: number;
      change: number;
      pollutants_before: Record<string, number>;
      pollutants_after: Record<string, number>;
      traffic_share_assumptions: Record<string, number>;
      disclaimer: string;
    }>('/api/ml/simulate-aqi', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
