/**
 * Cape parachute — hold Space while airborne when cape is equipped.
 * Not a combat residual; Space here is glide only (owner ban: Alt+Space melee).
 */
export interface CapeParachuteState {
  airborne: boolean;
  holdingSpace: boolean;
  capeEquipped: boolean;
  /** Vertical velocity (m/s), negative = falling */
  vy: number;
  /** Horizontal glide boost while parachuting */
  glide: number;
}

export const CAPE_FALL_VY = -18;
export const CAPE_PARA_VY = -3.2;
export const CAPE_PARA_GLIDE = 4.5;

export function createCapeParachuteState(
  capeEquipped = false,
): CapeParachuteState {
  return {
    airborne: false,
    holdingSpace: false,
    capeEquipped,
    vy: 0,
    glide: 0,
  };
}

/** Integrate vertical motion for one frame. Returns new Y. */
export function stepCapeParachute(
  st: CapeParachuteState,
  y: number,
  groundY: number,
  dt: number,
): number {
  const onGround = y <= groundY + 0.08;
  if (onGround && st.vy <= 0) {
    st.airborne = false;
    st.vy = 0;
    st.glide = 0;
    return groundY;
  }
  st.airborne = true;
  const parachuting = st.capeEquipped && st.holdingSpace && st.vy <= 0;
  const targetVy = parachuting ? CAPE_PARA_VY : CAPE_FALL_VY;
  st.vy += (targetVy - st.vy) * Math.min(1, dt * 4);
  st.glide = parachuting ? CAPE_PARA_GLIDE : 0;
  let next = y + st.vy * dt;
  if (next < groundY) {
    next = groundY;
    st.vy = 0;
    st.airborne = false;
    st.glide = 0;
  }
  return next;
}

export function bindCapeParachuteKeys(
  st: CapeParachuteState,
  target: Window | Document = window,
): () => void {
  const down = (e: KeyboardEvent) => {
    if (e.code === "Space" && !e.repeat) {
      // Allow Space glide when airborne; do not block jump start elsewhere
      st.holdingSpace = true;
    }
  };
  const up = (e: KeyboardEvent) => {
    if (e.code === "Space") st.holdingSpace = false;
  };
  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  return () => {
    target.removeEventListener("keydown", down);
    target.removeEventListener("keyup", up);
  };
}
