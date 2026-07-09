import type { ReactNode } from "react";
import type { RadialMenuItem } from "@/lib/radialMenu";
import { useRadialHold } from "@/hooks/useRadialHold";
import type { RadialMenuTheme } from "@/lib/radialMenu";

export interface RadialHoldSlotProps {
  children: ReactNode;
  radialItems?: RadialMenuItem[];
  centerTitle?: string;
  theme?: RadialMenuTheme;
  spreadDeg?: number;
  enabled?: boolean;
  onRadialSelect?: (index: number, item: RadialMenuItem) => void;
  className?: string;
}

/**
 * Wraps a hotbar slot: hold pointer to open a radial of alternate choices.
 * Quick tap still passes through to the child's onClick.
 */
export function RadialHoldSlot({
  children,
  radialItems,
  centerTitle,
  theme = "fantasy",
  spreadDeg,
  enabled = true,
  onRadialSelect,
  className = "",
}: RadialHoldSlotProps) {
  const hasRadial = enabled && radialItems && radialItems.length > 1;

  const { onPointerDown, onPointerUp, onClickCapture, onKeyDown } = useRadialHold({
    enabled: hasRadial,
    items: radialItems ?? [],
    centerTitle,
    theme,
    spreadDeg,
    holdDelayMs: 180,
    onSelect: onRadialSelect,
  });

  if (!hasRadial) {
    return <>{children}</>;
  }

  return (
    <div
      className={className}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
      style={{ touchAction: "none" }}
      role="group"
      aria-label={`${centerTitle ?? "Options"}. Hold to open radial picker.`}
      title="Hold to choose"
    >
      {children}
    </div>
  );
}