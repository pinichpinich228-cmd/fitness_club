import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Spin } from 'antd';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SchedulePage } from './pages/SchedulePage';
import { ClientsPage } from './pages/ClientsPage';
import { TrainersPage } from './pages/TrainersPage';
import { MembershipsPage } from './pages/MembershipsPage';
import { ClubsPage } from './pages/ClubsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ClientLayout } from './pages/Client/ClientLayout';
import { ClientDashboard } from './pages/Client/ClientDashboard';
import { ClientSchedule } from './pages/Client/ClientSchedule';
import { ClientBookings } from './pages/Client/ClientBookings';
import { ClientMembership } from './pages/Client/ClientMembership';
import { ClientClubs } from './pages/Client/ClientClubs';
import { ClientTrainers } from './pages/Client/ClientTrainers';
import { ClientFamily } from './pages/Client/ClientFamily';
import { ClientNotifications } from './pages/Client/ClientNotifications';
import { ClientProfile } from './pages/Client/ClientProfile';
import { RoleSelectPage } from './pages/Client/RoleSelectPage';
import { ClientLoginPage, ClientRegisterPage } from './pages/Client/ClientAuthPage';
import { GuestLayout } from './pages/Guest/GuestLayout';
import { GuestHome } from './pages/Guest/GuestHome';
import { GuestClubs } from './pages/Guest/GuestClubs';
import { GuestSchedule } from './pages/Guest/GuestSchedule';
import { GuestTrainers } from './pages/Guest/GuestTrainers';
import { GuestTrainerProfile } from './pages/Guest/GuestTrainerProfile';

const LoadingScreen: React.FC = () => (
  <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <Spin size="large" />
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role_code === 'CLIENT') {
    return <Navigate to="/client" replace />;
  }

  return <>{children}</>;
};

const ClientProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/client/login" replace />;
  }

  if (user.role_code !== 'CLIENT') {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};

const HomeGate: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <GuestHome />;
  }

  return <Navigate to={user.role_code === 'CLIENT' ? '/client' : '/admin'} replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestLayout />}>
            <Route index element={<HomeGate />} />
            <Route path="clubs" element={<GuestClubs />} />
            <Route path="schedule" element={<GuestSchedule />} />
            <Route path="trainers" element={<GuestTrainers />} />
            <Route path="trainers/:id" element={<GuestTrainerProfile />} />
          </Route>

          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RoleSelectPage />} />
          <Route path="/client/register" element={<ClientRegisterPage />} />
          <Route path="/client/login" element={<ClientLoginPage />} />

          <Route
            path="/client"
            element={
              <ClientProtectedRoute>
                <ClientLayout />
              </ClientProtectedRoute>
            }
          >
            <Route index element={<ClientDashboard />} />
            <Route path="dashboard" element={<ClientDashboard />} />
            <Route path="schedule" element={<ClientSchedule />} />
            <Route path="bookings" element={<ClientBookings />} />
            <Route path="membership" element={<ClientMembership />} />
            <Route path="clubs" element={<ClientClubs />} />
            <Route path="trainers" element={<ClientTrainers />} />
            <Route path="family" element={<ClientFamily />} />
            <Route path="notifications" element={<ClientNotifications />} />
            <Route path="profile" element={<ClientProfile />} />
          </Route>

          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="trainers" element={<TrainersPage />} />
            <Route path="memberships" element={<MembershipsPage />} />
            <Route path="clubs" element={<ClubsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
