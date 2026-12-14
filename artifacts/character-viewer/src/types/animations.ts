export type WeaponType =
  | "unarmed" | "axe" | "sword_shield" | "magic" | "rifle" | "pistol" | "longbow"
  | "sword" | "club" | "dual";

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
  { name: "Idle",         file: "/anims/sword_shield/idle.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Walk",         file: "/anims/mixamo/locomotion/walking.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Run",          file: "/anims/mixamo/locomotion/running.fbx", pack: "locomotion", category: "locomotion", loop: true },
  { name: "Swagger Walk", file: "/anims/locomotion/swagger walk.fbx",   pack: "locomotion", category: "locomotion", loop: true },
  { name: "Running Roll", file: "/anims/locomotion/running.fbx",        pack: "locomotion", category: "locomotion", loop: false },
  { name: "Crawl",        file: "/anims/locomotion/crawling.fbx",       pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Dodge",        file: "/anims/locomotion/dodging.fbx",        pack: "locomotion", category: "locomotion", loop: false },
  { name: "Backflip",     file: "/anims/locomotion/backflip.fbx",       pack: "locomotion", category: "locomotion", loop: false },
  { name: "Get Up",       file: "/anims/locomotion/getting_up.fbx",     pack: "locomotion", category: "locomotion", loop: false },
  { name: "Climb To Top", file: "/anims/locomotion/climbing_to_top.fbx",pack: "locomotion", category: "locomotion", loop: false },
  { name: "Dodge Back",   file: "/anims/locomotion/dodge_backward.fbx",  pack: "locomotion", category: "locomotion", loop: false },
  { name: "Idle 2",       file: "/anims/locomotion/idle.fbx",            pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Walk 2",       file: "/anims/locomotion/walking.fbx",         pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Jump",         file: "/anims/locomotion/jump.fbx",            pack: "locomotion", category: "locomotion", loop: false },
  { name: "Strafe L",     file: "/anims/locomotion/left strafe.fbx",          pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Strafe L Walk",file: "/anims/locomotion/left strafe walking.fbx",  pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Strafe R",     file: "/anims/locomotion/right strafe.fbx",         pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Strafe R Walk",file: "/anims/locomotion/right strafe walking.fbx", pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Turn L",       file: "/anims/locomotion/left turn.fbx",            pack: "locomotion", category: "locomotion", loop: false },
  { name: "Turn L 90",    file: "/anims/locomotion/left turn 90.fbx",         pack: "locomotion", category: "locomotion", loop: false },
  { name: "Turn R",       file: "/anims/locomotion/right turn.fbx",           pack: "locomotion", category: "locomotion", loop: false },
  { name: "Turn R 90",    file: "/anims/locomotion/right turn 90.fbx",        pack: "locomotion", category: "locomotion", loop: false },
  { name: "Front Flip",   file: "/anims/locomotion/front flip.fbx",           pack: "locomotion", category: "locomotion", loop: false },
  // Universal bank (all eras) — staged kebab paths via bake aliases.
  { name: "Sprint",       file: "/anims/mixamo/locomotion/running.fbx",       pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Fall",         file: "/anims/locomotion/jump.fbx",                 pack: "locomotion", category: "locomotion", loop: true  },
  { name: "Land Soft",    file: "/anims/magic/standing-land-to-standing-idle.fbx", pack: "locomotion", category: "locomotion", loop: false },
  { name: "Dodge Fwd",    file: "/anims/locomotion/dodge_fwd.fbx",            pack: "locomotion", category: "locomotion", loop: false },
  { name: "Dodge L",      file: "/anims/locomotion/dodge_l.fbx",              pack: "locomotion", category: "locomotion", loop: false },
  { name: "Dodge R",      file: "/anims/locomotion/dodge_r.fbx",              pack: "locomotion", category: "locomotion", loop: false },
];

/** Shared role clips from game-content studioAnimBank — shown in every era. */
export const UNIVERSAL_BANK_ANIMS: AnimationClip[] = [
  { name: "Hit Flinch",   file: "/anims/rifle/hit-reaction.fbx",             pack: "universal", category: "combat", loop: false },
  { name: "Knockdown",    file: "/anims/rifle/hit-reaction.fbx",             pack: "universal", category: "combat", loop: false },
  { name: "Get Up",       file: "/anims/magic/standing-land-to-standing-idle.fbx", pack: "universal", category: "action", loop: false },
  { name: "Death",        file: "/anims/sword_shield/death.fbx",             pack: "universal", category: "combat", loop: false },
  { name: "Cast",         file: "/anims/magic/staffattack.fbx",              pack: "universal", category: "combat", loop: false },
  { name: "Ki Charge",    file: "/anims/locomotion/plant_seed.fbx",          pack: "universal", category: "action", loop: false },
  { name: "Channel",      file: "/anims/locomotion/plant_seed.fbx",          pack: "universal", category: "action", loop: false },
  { name: "Parry",        file: "/anims/sword_shield/sword-and-shield-attack.fbx", pack: "universal", category: "combat", loop: false },
  { name: "Heavy Attack", file: "/anims/sword_shield/sword-and-shield-attack.fbx", pack: "universal", category: "combat", loop: false },
  { name: "Light Slash",  file: "/anims/sword_shield/sword-and-shield-slash.fbx",  pack: "universal", category: "combat", loop: false },
  { name: "Block",        file: "/anims/sword_shield/sword-and-shield-block.fbx",  pack: "universal", category: "combat", loop: false },
];

export const ACTION_ANIMS: AnimationClip[] = [
  { name: "Attack",            file: "/anims/mixamo/action/attack.fbx",       pack: "action", category: "action", loop: false },
  { name: "Sword Combo",       file: "/anims/mixamo/action/sword_combo.fbx",  pack: "action", category: "action", loop: false },
  { name: "Throw Object",      file: "/anims/action/throw object.fbx",            pack: "action", category: "action", loop: false },
  { name: "Battle Cry",        file: "/anims/action/standing taunt battlecry.fbx",pack: "action", category: "action", loop: false },
  { name: "Stand → Crouch",    file: "/anims/action/standing to crouch.fbx",      pack: "action", category: "action", loop: false },
  { name: "Crouch Idle",       file: "/anims/action/crouch idle.fbx",             pack: "action", category: "action", loop: true  },
  { name: "Climb Ladder",      file: "/anims/action/climbing ladder.fbx",         pack: "action", category: "action", loop: true  },
  { name: "Sitting",           file: "/anims/action/male sitting pose.fbx",       pack: "action", category: "action", loop: false },
  { name: "Look Over Shoulder",file: "/anims/action/look over shoulder.fbx",      pack: "action", category: "action", loop: false },
  { name: "Patting",           file: "/anims/action/patting.fbx",                 pack: "action", category: "action", loop: false },
  { name: "Pointing",          file: "/anims/action/pointing.fbx",                pack: "action", category: "action", loop: false },
  { name: "Reacting",          file: "/anims/action/reacting.fbx",                pack: "action", category: "action", loop: false },
  { name: "Disarmed",          file: "/anims/action/disarmed.fbx",                pack: "action", category: "action", loop: false },
  { name: "Kick",              file: "/anims/action/kick.fbx",                    pack: "action", category: "action", loop: false },
  { name: "B-Boy",             file: "/anims/action/bboy hip hop move.fbx",       pack: "action", category: "action", loop: true  },
  { name: "Hip Hop Dance",     file: "/anims/action/hip hop dancing.fbx",         pack: "action", category: "action", loop: true  },
  { name: "Running Man",       file: "/anims/action/dancing running man.fbx",     pack: "action", category: "action", loop: true  },
  { name: "Spin Combo",        file: "/anims/action/northern soul spin combo.fbx",pack: "action", category: "action", loop: false },
  { name: "Magic Heal",        file: "/anims/action/magic_heal.fbx",         pack: "action", category: "action", loop: false },
  { name: "Receive Uppercut",  file: "/anims/action/receive_uppercut.fbx",   pack: "action", category: "action", loop: false },
  { name: "Torch Stab",        file: "/anims/action/standing_torch_stab.fbx",pack: "action", category: "action", loop: false },
  { name: "Torch Attack",      file: "/anims/action/standing_torch_04.fbx",  pack: "action", category: "action", loop: false },
  { name: "Stabbing",          file: "/anims/action/stabbing.fbx",           pack: "action", category: "action", loop: false },
  { name: "Harvest Swing",     file: "/anims/action/heavy_weapon_swing.fbx", pack: "action", category: "action", loop: false },
  { name: "Stunned",           file: "/anims/action/stunned.fbx",            pack: "action", category: "action", loop: true  },
  { name: "Idle (Alt)",        file: "/anims/action/idle.fbx",               pack: "action", category: "action", loop: true  },
  { name: "Idle 3",            file: "/anims/action/idle (2).fbx",           pack: "action", category: "action", loop: true  },
  { name: "Idle 4",            file: "/anims/action/idle (3).fbx",           pack: "action", category: "action", loop: true  },
  { name: "Idle 5",            file: "/anims/action/idle (4).fbx",           pack: "action", category: "action", loop: true  },
  { name: "Idle 6",            file: "/anims/action/idle (5).fbx",           pack: "action", category: "action", loop: true  },
  { name: "Walk (Alt)",        file: "/anims/action/walking.fbx",            pack: "action", category: "action", loop: true  },
  { name: "Run (Alt)",         file: "/anims/action/running.fbx",            pack: "action", category: "action", loop: true  },
  { name: "Run To Stop",       file: "/anims/action/run to stop.fbx",        pack: "action", category: "action", loop: false },
  { name: "Jumping Up",        file: "/anims/action/jumping up.fbx",         pack: "action", category: "action", loop: false },
  { name: "Falling Idle",      file: "/anims/action/falling idle.fbx",       pack: "action", category: "action", loop: true  },
  { name: "Falling To Roll",   file: "/anims/action/falling to roll.fbx",    pack: "action", category: "action", loop: false },
  { name: "Hard Landing",      file: "/anims/action/hard landing.fbx",       pack: "action", category: "action", loop: false },
  { name: "Turn L",            file: "/anims/action/left turn.fbx",          pack: "action", category: "action", loop: false },
  { name: "Turn R",            file: "/anims/action/right turn.fbx",         pack: "action", category: "action", loop: false },
  { name: "Sneak L",           file: "/anims/action/crouched sneaking left.fbx",  pack: "action", category: "action", loop: true  },
  { name: "Sneak R",           file: "/anims/action/crouched sneaking right.fbx", pack: "action", category: "action", loop: true  },
  { name: "Cover Sneak L",     file: "/anims/action/left cover sneak.fbx",   pack: "action", category: "action", loop: true  },
  { name: "Cover Sneak R",     file: "/anims/action/right cover sneak.fbx",  pack: "action", category: "action", loop: true  },
  { name: "Stand To Cover",    file: "/anims/action/stand to cover.fbx",     pack: "action", category: "action", loop: false },
  { name: "Stand To Cover 2",  file: "/anims/action/stand to cover (2).fbx", pack: "action", category: "action", loop: false },
  { name: "Cover To Stand",    file: "/anims/action/cover to stand.fbx",     pack: "action", category: "action", loop: false },
  { name: "Cover To Stand 2",  file: "/anims/action/cover to stand (2).fbx", pack: "action", category: "action", loop: false },
];

// Shared, weapon-neutral movement library. Surfaced alongside EVERY weapon in the
// Combat tab so these clips are reusable for blending and for strafing with any
// weapon (tome / main-hand / etc.), not locked to a single pack.
// Directional dodges + aim-strafes are sourced from the (complete 4-way) Pro_Longbow
// set; their LOWER body is the intended blend target — upper body is replaced when
// composited with a weapon's pose in the engine.
export const MOVEMENT_ANIMS: AnimationClip[] = [
  { name: "Strafe L",      file: "/anims/locomotion/left strafe.fbx",           pack: "movement", category: "locomotion", loop: true  },
  { name: "Strafe L Walk", file: "/anims/locomotion/left strafe walking.fbx",   pack: "movement", category: "locomotion", loop: true  },
  { name: "Strafe R",      file: "/anims/locomotion/right strafe.fbx",          pack: "movement", category: "locomotion", loop: true  },
  { name: "Strafe R Walk", file: "/anims/locomotion/right strafe walking.fbx",  pack: "movement", category: "locomotion", loop: true  },
  { name: "Aim Strafe F",  file: "/anims/longbow/standing aim walk forward.fbx",pack: "movement", category: "locomotion", loop: true  },
  { name: "Aim Strafe B",  file: "/anims/longbow/standing aim walk back.fbx",   pack: "movement", category: "locomotion", loop: true  },
  { name: "Aim Strafe L",  file: "/anims/longbow/standing aim walk left.fbx",   pack: "movement", category: "locomotion", loop: true  },
  { name: "Aim Strafe R",  file: "/anims/longbow/standing aim walk right.fbx",  pack: "movement", category: "locomotion", loop: true  },
  { name: "Dodge Fwd",     file: "/anims/longbow/standing dodge forward.fbx",   pack: "movement", category: "locomotion", loop: false },
  { name: "Dodge Back",    file: "/anims/longbow/standing dodge backward.fbx",  pack: "movement", category: "locomotion", loop: false },
  { name: "Dodge L",       file: "/anims/longbow/standing dodge left.fbx",      pack: "movement", category: "locomotion", loop: false },
  { name: "Dodge R",       file: "/anims/longbow/standing dodge right.fbx",     pack: "movement", category: "locomotion", loop: false },
  { name: "Sneak L",       file: "/anims/action/crouched sneaking left.fbx",    pack: "movement", category: "locomotion", loop: true  },
  { name: "Sneak R",       file: "/anims/action/crouched sneaking right.fbx",   pack: "movement", category: "locomotion", loop: true  },
  { name: "Cover Sneak L", file: "/anims/action/left cover sneak.fbx",          pack: "movement", category: "locomotion", loop: true  },
  { name: "Cover Sneak R", file: "/anims/action/right cover sneak.fbx",         pack: "movement", category: "locomotion", loop: true  },
];

export const WEAPON_PACKS: AnimationPack[] = [
  {
    id: "unarmed",
    label: "Unarmed",
    weapon: "unarmed",
    anims: [
      { name: "Fight Idle",     file: "/anims/unarmed/fight_idle.fbx",     pack: "unarmed", category: "combat", weapon: "unarmed", loop: true  },
      { name: "Lead Jab",       file: "/anims/unarmed/lead_jab.fbx",       pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Punch",          file: "/anims/unarmed/punching.fbx",       pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Hook Punch",     file: "/anims/unarmed/hook_punch.fbx",     pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Flying Kick",    file: "/anims/unarmed/flying_kick.fbx",    pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Hurricane Kick", file: "/anims/unarmed/hurricane_kick.fbx", pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Armada",         file: "/anims/unarmed/armada.fbx",         pack: "unarmed", category: "combat", weapon: "unarmed", loop: false },
      { name: "Block",          file: "/anims/unarmed/center_block.fbx",   pack: "unarmed", category: "combat", weapon: "unarmed", loop: true  },
    ],
  },
  {
    id: "axe",
    label: "Great Axe",
    weapon: "axe",
    anims: [
      { name: "Idle",   file: "/anims/mixamo/axe/idle.fbx",   pack: "axe", category: "combat", weapon: "axe", loop: true  },
      { name: "Walk",   file: "/anims/mixamo/axe/walk.fbx",   pack: "axe", category: "combat", weapon: "axe", loop: true  },
      { name: "Attack", file: "/anims/mixamo/axe/attack.fbx", pack: "axe", category: "combat", weapon: "axe", loop: false },
    ],
  },
  {
    id: "sword_shield",
    label: "Sword & Shield",
    weapon: "sword_shield",
    anims: [
      { name: "Idle",    file: "/anims/mixamo/sword_shield/idle.fbx",   pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Walk",    file: "/anims/mixamo/sword_shield/walk.fbx",   pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Run",     file: "/anims/mixamo/sword_shield/run.fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Attack",  file: "/anims/mixamo/sword_shield/attack.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Strafe L",   file: "/anims/sword_shield/sword and shield strafe.fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Strafe R",   file: "/anims/sword_shield/sword and shield strafe (2).fbx",pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Block",      file: "/anims/sword_shield/sword and shield block idle.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Block Hit",  file: "/anims/sword_shield/sword and shield block.fbx",      pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 2",   file: "/anims/sword_shield/sword and shield attack (2).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 3",   file: "/anims/sword_shield/sword and shield attack (3).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Draw Sword", file: "/anims/sword_shield/draw sword 1.fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Sheath",     file: "/anims/sword_shield/sheath sword 1.fbx",  pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Death",      file: "/anims/sword_shield/sword and shield death.fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 4",   file: "/anims/sword_shield/sword and shield attack (1).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Casting",    file: "/anims/sword_shield/sword and shield casting.fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Power Up",   file: "/anims/sword_shield/sword and shield power up.fbx",   pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Slash 1",    file: "/anims/sword_shield/sword and shield slash.fbx",      pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Slash 2",    file: "/anims/sword_shield/sword and shield slash (1).fbx",  pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Slash 3",    file: "/anims/sword_shield/sword and shield slash 1.fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Idle 2",     file: "/anims/sword_shield/sword and shield idle.fbx",       pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Run 2",      file: "/anims/sword_shield/sword and shield run.fbx",        pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Run 3",      file: "/anims/sword_shield/sword and shield run (2).fbx",    pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Attack 5",   file: "/anims/sword_shield/sword and shield attack.fbx",     pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Attack 6",   file: "/anims/sword_shield/sword and shield attack (4).fbx", pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Block 2",    file: "/anims/sword_shield/sword and shield block (2).fbx",  pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: true  },
      { name: "Turn",       file: "/anims/sword_shield/sword and shield turn.fbx",       pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
      { name: "Turn 2",     file: "/anims/sword_shield/sword and shield turn (2).fbx",   pack: "sword_shield", category: "combat", weapon: "sword_shield", loop: false },
    ]
  },
  {
    id: "magic",
    label: "Magic Staff",
    weapon: "magic",
    anims: [
      { name: "Idle",       file: "/anims/mixamo/magic/idle.fbx",   pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Walk",       file: "/anims/mixamo/magic/walk.fbx",   pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Attack",     file: "/anims/mixamo/magic/attack.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Idle 2",     file: "/anims/magic/standing idle 02.fbx",               pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Run F",      file: "/anims/magic/Standing Run Forward.fbx",           pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "1H Attack",  file: "/anims/magic/Standing 1H Magic Attack 01.fbx",    pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H AoE",     file: "/anims/magic/Standing 2H Magic Area Attack 02.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Jump",       file: "/anims/magic/Standing Jump.fbx",                  pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Death",      file: "/anims/magic/Standing React Death Backward.fbx",  pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Channel",    file: "/anims/magic/spell casting.fbx",                  pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "1H Cast",    file: "/anims/magic/standing 1h cast spell 01.fbx",      pack: "magic", category: "combat", weapon: "magic", loop: false },
      // Custom staff bolt pose (baked JSON under magic/staffattack) — off-hand to staff tip.
      { name: "Staff Attack", file: "/anims/baked/magic/staffattack.json", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Cast",    file: "/anims/magic/standing 2h cast spell 01.fbx",      pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H AoE 1",   file: "/anims/magic/standing 2h magic area attack 01.fbx", pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Atk 1",   file: "/anims/magic/standing 2h magic attack 01.fbx",    pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Atk 3",   file: "/anims/magic/standing 2h magic attack 03.fbx",    pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Atk 4",   file: "/anims/magic/standing 2h magic attack 04.fbx",    pack: "magic", category: "combat", weapon: "magic", loop: false },
      // Staff-in-hand ~1.87s — use this (not the ~2.6s unarmed action idle) while staff equipped.
      { name: "Idle 3",     file: "/anims/magic/standing-idle.fbx",                  pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Walk Fwd",   file: "/anims/magic/Standing Walk Forward.fbx",          pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Walk Back",  file: "/anims/magic/Standing Walk Back.fbx",             pack: "magic", category: "combat", weapon: "magic", loop: true  },
      { name: "Turn L 90",  file: "/anims/magic/Standing Turn Left 90.fbx",          pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "Turn R 90",  file: "/anims/magic/Standing Turn Right 90.fbx",         pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "React Large",file: "/anims/magic/Standing React Large From Front.fbx",pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "React Small",file: "/anims/magic/Standing React Small From Front.fbx",pack: "magic", category: "combat", weapon: "magic", loop: false },
      // --- Two-handed crossover (great-sword stance reads as a staff caster) ---
      { name: "2H Channel",  file: "/anims/sword/great sword casting.fbx",  pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Spell",    file: "/anims/sword/spell cast.fbx",           pack: "magic", category: "combat", weapon: "magic", loop: false },
      { name: "2H Power Up", file: "/anims/sword/great sword power up.fbx",  pack: "magic", category: "combat", weapon: "magic", loop: false },
    ]
  },
  {
    id: "rifle",
    label: "Rifle",
    weapon: "rifle",
    anims: [
      // --- Idle / aim states ---
      { name: "Idle",       file: "/anims/rifle/idle.fbx",                  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Aim",        file: "/anims/rifle/idle aiming.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch",     file: "/anims/rifle/idle crouching.fbx",        pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Aim", file: "/anims/rifle/idle crouching aiming.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      // --- Controller: 8-way walk ---
      { name: "Walk F",      file: "/anims/rifle/walk forward.fbx",         pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk B",      file: "/anims/rifle/walk backward.fbx",        pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk L",      file: "/anims/rifle/walk left.fbx",            pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk R",      file: "/anims/rifle/walk right.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk Fwd L",  file: "/anims/rifle/walk forward left.fbx",    pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk Fwd R",  file: "/anims/rifle/walk forward right.fbx",   pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk Back L", file: "/anims/rifle/walk backward left.fbx",   pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Walk Back R", file: "/anims/rifle/walk backward right.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      // --- Controller: 8-way run ---
      { name: "Run F",      file: "/anims/rifle/run forward.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run B",      file: "/anims/rifle/run backward.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run L",      file: "/anims/rifle/run left.fbx",              pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run R",      file: "/anims/rifle/run right.fbx",             pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run Fwd L",  file: "/anims/rifle/run forward left.fbx",      pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run Fwd R",  file: "/anims/rifle/run forward right.fbx",     pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run Back L", file: "/anims/rifle/run backward left.fbx",     pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Run Back R", file: "/anims/rifle/run backward right.fbx",    pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      // --- Controller: 8-way sprint ---
      { name: "Sprint F",      file: "/anims/rifle/sprint forward.fbx",        pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint B",      file: "/anims/rifle/sprint backward.fbx",       pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint L",      file: "/anims/rifle/sprint left.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint R",      file: "/anims/rifle/sprint right.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint Fwd L",  file: "/anims/rifle/sprint forward left.fbx",   pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint Fwd R",  file: "/anims/rifle/sprint forward right.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint Back L", file: "/anims/rifle/sprint backward left.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Sprint Back R", file: "/anims/rifle/sprint backward right.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      // --- Controller: 8-way crouch walk ---
      { name: "Crouch Walk F",      file: "/anims/rifle/walk crouching forward.fbx",        pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk B",      file: "/anims/rifle/walk crouching backward.fbx",       pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk L",      file: "/anims/rifle/walk crouching left.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk R",      file: "/anims/rifle/walk crouching right.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk Fwd L",  file: "/anims/rifle/walk crouching forward left.fbx",   pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk Fwd R",  file: "/anims/rifle/walk crouching forward right.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk Back L", file: "/anims/rifle/walk crouching backward left.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Crouch Walk Back R", file: "/anims/rifle/walk crouching backward right.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      // --- Controller: turns + jump ---
      { name: "Turn 90 L",     file: "/anims/rifle/turn 90 left.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Turn 90 R",     file: "/anims/rifle/turn 90 right.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Crouch Turn L", file: "/anims/rifle/crouching turn 90 left.fbx", pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Crouch Turn R", file: "/anims/rifle/crouching turn 90 right.fbx",pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Jump Up",       file: "/anims/rifle/jump up.fbx",                pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Jump Loop",     file: "/anims/rifle/jump loop.fbx",              pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Jump Down",     file: "/anims/rifle/jump down.fbx",              pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      // --- Weapon skills: firing / handling ---
      { name: "Fire",          file: "/anims/rifle/firing.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Fire 2",        file: "/anims/rifle/firing 2.fbx",        pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Reload",        file: "/anims/rifle/reloading.fbx",       pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Block",         file: "/anims/rifle/block.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: true  },
      { name: "Melee Punch",   file: "/anims/rifle/punch.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Draw",          file: "/anims/rifle/draw from back.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Holster",       file: "/anims/rifle/holster.fbx",         pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Prone → Kneel", file: "/anims/rifle/prone to kneel.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Kneel → Prone", file: "/anims/rifle/kneel to prone.fbx",  pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      // --- Weapon skills: hit reactions / deaths ---
      { name: "Death Front HS", file: "/anims/rifle/death from front headshot.fbx",     pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Death Back HS",  file: "/anims/rifle/death from back headshot.fbx",      pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Death Front",    file: "/anims/rifle/death from the front.fbx",          pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Death Back",     file: "/anims/rifle/death from the back.fbx",           pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Death Right",    file: "/anims/rifle/death from right.fbx",              pack: "rifle", category: "combat", weapon: "rifle", loop: false },
      { name: "Death Crouch HS",file: "/anims/rifle/death crouching headshot front.fbx",pack: "rifle", category: "combat", weapon: "rifle", loop: false },
    ]
  },
  {
    id: "pistol",
    label: "Pistol",
    weapon: "pistol",
    anims: [
      { name: "Idle",          file: "/anims/pistol/pistol idle.fbx",          pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Walk",          file: "/anims/pistol/pistol walk.fbx",          pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run",           file: "/anims/pistol/pistol run.fbx",           pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Jump",          file: "/anims/pistol/pistol jump.fbx",          pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Strafe L",      file: "/anims/pistol/pistol strafe.fbx",        pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Strafe R",      file: "/anims/pistol/pistol strafe (2).fbx",    pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Kneel",         file: "/anims/pistol/pistol stand to kneel.fbx",pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Kneeling Idle", file: "/anims/pistol/pistol kneeling idle.fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Stand",         file: "/anims/pistol/pistol kneel to stand.fbx",pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Jump 2",        file: "/anims/pistol/pistol jump (2).fbx",            pack: "pistol", category: "combat", weapon: "pistol", loop: false },
      { name: "Walk Back",     file: "/anims/pistol/pistol walk backward.fbx",       pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run Back",      file: "/anims/pistol/pistol run backward.fbx",        pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Walk Arc",      file: "/anims/pistol/pistol walk arc.fbx",            pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Walk Arc 2",    file: "/anims/pistol/pistol walk arc (2).fbx",        pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Walk Back Arc", file: "/anims/pistol/pistol walk backward arc.fbx",   pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Walk Back Arc 2", file: "/anims/pistol/pistol walk backward arc (2).fbx", pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run Arc",       file: "/anims/pistol/pistol run arc.fbx",             pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run Arc 2",     file: "/anims/pistol/pistol run arc (2).fbx",         pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run Back Arc",  file: "/anims/pistol/pistol run backward arc.fbx",    pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Run Back Arc 2",file: "/anims/pistol/pistol run backward arc (2).fbx",pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Aim",           file: "/anims/pistol/pistol aim.fbx",                 pack: "pistol", category: "combat", weapon: "pistol", loop: true  },
      { name: "Gunplay",       file: "/anims/pistol/gunplay.fbx",                    pack: "pistol", category: "combat", weapon: "pistol", loop: false },
    ]
  },
  {
    id: "longbow",
    label: "Longbow",
    weapon: "longbow",
    anims: [
      { name: "Idle",   file: "/anims/longbow/standing idle 01.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Walk",   file: "/anims/mixamo/longbow/walk.fbx",   pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Attack", file: "/anims/mixamo/longbow/attack.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Walk B",  file: "/anims/longbow/standing walk back.fbx",        pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Run F",   file: "/anims/longbow/standing run forward.fbx",      pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Run B",   file: "/anims/longbow/standing run back.fbx",         pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Run L",   file: "/anims/longbow/standing run left.fbx",         pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Run R",   file: "/anims/longbow/standing run right.fbx",        pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Turn L",  file: "/anims/longbow/standing turn 90 left.fbx",     pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Turn R",  file: "/anims/longbow/standing turn 90 right.fbx",    pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Run Fwd Stop", file: "/anims/longbow/standing run forward stop.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Walk Fwd",     file: "/anims/longbow/standing walk forward.fbx",     pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Walk L",       file: "/anims/longbow/standing walk left.fbx",        pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Walk R",       file: "/anims/longbow/standing walk right.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Draw Arrow",   file: "/anims/longbow/standing draw arrow.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Equip Bow",    file: "/anims/longbow/standing equip bow.fbx",        pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Disarm Bow",   file: "/anims/longbow/standing disarm bow.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Aim Overdraw", file: "/anims/longbow/standing aim overdraw.fbx",     pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Aim Recoil",   file: "/anims/longbow/standing aim recoil.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Block",        file: "/anims/longbow/standing block.fbx",            pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Idle Look",    file: "/anims/longbow/standing idle 02 looking.fbx",  pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Idle Examine", file: "/anims/longbow/standing idle 03 examine.fbx",  pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Idle Unarmed", file: "/anims/longbow/unarmed idle 01.fbx",           pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Aim Walk F",   file: "/anims/longbow/standing aim walk forward.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Aim Walk B",   file: "/anims/longbow/standing aim walk back.fbx",    pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Aim Walk L",   file: "/anims/longbow/standing aim walk left.fbx",    pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Aim Walk R",   file: "/anims/longbow/standing aim walk right.fbx",   pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Dodge Fwd",    file: "/anims/longbow/standing dodge forward.fbx",    pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Dodge Back",   file: "/anims/longbow/standing dodge backward.fbx",   pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Dodge L",      file: "/anims/longbow/standing dodge left.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Dodge R",      file: "/anims/longbow/standing dodge right.fbx",      pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Dive Fwd",     file: "/anims/longbow/standing dive forward.fbx",     pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Melee Kick",   file: "/anims/longbow/standing melee kick.fbx",       pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Melee Punch",  file: "/anims/longbow/standing melee punch.fbx",      pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "React Front",  file: "/anims/longbow/standing react small from front.fbx",    pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "React Headshot", file: "/anims/longbow/standing react small from headshot.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Death Fwd",    file: "/anims/longbow/standing death forward 01.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Death Back",   file: "/anims/longbow/standing death backward 01.fbx",pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Fall Loop",    file: "/anims/longbow/fall a loop.fbx",               pack: "longbow", category: "combat", weapon: "longbow", loop: true  },
      { name: "Land To Idle", file: "/anims/longbow/fall a land to standing idle 01.fbx", pack: "longbow", category: "combat", weapon: "longbow", loop: false },
      { name: "Land To Run",  file: "/anims/longbow/fall a land to run forward.fbx",pack: "longbow", category: "combat", weapon: "longbow", loop: false },
    ]
  },
  {
    id: "sword",
    label: "2H Sword",
    weapon: "sword",
    anims: [
      // --- Idle / stance ---
      { name: "Idle",        file: "/anims/sword/great sword idle.fbx",      pack: "sword", category: "combat", weapon: "sword", loop: true  },
      { name: "Idle Alt",    file: "/anims/sword/great sword idle (2).fbx",  pack: "sword", category: "combat", weapon: "sword", loop: true  },
      // --- Controller: movement ---
      { name: "Walk",        file: "/anims/sword/great sword walk.fbx",      pack: "sword", category: "combat", weapon: "sword", loop: true  },
      { name: "Run",         file: "/anims/sword/great sword run.fbx",       pack: "sword", category: "combat", weapon: "sword", loop: true  },
      { name: "Strafe L",    file: "/anims/sword/great sword strafe.fbx",    pack: "sword", category: "combat", weapon: "sword", loop: true  },
      { name: "Strafe R",    file: "/anims/sword/great sword strafe (2).fbx",pack: "sword", category: "combat", weapon: "sword", loop: true  },
      { name: "Crouch",      file: "/anims/sword/great sword crouching.fbx", pack: "sword", category: "combat", weapon: "sword", loop: true  },
      // --- Controller: turns + jump ---
      { name: "Turn L",      file: "/anims/sword/great sword turn.fbx",      pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Turn R",      file: "/anims/sword/great sword turn (2).fbx",  pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Turn 180",    file: "/anims/sword/great sword 180 turn.fbx",  pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Jump",        file: "/anims/sword/great sword jump.fbx",      pack: "sword", category: "combat", weapon: "sword", loop: false },
      // --- Weapon skills: attacks ---
      { name: "Attack",      file: "/anims/sword/great sword attack.fbx",         pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Slash",       file: "/anims/sword/great sword slash.fbx",          pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Slash 2",     file: "/anims/sword/great sword slash (2).fbx",      pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Slash 3",     file: "/anims/sword/great sword slash (3).fbx",      pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "High Spin",   file: "/anims/sword/great sword high spin attack.fbx",pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Jump Attack", file: "/anims/sword/great sword jump attack.fbx",    pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Slide Attack",file: "/anims/sword/great sword slide attack.fbx",   pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Kick",        file: "/anims/sword/great sword kick.fbx",           pack: "sword", category: "combat", weapon: "sword", loop: false },
      // --- Weapon skills: utility / casting ---
      { name: "Power Up",    file: "/anims/sword/great sword power up.fbx",        pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Casting",     file: "/anims/sword/great sword casting.fbx",         pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Spell Cast",  file: "/anims/sword/spell cast.fbx",                  pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Block",       file: "/anims/sword/great sword blocking.fbx",        pack: "sword", category: "combat", weapon: "sword", loop: false },
      // --- Reactions / death ---
      { name: "Impact",      file: "/anims/sword/great sword impact.fbx",          pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Death",       file: "/anims/sword/two handed sword death.fbx",      pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Death Alt",   file: "/anims/sword/two handed sword death (2).fbx",  pack: "sword", category: "combat", weapon: "sword", loop: false },
      // --- Draw / equip ---
      { name: "Draw",        file: "/anims/sword/draw_great_sword.fbx",            pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "Draw Alt",    file: "/anims/sword/draw a great sword 1.fbx",        pack: "sword", category: "combat", weapon: "sword", loop: false },
      // --- Legacy combos (retained) ---
      { name: "1H Combo",    file: "/anims/sword/one hand sword combo.fbx",        pack: "sword", category: "combat", weapon: "sword", loop: false },
      { name: "2H Combo",    file: "/anims/sword/two hand sword combo.fbx",        pack: "sword", category: "combat", weapon: "sword", loop: false },
    ]
  },
  {
    id: "club",
    label: "Club",
    weapon: "club",
    anims: [
      { name: "1H Combo", file: "/anims/club/one hand club combo.fbx", pack: "club", category: "combat", weapon: "club", loop: false },
      { name: "2H Combo", file: "/anims/club/two hand club combo.fbx", pack: "club", category: "combat", weapon: "club", loop: false },
    ]
  },
  {
    id: "dual",
    label: "Dual Wield",
    weapon: "dual",
    anims: [
      { name: "Combo", file: "/anims/dual/dual weapon combo.fbx", pack: "dual", category: "combat", weapon: "dual", loop: false },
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

/** Shared Bip001 combat/loco for races whose native FBX folders were never uploaded. */
function sharedBipClips(sourceRace: string): AnimationClip[] {
  const rows: Array<[string, string, AnimationCategory, boolean]> = [
    ["Sword Idle", "/anims/sword_shield/idle.fbx", "locomotion", true],
    ["Sword Walk", "/anims/sword_shield/walk.fbx", "locomotion", true],
    ["Sword Run", "/anims/sword_shield/run.fbx", "locomotion", true],
    ["Sword Attack", "/anims/sword_shield/attack.fbx", "combat", false],
    ["Cast", "/anims/sword_shield/cast.fbx", "combat", false],
    ["Death", "/anims/sword_shield/death.fbx", "combat", false],
    ["Bow Shot", "/anims/longbow/attack.fbx", "combat", false],
  ];
  return rows.map(([name, file, category, loop]) => ({
    name,
    file,
    pack: "shared-bip001",
    category,
    loop,
    sourceRace,
    raceSpecific: true,
  }));
}

export const RACE_SPECIFIC_ANIMS: AnimationClip[] = [
  // --- High Elves (ELF) — no /assets/elves/animations tree. Shared Bip001. ---
  ...sharedBipClips("ELF"),

  // --- Dwarves (DWF) — worker FBX plus the same shared combat pack. ---
  ...sharedBipClips("DWF"),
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
    name: "Worker Idle",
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
