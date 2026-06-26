---
name: /world grass field
description: The interactive grass terrain in grudge-game /world and the Z-up→Y-up port gotchas.
---

# /world grass field (GrassField.tsx)

Instanced grass blades with wind sway + single-player push, replacing the flat
placeholder ground plane. ShaderMaterial on an `<instancedMesh>` scattered over a
disc (sqrt radius for even areal density).

**Purely visual.** It renders OUTSIDE the Rapier `<Physics>` tree and adds no
colliders — the fixed floor + kit colliders (and all collision) are unchanged. A
dark soil `<mesh>` plane stays inside `<Physics>` as the ground backdrop; the old
`gridHelper` was removed.

**Port direction matters.** The supplied three.js sample is authored Z-up with its
own render loop; this is a Y-up R3F port. Height runs along +Y (not +Z), the random
blade spin is `rotateY` (not rotateZ), and push/wind displace in the XZ plane.

**Fog match, not THREE.fog.** Blades use `fog:false` and instead fade to the scene
background color in the fragment shader (uniforms mirror WorldScene's
fog: "#15131d", near 22, far 60) so the field edge dissolves into the dark
background instead of popping.

**Player push** reads the `playerPos` singleton GameCharacter writes each frame
(single player; multiplayer grass sync is out of scope). Tuned "compressed":
short dense blades over a bounded radius covering the fogged playable area.

**Why:** WebGL is GPU-only verifiable in the sandbox, so the field is built to
typecheck and mount cleanly; the visual itself needs a real GPU browser to see.

**Rule: raw GLSL only runs on the CLASSIC WebGLRenderer — gate it, or it blanks
the whole /world canvas.** A raw `THREE.ShaderMaterial` (or `onBeforeCompile`)
throws under the WebGPURenderer's node pipeline ("THREE.NodeBuilder: Material
ShaderMaterial is not compatible."), and that throw blanks the ENTIRE scene, not
just the offending mesh (reported as "the game isn't rendering"). The default
renderer is `auto` → WebGPU when `navigator.gpu` exists, so it hits real users
silently. Gate raw-GLSL meshes on a POSITIVE allow-list `gl.isWebGLRenderer`
(`useThree(s=>s.gl)`) — NOT on `isWebGPUBackend`, because a WebGPURenderer that
falls back to a WebGL *backend* still uses the node pipeline and still can't
compile raw GLSL. **Why:** the incompatibility is tied to the renderer CLASS, not
the GPU backend. **How to apply:** any new custom-shader visual in /world must be
backend-gated this way or rewritten with built-in/node materials.
