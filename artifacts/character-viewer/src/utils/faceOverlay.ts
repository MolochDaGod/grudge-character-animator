import * as THREE from "three";
import type { FaceExpression } from "../hooks/useCharacterStore";

/**
 * Painterly procedural face.
 *
 * The Toon_RTS heads ship with gorgeous hand-painted faces baked into the
 * texture atlas, but they are completely static — no jaw/eye bones, no blend
 * shapes. To get *generative* expressions (talk / hurt / excited + idle blink)
 * we paint a small set of FEATURES (eyes, brows, mouth) onto a transparent
 * canvas and lay it directly over the head's face as a curved, head-attached
 * surface patch (see FaceOverlay.tsx).
 *
 * The drawing deliberately mimics the painted art: NO hard black outlines, no
 * flat cartoon white eyes. Everything is built from soft gradients, warm tones
 * and feathered alpha so it melts into the painted skin instead of reading like
 * a sticker. Only the features are drawn — the transparent background lets the
 * head's own painted skin show through untouched.
 */

const SIZE = 512;

// Warm palette tuned to the painted toon skin/hair so the features blend.
const SKIN_LID = "#c79a6e"; // eyelid / brow-bone skin tone
const SKIN_LID_SHADE = "#a87a4f";
const SOCKET = "30, 16, 8"; // deep socket shadow (rgb, alpha applied per pass)
const SCLERA_HI = "#f3ead8"; // warm off-white, lit side
const SCLERA_LO = "#c9b896"; // shadowed upper sclera
const IRIS_HI = "#9c6b2f";
const IRIS_LO = "#3a2410";
const HAIR = "#3b2a1a"; // brow / lash tone
const LIP_SHADE = "#7a4434";
const MOUTH_DARK = "#43181a";

export class FaceTextureController {
  readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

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

  /** Render the face. `mouthOpen` and `blink` are 0..1. Repaints only on change. */
  update(expr: FaceExpression, mouthOpen: number, blink: number): void {
    const m = Math.round(mouthOpen * 12) / 12;
    const b = Math.round(blink * 10) / 10;
    if (expr === this.lastExpr && m === this.lastMouth && b === this.lastBlink) return;
    this.draw(expr, m, b);
    this.lastExpr = expr;
    this.lastMouth = m;
    this.lastBlink = b;
  }

  private draw(expr: FaceExpression, mouthOpen: number, blink: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const cx = SIZE / 2;
    // Eyes sit a touch below the patch midline and tucked in toward the nose so
    // they land on the painted eyes instead of riding high/wide over bare skin.
    const eyeY = SIZE * 0.49;
    const eyeDX = SIZE * 0.145;
    const eyeRX = SIZE * 0.082;
    const eyeRY = SIZE * 0.065;

    // Per-expression tuning.
    let lidClose = 0;       // extra upper-lid descent (squint), 0..1
    let browInnerDY = 0;    // +down inner (angry/pain), -up
    let browOuterDY = 0;
    let browLift = 0;       // whole brow raise (excited)
    let mouthShape: "line" | "open" | "smile" | "grimace" = "line";

    switch (expr) {
      case "excited":
        browLift = SIZE * 0.035;
        browOuterDY = -SIZE * 0.012;
        mouthShape = "smile";
        break;
      case "hurt":
        lidClose = 0.45;
        browInnerDY = SIZE * 0.05;
        browOuterDY = -SIZE * 0.018;
        mouthShape = "grimace";
        break;
      case "talk":
        mouthShape = "open";
        break;
      case "neutral":
      default:
        mouthShape = "line";
        break;
    }

    // Effective open fraction (1 = wide, 0 = shut). Blink + expression squint.
    const openFrac = THREE.MathUtils.clamp((1 - blink) * (1 - lidClose), 0.04, 1);

    for (const sign of [-1, 1]) {
      const ex = cx + sign * eyeDX;
      this.drawEye(ex, eyeY, eyeRX, eyeRY, openFrac, sign);
    }

    for (const sign of [-1, 1]) {
      const ex = cx + sign * eyeDX;
      this.drawBrow(ex, eyeY - eyeRY - SIZE * 0.05 - browLift, eyeRX, sign, browInnerDY, browOuterDY);
    }

    this.drawMouth(cx, SIZE * 0.72, SIZE * 0.135, mouthShape, mouthOpen);

    this.texture.needsUpdate = true;
  }

  // ── One painterly eye ───────────────────────────────────────────────────
  private drawEye(
    ex: number, ey: number, rx: number, ry: number, openFrac: number, sign: number,
  ): void {
    const ctx = this.ctx;
    const openRY = ry * openFrac;

    // 1) Soft socket shadow — kept tight to the eye so it shades the lid, not a
    //    wide patch of bare skin around it.
    ctx.save();
    ctx.shadowColor = `rgba(${SOCKET}, 0.5)`;
    ctx.shadowBlur = rx * 0.9;
    ctx.beginPath();
    ctx.ellipse(ex, ey + ry * 0.12, rx * 1.05, ry * 1.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${SOCKET}, 0.24)`;
    ctx.fill();
    ctx.restore();

    // 2) Sclera — warm, slightly graded (shadowed at the top under the lid).
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, Math.max(openRY, 0.5), 0, 0, Math.PI * 2);
    ctx.clip();
    const sg = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
    sg.addColorStop(0, SCLERA_LO);
    sg.addColorStop(0.5, SCLERA_HI);
    sg.addColorStop(1, SCLERA_LO);
    ctx.fillStyle = sg;
    ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);

    if (openFrac > 0.18) {
      // 3) Iris — radial gradient, looks toward camera, slightly toward nose.
      const ix = ex - sign * rx * 0.08;
      const irisR = rx * 0.62;
      const ig = ctx.createRadialGradient(ix - irisR * 0.3, ey - irisR * 0.3, irisR * 0.1, ix, ey, irisR);
      ig.addColorStop(0, IRIS_HI);
      ig.addColorStop(0.7, "#5e3c18");
      ig.addColorStop(1, IRIS_LO);
      ctx.beginPath();
      ctx.ellipse(ix, ey, irisR, Math.min(irisR, openRY * 1.4), 0, 0, Math.PI * 2);
      ctx.fillStyle = ig;
      ctx.fill();
      // pupil
      ctx.beginPath();
      ctx.ellipse(ix, ey, irisR * 0.42, Math.min(irisR * 0.42, openRY), 0, 0, Math.PI * 2);
      ctx.fillStyle = "#160c05";
      ctx.fill();
      // specular glint
      ctx.beginPath();
      ctx.ellipse(ix - irisR * 0.35, ey - irisR * 0.4, irisR * 0.16, irisR * 0.16, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fill();
    }
    ctx.restore();

    // 4) Upper lid — skin-toned, soft. Descends as the eye closes (blink/squint).
    const lidDrop = (1 - openFrac) * ry * 2;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.25)";
    ctx.shadowBlur = ry * 0.6;
    ctx.shadowOffsetY = ry * 0.25;
    const lg = ctx.createLinearGradient(ex, ey - ry * 2, ex, ey - ry + lidDrop);
    lg.addColorStop(0, SKIN_LID);
    lg.addColorStop(1, SKIN_LID_SHADE);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(ex - rx * 1.2, ey - ry * 2.2);
    ctx.lineTo(ex + rx * 1.2, ey - ry * 2.2);
    ctx.lineTo(ex + rx * 1.2, ey - ry + lidDrop);
    ctx.quadraticCurveTo(ex, ey - ry * 0.5 + lidDrop, ex - rx * 1.2, ey - ry + lidDrop);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5) Lash line — a soft dark crease where the lid meets the eye.
    ctx.save();
    ctx.shadowColor = "rgba(20,10,6,0.6)";
    ctx.shadowBlur = ry * 0.5;
    ctx.strokeStyle = "rgba(40,22,12,0.85)";
    ctx.lineWidth = ry * 0.4;
    ctx.beginPath();
    ctx.moveTo(ex - rx, ey - openRY * 0.2 + lidDrop * 0.5);
    ctx.quadraticCurveTo(ex, ey - openRY + lidDrop * 0.5, ex + rx, ey - openRY * 0.2 + lidDrop * 0.5);
    ctx.stroke();
    ctx.restore();

    // 6) Lower lid highlight — subtle warm rim.
    ctx.save();
    ctx.strokeStyle = "rgba(232,205,168,0.4)";
    ctx.lineWidth = ry * 0.22;
    ctx.beginPath();
    ctx.moveTo(ex - rx * 0.8, ey + openRY * 0.85);
    ctx.quadraticCurveTo(ex, ey + openRY * 1.15, ex + rx * 0.8, ey + openRY * 0.85);
    ctx.stroke();
    ctx.restore();
  }

  // ── One painterly brow ──────────────────────────────────────────────────
  private drawBrow(
    ex: number, baseY: number, rx: number, sign: number, innerDY: number, outerDY: number,
  ): void {
    const ctx = this.ctx;
    const half = rx * 1.25;
    const innerX = ex + sign * half;   // toward center
    const outerX = ex - sign * half;
    const innerY = baseY + innerDY;
    const outerY = baseY + outerDY;
    const midX = (innerX + outerX) / 2;
    const midY = Math.min(innerY, outerY) - rx * 0.18;

    ctx.save();
    ctx.shadowColor = "rgba(20,12,6,0.5)";
    ctx.shadowBlur = rx * 0.35;
    ctx.strokeStyle = HAIR;
    ctx.lineCap = "round";
    // Two tapered passes for a soft painterly stroke.
    ctx.lineWidth = rx * 0.42;
    ctx.beginPath();
    ctx.moveTo(outerX, outerY);
    ctx.quadraticCurveTo(midX, midY, innerX, innerY);
    ctx.stroke();
    ctx.lineWidth = rx * 0.2;
    ctx.strokeStyle = "rgba(26,16,8,0.8)";
    ctx.beginPath();
    ctx.moveTo(outerX, outerY + rx * 0.05);
    ctx.quadraticCurveTo(midX, midY + rx * 0.08, innerX, innerY + rx * 0.04);
    ctx.stroke();
    ctx.restore();
  }

  // ── Painterly mouth ─────────────────────────────────────────────────────
  private drawMouth(
    cx: number, my: number, half: number,
    shape: "line" | "open" | "smile" | "grimace", mouthOpen: number,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(60,30,24,0.45)";
    ctx.shadowBlur = half * 0.25;

    if (shape === "open") {
      const h = half * (0.18 + 0.9 * mouthOpen);
      const g = ctx.createLinearGradient(cx, my - h, cx, my + h);
      g.addColorStop(0, MOUTH_DARK);
      g.addColorStop(1, "#7a2a2a");
      ctx.beginPath();
      ctx.ellipse(cx, my, half * 0.7, h, 0, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      // upper-lip shadow
      ctx.strokeStyle = "rgba(70,40,32,0.55)";
      ctx.lineWidth = half * 0.12;
      ctx.beginPath();
      ctx.arc(cx, my - h * 0.4, half * 0.75, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (shape === "smile") {
      ctx.strokeStyle = LIP_SHADE;
      ctx.lineWidth = half * 0.16;
      ctx.beginPath();
      ctx.arc(cx, my - half * 0.35, half, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
      // soft highlight under lip
      ctx.strokeStyle = "rgba(232,200,168,0.35)";
      ctx.lineWidth = half * 0.1;
      ctx.beginPath();
      ctx.arc(cx, my - half * 0.18, half * 0.9, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
    } else if (shape === "grimace") {
      ctx.strokeStyle = LIP_SHADE;
      ctx.lineWidth = half * 0.16;
      ctx.beginPath();
      ctx.arc(cx, my + half * 0.55, half * 0.95, 1.18 * Math.PI, 1.82 * Math.PI);
      ctx.stroke();
    } else {
      // neutral — soft closed lip line with a faint lower-lip highlight.
      ctx.strokeStyle = LIP_SHADE;
      ctx.lineWidth = half * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx - half * 0.75, my);
      ctx.quadraticCurveTo(cx, my + half * 0.12, cx + half * 0.75, my);
      ctx.stroke();
      ctx.strokeStyle = "rgba(232,200,168,0.3)";
      ctx.lineWidth = half * 0.09;
      ctx.beginPath();
      ctx.moveTo(cx - half * 0.55, my + half * 0.22);
      ctx.quadraticCurveTo(cx, my + half * 0.34, cx + half * 0.55, my + half * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  dispose(): void {
    this.texture.dispose();
  }
}
