// ── Full baked-animation catalog (manifest + wired library) ───────────────────
//
// Merges CDN anim-manifest.json with ANIM_LIBRARY entries so the deployed
// animator panel can preview every baked clip from every package.

import { ANIM_BY_KEY, ANIM_LIBRARY_BAKED, type AnimClipDef } from "./animations";

export interface AnimManifestClip {
  rel: string;
  category: string;
  name: string;
  duration: number;
  tracks: number;
}

export interface AnimManifest {
  generatedAt?: string;
  count?: number;
  clips: AnimManifestClip[];
}

/** One playable row in the animator / AI assistant. */
export interface PlayableAnimEntry {
  rel: string;
  label: string;
  loop: boolean;
  category: string;
  /** True when a catalog key maps to this baked path. */
  wired: boolean;
  animKey?: string;
  duration?: number;
}

const bakedToDef = new Map<string, AnimClipDef>();
for (const a of ANIM_LIBRARY_BAKED) {
  if (a.baked) bakedToDef.set(a.baked, a);
}

function labelForManifest(c: AnimManifestClip): string {
  const wired = bakedToDef.get(c.rel);
  if (wired?.label) return wired.label;
  return c.name.replace(/_/g, " ");
}

function loopForManifest(c: AnimManifestClip): boolean {
  const wired = bakedToDef.get(c.rel);
  if (wired) return wired.loop ?? false;
  const lc = c.rel.toLowerCase();
  if (/idle|walk|run|strafe|loop|swim|crawl|block|aim|flight|float|fishing/.test(lc)) return true;
  return false;
}

/**
 * Merge CDN manifest clips with catalog entries missing from the manifest
 * (stale manifest) so nothing wired in code is hidden from the animator.
 */
export function mergePlayableAnimCatalog(manifest: AnimManifest | null): PlayableAnimEntry[] {
  const byRel = new Map<string, PlayableAnimEntry>();

  for (const c of manifest?.clips ?? []) {
    const wired = bakedToDef.get(c.rel);
    byRel.set(c.rel, {
      rel: c.rel,
      label: labelForManifest(c),
      loop: loopForManifest(c),
      category: wired?.category ?? c.category,
      wired: !!wired,
      animKey: wired?.key,
      duration: c.duration || wired?.duration,
    });
  }

  for (const a of ANIM_LIBRARY_BAKED) {
    if (!a.baked || byRel.has(a.baked)) continue;
    byRel.set(a.baked, {
      rel: a.baked,
      label: a.label ?? a.key,
      loop: a.loop ?? false,
      category: a.category,
      wired: true,
      animKey: a.key,
      duration: a.duration,
    });
  }

  return [...byRel.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** Group playable entries by category for the animator panel. */
export function groupPlayableByCategory(
  entries: PlayableAnimEntry[],
): Array<[string, PlayableAnimEntry[]]> {
  const map = new Map<string, PlayableAnimEntry[]>();
  for (const e of entries) {
    const arr = map.get(e.category) ?? [];
    arr.push(e);
    map.set(e.category, arr);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

/** Lookup anim key from baked rel (for AI assistant / bindings). */
export function animKeyForBakedRel(rel: string): string | undefined {
  return bakedToDef.get(rel)?.key ?? ANIM_BY_KEY[rel]?.key;
}