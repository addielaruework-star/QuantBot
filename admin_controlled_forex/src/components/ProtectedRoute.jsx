import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

const ProtectedRoute = ({ children, role }) => {
  const location = useLocation();
  const token = localStorage.getItem('token');
  
  if (!token) {
    return <Navigate to={role === 'admin' ? '/admin-login' : '/login'} state={{ from: location }} replace />;
  }

  try {
    const decoded = jwtDecode(token);
    const userRole = decoded.role;

    if (role && userRole !== role) {
      const redirectPath = userRole === 'admin' ? '/admin-dashboard' : '/user-dashboard';
      return <Navigate to={redirectPath} replace />;
    }

    return children;
  } catch (err) {
    console.error("Auth Error:", err);
    localStorage.removeItem('token');
    return <Navigate to="/login" replace />;
  }
};

export default ProtectedRoute;
