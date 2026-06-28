// Regenerate lib/game-content/src/apiWeaponMatrix.ts from the live weaponSkills feed.
// Usage: node scripts/src/generate-weapon-matrix.mjs

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "../../lib/game-content/src/apiWeaponMatrix.ts");

const ANIM_POOLS = {
  sword: ["sword_attack_a", "sword_attack_b", "sword_attack_c", "sword_combo_finisher", "sword_dash_attack", "sword_block"],
  greatsword: ["sword_attack_c", "sword_combo_finisher", "sword_dash_attack", "run_jump_attack", "sword_attack_a", "unarmed_spin"],
  axe: ["sword_attack_c", "sword_attack_b", "unarmed_spin", "sword_combo_finisher", "sword_dash_attack", "run_jump_attack"],
  greataxe: ["sword_attack_c", "unarmed_spin", "sword_combo_finisher", "run_jump_attack", "sword_attack_b", "sword_dash_attack"],
  hammer: ["sword_attack_c", "sword_combo_finisher", "unarmed_spin", "run_jump_attack", "sword_attack_b", "sword_block"],
  mace: ["sword_attack_c", "sword_combo_finisher", "shield_bash", "unarmed_spin", "sword_attack_b", "magic_cast"],
  spear: ["sword_attack_b", "sword_dash_attack", "unarmed_spin", "run_jump_attack", "sword_attack_a", "sword_combo_finisher"],
  dagger: ["sword_attack_a", "sword_dash_attack", "marvel_stealth", "venom_attack_b", "unarmed_spin", "sword_attack_b"],
  bow: ["bow_shot", "bow_shot", "throw_overhand", "marvel_melee", "bow_shot", "unarmed_spin"],
  crossbow: ["bow_shot", "throw_overhand", "bow_shot", "marvel_melee", "bow_shot", "sword_attack_b"],
  gun: ["rifle_fire", "rifle_fire_2", "rifle_reload", "rifle_melee", "rifle_fire", "rifle_fire_2"],
  staff: ["magic_cast", "magic_cast", "venom_symbiote", "venom_shackle", "run_jump_attack", "venom_tentacles_a"],
  wand: ["magic_cast", "venom_symbiote", "venom_shackle", "magic_cast", "venom_tentacles_a", "run_jump_attack"],
  tome: ["magic_cast", "venom_symbiote", "venom_shackle", "magic_cast", "run_jump_attack", "venom_tentacles_b"],
  shield: ["shield_bash", "sword_block", "sword_attack_a", "sword_dash_attack", "shield_bash", "sword_block"],
  scythe: ["venom_attack_a", "venom_attack_b", "venom_tentacles_a", "venom_symbiote", "unarmed_spin", "venom_attack_c"],
};

const EFFECT_POOLS = {
  physical: ["fx.warrior.cleave"],
  heavy: ["fx.warrior.ground_slam"],
  magic: ["fx.mage.arcane"],
  frost: ["fx.mage.frost_nova"],
  fire: ["fx.mage.firebolt"],
  arrow: ["fx.ranger.piercing_shot"],
  shadow: ["fx.ranger.camouflage"],
};

const TYPE_EFFECT = {
  SWORD: "physical", GREATSWORD: "physical", AXE: "physical", GREATAXE: "physical",
  HAMMER: "heavy", MACE: "magic", SPEAR: "physical", DAGGER: "shadow",
  BOW: "arrow", CROSSBOW: "arrow", GUN: "arrow",
  STAFF: "fire", WAND: "magic", TOME: "frost",
  SHIELD: "physical", SCYTHE: "shadow",
};

const TYPE_DAMAGE = { STAFF: "magical", WAND: "magical", TOME: "magical", MACE: "magical", SCYTHE: "magical" };

const BASE_DMG = {
  SWORD: 18, GREATSWORD: 28, AXE: 24, GREATAXE: 30, HAMMER: 30, MACE: 26, SPEAR: 16,
  DAGGER: 10, BOW: 14, CROSSBOW: 18, GUN: 20, STAFF: 22, WAND: 18, TOME: 20, SHIELD: 12, SCYTHE: 24,
};

const API_TO_ANIM_PACK = {
  SWORD: "sword_shield", GREATSWORD: "sword_shield", AXE: "sword_shield", GREATAXE: "sword_shield",
  HAMMER: "sword_shield", MACE: "sword_shield", SPEAR: "sword_shield", DAGGER: "unarmed",
  SHIELD: "sword_shield", BOW: "longbow", CROSSBOW: "longbow", GUN: "longbow",
  STAFF: "magic", WAND: "magic", TOME: "magic", SCYTHE: "unarmed",
};

const SHIELD_SKILLS = [
  { id: "shield_bulwark_bash", name: "Bulwark Bash", desc: "Stagger with the shield face.", cooldown: 6, dmg: 12 },
  { id: "shield_iron_wall", name: "Iron Wall", desc: "Raise guard — damage reduction.", cooldown: 12, dmg: 0 },
  { id: "shield_counter", name: "Shield Counter", desc: "Block then riposte.", cooldown: 8, dmg: 24 },
  { id: "shield_charge", name: "Shield Charge", desc: "Shoulder charge through enemies.", cooldown: 10, dmg: 18 },
  { id: "shield_aegis", name: "Aegis Slam", desc: "AoE shield slam.", cooldown: 14, dmg: 30 },
  { id: "shield_last_stand", name: "Last Stand", desc: "Ultimate defensive bulwark.", cooldown: 45, dmg: 0 },
];

const TOME_SKILLS = [
  { id: "tome_arcane_page", name: "Arcane Page", desc: "Flip a page of destructive runes.", cooldown: 0, dmg: 28 },
  { id: "tome_frost_chapter", name: "Frost Chapter", desc: "Ice wave from the tome.", cooldown: 8, dmg: 36 },
  { id: "tome_void_verse", name: "Void Verse", desc: "Shadow bolt from forbidden text.", cooldown: 6, dmg: 32 },
  { id: "tome_healing_hymn", name: "Healing Hymn", desc: "Radiant restoration chant.", cooldown: 14, dmg: 0 },
  { id: "tome_chain_sigil", name: "Chain Sigil", desc: "Arcane chains bind foes.", cooldown: 10, dmg: 40 },
  { id: "tome_apocalypse", name: "Apocalypse Litany", desc: "Ultimate tome devastation.", cooldown: 55, dmg: 120 },
];

function esc(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function pick6(w) {
  const flat = w.slots?.flatMap((s) => s.skills) ?? [];
  const bySlot = {};
  for (const s of w.slots ?? []) {
    if (!bySlot[s.type]) bySlot[s.type] = s.skills[0];
  }
  const order = ["primary", "secondary", "ability", "ultimate"];
  const out = [];
  for (const t of order) {
    if (bySlot[t]) out.push(bySlot[t]);
  }
  for (const sk of flat) {
    if (out.length >= 6) break;
    if (!out.find((x) => x.id === sk.id)) out.push(sk);
  }
  return out.slice(0, 6);
}

const res = await fetch("https://molochdagod.github.io/ObjectStore/api/v1/weaponSkills.json");
if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
const doc = await res.json();

const seen = new Set();
const trees = [];
for (const w of [...doc.weaponTypes, ...(doc.artifactWeapons ?? [])]) {
  if (seen.has(w.id)) continue;
  seen.add(w.id);
  const poolKey =
    w.id === "GREATSWORD" ? "greatsword" :
    w.id === "GREATAXE" ? "greataxe" :
    w.id === "CROSSBOW" ? "crossbow" :
    w.id === "GUN" ? "gun" :
    w.id === "WAND" ? "wand" :
    w.id === "TOME" ? "tome" :
    w.id === "SCYTHE" ? "scythe" :
    w.id.toLowerCase();
  const anims = ANIM_POOLS[poolKey] || ANIM_POOLS.sword;
  const effKey = TYPE_EFFECT[w.id] || "physical";
  const eff = EFFECT_POOLS[effKey];
  let skills;
  if (w.id === "SHIELD") skills = SHIELD_SKILLS;
  else if (w.id === "TOME") skills = TOME_SKILLS;
  else {
    const picked = pick6(w);
    skills = picked.map((s) => ({
      id: s.id,
      name: s.name,
      desc: s.description,
      cooldown: s.cooldown ?? 0,
      dmg: s.damage,
    }));
    while (skills.length < 6) {
      skills.push({
        id: `${w.id.toLowerCase()}_skill_${skills.length + 1}`,
        name: `Skill ${skills.length + 1}`,
        desc: "",
        cooldown: 0,
        dmg: 40,
      });
    }
  }
  const nodes = skills.map((s, i) => ({
    id: s.id,
    label: s.name,
    rank: Math.floor(i / 2) + 1,
    animKey: anims[i],
    effects: [...eff],
    cooldown: s.cooldown || undefined,
    power: s.dmg != null ? Math.max(0.5, +(s.dmg / (BASE_DMG[w.id] || 18)).toFixed(2)) : 1 + i * 0.15,
    cost:
      TYPE_DAMAGE[w.id] === "magical" || ["STAFF", "WAND", "TOME", "MACE", "SCYTHE"].includes(w.id)
        ? { mana: 10 + i * 4 }
        : { stamina: 6 + i * 3 },
    damageType: TYPE_DAMAGE[w.id] || "physical",
    description: s.desc || s.name,
  }));
  trees.push({ type: w.id, label: w.name, baseDamage: BASE_DMG[w.id] || 18, nodes });
}

let out = `// AUTO-GENERATED from weaponSkills.json v${doc.version} — 16 types × 6 hotbar skills.
// Regenerate: node scripts/src/generate-weapon-matrix.mjs

import type { AnimPackId } from "./animDefaults";
import type { WeaponSkillNode, WeaponSkillTree } from "./weaponSkills";

/** API weapon-type ids (UPPERCASE) from the live ObjectStore feed. */
export type ApiWeaponId =
${trees.map((t) => `  | "${t.type}"`).join("\n")};

export const API_WEAPON_IDS: ApiWeaponId[] = [
${trees.map((t) => `  "${t.type}",`).join("\n")}
];

/** Locomotion / stance pack each API weapon activates in /world. */
export const API_WEAPON_ANIM_PACK: Record<ApiWeaponId, AnimPackId> = {
${trees.map((t) => `  ${t.type}: "${API_TO_ANIM_PACK[t.type]}",`).join("\n")}
};

export const HOTBAR_SKILL_COUNT = 6;

/** Per-weapon skill trees keyed by API id — each tree has exactly 6 playable nodes. */
export const API_WEAPON_SKILL_TREES: Array<WeaponSkillTree & { apiId: ApiWeaponId }> = [
`;

for (const t of trees) {
  out += `  {\n    apiId: "${t.type}",\n    type: "sword" as never,\n    label: "${esc(t.label)}",\n    baseDamage: ${t.baseDamage},\n    nodes: [\n`;
  for (const n of t.nodes) {
    const cd = n.cooldown != null ? `, cooldown: ${n.cooldown}` : "";
    out += `      { id: "${n.id}", label: "${esc(n.label)}", rank: ${n.rank}, animKey: "${n.animKey}", effects: ${JSON.stringify(n.effects)}${cd}, power: ${n.power}, cost: ${JSON.stringify(n.cost)}, damageType: "${n.damageType}", description: "${esc(n.description)}" },\n`;
  }
  out += `    ],\n  },\n`;
}

out += `];

export const API_WEAPON_TREE_BY_ID: Record<ApiWeaponId, WeaponSkillTree> = Object.fromEntries(
  API_WEAPON_SKILL_TREES.map(({ apiId, ...tree }) => [apiId, tree]),
) as Record<ApiWeaponId, WeaponSkillTree>;

/** All ${trees.length * 6} hotbar-bound weapon skills (flat index for VFX + AI). */
export const ALL_API_WEAPON_SKILLS: WeaponSkillNode[] = API_WEAPON_SKILL_TREES.flatMap((t) => t.nodes);
`;

fs.writeFileSync(OUT, out);
console.log(`Wrote ${OUT}: ${trees.length} trees, ${trees.length * 6} skills`);