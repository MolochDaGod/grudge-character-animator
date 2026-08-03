/**
 * Pure Warlords scene — interdimensional_floating_islands.glb + baked Open/Select cuts.
 * Camera-cut editor only when ?studio=1 (production Foundry uses defaults).
 * Routes: /scene/warlords · /foundry?scene=1
 */
import { FloatingIslandsCinema } from "../components/airship/FloatingIslandsCinema";

function studioEditEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("studio") === "1";
}

export function WarlordsScenePage() {
  const edit = studioEditEnabled();
  return (
    <div className="fixed inset-0 w-full h-full bg-[#0a0604]">
      <FloatingIslandsCinema showCameraEditor={edit} startEditing={edit} />
    </div>
  );
}
