---
name: game-content lib has no DOM/Node global types
description: Why shared-lib code must avoid TextEncoder/TextDecoder/Uint8Array etc., and how it broke a deploy.
---

`lib/game-content` is a composite shared lib compiled with `tsc --build` and a tsconfig that does
NOT pull in DOM or Node global typings. Code there may use ONLY `lib.es5`-level primitives.

**Rule:** in `lib/game-content/src/*` (and any similar shared lib), do NOT reference globals like
`TextEncoder`, `TextDecoder`, `Buffer`, `process`, or rely on DOM types. They exist at runtime in
both browser and Node 24, but `tsc` errors `TS2304: Cannot find name '...'`. For byte work, hand-roll
with `charCodeAt` / `String.fromCharCode` / `number[]` (see `entitySpec.ts` UTF-8 + base64url codec).

**Why this matters (past incident):** the deploy build's first gate is the ROOT `pnpm run typecheck`
(`typecheck:libs` = `tsc --build` runs first). A `TextEncoder` reference in `entitySpec.ts` failed
that gate, so the publish build never produced a deployable artifact — and there were ZERO deployment
logs because the failure was at build time, not runtime.

**How to apply:** when a deploy "fails to publish" with no deployment logs, reproduce locally with
`pnpm run typecheck` (or `typecheck:libs` alone) — a lib typecheck error is the prime suspect. Deploys
build from current workspace files, so uncommitted-but-on-disk lib errors will break a publish.
