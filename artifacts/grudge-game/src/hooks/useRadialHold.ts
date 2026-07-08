import { useCallback, useEffect, useRef } from "react";
import type { OpenRadialMenuOpts } from "@/state/radialMenuStore";
import { useRadialMenuStore } from "@/state/radialMenuStore";

type RadialHoldConfig = Omit<OpenRadialMenuOpts, "x" | "y"> & {
  enabled?: boolean;
  /** Optional keyboard hold key (e.g. "r"). */
  holdKey?: string;
  /** Ms before radial opens on pointer hold (0 = immediate). */
  holdDelayMs?: number;
};

export function useRadialHold(config: RadialHoldConfig) {
  const openHold = useRadialMenuStore((s) => s.openHold);
  const endHold = useRadialMenuStore((s) => s.endHold);
  const isOpen = useRadialMenuStore((s) => s.isOpen);
  const keyHoldingRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedFromPointerRef = useRef(false);
  const suppressClickRef = useRef(false);

  const openAt = useCallback(
    (x: number, y: number) => {
      if (config.enabled === false) return;
      openHold({
        x,
        y,
        items: config.items,
        centerTitle: config.centerTitle,
        centerSub: config.centerSub ?? "Release to select",
        theme: config.theme,
        spreadDeg: config.spreadDeg,
        closeOnOutside: config.closeOnOutside ?? false,
        onSelect: config.onSelect,
      });
    },
    [config, openHold],
  );

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (config.enabled === false) return;
      openedFromPointerRef.current = false;
      suppressClickRef.current = false;
      clearHoldTimer();

      const delay = config.holdDelayMs ?? 0;
      const open = () => {
        openedFromPointerRef.current = true;
        suppressClickRef.current = true;
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        openAt(e.clientX, e.clientY);
      };

      if (delay <= 0) {
        open();
        return;
      }

      holdTimerRef.current = setTimeout(open, delay);
    },
    [config.enabled, config.holdDelayMs, clearHoldTimer, openAt],
  );

  const onPointerUp = useCallback(() => {
    clearHoldTimer();
    if (!openedFromPointerRef.current) return;
    openedFromPointerRef.current = false;
  }, [clearHoldTimer]);

  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  }, []);

  useEffect(() => {
    const key = config.holdKey?.toLowerCase();
    if (!key || config.enabled === false) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isOpen) return;
      if (e.key.toLowerCase() !== key || e.repeat) return;
      e.preventDefault();
      keyHoldingRef.current = true;
      const x = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
      const y = typeof window !== "undefined" ? window.innerHeight / 2 : 0;
      openAt(x, y);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!keyHoldingRef.current) return;
      if (e.key.toLowerCase() !== key) return;
      e.preventDefault();
      keyHoldingRef.current = false;
      endHold(true);
    };

    const onBlur = () => {
      if (!keyHoldingRef.current) return;
      keyHoldingRef.current = false;
      endHold(false);
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [config.holdKey, config.enabled, isOpen, openAt, endHold]);

  useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (config.enabled === false) return;
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const x = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
      const y = typeof window !== "undefined" ? window.innerHeight / 2 : 0;
      openAt(x, y);
    },
    [config.enabled, openAt],
  );

  return { onPointerDown, onPointerUp, onClickCapture, onKeyDown };
}