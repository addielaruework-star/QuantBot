import React, { useEffect } from 'react';
import Navbar from '../components/Navbar';
import PricingSection from '../components/PricingCard';

const PricingPage = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div style={{ background: '#080c14', minHeight: '100vh', color: '#e8edf5', display: 'flex', flexDirection: 'column' }}>
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <Navbar />

      <div style={{ flexGrow: 1, paddingTop: 40 }}>
        <PricingSection />
      </div>

      <footer style={{ borderTop: '1px solid #1e2d45', padding: '28px 24px', marginTop: 'auto' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#e8edf5' }}>Quant<span style={{ color: '#00d68f' }}>Bot</span></span>
          <p style={{ margin: 0, color: '#6b7fa3', fontSize: '0.82rem' }}>© 2026 QuantBot. Automated trading system. Not financial advice.</p>
        </div>
      </footer>
    </div>
  );
};

export default PricingPage;
