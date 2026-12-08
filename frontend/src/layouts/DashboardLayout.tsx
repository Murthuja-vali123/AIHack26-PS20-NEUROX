import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Car,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  FileDown,
  HelpCircle,
  Info,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  Settings,
  Sliders,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { Atmosphere3DBackground } from '../components/Atmosphere3DBackground';
import { BreatheIQLogo } from '../components/BreatheIQLogo';
import { WelcomeModal } from '../components/WelcomeModal';
import { useAuth } from '../contexts/AuthContext';
import { getTranslator, TranslationKey } from '../i18n/translations';
import { api } from '../services/api';
import { CityLocation } from '../types';

const PRIMARY_NAV: { labelKey: TranslationKey; to: string; icon: typeof LayoutDashboard }[] = [
  { labelKey: 'navDashboard', to: '/dashboard', icon: LayoutDashboard },
  { labelKey: 'navPredictions', to: '/predictions', icon: TrendingUp },
  { labelKey: 'navTraffic', to: '/traffic-emissions', icon: Car },
  { labelKey: 'navHotspots', to: '/hotspots', icon: MapPin },
  { labelKey: 'navWhatIf', to: '/what-if', icon: Sliders },
];

const SECONDARY_NAV: { labelKey: TranslationKey; to: string; icon: typeof FileDown }[] = [
  { labelKey: 'navReports', to: '/reports', icon: FileDown },
  { labelKey: 'navAbout', to: '/about', icon: Info },
  { labelKey: 'navSettings', to: '/settings', icon: Settings },
];

export const DashboardLayout: React.FC = () => {
  const {
    profile,
    isGuest,
    simpleView,
    setSimpleView,
    selectedCity,
    setSelectedCity,
    recordSearch,
    savedLocations,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const t = getTranslator(profile?.language || 'en');

  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(
    () => localStorage.getItem('breatheiq_welcomed') !== '1'
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const closeWelcome = () => {
    localStorage.setItem('breatheiq_welcomed', '1');
    setWelcomeOpen(false);
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setSearchResults([]);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await api.searchCities(query.trim());
        setSearchResults(res.results);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : 'City search failed');
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectCity = async (city: CityLocation) => {
    setSelectedCity(city);
    setSearchOpen(false);
    setQuery('');
    await recordSearch(city);
  };

  const firstName = isGuest ? 'Guest' : (profile?.full_name || 'User').split(' ')[0];
  const initials = isGuest
    ? 'G'
    : (profile?.full_name || profile?.email || 'BQ')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');

  const renderSidebar = (expanded: boolean, isMobile = false) => (
    <div className="flex h-full flex-col justify-between py-4 px-3">
      <div className="space-y-6">
        <div className={`flex items-center ${expanded ? 'px-1.5' : 'justify-center'}`}>
          <BreatheIQLogo compact={!expanded} showTagline={expanded} />
        </div>

        <nav className="space-y-1.5" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const label = t(item.labelKey);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={label}
                className={({ isActive }) =>
                  `flex items-center ${
                    expanded ? 'gap-3 px-3.5' : 'justify-center px-0'
                  } min-h-[42px] rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent text-accent-text font-semibold shadow-sm'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {expanded && <span className="truncate">{label}</span>}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 pt-3 border-t border-border-subtle">
        <nav className="space-y-1" aria-label="Secondary navigation">
          {SECONDARY_NAV.map((item) => {
            const Icon = item.icon;
            const label = t(item.labelKey);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={label}
                className={({ isActive }) =>
                  `flex items-center ${
                    expanded ? 'gap-3 px-3.5' : 'justify-center px-0'
                  } min-h-[40px] rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent/20 text-text-primary border border-accent/50'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {expanded && <span className="truncate">{label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setWelcomeOpen(true)}
          className={`w-full flex items-center ${
            expanded ? 'gap-3 px-3.5' : 'justify-center'
          } min-h-[38px] rounded-xl text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated`}
        >
          <HelpCircle className="h-4 w-4 shrink-0 text-healthy" aria-hidden="true" />
          {expanded && <span>Welcome Guide</span>}
        </button>

        {!isMobile && (
          <button
            type="button"
            onClick={() => setSidebarExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className={`w-full flex items-center ${
              expanded ? 'justify-between px-3.5' : 'justify-center'
            } min-h-[36px] rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-elevated text-xs`}
          >
            {expanded && <span>Collapse menu</span>}
            {expanded ? (
              <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronsRight className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex relative">
      <Atmosphere3DBackground />
      {/* WCAG 2.2 AA Skip to main content */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-text"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        className={`glass-panel hidden lg:block shrink-0 border-r border-border-subtle bg-bg-secondary sticky top-0 h-screen overflow-y-auto transition-all duration-150 relative z-20 ${
          sidebarExpanded ? 'w-64' : 'w-[72px]'
        }`}
      >
        {renderSidebar(sidebarExpanded)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-bg-secondary border-r border-border-subtle h-full overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-xl p-2 text-text-muted hover:text-text-primary hover:bg-bg-elevated"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebar(true, true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="glass-panel sticky top-0 z-30 border-b border-border-subtle bg-bg-secondary px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-border-subtle bg-bg-card p-2 text-text-primary"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="lg:hidden">
                <BreatheIQLogo compact />
              </div>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-semibold text-text-primary truncate">
                  {t('dashboardTitle')} — {selectedCity.name}
                </p>
                <p className="text-[11px] text-text-muted truncate">{t('tagline')}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Simple View / Detailed View Toggle */}
              <button
                type="button"
                onClick={() => setSimpleView(!simpleView)}
                aria-pressed={simpleView}
                title="Switch between Simple View (everyday essentials) and Detailed View"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 min-h-[36px] text-xs font-medium transition-colors ${
                  simpleView
                    ? 'border-healthy bg-[#A3D977]/20 text-text-primary'
                    : 'border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary'
                }`}
              >
                <Eye className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
                <span>{simpleView ? t('simpleViewOn') : t('detailedViewOn')}</span>
              </button>

              {/* City Search */}
              <div ref={searchBoxRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-label="Search or change city"
                  className="flex items-center gap-2 rounded-xl border border-border-subtle bg-bg-card px-3 min-h-[36px] text-xs hover:border-accent"
                >
                  <MapPin className="h-3.5 w-3.5 text-healthy shrink-0" aria-hidden="true" />
                  <span className="font-medium max-w-[110px] sm:max-w-[160px] truncate">
                    {selectedCity.name}
                  </span>
                  <Search className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </button>

                {searchOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-border-strong bg-bg-card p-3 shadow-2xl z-50">
                    <div className="relative">
                      <Search className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search city (e.g., Kurnool, Delhi, Pune)..."
                        aria-label="Search city by name"
                        className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-9 pr-3 py-2 text-xs text-text-primary placeholder:text-text-muted"
                      />
                    </div>

                    <div className="mt-2 max-h-60 overflow-y-auto space-y-1">
                      {searching && (
                        <p className="px-2 py-2 text-xs text-text-muted">Searching cities...</p>
                      )}
                      {searchError && (
                        <p className="px-2 py-2 text-xs text-serious">{searchError}</p>
                      )}
                      {!searching &&
                        query.trim().length >= 2 &&
                        searchResults.length === 0 &&
                        !searchError && (
                          <p className="px-2 py-2 text-xs text-text-muted">
                            No matching cities found.
                          </p>
                        )}

                      {searchResults.map((city, idx) => (
                        <button
                          key={`${city.name}-${city.latitude}-${idx}`}
                          type="button"
                          onClick={() => handleSelectCity(city)}
                          className="w-full text-left rounded-xl px-2.5 py-2 text-xs hover:bg-bg-elevated flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-text-primary truncate">{city.name}</p>
                            <p className="text-[11px] text-text-muted truncate">
                              {[city.admin1, city.country].filter(Boolean).join(', ')}
                            </p>
                          </div>
                          <span className="font-mono text-[10px] text-text-muted shrink-0">
                            {city.latitude.toFixed(2)}, {city.longitude.toFixed(2)}
                          </span>
                        </button>
                      ))}

                      {query.trim().length < 2 && (
                        <div className="pt-1">
                          <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-text-muted">
                            Popular Cities
                          </p>
                          {[
                            {
                              name: 'Kurnool',
                              admin1: 'Andhra Pradesh',
                              country: 'India',
                              latitude: 15.8281,
                              longitude: 78.0373,
                            },
                            {
                              name: 'Hyderabad',
                              admin1: 'Telangana',
                              country: 'India',
                              latitude: 17.385,
                              longitude: 78.4867,
                            },
                            {
                              name: 'Vijayawada',
                              admin1: 'Andhra Pradesh',
                              country: 'India',
                              latitude: 16.5062,
                              longitude: 80.648,
                            },
                            {
                              name: 'Bengaluru',
                              admin1: 'Karnataka',
                              country: 'India',
                              latitude: 12.9716,
                              longitude: 77.5946,
                            },
                            {
                              name: 'New Delhi',
                              admin1: 'Delhi',
                              country: 'India',
                              latitude: 28.6139,
                              longitude: 77.209,
                            },
                          ].map((preset) => (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => handleSelectCity(preset)}
                              className="w-full text-left rounded-xl px-2.5 py-2 text-xs hover:bg-bg-elevated flex items-center justify-between"
                            >
                              <span className="text-text-primary font-medium">{preset.name}</span>
                              <span className="text-[11px] text-text-muted">{preset.admin1}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Notifications */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary"
                  aria-label="Open notifications"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-healthy" />
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border-strong bg-bg-card p-4 shadow-2xl z-50 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-text-primary">Air Alerts</h3>
                      <span className="text-[10px] text-healthy font-mono">
                        Alert at {profile?.notification_preferences.alert_threshold_aqi ?? 150}+ AQI
                      </span>
                    </div>
                    <div className="rounded-xl bg-bg-elevated border border-border-subtle p-2.5 text-xs space-y-1">
                      <p className="font-medium text-text-primary">Watching {selectedCity.name}</p>
                      <p className="text-text-secondary text-[11px]">
                        {savedLocations.length} city(s) in your comparison list. Adjust alert settings
                        anytime in Settings.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Profile / Guest Sign-in */}
              {isGuest ? (
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-card px-3 min-h-[36px] text-xs font-medium text-text-primary hover:border-accent"
                  >
                    <User className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
                    <span>{t('signIn')}</span>
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="flex items-center gap-2 rounded-xl border border-border-subtle bg-bg-card pl-2.5 pr-1.5 min-h-[36px] hover:border-accent"
                  aria-label="Open user profile"
                >
                  <span className="hidden sm:inline text-xs font-medium text-text-secondary">
                    Hello, <span className="text-text-primary">{firstName}</span>
                  </span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-text text-xs font-bold">
                    {initials}
                  </div>
                </button>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <WelcomeModal open={welcomeOpen} onClose={closeWelcome} />
    </div>
  );
};
