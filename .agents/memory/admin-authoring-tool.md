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
referential cross-checks against `weapons.ts`/`animations.ts`/`mesh-manifest.json`: anim
packs, slot fillability, orphan refs (skill→effect, weapon→skill, item→slot/weapon,
**skill.animClip** must be a real `file:` path in animations.ts, **item.meshId** must exist
in mesh-manifest or WEAPON_REGISTRY), and **socket sanity**. Exits non-zero on any error.

**Socket sanity gotcha:** a content weapon's `socket` must agree with its bound registry
weapon's `hands`/`hand` — `hands:2`→socket `"both"`, `hand:"off"`→`"off"`, else
`"right"|"left"`. The registry uses `hand:"right"` as the *primary grip* for BOTH 1H and 2H
weapons (2H also sets `hands:2` + `lhPosOffset`), so never infer 1H/2H from `hand` alone —
use `hands`. The validator caught real seed drift this way (2H spear authored `"right"`).

**Constraint:** Do NOT import radix Select/Progress/Separator in the viewer — they crash
Vite. Use native `<select>`/buttons. After editing api-server, restart the
`artifacts/api-server: API Server` workflow (esbuild rebuild) before curl-testing.
