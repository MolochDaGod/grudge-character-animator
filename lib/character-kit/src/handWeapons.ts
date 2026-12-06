// ── Hand-container weapon attach (Craftpix and any container-space GLB) ──────
//
// Toon RTS kits hold weapons as rigid children of three containers:
//   R_hand_container   one- and two-handed melee, crossbows
//   L_hand_container   bows and staffs
//   L_shield_container shields
// A weapon GLB authored in container space (blade +X, flat Y, grip at origin)
// is added under its container with an identity transform, so it inherits the
// kit's scale and follows every animation exactly like the built-in meshes.
// Equipping hides the kit's own weapon in the same group; detaching restores it.

import * as THREE from "three";
import { createGltfLoader, resolveAssetUrl, assetLoadError } from "./assetBase";
import type { EquipGroup } from "./equipmentManager";

export type HandContainer = "R_hand_container" | "L_hand_container" | "L_shield_container";

export interface HandWeaponSpec {
  id: string;
  url: string;
  attach: HandContainer;
  /** Kit weapon group to hide while this weapon is held. */
  group: Extract<EquipGroup, "weapon_r" | "weapon_l" | "shield">;
  /** "twohand" also clears the shield arm so the haft doesn't run through a shield. */
  slot?: "mainhand" | "offhand" | "twohand";
}

const cache = new Map<string, Promise<THREE.Object3D>>();

function loadTemplate(url: string): Promise<THREE.Object3D> {
  const full = resolveAssetUrl(url);
  let p = cache.get(full);
  if (!p) {
    p = createGltfLoader()
      .loadAsync(full)
      .then((g) => {
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.castShadow = true;
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat?.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        });
        return g.scene;
      })
      .catch((e) => {
        cache.delete(full);
        throw assetLoadError(full, e);
      });
    cache.set(full, p);
  }
  return p;
}

function findContainer(root: THREE.Object3D, name: HandContainer): THREE.Object3D | null {
  return root.getObjectByName(name) ?? root.getObjectByName(name.replace(/_/g, " ")) ?? null;
}

/** Remembers what was attached so it can be swapped or removed cleanly. */
export class HandWeaponRig {
  private held = new Map<HandContainer, { spec: HandWeaponSpec; node: THREE.Object3D; hidden: THREE.Object3D[] }>();

  constructor(private root: THREE.Object3D) {}

  heldIds(): string[] {
    return [...this.held.values()].map((h) => h.spec.id);
  }

  isHeld(id: string): boolean {
    return this.heldIds().includes(id);
  }

  async equip(spec: HandWeaponSpec): Promise<THREE.Object3D> {
    const container = findContainer(this.root, spec.attach);
    if (!container) throw new Error(`${spec.attach} not found on this kit`);
    const template = await loadTemplate(spec.url);
    this.detach(spec.attach);
    const twoHand = spec.slot === "twohand";
    if (twoHand) this.detach("L_shield_container");
    if (spec.attach === "L_shield_container") {
      for (const [k, h] of this.held) if (h.spec.slot === "twohand") this.detach(k);
    }
    const node = template.clone(true);
    node.name = `craftpix:${spec.id}`;
    node.userData.handWeapon = spec.id;
    container.add(node);
    const hidden: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      const g = o.userData?.equipGroup;
      if ((g === spec.group || (twoHand && g === "shield")) && o.visible && o !== node) {
        o.visible = false;
        hidden.push(o);
      }
    });
    this.held.set(spec.attach, { spec, node, hidden });
    return node;
  }

  /**
   * Hold an already-built object (e.g. a Warlords item fitted at runtime with
   * wrapFitted). Same bookkeeping as equip(): replaces what that container
   * held, hides the kit's own weapon in `group`, clears the shield arm for
   * two-handers.
   */
  equipObject(spec: Omit<HandWeaponSpec, "url">, object: THREE.Object3D): THREE.Object3D {
    const container = findContainer(this.root, spec.attach);
    if (!container) throw new Error(`${spec.attach} not found on this kit`);
    this.detach(spec.attach);
    const twoHand = spec.slot === "twohand";
    if (twoHand) this.detach("L_shield_container");
    if (spec.attach === "L_shield_container") {
      for (const [k, h] of this.held) if (h.spec.slot === "twohand") this.detach(k);
    }
    object.userData.handWeapon = spec.id;
    container.add(object);
    const hidden: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      const g = o.userData?.equipGroup;
      if ((g === spec.group || (twoHand && g === "shield")) && o.visible && o !== object) {
        o.visible = false;
        hidden.push(o);
      }
    });
    this.held.set(spec.attach, { spec: { ...spec, url: "" }, node: object, hidden });
    return object;
  }

  /** Remove the weapon in one container (or all) and show the kit's own again. */
  detach(attach?: HandContainer): void {
    for (const [k, h] of [...this.held]) {
      if (attach && k !== attach) continue;
      h.node.removeFromParent();
      for (const o of h.hidden) o.visible = true;
      this.held.delete(k);
    }
  }

  /** Toggle: equipping the held weapon again takes it off. */
  async toggle(spec: HandWeaponSpec): Promise<boolean> {
    if (this.held.get(spec.attach)?.spec.id === spec.id) {
      this.detach(spec.attach);
      return false;
    }
    await this.equip(spec);
    return true;
  }

  dispose(): void {
    this.detach();
  }
}
