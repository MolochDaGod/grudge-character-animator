/**
 * Extract InstancedForest + textures from CodePen HTML → ES module.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(__dirname, "../src/pages/world/forest/_codepen-culling.html");
const outPath = path.join(__dirname, "../src/pages/world/forest/RedReddingtonForest.js");

function decode(html) {
  return html
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

const html = decode(fs.readFileSync(htmlPath, "utf8"));

const configStart = html.indexOf("const CONFIG = {");
const leafStart = html.indexOf("function createLeafTexture()");
const barkStart = html.indexOf("function createBarkTexture()");
const classStart = html.indexOf("class InstancedForest {");
const sceneStart = html.indexOf("// SCENE SETUP");

if ([configStart, leafStart, barkStart, classStart, sceneStart].some((i) => i < 0)) {
  throw new Error("Slice markers not found");
}

let configBlock = html.slice(configStart, leafStart).trim();
configBlock = configBlock.replace(/^const CONFIG = /, "export const DEFAULT_CONFIG = ");

let leafBlock = html.slice(leafStart, classStart).trim();
leafBlock = leafBlock.replace(/^function createLeafTexture/, "export function createLeafTexture");

let classBlock = html.slice(classStart, sceneStart).trim();
classBlock = classBlock.replace(/^class InstancedForest/, "export class InstancedForest");

classBlock = classBlock.replace(
  /constructor\(options = \{\}\) \{\s*this\.treeCount = options\.treeCount \?\? CONFIG\.TREE_COUNT;\s*this\.forestRadius = options\.forestRadius \?\? CONFIG\.FOREST_RADIUS;/,
  `constructor(options = {}) {
    this.config = { ...DEFAULT_CONFIG, ...(options.config || {}) };
    this.forestCenter = options.forestCenter || new THREE.Vector3(0, 0, 0);
    this.seed = options.seed ?? 0;
    this.treeCount = options.treeCount ?? this.config.TREE_COUNT;
    this.forestRadius = options.forestRadius ?? this.config.FOREST_RADIUS;`,
);

classBlock = classBlock.replace(/\bCONFIG\./g, "this.config.");

classBlock = classBlock.replace(
  /for \(let i = 0; i < this\.treeCount; i\+\+\) \{\s*const rand = this\._mulberry32\(i \* 54321 \+ 11111\);/,
  `for (let i = 0; i < this.treeCount; i++) {
          const rand = this._mulberry32(i * 54321 + 11111 + this.seed);`,
);

classBlock = classBlock.replace(
  /const treeX = Math\.cos\(theta\) \* r;\s*const treeZ = Math\.sin\(theta\) \* r;/,
  `const treeX = this.forestCenter.x + Math.cos(theta) * r;
          const treeZ = this.forestCenter.z + Math.sin(theta) * r;`,
);

classBlock = classBlock.replace(
  /dispose\(\) \{\s*for \(const mesh of Object\.values\(this\.meshes\)\) \{/,
  `update(elapsedSeconds, camera) {
    if (this.leafMat?.uniforms?.time) {
      this.leafMat.uniforms.time.value = elapsedSeconds;
    }
    if (this.config.CUSTOM_TREE_CULLING && camera) {
      this.updateVisibility(camera);
    }
  }

  dispose() {
    for (const mesh of Object.values(this.meshes)) {`,
);

let barkBlock = html.slice(barkStart, barkStart + html.slice(barkStart).indexOf("generateForest();")).trim();
barkBlock = barkBlock.replace(/^function createBarkTexture/, "export function createBarkTexture");

const header = `/*
 * RedReddingtonForest.js — procedural instanced forest (MIT)
 * Original: red-reddington — https://codepen.io/the-red-reddington/pen/NPNJdoV
 * Thread: https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610
 */

import * as THREE from 'three';

`;

const out = header + configBlock + "\n\n" + leafBlock + "\n\n" + barkBlock + "\n\n" + classBlock + "\n";
fs.writeFileSync(outPath, out);
console.log("Wrote", outPath, "bytes:", fs.statSync(outPath).size);