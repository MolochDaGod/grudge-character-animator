// Camera mode definitions, separated from the mutable worldStore so both the
// camera rig and the HUD toggle can import the typed config without pulling in
// frame-loop state.

export type CameraMode = "action" | "mmo" | "rts";

export interface CamModeConfig {
  label: string;
  /** base orbit distance from the player (XZ radius), action/mmo. */
  dist: number;
  minDist: number;
  maxDist: number;
  /** base camera height above the player. */
  height: number;
  minHeight: number;
  maxHeight: number;
  /** fixed small XZ radius used in rts (near-overhead) instead of dist. */
  horiz: number;
  /** how high above the player's feet the camera aims. */
  lookHeight: number;
}

export const CAM_MODES: Record<CameraMode, CamModeConfig> = {
  action: {
    label: "Action",
    dist: 4.5,
    minDist: 2.5,
    maxDist: 9,
    height: 2.4,
    minHeight: 1.2,
    maxHeight: 6,
    horiz: 4.5,
    lookHeight: 1.2,
  },
  mmo: {
    label: "MMO",
    dist: 8.5,
    minDist: 4,
    maxDist: 16,
    height: 5,
    minHeight: 2,
    maxHeight: 12,
    horiz: 8.5,
    lookHeight: 1,
  },
  rts: {
    label: "RTS",
    dist: 16,
    minDist: 8,
    maxDist: 28,
    height: 16,
    minHeight: 8,
    maxHeight: 28,
    horiz: 1.5,
    lookHeight: 0,
  },
};

export const CAMERA_MODE_LIST: CameraMode[] = ["action", "mmo", "rts"];
