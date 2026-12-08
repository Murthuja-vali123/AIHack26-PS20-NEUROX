import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { VoiceAssistantWidget } from './components/VoiceAssistantWidget';
import { AuthProvider } from './contexts/AuthContext';
import { VoiceAssistantProvider } from './contexts/VoiceAssistantContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AboutPage } from './pages/AboutPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HotspotsPage } from './pages/HotspotsPage';
import { LoginPage } from './pages/LoginPage';
import { PredictionsPage } from './pages/PredictionsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrafficEmissionsPage } from './pages/TrafficEmissionsPage';
import { WhatIfPage } from './pages/WhatIfPage';

export function App() {
  return (
    <AuthProvider>
      <VoiceAssistantProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Public environmental dashboard & tools are open to Guests as well as signed-in users */}
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/predictions" element={<PredictionsPage />} />
              <Route path="/traffic-emissions" element={<TrafficEmissionsPage />} />
              <Route path="/hotspots" element={<HotspotsPage />} />
              <Route path="/what-if" element={<WhatIfPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          <VoiceAssistantWidget />
        </BrowserRouter>
      </VoiceAssistantProvider>
    </AuthProvider>
  );
}

export default App;
