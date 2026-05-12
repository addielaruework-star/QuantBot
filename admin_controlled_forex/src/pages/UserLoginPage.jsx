import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Bot, Mail, Lock, ArrowRight } from 'lucide-react';
import api from '../api/client';
import PasswordInput from '../components/PasswordInput';
import toast from 'react-hot-toast';

const UserLoginPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);

  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: form.email, password: form.password });
      const data = res.data;

      if (data.user.role !== 'user') {
        toast.error('Please use the Admin login page.');
        setShake(true);
        setTimeout(() => setShake(false), 500);
        return;
      }
      
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('refresh_token', data.refresh_token);
      localStorage.setItem('user', JSON.stringify(data.user));
      
      toast.success('Welcome back!');
      
      // Smart Redirection based on Plan Status
      if (data.user.plan_status === 'active') {
        navigate('/user-dashboard');
      } else {
        navigate('/pricing');
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Login failed. Please check your credentials.';
      toast.error(msg);
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#080c14', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
      <Link to="/" style={{ position: 'absolute', top: 24, left: 24, color: '#6b7fa3', textDecoration: 'none', fontSize: '0.85rem' }}>← Home</Link>
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', marginBottom: 36 }}>
        <Bot size={32} color="#00d68f" />
        <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.5rem', color: '#e8edf5' }}>Quant<span style={{ color: '#00d68f' }}>Bot</span></span>
      </Link>
      <div style={{ width: '100%', maxWidth: 420, background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 22, padding: '2.5rem', boxShadow: '0 24px 60px rgba(0,0,0,0.45)' }}>
        <h1 style={{ fontFamily: 'Outfit', fontSize: '1.65rem', fontWeight: 800, margin: '0 0 8px', color: '#e8edf5' }}>Welcome Back</h1>
        <p style={{ margin: '0 0 2rem', color: '#6b7fa3', fontSize: '0.9rem' }}>Sign in to your QuantBot account.</p>
        <form onSubmit={onSubmit}>
          <div style={{ marginBottom: '1.1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 7 }}>Email</label>
            <input className="field-input" type="email" name="email" value={form.email} onChange={onChange} placeholder="name@example.com" required />
          </div>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 7 }}>Password</label>
            <PasswordInput name="password" value={form.password} onChange={onChange} placeholder="••••••••••" required />
          </div>
          <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
            {loading ? 'Verifying…' : <>Login <ArrowRight size={17} /></>}
          </button>
        </form>
      </div>
      <p style={{ marginTop: 24, color: '#6b7fa3', fontSize: '0.85rem' }}>
        Don't have an account? <Link to="/pricing" style={{ color: '#00d68f', fontWeight: 600, textDecoration: 'none' }}>Signup</Link>
      </p>
    </div>
  );
};

export default UserLoginPage;
