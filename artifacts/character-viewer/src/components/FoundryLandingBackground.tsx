/**
 * Warlords landing background for Character Foundry.
 * Same CDN art as GrudgeBuilder warlords-landing (artAssets BACKGROUNDS / LANDING_SECTION_ART).
 */
import { useEffect, useState } from "react";
import { ASSET_CDN } from "../config/assets";

/** Fleet R2 backgrounds that 200 on assets.grudge-studio.com (Warlords landing SSOT). */
export const FOUNDRY_LANDING_ART = {
  hero: `${ASSET_CDN}/backgrounds/main-menu.png`,
  darkFantasy1: `${ASSET_CDN}/backgrounds/dark-fantasy-1.png`,
  darkFantasy3: `${ASSET_CDN}/backgrounds/dark-fantasy-3.png`,
  general: `${ASSET_CDN}/backgrounds/general.png`,
  island: `${ASSET_CDN}/backgrounds/island-map.png`,
  crusade: `${ASSET_CDN}/backgrounds/castle_arena.jpg`,
  legion: `${ASSET_CDN}/backgrounds/volcanic_battle.png`,
  fabled: `${ASSET_CDN}/backgrounds/verdant_plains.png`,
  pirate: `${ASSET_CDN}/backgrounds/ocean_battle.png`,
  /** Local forge fallback (shipped with viewer). */
  forgeLocal: "/assets/ui/create-bg-undead.jpg",
} as const;

const CLASS_CYCLE_ART = [
  FOUNDRY_LANDING_ART.hero,
  FOUNDRY_LANDING_ART.darkFantasy1,
  FOUNDRY_LANDING_ART.darkFantasy3,
  FOUNDRY_LANDING_ART.crusade,
] as const;

export type FoundryBgVariant = "hub" | "foundry" | "static";

interface FoundryLandingBackgroundProps {
  /** hub = My Heroes (landing cycle), foundry = create forge, static = single hero art */
  variant?: FoundryBgVariant;
  /** Extra dark overlay strength 0–1 */
  dark?: number;
  className?: string;
}

/**
 * Full-bleed landing art matching client.grudge-studio.com /landing.
 * Uses CDN first; falls back to bundled forge undead art if CDN fails.
 */
export function FoundryLandingBackground({
  variant = "hub",
  dark = 0.72,
  className = "",
}: FoundryLandingBackgroundProps) {
  const [idx, setIdx] = useState(0);
  const [cdnFailed, setCdnFailed] = useState(false);

  useEffect(() => {
    if (variant !== "hub") return;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % CLASS_CYCLE_ART.length);
    }, 7000);
    return () => clearInterval(t);
  }, [variant]);

  // Warm CDN + detect failure for fallback
  useEffect(() => {
    const probe = new Image();
    probe.onload = () => setCdnFailed(false);
    probe.onerror = () => setCdnFailed(true);
    probe.src = FOUNDRY_LANDING_ART.hero;
  }, []);

  const primary =
    cdnFailed
      ? FOUNDRY_LANDING_ART.forgeLocal
      : variant === "foundry"
        ? FOUNDRY_LANDING_ART.darkFantasy3
        : variant === "static"
          ? FOUNDRY_LANDING_ART.hero
          : CLASS_CYCLE_ART[idx];

  const secondary = cdnFailed
    ? FOUNDRY_LANDING_ART.forgeLocal
    : FOUNDRY_LANDING_ART.darkFantasy1;

  return (
    <>
      <div
        className={`absolute inset-0 z-0 ${className}`}
        aria-hidden
        style={{
          backgroundColor: "#07090f",
          backgroundImage: `
            radial-gradient(ellipse 80% 50% at 50% 100%, rgba(180,40,10,0.28), transparent 55%),
            radial-gradient(ellipse 60% 40% at 50% 0%, rgba(40,20,80,0.25), transparent 50%),
            url('${primary}'),
            url('${secondary}'),
            linear-gradient(160deg,#12182a,#07090f)
          `,
          backgroundSize: "cover, cover, cover, cover, cover",
          backgroundPosition: "center, center, center, center, center",
          filter: "saturate(0.9) brightness(0.55)",
          transition: "background-image 1.2s ease",
        }}
      />
      <div
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          background: `linear-gradient(180deg,rgba(5,6,12,${dark * 0.35}) 0%,rgba(5,6,12,${dark * 0.55}) 40%,rgba(5,6,12,${dark}) 100%)`,
        }}
      />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/50 via-transparent to-black/80 pointer-events-none" />
      {variant === "foundry" && (
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none forge-embers" aria-hidden />
      )}
    </>
  );
}
