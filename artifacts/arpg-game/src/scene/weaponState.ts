// ── Weapon attach + grip-IK tuner store ──────────────────────────────────────
//
// Seating a weapon in a hand (attach offset/rotation/scale + support-hand grip
// point) is only verifiable on a real GPU, which the sandbox lacks. So instead of
// hard-coding magic numbers, we ship a live, persisted tuner: the catalog
// defaults are the starting pose, and the user nudges sliders until it looks
// right. Overrides persist in localStorage and feed the frame loop each frame.
//
// Plain external store (useSyncExternalStore) — no React in character-kit, and
// the frame loop reads the latest snapshot synchronously.

import {
  WEAPONS,
  WEAPONS_BY_ID,
  isFirearmKind,
  type WeaponDef,
} from "@workspace/character-kit";

export interface WeaponOverride {
  attachPos: [number, number, number];
  /** Euler degrees X,Y,Z. */
  attachRotDeg: [number, number, number];
  attachScale: number;
  /** Local-space grip point the support hand pins to (two-handed only). */
  foregrip: [number, number, number];
}

export interface WeaponTunerState {
  /** Master toggle — when off, no weapon is attached. */
  enabled: boolean;
  /** Active weapon id, or null for none. */
  weaponId: string | null;
  /** Two-hand grip IK toggle (support hand → foregrip). */
  gripIk: boolean;
  /** Per-weapon tuned overrides, keyed by weapon id. */
  overrides: Record<string, WeaponOverride>;
}

// v3: weapon attach now compensates for the rig's hand-bone world scale (weapons
// previously rendered at ~13% size and looked absent). Any attachScale the user
// tuned pre-fix to fight that would now over-scale, so drop stale v2 overrides.
// v2: weapon catalog was rebuilt (new ids + distinct meshes) — drop stale v1
// overrides that were tuned for the old placeholder meshes.
const STORAGE_KEY = "arpg-weapon-tuner:v3";

function defaultsFor(def: WeaponDef): WeaponOverride {
  return {
    attachPos: [...def.attachPos],
    attachRotDeg: [...def.attachRotDeg],
    attachScale: def.attachScale,
    foregrip: [...def.foregrip],
  };
}

function initialState(): WeaponTunerState {
  const overrides: Record<string, WeaponOverride> = {};
  for (const def of WEAPONS) overrides[def.id] = defaultsFor(def);
  // Open the lab equipped with the first FIREARM (so you can aim/shoot
  // immediately) rather than whatever sits at index 0 (the grenade), while the
  // selector still lists weapons in catalog order.
  const firstFirearm = WEAPONS.find((d) => isFirearmKind(d.kind)) ?? WEAPONS[0];
  const base: WeaponTunerState = {
    enabled: true,
    weaponId: firstFirearm?.id ?? null,
    gripIk: true,
    overrides,
  };
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<WeaponTunerState>;
    return {
      enabled: saved.enabled ?? base.enabled,
      weaponId:
        saved.weaponId && WEAPONS_BY_ID[saved.weaponId]
          ? saved.weaponId
          : base.weaponId,
      gripIk: saved.gripIk ?? base.gripIk,
      // Merge per-weapon overrides over catalog defaults so newly added weapons
      // still get a sane starting pose.
      overrides: Object.fromEntries(
        WEAPONS.map((d) => [
          d.id,
          { ...defaultsFor(d), ...(saved.overrides?.[d.id] ?? {}) },
        ]),
      ),
    };
  } catch {
    return base;
  }
}

let state: WeaponTunerState = initialState();
const listeners = new Set<() => void>();

function emit(): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full / unavailable — keep running with in-memory state */
    }
  }
  for (const l of listeners) l();
}

export function getWeaponState(): WeaponTunerState {
  return state;
}

export function subscribeWeaponState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setEnabled(enabled: boolean): void {
  state = { ...state, enabled };
  emit();
}

export function setWeaponId(weaponId: string | null): void {
  state = { ...state, weaponId };
  emit();
}

export function setGripIk(gripIk: boolean): void {
  state = { ...state, gripIk };
  emit();
}

export function patchOverride(id: string, patch: Partial<WeaponOverride>): void {
  const cur = state.overrides[id] ?? defaultsFor(WEAPONS_BY_ID[id]!);
  state = {
    ...state,
    overrides: { ...state.overrides, [id]: { ...cur, ...patch } },
  };
  emit();
}

export function resetOverride(id: string): void {
  const def = WEAPONS_BY_ID[id];
  if (!def) return;
  state = {
    ...state,
    overrides: { ...state.overrides, [id]: defaultsFor(def) },
  };
  emit();
}
