import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HelpCircle, MapPin, Search, ShieldAlert } from 'lucide-react';
import { InfoButton } from '../components/InfoButton';
import { LeafletMap } from '../components/LeafletMap';
import { Badge, Button, Card, ErrorBanner, LoadingSkeleton, StatusLabel } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import { HotspotLocation } from '../types';

export const HotspotsPage: React.FC = () => {
  const { selectedCity, setSelectedCity, profile } = useAuth();
  const t = getTranslator(profile?.language || 'en');

  const [hotspots, setHotspots] = useState<HotspotLocation[]>([]);
  const [cityComparison, setCityComparison] = useState<
    {
      city: string;
      latitude: number;
      longitude: number;
      cpcb_aqi: number;
      category: string;
      pm2_5: number | null;
      temperature_c: number | null;
      wind_speed_kmh: number | null;
      source_type: string;
    }[]
  >([]);
  const [selectedMarker, setSelectedMarker] = useState<HotspotLocation | null>(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHotspots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHotspots(
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.name
      );
      setHotspots(res.hotspots);
      setSelectedMarker(res.hotspots[0] || null);
      setCityComparison(res.city_comparison);
      setDisclaimer(res.disclaimer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pollution hotspots');
    } finally {
      setLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude, selectedCity.name]);

  useEffect(() => {
    loadHotspots();
  }, [loadHotspots]);

  const filteredHotspots = hotspots.filter((h) =>
    h.name.toLowerCase().includes(filterText.toLowerCase())
  );

  if (loading && hotspots.length === 0) {
    return <LoadingSkeleton className="h-96" />;
  }

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadHotspots} />}

      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('hotspotsHeading')}</h1>
        <p className="text-sm text-text-secondary mt-1">
          Explore pollution levels across {selectedCity.name} and compare neighbouring Indian cities.
        </p>
      </div>

      {/* Plain-language explanation of why places differ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-bg-secondary space-y-1.5">
          <p className="text-xs font-semibold text-healthy flex items-center gap-1.5">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            Why can pollution differ from one place to another?
          </p>
          <p className="text-xs text-text-secondary leading-relaxed">
            Busy highways, bus junctions, and industrial edges often trap more exhaust and road dust
            than parks or green residential neighbourhoods, especially when wind is calm.
          </p>
        </Card>

        <div className="rounded-2xl border border-[#F4C95D]/40 bg-[#F4C95D]/10 p-4 text-xs text-text-primary flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-caution shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {disclaimer ||
              'City grid values come from Open-Meteo atmospheric models. Sub-city corridor points are illustrative simulated scenarios — BreatheIQ never fabricates physical ground monitoring stations.'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Interactive Pollution Map — {selectedCity.name}
              </h2>
              <p className="text-xs text-text-secondary">
                Click any square marker on the map or list to inspect pollutant numbers
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="accent">Solid = Modelled Grid</Badge>
              <Badge variant="moderate">Dashed = Simulated Scenario</Badge>
            </div>
          </div>

          <LeafletMap
            center={{ latitude: selectedCity.latitude, longitude: selectedCity.longitude }}
            markers={filteredHotspots}
            heightClass="h-96"
            onSelectMarker={setSelectedMarker}
          />
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between space-y-4 overflow-visible">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter locations..."
                  aria-label="Filter hotspot locations"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-9 pr-3 py-2 text-xs text-text-primary placeholder:text-text-muted"
                />
              </div>
              <InfoButton metricKey="map_filter" />
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {filteredHotspots.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedMarker(h)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors ${
                    selectedMarker?.id === h.id
                      ? 'border-accent bg-accent/15'
                      : 'border-border-subtle bg-bg-secondary hover:bg-bg-elevated'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary truncate">
                      {h.name}
                    </span>
                    <span className="font-mono text-xs font-bold text-healthy shrink-0">
                      {h.cpcb_aqi}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px] text-text-muted">
                    <StatusLabel category={h.category} />
                    <span className="uppercase font-mono text-[10px]">{h.data_type}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {selectedMarker && (
            <div className="rounded-xl border border-border-strong bg-bg-secondary p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
                  Location Details
                </span>
                <Badge variant={selectedMarker.data_type === 'modelled' ? 'accent' : 'moderate'}>
                  {selectedMarker.data_type}
                </Badge>
              </div>
              <p className="text-xs font-medium text-text-primary">{selectedMarker.name}</p>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="rounded-lg bg-bg-card border border-border-subtle p-2">
                  <p className="text-[10px] text-text-muted">PM2.5</p>
                  <p className="font-mono text-xs font-bold">{selectedMarker.pm2_5} µg/m³</p>
                </div>
                <div className="rounded-lg bg-bg-card border border-border-subtle p-2">
                  <p className="text-[10px] text-text-muted">PM10</p>
                  <p className="font-mono text-xs font-bold">{selectedMarker.pm10} µg/m³</p>
                </div>
                <div className="rounded-lg bg-bg-card border border-border-subtle p-2">
                  <p className="text-[10px] text-text-muted">NO₂</p>
                  <p className="font-mono text-xs font-bold">{selectedMarker.no2} µg/m³</p>
                </div>
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed">
                {selectedMarker.description}
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* City-level Pollution Comparison */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            City-to-City Comparison (Indian CPCB AQI)
          </h2>
          <p className="text-xs text-text-secondary">
            Compare Kurnool against regional Indian cities using Open-Meteo modelled estimates
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityComparison} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.09)" />
                <XAxis dataKey="city" tick={{ fill: '#BCC6D6', fontSize: 11 }} />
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
                <Bar dataKey="cpcb_aqi" name="CPCB AQI" fill="#26A69A" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-6 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-text-muted">
                  <th className="py-2 pr-3 font-medium">City</th>
                  <th className="py-2 pr-3 font-medium">CPCB AQI</th>
                  <th className="py-2 pr-3 font-medium">Condition</th>
                  <th className="py-2 pr-3 font-medium">Fine Dust</th>
                  <th className="py-2 pr-3 font-medium">Source</th>
                  <th className="py-2 text-right font-medium">Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/50">
                {cityComparison.map((c) => (
                  <tr key={c.city}>
                    <td className="py-2.5 pr-3 font-semibold text-text-primary">{c.city}</td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-healthy">{c.cpcb_aqi}</td>
                    <td className="py-2.5 pr-3">
                      <StatusLabel category={c.category} />
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{c.pm2_5 ?? 'N/A'} µg/m³</td>
                    <td className="py-2.5 pr-3 text-text-muted">{c.source_type}</td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setSelectedCity({
                            name: c.city,
                            latitude: c.latitude,
                            longitude: c.longitude,
                          })
                        }
                      >
                        Select
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
};
