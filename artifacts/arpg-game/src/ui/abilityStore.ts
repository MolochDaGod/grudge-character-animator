// Combat ability bar (keys 1–5) — cooldowns + edge-triggered queues into inputState.

import { input } from "../controller/inputState";

export type AbilityId = "dodge" | "melee" | "grenade" | "reload" | "focus";

export interface AbilityDef {
  id: AbilityId;
  label: string;
  key: string;
  cooldown: number;
  color: string;
}

export const ABILITIES: AbilityDef[] = [
  { id: "dodge", label: "Dodge", key: "1", cooldown: 1.1, color: "#38bdf8" },
  { id: "melee", label: "Melee", key: "2", cooldown: 0.55, color: "#f97316" },
  { id: "grenade", label: "Grenade", key: "3", cooldown: 2.4, color: "#a3e635" },
  { id: "reload", label: "Reload", key: "4", cooldown: 0.35, color: "#c4b5fd" },
  { id: "focus", label: "Focus", key: "5", cooldown: 6, color: "#ffd066" },
];

const cooldownLeft: Record<AbilityId, number> = {
  dodge: 0,
  melee: 0,
  grenade: 0,
  reload: 0,
  focus: 0,
};

let focusUntil = 0;
let version = 0;
const listeners = new Set<() => void>();

function emit(): void {
  version++;
  for (const l of listeners) l();
}

export function getAbilityVersion(): number {
  return version;
}

export function subscribeAbilities(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCooldownLeft(id: AbilityId): number {
  return cooldownLeft[id];
}

export function isFocusActive(): boolean {
  return performance.now() < focusUntil;
}

export function tickAbilities(dt: number): void {
  let changed = false;
  for (const a of ABILITIES) {
    const prev = cooldownLeft[a.id];
    cooldownLeft[a.id] = Math.max(0, prev - dt);
    if (prev !== cooldownLeft[a.id]) changed = true;
  }
  if (changed || isFocusActive()) emit();
}

function startCooldown(id: AbilityId): void {
  const def = ABILITIES.find((a) => a.id === id);
  if (def) cooldownLeft[id] = def.cooldown;
  emit();
}

/** Fire an ability if off cooldown. Returns whether it was accepted. */
export function triggerAbility(id: AbilityId): boolean {
  if (cooldownLeft[id] > 0) return false;

  switch (id) {
    case "dodge": {
      const side =
        input.right > 0.25 ? "right" : input.right < -0.25 ? "left" : "right";
      input.abilityDodgeQueued = true;
      input.abilityDodgeDir = side;
      startCooldown(id);
      return true;
    }
    case "melee":
      input.abilityMeleeQueued = true;
      startCooldown(id);
      return true;
    case "grenade":
      input.abilityGrenadeQueued = true;
      startCooldown(id);
      return true;
    case "reload":
      input.abilityReloadQueued = true;
      startCooldown(id);
      return true;
    case "focus":
      focusUntil = performance.now() + 2500;
      input.abilityFocusQueued = true;
      startCooldown(id);
      return true;
    default:
      return false;
  }
}

export function abilityFromKey(key: string): AbilityId | null {
  const hit = ABILITIES.find((a) => a.key === key);
  return hit?.id ?? null;
}