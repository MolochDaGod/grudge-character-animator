import { useMemo, useState, type ReactNode } from "react";
import { type ClassId } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, KitTabs, Slot, KitTooltip, iconForIndex } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import {
  useGrudgeClasses,
  useGrudgeMasterWeapons,
  useGrudgeSpellRecipes,
  classList,
  masterWeaponsByCategory,
  parseWeaponSkills,
  spellsBySchool,
  grudgeAssetUrl,
  type GrudgeClassAbility,
  type GrudgeMasterWeapon,
  type GrudgeSpellRecipe,
} from "@/lib/grudge-api";

type Tab = "abilities" | "weapons" | "spellcraft";
type Hover = { title: string; body: ReactNode; x: number; y: number } | null;

/**
 * Weapon-category display metadata, mirroring the Grudge Studio WEAPON_SKILLS
 * page (CATEGORY_META). `Object.keys` order is the category tab order. Some
 * staff icons 404 on the CDN — `IconImg` hides any broken icon (the label keeps
 * the category readable), exactly like the reference page's `onerror`.
 */
const CATEGORY_META: Record<string, { name: string; icon: string }> = {
  swords: { name: "Sword", icon: "/icons/pack/weapons/Sword_01.png" },
  axes1h: { name: "Axe", icon: "/icons/pack/weapons/Axe_01.png" },
  daggers: { name: "Dagger", icon: "/icons/pack/weapons/Dagger_01.png" },
  greatswords: { name: "Greatsword", icon: "/icons/pack/weapons/Sword_11.png" },
  greataxes: { name: "Greataxe", icon: "/icons/pack/weapons/Axe_49.png" },
  hammers1h: { name: "Hammer", icon: "/icons/pack/weapons/Hammer_01.png" },
  hammers2h: { name: "Warhammer", icon: "/icons/pack/weapons/Hammer_43.png" },
  spears: { name: "Spear", icon: "/icons/pack/weapons/Spear_01.png" },
  bows: { name: "Bow", icon: "/icons/pack/weapons/Bow_01.png" },
  crossbows: { name: "Crossbow", icon: "/icons/pack/weapons/Crossbow_01.png" },
  guns: { name: "Gun", icon: "/icons/pack/weapons/Sword_22.png" },
  shields: { name: "Shield", icon: "/icons/pack/weapons/shield_01.png" },
  fireStaves: { name: "Fire Staff", icon: "/icons/pack/weapons/staff_01.png" },
  frostStaves: { name: "Frost Staff", icon: "/icons/pack/weapons/staff_05.png" },
  holyStaves: { name: "Holy Staff", icon: "/icons/pack/weapons/staff_10.png" },
  lightningStaves: { name: "Lightning Staff", icon: "/icons/pack/weapons/staff_15.png" },
  natureStaves: { name: "Nature Staff", icon: "/icons/pack/weapons/staff_20.png" },
  tools: { name: "Tool", icon: "/icons/pack/weapons/Sword_02.png" },
};
const CATEGORY_ORDER = Object.keys(CATEGORY_META);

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

const SKILL_KIND_LABEL: Record<string, string> = {
  signature: "Signature",
  ability: "Ability",
  passive: "Passive",
};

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

export default function SpellBook() {
  const classesQ = useGrudgeClasses();
  const weaponsQ = useGrudgeMasterWeapons();
  const spellsQ = useGrudgeSpellRecipes();

  const [classId, setClassId] = useState("warrior");
  const [tab, setTab] = useState<Tab>("abilities");
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [activeUuid, setActiveUuid] = useState<string | null>(null);
  const [school, setSchool] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover>(null);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];

  const groups = useMemo(
    () => masterWeaponsByCategory(weaponsQ.data, CATEGORY_ORDER),
    [weaponsQ.data],
  );
  const curCat =
    activeCat && groups.some((g) => g.category === activeCat)
      ? activeCat
      : (groups[0]?.category ?? null);
  const curGroup = groups.find((g) => g.category === curCat);
  const curWeapon: GrudgeMasterWeapon | undefined = curGroup
    ? (curGroup.weapons.find((w) => w.uuid === activeUuid) ?? curGroup.weapons[0])
    : undefined;
  const curSkills = useMemo(() => parseWeaponSkills(curWeapon), [curWeapon]);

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

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        <ModalPanel
          title="Spell Book"
          onClose={() => {}}
          className="w-[680px] max-w-full"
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

          {/* ── Weapon Skills (master-weapons.json) ── */}
          {tab === "weapons" &&
            (weaponsQ.isLoading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Loading weapon arsenal…
              </div>
            ) : weaponsQ.error || groups.length === 0 ? (
              <div className="py-16 text-center text-sm text-red-400">
                Couldn't load the weapon roster.
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                  {groups.map((g) => {
                    const meta = CATEGORY_META[g.category] ?? { name: g.category, icon: "" };
                    const on = g.category === curCat;
                    return (
                      <button
                        key={g.category}
                        onClick={() => {
                          setActiveCat(g.category);
                          setActiveUuid(null);
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
                          on
                            ? "bg-amber-500/15 text-amber-200"
                            : "text-muted-foreground hover:text-amber-100"
                        }`}
                      >
                        {meta.icon && (
                          <IconImg
                            src={grudgeAssetUrl(meta.icon)}
                            className="h-4 w-4 object-contain"
                          />
                        )}
                        {meta.name}
                        <span className="opacity-50">({g.weapons.length})</span>
                      </button>
                    );
                  })}
                </div>

                {curGroup && curGroup.weapons.length > 1 && (
                  <div className="kit-scroll mb-3 flex max-h-[88px] flex-wrap justify-center gap-1.5 overflow-y-auto">
                    {curGroup.weapons.map((w) => {
                      const on = w.uuid === curWeapon?.uuid;
                      return (
                        <button
                          key={w.uuid}
                          onClick={() => setActiveUuid(w.uuid)}
                          className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] transition ${
                            on
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                              : "border-amber-900/20 bg-black/25 text-muted-foreground hover:text-amber-100"
                          }`}
                        >
                          <IconImg
                            src={grudgeAssetUrl(w.iconUrl)}
                            className="h-5 w-5 object-contain"
                          />
                          {w.baseName || w.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                {curWeapon ? (
                  <div className="kit-scroll max-h-[372px] space-y-3 overflow-y-auto pr-1">
                    {/* Weapon header */}
                    <div className="flex items-start gap-3 rounded-sm border border-amber-900/30 bg-black/30 p-3">
                      <Slot variant="talent" size={64} icon={grudgeAssetUrl(curWeapon.iconUrl)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-semibold text-amber-100">
                            {curWeapon.name}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                            style={{
                              color: curWeapon.tierColor || TIER_COLORS[curWeapon.tier],
                              background: `${curWeapon.tierColor || TIER_COLORS[curWeapon.tier] || "#888"}22`,
                            }}
                          >
                            {curWeapon.tierLabel || `T${curWeapon.tier}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs italic text-muted-foreground">
                          {curWeapon.lore || curWeapon.description}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                          {Object.entries(curWeapon.stats || {})
                            .filter(([, v]) => v)
                            .map(([k, v]) => (
                              <span key={k} className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                {k} <span className="font-bold text-amber-200">{v}</span>
                              </span>
                            ))}
                        </div>
                        {curWeapon.craftedBy && (
                          <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground/70">
                            Crafted by {curWeapon.craftedBy}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Skill loadout */}
                    <div className="space-y-1.5">
                      {curSkills.map((s, i) => (
                        <div
                          key={`${s.kind}-${i}-${s.name}`}
                          className="flex items-center gap-3 rounded-sm border border-amber-900/20 bg-black/25 p-2 transition hover:bg-amber-500/5"
                        >
                          <Slot
                            variant={s.kind === "signature" ? "spell" : "talent"}
                            size={44}
                            icon={grudgeAssetUrl(curWeapon.iconUrl)}
                            glow={s.kind === "signature"}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-serif text-sm font-semibold text-amber-100">
                                {s.name}
                              </span>
                              <span
                                className={`shrink-0 text-[10px] uppercase tracking-wide ${
                                  s.kind === "signature"
                                    ? "text-amber-300"
                                    : s.kind === "passive"
                                      ? "text-sky-300/80"
                                      : "text-muted-foreground"
                                }`}
                              >
                                {SKILL_KIND_LABEL[s.kind]}
                              </span>
                            </div>
                            {s.effect && (
                              <p className="text-xs text-muted-foreground">{s.effect}</p>
                            )}
                          </div>
                        </div>
                      ))}
                      {curSkills.length === 0 && (
                        <div className="py-6 text-center text-xs text-muted-foreground">
                          No authored skills for this weapon yet.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    Select a weapon to view its skill tree.
                  </div>
                )}
              </>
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
