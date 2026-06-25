---
name: RAC clip retarget — legs bind raw, torso re-anchored
description: Why retargetRacClip skips the rest-anchor correction for leg bones in the Heavy/soldier rig
---

# RAC pack clip retarget: legs raw, torso corrected

`retargetRacClip` (lib/character-kit) maps RAC-pack clips (rifle/pistol locomotion,
authored on a bare-bone "Hips/Spine/LeftUpLeg…" skeleton) onto the mixamorig Heavy
rig. It re-anchors each bone's pose onto the target rest with `q_t = Rt·inv(Rs)·q_s`.

**Rule:** apply that correction to the torso/arm bones ONLY. SKIP it for the leg
bones (`*UpLeg`, `*Leg`, `*Foot`, regex `/(?:Leg|Foot)$/`) — they pass through with
rename only.

**Why:** the two skeletons share the same LEG bone-offset geometry but have
different default rest *quaternions*. The re-anchor correction therefore injects a
spurious delta into the legs and scrambles them 90–150° on the locomotion clips
(the "bowed / splayed legs" bug, worst while moving in rifle/aim stance). The torso
genuinely has different rest frames, so without the correction the whole body
face-plants (hips pitch ~120°). Splitting the two gives upright torso + faithful legs.

**Verified headlessly** (no GPU needed): pose the source clip on its own rig and the
retargeted clip on heavy.fbx, measure leg directions in HIPS-LOCAL frame and the
torso up-vector (hips→head):
- raw rename-only: legs 0° divergence from source, but torso up-vector tips to
  ~horizontal (face-plant).
- full correction (old code): torso upright but legs 34–156° off.
- legs-raw + torso-corrected (the fix): legs 0°, torso up-Y ~0.91–0.96 (upright).

**How to apply:** if a future RAC/Mixamo-style pack shows good torso but bad legs (or
vice-versa) after retarget, the fix is per-bone-group correction, not a global
formula change. Standing rifle AIM uses `STANCE_AIM_IDLE.rifle` = the CLEAN
downrange clip (no retarget) — that path was never the bug; only the retargeted
locomotion clips were. Shared lib → also fixes character-viewer Grudges tab.

**Permanent guard:** `validate-leg-retarget` (scripts, in `pnpm run validate`) locks
this in headlessly — parses the FBX with `FBXLoader().parse`, drives the REAL
`retargetRacClip`/`captureSourceRest`/`captureMixamorigRest`/`makeAdditiveOverlay`
(all exported for this), poses with an AnimationMixer, and asserts retargeted leg
dirs match the source (hips-local, ≤8°) + torso up-Y ≥ 0.45. Torso threshold is 0.45
NOT 0.8 because strafe poses legitimately lean to ~0.65; a real face-plant is
~0/horizontal. The regression reproduces the documented 90-150° leg scramble
(verified by toggling the leg skip off). Needs the Heavy assets (gitignored, from
R2) present to run.

**Guard also covers FIRING/one-shot RAC clips + the additive overlay** (same
`retargetRacClip` path): `rifle/firing-rifle`, `rifle/reloading`,
`rifle/toss-grenade`, `pistol/pistol-fire` get the same legs+torso pose check, and
`RIFLE_FIRE_OVERLAY` is validated for its OWN invariant (NOT upright) — no
hips/root `.position` track survives + every track is frame-0-relative (quats start
at identity, positions at zero), the defining property of an additive overlay.
Two non-obvious findings baked into the guard:
- `toss-grenade` legitimately tips the *retargeted* torso to up-Y ~0.36 at mid-clip
  even though the SOURCE torso stays ~0.95 (the retarget itself adds a windup lean).
  It needs a per-clip `torsoUpMin: 0.15`, not the global 0.45.
- A face-plant regression and the legitimate grenade lean BOTH read ~0.36 at the
  single t=0.5 sample, so they're indistinguishable at one timestamp — but the
  face-plant goes NEGATIVE (~-0.1 to -0.2) at t=0/0.25/0.75 while the legit clip
  stays 0.8-0.96. The torso floor only separates them because the check samples
  multiple frames; never collapse it to one sample.
