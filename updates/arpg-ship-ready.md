# ARPG ship-ready: spin fix + deploy gate (2026-07-09)

**Branch:** `feat/gameplay-modes-weapon-pose`  
**Live:** https://arpg-game-grudgenexus.vercel.app/

## What shipped

### Gameplay / anim
- Mixer advances every frame in `ArpgAnimDirector` (stops equip spin).
- Right-hand grip roll forced to 0; support-hand IK only.
- Tuner `arpg-weapon-tuner:v7` reseeds attach from catalog.
- Character load boots into stance idle (async path cleaned).

### Deploy / build hardens
- Fixed `hud.css` missing `}` on `.arpg-scope-ring` (Tailwind/vite build fail).
- Fixed merge-broken `HeavyRig` character-load (`.then` spliced into `async`).
- `WeaponBar` uses `WEAPONS` firearms from catalog.
- Exported Racalvin clip helpers from `character-kit`.
- Restored merge-corrupted `game-content` files from `main` so Vite can compile
  `GAMEPLAY_MODES` for the mode strip.

### Data
- **No server combat DB** — weapons/mags are client catalog.
- Optional **ObjectStore** item feed for icons (`master-items.json`) — verified 200.
- Persistence: localStorage only (tuner / inventory / character).

## Verification

```text
typecheck          PASS
test:course        PASS 129/129
prod build         PASS (BASE_PATH=/ VITE_ASSET_BASE=)
live /             200
live weapon-pack   200
objectstore items  200
```

## Docs updated
- `artifacts/arpg-game/README.md` — flow, data, deploy, ship gate
- Root `README.md` — verify includes arpg build
- `DEPLOY.md` — ARPG Vercel section
- Agent memory: `arpg-weapon-mixer-grip.md` + pack/stance notes
- This file + prior `updates/arpg-weapon-spin-fix.md`
