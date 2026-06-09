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
