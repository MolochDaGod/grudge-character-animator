import * as THREE from "three";
import type { FaceExpression } from "../hooks/useCharacterStore";

/**
 * Procedural face overlay.
 *
 * The Toon_RTS heads have no jaw/eye bones and no blend shapes — the face is
 * painted flat into the texture. To get *generative* expressions (talk / hurt /
 * excited + idle blink) we render a small cartoon face (eyes, brows, mouth) onto
 * a 2D canvas and show it as a camera-facing billboard pinned to the head bone.
 *
 * Nothing about the mesh, skeleton, skinning or texture is modified — the
 * overlay is an independent object that can be toggled on/off and re-aligned.
 */

const SIZE = 256;

export class FaceTextureController {
  readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Cache of the last drawn state so we only repaint when something changes.
  private lastExpr: FaceExpression | null = null;
  private lastMouth = -1;
  private lastBlink = -1;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("FaceTextureController: 2D canvas unavailable");
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.draw("neutral", 0, 0);
  }

  /**
   * Render the face. `mouthOpen` and `blink` are 0..1.
   * Repaints only when the quantized state actually changes.
   */
  update(expr: FaceExpression, mouthOpen: number, blink: number): void {
    const m = Math.round(mouthOpen * 12) / 12;
    const b = Math.round(blink * 8) / 8;
    if (expr === this.lastExpr && m === this.lastMouth && b === this.lastBlink) return;
    this.draw(expr, m, b);
    this.lastExpr = expr;
    this.lastMouth = m;
    this.lastBlink = b;
  }

  private draw(expr: FaceExpression, mouthOpen: number, blink: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SIZE, SIZE);

    const cx = SIZE / 2;
    const eyeY = SIZE * 0.42;
    const eyeDX = SIZE * 0.16;
    const eyeRX = SIZE * 0.085;
    const eyeRY = SIZE * 0.11;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Per-expression tuning.
    let eyeScaleY = 1; // squint/open
    let browInnerDY = 0; // +down (angry/hurt inner), -up
    let browOuterDY = 0;
    let browLift = 0; // whole brow raise (excited)
    let mouthShape: "line" | "open" | "smile" | "grimace" = "line";

    switch (expr) {
      case "excited":
        eyeScaleY = 1.15;
        browLift = SIZE * 0.05;
        browOuterDY = -SIZE * 0.01;
        mouthShape = "smile";
        break;
      case "hurt":
        eyeScaleY = 0.55;
        browInnerDY = SIZE * 0.045; // inner brows pulled up-and-in = pained
        browOuterDY = -SIZE * 0.02;
        mouthShape = "grimace";
        break;
      case "talk":
        eyeScaleY = 1;
        mouthShape = "open";
        break;
      case "neutral":
      default:
        eyeScaleY = 1;
        mouthShape = "line";
        break;
    }

    // ── Eyes ──────────────────────────────────────────────────────────────
    const openFrac = Math.max(0.06, 1 - blink) * eyeScaleY;
    for (const sign of [-1, 1]) {
      const ex = cx + sign * eyeDX;
      // white
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeRX, eyeRY * openFrac, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = SIZE * 0.018;
      ctx.strokeStyle = "#1a1a1a";
      ctx.stroke();
      // pupil (hidden while mostly blinked)
      if (openFrac > 0.3) {
        ctx.beginPath();
        const pupilR = eyeRX * 0.5;
        ctx.ellipse(ex, eyeY, pupilR, Math.min(eyeRY * openFrac, pupilR), 0, 0, Math.PI * 2);
        ctx.fillStyle = "#1a1a1a";
        ctx.fill();
      }
    }

    // ── Brows ─────────────────────────────────────────────────────────────
    ctx.lineWidth = SIZE * 0.03;
    ctx.strokeStyle = "#1a1a1a";
    const browBaseY = eyeY - eyeRY - SIZE * 0.04 - browLift;
    const browHalf = eyeRX * 1.1;
    for (const sign of [-1, 1]) {
      const ex = cx + sign * eyeDX;
      const inner = browBaseY + browInnerDY;
      const outer = browBaseY + browOuterDY;
      ctx.beginPath();
      ctx.moveTo(ex - sign * browHalf, outer); // outer end
      ctx.lineTo(ex + sign * browHalf, inner); // inner end (toward center)
      ctx.stroke();
    }

    // ── Mouth ─────────────────────────────────────────────────────────────
    const mouthY = SIZE * 0.66;
    const mouthHalf = SIZE * 0.13;
    ctx.lineWidth = SIZE * 0.028;
    ctx.strokeStyle = "#1a1a1a";
    if (mouthShape === "line") {
      ctx.beginPath();
      ctx.moveTo(cx - mouthHalf * 0.7, mouthY);
      ctx.lineTo(cx + mouthHalf * 0.7, mouthY);
      ctx.stroke();
    } else if (mouthShape === "smile") {
      ctx.beginPath();
      ctx.arc(cx, mouthY - SIZE * 0.04, mouthHalf, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (mouthShape === "grimace") {
      // downturned + slightly open
      ctx.beginPath();
      ctx.arc(cx, mouthY + SIZE * 0.07, mouthHalf, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.stroke();
    } else {
      // open — ellipse whose height tracks mouthOpen
      const h = SIZE * (0.012 + 0.07 * mouthOpen);
      ctx.beginPath();
      ctx.ellipse(cx, mouthY, mouthHalf * 0.8, h, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#5a2630";
      ctx.fill();
      ctx.stroke();
    }

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
