import { useMemo, useState } from "react";
import { type ClassId, grudgeId } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, EquipSlot, Slot, tex, RARITY, type Rarity } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import {
  useGrudgeClasses,
  useGrudgeWeapons,
  classList,
  computeWeaponStats,
  type GrudgeWeaponItem,
} from "@/lib/grudge-api";

const LEFT_SLOTS = ["Head", "Shoulders", "Chest", "Shirt", "Bracers", "Gloves"] as const;
const RIGHT_SLOTS = ["Belt", "Pants", "Boots", "Necklace", "Finger", "Trinket"] as const;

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

export default function CharacterWindow() {
  const classesQ = useGrudgeClasses();
  const weaponsQ = useGrudgeWeapons();
  const [classId, setClassId] = useState("warrior");
  const [tier, setTier] = useState(1);
  const [catKey, setCatKey] = useState<string | null>(null);
  const [weaponId, setWeaponId] = useState<string | null>(null);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];
  const maxTier = weaponsQ.data?.tiers ?? 8;

  const cats = useMemo(() => {
    if (!cls || !weaponsQ.data) return [] as string[];
    return cls.weaponTypes.filter((k) => weaponsQ.data!.categories[k]);
  }, [cls, weaponsQ.data]);

  const activeCat = catKey && cats.includes(catKey) ? catKey : cats[0];
  const catItems: GrudgeWeaponItem[] = activeCat
    ? weaponsQ.data?.categories[activeCat]?.items ?? []
    : [];
  const equipped =
    catItems.find((w) => w.id === weaponId) ?? catItems[0] ?? undefined;

  const stats = useMemo(() => computeWeaponStats(equipped, tier), [equipped, tier]);

  if (classesQ.isLoading || weaponsQ.isLoading) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Loading character data…
        </div>
      </GameScreen>
    );
  }
  if (classesQ.error || weaponsQ.error || !cls) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-red-400">
          Couldn't reach the Grudge ObjectStore feed.
        </div>
      </GameScreen>
    );
  }

  const gid = grudgeId(`character:${cls.id}`);
  const rarity = tierRarity(tier);

  const StatRow = ({ k, v, accent }: { k: string; v: React.ReactNode; accent?: boolean }) => (
    <div className="flex items-center justify-between py-[3px] text-[13px]">
      <span className="text-muted-foreground">{k}</span>
      <span className={accent ? "font-semibold text-red-400" : "font-semibold text-amber-100/90"}>{v}</span>
    </div>
  );
  const Sep = () => (
    <img src={tex("Character_Window/CharacterWindow_Stats_Separator.png")} alt="" className="my-2 w-full opacity-80" />
  );

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        <ModalPanel title="Character" onClose={() => {}} className="w-[780px] max-w-full" style={{ minHeight: 560 }}>
          <div className="grid grid-cols-[1fr_340px] gap-4">
            {/* Paper doll */}
            <div>
              <div className="flex flex-col items-center text-center">
                <img
                  src={classEmblem(cls.id as ClassId)}
                  alt={cls.name}
                  className="mb-1 h-16 w-16 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                />
                <div className="font-serif text-lg font-bold" style={{ color: cls.color ?? "#fcd34d" }}>
                  {cls.name}
                </div>
                <div className="max-w-[260px] text-[11px] italic text-muted-foreground">{cls.description}</div>
              </div>
              <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
                <div className="flex flex-col gap-2">
                  {LEFT_SLOTS.map((s) => (
                    <EquipSlot key={s} type={s} />
                  ))}
                </div>
                <div className="relative flex items-end justify-center">
                  <img
                    src={tex("Character_Window/CharacterWindow_Character_Example.png")}
                    alt="character"
                    className="max-h-[340px] object-contain opacity-90 drop-shadow-[0_0_30px_rgba(0,0,0,0.8)]"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  {RIGHT_SLOTS.map((s) => (
                    <EquipSlot key={s} type={s} />
                  ))}
                </div>
              </div>

              {/* Equipped weapon picker */}
              <div className="mt-3 flex justify-center">
                <div className="flex items-center gap-2 rounded border border-amber-900/30 bg-black/30 px-3 py-1.5">
                  <Slot variant="equip" bgSrc="Character_Window/Slots/CharacterWindow_Slot_Weapon.png" size={46} rarity={rarity}>
                    <span className="text-2xl leading-none">{equipped?.emoji ?? "—"}</span>
                  </Slot>
                  <div className="text-left">
                    <div className="text-[12px] font-semibold" style={{ color: RARITY[rarity] }}>
                      {equipped?.name ?? "No weapon"}
                    </div>
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      {activeCat ? prettyCat(activeCat) : "—"} · Tier {tier}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap justify-center gap-1">
                {cats.map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      setCatKey(k);
                      setWeaponId(null);
                    }}
                    className={`px-2 py-0.5 text-[10px] uppercase tracking-wide transition ${
                      k === activeCat ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                    }`}
                  >
                    {prettyCat(k)}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {catItems.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setWeaponId(w.id)}
                    title={w.name}
                    className={`flex h-8 w-8 items-center justify-center rounded text-lg transition ${
                      w.id === equipped?.id ? "bg-amber-500/20 ring-1 ring-amber-400/60" : "hover:bg-amber-500/10"
                    }`}
                  >
                    {w.emoji ?? "•"}
                  </button>
                ))}
              </div>
            </div>

            {/* Stats */}
            <div className="kit-scroll max-h-[470px] overflow-y-auto pr-1">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">Attributes</span>
              </div>
              {Object.entries(cls.startingAttributes).map(([k, v]) => (
                <StatRow key={k} k={k} v={v} />
              ))}

              <Sep />
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
                  Equipped — {equipped?.name ?? "none"}
                </span>
              </div>
              <div className="mb-2 flex items-center gap-2">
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
                stats.map((s) => (
                  <StatRow key={s.key} k={s.label} v={s.value} accent={s.key === "damage"} />
                ))
              ) : (
                <div className="py-2 text-[12px] text-muted-foreground">No stat block for this item.</div>
              )}
              {equipped?.primaryStat && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-200/80">
                    Primary: {equipped.primaryStat}
                  </span>
                  {equipped.secondaryStat && (
                    <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-200/80">
                      Secondary: {equipped.secondaryStat}
                    </span>
                  )}
                </div>
              )}

              {(equipped?.basicAbility || (equipped?.abilities?.length ?? 0) > 0) && (
                <>
                  <Sep />
                  <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">Abilities</div>
                  {equipped?.basicAbility && (
                    <div className="mb-1 text-[11px] text-muted-foreground">
                      <span className="text-amber-200/80">Basic:</span> {equipped.basicAbility}
                    </div>
                  )}
                  <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                    {equipped?.abilities?.map((a) => (
                      <li key={a}>• {a}</li>
                    ))}
                  </ul>
                </>
              )}

              {equipped?.lore && (
                <p className="mt-2 border-t border-amber-900/30 pt-2 text-[11px] italic text-amber-200/60">
                  "{equipped.lore}"
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex gap-1">
              {classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setClassId(c.id);
                    setCatKey(null);
                    setWeaponId(null);
                  }}
                  className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] uppercase tracking-wide transition ${
                    c.id === classId ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                  }`}
                >
                  <img
                    src={classEmblem(c.id as ClassId)}
                    alt=""
                    className={`h-5 w-5 object-contain transition ${c.id === classId ? "" : "opacity-60"}`}
                  />
                  {c.name}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">{gid}</span>
          </div>
        </ModalPanel>
      </div>
    </GameScreen>
  );
}
