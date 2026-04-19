import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { BaseDashboard } from './pages/BaseDashboard';
import { FinanceDashboard } from './pages/FinanceDashboard';
import { HRDashboard } from './pages/HRDashboard';

export const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Route */}
          <Route path="/login" element={<Login />} />
          
          {/* Protected Area Wrapped inside Global UI Layout Frame */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              
              {/* Base Employee Operations Route */}
              <Route path="/employee" element={<BaseDashboard />} />

              {/* Secure HR Directory Area */}
              <Route element={<ProtectedRoute allowedRoles={['Admin', 'HR']} />}>
                <Route path="/hr" element={<HRDashboard />} />
              </Route>
              
              {/* Secure High-Level Finance Executive Area */}
              <Route element={<ProtectedRoute allowedRoles={['Admin', 'Finance']} />}>
                <Route path="/finance" element={<FinanceDashboard />} />
              </Route>

              {/* Automatic Fallback Routing Strategy */}
              <Route path="/" element={<Navigate to="/employee" replace />} />
              <Route path="*" element={<Navigate to="/employee" replace />} />
              
            </Route>
          </Route>

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
