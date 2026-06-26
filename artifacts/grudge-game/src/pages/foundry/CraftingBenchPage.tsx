import { useState } from 'react';
import { Hammer, Package, ArrowRight, Loader2, Ban } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES, resourceIcon } from './foundryData';
import { CraftIcon } from './CraftIcon';
import { professionEmblem } from '@/lib/itemIcons';
import { Card, Chip } from './ui';
import { Slot, KitButton } from '@/components/kit';

const TIER_COLORS = ['#8a8a8a', '#22c55e', '#60a5fa', '#a78bfa', '#f59e0b', '#ef4444', '#ec4899', '#f97316', '#dc2626'];

export function CraftingBenchPage() {
  const { state, updateState, checkCanCraft, craftItem } = useFoundry();
  const [profFilter, setProfFilter] = useState('All');

  const filtered = RECIPES.filter((r) => {
    if (profFilter !== 'All' && r.prof !== profFilter && r.prof !== 'All') return false;
    if (state.filterTier !== 'all' && r.tier !== parseInt(state.filterTier, 10)) return false;
    if (state.filterType !== 'all' && r.type.toLowerCase() !== state.filterType) return false;
    return true;
  });
  const tiers = Array.from(new Set(RECIPES.map((r) => r.tier))).sort((a, b) => a - b);
  const types = Array.from(new Set(RECIPES.map((r) => r.type.toLowerCase())));
  const selectedRecipe = RECIPES.find((r) => r.id === state.selectedRecipeId);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(300px,360px)]">
      <Card
        title="Recipes"
        right={
          <div className="flex flex-wrap items-center gap-1">
            {['All', 'Miner', 'Forester', 'Mystic', 'Chef', 'Engineer'].map((p) => {
              const Emblem = p === 'All' ? null : professionEmblem(p);
              const active = profFilter === p;
              return (
                <button
                  key={p}
                  onClick={() => setProfFilter(p)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] uppercase tracking-wide transition ${
                    active
                      ? 'border-amber-600/60 bg-amber-500/15 text-amber-100'
                      : 'border-amber-900/30 text-muted-foreground hover:border-amber-700/40 hover:text-amber-100'
                  }`}
                >
                  {Emblem && <Emblem size={16} />}
                  {p}
                </button>
              );
            })}
          </div>
        }
      >
        <div className="mb-2 flex flex-wrap items-center gap-1">
          <Chip active={state.filterTier === 'all'} onClick={() => updateState({ filterTier: 'all' })}>All Tiers</Chip>
          {tiers.map((t) => (
            <Chip key={t} active={state.filterTier === String(t)} onClick={() => updateState({ filterTier: String(t) })}>
              T{t}
            </Chip>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-1">
          <Chip active={state.filterType === 'all'} onClick={() => updateState({ filterType: 'all' })}>All Types</Chip>
          {types.map((t) => (
            <Chip key={t} active={state.filterType === t} onClick={() => updateState({ filterType: t })}>
              {t[0].toUpperCase() + t.slice(1)}
            </Chip>
          ))}
        </div>
        <div className="kit-scroll grid max-h-[440px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {filtered.length === 0 && (
            <div className="col-span-full py-6 text-center text-[11px] text-muted-foreground">No recipes match filters</div>
          )}
          {filtered.map((r) => {
            const can = checkCanCraft(r);
            const isSel = state.selectedRecipeId === r.id;
            return (
              <button
                key={r.id}
                onClick={() => updateState({ selectedRecipeId: r.id })}
                className={`flex items-center gap-2 rounded-md border p-2 text-left transition ${
                  isSel
                    ? 'border-amber-600/60 bg-amber-500/10'
                    : 'border-amber-900/25 hover:border-amber-700/40 hover:bg-amber-500/5'
                } ${can ? '' : 'opacity-55'}`}
              >
                <span className="text-amber-200/80"><CraftIcon name={r.n} fallback={r.icon || Package} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-semibold text-amber-50">{r.n}</div>
                  <div className="truncate text-[10px] text-muted-foreground">{r.prof} · {r.type}</div>
                </div>
                <span
                  className="shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold"
                  style={{ color: TIER_COLORS[r.tier], borderColor: TIER_COLORS[r.tier] + '40' }}
                >
                  T{r.tier}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title={selectedRecipe ? 'Bench' : 'Select a Recipe'}>
        {!selectedRecipe ? (
          <p className="text-[11px] text-muted-foreground">Choose a recipe from the list to begin crafting.</p>
        ) : (
          (() => {
            const r = selectedRecipe;
            const can = checkCanCraft(r);
            const mats = Object.entries(r.mats || {});
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-amber-200"><CraftIcon name={r.n} fallback={r.icon || Package} size={20} /></span>
                  <div className="text-[13px] font-bold text-amber-50">{r.n}</div>
                </div>
                <p className="text-[11px] text-muted-foreground">{r.desc}</p>
                <div className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">Materials Required</div>
                <div className="grid grid-cols-3 gap-2">
                  {mats.map(([name, qty]) => {
                    const have = state.inventory[name] || 0;
                    const enough = have >= (qty as number);
                    return (
                      <div key={name} className="flex flex-col items-center gap-1">
                        <Slot
                          variant="inventory"
                          size={48}
                          title={name}
                          cornerText={
                            <span className={enough ? 'text-emerald-300' : 'text-red-400'}>{have}/{qty as number}</span>
                          }
                        >
                          <span className={enough ? 'text-amber-100' : 'text-red-300/70'}><CraftIcon name={name} fallback={resourceIcon(name)} size={20} /></span>
                        </Slot>
                        <span className="w-full truncate text-center text-[8.5px] text-muted-foreground">{name}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-center gap-2 rounded-md border border-amber-900/30 bg-black/30 py-2">
                  <ArrowRight size={16} className="text-amber-500/70" />
                  <span className="text-amber-200"><CraftIcon name={r.n} fallback={r.icon || Package} size={26} /></span>
                  <div>
                    <div className="text-[12px] font-semibold text-amber-50">{r.n}</div>
                    <div className="text-[9px] text-muted-foreground">{r.prof} · T{r.tier} · {r.type}</div>
                  </div>
                </div>
                <KitButton
                  size="lg"
                  tone={can ? 'green' : 'yellow'}
                  disabled={!can || state.isCrafting}
                  onClick={() => craftItem(r.id)}
                  className="w-full"
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    {state.isCrafting ? (
                      <><Loader2 size={15} className="animate-spin" /> Crafting...</>
                    ) : can ? (
                      <><Hammer size={15} /> Craft Item</>
                    ) : (
                      <><Ban size={15} /> Missing Materials</>
                    )}
                  </span>
                </KitButton>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: state.isCrafting ? '100%' : '0%',
                      transition: state.isCrafting ? 'width 1.5s linear' : 'none',
                    }}
                  />
                </div>
              </div>
            );
          })()
        )}
      </Card>
    </div>
  );
}
