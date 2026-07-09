import { useCallback, useEffect, useMemo, useState } from "react";
import { Hand, Shield, Wind, Wand2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { CombatHotbar } from "@/components/actionbar/CombatHotbar";
import { HarvestHotbar } from "@/components/actionbar/HarvestHotbar";
import { HarvestToolRadialPicker } from "@/components/radial/HarvestToolRadialPicker";
import { RadialMenuOverlay } from "@/components/radial/RadialMenuOverlay";
import { combatHotbarTheme, WEAPON_SLOT_COUNT } from "@/components/actionbar/combatHotbarLayout";
import { RtsCommandPanel } from "@/components/rts/RtsCommandPanel";
import { bagConsumables, quickConsumableSlots } from "@/lib/combatConsumables";
import type { InvItem } from "@/lib/inventory";
import { HudInteractionHints } from "@/components/play/HudInteractionHints";
import { CONSUMABLE_SLOT_COUNT } from "@/components/actionbar/combatHotbarLayout";
import { defaultHarvestHotbarSlots } from "@/lib/harvestHotbarSlots";
import { ALLY_INSTRUCTIONS, ALLY_BOOK, HARVEST_LOADOUT } from "@/lib/harvestLoadout";
import { allyInstructionIcon } from "@/lib/itemIcons";
import type { RadialMenuItem } from "@/lib/radialMenu";
import { grudgeAssetUrl } from "@/lib/grudge-api";
import { worldSkillIcon } from "@/lib/itemIcons";
import type { PlayHudMode } from "@/lib/playHudMode";
import type { ActionBarSlot } from "@/components/actionbar/ActionBar";
import type { WorldSkill } from "@/pages/world/worldSkills";
import { CLASS_SLOT_COUNT, padSlots } from "@/components/actionbar/combatHotbarLayout";
import { CLASS_SLOT_LABELS } from "@/pages/world/worldClassSkills";
import { useHarvestHotbarHotkeys } from "@/hooks/useHarvestHotbarHotkeys";

export interface PlayHudClusterProps {
  mode: PlayHudMode;
  combatMode: boolean;
  showClassBar: boolean;
  devUnlockAllTools: boolean;
  ownedToolIds: string[];
  activeHarvestToolId: string;
  onActiveHarvestTool: (id: string) => void;
  weaponSlots: ActionBarSlot[];
  classSkills: (WorldSkill | null)[];
  classCooldownFrac: (i: number) => number | undefined;
  castClassSlot: (i: number) => void;
  consumableBag: Parameters<typeof quickConsumableSlots>[0];
  onConsumablePanel: () => void;
  onDodge: () => void;
  onBlock: () => void;
  onPanel: () => void;
}

export function PlayHudCluster({
  mode,
  combatMode,
  showClassBar,
  devUnlockAllTools,
  ownedToolIds,
  activeHarvestToolId,
  onActiveHarvestTool,
  weaponSlots,
  classSkills,
  classCooldownFrac,
  castClassSlot,
  consumableBag,
  onConsumablePanel,
  onDodge,
  onBlock,
  onPanel,
}: PlayHudClusterProps) {
  const [harvestActive, setHarvestActive] = useState(0);
  const [consumableAssignments, setConsumableAssignments] = useState<(InvItem | null)[]>(
    () => Array.from({ length: CONSUMABLE_SLOT_COUNT }, () => null),
  );

  useEffect(() => {
    const defaults = bagConsumables(consumableBag).slice(0, CONSUMABLE_SLOT_COUNT);
    setConsumableAssignments((prev) =>
      prev.map((slot, i) => slot ?? defaults[i] ?? null),
    );
  }, [consumableBag]);

  const lockedToolIds = useMemo(() => {
    if (devUnlockAllTools) return new Set<string>();
    const owned = new Set(ownedToolIds);
    return new Set(HARVEST_LOADOUT.map((t) => t.id).filter((id) => !owned.has(id)));
  }, [devUnlockAllTools, ownedToolIds]);

  const allyRadialItems = useMemo(
    () =>
      ALLY_INSTRUCTIONS.map((cmd) => ({
        id: cmd.id,
        label: cmd.label,
        Icon: allyInstructionIcon(cmd.id),
        tooltip: cmd.description,
      })),
    [],
  );

  const onAllyCommand = useCallback((commandId: string) => {
    const cmd = ALLY_INSTRUCTIONS.find((c) => c.id === commandId);
    toast({
      title: cmd?.label ?? "Ally command",
      description: cmd?.description ?? "Command queued for allies.",
    });
  }, []);

  const onConsumableAssign = useCallback((item: InvItem, slotIndex: number) => {
    setConsumableAssignments((prev) => {
      const next = [...prev];
      next[slotIndex] = item;
      return next;
    });
    toast({
      title: item.name,
      description: `Equipped to consumable slot ${slotIndex + 6}.`,
    });
  }, []);

  const harvestSlots = useMemo(() => {
    const isAllyBook = activeHarvestToolId === ALLY_BOOK.id;
    const base = defaultHarvestHotbarSlots((i, actionId) => {
      setHarvestActive(i);
      if (actionId === "harvest_use") {
        // Swing active tool at target — gameplay wiring lands with node raycast.
      }
    });
    if (!isAllyBook) return base;
    return base.map((slot, i) =>
      i === 0
        ? {
            ...slot,
            radialItems: allyRadialItems,
            radialTitle: "Ally Commands",
            onRadialSelect: (_idx: number, item: RadialMenuItem) => onAllyCommand(item.id),
          }
        : slot,
    );
  }, [activeHarvestToolId, allyRadialItems, onAllyCommand]);

  useHarvestHotbarHotkeys((i) => {
    setHarvestActive(i);
    harvestSlots[i]?.onActivate?.();
  }, mode === "harvest");

  if (mode === "rts") {
    return <RtsCommandPanel />;
  }

  if (mode === "harvest") {
    return (
      <>
        <RadialMenuOverlay />
        <HudInteractionHints
          mode={mode}
          allyBookActive={activeHarvestToolId === ALLY_BOOK.id}
        />
        <div className="flex flex-col items-center gap-2">
          <HarvestToolRadialPicker
            tools={HARVEST_LOADOUT}
            activeId={activeHarvestToolId}
            lockedIds={lockedToolIds}
            onPick={(id) => {
              if (lockedToolIds.has(id)) return;
              onActiveHarvestTool(id);
              const tool = HARVEST_LOADOUT.find((t) => t.id === id);
              if (tool) {
                toast({ title: tool.label, description: "Harvest tool equipped." });
              }
            }}
          />
          <HarvestHotbar
            theme="fantasy"
            slots={harvestSlots.map((s, i) => ({
              ...s,
              selected: harvestActive === i,
            }))}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <RadialMenuOverlay />
      <HudInteractionHints mode={mode} />
      <CombatHotbar
      theme={combatHotbarTheme(combatMode)}
      weaponSlots={weaponSlots.slice(0, WEAPON_SLOT_COUNT)}
      consumableSlots={quickConsumableSlots(consumableBag, {
        assignments: consumableAssignments,
        onUse: onConsumablePanel,
        onAssign: onConsumableAssign,
      })}
      classSlots={padSlots(
        showClassBar
          ? classSkills.map((sk, i) => {
              const cost = sk?.cost;
              const costN = cost?.mana ?? cost?.stamina ?? 0;
              return {
                id: `class_${i}`,
                iconUrl: sk?.iconPath ? grudgeAssetUrl(sk.iconPath) : undefined,
                Icon: sk
                  ? worldSkillIcon(sk.id, sk.label, sk.icon, sk.iconPath, sk.animKey)
                  : Wand2,
                hotkey: CLASS_SLOT_LABELS[i],
                cooldown: classCooldownFrac(i),
                cost: costN > 0 ? { value: costN, kind: cost?.mana ? "mana" : "stamina" } : null,
                empty: !sk,
                tooltip: sk
                  ? `${sk.label} — ${sk.damage} ${sk.damageType}`
                  : `Class slot ${CLASS_SLOT_LABELS[i]}`,
                onActivate: () => castClassSlot(i),
              };
            })
          : [],
        CLASS_SLOT_COUNT,
        "class",
      )}
      utilitySlots={[
        {
          id: "util_dodge",
          Icon: Wind,
          hotkey: "⇧6",
          tooltip: "Dodge (⇧6)",
          onActivate: onDodge,
        },
        {
          id: "util_block",
          Icon: Shield,
          hotkey: "⇧7",
          tooltip: "Block / Aim (⇧7)",
          onActivate: onBlock,
        },
        {
          id: "util_panel",
          Icon: Hand,
          hotkey: "⇧8",
          tooltip: "Main Panel (⇧8)",
          onActivate: onPanel,
        },
      ]}
    />
    </>
  );
}