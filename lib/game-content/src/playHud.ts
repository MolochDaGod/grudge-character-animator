/** Bottom play HUD modes — HYDRA layouts 1/3 combat, 4 harvest, RTS/build command. */
export type PlayHudMode = "combat" | "harvest" | "rts";

export const PLAY_HUD_MODE_ORDER: readonly PlayHudMode[] = ["combat", "harvest", "rts"] as const;

export const PLAY_HUD_MODE_LABELS: Record<PlayHudMode, string> = {
  combat: "Combat",
  harvest: "Harvest",
  rts: "Build / RTS",
};

export function cyclePlayHudMode(current: PlayHudMode): PlayHudMode {
  const i = PLAY_HUD_MODE_ORDER.indexOf(current);
  return PLAY_HUD_MODE_ORDER[(i + 1) % PLAY_HUD_MODE_ORDER.length] ?? "combat";
}

/** Viewer stance bar ↔ play HUD mode (build stance = RTS command UI). */
export type StudioStanceMode = "combat" | "harvest" | "build";

export function stanceToPlayHud(stance: StudioStanceMode): PlayHudMode {
  return stance === "build" ? "rts" : stance;
}

export function playHudToStance(mode: PlayHudMode): StudioStanceMode {
  return mode === "rts" ? "build" : mode;
}