import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { RECIPES } from './foundryData';
import { professionEmblem } from '@/lib/itemIcons';
import { loadFoundrySave, saveFoundrySave } from '@/lib/cloudSave';
import { useAuthStore } from '@/state/authStore';

type Profession = {
  level: number;
  xp: number;
  xpNext: number;
  totalCrafts: number;
  color: string;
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
    Miner:     { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#ef4444', role: 'Metal · Weapons · Armor' },
    Forester:  { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#22c55e', role: 'Wood · Bows · Leather' },
    Mystic:    { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#a78bfa', role: 'Cloth · Staves · Enchants' },
    Chef:      { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#f59e0b', role: 'Food · Potions · Buffs' },
    Engineer:  { level: 1, xp: 0, xpNext: 100, totalCrafts: 0, color: '#60a5fa', role: 'Guns · Crossbows · Traps' },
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

/** Durable slice of the save (transient UI like the active page is excluded). */
function persistableSubset(s: AppState) {
  return {
    professions: s.professions,
    inventory: s.inventory,
    stats: s.stats,
    log: s.log.slice(-50),
    activeCharacterId: s.activeCharacterId,
    characterCrafting: s.characterCrafting,
  };
}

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

  // ── Auth-aware cloud-save ─────────────────────────────────────────────────
  // Source of truth is the player's Puter account when signed in (syncs across
  // devices), otherwise localStorage. We hold off persisting while hydrating so
  // an in-flight load never overwrites the backend with stale/default data.
  const authReady = useAuthStore((s) => s.ready);
  const signedIn = useAuthStore((s) => s.signedIn);
  const userUuid = useAuthStore((s) => s.user?.uuid ?? null);

  const hydratingRef = useRef(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // (Re)load the save whenever the signed-in identity changes.
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    hydratingRef.current = true;
    // Cancel any in-flight debounced save so a timer scheduled under the old
    // auth state can't write into the backend we're about to load from.
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    (async () => {
      const saved = await loadFoundrySave();
      if (cancelled) return;
      if (saved && typeof saved === 'object') {
        setState((s) => ({
          ...DEFAULT_STATE,
          ...s,
          ...(saved as Partial<AppState>),
          // Preserve this session's transient UI; never restore mid-craft state.
          currentPage: s.currentPage,
          acctTab: s.acctTab,
          selectedRecipeId: null,
          isCrafting: false,
        }));
      } else if (useAuthStore.getState().signedIn) {
        // Signed in with no cloud save yet — seed the account from local progress.
        await saveFoundrySave(persistableSubset(stateRef.current));
      }
      hydratingRef.current = false;
    })();
    return () => { cancelled = true; };
  }, [authReady, signedIn, userUuid]);

  // Debounced persist to the active backend.
  useEffect(() => {
    if (hydratingRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      // Re-check at fire time: an auth transition may have begun after we were
      // scheduled, in which case the load effect owns the backend.
      if (hydratingRef.current) return;
      void saveFoundrySave(persistableSubset(stateRef.current));
    }, 400);
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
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
          levelUps.push({ prof, level: p.level, color: p.color });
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
      addLog(`Not enough materials for ${recipe.n}`, 'fail');
      showToast(`Not enough materials!`, 'error');
      return;
    }

    // Side effects fire once, AFTER the state update (never inside the updater).
    outcome.levelUps.forEach(lv => {
      const ProfIcon = professionEmblem(lv.prof);
      setLevelUpOverlay({ ...lv, icon: <ProfIcon size={44} color={lv.color} /> });
      setRewardPops(prev => [...prev, {
        id: Date.now() + Math.random(),
        lines: [
          { text: `LEVEL UP!`, cls: 'lvl' },
          { text: `${lv.prof} → Lv ${lv.level}`, cls: 'gold' }
        ]
      }]);
    });

    addLog(`Crafted ${recipe.n}`, 'craft');
    showToast(`Crafted ${recipe.n}!`);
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

    addLog(`Gathered ${Object.keys(drops).length} types of materials`, '');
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
