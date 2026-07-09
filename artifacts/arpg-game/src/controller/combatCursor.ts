/** Crosshair combat cursor vs unlocked OS mouse (` toggles). */

let combatHudActive = false;
let mouseUnlocked = false;
let radialMenuOpen = false;

const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function applyDom(): void {
  const hideOsCursor = combatHudActive && !mouseUnlocked && !radialMenuOpen;
  document.documentElement.classList.toggle("arpg-hide-cursor", hideOsCursor);
  document.documentElement.classList.toggle("arpg-mouse-unlocked", mouseUnlocked || radialMenuOpen);
  document.documentElement.classList.toggle("arpg-radial-active", radialMenuOpen);
}

export function subscribeCombatCursor(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Combat HUD is shown — crosshair mode allowed when mouse is locked. */
export function setCombatHudActive(active: boolean): void {
  combatHudActive = active;
  applyDom();
  emit();
}

/** True when the OS cursor is shown and the reticle is hidden. */
export function isMouseUnlocked(): boolean {
  return mouseUnlocked;
}

/** True when reticle is active (combat HUD on + mouse locked). */
export function isCrosshairActive(): boolean {
  return combatHudActive && !mouseUnlocked && !radialMenuOpen;
}

/** ` — toggle between OS mouse and crosshair aim. */
export function toggleMouseUnlock(): void {
  mouseUnlocked = !mouseUnlocked;
  if (mouseUnlocked && document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  applyDom();
  emit();
}

/** Radial menu open — show OS cursor, release pointer lock, keep crosshair off. */
export function setRadialMenuActive(active: boolean): void {
  radialMenuOpen = active;
  if (active && document.pointerLockElement) {
    document.exitPointerLock?.();
  }
  applyDom();
  emit();
}

export function forceClearCombatCursor(): void {
  combatHudActive = false;
  mouseUnlocked = false;
  radialMenuOpen = false;
  applyDom();
  emit();
}