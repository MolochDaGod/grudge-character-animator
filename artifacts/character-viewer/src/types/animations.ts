export type WeaponType = "unarmed" | "sword_shield" | "magic" | "rifle" | "pistol" | "longbow";

export type AnimationCategory = "locomotion" | "action" | "combat";

export interface AnimationClip {
  name: string;
  file: string;
  pack: string;
  category: AnimationCategory;
  weapon?: WeaponType;
  loop?: boolean;
}

export interface AnimationPack {
  id: string;
  label: string;
  weapon: WeaponType;
  anims: AnimationClip[];
}

export const LOCOMOTION_ANIMS: AnimationClip[] = [
  { name: "Idle", file: "/assets/extracted/locomotion/idle.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Walk", file: "/assets/extracted/locomotion/walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Run", file: "/assets/extracted/locomotion/running.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Jump", file: "/assets/extracted/locomotion/jump.fbx", pack: "locomotion", category: "locomotion", loop: false },
  { name: "Strafe L", file: "/assets/extracted/locomotion/left strafe.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe R", file: "/assets/extracted/locomotion/right strafe.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe Walk L", file: "/assets/extracted/locomotion/left strafe walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Strafe Walk R", file: "/assets/extracted/locomotion/right strafe walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Turn L", file: "/assets/extracted/locomotion/left turn.fbx", pack: "locomotion", category: "locomotion", loop: false },
  { name: "Turn R", file: "/assets/extracted/locomotion/right turn.fbx", pack: "locomotion", category: "locomotion", loop: false },
];

export const ACTION_ANIMS: AnimationClip[] = [
  { name: "Idle", file: "/assets/extracted/action/idle.fbx", pack: "action", category: "action", loop: true },
  { name: "Walking", file: "/assets/extracted/action/walking.fbx", pack: "action", category: "action", loop: true },
  { name: "Running", file: "/assets/extracted/action/running.fbx", pack: "action", category: "action", loop: true },
  { name: "Jump", file: "/assets/extracted/action/jumping up.fbx", pack: "action", category: "action", loop: false },
  { name: "Falling", file: "/assets/extracted/action/falling idle.fbx", pack: "action", category: "action", loop: true },
  { name: "Fall to Roll", file: "/assets/extracted/action/falling to roll.fbx", pack: "action", category: "action", loop: false },
  { name: "Hard Landing", file: "/assets/extracted/action/hard landing.fbx", pack: "action", category: "action", loop: false },
  { name: "Turn L", file: "/assets/extracted/action/left turn.fbx", pack: "action", category: "action", loop: false },
  { name: "Turn R", file: "/assets/extracted/action/right turn.fbx", pack: "action", category: "action", loop: false },
];

export const WEAPON_PACKS: AnimationPack[] = [
  {
    id: "sword_shield",
    label: "Sword & Shield",
    weapon: "sword_shield",
    anims: [
      { name: "Idle", file: "/assets/extracted/sword_shield/sword and shield idle.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Run", file: "/assets/extracted/sword_shield/sword and shield run.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Strafe L", file: "/assets/extracted/sword_shield/sword and shield strafe.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Strafe R", file: "/assets/extracted/sword_shield/sword and shield strafe (2).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Block", file: "/assets/extracted/sword_shield/sword and shield block idle.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true },
      { name: "Block Hit", file: "/assets/extracted/sword_shield/sword and shield block.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 1", file: "/assets/extracted/sword_shield/sword and shield attack.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 2", file: "/assets/extracted/sword_shield/sword and shield attack (2).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 3", file: "/assets/extracted/sword_shield/sword and shield attack (3).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Draw Sword", file: "/assets/extracted/sword_shield/draw sword 1.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Sheath Sword", file: "/assets/extracted/sword_shield/sheath sword 1.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Death", file: "/assets/extracted/sword_shield/sword and shield death.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
    ]
  },
  {
    id: "magic",
    label: "Magic Staff",
    weapon: "magic",
    anims: [
      { name: "Idle", file: "/assets/extracted/magic/standing idle.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Idle 2", file: "/assets/extracted/magic/standing idle 02.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Walk F", file: "/assets/extracted/magic/Standing Walk Forward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "Run F", file: "/assets/extracted/magic/Standing Run Forward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: true },
      { name: "1H Attack", file: "/assets/extracted/magic/Standing 1H Magic Attack 01.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H AoE Attack", file: "/assets/extracted/magic/Standing 2H Magic Area Attack 02.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Jump", file: "/assets/extracted/magic/Standing Jump.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Death", file: "/assets/extracted/magic/Standing React Death Backward.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
    ]
  },
  {
    id: "rifle",
    label: "Rifle",
    weapon: "rifle",
    anims: [
      { name: "Idle", file: "/assets/extracted/rifle/idle.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Aim", file: "/assets/extracted/rifle/idle aiming.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Crouch", file: "/assets/extracted/rifle/idle crouching.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run F", file: "/assets/extracted/rifle/run forward.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run B", file: "/assets/extracted/rifle/run backward.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run L", file: "/assets/extracted/rifle/run left.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Run R", file: "/assets/extracted/rifle/run right.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true },
      { name: "Death", file: "/assets/extracted/rifle/death from front headshot.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: false },
    ]
  },
  {
    id: "pistol",
    label: "Pistol",
    weapon: "pistol",
    anims: [
      { name: "Idle", file: "/assets/extracted/pistol/pistol idle.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Walk", file: "/assets/extracted/pistol/pistol walk.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Run", file: "/assets/extracted/pistol/pistol run.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Jump", file: "/assets/extracted/pistol/pistol jump.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Strafe L", file: "/assets/extracted/pistol/pistol strafe.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Strafe R", file: "/assets/extracted/pistol/pistol strafe (2).fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Kneel", file: "/assets/extracted/pistol/pistol stand to kneel.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Kneeling Idle", file: "/assets/extracted/pistol/pistol kneeling idle.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true },
      { name: "Stand", file: "/assets/extracted/pistol/pistol kneel to stand.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: false },
    ]
  },
  {
    id: "longbow",
    label: "Longbow",
    weapon: "longbow",
    anims: [
      { name: "Idle", file: "/assets/extracted/longbow/standing idle 01.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Walk F", file: "/assets/extracted/longbow/standing walk forward.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Walk B", file: "/assets/extracted/longbow/standing walk back.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run F", file: "/assets/extracted/longbow/standing run forward.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run B", file: "/assets/extracted/longbow/standing run back.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run L", file: "/assets/extracted/longbow/standing run left.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Run R", file: "/assets/extracted/longbow/standing run right.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true },
      { name: "Turn L", file: "/assets/extracted/longbow/standing turn 90 left.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Turn R", file: "/assets/extracted/longbow/standing turn 90 right.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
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
