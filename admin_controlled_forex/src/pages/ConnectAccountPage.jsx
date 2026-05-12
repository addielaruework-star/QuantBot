import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Lock, Server, ArrowRight, CheckCircle2, Bot, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../api/client';
import toast from 'react-hot-toast';

// ─── Validation rules ──────────────────────────────────────────────────────────

const validateLogin = (v) => {
  if (!v.trim()) return 'MT5 Login ID is required.';
  if (!/^\d+$/.test(v.trim())) return 'MT5 Login ID must contain digits only.';
  if (v.trim().length < 5) return 'MT5 Login ID must be at least 5 digits.';
  return '';
};

const validatePassword = (v) => {
  if (!v) return 'Password is required.';
  if (v.length < 6) return 'Password must be at least 6 characters.';
  return '';
};

const SERVER_RE = /^[A-Za-z0-9]+[-.]([A-Za-z0-9]+[-.]?)+[A-Za-z0-9]*$/;
const validateServer = (v) => {
  if (!v.trim()) return 'Broker Server is required.';
  if (!SERVER_RE.test(v.trim())) {
    return 'Please enter a valid broker server (e.g. Exness-MT5Real)';
  }
  return '';
};

const validateAll = (form) => ({
  login:    validateLogin(form.login),
  password: validatePassword(form.password),
  server:   validateServer(form.server),
});

const hasErrors = (errs) => Object.values(errs).some(Boolean);

// ─── Field component ──────────────────────────────────────────────────────────

const Field = ({ label, icon: Icon, type = 'text', name, value, onChange, onBlur, placeholder, error, touched }) => {
  const showError = touched && error;
  return (
    <div style={{ marginBottom: '1.25rem' }}>
      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 8 }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', zIndex: 1 }}>
          <Icon size={16} color={showError ? '#f87171' : '#6b7fa3'} />
        </span>
        <input
          className="field-input"
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          style={{
            borderColor: showError ? 'rgba(248,113,113,0.5)' : undefined,
            background: 'rgba(255,255,255,0.02)',
            paddingLeft: 42
          }}
        />
      </div>
      {showError && <p style={{ color: '#f87171', fontSize: '0.75rem', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}><AlertCircle size={12}/>{error}</p>}
    </div>
  );
};

const ConnectAccountPage = () => {
  const navigate = useNavigate();
  const [form,    setForm]    = useState({ login: '', password: '', server: '' });
  const [touched, setTouched] = useState({ login: false, password: false, server: false });
  const [status,  setStatus]  = useState('idle'); // idle | loading | success
  const [shake,   setShake]   = useState(false);

  const errors = validateAll(form);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onBlur = (e) => setTouched(prev => ({ ...prev, [e.target.name]: true }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched({ login: true, password: true, server: true });

    if (hasErrors(errors)) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    setStatus('loading');

    try {
      const res = await api.post('/connect-mt5', {
        login:    form.login.trim(),
        password: form.password,
        server:   form.server.trim(),
      });

      if (res.status === 201 || res.status === 200) {
        setStatus('success');
        toast.success("Account connected successfully!");
        setTimeout(() => navigate('/user-dashboard'), 2000);
      }
    } catch (err) {
      setStatus('idle');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#080c14', color: '#e8edf5' }}>
      <Navbar />
      
      <main style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 120, paddingBottom: 60, paddingLeft: 24, paddingRight: 24 }}>
        
        <div style={{
          width: '100%', maxWidth: 480, background: '#0d1220', border: '1px solid #1e2d45',
          borderRadius: 24, padding: '2.5rem', boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
          transform: shake ? 'translateX(10px)' : 'none', transition: 'transform 0.1s'
        }}>
          {status === 'success' ? (
            <div style={{ textAlign: 'center', py: 20 }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(0,214,143,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                <CheckCircle2 size={32} color="#00d68f" />
              </div>
              <h2 style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.5rem', marginBottom: 12 }}>Connected!</h2>
              <p style={{ color: '#6b7fa3', lineHeight: 1.6 }}>Your MT5 account has been linked. Redirecting to your dashboard...</p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 32 }}>
                <h1 style={{ fontFamily: 'Outfit', fontSize: '1.75rem', fontWeight: 800, margin: '0 0 10px' }}>Connect MT5</h1>
                <p style={{ color: '#6b7fa3', fontSize: '0.95rem', lineHeight: 1.6 }}>Link your MetaTrader 5 account to the automated trading engine.</p>
              </div>

              <form onSubmit={onSubmit} noValidate>
                <Field label="MT5 Login ID" icon={User} name="login" value={form.login} onChange={onChange} onBlur={onBlur} placeholder="e.g. 88273190" error={errors.login} touched={touched.login} />
                <Field label="MT5 Password" icon={Lock} type="password" name="password" value={form.password} onChange={onChange} onBlur={onBlur} placeholder="Your MT5 master password" error={errors.password} touched={touched.password} />
                <Field label="Broker Server" icon={Server} name="server" value={form.server} onChange={onChange} onBlur={onBlur} placeholder="e.g. Exness-MT5Real" error={errors.server} touched={touched.server} />

                <button type="submit" className="btn-primary" disabled={status === 'loading'} style={{ width: '100%', justifyContent: 'center', marginTop: 10, padding: '14px', fontSize: '1rem' }}>
                  {status === 'loading' ? <Loader2 size={20} className="animate-spin" /> : <>Connect Account <ArrowRight size={18} /></>}
                </button>
              </form>

              <div style={{ marginTop: 24, padding: '12px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid #1e2d45', borderRadius: 12, display: 'flex', gap: 12 }}>
                <ShieldCheck size={18} color="#00d68f" style={{ flexShrink: 0, marginTop: 2 }} />
                <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.8rem', lineHeight: 1.5 }}>
                  We use your credentials only for executing trades. Your funds remain in your control on your broker's platform.
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default ConnectAccountPage;
