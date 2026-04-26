export type WeaponType = "unarmed" | "sword_shield" | "magic" | "rifle" | "pistol" | "longbow";

export type AnimationCategory = "locomotion" | "action" | "combat" | "special";

export interface AnimationClip {
  name: string;
  file: string;
  pack: string;
  category: AnimationCategory;
  weapon?: WeaponType;
  loop?: boolean;
  sourceRace?: string;
  raceSpecific?: boolean;
}

export interface AnimationPack {
  id: string;
  label: string;
  weapon: WeaponType;
  anims: AnimationClip[];
}

export const LOCOMOTION_ANIMS: AnimationClip[] = [
  { name: "Idle", file: "/anims/locomotion/idle.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Walk", file: "/anims/locomotion/walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Run", file: "/anims/locomotion/running.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Jump", file: "/anims/locomotion/jump.fbx", pack: "locomotion", category: "locomotion", loop: false },
  { name: "Strafe L", file: "/anims/locomotion/left strafe.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe R", file: "/anims/locomotion/right strafe.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe Walk L", file: "/anims/locomotion/left strafe walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe Walk R", file: "/anims/locomotion/right strafe walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Turn L", file: "/anims/locomotion/left turn.fbx", pack: "locomotion", category: "locomotion", loop: false },
  { name: "Turn R", file: "/anims/locomotion/right turn.fbx", pack: "locomotion", category: "locomotion", loop: false },
];

export const ACTION_ANIMS: AnimationClip[] = [
  { name: "Idle", file: "/anims/action/idle.fbx", pack: "action", category: "action", loop: true },
  { name: "Walking", file: "/anims/action/walking.fbx", pack: "action", category: "action", loop: true },
  { name: "Running", file: "/anims/action/running.fbx", pack: "action", category: "action", loop: true },
  { name: "Jump", file: "/anims/action/jumping up.fbx", pack: "action", category: "action", loop: false },
  { name: "Falling", file: "/anims/action/falling idle.fbx", pack: "action", category: "action", loop: true },
  { name: "Fall to Roll", file: "/anims/action/falling to roll.fbx", pack: "action", category: "action", loop: false },
  { name: "Hard Landing", file: "/anims/action/hard landing.fbx", pack: "action", category: "action", loop: false },
  { name: "Turn L", file: "/anims/action/left turn.fbx", pack: "action", category: "action", loop: false },
  { name: "Turn R", file: "/anims/action/right turn.fbx", pack: "action", category: "action", loop: false },
];

export const WEAPON_PACKS: AnimationPack[] = [
  {
    id: "unarmed",
    label: "Unarmed",
    weapon: "unarmed",
    anims: [
      { name: "Lead Jab", file: "/anims/unarmed/lead_jab.fbx", pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
    ],
  },
  {
    id: "sword_shield",
    label: "Sword & Shield",
    weapon: "sword_shield",
    anims: [
      { name: "Idle", file: "/anims/sword_shield/sword and shield idle.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Run", file: "/anims/sword_shield/sword and shield run.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Strafe L", file: "/anims/sword_shield/sword and shield strafe.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Strafe R", file: "/anims/sword_shield/sword and shield strafe (2).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Block", file: "/anims/sword_shield/sword and shield block idle.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Block Hit", file: "/anims/sword_shield/sword and shield block.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 1", file: "/anims/sword_shield/sword and shield attack.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 2", file: "/anims/sword_shield/sword and shield attack (2).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 3", file: "/anims/sword_shield/sword and shield attack (3).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Draw Sword", file: "/anims/sword_shield/draw sword 1.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Sheath Sword", file: "/anims/sword_shield/sheath sword 1.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Death", file: "/anims/sword_shield/sword and shield death.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
    ]
  },
  {
    id: "magic",
    label: "Magic Staff",
    weapon: "magic",
    anims: [
      { name: "Idle", file: "/anims/magic/standing idle.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Idle 2", file: "/anims/magic/standing idle 02.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Walk F", file: "/anims/magic/Standing Walk Forward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Run F", file: "/anims/magic/Standing Run Forward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "1H Attack", file: "/anims/magic/Standing 1H Magic Attack 01.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H AoE Attack", file: "/anims/magic/Standing 2H Magic Area Attack 02.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Jump", file: "/anims/magic/Standing Jump.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Death", file: "/anims/magic/Standing React Death Backward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
    ]
  },
  {
    id: "rifle",
    label: "Rifle",
    weapon: "rifle",
    anims: [
      { name: "Idle", file: "/anims/rifle/idle.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Aim", file: "/anims/rifle/idle aiming.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Crouch", file: "/anims/rifle/idle crouching.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run F", file: "/anims/rifle/run forward.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run B", file: "/anims/rifle/run backward.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run L", file: "/anims/rifle/run left.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run R", file: "/anims/rifle/run right.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Death", file: "/anims/rifle/death from front headshot.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: false },
    ]
  },
  {
    id: "pistol",
    label: "Pistol",
    weapon: "pistol",
    anims: [
      { name: "Idle", file: "/anims/pistol/pistol idle.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Walk", file: "/anims/pistol/pistol walk.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Run", file: "/anims/pistol/pistol run.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Jump", file: "/anims/pistol/pistol jump.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Strafe L", file: "/anims/pistol/pistol strafe.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Strafe R", file: "/anims/pistol/pistol strafe (2).fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Kneel", file: "/anims/pistol/pistol stand to kneel.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Kneeling Idle", file: "/anims/pistol/pistol kneeling idle.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Stand", file: "/anims/pistol/pistol kneel to stand.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
    ]
  },
  {
    id: "longbow",
    label: "Longbow",
    weapon: "longbow",
    anims: [
      { name: "Idle", file: "/anims/longbow/standing idle 01.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Walk F", file: "/anims/longbow/standing walk forward.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Walk B", file: "/anims/longbow/standing walk back.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run F", file: "/anims/longbow/standing run forward.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run B", file: "/anims/longbow/standing run back.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run L", file: "/anims/longbow/standing run left.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run R", file: "/anims/longbow/standing run right.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Turn L", file: "/anims/longbow/standing turn 90 left.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Turn R", file: "/anims/longbow/standing turn 90 right.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
    ]
  },
];

export const MESH_SLOTS = [
  { id: "head", label: "Head / Helmet" },
  { id: "chest", label: "Chest / Torso" },
  { id: "legs", label: "Legs" },
  { id: "boots", label: "Boots / Feet" },
  { id: "gloves", label: "Gloves / Hands" },
  { id: "shoulder_L", label: "Left Shoulder" },
  { id: "shoulder_R", label: "Right Shoulder" },
  { id: "weapon_R", label: "Right Weapon" },
  { id: "weapon_L", label: "Left Weapon / Shield" },
  { id: "belt", label: "Belt" },
  { id: "cloak", label: "Cloak / Cape" },
  { id: "hair", label: "Hair" },
  { id: "beard", label: "Beard" },
] as const;

export type MeshSlotId = typeof MESH_SLOTS[number]["id"];

export const RACE_SPECIFIC_ANIMS: AnimationClip[] = [
  // --- Barbarians (BRB) ---
  {
    name: "Mage Cast B",
    file: "/assets/barbarians/animations/characters/BRB_mage_11_cast_B.FBX",
    pack: "race",
    category: "combat",
    loop: false,
    sourceRace: "BRB",
    raceSpecific: true,
  },
  {
    name: "Spearman Attack",
    file: "/assets/barbarians/animations/characters/BRB_spearman_07_attack.FBX",
    pack: "race",
    category: "combat",
    loop: false,
    sourceRace: "BRB",
    raceSpecific: true,
  },

  // --- Dwarves (DWF) ---
  {
    name: "Idle",
    file: "/assets/dwarves/animations/characters/_idle.FBX",
    pack: "race",
    category: "locomotion",
    loop: true,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Run",
    file: "/assets/dwarves/animations/characters/run.FBX",
    pack: "race",
    category: "locomotion",
    loop: true,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Run Diagonal",
    file: "/assets/dwarves/animations/characters/run diagonal.FBX",
    pack: "race",
    category: "locomotion",
    loop: true,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Run Diagonal 2",
    file: "/assets/dwarves/animations/characters/run diagonal 1.FBX",
    pack: "race",
    category: "locomotion",
    loop: true,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Run Reverse",
    file: "/assets/dwarves/animations/characters/run Reverse.FBX",
    pack: "race",
    category: "locomotion",
    loop: true,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Worker Attack",
    file: "/assets/dwarves/animations/characters/DWF_worker_07_attack.FBX",
    pack: "race",
    category: "combat",
    loop: false,
    sourceRace: "DWF",
    raceSpecific: true,
  },
  {
    name: "Worker Death B",
    file: "/assets/dwarves/animations/characters/DWF_worker_10_death_B.FBX",
    pack: "race",
    category: "combat",
    loop: false,
    sourceRace: "DWF",
    raceSpecific: true,
  },

  // --- Orcs (ORC) ---
  {
    name: "Worker Working",
    file: "/assets/orcs/animations/characters/ORC_worker_12_working_A.FBX",
    pack: "race",
    category: "special",
    loop: true,
    sourceRace: "ORC",
    raceSpecific: true,
  },
];
