// ── Animation library ─────────────────────────────────────────────────────────
//
// Shared, typed index of every animation clip the game can play, grouped by the
// gameplay system it serves. Clip names use UPPER_SNAKE_CASE exactly as stored
// in the source GLB/FBX so they can be looked up by name in a Three.js
// AnimationMixer (or retargeted onto a Bip001 skeleton in the viewer).
//
// `key` is the stable game-facing identifier the rest of the systems reference
// (controller bindings, harvest action bars, skill anim bindings). Clip names
// may change as assets are re-exported; keys do not.

import { ANIM_IMPORT_2026 } from "./animImport2026";

export type AnimCategory =
  | "locomotion"
  | "traversal" // climbing, wall-jump, slide, swim
  | "swimming"
  | "survival" // harvest, plant, water, consume, chop
  | "combat"
  | "combat_sword"
  | "combat_shield"
  | "combat_unarmed"
  | "combat_throw"
  | "idle_variant"
  | "interaction"
  | "social"
  | "enemy";

export interface AnimClipDef {
  /** Stable game key referenced by controller/skill/harvest systems. */
  key: string;
  /** Source clip name as stored in the GLB/FBX (UPPER_SNAKE_CASE). */
  clip: string;
  category: AnimCategory;
  loop: boolean;
  /** Seconds; omitted for looping clips. */
  duration?: number;
  label?: string;
  /**
   * Baked Bip001 clip path under `/anims/baked` (no `.json`). Set ONLY when a
   * real retargeted asset exists on disk for this entry. Consumed by:
   *   • the `/world` in-world anim test panel (plays it on the live character),
   *   • the `/game` Animations codex (flags "has asset" vs "no asset" vs drift),
   *   • `validate-anim-catalog` (fails if the path has no baked JSON).
   * Entries without `baked` are catalog placeholders (no asset yet).
   */
  baked?: string;
}

export const ANIM_LIBRARY: AnimClipDef[] = [
  // ── Locomotion ──────────────────────────────────────────────────────────────
  { key: "idle", clip: "IDLE", category: "locomotion", loop: true, label: "Idle", baked: "locomotion/idle" },
  { key: "walk", clip: "WALK", category: "locomotion", loop: true, label: "Walk", baked: "locomotion/walking" },
  { key: "run", clip: "RUN", category: "locomotion", loop: true, label: "Run", baked: "mixamo/locomotion/running" },
  // `locomotion/running` is a 2.53s roll (pelvis flips ~141°), not a run. Kept as Dodge Roll.
  { key: "dodge_roll", clip: "ROLL", category: "locomotion", loop: false, duration: 2.53, label: "Dodge Roll", baked: "locomotion/running" },
  { key: "walk_carry", clip: "WALK_CARRY", category: "locomotion", loop: true, label: "Carry Walk" },
  // Unfocused left/right (not aim-lock). Run-tier ~0.7s, walk-tier ~1.0s.
  { key: "strafe_left", clip: "LEFT_STRAFE", category: "locomotion", loop: true, duration: 0.7, label: "Strafe Left (Run)", baked: "locomotion/left strafe" },
  { key: "strafe_right", clip: "RIGHT_STRAFE", category: "locomotion", loop: true, duration: 0.7, label: "Strafe Right (Run)", baked: "locomotion/right strafe" },
  { key: "strafe_left_walk", clip: "LEFT_STRAFE_WALK", category: "locomotion", loop: true, duration: 1.0, label: "Strafe Left (Walk)", baked: "locomotion/left strafe walking" },
  { key: "strafe_right_walk", clip: "RIGHT_STRAFE_WALK", category: "locomotion", loop: true, duration: 1.0, label: "Strafe Right (Walk)", baked: "locomotion/right strafe walking" },
  { key: "turn_left", clip: "LEFT_TURN_90", category: "locomotion", loop: false, duration: 0.9, label: "Turn Left", baked: "locomotion/left turn 90" },
  { key: "turn_right", clip: "RIGHT_TURN_90", category: "locomotion", loop: false, duration: 0.93, label: "Turn Right", baked: "locomotion/right turn 90" },
  { key: "jump", clip: "JUMP", category: "locomotion", loop: false, duration: 1.83, label: "Jump", baked: "locomotion/jump" },
  { key: "jump_start", clip: "JUMP_START", category: "locomotion", loop: false, duration: 0.9, label: "Jump Start", baked: "uploads/locomotion/jump_forward" },
  { key: "jump_air", clip: "JUMP_AIR", category: "locomotion", loop: true, label: "Jump Air", baked: "locomotion/jump" },
  // Double jump when not near a wall: play front_flip from t=0, then blend into jump_air/fall.
  { key: "front_flip", clip: "FRONT_FLIP", category: "locomotion", loop: false, duration: 1.67, label: "Front Flip (Double Jump)", baked: "locomotion/front flip" },
  { key: "double_jump", clip: "DOUBLE_JUMP", category: "locomotion", loop: false, duration: 1.67, label: "Double Jump", baked: "locomotion/front flip" },
  { key: "fall", clip: "FALL", category: "locomotion", loop: true, label: "Fall", baked: "locomotion/jump" },
  { key: "land", clip: "LAND", category: "locomotion", loop: false, duration: 1.83, label: "Land", baked: "locomotion/jump" },
  { key: "land_normal", clip: "LAND_NORMAL", category: "locomotion", loop: false, duration: 2.67, label: "Land Soft", baked: "uploads/locomotion/stop_walking" },
  // Medium hard land (no damage) — use wall_jump_land pose; not a roll, not a hurt.
  { key: "land_hard", clip: "LAND_HARD", category: "locomotion", loop: false, duration: 2.0, label: "Hard Land (No Damage)", baked: "locomotion/jump" },
  { key: "land_roll", clip: "LAND_ROLL", category: "locomotion", loop: false, duration: 0.7, label: "Land Roll", baked: "uploads/locomotion/jump_forward" },
  { key: "land_hurt", clip: "LAND_HURT", category: "locomotion", loop: false, duration: 2.5, label: "Land Hurt (Damage)", baked: "uploads/locomotion/Jumping_Down_1" },
  // Faces +Z with the rest of the loco set. Do NOT use uploads_2026_06/locomotion/running
  // (misoriented bake — moonwalks / spins when body faces travel heading).
  { key: "sprint", clip: "SPRINT", category: "locomotion", loop: true, label: "Sprint", baked: "mixamo/locomotion/running" },

  // ── Water locomotion (basic set for ALL characters — race GLB Bip001 bake) ──
  // Race GLB has a real `swim` clip (separate from ground `crawl`).
  // Swim: no Bip001 swim stroke is baked yet (locomotion/swimming is Mixamo-rigged, needs retarget).
  // locomotion/swim, swim_fast, tread_water and crawl are all the same crawl motion, so use real treading-water.
  { key: "swim", clip: "SWIM", category: "locomotion", loop: true, duration: 3.0, label: "Swim (tread until stroke is retargeted)", baked: "locomotion/treading-water" },
  { key: "swim_fast", clip: "SWIM_FAST", category: "locomotion", loop: true, duration: 3.0, label: "Swim Fast (tread until stroke is retargeted)", baked: "locomotion/treading-water" },
  { key: "tread_water", clip: "TREAD_WATER", category: "locomotion", loop: true, duration: 3.0, label: "Tread Water", baked: "locomotion/treading-water" },
  { key: "dive_in", clip: "DIVE_IN", category: "locomotion", loop: false, duration: 1.83, label: "Dive Into Water", baked: "locomotion/dive_in" },
  { key: "fall_in", clip: "FALL_IN", category: "locomotion", loop: false, duration: 1.83, label: "Fall Into Water", baked: "locomotion/fall_in" },
  { key: "run_to_fall", clip: "RUN_TO_FALL", category: "locomotion", loop: false, duration: 1.83, label: "Run To Fall (Water)", baked: "locomotion/run_to_fall" },
  { key: "run_to_dive_in", clip: "RUN_TO_DIVE_IN", category: "locomotion", loop: false, duration: 1.83, label: "Run To Dive In", baked: "locomotion/run_to_dive_in" },
  // Haul out of water onto shore / edge (climbup_1m family).
  { key: "swim_to_edge", clip: "SWIM_TO_EDGE", category: "locomotion", loop: false, duration: 4.0, label: "Swim To Edge / Exit Water", baked: "locomotion/swim_to_edge" },

  // ── Pack-specific locomotion keys (universal defaults via animDefaults.ts) ─
  // Staff-in-hand idle (~1.87s). Do NOT use the ~2.6s unarmed/action idle while staff is equipped.
  { key: "magic_idle", clip: "MAGIC_IDLE", category: "locomotion", loop: true, duration: 1.87, label: "Magic Idle (Staff)", baked: "magic/standing-idle" },
  // Alternate staff idle (fishing hold) — mixes with magic_idle so mage stance isn't static.
  { key: "staff_idle", clip: "STAFF_IDLE", category: "idle_variant", loop: true, label: "Staff Idle (Fishing Hold)", baked: "uploads_2026_06/survival/fishing idle" },
  { key: "magic_run", clip: "MAGIC_RUN", category: "locomotion", loop: true, label: "Magic Run", baked: "magic/standing-run-forward" },
  { key: "magic_cast", clip: "MAGIC_CAST", category: "combat", loop: false, duration: 1.2, label: "Cast Spell", baked: "magic/staffattack" },
  // Custom staff bolt pose: off-hand lifts/extends toward staff tip as if firing bolts from the top.
  { key: "staffattack", clip: "STAFFATTACK", category: "combat", loop: false, duration: 1.05, label: "Staff Attack (Bolt)", baked: "magic/staffattack" },
  // Local heavy-pack bakes under longbow/ (staged from grudges/heavy/anim/bow).
  { key: "bow_idle", clip: "BOW_IDLE", category: "locomotion", loop: true, label: "Bow Idle", baked: "longbow/aim-idle" },
  { key: "bow_run", clip: "BOW_RUN", category: "locomotion", loop: true, label: "Bow Run", baked: "longbow/run-forward" },
  { key: "bow_shot", clip: "BOW_SHOT", category: "combat", loop: false, duration: 0.7, label: "Bow Shot", baked: "longbow/recoil" },
  { key: "bow_walk_fwd", clip: "BOW_WALK_FWD", category: "locomotion", loop: true, label: "Bow Walk Fwd", baked: "longbow/walk-forward" },
  { key: "bow_aim_walk_fwd", clip: "BOW_AIM_WALK_FWD", category: "locomotion", loop: true, label: "Bow Aim Walk Fwd", baked: "longbow/aim-walk-forward" },
  { key: "strafe_left", clip: "LEFT_STRAFE", category: "locomotion", loop: true, label: "Strafe Left", baked: "locomotion/left strafe" },
  { key: "strafe_right", clip: "RIGHT_STRAFE", category: "locomotion", loop: true, label: "Strafe Right", baked: "locomotion/right strafe" },
  { key: "strafe_left_walk", clip: "LEFT_STRAFE_WALK", category: "locomotion", loop: true, label: "Strafe L Walk", baked: "locomotion/left strafe walking" },
  { key: "strafe_right_walk", clip: "RIGHT_STRAFE_WALK", category: "locomotion", loop: true, label: "Strafe R Walk", baked: "locomotion/right strafe walking" },
  { key: "turn_left", clip: "LEFT_TURN_90", category: "locomotion", loop: false, duration: 0.9, label: "Turn Left", baked: "locomotion/left turn 90" },
  { key: "turn_right", clip: "RIGHT_TURN_90", category: "locomotion", loop: false, duration: 0.93, label: "Turn Right", baked: "locomotion/right turn 90" },
  { key: "jump", clip: "JUMP", category: "locomotion", loop: false, duration: 1.83, label: "Jump", baked: "locomotion/jump" },
  { key: "front_flip", clip: "FRONT_FLIP", category: "locomotion", loop: false, duration: 1.67, label: "Front Flip", baked: "uploads/locomotion/Front_Flip" },

  // ── Shared movement layer (weapon-neutral strafe / aim-strafe / dodge / sneak) ─
  { key: "aim_strafe_b", clip: "AIM_STRAFE_B", category: "locomotion", loop: true, label: "Aim Strafe Back", baked: "longbow/standing aim walk back" },
  { key: "aim_strafe_l", clip: "AIM_STRAFE_L", category: "locomotion", loop: true, label: "Aim Strafe Left", baked: "longbow/standing aim walk left" },
  { key: "aim_strafe_r", clip: "AIM_STRAFE_R", category: "locomotion", loop: true, label: "Aim Strafe Right", baked: "longbow/standing aim walk right" },
  { key: "dodge_fwd", clip: "DODGE_FWD", category: "locomotion", loop: false, duration: 1, label: "Step Dodge Forward", baked: "longbow/standing dodge forward" },
  { key: "dodge_back", clip: "DODGE_BACK", category: "locomotion", loop: false, duration: 1.63, label: "Step Dodge Back", baked: "longbow/standing dodge backward" },
  { key: "dodge_l", clip: "DODGE_L", category: "locomotion", loop: false, duration: 0.97, label: "Step Dodge Left", baked: "longbow/standing dodge left" },
  { key: "dodge_r", clip: "DODGE_R", category: "locomotion", loop: false, duration: 0.97, label: "Step Dodge Right", baked: "longbow/standing dodge right" },
  { key: "sneak_l", clip: "SNEAK_L", category: "locomotion", loop: true, label: "Sneak Left", baked: "uploads/locomotion/crouched_sneaking_left" },
  { key: "sneak_r", clip: "SNEAK_R", category: "locomotion", loop: true, label: "Sneak Right", baked: "uploads/locomotion/crouched_sneaking_right" },
  { key: "cover_sneak_l", clip: "COVER_SNEAK_L", category: "locomotion", loop: true, label: "Cover Sneak L", baked: "uploads/locomotion/left_cover_sneak" },
  { key: "cover_sneak_r", clip: "COVER_SNEAK_R", category: "locomotion", loop: true, label: "Cover Sneak R", baked: "uploads/locomotion/right_cover_sneak" },
  { key: "stand_to_cover", clip: "STAND_TO_COVER", category: "interaction", loop: false, duration: 1.13, label: "Stand To Cover", baked: "uploads/locomotion/stand_to_cover" },
  { key: "cover_to_stand", clip: "COVER_TO_STAND", category: "interaction", loop: false, duration: 1.4, label: "Cover To Stand", baked: "uploads/locomotion/Cover_To_Stand" },
  { key: "crouch_idle", clip: "CROUCH_IDLE", category: "locomotion", loop: true, label: "Crouch Idle", baked: "uploads/action/Crouch_Idle" },
  { key: "ascend_stairs", clip: "ASCEND_STAIRS", category: "locomotion", loop: true, label: "Ascend Stairs", baked: "uploads/action/Long_Step_Forward" },

  // ── Swimming (proxies until dedicated Mixamo swim clips are staged + baked) ─
  { key: "swim", clip: "SWIM", category: "swimming", loop: true, label: "Swim (tread until stroke is retargeted)", baked: "locomotion/treading-water" },
  { key: "swim_fast", clip: "SWIM_FAST", category: "swimming", loop: true, label: "Swim (fast, tread until stroke is retargeted)", baked: "locomotion/treading-water" },
  { key: "tread_water", clip: "TREAD_WATER", category: "swimming", loop: true, label: "Tread Water", baked: "locomotion/treading-water" },

  // ── Pack-specific locomotion keys (kebab SSOT — matches grudge-game bakes) ─
  { key: "magic_idle", clip: "MAGIC_IDLE", category: "locomotion", loop: true, label: "Magic Idle", baked: "magic/standing-idle" },
  { key: "magic_run", clip: "MAGIC_RUN", category: "locomotion", loop: true, label: "Magic Run", baked: "magic/standing-run-forward" },
  { key: "magic_cast", clip: "MAGIC_CAST", category: "combat", loop: false, duration: 1.2, label: "Cast Spell", baked: "magic/staffattack" },
  { key: "magic_cast_2h", clip: "MAGIC_CAST_2H", category: "combat", loop: false, duration: 1.05, label: "Cast Spell (2H)", baked: "magic/staffattack" },
  { key: "bow_idle", clip: "BOW_IDLE", category: "locomotion", loop: true, label: "Bow Idle", baked: "longbow/aim-idle" },
  { key: "bow_run", clip: "BOW_RUN", category: "locomotion", loop: true, label: "Bow Run", baked: "longbow/run-forward" },
  { key: "bow_shot", clip: "BOW_SHOT", category: "combat", loop: false, duration: 0.5, label: "Bow Shot", baked: "longbow/recoil" },
  { key: "bow_walk_fwd", clip: "BOW_WALK_FWD", category: "locomotion", loop: true, label: "Bow Walk Fwd", baked: "longbow/walk-forward" },
  { key: "bow_aim_walk_fwd", clip: "BOW_AIM_WALK_FWD", category: "locomotion", loop: true, label: "Bow Aim Walk Fwd", baked: "longbow/aim-walk-forward" },

  // ── Greatsword / 2H sword locomotion ────────────────────────────────────────
  // Strong default stance idle — included in the shared idle-variety pool (best practice).
  { key: "gs_idle", clip: "GS_IDLE", category: "idle_variant", loop: true, label: "GS Idle (Stance)", baked: "sword/great sword idle" },
  { key: "gs_walk", clip: "GS_WALK", category: "locomotion", loop: true, label: "2H Sword Walk", baked: "sword/great sword walk" },
  // Focused walk-back still facing the target (soft-lock / hard focus on). Not a forward run.
  { key: "gs_run", clip: "GS_RUN", category: "locomotion", loop: true, duration: 0.73, label: "Focus Walk Back", baked: "sword/great sword run" },
  { key: "focus_walk_back", clip: "FOCUS_WALK_BACK", category: "locomotion", loop: true, duration: 0.73, label: "Focus Walk Back", baked: "sword/great sword run" },

  // ── Axe locomotion (Mixamo axe pack) ────────────────────────────────────────
  // Axe pack not baked yet — reuse great-sword locomotion until axe/* clips land.
  { key: "axe_idle_loco", clip: "AXE_IDLE", category: "locomotion", loop: true, label: "Axe Idle", baked: "sword/great sword idle" },
  { key: "axe_walk_loco", clip: "AXE_WALK", category: "locomotion", loop: true, label: "Axe Walk", baked: "sword/great sword walk" },

  // ── Magic locomotion ────────────────────────────────────────────────────────
  // Walk band for ANY staff (and mage pack) — see apiWeaponLoco STAFF/WAND/TOME.
  { key: "magic_walk_fwd", clip: "MAGIC_WALK_FWD", category: "locomotion", loop: true, label: "Magic Walk (Staff)", baked: "magic/standing-walk-forward" },

  // ── Rifle / gun (GUN weapon type) — heavy pack bakes under rifle/ ────────────
  { key: "rifle_idle_loco", clip: "RIFLE_IDLE", category: "locomotion", loop: true, label: "Rifle Idle", baked: "rifle/rifle-aiming-idle" },
  { key: "rifle_walk_fwd", clip: "RIFLE_WALK_FWD", category: "locomotion", loop: true, label: "Rifle Walk Fwd", baked: "rifle/walking" },
  { key: "rifle_run_fwd", clip: "RIFLE_RUN_FWD", category: "locomotion", loop: true, label: "Rifle Run Fwd", baked: "rifle/rifle-run" },
  { key: "rifle_fire", clip: "RIFLE_FIRE", category: "combat", loop: false, duration: 0.27, label: "Rifle Fire", baked: "rifle/firing-rifle" },
  { key: "rifle_fire_2", clip: "RIFLE_FIRE_2", category: "combat", loop: false, duration: 0.27, label: "Rifle Fire 2", baked: "rifle/firing-rifle" },
  { key: "rifle_reload", clip: "RIFLE_RELOAD", category: "combat", loop: false, duration: 3.3, label: "Reload Gun", baked: "rifle/reloading" },
  { key: "rifle_melee", clip: "RIFLE_MELEE", category: "combat", loop: false, duration: 0.43, label: "Rifle Melee", baked: "rifle/hit-reaction" },

  // ── Traversal (climb / wall / slide — locomotionAtlas.ts is SSOT) ───────────
  { key: "climb_short_ledge", clip: "CLIMB_SHORT_LEDGE", category: "traversal", loop: false, duration: 1.8, label: "Short Ledge Vault (≤2m)", baked: "uploads_2026_06/traversal/sprint to wall climb" },
  // Held loop while latched on a tall wall (>2m). Distinct from wall_climb short vault.
  { key: "wall_climb_loop", clip: "WALL_CLIMB_LOOP", category: "traversal", loop: true, label: "Wall Climb Loop (Tall)", baked: "uploads/locomotion/treeclimbing" },
  { key: "wall_run", clip: "WALL_RUN", category: "traversal", loop: true, label: "Wall Run", baked: "uploads/locomotion/Wall_Run_3" },
  // Intro has a 180° mount turn (only if facing wrong); last ~0.5s is the real climb loop.
  // Runtime loops only [duration-0.5, duration] so we never spin the player mid-climb.
  { key: "climb_ladder", clip: "CLIMBING_LADDER", category: "traversal", loop: true, duration: 0.77, label: "Climb Ladder", baked: "uploads/locomotion/Climbing_Ladder" },
  // Top portion of a climb (haul onto the ledge) AND getting out of water onto a surface.
  { key: "climbup_1m", clip: "CLIMBUP 1M", category: "traversal", loop: false, duration: 4.0, label: "Climb Top-Out / Water Exit", baked: "locomotion/climbing_to_top" },
  // Alias for mantle / top-out — prefers climbup_1m motion on race characters.
  { key: "climb_to_top", clip: "CLIMBING_TO_TOP", category: "traversal", loop: false, duration: 4.0, label: "Mantle / Top-Out", baked: "locomotion/climbing_to_top" },
  // Kick off wall climb — Left Alt while climbing (not Space ground jump).
  { key: "wall_jump_start", clip: "NINJAJUMP_START", category: "traversal", loop: false, duration: 1.27, label: "Wall Jump Off Climb", baked: "uploads/locomotion/Jump_From_Wall" },
  { key: "wall_hang_idle", clip: "NINJAJUMP_IDLE", category: "traversal", loop: true, label: "Wall Hang", baked: "uploads/locomotion/Free_Hang_Hop_Left" },
  // Scorpion/Link-style spear grab-throw (~4.3s on race GLBs). Phases: cast projectile
  // → hook → pull (stun target) → over-shoulder throw arc. Not a wall-latch climb clip.
  { key: "wall_grab", clip: "WALL_GRAB", category: "combat", loop: false, duration: 1.27, label: "Spear Grab Throw", baked: "uploads/locomotion/Jump_From_Wall" },
  { key: "spear_grab", clip: "SPEAR_GRAB", category: "combat", loop: false, duration: 1.27, label: "Spear Grab Throw", baked: "uploads/locomotion/Jump_From_Wall" },
  // Hard landing / medium fall (little→high, no fall damage). GLB name wall_jump_land (~2s).
  { key: "wall_jump_land", clip: "NINJAJUMP_LAND", category: "locomotion", loop: false, duration: 2.0, label: "Hard Land (No Damage)", baked: "locomotion/jump" },
  // Complete slide clip (~1.53s). Runtime freezes at t≈1.0s for the whole physics
  // slide (sprint + Left Alt). Duration/speed from entry speed, slope angle, gravity.
  { key: "slide_start", clip: "SLIDE_START", category: "traversal", loop: false, duration: 1.53, label: "Slide (Complete)", baked: "uploads/locomotion/trip_Running_Slide" },
  { key: "slide_loop", clip: "SLIDE_LOOP", category: "traversal", loop: true, label: "Slide (held pose)", baked: "uploads/locomotion/trip_Running_Slide" },
  // Quick roll (~1.4s) — light armor rolling dodge (not a slide recover). GLB name: slide_exit.
  { key: "slide_exit", clip: "SLIDE_EXIT", category: "combat", loop: false, duration: 8.33, label: "Quick Roll", baked: "uploads/locomotion/Getting_Up" },
  { key: "quick_roll", clip: "QUICK_ROLL", category: "combat", loop: false, duration: 2.53, label: "Quick Roll (Light Armor)", baked: "locomotion/running" },
  // Canonical crawl — same motion as the mislabeled GLB/export "swim" clip.
  { key: "crawl", clip: "CRAWLING", category: "locomotion", loop: true, duration: 1.8, label: "Crawl", baked: "locomotion/crawl" },
  // ── Cover / sneak / crouch (basic loco — Left Ctrl near walls) ─────────────
  { key: "stand_to_cover", clip: "STAND_TO_COVER", category: "locomotion", loop: false, duration: 1.13, label: "Enter Cover", baked: "locomotion/stand_to_cover" },
  { key: "cover_to_stand", clip: "COVER_TO_STAND", category: "locomotion", loop: false, duration: 1.4, label: "Exit Cover", baked: "locomotion/cover_to_stand" },
  { key: "crouch_idle", clip: "CROUCH_IDLE", category: "locomotion", loop: true, duration: 1.67, label: "Crouch Idle (Cover)", baked: "locomotion/crouch_idle" },
  { key: "sneak_l", clip: "SNEAK_L", category: "locomotion", loop: true, duration: 1.27, label: "Sneak Left", baked: "locomotion/sneak_l" },
  { key: "sneak_r", clip: "SNEAK_R", category: "locomotion", loop: true, duration: 1.1, label: "Sneak Right", baked: "locomotion/sneak_r" },
  { key: "cover_sneak_l", clip: "COVER_SNEAK_L", category: "locomotion", loop: true, duration: 1.13, label: "Cover Peek Left", baked: "locomotion/cover_sneak_l" },
  { key: "cover_sneak_r", clip: "COVER_SNEAK_R", category: "locomotion", loop: true, duration: 1.13, label: "Cover Peek Right", baked: "locomotion/cover_sneak_r" },
  { key: "weapon_swing", clip: "WEAPON_SWING", category: "combat", loop: false, duration: 5.2, label: "Heavy Swing", baked: "action/heavy_weapon_swing" },
  // ── Directional dodges (locomotion, ALL characters) ─────────────────────────
  // Double-tap W/A/S/D (or arrows). Shared Bip001 baked from race GLB clips.
  { key: "dodge_fwd", clip: "DODGE_FWD", category: "locomotion", loop: false, duration: 1.0, label: "Step Dodge Forward", baked: "locomotion/dodge_fwd" },
  { key: "dodge_back", clip: "DODGE_BACK", category: "locomotion", loop: false, duration: 1.6, label: "Step Dodge Back", baked: "locomotion/dodge_back" },
  { key: "dodge_l", clip: "DODGE_L", category: "locomotion", loop: false, duration: 1.0, label: "Step Dodge Left", baked: "locomotion/dodge_l" },
  { key: "dodge_r", clip: "DODGE_R", category: "locomotion", loop: false, duration: 1.0, label: "Step Dodge Right", baked: "locomotion/dodge_r" },
  // Aliases kept for older bindings / AI (map to the same baked paths).
  { key: "dodge_roll_f", clip: "DODGE_ROLL_F", category: "locomotion", loop: false, duration: 1.0, label: "Dodge Forward", baked: "locomotion/dodge_fwd" },
  { key: "dodge_roll_b", clip: "DODGE_ROLL_B", category: "locomotion", loop: false, duration: 1.6, label: "Dodge Back", baked: "locomotion/dodge_back" },
  { key: "dodge_roll_l", clip: "DODGE_ROLL_L", category: "locomotion", loop: false, duration: 1.0, label: "Dodge Left", baked: "locomotion/dodge_l" },
  { key: "dodge_roll_r", clip: "DODGE_ROLL_R", category: "locomotion", loop: false, duration: 1.0, label: "Dodge Right", baked: "locomotion/dodge_r" },
  // ── Pistol locomotion + combat ───────────────────────────────────────────────
  { key: "pistol_idle_loco", clip: "PISTOL_IDLE", category: "locomotion", loop: true, label: "Pistol Idle", baked: "pistol/pistol idle" },
  { key: "pistol_walk", clip: "PISTOL_WALK", category: "locomotion", loop: true, label: "Pistol Walk", baked: "pistol/pistol walk" },
  { key: "pistol_run", clip: "PISTOL_RUN", category: "locomotion", loop: true, label: "Pistol Run", baked: "pistol/pistol run" },
  { key: "pistol_aim", clip: "PISTOL_AIM", category: "locomotion", loop: true, label: "Pistol Aim", baked: "pistol/pistol aim" },
  { key: "pistol_gunplay", clip: "PISTOL_GUNPLAY", category: "combat", loop: false, duration: 0.2, label: "Pistol Gunplay", baked: "pistol/gunplay" },

  // ── Traversal (climb / wall / slide) ─────────────────────────────────────────
  { key: "climb_ladder", clip: "CLIMBING_LADDER", category: "traversal", loop: true, label: "Climb Ladder", baked: "uploads/locomotion/Climbing_Ladder" },
  { key: "climbup_1m", clip: "CLIMBUP 1M", category: "traversal", loop: false, duration: 4, label: "Climb Up", baked: "uploads/locomotion/Climbing_To_Top" },
  { key: "climb_to_top", clip: "CLIMBING_TO_TOP", category: "traversal", loop: false, duration: 4, label: "Mantle", baked: "uploads/locomotion/Climbing_To_Top" },
  { key: "wall_jump_start", clip: "NINJAJUMP_START", category: "traversal", loop: false, duration: 1.27, label: "Wall Jump", baked: "uploads/locomotion/Jump_From_Wall" },
  { key: "wall_hang_idle", clip: "NINJAJUMP_IDLE", category: "traversal", loop: true, label: "Wall Hang", baked: "uploads/locomotion/Free_Hang_Hop_Left" },
  { key: "wall_grab", clip: "WALL_GRAB", category: "traversal", loop: false, duration: 2, label: "Wall Grab", baked: "uploads/locomotion/hard_landing" },
  { key: "wall_climb_loop", clip: "TREECLIMBING", category: "traversal", loop: true, label: "Wall Climb Loop", baked: "uploads/locomotion/Climbing_Ladder" },
  { key: "wall_jump_land", clip: "NINJAJUMP_LAND", category: "traversal", loop: false, duration: 2, label: "Wall Land", baked: "uploads/locomotion/hard_landing" },
  { key: "slide_start", clip: "SLIDE_START", category: "traversal", loop: false, duration: 1.53, label: "Slide Start", baked: "uploads/locomotion/trip_Running_Slide" },
  { key: "slide_loop", clip: "SLIDE_LOOP", category: "traversal", loop: true, label: "Slide (loop)", baked: "uploads/locomotion/trip_Running_Slide" },
  { key: "slide_exit", clip: "SLIDE_EXIT", category: "traversal", loop: false, duration: 1.4, label: "Slide Exit", baked: "uploads/locomotion/Quick_Roll_To_Run" },
  { key: "crawl", clip: "CRAWLING", category: "traversal", loop: true, label: "Crawl", baked: "uploads/locomotion/Crawling" },
  { key: "swim_edge_exit", clip: "SWIM_EDGE_EXIT", category: "swimming", loop: false, duration: 4, label: "Climb From Water", baked: "uploads/locomotion/Climbing_To_Top" },

  // ── Survival / Harvest (Human Crafting FREE → Bip001 via bake-crafting-anims.mjs) ─
  { key: "harvest", clip: "HARVEST", category: "survival", loop: false, duration: 1.0, label: "Harvest / Gather", baked: "crafting/gathering/HumanM@Gathering01" },
  { key: "harvest_b", clip: "HARVEST_B", category: "survival", loop: false, duration: 1.0, label: "Harvest B", baked: "crafting/gathering/HumanM@Gathering02" },
  { key: "harvest_c", clip: "HARVEST_C", category: "survival", loop: false, duration: 1.0, label: "Harvest C", baked: "crafting/gathering/HumanM@Gathering03" },
  { key: "chop_tree", clip: "TREECHOPPING", category: "survival", loop: false, duration: 1.0, label: "Chop Tree", baked: "crafting/hammering/HumanM@HammeringGround01_R - Loop" },
  { key: "mine", clip: "MINING", category: "survival", loop: false, duration: 0.97, label: "Mine (ground)", baked: "crafting/mining/HumanM@MiningOneHand01_R - Ground" },
  { key: "mine_wall", clip: "MINING_WALL", category: "survival", loop: false, duration: 0.97, label: "Mine (wall)", baked: "crafting/mining/HumanM@MiningOneHand01_R - Wall" },
  // Kneel/work hands clip — used as Apply Bandage AND Reload Gun (shared body motion).
  // Race GLB plant_seed — cast-timer windup (slowed by skill extend) + bandage/reload.
  { key: "plant_seed", clip: "PLANT SEED", category: "combat", loop: false, duration: 5.53, label: "Cast Timer / Work Hands", baked: "locomotion/plant_seed" },
  { key: "cast_timer", clip: "CAST_TIMER", category: "combat", loop: false, duration: 5.53, label: "Cast Timer (plant_seed)", baked: "locomotion/plant_seed" },
  { key: "apply_bandage", clip: "APPLY_BANDAGE", category: "survival", loop: false, duration: 5.53, label: "Apply Bandage", baked: "locomotion/plant_seed" },
  { key: "reload_gun", clip: "RELOAD_GUN", category: "combat", loop: false, duration: 5.53, label: "Reload Gun", baked: "uploads/action/crafting" },
  { key: "watering", clip: "WATERING", category: "survival", loop: true, label: "Farm plow loop", baked: "crafting/farming/HumanM@FarmingWithPlow01_R - Loop" },
  { key: "farm_begin", clip: "FARM_BEGIN", category: "survival", loop: false, duration: 0.67, label: "Farm Begin", baked: "crafting/farming/HumanM@FarmingWithPlow01_R - Begin" },
  { key: "farm_stop", clip: "FARM_STOP", category: "survival", loop: false, duration: 0.67, label: "Farm Stop", baked: "crafting/farming/HumanM@FarmingWithPlow01_R - Stop" },
  // Consumables that need a kneel/work hands pose use apply_bandage (plant_seed motion).
  { key: "consume", clip: "CONSUME", category: "survival", loop: false, duration: 5.53, label: "Consume / Bandage", baked: "uploads/action/crafting" },
  { key: "open_chest", clip: "CHEST OPEN", category: "interaction", loop: false, duration: 1.5, label: "Open Chest" },
  { key: "crafting", clip: "CRAFTING", category: "interaction", loop: true, label: "Craft / Hammer", baked: "crafting/hammering/HumanM@HammeringGround01_R - Loop" },
  { key: "hammer_begin", clip: "HAMMER_BEGIN", category: "interaction", loop: false, duration: 1.07, label: "Hammer Begin", baked: "crafting/hammering/HumanM@HammeringGround01_R - Begin" },
  { key: "fishing_cast", clip: "FISHING_CAST", category: "survival", loop: false, duration: 1.3, label: "Fishing Throw", baked: "crafting/fishing/HumanM@FishingThrow01" },
  { key: "fishing_idle", clip: "FISHING_IDLE", category: "survival", loop: true, label: "Fishing Loop", baked: "crafting/fishing/HumanM@Fishing01 - Loop" },
  { key: "fishing_fight", clip: "FISHING_FIGHT", category: "survival", loop: true, label: "Fishing Fight", baked: "crafting/fishing/HumanM@FishingFighting01" },
  { key: "fishing_pull", clip: "FISHING_PULL", category: "survival", loop: false, duration: 1.57, label: "Fishing Pull Out", baked: "crafting/fishing/HumanM@FishingPullOut01" },

  // ── Unarmed combat ───────────────────────────────────────────────────────────
  { key: "unarmed_punch", clip: "UNARMED_PUNCH", category: "combat_unarmed", loop: false, duration: 1.0, label: "Punch", baked: "unarmed/punching" },
  { key: "unarmed_hook", clip: "MELEE_HOOK", category: "combat_unarmed", loop: false, duration: 2.17, label: "Hook", baked: "unarmed/hook_punch" },
  { key: "unarmed_hook_recovery", clip: "MELEE_HOOK_REC", category: "combat_unarmed", loop: false, duration: 0.3 },
  // MMB knock-up — pure uppercut (not a "heavy finisher" substitute).
  { key: "unarmed_uppercut", clip: "SURPRISE_UPPERCUT", category: "combat_unarmed", loop: false, duration: 2.77, label: "Uppercut", baked: "uploads/combat/1Surprise_Uppercut" },
  { key: "unarmed_spin", clip: "NORTHERN_SOUL_SPIN", category: "combat_unarmed", loop: false, duration: 8.83, label: "Spin Kick", baked: "action/northern soul spin combo" },
  { key: "throw_overhand", clip: "OVERHAND THROW", category: "combat_throw", loop: false, duration: 3.27, label: "Throw", baked: "action/throw object" },

  // ── Sword / shield combat (kebab SSOT — distinct on-disk bakes) ─────────────
  // Map light-attack slots onto the staged sword_shield + combat set so combos
  // change body language (slash vs thrust vs smash) instead of replaying one clip.
  // Melee chain + sword moves (2026-12-05): attack1/2/3, Thrust, Overhead Smash,
  // Finisher, Parry, Dash Strike and Spin Sweep all played ONE identical motion
  // (combat/attack == combat/finisher == sword-and-shield-attack). Each now has a
  // distinct clip from the Kevin Iglesias melee / Mixamo axe import; until that
  // pack is on the CDN, clipFallback serves sword-and-shield-slash instead.
  { key: "slash", clip: "SLASH", category: "combat_sword", loop: false, duration: 1.5, label: "Slash", baked: "sword_shield/sword-and-shield-slash" },
  { key: "attack1", clip: "ATTACK1", category: "combat_sword", loop: false, duration: 1.1, label: "Attack 1", baked: "ki/melee/Male/Combat/1H/HumanM@Attack1H01_R" },
  { key: "attack2", clip: "ATTACK2", category: "combat_sword", loop: false, duration: 1.1, label: "Attack 2", baked: "ki/melee/Male/Combat/1H/HumanM@Attack1H01_L" },
  { key: "attack3", clip: "ATTACK3", category: "combat_sword", loop: false, duration: 2.267, label: "Attack 3", baked: "mixamo/axe/standing melee attack downward" },
  // Cleaving / two-hit body language.
  { key: "sword_attack_a", clip: "SWORD_REGULAR_A", category: "combat_sword", loop: false, duration: 1.5, label: "Cleave", baked: "sword_shield/sword-and-shield-slash" },
  // Thrust / poke (spear + dagger first step).
  { key: "sword_attack_b", clip: "SWORD_REGULAR_B", category: "combat_sword", loop: false, duration: 1.367, label: "Thrust", baked: "ki/melee/Male/Combat/Polearm/HumanM@AttackPolearm01" },
  // Overhead / smash (hammer, axe, greataxe).
  { key: "sword_attack_c", clip: "SWORD_REGULAR_C", category: "combat_sword", loop: false, duration: 2.267, label: "Overhead Smash", baked: "mixamo/axe/standing melee attack downward" },
  // Focused 1H light attack / skill slot 1.
  { key: "sword_combo_finisher", clip: "SWORD_REGULAR_COMBO", category: "combat_sword", loop: false, duration: 1.5, label: "Slash Attacks", baked: "sword_shield/sword-and-shield-slash" },
  { key: "finisher", clip: "FINISHER", category: "combat_sword", loop: false, duration: 1.6, label: "Finisher", baked: "ki/melee/Male/Combat/2H/HumanM@Attack2H01" },
  // Shield raise / hold block (not a weapon parry).
  { key: "sword_block", clip: "SWORD_BLOCK", category: "combat_shield", loop: false, duration: 0.57, label: "Shield Block", baked: "sword_shield/sword-and-shield-block" },
  { key: "parry_shield", clip: "PARRY_SHIELD", category: "combat_shield", loop: false, duration: 0.35, label: "Parry (Shield)", baked: "sword_shield/sword-and-shield-block" },
  { key: "parry_weapon", clip: "PARRY_WEAPON", category: "combat_sword", loop: false, duration: 0.57, label: "Parry (Weapon)", baked: "sword_shield/sword-and-shield-block" },
  { key: "parry_magic", clip: "PARRY_MAGIC", category: "combat", loop: false, duration: 1.05, label: "Parry (Arcane Ward)", baked: "magic/staffattack" },
  // Dash strike — use attack body until a dedicated slide-attack bake lands.
  { key: "sword_dash_attack", clip: "SWORD_DASH", category: "combat_sword", loop: false, duration: 2.4, label: "Dash Strike", baked: "mixamo/axe/standing melee attack horizontal" },
  { key: "shield_dash", clip: "SHIELD_DASH", category: "combat_shield", loop: false, duration: 0.55, label: "Shield Dash", baked: "locomotion/torch_run" },
  // Wide sweep / spin (scythe, greataxe step).
  { key: "spin_low", clip: "SPIN_LOW_SWEEP", category: "combat_sword", loop: false, duration: 2.5, label: "Spin Sweep (Low)", baked: "mixamo/axe/standing melee attack 360 low" },
  // shield_bash / shield smash — torch_run body (forward bash) + dash + high MM knock.
  { key: "shield_bash", clip: "SHIELD_BASH", category: "combat_shield", loop: false, duration: 0.67, label: "Shield Smash", baked: "locomotion/torch_run" },
  { key: "shield_smash", clip: "SHIELD_SMASH", category: "combat_shield", loop: false, duration: 0.67, label: "Shield Smash", baked: "locomotion/torch_run" },
  { key: "idle_shield", clip: "IDLE_SHIELD", category: "combat_shield", loop: true, baked: "sword_shield/sword-and-shield-idle" },
  // Gun reload — kneel/work until dedicated rifle/reloading is preferred at runtime.
  { key: "reload_gun", clip: "RELOAD_GUN", category: "combat", loop: false, duration: 3.3, label: "Reload Gun", baked: "rifle/reloading" },
  { key: "rifle_reload", clip: "RIFLE_RELOAD", category: "combat", loop: false, duration: 3.3, label: "Rifle Reload", baked: "rifle/reloading" },
  { key: "rifle_melee", clip: "RIFLE_MELEE", category: "combat", loop: false, duration: 1.03, label: "Gun Bash", baked: "unarmed/punching" },
  // Passive dodge proc (~2.2s) — played when a hit is dodged/missed. NOT button-bound.
  { key: "dodge", clip: "DODGING", category: "combat", loop: false, duration: 2.23, label: "Passive Dodge", baked: "locomotion/dodging" },
  // Air dodge (Key G). Full clip ~3.67s; runtime plays last 1.8s only.
  // i-frames: 0.1s enter → 1.5s avoid (attacks/projectiles pass through) → 0.1s exit.
  { key: "aerial_evade", clip: "AERIAL_EVADE", category: "locomotion", loop: false, duration: 3.67, label: "Aerial Evade (Air Dodge)", baked: "locomotion/aerial_evade" },
  { key: "hit_knockback", clip: "KNOCKBACK", category: "combat", loop: false, duration: 3.67, label: "Knockback", baked: "uploads/action/Aerial_Evade" },

  // ── Uploaded 2026-06 (real baked Bip001 assets) ──────────────────────────────
  // These carry a `baked` path: the asset exists on disk and is playable in the
  // /world anim test panel. The on-theme TPS subset is the dark-fantasy-safe set.
  // Duplicate key last-wins in ANIM_BY_KEY — keep in sync with the primary `sprint` entry above.
  { key: "sprint", clip: "RUNNING", category: "locomotion", loop: true, label: "Sprint", baked: "mixamo/locomotion/running" },
  // Crouch-to-sprint — charge / speed-move skill starter (windup before dash or sprint burst).
  { key: "sprint_start", clip: "CROUCHED_TO_SPRINTING", category: "locomotion", loop: false, duration: 0.63, label: "Charge Start", baked: "uploads_2026_06/locomotion/crouched to sprinting" },
  { key: "descend_stairs", clip: "DESCENDING_STAIRS", category: "locomotion", loop: true, label: "Descend Stairs", baked: "uploads_2026_06/locomotion/descending stairs" },
  // Focus combat advance — walk/push toward the enemy while focus is on (not stair locomotion).
  { key: "ascend_stairs", clip: "ASCENDING_STAIRS", category: "locomotion", loop: true, duration: 1.0, label: "Focus Advance (Combat)", baked: "uploads/action/Long_Step_Forward" },
  { key: "focus_advance", clip: "FOCUS_ADVANCE", category: "locomotion", loop: true, duration: 0.4, label: "Focus Advance (Combat)", baked: "uploads_2026_06/locomotion/descending stairs" },
  // Race GLB torch_run — used as Shield Smash (forward bash). Short one-shot ~0.67s.
  { key: "torch_run", clip: "TORCH_RUN_FORWARD", category: "combat_shield", loop: false, duration: 0.67, label: "Shield Smash (Torch Run)", baked: "locomotion/torch_run" },
  { key: "torch_run_stop", clip: "TORCH_RUN_FORWARD_STOP", category: "combat_shield", loop: false, duration: 1.73, label: "Shield Smash Recover", baked: "locomotion/torch_run_stop" },
  { key: "wall_run", clip: "WALL_RUN", category: "traversal", loop: true, label: "Wall Run", baked: "uploads_2026_06/traversal/wall run" },
  // Quick climb onto obstacles ≤2m: edge-detect top lip + hand IK (see ledgeMath / handIk).
  { key: "wall_climb", clip: "SPRINT_TO_WALL_CLIMB", category: "traversal", loop: false, duration: 1.8, label: "Wall Climb (Short Vault ≤2m)", baked: "uploads_2026_06/traversal/sprint to wall climb" },
  // Race GLB `attack` (~2.33s) — finisher / stunned-enemy hit / jump attack / air attack.
  // Primary air + finisher body for all characters (blends with other air attacks).
  { key: "finisher", clip: "ATTACK", category: "combat", loop: false, duration: 1.6, label: "Finisher / Air Attack", baked: "ki/melee/Male/Combat/2H/HumanM@Attack2H01" },
  { key: "attack_finisher", clip: "ATTACK_FINISHER", category: "combat", loop: false, duration: 2.33, label: "Finisher", baked: "combat/finisher" },
  { key: "air_attack", clip: "AIR_ATTACK", category: "combat", loop: false, duration: 2.33, label: "Air Attack", baked: "combat/finisher" },
  { key: "jump_attack", clip: "JUMP_ATTACK", category: "combat", loop: false, duration: 2.33, label: "Jump Attack", baked: "combat/finisher" },
  // Longer run-jump lead-in still available for blend / charge skills.
  { key: "run_jump_attack", clip: "MELEE_RUN_JUMP_ATTACK", category: "combat", loop: false, duration: 3.67, label: "Run Jump Attack (Full)", baked: "uploads_2026_06/combat/melee run jump attack" },
  { key: "fishing_cast", clip: "FISHING_CAST", category: "survival", loop: false, duration: 8.77, label: "Fishing Cast", baked: "uploads_2026_06/survival/fishing cast" },
  // Also used as mage staff_idle variety (see idleVariety + staff_idle key).
  { key: "fishing_idle", clip: "FISHING_IDLE", category: "survival", loop: true, label: "Fishing Idle / Staff Idle Alt", baked: "uploads_2026_06/survival/fishing idle" },

  // ── Venom (Marvel Rivals → Bip001 baked under venom/) ───────────────────────
  { key: "venom_idle", clip: "VENOM_IDLE", category: "idle_variant", loop: true, label: "Venom Idle", baked: "unarmed/fight_idle" },
  { key: "venom_attack_a", clip: "VENOM_ATTACK_A", category: "combat_unarmed", loop: false, duration: 1.7, label: "Venom Lunge", baked: "venom/attack-01" },
  { key: "venom_attack_b", clip: "VENOM_ATTACK_B", category: "combat_unarmed", loop: false, duration: 1.5, label: "Venom Claws", baked: "venom/attack-02" },
  { key: "venom_attack_c", clip: "VENOM_ATTACK_C", category: "combat_unarmed", loop: false, duration: 2.2, label: "Venom Slam", baked: "venom/attack-03" },
  { key: "venom_tentacles_a", clip: "VENOM_TENTACLES_A", category: "combat_unarmed", loop: false, duration: 1.4, label: "Tentacles A", baked: "venom/tentacles-01" },
  { key: "venom_tentacles_b", clip: "VENOM_TENTACLES_B", category: "combat_unarmed", loop: false, duration: 1.4, label: "Tentacles B", baked: "venom/tentacles-02" },
  { key: "venom_dash_l", clip: "VENOM_DASH_L", category: "combat", loop: false, duration: 0.2, label: "Venom Dash L", baked: "venom/dash-left" },
  { key: "venom_dash_r", clip: "VENOM_DASH_R", category: "combat", loop: false, duration: 0.2, label: "Venom Dash R", baked: "venom/dash-right" },
  { key: "venom_symbiote", clip: "VENOM_SYMBIOTE", category: "combat", loop: false, duration: 1.5, label: "Symbiote Burst", baked: "venom/symbiote" },
  { key: "venom_devour_start", clip: "VENOM_DEVOUR_START", category: "combat", loop: false, duration: 0.5, label: "Devour Start", baked: "venom/devouring-start" },
  { key: "venom_devour_loop", clip: "VENOM_DEVOUR_LOOP", category: "combat", loop: true, label: "Devour Loop", baked: "venom/devouring-loop" },
  { key: "venom_wallrun", clip: "VENOM_WALLRUN", category: "traversal", loop: true, label: "Venom Wall Run", baked: "uploads/locomotion/Wall_Run_3" },
  { key: "venom_low_crawl", clip: "VENOM_LOW_CRAWL", category: "traversal", loop: true, label: "Low Crawl", baked: "uploads/locomotion/strafe" },
  { key: "venom_wall_hang", clip: "VENOM_WALL_HANG", category: "traversal", loop: true, label: "Wall Hang", baked: "uploads/locomotion/Free_Hang_Hop_Left" },
  { key: "venom_knockout", clip: "VENOM_KNOCKOUT", category: "combat", loop: false, duration: 0.7, label: "Venom Knockout", baked: "venom/knockout-fall" },
  { key: "venom_hit_stagger", clip: "VENOM_STAGGER", category: "combat", loop: false, duration: 1.8, label: "Venom Stagger", baked: "venom/hit-stagger" },
  { key: "venom_jump_start", clip: "VENOM_JUMP_START", category: "locomotion", loop: false, duration: 0.4, label: "Venom Jump", baked: "venom/jump-start" },
  { key: "venom_jump_fall", clip: "VENOM_JUMP_FALL", category: "locomotion", loop: true, label: "Venom Airborne", baked: "venom/jump-fall" },
  { key: "venom_jump_land", clip: "VENOM_JUMP_LAND", category: "locomotion", loop: false, duration: 0.5, label: "Venom Land", baked: "venom/jump-land" },
  // Heavy / full roll (~2.5s) — medium/heavy armor. Light armor uses quick_roll (slide_exit).
  { key: "roll", clip: "ROLL", category: "combat", loop: false, duration: 2.53, label: "Heavy Roll", baked: "locomotion/running" },
  { key: "running_roll", clip: "RUNNING_ROLL", category: "traversal", loop: false, duration: 2.53, label: "Heavy Roll", baked: "locomotion/running" },
  { key: "venom_run", clip: "VENOM_RUN", category: "locomotion", loop: true, label: "Venom Run", baked: "mixamo/locomotion/running" },
  { key: "venom_walk", clip: "VENOM_WALK", category: "locomotion", loop: true, label: "Venom Walk", baked: "locomotion/walking" },
  { key: "venom_shackle", clip: "VENOM_SHACKLE", category: "combat", loop: false, duration: 1.2, label: "Shackle", baked: "venom/shackle" },
  { key: "venom_flight_start", clip: "VENOM_FLIGHT_START", category: "traversal", loop: false, duration: 0.6, label: "Symbiote Launch", baked: "venom/ground-flight-start" },
  { key: "venom_flight_loop", clip: "VENOM_FLIGHT_LOOP", category: "traversal", loop: true, label: "Symbiote Flight", baked: "venom/ground-flight-loop" },
  { key: "marvel_stealth", clip: "MARVEL_STEALTH", category: "traversal", loop: true, label: "Stealth Crawl", baked: "marvel/stealth-loop" },

  // ── Marvel Rivals (shared knockdown / locomotion — Bip001 under marvel/) ────
  { key: "marvel_idle", clip: "MARVEL_IDLE", category: "idle_variant", loop: true, label: "Hero Idle", baked: "unarmed/fight_idle" },
  { key: "marvel_knockout", clip: "MARVEL_KNOCKOUT", category: "combat", loop: false, duration: 0.7, label: "Knockout Fall", baked: "marvel/knockout-fall" },
  { key: "marvel_knockout_float", clip: "MARVEL_KNOCKOUT_FLOAT", category: "combat", loop: true, label: "Knockout Float", baked: "marvel/knockout-float" },
  { key: "marvel_jump_start", clip: "MARVEL_JUMP_START", category: "locomotion", loop: false, duration: 0.4, label: "Jump Start", baked: "marvel/jump-start" },
  { key: "marvel_jump_fall", clip: "MARVEL_JUMP_FALL", category: "locomotion", loop: true, label: "Jump Fall", baked: "marvel/jump-fall" },
  { key: "marvel_jump_land", clip: "MARVEL_JUMP_LAND", category: "locomotion", loop: false, duration: 0.5, label: "Jump Land", baked: "marvel/jump-land" },
  { key: "marvel_hit_stagger", clip: "MARVEL_STAGGER", category: "combat", loop: false, duration: 1.8, label: "Hit Stagger", baked: "marvel/giddiness" },
  { key: "marvel_melee", clip: "MARVEL_MELEE", category: "combat_unarmed", loop: false, duration: 1.2, label: "Melee Attack", baked: "marvel/melee-attack" },
  { key: "marvel_run", clip: "MARVEL_RUN", category: "locomotion", loop: true, label: "Marvel Run", baked: "uploads/locomotion/run_backwards" },
  { key: "marvel_walk", clip: "MARVEL_WALK", category: "locomotion", loop: true, label: "Marvel Walk", baked: "uploads/locomotion/walking_backwards" },
  { key: "fishing_idle", clip: "FISHING_IDLE", category: "survival", loop: true, label: "Fishing Idle", baked: "uploads_2026_06/survival/fishing idle" },
  // Proxies until dedicated clips are baked (grudge-builder state bridge expects these keys).
  { key: "fishing_wait", clip: "FISHING_WAIT", category: "survival", loop: true, label: "Fishing Wait", baked: "uploads_2026_06/survival/fishing idle" },
  { key: "fishing_reel", clip: "FISHING_REEL", category: "survival", loop: true, label: "Fishing Reel", baked: "uploads_2026_06/survival/fishing idle" },
  { key: "fishing_catch", clip: "FISHING_CATCH", category: "survival", loop: false, duration: 2.4, label: "Fishing Catch", baked: "uploads/action/movingHarvesting" },
  { key: "fishing_fail", clip: "FISHING_FAIL", category: "survival", loop: false, duration: 3.67, label: "Line Snap", baked: "uploads/action/Aerial_Evade" },

  // ── Idle variants confirmed on the CDN (2026-12-05 motion audit) ───────────
  { key: "idle_2h_samurai", clip: "IDLE_2H", category: "idle_variant", loop: true, label: "Two-Hand Ready (Raider)", baked: "greatsword_samurai/gs_samurai_idle" },
  { key: "idle_unarmed_fight", clip: "IDLE_FIGHT", category: "idle_variant", loop: true, label: "Unarmed Fight-Ready", baked: "unarmed/fight_idle" },
  { key: "idle_bow_relaxed", clip: "IDLE_BOW", category: "idle_variant", loop: true, label: "Bow Relaxed", baked: "longbow/standing idle 01" },
  { key: "idle_rifle_relaxed", clip: "IDLE_RIFLE", category: "idle_variant", loop: true, label: "Rifle Relaxed", baked: "rifle/idle" },
];

// 2026-12-05 import: Kevin Iglesias + Mixamo packs baked onto the Toon Bip001 skeleton (395 clips).
// Appended after the hand-authored entries so existing keys keep winning in ANIM_BY_KEY.
ANIM_LIBRARY.push(...ANIM_IMPORT_2026.filter((a) => !ANIM_LIBRARY.some((b) => b.key === a.key)));

export const ANIM_BY_KEY: Record<string, AnimClipDef> = Object.fromEntries(
  ANIM_LIBRARY.map((a) => [a.key, a]),
);

export function animsByCategory(cat: AnimCategory): AnimClipDef[] {
  return ANIM_LIBRARY.filter((a) => a.category === cat);
}

/** Catalog entries that have a real baked asset on disk (playable / previewable). */
export const ANIM_LIBRARY_BAKED: AnimClipDef[] = ANIM_LIBRARY.filter((a) => !!a.baked);

// Weapon mesh type → default light-attack anim key (first step of attack chain).
// Must stay aligned with attackChain.ts family openers.
export const WEAPON_ATTACK_ANIM: Record<string, string> = {
  sword: "slash",
  dagger: "unarmed_hook",
  axe: "sword_attack_c",
  hammer: "sword_attack_c",
  mace: "sword_attack_c",
  spear: "sword_attack_b",
  staff: "staffattack",
  bow: "bow_shot",
  shield: "torch_run",
  pick: "mine",
  fishing: "fishing_cast",
  other: "unarmed_hook",
  // Firearms (mesh type "other" still used by some prefabs; gun id for bridges).
  gun: "rifle_fire",
  crossbow: "bow_shot",
};

/** API weapon ids that use the simple 1H slash set for light attack / focused LMB. */
export const ONE_HAND_MELEE_API: ReadonlySet<string> = new Set([
  "SWORD",
  "DAGGER",
  "MACE",
  "SHIELD",
  "SPEAR", // light thrust-capable; still gets simple slash when focused if desired
]);

export function isOneHandMeleeApi(apiWeaponId: string | null | undefined): boolean {
  if (!apiWeaponId) return false;
  return ONE_HAND_MELEE_API.has(apiWeaponId.toUpperCase());
}

/** Catalog key for the simple 1H light slash (slot 1 / focused LMB). */
export const SIMPLE_1H_ATTACK_KEY = "sword_combo_finisher";
