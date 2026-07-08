import type { HarvestToolDef } from "@workspace/game-content";
import { harvestToolIcon } from "@/lib/itemIcons";
import "@/styles/combatHotbar.css";

export interface ToolStripProps {
  tools: HarvestToolDef[];
  activeId: string;
  onPick: (toolId: string) => void;
  /** Tool ids the player has not acquired yet — shown locked. */
  lockedIds?: ReadonlySet<string>;
}

/**
 * HYDRA tool selector — Layout (4) `wswrap` strip.
 * Replaces the weapon selector when in harvest / gather stance.
 */
export function ToolStrip({ tools, activeId, onPick, lockedIds }: ToolStripProps) {
  return (
    <div className="tool-strip" data-testid="tool-strip">
      {tools.map((tool) => {
        const Icon = harvestToolIcon(tool);
        const locked = lockedIds?.has(tool.id) ?? false;
        const on = tool.id === activeId;
        return (
          <button
            key={tool.id}
            type="button"
            disabled={locked}
            onClick={() => !locked && onPick(tool.id)}
            title={locked ? `${tool.label} — not acquired` : tool.label}
            className={
              "tool-strip-btn " +
              (on ? "tool-strip-btn--on " : "") +
              (locked ? "tool-strip-btn--locked " : "")
            }
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{tool.label}</span>
          </button>
        );
      })}
    </div>
  );
}