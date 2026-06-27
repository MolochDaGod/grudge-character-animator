/** Generative Danger Room music bed + pulse for the DJ dance sync. */

export interface MusicPulse {
  intensity: number;
  beat: number;
  beatPhase: number;
}

const ROOTS = [110, 87.31, 130.81, 98];
const CHORDS = [
  [0, 3, 7, 12],
  [0, 4, 7, 12],
  [0, 4, 7, 12],
  [0, 4, 7, 12],
];
const NOTES_PER_CHORD = 8;
const NOTE_DUR = 0.55;

export class DangerRoomMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private noteIndex = 0;
  private chordIndex = 0;
  private nextNoteAt = 0;
  private intensity = 0.35;
  private intensityTarget = 0.35;
  private volume = 0.65;
  private enabled = true;
  private started = false;

  async resume(): Promise<void> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 1400;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolume();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
    if (!this.started) {
      this.started = true;
      this.nextNoteAt = this.ctx.currentTime + 0.05;
      this.timer = setInterval(() => this.schedule(), 60);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.applyVolume();
  }

  setVolume(v: number): void {
    this.volume = v;
    this.applyVolume();
  }

  /** 0 calm .. 1 peak — drives tempo and dance probability. */
  setIntensityTarget(v: number): void {
    this.intensityTarget = Math.max(0, Math.min(1, v));
  }

  update(dt: number): MusicPulse {
    const lambda = 2.2;
    this.intensity += (this.intensityTarget - this.intensity) * (1 - Math.exp(-lambda * dt));
    const beat = this.noteIndex;
    const phase = this.ctx
      ? ((this.ctx.currentTime - this.nextNoteAt + NOTE_DUR) % NOTE_DUR) / NOTE_DUR
      : 0;
    return { intensity: this.intensity, beat, beatPhase: Math.max(0, Math.min(1, phase)) };
  }

  getPulse(): MusicPulse {
    return { intensity: this.intensity, beat: this.noteIndex, beatPhase: 0 };
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.started = false;
  }

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const g = this.enabled ? 0.1 * this.volume : 0;
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.08);
  }

  private schedule(): void {
    if (!this.ctx || !this.filter || !this.enabled) return;
    const now = this.ctx.currentTime;
    const noteDur = 0.55 - this.intensity * 0.22;
    while (this.nextNoteAt < now + 0.2) {
      this.playNote(this.nextNoteAt, noteDur);
      this.noteIndex++;
      this.nextNoteAt += noteDur;
      if (this.noteIndex % NOTES_PER_CHORD === 0) {
        this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
      }
    }
    if (this.filter) {
      this.filter.frequency.setTargetAtTime(1200 + this.intensity * 1600, now, 0.12);
    }
  }

  private playNote(when: number, dur: number): void {
    if (!this.ctx || !this.filter) return;
    const root = ROOTS[this.chordIndex % ROOTS.length];
    const interval = CHORDS[this.chordIndex % CHORDS.length][this.noteIndex % 4];
    const freq = root * 2 ** (interval / 12);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const peak = 0.04 + this.intensity * 0.03;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(peak, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.92);
    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(when);
    osc.stop(when + dur);
  }
}

let shared: DangerRoomMusic | null = null;

export function getDangerRoomMusic(): DangerRoomMusic {
  if (!shared) shared = new DangerRoomMusic();
  return shared;
}