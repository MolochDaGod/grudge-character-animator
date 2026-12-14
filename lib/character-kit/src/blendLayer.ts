// ── BlendLayer — animation blend system on top of AnimationDirector ───────────
//
// Attaches to every character (studio Spar, /world, NPCs): 1D/2D loco sampling,
// crossfade rules, additive overlay slots, upper/lower body blend, root-motion
// flags, and a state machine driven by AnimGraphConditions.
//
// Does not replace AnimationDirector — it feeds gait + overlay channels.

import * as THREE from "three";
import { AnimationDirector, type OneShotOpts } from "./animDirector";
import { loadBakedClip } from "./anims";
import {
  ANIM_STATES,
  DEFAULT_BLEND_CONTROLS,
  EMPTY_ANIM_CONDITIONS,
  bakedRolePath,
  crossfadeFor,
  evaluateAnimState,
  overlayBlendForState,
  roleForState,
  type AnimGraphConditions,
  type AnimGraphState,
  type BlendGraphControls,
  type StudioAnimRole,
} from "@workspace/game-content";
// StudioAnimRole / blend graph SSOT live in game-content (shared with Spar AI).

export interface BlendLayerOpts {
  /** Prefetch these roles on construct (async). */
  prefetchRoles?: StudioAnimRole[];
}

export class BlendLayer {
  readonly director: AnimationDirector;
  private conditions: AnimGraphConditions = { ...EMPTY_ANIM_CONDITIONS };
  private controls: BlendGraphControls = {
    ...DEFAULT_BLEND_CONTROLS,
    additiveWeights: { ...DEFAULT_BLEND_CONTROLS.additiveWeights },
  };
  private state: AnimGraphState = "idle";
  private clipCache = new Map<string, THREE.AnimationClip>();
  private loadGen = 0;
  private lastRole: StudioAnimRole | null = null;
  private rootMotion = false;

  constructor(director: AnimationDirector, _opts: BlendLayerOpts = {}) {
    this.director = director;
  }

  get graphState(): AnimGraphState {
    return this.state;
  }

  get blendControls(): BlendGraphControls {
    return this.controls;
  }

  get usingRootMotion(): boolean {
    return this.rootMotion;
  }

  setControls(patch: Partial<BlendGraphControls>): void {
    this.controls = {
      ...this.controls,
      ...patch,
      additiveWeights: {
        ...this.controls.additiveWeights,
        ...(patch.additiveWeights ?? {}),
      },
    };
  }

  setConditions(patch: Partial<AnimGraphConditions>): void {
    this.conditions = { ...this.conditions, ...patch };
  }

  getConditions(): AnimGraphConditions {
    return this.conditions;
  }

  /** Studio / AI: force-play a role as overlay one-shot or loop. */
  async playRole(
    role: StudioAnimRole,
    opts: OneShotOpts & { loop?: boolean } = {},
  ): Promise<void> {
    const clip = await this.loadRole(role);
    if (!clip) return;
    const fade =
      opts.fade ??
      crossfadeFor(this.state, this.state === "idle" ? "attack" : this.state, this.controls);
    const blend = opts.blend ?? overlayBlendForState(this.state, this.controls);
    if (opts.loop) {
      this.director.playLoop(clip, fade, blend);
    } else {
      this.director.playOneShot(clip, { ...opts, fade, blend });
    }
    this.lastRole = role;
  }

  /** Prefetch baked clips for roles (Spar warm-up). */
  async prefetch(roles: StudioAnimRole[]): Promise<void> {
    await Promise.all(roles.map((r) => this.loadRole(r)));
  }

  private async loadRole(role: StudioAnimRole): Promise<THREE.AnimationClip | null> {
    const rel = bakedRolePath(role);
    const cached = this.clipCache.get(rel);
    if (cached) return cached;
    const gen = this.loadGen;
    try {
      const clip = await loadBakedClip(rel);
      if (gen !== this.loadGen) return null;
      this.clipCache.set(rel, clip);
      return clip;
    } catch (err) {
      console.warn(`[BlendLayer] failed to load role ${role} (${rel})`, err);
      return null;
    }
  }

  /**
   * Tick: evaluate state machine, drive gait / overlays.
   * Call once per frame AFTER setting conditions; director.update is called here.
   */
  update(delta: number): void {
    const next = evaluateAnimState(this.conditions, this.controls);
    const fade = crossfadeFor(this.state, next, this.controls);
    const role = roleForState(next, this.conditions, this.controls);
    const def = ANIM_STATES[next];
    this.rootMotion = def.rootMotion;

    const overlayStates: AnimGraphState[] = [
      "attack",
      "cast",
      "block",
      "dodge",
      "hit",
      "emote",
      "down",
      "dead",
      "air",
    ];
    const isOverlay = overlayStates.includes(next);
    const isLoco = next === "idle" || next === "loco" || next === "sprint";

    if (next !== this.state) {
      this.state = next;
      if (isOverlay) {
        const blend = overlayBlendForState(next, this.controls);
        void this.playRole(role, {
          fade,
          blend,
          loop: def.loop && (next === "air" || next === "emote"),
        });
      } else if (this.director.busy || this.director.loopActive) {
        this.director.clearOverlay(fade);
      }
    } else if (isLoco && role !== this.lastRole && !this.director.busy) {
      this.lastRole = role;
    }

    const moving =
      next === "loco" ||
      next === "sprint" ||
      this.conditions.moving ||
      (this.controls.gaitPreview > 0.05 && isLoco);
    const sprinting =
      next === "sprint" ||
      this.conditions.sprinting ||
      this.controls.gaitPreview > 0.85;
    if (isLoco) {
      if (this.controls.gaitPreview > 0.05 && this.controls.forceState) {
        this.director.setGaitTarget(
          this.controls.gaitPreview > 0.08,
          this.controls.gaitPreview > 0.85,
        );
      } else {
        this.director.setGaitTarget(moving && next !== "idle", sprinting);
      }
    } else if (!this.director.busy) {
      this.director.setGaitTarget(false, false);
    }

    this.director.update(delta);
  }

  dispose(): void {
    this.loadGen++;
    this.clipCache.clear();
  }
}

/** Attach a BlendLayer to an existing director (studio / Spar / NPC). */
export function attachBlendLayer(
  director: AnimationDirector,
  opts?: BlendLayerOpts,
): BlendLayer {
  return new BlendLayer(director, opts);
}
