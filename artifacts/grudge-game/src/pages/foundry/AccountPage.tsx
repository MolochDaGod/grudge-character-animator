import React from 'react';
import { useFoundry } from './foundryStore';

export function AccountPage() {
  const { state, updateState } = useFoundry();

  return (
    <div className={`page ${state.currentPage === 'account' ? 'active' : ''}`}>
      <div className="page-header"><h2 className="page-title">👤 Account</h2></div>

      <div className="acct-tabs">
        <button className={`acct-tab-btn ${state.acctTab === 'characters' ? 'active' : ''}`} onClick={() => updateState({ acctTab: 'characters' })}>⚔ Characters</button>
        <button className={`acct-tab-btn ${state.acctTab === 'crafting' ? 'active' : ''}`} onClick={() => updateState({ acctTab: 'crafting' })}>🔨 Crafting Log</button>
        <button className={`acct-tab-btn ${state.acctTab === 'island' ? 'active' : ''}`} onClick={() => updateState({ acctTab: 'island' })}>🏝 Home Island</button>
      </div>

      {state.acctTab === 'characters' && (
        <div className="acct-tab-content active">
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-title">⚔ Your Characters
              <span style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'Inter', fontWeight: 400, marginLeft: 6 }}>(frontend demo mode)</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', padding: 12 }}>
              Account sync requires a backend connection. This is a local frontend-only demo.
            </div>
          </div>
        </div>
      )}

      {state.acctTab === 'crafting' && (
        <div className="acct-tab-content active">
          <div className="card">
            <div className="card-title">🔨 Crafting Stats</div>
            <div className="grid3" style={{ marginBottom: 12 }}>
              <div className="stat-card"><div className="stat-val">{state.stats.totalCrafts}</div><div className="stat-label">Total Crafts</div></div>
              <div className="stat-card"><div className="stat-val">{state.stats.itemsCrafted}</div><div className="stat-label">Items Crafted</div></div>
              <div className="stat-card"><div className="stat-val">{state.stats.materialsUsed}</div><div className="stat-label">Mats Used</div></div>
            </div>
          </div>
          
          <div className="card" style={{ marginTop: 12 }}>
            <div className="card-title">Full Activity Log</div>
            <div className="log">
              {state.log.map((l, i) => (
                <div key={i} className={`log-entry ${l.type}`}>
                  <span className="time">{l.time}</span>
                  <span>{l.msg}</span>
                </div>
              ))}
              {state.log.length === 0 && <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>No activity yet.</div>}
            </div>
          </div>
        </div>
      )}

      {state.acctTab === 'island' && (
        <div className="acct-tab-content active">
          <div className="card">
            <div className="card-title">🏝 Home Island</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', padding: 12 }}>
              Home Island sync is disabled in frontend-only mode.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
