# BreatheIQ (`AIHack26-PS20-NEUROX`)

**Forecast the air, simulate the policy.**

BreatheIQ is an Urban Air Quality Forecasting and Policy Simulation web application built with React, TypeScript, Tailwind CSS, FastAPI, Scikit-learn, Leaflet, and Supabase.

---

## Key Features

- **Supabase Authentication & Private Profiles**: Email/password sign-up, sign-in, password reset, protected routes, profile editing, watchlist locations, recent searches, simulation history, and downloaded reports protected by PostgreSQL Row Level Security (`supabase/schema.sql`). Includes a clearly labelled local Demo Mode when Supabase env variables are not yet configured.
- **Main Dashboard (Default: Kurnool, Andhra Pradesh, India)**:
  - Live Air Quality Index with strict separation between **Indian CPCB AQI** and **US EPA AQI**
  - Individual environmental cards for PM2.5, PM10, NO₂, CO, O₃, SO₂, Temperature, Humidity, and Wind Speed
  - Interactive `ⓘ` information popovers explaining full form, simple meaning, sources, units, and health relevance
  - Past 24h vs. Next 24h/48h/72h Air Quality Trend chart
  - Weather & Dispersion card (current + past/next 24h)
  - Category-aware Health Tips (labelled informational, not medical diagnosis)
  - Interactive Leaflet + OpenStreetMap Pollution Map & Multi-Day Forecast Heatmap
  - Saved City Watchlist comparison table
- **24-Hour Predictions (Scikit-learn)**: CPU-friendly `RandomForestRegressor` with chronological 80/20 train/test evaluation (MAE & RMSE) compared against a persistence lag-1 baseline on `datasets/kurnool_air_quality_sample.csv` (clearly labelled as demonstration training data).
- **Traffic Emissions Calculator**: Calculates `Total emissions = Vehicles × Distance × Emission factor` across Two-wheelers, Auto-rickshaws, Cars, Buses, and Trucks with editable fuel/emission factors.
- **Pollution Hotspots**: Spatial map distinguishing Open-Meteo modelled grid data from simulated road-corridor scenarios, plus regional city comparison.
- **What-If Policy Simulator**: Simulates traffic-reduction policy percentages, compares multiple scenarios side-by-side, and enforces the scientific boundary between tailpipe CO₂-eq emission cuts and ambient AQI.
- **Reports & Downloads**: Generates branded PDF reports (ReportLab), structured CSV datasets, and PNG chart exports.

---

## Project Structure

```text
demo/
├── frontend/                  # React + TypeScript + Vite + Tailwind CSS
│   └── src/
│       ├── components/        # UI primitives, Logo, InfoButton, LeafletMap, Heatmap
│       ├── contexts/          # AuthContext (Supabase Auth + Profile + Watchlist)
│       ├── data/              # Metric explanations for (i) info popovers
│       ├── layouts/           # Responsive DashboardLayout + Sidebar + Header
│       ├── lib/               # Supabase client
│       ├── pages/             # Dashboard, Predictions, Traffic, Hotspots, What-If, Reports, About, Settings, Profile, Auth
│       ├── services/          # FastAPI client
│       └── types/             # TypeScript interfaces
├── backend/                   # FastAPI + Pandas + NumPy + Scikit-learn + ReportLab
│   ├── app/
│   │   ├── api/               # REST routes (/api/*)
│   │   ├── core/              # Settings & CORS configuration
│   │   ├── ml/                # Scikit-learn forecaster & baseline evaluation
│   │   ├── schemas/           # Pydantic request validation schemas
│   │   └── services/          # Open-Meteo, CPCB/US AQI, Emissions, Hotspots, Reports
│   ├── tests/                 # Pytest suite
│   └── requirements.txt
├── supabase/
│   └── schema.sql             # PostgreSQL tables, RLS policies & signup trigger
├── datasets/                  # Auto-generated demonstration hourly dataset CSV
├── reports/
└── .env.example
```

---

## Local Setup (Windows PowerShell)

### 1. Configure Environment Variables

Copy `.env.example` to `.env` (for backend) and `frontend/.env` (for Vite):

```powershell
Copy-Item .env.example .env
Copy-Item .env.example frontend\.env
```

To enable real Supabase accounts & PostgreSQL persistence:
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase and run the entire script in `supabase/schema.sql`.
3. Copy your **Project URL** and **anon public key** into `frontend/.env` (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).

*(If you leave the placeholder values in `.env` during a quick local review, the Login page offers a clearly labelled **"Continue in Local Demo Mode"** option.)*

### 2. Run the FastAPI Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend API docs will be available at: `http://localhost:8000/docs`

### 3. Run the React Frontend (in a second PowerShell terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Testing Commands (Windows PowerShell)

### Backend Pytest Suite
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build & TypeScript Check
```powershell
cd frontend
npm run build
```

---

## Hackathon Demo Walkthrough (3 Minutes)

1. **Sign In / Demo Session**: Show real Supabase login/registration or enter Local Demo Mode.
2. **Kurnool Live Dashboard**: Point out CPCB vs US EPA AQI toggle, click several `ⓘ` info buttons, explore the Past 24h vs Forecast trend, Leaflet map, Heatmap, and Watchlist.
3. **24-Hour ML Predictions**: Show the Random Forest MAE/RMSE comparison against the Persistence Baseline and switch between 24h / 48h / 72h horizons.
4. **Traffic Emissions & What-If Simulator**: Adjust vehicle counts, apply a 20% traffic reduction policy, pin scenarios to compare, and explain why tailpipe reductions do not equal a 1:1 ambient AQI drop.
5. **Reports & Profile**: Export a branded PDF report or CSV dataset and view it logged in the user profile.
