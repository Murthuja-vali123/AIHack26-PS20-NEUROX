import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, Play, ShieldAlert, Sliders, Trash2, Volume2 } from 'lucide-react';
import { InfoButton } from '../components/InfoButton';
import { Badge, Button, Card, ErrorBanner } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVoiceAssistant } from '../contexts/VoiceAssistantContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import { VehicleInput, WhatIfScenarioResult } from '../types';

const DEFAULT_SEGMENT_FLEET: VehicleInput[] = [
  { category: 'two_wheeler', label: 'Two-wheelers', count: 50, distance_km: 6, fuel_type: 'Petrol', emission_factor_g_per_km: 38 },
  { category: 'car', label: 'Cars', count: 30, distance_km: 8, fuel_type: 'Petrol', emission_factor_g_per_km: 152 },
  { category: 'auto_rickshaw', label: 'Auto-rickshaws', count: 15, distance_km: 10, fuel_type: 'CNG', emission_factor_g_per_km: 78 },
  { category: 'bus', label: 'Buses', count: 5, distance_km: 12, fuel_type: 'Diesel', emission_factor_g_per_km: 740 },
];

export const WhatIfPage: React.FC = () => {
  const { selectedCity, saveSimulation, simulations, profile } = useAuth();
  const { setWhatIfContext, sendMessage, setIsOpen } = useVoiceAssistant();
  const t = getTranslator(profile?.language || 'en');

  const [scenarioName, setScenarioName] = useState('20% Peak-Hour Traffic Reduction');
  const [reductionPct, setReductionPct] = useState(20);
  const [vehicles, setVehicles] = useState<VehicleInput[]>(DEFAULT_SEGMENT_FLEET);
  const [result, setResult] = useState<WhatIfScenarioResult | null>(null);
  const [comparedScenarios, setComparedScenarios] = useState<WhatIfScenarioResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSimulation = async (name = scenarioName, fleet = vehicles, pct = reductionPct) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.simulateWhatIf({
        scenario_name: name,
        vehicles: fleet,
        traffic_reduction_percent: pct,
      });
      setResult(res);
      setWhatIfContext(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSimulation();
  }, []);

  const totalVehicles = vehicles.reduce((acc, v) => acc + v.count, 0);

  const handleScaleTotalVehicles = (newTotal: number) => {
    if (totalVehicles <= 0) return;
    const ratio = newTotal / totalVehicles;
    setVehicles((prev) =>
      prev.map((v) => ({ ...v, count: Math.max(0, Math.round(v.count * ratio)) }))
    );
  };

  const handlePinComparison = () => {
    if (!result) return;
    setComparedScenarios((prev) =>
      [result, ...prev.filter((s) => s.scenario_name !== result.scenario_name)].slice(0, 4)
    );
  };

  const handleSaveToAccount = async () => {
    if (!result) return;
    setSaving(true);
    await saveSimulation({
      scenario_name: result.scenario_name,
      city_name: selectedCity.name,
      baseline_emissions_kg: result.baseline_emissions_kg,
      scenario_emissions_kg: result.scenario_emissions_kg,
      reduction_percent: result.percentage_reduction,
      payload: { vehicles, traffic_reduction_percent: reductionPct },
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} />}

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('whatIfHeading')}</h1>
        <p className="text-sm text-text-secondary mt-1">{t('whatIfSubtitle')}</p>
      </div>

      {/* Policy Disclaimer Banner */}
      <div className="rounded-2xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-4 text-xs text-text-primary flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-caution shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-semibold">Emissions estimate vs. real-world air quality: </span>
          This simulator shows how estimated <strong>vehicle tailpipe emissions</strong> (kg CO₂-eq)
          change under different traffic policies. It does not directly convert emissions cuts into
          an AQI drop because real air quality also depends on wind, weather, and regional sources.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls */}
        <Card className="lg:col-span-5 space-y-5 overflow-visible">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-healthy" aria-hidden="true" />
              <h2 className="text-base font-bold text-text-primary">Try a Policy Change</h2>
            </div>
            <Badge variant="accent">{totalVehicles} vehicles</Badge>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="scenario-name" className="block text-xs font-medium text-text-secondary mb-1">
                Policy Scenario Name
              </label>
              <input
                id="scenario-name"
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="reduction-slider" className="text-text-secondary font-medium">
                  Reduce traffic volume by
                </label>
                <span className="font-mono font-bold text-healthy">{reductionPct}%</span>
              </div>
              <input
                id="reduction-slider"
                type="range"
                min={0}
                max={80}
                step={5}
                value={reductionPct}
                onChange={(e) => setReductionPct(Number(e.target.value))}
                className="w-full accent-[#26A69A]"
              />
              <div className="flex justify-between text-[11px] text-text-muted mt-0.5">
                <span>0% (No change)</span>
                <span>20%</span>
                <span>50%</span>
                <span>80%</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-text-secondary font-medium">Quick Road Volume Preset</span>
                <span className="font-mono text-text-muted">{totalVehicles} vehicles</span>
              </div>
              <div className="flex gap-2">
                {[100, 250, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleScaleTotalVehicles(v)}
                    className="flex-1 rounded-xl border border-border-subtle bg-bg-secondary py-1.5 text-xs font-mono hover:border-accent"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-text-secondary">
                  Vehicle mix, distance &amp; emission factors
                </p>
                <InfoButton metricKey="emission_factor" />
              </div>
              {vehicles.map((v, idx) => (
                <div
                  key={v.category}
                  className="grid grid-cols-12 gap-2 items-center rounded-xl border border-border-subtle bg-bg-secondary p-2 text-[11px]"
                >
                  <span className="col-span-4 font-medium text-text-primary truncate">{v.label}</span>
                  <div className="col-span-3">
                    <label className="block text-[10px] text-text-muted">Count</label>
                    <input
                      type="number"
                      min={0}
                      aria-label={`${v.label} count`}
                      value={v.count}
                      onChange={(e) =>
                        setVehicles((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, count: Math.max(0, Number(e.target.value) || 0) } : row
                          )
                        )
                      }
                      className="w-full rounded-lg bg-bg-card border border-border-subtle px-1.5 py-1 font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] text-text-muted">km</label>
                    <input
                      type="number"
                      min={0}
                      aria-label={`${v.label} distance in km`}
                      value={v.distance_km}
                      onChange={(e) =>
                        setVehicles((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, distance_km: Math.max(0, Number(e.target.value) || 0) }
                              : row
                          )
                        )
                      }
                      className="w-full rounded-lg bg-bg-card border border-border-subtle px-1.5 py-1 font-mono"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[10px] text-text-muted">g/km</label>
                    <input
                      type="number"
                      min={0}
                      aria-label={`${v.label} emission factor`}
                      value={v.emission_factor_g_per_km}
                      onChange={(e) =>
                        setVehicles((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  emission_factor_g_per_km: Math.max(0, Number(e.target.value) || 0),
                                }
                              : row
                          )
                        )
                      }
                      className="w-full rounded-lg bg-bg-card border border-border-subtle px-1.5 py-1 font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button className="flex-1" onClick={() => runSimulation()} disabled={loading}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? 'Simulating...' : 'Run Simulation'}
            </Button>
            <Button variant="secondary" onClick={handlePinComparison} disabled={!result}>
              Compare
            </Button>
            <Button variant="secondary" onClick={handleSaveToAccount} disabled={!result || saving}>
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </Card>

        {/* Results & Comparison Chart */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <Card tilt className="p-4">
                  <p className="text-[11px] text-text-muted">Before (Current)</p>
                  <p className="font-mono text-xl font-bold mt-1">
                    {result.baseline_emissions_kg} <span className="text-xs font-normal">kg</span>
                  </p>
                </Card>
                <Card tilt className="p-4">
                  <p className="text-[11px] text-text-muted">After (Policy)</p>
                  <p className="font-mono text-xl font-bold text-healthy mt-1">
                    {result.scenario_emissions_kg} <span className="text-xs font-normal">kg</span>
                  </p>
                </Card>
                <Card tilt className="p-4">
                  <p className="text-[11px] text-text-muted">Emissions Saved</p>
                  <p className="font-mono text-xl font-bold text-healthy mt-1">
                    -{result.absolute_reduction_kg} <span className="text-xs font-normal">kg</span>
                  </p>
                </Card>
                <Card tilt className="p-4">
                  <p className="text-[11px] text-text-muted">Percentage Change</p>
                  <p className="font-mono text-xl font-bold text-healthy mt-1">
                    -{result.percentage_reduction}%
                  </p>
                </Card>
              </div>

              <Card className="bg-bg-secondary space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-text-primary">What this result means</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(true);
                      void sendMessage('Explain my what-if traffic simulation');
                    }}
                    className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-cyan-200 font-medium"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Explain using voice
                  </button>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Reducing the assumed traffic volume by <strong>{result.traffic_reduction_percent}%</strong>{' '}
                  reduces estimated tailpipe traffic emissions by{' '}
                  <strong>{result.percentage_reduction}%</strong> (saving{' '}
                  <strong>{result.absolute_reduction_kg} kg CO₂-eq</strong>), if trip distances
                  and emission factors remain unchanged.
                </p>
              </Card>

              <Card className="space-y-4">
                <h2 className="text-base font-bold text-text-primary">
                  Before vs. After Emissions by Vehicle Type (kg CO₂-eq)
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.breakdown}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="baseline_kg" name="Before (kg)" fill="#93B3AD" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="scenario_kg" name="After Policy (kg)" fill="#A3D977" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-xl border border-border-subtle bg-bg-secondary p-3.5 space-y-1.5 text-xs">
                  <p className="font-semibold text-text-primary">Assumptions</p>
                  <ul className="list-disc pl-4 space-y-1 text-text-secondary">
                    {result.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                  <p className="text-caution pt-1">{result.scientific_disclaimer}</p>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Multi-scenario Comparison Table */}
      {(comparedScenarios.length > 0 || simulations.length > 0) && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-text-primary">Compare Multiple Scenarios</h2>
            {comparedScenarios.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setComparedScenarios([])}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Pinned
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-text-muted">
                  <th className="py-2 pr-3 font-medium">Scenario</th>
                  <th className="py-2 pr-3 font-medium">Before (kg)</th>
                  <th className="py-2 pr-3 font-medium">After (kg)</th>
                  <th className="py-2 pr-3 font-medium">Reduction (%)</th>
                  <th className="py-2 font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/50">
                {comparedScenarios.map((s, idx) => (
                  <tr key={`pin-${idx}`}>
                    <td className="py-2.5 pr-3 font-semibold text-text-primary">{s.scenario_name}</td>
                    <td className="py-2.5 pr-3 font-mono">{s.baseline_emissions_kg}</td>
                    <td className="py-2.5 pr-3 font-mono text-healthy">{s.scenario_emissions_kg}</td>
                    <td className="py-2.5 pr-3 font-mono text-healthy">-{s.percentage_reduction}%</td>
                    <td className="py-2.5 text-text-muted">Pinned comparison</td>
                  </tr>
                ))}
                {simulations.slice(0, 5).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-semibold text-text-primary">
                      {s.scenario_name} ({s.city_name})
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{s.baseline_emissions_kg}</td>
                    <td className="py-2.5 pr-3 font-mono text-healthy">{s.scenario_emissions_kg}</td>
                    <td className="py-2.5 pr-3 font-mono text-healthy">-{s.reduction_percent}%</td>
                    <td className="py-2.5 text-text-muted">Saved</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
