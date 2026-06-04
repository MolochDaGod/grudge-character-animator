import { useMemo, useState } from "react";
import {
  CLASSES,
  CLASS_EFFECT_BY_ID,
  type ClassId,
  type ClassSkillDef,
} from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, KitTabs, Slot, KitTooltip, iconForIndex, tex } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";

type SchoolId = "all" | "offensive" | "defensive" | "supportive";

function schoolOf(skill: ClassSkillDef): Exclude<SchoolId, "all"> {
  const kinds = skill.effects.map((e) => CLASS_EFFECT_BY_ID[e]?.kind);
  if (kinds.some((k) => k === "projectile" || k === "impact")) return "offensive";
  if (kinds.some((k) => k === "buff")) return "supportive";
  return "defensive";
}

export default function SpellBook() {
  const [classId, setClassId] = useState<ClassId>("mage");
  const [tab, setTab] = useState<"spells" | "talents">("talents");
  const [school, setSchool] = useState<SchoolId>("all");
  const [hover, setHover] = useState<{ skill: ClassSkillDef; x: number; y: number } | null>(null);
  const cls = CLASSES.find((c) => c.id === classId)!;

  const allSkills = useMemo(
    () => cls.tiers.flatMap((t) => t.skills.map((s, i) => ({ s, tier: t, i }))),
    [cls],
  );
  const filtered = useMemo(
    () => allSkills.filter(({ s }) => school === "all" || schoolOf(s) === school),
    [allSkills, school],
  );

  const SchoolBtn = ({ id, label, icon }: { id: SchoolId; label: string; icon?: string }) => (
    <button
      onClick={() => setSchool(id)}
      className={`flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide transition ${
        school === id ? "text-amber-200" : "text-muted-foreground hover:text-amber-100"
      }`}
      style={{
        backgroundImage: `url("${tex(
          school === id
            ? "Spell_Book/Tabs/SpellBook_Tab_Background_Active.png"
            : "Spell_Book/Tabs/SpellBook_Tab_Background.png",
        )}")`,
        backgroundSize: "100% 100%",
        backgroundRepeat: "no-repeat",
      }}
    >
      {icon && <img src={icon} alt="" className="h-3.5 w-3.5" />}
      {label}
    </button>
  );

  let iconCursor = 0;

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        <ModalPanel title="Spell Book" onClose={() => {}} className="w-[620px] max-w-full" style={{ minHeight: 520 }}>
          <KitTabs
            className="mb-3"
            active={tab}
            onChange={(id) => setTab(id as typeof tab)}
            tabs={[
              { id: "spells", label: "Spells" },
              { id: "talents", label: "Talents" },
            ]}
          />

          {tab === "talents" && (
            <>
              <div className="mb-4 flex justify-center gap-1.5">
                <SchoolBtn id="offensive" label="Offensive" icon={tex("Spell_Book/Tabs/SpellBook_Tab_Icon_Sword.png")} />
                <SchoolBtn id="defensive" label="Defensive" icon={tex("Spell_Book/Tabs/SpellBook_Tab_Icon_Shield.png")} />
                <SchoolBtn id="supportive" label="Supportive" icon={tex("Spell_Book/Tabs/SpellBook_Tab_Icon_Flame.png")} />
                <SchoolBtn id="all" label="All" />
              </div>
              <div className="kit-scroll max-h-[380px] space-y-1 overflow-y-auto">
                {cls.tiers.map((t, ti) => {
                  const skills = t.skills.filter((s) => school === "all" || schoolOf(s) === school);
                  if (skills.length === 0) return null;
                  return (
                    <div key={t.level} className="flex flex-col items-center">
                      <div className="mb-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                        Lv {t.level} · {t.label}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {skills.map((s) => {
                          const idx = iconCursor++;
                          return (
                            <div
                              key={s.id}
                              onMouseEnter={(e) => setHover({ skill: s, x: e.clientX, y: e.clientY })}
                              onMouseMove={(e) => setHover({ skill: s, x: e.clientX, y: e.clientY })}
                              onMouseLeave={() => setHover(null)}
                            >
                              <Slot variant="talent" size={58} icon={iconForIndex(idx)} glow={t.auto} cornerText={s.cooldown ? `${s.cooldown}s` : undefined} />
                            </div>
                          );
                        })}
                      </div>
                      {ti < cls.tiers.length - 1 && (
                        <img
                          src={tex("Spell_Book/Arrows/SpellBook_Talent_Arrow_Down.png")}
                          alt=""
                          className="my-1 h-5 opacity-70"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === "spells" && (
            <div className="kit-scroll max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {filtered.map(({ s }, i) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-sm border border-amber-900/20 bg-black/25 p-2 transition hover:bg-amber-500/5"
                >
                  <Slot variant="spell" size={48} icon={iconForIndex(i)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-sm font-semibold text-amber-100">{s.label}</span>
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Rank {Math.min(3, 1 + (i % 3))}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{s.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex justify-center gap-1">
            {CLASSES.map((c) => (
              <button
                key={c.id}
                onClick={() => setClassId(c.id)}
                className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] uppercase tracking-wide transition ${
                  c.id === classId ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                }`}
              >
                <img
                  src={classEmblem(c.id)}
                  alt=""
                  className={`h-5 w-5 object-contain transition ${c.id === classId ? "" : "opacity-60"}`}
                />
                {c.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </ModalPanel>
      </div>

      {hover && (
        <div className="pointer-events-none fixed z-50 w-64" style={{ left: hover.x + 16, top: hover.y + 12 }}>
          <KitTooltip>
            <div className="font-serif text-sm font-bold text-amber-200">{hover.skill.label}</div>
            {hover.skill.cooldown !== undefined && (
              <div className="mb-1 text-[11px] text-sky-300">Cooldown {hover.skill.cooldown}s</div>
            )}
            <p className="text-[11px] leading-snug text-muted-foreground">{hover.skill.description}</p>
            {hover.skill.effects.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {hover.skill.effects.map((e) => (
                  <span key={e} className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200/80">
                    {CLASS_EFFECT_BY_ID[e]?.label ?? e}
                  </span>
                ))}
              </div>
            )}
          </KitTooltip>
        </div>
      )}
    </GameScreen>
  );
}
