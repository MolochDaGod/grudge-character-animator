import React, { createContext, useContext, useState, useEffect } from 'react';
import { RECIPES } from './foundryData';

type Profession = {
  level: number;
  xp: number;
  xpNext: number;
  totalCrafts: number;
  color: string;
  icon: string;
  role: string;
};

type LogEntry = {
  msg: string;
  type: string;
  time: string;
};

type CraftingStats = {
  totalCrafts: number;
  itemsCrafted: number;
  materialsUsed: number;
  failedCrafts: number;
};

type AppState = {
  user: any;
  activeCharacterId: string | null;
  currentPage: string;
  acctTab: string;
  characterCrafting: Record<string, any[]>;
  selectedRecipeId: string | null;
  filterTier: string;
  filterType: string;
  isCrafting: boolean;
  professions: Record<string, Profession>;
  inventory: Record<string, number>;
  log: LogEntry[];
  stats: CraftingStats;
  gatherStreak: number;
};

const DEFAULT_STATE: AppState = {
  user: null,
  activeCharacterId: null,
  currentPage: 'dashboard',
  acctTab: 'characters',
  characterCrafting: {},
  selectedRecipeId: null,
  filterTier: 'all',
  filterType: 'all',
  isCrafting: false,
  professions: {
    Miner:     { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#ef4444', icon: '⛏️', role: 'Metal · Weapons · Armor' },
    Forester:  { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#22c55e', icon: '🪓', role: 'Wood · Bows · Leather' },
    Mystic:    { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#a78bfa', icon: '🔮', role: 'Cloth · Staves · Enchants' },
    Chef:      { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#f59e0b', icon: '🍳', role: 'Food · Potions · Buffs' },
    Engineer:  { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#60a5fa', icon: '⚙️', role: 'Guns · Crossbows · Traps' },
  },
  inventory: {
    'Wood Scraps': 20, 'Stone Fragments': 15, 'Plant Fiber': 25, 'Animal Hide': 8,
    'Animal Bone': 6, 'Raw Meat': 10, 'Wild Herbs': 12, 'Water': 20,
    'Junk Ore': 10, 'Scrap Metal': 5, 'Torn Rag': 15, 'Leather Scraps': 8,
    'Charcoal': 6, 'Rotted Wood': 18, 'Copper Ore': 8, 'Iron Ore': 4,
    'Pine Log': 10, 'Oak Log': 5, 'Arcane Dust': 3, 'Herb': 10,
  },
  log: [],
  stats: { totalCrafts: 0, itemsCrafted: 0, materialsUsed: 0, failedCrafts: 0 },
  gatherStreak: 0,
};

type FoundryContextType = {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  updateState: (updates: Partial<AppState>) => void;
  addLog: (msg: string, type: string) => void;
  craftItem: (id: string) => void;
  gatherMaterials: () => void;
  checkCanCraft: (recipe: any) => boolean;
  toast: { msg: string; type: string } | null;
  setToast: (toast: { msg: string; type: string } | null) => void;
  showToast: (msg: string, type?: string) => void;
  levelUpOverlay: any;
  setLevelUpOverlay: (val: any) => void;
  rewardPops: any[];
  setRewardPops: (val: any[]) => void;
};

const FoundryContext = createContext<FoundryContextType | null>(null);

export function FoundryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('grudge-foundry-save-v1');
    if (saved) {
      try { return { ...DEFAULT_STATE, ...JSON.parse(saved) }; } catch (e) {}
    }
    return DEFAULT_STATE;
  });

  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const [levelUpOverlay, setLevelUpOverlay] = useState<any>(null);
  const [rewardPops, setRewardPops] = useState<any[]>([]);

  useEffect(() => {
    localStorage.setItem('grudge-foundry-save-v1', JSON.stringify({
      professions: state.professions,
      inventory: state.inventory,
      stats: state.stats,
      log: state.log.slice(-50),
      activeCharacterId: state.activeCharacterId,
      characterCrafting: state.characterCrafting,
    }));
  }, [state]);

  const updateState = (updates: Partial<AppState>) => setState(s => ({ ...s, ...updates }));

  const showToast = (msg: string, type: string = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const addLog = (msg: string, type: string = '') => {
    const d = new Date();
    const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    setState(s => ({
      ...s,
      log: [{ msg, type, time }, ...s.log].slice(0, 50)
    }));
  };

  const checkCanCraft = (recipe: any) => {
    if (!recipe.mats) return true;
    return Object.entries(recipe.mats).every(([name, qty]) => (state.inventory[name] || 0) >= (qty as number));
  };

  const craftingLockRef = React.useRef(false);

  const finishCraft = (recipe: any) => {
    let outcome: { failed: boolean; levelUps: any[] } = { failed: false, levelUps: [] };

    setState(s => {
      // Re-validate materials against the LATEST state before consuming anything.
      const haveAll = Object.entries(recipe.mats || {}).every(
        ([name, qty]) => (s.inventory[name] || 0) >= (qty as number)
      );
      if (!haveAll) {
        outcome = { failed: true, levelUps: [] };
        return { ...s, isCrafting: false, stats: { ...s.stats, failedCrafts: s.stats.failedCrafts + 1 } };
      }

      const nextInv = { ...s.inventory };
      let matsUsed = 0;
      Object.entries(recipe.mats || {}).forEach(([name, qty]) => {
        const q = qty as number;
        nextInv[name] = (nextInv[name] || 0) - q;
        if (nextInv[name] <= 0) delete nextInv[name];
        matsUsed += q;
      });
      nextInv[recipe.n] = (nextInv[recipe.n] || 0) + 1;

      const prof = recipe.prof === 'All' ? 'Miner' : recipe.prof;
      const xpGain = 15 + recipe.tier * 10;
      const nextProfs = { ...s.professions };
      const levelUps: any[] = [];
      if (nextProfs[prof]) {
        const p = { ...nextProfs[prof] };
        p.xp += xpGain;
        p.totalCrafts++;
        while (p.xp >= p.xpNext) {
          p.xp -= p.xpNext;
          p.level++;
          p.xpNext = Math.floor(p.xpNext * 1.5);
          levelUps.push({ prof, level: p.level, color: p.color, icon: p.icon });
        }
        nextProfs[prof] = p;
      }

      const nextStats = { ...s.stats };
      nextStats.totalCrafts++;
      nextStats.itemsCrafted++;
      nextStats.materialsUsed += matsUsed;

      outcome = { failed: false, levelUps };
      return { ...s, inventory: nextInv, professions: nextProfs, stats: nextStats, isCrafting: false };
    });

    craftingLockRef.current = false;

    if (outcome.failed) {
      addLog(`✖ Not enough materials for ${recipe.n}`, 'fail');
      showToast(`Not enough materials!`, 'error');
      return;
    }

    // Side effects fire once, AFTER the state update (never inside the updater).
    outcome.levelUps.forEach(lv => {
      setLevelUpOverlay(lv);
      setRewardPops(prev => [...prev, {
        id: Date.now() + Math.random(),
        lines: [
          { text: `🎉 LEVEL UP!`, cls: 'lvl' },
          { text: `${lv.icon} ${lv.prof} → Lv ${lv.level}`, cls: 'gold' }
        ]
      }]);
    });

    addLog(`🔨 Crafted ${recipe.n}`, 'craft');
    showToast(`Crafted ${recipe.icon} ${recipe.n}!`);
  };

  const craftItem = (id: string) => {
    // Synchronous lock: prevents rapid clicks from queueing multiple craft timers.
    if (craftingLockRef.current) return;
    const recipe = RECIPES.find(r => r.id === id);
    if (!recipe || !checkCanCraft(recipe)) return;

    craftingLockRef.current = true;
    updateState({ isCrafting: true });

    // Simulate craft time
    setTimeout(() => {
      finishCraft(recipe);
    }, 1500);
  };

  const gatherMaterials = () => {
    const nextStreak = state.gatherStreak + 1;
    
    const possible = ['Wood Scraps', 'Stone Fragments', 'Plant Fiber', 'Junk Ore', 'Rotted Wood', 'Herb', 'Water'];
    const drops: Record<string, number> = {};
    const numDrops = Math.floor(Math.random() * 3) + 2;
    for (let i=0; i<numDrops; i++) {
      const item = possible[Math.floor(Math.random() * possible.length)];
      drops[item] = (drops[item] || 0) + Math.floor(Math.random() * 3) + 1;
    }

    if (nextStreak >= 3 && Math.random() > 0.5) {
      const rares = ['Copper Ore', 'Iron Ore', 'Arcane Dust'];
      const rItem = rares[Math.floor(Math.random() * rares.length)];
      drops[rItem] = (drops[rItem] || 0) + 1;
    }

    setState(s => {
      const nextInv = { ...s.inventory };
      Object.entries(drops).forEach(([name, qty]) => {
        nextInv[name] = (nextInv[name] || 0) + qty;
      });
      return { ...s, inventory: nextInv, gatherStreak: nextStreak };
    });

    addLog(`🌿 Gathered ${Object.keys(drops).length} types of materials`, '');
    showToast(`Gathered materials!`);
  };

  return (
    <FoundryContext.Provider value={{
      state, setState, updateState, addLog, craftItem, gatherMaterials, checkCanCraft,
      toast, setToast, showToast,
      levelUpOverlay, setLevelUpOverlay,
      rewardPops, setRewardPops
    }}>
      {children}
    </FoundryContext.Provider>
  );
}

export function useFoundry() {
  const ctx = useContext(FoundryContext);
  if (!ctx) throw new Error('useFoundry must be used within FoundryProvider');
  return ctx;
}
