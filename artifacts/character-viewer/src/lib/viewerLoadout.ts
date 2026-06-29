import type { GameContent, GearSlotId, ItemDef, WeaponContentDef } from "@workspace/game-content";
import { WEAPON_REGISTRY } from "../types/weapons";
import { animPackForWeapon } from "../types/weapons";

export interface ResolvedLoadoutSlot {
  slotId: GearSlotId;
  item: ItemDef;
  /** meshId from item or shield mesh */
  meshId?: string;
  /** mesh name that exists on the loaded model, if resolved */
  resolvedMesh?: string;
  weapon?: WeaponContentDef;
  registryId?: string;
}

export interface ResolvedViewerLoadout {
  race: string;
  slots: ResolvedLoadoutSlot[];
  /** Meshes to show on the character (armor + internal weapon/shield meshes). */
  visibleMeshes: string[];
  /** Standalone registry id for main-hand drop-in weapon, if any. */
  mainHandRegistryId: string | null;
  /** Combat anim pack from main-hand weapon. */
  animPack: string;
  armorMeshCount: number;
  resolvedArmorMeshCount: number;
  weaponSlotCount: number;
}

/** Match an authored meshId to a name present on the loaded FBX (case-insensitive). */
export function resolveMeshOnModel(meshId: string, meshNames: string[]): string | undefined {
  if (!meshId || meshNames.length === 0) return undefined;
  if (meshNames.includes(meshId)) return meshId;
  const want = meshId.toLowerCase();
  const exact = meshNames.find((n) => n.toLowerCase() === want);
  if (exact) return exact;
  const tail = meshId.split("_").slice(-2).join("_").toLowerCase();
  return meshNames.find((n) => n.toLowerCase().endsWith(tail));
}

function itemForSlot(content: GameContent, slotId: GearSlotId, itemId: string | undefined): ItemDef | undefined {
  if (!itemId) return undefined;
  return content.items.find((i) => i.id === itemId);
}

function weaponForItem(content: GameContent, item: ItemDef): WeaponContentDef | undefined {
  if (!item.weaponId) return undefined;
  return content.weapons.find((w) => w.id === item.weaponId);
}

/**
 * Canonical bridge: equipment editor loadout → viewer meshes + weapon registry.
 * Armor/off-hand use item.meshId; weapons use registryId (internal meshId or drop-in file).
 */
export function resolveViewerLoadout(
  content: GameContent,
  meshNames: string[],
  raceId: string,
): ResolvedViewerLoadout | null {
  const loadout = content.loadout;
  if (!loadout || loadout.race !== raceId) return null;

  const slots: ResolvedLoadoutSlot[] = [];
  const visibleSet = new Set<string>();
  let mainHandRegistryId: string | null = null;
  let animPack = "unarmed";
  let armorMeshCount = 0;
  let resolvedArmorMeshCount = 0;
  let weaponSlotCount = 0;

  const slotIds = Object.keys(loadout.slots) as GearSlotId[];
  for (const slotId of slotIds) {
    const itemId = loadout.slots[slotId];
    const item = itemForSlot(content, slotId, itemId);
    if (!item) continue;

    const weapon = weaponForItem(content, item);
    const entry: ResolvedLoadoutSlot = { slotId, item, weapon };

    if (item.meshId) {
      entry.meshId = item.meshId;
      armorMeshCount++;
      const resolved = resolveMeshOnModel(item.meshId, meshNames);
      if (resolved) {
        entry.resolvedMesh = resolved;
        visibleSet.add(resolved);
        resolvedArmorMeshCount++;
      }
    }

    if (weapon?.registryId) {
      entry.registryId = weapon.registryId;
      weaponSlotCount++;
      const reg = WEAPON_REGISTRY.find((w) => w.id === weapon.registryId);
      if (slotId === "mainHand") {
        if (reg?.meshId) {
          const resolved = resolveMeshOnModel(reg.meshId, meshNames);
          if (resolved) visibleSet.add(resolved);
          mainHandRegistryId = weapon.registryId;
        } else if (reg?.file) {
          mainHandRegistryId = weapon.registryId;
        }
        animPack = weapon.animPack || (reg ? animPackForWeapon(reg) : animPack);
      } else if (slotId === "offHand" && reg?.meshId && !item.meshId) {
        const resolved = resolveMeshOnModel(reg.meshId, meshNames);
        if (resolved) visibleSet.add(resolved);
      }
    }

    slots.push(entry);
  }

  return {
    race: loadout.race,
    slots,
    visibleMeshes: [...visibleSet],
    mainHandRegistryId,
    animPack,
    armorMeshCount,
    resolvedArmorMeshCount,
    weaponSlotCount,
  };
}