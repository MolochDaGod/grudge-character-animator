import React from 'react';
import { Swords } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES, professionIcon } from './foundryData';

export function DashboardPage() {
  const { state, updateState } = useFoundry();

  const totalLvl = Object.values(state.professions).reduce((a,p) => a + p.level, 0);
  const totalItems = Object.values(state.inventory).reduce((a,b) => a+b, 0);

  return (
    <div className={`page ${state.currentPage === 'dashboard' ? 'active' : ''}`}>
      <div className="page-header"><h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Swords size={20} /> Crafting Dashboard</h2></div>
      
      <div className="grid4">
        <div className="stat-card"><div className="stat-val">{state.stats.totalCrafts}</div><div className="stat-label">Total Crafts</div></div>
        <div className="stat-card"><div className="stat-val">{totalLvl}</div><div className="stat-label">Combined Level</div></div>
        <div className="stat-card"><div className="stat-val">{RECIPES.length}</div><div className="stat-label">Known Recipes</div></div>
        <div className="stat-card"><div className="stat-val">{totalItems}</div><div className="stat-label">Materials</div></div>
        <div className="stat-card"><div className="stat-val">{Object.keys(state.inventory).length}</div><div className="stat-label">Unique Items</div></div>
        <div className="stat-card"><div className="stat-val">{state.stats.materialsUsed}</div><div className="stat-label">Materials Used</div></div>
      </div>

      <div className="grid2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title">Professions</div>
          {Object.entries(state.professions).map(([name, p]) => {
            const pct = Math.min(100, (p.xp / p.xpNext) * 100);
            const ProfIcon = professionIcon(name);
            return (
              <div key={name} className="prof-card" onClick={() => updateState({ currentPage: `prof-${name.toLowerCase()}` })} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <ProfIcon size={24} color={p.color} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{name}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>{p.role}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: p.color }}>Lv {p.level}</div>
                    <div style={{ fontSize: 9, color: 'var(--text-dim)' }}>{p.xp}/{p.xpNext} XP</div>
                  </div>
                </div>
                <div className="prof-xp-bar"><div className="prof-xp-fill" style={{ width: `${pct}%`, background: p.color }}></div></div>
              </div>
            );
          })}
        </div>
        <div className="card">
          <div className="card-title">Recent Activity</div>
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
    </div>
  );
}
