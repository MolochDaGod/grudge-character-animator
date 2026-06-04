import React, { useEffect, useState } from 'react';
import { useFoundry } from './foundryStore';

export function Toast() {
  const { toast } = useFoundry();
  
  return (
    <div className={`toast ${toast ? 'show' : ''} ${toast?.type || ''}`}>
      {toast?.msg}
    </div>
  );
}

export function LevelUpOverlay() {
  const { levelUpOverlay, setLevelUpOverlay } = useFoundry();
  
  if (!levelUpOverlay) return null;

  return (
    <div className="lvl-overlay show" onClick={() => setLevelUpOverlay(null)}>
      <div className="lvl-inner">
        <div className="lvl-confetti">
          {Array.from({ length: 30 }).map((_, i) => (
            <div 
              key={i} 
              className="confetti-dot" 
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                background: ['#facc15', '#60a5fa', '#ef4444', '#22c55e'][Math.floor(Math.random() * 4)],
                animationDelay: `${Math.random() * 0.5}s`
              }} 
            />
          ))}
        </div>
        <div className="lvl-badge">{levelUpOverlay.icon}</div>
        <div className="lvl-title">Profession Level Up</div>
        <div className="lvl-prof" style={{ color: levelUpOverlay.color }}>{levelUpOverlay.prof}</div>
        <div className="lvl-number">{levelUpOverlay.level}</div>
        <div className="lvl-desc">New recipes unlocked. Keep crafting!</div>
        <div className="lvl-dismiss">Tap to continue</div>
      </div>
    </div>
  );
}

export function RewardPops() {
  const { rewardPops, setRewardPops } = useFoundry();
  
  useEffect(() => {
    if (rewardPops.length === 0) return undefined;
    const timer = setTimeout(() => {
      setRewardPops(rewardPops.slice(1));
    }, 2000);
    return () => clearTimeout(timer);
  }, [rewardPops, setRewardPops]);

  return (
    <>
      {rewardPops.map((pop, i) => (
        <div key={pop.id} className="reward-popup" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
          {pop.lines.map((line: any, li: number) => (
            <div key={li} className={`reward-line ${line.cls}`}>{line.text}</div>
          ))}
        </div>
      ))}
    </>
  );
}
