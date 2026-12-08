export interface MetricExplanation {
  key: string;
  title: string;
  whatIsIt: string;
  whatNumberMeans: string;
  whereItComesFrom: string;
  unit: string;
  whyItMatters: string;
  learnMore: string;
}

export const METRIC_EXPLANATIONS: Record<string, MetricExplanation> = {
  aqi: {
    key: 'aqi',
    title: 'Air Quality Index (AQI)',
    whatIsIt:
      'A single easy-to-read number that summarizes how clean or polluted the outdoor air is right now.',
    whatNumberMeans:
      'Lower numbers mean cleaner air. Higher numbers mean more pollution: 0–50 is Good, 51–100 is Satisfactory (Indian CPCB), 101–200 is Moderate, and above 200 is Poor or worse.',
    whereItComesFrom:
      'Calculated from key air pollutants such as fine dust (PM2.5), coarse dust (PM10), nitrogen dioxide (NO₂), ozone (O₃), sulphur dioxide (SO₂), and carbon monoxide (CO).',
    unit: 'Index score (0–500; Indian CPCB and US EPA scales are shown separately)',
    whyItMatters:
      'It helps you decide in seconds whether outdoor exercise is comfortable or whether children and sensitive groups should take precautions.',
    learnMore:
      'Indian CPCB National AQI takes the highest sub-index among available pollutants using 24-hour/8-hour/1-hour breakpoints. US EPA AQI uses separate federal breakpoints and category names. BreatheIQ never mixes the two scales.',
  },
  pm2_5: {
    key: 'pm2_5',
    title: 'Fine Dust (PM2.5)',
    whatIsIt:
      'Tiny airborne solid particles and liquid droplets measuring 2.5 micrometres or smaller — about 30 times thinner than a human hair.',
    whatNumberMeans:
      'More micrograms per cubic metre (µg/m³) means more invisible fine dust in every breath you take. Below 30 µg/m³ is considered low under Indian CPCB standards.',
    whereItComesFrom:
      'Vehicle exhaust, diesel trucks and buses, wood or crop burning, power plants, and cooking smoke.',
    unit: 'µg/m³ (micrograms per cubic metre of air)',
    whyItMatters:
      'Because PM2.5 is so small, it can travel deep into the lungs and enter the bloodstream, affecting breathing and heart health.',
    learnMore:
      'WHO 2021 24-hour guideline is 15 µg/m³; India CPCB 24-hour National Ambient Air Quality Standard (NAAQS) is 60 µg/m³.',
  },
  pm10: {
    key: 'pm10',
    title: 'Coarse Dust (PM10)',
    whatIsIt:
      'Inhalable dust and airborne particles measuring 10 micrometres or smaller.',
    whatNumberMeans:
      'Higher values mean visibly dustier air. Under Indian CPCB standards, up to 50 µg/m³ is Good and 51–100 µg/m³ is Satisfactory.',
    whereItComesFrom:
      'Road dust kicked up by traffic, construction sites, unpaved roads, quarrying, pollen, and dry wind.',
    unit: 'µg/m³ (micrograms per cubic metre)',
    whyItMatters:
      'Coarse dust can irritate your eyes, nose, and throat and trigger coughing or asthma flare-ups.',
    learnMore:
      'Particles between 2.5 µm and 10 µm mostly settle in the upper respiratory tract (nose, throat, and bronchi), unlike PM2.5 which reaches the alveoli.',
  },
  no2: {
    key: 'no2',
    title: 'Nitrogen Dioxide (NO₂)',
    whatIsIt:
      'A reactive gas commonly produced whenever fuel is burned in vehicle engines or generators.',
    whatNumberMeans:
      'Low values (under 40 µg/m³) indicate low nearby combustion exhaust. Levels rise near busy intersections and rush-hour traffic.',
    whereItComesFrom:
      'Cars, motorcycles, trucks, buses, diesel generators, and industrial boilers.',
    unit: 'µg/m³ (micrograms per cubic metre)',
    whyItMatters:
      'Breathing NO₂ can irritate airways, make asthma worse, and help create ground-level ozone in sunny weather.',
    learnMore:
      'NO₂ is a primary component of urban NOx emissions. Sunlight breaks down NO₂ to form atomic oxygen, which reacts with O₂ to generate tropospheric ozone (O₃).',
  },
  co: {
    key: 'co',
    title: 'Carbon Monoxide (CO)',
    whatIsIt:
      'A colourless, odourless gas formed when fuels like petrol, diesel, or wood burn incompletely.',
    whatNumberMeans:
      'Outdoor ambient levels are typically a few hundred µg/m³ (under 1,000 µg/m³ = 1 mg/m³). Higher levels occur near idling traffic.',
    whereItComesFrom:
      'Idling engines in traffic jams, older two-stroke or poorly tuned vehicles, and open burning.',
    unit: 'µg/m³ (1,000 µg/m³ equals 1 mg/m³)',
    whyItMatters:
      'High concentrations reduce the amount of oxygen your blood can carry to your heart and brain.',
    learnMore:
      'CO binds to haemoglobin roughly 200 times more strongly than oxygen, forming carboxyhaemoglobin. Outdoor dilution usually keeps levels below acute indoor toxicity, though traffic corridors experience elevated spikes.',
  },
  o3: {
    key: 'o3',
    title: 'Ground-Level Ozone (O₃)',
    whatIsIt:
      'An invisible gas formed near the ground when sunlight reacts with vehicle exhaust and chemical vapours.',
    whatNumberMeans:
      'Often highest on bright, warm afternoons. Under Indian CPCB standards, 0–50 µg/m³ is Good and 51–100 µg/m³ is Satisfactory.',
    whereItComesFrom:
      'Not emitted directly by tailpipes — instead formed in sunlit air from nitrogen oxides (NOx) and volatile organic compounds (VOCs).',
    unit: 'µg/m³ (micrograms per cubic metre)',
    whyItMatters:
      'Ground-level ozone can cause throat irritation, coughing, and chest tightness during afternoon outdoor activity.',
    learnMore:
      'Unlike stratospheric ozone (the protective ozone layer high above Earth), tropospheric ozone at breathing height is a strong respiratory oxidant.',
  },
  so2: {
    key: 'so2',
    title: 'Sulphur Dioxide (SO₂)',
    whatIsIt:
      'A sharp-smelling gas released when fuels containing sulphur, such as coal or heavy diesel, are burned.',
    whatNumberMeans:
      'Low readings (below 40 µg/m³) are typical away from heavy industry. Spikes can point to industrial fuel burning.',
    whereItComesFrom:
      'Coal-fired power plants, brick kilns, industrial boilers, and high-sulphur diesel engines.',
    unit: 'µg/m³ (micrograms per cubic metre)',
    whyItMatters:
      'Can quickly narrow airways in people with asthma and combines with moisture to form fine particulate haze.',
    learnMore:
      'In the atmosphere, SO₂ oxidizes into sulphate aerosols (SO₄²⁻), which contribute directly to secondary PM2.5 mass.',
  },
  temperature: {
    key: 'temperature',
    title: 'Air Temperature',
    whatIsIt: 'How warm or cool the outdoor air is near ground level.',
    whatNumberMeans:
      'Measured in degrees Celsius (°C) or Fahrenheit (°F), switchable anytime in Settings.',
    whereItComesFrom:
      'Sunshine, seasonal weather patterns, and heat stored in city roads and buildings.',
    unit: '°C or °F',
    whyItMatters:
      'Warm sunny afternoons speed up ozone formation, while cool nights can trap smoke and exhaust close to the ground.',
    learnMore:
      'Nocturnal temperature inversions suppress vertical atmospheric mixing, trapping surface emissions in a shallow boundary layer until morning heating breaks the inversion.',
  },
  humidity: {
    key: 'humidity',
    title: 'Relative Humidity',
    whatIsIt:
      'The percentage of moisture (water vapour) in the air compared to the maximum amount the air could hold at that temperature.',
    whatNumberMeans:
      '0% is completely dry air; 100% means the air is saturated (fog or rain is likely).',
    whereItComesFrom:
      'Evaporation from soil and water bodies, rainfall, and passing weather systems.',
    unit: '% (percentage)',
    whyItMatters:
      'High humidity can cause tiny dust particles to absorb water, swell, and linger longer in calm air.',
    learnMore:
      'Hygroscopic growth of inorganic aerosols (nitrates, sulphates) increases light scattering and perceived haze when relative humidity exceeds ~70%.',
  },
  wind_speed: {
    key: 'wind_speed',
    title: 'Wind Speed',
    whatIsIt: 'How fast the outdoor air is moving across your city.',
    whatNumberMeans:
      'Low wind (under 6 km/h) means stagnant air where pollution can build up; brisk wind (above 15 km/h) helps blow pollution away.',
    whereItComesFrom: 'Regional weather pressure differences across the landscape.',
    unit: 'km/h (kilometres per hour)',
    whyItMatters:
      'Wind acts like a natural broom that disperses vehicle exhaust and dust, though it does not eliminate the pollution at its source.',
    learnMore:
      'Measured at standard 10 m meteorological mast height. Dispersion rate is roughly proportional to wind speed and planetary boundary layer depth.',
  },
  emission_factor: {
    key: 'emission_factor',
    title: 'Emission Factor',
    whatIsIt:
      'An estimated average amount of pollution or greenhouse gas released by one vehicle for every kilometre it travels.',
    whatNumberMeans:
      'A higher number means that vehicle type emits more per kilometre (for example, a heavy diesel truck emits much more per km than a small scooter).',
    whereItComesFrom:
      'Illustrative fleet averages inspired by Indian ARAI and European EEA reference tests. You can edit these numbers anytime.',
    unit: 'g CO₂-eq / km (grams per kilometre)',
    whyItMatters:
      'Multiplying Vehicles × Distance × Emission Factor lets you estimate total road-segment emissions without needing tailpipe sensors on every car.',
    learnMore:
      'In real traffic, emission factors vary with vehicle age, engine tuning, speed, congestion idling, road grade, and fuel quality. BreatheIQ labels default values as illustrative assumptions.',
  },
  prediction: {
    key: 'prediction',
    title: 'Air Quality Prediction',
    whatIsIt:
      'An educated computer estimate of what fine dust (PM2.5) and AQI might look like over the next 24 to 72 hours.',
    whatNumberMeans:
      'The main line shows the most likely level; the shaded band shows the uncertainty range where actual readings may land.',
    whereItComesFrom:
      'Generated by a Scikit-learn Random Forest model using recent air-quality levels, time of day, and forecasted weather.',
    unit: 'µg/m³ (PM2.5) and Indian CPCB AQI',
    whyItMatters:
      'Helps you plan tomorrow’s outdoor school activities, commute, or exercise ahead of time.',
    learnMore:
      'The current model is trained on a demonstration hourly dataset in datasets/kurnool_air_quality_sample.csv and seeded iteratively with Open-Meteo hourly weather forecasts.',
  },
  model_accuracy: {
    key: 'model_accuracy',
    title: 'Model Accuracy & Baseline Comparison',
    whatIsIt:
      'A test score showing how close the forecasting model came to real values on past test hours it had never seen before.',
    whatNumberMeans:
      'We compare our machine-learning model against a simple rule ("tomorrow’s hour equals the previous hour"). Lower error numbers mean better accuracy.',
    whereItComesFrom:
      'Measured on the final 20% of chronological test data after training on the earlier 80%.',
    unit: 'MAE & RMSE in µg/m³',
    whyItMatters:
      'Comparing against a simple baseline proves honestly whether machine learning actually helps, rather than guessing blindly.',
    learnMore:
      'Chronological splitting prevents data leakage from future hours into the past. All reported metrics here come from the demonstration dataset test split.',
  },
  mae: {
    key: 'mae',
    title: 'Mean Absolute Error (MAE)',
    whatIsIt: 'On average, how far are the predictions from the actual values?',
    whatNumberMeans:
      'For example, an MAE of 2.2 µg/m³ means the model’s hourly PM2.5 prediction was off by about 2.2 µg/m³ on average. Smaller is better.',
    whereItComesFrom:
      'Calculated by averaging the absolute difference between predicted and actual test values.',
    unit: 'µg/m³',
    whyItMatters:
      'Gives an intuitive, everyday measure of typical forecast error without technical jargon.',
    learnMore:
      'MAE = (1/n) Σ |y_actual − y_pred|. Unlike RMSE, MAE weights every hourly error linearly.',
  },
  rmse: {
    key: 'rmse',
    title: 'Root Mean Squared Error (RMSE)',
    whatIsIt: 'A measure of prediction error that gives more weight to larger mistakes.',
    whatNumberMeans:
      'Always equal to or slightly higher than MAE. If RMSE is much larger than MAE, the model occasionally makes big misses during sudden spikes.',
    whereItComesFrom:
      'Calculated by squaring each error, averaging them, and taking the square root.',
    unit: 'µg/m³',
    whyItMatters:
      'Important in air quality because missing a sudden pollution spike matters more for public health than a tiny 1-point drift.',
    learnMore:
      'RMSE = sqrt((1/n) Σ (y_actual − y_pred)²). Penalizes large outliers quadratically before taking the square root.',
  },
  map_filter: {
    key: 'map_filter',
    title: 'Filter Map Points',
    whatIsIt:
      'A quick search filter that narrows down the square markers already shown inside the current city map.',
    whatNumberMeans:
      'Each square marker on the map shows that zone’s estimated Indian CPCB AQI score. Matching markers stay visible while others are hidden.',
    whereItComesFrom:
      'Filters the 5 zone markers for your selected city (City Center, Highway Corridor, Central Junction, Industrial Perimeter, and Greenbelt Zone). To switch to a different city, use the city search button in the top bar.',
    unit: 'Type words like "Highway", "Industrial", "Greenbelt", or "Modelled"',
    whyItMatters:
      'Helps you focus on specific urban environments—such as busy road corridors versus quiet green residential zones—without crowding the map.',
    learnMore:
      'Solid-border markers represent Open-Meteo regional CAMS model grid estimates; dashed-border markers are illustrative simulated urban corridor scenarios, not physical ground sensors.',
  },
};
