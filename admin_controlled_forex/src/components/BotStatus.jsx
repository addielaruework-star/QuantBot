import React from 'react';
import { Activity, Play, Square } from 'lucide-react';

const BotStatus = ({ isRunning, onStart, onStop, loading }) => (
  <div style={{ background: '#0d1220', border: `1px solid ${isRunning ? 'rgba(0,214,143,0.3)' : '#1e2d45'}`, borderRadius: 16, padding: '1.5rem', transition: 'border-color 0.3s' }}>
    {/* Status indicator */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.25rem' }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: isRunning ? 'rgba(0,214,143,0.12)' : 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s' }}>
        <Activity size={22} color={isRunning ? '#00d68f' : '#f87171'} />
      </div>
      <div>
        <p style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1rem', fontWeight: 700, color: '#e8edf5' }}>Bot Status</p>
        <p style={{ margin: '3px 0 0', fontSize: '0.875rem', fontWeight: 600, color: isRunning ? '#00d68f' : '#f87171', display: 'flex', alignItems: 'center', gap: 6 }}>
          {isRunning
            ? <><span className="pulse-dot" style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d68f', display: 'inline-block' }} />Bot Running</>
            : <><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f87171', display: 'inline-block' }} />Bot Stopped</>
          }
        </p>
      </div>
    </div>

    {/* Action buttons */}
    <div style={{ display: 'flex', gap: 10 }}>
      <button
        onClick={onStart}
        disabled={isRunning || loading}
        style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
          padding: '0.7rem', borderRadius: 10, border: 'none', cursor: isRunning ? 'not-allowed' : 'pointer',
          background: isRunning ? 'rgba(0,214,143,0.06)' : '#00d68f',
          color: isRunning ? 'rgba(0,214,143,0.4)' : '#080c14',
          fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.9rem',
          transition: 'all 0.2s',
          opacity: loading ? 0.6 : 1,
        }}
      >
        <Play size={16} /> Start
      </button>
      <button
        onClick={onStop}
        disabled={!isRunning || loading}
        style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
          padding: '0.7rem', borderRadius: 10, border: 'none', cursor: !isRunning ? 'not-allowed' : 'pointer',
          background: !isRunning ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.15)',
          color: !isRunning ? 'rgba(239,68,68,0.3)' : '#f87171',
          fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.9rem',
          transition: 'all 0.2s',
          opacity: loading ? 0.6 : 1,
        }}
      >
        <Square size={16} /> Stop
      </button>
    </div>
  </div>
);

export default BotStatus;
