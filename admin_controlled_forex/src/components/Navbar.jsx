import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Bot, LayoutDashboard, LogOut, LogIn, UserPlus, ShieldCheck, LineChart, CreditCard, Settings } from 'lucide-react';

const Navbar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = user.role === 'admin';
  const isUser = user.role === 'user';

  const logout = () => {
    localStorage.clear();
    navigate(isAdmin ? '/admin-login' : '/login');
  };

  const NavLink = ({ to, icon: Icon, label, active }) => (
    <Link to={to} style={{
      display: 'flex', alignItems: 'center', gap: 8,
      color: active ? '#00d68f' : '#6b7fa3',
      textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600,
      padding: '8px 16px', borderRadius: 10,
      background: active ? 'rgba(0,214,143,0.1)' : 'transparent',
      transition: 'all 0.2s'
    }}>
      <Icon size={18} />
      {label}
    </Link>
  );

  return (
    <nav style={{
      height: 72, background: 'rgba(13,18,32,0.8)', backdropFilter: 'blur(16px)',
      borderBottom: '1px solid #1e2d45', position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', height: '100%', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bot color="#00d68f" size={28} />
            <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#e8edf5' }}>
              Quant<span style={{ color: '#00d68f' }}>{isAdmin ? 'Admin' : 'Bot'}</span>
            </span>
          </Link>
        </div>

        {/* Dynamic Nav Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {token ? (
            <>
              {isUser ? (
                <>
                  <NavLink to="/user-dashboard" icon={LayoutDashboard} label="Dashboard" active={pathname === '/user-dashboard'} />
                  <NavLink to="/connect-account" icon={LineChart} label="Trading" active={pathname === '/connect-account'} />
                  <NavLink to="/pricing" icon={CreditCard} label="Subscription" active={pathname === '/pricing'} />
                  <NavLink to="/user-dashboard#settings" icon={Settings} label="Settings" />
                </>
              ) : (
                <NavLink to="/admin-dashboard" icon={ShieldCheck} label="Admin Panel" active={pathname === '/admin-dashboard'} />
              )}
            </>
          ) : (
            <>
              <NavLink to="/#how-it-works" icon={LayoutDashboard} label="Features" />
              <NavLink to="/pricing" icon={CreditCard} label="Pricing" active={pathname === '/pricing'} />
            </>
          )}
        </div>

        {/* Auth Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {token ? (
            <button onClick={logout} style={logoutBtnStyle}>
              <LogOut size={18} /> Logout
            </button>
          ) : (
            <>
              <Link to="/login" style={{ color: '#6b7fa3', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem', marginRight: 15 }}>Login</Link>
              <Link to="/pricing">
                <button style={primaryBtn}>Get Started</button>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

const logoutBtnStyle = {
  background: 'transparent', border: 'none', color: '#6b7fa3', fontWeight: 600, 
  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem'
};

const primaryBtn = {
  background: '#00d68f', color: '#080c14', border: 'none', padding: '10px 20px', 
  borderRadius: 10, fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
  fontFamily: 'Outfit', transition: 'transform 0.2s'
};

export default Navbar;
