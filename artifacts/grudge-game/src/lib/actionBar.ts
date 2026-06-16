import { useMemo } from "react";
import { type CameraMode } from "@workspace/game-content";
import { useBindingsStore, type KeyOverrides } from "@/state/bindingsStore";
import { effectiveKey, keyLabel } from "@/lib/hotkeys";

/* ============================================================================
 * Action-bar binding source — the ONE keybind contract for every surface.
 *
 * The canonical action bar is game-content's six skill actions
 * (`skill_1..skill_6`). The Panel (/game/panel), Game HUD (/game/hud), and the
 * 3D World (/world) all bind these same ids through the shared `bindingsStore`
 * (overrides) layered over game-content `DEFAULT_BINDINGS`. So a rebind made in
 * the Controller — or the HUD options — is THE rebind everywhere, with no
 * duplicate/shadow key maps to drift out of sync. Slots inherit the active
 * camera mode's defaults (Digit1..6 in action/mmo; Q/W/E… in rts).
 * ========================================================================== */

export const SKILL_SLOT_COUNT = 6;

export const SKILL_SLOT_IDS = [
  "skill_1",
  "skill_2",
  "skill_3",
  "skill_4",
  "skill_5",
  "skill_6",
] as const;

/** The game-content action id for a 0-based action-bar slot index. */
export function skillSlotId(index: number): string {
  return SKILL_SLOT_IDS[index] ?? `skill_${index + 1}`;
}

/** Effective KeyboardEvent.code for each skill slot in a mode (override > default). */
export function skillCodesFor(
  overrides: KeyOverrides | undefined,
  mode: CameraMode,
): (string | null)[] {
  return SKILL_SLOT_IDS.map((id) => effectiveKey(overrides, mode, id));
}

/** Non-reactive `code -> slot index` map for live keydown handling. */
export function buildSkillCodeMap(
  overrides: KeyOverrides | undefined,
  mode: CameraMode,
): Map<string, number> {
  const map = new Map<string, number>();
  SKILL_SLOT_IDS.forEach((id, i) => {
    const code = effectiveKey(overrides, mode, id);
    if (code) map.set(code, i);
  });
  return map;
}

/** React: effective codes for the six skill slots (re-renders on rebinds). */
export function useSkillCodes(mode: CameraMode): (string | null)[] {
  const modeOverrides = useBindingsStore((s) => s.overrides[mode]);
  return useMemo(
    () => SKILL_SLOT_IDS.map((id) => effectiveKey(modeOverrides, mode, id)),
    [modeOverrides, mode],
  );
}

/** React: human-readable hotkey labels for the six skill slots. */
export function useSkillHotkeyLabels(mode: CameraMode): string[] {
  const codes = useSkillCodes(mode);
  return useMemo(() => codes.map((c) => keyLabel(c)), [codes]);
}
