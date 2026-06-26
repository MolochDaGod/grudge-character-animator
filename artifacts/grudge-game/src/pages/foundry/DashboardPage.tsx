import { useFoundry } from './foundryStore';
import { RECIPES } from './foundryData';
import { professionEmblem } from '@/lib/itemIcons';
import { Card, StatCard, XpBar } from './ui';

export function DashboardPage() {
  const { state, updateState } = useFoundry();
  const totalLvl = Object.values(state.professions).reduce((a, p) => a + p.level, 0);
  const totalItems = Object.values(state.inventory).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard value={state.stats.totalCrafts} label="Total Crafts" />
        <StatCard value={totalLvl} label="Combined Level" />
        <StatCard value={RECIPES.length} label="Known Recipes" />
        <StatCard value={totalItems} label="Materials" />
        <StatCard value={Object.keys(state.inventory).length} label="Unique Items" />
        <StatCard value={state.stats.materialsUsed} label="Materials Used" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Professions">
          <div className="space-y-2">
            {Object.entries(state.professions).map(([name, p]) => {
              const pct = Math.min(100, (p.xp / p.xpNext) * 100);
              const Icon = professionEmblem(name);
              return (
                <button
                  key={name}
                  onClick={() => updateState({ currentPage: `prof-${name.toLowerCase()}` })}
                  className="w-full rounded-md border border-amber-900/25 bg-black/20 p-2.5 text-left transition hover:border-amber-700/40 hover:bg-amber-500/5"
                >
                  <div className="flex items-center gap-3">
                    <Icon size={22} color={p.color} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-amber-50">{name}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{p.role}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs" style={{ color: p.color }}>Lv {p.level}</div>
                      <div className="text-[9px] text-muted-foreground">{p.xp}/{p.xpNext} XP</div>
                    </div>
                  </div>
                  <XpBar value={pct} color={p.color} />
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="Recent Activity">
          <div className="kit-scroll max-h-[360px] space-y-1 overflow-y-auto pr-1">
            {state.log.length === 0 && (
              <div className="text-[11px] text-muted-foreground">No activity yet. Gather and craft to begin.</div>
            )}
            {state.log.map((l, i) => (
              <div key={i} className="flex items-center gap-2 border-b border-amber-900/10 py-1 text-[11px]">
                <span className="font-mono text-[10px] text-muted-foreground">{l.time}</span>
                <span
                  className={
                    l.type === 'craft'
                      ? 'text-emerald-300/90'
                      : l.type === 'fail'
                      ? 'text-red-400/90'
                      : 'text-amber-100/80'
                  }
                >
                  {l.msg}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
