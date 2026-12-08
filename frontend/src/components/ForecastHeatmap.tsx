import React, { useMemo, useState } from 'react';
import { HourlyAirQualityPoint } from '../types';

interface ForecastHeatmapProps {
  hourly: HourlyAirQualityPoint[];
}

function getTileStyle(aqi: number | null): { bg: string; border: string; label: string } {
  if (aqi === null) {
    return { bg: 'bg-bg-elevated', border: 'border-border-subtle', label: 'No data' };
  }
  if (aqi <= 100) {
    return {
      bg: 'bg-[#A3D977]/75',
      border: 'border-[#A3D977]',
      label: aqi <= 50 ? 'Good (0–50)' : 'Satisfactory (51–100)',
    };
  }
  if (aqi <= 200) {
    return {
      bg: 'bg-[#F4C95D]/80',
      border: 'border-[#F4C95D]',
      label: 'Moderate caution (101–200)',
    };
  }
  if (aqi <= 300) {
    return {
      bg: 'bg-[#E98248]/85',
      border: 'border-[#E98248]',
      label: 'Poor / Unhealthy (201–300)',
    };
  }
  return {
    bg: 'bg-[#D95757]/85',
    border: 'border-[#D95757]',
    label: 'Serious warning (301+)',
  };
}

const ROW_HOURS = [
  { hour: 0, label: '12 am' },
  { hour: 3, label: '3 am' },
  { hour: 6, label: '6 am' },
  { hour: 9, label: '9 am' },
  { hour: 12, label: '12 pm' },
  { hour: 15, label: '3 pm' },
  { hour: 18, label: '6 pm' },
  { hour: 21, label: '9 pm' },
];

export const ForecastHeatmap: React.FC<ForecastHeatmapProps> = ({ hourly }) => {
  const [hovered, setHovered] = useState<{
    dayLabel: string;
    slot: string;
    aqi: number | null;
    pm25: number | null;
    label: string;
  } | null>(null);

  const days = useMemo(() => {
    const byDay = new Map<string, Map<number, HourlyAirQualityPoint>>();

    hourly.forEach((pt) => {
      const dt = new Date(pt.time);
      if (Number.isNaN(dt.getTime())) return;
      const dayKey = dt.toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
      });
      const bucket = Math.floor(dt.getHours() / 3) * 3;
      if (!byDay.has(dayKey)) byDay.set(dayKey, new Map());
      const map = byDay.get(dayKey)!;
      if (!map.has(bucket)) map.set(bucket, pt);
    });

    return Array.from(byDay.entries()).slice(0, 5);
  }, [hourly]);

  // Accessible plain-language summary for users who cannot read visual grids
  const plainSummary = useMemo(() => {
    const valid = hourly.filter((h) => h.cpcb_aqi !== null);
    if (valid.length === 0) return 'Hourly pollution outlook is currently unavailable.';
    let peak = valid[0];
    let cleanest = valid[0];
    valid.forEach((pt) => {
      if ((pt.cpcb_aqi ?? 0) > (peak.cpcb_aqi ?? 0)) peak = pt;
      if ((pt.cpcb_aqi ?? 999) < (cleanest.cpcb_aqi ?? 999)) cleanest = pt;
    });
    const peakTime = new Date(peak.time).toLocaleString(undefined, {
      weekday: 'short',
      hour: 'numeric',
    });
    const cleanTime = new Date(cleanest.time).toLocaleString(undefined, {
      weekday: 'short',
      hour: 'numeric',
    });
    return `Cleanest air in this window is around ${cleanTime} (AQI ${cleanest.cpcb_aqi}), while the highest level is around ${peakTime} (AQI ${peak.cpcb_aqi}).`;
  }, [hourly]);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <div className="min-w-[300px] space-y-1">
          {ROW_HOURS.map((row) => (
            <div
              key={row.hour}
              className="grid items-center gap-1"
              style={{
                gridTemplateColumns: `46px repeat(${Math.max(days.length, 1)}, minmax(0, 1fr))`,
              }}
            >
              <span className="text-[11px] font-mono text-text-muted pr-1">{row.label}</span>
              {days.map(([dayLabel, slots]) => {
                const pt = slots.get(row.hour);
                const aqi = pt?.cpcb_aqi ?? null;
                const style = getTileStyle(aqi);
                return (
                  <button
                    key={`${dayLabel}-${row.hour}`}
                    type="button"
                    onClick={() =>
                      setHovered({
                        dayLabel,
                        slot: row.label,
                        aqi,
                        pm25: pt?.pm2_5 ?? null,
                        label: style.label,
                      })
                    }
                    onMouseEnter={() =>
                      setHovered({
                        dayLabel,
                        slot: row.label,
                        aqi,
                        pm25: pt?.pm2_5 ?? null,
                        label: style.label,
                      })
                    }
                    aria-label={`${dayLabel} ${row.label}: CPCB AQI ${aqi ?? 'N/A'}, ${style.label}`}
                    className={`h-7 rounded-md border ${style.bg} ${style.border} flex items-center justify-center text-[10px] font-mono font-bold text-[#090C12] transition-transform hover:scale-[1.04]`}
                  >
                    {aqi ?? ''}
                  </button>
                );
              })}
            </div>
          ))}

          <div
            className="grid items-center gap-1 pt-1"
            style={{
              gridTemplateColumns: `46px repeat(${Math.max(days.length, 1)}, minmax(0, 1fr))`,
            }}
          >
            <span />
            {days.map(([dayLabel]) => (
              <span key={dayLabel} className="text-center text-[11px] text-text-muted truncate">
                {dayLabel}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive explanation bar & legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs">
        <div>
          {hovered ? (
            <span className="text-text-primary">
              <strong>
                {hovered.dayLabel} · {hovered.slot}:
              </strong>{' '}
              AQI <span className="font-mono font-bold">{hovered.aqi ?? 'N/A'}</span> ({hovered.label})
              {hovered.pm25 !== null && ` · Fine dust ${hovered.pm25} µg/m³`}
            </span>
          ) : (
            <span className="text-text-secondary">
              Click or hover any square to inspect that time slot.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-text-secondary">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#A3D977]" /> Healthy (0–100)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#F4C95D]" /> Caution (101–200)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#E98248]" /> Unhealthy (201–300)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#D95757]" /> Serious (301+)
          </span>
        </div>
      </div>

      {/* Text summary for non-visual / screen-reader accessibility */}
      <p className="text-xs text-text-secondary leading-relaxed">{plainSummary}</p>
    </div>
  );
};
