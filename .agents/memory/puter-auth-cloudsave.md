---
name: Puter app-wide auth + cloud-save
description: grudge-game uses client-side Puter.js (no Replit integration) for shared login + per-account cloud-saved progress; the debounced save must yield to auth transitions.
---

# Puter app-wide auth + cloud-save (grudge-game)

GRUDGE uses **Puter.js** (client-side SDK injected via `<script src="https://js.puter.com/v2/">`
in `index.html`) for app-wide login. It needs **no API key and no Replit integration** —
`puter.auth` is a popup flow and `puter.kv` is automatically scoped per-user + per-app.

- Account state lives in a single zustand store shared by HUD, Character, and Foundry.
  The deterministic GRUDGE ID is `grudgeId("account:" + user.uuid)`, with an
  `"account:guest"` fallback when signed out — so the account GID is the same wherever
  it's shown.
- The SDK loads async; always gate on a `puterReady()` poll-with-timeout that resolves
  `null` if the CDN is blocked, then fall back to local-only behaviour.
- Persistence is auth-aware: signed-in → `puter.kv` is source of truth (mirrored to
  localStorage as an offline cache); signed-out → localStorage only. First sign-in with
  an empty cloud seeds the account from the local save.

**Why / the sharp edge:** a debounced save and an auth-change reload race each other.
When the signed-in identity changes you must (1) cancel any pending save timer scheduled
under the OLD auth state and (2) re-check the hydrating flag *inside* the timer callback
before writing — otherwise a stale local save can clobber freshly-loaded cloud data.
A hydrating guard checked only at *schedule* time is not enough.

**How to apply:** any new per-account cloud-saved feature should follow the same
load-on-identity-change + debounced-save-that-defers-to-hydration pattern, and use a
timer ref so auth transitions can cancel in-flight writes.
