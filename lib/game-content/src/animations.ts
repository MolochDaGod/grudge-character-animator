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
  { key: "idle", clip: "IDLE", category: "locomotion", loop: true, label: "Idle" },
  { key: "walk", clip: "WALK", category: "locomotion", loop: true, label: "Walk" },
  { key: "run", clip: "RUN", category: "locomotion", loop: true, label: "Run" },
  { key: "walk_carry", clip: "WALK_CARRY", category: "locomotion", loop: true, label: "Carry Walk" },
  { key: "strafe_left", clip: "LEFT_STRAFE", category: "locomotion", loop: true, label: "Strafe Left" },
  { key: "strafe_right", clip: "RIGHT_STRAFE", category: "locomotion", loop: true, label: "Strafe Right" },
  { key: "turn_left", clip: "LEFT_TURN_90", category: "locomotion", loop: false, duration: 0.6, label: "Turn Left" },
  { key: "turn_right", clip: "RIGHT_TURN_90", category: "locomotion", loop: false, duration: 0.6, label: "Turn Right" },
  { key: "jump", clip: "JUMP", category: "locomotion", loop: false, duration: 0.8, label: "Jump" },

  // ── Swimming ────────────────────────────────────────────────────────────────
  { key: "swim", clip: "SWIM", category: "swimming", loop: true, label: "Swim" },
  { key: "swim_fast", clip: "SWIM_FAST", category: "swimming", loop: true, label: "Swim (fast)" },
  { key: "tread_water", clip: "TREAD_WATER", category: "swimming", loop: true, label: "Tread Water" },

  // ── Traversal (climb / wall / slide) ─────────────────────────────────────────
  { key: "climb_ladder", clip: "CLIMBING_LADDER", category: "traversal", loop: true, label: "Climb Ladder" },
  { key: "climbup_1m", clip: "CLIMBUP 1M", category: "traversal", loop: false, duration: 1.2, label: "Climb Up" },
  { key: "climb_to_top", clip: "CLIMBING_TO_TOP", category: "traversal", loop: false, duration: 1.4, label: "Mantle" },
  { key: "wall_jump_start", clip: "NINJAJUMP_START", category: "traversal", loop: false, duration: 0.32, label: "Wall Jump" },
  { key: "wall_hang_idle", clip: "NINJAJUMP_IDLE", category: "traversal", loop: true, label: "Wall Hang" },
  { key: "wall_jump_land", clip: "NINJAJUMP_LAND", category: "traversal", loop: false, duration: 0.45, label: "Wall Land" },
  { key: "slide_start", clip: "SLIDE_START", category: "traversal", loop: false, duration: 0.3, label: "Slide" },
  { key: "slide_loop", clip: "SLIDE_LOOP", category: "traversal", loop: true, label: "Slide (loop)" },
  { key: "slide_exit", clip: "SLIDE_EXIT", category: "traversal", loop: false, duration: 0.38, label: "Slide Exit" },
  { key: "crawl", clip: "CRAWLING", category: "traversal", loop: true, label: "Crawl" },

  // ── Survival / Harvest ───────────────────────────────────────────────────────
  { key: "harvest", clip: "HARVEST", category: "survival", loop: false, duration: 1.5, label: "Harvest" },
  { key: "chop_tree", clip: "TREECHOPPING", category: "survival", loop: false, duration: 1.3, label: "Chop Tree" },
  { key: "mine", clip: "MINING", category: "survival", loop: false, duration: 1.4, label: "Mine" },
  { key: "plant_seed", clip: "PLANT SEED", category: "survival", loop: false, duration: 2.0, label: "Plant Seed" },
  { key: "watering", clip: "WATERING", category: "survival", loop: false, duration: 1.8, label: "Water" },
  { key: "consume", clip: "CONSUME", category: "survival", loop: false, duration: 1.8, label: "Consume" },
  { key: "open_chest", clip: "CHEST OPEN", category: "interaction", loop: false, duration: 1.5, label: "Open Chest" },
  { key: "crafting", clip: "CRAFTING", category: "interaction", loop: true, label: "Craft" },

  // ── Unarmed combat ───────────────────────────────────────────────────────────
  { key: "unarmed_hook", clip: "MELEE_HOOK", category: "combat_unarmed", loop: false, duration: 0.5, label: "Hook" },
  { key: "unarmed_hook_recovery", clip: "MELEE_HOOK_REC", category: "combat_unarmed", loop: false, duration: 0.3 },
  { key: "unarmed_uppercut", clip: "SURPRISE_UPPERCUT", category: "combat_unarmed", loop: false, duration: 0.6, label: "Uppercut" },
  { key: "unarmed_spin", clip: "NORTHERN_SOUL_SPIN", category: "combat_unarmed", loop: false, duration: 0.9, label: "Spin Kick" },
  { key: "throw_overhand", clip: "OVERHAND THROW", category: "combat_throw", loop: false, duration: 0.7, label: "Throw" },

  // ── Sword / shield combat ────────────────────────────────────────────────────
  { key: "sword_attack_a", clip: "SWORD_REGULAR_A", category: "combat_sword", loop: false, duration: 0.58, label: "Slash A" },
  { key: "sword_attack_b", clip: "SWORD_REGULAR_B", category: "combat_sword", loop: false, duration: 0.55, label: "Slash B" },
  { key: "sword_attack_c", clip: "SWORD_REGULAR_C", category: "combat_sword", loop: false, duration: 0.6, label: "Slash C" },
  { key: "sword_combo_finisher", clip: "SWORD_REGULAR_COMBO", category: "combat_sword", loop: false, duration: 1.0, label: "Combo Finisher" },
  { key: "sword_block", clip: "SWORD_BLOCK", category: "combat_sword", loop: false, duration: 0.5, label: "Block" },
  { key: "sword_dash_attack", clip: "SWORD_DASH", category: "combat_sword", loop: false, duration: 0.55, label: "Dash Strike" },
  { key: "shield_dash", clip: "SHIELD_DASH", category: "combat_shield", loop: false, duration: 0.55, label: "Shield Dash" },
  { key: "shield_bash", clip: "SHIELD_ONESHOT", category: "combat_shield", loop: false, duration: 0.6, label: "Shield Bash" },
  { key: "idle_shield", clip: "IDLE_SHIELD", category: "combat_shield", loop: true },
  { key: "dodge", clip: "DODGING", category: "combat", loop: false, duration: 0.5, label: "Dodge" },
  { key: "aerial_evade", clip: "AERIAL_EVADE", category: "combat", loop: false, duration: 3.67, label: "Aerial Evade", baked: "uploads_2026_06b/combat/aerial evade" },
  { key: "hit_knockback", clip: "KNOCKBACK", category: "combat", loop: false, duration: 0.4, label: "Knockback" },

  // ── Uploaded 2026-06 (real baked Bip001 assets) ──────────────────────────────
  // These carry a `baked` path: the asset exists on disk and is playable in the
  // /world anim test panel. The on-theme TPS subset is the dark-fantasy-safe set.
  { key: "sprint", clip: "RUNNING", category: "locomotion", loop: true, label: "Sprint", baked: "uploads_2026_06/locomotion/running" },
  { key: "sprint_start", clip: "CROUCHED_TO_SPRINTING", category: "locomotion", loop: false, duration: 0.63, label: "Sprint Start", baked: "uploads_2026_06/locomotion/crouched to sprinting" },
  { key: "descend_stairs", clip: "DESCENDING_STAIRS", category: "locomotion", loop: true, label: "Descend Stairs", baked: "uploads_2026_06/locomotion/descending stairs" },
  { key: "torch_run", clip: "TORCH_RUN_FORWARD", category: "locomotion", loop: true, label: "Torch Run", baked: "uploads_2026_06/locomotion/torch run forward" },
  { key: "torch_run_stop", clip: "TORCH_RUN_FORWARD_STOP", category: "locomotion", loop: false, duration: 1.73, label: "Torch Run Stop", baked: "uploads_2026_06/locomotion/torch run forward stop" },
  { key: "wall_run", clip: "WALL_RUN", category: "traversal", loop: true, label: "Wall Run", baked: "uploads_2026_06/traversal/wall run" },
  { key: "wall_climb", clip: "SPRINT_TO_WALL_CLIMB", category: "traversal", loop: false, duration: 1.8, label: "Wall Climb", baked: "uploads_2026_06/traversal/sprint to wall climb" },
  { key: "run_jump_attack", clip: "MELEE_RUN_JUMP_ATTACK", category: "combat", loop: false, duration: 3.67, label: "Run Jump Attack", baked: "uploads_2026_06/combat/melee run jump attack" },
  { key: "fishing_cast", clip: "FISHING_CAST", category: "survival", loop: false, duration: 8.77, label: "Fishing Cast", baked: "uploads_2026_06/survival/fishing cast" },
  { key: "fishing_idle", clip: "FISHING_IDLE", category: "survival", loop: true, label: "Fishing Idle", baked: "uploads_2026_06/survival/fishing idle" },

  // ── Uploaded 2026-06b (real baked Bip001 assets) ─────────────────────────────
  // Combat ability + reaction + locomotion set. Throw/ability anims drive the
  // /world spline-throw VFX and weapon/class skill wiring (see weaponSkills.ts).
  { key: "pistol_gunplay", clip: "BIG_PISTOL_GUNPLAY", category: "combat", loop: false, duration: 2.53, label: "Pistol Gunplay", baked: "uploads_2026_06b/combat/bigpistolgunplay" },
  { key: "rifle_block", clip: "BLOCK_WITH_RIFLE", category: "combat", loop: false, duration: 1.63, label: "Rifle Block", baked: "uploads_2026_06b/combat/block with rifle" },
  { key: "shield_throw", clip: "SHIELD_THROW", category: "combat_shield", loop: false, duration: 2.83, label: "Shield Throw", baked: "uploads_2026_06b/combat/shieldthrow" },
  { key: "mainhand_throw", clip: "MAINHAND_THROW", category: "combat_throw", loop: false, duration: 2.83, label: "Main-Hand Throw", baked: "uploads_2026_06b/combat/mainhandthrow" },
  { key: "dagger_stab_a", clip: "DOUBLE_DAGGER_STAB_A", category: "combat", loop: false, duration: 2.87, label: "Dagger Stab", baked: "uploads_2026_06b/combat/double dagger stab 1" },
  { key: "dagger_stab_b", clip: "DOUBLE_DAGGER_STAB_B", category: "combat", loop: false, duration: 2.87, label: "Dual Dagger Stab", baked: "uploads_2026_06b/combat/double dagger stab 2" },
  { key: "greatsword_slide_attack", clip: "GREAT_SWORD_SLIDE_ATTACK", category: "combat_sword", loop: false, duration: 2.13, label: "Greatsword Slide Attack", baked: "uploads_2026_06b/combat/great sword slide attack" },
  { key: "jump_attack", clip: "JUMP_ATTACK", category: "combat", loop: false, duration: 3.8, label: "Jump Attack", baked: "uploads_2026_06b/combat/jump attack" },
  { key: "unarmed_flying_knee", clip: "FLYING_KNEE_PUNCH_COMBO", category: "combat_unarmed", loop: false, duration: 2.67, label: "Flying Knee Combo", baked: "uploads_2026_06b/combat/flying knee punch combo" },
  { key: "grab_and_slam", clip: "GRAB_AND_SLAM", category: "combat", loop: false, duration: 4.27, label: "Grab & Slam", baked: "uploads_2026_06b/combat/grab and slam" },
  { key: "hit_stumble", clip: "HIT_BY_STUMBLING", category: "combat", loop: false, duration: 4.97, label: "Stumble Hit", baked: "uploads_2026_06b/locomotion/hit by stumbling" },
  { key: "fall_running", clip: "FALL_FROM_LOWS_RUNNING", category: "locomotion", loop: false, duration: 2.73, label: "Fall (running)", baked: "uploads_2026_06b/locomotion/fall from lows while running" },
  { key: "stand_up_front", clip: "FROM_STOMACH_STAND_UP", category: "locomotion", loop: false, duration: 2.33, label: "Stand Up (front)", baked: "uploads_2026_06b/locomotion/from stomach stand up" },
  { key: "hold_turn_left", clip: "HOLDING_TURN_LEFT", category: "locomotion", loop: false, duration: 1.2, label: "Turn Left (held)", baked: "uploads_2026_06b/locomotion/holding turn left" },
  { key: "hold_turn_right", clip: "HOLDING_TURN_RIGHT", category: "locomotion", loop: false, duration: 1.3, label: "Turn Right (held)", baked: "uploads_2026_06b/locomotion/holding turn right" },
  { key: "long_step", clip: "LONG_STEP_FORWARD", category: "locomotion", loop: false, duration: 1.0, label: "Long Step", baked: "uploads_2026_06b/locomotion/long step forward" },
  { key: "crawl_low_health", clip: "LOW_HEALTH_CRAWLING", category: "traversal", loop: true, label: "Crawl (low health)", baked: "uploads_2026_06b/locomotion/low health crawling" },
  { key: "sit_pose", clip: "MALE_SITTING_POSE", category: "idle_variant", loop: true, label: "Sitting Pose", baked: "uploads_2026_06b/idle/male sitting pose" },
];

export const ANIM_BY_KEY: Record<string, AnimClipDef> = Object.fromEntries(
  ANIM_LIBRARY.map((a) => [a.key, a]),
);

export function animsByCategory(cat: AnimCategory): AnimClipDef[] {
  return ANIM_LIBRARY.filter((a) => a.category === cat);
}

/** Catalog entries that have a real baked asset on disk (playable / previewable). */
export const ANIM_LIBRARY_BAKED: AnimClipDef[] = ANIM_LIBRARY.filter((a) => !!a.baked);

// Weapon → default light-attack anim key (combo chains resolve at runtime).
export const WEAPON_ATTACK_ANIM: Record<string, string> = {
  sword: "sword_attack_a",
  dagger: "dagger_stab_a",
  axe: "chop_tree",
  hammer: "sword_attack_c",
  mace: "sword_attack_c",
  spear: "sword_attack_b",
  staff: "sword_attack_a",
  bow: "throw_overhand",
  shield: "shield_bash",
  pick: "mine",
  other: "unarmed_hook",
};
