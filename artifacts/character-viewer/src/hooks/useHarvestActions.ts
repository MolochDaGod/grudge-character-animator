import { useSkillEffects } from "./useSkillEffects";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import {
  BARE_HAND_TOOL,
  HARVEST_QUICK_ACTIONS,
  gatherClipForTool,
  harvestToolById,
} from "../types/harvestTools";

/**
 * Equip the harvest-bar tool (if the action names one), play the gather clip on
 * the one mixer, and fire the skill-VFX seam. Same path as the HUD 1–8 keys.
 */
export function fireHarvestAction(index: number): void {
  const action = HARVEST_QUICK_ACTIONS[index];
  if (!action) return;

  const store = useCharacterStore.getState();
  if (store.isRagdoll) return;
  if (store.stanceMode !== "harvest") store.setStanceMode("harvest");

  useCharacterStore.getState().setHarvestActionIndex(index);

  if (action.toolId !== null) {
    useCharacterStore
      .getState()
      .setHarvestTool(action.toolId === BARE_HAND_TOOL.id ? null : action.toolId);
  }

  const live = useCharacterStore.getState();
  const toolId = action.toolId ?? live.activeHarvestTool ?? BARE_HAND_TOOL.id;
  const clip = gatherClipForTool(toolId);
  live.setCurrentAnim({ ...clip, loop: live.harvestAuto });

  const classId = useGrudgeStore.getState().classId;
  if (!classId) return;
  const tool = harvestToolById(toolId);
  useSkillEffects.getState().fire(
    {
      id: `harvest.${action.id}`,
      n: action.label,
      i: "",
      d: tool.description,
      icon: "",
      stats: { tool: tool.label },
    },
    { classId, tier: 0, color: "#84cc16" },
  );
}
