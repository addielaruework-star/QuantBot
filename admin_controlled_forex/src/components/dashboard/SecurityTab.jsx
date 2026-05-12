import React from 'react';
import { Mail, Key, ShieldCheck, AlertCircle, Copy, Check, Gift } from 'lucide-react';
import PasswordInput from '../PasswordInput';

const SecurityTab = ({ 
  userData, email, verifying, handleVerifyEmail, 
  showPassForm, setShowPassForm, passForm, setPassForm, passStatus, handleChangePassword,
  copyRefLink, copied
}) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24 }}>
      {/* Profile & Verification */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ 
          background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 20, padding: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: 16
        }}>
          <h4 style={{ margin: 0, color: '#e8edf5', fontWeight: 700 }}>Profile Security</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: 12 }}>
            <Mail size={20} color="#6b7fa3" />
            <div style={{ flex: 1 }}>
              <div style={{ color: '#e8edf5', fontSize: '0.9rem', fontWeight: 600 }}>{email}</div>
              <div style={{ color: userData?.is_email_verified ? '#00d68f' : '#f59e0b', fontSize: '0.75rem', fontWeight: 700 }}>
                {userData?.is_email_verified ? 'Verified' : 'Unverified'}
              </div>
            </div>
            {!userData?.is_email_verified && (
              <button 
                onClick={handleVerifyEmail}
                disabled={verifying}
                style={{ 
                  background: '#00d68f', color: '#080c14', border: 'none',
                  padding: '6px 12px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer'
                }}
              >
                {verifying ? '...' : 'Verify'}
              </button>
            )}
          </div>
        </div>

        {/* Referral Section */}
        <div style={{ 
          background: 'linear-gradient(135deg, rgba(139,92,246,0.1) 0%, #0d1220 100%)', 
          border: '1px solid rgba(139,92,246,0.3)', borderRadius: 20, padding: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: 12
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gift size={20} color="#8b5cf6" />
            <h4 style={{ margin: 0, color: '#e8edf5', fontWeight: 700 }}>Referral Program</h4>
          </div>
          <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.85rem', lineHeight: 1.6 }}>
            Share your unique link and earn rewards for every successful subscription.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: 12, border: '1px solid #1e2d45' }}>
            <span style={{ flex: 1, color: '#8b5cf6', fontFamily: 'monospace', fontSize: '0.9rem', fontWeight: 700 }}>{userData?.referral_code}</span>
            <button 
              onClick={copyRefLink}
              style={{ background: 'transparent', border: 'none', color: copied ? '#00d68f' : '#6b7fa3', cursor: 'pointer' }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#6b7fa3', fontSize: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={14} color="#00d68f" /> {userData?.total_referrals || 0} active referrals
            </div>
            <div style={{ color: '#00d68f', fontWeight: 700 }}>
              Wallet Balance: ₹{userData?.wallet_balance || 0}
            </div>
          </div>
        </div>
      </div>

      {/* Password Management */}
      <div style={{ 
        background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 20, padding: '2rem',
        display: 'flex', flexDirection: 'column', gap: 20
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Key size={20} color="#00d68f" />
          <h4 style={{ margin: 0, color: '#e8edf5', fontWeight: 700 }}>Update Password</h4>
        </div>

        {passStatus.msg && (
          <div style={{ 
            background: passStatus.type === 'success' ? 'rgba(0,214,143,0.1)' : 'rgba(239,68,68,0.1)', 
            color: passStatus.type === 'success' ? '#00d68f' : '#f87171',
            padding: '10px 14px', borderRadius: 10, fontSize: '0.85rem', display: 'flex', gap: 8
          }}>
            {passStatus.type === 'success' ? <ShieldCheck size={16} /> : <AlertCircle size={16} />}
            {passStatus.msg}
          </div>
        )}

        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', color: '#6b7fa3', fontSize: '0.8rem', fontWeight: 600, marginBottom: 8 }}>Current Password</label>
            <PasswordInput 
              value={passForm.old} 
              onChange={e => setPassForm({...passForm, old: e.target.value})} 
              placeholder="••••••••" required 
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#6b7fa3', fontSize: '0.8rem', fontWeight: 600, marginBottom: 8 }}>New Password</label>
            <PasswordInput 
              value={passForm.new} 
              onChange={e => setPassForm({...passForm, new: e.target.value})} 
              placeholder="Min. 8 characters" required 
            />
          </div>
          <button type="submit" className="btn-primary" style={{ justifyContent: 'center', padding: '12px', marginTop: 8 }}>
            Update Credentials
          </button>
        </form>
      </div>
    </div>
  );
};

export default SecurityTab;
