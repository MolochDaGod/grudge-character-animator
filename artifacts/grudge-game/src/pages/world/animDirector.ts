import * as THREE from "three";
import { bakedRelOf, strideTimeScale } from "@workspace/character-kit";

// ── Animation director ────────────────────────────────────────────────────────
//
// A tick-driven orchestrator that owns the character's AnimationMixer and blends
// everything the world plays on the live skeleton. It exists to replace the old
// ad-hoc per-frame if/else crossfade with a small state machine that gives:
//
//   • SMOOTH BLENDED locomotion — idle→walk→run→sprint blended by a single damped
//     `gait` scalar (frame-rate independent), so starting/stopping ramps naturally
//     through walk instead of snapping between two clips.
//   • An OVERLAY channel for one-shots (attack / dodge / weapon skill) and loops
//     (the HUD anim preview). A single `overlayInfluence` (0..1) scales the whole
//     locomotion layer down as the overlay fades in, so the two layers never sum
//     past weight 1 (the classic additive-overshoot bug).
//   • PREDICTIVE input buffering — a one-shot requested while another is mid-play is
//     queued and fired the instant the active one enters its blend-out window, so
//     combos/dodges feel responsive without clipping the current move.
//
// Pure three.js (no React); GameCharacter drives it each frame via `update(delta)`.

export interface LocoClips {
  idle: THREE.AnimationClip;
  walk: THREE.AnimationClip;
  run: THREE.AnimationClip;
  sprint: THREE.AnimationClip;
}

export interface OneShotOpts {
  /** Blend in/out time in seconds. */
  fade?: number;
  /** Playback speed multiplier. */
  timeScale?: number;
  /**
   * Peak overlay influence 0..1 (default 1 = fully replaces locomotion). Values
   * below 1 cross-blend the one-shot WITH the underlying locomotion, so the AI
   * assistant's "blend amount" plays the bound clip layered over movement.
   */
  blend?: number;
  /**
   * Start time within the clip (seconds). Default 0. Use e.g. duration-1.5 for
   * jump-attack tail of run_jump_attack.
   */
  startTime?: number;
  /** Called once the one-shot has fully blended back out to locomotion. */
  onEnd?: () => void;
}

/** Overlay request priority — higher wins the predictive handoff slot. */
export const enum OverlayPriority {
  Preview = 0,
  Skill = 1,
  Dodge = 2,
  Attack = 3,
}

type QueuedOneShot = {
  clip: THREE.AnimationClip;
  opts: OneShotOpts;
  priority: OverlayPriority;
};

type LocoState = keyof LocoClips;

type OmniBandActions = Partial<Record<LocoState, THREE.AnimationAction>>;

// Gait band centers along the 0..1 `gait` axis. The damped gait sits between two
// neighbours and we cross-blend their two clips, so the body flows idle→walk→run→
// sprint instead of hard-switching.
const BANDS: { state: LocoState; at: number }[] = [
  { state: "idle", at: 0 },
  { state: "walk", at: 0.34 },
  { state: "run", at: 0.7 },
  { state: "sprint", at: 1 },
];

const GAIT_RATE_ACCEL = 7; // 1/s — smoother ramp up (less gait snap)
const GAIT_RATE_DECEL = 9; // 1/s — gentler settle to idle
const OVERLAY_EASE = 1.35; // slightly ease-in overlay influence for softer skill layers
const IDLE_VARIETY_FADE = 0.28;
const IDLE_VARIETY_MIN_WAIT_S = 6;
const IDLE_VARIETY_MAX_WAIT_S = 12;
const LOCO_WEIGHT_FLOOR = 0.001; // never zero all locomotion (prevents bind-pose flash)

// Clamp an overlay blend amount to [0,1], defaulting to a full takeover (1).
function clampBlend(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 1;
  return Math.min(1, Math.max(0, v));
}

export class AnimationDirector {
  readonly mixer: THREE.AnimationMixer;
  private loco: Record<LocoState, THREE.AnimationAction>;
  // Per-band playback speed, reapplied whenever a band's action is (re)built so a
  // live clip rebind (anim-test tool) can't silently reset e.g. the sprint cadence.
  private locoTimeScale: Record<LocoState, number> = {
    idle: 1,
    walk: 1,
    run: 1,
    sprint: 1,
  };

  // Ground speed (m/s) each band moves the character at; when set, a band whose
  // clip has a measured stride plays at groundSpeed / naturalSpeed instead of the
  // manual locoTimeScale, so feet stay planted whichever pack clip is bound.
  private groundSpeed: Partial<Record<LocoState, number>> = {};

  private gait = 0;
  private gaitTarget = 0;

  // Overlay (one-shot or loop) state.
  private overlay: THREE.AnimationAction | null = null;
  private overlayLoop = false;
  private overlayFade = 0.12;
  private overlayInf = 0; // current influence 0..1
  private overlayTarget = 0; // influence target
  private finishing = false; // overlay ended / cleared → ramping out then dropping
  private overlayEnd: (() => void) | null = null;
  /** When set, wrap overlay.time into [start, end) each frame (sub-range loop). */
  private overlayRange: { start: number; end: number } | null = null;

  // Distinct cloned clips for overlay actions, so an overlay that happens to reuse
  // a locomotion clip (e.g. previewing "Run") gets its OWN action and can't fight
  // the locomotion-layer weight on the shared action.
  private overlayClones = new Map<string, THREE.AnimationClip>();

  // Predictive handoff + smart queue (skills / AI preview — never light attacks).
  private buffered: QueuedOneShot | null = null;
  private oneShotQueue: QueuedOneShot[] = [];

  // Omnidirectional locomotion: per-band clips keyed by move direction (8-way).
  private omniEnabled = false;
  private omniBands: OmniBandActions = {};
  private omniKeys: Record<LocoState, string> = {
    idle: "",
    walk: "",
    run: "",
    sprint: "",
  };

  // At-rest idle variety: alternate standing loops / holds blended over the idle band.
  private idleAltActions: THREE.AnimationAction[] = [];
  private idleAltActive: THREE.AnimationAction | null = null;
  private idleAltInf = 0;
  private idleAltTarget = 0;
  private idleVarietyTimer = 0;
  private idleVarietyPaused = false;

  constructor(mixer: THREE.AnimationMixer, clips: LocoClips) {
    this.mixer = mixer;
    const mk = (clip: THREE.AnimationClip): THREE.AnimationAction => {
      const a = mixer.clipAction(clip);
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      return a;
    };
    this.loco = {
      idle: mk(clips.idle),
      walk: mk(clips.walk),
      run: mk(clips.run),
      sprint: mk(clips.sprint),
    };
    this.loco.idle.setEffectiveWeight(1);
    this.mixer.addEventListener("finished", this.onFinished);
    this.mixer.update(0);
  }

  /** Register alternate idle loops for random / blended at-rest display. */
  setIdleAlternates(clips: THREE.AnimationClip[]): void {
    for (const a of this.idleAltActions) {
      a.stop();
      this.mixer.uncacheAction(a.getClip());
    }
    this.idleAltActions = [];
    this.idleAltActive = null;
    this.idleAltInf = 0;
    this.idleAltTarget = 0;
    this.idleVarietyTimer = this.scheduleIdleVariety();
    for (const clip of clips) {
      const a = this.mixer.clipAction(clip);
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      this.idleAltActions.push(a);
    }
  }

  /** Pause idle-variety beats while overlays / locomotion are authoritative. */
  setIdleVarietyPaused(paused: boolean): void {
    if (paused === this.idleVarietyPaused) return;
    this.idleVarietyPaused = paused;
    if (paused) this.clearIdleAlternate(0.15);
  }

  /** Apply idle pose immediately — call before first visible frame to avoid T-pose. */
  primeLocomotion(): void {
    this.gait = 0;
    this.gaitTarget = 0;
    for (const st of BANDS) {
      const w = st.state === "idle" ? 1 : 0;
      this.loco[st.state].setEffectiveWeight(w);
      this.omniBands[st.state]?.setEffectiveWeight(0);
    }
    this.clearIdleAlternate(0);
    this.mixer.update(0);
  }

  private scheduleIdleVariety(): number {
    return (
      IDLE_VARIETY_MIN_WAIT_S +
      Math.random() * (IDLE_VARIETY_MAX_WAIT_S - IDLE_VARIETY_MIN_WAIT_S)
    );
  }

  private pickIdleAlternate(): THREE.AnimationAction | null {
    if (this.idleAltActions.length === 0) return null;
    const idx = Math.floor(Math.random() * this.idleAltActions.length);
    return this.idleAltActions[idx] ?? null;
  }

  private clearIdleAlternate(fade: number): void {
    if (this.idleAltActive) {
      this.idleAltActive.fadeOut(fade);
      this.idleAltActive = null;
    }
    this.idleAltTarget = 0;
  }

  private tickIdleVariety(delta: number): void {
    if (this.idleAltActions.length === 0) return;
    if (
      this.idleVarietyPaused ||
      this.overlay ||
      this.gait > 0.06 ||
      this.gaitTarget > 0.06
    ) {
      if (this.idleAltInf > 0.02 || this.idleAltActive) this.clearIdleAlternate(0.2);
      this.idleVarietyTimer = this.scheduleIdleVariety();
      return;
    }

    const k = 1 - Math.exp(-(OVERLAY_EASE / IDLE_VARIETY_FADE) * delta);
    this.idleAltInf += (this.idleAltTarget - this.idleAltInf) * k;

    if (!this.idleAltActive && this.idleAltTarget === 0) {
      this.idleVarietyTimer -= delta;
      if (this.idleVarietyTimer <= 0) {
        const alt = this.pickIdleAlternate();
        if (alt) {
          this.idleAltActive = alt;
          alt.reset().fadeIn(IDLE_VARIETY_FADE).play();
          this.idleAltTarget = 0.55;
          this.idleVarietyTimer = this.scheduleIdleVariety();
        }
      }
    }
  }

  /** True while a one-shot overlay (not a loop) is playing. */
  get busy(): boolean {
    return this.overlay !== null && !this.overlayLoop && !this.finishing;
  }

  /** True while a looping overlay (e.g. a held anim preview) is playing. */
  get loopActive(): boolean {
    return this.overlay !== null && this.overlayLoop;
  }

  /** Live overlay action (one-shot or loop) for progress / root-motion sync. */
  get overlayAction(): THREE.AnimationAction | null {
    return this.overlay;
  }

  /**
   * Normalized overlay progress 0..1 (clip time / duration). Returns null when
   * no one-shot overlay is active. Used to sync synthetic root motion to pose.
   */
  get overlayProgress(): number | null {
    if (!this.overlay || this.overlayLoop || this.finishing) return null;
    const dur = this.overlay.getClip().duration;
    if (dur <= 0) return null;
    return Math.min(1, Math.max(0, this.overlay.time / dur));
  }

  /** Set the desired gait from movement intent; `update` damps toward it. */
  setGaitTarget(moving: boolean, sprinting: boolean): void {
    this.gaitTarget = !moving ? 0 : sprinting ? 1 : 0.7;
  }

  /** When true, omni band actions drive locomotion instead of the forward-only set. */
  setOmniEnabled(on: boolean): void {
    this.omniEnabled = on;
    if (!on) {
      for (const a of Object.values(this.omniBands)) a?.setEffectiveWeight(0);
    }
  }

  /**
   * Swap a locomotion band's omni clip (async-loaded by GameCharacter). No-op when
   * `rel` matches the band's current key.
   */
  setOmniBandClip(state: LocoState, rel: string, clip: THREE.AnimationClip, fade = 0.12): void {
    if (this.omniKeys[state] === rel && this.omniBands[state]) return;
    const prev = this.omniBands[state];
    if (prev) {
      prev.stop();
      this.mixer.uncacheAction(prev.getClip());
    }
    const a = this.mixer.clipAction(clip);
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.enabled = true;
    a.setEffectiveWeight(0);
    a.timeScale = this.bandTimeScale(state, rel);
    a.play();
    if (prev && prev !== a) prev.fadeOut(fade);
    this.omniKeys[state] = rel;
    this.omniBands[state] = a;
  }

  /**
   * Live-swap the clip backing a locomotion band (the anim-test binding tool).
   * Preserves the current effective weight so the blend doesn't pop, and uncaches
   * the old action so reverting to the default clip rebuilds cleanly.
   */
  setLocoClip(state: LocoState, clip: THREE.AnimationClip): void {
    const old = this.loco[state];
    if (old.getClip() === clip) return; // already bound to this clip
    const weight = old.getEffectiveWeight();
    old.stop();
    this.mixer.uncacheAction(old.getClip());
    const a = this.mixer.clipAction(clip);
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.enabled = true;
    a.setEffectiveWeight(weight);
    a.timeScale = this.bandTimeScale(state, bakedRelOf(clip));
    a.play();
    this.loco[state] = a;
  }

  /** Stride-matched timeScale for a band, falling back to the manual value. */
  private bandTimeScale(state: LocoState, rel: string | null): number {
    const speed = this.groundSpeed[state];
    const ts = speed ? strideTimeScale(rel, speed) : null;
    return ts ?? this.locoTimeScale[state];
  }

  /**
   * Tell the director how fast each band moves the character (m/s). Re-applies
   * to the bound clips immediately. Bands without a measured clip keep their
   * manual timeScale (setLocoTimeScale).
   */
  setGroundSpeeds(speeds: Partial<Record<LocoState, number>>): void {
    this.groundSpeed = { ...this.groundSpeed, ...speeds };
    for (const st of Object.keys(this.loco) as LocoState[]) {
      this.loco[st].timeScale = this.bandTimeScale(st, bakedRelOf(this.loco[st].getClip()));
      const omni = this.omniBands[st];
      if (omni) omni.timeScale = this.bandTimeScale(st, this.omniKeys[st] || bakedRelOf(omni.getClip()));
    }
  }

  /** Set the playback speed of a locomotion band's action (e.g. faster sprint legs). */
  setLocoTimeScale(state: LocoState, timeScale: number): void {
    this.locoTimeScale[state] = timeScale;
    this.loco[state].timeScale = timeScale;
  }

  /** The live playback speed of a locomotion band's current action. */
  getLocoTimeScale(state: LocoState): number {
    return this.loco[state].timeScale;
  }

  private overlayActionFor(clip: THREE.AnimationClip): THREE.AnimationAction {
    let c = this.overlayClones.get(clip.uuid);
    if (!c) {
      c = clip.clone();
      this.overlayClones.set(clip.uuid, c);
    }
    return this.mixer.clipAction(c);
  }

  private startOneShot(clip: THREE.AnimationClip, opts: OneShotOpts): void {
    if (this.overlay) this.overlay.stop();
    const a = this.overlayActionFor(clip);
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    const dur = Math.max(0.05, clip.duration);
    const start =
      opts.startTime !== undefined
        ? Math.max(0, Math.min(opts.startTime, dur - 0.05))
        : 0;
    a.time = start;
    a.timeScale = opts.timeScale ?? 1;
    a.setEffectiveWeight(1);
    a.play();
    this.overlay = a;
    this.overlayLoop = false;
    this.overlayRange = null;
    this.overlayFade = opts.fade ?? 0.12;
    this.overlayTarget = clampBlend(opts.blend);
    this.finishing = false;
    this.overlayEnd = opts.onEnd ?? null;
  }

  /** Play a one-shot immediately, replacing any current overlay and clearing the queue. */
  playOneShot(clip: THREE.AnimationClip, opts: OneShotOpts = {}): void {
    this.buffered = null;
    this.oneShotQueue = [];
    this.startOneShot(clip, opts);
  }

  /**
   * Light-attack one-shot: one click = one swing. Never buffers — returns false when
   * a swing is already playing so combos cannot auto-advance without a new click.
   */
  playAttackOneShot(clip: THREE.AnimationClip, opts: OneShotOpts = {}): boolean {
    if (this.busy) return false;
    this.playOneShot(clip, opts);
    return true;
  }

  private enqueueOneShot(
    clip: THREE.AnimationClip,
    opts: OneShotOpts,
    priority: OverlayPriority,
  ): void {
    const item: QueuedOneShot = { clip, opts, priority };
    if (!this.buffered) {
      this.buffered = item;
      return;
    }
    if (priority > this.buffered.priority) {
      this.oneShotQueue.push(this.buffered);
      this.buffered = item;
    } else {
      this.oneShotQueue.push(item);
    }
    this.oneShotQueue.sort((a, b) => b.priority - a.priority);
  }

  private handoffQueuedOneShot(): void {
    if (!this.buffered) return;
    const next = this.buffered;
    this.buffered = this.oneShotQueue.shift() ?? null;
    this.startOneShot(next.clip, next.opts);
  }

  /**
   * Request a one-shot with predictive buffering: if a one-shot is already mid-play
   * and not yet in its blend-out window, queue this one and fire it the moment the
   * active one nears its end. Higher `priority` wins the handoff slot (skills > preview).
   */
  requestOneShot(
    clip: THREE.AnimationClip,
    opts: OneShotOpts = {},
    priority: OverlayPriority = OverlayPriority.Skill,
  ): void {
    if (this.overlay && !this.overlayLoop && !this.finishing) {
      const remaining = this.overlay.getClip().duration - this.overlay.time;
      if (remaining > (opts.fade ?? 0.12)) {
        this.enqueueOneShot(clip, opts, priority);
        return;
      }
    }
    this.playOneShot(clip, opts);
  }

  /** Pending one-shots waiting for the active overlay to finish (AI / skill queue). */
  get queuedCount(): number {
    return (this.buffered ? 1 : 0) + this.oneShotQueue.length;
  }

  /** Active one-shot playback progress (0..1) for synthetic root-motion sync. */
  get overlayPlayback(): { progress: number; duration: number } | null {
    if (!this.overlay || this.overlayLoop || this.finishing) return null;
    const duration = this.overlay.getClip().duration;
    if (duration <= 0) return null;
    return { progress: Math.min(1, this.overlay.time / duration), duration };
  }

  /** Play a looping overlay (held until cleared) — used by the HUD anim preview. */
  playLoop(clip: THREE.AnimationClip, fade = 0.15, blend = 1): void {
    if (this.overlay) this.overlay.stop();
    const a = this.overlayActionFor(clip);
    a.reset();
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = false;
    a.timeScale = 1;
    a.setEffectiveWeight(1);
    a.play();
    this.overlay = a;
    this.overlayLoop = true;
    this.overlayRange = null;
    this.overlayFade = fade;
    this.overlayTarget = clampBlend(blend);
    this.finishing = false;
    this.overlayEnd = null;
    this.buffered = null;
  }

  /**
   * Hold a single pose from a clip at `holdTime` seconds (frozen, looping-weight
   * overlay until cleared). Used for sprint slide: `slide_start` is a complete
   * slide clip; we freeze at ~1.0s for the whole physics slide window.
   */
  playHeldPose(
    clip: THREE.AnimationClip,
    holdTime = 1,
    fade = 0.12,
    blend = 1,
  ): void {
    if (this.overlay) this.overlay.stop();
    const a = this.overlayActionFor(clip);
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    const t = Math.max(0, Math.min(holdTime, Math.max(0, clip.duration - 0.02)));
    a.time = t;
    a.timeScale = 0; // freeze at the held pose
    a.setEffectiveWeight(1);
    a.play();
    this.overlay = a;
    this.overlayLoop = true; // treat as held until clearOverlay
    this.overlayRange = null;
    this.overlayFade = fade;
    this.overlayTarget = clampBlend(blend);
    this.finishing = false;
    this.overlayEnd = null;
    this.buffered = null;
  }

  /**
   * Loop only a sub-range of a clip [startT, endT). Used for climb_ladder so the
   * intro 180° turn is skipped and only the last ~0.5s of climb motion loops.
   */
  playLoopRange(
    clip: THREE.AnimationClip,
    startT: number,
    endT: number,
    fade = 0.12,
    blend = 1,
  ): void {
    if (this.overlay) this.overlay.stop();
    const a = this.overlayActionFor(clip);
    a.reset();
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = false;
    const dur = Math.max(0.05, clip.duration);
    const start = Math.max(0, Math.min(startT, dur - 0.05));
    const end = Math.max(start + 0.05, Math.min(endT, dur));
    a.time = start;
    a.timeScale = 1;
    a.setEffectiveWeight(1);
    a.play();
    this.overlay = a;
    this.overlayLoop = true;
    this.overlayRange = { start, end };
    this.overlayFade = fade;
    this.overlayTarget = clampBlend(blend);
    this.finishing = false;
    this.overlayEnd = null;
    this.buffered = null;
  }

  /** Blend the current overlay back out and hand control to locomotion. */
  clearOverlay(fade = 0.15): void {
    if (!this.overlay) return;
    this.overlayFade = fade;
    this.overlayTarget = 0;
    this.finishing = true;
    this.overlayRange = null;
  }

  private onFinished = (e: { action: THREE.AnimationAction }): void => {
    if (this.overlay && e.action === this.overlay && !this.overlayLoop) {
      this.finishing = true;
      this.overlayTarget = 0;
    }
  };

  update(delta: number): void {
    // Gait damp (frame-rate independent) → cross-blend the two surrounding bands.
    const gaitRate =
      this.gaitTarget < this.gait ? GAIT_RATE_DECEL : GAIT_RATE_ACCEL;
    this.gait += (this.gaitTarget - this.gait) * (1 - Math.exp(-gaitRate * delta));
    const w: Record<LocoState, number> = { idle: 0, walk: 0, run: 0, sprint: 0 };
    if (this.gait >= 1) {
      w.sprint = 1;
    } else {
      for (let i = 0; i < BANDS.length - 1; i++) {
        const a = BANDS[i];
        const b = BANDS[i + 1];
        if (this.gait >= a.at && this.gait <= b.at) {
          const t = (this.gait - a.at) / (b.at - a.at);
          w[a.state] = 1 - t;
          w[b.state] = t;
          break;
        }
      }
    }

    // Overlay influence ramp + predictive buffer handoff + drop-when-done.
    if (this.overlay) {
      const k =
        (1 - Math.exp(-(OVERLAY_EASE / Math.max(0.02, this.overlayFade)) * delta));
      this.overlayInf += (this.overlayTarget - this.overlayInf) * k;

      if (this.buffered && !this.overlayLoop && !this.finishing) {
        const remaining = this.overlay.getClip().duration - this.overlay.time;
        if (remaining <= this.overlayFade) this.handoffQueuedOneShot();
      }

      if (this.finishing && this.overlayInf < 0.02) {
        this.overlay.stop();
        const end = this.overlayEnd;
        this.overlay = null;
        this.overlayEnd = null;
        this.finishing = false;
        this.overlayInf = 0;
        if (end) end();
        if (this.buffered) this.handoffQueuedOneShot();
      }
    } else {
      this.overlayInf = 0;
    }

    const locoScale = 1 - this.overlayInf;
    const omniReady = BANDS.some(({ state }) => this.omniBands[state] !== undefined);
    const useOmni = this.omniEnabled && omniReady;

    let locoSum = 0;
    for (const { state } of BANDS) {
      const bandWeight = w[state] * locoScale;
      const omni = useOmni ? this.omniBands[state] : null;
      if (omni) {
        this.loco[state].setEffectiveWeight(0);
        omni.setEffectiveWeight(bandWeight);
        locoSum += bandWeight;
      } else {
        this.omniBands[state]?.setEffectiveWeight(0);
        let idleBandWeight = bandWeight;
        // Blend alternate idle holds over the primary idle stance at rest.
        if (state === "idle" && this.idleAltInf > 0 && this.idleAltActive) {
          this.idleAltActive.setEffectiveWeight(this.idleAltInf * locoScale);
          idleBandWeight *= 1 - this.idleAltInf * 0.85;
        } else if (this.idleAltActive && state === "idle") {
          this.idleAltActive.setEffectiveWeight(0);
        }
        this.loco[state].setEffectiveWeight(idleBandWeight);
        locoSum += idleBandWeight;
        if (this.idleAltActive && state === "idle") {
          locoSum += this.idleAltActive.getEffectiveWeight();
        }
      }
    }

    // Omni async load gap: keep forward idle until directional clips arrive (no T-pose).
    if (useOmni && locoSum < LOCO_WEIGHT_FLOOR && this.gait < 0.08) {
      this.loco.idle.setEffectiveWeight(locoScale);
      locoSum = locoScale;
    }
    if (locoSum < LOCO_WEIGHT_FLOOR && !this.overlay) {
      this.loco.idle.setEffectiveWeight(Math.max(LOCO_WEIGHT_FLOOR, locoScale));
    }

    if (this.overlay) this.overlay.setEffectiveWeight(this.overlayInf);

    // Sub-range loop wrap (e.g. climb_ladder last 0.5s — skip intro 180° turn).
    if (this.overlay && this.overlayRange && this.overlayLoop && !this.finishing) {
      const { start, end } = this.overlayRange;
      if (this.overlay.time >= end || this.overlay.time < start) {
        this.overlay.time = start + (((this.overlay.time - start) % (end - start)) + (end - start)) % (end - start);
      }
    }

    this.tickIdleVariety(delta);
    this.mixer.update(delta);

    // Re-clamp after mixer advances time past the loop end.
    if (this.overlay && this.overlayRange && this.overlayLoop && !this.finishing) {
      const { start, end } = this.overlayRange;
      if (this.overlay.time >= end) {
        this.overlay.time = start + (this.overlay.time - end) % (end - start);
      }
    }
  }

  dispose(): void {
    this.mixer.removeEventListener("finished", this.onFinished);
    this.overlayClones.clear();
    this.omniBands = {};
    this.omniKeys = { idle: "", walk: "", run: "", sprint: "" };
    this.idleAltActions = [];
    this.idleAltActive = null;
  }
}
