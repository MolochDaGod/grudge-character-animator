import { useState } from 'react';
import { Leaf, Sparkles, Flame, Check, Package } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES, resourceIcon } from './foundryData';
import { CraftIcon } from './CraftIcon';
import { Card, Chip } from './ui';
import { KitButton } from '@/components/kit';

export function InventoryPage() {
  const { state, updateState, gatherMaterials } = useFoundry();
  const [filter, setFilter] = useState<'all' | 'material' | 'crafted'>('all');

  const itemsList = Object.entries(state.inventory).sort((a, b) => b[1] - a[1]);
  const filteredItems = itemsList.filter(([name]) => {
    const isCrafted = RECIPES.some((r) => r.n === name);
    if (filter === 'crafted') return isCrafted;
    if (filter === 'material') return !isCrafted;
    return true;
  });

  const suggestions = RECIPES.filter(
    (r) => r.mats && Object.entries(r.mats).every(([n, q]) => (state.inventory[n] || 0) >= (q as number)),
  );

  return (
    <div className="space-y-4">
      <Card
        title="Inventory"
        right={
          <KitButton onClick={gatherMaterials}>
            <span className="inline-flex items-center gap-1.5"><Leaf size={13} /> Gather</span>
          </KitButton>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All ({itemsList.length})</Chip>
          <Chip active={filter === 'material'} onClick={() => setFilter('material')}>Materials</Chip>
          <Chip active={filter === 'crafted'} onClick={() => setFilter('crafted')}>Crafted</Chip>
        </div>

        {suggestions.length > 0 && filter === 'all' && (
          <div className="mb-3">
            <div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-amber-300/80">
              <Sparkles size={12} /> Ready to Craft
              {state.gatherStreak >= 3 && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
                  <Flame size={11} /> Streak x{state.gatherStreak}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {suggestions.slice(0, 6).map((r) => {
                return (
                  <button
                    key={r.id}
                    onClick={() => updateState({ currentPage: 'crafting', selectedRecipeId: r.id })}
                    className="flex items-center gap-2 rounded-md border border-emerald-900/30 bg-emerald-500/5 p-2 text-left transition hover:border-emerald-700/40"
                  >
                    <span className="text-emerald-300/90"><CraftIcon name={r.n} fallback={r.icon || Package} size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-amber-50">{r.n}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{r.prof} · T{r.tier}</div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                      <Check size={11} /> CRAFT
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="kit-scroll grid max-h-[420px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
          {filteredItems.length === 0 && (
            <div className="col-span-full py-6 text-center text-[11px] text-muted-foreground">Inventory is empty</div>
          )}
          {filteredItems.map(([name, qty]) => {
            return (
              <div key={name} className="flex items-center gap-2 rounded-md border border-amber-900/25 bg-black/25 px-2 py-1.5">
                <span className="text-amber-200/80"><CraftIcon name={name} fallback={resourceIcon(name)} size={15} /></span>
                <span className="min-w-0 flex-1 truncate text-[11px] text-amber-50">{name}</span>
                <span className="font-mono text-[11px] text-amber-200">x{qty}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
