---
name: Vite + pnpm preserveSymlinks resolution trap
description: Why character-viewer's vite dev server can suddenly fail to resolve @radix-ui transitive deps, and the fix.
---

# Vite `preserveSymlinks: true` breaks pnpm transitive resolution

## Symptom
After the root pnpm lockfile changes (e.g. adding a dep to ANY workspace
package), the `character-viewer` vite dev server fails to start with a cascade of
`✘ [ERROR] Could not resolve "@radix-ui/react-context"` /
`"@radix-ui/react-compose-refs"` / `"aria-hidden"` / `"react-remove-scroll"` etc.
during esbuild `optimizeDeps`. It fails even for `@radix-ui/react-slot` (used by
the Button everywhere), so it looks like the whole radix tree is broken — and it
appears "out of nowhere" because a previously-built `node_modules/.vite` cache
masked the problem until the lockfile change forced a re-optimize.

## Root cause
`resolve.preserveSymlinks: true` in `vite.config.ts`. Under pnpm, a package like
`@radix-ui/react-slot` lives in `node_modules/@radix-ui/react-slot` as a SYMLINK
into `.pnpm/@radix-ui+react-slot@.../node_modules/@radix-ui/react-slot`, and its
own transitive deps sit next to it inside that `.pnpm/.../node_modules` dir. With
`preserveSymlinks`, esbuild resolves imports relative to the SYMLINK path instead
of the real path, so it never looks inside `.pnpm/...` and can't find the
transitive deps (which are NOT hoisted to any top-level node_modules here).

## Fix
Remove `preserveSymlinks: true`. Keep `resolve.dedupe: ["react","react-dom","three"]`
— dedupe (not preserveSymlinks) is what prevents the R3F "multiple instances of
three" problem, so the 3D viewer stays fine. After editing, delete the poisoned
cache (`rm -rf node_modules/.vite`) in the artifact and restart the workflow,
otherwise the stale failed optimize result persists.

**Why:** preserveSymlinks is fundamentally incompatible with pnpm's symlinked,
non-hoisted node_modules. It only "worked" before because the optimize cache was
already populated.

## Note
A WebGL context-creation error in the viewer console (`Could not create a WebGL
context`) is EXPECTED in this GPU-less sandbox and is unrelated to dep resolution.
