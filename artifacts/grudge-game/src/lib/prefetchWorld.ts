let worldPromise: Promise<typeof import("@/pages/world/WorldPage")> | null = null;

// Single shared import of the WorldPage chunk (three-vendor + rapier-vendor).
// Used both by the lazy() route definition and by background prefetch so they
// resolve the same chunk and the route opens instantly once warmed.
export function prefetchWorldPage() {
  if (!worldPromise) {
    worldPromise = import("@/pages/world/WorldPage");
  }
  return worldPromise;
}

let assetsPrefetched = false;

// Warm the browser HTTP cache with the heavy 3D assets the default/persisted
// loadout's character needs — race FBX, body texture, and the idle / walk / run /
// sprint / attack baked clips — so the very FIRST /world open renders the
// character with little or no download delay (the code-chunk warmup only covers
// the JS). Best-effort: it never blocks, never throws, and respects the
// configured asset host (VITE_ASSET_BASE / the R2 default). Runs once; intended
// to fire in idle time AFTER the world code chunk is prefetched.
//
// The character-kit data tables + URL computation are deferred into their own
// lazily-loaded chunk (worldAssetUrls) so they never weigh down the codex entry
// bundle — they load only when we actually warm assets (idle time / world-nav
// hover), not on first paint.
export function prefetchWorldAssets(): void {
  if (assetsPrefetched || typeof fetch !== "function") return;
  assetsPrefetched = true;

  void import("./worldAssetUrls")
    .then(({ defaultLoadoutAssetUrls }) => {
      for (const url of defaultLoadoutAssetUrls()) {
        // Low-priority background fetch purely to populate the HTTP cache. The
        // real loaders (FBXLoader / TextureLoader / fetch) hit that cache on the
        // first /world open. `force-cache` reuses an already-cached entry without
        // a revalidation round-trip; failures are swallowed so the codex UI is
        // never disturbed.
        void fetch(url, { cache: "force-cache" }).catch(() => {});
      }
    })
    .catch(() => {
      // Best-effort only — a prefetch failure must never surface to the codex UI.
    });
}
