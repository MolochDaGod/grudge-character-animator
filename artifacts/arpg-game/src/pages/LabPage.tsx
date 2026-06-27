import { useEffect, useState } from "react";
import { getAssetBase, resolveAssetUrl } from "@workspace/character-kit";
import { toggleEditMode } from "../scene/weaponState";
import { LabScene } from "../scene/LabScene";
import { HudShell } from "../ui/hud/HudShell";

export function LabPage() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assetWarn, setAssetWarn] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  useEffect(() => {
    const url = resolveAssetUrl("/assets/grudges/weapons/weapon-pack.fbx");
    const ctrl = new AbortController();
    fetch(url, { method: "HEAD", cache: "no-store", signal: ctrl.signal })
      .then((res) => {
        if (!res.ok) {
          setAssetWarn(
            `Weapon assets unreachable (HTTP ${res.status}) at ${url}. ` +
              `assetBase=${getAssetBase() || "(same-origin)"}. ` +
              `Rebuild arpg-game (bundles weapons) or run upload-grudges-r2.`,
          );
        }
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        setAssetWarn(`Weapon assets unreachable at ${url}: ${msg}`);
      });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Tab") {
        e.preventDefault();
        toggleEditMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#080b10", overflow: "hidden" }}>
      <LabScene
        previewKey={previewKey}
        onPreviewDone={() => setPreviewKey(null)}
        onReady={() => setReady(true)}
        onError={(m) => setError(m)}
      />
      <HudShell
        ready={ready}
        error={error}
        assetWarn={assetWarn}
        previewKey={previewKey}
        onPreviewKey={setPreviewKey}
      />
    </div>
  );
}