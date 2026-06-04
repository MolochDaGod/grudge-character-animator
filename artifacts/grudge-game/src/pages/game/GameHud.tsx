import { useMemo } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { CLASSES, type FactionId, type PrefabRaceId } from "@workspace/game-content";
import { Globe, Slot, ResourceBar, iconForIndex, tex } from "@/components/kit";
import { factionEmblem, raceEmblem } from "@/lib/emblems";

const PLAYER_FACTION: FactionId = "legion";

function UnitFrame({
  name,
  hp,
  mana,
  level,
  race,
  size = "sm",
}: {
  name: string;
  hp: number;
  mana?: number;
  level?: number;
  race: PrefabRaceId;
  size?: "sm" | "md";
}) {
  const av = size === "md" ? 52 : 40;
  return (
    <div className="flex items-center gap-2">
      <div
        className="relative flex-shrink-0 overflow-hidden rounded-full ring-2 ring-amber-900/60 bg-black/40"
        style={{ width: av, height: av }}
      >
        <img src={raceEmblem(race)} alt="" className="h-full w-full object-cover" />
        {level !== undefined && (
          <span className="absolute -bottom-0.5 -right-0.5 rounded bg-black/80 px-1 text-[9px] font-bold text-amber-200">
            {level}
          </span>
        )}
      </div>
      <div className="w-40">
        <div className="mb-0.5 text-[11px] font-semibold text-amber-100/90">{name}</div>
        <ResourceBar value={hp} height={12} label={`${Math.round(hp * 100)}%`} />
        {mana !== undefined && (
          <ResourceBar
            value={mana}
            height={8}
            className="mt-0.5"
            color="linear-gradient(180deg,#38bdf8,#1d4ed8)"
          />
        )}
      </div>
    </div>
  );
}

export default function GameHud() {
  const skills = useMemo(() => CLASSES[0].tiers.flatMap((t) => t.skills), []);
  const bar = Array.from({ length: 10 }, (_, i) => skills[i % skills.length]);

  return (
    <div className="kit-stage relative h-screen w-full overflow-hidden">
      <Link
        href="/"
        className="absolute left-4 top-3 z-50 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
      >
        <ArrowLeft className="h-4 w-4" /> Codex
      </Link>

      {/* Player + party (top-left) */}
      <div className="absolute left-4 top-12 z-10 space-y-2">
        <UnitFrame name="Warlord" hp={0.82} mana={0.6} size="md" level={10} race="orc" />
        <div className="ml-2 flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Slot key={i} variant="action" size={26} icon={i < 3 ? iconForIndex(i) : undefined} />
          ))}
        </div>
        <div className="space-y-1.5 pt-1">
          {(
            [
              ["Brakk", "barbarian"],
              ["Ysolde", "elf"],
              ["Gorrin", "dwarf"],
            ] as [string, PrefabRaceId][]
          ).map(([n, race], i) => (
            <UnitFrame key={n} name={n} hp={[0.95, 0.7, 0.4][i]} mana={[0.5, 0.85, 0.3][i]} race={race} />
          ))}
        </div>
      </div>

      {/* Target frame (top-center) */}
      <div className="absolute left-1/2 top-12 z-10 w-80 -translate-x-1/2">
        <div className="text-center text-[11px] uppercase tracking-widest text-red-300/80">Target Name Here</div>
        <div className="mt-1 flex items-center gap-2">
          <div className="w-full">
            <ResourceBar value={0.66} height={14} label="66%" />
            <ResourceBar value={0.4} height={8} className="mt-0.5" color="linear-gradient(180deg,#38bdf8,#1d4ed8)" />
          </div>
          <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-full bg-black/40 ring-2 ring-red-700/70">
            <img src={raceEmblem("undead")} alt="" className="h-full w-full object-cover" />
          </div>
        </div>
        {/* cast bar */}
        <div className="mt-1.5">
          <div
            className="relative flex items-center"
            style={{
              backgroundImage: `url("${tex("Cast_Bars/CastBar_Background.png")}")`,
              backgroundSize: "100% 100%",
              height: 26,
            }}
          >
            <div className="flex-1 px-3">
              <div className="flex justify-between text-[10px] text-amber-100/80">
                <span>Spell Name</span>
                <span>2.2 / 3s</span>
              </div>
              <ResourceBar value={0.73} height={6} color="linear-gradient(180deg,#fcd34d,#d97706)" />
            </div>
          </div>
        </div>
      </div>

      {/* Minimap + objectives (top-right) */}
      <div className="absolute right-4 top-12 z-10 w-56">
        <div className="flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-widest text-amber-200/80">
          <img src={factionEmblem(PLAYER_FACTION)} alt="" className="h-4 w-4 object-contain" />
          Territory Name Here
        </div>
        <div className="relative mt-1">
          <img src={tex("Minimap/Minimap_Example.png")} alt="" className="w-full rounded" />
          <img src={tex("Minimap/Minimap_Overlay.png")} alt="" className="absolute inset-0 w-full" />
          <img
            src={factionEmblem(PLAYER_FACTION)}
            alt=""
            className="absolute right-1 top-1 h-7 w-7 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
          />
        </div>
        <div className="mt-3 rounded border border-amber-900/30 bg-black/40 p-2.5">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-200/90">Objectives</div>
          <div className="text-[11px] font-semibold text-amber-100/80">Quest Name goes Here</div>
          <ul className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
            <li className="text-emerald-400">✓ Kill Unknown (Complete)</li>
            <li>☐ 8/10 Bones Collected</li>
            <li className="text-red-400">✗ Return in 10 min</li>
          </ul>
          <div className="mt-1.5 text-[11px] font-semibold text-amber-100/80">Mission Name Here</div>
          <ul className="mt-1 text-[11px] text-muted-foreground"><li>☐ Talk to Someone near SW</li></ul>
        </div>
      </div>

      {/* Center notification */}
      <div className="absolute left-1/2 top-1/2 z-0 w-[520px] -translate-x-1/2 -translate-y-1/2 text-center">
        <div className="kit-title-glow font-serif text-2xl font-bold uppercase tracking-[0.3em]">Notification</div>
        <div className="mx-auto my-2 h-px w-40 bg-gradient-to-r from-transparent via-amber-600/60 to-transparent" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          The Ember Gate stands. The worg warbands break against Covenant iron, and the
          night belongs to the warlords once more.
        </p>
        <div className="mt-8">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">You've Reached</div>
          <div className="kit-title-glow font-serif text-xl font-bold">Level 10</div>
        </div>
      </div>

      {/* Chat (bottom-left) */}
      <div className="absolute bottom-4 left-4 z-10 w-80">
        <div className="flex gap-0.5">
          {["Main Window", "Chat Two", "Chat Three"].map((t, i) => (
            <span
              key={t}
              className={`px-2.5 py-1 text-[10px] uppercase tracking-wide ${i === 0 ? "bg-black/60 text-amber-200" : "bg-black/30 text-muted-foreground"}`}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="h-28 overflow-hidden rounded-b border border-amber-900/30 bg-black/55 p-2 text-[11px] leading-snug">
          {[
            ["Brakk", "the gate holds, push the left flank!"],
            ["Ysolde", "out of mana, need a second."],
            ["System", "Gorrin has slain a Worg Captain."],
            ["Esil", "loot incoming, check rewards."],
          ].map(([who, msg], i) => (
            <div key={i}>
              <span className="font-semibold text-amber-300">{who}: </span>
              <span className="text-muted-foreground">{msg}</span>
            </div>
          ))}
          <div className="mt-1 text-muted-foreground/60">Enter your message here...</div>
        </div>
      </div>

      {/* Action bars + globes + XP (bottom-center) */}
      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-end gap-4">
        <Globe kind="red" value={0.82} size={88} text="57%" />
        <div>
          <div className="flex items-end gap-1.5">
            {bar.map((s, i) => (
              <Slot
                key={i}
                variant="action"
                size={50}
                icon={iconForIndex(i)}
                cornerText={`${(i % 9) + 1}`}
                cooldown={i === 2 ? 0.45 : i === 6 ? 0.2 : 0}
                title={s?.label}
              />
            ))}
          </div>
          {/* XP bar */}
          <div className="mt-1.5 h-3 overflow-hidden rounded-sm bg-black/60 ring-1 ring-black/70">
            <div className="h-full bg-gradient-to-r from-amber-600 to-amber-300" style={{ width: "57%" }} />
          </div>
          <div className="mt-0.5 text-center text-[9px] text-muted-foreground">570 / 1000 XP</div>
        </div>
        <Globe kind="blue" value={0.6} size={88} text="60%" />
      </div>
    </div>
  );
}
