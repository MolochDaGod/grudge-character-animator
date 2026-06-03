---
name: Shared game-content schema lib
description: Why the authored game-content Zod schema lives in a shared lib, and the cross-artifact import constraint behind it.
---

The authored game-content contract (interfaces + Zod `gameContentSchema`) lives in the
shared `@workspace/game-content` lib, imported by the viewer (runtime guard), the
api-server (PUT write-boundary validation), and `@workspace/scripts` (validator).

**Why:** In this pnpm monorepo, artifacts (`artifacts/*`) cannot import from each other —
only from `lib/*` packages. The schema originally lived inside the character-viewer
artifact, so the api-server PUT `/admin/content` endpoint had no way to validate writes
and could persist structurally-invalid content. The task's whole premise is a single
source of truth, so the schema was promoted to a lib to be validated identically at every
boundary.

**How to apply:** Any data contract shared between an artifact and the server (or scripts)
must be defined in a `lib/*` package, not in the artifact. To add such a lib: composite
`tsconfig.json` (emitDeclarationOnly), add to root `tsconfig.json` references, declare
`workspace:*` dependency in each consumer + add to its tsconfig `references`, then
`pnpm install`. Validate the data with `schema.safeParse` at write boundaries (server) and
at fetch boundaries (client) — never trust JSON cast `as T`.
