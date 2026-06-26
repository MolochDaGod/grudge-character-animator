---
name: artifact workflow recycling after merges
description: Why per-artifact dev servers go white/down after a task merge, and how to fix it.
---

# Artifact dev servers go down after merges/checkpoints

Per-artifact dev-server workflows (e.g. `artifacts/character-viewer: web`,
`artifacts/grudge-game: web`) are **dynamically registered by the artifact system**, NOT
listed in `.replit` (which only defines the `Project` run button + `validate`).

Two distinct failure modes after a task merge + checkpoint churn:

1. **Registration dropped.** A merge can drop an artifact's dynamic workflow registration,
   so its workflow command 404s (`RUN_COMMAND_NOT_FOUND`). `artifact.toml` itself can still
   be intact. **Fix:** re-register via the artifacts skill's `verifyAndReplaceArtifactToml`
   (write a temp `*.edit.toml`, verify+replace, clean up the temp file). Do NOT hand-edit
   `.replit`.

2. **Whole supervisor torn down / env recycled.** After heavy merge + checkpoint churn the
   workflow supervisor gets torn down: zero node processes, nothing listening, preview is a
   **white screen**. This is environmental, not an app bug — when the servers are up they
   serve 200 correctly. The artifact dev servers do **not** auto-restart after a recycle.

**Why:** the white-screen reports during/after merges are almost always one of these, not a
code regression. Don't go hunting for a frontend bug first.

**How to apply:** when preview is white right after a merge/checkpoint, verify with
`curl -s -o /dev/null -w "%{http_code}" localhost:80/<path>` and `ps aux | grep vite`.
If down, `restart_workflow` the artifact's `web` workflow. If the command 404s, re-register
the artifact (mode 1). If restarts succeed but the env keeps recycling them back to
not_started, that's ongoing platform churn — restart once it settles rather than looping.
