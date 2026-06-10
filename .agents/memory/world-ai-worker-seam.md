---
name: /world AI assistant worker seam
description: How the in-world AI assistant is wired across the network boundary (Cloudflare Worker brain ↔ grudge-game panel ↔ api-server durable store).
---

# /world AI assistant — three-part seam

The AI assistant on grudge-game `/world` is split across three trust boundaries that
must stay in lockstep:

1. **Brain** — `cloudflare/grudge-worker/src/ai.ts` (route `/api/ai` in `index.ts`).
   Gemini-backed (`gemini-2.5-flash`, `GEMINI_API_KEY` wrangler secret), grounded on
   `@workspace/game-content`. Returns `reply + actions` (candidate baked clips to bind,
   or a VFX patch). **NEVER writes the DB.** User deploys it with their own creds.

2. **Client/panel** — `aiClient.ts` + `AiAssistantPanel.tsx`.
   - `aiClient.ts` holds the **type-only duplication** of the worker's wire shapes
     (`AiAction`/`ClipCandidate`/`AiRequestBody`/`AiResponse`). grudge-game can't import
     the worker (not a workspace dep), so this is the one unavoidable cross-network
     duplicate — edit it in lockstep with `ai.ts`.
   - `askWorldAi()` runs **defensive `normalizeAiResponse`** — the worker is trusted but a
     garbled payload must never crash the panel, so unknown/partial actions are dropped,
     not thrown.
   - AI base is **build-time env** (`VITE_AI_BASE`, set in `main.tsx`). Dev has no worker →
     `isAiConfigured()` false → panel shows an offline banner. End-to-end only works after
     the user deploys the worker. (Same "unverifiable in sandbox" posture as WebGL.)

3. **Durable store** — applied edits persist via `useWorldOverridesSync(accountGid).persist`
   (api-server → Railway Postgres), scoped to the account's GRUDGE ID. The panel applies
   to the **live singletons** (`setBinding` for clips, `setVfxConfig(vfxConfigFor(node)+patch)`
   for VFX) then calls `persist()` (never throws) and `onApplied()` (bumps `bindRev`).

**Why:** the brain proposes, the panel disposes — separation keeps Gemini out of the DB and
lets the same binding/VFX seams the manual anim-test tool already uses do the real work.

**How to apply:** adding a new AI action kind = add it to BOTH `ai.ts` and `aiClient.ts`
(type + `normalizeAction` case), then handle it in `AiAssistantPanel`'s apply switch.

# Preview-fade seam

`worldStore.preview` gained a `fade` field; `requestPreview(rel, loop, fade?)` and
`GameCharacter.startPreview()` thread it so the AI panel's blend slider controls crossfade
into a previewed clip. `fade` is **global on the shared preview singleton** — a value set by
the AI slider persists into subsequent non-AI previews until changed.
