# ARPG Game (shooter lab)

Third-person lab on `@workspace/character-kit` — Toon RTS play kits (6 races × 4 classes), Heavy / Racalvin / guns, baked spells, obstacle course, Danger Room, HYDRA HUD.

**Toon RTS:** Loadout → Toon RTS → pick race → class (mage / warrior / ranger / worge). Kits are `asset-packs/toon-rts-characters/glb/characters/{human,barbarian,elf,dwarf,orc,undead}.glb`. Mage 1–4 = Frost / Storm / Ember / Nova (baked magic casts + travel bolt). LMB on mage = Frost.

| | |
|--|--|
| **Live** | [arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/) |
| **Package** | `@workspace/arpg-game` |
| **Path** | `artifacts/arpg-game` |
| **Vercel team** | `grudgenexus` |

## Quick start

```bash
# from monorepo root
pnpm install
pnpm --filter @workspace/arpg-game run copy-assets   # stage weapons / heavy / danger packs
pnpm --filter @workspace/arpg-game run dev
```

```bash
pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run test:course    # headless: 129 checks
# Match Vercel (root base + same-origin assets):
BASE_PATH=/ VITE_ASSET_BASE= pnpm --filter @workspace/arpg-game run build
```

## Game flow (canonical)

```
LabPage
  ├─ LabScene → HeavyRig (character load, loco, equip, shoot, course)
  └─ HudShell
       ├─ combat / harvest / build mode strip (game-content GAMEPLAY_MODES)
       ├─ WeaponBar / GunWheel → equipWeapon(id) → weaponState
       ├─ Inventory / Shop (local bag + gold; optional ObjectStore icons)
       └─ HYDRA combat chrome, ability bar, danger-room panel
```

### Equip → pose (must not spin)

1. `equipWeapon(weaponId)` (`inventoryStore`) → `setWeaponId` + enable  
2. `HeavyRig` weapon load effect → `loadWeaponMesh` → parent to **right hand**  
3. Each frame: `ArpgAnimDirector.update(dt)` (**includes `mixer.update`**)  
4. Foot IK → `applyWeaponPose` (absolute attach + left grip IK only)

### Data stores (no app DB)

| Store | Key / source | Role |
|-------|----------------|------|
| Weapon tuner | `localStorage` `arpg-weapon-tuner:v7` | Attach/camera; attach **reseeded** from catalog |
| Inventory | `arpg-inventory:v1` | Bag, gold, equipped primary |
| Character | `arpg-character:v1` | Selected character id |
| Item icons (optional) | `objectstore.grudge-studio.com/master-items.json` | Danger Room / shop art — **not** combat truth |

Combat weapons, mags, and seating are **client catalog** (`character-kit` `WEAPONS`), not server DB.

## Weapon + anim architecture

| Piece | Role |
|-------|------|
| `HeavyRig.tsx` | Controller, equip, foot IK, post-mixer seating + grip + barrel aim |
| `arpgAnimDirector.ts` | Loco + overlay; **owns `mixer.update(dt)`** |
| `dirLocoBlend.ts` | 8-way bands; `setLocoScale` under overlays |
| `weaponState.ts` | Tuner — `arpg-weapon-tuner:v7` |
| `lib/character-kit/weapons.ts` | Catalog meshes + attach defaults |
| `lib/character-kit/weaponGrip.ts` | Support IK weights; **`handRollRightDeg` always 0** |

### Invariants (do not regress)

1. Guns parent to the **right hand** — never per-frame right wrist roll.  
2. `ArpgAnimDirector.update` **must** call `mixer.update`.  
3. Frame order: director → foot IK → `applyWeaponPose`.  
4. Attach is absolute each frame + hand world-scale compensation.  
5. Bump tuner `vN` when catalog attach/mesh pivots change.

### Gun spin fix (`cb961b4` + deploy hardens)

Causes: missing mixer tick; right-hand roll; pose-before-mixer; later: merge corruption broke **production build**.

Ship gate now:

- CSS: `.arpg-scope-ring` closed brace (`hud.css`)  
- Character load: pure `async/await` (no broken `.then` splice)  
- `WeaponBar` uses catalog firearms (not missing `WHEEL_WEAPONS`)  
- Racalvin helpers exported from `character-kit`  
- Corrupted `game-content` merge duplicates restored from `main` for build  

## Deploy (Vercel)

`vercel.json`:

- `BASE_PATH=/` · `VITE_ASSET_BASE=`  
- `buildCommand`: `pnpm --filter @workspace/arpg-game build`  
- `outputDirectory`: `dist/public`  
- Rewrites: `/assets/*` + `/anims/*` → `assets.grudge-studio.com`; SPA fallback  

**Bundled same-origin** (via `setSameOriginPrefixes` in `main.tsx`): weapons, heavy mesh + stance anims, course, danger packs. Remaining assets can proxy to R2.

```bash
git push github feat/gameplay-modes-weapon-pose
# Vercel project arpg-game (grudgenexus) builds this monorepo path
```

### Verify before ship (2026-07-09)

| Check | Result |
|-------|--------|
| `typecheck` | Pass |
| `test:course` | Pass — **129/129** |
| `BASE_PATH=/` production build | Pass → `dist/public` |
| Live SPA | HTTP 200 |
| Live weapon-pack.fbx | HTTP 200 (bundled) |
| ObjectStore `master-items.json` | HTTP 200 |

GPU smoke after deploy: equip pistol/rifle/shotgun/bow — **no spin**; fire/reload; mode strip combat/harvest/build.

Monorepo: [DEPLOY.md](../../DEPLOY.md) · [README.md](../../README.md) · [updates/arpg-ship-ready.md](../../updates/arpg-ship-ready.md)
