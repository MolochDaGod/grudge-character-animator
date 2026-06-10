# Weapon Skills — live feed browser

A tiered, category-based browser of the live `master-weapons.json` feed for the
GRUDGE `/game/panel`, replacing the old flat Tier-1-only list.

## What it does

- Browse by **category → weapon line → full tier ladder**.
- Each weapon line shows all 8 tiers (T1 Common → T8 Legendary), colored by the
  feed's own tier colors, with each tier's scaling stats.
- The authored skill loadout (signature, abilities, passives) renders with each
  weapon's **real icon** from the feed — no hardcoded sword icon.
- Has proper loading and offline/error states.

## How it's built

| Concern | Where |
| --- | --- |
| Grouping helper (category → base line → tiers asc) | `masterWeaponLinesByCategory(doc, order)` in `artifacts/grudge-game/src/lib/grudge-api/hooks.ts` |
| Exported types | `MasterWeaponLine`, `MasterWeaponLineGroup` (via `grudge-api/index.ts`) |
| UI | `artifacts/grudge-game/src/components/panel/WeaponSkillsFeed.tsx` |

## Key feed facts

- Within a single weapon line, the **skills and icon are identical across all 8
  tiers** — only `stats` scale. So skills are parsed once from tier 1, and the
  tier ladder is used purely to show stat progression.
- Do **not** reuse `masterWeaponsByCategory` for this view: it filters to Tier-1
  only and the SpellBook screen depends on that behavior. This view uses the new
  `masterWeaponLinesByCategory` instead.
- Icons use the per-weapon `iconUrl` from the feed, with a lucide fallback only
  when an icon is missing.
