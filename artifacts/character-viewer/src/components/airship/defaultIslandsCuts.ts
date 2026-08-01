/**
 * SSOT camera path for interdimensional_floating_islands hub.
 * Author: user cut board 2026-08-01 (share link).
 * Load order: ?cuts= URL → localStorage edits → this default.
 */

export interface DefaultCamShot {
  id: string;
  pos: [number, number, number];
  look: [number, number, number];
  label?: string;
  duration?: number;
}

export const DEFAULT_ISLANDS_CUTS_META = {
  version: 1 as const,
  scene: "interdimensional_floating_islands" as const,
  savedAt: "2026-08-01T05:34:32.805Z",
  author: "user-share-link",
};

/** 4-shot establish fly-through — mid-islands high angle */
export const DEFAULT_ISLANDS_CUTS: DefaultCamShot[] = [
  {
    id: "shot_ms9xrta5_3t8i",
    pos: [-5.31693255876223, 45.4039961851562, 17.103545555319258],
    look: [-0.6931729281436924, 44.862447652331284, 0.5030979136939036],
    label: "Shot 1",
    duration: 2.4,
  },
  {
    id: "shot_ms9xs4kh_rspi",
    pos: [-10.650586498264497, 52.60854270498183, -3.8731686361528697],
    look: [-0.7233948843196106, 44.857283883374464, 0.5247617210112391],
    label: "Shot 2",
    duration: 2.4,
  },
  {
    id: "shot_ms9xs8jf_myy2",
    pos: [-3.297124910551484, 49.753762077726606, -3.3122035636456864],
    look: [-0.7238491648816405, 44.85720626431337, 0.5250873599773783],
    label: "Shot 3",
    duration: 2.4,
  },
  {
    id: "shot_ms9xshou_ukak",
    pos: [5.674099791713809, 45.86837298507966, -1.34328366822968],
    look: [-0.8383204655083788, 44.59395173417568, -0.20880519853097],
    label: "Shot 4",
    duration: 2.4,
  },
];
