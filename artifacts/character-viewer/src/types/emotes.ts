import { UPLOADED_ANIMS } from "./uploadedAnims";
import type { AnimationClip } from "./animations";

// Emote bindings for numpad / number-row 1-9. These intentionally reuse
// purely decorative uploaded clips that serve no locomotion/combat purpose,
// so functional animations are never repurposed as emotes.
const EMOTE_DEFS: { num: number; label: string; clipName: string }[] = [
  { num: 1, label: "Wave",        clipName: "Waving" },
  { num: 2, label: "Point",       clipName: "Pointing" },
  { num: 3, label: "Pray",        clipName: "Praying" },
  { num: 4, label: "Clap",        clipName: "Patting" },
  { num: 5, label: "Cards",       clipName: "Cards" },
  { num: 6, label: "Dance",       clipName: "Hip Hop Dancing" },
  { num: 7, label: "Breakdance",  clipName: "Bboy Hip Hop Move" },
  { num: 8, label: "Running Man", clipName: "Dancing Running Man" },
  { num: 9, label: "Taunt",       clipName: "Standing Taunt Battlecry" },
];

export interface ResolvedEmote {
  num: number;
  label: string;
  clip: AnimationClip;
}

export const EMOTES: ResolvedEmote[] = EMOTE_DEFS.map((d) => {
  const clip = UPLOADED_ANIMS.find((c) => c.name === d.clipName);
  if (!clip && import.meta.env.DEV) {
    console.warn(
      `[emotes] No uploaded animation named "${d.clipName}" for slot ${d.num} (${d.label}) — this emote slot will be hidden.`,
    );
  }
  return clip ? { num: d.num, label: d.label, clip } : null;
}).filter((e): e is ResolvedEmote => e !== null);

export const EMOTE_BY_NUM: Record<number, ResolvedEmote> = Object.fromEntries(
  EMOTES.map((e) => [e.num, e]),
);
