/**
 * Grudge6 EquipmentManager — Unity Toon_RTS / character-select parity.
 *
 * Equipment = child-mesh visibility on one race kit (never whole-model swap).
 * Ported from fleet grudge6Equipment.ts + character-select EquipmentManager.js.
 *
 * Exclusive groups:
 *   armor     — body | arms | legs | head | shoulders | hat
 *   weapon_r  — axe | hammer | sword | dagger | pick | spear
 *   weapon_l  — bow | staff
 *   shield    — one
 *   utility   — bag | wood | quiver (can co-exist)
 */
import * as THREE from "three";

export type EquipGroup = "armor" | "weapon_r" | "weapon_l" | "shield" | "utility";

export interface SlotDef {
  slot: string;
  re: RegExp;
  group: EquipGroup;
  noVariant?: boolean;
}

/** Match stripped names (race prefix already removed). */
export const SLOT_DEFS: SlotDef[] = [
  { slot: "body", re: /^(?:Units_)?Body_([A-Z])$/i, group: "armor" },
  { slot: "arms", re: /^(?:Units_)?Arms_([A-Z])$/i, group: "armor" },
  { slot: "legs", re: /^(?:Units_)?Legs_([A-Z])$/i, group: "armor" },
  { slot: "head", re: /^(?:Units_)?head_([A-Z])$/i, group: "armor" },
  { slot: "hat", re: /^(?:Units_)?(?:hat|tricorn|pirate_hat|headwear)_([A-Z])$/i, group: "armor" },
  { slot: "shoulders", re: /^(?:Units_)?shoulderpads_([A-Z])$/i, group: "armor" },
  { slot: "cape", re: /^(?:Units_|Xtra_)?(?:cape|cloak)_([A-Z])$/i, group: "armor" },
  { slot: "axe", re: /^(?:Units_|weapon_)axe_([A-Z])$/i, group: "weapon_r" },
  { slot: "hammer", re: /^(?:Units_|weapon_)hammer_([A-Z])$/i, group: "weapon_r" },
  { slot: "sword", re: /^(?:Units_|weapon_)[Ss]word_([A-Z])$/i, group: "weapon_r" },
  { slot: "dagger", re: /^(?:Units_|weapon_)[Dd]agger(?:_([A-Z]))?$/i, group: "weapon_r" },
  { slot: "pick", re: /^(?:Units_|weapon_)pick$/i, group: "weapon_r", noVariant: true },
  { slot: "spear", re: /^(?:Units_|weapon_)[Ss]pear$/i, group: "weapon_r", noVariant: true },
  { slot: "bow", re: /^(?:Units_|weapon_)[Bb]ow$/i, group: "weapon_l", noVariant: true },
  { slot: "staff", re: /^(?:Units_|weapon_)staff_([A-Z])$/i, group: "weapon_l" },
  { slot: "shield", re: /^(?:Units_)?[Ss]hield_([A-Z])$/i, group: "shield" },
  { slot: "bag", re: /^(?:Xtra_|Units_)bag$/i, group: "utility", noVariant: true },
  { slot: "wood", re: /^(?:Xtra_|Units_)wood$/i, group: "utility", noVariant: true },
  { slot: "quiver", re: /^(?:Xtra_|Units_)quiver$/i, group: "utility", noVariant: true },
];

export const WEAPON_SLOTS = new Set([
  "axe", "hammer", "sword", "dagger", "pick", "spear", "bow", "staff", "shield",
]);

export const RACE_PREFIXES = ["WK_", "BRB_", "ELF_", "DWF_", "ORC_", "UD_"] as const;

export type RacePrefix = (typeof RACE_PREFIXES)[number];

const ARMOR_DEFAULTS: Record<string, string> = {
  body: "A",
  arms: "A",
  legs: "A",
  head: "A",
};

/** Fuzzy mesh key for D1 / prefab mesh_ids (Unity ↔ Three name drift). */
export function meshKey(name: string): string {
  return String(name || "")
    .toLowerCase()
    .replace(/^wk_|^brb_|^orc_|^elf_|^ud_|^dwf_/, "")
    .replace(/units_/g, "")
    .replace(/xtra_/g, "")
    .replace(/weapon_/g, "weapon")
    .replace(/[^a-z0-9]/g, "");
}

export function meshMatchesId(meshName: string, id: string): boolean {
  const a = meshKey(meshName);
  const b = meshKey(id);
  if (!a || !b) return false;
  return a === b || a.endsWith(b) || b.endsWith(a) || a.includes(b) || b.includes(a);
}

export function stripRacePrefix(name: string, preferred = ""): string {
  if (!name) return name;
  if (preferred && name.startsWith(preferred)) return name.slice(preferred.length);
  for (const p of RACE_PREFIXES) {
    if (name.startsWith(p)) return name.slice(p.length);
  }
  const lower = name.toLowerCase();
  for (const p of RACE_PREFIXES) {
    if (lower.startsWith(p.toLowerCase())) return name.slice(p.length);
  }
  return name;
}

function normalizeVariant(raw: string | undefined, noVariant: boolean): string {
  if (noVariant) return "_default";
  if (!raw) return "A";
  const v = String(raw).trim().toUpperCase();
  if (v === "_DEFAULT" || v === "DEFAULT" || v === "") return noVariant ? "_default" : "A";
  const letter = v.replace(/^.*_/, "").replace(/[^A-Z]/g, "");
  return letter || "A";
}

export interface MeshIdApplyResult {
  matched: string[];
  missing: string[];
}

export interface EquipLoadout {
  /** Slot → variant letter (or _default for no-variant weapons). */
  equippedMeshes?: Record<string, string>;
  weaponSlots?: Record<string, string>;
  armorColor?: string;
}

/**
 * Unity-parity equipment manager for one loaded race kit.
 */
export class EquipmentManager {
  readonly prefix: string;
  slots: Record<string, Record<string, THREE.Object3D>> = {};
  equipped: Record<string, string> = {};
  bones: Record<string, THREE.Object3D | null> = {};
  private _allMeshes: THREE.Object3D[] = [];
  root: THREE.Object3D | null = null;

  constructor(prefix: string) {
    this.prefix = prefix || "WK_";
  }

  /** Catalog Units_* / weapon_* meshes; hide all equippable. */
  catalog(root: THREE.Object3D): Record<string, string[]> {
    this.root = root;
    this.slots = {};
    this._allMeshes = [];
    this.equipped = {};

    this.bones.rightHand = root.getObjectByName("R_hand_container") ?? null;
    this.bones.leftHand = root.getObjectByName("L_hand_container") ?? null;
    this.bones.leftShield = root.getObjectByName("L_shield_container") ?? null;
    this.bones.bag = root.getObjectByName("Bone_bag") ?? null;
    this.bones.wood = root.getObjectByName("Bone_wood") ?? null;
    this.bones.quiver = root.getObjectByName("Quiver_container") ?? null;

    root.traverse((child) => {
      const mesh = child as THREE.Mesh & { isSkinnedMesh?: boolean };
      if (!mesh.isMesh && !mesh.isSkinnedMesh) return;
      if (!mesh.name) return;

      const stripped = stripRacePrefix(mesh.name, this.prefix);

      for (const def of SLOT_DEFS) {
        let match = stripped.match(def.re);
        if (!match) match = mesh.name.match(def.re);
        if (!match) continue;

        const variant = def.noVariant
          ? "_default"
          : normalizeVariant(match[1], false);

        if (!this.slots[def.slot]) this.slots[def.slot] = {};
        if (!this.slots[def.slot]![variant]) {
          this.slots[def.slot]![variant] = mesh;
        }
        mesh.userData.equipSlot = def.slot;
        mesh.userData.equipVariant = variant;
        mesh.userData.equipGroup = def.group;
        this._allMeshes.push(mesh);
        mesh.visible = false;
        break;
      }
    });

    if (this._allMeshes.length === 0) {
      console.warn(
        `[EquipmentManager] No equip meshes matched prefix=${this.prefix}. ` +
          `Expected grudge6 race kit with Units_* / weapon_* children.`,
      );
    }

    return this.getSlotSummary();
  }

  equip(slot: string, variant: string, armorColor?: string): boolean {
    const variants = this.slots[slot];
    if (!variants) return false;

    const want = normalizeVariant(variant, false);
    const keys = Object.keys(variants);
    const resolved = variants[want] ? want : keys.includes("A") ? "A" : keys[0];
    if (!resolved) return false;

    for (const [v, mesh] of Object.entries(variants)) {
      const m = mesh as THREE.Mesh;
      if (v === resolved) {
        m.visible = true;
        if (armorColor && armorColor !== "#ffffff" && armorColor !== "#fff") {
          this.tintMesh(m, armorColor);
        }
      } else {
        m.visible = false;
      }
    }
    this.equipped[slot] = resolved;
    return true;
  }

  /** Exclusive weapon group equip (hides other weapons in same group). */
  equipWeapon(slot: string, variant = "_default"): boolean {
    const def = SLOT_DEFS.find((d) => d.slot === slot);
    if (!def) return false;

    for (const mesh of this._allMeshes) {
      if (mesh.userData.equipGroup === def.group) {
        mesh.visible = false;
        delete this.equipped[mesh.userData.equipSlot as string];
      }
    }
    const v = def.noVariant ? "_default" : normalizeVariant(variant, false);
    return this.equip(slot, v);
  }

  unequip(slot: string): void {
    const variants = this.slots[slot];
    if (!variants) return;
    for (const mesh of Object.values(variants)) mesh.visible = false;
    delete this.equipped[slot];
  }

  unequipAllWeapons(): void {
    for (const mesh of this._allMeshes) {
      const g = mesh.userData.equipGroup as EquipGroup | undefined;
      if (g === "weapon_r" || g === "weapon_l" || g === "shield") {
        mesh.visible = false;
        delete this.equipped[mesh.userData.equipSlot as string];
      }
    }
  }

  /** Show safe base armor so the hero is never invisible. */
  ensureBaseArmorVisible(): void {
    for (const [slot, defVariant] of Object.entries(ARMOR_DEFAULTS)) {
      if (!this.slots[slot]) continue;
      if (this.equipped[slot]) continue;
      this.equip(slot, defVariant);
    }
  }

  /**
   * Apply D1 / prefab mesh_ids (exact Unity names or fuzzy).
   * Primary path for 48-hero race×class prefabs.
   */
  applyMeshIds(meshIds: string[]): MeshIdApplyResult {
    const matched: string[] = [];
    const missing: string[] = [];

    // Hide all equippable first
    for (const mesh of this._allMeshes) mesh.visible = false;
    this.equipped = {};

    for (const id of meshIds) {
      const hit = this._allMeshes.find((m) => meshMatchesId(m.name, id));
      if (hit) {
        hit.visible = true;
        matched.push(hit.name);
        const slot = hit.userData.equipSlot as string | undefined;
        const variant = hit.userData.equipVariant as string | undefined;
        if (slot && variant) this.equipped[slot] = variant;
      } else {
        missing.push(id);
      }
    }

    if (matched.length === 0) {
      this.ensureBaseArmorVisible();
    }

    return { matched, missing };
  }

  /** Apply exact visible mesh name list (prefabVisuals.visibleMeshes). */
  applyVisibleMeshNames(names: string[]): MeshIdApplyResult {
    return this.applyMeshIds(names);
  }

  /** Apply slot maps (Railway model3d.equippedMeshes + weaponSlots). */
  applyLoadout(loadout: EquipLoadout): void {
    for (const [slot, variant] of Object.entries(loadout.equippedMeshes ?? {})) {
      this.equip(slot, variant, loadout.armorColor);
    }
    for (const [slot, variant] of Object.entries(loadout.weaponSlots ?? {})) {
      if (WEAPON_SLOTS.has(slot)) this.equipWeapon(slot, variant);
    }
    this.ensureBaseArmorVisible();
  }

  getSlotSummary(): Record<string, string[]> {
    const summary: Record<string, string[]> = {};
    for (const [slot, variants] of Object.entries(this.slots)) {
      summary[slot] = Object.keys(variants).sort();
    }
    return summary;
  }

  getGroupedSlots(): Record<EquipGroup, string[]> {
    const out: Record<EquipGroup, string[]> = {
      armor: [],
      weapon_r: [],
      weapon_l: [],
      shield: [],
      utility: [],
    };
    for (const def of SLOT_DEFS) {
      if (this.slots[def.slot] && !out[def.group].includes(def.slot)) {
        out[def.group].push(def.slot);
      }
    }
    return out;
  }

  get meshCount(): number {
    return this._allMeshes.length;
  }

  listCataloguedMeshNames(): string[] {
    return this._allMeshes.map((m) => m.name);
  }

  /**
   * Color-edit shared prefab armour (helm / cloak-body / mage staff).
   * Multiply on the kit atlas — never remesh.
   */
  applyPieceTints(tints: Partial<Record<string, string>> | undefined): void {
    if (!tints) return;
    for (const mesh of this._allMeshes) {
      if (!mesh.visible) continue;
      const slot = String(mesh.userData.equipSlot || "");
      const hex = tints[slot];
      if (hex && (mesh as THREE.Mesh).isMesh) this.tintMesh(mesh as THREE.Mesh, hex);
    }
  }

  private tintMesh(mesh: THREE.Mesh, color: string): void {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const tint = new THREE.Color(color);
    for (const mat of mats) {
      if (!mat || !(mat as THREE.MeshStandardMaterial).color) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.userData._grudgeBaseColor) {
        std.userData._grudgeBaseColor = std.color.clone();
      }
      std.color.copy(std.userData._grudgeBaseColor as THREE.Color).multiply(tint);
      std.needsUpdate = true;
    }
  }
}

/** Race prefix from fleet race id or repo race folder id. */
export function prefixForRace(raceId: string): RacePrefix {
  const r = raceId.toLowerCase().replace(/[^a-z]/g, "");
  if (r.includes("barb") || r === "brb") return "BRB_";
  if (r.includes("dwarf") || r === "dwf") return "DWF_";
  if (r.includes("elf") || r.includes("highelf")) return "ELF_";
  if (r.includes("orc")) return "ORC_";
  if (r.includes("undead") || r === "ud") return "UD_";
  return "WK_";
}

/** One-shot: catalog + apply loadout (model3d shape). */
export function setupEquipment(
  racePrefix: string,
  root: THREE.Object3D,
  loadout: EquipLoadout = {},
): EquipmentManager {
  const em = new EquipmentManager(racePrefix);
  em.catalog(root);
  em.applyLoadout({
    equippedMeshes: {
      body: "A",
      arms: "A",
      legs: "A",
      head: "A",
      ...loadout.equippedMeshes,
    },
    weaponSlots: loadout.weaponSlots,
    armorColor: loadout.armorColor,
  });
  return em;
}
