import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Hand, Settings, Shield, Wind, Wand2 } from "lucide-react";
import { Globe } from "@/components/kit";
import { PREFABS, prefabsByFaction, type ClassId } from "@workspace/game-content";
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
  frac,
  type ChatTab,
  type Objective,
  type ChatLine,
} from "@/components/hud";
import { CombatHotbar } from "@/components/actionbar/CombatHotbar";
import {
  combatHotbarTheme,
  padSlots,
  WEAPON_SLOT_COUNT,
} from "@/components/actionbar/combatHotbarLayout";
import { useSkillHotkeyLabels } from "@/lib/actionBar";
import { quickConsumableSlots } from "@/lib/combatConsumables";
import { worldSkillIcon } from "@/lib/itemIcons";
import { Movable } from "@/components/hud/Movable";
import { UnitFrame } from "@/components/hud/UnitFrame";
import { PartyUnitFrame } from "@/components/hud/PartyUnitFrame";
import { HudSettings } from "@/components/hud/HudSettings";
import { useHudStore, DEFAULT_THEME } from "@/state/hudStore";
import { useCombatHotbarHotkeys } from "@/hooks/useCombatHotbarHotkeys";
import {
  CLASS_SLOT_COUNT,
  CLASS_SLOT_LABELS,
  classSkillToWorldSkill,
  listUnlockedClassSkills,
} from "@/pages/world/worldClassSkills";
import { prefabEmblem } from "@/lib/emblems";
import { AccountBadge } from "@/components/AccountBadge";
import {
  COMBAT_TICK_MS,
  prefabFrameMeta,
  prefabById,
  useCombatStore,
} from "@/state/combatStore";
import { usePanelStore } from "@/state/panelStore";
import { MainPanelOverlay } from "@/components/panel/MainPanelOverlay";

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
  const storedPrefabId = usePanelStore((s) => s.activePrefabId);
  const [activePrefabId, setActivePrefabId] = useState(
    storedPrefabId ?? PREFABS[0]?.id ?? "",
  );

  useEffect(() => {
    if (storedPrefabId) setActivePrefabId(storedPrefabId);
  }, [storedPrefabId]);
  const [weaponIdx, setWeaponIdx] = useState(0);
  const [castSkill, setCastSkill] = useState<FlatWeaponSkill | null>(null);
  const [castToken, setCastToken] = useState(0);
  const [chatTab, setChatTab] = useState<ChatTab>("Combat");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const initBattle = useCombatStore((s) => s.initBattle);
  const combatTick = useCombatStore((s) => s.tick);
  const castCombatSkill = useCombatStore((s) => s.castSkill);
  const combatEntities = useCombatStore((s) => s.entities);
  const combatActiveId = useCombatStore((s) => s.activeId);
  const combatTargetId = useCombatStore((s) => s.targetId);
  const combatLog = useCombatStore((s) => s.log);
  const tickCount = useCombatStore((s) => s.tickCount);
  const setCombatActive = useCombatStore((s) => s.setActive);
  const setCombatTarget = useCombatStore((s) => s.setTarget);

  const theme = useHudStore((s) => s.theme);
  const cameraMode = useHudStore((s) => s.cameraMode);
  const combatMode = useHudStore((s) => s.combatMode);
  const editMode = useHudStore((s) => s.editMode);
  const hotbarTheme = combatHotbarTheme(combatMode);

  useEffect(() => {
    initBattle(
      activePrefabId,
      PREFABS.find((p) => p.id !== activePrefabId)?.id ?? PREFABS[1]?.id,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- battle seeds once on mount
  }, [initBattle]);

  useEffect(() => {
    setCombatActive(activePrefabId);
  }, [activePrefabId, setCombatActive]);

  useEffect(() => {
    const id = window.setInterval(() => combatTick(), COMBAT_TICK_MS);
    return () => window.clearInterval(id);
  }, [combatTick]);

  // Action-bar hotkey labels come from the ONE shared keybind source, scoped to
  // the active camera mode (slot_1..slot_6). Must run before early returns.
  const slotHotkeys = useSkillHotkeyLabels(cameraMode);

  const classes = classList(classesQ.data);
  const activePrefab = prefabById(activePrefabId) ?? PREFABS[0];
  const cls = classes.find((c) => c.id === activePrefab.classId) ?? classes[0];
  const factionGroups = useMemo(() => prefabsByFaction(), []);

  const weaponTypes = useMemo(() => allWeaponTypes(skillsQ.data), [skillsQ.data]);
  const activeWeapon = weaponTypes[Math.min(weaponIdx, Math.max(0, weaponTypes.length - 1))];
  const bar = weaponSkillGrid(activeWeapon, WEAPON_SLOT_COUNT);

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

  const partyLines: ChatLine[] = useMemo(
    () =>
      PREFABS.map((p) => {
        const ent = combatEntities[p.id];
        const meta = prefabFrameMeta(p);
        const hp = ent ? `${Math.round(ent.hp)}/${ent.maxHp}` : "—";
        return {
          tag: "Party",
          color: meta.ringColor,
          text: `${p.name} (${p.title}) · Lv ${meta.level} · ${hp} HP`,
        };
      }),
    [combatEntities],
  );

  const chatLines: ChatLine[] =
    chatTab === "Combat" ? combatLog : chatTab === "Party" ? partyLines : combatLog.slice(0, 5);

  const onCast = (s: FlatWeaponSkill) => {
    setCastSkill(s);
    setCastToken((t) => t + 1);
    castCombatSkill(
      { name: s.name, damage: s.damage, damageType: s.damageType },
      combatActiveId,
      combatTargetId,
    );
  };

  const selectPrefab = (id: string, asTarget = false) => {
    if (asTarget) {
      setCombatTarget(id);
      return;
    }
    setActivePrefabId(id);
    setCombatActive(id);
    setWeaponIdx(0);
    setCastSkill(null);
  };

  const classSkillDefs = useMemo(
    () =>
      listUnlockedClassSkills(
        activePrefab.classId as ClassId,
        PLAYER_RANK,
        {},
        true,
      ).slice(0, CLASS_SLOT_COUNT),
    [activePrefab.classId],
  );

  const classBarSlots = useMemo(
    () =>
      padSlots(
        classSkillDefs.map((sk, i) => {
          const ws = classSkillToWorldSkill(sk, activePrefab.classId as ClassId);
          return {
            id: sk.id,
            Icon: ws
              ? worldSkillIcon(ws.id, ws.label, ws.icon, ws.iconPath, ws.animKey)
              : Wand2,
            hotkey: CLASS_SLOT_LABELS[i],
            tooltip: sk.label,
            onActivate: () => {},
          };
        }),
        CLASS_SLOT_COUNT,
        "class",
      ),
    [classSkillDefs, activePrefab.classId],
  );

  // Live hotkeys: HYDRA combat hotbar (1–5 weapon, 6–7 consumable, ⇧1–8 class/utility).
  useCombatHotbarHotkeys(
    {
      onWeapon: (i) => {
        const s = bar[i];
        if (s) onCast(s);
      },
    },
    !settingsOpen,
  );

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

  const activeEnt = combatEntities[combatActiveId];
  const targetEnt = combatEntities[combatTargetId];
  const targetPrefab = prefabById(combatTargetId) ?? PREFABS[1] ?? activePrefab;
  const activeMeta = prefabFrameMeta(activePrefab);
  const targetMeta = prefabFrameMeta(targetPrefab);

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
      <div className="absolute right-[7.5rem] top-3 z-50 flex items-center gap-2">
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

      {/* Active hero (main plate) */}
      <Movable id="unitframes" anchor="tl" inset={{ x: 12, y: 44 }} label="Unit Frames">
        <UnitFrame
          name={activePrefab.name}
          subtitle={activeMeta.subtitle}
          emblem={prefabEmblem(activePrefab)}
          ringColor={activeMeta.ringColor}
          level={activeMeta.level}
          role={roleFor(activePrefab.classId)}
          hpFrac={activeEnt ? activeEnt.hp / activeEnt.maxHp : 1}
          manaFrac={activeEnt ? activeEnt.mana / activeEnt.maxMana : 0.78}
          hpText={
            activeEnt
              ? `${kfmt(activeEnt.hp)} / ${kfmt(activeEnt.maxHp)}`
              : undefined
          }
          manaText={
            activeEnt
              ? `${kfmt(activeEnt.mana)} / ${kfmt(activeEnt.maxMana)}`
              : undefined
          }
          active
          width={282}
        />
      </Movable>

      {/* Target frame */}
      <Movable id="target" anchor="tl" inset={{ x: 312, y: 44 }} label="Target Frame">
        <UnitFrame
          name={targetPrefab.name}
          subtitle="Target"
          emblem={prefabEmblem(targetPrefab)}
          ringColor={targetMeta.ringColor}
          level={targetMeta.level}
          elite={targetPrefab.stars >= 4}
          role={roleFor(targetPrefab.classId)}
          hpFrac={targetEnt ? targetEnt.hp / targetEnt.maxHp : 0.65}
          manaFrac={targetEnt ? targetEnt.mana / targetEnt.maxMana : 0.5}
          hpText={
            targetEnt
              ? `${kfmt(targetEnt.hp)} / ${kfmt(targetEnt.maxHp)}`
              : undefined
          }
          manaText={
            targetEnt
              ? `${kfmt(targetEnt.mana)} / ${kfmt(targetEnt.maxMana)}`
              : undefined
          }
          width={268}
          onClick={() => setCombatTarget(targetPrefab.id)}
        />
      </Movable>

      {/* Full roster — every prefab hero gets a party frame */}
      <Movable id="roster-frames" anchor="tl" inset={{ x: 12, y: 148 }} label="Roster Frames">
        <div
          className="kit-scroll max-h-[calc(100vh-200px)] space-y-2 overflow-y-auto pr-1"
          style={{ width: 268 }}
        >
          {factionGroups.map(({ faction, prefabs }) => (
            <div key={faction.id}>
              <div
                className="mb-1 px-1 text-[9px] font-bold uppercase tracking-[0.25em]"
                style={{ color: faction.color }}
              >
                {faction.name}
              </div>
              <div className="space-y-0.5">
                {prefabs.map((p) => {
                  const ent = combatEntities[p.id];
                  const meta = prefabFrameMeta(p);
                  const dotTicks = ent?.dots.reduce((n, d) => n + d.ticksRemaining, 0) ?? 0;
                  return (
                    <PartyUnitFrame
                      key={p.id}
                      name={p.name}
                      emblem={prefabEmblem(p)}
                      ringColor={meta.ringColor}
                      level={meta.level}
                      role={roleFor(p.classId)}
                      hpFrac={ent ? ent.hp / ent.maxHp : 0.7}
                      manaFrac={ent ? ent.mana / ent.maxMana : 0.5}
                      active={p.id === combatActiveId}
                      dead={ent?.dead}
                      dotTicks={dotTicks}
                      width={256}
                      onClick={() => selectPrefab(p.id)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Movable>

      {/* Cast bar / focus (top-center) */}
      <Movable id="castbar" anchor="tc" inset={{ y: 48 }} label="Cast Bar">
        <div className="w-[380px]">
          <div className="mb-1 text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            {activePrefab.name} · {activeWeapon?.name ?? "Unarmed"} · Tick {tickCount}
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
        <ChatPanel lines={chatLines} tab={chatTab} onTab={setChatTab} tickCount={tickCount} />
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
            <Globe
              kind="red"
              value={activeEnt ? activeEnt.hp / activeEnt.maxHp : 1}
              size={88}
              text={`${Math.round((activeEnt ? activeEnt.hp / activeEnt.maxHp : 1) * 100)}%`}
            />
            <div className="flex flex-col items-stretch gap-1.5">
              <CombatHotbar
                theme={hotbarTheme}
                weaponSlots={bar.map((s, i) => ({
                  id: s ? s.id : `weapon_${i}`,
                  iconUrl: s ? grudgeAssetUrl(s.icon) : undefined,
                  hotkey: slotHotkeys[i],
                  selected: s ? s.id === (shownCast?.id ?? null) : false,
                  empty: !s,
                  tooltip: s?.name,
                  onActivate: s ? () => onCast(s) : undefined,
                }))}
                consumableSlots={quickConsumableSlots([])}
                classSlots={classBarSlots}
                utilitySlots={[
                  {
                    id: "util_dodge",
                    Icon: Wind,
                    hotkey: "⇧6",
                    tooltip: "Dodge (⇧6)",
                  },
                  {
                    id: "util_block",
                    Icon: Shield,
                    hotkey: "⇧7",
                    tooltip: "Block (⇧7)",
                  },
                  {
                    id: "util_panel",
                    Icon: Hand,
                    hotkey: "⇧8",
                    tooltip: "Main Panel (⇧8)",
                  },
                ]}
              />
              <XpBar value={frac(cls.id + "xp") * 0.8 + 0.1} level={PLAYER_RANK} />
            </div>
            <Globe
              kind="blue"
              value={activeEnt ? activeEnt.mana / activeEnt.maxMana : 0.78}
              size={88}
              text={`${Math.round((activeEnt ? activeEnt.mana / activeEnt.maxMana : 0.78) * 100)}%`}
            />
            <HudMenuButtons />
          </div>
        </div>
      </Movable>

      {settingsOpen && <HudSettings onClose={() => setSettingsOpen(false)} />}
      <MainPanelOverlay />
    </div>
  );
}
