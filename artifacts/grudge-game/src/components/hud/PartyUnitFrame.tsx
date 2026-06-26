import React from "react";
import { tex } from "@/components/kit";

/* ============================================================================
 * PartyUnitFrame — compact party row using CraftPix Party plate assets.
 * One frame per roster character (24 prefab heroes).
 * ========================================================================== */

const PARTY_ROLE: Record<string, string> = {
  sword: "Unit_Frames/Party/Role/UnitFrame_Party_Role_Sword.png",
  shield: "Unit_Frames/Party/Role/UnitFrame_Party_Role_Shield.png",
  lightning: "Unit_Frames/Party/Role/UnitFrame_Party_Role_Lightning.png",
};

function PartyBar({ value, fill }: { value: number; fill: string }) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div className="relative h-full w-full overflow-hidden rounded-sm bg-black/55">
      <div
        className="h-full transition-[width] duration-200"
        style={{
          width: `${pct}%`,
          backgroundImage: `url("${tex(fill)}")`,
          backgroundSize: "100% 100%",
        }}
      />
    </div>
  );
}

export interface PartyUnitFrameProps {
  name: string;
  emblem: string;
  ringColor?: string;
  level?: number | string;
  hpFrac: number;
  manaFrac: number;
  role?: "sword" | "shield" | "lightning";
  active?: boolean;
  dead?: boolean;
  dotTicks?: number;
  onClick?: () => void;
  width?: number;
}

export function PartyUnitFrame({
  name,
  emblem,
  ringColor = "var(--hud-accent, #f5c45a)",
  level,
  hpFrac,
  manaFrac,
  role,
  active,
  dead,
  dotTicks = 0,
  onClick,
  width = 248,
}: PartyUnitFrameProps) {
  const height = Math.round(width * (72 / 512));
  const portrait = height * 0.88;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative block text-left transition ${dead ? "opacity-45 grayscale" : ""} ${onClick ? "hover:brightness-110" : ""}`}
      style={{ width, height, cursor: onClick ? "pointer" : "default" }}
    >
      <img
        src={tex("Unit_Frames/Party/UnitFrame_Party_Background.png")}
        alt=""
        className="absolute inset-0 h-full w-full"
      />

      {active && (
        <span
          className="pointer-events-none absolute rounded-full"
          style={{
            left: "2%",
            top: "6%",
            width: portrait,
            height: portrait,
            boxShadow: `0 0 0 2px ${ringColor}, 0 0 10px ${ringColor}99`,
          }}
        />
      )}

      <div
        className="absolute overflow-hidden rounded-full"
        style={{
          left: "2.5%",
          top: "7%",
          width: portrait,
          height: portrait,
          background: "rgba(0,0,0,0.55)",
          boxShadow: `inset 0 0 0 2px ${ringColor}55`,
        }}
      >
        <img src={emblem} alt="" className="h-full w-full object-contain p-0.5" />
      </div>
      <img
        src={tex("Unit_Frames/Party/Avatar/UnitFrame_Party_Avatar_Overlay.png")}
        alt=""
        className="pointer-events-none absolute"
        style={{ left: "2.5%", top: "7%", width: portrait, height: portrait }}
      />

      {level !== undefined && (
        <div
          className="absolute flex items-center justify-center"
          style={{ left: portrait * 0.38, bottom: "4%", width: height * 0.36, height: height * 0.36 }}
        >
          <img
            src={tex("Unit_Frames/Party/UnitFrame_Party_Level_Background.png")}
            alt=""
            className="absolute inset-0 h-full w-full"
          />
          <span className="relative text-[8px] font-bold text-amber-100 drop-shadow">{level}</span>
        </div>
      )}

      <div className="absolute" style={{ left: "22%", right: "4%", top: "18%" }}>
        <span className="block truncate text-[10px] font-bold tracking-wide text-amber-100 drop-shadow">{name}</span>
      </div>

      <div className="absolute" style={{ left: "22%", right: role ? "14%" : "4%", top: "42%", height: "22%" }}>
        <PartyBar value={hpFrac} fill="Unit_Frames/Party/Bars/UnitFrame_Party_HP_Fill_Red.png" />
      </div>
      <div className="absolute" style={{ left: "22%", right: role ? "14%" : "4%", top: "68%", height: "16%" }}>
        <PartyBar
          value={manaFrac}
          fill={
            dead
              ? "Unit_Frames/Party/Bars/UnitFrame_Party_MP_Fill_Grayscale.png"
              : "Unit_Frames/Party/Bars/UnitFrame_Party_MP_Fill_Blue.png"
          }
        />
      </div>

      {dotTicks > 0 && (
        <span
          className="absolute rounded bg-violet-900/80 px-1 text-[8px] font-bold text-violet-100 ring-1 ring-violet-400/40"
          style={{ right: "16%", top: "38%" }}
        >
          {dotTicks}t
        </span>
      )}

      {role && PARTY_ROLE[role] && (
        <div className="absolute" style={{ right: "2%", top: "22%", width: height * 0.32, height: height * 0.32 }}>
          <img
            src={tex("Unit_Frames/Party/Role/UnitFrame_Party_Role_Background.png")}
            alt=""
            className="absolute inset-0 h-full w-full"
          />
          <img src={tex(PARTY_ROLE[role])} alt="" className="absolute inset-[22%] h-[56%] w-[56%] object-contain" />
        </div>
      )}
    </button>
  );
}