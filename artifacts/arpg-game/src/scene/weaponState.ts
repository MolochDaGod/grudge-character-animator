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

/**
 * Over-the-shoulder camera tuner. Like the weapon attach pose, the exact
 * shoulder ride / pull-in only reads right on a real GPU, so the values are
 * live-tunable and persisted. `hip*` apply while not aiming, `ads*` while aiming
 * down sights. `distanceScale` multiplies the wheel/stick distance when aiming.
 */
export interface CameraTuner {
  /** Over-shoulder lateral offset (world units) while hip-carrying. */
  hipShoulder: number;
  /** Look-target height offset while hip-carrying. */
  hipHeight: number;
  /** Over-shoulder lateral offset while aiming down sights. */
  adsShoulder: number;
  /** Look-target height offset while aiming down sights. */
  adsHeight: number;
  /** Distance multiplier applied to the orbit distance while aiming (pull-in). */
  adsDistanceScale: number;
  /** Minimum camera distance while aiming (keeps the lens off the head). */
  adsMinDistance: number;
}

export interface WeaponTunerState {
  /** Master toggle — when off, no weapon is attached. */
  enabled: boolean;
  /** Active weapon id, or null for none. */
  weaponId: string | null;
  /** Two-hand grip IK toggle (support hand → foregrip). */
  gripIk: boolean;
  /** Pause/edit mode: sim freezes, character holds the stance aim pose, and the
   * weapon-transform + camera sliders are live. Runtime-only (never persisted). */
  editMode: boolean;
  /** Per-weapon tuned overrides, keyed by weapon id. */
  overrides: Record<string, WeaponOverride>;
  /** Live over-the-shoulder camera tuning (persisted). */
  camera: CameraTuner;
}

export const DEFAULT_CAMERA: CameraTuner = {
  hipShoulder: 0,
  hipHeight: 0,
  adsShoulder: 0.55,
  adsHeight: 0.1,
  adsDistanceScale: 0.6,
  adsMinDistance: 2.4,
};

// v6: force fresh attachPos/attachRotDeg/foregrip from catalog — stale v5 overrides
// (often [0,90,0] or 180°-flipped tunings) left guns upside-down on the live site.
// v5: attachRotDeg defaults were corrected by the headless verify-weapon-seating
// pass (barrels now point down range). A v4 attach rotation tuned to fight the old
// broken [0,90,0] would re-break the new defaults, so drop stale v4 overrides.
// v4: shotgun mesh swapped FBX node → 12-gauge GLB and a new Bow GLB weapon was
// added — both have different geometry/pivots, so a v3 attach pose would mis-seat
// the new meshes. Drop stale v3 overrides for a clean catalog-default start.
// v3: weapon attach now compensates for the rig's hand-bone world scale (weapons
// previously rendered at ~13% size and looked absent). Any attachScale the user
// tuned pre-fix to fight that would now over-scale, so drop stale v2 overrides.
// v2: weapon catalog was rebuilt (new ids + distinct meshes) — drop stale v1
// overrides that were tuned for the old placeholder meshes.
const STORAGE_KEY = "arpg-weapon-tuner:v6";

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
    editMode: false,
    overrides,
    camera: { ...DEFAULT_CAMERA },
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
      // Edit mode is runtime-only: always boot out of it (never restore a saved
      // paused session).
      editMode: false,
      // v6+: always take attach pose from catalog (GPU-verified). Persisted
      // attachRotDeg from older builds commonly leaves guns upside-down.
      overrides: Object.fromEntries(WEAPONS.map((d) => [d.id, defaultsFor(d)])),
      // Merge saved camera over defaults so newly added knobs get sane values.
      camera: { ...DEFAULT_CAMERA, ...(saved.camera ?? {}) },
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
      // editMode is runtime-only — never persist it (a reload always resumes play).
      const { editMode: _editMode, ...persisted } = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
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

export function setEditMode(editMode: boolean): void {
  state = { ...state, editMode };
  emit();
}

export function toggleEditMode(): void {
  state = { ...state, editMode: !state.editMode };
  emit();
}

export function patchCamera(patch: Partial<CameraTuner>): void {
  state = { ...state, camera: { ...state.camera, ...patch } };
  emit();
}

export function resetCamera(): void {
  state = { ...state, camera: { ...DEFAULT_CAMERA } };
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
