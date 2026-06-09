---
name: Shared interactive equipment loadout
description: One EquipmentLoadout component + one persisted gear store back BOTH /game/panel and /game/character — don't re-author per-page paper dolls.
---

# Shared interactive equipment loadout (grudge-game)

`/game/panel` (Panel.tsx equipment tab) and `/game/character` (CharacterWindow.tsx)
render the SAME `<EquipmentLoadout/>` component, backed by ONE persisted `gear`
(GearState: equipped + bag) in `panelStore`. All interactions (LMB equip/unequip +
swap, HTML5 drag bag↔slot, RMB context menu Equip/Unequip·Inspect·Drop, Inspect card,
Open Skill Tree) live in that one component; pure ops live in `src/lib/inventory.ts`.

**Why:** the two pages historically had two different static paper-dolls (Panel used an
entity/Grudge-Studio-resolved `EquipCell`; CharacterWindow used a `SAMPLE_LOADOUT`
`SlotCell`). Making them interactive once and sharing avoids drift and double-maintenance.

**How to apply:**
- Add new slot behavior / item actions in `EquipmentLoadout.tsx` + `inventory.ts`, NOT
  per page. Both pages pick it up automatically.
- Drag must be wired in BOTH directions: each Slot is a bag→slot drop target AND a
  drag source; the Bag container is the slot→bag drop target. Adding one direction only
  is a silent half-feature (a real review catch).
- `panelStore` persist: `gear` was added WITHOUT a version bump — Zustand persist
  shallow-merges, so older saved state simply falls back to the `STARTER_GEAR`
  initializer. Only bump `version` + add a migrate if you change GearState's shape.
- `equipmentSlots.ts` CANONICAL_SLOTS still carry an `emoji` string field; it is data
  only and must NEVER be rendered (UI uses lucide `SLOT_ICON` / CDN art per the
  no-emoji rule).
