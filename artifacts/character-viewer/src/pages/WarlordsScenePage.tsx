/**
 * Camera / cut-dev tool for the Warlords airship scene — NOT the product hub.
 * Product hub: EntryPage → FloatingIslandsCinema (?era=warlords).
 * Routes: /scene/warlords · /foundry?scene=1 (studio camera work).
 */
import { WarlordsEraCinema } from "../components/airship/warlordsEra/WarlordsEraCinema";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";

export function WarlordsScenePage() {
  return (
    <div className="fixed inset-0 w-full h-full bg-[#0a0604]">
      <div className="absolute top-0 left-0 right-0 z-40 px-2 py-1 bg-slate-950/70 backdrop-blur border-b border-amber-500/15">
        <StudioWorkspaceNav compact />
        <p className="text-[10px] text-amber-200/70 px-1 pb-1 font-display tracking-wide">
          Camera / scene tool (WarlordsEraCinema) — not the live My Heroes hub
        </p>
      </div>
      <WarlordsEraCinema
        slots={[null, null, null, null]}
        selectedIndex={null}
        onSelectSlot={() => {}}
        onCreateSlot={() => {
          window.location.assign("/foundry?era=warlords");
        }}
        showCombatHud={false}
      />
    </div>
  );
}
