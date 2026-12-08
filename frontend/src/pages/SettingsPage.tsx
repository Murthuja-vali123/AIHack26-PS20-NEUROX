import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  Bell,
  CheckCircle2,
  Eye,
  Globe,
  Moon,
  Settings as SettingsIcon,
  Sun,
  Thermometer,
} from 'lucide-react';
import { Button, Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { CityLocation, LanguageCode } from '../types';

const CITY_PRESETS: CityLocation[] = [
  { name: 'Kurnool', admin1: 'Andhra Pradesh', country: 'India', latitude: 15.8281, longitude: 78.0373 },
  { name: 'Hyderabad', admin1: 'Telangana', country: 'India', latitude: 17.385, longitude: 78.4867 },
  { name: 'Vijayawada', admin1: 'Andhra Pradesh', country: 'India', latitude: 16.5062, longitude: 80.648 },
  { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946 },
  { name: 'Chennai', admin1: 'Tamil Nadu', country: 'India', latitude: 13.0827, longitude: 80.2707 },
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209 },
];

export const SettingsPage: React.FC = () => {
  const { profile, updateProfile, setSelectedCity, isGuest } = useAuth();

  const [defaultCity, setDefaultCity] = useState(profile?.default_city || 'Kurnool');
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>(profile?.temperature_unit || 'C');
  const [language, setLanguage] = useState<LanguageCode>(profile?.language || 'en');
  const [theme, setTheme] = useState<'dark' | 'light'>(profile?.theme || 'dark');
  const [simpleView, setSimpleView] = useState<boolean>(Boolean(profile?.simple_view));

  const [largeText, setLargeText] = useState<boolean>(
    Boolean(profile?.accessibility_preferences?.large_text)
  );
  const [highContrastFocus, setHighContrastFocus] = useState<boolean>(
    Boolean(profile?.accessibility_preferences?.high_contrast_focus)
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    Boolean(profile?.accessibility_preferences?.reduced_motion)
  );

  const [aqiAlerts, setAqiAlerts] = useState(profile?.notification_preferences.aqi_alerts ?? true);
  const [dailyForecast, setDailyForecast] = useState(
    profile?.notification_preferences.daily_forecast ?? true
  );
  const [policyUpdates, setPolicyUpdates] = useState(
    profile?.notification_preferences.policy_updates ?? false
  );
  const [thresholdAqi, setThresholdAqi] = useState(
    profile?.notification_preferences.alert_threshold_aqi ?? 150
  );

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  const persistSettings = useCallback(async () => {
    setSaving(true);
    setErrorMsg(null);

    const matched = CITY_PRESETS.find((c) => c.name === defaultCity) || CITY_PRESETS[0];
    const res = await updateProfile({
      default_city: matched.name,
      default_lat: matched.latitude,
      default_lon: matched.longitude,
      temperature_unit: tempUnit,
      language,
      theme,
      simple_view: simpleView,
      accessibility_preferences: {
        large_text: largeText,
        high_contrast_focus: highContrastFocus,
        reduced_motion: reducedMotion,
      },
      notification_preferences: {
        aqi_alerts: aqiAlerts,
        daily_forecast: dailyForecast,
        policy_updates: policyUpdates,
        alert_threshold_aqi: thresholdAqi,
      },
    });

    setSelectedCity(matched);
    setSaving(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setSavedMsg(
        isGuest
          ? 'Auto-saved to your browser for this guest session.'
          : 'Auto-saved to your account.'
      );
    }
  }, [
    defaultCity,
    tempUnit,
    language,
    theme,
    simpleView,
    largeText,
    highContrastFocus,
    reducedMotion,
    aqiAlerts,
    dailyForecast,
    policyUpdates,
    thresholdAqi,
    updateProfile,
    setSelectedCity,
    isGuest,
  ]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void persistSettings();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [persistSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistSettings();
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Settings</h1>
          <p className="text-sm text-text-secondary mt-1">
            Personalize your language, units, theme, Simple View, and accessibility options. Changes save automatically.
          </p>
        </div>
        <span className="text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-400/30 rounded-full px-3 py-1">
          {saving ? 'Auto-saving...' : 'Auto-save on'}
        </span>
      </div>

      {savedMsg && (
        <div
          role="status"
          className="rounded-2xl border border-[#A3D977]/50 bg-[#A3D977]/15 px-4 py-3 text-xs text-text-primary flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-healthy" aria-hidden="true" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-[#D95757]/50 bg-[#D95757]/15 px-4 py-3 text-xs text-text-primary"
        >
          {errorMsg}
        </div>
      )}

      <Card className="space-y-5">
        <div className="flex items-center gap-2">
          <SettingsIcon className="h-4 w-4 text-healthy" aria-hidden="true" />
          <h2 className="text-base font-bold text-text-primary">General &amp; Display</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-city" className="block text-xs font-medium text-text-secondary mb-1.5">
              Default City
            </label>
            <select
              id="set-city"
              value={defaultCity}
              onChange={(e) => setDefaultCity(e.target.value)}
              className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary"
            >
              {CITY_PRESETS.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}, {c.admin1}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-text-secondary mb-1.5 flex items-center gap-1.5">
              <Thermometer className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
              Temperature Unit
            </span>
            <div className="flex gap-2">
              {(['C', 'F'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setTempUnit(unit)}
                  className={`flex-1 rounded-xl border py-2 text-xs font-medium ${
                    tempUnit === unit
                      ? 'border-accent bg-accent text-accent-text font-semibold'
                      : 'border-border-subtle bg-bg-secondary text-text-secondary'
                  }`}
                >
                  {unit === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="set-lang" className="block text-xs font-medium text-text-secondary mb-1.5 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
              Language
            </label>
            <select
              id="set-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-xl bg-bg-secondary border border-border-subtle px-3 py-2 text-xs text-text-primary"
            >
              <option value="en">English</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-text-secondary mb-1.5">
              Colour Theme
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium ${
                  theme === 'dark'
                    ? 'border-accent bg-accent text-accent-text font-semibold'
                    : 'border-border-subtle bg-bg-secondary text-text-secondary'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Dark Theme
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium ${
                  theme === 'light'
                    ? 'border-accent bg-accent text-accent-text font-semibold'
                    : 'border-border-subtle bg-bg-secondary text-text-secondary'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Light Mode
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Simple View & Accessibility */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Accessibility className="h-4 w-4 text-healthy" aria-hidden="true" />
          <h2 className="text-base font-bold text-text-primary">Simple View &amp; Accessibility</h2>
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3.5 cursor-pointer">
            <div className="flex items-center gap-2.5 pr-4">
              <Eye className="h-4 w-4 text-healthy shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-text-primary">Simple View</p>
                <p className="text-[11px] text-text-secondary">
                  Hide advanced gas metrics and technical model evaluation details for easier reading.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={simpleView}
              onChange={(e) => setSimpleView(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3.5 cursor-pointer">
            <div>
              <p className="font-semibold text-text-primary">Larger Text Size</p>
              <p className="text-[11px] text-text-secondary">
                Increase base font scale across cards, tables, and charts.
              </p>
            </div>
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => setLargeText(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3.5 cursor-pointer">
            <div>
              <p className="font-semibold text-text-primary">High-Contrast Keyboard Focus Ring</p>
              <p className="text-[11px] text-text-secondary">
                Make keyboard Tab focus outlines thicker and brighter.
              </p>
            </div>
            <input
              type="checkbox"
              checked={highContrastFocus}
              onChange={(e) => setHighContrastFocus(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3.5 cursor-pointer">
            <div>
              <p className="font-semibold text-text-primary">Reduce Motion &amp; Animations</p>
              <p className="text-[11px] text-text-secondary">
                Minimize UI transitions for visual comfort.
              </p>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>
        </div>
      </Card>

      {/* Notifications */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-healthy" aria-hidden="true" />
          <h2 className="text-base font-bold text-text-primary">Notifications</h2>
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3 cursor-pointer">
            <span>High AQI threshold alerts</span>
            <input
              type="checkbox"
              checked={aqiAlerts}
              onChange={(e) => setAqiAlerts(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3 cursor-pointer">
            <span>Daily air-quality outlook summary</span>
            <input
              type="checkbox"
              checked={dailyForecast}
              onChange={(e) => setDailyForecast(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-secondary p-3 cursor-pointer">
            <span>Policy simulation digest updates</span>
            <input
              type="checkbox"
              checked={policyUpdates}
              onChange={(e) => setPolicyUpdates(e.target.checked)}
              className="h-4 w-4 accent-[#26A69A]"
            />
          </label>

          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="alert-thresh" className="text-text-secondary">
                Alert Threshold (Indian CPCB AQI)
              </label>
              <span className="font-mono text-healthy font-semibold">{thresholdAqi}</span>
            </div>
            <input
              id="alert-thresh"
              type="range"
              min={50}
              max={350}
              step={25}
              value={thresholdAqi}
              onChange={(e) => setThresholdAqi(Number(e.target.value))}
              className="w-full accent-[#26A69A]"
            />
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </form>
  );
};
