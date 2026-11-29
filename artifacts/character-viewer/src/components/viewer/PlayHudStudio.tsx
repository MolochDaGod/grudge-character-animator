import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PLAY_HUD_MODE_LABELS,
  stanceToPlayHud,
  type PlayHudMode,
} from "@workspace/game-content";
import {
  Axe,
  Fish,
  Hammer,
  Hand,
  Leaf,
  Pickaxe,
  Scissors,
  Shovel,
  Droplets,
  Shield,
  Wind,
  LayoutPanelLeft,
} from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { useEquippedWeaponSkills, weaponSkillIconUrl } from "../../hooks/useWeaponSkillHotkeys";
import { fireWeaponSkill } from "../../hooks/useWeaponSkillActions";
import {
  grudgeAssetUrl,
  fetchWeaponSkillsDoc,
  fetchClassesDoc,
  fetchItemsDoc,
  feedIconBySkillId,
  classAbilityIcon,
  studioConsumablePicks,
} from "../../lib/objectStore";
import {
  HARVEST_HUD_STRIP,
  HARVEST_QUICK_ACTIONS,
  harvestToolById,
  BARE_HAND_TOOL,
} from "../../types/harvestTools";
import { harvestToolIcon } from "../selector/selectorIcons";
import { useSkillBindings } from "../../hooks/useSkillBindings";
import { fireBoundSkill } from "../../hooks/useSkillHotkeys";
import { fireHarvestAction } from "../../hooks/useHarvestActions";
import { usePlayHudStudioHotkeys } from "../../hooks/usePlayHudStudioHotkeys";
import { resolveViewerClassSlots } from "../../lib/playHudStudioSlots";
import "../../styles/playHudStudio.css";

const HARVEST_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;
/** Class skills: F, R, ⇧1–⇧4 (fly remapped). Labels from CLASS_SKILL_KEY_MAP. */
const CLASS_KEY_LABELS = ["F", "R", "⇧1", "⇧2", "⇧3", "⇧4"] as const;
const UTILITY_SHIFT_KEYS = ["⇧6", "⇧7", "⇧8"] as const;

const HARVEST_QUICK_ICONS = {
  use: Hand,
  chop: Axe,
  mine: Pickaxe,
  gather: Leaf,
  plant: Shovel,
  water: Droplets,
  skin: Scissors,
  fish: Fish,
  craft: Hammer,
} as const;

const DEMO_ENTITIES = [
  { id: "bld_workbench", label: "Workbench", kind: "Bld" },
  { id: "node_ore", label: "Iron Vein", kind: "Node" },
  { id: "ally_ranger", label: "Ranger", kind: "Unit" },
  { id: "ally_wood", label: "Woodcutter", kind: "Unit" },
] as const;

const RTS_ORDERS = ["Move", "Defend", "Follow", "Harvest", "Craft", "Refine"] as const;

const UTILITY_ACTIONS = [
  { id: "dodge", label: "Dodge", Icon: Wind },
  { id: "block", label: "Block", Icon: Shield },
  { id: "panel", label: "Panel", Icon: LayoutPanelLeft },
] as const;

/**
 * Unified play HUD for /viewer — Q cycles combat / harvest / build (RTS).
 * Weapon, class, and consumable icons resolve from Grudge Studio ObjectStore feeds.
 */
export function PlayHudStudio() {
  const stanceMode = useCharacterStore((s) => s.stanceMode);
  const activeHarvestTool = useCharacterStore((s) => s.activeHarvestTool);
  const setHarvestTool = useCharacterStore((s) => s.setHarvestTool);
  const harvestActionIndex = useCharacterStore((s) => s.harvestActionIndex);
  const harvestAuto = useCharacterStore((s) => s.harvestAuto);
  const toggleHarvestAuto = useCharacterStore((s) => s.toggleHarvestAuto);
  const classId = useGrudgeStore((s) => s.classId);
  const byClass = useSkillBindings((s) => s.byClass);

  const playMode: PlayHudMode = stanceToPlayHud(stanceMode);
  const weaponSkills = useEquippedWeaponSkills();

  const weaponFeedQ = useQuery({
    queryKey: ["viewer-weapon-skills"],
    queryFn: () => fetchWeaponSkillsDoc(),
    staleTime: 86_400_000,
  });
  const classesFeedQ = useQuery({
    queryKey: ["viewer-classes"],
    queryFn: () => fetchClassesDoc(),
    staleTime: 86_400_000,
  });
  const itemsFeedQ = useQuery({
    queryKey: ["viewer-items"],
    queryFn: () => fetchItemsDoc(),
    staleTime: 86_400_000,
  });

  const feedIcons = useMemo(
    () => feedIconBySkillId(weaponFeedQ.data),
    [weaponFeedQ.data],
  );
  const consumables = useMemo(
    () => studioConsumablePicks(itemsFeedQ.data),
    [itemsFeedQ.data],
  );
  const classSlots = useMemo(
    () => resolveViewerClassSlots(classId, byClass),
    [classId, byClass],
  );

  const [rtsSel, setRtsSel] = useState<string[]>([]);
  const [rtsLog, setRtsLog] = useState<string[]>(["RTS — select entities, then issue an order."]);
  const [utilLog, setUtilLog] = useState<string | null>(null);
  const [consumableLog, setConsumableLog] = useState<string | null>(null);

  usePlayHudStudioHotkeys({
    onHarvestSlot: (i) => fireHarvestAction(i),
    onConsumable: (i) => {
      const item = consumables[i];
      setConsumableLog(item ? `Used ${item.name}` : `Consumable slot ${i + 6} empty`);
    },
    onUtility: (i) => {
      const act = UTILITY_ACTIONS[i];
      if (act) setUtilLog(`${act.label} (⇧${i + 6})`);
    },
  });

  const activeToolId = activeHarvestTool ?? BARE_HAND_TOOL.id;
  const feedsLoading = weaponFeedQ.isLoading || classesFeedQ.isLoading || itemsFeedQ.isLoading;

  if (playMode === "rts") {
    return (
      <div className="play-hud-studio play-hud-studio--rts" data-testid="play-hud-studio">
        <div className="phs-mode-tag">{PLAY_HUD_MODE_LABELS.rts} · Q cycle</div>
        <div className="phs-rts-chips">
          {DEMO_ENTITIES.map((ent) => (
            <button
              key={ent.id}
              type="button"
              className={"phs-rts-chip " + (rtsSel.includes(ent.id) ? "phs-rts-chip--on " : "")}
              onClick={() => setRtsSel([ent.id])}
            >
              <span className="phs-rts-kind">{ent.kind}</span>
              <span>{ent.label}</span>
            </button>
          ))}
        </div>
        <div className="phs-rts-orders">
          {RTS_ORDERS.map((order) => (
            <button
              key={order}
              type="button"
              className="phs-rts-order"
              onClick={() =>
                setRtsLog((l) => [
                  ...l.slice(-3),
                  `${order} → ${rtsSel[0] ?? "none"}`,
                ])
              }
            >
              {order}
            </button>
          ))}
        </div>
        <div className="phs-rts-log">{rtsLog.slice(-2).map((line, i) => <div key={i}>{line}</div>)}</div>
      </div>
    );
  }

  if (playMode === "harvest") {
    const action = HARVEST_QUICK_ACTIONS[harvestActionIndex];
    return (
      <div className="play-hud-studio play-hud-studio--harvest" data-testid="play-hud-studio">
        <div className="phs-mode-tag">{PLAY_HUD_MODE_LABELS.harvest} · Q cycle</div>
        <div className="phs-tool-strip">
          {HARVEST_HUD_STRIP.map((id) => {
            const tool = harvestToolById(id);
            const Icon = harvestToolIcon(id);
            const on = id === activeToolId;
            return (
              <button
                key={id}
                type="button"
                className={"phs-tool-btn " + (on ? "phs-tool-btn--on " : "")}
                onClick={() => setHarvestTool(id === BARE_HAND_TOOL.id ? null : id)}
                title={tool.label}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            className={"phs-tool-btn " + (harvestAuto ? "phs-tool-btn--on " : "")}
            onClick={() => toggleHarvestAuto()}
            title="Loop gather swing"
          >
            <Hammer className="h-3.5 w-3.5" />
            <span>Auto</span>
          </button>
        </div>
        <div className="phs-harvest-row">
          {HARVEST_QUICK_ACTIONS.map((q, i) => {
            const Icon = HARVEST_QUICK_ICONS[q.id as keyof typeof HARVEST_QUICK_ICONS] ?? Hand;
            return (
              <button
                key={q.id}
                type="button"
                className={"phs-slot " + (harvestActionIndex === i ? "phs-slot--on " : "")}
                onClick={() => fireHarvestAction(i)}
                title={q.label}
              >
                <Icon className="h-5 w-5 text-amber-300" />
                <span className="phs-slot-key">{HARVEST_KEYS[i]}</span>
              </button>
            );
          })}
        </div>
        <div className="phs-tool-active">
          Equipped: {harvestToolById(activeToolId).label}
          {action ? ` · ${action.label}` : ""}
          {harvestAuto ? " · Auto" : ""}
        </div>
      </div>
    );
  }

  return (
    <div className="play-hud-studio play-hud-studio--combat" data-testid="play-hud-studio">
      <div className="phs-mode-tag">
        {PLAY_HUD_MODE_LABELS.combat} · Q cycle · F/R/⇧1–4 class · no fly
      </div>
      <div className="phs-combat-top">
        <span className="phs-row-label">Class</span>
        {CLASS_KEY_LABELS.map((key, i) => {
          const slot = classSlots[i];
          if (!slot) {
            return (
              <div key={key} className="phs-slot phs-slot--empty">
                <span className="phs-slot-key">{key}</span>
              </div>
            );
          }
          const feedIcon = classId
            ? classAbilityIcon(classesFeedQ.data, classId, slot.skill.id, slot.skill.n)
            : undefined;
          const iconUrl = feedIcon
            ? grudgeAssetUrl(feedIcon)
            : slot.skill.icon || null;
          return (
            <button
              key={key}
              type="button"
              className="phs-slot"
              onClick={() => fireBoundSkill(slot.name)}
              title={`${slot.name} — ${key}`}
            >
              {iconUrl ? (
                <img src={iconUrl} alt="" className="phs-slot-img" />
              ) : (
                <span className="text-sm">{slot.skill.i}</span>
              )}
              <span className="phs-slot-key">{key}</span>
            </button>
          );
        })}
        {UTILITY_SHIFT_KEYS.map((key, i) => {
          const act = UTILITY_ACTIONS[i];
          return (
            <button
              key={key}
              type="button"
              className="phs-slot phs-slot--util"
              onClick={() => setUtilLog(`${act.label} (${key})`)}
              title={act.label}
            >
              <act.Icon className="h-5 w-5 text-sky-300" />
              <span className="phs-slot-key">{key}</span>
            </button>
          );
        })}
      </div>
      <div className="phs-combat-bottom">
        <span className="phs-row-label">Weapon</span>
        {Array.from({ length: 6 }, (_, i) => {
          const skill = weaponSkills[i];
          if (!skill) {
            return (
              <div key={`wempty-${i}`} className="phs-slot phs-slot--empty">
                <span className="phs-slot-key">{i + 1}</span>
              </div>
            );
          }
          const iconUrl = weaponSkillIconUrl(skill, feedIcons.get(skill.id));
          return (
            <button
              key={skill.id}
              type="button"
              className="phs-slot"
              onClick={() => fireWeaponSkill(skill)}
              title={`${skill.label} — ${skill.damage} ${skill.damageType}`}
            >
              {iconUrl ? (
                <img src={iconUrl} alt="" className="phs-slot-img" />
              ) : (
                <span className="text-sm text-cyan-200">WS</span>
              )}
              <span className="phs-slot-key">{i + 1}</span>
            </button>
          );
        })}
        {[6, 7].map((i) => {
          const item = consumables[i - 6];
          const hotkey = String(i + 1);
          if (!item) {
            return (
              <div key={i} className="phs-slot phs-slot--empty">
                <span className="phs-slot-key">{hotkey}</span>
              </div>
            );
          }
          return (
            <button
              key={item.uuid}
              type="button"
              className="phs-slot"
              onClick={() => setConsumableLog(`Used ${item.name}`)}
              title={item.name}
            >
              <img
                src={grudgeAssetUrl(item.iconUrl)}
                alt=""
                className="phs-slot-img"
              />
              <span className="phs-slot-key">{hotkey}</span>
            </button>
          );
        })}
      </div>
      {(feedsLoading || utilLog || consumableLog) && (
        <div className="phs-feed-hint">
          {feedsLoading
            ? "Loading ObjectStore feeds…"
            : utilLog ?? consumableLog}
        </div>
      )}
    </div>
  );
}