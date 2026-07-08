import React, { useMemo } from "react";
import { Link } from "wouter";
import { usePanelStore } from "@/state/panelStore";
import { hash32, type ClassId } from "@workspace/game-content";
import { frame, tex, ResourceBar, Slot } from "@/components/kit";
import { classEmblem } from "@/lib/emblems";
import {
  grudgeAssetUrl,
  flattenWeaponSkills,
  type GrudgeClassDef,
  type GrudgeWeaponType,
  type FlatWeaponSkill,
} from "@/lib/grudge-api";

/* ============================================================================
 * GRUDGE in-game HUD parts.
 *
 * Every panel reads from the live Grudge ObjectStore feeds (classes / weapon
 * skills) and renders on the CraftPix kit textures in public/assets/ui. No
 * placeholder art and no emoji — icons come from the CDN (skill.icon) or the
 * kit sprite sheets.
 * ========================================================================== */

/** Deterministic 0..1 fraction from a seed (stable across renders/sessions). */
export function frac(seed: string): number {
  return (parseInt(hash32(seed), 16) % 1000) / 1000;
}

/** Read an attribute by any of several possible names (full word or short). */
function attr(cls: GrudgeClassDef, ...names: string[]): number {
  for (const n of names) {
    const v = cls.startingAttributes[n];
    if (typeof v === "number") return v;
  }
  return 0;
}

export interface Vitals {
  maxHp: number;
  maxMana: number;
  hpFrac: number;
  manaFrac: number;
}

/** Derive hp/mana pools from a class's real starting attributes. */
export function classVitals(cls: GrudgeClassDef, active = false): Vitals {
  const vit = attr(cls, "Vitality", "VIT", "Endurance", "END", "Constitution");
  const mind = attr(cls, "Intellect", "INT", "Wisdom", "WIS", "Spirit");
  const maxHp = 4200 + vit * 5200;
  const maxMana = 600 + mind * 1100;
  const hpFrac = active ? 1 : 0.5 + frac(cls.id + "hp") * 0.45;
  const manaFrac = active ? 0.78 : 0.35 + frac(cls.id + "mp") * 0.55;
  return { maxHp, maxMana, hpFrac, manaFrac };
}

function compact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${Math.round(n)}`;
}

/* ── Party / player frames (top-left) ─────────────────────────────────────── */

export function PartyFrame({
  cls,
  rank,
  active,
  onClick,
}: {
  cls: GrudgeClassDef;
  rank: number;
  active?: boolean;
  onClick?: () => void;
}) {
  const v = classVitals(cls, active);
  const av = active ? 52 : 40;
  const color = cls.color ?? "#d4a23a";
  return (
    <button
      onClick={onClick}
      className={`flex w-[252px] items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition ${
        active ? "ring-1 ring-amber-400/40" : "hover:bg-amber-500/5"
      }`}
      style={active ? { background: "rgba(120,60,16,0.22)" } : undefined}
    >
      <div className="relative flex-shrink-0" style={{ width: av, height: av }}>
        <div
          className="h-full w-full overflow-hidden rounded-full bg-black/50 ring-2"
          style={{ borderColor: color, boxShadow: `0 0 10px ${color}55` }}
        >
          <img src={classEmblem(cls.id as ClassId)} alt="" className="h-full w-full object-contain p-0.5" />
        </div>
        <span
          className="absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-black/85 px-1 text-[9px] font-bold text-amber-200 ring-1 ring-amber-500/50"
        >
          {rank}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-bold tracking-wide" style={{ color }}>
            {cls.name}
          </span>
          <span className="shrink-0 text-[9px] font-semibold text-amber-100/50">
            {compact(v.maxHp * v.hpFrac)}/{compact(v.maxHp)}
          </span>
        </div>
        <ResourceBar
          value={v.hpFrac}
          height={active ? 11 : 9}
          color="linear-gradient(180deg,#ef5350,#a31515)"
        />
        <div className="mt-0.5">
          <ResourceBar
            value={v.manaFrac}
            height={active ? 7 : 6}
            color="linear-gradient(180deg,#42a5f5,#1454a3)"
          />
        </div>
      </div>
    </button>
  );
}

/* ── Cast bar / focus (top-center) ────────────────────────────────────────── */

export function CastBar({
  skill,
  castToken,
}: {
  skill: FlatWeaponSkill | undefined;
  castToken: number;
}) {
  if (!skill) return null;
  const dur = skill.castTime && skill.castTime > 0 ? skill.castTime : 0.6;
  return (
    <div
      className="flex items-center gap-2.5 px-3 py-1.5"
      style={{ ...frame(tex("Cast_Bars/CastBar_Background.png"), { slice: 30, width: 16 }) }}
    >
      <div
        className="relative h-9 w-9 shrink-0"
        style={{ backgroundImage: `url("${tex("Cast_Bars/CastBar_Icon_Frame.png")}")`, backgroundSize: "100% 100%" }}
      >
        <img src={grudgeAssetUrl(skill.icon)} alt="" className="absolute inset-[18%] h-[64%] w-[64%] object-contain" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="truncate text-[12px] font-semibold text-amber-100">{skill.name}</span>
          <span className="shrink-0 text-[10px] text-amber-200/70">
            {skill.castTime && skill.castTime > 0 ? `${skill.castTime.toFixed(1)}s` : "instant"}
          </span>
        </div>
        <div
          className="relative h-3 overflow-hidden"
          style={{ backgroundImage: `url("${tex("Cast_Bars/CastBar_Bar_Background.png")}")`, backgroundSize: "100% 100%" }}
        >
          <div
            key={castToken}
            className="hud-cast-fill absolute inset-y-0 left-0"
            style={{
              backgroundColor: "var(--hud-cast)",
              backgroundImage: `url("${tex("Cast_Bars/CastBar_Bar_Fill.png")}")`,
              backgroundSize: "100% 100%",
              backgroundBlendMode: "multiply",
              animationDuration: `${dur}s`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* ── Minimap / territory (top-right) ──────────────────────────────────────── */

const MINIMAP_MARKS = [
  { src: "Minimap/Marks/Minimap_Mark_Green.png", x: "62%", y: "38%" },
  { src: "Minimap/Marks/Minimap_Mark_Orange.png", x: "34%", y: "58%" },
  { src: "Minimap/Marks/Minimap_Mark_Skull_Red.png", x: "70%", y: "66%" },
  { src: "Minimap/Marks/Minimap_Mark_Purple.png", x: "44%", y: "30%" },
];

export function Minimap({ territory = "The Ashen Reach" }: { territory?: string }) {
  return (
    <div className="relative" style={{ width: 188, height: 188 }}>
      <img src={tex("Minimap/Minimap_Background.png")} alt="" className="absolute inset-0 h-full w-full" />
      <div className="absolute overflow-hidden rounded-[14%]" style={{ inset: "11%" }}>
        <img src={tex("Minimap/Minimap_Example.png")} alt="" className="h-full w-full object-cover" />
        {MINIMAP_MARKS.map((m, i) => (
          <img
            key={i}
            src={tex(m.src)}
            alt=""
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 drop-shadow"
            style={{ left: m.x, top: m.y }}
          />
        ))}
        {/* player arrow at centre */}
        <img
          src={tex("Minimap/Marks/Minimap_Mark_Red.png")}
          alt=""
          className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 drop-shadow"
        />
      </div>
      <img src={tex("Minimap/Minimap_Overlay.png")} alt="" className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-widest text-amber-100/90 drop-shadow">
        {territory}
      </div>
      <div className="absolute bottom-3 right-0.5 flex flex-col gap-1">
        <img src={tex("Minimap/Zoom_Buttons/Minimap_Zoom_Button_Plus.png")} alt="" className="h-6 w-6 cursor-pointer opacity-90 hover:opacity-100" />
        <img src={tex("Minimap/Zoom_Buttons/Minimap_Zoom_Button_Minus.png")} alt="" className="h-6 w-6 cursor-pointer opacity-90 hover:opacity-100" />
      </div>
    </div>
  );
}

/* ── Quest / objectives tracker (top-right, under minimap) ─────────────────── */

export interface Objective {
  text: string;
  done: boolean;
  failed?: boolean;
}

export function QuestTracker({
  title = "Weapon Mastery",
  objectives,
}: {
  title?: string;
  objectives: Objective[];
}) {
  const box = (o: Objective) =>
    o.failed
      ? "Quest_Tracker/QuestTracker_Objective_Tickbox_Cross.png"
      : o.done
        ? "Quest_Tracker/QuestTracker_Objective_Tickbox_Check.png"
        : "Quest_Tracker/QuestTracker_Objective_Tickbox.png";
  return (
    <div className="w-[214px] p-3" style={{ ...frame(tex("Quest_Tracker/QuestTracker_Background.png"), { slice: 30, width: 20 }) }}>
      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200/90">Objectives</div>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-amber-100/60">{title}</div>
      <ul className="space-y-1">
        {objectives.map((o, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <img src={tex(box(o))} alt="" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className={`text-[11px] leading-tight ${o.done ? "text-amber-100/45 line-through" : o.failed ? "text-red-300/70" : "text-amber-50/85"}`}>
              {o.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Chat / combat log (bottom-left) ──────────────────────────────────────── */

export interface ChatLine {
  tag: string;
  color: string;
  text: string;
}

const CHAT_TABS = ["Combat", "Party", "Trade"] as const;
export type ChatTab = (typeof CHAT_TABS)[number];

export function ChatPanel({
  lines,
  tab,
  onTab,
  tickCount,
}: {
  lines: ChatLine[];
  tab: ChatTab;
  onTab: (t: ChatTab) => void;
  /** Live combat tick counter (1s cadence). */
  tickCount?: number;
}) {
  return (
    <div className="w-[340px]">
      {typeof tickCount === "number" && (
        <div className="mb-0.5 flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-amber-200/55">
          <span>Combat Log</span>
          <span className="tabular-nums text-amber-100/80">Tick {tickCount}</span>
        </div>
      )}
      <div className="flex items-end gap-0.5">
        {CHAT_TABS.map((t) => (
          <button
            key={t}
            onClick={() => onTab(t)}
            className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
              tab === t ? "text-amber-200" : "text-amber-100/45 hover:text-amber-100/80"
            }`}
            style={{
              backgroundImage: `url("${tex(tab === t ? "Chat/Tabs/Chat_Tab_Active.png" : "Chat/Tabs/Chat_Tab_Normal.png")}")`,
              backgroundSize: "100% 100%",
              backgroundRepeat: "no-repeat",
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div
        className="kit-scroll h-28 overflow-y-auto px-3 py-2"
        style={{ ...frame(tex("Chat/Chat_Background.png"), { slice: 24, width: 14 }) }}
      >
        {lines.map((l, i) => (
          <div key={i} className="mb-0.5 text-[11px] leading-snug">
            <span className="font-semibold" style={{ color: l.color }}>[{l.tag}] </span>
            <span className="text-amber-50/80">{l.text}</span>
          </div>
        ))}
      </div>
      <div
        className="mt-0.5 flex h-7 items-center px-2.5 text-[11px] text-amber-100/40"
        style={{ backgroundImage: `url("${tex("Chat/Chat_Input_Background.png")}")`, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }}
      >
        Press Enter to chat…
      </div>
    </div>
  );
}

/* ── XP bar (under action bar) ────────────────────────────────────────────── */

export function XpBar({ value, level }: { value: number; level: number }) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div className="relative h-3.5 w-full" title={`Level ${level} — ${Math.round(pct)}%`}>
      <img src={tex("Action_Bar/XP_Bar/ActionBar_XP_Background.png")} alt="" className="absolute inset-0 h-full w-full" />
      <div
        className="absolute inset-y-0 left-0"
        style={{
          width: `${pct}%`,
          backgroundColor: "var(--hud-xp)",
          backgroundImage: `url("${tex("Action_Bar/XP_Bar/ActionBar_XP_Fill.png")}")`,
          backgroundSize: "auto 100%",
          backgroundRepeat: "repeat-x",
          backgroundBlendMode: "multiply",
        }}
      />
      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold uppercase tracking-widest text-amber-50/90 drop-shadow">
        Level {level} · {Math.round(pct)}%
      </span>
    </div>
  );
}

/* ── HUD menu buttons (open the other real windows) ───────────────────────── */

const HUD_MENU: { href?: string; action?: "panel"; icon: string; label: string }[] = [
  { href: "/spellbook", icon: "Action_Bar/Buttons/ActionBar_Buttons_Icon_Book.png", label: "Spellbook" },
  { href: "/character", icon: "Action_Bar/Buttons/ActionBar_Buttons_Icon_Profile.png", label: "Character" },
  { href: "/inventory", icon: "Action_Bar/Buttons/ActionBar_Buttons_Icon_Flame.png", label: "Inventory" },
  { action: "panel", icon: "Action_Bar/Buttons/ActionBar_Buttons_Icon_Settings.png", label: "Panel" },
];

export function HudMenuButtons() {
  return (
    <div className="grid grid-cols-2 gap-1">
      {HUD_MENU.map((m) => {
        const btnClass = "relative h-9 w-9 transition hover:brightness-125";
        const style = { backgroundImage: `url("${tex("Action_Bar/Buttons/ActionBar_Buttons_Background.png")}")`, backgroundSize: "100% 100%" };
        const icon = <img src={tex(m.icon)} alt={m.label} className="absolute inset-[22%] h-[56%] w-[56%] object-contain" />;
        if (m.action === "panel") {
          return (
            <button
              key={m.label}
              type="button"
              title={m.label}
              onClick={() => usePanelStore.getState().setMainPanelOpen(true)}
              className={btnClass}
              style={style}
            >
              {icon}
            </button>
          );
        }
        return (
          <Link key={m.href} href={m.href!} title={m.label} className={btnClass} style={style}>
            {icon}
          </Link>
        );
      })}
    </div>
  );
}

/* ── Weapon swap strip (real weapon types → repopulate the action bar) ─────── */

export function WeaponSwap({
  weapons,
  activeIdx,
  onPick,
  tipFor,
}: {
  weapons: GrudgeWeaponType[];
  activeIdx: number;
  onPick: (i: number) => void;
  tipFor?: (typeId: string) => string | undefined;
}) {
  return (
    <div className="kit-scroll flex max-w-[560px] items-center gap-1 overflow-x-auto pb-1">
      {weapons.map((w, i) => {
        const first = flattenWeaponSkills(w)[0];
        const extra = tipFor?.(w.id);
        return (
          <button
            key={w.id}
            onClick={() => onPick(i)}
            title={extra ? `${w.name} — ${extra}` : w.name}
            className={`relative h-9 w-9 shrink-0 transition ${i === activeIdx ? "" : "opacity-55 hover:opacity-90"}`}
            style={{
              backgroundImage: `url("${tex("Action_Bar/Slots/ActionBar_Extra_Slot_Background.png")}")`,
              backgroundSize: "100% 100%",
              filter: i === activeIdx ? "drop-shadow(0 0 6px rgba(251,191,36,0.7))" : undefined,
            }}
          >
            {first ? (
              <img src={grudgeAssetUrl(first.icon)} alt="" className="absolute inset-[18%] h-[64%] w-[64%] object-contain" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-amber-100/70">
                {w.name.slice(0, 3).toUpperCase()}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ── Combat-log line generator (deterministic, from real feed data) ───────── */

export function useChatLines(
  cls: GrudgeClassDef | undefined,
  party: GrudgeClassDef[],
  weapon: GrudgeWeaponType | undefined,
  tab: ChatTab,
): ChatLine[] {
  return useMemo(() => {
    if (!cls) return [];
    const skills = flattenWeaponSkills(weapon);
    if (tab === "Combat") {
      return skills.slice(0, 6).map((s) => {
        const dmg = s.damage ?? 40 + Math.round(frac(s.id) * 320);
        return {
          tag: "Combat",
          color: "#f5a05a",
          text: `${cls.name}'s ${s.name} hits for ${dmg} ${s.damageType} damage.`,
        };
      });
    }
    if (tab === "Party") {
      return party.map((p) => {
        const ps = p.abilities[Math.floor(frac(p.id) * Math.max(1, p.abilities.length))];
        return {
          tag: "Party",
          color: p.color ?? "#7ec8ff",
          text: `${p.name}: ready with ${ps?.name ?? "their kit"}.`,
        };
      });
    }
    return skills.slice(0, 5).map((s) => ({
      tag: "Trade",
      color: "#8ad17e",
      text: `WTS ${s.name} tome — pst with offers.`,
    }));
  }, [cls, party, weapon, tab]);
}
