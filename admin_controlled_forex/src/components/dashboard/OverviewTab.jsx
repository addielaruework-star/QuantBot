import React from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { TrendingUp, DollarSign, Activity, Target } from 'lucide-react';

const data = [
  { name: 'Mon', pnl: 400 },
  { name: 'Tue', pnl: 300 },
  { name: 'Wed', pnl: 600 },
  { name: 'Thu', pnl: 800 },
  { name: 'Fri', pnl: 500 },
  { name: 'Sat', pnl: 900 },
  { name: 'Sun', pnl: 1100 },
];

const StatCard = ({ label, value, icon: Icon, color }) => (
  <div style={{ 
    background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 16, padding: '1.5rem',
    display: 'flex', flexDirection: 'column', gap: 12
  }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ color: '#6b7fa3', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={18} color={color} />
      </div>
    </div>
    <div style={{ fontFamily: 'Outfit', fontSize: '1.75rem', fontWeight: 800, color: '#e8edf5' }}>{value}</div>
  </div>
);

const OverviewTab = ({ stats, history, profitStats }) => {
  const chartData = history && history.length > 0 ? history : [
    { date: 'No Data', profit: 0 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Hero Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
        <StatCard label="Balance" value={`$${stats?.total_balance?.toLocaleString() || '0'}`} icon={DollarSign} color="#6b7fa3" />
        <StatCard label="Live Equity" value={`$${stats?.total_equity?.toLocaleString() || '0'}`} icon={Target} color="#8b5cf6" />
        <StatCard label="Today's PnL" value={`$${stats?.today_pnl?.toLocaleString() || '0'}`} icon={TrendingUp} color={stats?.today_pnl >= 0 ? "#00d68f" : "#ef4444"} />
        <StatCard label="Open Trades" value={stats?.open_trades || '0'} icon={Activity} color="#f59e0b" />
        <StatCard label="Win Rate" value={`${stats?.win_rate || '0'}%`} icon={Target} color="#00d68f" />
      </div>

      {/* Chart Section */}
      <div style={{ 
        background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 20, padding: '2rem',
        minHeight: 350
      }}>
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 700, color: '#e8edf5' }}>Profit Performance</h3>
          <p style={{ margin: '4px 0 0', color: '#6b7fa3', fontSize: '0.85rem' }}>Live tracking of your account PnL over time.</p>
        </div>
        
        <div style={{ width: '100%', height: 250 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00d68f" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#00d68f" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="#6b7fa3" 
                fontSize={10} 
                tickLine={false} 
                axisLine={false}
                tickFormatter={(str) => str.split(' ')[1] || str} // Show only time if possible
              />
              <YAxis stroke="#6b7fa3" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
              <Tooltip 
                contentStyle={{ background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 10, color: '#e8edf5' }}
                itemStyle={{ color: '#00d68f' }}
              />
              <Area type="monotone" dataKey="profit" stroke="#00d68f" strokeWidth={3} fillOpacity={1} fill="url(#colorProfit)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default OverviewTab;
