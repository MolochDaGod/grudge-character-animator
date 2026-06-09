---
name: Shared GLB clone disposal trap
description: Why module-cached GLTF scenes cloned into a character hierarchy must be detached before a generic disposeGroup runs.
---

When you module-cache a loaded GLTF scene and attach `scene.clone(true)` into a
character hierarchy (e.g. a hat parented under `Bip001_Head` in grudge-game
`/world`), the clone SHARES geometry + materials with the cache (clone copies refs,
not buffers).

**Rule:** before the character hierarchy is torn down by a generic recursive
disposer (`disposeGroup` walks every mesh and calls `geometry.dispose()` /
`material.dispose()`), you MUST detach the shared clone from its parent first.
Otherwise the disposer reaches the clone and disposes the SHARED GPU resources,
corrupting the module cache so every later attach/race-swap reuses disposed
buffers (broken/undefined rendering).

**Why:** the disposer can't tell a per-character mesh from a shared-cache clone —
they're both just meshes in the subtree. Detach (remove-from-parent, do NOT
dispose) is the correct teardown for shared assets; the cache stays alive and the
clone gets GC'd.

**How to apply:** in the per-character load-effect cleanup, `anchor.parent?.remove(anchor)`
the shared-asset root BEFORE `disposeGroup(localGroup)`. Same applies to any future
modular-gear clones (weapons, armor) sharing a cached source. Also clear a cached
load promise on reject so a failed load can retry instead of caching the failure.
