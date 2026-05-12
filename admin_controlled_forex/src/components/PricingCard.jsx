import React, { useState, useEffect } from 'react';
import { Check, ArrowRight, Loader2, AlertCircle, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { initiatePayment } from '../utils/payment';
import api from '../api/client';
import PasswordInput from './PasswordInput';
import toast from 'react-hot-toast';

const plans = [
  {
    id: 'forex',
    name: 'Forex Bot',
    price: '1,500',
    desc: 'Automated execution across major forex pairs.',
    features: ['EUR/USD, GBP/USD, USD/JPY', 'Up to 5 open trades', 'Real-time execution engine', 'Admin-managed strategy'],
    highlight: false,
  },
  {
    id: 'gold',
    name: 'Gold Bot',
    price: '1,500',
    desc: 'Precision execution on XAU/USD.',
    features: ['XAU/USD only', 'Up to 5 open trades', 'Low-latency execution', 'Admin-managed strategy'],
    highlight: false,
  },
  {
    id: 'combo',
    name: 'Combo',
    price: '2,499',
    desc: 'All markets. Maximum coverage.',
    features: ['Forex + Gold', 'Up to 15 open trades', 'Priority execution queue', 'Admin-managed strategy'],
    highlight: true,
    tag: 'Best Value',
  },
];

const AuthModal = ({ isOpen, onClose, onSuccess }) => {
  const [isLogin, setIsLogin] = useState(false);
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '', referred_by_code: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');
    if (ref) {
      setForm(prev => ({ ...prev, referred_by_code: ref.toUpperCase() }));
    }
  }, [location, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        const res = await api.post('/auth/login', { email: form.email, password: form.password });
        const data = res.data;
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('refresh_token', data.refresh_token);
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success('LoggedIn Successfully!');
        onSuccess(data.access_token);
      } else {
        const res = await api.post('/auth/register', form);
        if (res.status === 201) {
           toast.success('Registered! Logging in...');
           const loginRes = await api.post('/auth/login', { email: form.email, password: form.password });
           const data = loginRes.data;
           localStorage.setItem('token', data.access_token);
           localStorage.setItem('refresh_token', data.refresh_token);
           localStorage.setItem('user', JSON.stringify(data.user));
           onSuccess(data.access_token);
        }
      }
    } catch (err) {
      // Axios interceptor handles global toast, but we can add local handling if needed
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999,
      background: 'rgba(8,12,20,0.85)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
    }}>
      <div style={{
        background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 24,
        padding: '2.5rem 2rem', width: '100%', maxWidth: 400, position: 'relative'
      }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 16, right: 16, background: 'transparent', border: 'none', color: '#6b7fa3', cursor: 'pointer' }}>
          <X size={20} />
        </button>

        <h3 style={{ fontFamily: 'Outfit', fontSize: '1.4rem', fontWeight: 800, margin: '0 0 16px', color: '#e8edf5', textAlign: 'center' }}>
          {isLogin ? 'Welcome Back' : 'Create an Account'}
        </h3>
        <p style={{ textAlign: 'center', color: '#6b7fa3', fontSize: '0.85rem', marginBottom: 24 }}>
          {isLogin ? 'Login to continue to payment.' : 'Register to purchase your subscription.'}
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <input
            type="email" placeholder="Email Address" required
            value={form.email} onChange={e => setForm({...form, email: e.target.value})}
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d45', padding: '12px 16px', borderRadius: 10, color: '#e8edf5', outline: 'none' }}
          />
          <PasswordInput
            value={form.password} onChange={e => setForm({...form, password: e.target.value})}
            placeholder="Password" required
          />
          
          {!isLogin && (
            <input
              type="text" placeholder="Referral Code (Optional)"
              value={form.referred_by_code} onChange={e => setForm({...form, referred_by_code: e.target.value})}
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d45', padding: '12px 16px', borderRadius: 10, color: '#00d68f', fontWeight: 600, outline: 'none' }}
            />
          )}

          <button disabled={loading} type="submit" className="btn-primary" style={{ justifyContent: 'center', padding: '12px', marginTop: 8 }}>
            {loading ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : (isLogin ? 'Login' : 'Register & Continue')}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.85rem', color: '#6b7fa3' }}>
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span onClick={() => setIsLogin(!isLogin)} style={{ color: '#00d68f', cursor: 'pointer', fontWeight: 600 }}>
            {isLogin ? 'Register' : 'Login'}
          </span>
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};



const PricingCard = ({ plan, onBuyClick, loadingPlan }) => (
  <div
    className="card-lift"
    style={{
      position: 'relative',
      background: plan.highlight
        ? 'linear-gradient(135deg, rgba(0,214,143,0.07) 0%, #0d1220 60%)'
        : '#0d1220',
      border: `1px solid ${plan.highlight ? '#00d68f' : '#1e2d45'}`,
      borderRadius: 20,
      padding: '2rem',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      transform: plan.name === 'Combo' ? 'scale(1.05)' : 'none',
      zIndex: plan.name === 'Combo' ? 2 : 1,
      boxShadow: plan.name === 'Combo' ? '0 20px 40px rgba(0,214,143,0.15)' : 'none',
      borderColor: plan.name === 'Combo' ? '#00d68f' : '#1e2d45',
    }}
  >
    {plan.tag && (
      <span style={{
        position: 'absolute', top: -14, left: '50%', transform: 'translateX(-50%)',
        background: '#00d68f', color: '#080c14', fontSize: '0.72rem', fontWeight: 800,
        letterSpacing: '0.06em', textTransform: 'uppercase', padding: '4px 14px',
        borderRadius: 999, whiteSpace: 'nowrap',
      }}>{plan.tag}</span>
    )}

    <div style={{ marginBottom: '1.25rem' }}>
      <p style={{ color: '#6b7fa3', fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{plan.name}</p>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ fontFamily: 'Outfit', fontSize: '2.5rem', fontWeight: 800, color: '#e8edf5' }}>₹{plan.price}</span>
        <span style={{ color: '#6b7fa3', fontSize: '0.85rem' }}>/mo</span>
      </div>
      <p style={{ color: '#6b7fa3', fontSize: '0.875rem', marginTop: 8 }}>{plan.desc}</p>
    </div>

    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12, flexGrow: 1, marginBottom: '1.75rem' }}>
      {plan.features.map((f, i) => (
        <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b0bdd4', fontSize: '0.875rem' }}>
          <span style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(0,214,143,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Check size={11} color="#00d68f" strokeWidth={3} />
          </span>
          {f}
        </li>
      ))}
    </ul>

    <button
      onClick={() => onBuyClick(plan.id)}
      disabled={!!loadingPlan}
      className={plan.highlight ? 'btn-primary' : 'btn-outline'}
      style={{ justifyContent: 'center', width: '100%', opacity: loadingPlan ? 0.7 : 1, cursor: loadingPlan ? 'wait' : 'pointer' }}
    >
      {loadingPlan === plan.id ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <>Buy Plan <ArrowRight size={16} /></>}
    </button>
  </div>
);

const PricingSection = () => {
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [authModalPlan, setAuthModalPlan] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);

  const startPaymentFlow = async (planId, token) => {
    setLoadingPlan(planId);

    try {
      // 1. Create Order
      const res = await api.post("/create-order", { plan: planId });
      const order = res.data;

      // 2. Open Razorpay Checkout
      const options = {
        key: order.key_id || "rzp_test_Si25RisancAmya", // Fallback to provided test key
        amount: order.amount,
        currency: order.currency,
        name: "QuantBot",
        description: order.plan_label || (planId.toUpperCase() + " Plan"),
        order_id: order.order_id,
        handler: async function (response) {
          try {
            // 3. Verify Payment
            await api.post("/verify-payment", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success("Payment Verified & Plan Activated! ✅");
            setTimeout(() => {
              window.location.href = '/user-dashboard';
            }, 1500);
          } catch (err) {
            toast.error("Payment verification failed! ❌");
          }
        },
        prefill: {
          email: JSON.parse(localStorage.getItem('user') || '{}').email || "",
        },
        theme: {
          color: "#00d68f",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to initiate payment ❌");
    } finally {
      setLoadingPlan(null);
    }
  };

  const handleBuyClick = (planId) => {
    setSelectedPlan(planId);
    const token = localStorage.getItem('token');
    console.log("PAYMENT TOKEN:", token);
    if (!token) {
      alert("No account found. Please register or login to continue.");
      setAuthModalPlan(planId);
      return;
    }
    startPaymentFlow(planId, token);
  };

  return (
    <section id="pricing" style={{ padding: '100px 24px', position: 'relative' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 64 }}>
          <span style={{ display: 'inline-block', background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)', color: '#00d68f', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', padding: '5px 14px', borderRadius: 999, marginBottom: 18 }}>Pricing</span>
          <button onClick={() => { localStorage.clear(); alert("Session cleared!"); }} style={{ display: 'inline-block', marginLeft: 10, background: 'rgba(255,0,0,0.1)', border: '1px solid red', color: 'red', fontSize: '0.78rem', padding: '5px 14px', borderRadius: 999, cursor: 'pointer' }}>Clear Session</button>
          <h2 style={{ fontFamily: 'Outfit', fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', fontWeight: 800, margin: '0 0 14px', color: '#e8edf5' }}>Choose Your Market</h2>
          <p style={{ color: '#6b7fa3', maxWidth: 480, margin: '0 auto', fontSize: '0.975rem', lineHeight: 1.65 }}>
            Pick the markets you want covered. Our system handles everything from strategy to execution.
          </p>
        </div>


        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24, alignItems: 'start' }}>
          {plans.map(p => (
            <PricingCard key={p.id} plan={p} onBuyClick={handleBuyClick} loadingPlan={loadingPlan} />
          ))}
        </div>

        <p style={{ textAlign: 'center', marginTop: 40, color: '#6b7fa3', fontSize: '0.82rem', fontStyle: 'italic', borderTop: '1px solid #1e2d45', paddingTop: 32 }}>
          Trading is handled by our system. Users do not manually execute trades.
        </p>
      </div>

      <AuthModal
        isOpen={!!authModalPlan}
        onClose={() => setAuthModalPlan(null)}
        onSuccess={(token) => {
          const planId = authModalPlan;
          setAuthModalPlan(null);
          startPaymentFlow(planId, token);
        }}
      />
    </section>
  );
};

export default PricingSection;
