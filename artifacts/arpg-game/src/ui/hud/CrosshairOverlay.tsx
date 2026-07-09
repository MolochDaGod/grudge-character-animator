import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { getInputState } from "../../controller/inputState";
import { getSoftLock } from "../../controller/softLock";

export interface CrosshairOverlayProps {
  active: boolean;
  reloading?: boolean;
}

/**
 * Center-screen reticle (standard TPS). Tab soft-lock offsets it toward the
 * locked target; otherwise it stays fixed at the viewport center.
 */
export function CrosshairOverlay({ active, reloading = false }: CrosshairOverlayProps) {
  const reticleRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!active) return;

    let raf = 0;
    const tick = () => {
      const el = reticleRef.current;
      if (el) {
        const lock = getSoftLock();
        const { aim } = getInputState();

        if (lock.active) {
          el.style.left = `${lock.crosshairX}px`;
          el.style.top = `${lock.crosshairY}px`;
        } else {
          el.style.left = "50%";
          el.style.top = "50%";
        }
        el.style.transform = "translate(-50%, -50%)";

        el.classList.toggle("arpg-crosshair-cursor", !aim && !lock.active);
        el.classList.toggle("arpg-crosshair-aiming", aim || lock.active);
        el.classList.toggle("arpg-crosshair-softlock", lock.active && !lock.hardLock);
        el.classList.toggle("arpg-crosshair-hardlock", lock.hardLock);
        el.classList.toggle("arpg-crosshair-magnet", lock.magnetStrength > 0.08);
        el.classList.toggle("arpg-crosshair-reload", reloading);

        const ring = ringRef.current;
        if (ring) {
          const m = lock.magnetStrength;
          ring.style.opacity = m > 0.08 ? String(0.25 + m * 0.6) : "0";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [active, reloading]);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <div className="arpg-aim-layer" aria-hidden>
      <div ref={reticleRef} className="arpg-crosshair arpg-crosshair-cursor">
        <span ref={ringRef} className="arpg-crosshair-magnet-ring" />
        <span className="arpg-crosshair-arm arpg-crosshair-arm-t" />
        <span className="arpg-crosshair-arm arpg-crosshair-arm-b" />
        <span className="arpg-crosshair-arm arpg-crosshair-arm-l" />
        <span className="arpg-crosshair-arm arpg-crosshair-arm-r" />
        <span className="arpg-crosshair-dot" />
      </div>
    </div>,
    document.body,
  );
}