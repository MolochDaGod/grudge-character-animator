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

export const VFX_CATALOG: VfxCatalogEntry[] = [];

export function vfxCatalogById(id: string): VfxCatalogEntry | undefined {
  return VFX_CATALOG.find((e) => e.id === id);
}