import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Shield, Clock, Server, Lock, ChevronRight } from 'lucide-react';
import Navbar from '../components/Navbar';

/* ── Step card ─────────────────────────────────────── */
const Step = ({ num, title, desc }) => (
  <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start' }}>
    <div style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 12, background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit', fontWeight: 800, fontSize: '0.9rem', color: '#00d68f' }}>{num}</div>
    <div>
      <h4 style={{ margin: '0 0 5px', fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: '#e8edf5' }}>{title}</h4>
      <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.875rem', lineHeight: 1.6 }}>{desc}</p>
    </div>
  </div>
);

/* ── Trust pill ─────────────────────────────────────── */
const TrustPill = ({ icon: Icon, label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 12, padding: '10px 16px' }}>
    <Icon size={16} color="#00d68f" />
    <span style={{ color: '#b0bdd4', fontSize: '0.875rem', fontWeight: 500 }}>{label}</span>
  </div>
);

/* ── Main ───────────────────────────────────────────── */
const LandingPage = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      // Small timeout to ensure the element is fully rendered before scrolling
      setTimeout(() => {
        const element = document.getElementById(location.hash.slice(1));
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location]);

  return (
  <div style={{ background: '#080c14', minHeight: '100vh', color: '#e8edf5' }}>
    <div className="orb orb-1" />
    <div className="orb orb-2" />
    <Navbar />

    {/* ─── HERO ────────────────────────────────────────── */}
    <section style={{ position: 'relative', zIndex: 1, paddingTop: 160, paddingBottom: 100, paddingLeft: 24, paddingRight: 24, textAlign: 'center' }}>
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        <div className="fade-up" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(0,214,143,0.08)', border: '1px solid rgba(0,214,143,0.2)', color: '#00d68f', fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '6px 16px', borderRadius: 999, marginBottom: 28 }}>
          <span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#00d68f', display: 'inline-block' }} />
          Fully Managed Trading System
        </div>

        <h1 className="fade-up-delay-1" style={{ fontFamily: 'Outfit', fontSize: 'clamp(2.2rem, 6vw, 4rem)', fontWeight: 800, lineHeight: 1.13, letterSpacing: '-0.03em', margin: '0 0 22px', color: '#e8edf5' }}>
          Automated Trading.<br />
          <span style={{ color: '#00d68f' }}>Managed for You.</span>
        </h1>

        <p className="fade-up-delay-2" style={{ color: '#6b7fa3', fontSize: 'clamp(1rem, 2vw, 1.15rem)', lineHeight: 1.7, maxWidth: 560, margin: '0 auto 40px' }}>
          Connect your MT5 account and let our system handle trading execution securely. No manual intervention required.
        </p>

        <div className="fade-up-delay-3" style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/connect-account" className="btn-primary">
            Connect Account <ArrowRight size={17} />
          </Link>
          <Link to="/pricing" className="btn-outline">
            View Pricing
          </Link>
        </div>
      </div>

      {/* Glow line below hero */}
      <div style={{ maxWidth: 700, margin: '80px auto 0', height: 1, background: 'linear-gradient(90deg, transparent, rgba(0,214,143,0.25), transparent)' }} />
    </section>

    {/* ─── HOW IT WORKS ─────────────────────────────────── */}
    <section id="how-it-works" style={{ position: 'relative', zIndex: 1, padding: '80px 24px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 60, alignItems: 'center' }}>
        <div>
          <span style={{ display: 'inline-block', background: 'rgba(0,214,143,0.1)', border: '1px solid rgba(0,214,143,0.2)', color: '#00d68f', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', padding: '5px 14px', borderRadius: 999, marginBottom: 20 }}>
            How It Works
          </span>
          <h2 style={{ fontFamily: 'Outfit', fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)', fontWeight: 800, margin: '0 0 14px', lineHeight: 1.2 }}>
            Simple to Join.<br />Powerful by Design.
          </h2>
          <p style={{ color: '#6b7fa3', fontSize: '0.975rem', lineHeight: 1.7, marginBottom: 40 }}>
            We built QuantBot so you don't need any trading knowledge. You connect once — we handle everything else.
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <Step num="01" title="Connect your MT5 account" desc="Enter your MT5 login, password, and broker server. Takes under a minute." />
          <div style={{ height: 1, background: 'linear-gradient(90deg, rgba(0,214,143,0.2), transparent)' }} />
          <Step num="02" title="Our system activates trading" desc="After your account is verified, our admin activates the trading engine for you." />
          <div style={{ height: 1, background: 'linear-gradient(90deg, rgba(0,214,143,0.2), transparent)' }} />
          <Step num="03" title="Trades execute automatically" desc="The bot places and manages trades 24/7 without any input from your side." />
          <div style={{ height: 1, background: 'linear-gradient(90deg, rgba(0,214,143,0.2), transparent)' }} />
          <Step num="04" title="Monitor through updates" desc="Stay informed with regular performance summaries from our team." />
        </div>
      </div>
    </section>

    {/* ─── TRUST SECTION ────────────────────────────────── */}
    <section style={{ position: 'relative', zIndex: 1, padding: '80px 24px', background: 'rgba(255,255,255,0.015)', borderTop: '1px solid #1e2d45', borderBottom: '1px solid #1e2d45' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ fontFamily: 'Outfit', fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 800, margin: '0 0 12px' }}>
          Built on Trust & Security
        </h2>
        <p style={{ color: '#6b7fa3', fontSize: '0.975rem', maxWidth: 520, margin: '0 auto 44px', lineHeight: 1.65 }}>
          QuantBot is designed as a non-custodial system. We only execute trades — we never withdraw funds.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center', marginBottom: 48 }}>
          <TrustPill icon={Shield} label="Secure MT5 integration" />
          <TrustPill icon={Lock} label="Non-custodial system" />
          <TrustPill icon={Clock} label="24/7 automated execution" />
          <TrustPill icon={Server} label="Server-based trading engine" />
        </div>

        <div style={{ display: 'inline-block', background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 14, padding: '14px 28px', color: '#6b7fa3', fontSize: '0.85rem', lineHeight: 1.6 }}>
          <strong style={{ color: '#e8edf5' }}>Transparency note:</strong> Trading is handled entirely by our system. Users do not manually execute trades or control strategy.
        </div>
      </div>
    </section>

    {/* ─── PRICING MOVED TO /pricing ──────────────────── */}

    {/* ─── FOOTER CTA ───────────────────────────────────── */}
    <section style={{ position: 'relative', zIndex: 1, padding: '80px 24px', textAlign: 'center' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <h2 style={{ fontFamily: 'Outfit', fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)', fontWeight: 800, margin: '0 0 16px' }}>
          Ready to Get Started?
        </h2>
        <p style={{ color: '#6b7fa3', fontSize: '0.975rem', lineHeight: 1.65, marginBottom: 36 }}>
          Connect your MT5 account today and let the system start working for you.
        </p>
        <Link to="/connect-account" className="btn-primary" style={{ fontSize: '1rem', padding: '0.9rem 2rem' }}>
          Connect Your Account <ArrowRight size={18} />
        </Link>
      </div>
    </section>

    {/* ─── FOOTER ───────────────────────────────────────── */}
    <footer style={{ borderTop: '1px solid #1e2d45', padding: '28px 24px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#e8edf5' }}>Quant<span style={{ color: '#00d68f' }}>Bot</span></span>
        <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.82rem' }}>© 2026 QuantBot. Automated trading system. Not financial advice.</p>
      </div>
    </footer>
  </div>
  );
};

export default LandingPage;
