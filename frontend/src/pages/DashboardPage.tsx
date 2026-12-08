import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  CloudSun,
  Compass,
  Droplets,
  Home,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Thermometer,
  Trash2,
  Volume2,
  Wind,
} from 'lucide-react';
import { AirOrb3D } from '../components/AirOrb3D';
import { ForecastHeatmap } from '../components/ForecastHeatmap';
import { InfoButton } from '../components/InfoButton';
import { LeafletMap } from '../components/LeafletMap';
import { Badge, Button, Card, ErrorBanner, LoadingSkeleton, StatusLabel } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVoiceAssistant } from '../contexts/VoiceAssistantContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import {
  AirQualityResponse,
  AqiStandard,
  HotspotLocation,
  WeatherResponse,
} from '../types';

interface WatchlistMetric {
  id: string;
  city_name: string;
  latitude: number;
  longitude: number;
  cpcb_aqi: number;
  category: string;
  color_hex: string;
  temperature_c: number | null;
  wind_speed_kmh: number | null;
  weather_summary: string;
}

/** Valid Indian CPCB 24h/8h reference bands for individual pollutants (never invented). */
function getPollutantStatus(
  key: 'pm2_5' | 'pm10' | 'no2' | 'o3' | 'so2',
  val: number | null | undefined
): string | null {
  if (val === null || val === undefined) return null;
  if (key === 'pm2_5') {
    if (val <= 30) return 'Good';
    if (val <= 60) return 'Satisfactory';
    if (val <= 90) return 'Moderate';
    if (val <= 120) return 'Poor';
    return 'Very Poor';
  }
  if (key === 'pm10') {
    if (val <= 50) return 'Good';
    if (val <= 100) return 'Satisfactory';
    if (val <= 250) return 'Moderate';
    if (val <= 350) return 'Poor';
    return 'Very Poor';
  }
  if (key === 'no2') {
    if (val <= 40) return 'Good';
    if (val <= 80) return 'Satisfactory';
    if (val <= 180) return 'Moderate';
    return 'Poor';
  }
  if (key === 'o3') {
    if (val <= 50) return 'Good';
    if (val <= 100) return 'Satisfactory';
    if (val <= 168) return 'Moderate';
    return 'Poor';
  }
  if (key === 'so2') {
    if (val <= 40) return 'Good';
    if (val <= 80) return 'Satisfactory';
    if (val <= 380) return 'Moderate';
    return 'Poor';
  }
  return null;
}

export const DashboardPage: React.FC = () => {
  const {
    profile,
    simpleView,
    selectedCity,
    setSelectedCity,
    savedLocations,
    addSavedLocation,
    removeSavedLocation,
  } = useAuth();
  const t = getTranslator(profile?.language || 'en');
  const { explainMetricWithVoice } = useVoiceAssistant();

  const [aqData, setAqData] = useState<AirQualityResponse | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherResponse | null>(null);
  const [hotspots, setHotspots] = useState<HotspotLocation[]>([]);
  const [watchlistRows, setWatchlistRows] = useState<WatchlistMetric[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aqiStandard, setAqiStandard] = useState<AqiStandard>('CPCB');
  const [weatherTab, setWeatherTab] = useState<'upcoming' | 'past'>('upcoming');
  const [mapFilter, setMapFilter] = useState('');

  const tempUnit = profile?.temperature_unit || 'C';
  const formatTemp = (c: number | null | undefined) => {
    if (c === null || c === undefined) return 'N/A';
    if (tempUnit === 'F') return `${((c * 9) / 5 + 32).toFixed(1)} °F`;
    return `${c.toFixed(1)} °C`;
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aq, weather, spotRes] = await Promise.all([
        api.getAirQuality(selectedCity.latitude, selectedCity.longitude, selectedCity.name),
        api.getWeather(selectedCity.latitude, selectedCity.longitude, selectedCity.name),
        api.getHotspots(selectedCity.latitude, selectedCity.longitude, selectedCity.name),
      ]);
      setAqData(aq);
      setWeatherData(weather);
      setHotspots(spotRes.hotspots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load environmental data');
    } finally {
      setLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude, selectedCity.name]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    let active = true;
    async function loadWatchlist() {
      const items = savedLocations.slice(0, 6);
      if (items.length === 0) {
        setWatchlistRows([]);
        return;
      }
      const results = await Promise.all(
        items.map(async (loc) => {
          try {
            const [aq, w] = await Promise.all([
              api.getAirQuality(loc.latitude, loc.longitude, loc.city_name),
              api.getWeather(loc.latitude, loc.longitude, loc.city_name),
            ]);
            return {
              id: loc.id,
              city_name: loc.city_name,
              latitude: loc.latitude,
              longitude: loc.longitude,
              cpcb_aqi: aq.cpcb_aqi.value,
              category: aq.cpcb_aqi.category,
              color_hex: aq.cpcb_aqi.color_hex,
              temperature_c: w.current.temperature_c,
              wind_speed_kmh: w.current.wind_speed_kmh,
              weather_summary: w.current.weather_summary,
            } as WatchlistMetric;
          } catch {
            return null;
          }
        })
      );
      if (active) {
        setWatchlistRows(results.filter((r): r is WatchlistMetric => r !== null));
      }
    }
    loadWatchlist();
    return () => {
      active = false;
    };
  }, [savedLocations]);

  const activeAqi = aqiStandard === 'CPCB' ? aqData?.cpcb_aqi : aqData?.us_aqi_summary;

  // Past 24 hours hourly values + data-driven plain-English summary
  const { pastTrendData, trendExplanation } = useMemo(() => {
    if (!aqData) return { pastTrendData: [], trendExplanation: '' };
    const past = aqData.hourly.filter((h) => !h.is_forecast).slice(-24);
    const future = aqData.hourly.filter((h) => h.is_forecast).slice(0, 12);
    const combined = [...past, ...future];

    const series = combined.map((pt, idx) => {
      const dt = new Date(pt.time);
      const label = Number.isNaN(dt.getTime())
        ? pt.time
        : dt.toLocaleString(undefined, { hour: 'numeric', day: 'numeric' });
      const val = aqiStandard === 'CPCB' ? pt.cpcb_aqi : pt.us_aqi;
      const isTransition = idx === past.length - 1;
      return {
        label,
        pastAqi: !pt.is_forecast ? val : null,
        nextAqi: pt.is_forecast || isTransition ? val : null,
      };
    });

    // Compute truthful summary strictly from actual past-24h values
    const pastVals = past
      .map((p) => (aqiStandard === 'CPCB' ? p.cpcb_aqi : p.us_aqi))
      .filter((v): v is number => v !== null);
    let summary = 'Hourly history is currently limited.';
    if (pastVals.length >= 6) {
      const firstHalf = pastVals.slice(0, Math.floor(pastVals.length / 2));
      const secondHalf = pastVals.slice(Math.floor(pastVals.length / 2));
      const avg1 = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
      const avg2 = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
      const diff = avg2 - avg1;
      if (diff > 10) {
        summary = `Air pollution increased over the past 12 hours (rising from an average AQI of ${Math.round(avg1)} to ${Math.round(avg2)}).`;
      } else if (diff < -10) {
        summary = `Air quality improved over the past 12 hours (dropping from an average AQI of ${Math.round(avg1)} to ${Math.round(avg2)}).`;
      } else {
        summary = `Air quality remained fairly steady over the past 24 hours (around AQI ${Math.round((avg1 + avg2) / 2)}).`;
      }
    }

    return { pastTrendData: series, trendExplanation: summary };
  }, [aqData, aqiStandard]);

  const weatherTimeline = useMemo(() => {
    if (!weatherData) return [];
    const filtered = weatherData.hourly.filter((h) =>
      weatherTab === 'upcoming' ? h.is_forecast : !h.is_forecast
    );
    return filtered.slice(0, 6).map((h) => ({
      time: new Date(h.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      temp: h.temperature_c,
      wind: h.wind_speed_kmh,
    }));
  }, [weatherData, weatherTab]);

  const filteredHotspots = useMemo(
    () =>
      hotspots.filter((h) =>
        h.name.toLowerCase().includes(mapFilter.trim().toLowerCase())
      ),
    [hotspots, mapFilter]
  );

  const isCitySaved = savedLocations.some(
    (s) => s.city_name.toLowerCase() === selectedCity.name.toLowerCase()
  );

  if (loading && !aqData) {
    return (
      <div className="space-y-5">
        <LoadingSkeleton className="h-56" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <LoadingSkeleton className="h-36" />
          <LoadingSkeleton className="h-36" />
          <LoadingSkeleton className="h-36" />
        </div>
      </div>
    );
  }

  const allEnvCards = [
    {
      key: 'pm2_5' as const,
      name: 'Fine dust (PM2.5)',
      plain: 'Tiny particles that can reach deep into your lungs',
      value: aqData?.current.pm2_5,
      unit: 'µg/m³',
      status: getPollutantStatus('pm2_5', aqData?.current.pm2_5),
      essential: true,
    },
    {
      key: 'pm10' as const,
      name: 'Coarse dust (PM10)',
      plain: 'Road dust and particles that irritate nose and throat',
      value: aqData?.current.pm10,
      unit: 'µg/m³',
      status: getPollutantStatus('pm10', aqData?.current.pm10),
      essential: true,
    },
    {
      key: 'no2' as const,
      name: 'Nitrogen dioxide (NO₂)',
      plain: 'Gas commonly released by vehicle engines',
      value: aqData?.current.nitrogen_dioxide,
      unit: 'µg/m³',
      status: getPollutantStatus('no2', aqData?.current.nitrogen_dioxide),
      essential: false,
    },
    {
      key: 'co' as const,
      name: 'Carbon monoxide (CO)',
      plain: 'Gas produced when fuel burns incompletely in traffic',
      value: aqData?.current.carbon_monoxide,
      unit: 'µg/m³',
      status: null, // Hourly ug/m3 not mapped directly without 8h averaging
      essential: false,
    },
    {
      key: 'o3' as const,
      name: 'Ozone (O₃)',
      plain: 'Ground-level gas formed when sunlight hits exhaust',
      value: aqData?.current.ozone,
      unit: 'µg/m³',
      status: getPollutantStatus('o3', aqData?.current.ozone),
      essential: false,
    },
    {
      key: 'so2' as const,
      name: 'Sulphur dioxide (SO₂)',
      plain: 'Gas from burning coal or sulphur-containing fuels',
      value: aqData?.current.sulphur_dioxide,
      unit: 'µg/m³',
      status: getPollutantStatus('so2', aqData?.current.sulphur_dioxide),
      essential: false,
    },
    {
      key: 'temperature' as const,
      name: 'Temperature',
      plain: 'How warm or cool the outdoor air feels',
      value:
        weatherData?.current.temperature_c !== null &&
        weatherData?.current.temperature_c !== undefined
          ? tempUnit === 'F'
            ? Number(((weatherData.current.temperature_c * 9) / 5 + 32).toFixed(1))
            : weatherData.current.temperature_c
          : null,
      unit: tempUnit === 'F' ? '°F' : '°C',
      status: null,
      essential: true,
    },
    {
      key: 'humidity' as const,
      name: 'Humidity',
      plain: 'Amount of moisture (water vapour) in the air',
      value: weatherData?.current.humidity,
      unit: '%',
      status: null,
      essential: false,
    },
    {
      key: 'wind_speed' as const,
      name: 'Wind speed',
      plain: 'How fast outdoor air is moving across the city',
      value: weatherData?.current.wind_speed_kmh,
      unit: 'km/h',
      status: null,
      essential: true,
    },
  ];

  const visibleEnvCards = simpleView ? allEnvCards.filter((c) => c.essential) : allEnvCards;
  const tipIcons = [Activity, Home, Shield];

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* Top Plain-Language Intro Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('dashboardTitle')}</h1>
          <p className="text-sm text-text-secondary mt-0.5">{t('dashboardSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={aqData?.is_demo ? 'moderate' : 'accent'}>
            {aqData?.is_demo
              ? 'Demo Fallback Data'
              : 'Modelled Data (Open-Meteo CAMS)'}
          </Badge>
          <Button variant="secondary" size="sm" onClick={loadDashboard}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {/* ROW 1: A. Main Air Quality Card (5 cols) + F. Explore Air Quality Near You Map (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card tilt className="lg:col-span-5 flex flex-col justify-between space-y-4 overflow-visible">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-text-primary">{t('airQualityToday')}</h2>
                <InfoButton metricKey="aqi" label="What is AQI?" align="left" />
              </div>
              <p className="text-xs text-text-muted mt-1 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
                {selectedCity.name}
                {selectedCity.admin1 ? `, ${selectedCity.admin1}` : ''}
              </p>
            </div>

            {/* Strictly separate AQI standard toggle */}
            <div
              className="inline-flex rounded-xl border border-border-subtle bg-bg-secondary p-0.5 text-[11px]"
              role="group"
              aria-label="Select Air Quality Index scale"
            >
              <button
                type="button"
                onClick={() => setAqiStandard('CPCB')}
                className={`px-2.5 py-1 rounded-lg font-medium ${
                  aqiStandard === 'CPCB'
                    ? 'bg-accent text-accent-text font-semibold'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Indian CPCB
              </button>
              <button
                type="button"
                onClick={() => setAqiStandard('US_EPA')}
                className={`px-2.5 py-1 rounded-lg font-medium ${
                  aqiStandard === 'US_EPA'
                    ? 'bg-accent text-accent-text font-semibold'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                US EPA
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 py-2">
            <div className="space-y-2">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-5xl font-bold text-text-primary">
                  {activeAqi?.value ?? '—'}
                </span>
                <span className="text-xs text-text-muted">
                  {aqiStandard === 'CPCB' ? 'Indian CPCB AQI' : 'US EPA AQI'}
                </span>
              </div>
              {activeAqi && <StatusLabel category={activeAqi.category} />}
            </div>

            <div className="flex flex-col items-center">
              <AirOrb3D
                aqi={activeAqi?.value ?? 50}
                color={activeAqi?.color_hex || '#A3D977'}
                size={110}
              />
              <span className="text-[10px] text-text-muted -mt-1">Drag to rotate 3D orb</span>
            </div>
          </div>

          <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3.5 space-y-1">
            <p className="text-xs font-semibold text-text-primary">{t('whatThisMeans')}:</p>
            <p className="text-xs text-text-secondary leading-relaxed">
              {activeAqi?.health_risk || 'Air quality explanation unavailable.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted pt-1 border-t border-border-subtle">
            <span>
              Main driver:{' '}
              <strong className="text-text-primary">{activeAqi?.dominant_pollutant}</strong>
            </span>
            <button
              type="button"
              onClick={() => void explainMetricWithVoice('aqi', 'Air Quality Index')}
              className="inline-flex items-center gap-1 text-sky-300 hover:text-cyan-200 font-medium"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Explain this using voice
            </button>
            <span>
              Updated:{' '}
              {aqData?.last_updated
                ? new Date(aqData.last_updated).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Just now'}
            </span>
          </div>
        </Card>

        {/* F. Pollution Map */}
        <Card className="lg:col-span-7 space-y-3 overflow-visible">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">{t('mapHeading')}</h2>
              <p className="text-xs text-text-secondary">
                Solid square = Open-Meteo regional model · Dashed square = illustrative simulated zone (not a physical street sensor)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={mapFilter}
                onChange={(e) => setMapFilter(e.target.value)}
                placeholder="Filter map points..."
                aria-label="Filter pollution map locations"
                className="rounded-xl bg-bg-secondary border border-border-subtle px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted w-44"
              />
              <InfoButton metricKey="map_filter" />
            </div>
          </div>

          <LeafletMap
            center={{ latitude: selectedCity.latitude, longitude: selectedCity.longitude }}
            markers={filteredHotspots}
            heightClass="h-64 sm:h-72"
          />
        </Card>
      </div>

      {/* ROW 2: B. Environmental Data Cards */}
      <section aria-labelledby="env-data-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="env-data-heading" className="text-base font-bold text-text-primary">
              {t('envDataHeading')}
            </h2>
            <p className="text-xs text-text-secondary">
              {simpleView
                ? 'Simple View shows the four everyday essentials. Switch to Detailed View in the top bar for all gases.'
                : 'Every card explains what each pollutant or weather reading means in plain English.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleEnvCards.map((card) => (
            <Card key={card.key} tilt hover className="flex flex-col justify-between space-y-3 overflow-visible">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">{card.name}</h3>
                  <p className="text-xs text-text-secondary mt-0.5">{card.plain}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void explainMetricWithVoice(card.key, card.name)}
                    aria-label={`Explain ${card.name} using voice`}
                    title="Explain this using voice"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-300 hover:border-cyan-300 hover:text-white transition-colors"
                  >
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <InfoButton metricKey={card.key} />
                </div>
              </div>

              <div className="flex items-end justify-between gap-2 pt-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-bold text-text-primary">
                    {card.value !== null && card.value !== undefined ? card.value : 'N/A'}
                  </span>
                  <span className="text-xs text-text-muted">{card.unit}</span>
                </div>

                {card.status && <StatusLabel category={card.status} />}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* ROW 3: C. Trend (5 cols) | D. Weather (4 cols) | E. Health Guidance (3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* C. Air Quality Trend */}
        <Card className="lg:col-span-5 flex flex-col justify-between space-y-3">
          <div>
            <h2 className="text-base font-bold text-text-primary">{t('trendHeading')}</h2>
            <p className="text-xs text-text-secondary">
              Solid line = past 24 hours · Dashed line = next 12 hours ({aqiStandard} scale)
            </p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pastTrendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="forestTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#26A69A" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#26A69A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.09)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#8A97AA', fontSize: 10 }} minTickGap={28} />
                <YAxis tick={{ fill: '#8A97AA', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(17, 22, 31, 0.94)',
                    borderColor: 'rgba(255, 255, 255, 0.18)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F5F7FA',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pastAqi"
                  name="Past 24h AQI"
                  stroke="#A3D977"
                  strokeWidth={2.2}
                  fill="url(#forestTrendFill)"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="nextAqi"
                  name="Upcoming AQI"
                  stroke="#F4C95D"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="rounded-xl bg-bg-secondary border border-border-subtle p-3 text-xs text-text-secondary leading-relaxed">
            {trendExplanation}
          </p>
        </Card>

        {/* D. Today's Weather */}
        <Card tilt className="lg:col-span-4 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudSun className="h-4 w-4 text-healthy" aria-hidden="true" />
              <h2 className="text-base font-bold text-text-primary">{t('weatherHeading')}</h2>
            </div>

            <div className="inline-flex rounded-xl border border-border-subtle bg-bg-secondary p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setWeatherTab('upcoming')}
                className={`px-2 py-0.5 rounded-lg font-medium ${
                  weatherTab === 'upcoming' ? 'bg-accent text-accent-text' : 'text-text-secondary'
                }`}
              >
                Next 24h
              </button>
              <button
                type="button"
                onClick={() => setWeatherTab('past')}
                className={`px-2 py-0.5 rounded-lg font-medium ${
                  weatherTab === 'past' ? 'bg-accent text-accent-text' : 'text-text-secondary'
                }`}
              >
                Past 24h
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3">
              <span className="text-text-muted flex items-center gap-1">
                <Thermometer className="h-3.5 w-3.5 text-healthy" aria-hidden="true" /> Temperature
              </span>
              <p className="font-mono text-lg font-bold text-text-primary mt-1">
                {formatTemp(weatherData?.current.temperature_c)}
              </p>
            </div>
            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3">
              <span className="text-text-muted flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> Humidity
              </span>
              <p className="font-mono text-lg font-bold text-text-primary mt-1">
                {weatherData?.current.humidity ?? 'N/A'}%
              </p>
            </div>
            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3">
              <span className="text-text-muted flex items-center gap-1">
                <Wind className="h-3.5 w-3.5 text-healthy" aria-hidden="true" /> Wind Speed
              </span>
              <p className="font-mono text-lg font-bold text-text-primary mt-1">
                {weatherData?.current.wind_speed_kmh ?? 'N/A'} km/h
              </p>
            </div>
            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-3">
              <span className="text-text-muted flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-caution" aria-hidden="true" /> Wind &amp; Sky
              </span>
              <p className="font-mono text-sm font-bold text-text-primary mt-1">
                {weatherData?.current.wind_direction_cardinal || 'N/A'} (
                {weatherData?.current.wind_direction_deg ?? '—'}°)
              </p>
              <p className="text-[11px] text-text-secondary truncate">
                {weatherData?.current.weather_summary}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {weatherTimeline.slice(0, 3).map((slot, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border-subtle bg-bg-elevated/60 p-2 text-center text-[11px]"
              >
                <p className="font-mono text-text-muted">{slot.time}</p>
                <p className="font-mono font-semibold text-text-primary mt-0.5">
                  {formatTemp(slot.temp)}
                </p>
                <p className="text-text-secondary">{slot.wind ?? '—'} km/h</p>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-text-secondary leading-relaxed">
            {t('weatherWhyMatters')}
          </p>
        </Card>

        {/* E. Health Guidance */}
        <Card tilt className="lg:col-span-3 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-text-primary">{t('healthHeading')}</h2>
              {aqData && <StatusLabel category={aqData.cpcb_aqi.category} />}
            </div>

            <div className="space-y-2.5">
              {(aqData?.health_tips || []).map((tip, idx) => {
                const TipIcon = tipIcons[idx % tipIcons.length];
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-bg-secondary p-3"
                  >
                    <TipIcon className="h-4 w-4 text-healthy shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-text-secondary leading-relaxed">{tip}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-3 text-[11px] text-text-primary flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-caution shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t('healthDisclaimer')}</span>
          </div>
        </Card>
      </div>

      {/* ROW 4: G. Forecast Heatmap (5 cols) + H. City Watchlist (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-text-primary">{t('heatmapHeading')}</h2>
            <p className="text-xs text-text-secondary">
              Hours and days at a glance (Indian CPCB AQI scale)
            </p>
          </div>
          <ForecastHeatmap hourly={aqData?.hourly || []} />
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">{t('watchlistHeading')}</h2>
              <p className="text-xs text-text-secondary">
                Compare air quality and weather across your saved cities
              </p>
            </div>

            {!isCitySaved && (
              <Button size="sm" variant="primary" onClick={() => addSavedLocation(selectedCity)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add {selectedCity.name}
              </Button>
            )}
          </div>

          {watchlistRows.length === 0 ? (
            <p className="text-xs text-text-muted py-6">
              No cities saved yet. Search for a city in the top bar and add it here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle text-text-muted">
                    <th className="py-2 pr-3 font-medium">City</th>
                    <th className="py-2 pr-3 font-medium">CPCB AQI</th>
                    <th className="py-2 pr-3 font-medium">Condition</th>
                    <th className="py-2 pr-3 font-medium">Temperature</th>
                    <th className="py-2 pr-3 font-medium">Wind</th>
                    <th className="py-2 text-right font-medium">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/50">
                  {watchlistRows.map((row) => (
                    <tr key={row.id} className="hover:bg-bg-elevated/40">
                      <td className="py-3 pr-3 font-semibold text-text-primary">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCity({
                              name: row.city_name,
                              latitude: row.latitude,
                              longitude: row.longitude,
                            })
                          }
                          className="hover:text-healthy text-left"
                        >
                          {row.city_name}
                        </button>
                      </td>
                      <td className="py-3 pr-3 font-mono font-bold text-text-primary">
                        {row.cpcb_aqi}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusLabel category={row.category} />
                      </td>
                      <td className="py-3 pr-3 font-mono">{formatTemp(row.temperature_c)}</td>
                      <td className="py-3 pr-3 font-mono">
                        {row.wind_speed_kmh !== null ? `${row.wind_speed_kmh} km/h` : 'N/A'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeSavedLocation(row.id)}
                          className="rounded-lg p-1.5 text-text-muted hover:text-serious"
                          aria-label={`Remove ${row.city_name} from watchlist`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
