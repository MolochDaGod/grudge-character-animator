import { ITEM_COMBAT_BY_TYPE } from "@workspace/game-content";
import type { WeaponType as AnimPackId } from "./animations";

export type WeaponType =
  | "axe" | "sword" | "hammer" | "mace"
  | "staff" | "bow" | "spear" | "dagger"
  | "shield" | "pick" | "other";

export type WeaponHand  = "right" | "left" | "both" | "off";
export type WeaponHands = 1 | 2 | "off";

// ─── Combat / damage role ─────────────────────────────────────────────────────
// Each weapon has a "business end" that should aim at the target during an
// attack: a blade edge, a thrust point, a blunt head, or — for shields — a flat
// block face that presents OUTWARD to prevent contact. "none" weapons (staves,
// bows themselves) aren't aimed by the melee aim pass.
export type WeaponDamageRole = "blade" | "pierce" | "blunt" | "shield" | "none";

export interface WeaponCombat {
  /** What the business end does — drives the per-frame aim behaviour. */
  role: WeaponDamageRole;
  /**
   * Damage point in the weapon's LOCAL space (blade tip / spear point / hammer
   * head). Omit → auto-detected as the vertex furthest along the longest local
   * axis (see utils/weaponAim.ts). For shields this is the face centre.
   */
  tipLocal?: [number, number, number];
  /**
   * Unit-ish LOCAL axis the damage edge faces (the direction rotated to point at
   * the aim target). Omit → auto: the long axis toward the tip for weapons, the
   * outward face normal (shortest axis) for shields.
   */
  edgeAxis?: [number, number, number];
}

export interface WeaponMaterial {
  /** Base color tint (hex, e.g. "#c9a227"). */
  color?: string;
  /** Render as polished metal — adds a warm specular highlight + shininess. */
  metallic?: boolean;
  /** Specular highlight color when metallic (hex). Defaults to a warm gold. */
  specular?: string;
  /** Phong shininess when metallic. Higher = tighter, glossier highlight. */
  shininess?: number;
  /** Drop the GLB's own baseColor map (default: keep it). */
  keepMap?: boolean;
}

export interface WeaponDef {
  id:       string;
  label:    string;
  type:     WeaponType;
  hands:    WeaponHands;
  hand:     WeaponHand;
  /** Standalone FBX path — present on "drop-in" weapons */
  file?:    string;
  /** Mesh name already embedded in the character FBX */
  meshId?:  string;
  /** Races this weapon belongs to; undefined = cross-race / universal */
  races?:   string[];
  /** Three.js-space offset from hand bone origin [x, y, z] — primary (right) hand */
  posOffset?: [number, number, number];
  /** Euler rotation offset from hand bone [x, y, z] in degrees — primary (right) hand */
  rotOffset?: [number, number, number];
  /** Three.js-space offset from left hand bone origin [x, y, z] — 2H secondary grip */
  lhPosOffset?: [number, number, number];
  /** Euler rotation offset from left hand bone [x, y, z] in degrees — 2H secondary grip */
  lhRotOffset?: [number, number, number];
  /**
   * Which combat AnimationPack (animations.ts WeaponType) this weapon activates
   * when equipped. Falls back to WEAPON_TYPE_TO_ANIM_PACK[type] when omitted.
   */
  animPack?: AnimPackId;
  /**
   * Combat aim spec (damage role + optional tip/edge). Omit → derived from
   * `type` via `combatForWeapon` (auto role + auto-detected markers at load).
   */
  combat?: WeaponCombat;
  /**
   * Optional surface treatment. Primarily for GLB drop-in weapons that ship with
   * their own baseColor texture (the untextured FBX arsenal instead borrows the
   * body atlas). When present, the weapon's materials are re-tinted (e.g. a heavy
   * golden metallic mace) while keeping the GLB's own map for surface detail.
   */
  material?: WeaponMaterial;
}

export const WEAPON_TYPE_LABELS: Record<WeaponType, string> = {
  axe:    "Axes",
  sword:  "Swords",
  hammer: "Hammers",
  mace:   "Maces",
  staff:  "Staves",
  bow:    "Bows",
  spear:  "Spears",
  dagger: "Daggers",
  shield: "Shields",
  pick:   "Picks",
  other:  "Other",
};

export const WEAPON_TYPE_COLORS: Record<WeaponType, string> = {
  axe:    "#ef4444",
  sword:  "#f97316",
  hammer: "#eab308",
  mace:   "#a16207",
  staff:  "#8b5cf6",
  bow:    "#10b981",
  spear:  "#06b6d4",
  dagger: "#f43f5e",
  shield: "#3b82f6",
  pick:   "#6b7280",
  other:  "#9ca3af",
};

// ─── Hand socket bone names (Bip001 skeleton) ─────────────────────────────────

export const HAND_BONE: Record<WeaponHand, string | string[]> = {
  right:  "Bip001 R Hand",
  left:   "Bip001 L Hand",
  both:   ["Bip001 R Hand", "Bip001 L Hand"],
  off:    "Bip001 L Hand",
};

// ─── Weapon type → combat anim pack ───────────────────────────────────────────
// Maps a mesh weapon type (this file) to the combat AnimationPack id used by
// animations.ts (WEAPON_PACKS). Equipping a weapon activates this pack so its
// weapon-specific combat anims are ready in the Combat tab.

export const WEAPON_TYPE_TO_ANIM_PACK: Record<WeaponType, AnimPackId> = {
  axe:    "axe",
  sword:  "sword_shield", // 1H default; 2H swords set animPack: "sword" explicitly
  hammer: "club",
  mace:   "club",
  staff:  "magic",
  bow:    "longbow",
  spear:  "sword",        // 2H melee grip; no dedicated spear pack
  dagger: "dual",
  shield: "sword_shield",
  pick:   "club",
  other:  "unarmed",
};

/** Resolve the combat anim pack a weapon activates when equipped. */
export function animPackForWeapon(def: WeaponDef): AnimPackId {
  return def.animPack ?? WEAPON_TYPE_TO_ANIM_PACK[def.type];
}

// ─── Combat role resolution ───────────────────────────────────────────────────

/** Default damage role for a weapon type when `combat` isn't authored. */
export const WEAPON_TYPE_TO_ROLE: Record<WeaponType, WeaponDamageRole> = {
  axe:    "blade",
  sword:  "blade",
  hammer: "blunt",
  mace:   "blunt",
  staff:  "none",   // staves cast — projectile aim handles the bolt, not the staff
  bow:    "none",   // the bow itself isn't aimed; its arrows are
  spear:  "pierce",
  dagger: "blade",
  shield: "shield",
  pick:   "pierce",
  other:  "none",
};

/** Resolve a weapon's combat spec, falling back to a type-derived role. */
export function combatForWeapon(def: WeaponDef): WeaponCombat {
  return def.combat ?? { role: WEAPON_TYPE_TO_ROLE[def.type] };
}

// ─── Per-TYPE hand-grip pattern ───────────────────────────────────────────────
// The single source of truth for "how a weapon of this type sits in the hand".
// Every weapon of a type inherits this grip unless it authors its own offset, so
// the whole arsenal grips consistently instead of each weapon pointing a random
// way. Values are pos (Three.js units, hand-bone local) + rot (degrees, Euler).
// 2H types also carry a left-hand (secondary) grip. WebGL can't be eyeballed in
// the agent sandbox, so these are conservative starting points — the user tunes a
// type once (WeaponPanel "Apply to all <type>") and every weapon of it updates.

export interface WeaponGrip {
  posOffset: [number, number, number];
  rotOffset: [number, number, number];
  lhPosOffset?: [number, number, number];
  lhRotOffset?: [number, number, number];
}

// Authored defaults from @workspace/game-content itemCombatProfile (SSOT).
// Live WeaponPanel overrides still win via localStorage weaponOffsets.
function gripFromProfile(type: WeaponType): WeaponGrip {
  const g = ITEM_COMBAT_BY_TYPE[type]?.grip;
  if (!g) return { posOffset: [0, 0, 0], rotOffset: [0, 0, 0] };
  return {
    posOffset: [...g.posOffset] as [number, number, number],
    rotOffset: [...g.rotOffset] as [number, number, number],
    ...(g.lhPosOffset
      ? {
          lhPosOffset: [...g.lhPosOffset] as [number, number, number],
          lhRotOffset: [...(g.lhRotOffset ?? [0, 0, 0])] as [number, number, number],
        }
      : {}),
  };
}

export const WEAPON_TYPE_GRIP: Record<WeaponType, WeaponGrip> = {
  axe: gripFromProfile("axe"),
  sword: gripFromProfile("sword"),
  hammer: gripFromProfile("hammer"),
  mace: gripFromProfile("mace"),
  staff: gripFromProfile("staff"),
  bow: gripFromProfile("bow"),
  spear: gripFromProfile("spear"),
  dagger: gripFromProfile("dagger"),
  shield: gripFromProfile("shield"),
  pick: gripFromProfile("pick"),
  other: gripFromProfile("other"),
};

/**
 * Effective BASE grip for a weapon: a per-weapon authored offset wins, otherwise
 * the shared per-type pattern. Live per-weapon / per-type tuning overrides (from
 * the store) are layered on top of this at attach time in Scene.tsx.
 */
export function gripForWeapon(def: WeaponDef): WeaponGrip {
  const t = WEAPON_TYPE_GRIP[def.type];
  return {
    posOffset:   def.posOffset   ?? t.posOffset,
    rotOffset:   def.rotOffset   ?? t.rotOffset,
    lhPosOffset: def.lhPosOffset ?? t.lhPosOffset,
    lhRotOffset: def.lhRotOffset ?? t.lhRotOffset,
  };
}

// ─── Drop-in weapon registry ───────────────────────────────────────────────────
// Add a new entry here when you drop a weapon FBX into an equipment/ folder.
// Fields: id (unique), label, type, hands (1/2/"off"), hand (right/left/both/off),
//         file (path relative to /public), races (optional filter), posOffset, rotOffset.

const BASE_REGISTRY: WeaponDef[] = [
  // ── Barbarians ───────────────────────────────────────────────────────────────
  {
    id: "brb-hammer-b", label: "BRB War Hammer",
    type: "hammer", hands: 1, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_hammer_B.FBX",
    races: ["barbarians"],
  },
  {
    id: "brb-spear", label: "BRB Spear",
    type: "spear", hands: 2, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_spear.FBX",
    races: ["barbarians"],
    lhPosOffset: [0, 0.15, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "brb-staff-b", label: "BRB Orb Staff",
    type: "staff", hands: 1, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_staff_B.FBX",
    races: ["barbarians"],
  },
  {
    id: "brb-sword-b", label: "BRB Long Sword",
    type: "sword", hands: 1, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_sword_B.FBX",
    races: ["barbarians"],
  },

  // ── High Elves ────────────────────────────────────────────────────────────────
  {
    id: "elf-spear", label: "ELF Spear",
    type: "spear", hands: 2, hand: "right",
    file: "/assets/elves/models/equipment/ELF_weapon_spear.FBX",
    races: ["high-elves"],
    lhPosOffset: [0, 0.15, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "elf-staff-c", label: "ELF Arcane Staff (2H)",
    type: "staff", hands: 2, hand: "right",
    file: "/assets/elves/models/equipment/ELF_weapon_staff_C.FBX",
    races: ["high-elves"],
    lhPosOffset: [0, 0.12, 0],
    lhRotOffset: [0, 0, 0],
  },

  // ── Orcs ─────────────────────────────────────────────────────────────────────
  {
    id: "orc-axe-a", label: "ORC Hand Axe",
    type: "axe", hands: 1, hand: "right",
    file: "/assets/orcs/models/equipment/ORC_weapon_Axe_A.FBX",
    races: ["orcs"],
  },
  {
    id: "orc-staff-b", label: "ORC Totem Staff (2H)",
    type: "staff", hands: 2, hand: "right",
    file: "/assets/orcs/models/equipment/ORC_weapon_staff_B.FBX",
    races: ["orcs"],
    lhPosOffset: [0, 0.12, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "orc-shield-d", label: "ORC War Shield",
    type: "shield", hands: "off", hand: "off",
    file: "/assets/orcs/models/equipment/ORC_Shield_D.FBX",
    races: ["orcs"],
  },

  // ── Undead ────────────────────────────────────────────────────────────────────
  {
    id: "ud-spear", label: "UD Plague Spear (2H)",
    type: "spear", hands: 2, hand: "right",
    file: "/assets/undead/models/equipment/UD_weapon_Spear.FBX",
    races: ["undead"],
    lhPosOffset: [0, 0.15, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "ud-staff-b", label: "UD Plague Staff (2H)",
    type: "staff", hands: 2, hand: "right",
    file: "/assets/undead/models/equipment/UD_weapon_staff_B.FBX",
    races: ["undead"],
    lhPosOffset: [0, 0.12, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "ud-sword-c", label: "UD Plague Sword",
    type: "sword", hands: 1, hand: "right",
    file: "/assets/undead/models/equipment/UD_weapon_Sword_C.FBX",
    races: ["undead"],
  },
  {
    id: "ud-shield-c", label: "UD Tower Shield",
    type: "shield", hands: "off", hand: "off",
    file: "/assets/undead/models/equipment/UD_Shield_C.FBX",
    races: ["undead"],
  },

  // ── Western Kingdoms ──────────────────────────────────────────────────────────
  {
    id: "wk-staff-b", label: "WK Orb Staff",
    type: "staff", hands: 1, hand: "right",
    file: "/assets/western-kingdoms/models/equipment/WK_weapon_staff_B.FBX",
    races: ["western-kingdoms"],
  },
  {
    id: "wk-sword-a", label: "WK Short Sword",
    type: "sword", hands: 1, hand: "right",
    file: "/assets/western-kingdoms/models/equipment/WK_weapon_sword_A.FBX",
    races: ["western-kingdoms"],
  },

  // ── Universal (cross-race) — one weapon of each available type ────────────────
  // No `races` filter → shown for every race. Reuse existing FBX so any character
  // can equip one of each type and load its combat anim pack. (mace/bow/dagger/
  // pick have no FBX yet — they arrive with the new pack in the Foundation pass.)
  {
    id: "uni-axe", label: "Axe (1H)",
    type: "axe", hands: 1, hand: "right",
    file: "/assets/orcs/models/equipment/ORC_weapon_Axe_A.FBX",
    animPack: "axe",
  },
  {
    id: "uni-sword-1h", label: "Sword (1H)",
    type: "sword", hands: 1, hand: "right",
    file: "/assets/western-kingdoms/models/equipment/WK_weapon_sword_A.FBX",
    animPack: "sword_shield",
  },
  {
    id: "uni-greatsword", label: "Greatsword (2H)",
    type: "sword", hands: 2, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_sword_B.FBX",
    animPack: "sword",
    lhPosOffset: [0, 0.15, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "uni-hammer", label: "War Hammer",
    type: "hammer", hands: 1, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_hammer_B.FBX",
    animPack: "club",
  },
  {
    id: "uni-staff", label: "Magic Staff",
    type: "staff", hands: 1, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_staff_B.FBX",
    animPack: "magic",
  },
  {
    id: "uni-staff-2h", label: "Arcane Staff (2H)",
    type: "staff", hands: 2, hand: "right",
    file: "/assets/elves/models/equipment/ELF_weapon_staff_C.FBX",
    animPack: "magic",
    lhPosOffset: [0, 0.12, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "uni-spear", label: "Spear (2H)",
    type: "spear", hands: 2, hand: "right",
    file: "/assets/barbarians/models/equipment/BRB_weapon_spear.FBX",
    animPack: "sword",
    lhPosOffset: [0, 0.15, 0],
    lhRotOffset: [0, 0, 0],
  },
  {
    id: "uni-shield", label: "Shield",
    type: "shield", hands: "off", hand: "off",
    file: "/assets/orcs/models/equipment/ORC_Shield_D.FBX",
    animPack: "sword_shield",
  },

  // ── GLB drop-in weapons (own textures + optional tint) ───────────────────────
  // Unlike the FBX arsenal (which borrows the body atlas), GLB weapons ship with
  // their own baseColor texture. `material` re-tints them — here a heavy golden
  // mace. Grip offsets are conservative defaults; tune live via the Weapon Tuner.
  {
    id: "uni-mace-gold", label: "War Mace (1H)",
    type: "mace", hands: 1, hand: "right",
    file: "/assets/weapons/stylized_war_mace.glb",
    animPack: "club",
    material: { color: "#c9a227", metallic: true, specular: "#ffe7a0", shininess: 90 },
  },
  {
    id: "uni-grimoire", label: "Arcane Grimoire",
    type: "other", hands: "off", hand: "off",
    file: "/assets/weapons/grimoire.glb",
    animPack: "magic",
    posOffset: [0.04, 0.06, 0.02],
    rotOffset: [75, -15, 10],
    material: { color: "#7c3aed", metallic: true, specular: "#c4b5fd", shininess: 60 },
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // ADD NEW DROP-IN WEAPONS HERE
  // Template:
  // {
  //   id: "unique-id",
  //   label: "Display Name",
  //   type: "sword",          // axe|sword|hammer|mace|staff|bow|spear|dagger|shield|pick|other
  //   hands: 1,               // 1 | 2 | "off"
  //   hand: "right",          // right | left | both | off
  //   file: "/assets/<race>/models/equipment/<filename>.FBX",
  //   races: ["barbarians"],  // omit for cross-race
  //   posOffset: [0, 0, 0],   // tune hand-bone offset (x,y,z in Three.js units)
  //   rotOffset: [0, 0, 0],   // tune rotation in degrees (x,y,z Euler)
  // },
];

// ─── Internal (in-FBX) weapon arsenal ─────────────────────────────────────────
// Every race's customizable FBX embeds its full weapon + shield set as static
// meshes (mesh-manifest.json is the ground truth). These are NOT shipped as
// standalone equipment FBX (Dwarves have NONE), so the only way to surface them
// is to clone the mesh out of the loaded character model and socket it to the
// hand bone — Scene.tsx does this for any WeaponDef carrying a `meshId`.
//
// We generate one WeaponDef per weapon/shield mesh below so the WeaponPanel lists
// the complete arsenal for every race, all gripped through the same per-type
// pattern as the standalone weapons.

interface InternalRaceMeshes {
  race: string; // RaceConfig id (matches RACES + WeaponPanel filter)
  abbr: string;
  meshes: string[]; // exact mesh names as they appear in the FBX scene graph
}

// Mirrors public/assets/mesh-manifest.json (weapon/shield meshes only). Keep in
// sync if the manifest changes — `extract-mesh-manifest` regenerates the source.
const INTERNAL_MESHES: InternalRaceMeshes[] = [
  {
    race: "barbarians", abbr: "BRB",
    meshes: [
      "BRB_Shield_A", "BRB_Shield_B", "BRB_Shield_C", "BRB_Shield_D",
      "BRB_weapon_Bow", "BRB_weapon_Dagger",
      "BRB_weapon_axe_A", "BRB_weapon_axe_B", "BRB_weapon_axe_C",
      "BRB_weapon_hammer_A", "BRB_weapon_hammer_B",
      "BRB_weapon_spear",
      "BRB_weapon_staff_A", "BRB_weapon_staff_B", "BRB_weapon_staff_C",
      "BRB_weapon_sword_A", "BRB_weapon_sword_B",
    ],
  },
  {
    race: "dwarves", abbr: "DWF",
    meshes: [
      "DWF_Shield_A", "DWF_Shield_B", "DWF_Shield_C", "DWF_Shield_D",
      "DWF_Weapon_axe_A", "DWF_Weapon_axe_B", "DWF_Weapon_axe_C",
      "DWF_Weapon_bow", "DWF_Weapon_dagger",
      "DWF_Weapon_hammer_A", "DWF_Weapon_hammer_B",
      "DWF_Weapon_pick", "DWF_Weapon_spear",
      "DWF_Weapon_staff_A", "DWF_Weapon_staff_B",
      "DWF_Weapon_sword_A", "DWF_Weapon_sword_B",
    ],
  },
  {
    race: "high-elves", abbr: "ELF",
    meshes: [
      "ELF_shield_A", "ELF_shield_B", "ELF_shield_C",
      "ELF_weapon_axe", "ELF_weapon_bow", "ELF_weapon_dagger",
      "ELF_weapon_hammer", "ELF_weapon_spear",
      "ELF_weapon_staff_A", "ELF_weapon_staff_B", "ELF_weapon_staff_C",
      "ELF_weapon_sword_A", "ELF_weapon_sword_B",
    ],
  },
  {
    race: "orcs", abbr: "ORC",
    meshes: [
      "ORC_Shield_A", "ORC_Shield_B", "ORC_Shield_C", "ORC_Shield_D",
      "ORC_weapon_Axe_A", "ORC_weapon_Axe_B", "ORC_weapon_Axe_C",
      "ORC_weapon_Bow", "ORC_weapon_Dagger", "ORC_weapon_Hammer",
      "ORC_weapon_Mace_A",
      "ORC_weapon_Sword_A", "ORC_weapon_Sword_B",
      "ORC_weapon_spear",
      "ORC_weapon_staff_A", "ORC_weapon_staff_B", "ORC_weapon_staff_C",
    ],
  },
  {
    race: "undead", abbr: "UD",
    meshes: [
      "UD_Shield_A", "UD_Shield_B", "UD_Shield_C",
      "UD_weapon_Axe_A", "UD_weapon_Axe_B",
      "UD_weapon_Bow", "UD_weapon_Hammer", "UD_weapon_Spear",
      "UD_weapon_Sword_A", "UD_weapon_Sword_B", "UD_weapon_Sword_C",
      "UD_weapon_staff_A", "UD_weapon_staff_B", "UD_weapon_staff_C", "UD_weapon_staff_D",
    ],
  },
  {
    race: "western-kingdoms", abbr: "WK",
    meshes: [
      "WK_Shield_A", "WK_Shield_B", "WK_Shield_C", "WK_Shield_D",
      "WK_weapon_Bow",
      "WK_weapon_axe_A", "WK_weapon_axe_B",
      "WK_weapon_hammer_A", "WK_weapon_hammer_B",
      "WK_weapon_pick", "WK_weapon_spear",
      "WK_weapon_staff_A", "WK_weapon_staff_B", "WK_weapon_staff_C",
      "WK_weapon_sword_A", "WK_weapon_sword_B",
    ],
  },
];

// Keyword (after the <ABBR>_weapon_/<ABBR>_Weapon_ prefix) → weapon type. Shields
// are matched separately by the "shield" prefix.
const MESH_KEYWORD_TO_TYPE: Record<string, WeaponType> = {
  axe: "axe", sword: "sword", hammer: "hammer", mace: "mace",
  staff: "staff", bow: "bow", spear: "spear", dagger: "dagger", pick: "pick",
};

// Hands / socket each type uses when gripped from an internal mesh.
const TYPE_HANDS: Record<WeaponType, WeaponHands> = {
  axe: 1, sword: 1, hammer: 1, mace: 1, dagger: 1, pick: 1,
  staff: 2, bow: 2, spear: 2, shield: "off", other: 1,
};
const TYPE_HAND: Record<WeaponType, WeaponHand> = {
  axe: "right", sword: "right", hammer: "right", mace: "right",
  dagger: "right", pick: "right", staff: "right", bow: "right",
  spear: "right", shield: "off", other: "right",
};

function classifyInternalMesh(
  abbr: string,
  meshName: string,
): { type: WeaponType; variant: string } | null {
  const stripped = meshName.replace(new RegExp(`^${abbr}_`, "i"), "");
  const parts = stripped.split("_"); // e.g. ["weapon","axe","A"] | ["Shield","A"] | ["weapon","spear"]
  const head = (parts[0] ?? "").toLowerCase();
  if (head === "shield") {
    return { type: "shield", variant: parts.slice(1).join(" ") };
  }
  if (head !== "weapon") return null;
  const type = MESH_KEYWORD_TO_TYPE[(parts[1] ?? "").toLowerCase()];
  if (!type) return null;
  return { type, variant: parts.slice(2).join(" ") };
}

function buildInternalRegistry(): WeaponDef[] {
  const out: WeaponDef[] = [];
  for (const { race, abbr, meshes } of INTERNAL_MESHES) {
    for (const meshName of meshes) {
      const info = classifyInternalMesh(abbr, meshName);
      if (!info) continue;
      const { type, variant } = info;
      const noun = type === "shield" ? "Shield" : type.charAt(0).toUpperCase() + type.slice(1);
      const label = `${abbr} ${noun}${variant ? ` ${variant.toUpperCase()}` : ""}`;
      out.push({
        id: `${race}-int-${meshName.toLowerCase()}`,
        label,
        type,
        hands: TYPE_HANDS[type],
        hand: TYPE_HAND[type],
        meshId: meshName,
        races: [race],
      });
    }
  }
  return out;
}

export const INTERNAL_WEAPON_REGISTRY: WeaponDef[] = buildInternalRegistry();

export const WEAPON_REGISTRY: WeaponDef[] = [
  ...BASE_REGISTRY,
  ...INTERNAL_WEAPON_REGISTRY,
];
