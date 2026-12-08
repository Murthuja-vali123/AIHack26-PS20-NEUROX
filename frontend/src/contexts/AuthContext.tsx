import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { api } from '../services/api';
import {
  CityLocation,
  DownloadedReportRecord,
  RecentSearchRecord,
  SavedLocationRecord,
  SimulationHistoryRecord,
  UserProfile,
} from '../types';

export const DEFAULT_CITY: CityLocation = {
  name: 'Kurnool',
  admin1: 'Andhra Pradesh',
  country: 'India',
  latitude: 15.8281,
  longitude: 78.0373,
  label: 'Kurnool, Andhra Pradesh, India',
};

const DEFAULT_PREFS = {
  aqi_alerts: true,
  daily_forecast: true,
  policy_updates: false,
  alert_threshold_aqi: 150,
};

const DEFAULT_ACCESSIBILITY = {
  large_text: false,
  high_contrast_focus: false,
  reduced_motion: false,
};

const LOCAL_TOKEN_KEY = 'breatheiq_local_token';
const GUEST_PREFS_KEY = 'breatheiq_guest_prefs';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isGuest: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  simpleView: boolean;
  setSimpleView: (v: boolean) => void;
  selectedCity: CityLocation;
  setSelectedCity: (city: CityLocation) => void;
  savedLocations: SavedLocationRecord[];
  recentSearches: RecentSearchRecord[];
  simulations: SimulationHistoryRecord[];
  downloadedReports: DownloadedReportRecord[];
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<{ error?: string }>;
  signUp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ error?: string; message?: string }>;
  resetPassword: (email: string) => Promise<{ error?: string; message?: string }>;
  updatePassword: (newPassword: string) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error?: string }>;
  addSavedLocation: (city: CityLocation) => Promise<void>;
  removeSavedLocation: (id: string) => Promise<void>;
  recordSearch: (city: CityLocation) => Promise<void>;
  saveSimulation: (sim: Omit<SimulationHistoryRecord, 'id' | 'created_at'>) => Promise<void>;
  logReportDownload: (report: Omit<DownloadedReportRecord, 'id' | 'created_at'>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GUEST_PROFILE: UserProfile = {
  id: 'guest-public',
  full_name: 'Guest Explorer',
  email: '',
  avatar_url: null,
  default_city: 'Kurnool',
  default_lat: 15.8281,
  default_lon: 78.0373,
  temperature_unit: 'C',
  language: 'en',
  theme: 'dark',
  simple_view: false,
  accessibility_preferences: DEFAULT_ACCESSIBILITY,
  notification_preferences: DEFAULT_PREFS,
};

const INITIAL_WATCHLIST: SavedLocationRecord[] = [
  {
    id: 'watch-kurnool',
    city_name: 'Kurnool',
    admin1: 'Andhra Pradesh',
    country: 'India',
    latitude: 15.8281,
    longitude: 78.0373,
    created_at: new Date().toISOString(),
  },
  {
    id: 'watch-hyderabad',
    city_name: 'Hyderabad',
    admin1: 'Telangana',
    country: 'India',
    latitude: 17.385,
    longitude: 78.4867,
    created_at: new Date().toISOString(),
  },
  {
    id: 'watch-bengaluru',
    city_name: 'Bengaluru',
    admin1: 'Karnataka',
    country: 'India',
    latitude: 12.9716,
    longitude: 77.5946,
    created_at: new Date().toISOString(),
  },
];

function getStoredLocalToken(): string | null {
  return localStorage.getItem(LOCAL_TOKEN_KEY) || sessionStorage.getItem(LOCAL_TOKEN_KEY);
}

function loadGuestProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(GUEST_PREFS_KEY);
    if (raw) {
      return {
        ...GUEST_PROFILE,
        ...JSON.parse(raw),
        accessibility_preferences: {
          ...DEFAULT_ACCESSIBILITY,
          ...(JSON.parse(raw).accessibility_preferences || {}),
        },
      };
    }
  } catch {
    // ignore parse issues
  }
  return GUEST_PROFILE;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [localToken, setLocalToken] = useState<string | null>(() => getStoredLocalToken());
  const [profile, setProfile] = useState<UserProfile | null>(() => loadGuestProfile());
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCity, setSelectedCity] = useState<CityLocation>(DEFAULT_CITY);

  const [savedLocations, setSavedLocations] = useState<SavedLocationRecord[]>(INITIAL_WATCHLIST);
  const [recentSearches, setRecentSearches] = useState<RecentSearchRecord[]>([]);
  const [simulations, setSimulations] = useState<SimulationHistoryRecord[]>([]);
  const [downloadedReports, setDownloadedReports] = useState<DownloadedReportRecord[]>([]);

  const isAuthenticated = Boolean(user || localToken);
  const isGuest = !isAuthenticated;
  const simpleView = Boolean(profile?.simple_view);

  // Sync theme & accessibility tokens to <html>
  useEffect(() => {
    const theme = profile?.theme || 'dark';
    const a11y = profile?.accessibility_preferences || DEFAULT_ACCESSIBILITY;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-text-scale', a11y.large_text ? 'large' : 'normal');
    root.setAttribute('data-high-contrast', a11y.high_contrast_focus ? 'true' : 'false');
    root.setAttribute('data-reduced-motion', a11y.reduced_motion ? 'true' : 'false');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile?.theme, profile?.accessibility_preferences]);

  const loadLocalSession = useCallback(async (token: string) => {
    try {
      const bundle = await api.localMe(token);
      setLocalToken(token);
      const guestExtras = loadGuestProfile();
      setProfile({
        ...bundle.profile,
        simple_view: guestExtras.simple_view,
        accessibility_preferences: guestExtras.accessibility_preferences,
      });
      setSelectedCity({
        name: bundle.profile.default_city || 'Kurnool',
        latitude: bundle.profile.default_lat ?? 15.8281,
        longitude: bundle.profile.default_lon ?? 78.0373,
        label: bundle.profile.default_city || 'Kurnool',
      });
      setSavedLocations(
        bundle.saved_locations.length ? bundle.saved_locations : INITIAL_WATCHLIST
      );
      setRecentSearches(bundle.recent_searches);
      setSimulations(bundle.simulations);
      setDownloadedReports(bundle.downloaded_reports);
      return true;
    } catch {
      localStorage.removeItem(LOCAL_TOKEN_KEY);
      sessionStorage.removeItem(LOCAL_TOKEN_KEY);
      setLocalToken(null);
      return false;
    }
  }, []);

  const loadSupabaseUserData = useCallback(async (authUser: User) => {
    if (!supabase) return;

    const { data: profileRow } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    const guestExtras = loadGuestProfile();
    const loadedProfile: UserProfile = profileRow
      ? {
          id: profileRow.id,
          full_name: profileRow.full_name || authUser.user_metadata?.full_name || 'BreatheIQ User',
          email: profileRow.email || authUser.email || '',
          avatar_url: profileRow.avatar_url,
          default_city: profileRow.default_city || 'Kurnool',
          default_lat: Number(profileRow.default_lat ?? 15.8281),
          default_lon: Number(profileRow.default_lon ?? 78.0373),
          temperature_unit: profileRow.temperature_unit === 'F' ? 'F' : 'C',
          language: (profileRow.language as UserProfile['language']) || 'en',
          theme: profileRow.theme === 'light' ? 'light' : 'dark',
          simple_view: guestExtras.simple_view,
          accessibility_preferences: guestExtras.accessibility_preferences,
          notification_preferences: profileRow.notification_preferences || DEFAULT_PREFS,
        }
      : {
          ...GUEST_PROFILE,
          id: authUser.id,
          full_name: authUser.user_metadata?.full_name || 'BreatheIQ User',
          email: authUser.email || '',
        };

    setProfile(loadedProfile);
    setSelectedCity({
      name: loadedProfile.default_city,
      latitude: loadedProfile.default_lat,
      longitude: loadedProfile.default_lon,
      label: loadedProfile.default_city,
    });

    const [locRes, searchRes, simRes, repRes] = await Promise.all([
      supabase.from('saved_locations').select('*').order('created_at', { ascending: false }),
      supabase.from('recent_searches').select('*').order('searched_at', { ascending: false }).limit(10),
      supabase.from('traffic_simulations').select('*').order('created_at', { ascending: false }).limit(15),
      supabase.from('downloaded_reports').select('*').order('created_at', { ascending: false }).limit(15),
    ]);

    setSavedLocations((locRes.data as SavedLocationRecord[]) || INITIAL_WATCHLIST);
    setRecentSearches((searchRes.data as RecentSearchRecord[]) || []);
    setSimulations((simRes.data as SimulationHistoryRecord[]) || []);
    setDownloadedReports((repRes.data as DownloadedReportRecord[]) || []);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initSession() {
      if (!isSupabaseConfigured || !supabase) {
        const storedTok = getStoredLocalToken();
        if (storedTok) {
          await loadLocalSession(storedTok);
        } else {
          const gp = loadGuestProfile();
          setProfile(gp);
          setSelectedCity({
            name: gp.default_city,
            latitude: gp.default_lat,
            longitude: gp.default_lon,
          });
        }
        if (mounted) setLoading(false);
        return;
      }

      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user ?? null;
      if (mounted) {
        setUser(sessionUser);
        if (sessionUser) {
          await loadSupabaseUserData(sessionUser);
        } else {
          setProfile(loadGuestProfile());
        }
        setLoading(false);
      }
    }

    initSession();

    if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        await loadSupabaseUserData(nextUser);
      } else {
        setProfile(loadGuestProfile());
        setSavedLocations(INITIAL_WATCHLIST);
        setRecentSearches([]);
        setSimulations([]);
        setDownloadedReports([]);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadSupabaseUserData, loadLocalSession]);

  const signIn = async (email: string, password: string, rememberMe = true) => {
    if (!isSupabaseConfigured || !supabase) {
      try {
        const res = await api.localLogin(email, password);
        if (rememberMe) {
          localStorage.setItem(LOCAL_TOKEN_KEY, res.token);
        } else {
          sessionStorage.setItem(LOCAL_TOKEN_KEY, res.token);
        }
        await loadLocalSession(res.token);
        return {};
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Sign-in failed' };
      }
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signUp = async (fullName: string, email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      try {
        const res = await api.localRegister(fullName, email, password);
        localStorage.setItem(LOCAL_TOKEN_KEY, res.token);
        await loadLocalSession(res.token);
        return { message: 'Account created and signed in successfully.' };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Registration failed' };
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });

    if (error) return { error: error.message };
    if (data.user && !data.session) {
      return {
        message: 'Account created! Please check your email to confirm before signing in.',
      };
    }
    return { message: 'Account created and signed in successfully.' };
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Password reset emails require Supabase configuration in frontend/.env.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) return { error: error.message };
    return { message: 'Password reset link sent. Check your email inbox.' };
  };

  const updatePassword = async (newPassword: string) => {
    if (localToken && (!isSupabaseConfigured || !supabase)) {
      try {
        await api.localUpdatePassword(localToken, newPassword);
        return { message: 'Password updated successfully.' };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Password update failed' };
      }
    }
    if (!supabase || !user) {
      return { error: 'Sign in to change your password.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    return { message: 'Password updated successfully.' };
  };

  const signOut = async () => {
    localStorage.removeItem(LOCAL_TOKEN_KEY);
    sessionStorage.removeItem(LOCAL_TOKEN_KEY);
    if (localToken) {
      try {
        await api.localLogout(localToken);
      } catch {
        // ignore
      }
    }
    setLocalToken(null);
    setUser(null);
    setProfile(loadGuestProfile());
    setSavedLocations(INITIAL_WATCHLIST);
    setRecentSearches([]);
    setSimulations([]);
    setDownloadedReports([]);
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    const base = profile || GUEST_PROFILE;
    const nextProfile: UserProfile = {
      ...base,
      ...updates,
      accessibility_preferences: updates.accessibility_preferences
        ? { ...(base.accessibility_preferences || DEFAULT_ACCESSIBILITY), ...updates.accessibility_preferences }
        : base.accessibility_preferences || DEFAULT_ACCESSIBILITY,
      notification_preferences: updates.notification_preferences
        ? { ...base.notification_preferences, ...updates.notification_preferences }
        : base.notification_preferences,
    };
    setProfile(nextProfile);
    localStorage.setItem(
      GUEST_PREFS_KEY,
      JSON.stringify({
        default_city: nextProfile.default_city,
        default_lat: nextProfile.default_lat,
        default_lon: nextProfile.default_lon,
        temperature_unit: nextProfile.temperature_unit,
        language: nextProfile.language,
        theme: nextProfile.theme,
        simple_view: nextProfile.simple_view,
        accessibility_preferences: nextProfile.accessibility_preferences,
        notification_preferences: nextProfile.notification_preferences,
      })
    );

    if (localToken && (!isSupabaseConfigured || !supabase)) {
      try {
        const res = await api.localUpdateProfile(localToken, updates as Record<string, unknown>);
        setProfile({
          ...res.profile,
          simple_view: nextProfile.simple_view,
          accessibility_preferences: nextProfile.accessibility_preferences,
        });
        return {};
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Profile update failed' };
      }
    }

    if (supabase && user) {
      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: nextProfile.full_name,
        email: nextProfile.email,
        avatar_url: nextProfile.avatar_url ?? null,
        default_city: nextProfile.default_city,
        default_lat: nextProfile.default_lat,
        default_lon: nextProfile.default_lon,
        temperature_unit: nextProfile.temperature_unit,
        language: nextProfile.language,
        theme: nextProfile.theme,
        notification_preferences: nextProfile.notification_preferences,
        updated_at: new Date().toISOString(),
      });
      if (error) return { error: error.message };
    }
    return {};
  };

  const setSimpleView = (v: boolean) => {
    void updateProfile({ simple_view: v });
  };

  const addSavedLocation = async (city: CityLocation) => {
    if (savedLocations.some((loc) => loc.city_name.toLowerCase() === city.name.toLowerCase())) {
      return;
    }

    if (localToken && (!isSupabaseConfigured || !supabase)) {
      try {
        const saved = await api.localAddLocation(localToken, {
          city_name: city.name,
          admin1: city.admin1 || null,
          country: city.country || null,
          latitude: city.latitude,
          longitude: city.longitude,
        });
        setSavedLocations((prev) => [saved, ...prev]);
      } catch {
        // ignore
      }
      return;
    }

    if (supabase && user) {
      const { data, error } = await supabase
        .from('saved_locations')
        .insert({
          user_id: user.id,
          city_name: city.name,
          admin1: city.admin1 || null,
          country: city.country || null,
          latitude: city.latitude,
          longitude: city.longitude,
        })
        .select()
        .single();
      if (!error && data) {
        setSavedLocations((prev) => [data as SavedLocationRecord, ...prev]);
      }
      return;
    }

    setSavedLocations((prev) => [
      {
        id: `watch-${Date.now()}`,
        city_name: city.name,
        admin1: city.admin1,
        country: city.country,
        latitude: city.latitude,
        longitude: city.longitude,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const removeSavedLocation = async (id: string) => {
    setSavedLocations((prev) => prev.filter((item) => item.id !== id));
    if (localToken && (!isSupabaseConfigured || !supabase)) {
      await api.localRemoveLocation(localToken, id);
      return;
    }
    if (supabase && user) {
      await supabase.from('saved_locations').delete().eq('id', id);
    }
  };

  const recordSearch = async (city: CityLocation) => {
    const newEntry: RecentSearchRecord = {
      id: `search-${Date.now()}`,
      city_name: city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      searched_at: new Date().toISOString(),
    };
    setRecentSearches((prev) =>
      [newEntry, ...prev.filter((s) => s.city_name !== city.name)].slice(0, 10)
    );

    if (localToken && (!isSupabaseConfigured || !supabase)) {
      await api.localAddSearch(localToken, city.name, city.latitude, city.longitude);
      return;
    }

    if (supabase && user) {
      await supabase.from('recent_searches').insert({
        user_id: user.id,
        city_name: city.name,
        latitude: city.latitude,
        longitude: city.longitude,
      });
    }
  };

  const saveSimulation = async (sim: Omit<SimulationHistoryRecord, 'id' | 'created_at'>) => {
    if (localToken && (!isSupabaseConfigured || !supabase)) {
      try {
        const created = await api.localAddSimulation(localToken, sim as Record<string, unknown>);
        setSimulations((prev) => [created, ...prev]);
        return;
      } catch {
        // fallback below
      }
    }

    if (supabase && user) {
      const { data, error } = await supabase
        .from('traffic_simulations')
        .insert({ user_id: user.id, ...sim })
        .select()
        .single();
      if (!error && data) {
        setSimulations((prev) => [data as SimulationHistoryRecord, ...prev]);
        return;
      }
    }

    setSimulations((prev) => [
      { ...sim, id: `sim-${Date.now()}`, created_at: new Date().toISOString() },
      ...prev,
    ]);
  };

  const logReportDownload = async (report: Omit<DownloadedReportRecord, 'id' | 'created_at'>) => {
    if (localToken && (!isSupabaseConfigured || !supabase)) {
      try {
        const created = await api.localAddReport(localToken, report as Record<string, unknown>);
        setDownloadedReports((prev) => [created, ...prev]);
        return;
      } catch {
        // fallback below
      }
    }

    if (supabase && user) {
      const { data, error } = await supabase
        .from('downloaded_reports')
        .insert({ user_id: user.id, ...report })
        .select()
        .single();
      if (!error && data) {
        setDownloadedReports((prev) => [data as DownloadedReportRecord, ...prev]);
        return;
      }
    }

    setDownloadedReports((prev) => [
      { ...report, id: `rep-${Date.now()}`, created_at: new Date().toISOString() },
      ...prev,
    ]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isGuest,
        isAuthenticated,
        loading,
        simpleView,
        setSimpleView,
        selectedCity,
        setSelectedCity,
        savedLocations,
        recentSearches,
        simulations,
        downloadedReports,
        signIn,
        signUp,
        resetPassword,
        updatePassword,
        signOut,
        updateProfile,
        addSavedLocation,
        removeSavedLocation,
        recordSearch,
        saveSimulation,
        logReportDownload,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
