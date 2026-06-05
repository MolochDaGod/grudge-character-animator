import React from 'react';
import { Swords, LayoutDashboard, Hammer, Backpack, User, Globe } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { professionIcon } from './foundryData';

export function Sidebar() {
  const { state, updateState, showToast } = useFoundry();

  const handleNav = (page: string) => updateState({ currentPage: page });

  const totalItems = Object.values(state.inventory).reduce((a, b) => a + b, 0);

  const renderProfBtn = (id: string, name: string) => {
    const prof = state.professions[name];
    const Icon = professionIcon(name);
    return (
      <button 
        className={`nav-btn ${state.currentPage === `prof-${id}` ? 'active' : ''}`}
        onClick={() => handleNav(`prof-${id}`)}
      >
        <span className="icon"><Icon size={16} /></span>
        <span>{name}</span>
        <span className="badge prof-lvl">{prof?.level || 1}</span>
      </button>
    );
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Swords size={18} /> Grudge Crafting</h1>
        <small>Warlords Profession Suite</small>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Navigation</div>
        <button className={`nav-btn ${state.currentPage === 'dashboard' ? 'active' : ''}`} onClick={() => handleNav('dashboard')}>
          <span className="icon"><LayoutDashboard size={16} /></span><span>Dashboard</span>
        </button>
        <button className={`nav-btn ${state.currentPage === 'crafting' ? 'active' : ''}`} onClick={() => handleNav('crafting')}>
          <span className="icon"><Hammer size={16} /></span><span>Crafting Bench</span>
        </button>
        <button className={`nav-btn ${state.currentPage === 'inventory' ? 'active' : ''}`} onClick={() => handleNav('inventory')}>
          <span className="icon"><Backpack size={16} /></span><span>Inventory</span>
          <span className="badge" id="inv-count">{totalItems}</span>
        </button>
        <button className={`nav-btn ${state.currentPage === 'account' ? 'active' : ''}`} onClick={() => handleNav('account')}>
          <span className="icon"><User size={16} /></span><span>Account</span>
        </button>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Professions</div>
        {renderProfBtn('miner', 'Miner')}
        {renderProfBtn('forester', 'Forester')}
        {renderProfBtn('mystic', 'Mystic')}
        {renderProfBtn('chef', 'Chef')}
        {renderProfBtn('engineer', 'Engineer')}
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">Links</div>
        <a href="https://grudgewarlords.com" target="_blank" rel="noreferrer" className="nav-btn">
          <span className="icon"><Globe size={16} /></span><span>Grudge Warlords</span>
        </a>
      </div>

      <div className="sidebar-account">
        <span className={`account-dot ${state.user ? 'on' : ''}`}></span>
        <span className="account-name">{state.user ? 'Demo User' : 'Not signed in'}</span>
        <button className="auth-btn" onClick={() => {
          if (!state.user) {
            updateState({ user: { username: 'Demo User' } });
            showToast('Signed in (demo frontend mode)');
          } else {
            updateState({ user: null });
          }
        }}>
          {state.user ? 'Sign Out' : 'Sign In (demo)'}
        </button>
      </div>
    </aside>
  );
}
