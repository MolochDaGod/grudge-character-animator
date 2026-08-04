// 8-direction locomotion with damped idle→walk→run→sprint gait blending.
// Mirrors the /world AnimationDirector band model, but resolves a separate clip
// per band for the active LocoDir so strafe / diagonal shooter clips all play.

import * as THREE from "three";
import type { LocoDir } from "@workspace/character-kit";

export type LocoBand = "idle" | "walk" | "run" | "sprint";

const BANDS: { band: LocoBand; at: number }[] = [
  { band: "idle", at: 0 },
  { band: "walk", at: 0.34 },
  { band: "run", at: 0.7 },
  { band: "sprint", at: 1 },
];

const GAIT_RATE = 9;
const GAIT_RATE_AIM = 6.5;

export type ResolveBand = (band: LocoBand, dir: LocoDir) => string;
type EnsureAction = (key: string) => THREE.AnimationAction | null;

/** Map stick magnitude + sprint into the damped gait axis (0 = idle, 1 = sprint). */
export function computeGaitTarget(
  speed01: number,
  sprint: boolean,
  moving: boolean,
): number {
  if (!moving || speed01 < 0.05) return 0;
  if (sprint) return 1;
  const t = Math.min(1, speed01);
  if (t < 0.6) return 0.34 + (t / 0.6) * 0.36;
  return 0.7 + ((t - 0.6) / 0.4) * 0.29;
}

export class DirLocoBlend {
  private gait = 0;
  private gaitTarget = 0;
  private gaitRate = GAIT_RATE;
  private dir: LocoDir = "forward";
  /** Multiplier applied to all loco weights (overlay channel scales this down). */
  private locoScale = 1;
  private readonly bandKeys: Record<LocoBand, string> = {
    idle: "",
    walk: "",
    run: "",
    sprint: "",
  };
  private readonly bandActions: Partial<Record<LocoBand, THREE.AnimationAction>> = {};
  private singleKey: string | null = null;
  private singleAction: THREE.AnimationAction | null = null;
  private mode: "blend" | "single" = "single";

  constructor(private readonly ensureAction: EnsureAction) {}

  /**
   * Scale locomotion underlays (0..1). ArpgAnimDirector sets this to
   * `(1 − overlayInfluence)` so one-shots don't double-weight with loco.
   */
  setLocoScale(scale: number): void {
    this.locoScale =
      typeof scale === "number" && Number.isFinite(scale)
        ? Math.min(1, Math.max(0, scale))
        : 1;
    // Single-mode weights aren't rewritten in update — re-apply immediately.
    if (this.mode === "single" && this.singleAction) {
      this.singleAction.setEffectiveWeight(this.locoScale);
    }
  }

  setSingle(key: string, fade = 0.18): void {
    if (this.mode === "single" && this.singleKey === key) return;
    this.fadeOutBlend(fade);
    this.mode = "single";
    this.gait = 0;
    this.gaitTarget = 0;
    const next = this.ensureAction(key);
    if (!next) return;
    const prev = this.singleAction;
    this.singleKey = key;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(this.locoScale);
    next.fadeIn(fade);
    next.play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.singleAction = next;
  }

  /**
   * Drive the 4-band blend for `dir`. Rebinds any band whose resolved clip key
   * changed (stance / crouch / aim toggles) even when direction is unchanged.
   */
  setBlend(dir: LocoDir, resolve: ResolveBand, fade = 0.15): void {
    if (this.singleAction) {
      this.singleAction.fadeOut(fade);
      this.singleAction = null;
      this.singleKey = null;
    }
    this.mode = "blend";
    this.dir = dir;
    for (const { band } of BANDS) {
      const key = resolve(band, dir);
      if (key === this.bandKeys[band] && this.bandActions[band]) continue;
      this.bandKeys[band] = key;
      const action = this.ensureAction(key);
      if (!action) continue;
      const prev = this.bandActions[band];
      action.enabled = true;
      action.setEffectiveWeight(0);
      action.play();
      if (prev && prev !== action) prev.fadeOut(fade);
      this.bandActions[band] = action;
    }
  }

  setGaitTarget(target: number): void {
    this.gaitTarget = target;
  }

  /** Slower gait chase while ADS reads more deliberate (TPS best practice). */
  setAiming(aiming: boolean): void {
    this.gaitRate = aiming ? GAIT_RATE_AIM : GAIT_RATE;
  }

  update(dt: number): void {
    if (this.mode === "single") {
      if (this.singleAction) {
        this.singleAction.setEffectiveWeight(this.locoScale);
      }
      return;
    }
    this.gait +=
      (this.gaitTarget - this.gait) * (1 - Math.exp(-this.gaitRate * dt));
    const w: Record<LocoBand, number> = { idle: 0, walk: 0, run: 0, sprint: 0 };
    if (this.gait >= 1) {
      w.sprint = 1;
    } else {
      for (let i = 0; i < BANDS.length - 1; i++) {
        const a = BANDS[i];
        const b = BANDS[i + 1];
        if (this.gait >= a.at && this.gait <= b.at) {
          const t = (this.gait - a.at) / (b.at - a.at);
          w[a.band] = 1 - t;
          w[b.band] = t;
          break;
        }
      }
    }
    for (const { band } of BANDS) {
      const action = this.bandActions[band];
      if (action) action.setEffectiveWeight(w[band] * this.locoScale);
    }
  }

  private fadeOutBlend(fade: number): void {
    for (const { band } of BANDS) {
      this.bandActions[band]?.fadeOut(fade);
    }
  }

  reset(): void {
    this.gait = 0;
    this.gaitTarget = 0;
    this.gaitRate = GAIT_RATE;
    this.locoScale = 1;
    this.mode = "single";
    this.singleKey = null;
    this.singleAction = null;
    for (const { band } of BANDS) {
      this.bandKeys[band] = "";
      delete this.bandActions[band];
    }
  }
}