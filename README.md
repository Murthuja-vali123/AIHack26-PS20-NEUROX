 BreatheIQ – Forecast the Air, Simulate the Policy

AI Internal Hackathon 2026 | PS-20 – Urban Air Quality Forecasting & Policy Simulator

 Team:   NEUROX  
 College: G. Pullaiah College of Engineering and Technology (Autonomous)

---

1. Project Overview

BreatheIQ is an AI-powered Urban Air Quality Forecasting and Policy Simulation platform designed to help city authorities predict air pollution levels and make better pollution-control decisions.

The platform forecasts the Air Quality Index (AQI) 24, 48 and 72 hours in advance for multiple cities. It also explains the factors influencing the forecast, provides health advisories based on AQI categories, and allows authorities to simulate the possible impact of pollution-control policies.

BreatheIQ aims to help authorities take preventive action before air pollution reaches dangerous levels.

### Our Goal

To forecast air quality before pollution peaks and help authorities understand the possible impact of preventive actions.

---

## 2. Problem Statement

**Problem ID:** PS-20  
**Problem Title:** Urban Air Quality Forecasting & Policy Simulator  
**Theme:** Public Services, Agri & Sustainability

City authorities need to issue health advisories and decide on preventive measures, such as traffic restrictions, before pollution levels reach dangerous levels.

However, they need reliable AQI forecasts and a way to understand how different policy decisions may affect future air quality.

BreatheIQ addresses this problem through:

- Multi-city AQI forecasting.
- Pollutant-wise forecast explanations.
- AQI-based health advisories.
- What-if policy simulation.
- Map-based air quality visualization.

---

## 3. Proposed Solution

BreatheIQ combines historical air quality data, machine learning and explainable AI to provide future AQI predictions.

The platform uses LightGBM models to forecast AQI at three different time horizons: 24 hours, 48 hours and 72 hours.

SHAP (SHapley Additive exPlanations) is used to understand which factors influence the predictions.

An AQI health advisory module communicates pollution-related health risks in English and Telugu.

The what-if simulator allows users to test hypothetical traffic emission reduction scenarios and compare the resulting AQI forecasts.

The complete system is presented through an interactive dashboard.

---

## 4. Core Features

### 4.1 Multi-City AQI Forecasting

- Forecasts AQI for seven Indian cities.
- Predicts AQI 24, 48 and 72 hours ahead.
- Uses LightGBM machine learning models.
- Displays forecast results through dashboard charts.
- Compares model performance against a persistence baseline.

**Supported Cities:**

1. Ahmedabad
2. Amaravati
3. Chandigarh
4. Delhi
5. Guwahati
6. Patna
7. Visakhapatnam

### 4.2 Pollutant-wise Explanation

BreatheIQ uses SHAP (TreeExplainer) to explain the factors influencing AQI predictions.

- Identifies important prediction factors.
- Explains which factors increase or decrease the forecast.
- Supports pollutant-wise interpretation.
- Helps users understand the model's predictions.

**Pollutants considered:**

- PM2.5
- PM10
- NO₂
- SO₂
- CO
- O₃

### 4.3 AQI-Based Health Advisory

The health advisory module follows Indian CPCB National AQI categories.

| AQI Range | Category | Colour |
|---|---|---|
| 0–50 | Good | Green |
| 51–100 | Satisfactory | Light Green |
| 101–200 | Moderate | Yellow |
| 201–300 | Poor | Orange |
| 301–400 | Very Poor | Red |
| 401–500 | Severe | Maroon |

Features:

- Provides health advisories based on AQI levels.
- Communicates possible health risks.
- Provides simple English and Telugu messages.
- Helps the public understand necessary precautions.

**Source Code:** `src/advisory.py`

### 4.4 What-if Policy Simulator

The what-if simulator allows authorities to explore hypothetical pollution-control scenarios.

**Example scenario:**

What happens if traffic emissions are reduced by 20%?

The simulator:

1. Takes the selected traffic reduction percentage.
2. Applies assumed traffic contribution shares to pollutants.
3. Calculates the reduced pollutant values.
4. Adjusts recent AQI history using the average reduction.
5. Feeds the adjusted values into the trained forecasting model.
6. Generates a new AQI forecast.
7. Compares the original and simulated forecasts.

**Important Note:**

Traffic contribution values are simulated assumptions, not actual traffic measurements.

| Pollutant | Assumed Traffic Share |
|---|---:|
| NO₂ | 50% |
| CO | 60% |
| PM2.5 | 30% |
| PM10 | 20% |

The calculation used is:

`New Value = Old Value × (1 - Traffic Share × Traffic Cut)`

These assumptions can be modified in:

`src/simulator_assumptions.py`

**Source Code:** `src/simulator.py`

### 4.5 Map-Based Dashboard

The dashboard provides a geographical view of air quality information.

- Displays multiple cities.
- Visualizes AQI levels.
- Helps users compare pollution conditions.
- Supports understanding of air quality across different locations.

---

## 5. System Workflow

The BreatheIQ system follows the workflow below:

1. Collect historical air quality data.
2. Prepare and preprocess the collected data.
3. Use the available gap-filled station observations.
4. Generate city-level daily data.
5. Extract AQI lags, pollutant and calendar features.
6. Train LightGBM forecasting models.
7. Generate 24-hour, 48-hour and 72-hour AQI forecasts.
8. Explain forecast contributions using SHAP.
9. Generate AQI-based health advisories.
10. Run hypothetical traffic emission reduction scenarios.
11. Display forecasts and simulation results on the dashboard.

---

## 6. System Architecture

The BreatheIQ architecture follows this data flow:

```text
       AIR QUALITY DATA
        (CPCB 2015–2020)
               |
               |
               v
     DATA PREPROCESSING
               |
               |
               v
    CITY-LEVEL DAILY DATA
               |
               |
               v
      FEATURE ENGINEERING
   (AQI Lags, Pollutants,
      Calendar Features)
               |
               |
               v
       LIGHTGBM MODEL
               |
               |
        +------+------+
        |      |      |
        v      v      v
      24H     48H    72H
     FORECAST FORECAST FORECAST
        |      |      |
        +------+------+
               |
       +-------+--------+
       |       |        |
       v       v        v
      SHAP   HEALTH   WHAT-IF
      EXPLAIN ADVISORY SIMULATOR
       |       |        |
       +-------+--------+
               |
               v
       STREAMLIT DASHBOARD
               |
               v
         FOLIUM MAP
```

---

## 7. Dataset Information

### 7.1 Air Quality Dataset

**Dataset:** Air Quality Data in India  
**Source:** Central Pollution Control Board (CPCB) / Kaggle  
**Data Period:** 2015–2020  
**Purpose:** Used for historical air quality information, AQI values and pollutant features.

The available station data is averaged at the city level to generate daily observations.

The dataset used for the forecasting model is already gap-filled.

AQI values above 500 are capped at 500.

**Dataset Link:** https://power.larc.nasa.gov/parameters/

**Dataset Licence:** [ADD ACTUAL DATASET LICENCE]

### 7.2 Weather Dataset

**Dataset:** NASA POWER Weather Data  
**Source:** NASA POWER

**Purpose:** Weather information is identified as a project data source.

[Confirm the actual weather variables and whether they are integrated into the trained forecasting model before describing them as model inputs.]

**Dataset Link:** [ADD ACTUAL NASA POWER DATA URL]

**Usage Terms:** Refer to the applicable NASA POWER data usage terms.

### 7.3 Simulated Emission Scenarios

**Dataset:** Simulated Emission-Reduction Scenarios  
**Source:** Generated by our team.

**Purpose:** Used to test hypothetical traffic emission reduction policies.

The simulator uses assumed traffic contribution percentages for different pollutants.

These values are scenario assumptions and not real-world traffic measurements.

**Generator / Assumptions Script:**

`src/simulator_assumptions.py`

---

## 8. Forecast Model

BreatheIQ uses LightGBM models to predict future AQI levels.

### Model Details

- Algorithm: LightGBM
- Forecast Horizons: 24h, 48h and 72h
- Data Frequency: Daily
- City-Level Data: Seven Indian cities
- Features: AQI lags, pollutants and calendar features
- Evaluation: Time-based train-test split

### Training and Testing Strategy

A time-based split is used to evaluate the forecasting model.

- Training data: Before 2019-07-01
- Testing data: After 2019-07-01

This approach evaluates the model using later observations rather than randomly mixing past and future data.

### Baseline Model

The forecasting model is compared against a persistence baseline.

**Persistence Baseline:**

Tomorrow's AQI = Today's AQI.

### Initial Evaluation Result

At the 24-hour forecasting horizon:

| Model | RMSE |
|---|---:|
| Persistence Baseline | 44.6 |
| LightGBM | 36.1 |

The LightGBM model achieves a lower RMSE than the persistence baseline.

**Results File:** `models/results.csv`

The 48-hour and 72-hour evaluation results should be reported using the actual values from the results file.

---

## 9. Explainable AI

BreatheIQ uses SHAP (SHapley Additive exPlanations) with TreeExplainer.

SHAP helps explain individual model predictions by showing the contribution of different input features.

It identifies factors that push the forecast towards higher or lower AQI values.

**Implementation:** `src/explain.py`

---

## 10. Technology Stack

The project uses the following technologies:

| Category | Technology |
|---|---|
| Programming Language | Python |
| Data Processing | Pandas |
| Machine Learning | LightGBM |
| Time-Series Analysis | Statsmodels |
| Explainable AI | SHAP |
| Dashboard | Streamlit |
| Map Visualization | Folium |
| Dataset Source | CPCB |
| Weather Data Source | NASA POWER |

Only retain technologies and data sources that are actually integrated into the final implementation.

---

## 11. Project Structure

The following is the intended repository organization. Update it to match the actual GitHub files and folders.

```text
BreatheIQ/
│
├── app/
│   └── dashboard.py
│
├── src/
│   ├── advisory.py
│   ├── explain.py
│   ├── simulator.py
│   ├── simulator_assumptions.py
│   └── [forecasting model files]
│
├── data/
│   ├── raw/
│   ├── processed/
│   └── simulated/
│
├── models/
│   └── results.csv
│
├── notebooks/
│   └── model_training.ipynb
│
├── docs/
│   ├── architecture.png
│   └── screenshots/
│
├── tests/
│
├── requirements.txt
├── .env.example
└── README.md
```

---

## 12. Installation and Execution

### Prerequisites

- Python 3.10 or compatible project version.
- Git installed.
- CPU-based laptop.
- Internet connection for repository cloning and any required data downloads.

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the Project Folder

```bash
cd BreatheIQ
```

### Step 3: Install Required Libraries

```bash
pip install -r requirements.txt
```

### Step 4: Run the Application

```bash
streamlit run app/dashboard.py
```

**Note:** Update the application entry point and commands according to the actual repository structure.

---

## 13. Model Evaluation and Success Metrics

BreatheIQ evaluates its forecasting performance using the metrics specified in PS-20.

| Metric | Purpose |
|---|---|
| RMSE | Measures AQI forecasting error |
| MAE | Measures average absolute forecasting error |
| AQI Category Forecast Accuracy | Measures correct AQI category predictions |
| Advisory Lead Time | Measures how many hours in advance advisories can be issued |

### Baseline Comparison

The LightGBM model is compared against a persistence baseline.

The initial 24-hour RMSE comparison is:

- LightGBM RMSE: 36.1
- Persistence RMSE: 44.6

### Additional Evaluation

The following results should be added after actual testing:

- 48-hour RMSE and MAE.
- 72-hour RMSE and MAE.
- AQI category forecasting accuracy.
- Advisory lead time.
- Total CPU execution time.
- Missing station data handling results.

**Complete Evaluation Results:** `models/results.csv`

---

## 14. Application Screenshots

Add actual screenshots of the completed BreatheIQ application below.

### 1. Main Dashboard

<img width="1600" height="757" alt="dashboard" src="https://github.com/user-attachments/assets/76937d20-0310-40f8-aa88-e401368baf92" />


### 2. Multi-City AQI Map

<img width="1290" height="813" alt="MAPS" src="https://github.com/user-attachments/assets/8859abd7-3de0-40b3-a993-b499d56aceaa" />


### 3. AQI Forecast Results

<img width="1600" height="753" alt="forecast(24)" src="https://github.com/user-attachments/assets/b23208e1-a90e-44be-93d6-89d1961f4b4e" />
<img width="1600" height="752" alt="forecast(48)" src="https://github.com/user-attachments/assets/ffd7914f-3ceb-4fde-b9d6-e60cc241bd11" />
<img width="1600" height="755" alt="forecast(72)" src="https://github.com/user-attachments/assets/ada09995-d4c2-47a5-9109-9a0100937bc8" />

### 4. Pollutant-wise Explanation

<img width="1600" height="762" alt="pollution" src="https://github.com/user-attachments/assets/b9eb75a0-0143-423c-877b-3b3cbca63bb9" />

### 5. Health Advisory

<img width="1600" height="765" alt="health" src="https://github.com/user-attachments/assets/380786d4-69c4-4e84-a5b8-881c319c905f" />


### 6. What-if Policy Simulator

<img width="1600" height="757" alt="policy" src="https://github.com/user-attachments/assets/7e8beffb-7910-46ad-8787-4be96ef56252" />


### 7. Before-and-After Simulation Results

<img width="1600" height="757" alt="before" src="https://github.com/user-attachments/assets/24f3a08d-97d6-4c7d-8d47-0dbadcd899ac" />
<img width="1600" height="755" alt="after" src="https://github.com/user-attachments/assets/c542f261-2e18-4621-93b6-25baec995172" />


---

## 15. Team Details

**Team Name:** NEUROX

**Problem Statement:** PS-20 – Urban Air Quality Forecasting & Policy Simulator

**Team Lead:** Shaik Murthuja Maqbul Hussain Vali

### Team Members

| Member Name | Roll Number | College |
|---|---|---|
| Murthuja | 25ATA05303 | GPCET |
| Keerthi | 25ATA05065 | GPCET |
| Emmanuel | 25ATA05294 | GPCET |
| Deepthi | 24ATA31109 | GPCET |
| Lokesh | 25ATA05264 | GPCET |
| Vasu  |  25ATA05309 | GPEET |

**College:** G. Pullaiah College of Engineering and Technology (Autonomous)

---

## 16. Future Enhancements

- Integrate real-time air quality information.
- Improve forecasting accuracy using additional environmental features.
- Include more Indian cities.
- Improve the policy simulator using real traffic emission measurements.
- Add pollution-source prioritization.
- Improve map-based pollution visualization.
- Provide more detailed public health recommendations.

---

## 17. References

1. Central Pollution Control Board (CPCB) – Air Quality Data in India.
2. NASA POWER – Weather Data.
3. LightGBM – Machine Learning Framework.
4. SHAP – Explainable AI Framework.
5. Streamlit – Interactive Dashboard Framework.
6. Folium – Interactive Map Visualization.

Add the exact dataset URLs, applicable licences and additional references used in the implementation.

---

## 18. Conclusion

BreatheIQ provides an AI-powered approach to urban air quality forecasting and policy simulation.

By combining LightGBM forecasting, SHAP explanations, AQI-based health advisories and hypothetical emission-reduction scenarios, the platform helps city authorities understand future pollution conditions and explore preventive measures.

BreatheIQ aims to support smarter environmental decisions and contribute towards healthier and cleaner cities.

---

**BreatheIQ – Forecast the Air, Simulate the Policy.** 🌫️
