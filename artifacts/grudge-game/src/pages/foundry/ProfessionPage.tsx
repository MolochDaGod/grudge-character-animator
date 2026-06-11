import { Package } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES } from './foundryData';
import { CraftIcon } from './CraftIcon';
import { professionEmblem } from '@/lib/itemIcons';
import { Card, XpBar } from './ui';

export function ProfessionPage({ profId }: { profId: string }) {
  const { state, updateState } = useFoundry();
  const base = profId.replace('prof-', '');
  const profName = base.charAt(0).toUpperCase() + base.slice(1);
  const p = state.professions[profName];
  if (!p) return null;

  const profRecipes = RECIPES.filter((r) => r.prof === profName || r.prof === 'All');
  const Icon = professionEmblem(profName);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <Icon size={30} color={p.color} />
            <div>
              <div className="font-serif text-lg font-bold" style={{ color: p.color }}>{profName}</div>
              <div className="text-[11px] text-muted-foreground">{p.role}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-sm font-bold" style={{ color: p.color }}>Level {p.level}</div>
            <div className="text-[10px] text-muted-foreground">{p.xp} / {p.xpNext} XP · {p.totalCrafts} crafted</div>
          </div>
        </div>
        <XpBar value={Math.min(100, (p.xp / p.xpNext) * 100)} color={p.color} />
      </Card>

      <Card title={`${profName} Recipes`}>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {profRecipes.map((r) => {
            return (
              <button
                key={r.id}
                onClick={() => updateState({ currentPage: 'crafting', selectedRecipeId: r.id })}
                className="flex items-center gap-2 rounded-md border border-amber-900/25 bg-black/20 p-2 text-left transition hover:border-amber-700/40 hover:bg-amber-500/5"
              >
                <span className="text-amber-200/80"><CraftIcon name={r.n} fallback={r.icon || Package} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-semibold text-amber-50">{r.n}</div>
                  <div className="truncate text-[10px] text-muted-foreground">Tier {r.tier} · {r.type}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
