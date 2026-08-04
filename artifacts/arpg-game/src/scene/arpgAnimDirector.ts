/**
 * ARPG animation director — locomotion blend tree + one-shot overlay.
 *
 * Ports the /world AnimationDirector overlay pattern onto DirLocoBlend:
 * locomotion always runs; one-shots / HUD previews play on an overlay channel
 * that scales locomotion by (1 − influence) so layers never fight at weight 1.
 *
 * Critical: `update(dt)` MUST advance the shared AnimationMixer. Without that,
 * post-mixer grip wrist rolls compound every frame and guns appear to spin.
 */
import * as THREE from "three";
import { DirLocoBlend } from "./dirLocoBlend";

const OVERLAY_EASE = 1.35;

export type EnsureAction = (key: string) => THREE.AnimationAction | null;

export interface OneShotOpts {
  fade?: number;
  /** Peak overlay weight 0..1 (default 1 = full body takeover). */
  blend?: number;
  timeScale?: number;
  loop?: boolean;
  onEnd?: () => void;
}

function clampBlend(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 1;
  return Math.min(1, Math.max(0, v));
}

export class ArpgAnimDirector {
  readonly loco: DirLocoBlend;
  private readonly mixer: THREE.AnimationMixer;

  private overlay: THREE.AnimationAction | null = null;
  private overlayLoop = false;
  private overlayFade = 0.12;
  private overlayInf = 0;
  private overlayTarget = 0;
  private finishing = false;
  private overlayEnd: (() => void) | null = null;
  /** Cloned clips so overlay never shares an action with a loco band. */
  private readonly overlayClones = new Map<string, THREE.AnimationClip>();

  constructor(mixer: THREE.AnimationMixer, ensureAction: EnsureAction) {
    this.mixer = mixer;
    this.loco = new DirLocoBlend(ensureAction);
    this.mixer.addEventListener("finished", this.onFinished);
  }

  get loopActive(): boolean {
    return this.overlay !== null && this.overlayLoop && this.overlayInf > 0.03;
  }

  /** True while a non-loop overlay is playing at meaningful weight. */
  get busy(): boolean {
    return (
      this.overlay !== null &&
      !this.overlayLoop &&
      !this.finishing &&
      this.overlayInf > 0.5
    );
  }

  private overlayCloneFor(clip: THREE.AnimationClip): THREE.AnimationClip {
    let c = this.overlayClones.get(clip.uuid);
    if (!c) {
      c = clip.clone();
      this.overlayClones.set(clip.uuid, c);
    }
    return c;
  }

  private startOverlay(clip: THREE.AnimationClip, opts: OneShotOpts): void {
    if (this.overlay) {
      this.overlay.stop();
      this.overlay = null;
    }
    const clone = this.overlayCloneFor(clip);
    const action = this.mixer.clipAction(clone);
    action.reset();
    action.setLoop(
      opts.loop ? THREE.LoopRepeat : THREE.LoopOnce,
      opts.loop ? Infinity : 1,
    );
    action.clampWhenFinished = !opts.loop;
    action.enabled = true;
    action.timeScale = opts.timeScale ?? 1;
    // Weight is driven each frame by overlayInf; seed at 0 so fade-in is smooth.
    action.setEffectiveWeight(0);
    action.play();
    this.overlay = action;
    this.overlayLoop = !!opts.loop;
    this.overlayFade = opts.fade ?? 0.12;
    this.overlayTarget = clampBlend(opts.blend);
    this.finishing = false;
    this.overlayEnd = opts.onEnd ?? null;
  }

  /** Play a one-shot overlay (reload, roll, melee, throw, HUD preview). */
  playOneShot(clip: THREE.AnimationClip, opts: OneShotOpts = {}): void {
    this.startOverlay(clip, { ...opts, loop: false });
  }

  /** Play a looping overlay (HUD anim preview). */
  playLoop(clip: THREE.AnimationClip, fade = 0.15, blend = 1): void {
    this.startOverlay(clip, { fade, blend, loop: true });
  }

  clearOverlay(fade = 0.12): void {
    if (!this.overlay) return;
    this.overlayFade = fade;
    this.overlayTarget = 0;
    this.finishing = true;
  }

  private onFinished = (e: { action: THREE.AnimationAction }): void => {
    if (this.overlay && e.action === this.overlay && !this.overlayLoop) {
      this.finishing = true;
      this.overlayTarget = 0;
    }
  };

  update(dt: number): void {
    // 1) Overlay influence ramp + teardown (before weights this frame).
    if (this.overlay) {
      const k =
        1 -
        Math.exp(
          -(OVERLAY_EASE / Math.max(0.02, this.overlayFade)) * dt,
        );
      this.overlayInf += (this.overlayTarget - this.overlayInf) * k;

      if (this.finishing && this.overlayInf < 0.02) {
        this.overlay.stop();
        const end = this.overlayEnd;
        this.overlay = null;
        this.overlayEnd = null;
        this.finishing = false;
        this.overlayInf = 0;
        if (end) end();
      }
    } else {
      this.overlayInf = 0;
    }

    // 2) Loco underlays under overlay so total weight stays ≤ 1.
    const locoScale = 1 - this.overlayInf;
    this.loco.setLocoScale(locoScale);
    this.loco.update(dt);
    if (this.overlay) this.overlay.setEffectiveWeight(this.overlayInf);

    // 3) Advance the mixer — poses every bone. MUST run every frame; without
    // this, post-mixer grip rolls compound and weapons appear to spin.
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.removeEventListener("finished", this.onFinished);
    if (this.overlay) {
      this.overlay.stop();
      this.overlay = null;
    }
    this.overlayEnd = null;
    this.overlayInf = 0;
    this.overlayTarget = 0;
    this.finishing = false;
    this.overlayClones.clear();
    this.loco.reset();
  }
}
