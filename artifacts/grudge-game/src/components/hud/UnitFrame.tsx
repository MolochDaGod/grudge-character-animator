import React from "react";
import { tex } from "@/components/kit";

/* ============================================================================
 * UnitFrame — player / target / party unit frame on the CraftPix "Main" plate.
 *
 * Composition (over Unit_Frames/Main/UnitFrame_Background.png):
 *  - circular portrait (left) with an accent ring + ornate avatar overlay
 *  - level badge (skull for elite) at the portrait foot
 *  - name above two stacked bars; HP (upper) + MP (lower)
 *  - optional role icon (top-right)
 *
 * Bars are recolorable: they read the live theme via CSS vars (--hud-hp /
 * --hud-mana) set on the HUD root, so the Colors options apply here too.
 * ========================================================================== */

const ROLE_ICON: Record<string, string> = {
  sword: "Unit_Frames/Main/Role/UnitFrame_Role_Sword.png",
  shield: "Unit_Frames/Main/Role/UnitFrame_Role_Shield.png",
  lightning: "Unit_Frames/Main/Role/UnitFrame_Role_Lightning.png",
};

function Bar({
  value,
  color,
  rounded = 2,
}: {
  value: number;
  color: string;
  rounded?: number;
}) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ borderRadius: rounded, background: "rgba(0,0,0,0.6)" }}
    >
      <div className="h-full transition-[width] duration-200" style={{ width: `${pct}%`, background: color }} />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0.04) 45%, rgba(0,0,0,0.38))",
          boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.55)",
        }}
      />
    </div>
  );
}

export interface UnitFrameProps {
  name: string;
  subtitle?: string;
  emblem: string;
  ringColor?: string;
  level?: number | string;
  elite?: boolean;
  hpFrac: number;
  manaFrac: number;
  hpText?: string;
  manaText?: string;
  role?: "sword" | "shield" | "lightning";
  width?: number;
  active?: boolean;
  onClick?: () => void;
}

export function UnitFrame({
  name,
  subtitle,
  emblem,
  ringColor = "var(--hud-accent, #f5c45a)",
  level,
  elite,
  hpFrac,
  manaFrac,
  hpText,
  manaText,
  role,
  width = 268,
  active,
  onClick,
}: UnitFrameProps) {
  const height = Math.round(width * (183 / 679));
  const portrait = height * 0.92;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative block text-left transition ${onClick ? "hover:brightness-110" : ""}`}
      style={{ width, height, cursor: onClick ? "pointer" : "default" }}
    >
      <img src={tex("Unit_Frames/Main/UnitFrame_Background.png")} alt="" className="absolute inset-0 h-full w-full" />

      {active && (
        <span
          className="pointer-events-none absolute rounded-full"
          style={{
            left: "1%",
            top: "4%",
            width: portrait,
            height: portrait,
            boxShadow: `0 0 0 2px ${ringColor}, 0 0 12px ${ringColor}99`,
          }}
        />
      )}

      {/* Portrait */}
      <div
        className="absolute overflow-hidden rounded-full"
        style={{ left: "1.6%", top: "4%", width: portrait, height: portrait, background: "rgba(0,0,0,0.55)", boxShadow: `inset 0 0 0 2px ${ringColor}66` }}
      >
        <img src={emblem} alt="" className="h-full w-full object-contain p-1" />
      </div>
      <img
        src={tex("Unit_Frames/Main/Avatar/UnitFrame_Avatar_Overlay.png")}
        alt=""
        className="pointer-events-none absolute"
        style={{ left: "1.6%", top: "4%", width: portrait, height: portrait }}
      />

      {/* Level badge */}
      {level !== undefined && (
        <div
          className="absolute flex items-center justify-center"
          style={{ left: portrait * 0.42, bottom: "2%", width: height * 0.42, height: height * 0.42 }}
        >
          <img
            src={tex(elite ? "Unit_Frames/Main/Level/UnitFrame_Level_Skull.png" : "Unit_Frames/Main/Level/UnitFrame_Level_Background.png")}
            alt=""
            className="absolute inset-0 h-full w-full"
          />
          {!elite && (
            <span className="relative text-[10px] font-bold text-amber-100 drop-shadow">{level}</span>
          )}
        </div>
      )}

      {/* Name */}
      <div className="absolute" style={{ left: "29%", right: "5%", top: "10%" }}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[11px] font-bold tracking-wide text-amber-100 drop-shadow">{name}</span>
          {subtitle && <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-amber-200/55">{subtitle}</span>}
        </div>
      </div>

      {/* HP bar */}
      <div className="absolute" style={{ left: "28.5%", right: "5%", top: "37%", height: "24%" }}>
        <Bar value={hpFrac} color="var(--hud-hp, #e0473f)" />
        {hpText && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
            {hpText}
          </span>
        )}
      </div>

      {/* MP bar */}
      <div className="absolute" style={{ left: "28.5%", right: "5%", top: "66%", height: "17%" }}>
        <Bar value={manaFrac} color="var(--hud-mana, #3f7fe0)" />
        {manaText && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[8px] font-semibold text-white/90 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
            {manaText}
          </span>
        )}
      </div>

      {/* Role icon */}
      {role && ROLE_ICON[role] && (
        <div className="absolute" style={{ right: "3%", top: "8%", width: height * 0.34, height: height * 0.34 }}>
          <img src={tex("Unit_Frames/Main/Role/UnitFrame_Role_Background.png")} alt="" className="absolute inset-0 h-full w-full" />
          <img src={tex(ROLE_ICON[role])} alt="" className="absolute inset-[24%] h-[52%] w-[52%] object-contain" />
        </div>
      )}
    </button>
  );
}
