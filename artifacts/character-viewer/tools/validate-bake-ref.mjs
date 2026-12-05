// Sanity-check baked clips on the live Toon human skeleton (skeleton-reference-toon-human.json).
// Per clip: NaN check; head above pelvis / feet below pelvis on up-axis across frames;
// standing-height ratio vs bind; largest bone swing; pelvis tilt range. Writes JSON report.
import * as THREE from "three";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
const REF = process.argv[2], DIR = process.argv[3], OUT = process.argv[4];
const ref = JSON.parse(readFileSync(REF, "utf8"));
const root = new THREE.Group(); const by = new Map();
for (const b of ref.bones) { const n = new THREE.Bone(); n.name = THREE.PropertyBinding.sanitizeNodeName(b.name);
  n.position.fromArray(b.t); n.quaternion.fromArray(b.r); n.scale.fromArray(b.s); (b.parent ? by.get(b.parent) : root).add(n); by.set(b.name, n); }
const B = (n) => root.getObjectByName(n);
const bind = new Map(); root.traverse((o) => o.isBone && bind.set(o.name, o.quaternion.clone()));
const reset = () => { root.traverse((o) => o.isBone && o.quaternion.copy(bind.get(o.name))); root.updateMatrixWorld(true); };
const wp = (n) => B(n).getWorldPosition(new THREE.Vector3());
reset(); const bindH = wp("Bip001_Head").y - Math.min(wp("Bip001_L_Foot").y, wp("Bip001_R_Foot").y);
function walk(d) { let o = []; for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? o.push(...walk(p)) : f.endsWith(".json") && o.push(p); } return o; }
const report = [];
for (const file of walk(DIR)) {
  const j = JSON.parse(readFileSync(file, "utf8")); const rel = relative(DIR, file).replace(/\.json$/, "");
  const r = { rel, sec: +(+j.duration).toFixed(3), tracks: j.tracks.length, nan: false, upright: true, minHeightRatio: 9, maxSwingDeg: 0, pelvisTiltRange: 0 };
  if (j.tracks.some((t) => t.values.some((v) => !Number.isFinite(v)))) r.nan = true;
  const clip = THREE.AnimationClip.parse(j); const mixer = new THREE.AnimationMixer(root); reset();
  const act = mixer.clipAction(clip); act.play();
  const n = Math.max(2, Math.min(60, Math.round(clip.duration * 30))); let tilts = [];
  const first = new Map();
  for (let i = 0; i < n; i++) { mixer.setTime((clip.duration * i) / (n - 1)); root.updateMatrixWorld(true);
    const pel = wp("Bip001_Pelvis"), head = wp("Bip001_Head"), lf = wp("Bip001_L_Foot"), rf = wp("Bip001_R_Foot");
    if (!(head.y > pel.y && lf.y < pel.y && rf.y < pel.y)) r.upright = false;
    r.minHeightRatio = Math.min(r.minHeightRatio, (head.y - Math.min(lf.y, rf.y)) / bindH);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(B("Bip001_Spine").getWorldQuaternion(new THREE.Quaternion()));
    tilts.push(Math.acos(Math.max(-1, Math.min(1, head.clone().sub(pel).normalize().y))) * 57.3);
    root.traverse((o) => { if (!o.isBone || !/^Bip001_/.test(o.name)) return; const q = o.quaternion.clone();
      if (i === 0) first.set(o.name, q); else r.maxSwingDeg = Math.max(r.maxSwingDeg, 2 * Math.acos(Math.min(1, Math.abs(q.dot(first.get(o.name))))) * 57.3); });
  }
  r.pelvisTiltRange = Math.round(Math.max(...tilts) - Math.min(...tilts)); r.maxSwingDeg = Math.round(r.maxSwingDeg); r.minHeightRatio = +r.minHeightRatio.toFixed(2);
  mixer.stopAllAction(); report.push(r);
}
writeFileSync(OUT, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.nan); const notUp = report.filter((r) => !r.upright); const still = report.filter((r) => r.maxSwingDeg < 2);
console.log(`clips ${report.length} | NaN ${bad.length} | not upright at some frame ${notUp.length} | near-static (<2°) ${still.length}`);
console.log("not upright:", notUp.map((r) => `${r.rel} (tilt ${r.pelvisTiltRange}°, h ${r.minHeightRatio})`).join("\n  "));
console.log("near-static:", still.map((r) => r.rel).join(", "));
