// Combat ability bar (keys 1–5) — cooldowns + edge-triggered queues into inputState.

import { input } from "../controller/inputState";

export type AbilityId =
  | "dodge"
  | "melee"
  | "grenade"
  | "reload"
  | "focus"
  | "frost"
  | "storm"
  | "ember"
  | "nova";

export interface AbilityDef {
  id: AbilityId;
  label: string;
  key: string;
  cooldown: number;
  color: string;
}

export const SHOOTER_ABILITIES: AbilityDef[] = [
  { id: "dodge", label: "Dodge", key: "1", cooldown: 1.1, color: "#38bdf8" },
  { id: "melee", label: "Melee", key: "2", cooldown: 0.55, color: "#f97316" },
  { id: "grenade", label: "Grenade", key: "3", cooldown: 2.4, color: "#a3e635" },
  { id: "reload", label: "Reload", key: "4", cooldown: 0.35, color: "#c4b5fd" },
  { id: "focus", label: "Focus", key: "5", cooldown: 6, color: "#ffd066" },
];

export const TOON_SPELL_ABILITIES: AbilityDef[] = [
  { id: "frost", label: "Frost", key: "1", cooldown: 0.7, color: "#7dd3fc" },
  { id: "storm", label: "Storm", key: "2", cooldown: 0.7, color: "#93c5fd" },
  { id: "ember", label: "Ember", key: "3", cooldown: 0.85, color: "#fb923c" },
  { id: "nova", label: "Nova", key: "4", cooldown: 1.2, color: "#fde68a" },
  { id: "melee", label: "Strike", key: "5", cooldown: 0.55, color: "#f97316" },
];

export const ABILITIES = SHOOTER_ABILITIES;

const cooldownLeft: Record<AbilityId, number> = {
  dodge: 0,
  melee: 0,
  grenade: 0,
  reload: 0,
  focus: 0,
  frost: 0,
  storm: 0,
  ember: 0,
  nova: 0,
};

let profile: "shooter" | "toon" = "shooter";

export function setAbilityProfile(next: "shooter" | "toon"): void {
  if (profile === next) return;
  profile = next;
  emit();
}

export function getAbilityProfile(): "shooter" | "toon" {
  return profile;
}

export function activeAbilities(): AbilityDef[] {
  return profile === "toon" ? TOON_SPELL_ABILITIES : SHOOTER_ABILITIES;
}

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
  for (const a of [...SHOOTER_ABILITIES, ...TOON_SPELL_ABILITIES]) {
    const prev = cooldownLeft[a.id];
    cooldownLeft[a.id] = Math.max(0, prev - dt);
    if (prev !== cooldownLeft[a.id]) changed = true;
  }
  if (changed || isFocusActive()) emit();
}

function startCooldown(id: AbilityId): void {
  const def =
    TOON_SPELL_ABILITIES.find((a) => a.id === id) ||
    SHOOTER_ABILITIES.find((a) => a.id === id);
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
    case "frost":
    case "storm":
    case "ember":
    case "nova":
      input.abilitySpellQueued = id;
      startCooldown(id);
      return true;
    default:
      return false;
  }
}

export function abilityFromKey(key: string): AbilityId | null {
  const hit = activeAbilities().find((a) => a.key === key);
  return hit?.id ?? null;
}