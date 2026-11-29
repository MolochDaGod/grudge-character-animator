/**
 * Attach class identity item: hip tome / satchel / hand FX.
 * Tomes leash 1 m from hip; spell rings hide until hover/cast.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  classItemFor,
  BOOK_SET_TOMES,
  TOME_HIP_LEASH_M,
  type ClassItemDef,
} from "@workspace/game-content";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";

const CDN = "https://assets.grudge-studio.com";

function findNamed(root: THREE.Object3D, names: string[]): THREE.Object3D | null {
  for (const n of names) {
    const o = root.getObjectByName(n);
    if (o) return o;
  }
  return null;
}

function kitRoot(scene: THREE.Scene): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  scene.traverse((o) => {
    if (hit) return;
    if (o.name === "Bip001" || o.name === "Bip001 Pelvis" || o.userData?.grudge6Play) hit = o;
  });
  return hit;
}

export function ClassItemRig() {
  const classId = useGrudgeStore((s) => s.classId);
  const { scene } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const hoverRef = useRef(0);
  const castRef = useRef(0);
  const def = classItemFor(classId);

  useEffect(() => {
    const kit = kitRoot(scene);
    const item = classItemFor(classId);
    if (!kit || !item) return;

    const prev = kit.getObjectByName("class_item_rig");
    if (prev?.parent) prev.parent.remove(prev);

    const g = new THREE.Group();
    g.name = "class_item_rig";
    groupRef.current = g;

    if (item.kind === "hands_fx" && item.hands) {
      applyHandsFx(kit, item);
      return () => clearHandsFx(kit);
    }

    const bone = findNamed(kit, item.bones) || kit;
    bone.add(g);
    g.position.set(0.12, 0.02, 0.04);

    if (item.kind === "satchel") {
      const bag = findNamed(kit, ["Xtra_bag", "WK_Xtra_bag", "BRB_Xtra_bag", "Bone_bag"]);
      if (bag) bag.visible = true;
    }

    if (item.kind === "tome" && item.tomeVariant) {
      const parts = BOOK_SET_TOMES[item.tomeVariant];
      const url = `${CDN}/models/weapons/tomes/tome_${item.tomeVariant}_cast.glb`;
      new GLTFLoader().load(url, (gltf) => {
        const root = gltf.scene;
        root.name = `tome_${item.tomeVariant}`;
        g.add(root);
        root.scale.setScalar(0.28);
        tagRings(root, parts);
      });
    }

    return () => {
      if (g.parent) g.parent.remove(g);
    };
  }, [classId, scene]);

  useFrame((_, dt) => {
    const g = groupRef.current;
    if (!g || !def || def.kind !== "tome") return;
    hoverRef.current = Math.min(1, hoverRef.current + dt * 0.4);
    const fly = 0.08 + hoverRef.current * Math.min(TOME_HIP_LEASH_M, 0.35);
    g.position.y = 0.02 + fly * 0.15;
    g.rotation.y += dt * 0.35;
    const expand = 1 + castRef.current * 0.35;
    g.traverse((o) => {
      if (/Spell/i.test(o.name)) {
        o.visible = hoverRef.current > 0.2 || castRef.current > 0.1;
        o.scale.setScalar(expand);
      }
    });
    castRef.current = Math.max(0, castRef.current - dt * 0.8);
  });

  return null;
}

function tagRings(root: THREE.Object3D, parts: { ring1: string; ring2: string }) {
  root.traverse((o) => {
    if (o.name === parts.ring1 || o.name === parts.ring2) {
      o.userData.tomeRing = true;
      o.visible = false;
    }
  });
}

const _handScale = new WeakMap<THREE.Object3D, THREE.Vector3>();

function applyHandsFx(kit: THREE.Object3D, item: ClassItemDef) {
  const s = item.hands?.scale ?? 1.08;
  const tint = new THREE.Color(item.hands?.tint ?? "#ff6a1a");
  for (const n of item.bones) {
    const b = kit.getObjectByName(n);
    if (!b) continue;
    if (!_handScale.has(b)) _handScale.set(b, b.scale.clone());
    b.scale.setScalar(s);
    b.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat && "emissive" in mat) {
        mat.emissive = tint;
        mat.emissiveIntensity = 0.35;
      }
    });
  }
}

function clearHandsFx(kit: THREE.Object3D) {
  kit.traverse((o) => {
    const orig = _handScale.get(o);
    if (orig) o.scale.copy(orig);
  });
}
