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

// ─── Drop-in weapon registry ───────────────────────────────────────────────────
// Add a new entry here when you drop a weapon FBX into an equipment/ folder.
// Fields: id (unique), label, type, hands (1/2/"off"), hand (right/left/both/off),
//         file (path relative to /public), races (optional filter), posOffset, rotOffset.

export const WEAPON_REGISTRY: WeaponDef[] = [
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
