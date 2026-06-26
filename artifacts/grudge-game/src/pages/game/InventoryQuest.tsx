import { useMemo, useState } from "react";
import { Dot } from "lucide-react";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, Slot, tex, RARITY, type Rarity } from "@/components/kit";
import { ItemIcon } from "@/lib/itemIcons";
import {
  useGrudgeWeapons,
  flattenWeapons,
  computeWeaponStats,
  weaponIconCandidates,
  type FlatWeaponItem,
} from "@/lib/grudge-api";

/**
 * Real weapon icon art from the Grudge ObjectStore, walking the ordered
 * candidate URLs and falling back to a lucide vector glyph (never emoji) if
 * every candidate 404s.
 */
function WeaponIcon({ item, size }: { item: FlatWeaponItem; size: number }) {
  const candidates = useMemo(() => weaponIconCandidates(item), [item]);
  const [idx, setIdx] = useState(0);
  const src = candidates[idx];
  if (!src) return <ItemIcon name={item.name} size={size} />;
  return (
    <img
      src={src}
      alt=""
      style={{ width: "100%", height: "100%", objectFit: "contain", padding: 4 }}
      onError={() => setIdx((i) => i + 1)}
    />
  );
}

function tierRarity(tier: number): Rarity {
  if (tier >= 7) return "legendary";
  if (tier >= 6) return "epic";
  if (tier >= 5) return "rare";
  if (tier >= 3) return "uncommon";
  return "common";
}

function prettyCat(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/(\d+)h/i, " $1H")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

export default function InventoryQuest() {
  const weaponsQ = useGrudgeWeapons();
  const [cat, setCat] = useState<string>("all");
  const [tier, setTier] = useState(1);
  const [selId, setSelId] = useState<string | null>(null);

  const all = useMemo(() => flattenWeapons(weaponsQ.data), [weaponsQ.data]);
  const catKeys = weaponsQ.data ? Object.keys(weaponsQ.data.categories) : [];
  const maxTier = weaponsQ.data?.tiers ?? 8;

  const filtered = cat === "all" ? all : all.filter((w) => w.categoryKey === cat);
  const selected: FlatWeaponItem | undefined =
    filtered.find((w) => w.id === selId) ?? filtered[0];

  const stats = useMemo(() => computeWeaponStats(selected, tier), [selected, tier]);

  if (weaponsQ.isLoading) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Loading the armory…
        </div>
      </GameScreen>
    );
  }
  if (weaponsQ.error || !weaponsQ.data) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-red-400">
          Couldn't reach the Grudge ObjectStore feed.
        </div>
      </GameScreen>
    );
  }

  const rarity = tierRarity(tier);

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        {/* Armory grid */}
        <ModalPanel title="Armory" onClose={() => {}} className="w-[480px] max-w-full">
          <div className="kit-scroll mb-3 flex max-h-[88px] flex-wrap gap-1 overflow-y-auto">
            <button
              onClick={() => {
                setCat("all");
                setSelId(null);
              }}
              className={`px-2 py-0.5 text-[10px] uppercase tracking-wide transition ${
                cat === "all" ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
              }`}
            >
              All ({all.length})
            </button>
            {catKeys.map((k) => (
              <button
                key={k}
                onClick={() => {
                  setCat(k);
                  setSelId(null);
                }}
                className={`px-2 py-0.5 text-[10px] uppercase tracking-wide transition ${
                  cat === k ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                }`}
              >
                {prettyCat(k)} ({weaponsQ.data!.categories[k].items.length})
              </button>
            ))}
          </div>

          <div className="kit-scroll grid max-h-[400px] grid-cols-7 justify-items-center gap-1.5 overflow-y-auto pr-1">
            {filtered.map((w) => (
              <Slot
                key={w.id}
                variant="inventory"
                size={48}
                rarity={w.id === selected?.id ? tierRarity(tier) : undefined}
                selected={w.id === selected?.id}
                onClick={() => setSelId(w.id)}
                title={w.name}
              >
                <WeaponIcon item={w} size={26} />
              </Slot>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-amber-900/30 pt-3 text-xs text-muted-foreground">
            <span>{filtered.length} weapons</span>
            <span>{catKeys.length} categories · {maxTier} tiers</span>
          </div>
        </ModalPanel>

        {/* Item details */}
        <ModalPanel title="Item Details" onClose={() => {}} className="w-[400px] max-w-full" style={{ minHeight: 420 }}>
          {selected ? (
            <>
              <div className="flex items-center gap-3">
                <Slot variant="inventory" size={64} rarity={rarity}>
                  <WeaponIcon key={selected.id} item={selected} size={36} />
                </Slot>
                <div>
                  <div className="font-serif text-base font-bold" style={{ color: RARITY[rarity] }}>
                    {selected.name}
                  </div>
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {prettyCat(selected.categoryKey)}
                    {selected.category ? ` · ${selected.category}` : ""}
                  </div>
                </div>
              </div>

              <div className="my-3 flex items-center gap-2">
                <label className="text-[11px] text-muted-foreground">Tier {tier}/{maxTier}</label>
                <input
                  type="range"
                  min={1}
                  max={maxTier}
                  value={tier}
                  onChange={(e) => setTier(Number(e.target.value))}
                  className="h-1 flex-1 cursor-pointer accent-amber-500"
                />
              </div>

              {stats.length > 0 ? (
                <div className="space-y-0.5">
                  {stats.map((s) => (
                    <div key={s.key} className="flex justify-between text-[12px]">
                      <span className="text-muted-foreground">{s.label}</span>
                      <span className={s.key === "damage" ? "font-semibold text-red-400" : "font-semibold text-amber-100/90"}>
                        {s.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[12px] text-muted-foreground">No stat block for this item.</div>
              )}

              {(selected.primaryStat || selected.secondaryStat) && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  {selected.primaryStat && (
                    <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-200/80">
                      Primary: {selected.primaryStat}
                    </span>
                  )}
                  {selected.secondaryStat && (
                    <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-200/80">
                      Secondary: {selected.secondaryStat}
                    </span>
                  )}
                </div>
              )}

              {(selected.basicAbility || (selected.abilities?.length ?? 0) > 0) && (
                <>
                  <img src={tex("Dialog/Dialog_Rewards_Separator.png")} alt="" className="my-3 w-full opacity-80" />
                  <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">Abilities</div>
                  {selected.basicAbility && (
                    <div className="mb-1 text-[11px] text-muted-foreground">
                      <span className="text-amber-200/80">Basic:</span> {selected.basicAbility}
                    </div>
                  )}
                  <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                    {selected.abilities?.map((a) => (
                      <li key={a} className="flex items-center gap-0.5">
                        <Dot className="h-3.5 w-3.5 shrink-0 text-amber-200/60" />
                        {a}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {selected.lore && (
                <p className="mt-3 border-t border-amber-900/30 pt-2 text-[11px] italic text-amber-200/60">
                  "{selected.lore}"
                </p>
              )}
            </>
          ) : (
            <div className="py-10 text-center text-sm text-muted-foreground">Select a weapon to inspect.</div>
          )}
        </ModalPanel>
      </div>
    </GameScreen>
  );
}
