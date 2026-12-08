import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Car, CloudSun, MapPin, Search, TrendingUp, X } from 'lucide-react';
import { BreatheIQLogo } from './BreatheIQLogo';
import { Button } from './ui';
import { useAuth } from '../contexts/AuthContext';
import { getTranslator } from '../i18n/translations';
import { api } from '../services/api';
import { CityLocation } from '../types';

interface WelcomeModalProps {
  open: boolean;
  onClose: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onClose }) => {
  const { selectedCity, setSelectedCity, profile, isGuest } = useAuth();
  const t = getTranslator(profile?.language || 'en');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityLocation[]>([]);
  const [searching, setSearching] = useState(false);

  if (!open) return null;

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchCities(val.trim());
      setResults(res.results.slice(0, 4));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div className="glass-panel w-full max-w-2xl rounded-3xl border border-border-strong bg-bg-card p-6 sm:p-8 shadow-2xl space-y-6 relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close welcome guide"
          className="absolute right-4 top-4 rounded-xl p-2 text-text-muted hover:text-text-primary hover:bg-bg-elevated"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-2">
          <BreatheIQLogo showTagline />
          <h2 id="welcome-title" className="text-2xl font-bold text-text-primary pt-2">
            {t('welcomeHeading')}
          </h2>
          <p className="text-sm text-text-secondary leading-relaxed">{t('welcomeSub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-border-subtle bg-bg-elevated/70 p-4 space-y-1.5">
            <CloudSun className="h-5 w-5 text-healthy" aria-hidden="true" />
            <p className="text-sm font-semibold text-text-primary">1. {t('cap1')}</p>
            <p className="text-xs text-text-secondary">
              See whether the air outside is clean, moderate, or unhealthy in plain words.
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-bg-elevated/70 p-4 space-y-1.5">
            <TrendingUp className="h-5 w-5 text-caution" aria-hidden="true" />
            <p className="text-sm font-semibold text-text-primary">2. {t('cap2')}</p>
            <p className="text-xs text-text-secondary">
              Check if pollution may get better or worse over the next 24 to 72 hours.
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-bg-elevated/70 p-4 space-y-1.5">
            <Car className="h-5 w-5 text-accent" aria-hidden="true" />
            <p className="text-sm font-semibold text-text-primary">3. {t('cap3')}</p>
            <p className="text-xs text-text-secondary">
              Test how reducing road traffic changes estimated tailpipe emissions.
            </p>
          </div>
        </div>

        {/* City Selection */}
        <div className="rounded-2xl border border-border-subtle bg-bg-secondary p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-healthy" aria-hidden="true" />
              Selected city: {selectedCity.name}
              {selectedCity.admin1 ? `, ${selectedCity.admin1}` : ''}
            </span>
            <span className="text-[11px] text-text-muted">Default: Kurnool, Andhra Pradesh</span>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search your city (e.g., Kurnool, Hyderabad, Vijayawada)..."
              aria-label="Search for a city"
              className="w-full rounded-xl bg-bg-card border border-border-subtle pl-9 pr-3 py-2 text-xs text-text-primary placeholder:text-text-muted"
            />
          </div>

          {searching && <p className="text-[11px] text-text-muted">Searching cities...</p>}
          {results.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {results.map((c, idx) => (
                <button
                  key={`${c.name}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedCity(c);
                    setQuery('');
                    setResults([]);
                  }}
                  className="rounded-xl border border-border-subtle bg-bg-card px-3 py-1.5 text-xs hover:border-accent"
                >
                  {c.name}
                  {c.admin1 ? `, ${c.admin1}` : ''}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button onClick={onClose} size="lg">
            {t('continueGuest')}
            <ArrowRight className="h-4 w-4" />
          </Button>

          {isGuest && (
            <div className="flex items-center gap-2">
              <Link to="/login" onClick={onClose}>
                <Button variant="secondary" size="md">
                  {t('signIn')}
                </Button>
              </Link>
              <Link to="/register" onClick={onClose}>
                <Button variant="ghost" size="md">
                  {t('createAccount')}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
