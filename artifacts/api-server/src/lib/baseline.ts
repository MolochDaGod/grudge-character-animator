// Baseline + DB merge contract.
//
// game-content's `ANIM_LIBRARY` and `HARVEST_TOOLS` are the read-only baseline.
// The DB stores overrides (edits to a baseline entry) and additions (brand-new
// entries). The merged view returned by the API is: every baseline entry with
// its override applied (if any), followed by every addition. `source` tells the
// client where each merged entry came from.

import {
  ANIM_LIBRARY,
  HARVEST_TOOLS,
} from "@workspace/game-content";
import type { AnimationOverrideRow, ToolOverrideRow } from "@workspace/db";

export type MergeSource = "baseline" | "override" | "addition";

export interface MergedAnim {
  key: string;
  clip: string;
  category: string;
  loop: boolean;
  duration: number | null;
  label: string | null;
  baked: string | null;
  source: MergeSource;
}

export interface MergedTool {
  id: string;
  label: string;
  type: string;
  socket: string;
  animKey: string;
  gathers: string[];
  model: string | null;
  glyph: string | null;
  awaitingAsset: boolean;
  description: string;
  source: MergeSource;
}

const BASELINE_ANIM_KEYS = new Set(ANIM_LIBRARY.map((a) => a.key));
const BASELINE_TOOL_IDS = new Set(HARVEST_TOOLS.map((t) => t.id));

export function isBaselineAnim(key: string): boolean {
  return BASELINE_ANIM_KEYS.has(key);
}
export function isBaselineTool(id: string): boolean {
  return BASELINE_TOOL_IDS.has(id);
}

export function mergeAnimations(rows: AnimationOverrideRow[]): MergedAnim[] {
  const byKey = new Map(rows.map((r) => [r.animKey, r]));
  const out: MergedAnim[] = [];

  for (const b of ANIM_LIBRARY) {
    const o = byKey.get(b.key);
    if (o && !o.isAddition) {
      out.push({
        key: b.key,
        clip: o.clip,
        category: o.category,
        loop: o.loop,
        duration: o.duration ?? null,
        label: o.label ?? null,
        baked: o.baked ?? null,
        source: "override",
      });
    } else {
      out.push({
        key: b.key,
        clip: b.clip,
        category: b.category,
        loop: b.loop,
        duration: b.duration ?? null,
        label: b.label ?? null,
        baked: b.baked ?? null,
        source: "baseline",
      });
    }
  }

  for (const o of rows) {
    if (o.isAddition) {
      out.push({
        key: o.animKey,
        clip: o.clip,
        category: o.category,
        loop: o.loop,
        duration: o.duration ?? null,
        label: o.label ?? null,
        baked: o.baked ?? null,
        source: "addition",
      });
    }
  }

  return out;
}

export function mergeTools(rows: ToolOverrideRow[]): MergedTool[] {
  const byId = new Map(rows.map((r) => [r.toolId, r]));
  const out: MergedTool[] = [];

  for (const b of HARVEST_TOOLS) {
    const o = byId.get(b.id);
    if (o && !o.isAddition) {
      out.push({
        id: b.id,
        label: o.label,
        type: o.type,
        socket: o.socket,
        animKey: o.animKey,
        gathers: o.gathers,
        model: o.model ?? null,
        glyph: o.glyph ?? null,
        awaitingAsset: o.awaitingAsset,
        description: o.description,
        source: "override",
      });
    } else {
      out.push({
        id: b.id,
        label: b.label,
        type: b.type,
        socket: b.socket,
        animKey: b.animKey,
        gathers: b.gathers,
        model: b.model ?? null,
        glyph: b.glyph ?? null,
        awaitingAsset: b.awaitingAsset ?? false,
        description: b.description,
        source: "baseline",
      });
    }
  }

  for (const o of rows) {
    if (o.isAddition) {
      out.push({
        id: o.toolId,
        label: o.label,
        type: o.type,
        socket: o.socket,
        animKey: o.animKey,
        gathers: o.gathers,
        model: o.model ?? null,
        glyph: o.glyph ?? null,
        awaitingAsset: o.awaitingAsset,
        description: o.description,
        source: "addition",
      });
    }
  }

  return out;
}
