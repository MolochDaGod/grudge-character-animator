/** How much of the character's face is exposed for texture / expression systems. */
export type HeadKind = "bare" | "partial" | "helm";

/** Torso coverage — helps pick inclusive default outfits in character creation. */
export type BodyCoverage = "bare" | "light" | "medium" | "heavy";

export type CustomizationSlot =
  | "head"
  | "body"
  | "arms"
  | "legs"
  | "shoulders"
  | "weapon"
  | "shield"
  | "extras";

export interface HeadProfile {
  meshId: string;
  label: string;
  kind: HeadKind;
  /** True when a future face-atlas / morph system should run on this head. */
  faceCapable: boolean;
}

export interface BodyProfile {
  meshId: string;
  label: string;
  coverage: BodyCoverage;
  /** True when skin-toned body mesh is largely visible (body_A / loincloth). */
  skinExposed: boolean;
}

/** Per-mesh manual overrides when label heuristics are wrong. Key: `${raceId}:${meshId}` */
export const HEAD_PROFILE_OVERRIDES: Record<
  string,
  Partial<Pick<HeadProfile, "kind" | "faceCapable">>
> = {
  // Horned / winged helms still show some face geometry in the pack art.
  "barbarians:BRB_head_B": { kind: "partial", faceCapable: true },
  "barbarians:BRB_head_G": { kind: "partial", faceCapable: true },
  "high-elves:ELF_Units_Head_F": { kind: "partial", faceCapable: true },
  "orcs:ORC_Units_Head_B": { kind: "partial", faceCapable: false },
};

const FULL_HELM =
  /\b(full helm|great helm|barbute|lich helm|dragon helm|war helm|plague helm|iron crown)\b/i;
const OPEN_FACE =
  /\b(open face|open helm|plate visor|nasal helm|death mask|war mask|plague mask|coif|circlet|leaf cap|hood|skull cap|bone cap|cap)\b/i;
const BARE = /^\s*(bare|skull)\s*$/i;
const CROWN = /\bcrown\b/i;

export function classifyHeadLabel(label: string): Pick<HeadProfile, "kind" | "faceCapable"> {
  const text = label.trim();
  if (BARE.test(text)) {
    return { kind: "bare", faceCapable: true };
  }
  if (FULL_HELM.test(text)) {
    return { kind: "helm", faceCapable: false };
  }
  if (OPEN_FACE.test(text)) {
    return { kind: "partial", faceCapable: true };
  }
  if (CROWN.test(text)) {
    return { kind: "partial", faceCapable: true };
  }
  if (/\bhelm\b/i.test(text)) {
    return { kind: "helm", faceCapable: false };
  }
  return { kind: "partial", faceCapable: true };
}

export function classifyBodyLabel(label: string): Pick<BodyProfile, "coverage" | "skinExposed"> {
  const text = label.toLowerCase();
  if (/bare|loincloth|hide$|bones$/.test(text)) {
    return { coverage: "bare", skinExposed: true };
  }
  if (/leather|cloth|robe|hide wrap|rotted/.test(text)) {
    return { coverage: "light", skinExposed: false };
  }
  if (/chain|bone armor|ribcage|plague plate|mid plate/.test(text)) {
    return { coverage: "medium", skinExposed: false };
  }
  return { coverage: "heavy", skinExposed: false };
}

export function meshSlotFromName(meshId: string): CustomizationSlot | null {
  const id = meshId.toLowerCase();
  if (/head/.test(id)) return "head";
  if (/body/.test(id)) return "body";
  if (/arms/.test(id)) return "arms";
  if (/legs/.test(id)) return "legs";
  if (/shoulderpad|shoulder/.test(id)) return "shoulders";
  if (/shield/.test(id)) return "shield";
  if (/xtra|quiver|bag/.test(id)) return "extras";
  if (/weapon|bow|spear|staff|sword|axe|hammer|dagger|mace|pick/.test(id)) return "weapon";
  return null;
}

export function applyHeadOverride(raceId: string, profile: HeadProfile): HeadProfile {
  const key = `${raceId}:${profile.meshId}`;
  const patch = HEAD_PROFILE_OVERRIDES[key];
  if (!patch) return profile;
  return { ...profile, ...patch };
}

export const HEAD_KIND_LABELS: Record<HeadKind, string> = {
  bare: "Bare face",
  partial: "Partial cover",
  helm: "Full helm",
};