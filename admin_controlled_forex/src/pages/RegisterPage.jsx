import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Bot, Mail, Lock, ArrowRight, UserPlus, AlertCircle, Loader2, Gift } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/Navbar';
import PasswordInput from '../components/PasswordInput';
import toast from 'react-hot-toast';

const RegisterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '', referred_by_code: '' });
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');
    if (ref) {
      setForm(prev => ({ ...prev, referred_by_code: ref.toUpperCase() }));
    }
  }, [location]);

  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await api.post('/auth/register', form);
      
      if (res.status === 201) {
        toast.success('Account created! Logging you in...');
        // After registration, login automatically
        const loginRes = await api.post('/auth/login', { email: form.email, password: form.password });
        const loginData = loginRes.data;
        
        localStorage.setItem('token', loginData.access_token);
        localStorage.setItem('refresh_token', loginData.refresh_token);
        localStorage.setItem('user', JSON.stringify(loginData.user));
        navigate('/pricing'); // Go to pricing after signup as requested
      }
    } catch (err) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#080c14', color: '#e8edf5' }}>
      <Navbar />
      
      <main style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 120, paddingBottom: 60, paddingLeft: 24, paddingRight: 24 }}>
        <div style={{
          width: '100%', maxWidth: 420, background: '#0d1220', border: '1px solid #1e2d45',
          borderRadius: 22, padding: '2.5rem', boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
          transform: shake ? 'translateX(10px)' : 'none', transition: 'transform 0.1s'
        }}>
          <div style={{ marginBottom: 32 }}>
            <h1 style={{ fontFamily: 'Outfit', fontSize: '1.75rem', fontWeight: 800, margin: '0 0 8px' }}>Create Account</h1>
            <p style={{ color: '#6b7fa3', fontSize: '0.95rem' }}>Join QuantBot and start automated trading today.</p>
          </div>



          <form onSubmit={onSubmit}>
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 8 }}>Email Address</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}><Mail size={16} color="#6b7fa3" /></span>
                <input className="field-input" type="email" name="email" value={form.email} onChange={onChange} placeholder="name@example.com" required style={{ paddingLeft: 42 }} />
              </div>
            </div>
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 8 }}>Password</label>
              <PasswordInput name="password" value={form.password} onChange={onChange} placeholder="••••••••••" required />
            </div>
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#6b7fa3', marginBottom: 8 }}>Referral Code (Optional)</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}><Gift size={16} color="#6b7fa3" /></span>
                <input className="field-input" type="text" name="referred_by_code" value={form.referred_by_code} onChange={onChange} placeholder="QBTX1234" style={{ paddingLeft: 42 }} />
              </div>
            </div>
            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '14px' }}>
              {loading ? <Loader2 size={20} className="animate-spin" /> : <>Sign Up <UserPlus size={18} style={{ marginLeft: 8 }} /></>}
            </button>
          </form>

          <p style={{ marginTop: 24, textAlign: 'center', color: '#6b7fa3', fontSize: '0.9rem' }}>
            Already have an account? <Link to="/login" style={{ color: '#00d68f', fontWeight: 700, textDecoration: 'none' }}>Login</Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default RegisterPage;
