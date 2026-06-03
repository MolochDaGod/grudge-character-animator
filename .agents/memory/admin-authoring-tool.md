---
name: Admin authoring tool
description: What the character-viewer /admin tool does, its auth model, and the production-readiness validators.
---

The character-viewer has a password-gated, **dev-only** `/admin` surface (served via the
api-server, `requireDevAndAuth`, blocked in production). Two top-level tabs: Animations
(import) and Game Content (authoring).

Game Content authoring edits weapons/skills/effects(VFX)/items/gear-slots/harvest-nodes/
professions, persisted as committed repo JSON at
`artifacts/character-viewer/public/content/gameContent.json` via `PUT /admin/content`.

Three production-readiness checks run via `POST /admin/verify` (and individually as scripts):
mesh catalog, animation sanity, and game content. The game-content check
(`@workspace/scripts run validate-content`) does structural (shared schema) **and**
referential cross-checks against `weapons.ts`/`animations.ts` (anim packs, sockets, slot
fillability, orphan refs). It exits non-zero on any error so it gates both CI and the UI.

**Constraint:** Do NOT import radix Select/Progress/Separator in the viewer — they crash
Vite. Use native `<select>`/buttons. After editing api-server, restart the
`artifacts/api-server: API Server` workflow (esbuild rebuild) before curl-testing.
