---
name: Wallet-extension runtime-error guard
description: Why "Cannot redefine property: ethereum" shows up as a fake crash and how it's suppressed.
---

# "Cannot redefine property: ethereum" = browser wallet extension, NOT app code

Replit's dev error overlay catches ANY unhandled window error and surfaces it as a
"runtime error / crash". A crypto-wallet browser extension (`evmAsk.js`, served from
`chrome-extension://…`) injects `window.ethereum`; when two wallet extensions are
installed they fight over `Object.defineProperty(window, "ethereum")` and the loser
throws `Cannot redefine property: ethereum`.

**Tell-tale that it is environmental, not a bug:** the identical error fires in EVERY
Vite artifact (character-viewer, grudge-game, arpg-game) at the same millisecond, and
its whole stack is inside `chrome-extension://`. App code never appears in the trace.

**Mitigation (shipped):** each browser artifact's `index.html` has an early inline
`<script>` in `<head>` (before the Puter script in grudge-game) that registers
capture-phase `error` + `unhandledrejection` listeners and calls
`stopImmediatePropagation()` + `preventDefault()` when the message/source/stack
contains `chrome-extension://` / `moz-extension://` or matches the ethereum-redefine
message. This stops the false crash overlay without masking real app errors.

**Why:** users repeatedly reported "X artifact crashed" for this benign extension
error. The real remedy for the user is disabling one wallet extension / using
incognito, but the guard prevents the false alarm regardless.

**How to apply:** if a new browser artifact is added, copy the same guard into its
`index.html` head. Keep it vanilla JS (runs before the module bundle).
