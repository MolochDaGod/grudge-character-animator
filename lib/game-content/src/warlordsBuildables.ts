/**
 * Warlords MMO placeable prefabs for the viewer Build tab.
 * Present = CDN/kit exists. Missing = upload + SI convert.
 */
export type BuildableStatus = "present" | "missing";

export interface WarlordsBuildable {
  id: string;
  name: string;
  category: "camp" | "craft" | "home" | "defense" | "hero";
  status: BuildableStatus;
  /** Target longest axis (m) after convert. */
  siM: number;
  note: string;
  meshHint?: string;
}

export const WARLORDS_BUILDABLES: WarlordsBuildable[] = [
  { id: "workbench", name: "Workbench", category: "craft", status: "present", siM: 1.2, note: "RTS demo + harvest craft", meshHint: "kenney prototype cube" },
  { id: "camp-flag", name: "Camp flag", category: "camp", status: "missing", siM: 2.4, note: "Open camp claim" },
  { id: "starter-chest", name: "Starter chest", category: "camp", status: "missing", siM: 0.8, note: "Mine-Loader openable chest" },
  { id: "home-hut", name: "Home island hut", category: "home", status: "missing", siM: 4.0, note: "Inside/outside door" },
  { id: "forge-bench", name: "Forge bench", category: "craft", status: "missing", siM: 1.6, note: "WCS craft station" },
  { id: "enchant-bench", name: "Enchanting bench", category: "craft", status: "missing", siM: 1.4, note: "Claw form enchant" },
  { id: "farm-plot", name: "Farm plot", category: "home", status: "missing", siM: 2.0, note: "1 m Kenney tile" },
  { id: "palisade", name: "Palisade wall", category: "defense", status: "missing", siM: 2.0, note: "Kenney connect wall" },
  { id: "gate", name: "Camp gate", category: "defense", status: "missing", siM: 3.0, note: "Door enter" },
  { id: "tent", name: "Scout tent", category: "camp", status: "missing", siM: 2.5, note: "Ranger camp" },
];
