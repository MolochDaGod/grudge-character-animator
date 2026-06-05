import { useLocation } from 'wouter';
import '../styles/foundry.css';
import { FoundryProvider, useFoundry } from './foundry/foundryStore';
import { DashboardPage } from './foundry/DashboardPage';
import { CraftingBenchPage } from './foundry/CraftingBenchPage';
import { InventoryPage } from './foundry/InventoryPage';
import { AccountPage } from './foundry/AccountPage';
import { ProfessionPage } from './foundry/ProfessionPage';
import { Toast, LevelUpOverlay, RewardPops } from './foundry/Toast';
import { professionIcon } from './foundry/foundryData';
import { GameScreen } from '@/components/kit/GameScreen';
import { ModalPanel, KitTabs } from '@/components/kit';
import { AccountBadge } from '@/components/AccountBadge';

const MAIN_TABS: { id: string; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'crafting', label: 'Crafting' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'account', label: 'Account' },
];

const PROFS: [string, string][] = [
  ['miner', 'Miner'],
  ['forester', 'Forester'],
  ['mystic', 'Mystic'],
  ['chef', 'Chef'],
  ['engineer', 'Engineer'],
];

function FoundryNav() {
  const { state, updateState } = useFoundry();
  const main = state.currentPage.startsWith('prof-') ? '' : state.currentPage;
  return (
    <div className="mb-4 space-y-2.5 border-b border-amber-900/30 pb-3">
      <KitTabs tabs={MAIN_TABS} active={main} onChange={(id) => updateState({ currentPage: id })} />
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {PROFS.map(([id, name]) => {
          const Icon = professionIcon(name);
          const p = state.professions[name];
          const active = state.currentPage === `prof-${id}`;
          return (
            <button
              key={id}
              onClick={() => updateState({ currentPage: `prof-${id}` })}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] uppercase tracking-wide transition ${
                active ? 'bg-amber-500/15 text-amber-200' : 'text-muted-foreground hover:text-amber-100'
              }`}
              style={active ? { boxShadow: `inset 0 0 0 1px ${(p?.color ?? '#d4a843') + '66'}` } : undefined}
            >
              <Icon size={14} color={p?.color} />
              {name}
              <span className="font-mono text-[10px] text-amber-100/70">Lv{p?.level ?? 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CurrentPage() {
  const { state } = useFoundry();
  const page = state.currentPage;
  if (page === 'crafting') return <CraftingBenchPage />;
  if (page === 'inventory') return <InventoryPage />;
  if (page === 'account') return <AccountPage />;
  if (page.startsWith('prof-')) return <ProfessionPage profId={page} />;
  return <DashboardPage />;
}

function FoundryApp() {
  const [, navigate] = useLocation();
  return (
    <div className="foundry-root">
      <GameScreen title="">
        <Toast />
        <LevelUpOverlay />
        <RewardPops />
        <div className="flex justify-center px-4 pb-10">
          <ModalPanel
            title="Foundry"
            onClose={() => navigate('/')}
            className="w-[1180px] max-w-full"
            headerRight={
              <div className="absolute right-9 top-1.5">
                <AccountBadge />
              </div>
            }
          >
            <FoundryNav />
            <CurrentPage />
          </ModalPanel>
        </div>
      </GameScreen>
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
