import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Settings } from "lucide-react";
import { Globe } from "@/components/kit";
import {
  useGrudgeClasses,
  useGrudgeWeaponSkills,
  useGrudgeWeapons,
  classList,
  allWeaponTypes,
  weaponSkillGrid,
  flattenWeaponSkills,
  flattenWeapons,
  computeWeaponStats,
  tierForRank,
  grudgeAssetUrl,
  type FlatWeaponSkill,
} from "@/lib/grudge-api";
import {
  CastBar,
  Minimap,
  QuestTracker,
  ChatPanel,
  XpBar,
  HudMenuButtons,
  WeaponSwap,
  classVitals,
  frac,
  useChatLines,
  type ChatTab,
  type Objective,
} from "@/components/hud";
import { ActionBar } from "@/components/actionbar/ActionBar";
import { useSkillHotkeyLabels, SKILL_SLOT_COUNT } from "@/lib/actionBar";
import { Movable } from "@/components/hud/Movable";
import { UnitFrame } from "@/components/hud/UnitFrame";
import { HudSettings } from "@/components/hud/HudSettings";
import { useHudStore, DEFAULT_THEME } from "@/state/hudStore";
import { useHudHotkeys } from "@/hooks/useHudHotkeys";
import { classEmblemFor } from "@/lib/emblems";
import { AccountBadge } from "@/components/AccountBadge";

const PLAYER_RANK = 24;

/** Compact number ("4.2k"). */
function kfmt(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`;
}

/** Map a class id to a unit-frame role icon. */
function roleFor(id: string): "sword" | "shield" | "lightning" {
  if (id.includes("mage")) return "lightning";
  if (id.includes("warrior")) return "shield";
  return "sword";
}

export default function GameHud() {
  const classesQ = useGrudgeClasses();
  const skillsQ = useGrudgeWeaponSkills();
  const weaponsQ = useGrudgeWeapons();
  const [classId, setClassId] = useState("warrior");
  const [weaponIdx, setWeaponIdx] = useState(0);
  const [castSkill, setCastSkill] = useState<FlatWeaponSkill | null>(null);
  const [castToken, setCastToken] = useState(0);
  const [chatTab, setChatTab] = useState<ChatTab>("Combat");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const theme = useHudStore((s) => s.theme);
  const cameraMode = useHudStore((s) => s.cameraMode);
  const editMode = useHudStore((s) => s.editMode);

  // Action-bar hotkey labels come from the ONE shared keybind source, scoped to
  // the active camera mode (slot_1..slot_6). Must run before early returns.
  const slotHotkeys = useSkillHotkeyLabels(cameraMode);

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];
  const party = classes;

  const weaponTypes = useMemo(() => allWeaponTypes(skillsQ.data), [skillsQ.data]);
  const activeWeapon = weaponTypes[Math.min(weaponIdx, Math.max(0, weaponTypes.length - 1))];
  const bar = weaponSkillGrid(activeWeapon, SKILL_SLOT_COUNT);

  const defaultCast = flattenWeaponSkills(activeWeapon)[0];
  const shownCast = castSkill ?? defaultCast;

  const tier = tierForRank(classesQ.data, PLAYER_RANK);

  // Real weapon catalog (weapons.json) → tooltip enrichment for the swap strip.
  // Maps a weapon-skill TYPE id (e.g. "SWORD") to a representative real weapon
  // and its top stat at the player's tier, so the strip reflects live gear data.
  const weaponTip = useMemo(() => {
    const items = flattenWeapons(weaponsQ.data);
    return (typeId: string): string | undefined => {
      const key = typeId.toLowerCase();
      const match = items.find(
        (it) =>
          it.categoryKey.toLowerCase().includes(key) ||
          key.includes(it.categoryKey.toLowerCase().replace(/s$/, "")),
      );
      if (!match) return undefined;
      const top = computeWeaponStats(match, Math.max(1, tier?.minRank ?? 1))[0];
      return top ? `${match.name} · ${top.label} ${top.value}` : match.name;
    };
  }, [weaponsQ.data, tier]);

  const objectives: Objective[] = useMemo(() => {
    if (!activeWeapon) return [];
    return activeWeapon.slots.slice(0, 5).map((slot) => ({
      text: `Master ${slot.label}: ${slot.skills[0]?.name ?? "—"}`,
      done: slot.unlockTier <= 2,
    }));
  }, [activeWeapon]);

  const chatLines = useChatLines(cls, party, activeWeapon, chatTab);

  const onCast = (s: FlatWeaponSkill) => {
    setCastSkill(s);
    setCastToken((t) => t + 1);
  };

  // Live hotkeys: pressing an action-bar key fires that slot's skill. Disabled
  // while the options menu is open so key capture / typing never casts.
  // (Hooks must run before the loading/error early returns below.)
  useHudHotkeys((i) => {
    const s = bar[i];
    if (s) onCast(s);
  }, !settingsOpen);

  // Escape toggles the options menu (closes edit mode visuals too).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setSettingsOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  const v = classVitals(cls, true);

  // Target = the "rival" class (next in the roster) — always shown so the
  // larger target unit-frame is demonstrated with real feed data.
  const rival = classes[(classes.findIndex((c) => c.id === cls.id) + 1) % classes.length] ?? cls;
  const rivalRank = 8 + Math.round(frac(rival.id) * 22);
  const rv = classVitals(rival, false);

  // Theme → CSS vars consumed by bars/frames across the HUD.
  const themeVars = {
    "--hud-hp": theme.hp,
    "--hud-mana": theme.mana,
    "--hud-xp": theme.xp,
    "--hud-cast": theme.cast,
    "--hud-accent": theme.accent,
  } as React.CSSProperties;

  return (
    <div className="kit-stage relative h-screen w-full overflow-hidden" style={themeVars}>
      <Link
        href="/"
        className="absolute left-4 top-3 z-50 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
      >
        <ArrowLeft className="h-4 w-4" /> Codex
      </Link>

      {/* Account + Options / gear (top-right corner) */}
      <div className="absolute right-4 top-3 z-50 flex items-center gap-2">
        <AccountBadge />
        <button
          onClick={() => setSettingsOpen((o) => !o)}
          title="Interface Options (Esc)"
          className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
        >
          <Settings className="h-4 w-4" /> Options
        </button>
      </div>

      {editMode && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-50 -translate-x-1/2 rounded-sm bg-amber-600/25 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-100 ring-1 ring-amber-500/50">
          Edit Mode · drag to move · scroll to scale
        </div>
      )}

      {/* Player + party unit frames (top-left) */}
      <Movable id="unitframes" anchor="tl" inset={{ x: 12, y: 44 }} label="Unit Frames">
        <div className="space-y-1">
          <UnitFrame
            name={cls.name}
            subtitle={`Lv ${PLAYER_RANK}`}
            emblem={classEmblemFor(cls.id) ?? ""}
            level={PLAYER_RANK}
            role={roleFor(cls.id)}
            hpFrac={v.hpFrac}
            manaFrac={v.manaFrac}
            hpText={`${kfmt(v.maxHp * v.hpFrac)} / ${kfmt(v.maxHp)}`}
            manaText={`${kfmt(v.maxMana * v.manaFrac)} / ${kfmt(v.maxMana)}`}
            active
            width={282}
          />
          {party
            .filter((c) => c.id !== cls.id)
            .map((c) => {
              const cv = classVitals(c, false);
              const rank = 8 + Math.round(frac(c.id) * 22);
              return (
                <UnitFrame
                  key={c.id}
                  name={c.name}
                  subtitle={`Lv ${rank}`}
                  emblem={classEmblemFor(c.id) ?? ""}
                  level={rank}
                  role={roleFor(c.id)}
                  hpFrac={cv.hpFrac}
                  manaFrac={cv.manaFrac}
                  width={224}
                  onClick={() => {
                    setClassId(c.id);
                    setWeaponIdx(0);
                    setCastSkill(null);
                  }}
                />
              );
            })}
        </div>
      </Movable>

      {/* Target frame (top-left, right of party) */}
      <Movable id="target" anchor="tl" inset={{ x: 312, y: 132 }} label="Target Frame">
        <UnitFrame
          name={rival.name}
          subtitle="Rival"
          emblem={classEmblemFor(rival.id) ?? ""}
          level={rivalRank}
          elite={frac(rival.id + "elite") > 0.5}
          role={roleFor(rival.id)}
          hpFrac={rv.hpFrac}
          manaFrac={rv.manaFrac}
          hpText={`${kfmt(rv.maxHp * rv.hpFrac)} / ${kfmt(rv.maxHp)}`}
          manaText={`${kfmt(rv.maxMana * rv.manaFrac)} / ${kfmt(rv.maxMana)}`}
          width={268}
          onClick={() => {
            setClassId(rival.id);
            setWeaponIdx(0);
            setCastSkill(null);
          }}
        />
      </Movable>

      {/* Cast bar / focus (top-center) */}
      <Movable id="castbar" anchor="tc" inset={{ y: 48 }} label="Cast Bar">
        <div className="w-[380px]">
          <div className="mb-1 text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            {cls.name} · {activeWeapon?.name ?? "Unarmed"}
          </div>
          <CastBar skill={shownCast} castToken={castToken} />
        </div>
      </Movable>

      {/* Minimap (top-right) */}
      <Movable id="minimap" anchor="tr" inset={{ x: 12, y: 40 }} label="Minimap">
        <Minimap territory={tier?.name ? `${tier.name} Reach` : "The Ashen Reach"} />
      </Movable>

      {/* Quest tracker (top-right, under minimap) */}
      {objectives.length > 0 && (
        <Movable id="quests" anchor="tr" inset={{ x: 12, y: 250 }} label="Quest Tracker">
          <QuestTracker title={`${activeWeapon?.name ?? ""} Mastery`} objectives={objectives} />
        </Movable>
      )}

      {/* Chat / combat log (bottom-left) */}
      <Movable id="chat" anchor="bl" inset={{ x: 12, y: 104 }} label="Chat / Log">
        <ChatPanel lines={chatLines} tab={chatTab} onTab={setChatTab} />
      </Movable>

      {/* Action bar cluster (bottom-center) */}
      <Movable id="actionbar" anchor="bc" inset={{ y: 12 }} label="Action Bar">
        <div>
          <div className="mb-1.5 flex justify-center">
            <WeaponSwap
              weapons={weaponTypes}
              activeIdx={weaponIdx}
              tipFor={weaponTip}
              onPick={(i) => {
                setWeaponIdx(i);
                setCastSkill(null);
              }}
            />
          </div>
          <div className="flex items-end gap-3">
            <Globe kind="red" value={v.hpFrac} size={88} text={`${Math.round(v.hpFrac * 100)}%`} />
            <div className="flex flex-col items-stretch gap-1.5" style={{ width: 545 }}>
              <ActionBar
                slots={Array.from({ length: SKILL_SLOT_COUNT }).map((_, i) => {
                  const s = bar[i];
                  return {
                    id: s ? s.id : `empty_${i}`,
                    iconUrl: s ? grudgeAssetUrl(s.icon) : undefined,
                    hotkey: slotHotkeys[i],
                    selected: s ? s.id === (shownCast?.id ?? null) : false,
                    empty: !s,
                    tooltip: s?.name,
                    onActivate: s ? () => onCast(s) : undefined,
                  };
                })}
              />
              <XpBar value={frac(cls.id + "xp") * 0.8 + 0.1} level={PLAYER_RANK} />
            </div>
            <Globe kind="blue" value={v.manaFrac} size={88} text={`${Math.round(v.manaFrac * 100)}%`} />
            <HudMenuButtons />
          </div>
        </div>
      </Movable>

      {settingsOpen && <HudSettings onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
