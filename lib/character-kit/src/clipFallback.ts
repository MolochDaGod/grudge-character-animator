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

// Re-verified 2026-12-05: sword_shield/{idle,walk,run,attack,cast,death} and
// longbow/{walk,run,attack} answer the HTML info page (HTTP 200), not clips, so
// every Warrior/Ranger load fell through to role fallbacks, whose run fallback
// was the 2.53 s locomotion/running ROLL. Point at files that exist.
export const LIVE_SHARED = {
  idle: "sword_shield/sword-and-shield-idle",
  walk: "locomotion/walking",
  run: "mixamo/locomotion/running",
  attack: "sword_shield/sword-and-shield-slash",
  cast: "magic/staffattack",
  death: "ki/melee/Male/Combat/HumanM@Death01",
  bowIdle: "longbow/idle",
  bowWalk: "longbow/walk-forward",
  bowRun: "longbow/run-forward",
  bowAttack: "longbow/recoil",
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
  const leaf = (rel.split("/").pop() || "").toLowerCase().replace(/[-_]/g, " ");
  const back = /\bback(ward)?s?\b/.test(leaf);
  const left = /\bleft\b/.test(leaf) && !/forward left|backward left/.test(leaf);
  const right = /\bright\b/.test(leaf) && !/forward right|backward right/.test(leaf);
  if (/crouch|kneel/.test(leaf)) return ["locomotion/crouch_idle", "uploads/action/Crouch_Idle"];
  if (/idle/.test(leaf)) return ["locomotion/idle", LIVE_SHARED.idle, LIVE_SHARED.unarmedIdle];
  if (/walk/.test(leaf)) {
    if (back) return ["uploads/locomotion/walking_backwards", LIVE_SHARED.walk];
    if (left) return ["locomotion/left strafe walking", LIVE_SHARED.walk];
    if (right) return ["locomotion/right strafe walking", LIVE_SHARED.walk];
    return [LIVE_SHARED.walk];
  }
  if (/strafe/.test(leaf)) {
    if (/right|2$/.test(leaf)) return ["locomotion/right strafe", "locomotion/right strafe walking"];
    return ["locomotion/left strafe", "locomotion/left strafe walking"];
  }
  if (/run|sprint/.test(leaf)) {
    // never the locomotion/running ROLL
    if (back) return ["uploads/locomotion/run_backwards", LIVE_SHARED.run];
    if (left) return ["locomotion/left strafe", LIVE_SHARED.run];
    if (right) return ["locomotion/right strafe", LIVE_SHARED.run];
    return [LIVE_SHARED.run];
  }
  if (/cast|staff|spell|magic/.test(leaf)) return [LIVE_SHARED.cast];
  if (/attack|slash|shot|recoil|fire|combo/.test(leaf)) return [LIVE_SHARED.attack, LIVE_SHARED.bowAttack];
  if (/death|die/.test(leaf)) return [LIVE_SHARED.death];
  return ["locomotion/idle", LIVE_SHARED.idle];
}

/**
 * Spelling twins. The CDN mixes "pistol/pistol walk backward" (spaces) with
 * tables that ask for "pistol/pistol-walk-backward" (kebab); 27 such pistol /
 * longbow / rifle / sword_shield names only exist in the spaced form. The
 * 2h_melee/great-sword-* tree does not exist at all; its files live under
 * sword/great sword *. locomotion_8way/* is not on the CDN either and resolves
 * through roleFallback by direction.
 */
function spellingTwins(rel: string): string[] {
  const i = rel.lastIndexOf("/");
  const dir = rel.slice(0, i + 1);
  const leaf = rel.slice(i + 1);
  const out: string[] = [];
  if (leaf.includes("-")) out.push(dir + leaf.replace(/-/g, " "));
  if (leaf.includes(" ")) out.push(dir + leaf.replace(/ /g, "-"));
  const gs = rel.match(/^2h_melee\/great-sword-(.+)$/);
  if (gs) out.push(`sword/great sword ${gs[1].replace(/-/g, " ")}`);
  return out;
}

/** Ordered baked-rel candidates for a pack path that may 404 on R2. */
export function bakedCandidates(rel: string): string[] {
  const n = normalizeRel(rel);
  const extras = ALIASES[n] || [];
  return unique([n, ...spellingTwins(n), ...extras, ...roleFallback(n)]);
}
