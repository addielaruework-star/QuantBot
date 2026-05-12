import React from 'react';
import { CreditCard, Calendar, CheckCircle2, Zap, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const BillingTab = ({ subscription, plan, status, expiry }) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
      {/* Current Plan Card */}
      <div style={{ 
        background: 'linear-gradient(135deg, #0d1220 0%, #1e2d45 100%)', 
        border: '1px solid #00d68f', borderRadius: 24, padding: '2rem',
        display: 'flex', flexDirection: 'column', gap: 24
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(0,214,143,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={24} color="#00d68f" />
          </div>
          <span style={{ 
            background: 'rgba(0,214,143,0.15)', color: '#00d68f',
            padding: '4px 12px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 800,
            textTransform: 'uppercase', letterSpacing: '0.05em'
          }}>{status}</span>
        </div>

        <div>
          <h3 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1.5rem', fontWeight: 800, color: '#e8edf5' }}>{plan} Plan</h3>
          <p style={{ margin: '4px 0 0', color: '#6b7fa3', fontSize: '0.9rem' }}>Full access to automated trading strategies.</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e8edf5', fontSize: '0.9rem' }}>
            <CheckCircle2 size={16} color="#00d68f" /> 24/7 Market Monitoring
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e8edf5', fontSize: '0.9rem' }}>
            <CheckCircle2 size={16} color="#00d68f" /> Risk Management Enabled
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e8edf5', fontSize: '0.9rem' }}>
            <CheckCircle2 size={16} color="#00d68f" /> Premium Signal Execution
          </div>
        </div>

        <div style={{ 
          background: 'rgba(0,0,0,0.2)', borderRadius: 16, padding: '1rem',
          display: 'flex', alignItems: 'center', gap: 12
        }}>
          <Calendar size={18} color="#6b7fa3" />
          <div style={{ color: '#e8edf5', fontSize: '0.85rem' }}>
            Next Renewal: <span style={{ fontWeight: 700 }}>{expiry}</span>
          </div>
        </div>
      </div>

      {/* Payment Methods / Upgrade Card */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ 
          background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 20, padding: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: 16
        }}>
          <h4 style={{ margin: 0, color: '#e8edf5', fontWeight: 700 }}>Payment Method</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: 12 }}>
            <CreditCard size={20} color="#6b7fa3" />
            <div style={{ flex: 1 }}>
              <div style={{ color: '#e8edf5', fontSize: '0.9rem', fontWeight: 600 }}>Razorpay Secure</div>
              <div style={{ color: '#6b7fa3', fontSize: '0.75rem' }}>Automated monthly billing</div>
            </div>
            <CheckCircle2 size={18} color="#00d68f" />
          </div>
        </div>

        <div style={{ 
          background: 'rgba(0,214,143,0.03)', border: '1px solid rgba(0,214,143,0.2)', borderRadius: 20, padding: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: 12
        }}>
          <h4 style={{ margin: 0, color: '#e8edf5', fontWeight: 700 }}>Upgrade Options</h4>
          <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.85rem', lineHeight: 1.6 }}>
            Looking for multi-market coverage? Upgrade to our Combo Plan for better value.
          </p>
          <Link to="/pricing" style={{ 
            marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, color: '#00d68f',
            textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem'
          }}>
            Explore Plans <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BillingTab;
