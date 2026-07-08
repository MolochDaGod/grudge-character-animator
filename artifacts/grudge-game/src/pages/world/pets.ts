// ── Ranger beast companions ("Nimble Fingers" pets) ─────────────────────────
// The ranger's class signature, the equivalent of the worge grimoire / mage
// grimoire-wand / warrior dual-wield: a tamed beast that FOLLOWS the hero around
// the 3D world (it does NOT replace the humanoid — that is what the worge forms
// do; see forms.ts). Each pet is a self-contained GLB with its own baked idle /
// walk / run clips, played by name (matched via forms.ts `resolveClip`, which
// strips any "armature|" action prefix so theHunter-style exports resolve).
//
// Starts with three (wolf / gorilla / kangaroo); the catalog is intentionally
// open — drop another entry here (+ stage its GLB at assets/pets/<id>/<id>.glb
// and upload to R2) and it appears in the companion picker with no other wiring.
//
// Asset URLs are stored host-relative and resolved at load time against
// grudge-game's configured asset host (R2 default / same-origin dev), exactly
// like the worge forms — see `resolvePetModelUrl`.
import { resolveAssetUrl } from "@workspace/character-kit";

export type PetId = "wolf" | "gorilla" | "kangaroo";

/** Stable order for the picker + the persisted-unlock migration union. */
export const PET_IDS: PetId[] = ["wolf", "gorilla", "kangaroo"];

export interface PetConfig {
  id: PetId;
  /** Display name — matches the "Nimble Fingers" skill-tree node label. */
  label: string;
  /** lucide-react icon name shown on the companion picker button. */
  icon: string;
  /** Short flavour blurb for the picker tooltip. */
  blurb: string;
  /** Accent colour (hex) used by the picker highlight. */
  accent: string;
  /** Host-relative GLB path; resolve with `resolvePetModelUrl` at load time. */
  modelPath: string;
  /** Embedded GLB clip keys (matched by normalized suffix via resolveClip). */
  idleClip: string;
  walkClip: string;
  runClip: string;
  /**
   * Target longest-axis size in world units after fitting. Companions read a
   * touch smaller than the ~2.2u humanoid so they trot alongside, not loom over.
   */
  fit: number;
  /**
   * Native nose yaw of the GLB in degrees (+Z = 0, +X = 90). The follower wrapper
   * is yawed to the travel heading assuming a +Z nose, so this cancels the GLB's
   * own forward axis. Most rigs face +Z (0). Unverifiable headlessly (no GPU) —
   * tune here by eye if a pet faces the wrong way.
   */
  forwardDeg?: number;
}

const petPath = (id: PetId): string => `assets/pets/${id}/${id}.glb`;

/** Resolve a pet's GLB URL against grudge-game's configured asset host. */
export function resolvePetModelUrl(id: PetId): string {
  return resolveAssetUrl(PET_CATALOG[id].modelPath);
}

export const PET_CATALOG: Record<PetId, PetConfig> = {
  wolf: {
    id: "wolf",
    label: "Dire Wolf",
    icon: "Dog",
    blurb: "Swift arcane hound — keeps pace on the hunt.",
    accent: "#5fa8d3",
    modelPath: petPath("wolf"),
    // Gray.Wolf|idlepose / Gray.Wolf|walk fwd / Gray.Wolf|run fwd
    idleClip: "idlepose",
    walkClip: "walk fwd",
    runClip: "run fwd",
    fit: 1.35,
    forwardDeg: 0,
  },
  gorilla: {
    id: "gorilla",
    label: "Great Ape",
    icon: "PawPrint",
    blurb: "Hulking simian guardian — lumbers at your side.",
    accent: "#7d6b5d",
    modelPath: petPath("gorilla"),
    // Bigfoot_Mesh|BigFoot_Idle / Bigfoot_Walk_v4 / Bigfoot_Run_v6
    idleClip: "BigFoot_Idle",
    walkClip: "Bigfoot_Walk_v4",
    runClip: "Bigfoot_Run_v6",
    fit: 1.75,
    forwardDeg: 0,
  },
  kangaroo: {
    id: "kangaroo",
    label: "War Kangaroo",
    icon: "Rabbit",
    blurb: "Boxing marsupial — bounds along on powerful legs.",
    accent: "#c98a3a",
    modelPath: petPath("kangaroo"),
    // Armature.001|kangaroo_idle_01 / kangaroo_walk_fwd_01 / kangaroo_sprint_fwd_01
    idleClip: "kangaroo_idle_01",
    walkClip: "kangaroo_walk_fwd_01",
    runClip: "kangaroo_sprint_fwd_01",
    fit: 1.7,
    forwardDeg: 0,
  },
};
