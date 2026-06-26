---
name: R3F scene gotchas (character-viewer Scene.tsx)
description: Non-obvious React-Three-Fiber constraints hit while building the bow rig + per-mesh material editing.
---

# Frame ordering: a consumer of posed bones must run AFTER the mixer

Two `useFrame` callbacks at the same (default 0) priority run in **subscription
order, which is indeterminate across remounts** — and a child component's
`useFrame` subscribes BEFORE its parent's (React runs child effects first). So a
child that reads bone world transforms can run before the parent's
`mixer.update(delta)` and read a 1-frame-stale pose.
- **Fix used:** don't give the consumer its own `useFrame`. Have it register an
  `update(delta)` function on a ref, and call that ref at the **end** of the
  parent's `useFrame` (after mixer + all procedural pose offsets). Guarantees
  same-frame, fully-posed reads regardless of mount order.
- **Why not `renderPriority`:** passing any non-zero priority disables R3F's
  automatic render — you'd have to call `gl.render` yourself. Not worth it.

# R3F `<line>` JSX intrinsic clashes with SVGLineElement

You cannot use `<line>` in R3F JSX here — its props collide with the DOM
`SVGLineElement` typings (TS errors). Build the `THREE.Line` imperatively
(`new THREE.Line(geometry, material)`) and render it via `<primitive object={...} />`.
Set `frustumCulled = false` on lines whose vertices you mutate each frame, or they
can vanish when the stale bounding sphere leaves the frustum.

# "WebGL context could not be created" in screenshots is sandbox-only — NOT a bug

The app-preview/screenshot environment cannot create a WebGL context, so the
browser log always shows `THREE.WebGLRenderer: A WebGL context could not be created`
+ `Error creating WebGL context`. This is purely the headless screenshot sandbox;
the 3D scene renders fine in a real browser. Do not "fix" it. **Useful side effect:**
because the canvas can't paint, screenshots reveal exactly what sits *behind* the
transparent canvas (e.g. a CSS backdrop image), which is handy for verifying overlays.

# Showing a 2D backdrop behind the 3D character

To put a CSS/image backdrop behind the R3F scene: set the `<Canvas>` `gl={{ alpha: true }}`
and `style={{ background: "transparent" }}`, then give the wrapping element the
`background-image`. The Grid floor + Environment still render over it. Don't set
`scene.background`; CSS behind a transparent canvas is simpler and base-path safe
(import the image as a module so Vite resolves the hashed URL).

# Toon_RTS FBX materials are MeshPhongMaterial, mutated in place

Despite the README describing a Lambert/flat look, the loaded FBX materials are
`MeshPhongMaterial` instances and are often **shared across meshes**. For per-mesh
edits (material-kind sheen, emissive highlight) clone each into its OWN unique
instance on load and dispose the originals; snapshot each created material's real
`specular`/`shininess` so a cleared override restores the loaded look. Dispose the
cloned materials in the load-effect cleanup so they don't accumulate on race/model
switches.
