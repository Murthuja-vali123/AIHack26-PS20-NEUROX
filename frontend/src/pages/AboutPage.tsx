import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Database, Globe, HeartPulse, ShieldAlert, Sliders } from 'lucide-react';
import { BreatheIQLogo } from '../components/BreatheIQLogo';
import { Card } from '../components/ui';

export const AboutPage: React.FC = () => {
  const [showTechnical, setShowTechnical] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">About BreatheIQ</h1>
        <p className="text-sm text-text-secondary mt-1">
          Simple answers about how BreatheIQ works and what its numbers mean.
        </p>
      </div>

      <Card className="space-y-3">
        <BreatheIQLogo showTagline />
        <h2 className="text-base font-bold text-text-primary pt-2">What is BreatheIQ?</h2>
        <p className="text-sm text-text-secondary leading-relaxed">
          BreatheIQ is an easy-to-understand air quality and policy learning platform. It helps
          students, families, drivers, and local leaders see whether the air outside is healthy,
          check what tomorrow may look like, and explore how changes in road traffic affect
          tailpipe emissions.
        </p>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-healthy font-bold text-sm">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            Why air quality matters
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Clean air protects lungs, hearts, and children&apos;s growth. Knowing when dust or
            exhaust levels rise lets families adjust outdoor exercise, school commutes, and
            ventilation without guesswork.
          </p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-healthy font-bold text-sm">
            <Globe className="h-4 w-4" aria-hidden="true" />
            How the platform works
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Pick any city (defaulting to Kurnool, India) to see current air quality, weather, health
            tips, and interactive maps. Every technical term includes a clickable{' '}
            <strong>(ⓘ)</strong> explanation button.
          </p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-healthy font-bold text-sm">
            <Database className="h-4 w-4" aria-hidden="true" />
            Where the data comes from
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Live air-quality and weather estimates come from the free{' '}
            <strong>Open-Meteo</strong> APIs (powered by CAMS atmospheric models), and maps use{' '}
            <strong>OpenStreetMap</strong> via Leaflet. Indian CPCB AQI and US EPA AQI are shown on
            separate, clearly labelled scales.
          </p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-healthy font-bold text-sm">
            <Cpu className="h-4 w-4" aria-hidden="true" />
            How forecasting works
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            BreatheIQ uses a lightweight computer model (Scikit-learn) that looks at recent dust
            levels, time of day, temperature, humidity, and wind to estimate the next 24 to 72
            hours—and checks its errors against a simple baseline.
          </p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center gap-2 text-healthy font-bold text-sm">
            <Sliders className="h-4 w-4" aria-hidden="true" />
            How traffic simulation works
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            You enter vehicle counts, average trip distance, and fuel types. BreatheIQ multiplies{' '}
            <strong>Vehicles × Distance × Emission Factor</strong> to estimate tailpipe emissions
            and lets you test &ldquo;What If&rdquo; traffic reductions.
          </p>
        </Card>

        <Card className="border-[#F4C95D]/40 bg-[#F4C95D]/10 space-y-2">
          <div className="flex items-center gap-2 text-caution font-bold text-sm">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            What the limitations are
          </div>
          <ul className="text-xs text-text-secondary space-y-1 list-disc pl-4 leading-relaxed">
            <li>Open-Meteo reports regional model estimates, not physical street sensors.</li>
            <li>The ML forecaster is trained on a demonstration dataset, not multi-year CPCB logs.</li>
            <li>Cutting tailpipe emissions by 20% does not automatically cut ambient AQI by 20%.</li>
            <li>Health guidance is informational only and never a medical diagnosis.</li>
          </ul>
        </Card>
      </div>

      {/* Separate Advanced Technical Section */}
      <Card className="space-y-3">
        <button
          type="button"
          onClick={() => setShowTechnical((v) => !v)}
          aria-expanded={showTechnical}
          className="w-full flex items-center justify-between text-left"
        >
          <div>
            <h2 className="text-sm font-bold text-text-primary">
              Advanced Technical Details (For Developers &amp; Researchers)
            </h2>
            <p className="text-xs text-text-muted">
              Architecture, ML features, CPCB/EPA sub-index calculations, and RLS security
            </p>
          </div>
          {showTechnical ? (
            <ChevronUp className="h-5 w-5 text-healthy" />
          ) : (
            <ChevronDown className="h-5 w-5 text-healthy" />
          )}
        </button>

        {showTechnical && (
          <div className="pt-3 border-t border-border-subtle space-y-2 text-xs text-text-secondary leading-relaxed">
            <p>
              <strong>Frontend:</strong> React 18, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet
              + OpenStreetMap, WCAG 2.2 AA focus rings and semantic status labels.
            </p>
            <p>
              <strong>Backend:</strong> FastAPI, Pandas, NumPy, ReportLab, and Scikit-learn{' '}
              <code className="text-healthy">RandomForestRegressor(n_estimators=80, max_depth=8)</code>{' '}
              evaluated chronologically (80/20 split) against a lag-1 persistence baseline using MAE
              and RMSE.
            </p>
            <p>
              <strong>Database &amp; Security:</strong> Supabase Authentication &amp; PostgreSQL
              with Row Level Security (<code className="text-healthy">auth.uid() = user_id</code>),
              plus a local PBKDF2-SHA256 SQLite fallback when Supabase env variables are unconfigured.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
};
