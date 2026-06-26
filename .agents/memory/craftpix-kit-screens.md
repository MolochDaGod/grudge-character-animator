---
name: CraftPix kit-skinned UI in grudge-game
description: Gotchas building nine-slice kit UI under a non-root base path + a Vite JSX parser limitation.
---

# Kit-skinned MMO UI screens (grudge-game)

## Non-root base path → inline border-image, not CSS url()
grudge-game is served from `/game/` (Vite `BASE_PATH`), not root. CSS `border-image: url("/assets/...")`
or `url("./...")` resolves wrong under the proxy. **Apply nine-slice frames via inline React style**
using `` `${import.meta.env.BASE_URL}assets/ui/...` `` so the base path is always correct.
**Why:** character-viewer (root `/`) could use root-relative CSS url; grudge-game cannot.
**How to apply:** any kit texture reference in grudge-game must go through the `tex()`/`UI_BASE` helper
in `src/components/kit`, never a CSS url().

## Vite babel JSX parser rejects explicit generic type args on JSX
`<KitTabs<typeof tab> .../>` typechecks fine in `tsc` but throws "Unexpected token" from
`@vitejs/plugin-react-babel` at dev/build time (it parses the `<` as JSX).
**Fix:** drop the explicit generic and cast in the handler instead, e.g.
`onChange={(id) => setTab(id as typeof tab)}`.
**Why:** cost a round of red-screen 500s before being caught — typecheck passing is NOT enough,
must also load the page.
**How to apply:** never write `<Component<T> />` in `.tsx` here; cast at the call site.

## Globe (hp/mana orb) layering
ActionBar_Globe_Background.png (324x308) is the orb socket and must sit BEHIND the liquid
Fill_Red/Blue.png (292x292), with the fill clipped to a circle and grown from the bottom by
percentage. Drawing the background on top hides the fill (renders as a flat dark circle).
