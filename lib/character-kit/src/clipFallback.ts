/**
 * Live Character Studio clip aliases.
 *
 * R2 ships two naming schemes (`sword_shield/idle` AND
 * `sword_shield/sword-and-shield-idle`). Pack SSOT sometimes points at a third
 * (spaces, miya_*, monkey_staff) that 404s. Elf has no `/assets/elves/animations`
 * tree; dwarf only has worker/run/idle FBX. Combat for both races is the shared
 * Bip001 packs — never Mixamo, never a missing race FBX folder.
 *
 * Verified 2026-09-11 on character.grudge-studio.com.
 */

export const LIVE_SHARED = {
  idle: "sword_shield/idle",
  walk: "sword_shield/walk",
  run: "mixamo/locomotion/running",
  attack: "sword_shield/attack",
  cast: "sword_shield/cast",
  death: "sword_shield/death",
  bowIdle: "longbow/idle",
  bowWalk: "longbow/walk",
  bowRun: "longbow/run-forward",
  bowAttack: "longbow/attack",
  unarmedIdle: "unarmed/fight_idle",
  unarmedAttack: "unarmed/punching",
  magicIdle: "magic/standing-idle",
  magicWalk: "magic/standing-walk-forward",
  magicRun: "magic/standing-run-forward",
  magicAttack: "magic/staffattack",
} as const;

const ALIASES: Record<string, string[]> = {
  "sword_shield/sword and shield idle": [LIVE_SHARED.idle, "sword_shield/sword-and-shield-idle"],
  "sword_shield/sword-and-shield-idle": [LIVE_SHARED.idle],
  "sword_shield/sword-and-shield-run": [LIVE_SHARED.run, "mixamo/locomotion/running"],
  "sword_shield/sword-and-shield-slash": [LIVE_SHARED.attack],
  "sword_shield/sword-and-shield-attack": [LIVE_SHARED.attack],
  "monkey_staff/locomotion/idle": [LIVE_SHARED.magicIdle, LIVE_SHARED.idle],
  "monkey_staff/locomotion/run": [LIVE_SHARED.magicRun, LIVE_SHARED.run],
  "monkey_staff/combat/attack-a": [LIVE_SHARED.magicAttack, LIVE_SHARED.attack],
  "miya_longbow/locomotion/idle-aim": [LIVE_SHARED.bowIdle, "longbow/aim-idle"],
  "miya_longbow/locomotion/walk": [LIVE_SHARED.bowWalk, "longbow/walk-forward"],
  "miya_longbow/locomotion/run": [LIVE_SHARED.bowRun, "longbow/run-forward"],
  "miya_longbow/combat/shot-a": [LIVE_SHARED.bowAttack, "longbow/recoil"],
  "longbow/standing idle 02 looking": [LIVE_SHARED.bowIdle, LIVE_SHARED.idle],
  "longbow/idle-aim": [LIVE_SHARED.bowIdle, "longbow/aim-idle"],
  "magic/idle": [LIVE_SHARED.magicIdle, LIVE_SHARED.idle],
  "magic/cast": [LIVE_SHARED.magicAttack, LIVE_SHARED.cast],
  "magic/standing idle": [LIVE_SHARED.magicIdle],
  // Legacy / missing catalog paths → staged kebab bakes (warlords skill mapping).
  "uploads/locomotion/Crawling": ["locomotion/crawl"],
  "uploads/locomotion/hard_landing": ["locomotion/jump", "locomotion/climbup_1m"],
  "uploads/locomotion/Jump_From_Wall": ["locomotion/climbup_1m", "locomotion/jump"],
  "uploads/locomotion/Climbing_To_Top": ["locomotion/climbup_1m"],
  "action/northern soul spin combo": ["combat/finisher", "combat/attack"],
  "action/throw object": ["rifle/toss-grenade"],
  "uploads_2026_06/combat/melee run jump attack": ["combat/finisher"],
  "locomotion/dodging": ["locomotion/dodge_fwd"],
  "pistol/pistol idle": ["pistol/pistol-idle"],
  "pistol/pistol walk": ["pistol/pistol-walk"],
  "pistol/pistol run": ["pistol/pistol-run"],
  "pistol/pistol aim": ["pistol/pistol-idle"],
  "locomotion/left strafe": ["locomotion/left-strafe"],
  "locomotion/right strafe": ["locomotion/right-strafe"],
  "locomotion/left strafe walking": ["locomotion/left-strafe-walking"],
  "locomotion/right strafe walking": ["locomotion/right-strafe-walking"],
  // Universal studio / Spar bank → staged kebab (all eras share these).
  "mixamo/locomotion/running": ["locomotion/running"],
  "magic/standing-land-to-standing-idle": ["magic/standing-land-to-standing-idle", "locomotion/jump"],
  "rifle/hit-reaction": ["rifle/hit-reaction", "combat/attack"],
  "sword_shield/death": ["rifle/hit-reaction", "combat/attack"],
  "sword_shield/cast": ["magic/staffattack", "sword_shield/sword-and-shield-attack"],
  "locomotion/plant_seed": ["locomotion/plant_seed", "magic/standing-idle"],
  "locomotion/falling_idle": ["locomotion/jump"],
  "locomotion/getting_up": ["magic/standing-land-to-standing-idle", "locomotion/jump"],
};

function unique(rels: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const rel of rels) {
    const n = normalizeRel(rel);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

export function normalizeRel(rel: string): string {
  return String(rel || "")
    .replace(/^\/+/, "")
    .replace(/^anims\/baked\//, "")
    .replace(/\.json$/i, "")
    .replace(/\.fbx$/i, "");
}

/** Map a viewer anim.file (FBX or baked JSON) onto a baked relative path. */
export function bakedRelFromAnimFile(file: string): string | null {
  const raw = String(file || "");
  if (!raw) return null;
  if (raw.includes("/anims/")) {
    return normalizeRel(raw.replace(/^.*\/anims\/(?:baked\/)?/, ""));
  }
  if (/\/assets\/(elves|dwarves)\//i.test(raw)) {
    const n = raw.toLowerCase();
    if (/death/.test(n)) return LIVE_SHARED.death;
    if (/attack|cast/.test(n)) return LIVE_SHARED.attack;
    if (/run/.test(n)) return LIVE_SHARED.run;
    if (/walk/.test(n)) return LIVE_SHARED.walk;
    return LIVE_SHARED.idle;
  }
  return null;
}

function roleFallback(rel: string): string[] {
  const leaf = (rel.split("/").pop() || "").toLowerCase();
  if (/idle/.test(leaf)) return [LIVE_SHARED.idle, LIVE_SHARED.unarmedIdle];
  if (/walk/.test(leaf)) return [LIVE_SHARED.walk, "locomotion/walking"];
  // never the locomotion/running ROLL
  if (/run|sprint/.test(leaf)) return [LIVE_SHARED.run];
  if (/cast|staff/.test(leaf)) return [LIVE_SHARED.cast, LIVE_SHARED.magicAttack];
  if (/attack|slash|shot|recoil/.test(leaf)) return [LIVE_SHARED.attack, LIVE_SHARED.bowAttack];
  if (/death/.test(leaf)) return [LIVE_SHARED.death];
  return [LIVE_SHARED.idle];
}

/** Ordered baked-rel candidates for a pack path that may 404 on R2. */
export function bakedCandidates(rel: string): string[] {
  const n = normalizeRel(rel);
  const extras = ALIASES[n] || [];
  return unique([n, ...extras, ...roleFallback(n)]);
}
