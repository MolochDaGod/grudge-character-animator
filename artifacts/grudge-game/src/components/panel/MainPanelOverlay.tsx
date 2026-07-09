import { useEffect } from "react";
import { MainPanelApp } from "@/pages/Panel";
import { usePanelStore } from "@/state/panelStore";

/** Full-screen in-game Main Panel — overlays the 3D world (or HUD preview). */
export function MainPanelOverlay() {
  const open = usePanelStore((s) => s.mainPanelOpen);
  const setOpen = usePanelStore((s) => s.setMainPanelOpen);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-[200] flex flex-col">
      <button
        type="button"
        aria-label="Close Main Panel"
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={() => setOpen(false)}
      />
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        <MainPanelApp variant="overlay" onClose={() => setOpen(false)} />
      </div>
    </div>
  );
}