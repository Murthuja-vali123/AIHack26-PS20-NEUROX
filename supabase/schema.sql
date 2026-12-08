-- ==============================================================================
-- BreatheIQ — Supabase PostgreSQL Database Schema & Row Level Security (RLS)
-- Run this script in your Supabase Project -> SQL Editor.
-- ==============================================================================

-- Enable UUID generation extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles Table (linked 1:1 to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  default_city TEXT NOT NULL DEFAULT 'Kurnool',
  default_lat DOUBLE PRECISION NOT NULL DEFAULT 15.8281,
  default_lon DOUBLE PRECISION NOT NULL DEFAULT 78.0373,
  temperature_unit TEXT NOT NULL DEFAULT 'C' CHECK (temperature_unit IN ('C', 'F')),
  language TEXT NOT NULL DEFAULT 'en',
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  notification_preferences JSONB NOT NULL DEFAULT '{"aqi_alerts": true, "daily_forecast": true, "policy_updates": false, "alert_threshold_aqi": 150}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Saved Watchlist Locations
CREATE TABLE IF NOT EXISTS public.saved_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_name TEXT NOT NULL,
  admin1 TEXT,
  country TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, city_name)
);

-- 3. Recent City Searches
CREATE TABLE IF NOT EXISTS public.recent_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Traffic & What-If Simulations History
CREATE TABLE IF NOT EXISTS public.traffic_simulations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scenario_name TEXT NOT NULL,
  city_name TEXT NOT NULL DEFAULT 'Kurnool',
  baseline_emissions_kg DOUBLE PRECISION NOT NULL,
  scenario_emissions_kg DOUBLE PRECISION NOT NULL,
  reduction_percent DOUBLE PRECISION NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Downloaded Reports Log
CREATE TABLE IF NOT EXISTS public.downloaded_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_title TEXT NOT NULL,
  city_name TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('PDF', 'CSV', 'PNG')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- Row Level Security (RLS) Policies
-- Users can ONLY read, insert, update, and delete their own private records.
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recent_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffic_simulations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloaded_reports ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Saved Locations Policies
DROP POLICY IF EXISTS "Users can manage own saved locations" ON public.saved_locations;
CREATE POLICY "Users can manage own saved locations"
  ON public.saved_locations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Recent Searches Policies
DROP POLICY IF EXISTS "Users can manage own recent searches" ON public.recent_searches;
CREATE POLICY "Users can manage own recent searches"
  ON public.recent_searches FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Traffic Simulations Policies
DROP POLICY IF EXISTS "Users can manage own traffic simulations" ON public.traffic_simulations;
CREATE POLICY "Users can manage own traffic simulations"
  ON public.traffic_simulations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Downloaded Reports Policies
DROP POLICY IF EXISTS "Users can manage own downloaded reports" ON public.downloaded_reports;
CREATE POLICY "Users can manage own downloaded reports"
  ON public.downloaded_reports FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ==============================================================================
-- Automatic Profile Creation Trigger on Sign-Up
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
