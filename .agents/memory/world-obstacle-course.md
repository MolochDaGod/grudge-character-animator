---
name: arpg-game obstacle course + traversal moveset
description: Why the course collides ALL geometry via BVH and drives moves from hand-placed volumes, plus how the traversal/collision/navmesh layers split for headless testing.
---

# arpg-game obstacle course + traversal

The course GLB is a generically-named SketchUp BUILDING — every mesh is named
"Material2", ~808k tris, ~177×146×233 source units (DEFAULT scale 0.05). Obstacles
are NOT identifiable by name.

**Design decision (load-bearing):**
- Collision = raycast ALL geometry via three-mesh-bvh (`CollisionWorld` in
  `course/collision.ts`): downward ray = ground height, horizontal probe = walls →
  slide. NO physics engine — extends the hand-rolled HeavyRig kinematic controller.
- Every special move (vault/crawl/hoop/deadlift/monkeybars) is driven by a
  hand-placed AABB **interaction volume**, not by geometry detection. Volumes are
  user-positioned + persisted via the in-app CourseTuner editor (LabPage), because
  WebGL is unverifiable in the GPU-less sandbox.
- **Why:** can't detect obstacles by name, and can't visually tune placement in the
  sandbox → ship sensible defaults (`volumes.ts#DEFAULT_VOLUMES`) + a tunable editor.

**Layering for headless testability (mirrors grudge-game test:world):**
- Pure math (NO THREE): `traversalMath.ts` (vault arc, AABB, monkey-bar axis +
  alternating grips), `collisionMath.ts` (slide/vertical resolve/probe angles),
  `navmesh.ts` (`buildNavGrid` from a sampler callback + largest-component prune).
- THREE-coupled but GPU-free: `collision.ts` CollisionWorld (CPU raycast — testable
  against a box BVH).
- Harness lives IN the artifact (`src/scene/course/headlessHarness.ts`, `test:course`)
  because scripts can't import artifacts. Wired into root `validate`.

**TRAVERSAL clip map** lives in `lib/character-kit/heavyClips.ts` (shared, exported
from index): reuses existing Heavy clips (vault→parkour/stand-to-roll, crawl→
parkour/sliding, hoop+monkeybars→action/falling-idle, deadlift→null placeholder).
The "parkour" pack was added to HEAVY_PACK_LABELS + PACK_ORDER.

**Keybind:** traversal interact = KeyE (`inputState.interactQueued`) — Digit/Numpad
1-9 stay reserved for emotes.
