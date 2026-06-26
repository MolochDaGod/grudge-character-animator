---
name: GRUDGE spec codecs + decode validation
description: How EntitySpec/NpcSpec deterministic IDs and portable wire codes work, and why decoders must validate the full nested payload (not just top-level keys).
---

# GRUDGE spec codecs (`lib/game-content/src/{entitySpec,npcSpec}.ts`)

- `EntitySpec` (combat/identity: race/class/level/weapon/ai/systems/faction/equipment)
  → `canonicalSpec` → `specGrudgeId` (`GRDG-XXXXXX`); wire code `GRDG1.<b64url>` via
  `encodeSpawnCode`/`decodeSpawnCode`.
- `NpcSpec` WRAPS an `EntitySpec` under `base` and adds world fields (levelMode,
  faction, aggro/protect radii, inventory, missions, aiChat) → `npcSpecGrudgeId`;
  wire code `GRDGN1.<b64url>` via `encodeNpcCode`/`decodeNpcCode`.
- Codecs are self-contained UTF-8 + base64url (no `TextEncoder`/`Buffer`) because the
  lib has no DOM/Node typings and the SAME module runs in browser apps, node build
  scripts, AND the Cloudflare Worker. See `game-content-no-dom-globals.md`.

## Decode guards MUST validate the FULL nested shape

**Rule:** A decoder's shape guard (`isEntitySpecShape`, `isNpcSpecShape`) must validate
every nested object/array element, not just that top-level keys exist and have the right
primitive type.

**Why:** `makeEntitySpec`/`makeNpcSpec` are *normalizers that fill defaults* — they will
happily turn `base: {}` into a spec with `race`/`class` = `undefined` and return it as
"valid". A loose guard (`typeof base === "object"`) therefore accepts crafted/garbage
codes. This is directly reachable from the Worker `POST /api/spawn`, which trusts the
decoder's output, so it is a real input-validation hole, not just a type nicety.

**How to apply:**
- `isEntitySpecShape` is exported from `entitySpec.ts`; reuse it to validate `base`.
- Validate enums against runtime lists (`ENTITY_FACTIONS`, `RACES`, `CLASSES`,
  `LEVEL_MODES`) — not just `typeof === "string"`.
- Validate array elements (`inventory` items have `id`+`tier`, `missions` have
  `id`+`title`, `aiChat` has `persona`+string-array `lines`).
- Any NEW wrapper spec or codec added later must follow the same nested-validation
  discipline before calling its `make*Spec`.
- Seeded codes still round-trip after tightening (encode is unchanged); verify with a
  quick decode-all check against `generated/heroes.seed.json` plus negative cases
  (empty base / bad faction / bad inventory element should all return `null`).
