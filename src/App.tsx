import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/shared/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PatientSearch from './pages/PatientSearch';
import Consultation from './pages/Consultation';
import PharmacyInventory from './pages/PharmacyInventory';
import LabOrders from './pages/LabOrders';
import Settings from './pages/Settings';

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) return null;

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />

      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/patients" element={
                  <ProtectedRoute allowedRoles={['Receptionist', 'Doctor', 'Administrator']}>
                    <PatientSearch />
                  </ProtectedRoute>
                } />
                <Route path="/consultations" element={
                  <ProtectedRoute allowedRoles={['Doctor', 'Administrator']}>
                    <Consultation />
                  </ProtectedRoute>
                } />
                <Route path="/pharmacy" element={
                  <ProtectedRoute allowedRoles={['Pharmacist', 'Administrator']}>
                    <PharmacyInventory />
                  </ProtectedRoute>
                } />
                <Route path="/lab" element={
                  <ProtectedRoute allowedRoles={['Lab Technician', 'Doctor', 'Receptionist', 'Administrator']}>
                    <LabOrders />
                  </ProtectedRoute>
                } />
                <Route path="/settings" element={
                  <ProtectedRoute allowedRoles={['Administrator']}>
                    <Settings />
                  </ProtectedRoute>
                } />
                <Route path="*" element={
                  <div style={{ textAlign: 'center', padding: '5rem' }}>
                    <h2 style={{ fontSize: '2rem', fontWeight: 700 }}>404</h2>
                    <p style={{ color: 'var(--text-muted)' }}>Page not found.</p>
                  </div>
                } />
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
};

const App: React.FC = () => (
  <Router>
    <AppRoutes />
  </Router>
);

export default App;
