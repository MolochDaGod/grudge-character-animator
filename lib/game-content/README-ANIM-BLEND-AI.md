# Animation · Blend · Spar AI (game-content)

Data SSOT consumed by Character Studio, `/world`, and Spar opponents.

| File | Purpose |
|------|---------|
| `studioAnimBank.ts` | Role → baked clip (all eras) |
| `animBlendGraph.ts` | 1D/2D blend spaces, crossfades, masks, state machine |
| `sparAi.ts` | AI profiles + utility tick → blend intents |
| `eraCharacterRoster.ts` | Cross-era character ids for Spar |

Runtime: `@workspace/character-kit` `BlendLayer` + `AnimationDirector`.

Studio docs: `artifacts/character-viewer/docs/ANIMATION_BLEND_AI.md`.
