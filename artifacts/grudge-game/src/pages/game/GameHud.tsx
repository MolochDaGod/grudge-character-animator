import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { type ClassId } from "@workspace/game-content";
import { Globe, Slot, tex } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import {
  useGrudgeClasses,
  useGrudgeWeaponSkills,
  classList,
  weaponTypesForClass,
  weaponSkillGrid,
  flattenWeaponSkills,
  CLASS_ID_TO_API,
  grudgeAssetUrl,
  type GrudgeClassDef,
} from "@/lib/grudge-api";

function topAttrs(attrs: Record<string, number>, n = 3) {
  return Object.entries(attrs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

function ClassFrame({
  cls,
  size = "sm",
  active,
  onClick,
}: {
  cls: GrudgeClassDef;
  size?: "sm" | "md";
  active?: boolean;
  onClick?: () => void;
}) {
  const av = size === "md" ? 52 : 38;
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded px-1.5 py-1 text-left transition ${
        active ? "bg-amber-500/15 ring-1 ring-amber-500/40" : "hover:bg-amber-500/5"
      }`}
    >
      <div
        className="relative flex-shrink-0 overflow-hidden rounded-full bg-black/40 ring-2"
        style={{ width: av, height: av, borderColor: cls.color ?? "#92400e" }}
      >
        <img src={classEmblem(cls.id as ClassId)} alt="" className="h-full w-full object-contain p-1" />
      </div>
      <div className="w-40">
        <div className="mb-0.5 text-[11px] font-semibold" style={{ color: cls.color ?? "#fde68a" }}>
          {cls.name}
        </div>
        <div className="flex flex-wrap gap-1">
          {topAttrs(cls.startingAttributes, size === "md" ? 4 : 2).map(([k, v]) => (
            <span key={k} className="rounded bg-black/40 px-1 text-[9px] text-muted-foreground">
              {k.slice(0, 3).toUpperCase()} {v}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}

export default function GameHud() {
  const classesQ = useGrudgeClasses();
  const skillsQ = useGrudgeWeaponSkills();
  const [classId, setClassId] = useState("warrior");
  const [weaponIdx, setWeaponIdx] = useState(0);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];

  const weaponTypes = useMemo(
    () => (cls ? weaponTypesForClass(skillsQ.data, CLASS_ID_TO_API[cls.id]) : []),
    [skillsQ.data, cls],
  );
  const activeWeapon = weaponTypes[Math.min(weaponIdx, Math.max(0, weaponTypes.length - 1))];
  const bar = weaponSkillGrid(activeWeapon, 10);
  const castSkill = flattenWeaponSkills(activeWeapon)[0];

  if (classesQ.isLoading || skillsQ.isLoading) {
    return (
      <div className="kit-stage flex h-screen w-full items-center justify-center text-sm text-muted-foreground">
        Loading the battlefield…
      </div>
    );
  }
  if (classesQ.error || skillsQ.error || !cls) {
    return (
      <div className="kit-stage flex h-screen w-full items-center justify-center text-sm text-red-400">
        Couldn't reach the Grudge ObjectStore feed.
      </div>
    );
  }

  return (
    <div className="kit-stage relative h-screen w-full overflow-hidden">
      <Link
        href="/"
        className="absolute left-4 top-3 z-50 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
      >
        <ArrowLeft className="h-4 w-4" /> Codex
      </Link>

      {/* Player + party (top-left) — the four real classes */}
      <div className="absolute left-4 top-12 z-10 space-y-1">
        <ClassFrame cls={cls} size="md" active />
        <div className="space-y-0.5 pt-1">
          {classes
            .filter((c) => c.id !== cls.id)
            .map((c) => (
              <ClassFrame key={c.id} cls={c} onClick={() => { setClassId(c.id); setWeaponIdx(0); }} />
            ))}
        </div>
      </div>

      {/* Cast readout (top-center) — a real skill from the equipped weapon */}
      <div className="absolute left-1/2 top-12 z-10 w-96 -translate-x-1/2">
        <div className="text-center text-[11px] uppercase tracking-widest text-amber-200/80">
          {cls.name} · {activeWeapon?.name ?? "Unarmed"}
        </div>
        {castSkill && (
          <div
            className="mt-1 flex items-center gap-2 px-3"
            style={{
              backgroundImage: `url("${tex("Cast_Bars/CastBar_Background.png")}")`,
              backgroundSize: "100% 100%",
              minHeight: 30,
            }}
          >
            <img src={grudgeAssetUrl(castSkill.icon)} alt="" className="h-6 w-6 object-contain" />
            <div className="flex-1">
              <div className="flex justify-between text-[10px] text-amber-100/80">
                <span>{castSkill.name}</span>
                <span>{castSkill.castTime ? `${castSkill.castTime}s cast` : "instant"}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-sm bg-black/60">
                <div className="h-full w-full bg-gradient-to-r from-amber-500 to-amber-300" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Equipped weapon + picker (top-right) */}
      <div className="absolute right-4 top-12 z-10 w-60">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-200/90">Equipped Weapon</div>
        <div className="mb-2 flex flex-wrap gap-1">
          {weaponTypes.map((w, i) => (
            <button
              key={w.id}
              onClick={() => setWeaponIdx(i)}
              className={`px-2 py-0.5 text-[10px] uppercase tracking-wide transition ${
                i === weaponIdx ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
              }`}
            >
              {w.name}
            </button>
          ))}
        </div>
        {activeWeapon && (
          <div className="rounded border border-amber-900/30 bg-black/40 p-2.5">
            <div className="mb-1 text-[11px] font-semibold text-amber-100/90">{activeWeapon.name}</div>
            <ul className="space-y-0.5 text-[11px] text-muted-foreground">
              {activeWeapon.slots.map((slot) => (
                <li key={slot.type} className="flex justify-between gap-2">
                  <span className="text-amber-200/70">{slot.label}</span>
                  <span className="truncate text-right">{slot.skills[0]?.name ?? "—"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Class abilities (bottom-left) */}
      <div className="absolute bottom-4 left-4 z-10 w-72">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-200/90">Class Abilities</div>
        <div className="kit-scroll max-h-32 space-y-0.5 overflow-y-auto rounded border border-amber-900/30 bg-black/55 p-2 text-[11px]">
          {cls.abilities.slice(0, 8).map((a) => (
            <div key={a.id} className="flex justify-between gap-2">
              <span className="truncate text-amber-100/90">{a.name}</span>
              <span className="shrink-0 text-muted-foreground">
                {a.cooldown ? `${a.cooldown}s` : a.type ?? ""}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Action bar + globes (bottom-center) — real weapon skill grid */}
      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-end gap-4">
        <Globe kind="red" value={1} size={84} />
        <div>
          <div className="flex items-end gap-1.5">
            {bar.map((s, i) => (
              <Slot
                key={i}
                variant="action"
                size={50}
                icon={s ? grudgeAssetUrl(s.icon) : undefined}
                cornerText={`${(i + 1) % 10}`}
                title={s?.name}
              />
            ))}
          </div>
        </div>
        <Globe kind="blue" value={1} size={84} />
      </div>
    </div>
  );
}
