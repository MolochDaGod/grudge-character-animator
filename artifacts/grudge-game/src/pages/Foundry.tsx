import React from 'react';
import { Link } from 'wouter';
import '../styles/foundry.css';
import { FoundryProvider } from './foundry/foundryStore';
import { Sidebar } from './foundry/Sidebar';
import { DashboardPage } from './foundry/DashboardPage';
import { CraftingBenchPage } from './foundry/CraftingBenchPage';
import { InventoryPage } from './foundry/InventoryPage';
import { AccountPage } from './foundry/AccountPage';
import { ProfessionPage } from './foundry/ProfessionPage';
import { Toast, LevelUpOverlay, RewardPops } from './foundry/Toast';

function FoundryApp() {
  return (
    <div className="foundry-root">
      <div className="app">
        <Sidebar />
        <div className="main">
          <Toast />
          <LevelUpOverlay />
          <RewardPops />

          <div style={{ position: 'absolute', top: 16, right: 24, zIndex: 10 }}>
            <Link href="/" className="filter-btn" style={{ textDecoration: 'none', display: 'inline-block' }}>
              &larr; Back to Codex
            </Link>
          </div>

          <DashboardPage />
          <CraftingBenchPage />
          <InventoryPage />
          <AccountPage />
          
          {['prof-miner', 'prof-forester', 'prof-mystic', 'prof-chef', 'prof-engineer'].map(profId => (
            <ProfessionPage key={profId} profId={profId} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Foundry() {
  return (
    <FoundryProvider>
      <FoundryApp />
    </FoundryProvider>
  );
}
