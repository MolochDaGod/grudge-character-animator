/**
 * Combat camera / ADS view model for the HUD reticle.
 * Updated by CameraRig; UI reads via useSyncExternalStore.
 */

export interface CombatCamView {
  /** Player is aiming (RMB / left trigger). */
  aiming: boolean;
  /** Scoped optic active (long-range). */
  scoped: boolean;
  /** 0..1 aim-down-sights blend. */
  adsBlend: number;
  /** 0..1 scope overlay strength. */
  scopeBlend: number;
}

const view: CombatCamView = {
  aiming: false,
  scoped: false,
  adsBlend: 0,
  scopeBlend: 0,
};

const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

export function getCombatCamView(): CombatCamView {
  return view;
}

export function subscribeCombatCam(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Frame write from CameraRig / HeavyRig. */
export function setCombatCamView(partial: Partial<CombatCamView>): void {
  let changed = false;
  for (const k of Object.keys(partial) as (keyof CombatCamView)[]) {
    const v = partial[k];
    if (v !== undefined && view[k] !== v) {
      (view as Record<string, unknown>)[k] = v;
      changed = true;
    }
  }
  if (changed) emit();
}
