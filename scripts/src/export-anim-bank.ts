// export-anim-bank — the shared animation bank of the hybrid pipeline. ONE GLB
// carrying the Bip001 bone hierarchy + every wired locomotion/combat clip
// (rotation-only, race-agnostic), and NO skinned geometry. A consumer loads it
// once and retargets the clips onto any per-race base GLB by bone name.
//
// Usage:
//   pnpm --filter @workspace/scripts run export-anim-bank
//   pnpm --filter @workspace/scripts run export-anim-bank -- --inspect
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ANIM_PACK_CLIPS, SPRINT_CLIP } from "@workspace/character-kit";
import { parseScriptArgs } from "./lib/glb/args";
import { composeCharacter, loadBakedClipFromDisk } from "./lib/glb/compose";
import { exportCharacterGlb, inspectGlb } from "./lib/glb/export";
import { GLB_OUT_DIR } from "./lib/glb/paths";

const { values } = parseScriptArgs({
  inspect: { type: "boolean", default: false },
  out: { type: "string" },
});

// The wired, genuinely-shared clip set (the manifest has 500+ raw Mixamo clips;
// the bank ships only what the game actually uses). Deduped by rel path.
function bankClipRels(): string[] {
  const rels = new Set<string>();
  for (const pack of Object.values(ANIM_PACK_CLIPS)) {
    rels.add(pack.idle);
    rels.add(pack.walk);
    rels.add(pack.run);
    rels.add(pack.attack);
  }
  rels.add(SPRINT_CLIP);
  return [...rels];
}

async function main(): Promise<void> {
  // The skeleton is shared across races (same Bip001 names); the bank only needs
  // the bone hierarchy, so compose any race with every mesh hidden.
  const { group } = composeCharacter("barbarians", []);
  const clips = bankClipRels().map((rel) => loadBakedClipFromDisk(rel, rel));

  const glb = await exportCharacterGlb(group, clips, { texturePath: null });
  mkdirSync(GLB_OUT_DIR, { recursive: true });
  const outPath = values.out ?? join(GLB_OUT_DIR, "anim-bank.glb");
  writeFileSync(outPath, glb);
  console.log(`✓ ${outPath} — ${clips.length} clips (${(glb.byteLength / 1024).toFixed(0)} KB)`);

  if (values.inspect) console.log("  stats:", JSON.stringify(await inspectGlb(glb)));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
