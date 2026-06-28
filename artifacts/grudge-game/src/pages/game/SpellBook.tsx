import { useMemo, useState, type ReactNode } from "react";
import { Check, Lock, RotateCcw } from "lucide-react";
import { type ClassId } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, KitTabs, Slot, KitTooltip, iconForIndex } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import { skillIconFor } from "@/lib/itemIcons";
import {
  useGrudgeClasses,
  useGrudgeWeaponSkills,
  useGrudgeSpellRecipes,
  classList,
  typeWeaponBrowserList,
  isArtifactWeapon,
  isShieldWeapon,
  isTomeWeapon,
  shieldTypeList,
  tomeModeList,
  slotsForShieldVariant,
  slotsForTomeMode,
  browseTomeModeForSchool,
  spellsBySchool,
  grudgeAssetUrl,
  SHIELD_VARIANT_ORDER,
  TOME_MODE_ORDER,
  type GrudgeClassAbility,
  type GrudgeSpellRecipe,
  type GrudgeWeaponSkill,
  type GrudgeWeaponSlot,
  type GrudgeSlotType,
} from "@/lib/grudge-api";

type Tab = "abilities" | "weapons" | "spellcraft";
type Hover = { title: string; body: ReactNode; x: number; y: number } | null;

const TIER_COLORS: Record<number, string> = {
  1: "#8b7355",
  2: "#a8a8a8",
  3: "#4a9eff",
  4: "#9d4dff",
  5: "#ff4d4d",
  6: "#ffaa00",
  7: "#d4a84b",
  8: "#f0d890",
};

/**
 * Equip-slot display order + metadata, mirroring the Grudge Studio WEAPON_SKILLS
 * page (PRIMARY / SECONDARY / ABILITY / ULTIMATE → equip slots 1–4).
 */
const SLOT_ORDER: GrudgeSlotType[] = ["primary", "secondary", "ability", "ultimate"];
const SLOT_META: Record<GrudgeSlotType, { label: string; num: number; color: string }> = {
  primary: { label: "Primary", num: 1, color: "#a8a8a8" },
  secondary: { label: "Secondary", num: 2, color: "#4a9eff" },
  ability: { label: "Ability", num: 3, color: "#9d4dff" },
  ultimate: { label: "Ultimate", num: 4, color: "#ffaa00" },
};

/** Magic-school display metadata, mirroring the reference SCHOOL_ICONS/COLORS. */
const SCHOOL_META: Record<string, { color: string; icon: string }> = {
  fire: { color: "#ff6b35", icon: "/icons/pack/misc/fire_05.png" },
  frost: { color: "#7dd3fc", icon: "/icons/pack/misc/frozen.png" },
  holy: { color: "#fde68a", icon: "/icons/pack/misc/Glow.png" },
  lightning: { color: "#4dc3ff", icon: "/icons/pack/misc/Lighting.png" },
  nature: { color: "#6bdc8b", icon: "/icons/pack/misc/Naturecircle.png" },
  shadow: { color: "#a78bfa", icon: "/icons/pack/misc/smoke.png" },
};
const SCHOOL_ORDER = ["fire", "frost", "holy", "lightning", "nature", "shadow"];

function num(n: number | null | undefined): string | null {
  return n === null || n === undefined ? null : `${n}`;
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** <img> that removes itself from layout if the source 404s (CDN gaps). */
function IconImg({
  src,
  alt = "",
  className,
  style,
}: {
  src: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}

/** Real skill sprite (ObjectStore PNG) with an on-theme lucide fallback. */
function CdnSkillIcon({
  src,
  name,
  size = 28,
  className,
}: {
  src: string;
  name: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    const Fallback = skillIconFor(name);
    return <Fallback size={size} className={className} />;
  }
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      onError={() => setFailed(true)}
      className={className}
      style={{ width: size, height: size, objectFit: "contain" }}
    />
  );
}

export default function SpellBook() {
  const classesQ = useGrudgeClasses();
  const wsQ = useGrudgeWeaponSkills();
  const spellsQ = useGrudgeSpellRecipes();

  const [classId, setClassId] = useState("warrior");
  const [tab, setTab] = useState<Tab>("abilities");
  const [school, setSchool] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover>(null);

  // Weapon-skill builder state.
  const [weaponId, setWeaponId] = useState<string | null>(null);
  const [playerTier, setPlayerTier] = useState(8);
  const [selections, setSelections] = useState<
    Record<string, Partial<Record<GrudgeSlotType, string>>>
  >({});
  const [shieldVariant, setShieldVariant] = useState<string>(SHIELD_VARIANT_ORDER[0]);
  const [tomeMode, setTomeMode] = useState<string>(TOME_MODE_ORDER[0]);
  const [tomeSchool, setTomeSchool] = useState<string | null>(null);
  const [tomeBook, setTomeBook] = useState<0 | 1>(0);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];

  const weaponTypes = useMemo(() => typeWeaponBrowserList(wsQ.data), [wsQ.data]);
  const curWeapon = useMemo(
    () => weaponTypes.find((w) => w.id === weaponId) ?? weaponTypes[0],
    [weaponTypes, weaponId],
  );

  const displaySlots: GrudgeWeaponSlot[] = useMemo(() => {
    if (!curWeapon) return [];
    if (isShieldWeapon(curWeapon)) {
      return slotsForShieldVariant(curWeapon, shieldVariant);
    }
    if (isTomeWeapon(curWeapon)) {
      const mode = tomeSchool
        ? browseTomeModeForSchool(curWeapon, tomeSchool)
        : (tomeMode as (typeof TOME_MODE_ORDER)[number]);
      return slotsForTomeMode(curWeapon, mode);
    }
    return curWeapon.slots;
  }, [curWeapon, shieldVariant, tomeMode, tomeSchool]);

  const selectedFor = (wid: string, st: GrudgeSlotType) => selections[wid]?.[st];
  const toggleSelect = (wid: string, st: GrudgeSlotType, sid: string) =>
    setSelections((prev) => {
      const cur = { ...(prev[wid] ?? {}) };
      if (cur[st] === sid) delete cur[st];
      else cur[st] = sid;
      return { ...prev, [wid]: cur };
    });
  const clearSelections = (wid: string) =>
    setSelections((prev) => ({ ...prev, [wid]: {} }));

  const spells = useMemo(
    () => spellsBySchool(spellsQ.data, school),
    [spellsQ.data, school],
  );

  if (classesQ.isLoading || !cls) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
          {classesQ.error ? (
            <span className="text-red-400">
              Couldn't reach the Grudge ObjectStore feed.
            </span>
          ) : (
            "Loading the Grudge codex…"
          )}
        </div>
      </GameScreen>
    );
  }

  const abilityIcon = (a: GrudgeClassAbility, i: number) =>
    a.iconUrl ? grudgeAssetUrl(a.iconUrl) : iconForIndex(i);

  const panelWidth = tab === "weapons" ? "w-[860px]" : "w-[680px]";

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        <ModalPanel
          title="Spell Book"
          onClose={() => {}}
          className={`${panelWidth} max-w-full`}
          style={{ minHeight: 540 }}
        >
          <KitTabs
            className="mb-3"
            active={tab}
            onChange={(id) => setTab(id as Tab)}
            tabs={[
              { id: "abilities", label: "Class Abilities" },
              { id: "weapons", label: "Weapon Skills" },
              { id: "spellcraft", label: "Spellcraft" },
            ]}
          />

          {/* ── Class Abilities ── */}
          {tab === "abilities" && (
            <div className="kit-scroll max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {cls.abilities.map((a, i) => (
                <div
                  key={a.id}
                  className="flex items-center gap-3 rounded-sm border border-amber-900/20 bg-black/25 p-2 transition hover:bg-amber-500/5"
                >
                  <Slot variant="spell" size={48} icon={abilityIcon(a, i)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-sm font-semibold text-amber-100">
                        {a.name}
                      </span>
                      <span className="flex shrink-0 gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                        {a.type && <span>{a.type}</span>}
                        {a.cooldown ? <span className="text-sky-300">CD {a.cooldown}s</span> : null}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{a.description}</p>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[10px] text-muted-foreground/90">
                      {a.damage ? <span className="text-red-300">{a.damage}× dmg</span> : null}
                      {a.manaCost ? <span className="text-sky-300">{a.manaCost} mana</span> : null}
                      {a.staminaCost ? <span className="text-emerald-300">{a.staminaCost} stam</span> : null}
                      {a.target ? <span>→ {a.target}</span> : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Weapon Skills (weaponSkills.json — equip 1 skill per slot) ── */}
          {tab === "weapons" &&
            (wsQ.isLoading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Loading weapon skills…
              </div>
            ) : wsQ.error || !curWeapon ? (
              <div className="py-16 text-center text-sm text-red-400">
                Couldn't load the weapon-skills feed.
              </div>
            ) : (
              <div className="space-y-3">
                {/* Weapon-type tabs (every weapon, artifacts included) */}
                <div className="kit-scroll flex max-h-[80px] flex-wrap justify-center gap-1.5 overflow-y-auto">
                  {weaponTypes.map((w) => {
                    const on = w.id === curWeapon.id;
                    return (
                      <button
                        key={w.id}
                        onClick={() => {
                          setWeaponId(w.id);
                          if (w.id === "SHIELD") setShieldVariant(SHIELD_VARIANT_ORDER[0]);
                          if (w.id === "TOME") {
                            setTomeMode(TOME_MODE_ORDER[0]);
                            setTomeSchool(null);
                            setTomeBook(0);
                          }
                        }}
                        className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
                          on
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                            : "border-amber-900/20 bg-black/25 text-muted-foreground hover:text-amber-100"
                        }`}
                      >
                        <CdnSkillIcon
                          src={grudgeAssetUrl(w.icon)}
                          name={w.name}
                          size={16}
                          className="h-4 w-4"
                        />
                        {w.name}
                        {isArtifactWeapon(w) && (
                          <span className="rounded bg-fuchsia-500/20 px-1 text-[8px] text-fuchsia-200">
                            ART
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {isShieldWeapon(curWeapon) && (
                  <div className="space-y-1.5">
                    <div className="text-center text-[10px] uppercase tracking-wide text-muted-foreground">
                      Shield type · slots 2–3 while blocking (hold F)
                    </div>
                    <div className="kit-scroll flex max-h-[72px] flex-wrap justify-center gap-1 overflow-y-auto">
                      {shieldTypeList(curWeapon).map((st) => {
                        const on = st.id === shieldVariant;
                        return (
                          <button
                            key={st.id}
                            onClick={() => setShieldVariant(st.id)}
                            className={`rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide transition ${
                              on
                                ? "border-sky-500/40 bg-sky-500/15 text-sky-200"
                                : "border-amber-900/20 bg-black/25 text-muted-foreground hover:text-amber-100"
                            }`}
                          >
                            {st.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isTomeWeapon(curWeapon) && (
                  <div className="space-y-1.5">
                    <div className="text-center text-[10px] uppercase tracking-wide text-muted-foreground">
                      Tome coupling · slots 2–3 while blocking · two books per school (tome / grimoire)
                    </div>
                    <div className="kit-scroll flex max-h-[72px] flex-wrap justify-center gap-1 overflow-y-auto">
                      {tomeModeList(curWeapon).map((mode) => {
                        const on = !tomeSchool && mode.id === tomeMode;
                        return (
                          <button
                            key={mode.id}
                            onClick={() => {
                              setTomeMode(mode.id);
                              setTomeSchool(null);
                            }}
                            className={`rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide transition ${
                              on
                                ? "border-purple-500/40 bg-purple-500/15 text-purple-200"
                                : "border-amber-900/20 bg-black/25 text-muted-foreground hover:text-amber-100"
                            }`}
                          >
                            {mode.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap justify-center gap-1">
                      {SCHOOL_ORDER.map((s) => {
                        const meta = SCHOOL_META[s];
                        const on = tomeSchool === s;
                        const browseMode = browseTomeModeForSchool(curWeapon, s);
                        return (
                          <button
                            key={s}
                            onClick={() => {
                              setTomeSchool(s);
                              setTomeMode(browseMode);
                            }}
                            className="rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide transition"
                            style={{
                              color: on ? meta.color : undefined,
                              background: on ? `${meta.color}22` : undefined,
                              border: `1px solid ${on ? meta.color : `${meta.color}33`}`,
                            }}
                          >
                            {titleCase(s)}
                            {s === "nature" ? " · heal" : ""}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-center gap-2">
                      {(["Tome", "Grimoire"] as const).map((label, idx) => {
                        const on = tomeBook === idx;
                        return (
                          <button
                            key={label}
                            onClick={() => setTomeBook(idx as 0 | 1)}
                            className={`rounded-sm border px-3 py-1 text-[10px] font-semibold uppercase tracking-wide transition ${
                              on
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                                : "border-amber-900/20 bg-black/25 text-muted-foreground"
                            }`}
                          >
                            {label} · skills[{idx}]
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Player-tier selector + reset */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="mr-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                    Player Tier
                  </span>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => {
                    const on = t === playerTier;
                    const c = TIER_COLORS[t];
                    return (
                      <button
                        key={t}
                        onClick={() => setPlayerTier(t)}
                        className="h-6 w-6 rounded-sm border text-[10px] font-bold transition"
                        style={{
                          color: on ? "#1a120b" : c,
                          background: on ? c : "transparent",
                          borderColor: `${c}66`,
                        }}
                      >
                        {t}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => clearSelections(curWeapon.id)}
                    className="ml-1 flex items-center gap-1 rounded-sm border border-red-500/30 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-red-300 transition hover:bg-red-500/10"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                </div>

                {/* Equip bar (slots 1–4) */}
                <div className="flex justify-center gap-2">
                  {SLOT_ORDER.map((st) => {
                    const slot = displaySlots.find((s) => s.type === st);
                    const meta = SLOT_META[st];
                    const selId = selectedFor(curWeapon.id, st);
                    const skill = slot?.skills.find((s) => s.id === selId);
                    return (
                      <div key={st} className="flex flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={skill ? () => toggleSelect(curWeapon.id, st, skill.id) : undefined}
                          className="relative flex h-12 w-12 items-center justify-center rounded-md border bg-black/40"
                          style={{
                            borderColor: skill ? `${meta.color}aa` : "rgba(255,255,255,.12)",
                            boxShadow: skill ? `0 0 8px ${meta.color}44` : undefined,
                          }}
                          title={skill ? `${skill.name} — click to unequip` : meta.label}
                        >
                          <span className="absolute left-0.5 top-0 text-[9px] font-bold text-amber-300/80">
                            {meta.num}
                          </span>
                          {skill ? (
                            <CdnSkillIcon
                              src={grudgeAssetUrl(skill.icon)}
                              name={skill.name}
                              size={34}
                            />
                          ) : (
                            <span className="px-0.5 text-center text-[8px] uppercase leading-tight text-muted-foreground/50">
                              {meta.label}
                            </span>
                          )}
                        </button>
                        <span
                          className="text-[9px] uppercase tracking-wide"
                          style={{ color: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Four skill columns */}
                <div className="kit-scroll max-h-[300px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-4 gap-2">
                    {SLOT_ORDER.map((st) => {
                      const slot = displaySlots.find((s) => s.type === st);
                      const meta = SLOT_META[st];
                      const locked = slot ? slot.unlockTier > playerTier : false;
                      const allSkills = slot?.skills ?? [];
                      const skills = isTomeWeapon(curWeapon)
                        ? allSkills.filter((_, i) => i === tomeBook)
                        : allSkills;
                      return (
                        <div key={st} className="flex flex-col gap-1.5">
                          <div className="sticky top-0 z-10 rounded-sm bg-black/70 px-1.5 py-1 text-center backdrop-blur">
                            <div
                              className="text-[10px] font-bold uppercase tracking-wide"
                              style={{ color: meta.color }}
                            >
                              {meta.label}
                            </div>
                            <div className="text-[8px] uppercase tracking-wide text-muted-foreground/70">
                              unlocks T{slot?.unlockTier ?? "?"}
                              {isTomeWeapon(curWeapon) && allSkills.length > 1
                                ? ` · book ${tomeBook}`
                                : ""}
                            </div>
                          </div>
                          {skills.map((skill) => (
                            <WeaponSkillCard
                              key={skill.id}
                              skill={skill}
                              accent={meta.color}
                              selected={selectedFor(curWeapon.id, st) === skill.id}
                              locked={locked}
                              onSelect={() => toggleSelect(curWeapon.id, st, skill.id)}
                              onHover={setHover}
                            />
                          ))}
                          {allSkills.length > 1 && isTomeWeapon(curWeapon) && (
                            <div className="rounded-sm border border-white/5 bg-black/20 py-2 text-center text-[9px] text-muted-foreground/70">
                              {allSkills.length} books in feed — showing skills[{tomeBook}]
                            </div>
                          )}
                          {skills.length === 0 && (
                            <div className="rounded-sm border border-white/5 bg-black/20 py-4 text-center text-[10px] text-muted-foreground/60">
                              —
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}

          {/* ── Spellcraft (master-spellRecipes.json) ── */}
          {tab === "spellcraft" &&
            (spellsQ.isLoading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Loading spell recipes…
              </div>
            ) : spellsQ.error || !spellsQ.data ? (
              <div className="py-16 text-center text-sm text-red-400">
                Couldn't load the spell recipes.
              </div>
            ) : (
              <>
                <div className="mb-2 text-center">
                  <div className="font-serif text-sm text-purple-200">
                    Arcane Staff — Spellcraft
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {spellsQ.data.recipes.length} spell recipes across{" "}
                    {SCHOOL_ORDER.length} magic schools
                  </div>
                </div>

                <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                  <button
                    onClick={() => setSchool(null)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
                      school === null
                        ? "bg-amber-500/20 text-amber-200"
                        : "text-muted-foreground hover:text-amber-100"
                    }`}
                  >
                    All ({spellsQ.data.recipes.length})
                  </button>
                  {SCHOOL_ORDER.map((s) => {
                    const meta = SCHOOL_META[s];
                    const count = spellsQ.data!.recipes.filter((r) => r.school === s).length;
                    const on = school === s;
                    return (
                      <button
                        key={s}
                        onClick={() => setSchool(s)}
                        className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide transition"
                        style={{
                          color: on ? meta.color : undefined,
                          background: on ? `${meta.color}22` : undefined,
                          border: `1px solid ${on ? meta.color : `${meta.color}33`}`,
                        }}
                      >
                        <IconImg src={grudgeAssetUrl(meta.icon)} className="h-4 w-4 object-contain" />
                        {titleCase(s)} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="kit-scroll grid max-h-[372px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {spells.map((spell) => (
                    <SpellCard
                      key={spell.uuid || spell.id}
                      spell={spell}
                      onHover={setHover}
                    />
                  ))}
                </div>
              </>
            ))}

          {/* Class selector — only meaningful for class abilities */}
          {tab === "abilities" && (
            <div className="mt-3 flex justify-center gap-1">
              {classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setClassId(c.id)}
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
          )}
        </ModalPanel>
      </div>

      {hover && (
        <div className="pointer-events-none fixed z-50 w-64" style={{ left: hover.x + 16, top: hover.y + 12 }}>
          <KitTooltip>
            <div className="font-serif text-sm font-bold text-amber-200">{hover.title}</div>
            {hover.body}
          </KitTooltip>
        </div>
      )}
    </GameScreen>
  );
}

function WeaponSkillCard({
  skill,
  accent,
  selected,
  locked,
  onSelect,
  onHover,
}: {
  skill: GrudgeWeaponSkill;
  accent: string;
  selected: boolean;
  locked: boolean;
  onSelect: () => void;
  onHover: (h: Hover) => void;
}) {
  const tierColor = TIER_COLORS[skill.tier] ?? "#888";
  const stats: { k: string; v: string; c: string }[] = [];
  if (skill.damage != null) stats.push({ k: "DMG", v: `${skill.damage}`, c: "text-red-300" });
  if (skill.cooldown != null) stats.push({ k: "CD", v: `${skill.cooldown}s`, c: "text-sky-300" });
  if (skill.castTime != null)
    stats.push({ k: "Cast", v: skill.castTime ? `${skill.castTime}s` : "Instant", c: "text-amber-200" });
  if (skill.range != null) stats.push({ k: "Rng", v: `${skill.range}m`, c: "text-muted-foreground" });

  const body: ReactNode = (
    <>
      <div className="mb-1 text-[10px] uppercase tracking-wide" style={{ color: tierColor }}>
        T{skill.tier} · {skill.damageType}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{skill.description}</p>
      {skill.effects.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {skill.effects.map((ef) => (
            <span key={ef} className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200/80">
              {ef}
            </span>
          ))}
        </div>
      )}
    </>
  );

  const hoverProps = locked
    ? {}
    : {
        onMouseEnter: (e: React.MouseEvent) =>
          onHover({ title: skill.name, x: e.clientX, y: e.clientY, body }),
        onMouseMove: (e: React.MouseEvent) =>
          onHover({ title: skill.name, x: e.clientX, y: e.clientY, body }),
        onMouseLeave: () => onHover(null),
      };

  return (
    <button
      type="button"
      disabled={locked}
      onClick={locked ? undefined : onSelect}
      {...hoverProps}
      className={`relative w-full rounded-sm border p-1.5 text-left transition ${
        locked ? "cursor-not-allowed opacity-40" : "hover:bg-amber-500/5"
      }`}
      style={{
        borderColor: selected ? accent : "rgba(217,165,90,.18)",
        background: selected ? `${accent}1a` : "rgba(0,0,0,.25)",
        boxShadow: selected ? `0 0 0 1px ${accent}` : undefined,
      }}
    >
      <div className="flex items-center gap-1.5">
        <div className="relative shrink-0">
          <CdnSkillIcon src={grudgeAssetUrl(skill.icon)} name={skill.name} size={28} />
          <span
            className="absolute -bottom-1 -right-1 rounded px-0.5 text-[7px] font-bold"
            style={{ color: "#1a120b", background: tierColor }}
          >
            T{skill.tier}
          </span>
        </div>
        <span className="min-w-0 flex-1 truncate font-serif text-[11px] font-semibold text-amber-100">
          {skill.name}
        </span>
        {locked && <Lock className="h-3 w-3 shrink-0 text-muted-foreground/60" />}
        {selected && !locked && <Check className="h-3 w-3 shrink-0" style={{ color: accent }} />}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[8px]">
        {stats.map((s) => (
          <span key={s.k} className={s.c}>
            {s.k} {s.v}
          </span>
        ))}
      </div>
      {skill.effects.length > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-0.5">
          {skill.effects.slice(0, 3).map((ef) => (
            <span key={ef} className="rounded bg-amber-500/10 px-1 text-[7px] text-amber-200/80">
              {ef}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

function SpellCard({
  spell,
  onHover,
}: {
  spell: GrudgeSpellRecipe;
  onHover: (h: Hover) => void;
}) {
  const meta = SCHOOL_META[spell.school] ?? { color: "#c084fc", icon: "" };
  const isHeal = spell.damage < 0;
  const castText = spell.castTime ? `${spell.castTime}s` : "Instant";
  const body: ReactNode = (
    <>
      <div className="mb-1 text-[10px] uppercase tracking-wide" style={{ color: meta.color }}>
        {titleCase(spell.school)} · {spell.damageType}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{spell.description}</p>
      {spell.effects.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {spell.effects.map((ef) => (
            <span key={ef} className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200/80">
              {ef}
            </span>
          ))}
        </div>
      )}
    </>
  );
  return (
    <div
      className="flex gap-2.5 rounded-sm border bg-black/25 p-2 transition hover:bg-amber-500/5"
      style={{ borderColor: `${meta.color}44` }}
      onMouseEnter={(e) => onHover({ title: spell.name, x: e.clientX, y: e.clientY, body })}
      onMouseMove={(e) => onHover({ title: spell.name, x: e.clientX, y: e.clientY, body })}
      onMouseLeave={() => onHover(null)}
    >
      <Slot variant="spell" size={48} icon={grudgeAssetUrl(spell.icon)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-serif text-sm font-semibold" style={{ color: meta.color }}>
            {spell.name}
          </span>
          <span
            className="shrink-0 rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wide"
            style={{ color: meta.color, background: `${meta.color}22` }}
          >
            {spell.school}
          </span>
        </div>
        <p className="truncate text-[11px] text-muted-foreground">{spell.description}</p>
        <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px]">
          {spell.damage !== 0 && (
            <span className={isHeal ? "text-emerald-300" : "text-red-300"}>
              {isHeal ? `Heal ${Math.abs(spell.damage)}` : `${spell.damage} dmg`}
            </span>
          )}
          {num(spell.cooldown) && spell.cooldown > 0 && (
            <span className="text-sky-300">CD {spell.cooldown}s</span>
          )}
          <span className="text-amber-200">cast {castText}</span>
          {num(spell.range) && spell.range > 0 && (
            <span className="text-muted-foreground">range {spell.range}m</span>
          )}
        </div>
      </div>
    </div>
  );
}
