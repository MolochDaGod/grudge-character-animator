import { assetUrl, uiAssetUrl } from "../config/assets";
import { HUMANOID_FORMS } from "./classBooks";

// ── Worge animal-form shapeshifting ──────────────────────────────────────────
// The worge class transforms into animal forms (Bear / Boar / Goat). Each form is
// a self-contained GLB (theHunter: Call of the Wild rig) with a FULL set of baked
// animation clips, so forms never reuse the humanoid Bip001 clips / retargeting —
// they play their own embedded clips by name.
//
// Each form is treated like a "weapon" whose abilities are the animal's moves:
// every ability has an icon, a hotkey (1-5), a baked clip, a distinct VFX effect,
// and perk text. Forms also carry passive perks (descriptive in this lab — there
// is no stamina/terrain sim — but real flavour for the game layer).
//
// Clip-name matching: most clips are clean (e.g. "bear_attack_01"), but the boar
// export prefixes every clip with its armature action name
// ("wild_boar_walk_fwd_bank_rgt.001|wild_boar_attack_02"). We therefore match by
// the SUFFIX after the last "|", lowercased — see normalizeClip / resolveClip.

export type FormId =
  | "bear"
  | "iguana"
  | "boar"
  | "goat"
  | "racalvin"
  | "fatalis"
  | "mallard"
  | "buffalo"
  | "lynx"
  | "deer"
  | "labrador"
  | "lioness"
  | "warrior_tank"
  | "warrior_fury"
  | "warrior_arms"
  | "ranger_hunter"
  | "ranger_scout"
  | "ranger_beast"
  | "mage_fire"
  | "mage_frost"
  | "mage_arcane"
  | "priest_holy"
  | "priest_disc"
  | "priest_shadow";

export type FormRole = "tank" | "dps" | "travel";

// VFX tag fired alongside the ability clip (rendered by AnimalForm). Each maps to
// a distinct particle/flash archetype + colour.
export type FormEffect =
  | "impact"
  | "roar"
  | "dash"
  | "leap"
  | "bleed"
  | "stun"
  | "taunt"
  | "armor"
  | "counter"
  | "heal"
  | "charge"
  | "dodge"
  | "none";

export interface FormAbility {
  /** Hotkey 1..5 */
  key: number;
  name: string;
  /** lucide-react icon name (resolved by FormAbilityBar). */
  icon: string;
  /** Embedded GLB clip key (matched by normalized suffix). */
  clipKey: string;
  /** ANIM_LIBRARY key for humanoid class pages (Toon mixer — no animal GLB). */
  animKey?: string;
  /** Canonical class skill id (`warrior.taunt`, …). */
  skillId?: string;
  effect: FormEffect;
  /** Perk text shown in the ability bar tooltip + grimoire. */
  desc: string;
  /** One-shot (play once, return to idle) vs. sustained locomotion clip. */
  loop?: boolean;
}

export interface FormPassive {
  name: string;
  /** lucide-react icon name. */
  icon: string;
  desc: string;
}

export interface FormConfig {
  id: FormId;
  label: string;
  role: FormRole;
  /** Short role blurb for the grimoire UI. */
  blurb: string;
  /** Static GLB under public/assets/forms/<id>/<id>.glb */
  modelUrl: string;
  /** Worge class emblem (shared) — forms reuse the class emblem for now. */
  emblem: string;
  /** Accent colour (hex) used by the grimoire + VFX flash. */
  accent: string;
  idleClip: string;
  walkClip: string;
  runClip: string;
  abilities: FormAbility[];
  passives: FormPassive[];
  /** Legendary forms (e.g. Fatalis) get a special grimoire badge. */
  legendary?: boolean;
  /** Stay on Toon kit — Shift+1/2/3 pages, no animal GLB swap. */
  humanoid?: boolean;
  /**
   * Native nose yaw of the GLB in degrees (+Z = 0, +X = 90), measured from the
   * bind-pose hips→head vector. `fitFormRoot` rotates the model so the nose points
   * along the character's facing (toward travel / the enemy in /world). Defaults
   * to 0 — the pack convention, most theHunter rigs face +Z. Only the ibex faces
   * −Z (−180). Lockstep-duplicated with the game catalog (no validator — edit BOTH).
   */
  forwardDeg?: number;
}

const formUrl = (id: FormId) => assetUrl(`/assets/forms/${id}/${id}.glb`);
const WORGE_EMBLEM = uiAssetUrl("/assets/class-emblems/worge.webp");

export const FORM_CATALOG: Record<FormId, FormConfig> = {
  ...(HUMANOID_FORMS as Record<FormId, FormConfig>),
  bear: {
    id: "bear",
    label: "Black Bear",
    role: "tank",
    blurb: "Tank — soak hits, taunt the horde, and stack armour.",
    modelUrl: formUrl("bear"),
    emblem: WORGE_EMBLEM,
    accent: "#c98a3a",
    idleClip: "bear_idle_static_pose_01",
    walkClip: "black_bear_walk_fwd",
    runClip: "bear_run_fwd_01",
    abilities: [
      {
        key: 1,
        name: "Maul",
        icon: "Axe",
        clipKey: "bear_attack_01",
        effect: "impact",
        desc: "Heavy two-paw swipe — frontal cleave damage.",
      },
      {
        key: 2,
        name: "Taunt",
        icon: "Megaphone",
        clipKey: "bear_idle_alerted_bark_01",
        effect: "taunt",
        desc: "Thunderous roar that forces nearby foes to attack you.",
      },
      {
        key: 3,
        name: "Iron Hide",
        icon: "Shield",
        clipKey: "bear_idle_smell_01",
        effect: "armor",
        desc: "Brace and harden — stacks armour (up to 5). Recast to add a layer.",
      },
      {
        key: 4,
        name: "Counter",
        icon: "ShieldHalf",
        clipKey: "bear_low_pose_to_jump_fwd_01",
        effect: "counter",
        desc: "Guard stance — the next incoming hit is parried and returned.",
      },
      {
        key: 5,
        name: "Rejuvenate",
        icon: "HeartPulse",
        clipKey: "bear_idle_smell_01",
        effect: "heal",
        desc: "Lick wounds — a steady heal-over-time on yourself.",
      },
    ],
    passives: [
      { name: "Bulwark", icon: "Anchor", desc: "Greatly reduced knockback — you hold your ground." },
      { name: "Provoke", icon: "Crosshair", desc: "Taunt pulls every foe within range, not just one." },
      { name: "Thick Hide", icon: "Shield", desc: "Iron Hide stacks linger after combat ends." },
    ],
  },
  // Verduror form — UMMORPG FantasyPack1 iguana.fbx (MurMadin), 6 race albedos.
  iguana: {
    id: "iguana",
    label: "Jade Iguana",
    role: "travel",
    blurb: "UMMORPG iguana — walk/cast from the pack, six race scale skins.",
    modelUrl: formUrl("iguana"),
    emblem: WORGE_EMBLEM,
    accent: "#34d399",
    idleClip: "idle",
    walkClip: "walk",
    runClip: "run",
    abilities: [
      { key: 1, name: "Soothing Mist", icon: "HeartPulse", clipKey: "cast1", animKey: "magic_cast_2h", skillId: "verduror.soothing-mist", effect: "heal", desc: "Channeled mist heal." },
      { key: 2, name: "Crane Kick", icon: "Swords", clipKey: "attack1", animKey: "unarmed_spin", skillId: "verduror.crane-kick", effect: "impact", desc: "Spinning kick, melee AoE." },
      { key: 3, name: "Enveloping Mist", icon: "Droplets", clipKey: "cast2", animKey: "magic_cast_2h", skillId: "verduror.enveloping-mist", effect: "heal", desc: "HoT wrap." },
      { key: 4, name: "Detox", icon: "Sparkles", clipKey: "defence_start", animKey: "magic_cast", skillId: "verduror.detox", effect: "heal", desc: "Dispel poison and magic." },
      { key: 5, name: "Essence Font", icon: "Droplet", clipKey: "power_attack", animKey: "magic_cast_2h", skillId: "verduror.essence-font", effect: "heal", desc: "Spinning HoT ring." },
    ],
    passives: [
      { name: "Jade Hide", icon: "Shield", desc: "Scale color follows the six race palettes." },
      { name: "Mistwalk", icon: "Wind", desc: "Heals while moving in iguana form." },
      { name: "Chi", icon: "HeartPulse", desc: "Mist skills cost less in form." },
    ],
  },
  boar: {
    id: "boar",
    label: "Wild Boar",
    role: "dps",
    blurb: "DPS — relentless tusk strikes that bleed and stun.",
    modelUrl: formUrl("boar"),
    emblem: WORGE_EMBLEM,
    accent: "#a85a3c",
    idleClip: "wild_boar_idle_pose_01 static",
    walkClip: "wild_boar_walk_fwd_01",
    runClip: "wild_boar_run_fwd_01",
    abilities: [
      {
        key: 1,
        name: "Gore",
        icon: "Swords",
        clipKey: "wild_boar_attack_02",
        effect: "bleed",
        desc: "Upward tusk strike that opens a stacking Bleed.",
      },
      {
        key: 2,
        name: "Tusk Toss",
        icon: "Zap",
        clipKey: "wild_boar_idle_shake_head_01",
        effect: "stun",
        desc: "Violent flick of the head — flings and stuns the target.",
      },
      {
        key: 3,
        name: "Charge",
        icon: "Wind",
        clipKey: "wild_boar_sprint_fwd_01",
        effect: "charge",
        desc: "Explosive forward rush that knocks foes aside.",
      },
      {
        key: 4,
        name: "Rend",
        icon: "Droplets",
        clipKey: "wild_boar_low_pose_to_jump_135_rgt",
        effect: "bleed",
        desc: "Savage twisting rip — heavy damage and a deep Bleed.",
      },
      {
        key: 5,
        name: "Squeal",
        icon: "Megaphone",
        clipKey: "wild_boar_idle_bark_01",
        effect: "roar",
        desc: "Frenzied squeal — rallies the pack and unsettles enemies.",
      },
    ],
    passives: [
      { name: "Hemorrhage", icon: "Droplet", desc: "Every attack applies a stacking Bleed." },
      { name: "Thick Skull", icon: "Bone", desc: "Immune to stuns while Charging." },
      { name: "Frenzy", icon: "Flame", desc: "Attack speed rises as your health falls." },
    ],
  },
  goat: {
    id: "goat",
    label: "Beceite Ibex",
    role: "travel",
    blurb: "Travel — leap far, scale cliffs, and never tire.",
    modelUrl: formUrl("goat"),
    emblem: WORGE_EMBLEM,
    accent: "#8fa3b8",
    // Stand on its feet on open (NOT the lying "rest" pose). The goat GLB has no
    // static standing idle, so we loop the walk cycle played IN PLACE (AnimalForm
    // strips its root translation) — the ibex steps in place instead of lying down.
    idleClip: "beceite_ibex_walk_fwd_01",
    walkClip: "beceite_ibex_walk_fwd_01",
    runClip: "beceite_ibex_run_fwd_01",
    // The ibex GLB faces −Z in bind pose (hips→head), unlike the +Z pack norm.
    forwardDeg: -180,
    abilities: [
      {
        key: 1,
        name: "Leap",
        icon: "ArrowUp",
        clipKey: "beceite_ibex_low_pose_to_jump_fwd_01",
        effect: "leap",
        desc: "Spring high and far — clears wide gaps with a single bound.",
      },
      {
        key: 2,
        name: "Mantle",
        icon: "Mountain",
        clipKey: "beceite_ibex_low_pose_to_mantle_high",
        effect: "leap",
        desc: "Scramble up steep ledges and cliff faces other forms can't.",
      },
      {
        key: 3,
        name: "Canter",
        icon: "Wind",
        clipKey: "beceite_ibex_canter_fwd_01",
        effect: "dash",
        desc: "Swift travel gait — covers ground quickly and tirelessly.",
      },
      {
        key: 4,
        name: "Headbutt",
        icon: "Hammer",
        clipKey: "beceite_ibex_hit_chest_front_01",
        effect: "impact",
        desc: "Ramming headbutt — knocks the target back.",
      },
      {
        key: 5,
        name: "Sure-Step",
        icon: "Footprints",
        clipKey: "beceite_ibex_shimmy_fwd_01",
        effect: "dodge",
        desc: "Nimble sidestep — evade a blow and reposition.",
      },
    ],
    passives: [
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Cliffwalker", icon: "Mountain", desc: "Scales steep, broken terrain with ease." },
      { name: "Featherfall", icon: "Feather", desc: "Negates fall impact from any height." },
    ],
  },
  // ── Racalvin Worge ─────────────────────────────────────────────────────────
  // NOTE: this GLB ships WITHOUT a skeleton/clips (static mesh). It renders as a
  // posed tank placeholder — locomotion/ability clips resolve to null (no crash)
  // and abilities still fire their VFX. Swap in a rigged re-export to animate it.
  racalvin: {
    id: "racalvin",
    label: "Racalvin Worge",
    role: "tank",
    blurb: "Tank — Racalvin's worge bulwark. (Static model; rigging pending.)",
    modelUrl: formUrl("racalvin"),
    emblem: WORGE_EMBLEM,
    accent: "#8a5cf6",
    idleClip: "racalvin_idle",
    walkClip: "racalvin_walk",
    runClip: "racalvin_run",
    abilities: [
      { key: 1, name: "Crush", icon: "Hammer", clipKey: "racalvin_attack", effect: "impact", desc: "Overhead slam — heavy frontal damage." },
      { key: 2, name: "Howl", icon: "Megaphone", clipKey: "racalvin_howl", effect: "taunt", desc: "Alpha's howl — forces nearby foes to attack you." },
      { key: 3, name: "Iron Pelt", icon: "Shield", clipKey: "racalvin_brace", effect: "armor", desc: "Harden the hide — stacks armour." },
      { key: 4, name: "Riposte", icon: "ShieldHalf", clipKey: "racalvin_counter", effect: "counter", desc: "Guard stance — parry and return the next hit." },
      { key: 5, name: "Mend", icon: "HeartPulse", clipKey: "racalvin_mend", effect: "heal", desc: "Bind wounds — a heal-over-time on yourself." },
    ],
    passives: [
      { name: "Bulwark", icon: "Anchor", desc: "Greatly reduced knockback — you hold your ground." },
      { name: "Provoke", icon: "Crosshair", desc: "Taunt pulls every foe within range, not just one." },
      { name: "Pack Alpha", icon: "Flame", desc: "Nearby worges fight with renewed resolve." },
    ],
  },
  // ── Fatalis (Legendary) ────────────────────────────────────────────────────
  fatalis: {
    id: "fatalis",
    label: "Fatalis",
    role: "dps",
    legendary: true,
    blurb: "DPS · Legendary — the black dragon. Annihilation incarnate.",
    modelUrl: formUrl("fatalis"),
    emblem: WORGE_EMBLEM,
    accent: "#b3192e",
    idleClip: "mo_0077_anim_0001",
    walkClip: "mo_0077_anim_9001",
    runClip: "mo_0077_anim_9001",
    // Dragon GLB has only generic _jXXX joints (no head bone) so forward couldn't
    // be auto-detected; assume the +Z pack convention. Verify in a GPU browser.
    forwardDeg: 0,
    abilities: [
      { key: 1, name: "Hellflame Breath", icon: "Flame", clipKey: "mo_0077_btl_2001", effect: "impact", desc: "A torrent of black flame — devastating frontal damage." },
      { key: 2, name: "Wing Buffet", icon: "Wind", clipKey: "mo_0077_btl_2002", effect: "charge", desc: "Beat of vast wings — hurls foes back." },
      { key: 3, name: "Tail Sweep", icon: "Swords", clipKey: "mo_0077_btl_2101", effect: "impact", desc: "Sweeping tail strike — wide arc damage." },
      { key: 4, name: "Dragon's Roar", icon: "Megaphone", clipKey: "mo_0077_btl_0005", effect: "roar", desc: "A terror-roar that unmakes the courage of foes." },
      { key: 5, name: "Cataclysm", icon: "Zap", clipKey: "mo_0077_btl_2201", effect: "stun", desc: "An apocalyptic blast — stuns all around you." },
    ],
    passives: [
      { name: "Apex", icon: "Flame", desc: "Legendary apex predator — vastly amplified damage." },
      { name: "Dragonscale", icon: "Shield", desc: "Obsidian scales grant innate damage reduction." },
      { name: "Terror", icon: "Crosshair", desc: "Wounded foes flee in dread." },
    ],
  },
  // ── Mallard (travel) ───────────────────────────────────────────────────────
  mallard: {
    id: "mallard",
    label: "Mallard",
    role: "travel",
    blurb: "Travel — take wing, glide far, and skim across water.",
    modelUrl: formUrl("mallard"),
    emblem: WORGE_EMBLEM,
    accent: "#2f8f57",
    idleClip: "mallard_idle_pose_01",
    walkClip: "mallard_walk_fwd",
    runClip: "mallard_run_fwd_01",
    abilities: [
      { key: 1, name: "Take Flight", icon: "ArrowUp", clipKey: "mallard_low_pose_to_fly_fwd", effect: "leap", desc: "Leap skyward and take to the air." },
      { key: 2, name: "Glide", icon: "Wind", clipKey: "mallard_fly_fwd_01", effect: "dash", desc: "Swift gliding flight — cover ground fast." },
      { key: 3, name: "Barrel Roll", icon: "Feather", clipKey: "mallard_fly_evade", effect: "dodge", desc: "Rolling aerial evade — dodge and reposition." },
      { key: 4, name: "Quack", icon: "Megaphone", clipKey: "mallard_idle_head", effect: "roar", desc: "A startling call that unsettles foes." },
      { key: 5, name: "Preen", icon: "HeartPulse", clipKey: "mallard_water_idle_preening_01", effect: "heal", desc: "Settle and preen — a steady self-heal." },
    ],
    passives: [
      { name: "Featherfall", icon: "Feather", desc: "Negates fall impact from any height." },
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Waterborne", icon: "Droplet", desc: "Moves unhindered across water." },
    ],
  },
  // ── Cape Buffalo (tank) ────────────────────────────────────────────────────
  buffalo: {
    id: "buffalo",
    label: "Cape Buffalo",
    role: "tank",
    blurb: "Tank — an immovable wall of horn and muscle.",
    modelUrl: formUrl("buffalo"),
    emblem: WORGE_EMBLEM,
    accent: "#6e4a30",
    idleClip: "cape_buffalo_idle_pose_01",
    walkClip: "cape_buffalo_walk_fwd_01",
    runClip: "cape_buffalo_run_fwd_01",
    abilities: [
      { key: 1, name: "Gore", icon: "Swords", clipKey: "cape_buffalo_attack_01", effect: "impact", desc: "Drive the horns — heavy frontal damage." },
      { key: 2, name: "Stampede", icon: "Wind", clipKey: "cape_buffalo_trot_fwd_01", effect: "charge", desc: "Thundering charge that knocks foes aside." },
      { key: 3, name: "Bellow", icon: "Megaphone", clipKey: "cape_buffalo_idle_call_01", effect: "taunt", desc: "A bellowing call — forces foes to attack you." },
      { key: 4, name: "Brace", icon: "Shield", clipKey: "cape_buffalo_hit_chest_lft_01", effect: "armor", desc: "Set the hooves — stacks armour." },
      { key: 5, name: "Graze", icon: "HeartPulse", clipKey: "cape_buffalo_idle_eat_01", effect: "heal", desc: "Recover between fights — a self-heal." },
    ],
    passives: [
      { name: "Bulwark", icon: "Anchor", desc: "Greatly reduced knockback — you hold your ground." },
      { name: "Provoke", icon: "Crosshair", desc: "Bellow pulls every foe within range." },
      { name: "Herd Strength", icon: "Flame", desc: "Tougher the longer the fight drags on." },
    ],
  },
  // ── Lynx (dps) ─────────────────────────────────────────────────────────────
  lynx: {
    id: "lynx",
    label: "Lynx",
    role: "dps",
    blurb: "DPS — a lightning ambush predator that bleeds its prey.",
    modelUrl: formUrl("lynx"),
    emblem: WORGE_EMBLEM,
    accent: "#b07f33",
    idleClip: "lynx_idle_pose_01",
    walkClip: "lynx_walk_fwd_01",
    runClip: "lynx_run_fwd_01",
    abilities: [
      { key: 1, name: "Pounce", icon: "Swords", clipKey: "lynx_hunting_01", effect: "impact", desc: "Leaping strike from cover — burst damage." },
      { key: 2, name: "Rake", icon: "Droplets", clipKey: "lynx_hunting_02", effect: "bleed", desc: "Raking claws open a stacking Bleed." },
      { key: 3, name: "Dash", icon: "Wind", clipKey: "lynx_sprint_fwd_01", effect: "dash", desc: "Explosive sprint — close the gap instantly." },
      { key: 4, name: "Screech", icon: "Megaphone", clipKey: "lynx_idle_call_01", effect: "roar", desc: "A piercing screech that rattles foes." },
      { key: 5, name: "Slink", icon: "Footprints", clipKey: "lynx_idle_shake_01", effect: "dodge", desc: "Low slinking evade — dodge and reposition." },
    ],
    passives: [
      { name: "Frenzy", icon: "Flame", desc: "Attack speed rises as your health falls." },
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Hemorrhage", icon: "Droplet", desc: "Every attack applies a stacking Bleed." },
    ],
  },
  // ── Stag (travel) ──────────────────────────────────────────────────────────
  deer: {
    id: "deer",
    label: "Stag",
    role: "travel",
    blurb: "Travel — bound across the wilds, swift and surefooted.",
    modelUrl: formUrl("deer"),
    emblem: WORGE_EMBLEM,
    accent: "#8a6a44",
    idleClip: "deer_idle_pose",
    walkClip: "deer_walk_fwd_01",
    runClip: "deer_run_fwd_01",
    abilities: [
      { key: 1, name: "Bound", icon: "ArrowUp", clipKey: "deer_low_pose_to_jump_fwd", effect: "leap", desc: "Spring far — clear wide gaps in one bound." },
      { key: 2, name: "Canter", icon: "Wind", clipKey: "deer_canter_fwd_01", effect: "dash", desc: "Swift travel gait — cover ground tirelessly." },
      { key: 3, name: "Antler Gore", icon: "Hammer", clipKey: "deer_idle_shake_02_kick", effect: "impact", desc: "Lower the antlers — knock the target back." },
      { key: 4, name: "Stomp", icon: "Zap", clipKey: "deer_idle_alerted_stomp_lft_leg_01", effect: "stun", desc: "Hammering stomp — briefly stuns nearby foes." },
      { key: 5, name: "Bolt", icon: "Footprints", clipKey: "deer_sprint_fwd_01", effect: "charge", desc: "Panic sprint — burst away at full speed." },
    ],
    passives: [
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Cliffwalker", icon: "Mountain", desc: "Scales steep, broken terrain with ease." },
      { name: "Featherfall", icon: "Feather", desc: "Negates fall impact from any height." },
    ],
  },
  // ── Labrador (travel companion) ────────────────────────────────────────────
  labrador: {
    id: "labrador",
    label: "Labrador",
    role: "travel",
    blurb: "Travel — a loyal, tireless companion with a keen nose.",
    modelUrl: formUrl("labrador"),
    emblem: WORGE_EMBLEM,
    accent: "#caa24c",
    idleClip: "labrador_idle_aggressive_pose_01",
    walkClip: "labrador_walk_fwd_01",
    runClip: "labrador_run_fwd_01",
    abilities: [
      { key: 1, name: "Warning Bark", icon: "Megaphone", clipKey: "labrador_idle_bark_04_warning", effect: "taunt", desc: "A sharp bark that draws foes to you." },
      { key: 2, name: "Dig", icon: "Hammer", clipKey: "labrador_idle_one_off_dig_01", effect: "impact", desc: "Furious dig — flings debris at nearby foes." },
      { key: 3, name: "Fetch Dash", icon: "Wind", clipKey: "labrador_sprint_fwd_01", effect: "dash", desc: "Eager sprint — close the gap fast." },
      { key: 4, name: "Dodge", icon: "Footprints", clipKey: "labrador_idle_to_dodge_lft_01", effect: "dodge", desc: "Nimble sidestep — evade a blow." },
      { key: 5, name: "Leap", icon: "ArrowUp", clipKey: "labrador_idle_pose_to_jump_fwd_01", effect: "leap", desc: "Bounding leap to clear obstacles." },
    ],
    passives: [
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Keen Nose", icon: "Crosshair", desc: "Senses foes and resources at greater range." },
      { name: "Loyal", icon: "HeartPulse", desc: "Recovers health steadily while out of combat." },
    ],
  },
  // ── Lioness (dps) ──────────────────────────────────────────────────────────
  lioness: {
    id: "lioness",
    label: "Lioness",
    role: "dps",
    blurb: "DPS — apex huntress: maul, pounce, and roar.",
    modelUrl: formUrl("lioness"),
    emblem: WORGE_EMBLEM,
    accent: "#c0883c",
    idleClip: "lion_idle_static_pose_01",
    walkClip: "lion_walk_fwd_01",
    runClip: "lion_run_fwd_01",
    abilities: [
      { key: 1, name: "Maul", icon: "Swords", clipKey: "lion_attack_fwd_01", effect: "impact", desc: "Savage claw combo — heavy frontal damage." },
      { key: 2, name: "Pounce", icon: "ArrowUp", clipKey: "lion_low_pose_to_jump_fwd_01", effect: "leap", desc: "Leap onto prey from range." },
      { key: 3, name: "Roar", icon: "Megaphone", clipKey: "lion_roar", effect: "roar", desc: "A thunderous roar that cows nearby foes." },
      { key: 4, name: "Sprint", icon: "Wind", clipKey: "lion_sprint_fwd_01", effect: "charge", desc: "Full-tilt charge that bowls foes over." },
      { key: 5, name: "Swipe", icon: "Droplets", clipKey: "lion_attack_close_lft", effect: "bleed", desc: "Close raking swipe — opens a Bleed." },
    ],
    passives: [
      { name: "Frenzy", icon: "Flame", desc: "Attack speed rises as your health falls." },
      { name: "Pack Hunter", icon: "Crosshair", desc: "Deals more damage to isolated foes." },
      { name: "Ambush", icon: "Footprints", desc: "First strike from stealth hits far harder." },
    ],
  },
};

export const FORM_IDS: FormId[] = [
  "bear",
  "iguana",
  "boar",
  "goat",
  "racalvin",
  "fatalis",
  "mallard",
  "buffalo",
  "lynx",
  "deer",
  "labrador",
  "lioness",
];

// Default slot assignment for a fresh worge: Shift+1 Bear, Shift+2 Boar, Shift+3 Goat.
export const DEFAULT_FORM_SLOTS: Record<1 | 2 | 3, FormId> = {
  1: "bear",
  2: "boar",
  3: "goat",
};

export const ROLE_LABEL: Record<FormRole, string> = {
  tank: "Tank",
  dps: "DPS",
  travel: "Travel",
};

/** Strip any "armature|" action prefix and lowercase, for robust clip matching. */
export function normalizeClip(name: string): string {
  const bar = name.lastIndexOf("|");
  const tail = bar >= 0 ? name.slice(bar + 1) : name;
  return tail.trim().toLowerCase();
}

/** Lowercased, trimmed "|"-delimited segments of a clip name (e.g. Fatalis's
 *  "Armature|Armature|mo_0077_btl_2001|Base Layer" → [...,"mo_0077_btl_2001",...]). */
function clipSegments(name: string): string[] {
  return name
    .split("|")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Resolve a desired clip key to an actual AnimationClip name present on the model.
 * Tries, in order: exact suffix match, exact match on ANY "|"-segment (handles
 * exports whose meaningful name is mid-string, e.g. Fatalis "…|clip|Base Layer"),
 * then a loose contains on any segment. Returns the real name or null if absent.
 */
export function resolveClip(want: string, available: string[]): string | null {
  const target = normalizeClip(want);
  for (const n of available) {
    if (normalizeClip(n) === target) return n;
  }
  for (const n of available) {
    if (clipSegments(n).includes(target)) return n;
  }
  // Fall back to a looser contains match (handles minor export drift).
  for (const n of available) {
    if (clipSegments(n).some((seg) => seg.includes(target))) return n;
  }
  return null;
}
