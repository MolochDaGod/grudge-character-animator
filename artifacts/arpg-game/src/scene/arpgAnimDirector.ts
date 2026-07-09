/**
 * ARPG animation director — locomotion blend tree + one-shot overlay.
 * Used by HeavyRig for gait, fire overlays, and anim-panel previews.
 */
import * as THREE from "three";
import { DirLocoBlend } from "./dirLocoBlend";

export type EnsureAction = (key: string) => THREE.AnimationAction | null;

export interface OneShotOpts {
  fade?: number;
  blend?: number;
  timeScale?: number;
  loop?: boolean;
}

export class ArpgAnimDirector {
  readonly loco: DirLocoBlend;
  private mixer: THREE.AnimationMixer;
  private overlay: THREE.AnimationAction | null = null;
  private _loopActive = false;

  constructor(mixer: THREE.AnimationMixer, ensureAction: EnsureAction) {
    this.mixer = mixer;
    this.loco = new DirLocoBlend(ensureAction);
  }

  get loopActive(): boolean {
    return this._loopActive && this.overlay !== null;
  }

  update(dt: number): void {
    this.loco.update(dt);
    // Mixer is advanced by the rig when needed; keep hook for future work.
    void dt;
  }

  playOneShot(clip: THREE.AnimationClip, opts: OneShotOpts = {}): void {
    const fade = opts.fade ?? 0.12;
    const blend = opts.blend ?? 1;
    if (this.overlay) {
      this.overlay.fadeOut(fade);
      this.overlay = null;
    }
    const a = this.mixer.clipAction(clip);
    a.reset();
    a.setLoop(opts.loop ? THREE.LoopRepeat : THREE.LoopOnce, opts.loop ? Infinity : 1);
    a.clampWhenFinished = !opts.loop;
    a.enabled = true;
    a.setEffectiveWeight(blend);
    a.timeScale = opts.timeScale ?? 1;
    a.fadeIn(fade);
    a.play();
    this.overlay = a;
    this._loopActive = !!opts.loop;
    if (!opts.loop) {
      const onFinished = (e: { action: THREE.AnimationAction }) => {
        if (e.action !== a) return;
        this.mixer.removeEventListener("finished", onFinished);
        if (this.overlay === a) {
          this.overlay = null;
          this._loopActive = false;
        }
      };
      this.mixer.addEventListener("finished", onFinished);
    }
  }

  playLoop(clip: THREE.AnimationClip, fade = 0.15, blend = 1): void {
    this.playOneShot(clip, { fade, blend, loop: true });
  }

  clearOverlay(fade = 0.12): void {
    if (!this.overlay) return;
    this.overlay.fadeOut(fade);
    this.overlay = null;
    this._loopActive = false;
  }

  dispose(): void {
    this.clearOverlay(0);
    this.loco.reset();
  }
}
