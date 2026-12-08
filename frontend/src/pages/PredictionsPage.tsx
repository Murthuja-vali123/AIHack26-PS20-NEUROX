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
import { Cpu, RefreshCw, ShieldAlert, TrendingUp, Volume2, Wind } from 'lucide-react';
import { InfoButton } from '../components/InfoButton';
import { Badge, Button, Card, ErrorBanner, LoadingSkeleton, StatusLabel } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVoiceAssistant } from '../contexts/VoiceAssistantContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import { ForecastResponse } from '../types';

export const PredictionsPage: React.FC = () => {
  const { selectedCity, profile, simpleView } = useAuth();
  const { setIsOpen, sendMessage } = useVoiceAssistant();
  const t = getTranslator(profile?.language || 'en');

  const [horizon, setHorizon] = useState<24 | 48 | 72>(24);
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mlOverview, setMlOverview] = useState<Awaited<ReturnType<typeof api.getMlOverview>> | null>(null);
  const [mlExplain, setMlExplain] = useState<Awaited<ReturnType<typeof api.getMlExplain>> | null>(null);
  const [mlCity, setMlCity] = useState<string>(selectedCity.name);
  const [mlLoading, setMlLoading] = useState(false);

  const mlDay = horizon === 24 ? 1 : horizon === 48 ? 2 : 3;

  useEffect(() => {
    setMlCity(selectedCity.name);
  }, [selectedCity.name]);

  useEffect(() => {
    let active = true;
    api
      .getMlOverview()
      .then((res) => {
        if (active) setMlOverview(res);
      })
      .catch(() => {
        // Non-blocking optional ML overview
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setMlLoading(true);
    api
      .getMlExplain(mlCity, selectedCity.latitude, selectedCity.longitude, mlDay)
      .then((res) => {
        if (active) setMlExplain(res);
      })
      .catch(() => {
        if (active) setMlExplain(null);
      })
      .finally(() => {
        if (active) setMlLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mlCity, selectedCity.latitude, selectedCity.longitude, mlDay]);

  const loadForecast = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getForecast(
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.name,
        horizon
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load forecast');
    } finally {
      setLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude, selectedCity.name, horizon]);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  const tempUnit = profile?.temperature_unit || 'C';
  const formatTemp = (c: number | null) => {
    if (c === null) return 'N/A';
    return tempUnit === 'F' ? `${((c * 9) / 5 + 32).toFixed(1)} °F` : `${c.toFixed(1)} °C`;
  };

  // Compute an honest plain-language outlook strictly from the predicted points
  const plainOutlook = useMemo(() => {
    if (!data || data.points.length < 4) return 'Loading forecast summary...';
    const pts = data.points;
    const first = pts[0].cpcb_aqi;
    const last = pts[pts.length - 1].cpcb_aqi;
    const eveningPts = pts.filter((p) => {
      const hr = new Date(p.time).getHours();
      return hr >= 18 && hr <= 22;
    });
    const avgEvening =
      eveningPts.length > 0
        ? eveningPts.reduce((acc, p) => acc + p.cpcb_aqi, 0) / eveningPts.length
        : last;

    if (avgEvening - first > 12) {
      return `Air quality is expected to become worse in the evening (forecasted average around AQI ${Math.round(avgEvening)} compared to ${first} at the start).`;
    }
    if (last - first < -12) {
      return `Air quality may gradually improve over the next ${horizon} hours (moving from AQI ${first} toward ${last}).`;
    }
    if (last - first > 12) {
      return `Air quality may get worse over the next ${horizon} hours (moving from AQI ${first} toward ${last}).`;
    }
    return `Air quality is expected to stay fairly steady over the next ${horizon} hours (around AQI ${Math.round((first + last) / 2)}).`;
  }, [data, horizon]);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <LoadingSkeleton className="h-32" />
        <LoadingSkeleton className="h-80" />
      </div>
    );
  }

  const chartPoints =
    data?.points.map((pt) => ({
      timeLabel: new Date(pt.time).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
      }),
      pm25: pt.predicted_pm25,
      pm10: pt.predicted_pm10,
      baseline: pt.baseline_pm25,
      upper: pt.upper_bound_pm25,
    })) || [];

  const categoryChanges =
    data?.points.filter(
      (pt, i, arr) => i === 0 || pt.category !== arr[i - 1].category
    ) || [];

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadForecast} />}

      {/* Plain-Language Heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('predictionsHeading')}</h1>
          <p className="text-sm text-text-secondary mt-0.5">
            Forecast for <strong>{selectedCity.name}</strong> — clearly labelled as a machine-learning demonstration prototype.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border-subtle bg-bg-card p-0.5 text-xs">
            {([24, 48, 72] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-3 py-1.5 rounded-lg font-medium ${
                  horizon === h ? 'bg-accent text-accent-text font-semibold' : 'text-text-secondary'
                }`}
              >
                {`${h}-Hour`}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={loadForecast} aria-label="Refresh forecast">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Plain-English Summary Card */}
      <Card className="border-accent/40 bg-bg-secondary space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="moderate">Demonstration Prototype</Badge>
            <InfoButton metricKey="prediction" label="How predictions work" align="left" />
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                void sendMessage(`What might the air look like tomorrow in ${selectedCity.name}?`);
              }}
              className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-cyan-200 font-medium"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Explain using voice
            </button>
          </div>
          <span className="text-xs text-text-muted">City: {selectedCity.name}</span>
        </div>
        <p className="text-sm font-medium text-text-primary leading-relaxed pt-1">{plainOutlook}</p>
        {data && (
          <p className="text-xs text-text-secondary flex items-center gap-2">
            <Wind className="h-4 w-4 text-healthy shrink-0" aria-hidden="true" />
            <span>{data.weather_influence_summary}</span>
          </p>
        )}
      </Card>

      {/* Hourly Prediction Graph */}
      <Card className="space-y-4 overflow-visible">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-healthy" aria-hidden="true" />
            <h2 className="text-base font-bold text-text-primary">
              {horizon}-Hour Fine Dust (PM2.5) Outlook
            </h2>
            <InfoButton metricKey="pm2_5" />
          </div>
          <span className="text-xs text-text-muted">
            Green line = predicted fine dust · Shaded area = uncertainty range
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartPoints} margin={{ top: 10, right: 14, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.09)" />
              <XAxis dataKey="timeLabel" tick={{ fill: '#8A97AA', fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fill: '#8A97AA', fontSize: 11 }} unit=" µg" />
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
                dataKey="upper"
                name="Upper uncertainty range (µg/m³)"
                stroke="none"
                fill="#A3D977"
                fillOpacity={0.18}
              />
              <Line
                type="monotone"
                dataKey="pm25"
                name="Predicted PM2.5 (µg/m³)"
                stroke="#A3D977"
                strokeWidth={2.5}
                dot={false}
              />
              {!simpleView && (
                <>
                  <Line
                    type="monotone"
                    dataKey="pm10"
                    name="Predicted PM10 (µg/m³)"
                    stroke="#26A69A"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="baseline"
                    name="Simple Baseline PM2.5"
                    stroke="#F4C95D"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    dot={false}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Category transitions */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-medium text-text-secondary">Expected air-quality shifts:</span>
          {categoryChanges.map((c, idx) => (
            <div key={idx} className="inline-flex items-center gap-1.5 text-xs">
              <span className="font-mono text-text-muted">+{c.hour_offset}h:</span>
              <StatusLabel category={c.category} />
            </div>
          ))}
        </div>
      </Card>

      {/* Model Accuracy & Baseline Comparison (Detailed View or Expandable) */}
      {data && !simpleView && (
        <Card className="space-y-4 overflow-visible">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-healthy" aria-hidden="true" />
              <h2 className="text-base font-bold text-text-primary">
                How Accurate Is the Prediction Model?
              </h2>
              <InfoButton metricKey="model_accuracy" />
            </div>
            <span className="font-mono text-xs text-text-muted">
              Trained on {data.metrics.train_samples} hrs · Tested on {data.metrics.test_samples} unseen hrs
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                  MAE (Average Mistake)
                  <InfoButton metricKey="mae" />
                </span>
                <span className="font-mono text-sm font-bold text-healthy">
                  {data.metrics.model_mae} µg/m³
                </span>
              </div>
              <p className="text-xs text-text-secondary">
                On average, how far are the predictions from the actual values? (Baseline:{' '}
                {data.metrics.baseline_mae} µg/m³)
              </p>
            </div>

            <div className="rounded-xl bg-bg-secondary border border-border-subtle p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                  RMSE (Larger-Error Score)
                  <InfoButton metricKey="rmse" />
                </span>
                <span className="font-mono text-sm font-bold text-healthy">
                  {data.metrics.model_rmse} µg/m³
                </span>
              </div>
              <p className="text-xs text-text-secondary">
                A measure of prediction error that gives more weight to larger mistakes. (Baseline:{' '}
                {data.metrics.baseline_rmse} µg/m³)
              </p>
            </div>
          </div>

          <p className="text-xs text-text-muted leading-relaxed">
            <strong>Dataset:</strong> {data.metrics.dataset_label}. {data.metrics.notes}
          </p>
        </Card>
      )}

      {/* LightGBM Multi-Day Forecast & Key Drivers (SHAP) */}
      {mlOverview?.ready && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-primary">
                  LightGBM Multi-Day AQI Forecast &amp; Key Drivers (SHAP)
                </h2>
                <Badge variant="accent">+{mlDay * 24}h Model</Badge>
              </div>
              <p className="text-xs text-text-secondary mt-1">
                TreeSHAP feature contributions from trained LightGBM models ({mlExplain?.source_mode || 'Loading...'}).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[selectedCity.name, ...mlOverview.trained_cities.filter((c) => c !== selectedCity.name)].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setMlCity(c)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                    mlCity === c
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-bg-secondary border-border-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {mlLoading && !mlExplain ? (
            <LoadingSkeleton className="h-32 w-full" />
          ) : mlExplain ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 rounded-xl bg-bg-secondary border border-border-subtle p-4 space-y-2">
                <span className="text-xs text-text-muted uppercase tracking-wider">
                  {mlExplain.city} · +{mlExplain.horizon_hours}h Forecast
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold font-mono text-text-primary">
                    {mlExplain.forecast_aqi}
                  </span>
                  <span className="text-xs text-text-secondary">
                    predicted AQI (baseline avg: {mlExplain.average_aqi})
                  </span>
                </div>
                <p className="text-xs text-text-muted">
                  Reference date: {mlExplain.date}.{' '}
                  {mlExplain.is_trained_city
                    ? 'Evaluated directly on CPCB station archive features.'
                    : 'Seeded from live regional Open-Meteo conditions.'}
                </p>
              </div>

              <div className="lg:col-span-8 space-y-2">
                <span className="text-xs font-semibold text-text-primary">
                  Top Factors Driving This Forecast (SHAP Impact on AQI)
                </span>
                <div className="space-y-2">
                  {mlExplain.top_factors.map((f) => {
                    const maxImpact = Math.max(
                      ...mlExplain.top_factors.map((item) => Math.abs(item.impact)),
                      1
                    );
                    const widthPct = Math.min(100, Math.round((Math.abs(f.impact) / maxImpact) * 100));
                    const raises = f.impact >= 0;
                    return (
                      <div key={f.feature} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-text-primary font-medium">
                            {f.label}{' '}
                            <span className="text-text-muted font-mono">({f.value})</span>
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              raises ? 'text-amber-300' : 'text-healthy'
                            }`}
                          >
                            {raises ? '+' : ''}
                            {f.impact} AQI ({f.direction})
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-bg-secondary overflow-hidden">
                          <div
                            className={`h-full rounded-full ${raises ? 'bg-amber-400' : 'bg-healthy'}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {/* LightGBM vs Persistence Benchmark Table */}
          {mlOverview.benchmark_results.length > 0 && (
            <div className="pt-2 border-t border-border-subtle/60 space-y-2">
              <h3 className="text-xs font-semibold text-text-primary uppercase tracking-wider">
                Held-Out Evaluation: LightGBM vs. Persistence Baseline (models/results.csv)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-muted">
                      <th className="py-1.5 pr-3 font-medium">Horizon</th>
                      <th className="py-1.5 pr-3 font-medium">Model</th>
                      <th className="py-1.5 pr-3 font-medium">RMSE (AQI)</th>
                      <th className="py-1.5 pr-3 font-medium">MAE (AQI)</th>
                      <th className="py-1.5 font-medium">Category Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle/50">
                    {mlOverview.benchmark_results.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-3 font-mono text-text-secondary">{row.horizon}</td>
                        <td
                          className={`py-1.5 pr-3 font-semibold ${
                            row.model === 'LightGBM' ? 'text-sky-300' : 'text-text-muted'
                          }`}
                        >
                          {row.model}
                        </td>
                        <td className="py-1.5 pr-3 font-mono">{row.rmse}</td>
                        <td className="py-1.5 pr-3 font-mono">{row.mae}</td>
                        <td className="py-1.5 font-mono">{(row.category_acc * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Hourly Breakdown Table */}
      <Card className="space-y-3">
        <h2 className="text-base font-bold text-text-primary">Hour-by-Hour Outlook</h2>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-bg-card border-b border-border-subtle text-text-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Fine Dust (PM2.5)</th>
                <th className="py-2 pr-3 font-medium">Likely Range</th>
                <th className="py-2 pr-3 font-medium">CPCB AQI</th>
                <th className="py-2 pr-3 font-medium">Condition</th>
                <th className="py-2 pr-3 font-medium">Temp</th>
                <th className="py-2 font-medium">Wind</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/50">
              {data?.points.map((pt) => (
                <tr key={pt.hour_offset} className="hover:bg-bg-elevated/40">
                  <td className="py-2.5 pr-3 text-text-secondary">
                    {new Date(pt.time).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-text-primary">
                    {pt.predicted_pm25} µg/m³
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-text-muted">
                    {pt.lower_bound_pm25}–{pt.upper_bound_pm25}
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{pt.cpcb_aqi}</td>
                  <td className="py-2.5 pr-3">
                    <StatusLabel category={pt.category} />
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{formatTemp(pt.temperature_c)}</td>
                  <td className="py-2.5 font-mono">{pt.wind_speed_kmh} km/h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="rounded-2xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-3.5 text-xs text-text-primary flex items-start gap-2">
        <ShieldAlert className="h-4 w-4 text-caution shrink-0 mt-0.5" aria-hidden="true" />
        <span>{data?.disclaimer}</span>
      </div>
    </div>
  );
};
