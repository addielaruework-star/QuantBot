import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bot, Lock, CheckCircle2, ArrowRight,
  CreditCard, ShieldAlert, AlertCircle,
} from 'lucide-react';


// ─── Animated subscription required wall ─────────────────────────────────────

/**
 * SubscriptionGate wraps any route that requires an active paid subscription.
 *
 * State machine:
 *   checking  → loading spinner (fetching token + subscription)
 *   subscribed → renders {children} (the real page)
 *   no-token  → "Register & subscribe" gate screen
 *   no-sub    → "Active subscription required" gate screen
 */
const SubscriptionGate = ({ children, sub, state }) => {
  // state: checking | subscribed | no-token | no-sub

  // ── Loading: show children with a subtle overlay, don't block ───────────────
  if (state === 'checking') {
    return <>{children}</>;
  }

  // ── Subscribed → render the real page ───────────────────────────────────────
  if (state === 'subscribed') return children;

  // ── Not logged in ────────────────────────────────────────────────────────────
  if (state === 'no-token') {
    return (
      <GateShell>
        <GateIcon icon={Lock} color="#f59e0b" bgColor="rgba(245,158,11,0.1)" borderColor="rgba(245,158,11,0.25)" />
        <GateBadge label="Account Required" color="#f59e0b" />

        <h1 style={styles.heading}>Create an Account First</h1>
        <p style={styles.subtext}>
          You need to register and purchase a subscription plan before you can connect your MT5 account.
        </p>

        <GateSteps steps={[
          { num: '01', label: 'Choose a Plan', desc: 'Select the market(s) you want automated.' },
          { num: '02', label: 'Complete Payment', desc: 'Secure checkout via Razorpay.' },
          { num: '03', label: 'Connect MT5 Account', desc: 'Link your broker account to activate trading.' },
        ]} />

        <CTAGroup />
      </GateShell>
    );
  }

  // ── Logged in but no active subscription ────────────────────────────────────
  return (
    <GateShell>
      <GateIcon icon={ShieldAlert} color="#f87171" bgColor="rgba(248,113,113,0.1)" borderColor="rgba(248,113,113,0.25)" />
      <GateBadge label="Subscription Required" color="#f87171" />

      <h1 style={styles.heading}>Active Subscription Needed</h1>

      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 10,
        background: 'rgba(248,113,113,0.06)', border: '1px solid rgba(248,113,113,0.2)',
        borderRadius: 12, padding: '14px 18px', marginBottom: '1.5rem', textAlign: 'left',
      }}>
        <AlertCircle size={16} color="#f87171" style={{ marginTop: 1, flexShrink: 0 }} />
        <p style={{ margin: 0, color: '#f87171', fontSize: '0.88rem', lineHeight: 1.65 }}>
          You need an active subscription to connect your account.
        </p>
      </div>

      <p style={styles.subtext}>
        Choose a plan below to unlock MT5 account connection and start automated trading.
      </p>

      <CTAGroup />
    </GateShell>
  );
};


// ─── Shared sub-components ────────────────────────────────────────────────────

/** Full-page shell matching the app dark theme */
const GateShell = ({ children }) => (
  <div style={{
    minHeight: '100vh', background: '#080c14',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    padding: '40px 20px',
  }}>
    <div className="orb orb-1" />
    <div className="orb orb-2" />

    {/* Logo */}
    <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', marginBottom: 40 }}>
      <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(0,214,143,0.12)', border: '1px solid rgba(0,214,143,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Bot size={22} color="#00d68f" />
      </div>
      <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#e8edf5', letterSpacing: '-0.02em' }}>
        Quant<span style={{ color: '#00d68f' }}>Bot</span>
      </span>
    </Link>

    {/* Gate card */}
    <div style={{
      position: 'relative', zIndex: 1,
      width: '100%', maxWidth: 520,
      background: '#0d1220', border: '1px solid #1e2d45',
      borderRadius: 24, padding: '2.5rem',
      boxShadow: '0 28px 70px rgba(0,0,0,0.45)',
      textAlign: 'center',
      animation: 'fadeUp 0.45s ease both',
    }}>
      {children}
    </div>

    <p style={{ position: 'relative', zIndex: 1, marginTop: 24, color: '#6b7fa3', fontSize: '0.78rem' }}>
      <Link to="/" style={{ color: '#6b7fa3', textDecoration: 'none', transition: 'color 0.2s' }}
        onMouseEnter={e => e.currentTarget.style.color = '#e8edf5'}
        onMouseLeave={e => e.currentTarget.style.color = '#6b7fa3'}
      >
        ← Back to Home
      </Link>
    </p>
  </div>
);

/** Circular icon for the gate */
const GateIcon = ({ icon: Icon, color, bgColor, borderColor }) => (
  <div style={{
    width: 72, height: 72, borderRadius: '50%',
    background: bgColor, border: `2px solid ${borderColor}`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    margin: '0 auto 20px',
  }}>
    <Icon size={32} color={color} />
  </div>
);

/** Pill badge */
const GateBadge = ({ label, color }) => (
  <span style={{
    display: 'inline-block',
    background: `${color}14`, border: `1px solid ${color}33`,
    color, fontSize: '0.72rem', fontWeight: 800,
    letterSpacing: '0.07em', textTransform: 'uppercase',
    padding: '4px 14px', borderRadius: 999, marginBottom: 18,
  }}>{label}</span>
);

/** 3-step process flow */
const GateSteps = ({ steps }) => (
  <div style={{
    background: 'rgba(255,255,255,0.025)', border: '1px solid #1e2d45',
    borderRadius: 14, padding: '1.25rem 1.5rem', marginBottom: '1.75rem', textAlign: 'left',
  }}>
    {steps.map((s, i) => (
      <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: i < steps.length - 1 ? 16 : 0 }}>
        <div style={{
          flexShrink: 0, width: 32, height: 32, borderRadius: 10,
          background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Outfit', fontWeight: 800, fontSize: '0.75rem', color: '#00d68f',
        }}>{s.num}</div>
        <div>
          <p style={{ margin: '0 0 3px', fontWeight: 700, fontSize: '0.88rem', color: '#e8edf5' }}>{s.label}</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6b7fa3', lineHeight: 1.5 }}>{s.desc}</p>
        </div>
      </div>
    ))}
  </div>
);

/** CTA buttons */
const CTAGroup = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <Link to="/pricing" className="btn-primary" style={{ justifyContent: 'center', fontSize: '1rem', padding: '0.9rem' }}>
      View Plans & Subscribe <ArrowRight size={17} />
    </Link>
    <Link to="/" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      color: '#6b7fa3', fontSize: '0.85rem', textDecoration: 'none', transition: 'color 0.2s', padding: '0.5rem',
    }}
      onMouseEnter={e => e.currentTarget.style.color = '#e8edf5'}
      onMouseLeave={e => e.currentTarget.style.color = '#6b7fa3'}
    >
      Return to Home
    </Link>
  </div>
);

// ─── Shared style objects ─────────────────────────────────────────────────────

const styles = {
  heading: {
    fontFamily: 'Outfit', fontSize: '1.65rem', fontWeight: 800,
    margin: '0 0 14px', color: '#e8edf5',
  },
  subtext: {
    color: '#6b7fa3', fontSize: '0.9rem', lineHeight: 1.65,
    margin: '0 0 1.5rem',
  },
};

export default SubscriptionGate;
