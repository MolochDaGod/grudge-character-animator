/**
 * Regenerate head/body customization profiles from meshCatalog.ts labels.
 * Output: lib/character-kit/src/generated/customizationProfiles.data.ts
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const CATALOG_PATH = join(REPO_ROOT, "artifacts/character-viewer/src/types/meshCatalog.ts");
const OUT_DIR = join(REPO_ROOT, "lib/character-kit/src/generated");
const OUT_PATH = join(OUT_DIR, "customizationProfiles.data.ts");

function classifyHead(label: string) {
  const text = label.trim();
  if (/^\s*(bare|skull)\s*$/i.test(text)) return { kind: "bare" as const, faceCapable: true };
  if (/\b(full helm|great helm|barbute|lich helm|dragon helm|war helm|plague helm|iron crown)\b/i.test(text)) {
    return { kind: "helm" as const, faceCapable: false };
  }
  if (/\b(open face|open helm|plate visor|nasal helm|death mask|war mask|plague mask|coif|circlet|leaf cap|hood|skull cap|bone cap)\b/i.test(text)) {
    return { kind: "partial" as const, faceCapable: true };
  }
  if (/\bcrown\b/i.test(text)) return { kind: "partial" as const, faceCapable: true };
  if (/\bhelm\b/i.test(text)) return { kind: "helm" as const, faceCapable: false };
  if (/\bcap\b/i.test(text)) return { kind: "partial" as const, faceCapable: true };
  return { kind: "partial" as const, faceCapable: true };
}

function classifyBody(label: string) {
  const text = label.toLowerCase();
  if (/bare|loincloth|hide$|bones$/.test(text)) return { coverage: "bare" as const, skinExposed: true };
  if (/leather|cloth|robe|hide wrap|rotted/.test(text)) return { coverage: "light" as const, skinExposed: false };
  if (/chain|bone armor|ribcage|plague plate|mid plate/.test(text)) return { coverage: "medium" as const, skinExposed: false };
  return { coverage: "heavy" as const, skinExposed: false };
}

function parseMeshEntries(block: string): Array<{ id: string; label: string }> {
  const meshes: Array<{ id: string; label: string }> = [];
  for (const m of block.matchAll(/\{id:"([^"]+)",label:"([^"]+)"\}/g)) {
    meshes.push({ id: m[1], label: m[2] });
  }
  for (const m of block.matchAll(/entries\(\[([^\]]+)\],\s*([A-Z_]+_(?:HEAD|BODY)_LABELS)\)/g)) {
    const ids = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    const labelsConst = m[2];
    const labelsRe = new RegExp(`const ${labelsConst}\\s*=\\s*\\[([\\s\\S]*?)\\];`);
    const labelsBlock = readFileSync(CATALOG_PATH, "utf8").match(labelsRe)?.[1] ?? "";
    const labels = [...labelsBlock.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    ids.forEach((id, i) => meshes.push({ id, label: labels[i] ?? id }));
  }
  return meshes;
}

function extractCategoryMeshes(catalogBlock: string, categoryLabel: string): Array<{ id: string; label: string }> {
  const anchor = catalogBlock.indexOf(`label: "${categoryLabel}"`);
  if (anchor < 0) return [];
  const rest = catalogBlock.slice(anchor + 1);
  const nextCat = rest.search(/\{\s*label:\s*"/);
  const slice = nextCat >= 0 ? rest.slice(0, nextCat) : rest;
  const prefixed = `label: "${categoryLabel}"` + slice;
  const slice2 = prefixed;
  const meshesStart = slice2.indexOf("meshes:");
  if (meshesStart < 0) return [];
  const after = slice2.slice(meshesStart + "meshes:".length).trimStart();
  if (after.startsWith("entries(")) {
    return parseMeshEntries(after);
  }
  const open = after.indexOf("[");
  if (open < 0) return [];
  let depth = 0;
  let close = -1;
  for (let i = open; i < after.length; i++) {
    if (after[i] === "[") depth++;
    else if (after[i] === "]") {
      depth--;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  if (close < 0) return [];
  return parseMeshEntries(after.slice(open + 1, close));
}

const src = readFileSync(CATALOG_PATH, "utf8");

const registry: Record<string, string> = {};
const regMatch = src.match(/export const RACE_MESH_CATALOG[^=]*=\s*\{([\s\S]*?)\};/);
if (regMatch) {
  for (const line of regMatch[1].split("\n")) {
    const m = line.match(/"?([\w-]+)"?\s*:\s*([A-Z][A-Z0-9_]*)/);
    if (m) registry[m[1]] = m[2];
  }
}

const heads: Record<string, ReturnType<typeof classifyHead> & { meshId: string; label: string }[]> = {};
const bodies: Record<string, ReturnType<typeof classifyBody> & { meshId: string; label: string }[]> = {};

for (const [raceId, constName] of Object.entries(registry)) {
  const blockRe = new RegExp(`export const ${constName}[^=]*=\\s*\\[([\\s\\S]*?)\\];`);
  const catalogBlock = src.match(blockRe)?.[1] ?? "";

  heads[raceId] = extractCategoryMeshes(catalogBlock, "Head / Helm").map((e) => ({
    meshId: e.id,
    label: e.label,
    ...classifyHead(e.label),
  }));

  bodies[raceId] = extractCategoryMeshes(catalogBlock, "Body / Chest").map((e) => ({
    meshId: e.id,
    label: e.label,
    ...classifyBody(e.label),
  }));
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(
  OUT_PATH,
  `// AUTO-GENERATED by extract-customization-profiles.ts — do not edit by hand.
import type { BodyProfile, HeadProfile } from "../customizationClassify";

export const RACE_HEAD_PROFILES: Record<string, HeadProfile[]> = ${JSON.stringify(heads, null, 2)};
export const RACE_BODY_PROFILES: Record<string, BodyProfile[]> = ${JSON.stringify(bodies, null, 2)};
`,
  "utf8",
);

for (const [race, h] of Object.entries(heads)) {
  console.log(`[extract-customization-profiles] ${race}: ${h.length} heads, ${bodies[race]?.length ?? 0} bodies`);
}
console.log(`[extract-customization-profiles] wrote ${OUT_PATH}`);