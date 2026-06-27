import { useSyncExternalStore } from "react";
import { Crosshair } from "lucide-react";
import {
  getWeaponWheel,
  subscribeWeaponWheel,
  WHEEL_WEAPONS,
} from "../../controller/inputState";

const RADIUS = 118;
const ICON_RADIUS = 92;

export function GunWheel() {
  const wheel = useSyncExternalStore(
    subscribeWeaponWheel,
    getWeaponWheel,
    getWeaponWheel,
  );

  if (!wheel.open) return null;

  const n = WHEEL_WEAPONS.length;
  const cx = typeof window !== "undefined" ? window.innerWidth / 2 : 0;
  const cy = typeof window !== "undefined" ? window.innerHeight / 2 : 0;

  return (
    <div className="arpg-gun-wheel arpg-hud-interactive" aria-label="Weapon wheel">
      <div className="arpg-gun-wheel-dim" />
      <svg
        className="arpg-gun-wheel-svg"
        width={RADIUS * 2 + 80}
        height={RADIUS * 2 + 80}
        style={{ left: cx - RADIUS - 40, top: cy - RADIUS - 40 }}
      >
        <circle
          cx={RADIUS + 40}
          cy={RADIUS + 40}
          r={RADIUS}
          className="arpg-gun-wheel-ring"
        />
        {WHEEL_WEAPONS.map((w, i) => {
          const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
          const x = RADIUS + 40 + Math.cos(ang) * ICON_RADIUS;
          const y = RADIUS + 40 + Math.sin(ang) * ICON_RADIUS;
          const active = wheel.hoverIndex === i;
          return (
            <g key={w.id} transform={`translate(${x},${y})`}>
              <circle
                r={active ? 34 : 28}
                className={`arpg-gun-wheel-slot ${active ? "arpg-gun-wheel-slot-active" : ""}`}
              />
              <text
                y={4}
                textAnchor="middle"
                className="arpg-gun-wheel-label"
              >
                {w.label.split(" ")[0]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="arpg-gun-wheel-center" style={{ left: cx, top: cy }}>
        <Crosshair size={22} color="var(--hud-gold)" />
        <span className="arpg-gun-wheel-hint">release F</span>
        {wheel.hoverIndex !== null && WHEEL_WEAPONS[wheel.hoverIndex] && (
          <span className="arpg-gun-wheel-pick">
            {WHEEL_WEAPONS[wheel.hoverIndex].label}
          </span>
        )}
      </div>
    </div>
  );
}