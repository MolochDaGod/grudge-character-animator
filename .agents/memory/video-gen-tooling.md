---
name: Video generation tooling
description: What video capabilities actually exist in this project/env (and what does NOT)
---

# Video generation in this project

- **Puter.js does NOT do image-to-video.** In grudge-game, Puter is wired only for
  auth + cloud-save (see puter-auth-cloudsave). Its AI is chat / txt2img / vision /
  tts — there is no img2video. If a user asks for "Puter img2video", say so and offer
  the real path below.
- **Replit `generateVideo` / `generateVideoAsync` is TEXT-to-video** (media-generation
  skill, video_generation.md). No input-image param — you cannot animate a specific
  supplied screenshot through it. Output 1920x1080 @ 24fps, ≤8s, lands in
  `attached_assets/generated_videos/`.
- **`generateMusic`** (audio_generation.md) is synchronous; great for a trailer score.

**How the GRUDGE demo/advert was built (hybrid, reusable recipe):**
real screenshots → ffmpeg `zoompan` Ken Burns clips (scale to 3840 first to avoid
jitter; bound with `-t`); AI flair via `generateVideoAsync` (text prompts echoing the
real scenes); normalize AI clips to 30fps; assemble with one `filter_complex` `xfade`
chain (cumulative offset = sum(durations)-n*T) + timeline `drawtext` callouts +
`generateMusic` bed (atrim + afade). Fonts via `fc-match` (DejaVu); `find /nix/store`
for fonts times out — use `fc-match`. `bc` is not installed — compute frame counts in
shell arithmetic, not `bc`.
