// Bridge between the Main Panel loadout (class / harvest) and the 3D world's
// gear preset. The panel edits a `LoadoutSelection`; the world renders a
// `PresetId` from @workspace/character-kit. These two map 1:1 so a loadout
// chosen in the panel loads onto the live character in /world and vice-versa.
//
//   class mage    <-> preset mage
//   class warrior <-> preset warrior
//   class ranger  <-> preset ranger
//   class worge   <-> preset knight   (shapeshifter wears the heavy plate set)
//   harvest       <-> preset unarmed  (gathering set, no weapon)

import type { PresetId } from "@workspace/character-kit";
import { BARE_HAND_TOOL } from "@workspace/game-content";
import type { LoadoutSelection } from "@/state/panelStore";

const CLASS_TO_PRESET: Record<string, PresetId> = {
  mage: "mage",
  warrior: "warrior",
  ranger: "ranger",
  worge: "knight",
};

const PRESET_TO_CLASS: Record<Exclude<PresetId, "unarmed">, string> = {
  mage: "mage",
  warrior: "warrior",
  ranger: "ranger",
  knight: "worge",
};

/** Which 3D gear preset a panel loadout renders as in the world. */
export function presetForLoadout(sel: LoadoutSelection): PresetId {
  if (sel.kind === "harvest") return "unarmed";
  return CLASS_TO_PRESET[sel.classId] ?? "warrior";
}

/** The panel loadout a 3D gear preset corresponds to (round-trips with above). */
export function loadoutForPreset(preset: PresetId): LoadoutSelection {
  if (preset === "unarmed") return { kind: "harvest", toolId: BARE_HAND_TOOL.id };
  return { kind: "class", classId: PRESET_TO_CLASS[preset] };
}

// The four playable classes are mage / warrior / ranger / worge. The gear
// presets are named for their armour set (the worge wears the "knight" plate
// set, per-race flavoured "Warchief"/"Death Knight"), so selectors that pick a
// CLASS must label by class — not by the preset's gear label.
const PRESET_CLASS_LABEL: Record<PresetId, string> = {
  mage: "Mage",
  warrior: "Warrior",
  ranger: "Ranger",
  knight: "Worge",
  unarmed: "Unarmed",
};

/** Class display name for a gear preset (worge, not "Knight"; unarmed = Unarmed). */
export function classLabelForPreset(preset: PresetId): string {
  return PRESET_CLASS_LABEL[preset];
}
