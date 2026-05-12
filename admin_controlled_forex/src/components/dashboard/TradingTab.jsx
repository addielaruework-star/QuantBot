import React, { useState, useEffect } from 'react';
import { Server, Activity, Power, ShieldCheck, AlertCircle, Plus, LayoutDashboard, Loader2, Lock } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';

const StatusBadge = ({ status }) => {
  const styles = {
    connected:    { bg: 'rgba(0,214,143,0.1)',   color: '#00d68f', icon: ShieldCheck },
    pending:      { bg: 'rgba(245,158,11,0.1)',   color: '#f59e0b', icon: Activity },
    invalid:      { bg: 'rgba(239,68,68,0.1)',    color: '#f87171', icon: AlertCircle },
    disconnected: { bg: 'rgba(255,255,255,0.05)', color: '#6b7fa3', icon: Power },
  }[status] || { bg: 'rgba(107,127,163,0.1)', color: '#6b7fa3', icon: Activity };

  const Icon = styles.icon;
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: styles.bg, color: styles.color,
      padding: '4px 12px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700,
      textTransform: 'uppercase', letterSpacing: '0.04em'
    }}>
      <Icon size={12} /> {status}
    </div>
  );
};

const TradingTab = ({ clients, onConnectNew, onDisconnect, onLogs }) => {
  const [botStatus, setBotStatus] = useState({ running: false, strategy: 'N/A', last_trade: 'N/A', next_cycle: 'N/A' });
  const [botLoading, setBotLoading] = useState(false);
  const [trades, setTrades] = useState([]);

  const fetchData = async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    try {
      const [tradesRes, botRes] = await Promise.all([
        axios.get(`${API}/live-trades`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
        axios.get(`${API}/bot/status`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: botStatus }))
      ]);
      setTrades(tradesRes.data);
      if (botRes.data.status !== undefined) {
        setBotStatus(botRes.data);
      }
    } catch (err) {
      console.error("Failed to fetch live trades/bot status:", err);
    }
  };

  // Poll bot status and trades on mount
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  // toggleBot removed — bot control is admin-only

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* ── Admin-Managed Trading Status ── */}
      <div style={{
        background: 'rgba(0,214,143,0.04)',
        border: '1px solid rgba(0,214,143,0.15)',
        borderRadius: 16, padding: '1.25rem 1.5rem',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* Pulsing live indicator */}
          <div style={{ position: 'relative', width: 12, height: 12, flexShrink: 0 }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: botStatus.running ? '#00d68f' : '#f59e0b' }} />
            {botStatus.running && (
              <div style={{
                position: 'absolute', inset: -3, borderRadius: '50%',
                border: '2px solid rgba(0,214,143,0.5)',
                animation: 'ping 1.5s ease-in-out infinite'
              }} />
            )}
          </div>
          <div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem', color: '#e8edf5' }}>
              Trading Status:&nbsp;
              <span style={{ color: botStatus.running ? '#00d68f' : '#f59e0b' }}>
                {botStatus.running ? 'Active ✅' : 'Standby'}
              </span>
            </div>
            <div style={{ color: '#6b7fa3', fontSize: '0.82rem', fontWeight: 500, marginTop: 4 }}>
              Managed by QuantBot Admin &nbsp;·&nbsp; Your account is connected and monitored in real time.
            </div>
          </div>
        </div>
        {/* Read-only lock badge — no button */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(107,127,163,0.08)', color: '#6b7fa3',
          border: '1px solid #1e2d45', padding: '8px 16px', borderRadius: 10,
          fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.03em'
        }}>
          <Lock size={13} /> ADMIN CONTROLLED
        </div>
      </div>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.25rem', fontWeight: 800, color: '#e8edf5' }}>Connected Accounts</h3>
          <p style={{ margin: '4px 0 0', color: '#6b7fa3', fontSize: '0.85rem' }}>Manage your MT5 broker connections and trading status.</p>
        </div>
        <button
          onClick={onConnectNew}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: '#00d68f', color: '#080c14', border: 'none',
            padding: '10px 18px', borderRadius: 12, fontWeight: 700,
            cursor: 'pointer', transition: 'transform 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'none'}
        >
          <Plus size={18} /> Add Account
        </button>
      </div>

      {/* ── Account Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        {clients.map((account) => (
          <div key={account.id} style={{
            background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 20, padding: '1.5rem',
            display: 'flex', flexDirection: 'column', gap: 20
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Server size={20} color="#6b7fa3" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: '#e8edf5', fontSize: '1rem' }}>{account.login}</div>
                  <div style={{ color: '#6b7fa3', fontSize: '0.75rem' }}>{account.server}</div>
                </div>
              </div>
              <StatusBadge status={account.status} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: 12 }}>
                <div style={{ color: '#6b7fa3', fontSize: '0.7rem', textTransform: 'uppercase', marginBottom: 4 }}>Balance</div>
                <div style={{ fontWeight: 700, color: '#e8edf5' }}>${account.balance?.toLocaleString()}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: 12 }}>
                <div style={{ color: '#6b7fa3', fontSize: '0.7rem', textTransform: 'uppercase', marginBottom: 4 }}>Equity</div>
                <div style={{ fontWeight: 700, color: '#e8edf5' }}>${account.equity?.toLocaleString()}</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 8, borderTop: '1px solid #1e2d45' }}>
              <button
                onClick={() => onDisconnect(account.id)}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  background: '#ef4444', color: '#fff', border: 'none',
                  padding: '12px 8px', borderRadius: 12, fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer'
                }}
              >
                <Power size={14} /> Disconnect
              </button>

              <button
                onClick={() => onLogs(account)}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  background: 'rgba(255,255,255,0.05)', color: '#e8edf5', border: '1px solid #1e2d45',
                  padding: '12px 8px', borderRadius: 12, fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer'
                }}
              >
                <LayoutDashboard size={14} /> Logs
              </button>
            </div>
          </div>
        ))}

        {clients.length === 0 && (
          <div style={{
            gridColumn: '1 / -1', padding: '4rem 2rem', textAlign: 'center',
            background: 'rgba(255,255,255,0.02)', border: '2px dashed #1e2d45', borderRadius: 24
          }}>
            <p style={{ color: '#6b7fa3', margin: 0 }}>No MT5 accounts connected. Click "Add Account" to get started.</p>
          </div>
        )}
      </div>

      {/* ── Live Trades ── */}
      <div style={{ marginTop: '2rem' }}>
        <h3 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.25rem', fontWeight: 800, color: '#e8edf5', marginBottom: 16 }}>Live Trades</h3>
        {trades.length === 0 ? (
          <div style={{ 
            padding: '2rem', textAlign: 'center',
            background: 'rgba(255,255,255,0.02)', border: '2px dashed #1e2d45', borderRadius: 24
          }}>
            <p style={{ color: '#6b7fa3', margin: 0 }}>No active trades right now.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {trades.map((t, i) => (
              <div key={i} style={{ 
                background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 16, padding: '1rem',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ 
                    background: t.type === 'BUY' ? 'rgba(0,214,143,0.1)' : 'rgba(239,68,68,0.1)', 
                    color: t.type === 'BUY' ? '#00d68f' : '#ef4444',
                    padding: '4px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 800
                  }}>
                    {t.type}
                  </div>
                  <div style={{ fontWeight: 700, color: '#e8edf5' }}>{t.symbol}</div>
                  <div style={{ color: '#6b7fa3', fontSize: '0.85rem' }}>{t.volume} Lots</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: '#6b7fa3', textTransform: 'uppercase' }}>Entry Price</div>
                    <div style={{ fontWeight: 600, color: '#e8edf5', fontSize: '0.9rem' }}>{t.price}</div>
                    <div style={{ fontSize: '0.7rem', color: '#6b7fa3', marginTop: 2 }}>{t.time ? `Opened at ${t.time}` : ''}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: '#6b7fa3', textTransform: 'uppercase' }}>Profit</div>
                    <div style={{ 
                      fontWeight: 800, fontSize: '1rem',
                      color: t.profit >= 0 ? '#00d68f' : '#ef4444' 
                    }}>
                      ${t.profit}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Keyframe styles */}
      <style>{`
        @keyframes ping {
          0%   { transform: scale(1); opacity: 0.8; }
          70%  { transform: scale(2); opacity: 0; }
          100% { transform: scale(2); opacity: 0; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default TradingTab;

