/**
 * Pure Warlords scene — opener-scene.glb (clean airship) + camera cuts.
 * Routes: /scene/warlords · /foundry?scene=1
 */
import { FloatingIslandsCinema } from "../components/airship/FloatingIslandsCinema";

export function WarlordsScenePage() {
  return (
    <div className="fixed inset-0 w-full h-full bg-[#0a0604]">
      <FloatingIslandsCinema startEditing />
    </div>
  );
}
