import { useMemo, useState, type ReactNode } from "react";
import { type ClassId } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, KitTabs, Slot, KitTooltip, iconForIndex } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import {
  useGrudgeClasses,
  useGrudgeWeaponSkills,
  classList,
  weaponTypesForClass,
  CLASS_ID_TO_API,
  grudgeAssetUrl,
  type GrudgeClassAbility,
} from "@/lib/grudge-api";

type Tab = "abilities" | "weapons";
type Hover = { title: string; body: ReactNode; x: number; y: number } | null;

function num(n: number | null | undefined): string | null {
  return n === null || n === undefined ? null : `${n}`;
}

export default function SpellBook() {
  const classesQ = useGrudgeClasses();
  const skillsQ = useGrudgeWeaponSkills();
  const [classId, setClassId] = useState("warrior");
  const [tab, setTab] = useState<Tab>("abilities");
  const [weaponIdx, setWeaponIdx] = useState(0);
  const [hover, setHover] = useState<Hover>(null);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];

  const weaponTypes = useMemo(
    () => (cls ? weaponTypesForClass(skillsQ.data, CLASS_ID_TO_API[cls.id]) : []),
    [skillsQ.data, cls],
  );
  const activeWeapon =
    weaponTypes[Math.min(weaponIdx, Math.max(0, weaponTypes.length - 1))];

  if (classesQ.isLoading || skillsQ.isLoading) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Loading the Grudge codex…
        </div>
      </GameScreen>
    );
  }
  if (classesQ.error || skillsQ.error || !cls) {
    return (
      <GameScreen title="">
        <div className="flex h-[60vh] items-center justify-center text-sm text-red-400">
          Couldn't reach the Grudge ObjectStore feed.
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
          className="w-[660px] max-w-full"
          style={{ minHeight: 540 }}
        >
          <KitTabs
            className="mb-3"
            active={tab}
            onChange={(id) => setTab(id as Tab)}
            tabs={[
              { id: "abilities", label: "Class Abilities" },
              { id: "weapons", label: "Weapon Skills" },
            ]}
          />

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

          {tab === "weapons" && (
            <>
              <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                {weaponTypes.map((w, i) => (
                  <button
                    key={w.id}
                    onClick={() => setWeaponIdx(i)}
                    className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
                      i === weaponIdx
                        ? "bg-amber-500/15 text-amber-200"
                        : "text-muted-foreground hover:text-amber-100"
                    }`}
                  >
                    {w.name}
                  </button>
                ))}
              </div>
              {activeWeapon ? (
                <div className="kit-scroll max-h-[380px] space-y-3 overflow-y-auto pr-1">
                  {activeWeapon.slots.map((slot) => (
                    <div key={slot.type} className="flex flex-col items-center">
                      <div className="mb-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                        {slot.label} · unlock T{slot.unlockTier}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {slot.skills.map((s) => (
                          <div
                            key={s.id}
                            onMouseEnter={(e) =>
                              setHover({
                                title: s.name,
                                x: e.clientX,
                                y: e.clientY,
                                body: (
                                  <>
                                    <div className="mb-1 text-[10px] uppercase tracking-wide text-amber-200/70">
                                      {slot.label} · Tier {s.tier} · {s.damageType}
                                    </div>
                                    <p className="text-[11px] leading-snug text-muted-foreground">
                                      {s.description}
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                                      {num(s.damage) && <span className="text-red-300">{s.damage} dmg</span>}
                                      {num(s.cooldown) && <span className="text-sky-300">CD {s.cooldown}s</span>}
                                      {num(s.castTime) && <span className="text-amber-200">cast {s.castTime}s</span>}
                                      {num(s.range) && <span className="text-muted-foreground">range {s.range}</span>}
                                    </div>
                                    {s.effects.length > 0 && (
                                      <div className="mt-1.5 flex flex-wrap gap-1">
                                        {s.effects.map((e) => (
                                          <span key={e} className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200/80">
                                            {e}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                ),
                              })
                            }
                            onMouseMove={(e) =>
                              setHover((h) => (h ? { ...h, x: e.clientX, y: e.clientY } : h))
                            }
                            onMouseLeave={() => setHover(null)}
                          >
                            <Slot
                              variant="talent"
                              size={56}
                              icon={grudgeAssetUrl(s.icon)}
                              cornerText={s.cooldown ? `${s.cooldown}s` : undefined}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No weapon skill trees for this class.
                </div>
              )}
            </>
          )}

          <div className="mt-3 flex justify-center gap-1">
            {classes.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setClassId(c.id);
                  setWeaponIdx(0);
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
