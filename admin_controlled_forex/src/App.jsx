import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import LandingPage          from './pages/LandingPage';
import ConnectAccountPage   from './pages/ConnectAccountPage';
import UserLoginPage        from './pages/UserLoginPage';
import RegisterPage         from './pages/RegisterPage';
import AdminLoginPage       from './pages/AdminLoginPage';
import PricingPage          from './pages/PricingPage';
import Dashboard            from './pages/Dashboard';
import UserDashboard        from './pages/UserDashboard';
import ProtectedRoute       from './components/ProtectedRoute';
import { jwtDecode } from 'jwt-decode';
import toast from 'react-hot-toast';

function AppContent() {
  const navigate = useNavigate();

  useEffect(() => {
    // 🧠 ROLE-BASED AUTO-REDIRECT (Only from Root)
    const token = localStorage.getItem('token');

    if (token && window.location.pathname === '/') {
      try {
        const decoded = jwtDecode(token);
        const userData = JSON.parse(localStorage.getItem('user') || '{}');
        
        if (decoded.role === 'admin') {
          navigate('/admin-dashboard', { replace: true });
        } else if (userData.plan_status === 'active') {
          navigate('/user-dashboard', { replace: true });
        } else {
          navigate('/pricing', { replace: true });
        }
      } catch (e) {
        localStorage.removeItem('token');
      }
    }
  }, [navigate]);

  return (
    <Routes>
      {/* PUBLIC ROUTES */}
      <Route path="/"         element={<LandingPage />} />
      <Route path="/pricing"  element={<PricingPage />} />
      <Route path="/login"    element={<UserLoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/signup"   element={<RegisterPage />} />

      {/* USER ROUTES (Guarded by ProtectedRoute) */}
      <Route path="/user-dashboard" element={
        <ProtectedRoute role="user">
          <UserDashboard />
        </ProtectedRoute>
      } />
      
      {/* Connect Account — requires login but not necessarily active sub yet */}
      <Route path="/connect-account" element={
        <ProtectedRoute role="user">
          <ConnectAccountPage />
        </ProtectedRoute>
      } />

      {/* ADMIN ROUTES (Guarded by ProtectedRoute) */}
      <Route path="/admin-login" element={<AdminLoginPage />} />
      <Route path="/admin"       element={<AdminLoginPage />} />
      <Route path="/admin-dashboard" element={
        <ProtectedRoute role="admin">
          <Dashboard />
        </ProtectedRoute>
      } />

      {/* Fallbacks / Compatibility */}
      <Route path="/dashboard" element={<ProtectedRoute role="admin"><Dashboard /></ProtectedRoute>} />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
