export type VfxDeployTarget = "auto" | "caster" | "dummy" | "point";

export interface VfxCatalogEntry {
  id: string;
  name: string;
  label: string;
  category: string;
  kind: string;
  color: string;
  secondaryColor?: string;
  skillId?: string;
  animationId?: string;
  spellAnimationId?: string;
  defaultDeploy: VfxDeployTarget;
  persistent?: boolean;
}

/** Effect Library catalog — deployable fantasy VFX in /world (EffectLibraryPanel). */
export const VFX_CATALOG: VfxCatalogEntry[] = [
  {
    id: "fireball",
    name: "Fireball",
    label: "Fireball",
    category: "fire",
    kind: "projectile",
    color: "#ff6b35",
    secondaryColor: "#ffaa44",
    defaultDeploy: "dummy",
  },
  {
    id: "ice_bolt",
    name: "Ice Bolt",
    label: "Ice Bolt",
    category: "frost",
    kind: "projectile",
    color: "#7dd3fc",
    secondaryColor: "#c9fbff",
    defaultDeploy: "dummy",
  },
  {
    id: "holy_light",
    name: "Holy Light",
    label: "Holy Light",
    category: "holy",
    kind: "particle",
    color: "#fde68a",
    secondaryColor: "#fff7c2",
    defaultDeploy: "caster",
  },
  {
    id: "lightning_bolt",
    name: "Lightning Bolt",
    label: "Lightning Bolt",
    category: "lightning",
    kind: "projectile",
    color: "#4dc3ff",
    secondaryColor: "#a8e4ff",
    defaultDeploy: "dummy",
  },
  {
    id: "nature_bloom",
    name: "Nature Bloom",
    label: "Nature Bloom",
    category: "nature",
    kind: "aura",
    color: "#6bdc8b",
    secondaryColor: "#a8f0b8",
    defaultDeploy: "point",
  },
  {
    id: "shadow_bolt",
    name: "Shadow Bolt",
    label: "Shadow Bolt",
    category: "shadow",
    kind: "projectile",
    color: "#a78bfa",
    secondaryColor: "#c4b5fd",
    defaultDeploy: "dummy",
  },
  {
    id: "frost_wave",
    name: "Frost Wave",
    label: "Frost Wave",
    category: "frost",
    kind: "wave",
    color: "#7dd3fc",
    secondaryColor: "#c9fbff",
    defaultDeploy: "auto",
  },
  {
    id: "moon_beam",
    name: "Moon Beam",
    label: "Moon Beam",
    category: "holy",
    kind: "beam",
    color: "#a8d4ff",
    secondaryColor: "#e0f0ff",
    defaultDeploy: "point",
  },
  {
    id: "getsuga_slash",
    name: "Getsuga Slash",
    label: "Getsuga Slash",
    category: "shadow",
    kind: "slash",
    color: "#88ccff",
    secondaryColor: "#ddeeff",
    defaultDeploy: "dummy",
  },
  {
    id: "fire_hand",
    name: "Fire Hand",
    label: "Fire Hand",
    category: "fire",
    kind: "aura",
    color: "#ff5a1e",
    secondaryColor: "#fff3b0",
    defaultDeploy: "caster",
    persistent: true,
  },
  {
    id: "fire_aura",
    name: "Fire Aura",
    label: "Fire Aura",
    category: "fire",
    kind: "aura",
    color: "#ff6b35",
    secondaryColor: "#ffaa44",
    defaultDeploy: "caster",
    persistent: true,
  },
  {
    id: "cleave_arc",
    name: "Cleave Arc",
    label: "Cleave Arc",
    category: "warrior",
    kind: "impact",
    color: "#ef4444",
    defaultDeploy: "auto",
  },
  {
    id: "piercing_arrow",
    name: "Piercing Arrow",
    label: "Piercing Arrow",
    category: "ranger",
    kind: "projectile",
    color: "#10b981",
    defaultDeploy: "dummy",
  },
  {
    id: "arcane_nova",
    name: "Arcane Nova",
    label: "Arcane Nova",
    category: "arcane",
    kind: "particle",
    color: "#b06bff",
    secondaryColor: "#d8b4fe",
    defaultDeploy: "caster",
  },
];

export function vfxCatalogById(id: string): VfxCatalogEntry | undefined {
  return VFX_CATALOG.find((e) => e.id === id);
}