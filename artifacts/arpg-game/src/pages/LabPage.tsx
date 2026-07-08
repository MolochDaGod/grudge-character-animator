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
    const ctrl = new AbortController();
    const probes = [
      "/assets/grudges/weapons/weapon-pack.fbx",
      "/assets/grudges/course/obstacle-course.glb",
    ] as const;
    Promise.all(
      probes.map(async (path) => {
        const url = resolveAssetUrl(path);
        const res = await fetch(url, { method: "HEAD", cache: "no-store", signal: ctrl.signal });
        return { path, url, ok: res.ok, status: res.status };
      }),
    )
      .then((results) => {
        const failed = results.filter((r) => !r.ok);
        if (failed.length === 0) return;
        const detail = failed.map((r) => `${r.path} (HTTP ${r.status})`).join("; ");
        setAssetWarn(
          `Bundled assets unreachable: ${detail}. ` +
            `assetBase=${getAssetBase() || "(same-origin)"}. ` +
            `Rebuild arpg-game or run upload-grudges-r2 for missing R2 files.`,
        );
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        setAssetWarn(`Asset probe failed: ${msg}`);
      });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Tab" && e.shiftKey) {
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