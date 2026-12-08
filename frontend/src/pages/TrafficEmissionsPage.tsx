import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, Car, Info, RotateCcw, ShieldAlert, Sparkles, Volume2 } from 'lucide-react';
import { InfoButton } from '../components/InfoButton';
import { Badge, Button, Card, ErrorBanner } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVoiceAssistant } from '../contexts/VoiceAssistantContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import { TrafficEmissionsResult, VehicleCategory, VehicleInput } from '../types';

const FUEL_OPTIONS: Record<VehicleCategory, Record<string, number>> = {
  two_wheeler: { Petrol: 38, 'Electric (Tailpipe)': 0 },
  auto_rickshaw: { CNG: 78, LPG: 92, Diesel: 115, 'Electric (Tailpipe)': 0 },
  car: { Petrol: 152, Diesel: 168, CNG: 122, 'Electric (Tailpipe)': 0 },
  bus: { Diesel: 740, CNG: 590, 'Electric (Tailpipe)': 0 },
  truck: { Diesel: 860, 'LNG/CNG': 720 },
};

const EXAMPLE_PRESETS: Record<string, { label: string; vehicles: VehicleInput[] }> = {
  city_junction: {
    label: 'Busy City Junction (Example)',
    vehicles: [
      { category: 'two_wheeler', label: 'Two-wheelers', count: 120, distance_km: 8, fuel_type: 'Petrol', emission_factor_g_per_km: 38 },
      { category: 'auto_rickshaw', label: 'Auto-rickshaws', count: 45, distance_km: 12, fuel_type: 'CNG', emission_factor_g_per_km: 78 },
      { category: 'car', label: 'Cars', count: 60, distance_km: 10, fuel_type: 'Petrol', emission_factor_g_per_km: 152 },
      { category: 'bus', label: 'Buses', count: 10, distance_km: 15, fuel_type: 'Diesel', emission_factor_g_per_km: 740 },
      { category: 'truck', label: 'Trucks', count: 15, distance_km: 20, fuel_type: 'Diesel', emission_factor_g_per_km: 860 },
    ],
  },
  school_morning: {
    label: 'School Morning Drop-off (Example)',
    vehicles: [
      { category: 'two_wheeler', label: 'Two-wheelers', count: 85, distance_km: 4, fuel_type: 'Petrol', emission_factor_g_per_km: 38 },
      { category: 'auto_rickshaw', label: 'Auto-rickshaws', count: 35, distance_km: 5, fuel_type: 'CNG', emission_factor_g_per_km: 78 },
      { category: 'car', label: 'Cars', count: 40, distance_km: 6, fuel_type: 'Petrol', emission_factor_g_per_km: 152 },
      { category: 'bus', label: 'Buses', count: 8, distance_km: 10, fuel_type: 'Diesel', emission_factor_g_per_km: 740 },
      { category: 'truck', label: 'Trucks', count: 0, distance_km: 0, fuel_type: 'Diesel', emission_factor_g_per_km: 860 },
    ],
  },
  ev_transition: {
    label: 'Electric Two-Wheelers & Buses (Example)',
    vehicles: [
      { category: 'two_wheeler', label: 'Two-wheelers', count: 120, distance_km: 8, fuel_type: 'Electric (Tailpipe)', emission_factor_g_per_km: 0 },
      { category: 'auto_rickshaw', label: 'Auto-rickshaws', count: 45, distance_km: 12, fuel_type: 'Electric (Tailpipe)', emission_factor_g_per_km: 0 },
      { category: 'car', label: 'Cars', count: 60, distance_km: 10, fuel_type: 'CNG', emission_factor_g_per_km: 122 },
      { category: 'bus', label: 'Buses', count: 10, distance_km: 15, fuel_type: 'Electric (Tailpipe)', emission_factor_g_per_km: 0 },
      { category: 'truck', label: 'Trucks', count: 15, distance_km: 20, fuel_type: 'Diesel', emission_factor_g_per_km: 860 },
    ],
  },
};

const BAR_COLORS = ['#A3D977', '#26A69A', '#F4C95D', '#E98248', '#D95757'];

export const TrafficEmissionsPage: React.FC = () => {
  const { profile } = useAuth();
  const { setTrafficContext, sendMessage, setIsOpen } = useVoiceAssistant();
  const t = getTranslator(profile?.language || 'en');

  const [vehicles, setVehicles] = useState<VehicleInput[]>(EXAMPLE_PRESETS.city_junction.vehicles);
  const [result, setResult] = useState<TrafficEmissionsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCalculation = async (items: VehicleInput[]) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.calculateTrafficEmissions(items);
      setResult(res);
      setTrafficContext(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCalculation(EXAMPLE_PRESETS.city_junction.vehicles);
  }, []);

  const updateRow = (idx: number, patch: Partial<VehicleInput>) => {
    setVehicles((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleFuelChange = (idx: number, fuel: string) => {
    const category = vehicles[idx].category;
    const defaultFactor = FUEL_OPTIONS[category][fuel] ?? vehicles[idx].emission_factor_g_per_km;
    updateRow(idx, { fuel_type: fuel, emission_factor_g_per_km: defaultFactor });
  };

  const loadPreset = (key: string) => {
    const preset = EXAMPLE_PRESETS[key];
    if (!preset) return;
    setVehicles(preset.vehicles);
    runCalculation(preset.vehicles);
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} />}

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('trafficHeading')}</h1>
        <p className="text-sm text-text-secondary mt-1 max-w-3xl">
          This tool helps anyone estimate how much tailpipe exhaust a group of vehicles releases on
          a road. Simply pick a preset example or adjust the vehicle counts and trip distances below.
        </p>
      </div>

      {/* Formula + Example Mode Presets */}
      <Card className="bg-bg-secondary space-y-3 overflow-visible">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-text-primary">
            <Badge variant="accent">Simple Formula</Badge>
            <span>
              Total emissions = <strong>Vehicles × Distance (km) × Emission factor</strong>
            </span>
            <InfoButton metricKey="emission_factor" label="What is an emission factor?" />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadPreset('city_junction')}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Example
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-medium text-text-secondary flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
            Try an example scenario:
          </span>
          {Object.entries(EXAMPLE_PRESETS).map(([key, p]) => (
            <Button key={key} variant="secondary" size="sm" onClick={() => loadPreset(key)}>
              {p.label}
            </Button>
          ))}
        </div>
      </Card>

      {/* Inputs Table */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-healthy" aria-hidden="true" />
            <h2 className="text-base font-bold text-text-primary">Enter or Adjust Vehicles</h2>
          </div>
          <Button onClick={() => runCalculation(vehicles)} disabled={loading}>
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Calculating...' : 'Calculate Emissions'}
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-subtle text-text-muted">
                <th className="py-2.5 pr-3 font-medium">Vehicle Type</th>
                <th className="py-2.5 pr-3 font-medium">Fuel Type</th>
                <th className="py-2.5 pr-3 font-medium">Number of Vehicles</th>
                <th className="py-2.5 pr-3 font-medium">Avg. Distance (km)</th>
                <th className="py-2.5 font-medium flex items-center gap-1">
                  <span>Illustrative Factor (g/km)</span>
                  <InfoButton metricKey="emission_factor" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {vehicles.map((row, idx) => (
                <tr key={row.category}>
                  <td className="py-3 pr-3 font-semibold text-text-primary">{row.label}</td>
                  <td className="py-3 pr-3">
                    <select
                      aria-label={`${row.label} fuel type`}
                      value={row.fuel_type}
                      onChange={(e) => handleFuelChange(idx, e.target.value)}
                      className="rounded-xl bg-bg-secondary border border-border-subtle px-2.5 py-1.5 text-xs text-text-primary"
                    >
                      {Object.keys(FUEL_OPTIONS[row.category]).map((fuel) => (
                        <option key={fuel} value={fuel}>
                          {fuel}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-3">
                    <input
                      type="number"
                      min={0}
                      aria-label={`Number of ${row.label}`}
                      value={row.count}
                      onChange={(e) =>
                        updateRow(idx, { count: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-24 rounded-xl bg-bg-secondary border border-border-subtle px-2.5 py-1.5 font-mono text-xs text-text-primary"
                    />
                  </td>
                  <td className="py-3 pr-3">
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      aria-label={`Distance for ${row.label} in km`}
                      value={row.distance_km}
                      onChange={(e) =>
                        updateRow(idx, { distance_km: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-24 rounded-xl bg-bg-secondary border border-border-subtle px-2.5 py-1.5 font-mono text-xs text-text-primary"
                    />
                  </td>
                  <td className="py-3">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={`Emission factor for ${row.label}`}
                      value={row.emission_factor_g_per_km}
                      onChange={(e) =>
                        updateRow(idx, {
                          emission_factor_g_per_km: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-28 rounded-xl bg-bg-secondary border border-border-subtle px-2.5 py-1.5 font-mono text-xs text-text-primary"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Results Row */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs uppercase tracking-wider text-text-muted">
                Total Estimated Tailpipe Emissions
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(true);
                  void sendMessage('Explain my current traffic emissions result');
                }}
                className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-cyan-200 font-medium"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Explain using voice
              </button>
            </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold text-healthy">
                  {result.total_emissions_kg.toLocaleString()}
                </span>
                <span className="text-sm text-text-secondary">kg CO₂-eq</span>
              </div>
              <p className="font-mono text-xs text-text-muted mt-1">
                Unit: {result.unit} ({result.total_emissions_g.toLocaleString()} g)
              </p>
            </div>

            <div className="space-y-2">
              {result.breakdown.map((b) => (
                <div
                  key={b.category}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-text-primary">{b.label}</span>
                    <span className="text-text-muted ml-2">({b.fuel_type})</span>
                  </div>
                  <div className="font-mono">
                    <span className="font-semibold text-text-primary">{b.emissions_kg} kg</span>
                    <span className="text-text-muted ml-2">({b.share_percent}%)</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-3 text-xs text-text-primary flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-caution shrink-0 mt-0.5" aria-hidden="true" />
              <span>{result.scientific_note}</span>
            </div>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <h2 className="text-base font-bold text-text-primary">
              Which Vehicles Contribute the Most? (kg CO₂-eq)
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={result.breakdown}
                  margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.09)" />
                  <XAxis dataKey="label" tick={{ fill: '#BCC6D6', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#8A97AA', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(17, 22, 31, 0.94)',
                      borderColor: 'rgba(255, 255, 255, 0.18)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F5F7F6',
                    }}
                  />
                  <Bar dataKey="emissions_kg" name="Estimated Emissions (kg)" radius={[8, 8, 0, 0]}>
                    {result.breakdown.map((_, idx) => (
                      <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-secondary p-3.5 space-y-1.5">
              <p className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
                Assumptions Used (Illustrative)
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-text-secondary">
                {result.assumptions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
