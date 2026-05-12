import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, LogOut, Users, Activity, PauseCircle, PlayCircle, LayoutDashboard, RefreshCw, TrendingUp } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { jwtDecode } from 'jwt-decode';
import api from '../api/client';
import toast from 'react-hot-toast';
import BotStatus from '../components/BotStatus';
import ClientTable from '../components/ClientTable';

/* ── Stat card ─────────────────────────────────── */
const StatCard = ({ label, value, icon: Icon, accent }) => (
  <div style={{ 
    background: '#0d1220', 
    border: '1px solid #1e2d45', 
    borderRadius: 14, 
    padding: '1.25rem 1.5rem', 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    minWidth: 0 // Prevent content from forcing width
  }}>
    <div style={{ overflow: 'hidden' }}>
      <p style={{ margin: '0 0 4px', color: '#6b7fa3', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</p>
      <p style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.5rem', fontWeight: 800, color: '#e8edf5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</p>
    </div>
    {Icon && (
      <div style={{ width: 44, height: 44, borderRadius: 12, background: `${accent}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={22} color={accent} />
      </div>
    )}
  </div>
);

/* ── Main ──────────────────────────────────────── */
const Dashboard = () => {
  const navigate = useNavigate();
  const [isBotRunning, setIsBotRunning] = useState(false);
  const queryClient = useQueryClient();

  React.useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    try {
      const decoded = jwtDecode(token);
      if (decoded.role !== 'admin') {
        navigate('/user-dashboard');
      }
    } catch (e) {
      navigate('/login');
    }
  }, [navigate]);
  const { data: subscriptions = [], isLoading: loadingSubs } = useQuery({
    queryKey: ['admin-subscriptions'],
    queryFn: async () => {
      try {
        const res = await api.get('/payment/subscriptions');
        return res.data.subscriptions || [];
      } catch (err) {
        console.error("Subs API Error:", err);
        return [];
      }
    },
    retry: false
  });

  // 2. Fetch Clients + backend stats
  const { data: clientsData = { clients: [], stats: {} }, isLoading: loadingClients } = useQuery({
    queryKey: ['admin-clients'],
    queryFn: async () => {
      try {
        const res = await api.get('/admin/dashboard');
        return { clients: res.data.clients || [], stats: res.data.stats || {} };
      } catch (err) {
        console.error("Clients API Error:", err);
        return { clients: [], stats: {} };
      }
    },
    retry: false,
    refetchInterval: 15000  // auto-refresh every 15s
  });
  const clients = clientsData.clients;
  const backendStats = clientsData.stats;

  // 3. Fetch Revenue
  const { data: revenue = {}, isLoading: loadingRevenue } = useQuery({
    queryKey: ['admin-revenue'],
    queryFn: async () => {
      try {
        const res = await api.get('/admin/revenue');
        return res.data || {};
      } catch (err) {
        console.error("Revenue API Error:", err);
        return { total: 0, today: 0, monthly: 0, forex: 0, gold: 0, combo: 0, users: 0 };
      }
    },
    retry: false
  });

  // 4. Fetch System Analytics (Phase 2)
  const { data: analytics = { total_profit: 0, total_trades: 0, active_users: 0 }, isLoading: loadingAnalytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => {
      try {
        const res = await api.get('/admin/analytics');
        return res.data;
      } catch (err) {
        console.error("Analytics API Error:", err);
        return { total_profit: 0, total_trades: 0, active_users: 0 };
      }
    },
    retry: false
  });

  // 5. NEW: Fetch System Profits (for the accounts table)
  const { data: systemProfits = { accounts: [] }, isLoading: loadingProfits } = useQuery({
    queryKey: ['admin-profits'],
    queryFn: async () => {
      try {
        const res = await api.get('/admin/profits');
        return res.data || { total_profit: 0, accounts: [] };
      } catch (err) {
        console.error("Profits API Error:", err);
        return { total_profit: 0, accounts: [] };
      }
    },
    retry: false,
    refetchInterval: 10000
  });

  const refreshAll = () => {
    queryClient.invalidateQueries();
    toast.success('System data refreshed');
  };

  // 3. Mutations
  const activateMutation = useMutation({
    mutationFn: async ({ sub_id, days }) => {
      return api.post(`/payment/subscriptions/${sub_id}/activate`, { days: parseInt(days) });
    },
    onSuccess: () => {
      toast.success("Subscription activated!");
      queryClient.invalidateQueries(['admin-subscriptions']);
    }
  });

  const botMutation = useMutation({
    mutationFn: async (action) => {
      return await api.post('/admin/bot', { action });
    },
    onSuccess: (_, action) => {
      setIsBotRunning(action === 'start');
      toast.success(`Bot ${action === 'start' ? 'started' : 'stopped'}`);
    }
  });

  const toggleClientMutation = useMutation({
    mutationFn: async (id) => {
      return api.post(`/toggle_client/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-clients']);
    }
  });

  const activateSubscription = (sub_id, days = 30) => activateMutation.mutate({ sub_id, days });
  const sendBotAction = (action) => botMutation.mutate(action);
  const toggleClient = (id) => toggleClientMutation.mutate(id);

  // Helper: refresh the full dashboard after any subscription action
  const refreshDashboard = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
    queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
    queryClient.invalidateQueries({ queryKey: ['admin-profits'] });
  };

  const pauseMutation = useMutation({
    mutationFn: (id) => api.post(`/admin/pause-sub/${id}`),
    onSuccess: () => {
      toast.success('Subscription paused');
      refreshDashboard();
    }
  });

  const resumeMutation = useMutation({
    mutationFn: (id) => api.post(`/admin/resume-sub/${id}`),
    onSuccess: () => {
      toast.success('Subscription resumed');
      refreshDashboard();
    }
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => api.post(`/admin/cancel-sub/${id}`),   // POST (not DELETE) — keeps audit row
    onSuccess: () => {
      toast.success('Subscription cancelled');
      refreshDashboard();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || 'Cancel failed — check console');
    }
  });

  const handlePause  = (id) => pauseMutation.mutate(id);
  const handleResume = (id) => resumeMutation.mutate(id);
  const handleCancel = (id) => cancelMutation.mutate(id);  // no confirm — admin knows what they're doing
  const botLoading = botMutation.isPending;

  /* Use backend-computed counts (single source of truth) */
  const total  = backendStats.total_clients  ?? clients.length;
  const active = backendStats.active_clients ?? clients.filter(c => !c.paused && c.status === 'connected').length;
  const paused = backendStats.paused_clients ?? clients.filter(c =>  c.paused).length;

  const isInitialLoading = loadingSubs || loadingClients || loadingRevenue || loadingAnalytics || loadingProfits;

  if (isInitialLoading) {
    return (
      <div style={{ background: '#080c14', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <RefreshCw size={40} color="#00d68f" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: '#6b7fa3', marginTop: 16, fontFamily: 'Outfit' }}>Loading Admin Dashboard...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ background: '#080c14', minHeight: '100vh', color: '#e8edf5' }}>
      {/* ─── Header ──────────────────────────────────── */}
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, height: 64,
        background: 'rgba(8,12,20,0.9)',
        backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(30,45,69,0.5)',
        display: 'flex', alignItems: 'center',
      }}>
        <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(0,214,143,0.12)', border: '1px solid rgba(0,214,143,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={18} color="#00d68f" />
            </div>
            <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.15rem', color: '#e8edf5', letterSpacing: '-0.02em' }}>
              Quant<span style={{ color: '#00d68f' }}>Bot</span>
            </span>
            <span style={{ background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)', color: '#00d68f', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '3px 10px', borderRadius: 999 }}>
              Admin
            </span>
          </div>

          <button
            onClick={() => {
              localStorage.clear();
              navigate('/admin-login');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 7, background: 'transparent', border: 'none', cursor: 'pointer', color: '#6b7fa3', fontSize: '0.875rem', fontWeight: 600, padding: '7px 12px', borderRadius: 8, transition: 'color 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.color = '#e8edf5'}
            onMouseLeave={e => e.currentTarget.style.color = '#6b7fa3'}
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* ─── Main content ─────────────────────────────── */}
      <main style={{ paddingTop: 96, paddingBottom: 60, paddingLeft: 24, paddingRight: 24, maxWidth: 1200, margin: '0 auto' }}>

        {/* Page title */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LayoutDashboard size={22} color="#00d68f" />
            <h1 style={{ fontFamily: 'Outfit', fontSize: '1.6rem', fontWeight: 800, margin: 0, color: '#e8edf5' }}>System Dashboard</h1>
          </div>
          <button
            style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#0d1220', border: '1px solid #1e2d45', color: '#6b7fa3', fontSize: '0.8rem', fontWeight: 600, padding: '7px 14px', borderRadius: 9, cursor: 'pointer', transition: 'color 0.2s, border-color 0.2s' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#e8edf5'; e.currentTarget.style.borderColor = '#6b7fa3'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#6b7fa3'; e.currentTarget.style.borderColor = '#1e2d45'; }}
            onClick={refreshAll}
          >
            <RefreshCw size={13} className={isInitialLoading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {/* ─── Stats ───────────────────────────────── */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
          gap: 20, 
          marginBottom: 28 
        }}>
          <StatCard label="Total Revenue" value={`₹${revenue?.total || 0}`} icon={Activity} accent="#00d68f" />
          <StatCard label="Today" value={`₹${revenue?.today || 0}`} accent="#00d68f" />
          <StatCard label="Monthly" value={`₹${revenue?.monthly || 0}`} accent="#00d68f" />
          <StatCard label="Forex" value={`₹${revenue?.forex || 0}`} accent="#60a5fa" />
          <StatCard label="Gold" value={`₹${revenue?.gold || 0}`} accent="#facc15" />
          <StatCard label="Combo" value={`₹${revenue?.combo || 0}`} accent="#8b5cf6" />
        </div>

        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
          gap: 20, 
          marginBottom: 28 
        }}>
          <StatCard label="Total Clients"  value={total}  icon={Users}       accent="#6b7fa3" />
          <StatCard label="Active Clients" value={active} icon={PlayCircle}  accent="#00d68f" />
          <StatCard label="Paused Clients" value={paused} icon={PauseCircle} accent="#f87171" />
          <StatCard label="Paying Users" value={revenue?.users || 0} icon={Users} accent="#00d68f" />
          <StatCard 
            label="System Profit" 
            value={`₹${analytics?.total_profit || 0}`} 
            icon={TrendingUp} 
            accent={analytics?.total_profit >= 0 ? "#00d68f" : "#f87171"} 
          />
          <StatCard label="Total Trades" value={analytics?.total_trades || 0} icon={Activity} accent="#60a5fa" />
          <StatCard label="Active Traders" value={analytics?.active_users || 0} icon={Users} accent="#8b5cf6" />
        </div>

        {/* ─── Main grid ──────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24, alignItems: 'start' }}>

          {/* Bot control column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Activity size={18} color="#00d68f" />
              <h2 style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', margin: 0, color: '#e8edf5' }}>Bot Control</h2>
            </div>
            <BotStatus
              isRunning={isBotRunning}
              loading={botLoading}
              onStart={() => sendBotAction('start')}
              onStop={() => sendBotAction('stop')}
            />
            <div style={{ background: 'rgba(0,214,143,0.04)', border: '1px solid rgba(0,214,143,0.12)', borderRadius: 12, padding: '14px 16px' }}>
              <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.82rem', lineHeight: 1.7 }}>
                <strong style={{ color: '#00d68f', display: 'block', marginBottom: 4 }}>Admin note</strong>
                Starting the bot activates execution across all non-paused client accounts. Stopping it halts all trading immediately.
              </p>
            </div>
          </div>

          {/* Clients column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Users size={18} color="#00d68f" />
              <h2 style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', margin: 0, color: '#e8edf5' }}>Connected Clients</h2>
            </div>
            <ClientTable clients={clients} onToggle={toggleClient} />
          </div>

          {/* Subscriptions column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Activity size={18} color="#00d68f" />
              <h2 style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', margin: 0, color: '#e8edf5' }}>Manage Subscriptions</h2>
            </div>
            
            <div style={{ background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 14, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem', tableLayout: 'auto', minWidth: 800 }}>
                <thead style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid #1e2d45' }}>
                  <tr>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>ID</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>User ID</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Plan</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Status</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map(sub => (
                    <tr key={sub.id} style={{ borderBottom: '1px solid rgba(30,45,69,0.5)', whiteSpace: 'nowrap' }}>
                      <td style={{ padding: '12px 16px' }}>{sub.id}</td>
                      <td style={{ padding: '12px 16px' }}>{sub.user_id}</td>
                      <td style={{ padding: '12px 16px', textTransform: 'capitalize' }}>{sub.plan}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ 
                          color: sub.status === 'active' ? '#00d68f' 
                               : sub.status === 'paused' ? '#fbbf24' 
                               : sub.status === 'pending' ? '#60a5fa' 
                               : '#f87171',  // cancelled / anything else
                          background: sub.status === 'active' ? 'rgba(0,214,143,0.1)' 
                                    : sub.status === 'paused' ? 'rgba(251,191,36,0.1)' 
                                    : sub.status === 'pending' ? 'rgba(96,165,250,0.1)' 
                                    : 'rgba(248,113,113,0.1)',
                          padding: '2px 8px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 600
                        }}>{sub.status}</span>
                      </td>
                      <td style={{ padding: '12px 16px', display: 'flex', gap: 8, alignItems: 'center' }}>
                        {sub.status === 'active' && (
                          <button 
                            onClick={() => handlePause(sub.id)}
                            disabled={pauseMutation.isPending}
                            style={{ background: '#fbbf24', color: '#080c14', border: 'none', padding: '6px 12px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem', opacity: pauseMutation.isPending ? 0.6 : 1 }}
                          >Pause</button>
                        )}
                        {sub.status === 'paused' && (
                          <button 
                            onClick={() => handleResume(sub.id)}
                            disabled={resumeMutation.isPending}
                            style={{ background: '#00d68f', color: '#080c14', border: 'none', padding: '6px 12px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem', opacity: resumeMutation.isPending ? 0.6 : 1 }}
                          >Resume</button>
                        )}
                        {(sub.status === 'pending' || sub.status === 'expired') && (
                          <>
                            <select id={`days-${sub.id}`} defaultValue="30" style={{ background: '#080c14', color: '#e8edf5', border: '1px solid #1e2d45', borderRadius: 6, padding: '4px 8px', outline: 'none' }}>
                              <option value="30">30 Days</option>
                              <option value="60">60 Days</option>
                            </select>
                            <button 
                              onClick={() => activateSubscription(sub.id, document.getElementById(`days-${sub.id}`).value)}
                              style={{ background: '#00d68f', color: '#080c14', border: 'none', padding: '6px 12px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem' }}
                            >Activate</button>
                          </>
                        )}
                        {sub.status === 'cancelled' && (
                          <button
                            onClick={() => activateSubscription(sub.id, 30)}
                            style={{ background: 'rgba(0,214,143,0.1)', color: '#00d68f', border: '1px solid rgba(0,214,143,0.2)', padding: '6px 12px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem' }}
                          >Reactivate</button>
                        )}
                        {/* Cancel button — only for non-cancelled subs */}
                        {sub.status !== 'cancelled' && (
                          <button 
                            onClick={() => handleCancel(sub.id)}
                            disabled={cancelMutation.isPending}
                            style={{ background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.2)', padding: '6px 12px', borderRadius: 6, fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem', opacity: cancelMutation.isPending ? 0.6 : 1 }}
                          >Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {subscriptions.length === 0 && (
                    <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#6b7fa3' }}>No subscriptions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {/* Profits Table column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <TrendingUp size={18} color="#00d68f" />
              <h2 style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', margin: 0, color: '#e8edf5' }}>User Profit Performance</h2>
            </div>
            
            <div style={{ background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 14, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem', tableLayout: 'auto', minWidth: 800 }}>
                <thead style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid #1e2d45' }}>
                  <tr>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>User ID</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>MT5 Login</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Balance</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Profit (PnL)</th>
                    <th style={{ padding: '12px 16px', color: '#6b7fa3', fontWeight: 600, whiteSpace: 'nowrap' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(systemProfits?.accounts || []).map(acc => {
                    const balance = Number(acc.balance ?? 0);
                    const profit  = Number(acc.profit  ?? 0);
                    const status  = acc.paused ? 'paused' : (acc.status || 'pending');
                    const statusColor = status === 'connected' ? '#00d68f' : status === 'paused' ? '#fbbf24' : '#f87171';
                    const statusBg    = status === 'connected' ? 'rgba(0,214,143,0.1)' : status === 'paused' ? 'rgba(251,191,36,0.1)' : 'rgba(248,113,113,0.1)';
                    return (
                      <tr key={acc.login} style={{ borderBottom: '1px solid rgba(30,45,69,0.5)', whiteSpace: 'nowrap' }}>
                        <td style={{ padding: '12px 16px' }}>{acc.user_id}</td>
                        <td style={{ padding: '12px 16px', fontFamily: 'monospace' }}>{acc.login}</td>
                        <td style={{ padding: '12px 16px' }}>₹{balance.toLocaleString()}</td>
                        <td style={{ padding: '12px 16px', color: profit >= 0 ? '#00d68f' : '#f87171', fontWeight: 700 }}>
                          {profit >= 0 ? '+' : ''}₹{profit.toLocaleString()}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ color: statusColor, background: statusBg, padding: '2px 8px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 600 }}>
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {(!systemProfits?.accounts || systemProfits.accounts.length === 0) && (
                    <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#6b7fa3' }}>No trading accounts found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
