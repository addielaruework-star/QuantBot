import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Bot, LogOut, Activity, Server, User, CreditCard,
  Play, Pause, RefreshCw, CheckCircle2, AlertCircle,
  Calendar, Zap, LayoutDashboard, Loader2, Shield,
  Mail, Key, Database, ChevronRight, TrendingUp,
  BarChart3, Clock, Lock, Settings, LineChart,
  Copy, Share2, Eye, EyeOff, ShieldCheck, XCircle, Gift
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { jwtDecode } from 'jwt-decode';
import api from '../api/client';
import Navbar from '../components/Navbar';
import PasswordInput from '../components/PasswordInput';
import SubscriptionGate from '../components/SubscriptionGate';
import OverviewTab from '../components/dashboard/OverviewTab';
import TradingTab from '../components/dashboard/TradingTab';
import BillingTab from '../components/dashboard/BillingTab';
import SecurityTab from '../components/dashboard/SecurityTab';
import toast from 'react-hot-toast';

// ─── Main Dashboard ───────────────────────────────────────────────────────────

const UserDashboard = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      const decoded = jwtDecode(token);
      if (decoded.role !== 'user') {
        navigate('/admin-dashboard');
      }
    } catch (e) {
      navigate('/login');
    }
  }, [navigate]);

  const [showPassForm, setShowPassForm] = useState(false);
  const [passForm, setPassForm] = useState({ old: '', new: '', confirm: '' });
  const [passStatus, setPassStatus] = useState({ msg: '', type: '' });
  const [verifying, setVerifying] = useState(false);
  const [gateState, setGateState] = useState('checking'); // checking | subscribed | no-sub
  const [subObj, setSubObj] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // overview | trading | billing | security
  const [copied, setCopied] = useState(false);

  // ✅ PRODUCTION ARCHITECTURE: React Query + Aggregated Endpoint
  const { data: dashboardData = {}, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      try {
        const res = await api.get('/dashboard-data');
        return res.data;
      } catch (err) {
        console.warn("Dashboard API Error (Non-critical):", err.response?.data);
        return { user: {}, clients: [], subscription: null };
      }
    },
    retry: false,
    refetchInterval: 30000
  });

  // ✅ NEW: Fetch Profit History
  const { data: profitHistory = [] } = useQuery({
    queryKey: ['profit-history'],
    queryFn: async () => {
      try {
        const res = await api.get('/user/profit-history');
        return res.data || [];
      } catch (err) {
        console.warn("History API Error (Muted):", err.response?.data);
        return [];
      }
    },
    retry: false,
    refetchInterval: 30000, 
  });

  // ✅ NEW: Fetch Trade-based Profit Performance (Phase 2)
  const { data: profitStats = { total_profit: 0, total_trades: 0, win_trades: 0, loss_trades: 0 } } = useQuery({
    queryKey: ['user-profit-stats'],
    queryFn: async () => {
      try {
        const res = await api.get('/user/profit');
        return res.data || { total_profit: 0, total_trades: 0, win_trades: 0, loss_trades: 0 };
      } catch (err) {
        console.warn("Profit Stats API Error (Muted):", err.response?.data);
        return { total_profit: 0, total_trades: 0, win_trades: 0, loss_trades: 0 };
      }
    },
    retry: false,
    refetchInterval: 15000,
  });

  // Derived state for cleaner UI logic
  const userData = dashboardData?.user || {};
  const clients = dashboardData?.clients || [];
  const subscription = dashboardData?.subscription;
  
  const plan = subscription?.plan || 'FREE';
  const status = subscription?.status || 'INACTIVE';
  const expiry = subscription ? new Date(subscription.end_date).toLocaleDateString() : 'N/A';
  const email = userData?.email || '';

  useEffect(() => {
    if (dashboardData) {
      const { subscription: sub, user } = dashboardData;
      
      if (sub) {
        setSubObj(sub);
        setGateState('subscribed');
      } else {
        setSubObj(null);
        setGateState('no-sub');
      }

      if (user) {
        // No-op or update local state if needed, but avoid sessionStorage
      }
    }
  }, [dashboardData]);


  const logout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const handleVerifyEmail = async () => {
    setVerifying(true);
    try {
      const res = await api.post('/auth/verify-email');
      if (res.status === 200) {
        toast.success("Email verified successfully!");
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setVerifying(false);
    }
  };
  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/change-password', {
        old_password: passForm.old,
        new_password: passForm.new
      });
      if (res.status === 200) {
        setPassStatus({ msg: 'Password updated!', type: 'success' });
        toast.success("Password updated!");
        setPassForm({ old: '', new: '', confirm: '' });
      }
    } catch (err) {
      setPassStatus({ msg: err.response?.data?.error || 'Update failed', type: 'error' });
    }
  };

  const copyRefLink = () => {
    const link = `${window.location.origin}/register?ref=${userData?.referral_code}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success('Referral link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDisconnect = async (accountId) => {
    try {
      console.log("Disconnecting:", accountId);

      const res = await api.delete(`/disconnect-mt5/${accountId}`);
      
      if (res.status === 200) {
        alert("Disconnected successfully");
        window.location.reload(); // Quick refresh as requested
      }
    } catch (err) {
      console.error("Disconnect failed:", err);
      alert("Disconnect failed");
    }
  };

  const handleLogs = (account) => {
    console.log("Logs for:", account);
    toast("Logs feature coming soon! 🚀", { icon: '🤖' });
  };

  if (isLoading) {
    return (
      <div style={{ background: '#080c14', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <Loader2 size={40} color="#00d68f" style={{ animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (isError) {
    return (
      <div style={{ background: '#080c14', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, textAlign: 'center' }}>
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid #ef4444', borderRadius: 24, padding: '2rem', maxWidth: 450 }}>
          <AlertCircle size={48} color="#ef4444" style={{ marginBottom: 16 }} />
          <h2 style={{ margin: '0 0 8px', fontFamily: 'Outfit', color: '#e8edf5' }}>Dashboard Error</h2>
          <p style={{ color: '#6b7fa3', marginBottom: 24, fontSize: '0.95rem' }}>
            {error?.response?.data?.error || "We encountered an unexpected issue while loading your data."}
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button onClick={() => window.location.reload()} style={{ background: '#00d68f', color: '#080c14', border: 'none', padding: '10px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}>
              Retry
            </button>
            <button onClick={logout} style={{ background: 'rgba(255,255,255,0.05)', color: '#e8edf5', border: '1px solid #1e2d45', padding: '10px 20px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isConnected = clients.length > 0;

  return (
    <div style={{ background: '#080c14', minHeight: '100vh', color: '#e8edf5' }}>
      <Navbar />

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '100px 24px 60px' }}>
        
        {/* Header Section */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 40, flexWrap: 'wrap', gap: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={28} color="#00d68f" />
            </div>
            <div>
              <h1 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.75rem', fontWeight: 800 }}>QuantBot Trading Dashboard</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{ color: '#6b7fa3', fontSize: '0.85rem' }}>{email}</span>
                <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#1e2d45' }} />
                <span style={{ color: '#00d68f', fontSize: '0.8rem', fontWeight: 700 }}>{status} Account</span>
              </div>
            </div>
          </div>
          
          <button onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(239,68,68,0.1)', color: '#f87171', border: 'none', padding: '10px 18px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}>
            <LogOut size={18} /> Sign Out
          </button>
        </div>

        {/* Tab Navigation */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 32, borderBottom: '1px solid #1e2d45', paddingBottom: 16, overflowX: 'auto' }}>
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'trading', label: 'Trading Bots', icon: Activity },
            { id: 'billing', label: 'Subscription', icon: CreditCard },
            { id: 'security', label: 'Security', icon: ShieldCheck },
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: activeTab === tab.id ? 'rgba(0,214,143,0.1)' : 'transparent',
                color: activeTab === tab.id ? '#00d68f' : '#6b7fa3',
                border: 'none', padding: '10px 20px', borderRadius: 12,
                fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                transition: 'all 0.2s', whiteSpace: 'nowrap'
              }}
            >
              <tab.icon size={18} /> {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <SubscriptionGate sub={subObj} state={gateState}>
          {activeTab === 'overview' && (
            <OverviewTab 
              stats={dashboardData?.stats} 
              history={profitHistory} 
              profitStats={profitStats} 
            />
          )}
          {activeTab === 'trading' && <TradingTab clients={clients} onConnectNew={() => navigate('/connect-account')} onDisconnect={handleDisconnect} onLogs={handleLogs} />}
          {activeTab === 'billing' && <BillingTab subscription={subObj} plan={plan} status={status} expiry={expiry} />}
          {activeTab === 'security' && (
            <SecurityTab 
              userData={userData} email={email} verifying={verifying} handleVerifyEmail={handleVerifyEmail}
              showPassForm={showPassForm} setShowPassForm={setShowPassForm}
              passForm={passForm} setPassForm={setPassForm} passStatus={passStatus}
              handleChangePassword={handleChangePassword}
              copyRefLink={copyRefLink} copied={copied}
            />
          )}
        </SubscriptionGate>

      </main>
    </div>
  );
};

export default UserDashboard;
