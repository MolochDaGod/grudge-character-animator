---
name: WebGPU renderer + WebGL fallback in /game/world
description: How the /world Canvas picks a renderer and why the sandbox always lands on WebGL failure.
---

# WebGPU renderer with automatic WebGL fallback (`/game/world`)

The world Canvas uses an async `gl` factory (R3F 9 supports returning a Promise from
`gl`). The factory tries `WebGPURenderer` → `await init()` → checks
`renderer.backend.isWebGPUBackend`; on any throw or missing `navigator.gpu` it
constructs a `WebGLRenderer` instead, and reports the chosen backend through a
callback that drives a small on-screen badge.

**User-selectable renderer mode (`auto`/`webgpu`/`webgl`):** the factory takes a
`RendererMode` so low-end devices can force WebGL. `auto` = above behaviour;
`webgpu` = force the WebGPU attempt (still falls back); `webgl` = skip WebGPU
entirely. Persisted in localStorage (`grudge:world:rendererMode`). R3F only runs
the `gl` factory ON MOUNT, so switching modes must remount the Canvas via a
`key={rendererMode}` prop — there is no other way to swap the renderer live.

**Why a type cast on canvas:** R3F's `DefaultGLProps.canvas` is a structurally-distinct
`OffscreenCanvas` from a different lib than three's. TS reports "two different types
with this name exist". Keep the factory param's `canvas` typed `unknown` and cast
`as HTMLCanvasElement` only when constructing the three renderer — do NOT try to
unify the two `OffscreenCanvas` types.

**Why `powerPreference` is hardcoded:** three's renderer params reject `"default"`
(only `"high-performance" | "low-power" | undefined`), but the DOM
`WebGLPowerPreference` includes `"default"`. Don't forward the incoming value —
hardcode `"high-performance"`.

**Headless sandbox is NOT a regression signal:** there is no GPU at all, so WebGPU
init fails AND the WebGL fallback also fails to create a context
(`getSupportedExtensions` on null / `Could not create a WebGL context`). This is
expected; in a real GPU browser one path succeeds. WebGPU does not fix blank
headless screenshots — it still needs a GPU.
