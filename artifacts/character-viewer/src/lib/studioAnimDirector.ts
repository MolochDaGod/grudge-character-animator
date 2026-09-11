import * as THREE from "three";
import {
  AnimationDirector,
  loadBakedClip,
  type LocoClips,
} from "@workspace/character-kit";
import {
  asAnimPackId,
  idleVarietyBakedForPack,
  locoProfileForApiWeapon,
  type AnimPackId,
} from "@workspace/game-content";
import type { AnimationClip as AppAnimClip } from "../types/animations";
import { LOCOMOTION_ANIMS } from "../types/animations";

const SPRINT_MULT = 1.75;
const FADE = 0.12;

let director: AnimationDirector | null = null;
let bootstrapGen = 0;

export function getStudioDirector(): AnimationDirector | null {
  return director;
}

export function disposeStudioDirector(): void {
  director?.dispose();
  director = null;
  bootstrapGen++;
}

/** Cancel in-flight bootstrap and build a fresh director for the equipped pack. */
export async function bootstrapStudioDirector(
  mixer: THREE.AnimationMixer,
  animPack: string,
  apiWeaponId: string | null,
): Promise<AnimationDirector> {
  const gen = ++bootstrapGen;
  const fallbackPack = asAnimPackId(animPack);
  const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
  const bands = locoProf.bands;

  const [idle, walk, run] = await Promise.all([
    loadBakedClip(bands.idle),
    loadBakedClip(bands.walk),
    loadBakedClip(bands.run),
  ]);
  if (gen !== bootstrapGen) throw new Error("bootstrap cancelled");

  const sprint = run.clone();
  const loco: LocoClips = { idle, walk, run, sprint };
  const dir = new AnimationDirector(mixer, loco);
  dir.setLocoTimeScale("sprint", SPRINT_MULT);
  dir.primeLocomotion();
  director = dir;

  const altRels = idleVarietyBakedForPack(locoProf.omniPack, bands.idle);
  if (altRels.length > 0) {
    Promise.all(altRels.map((rel) => loadBakedClip(rel)))
      .then((clips) => {
        if (gen !== bootstrapGen || director !== dir) return;
        dir.setIdleAlternates(clips);
      })
      .catch((err) => console.warn("[studio] idle variety load failed", err));
  }

  return dir;
}

/** Hot-swap locomotion bands when the anim pack or API weapon changes. */
export async function swapStudioLocoBands(
  animPack: string,
  apiWeaponId: string | null,
): Promise<void> {
  const dir = director;
  if (!dir) return;
  const gen = bootstrapGen;
  const fallbackPack = asAnimPackId(animPack);
  const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
  const bands = locoProf.bands;

  const [idle, walk, run] = await Promise.all([
    loadBakedClip(bands.idle),
    loadBakedClip(bands.walk),
    loadBakedClip(bands.run),
  ]);
  if (gen !== bootstrapGen || director !== dir) return;

  const sprint = run.clone();
  dir.setLocoClip("idle", idle);
  dir.setLocoClip("walk", walk);
  dir.setLocoClip("run", run);
  dir.setLocoClip("sprint", sprint);

  const altRels = idleVarietyBakedForPack(locoProf.omniPack, bands.idle);
  if (altRels.length > 0) {
    Promise.all(altRels.map((rel) => loadBakedClip(rel)))
      .then((clips) => {
        if (gen !== bootstrapGen || director !== dir) return;
        dir.setIdleAlternates(clips);
      })
      .catch(() => {});
  }
}

/** True when the UI selection is the pack-idle rest pose (locomotion layer only). */
export function isPackIdleSelection(anim: AppAnimClip): boolean {
  if (anim.raceSpecific) return false;
  if (anim.file === LOCOMOTION_ANIMS[0].file) return true;
  if (anim.category !== "locomotion" || !anim.loop) return false;
  const n = anim.name.toLowerCase();
  return n === "idle" || n.startsWith("idle ");
}

/** Derive /world-style gait intent from the panel's selected locomotion clip. */
export function gaitIntentFromAnim(anim: AppAnimClip): { moving: boolean; sprinting: boolean } {
  if (isPackIdleSelection(anim)) return { moving: false, sprinting: false };
  if (anim.category !== "locomotion" || !anim.loop) {
    return { moving: false, sprinting: false };
  }
  const n = anim.name.toLowerCase();
  if (/sprint/.test(n)) return { moving: true, sprinting: true };
  if (/run/.test(n)) return { moving: true, sprinting: false };
  if (/walk|strafe|swagger|crawl|sneak/.test(n)) return { moving: true, sprinting: false };
  return { moving: false, sprinting: false };
}

export { FADE as STUDIO_ANIM_FADE, SPRINT_MULT as STUDIO_SPRINT_MULT };
export type { AnimPackId };