import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Image as ImageIcon } from 'lucide-react';
import { Badge, Button, Card, ErrorBanner, LoadingSkeleton } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { AirQualityResponse, ForecastResponse } from '../types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ReportsPage: React.FC = () => {
  const { selectedCity, simulations, downloadedReports, logReportDownload } = useAuth();
  const [aq, setAq] = useState<AirQualityResponse | null>(null);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chartWrapperRef = useRef<HTMLDivElement>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aqRes, fcRes] = await Promise.all([
        api.getAirQuality(selectedCity.latitude, selectedCity.longitude, selectedCity.name),
        api.getForecast(selectedCity.latitude, selectedCity.longitude, selectedCity.name, 24),
      ]);
      setAq(aqRes);
      setForecast(fcRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, [selectedCity.latitude, selectedCity.longitude, selectedCity.name]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const buildPayload = () => {
    const latestSim = simulations[0];
    return {
      city: selectedCity.name,
      source: aq?.source || 'Open-Meteo Air Quality & Weather APIs',
      cpcb_summary: aq ? `${aq.cpcb_aqi.value} (${aq.cpcb_aqi.category})` : 'N/A',
      us_summary: aq ? `${aq.us_aqi_summary.value} (${aq.us_aqi_summary.category})` : 'N/A',
      current_metrics: aq
        ? {
            'PM2.5': { value: aq.current.pm2_5 ?? 'N/A', unit: 'ug/m3' },
            PM10: { value: aq.current.pm10 ?? 'N/A', unit: 'ug/m3' },
            'Nitrogen Dioxide (NO2)': { value: aq.current.nitrogen_dioxide ?? 'N/A', unit: 'ug/m3' },
            'Carbon Monoxide (CO)': { value: aq.current.carbon_monoxide ?? 'N/A', unit: 'ug/m3' },
            'Ozone (O3)': { value: aq.current.ozone ?? 'N/A', unit: 'ug/m3' },
            'Sulphur Dioxide (SO2)': { value: aq.current.sulphur_dioxide ?? 'N/A', unit: 'ug/m3' },
          }
        : {},
      forecast_points: forecast?.points || [],
      ml_metrics: forecast?.metrics || null,
      simulation: latestSim
        ? {
            scenario_name: latestSim.scenario_name,
            baseline_emissions_kg: latestSim.baseline_emissions_kg,
            scenario_emissions_kg: latestSim.scenario_emissions_kg,
            absolute_reduction_kg: Number(
              (latestSim.baseline_emissions_kg - latestSim.scenario_emissions_kg).toFixed(3)
            ),
            percentage_reduction: latestSim.reduction_percent,
          }
        : null,
      limitations:
        'Hackathon prototype. Simulated traffic reductions do not equal ambient AQI reductions without dispersion modeling.',
    };
  };

  const handleDownloadPdf = async () => {
    setExporting('PDF');
    try {
      const blob = await api.downloadPdfReport(buildPayload());
      triggerDownload(blob, `BreatheIQ_${selectedCity.name}_Report.pdf`);
      await logReportDownload({
        report_title: `Environmental & Policy Summary — ${selectedCity.name}`,
        city_name: selectedCity.name,
        format: 'PDF',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF export failed');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadCsv = async () => {
    setExporting('CSV');
    try {
      const blob = await api.downloadCsvReport(buildPayload());
      triggerDownload(blob, `BreatheIQ_${selectedCity.name}_Data.csv`);
      await logReportDownload({
        report_title: `Pollutant & Forecast Dataset — ${selectedCity.name}`,
        city_name: selectedCity.name,
        format: 'CSV',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadChartPng = async () => {
    const svgEl = chartWrapperRef.current?.querySelector('svg');
    if (!svgEl) return;
    setExporting('PNG');
    try {
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svgEl);
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 900;
        canvas.height = img.height || 360;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0D1117';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(async (pngBlob) => {
            if (pngBlob) {
              triggerDownload(pngBlob, `BreatheIQ_${selectedCity.name}_Chart.png`);
              await logReportDownload({
                report_title: `24h Forecast Chart — ${selectedCity.name}`,
                city_name: selectedCity.name,
                format: 'PNG',
              });
            }
            setExporting(null);
          });
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch {
      setExporting(null);
    }
  };

  if (loading && !aq) return <LoadingSkeleton className="h-80" />;

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadSummary} />}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card tilt className="space-y-3">
          <div className="flex items-center justify-between">
            <FileText className="h-5 w-5 text-healthy" aria-hidden="true" />
            <Badge variant="accent">Branded PDF</Badge>
          </div>
          <h2 className="text-sm font-semibold text-text-primary">Full Environmental PDF Report</h2>
          <p className="text-xs text-text-secondary">
            Includes BreatheIQ branding, {selectedCity.name} pollutant metrics, ML evaluation
            metrics, simulation assumptions, and scientific limitations.
          </p>
          <Button className="w-full" onClick={handleDownloadPdf} disabled={exporting !== null}>
            <Download className="h-4 w-4" />
            {exporting === 'PDF' ? 'Generating PDF...' : 'Download PDF Report'}
          </Button>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <FileSpreadsheet className="h-5 w-5 text-sky-400" />
            <Badge variant="default">CSV Dataset</Badge>
          </div>
          <h2 className="text-sm font-semibold text-text-primary">Pollutant &amp; Forecast CSV</h2>
          <p className="text-xs text-text-secondary">
            Exports structured pollutant readings, hourly ML forecast series, and latest traffic
            simulation results for spreadsheet analysis.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={handleDownloadCsv}
            disabled={exporting !== null}
          >
            <Download className="h-4 w-4" />
            {exporting === 'CSV' ? 'Generating CSV...' : 'Download CSV Data'}
          </Button>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <ImageIcon className="h-5 w-5 text-emerald-400" />
            <Badge variant="default">PNG Image</Badge>
          </div>
          <h2 className="text-sm font-semibold text-text-primary">Export Forecast Chart</h2>
          <p className="text-xs text-text-secondary">
            Saves the 24-hour PM2.5 prediction chart below as a high-contrast dark-themed PNG for
            slides or hackathon demos.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={handleDownloadChartPng}
            disabled={exporting !== null}
          >
            <Download className="h-4 w-4" />
            {exporting === 'PNG' ? 'Exporting PNG...' : 'Export Chart PNG'}
          </Button>
        </Card>
      </div>

      {/* Preview Chart for Export */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">
              Report Preview Chart — {selectedCity.name} 24-Hour PM2.5 Forecast
            </h2>
            <p className="text-xs text-text-muted">
              CPCB AQI: {aq?.cpcb_aqi.value} ({aq?.cpcb_aqi.category}) · Source: {aq?.source}
            </p>
          </div>
        </div>
        <div ref={chartWrapperRef} className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={
                forecast?.points.map((p) => ({
                  hour: `+${p.hour_offset}h`,
                  pm25: p.predicted_pm25,
                })) || []
              }
              margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.09)" />
              <XAxis dataKey="hour" tick={{ fill: '#8A97AA', fontSize: 11 }} />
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
              <Area
                type="monotone"
                dataKey="pm25"
                name="Predicted PM2.5 (µg/m³)"
                stroke="#A3D977"
                fill="#26A69A"
                fillOpacity={0.25}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Download History */}
      <Card className="space-y-3">
        <h2 className="text-sm font-semibold text-text-primary">Recent Downloaded Reports</h2>
        {downloadedReports.length === 0 ? (
          <p className="text-xs text-text-muted">
            No exports recorded yet in this account. Download a PDF, CSV, or PNG above.
          </p>
        ) : (
          <div className="space-y-2">
            {downloadedReports.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated/40 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-text-primary">{r.report_title}</p>
                  <p className="text-[11px] text-text-muted">
                    {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                <Badge variant="accent">{r.format}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
