import React from 'react';
import { Play, Pause, Server, User } from 'lucide-react';

const ClientTable = ({ clients, onToggle }) => (
  <div style={{ background: '#0d1220', border: '1px solid #1e2d45', borderRadius: 16, overflowX: 'auto' }}>
    {/* Table header */}
    <div style={{ display: 'grid', gridTemplateColumns: '80px 1.5fr 2fr 130px 130px', padding: '14px 24px', background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid #1e2d45', minWidth: 600 }}>
      {['ID', 'Login', 'Server', 'Status', 'Action'].map(h => (
        <span key={h} style={{ color: '#6b7fa3', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{h}</span>
      ))}
    </div>

    {clients.length === 0 ? (
      <div style={{ padding: '48px 24px', textAlign: 'center', color: '#6b7fa3', fontSize: '0.9rem' }}>
        No clients connected yet.
      </div>
    ) : (
      clients.map((c, idx) => (
        <div key={c.id} style={{
          display: 'grid', gridTemplateColumns: '80px 1.5fr 2fr 130px 130px',
          padding: '16px 24px', alignItems: 'center', minWidth: 600,
          borderBottom: idx < clients.length - 1 ? '1px solid rgba(30,45,69,0.5)' : 'none',
          transition: 'background 0.2s',
          whiteSpace: 'nowrap'
        }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.025)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <span style={{ color: '#6b7fa3', fontSize: '0.85rem' }}>#{c.id}</span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#1e2d45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <User size={15} color="#6b7fa3" />
            </div>
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.login}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6b7fa3', fontSize: '0.85rem' }}>
            <Server size={13} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.server}</span>
          </div>

          <div>
            {c.paused ? (
              <span className="badge-paused"><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f87171', display: 'inline-block' }} />Paused</span>
            ) : (
              <span className="badge-active"><span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#00d68f', display: 'inline-block' }} />Active</span>
            )}
          </div>

          <div>
            <button
              onClick={() => onToggle(c.id)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                background: c.paused ? 'rgba(0,214,143,0.1)' : 'rgba(239,68,68,0.1)',
                color: c.paused ? '#00d68f' : '#f87171',
                transition: 'background 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = c.paused ? 'rgba(0,214,143,0.2)' : 'rgba(239,68,68,0.2)'}
              onMouseLeave={e => e.currentTarget.style.background = c.paused ? 'rgba(0,214,143,0.1)' : 'rgba(239,68,68,0.1)'}
            >
              {c.paused ? <><Play size={13} />Resume</> : <><Pause size={13} />Pause</>}
            </button>
          </div>
        </div>
      ))
    )}
  </div>
);

export default ClientTable;
