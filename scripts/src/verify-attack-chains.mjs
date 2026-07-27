#!/usr/bin/env node
/** Verify per-weapon attack chains resolve to on-disk kebab bakes. */
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const BAKED = join(ROOT, "artifacts/grudge-game/public/anims/baked");
const ANIM_SRC = join(ROOT, "lib/game-content/src/animations.ts");

const CHAINS = {
  SWORD: ["slash", "attack1", "sword_attack_a", "finisher"],
  DAGGER: ["unarmed_hook", "unarmed_punch", "slash", "finisher"],
  SPEAR: ["sword_attack_b", "slash", "attack1", "finisher"],
  HAMMER: ["sword_attack_c", "spin_low", "attack3", "finisher"],
  AXE: ["sword_attack_c", "slash", "spin_low", "finisher"],
  GREATSWORD: ["sword_attack_a", "sword_attack_c", "spin_low", "finisher"],
  SCYTHE: ["spin_low", "sword_attack_a", "sword_attack_c", "finisher"],
  MACE: ["sword_attack_c", "attack3", "spin_low", "finisher"],
  SHIELD: ["torch_run", "sword_block", "finisher"],
  BOW: ["bow_shot"],
  CROSSBOW: ["bow_shot"],
  GUN: ["rifle_fire"],
  STAFF: ["staffattack", "staffattack", "magic_cast", "finisher"],
  WAND: ["staffattack", "staffattack", "magic_cast", "finisher"],
  TOME: ["staffattack", "staffattack", "magic_cast", "finisher"],
};

const src = readFileSync(ANIM_SRC, "utf8");
const map = new Map();
const re = /key:\s*"([^"]+)"[\s\S]*?baked:\s*"([^"]+)"/g;
let m;
while ((m = re.exec(src))) map.set(m[1], m[2]);

let bad = 0;
for (const [api, keys] of Object.entries(CHAINS)) {
  const paths = keys.map((k) => map.get(k));
  const unique = new Set(paths.filter(Boolean));
  const missing = paths.filter((p) => !p || !existsSync(join(BAKED, `${p}.json`)));
  const ok = missing.length === 0;
  if (!ok) bad++;
  console.log(
    `${ok ? "OK " : "BAD"} ${api.padEnd(10)} steps=${keys.length} uniqueBakes=${unique.size} missing=${missing.length}`,
  );
  console.log(
    `     ${keys.map((k, i) => `${k}→${paths[i] ?? "?"}`).join(" | ")}`,
  );
  if (missing.length) console.log(`     MISSING: ${missing.join(", ")}`);
}

// Family opener uniqueness check (hammer vs spear vs gun vs sword)
const openers = {
  SWORD: map.get("slash"),
  SPEAR: map.get("sword_attack_b"),
  HAMMER: map.get("sword_attack_c"),
  GUN: map.get("rifle_fire"),
  STAFF: map.get("staffattack"),
  DAGGER: map.get("unarmed_hook"),
};
console.log("\nOpeners:", openers);
const openerSet = new Set(Object.values(openers));
console.log(
  openerSet.size >= 5
    ? `OK openers span ${openerSet.size} distinct bakes`
    : `WARN only ${openerSet.size} distinct opener bakes`,
);

process.exitCode = bad ? 1 : 0;
console.log(bad ? `\nFAIL ${bad} families` : "\nALL family chains resolve to on-disk bakes");
