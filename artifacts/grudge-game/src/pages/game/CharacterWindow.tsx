import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Check, Lock } from "lucide-react";
import {
  type ClassId,
  CLASSES,
  CLASS_BY_ID,
  type ClassTier,
  CHARACTER_MAX_LEVEL,
} from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, Slot, tex } from "@/components/kit";
import { AccountBadge } from "@/components/AccountBadge";
import { EquipmentLoadout } from "@/components/EquipmentLoadout";
import { classEmblem } from "@/lib/emblems";
import { ATTR_FALLBACK_ICON } from "@/lib/itemIcons";
import { ATTR_META, STAT_LABELS, TOTAL_POINTS } from "@/pages/PanelData";
import {
  calculateStats,
  calculateCombatPower,
  buildRating,
  buildTier,
  fmtStat,
} from "@/lib/characterStats";
import { usePanelStore } from "@/state/panelStore";
import { CharacterVault } from "@/components/CharacterVault";

/* Per-class default attribute spreads (each sums to TOTAL_POINTS = 160). Used as
 * the starting build before the player reallocates points. */
const DEFAULT_ATTRS: Record<ClassId, Record<string, number>> = {
  warrior: { Strength: 40, Vitality: 35, Endurance: 30, Dexterity: 15, Agility: 15, Tactics: 15, Intellect: 5, Wisdom: 5 },
  raider: { Strength: 45, Vitality: 25, Endurance: 25, Dexterity: 20, Agility: 20, Tactics: 15, Intellect: 5, Wisdom: 5 },
  mage: { Intellect: 45, Wisdom: 30, Vitality: 25, Tactics: 20, Endurance: 15, Agility: 10, Dexterity: 10, Strength: 5 },
  priest: { Wisdom: 45, Intellect: 30, Vitality: 30, Tactics: 15, Endurance: 15, Agility: 10, Dexterity: 10, Strength: 5 },
  ranger: { Dexterity: 40, Agility: 35, Vitality: 20, Endurance: 20, Tactics: 15, Strength: 15, Intellect: 10, Wisdom: 5 },
  thief: { Agility: 40, Dexterity: 35, Vitality: 20, Endurance: 15, Tactics: 20, Strength: 15, Intellect: 10, Wisdom: 5 },
  worge: { Strength: 35, Vitality: 35, Agility: 30, Endurance: 25, Dexterity: 15, Tactics: 10, Intellect: 5, Wisdom: 5 },
  verduror: { Wisdom: 40, Intellect: 25, Vitality: 30, Agility: 20, Endurance: 15, Tactics: 15, Dexterity: 10, Strength: 5 },
};

const DERIVED_KEYS = [
  "health", "mana", "stamina", "damage", "defense", "resistance",
  "criticalChance", "criticalDamage", "block", "evasion", "accuracy", "movementSpeed",
];

const statLabel = (k: string) => (STAT_LABELS as Record<string, string>)[k] ?? k;

/** Attribute glyph — supplied 64px art with a lucide vector fallback. */
function AttrGlyph({ id, icon, color, size = 18 }: { id: string; icon: string; color: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (icon && !failed) {
    return <img src={icon} alt="" onError={() => setFailed(true)} style={{ width: size, height: size, objectFit: "contain" }} />;
  }
  const Cmp = ATTR_FALLBACK_ICON[id];
  return Cmp ? <Cmp size={size} color={color} /> : null;
}

export default function CharacterWindow() {
  const [, navigate] = useLocation();
  const skillsRef = useRef<HTMLDivElement>(null);
  const [classId, setClassId] = useState<ClassId>("warrior");

  const level = usePanelStore((s) => s.level);
  const setLevel = usePanelStore((s) => s.setLevel);
  const attrStore = usePanelStore((s) => s.attrStore);
  const setAttrStore = usePanelStore((s) => s.setAttrStore);
  const skillStore = usePanelStore((s) => s.skillStore);
  const setSkillStore = usePanelStore((s) => s.setSkillStore);

  const cls = CLASS_BY_ID[classId];

  // ── Attributes (point-buy) ──────────────────────────────────────────────────
  const attrs = attrStore[classId] ?? DEFAULT_ATTRS[classId];
  const spent = useMemo(() => Object.values(attrs).reduce((a, b) => a + b, 0), [attrs]);
  const available = TOTAL_POINTS - spent;

  function adjustAttr(id: string, delta: number) {
    if (delta > 0 && available <= 0) return;
    setAttrStore((prev) => {
      const cur = prev[classId] ?? DEFAULT_ATTRS[classId];
      const next = Math.max(0, (cur[id] ?? 0) + delta);
      return { ...prev, [classId]: { ...cur, [id]: next } };
    });
  }
  function resetAttrs() {
    setAttrStore((prev) => ({ ...prev, [classId]: { ...DEFAULT_ATTRS[classId] } }));
  }

  // ── Derived combat profile ──────────────────────────────────────────────────
  const s = calculateStats(attrs);
  const cp = calculateCombatPower(s);
  const rating = buildRating(cp);
  const tierRank = buildTier(cp);

  // ── Class skills ────────────────────────────────────────────────────────────
  function chosenFor(tier: ClassTier): string[] {
    if (tier.auto) return tier.skills.map((sk) => sk.id);
    const key = `${classId}:${tier.level}`;
    return skillStore[key] ?? tier.skills.slice(0, tier.picks).map((sk) => sk.id);
  }
  function toggleSkill(tier: ClassTier, skillId: string) {
    if (tier.auto || level < tier.level) return;
    const key = `${classId}:${tier.level}`;
    setSkillStore((prev) => {
      const cur = prev[key] ?? tier.skills.slice(0, tier.picks).map((sk) => sk.id);
      let next: string[];
      if (cur.includes(skillId)) next = cur.filter((id) => id !== skillId);
      else {
        next = [...cur, skillId];
        if (next.length > tier.picks) next = next.slice(next.length - tier.picks);
      }
      return { ...prev, [key]: next };
    });
  }

  const Sep = () => (
    <img src={tex("Character_Window/CharacterWindow_Stats_Separator.png")} alt="" className="my-3 w-full opacity-80" />
  );

  return (
    <GameScreen title="">
      <div className="flex justify-center px-4 pb-10">
        <ModalPanel
          title="Character"
          onClose={() => navigate("/")}
          className="w-[1180px] max-w-full"
          headerRight={
            <div className="absolute right-9 top-1.5">
              <AccountBadge />
            </div>
          }
        >
          {/* Class header + level control */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-amber-900/30 pb-3">
            <div className="flex items-center gap-3">
              <img
                src={classEmblem(cls.id)}
                alt={cls.name}
                className="h-14 w-14 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
              />
              <div>
                <div className="font-serif text-xl font-bold" style={{ color: cls.color }}>{cls.name}</div>
                <div className="text-[11px] uppercase tracking-wide text-amber-200/70">{cls.role}</div>
                <div className="max-w-[420px] text-[11px] italic text-muted-foreground">{cls.description}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Level</div>
                <div className="font-serif text-2xl font-bold text-amber-100">{level}/{CHARACTER_MAX_LEVEL}</div>
              </div>
              <input
                type="range"
                min={1}
                max={CHARACTER_MAX_LEVEL}
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
                className="h-1 w-32 cursor-pointer accent-amber-500"
                aria-label="Character level"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[380px_300px_minmax(320px,1fr)]">
            {/* ── Equipment loadout (interactive paper doll + bag) ────────── */}
            <EquipmentLoadout
              onOpenSkillTree={() =>
                skillsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            />

            {/* ── Attributes + derived ────────────────────────────────────── */}
            <div className="kit-scroll max-h-[560px] overflow-y-auto pr-1">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">Attributes</span>
                <span className="font-mono text-[11px]">
                  <span className={available > 0 ? "text-emerald-400" : "text-muted-foreground"}>{available}</span>
                  <span className="text-muted-foreground"> / {TOTAL_POINTS} pts</span>
                </span>
              </div>

              <div className="space-y-1">
                {ATTR_META.map((a) => {
                  const v = attrs[a.id] ?? 0;
                  return (
                    <div key={a.id} className="flex items-center gap-2 text-[13px]" title={a.desc}>
                      <span className="flex w-5 justify-center"><AttrGlyph id={a.id} icon={a.icon} color={a.color} /></span>
                      <span className="flex-1 truncate" style={{ color: a.color }}>{a.id}</span>
                      <span className="w-7 text-right font-mono font-semibold text-amber-100">{v}</span>
                      <button
                        onClick={() => adjustAttr(a.id, -1)}
                        disabled={v <= 0}
                        className="flex h-5 w-5 items-center justify-center rounded border border-amber-900/40 text-amber-200/80 transition hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Decrease ${a.id}`}
                      >−</button>
                      <button
                        onClick={() => adjustAttr(a.id, +1)}
                        disabled={available <= 0}
                        className="flex h-5 w-5 items-center justify-center rounded border border-amber-900/40 text-amber-200/80 transition hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Increase ${a.id}`}
                      >+</button>
                    </div>
                  );
                })}
              </div>
              <button
                onClick={resetAttrs}
                className="mt-2 w-full rounded border border-amber-900/40 py-1 text-[10px] uppercase tracking-widest text-amber-200/70 transition hover:bg-amber-500/10"
              >
                Reset to {cls.name} default
              </button>

              <Sep />

              {/* Combat power summary */}
              <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded border border-amber-900/30 bg-black/30 py-1.5">
                  <div className="text-[9px] uppercase tracking-widest text-muted-foreground">Power</div>
                  <div className="font-mono text-sm font-bold text-amber-300">{cp.toLocaleString()}</div>
                </div>
                <div className="rounded border border-amber-900/30 bg-black/30 py-1.5">
                  <div className="text-[9px] uppercase tracking-widest text-muted-foreground">Tier</div>
                  <div className="text-sm font-bold" style={{ color: tierRank.color }}>{tierRank.name}</div>
                </div>
                <div className="rounded border border-amber-900/30 bg-black/30 py-1.5">
                  <div className="text-[9px] uppercase tracking-widest text-muted-foreground">Rating</div>
                  <div className="text-sm font-bold" style={{ color: rating.color }}>{rating.letter}</div>
                </div>
              </div>

              <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">Combat Stats</div>
              <div className="grid grid-cols-2 gap-x-3">
                {DERIVED_KEYS.map((k) => (
                  <div key={k} className="flex items-center justify-between border-b border-amber-900/10 py-[3px] text-[12px]">
                    <span className="truncate text-muted-foreground">{statLabel(k)}</span>
                    <span className="font-mono font-semibold text-amber-100/90">{fmtStat(k, s[k])}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Class skill tree ────────────────────────────────────────── */}
            <div ref={skillsRef} className="kit-scroll max-h-[560px] overflow-y-auto pr-1">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
                {cls.name} Skills
              </div>
              <div className="space-y-3">
                {cls.tiers.map((tier) => {
                  const unlocked = level >= tier.level;
                  const chosen = chosenFor(tier);
                  return (
                    <div
                      key={tier.level}
                      className="rounded-lg border p-2.5"
                      style={{
                        borderColor: unlocked ? `${cls.color}33` : "rgba(120,113,108,0.25)",
                        background: unlocked ? "rgba(0,0,0,0.25)" : "rgba(0,0,0,0.15)",
                      }}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[12px] font-semibold" style={{ color: unlocked ? cls.color : "#9ca3af" }}>
                          {tier.label}
                          <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">Lv {tier.level}</span>
                        </span>
                        <span className="text-[9px] uppercase tracking-widest text-muted-foreground">
                          {tier.auto ? "Core" : unlocked ? `Pick ${tier.picks}` : `Unlocks Lv ${tier.level}`}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {tier.skills.map((sk) => {
                          const selected = chosen.includes(sk.id);
                          const interactive = !tier.auto && unlocked;
                          const active = tier.auto || (selected && unlocked);
                          return (
                            <div
                              key={sk.id}
                              role={interactive ? "button" : undefined}
                              tabIndex={interactive ? 0 : undefined}
                              onClick={interactive ? () => toggleSkill(tier, sk.id) : undefined}
                              onKeyDown={interactive ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleSkill(tier, sk.id); } } : undefined}
                              title={interactive ? "Toggle skill" : undefined}
                              className={`flex w-full items-start gap-2.5 rounded-md border p-1.5 text-left transition ${
                                interactive ? "cursor-pointer hover:bg-amber-500/5" : "cursor-default"
                              }`}
                              style={{
                                borderColor: active ? `${cls.color}66` : "rgba(120,113,108,0.18)",
                                background: active ? `${cls.color}14` : "transparent",
                                opacity: unlocked ? 1 : 0.5,
                              }}
                            >
                              <Slot variant="talent" size={40} selected={active} title={sk.label}>
                                {unlocked ? (
                                  <Check size={16} color={active ? cls.color : "#7a7a7a"} />
                                ) : (
                                  <Lock size={16} color="#7a7a7a" />
                                )}
                              </Slot>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-[12px] font-semibold" style={{ color: active ? "#fde9c8" : "#cbb89a" }}>
                                    {sk.label}
                                  </span>
                                  {typeof sk.cooldown === "number" && (
                                    <span className="shrink-0 rounded bg-black/40 px-1.5 py-0.5 text-[9px] text-amber-200/70">
                                      {sk.cooldown}s CD
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10.5px] leading-snug text-muted-foreground">{sk.description}</div>
                                {sk.stats && Object.keys(sk.stats).length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {Object.entries(sk.stats).map(([k, v]) => (
                                      <span
                                        key={k}
                                        className="rounded bg-black/40 px-1.5 py-0.5 text-[9px] text-amber-200/80"
                                      >
                                        <span className="text-muted-foreground">{k}</span> {String(v)}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Character base store — durable per-player save (T006) */}
          <CharacterVault
            name={`${cls.name} build · Lv ${level}`}
            spec={{ classId, level, attrStore, skillStore }}
            onLoad={(loaded) => {
              const sp = loaded as {
                classId?: ClassId;
                level?: number;
                attrStore?: Record<string, Record<string, number>>;
                skillStore?: Record<string, string[]>;
              };
              if (sp.classId) setClassId(sp.classId);
              if (typeof sp.level === "number") setLevel(sp.level);
              if (sp.attrStore) setAttrStore(() => sp.attrStore!);
              if (sp.skillStore) setSkillStore(() => sp.skillStore!);
            }}
          />

          {/* Class selector */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 border-t border-amber-900/30 pt-3">
            {CLASSES.map((c) => (
              <button
                key={c.id}
                onClick={() => setClassId(c.id)}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] uppercase tracking-wide transition ${
                  c.id === classId ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                }`}
                style={c.id === classId ? { boxShadow: `inset 0 0 0 1px ${c.color}66` } : undefined}
              >
                <img
                  src={classEmblem(c.id)}
                  alt=""
                  className={`h-5 w-5 object-contain transition ${c.id === classId ? "" : "opacity-60"}`}
                />
                {c.name}
              </button>
            ))}
          </div>
        </ModalPanel>
      </div>
    </GameScreen>
  );
}
