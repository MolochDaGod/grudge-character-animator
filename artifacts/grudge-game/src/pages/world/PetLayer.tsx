import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadForm, skinnedBounds } from "./formFit";
import { applyToonMaterials, DEFAULT_TOON } from "./formToon";
import { resolveClip } from "./forms";
import { playerPos } from "./worldStore";
import { usePetStore } from "./petStore";
import { usePanelStore } from "@/state/panelStore";
import { PET_CATALOG, resolvePetModelUrl, type PetId } from "./pets";

// ── Follow-behaviour tuning ─────────────────────────────────────────────────
const REST_DIST = 2.0; // stop this far from the hero (no overlap)
const RUN_DIST = 6.5; // sprint to catch up beyond this gap
const WALK_SPEED = 3.0; // m/s while trotting in
const RUN_SPEED = 7.5; // m/s while sprinting to catch up
const TURN_RATE = 9; // rad/s heading lerp toward travel direction

type Gait = "idle" | "walk" | "run";

/**
 * Cosmetic, world-space follower clone of a pet (no Rapier body / collider —
 * mounted OUTSIDE <Physics> like GrassField). Loads the selected pet's GLB
 * (shared cache via formFit), fits it to a companion-sized box on the ground,
 * cel-shades it (keeping baked textures), then each frame trails the live
 * `playerPos` singleton: it walks/runs toward the hero, stops at REST_DIST, and
 * faces its travel direction. Idle / walk / run crossfade from the closing
 * distance. Real visuals need a GPU browser (unverifiable in the sandbox).
 */
function PetFollower({ petId }: { petId: PetId }) {
  const cfg = PET_CATALOG[petId];

  // Top-level world-space group we position + yaw each frame.
  const wrapRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const locoRef = useRef<Record<Gait, THREE.AnimationAction | null>>({
    idle: null,
    walk: null,
    run: null,
  });
  const gaitRef = useRef<Gait>("idle");
  const rootRef = useRef<THREE.Group | null>(null);
  const toonMatsRef = useRef<THREE.Material[]>([]);
  const yawRef = useRef(0);
  const spawnedRef = useRef(false);
  const [ready, setReady] = useState(false);

  // ── Load + assemble the pet (re-runs when the selected pet changes) ──────────
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    spawnedRef.current = false;
    const wrap = wrapRef.current;
    if (!wrap) return;

    loadForm(resolvePetModelUrl(petId))
      .then(({ scene, clips }) => {
        if (cancelled || !wrapRef.current) return;
        const wrapper = wrapRef.current;

        if (rootRef.current) {
          wrapper.remove(rootRef.current);
          rootRef.current = null;
        }

        // Fit: scale to the configured longest-axis size, feet on y=0, centred on
        // x/z, nose to +Z (cancel the GLB's native forward). Facing is owned by the
        // wrapper yaw — unlike the worge forms, the pet is NOT parented to the
        // humanoid facing group, so we do NOT bake the MODEL_FORWARD_OFFSET here.
        const root = cloneSkinned(scene) as THREE.Group;
        const box = skinnedBounds(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = cfg.fit / maxDim;
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        root.rotation.y = -THREE.MathUtils.degToRad(cfg.forwardDeg ?? 0);
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        toonMatsRef.current.forEach((m) => m.dispose());
        toonMatsRef.current = applyToonMaterials(root, DEFAULT_TOON);

        wrapper.add(root);
        rootRef.current = root;

        const mixer = new THREE.AnimationMixer(root);
        mixerRef.current = mixer;

        const names = clips.map((c) => c.name);
        const findAction = (want: string): THREE.AnimationAction | null => {
          const n = resolveClip(want, names);
          const clip = n ? clips.find((c) => c.name === n) : null;
          return clip ? mixer.clipAction(clip) : null;
        };

        const idle = findAction(cfg.idleClip) ?? (clips[0] ? mixer.clipAction(clips[0]) : null);
        const walk = findAction(cfg.walkClip) ?? idle;
        const run = findAction(cfg.runClip) ?? walk;
        locoRef.current = { idle, walk, run };
        gaitRef.current = "idle";
        if (idle) {
          idle.reset();
          idle.enabled = true;
          idle.setEffectiveWeight(1);
          idle.play();
        }

        setReady(true);
      })
      .catch((err) => {
        console.error("PetLayer load error", petId, err);
      });

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      locoRef.current = { idle: null, walk: null, run: null };
      if (rootRef.current && wrap) wrap.remove(rootRef.current);
      rootRef.current = null;
      toonMatsRef.current.forEach((m) => m.dispose());
      toonMatsRef.current = [];
    };
  }, [petId, cfg.fit, cfg.forwardDeg, cfg.idleClip, cfg.walkClip, cfg.runClip]);

  // ── Per-frame: trail the hero, pick gait, face travel, advance mixer ─────────
  useFrame((_, delta) => {
    const wrap = wrapRef.current;
    const mixer = mixerRef.current;
    if (!wrap) return;

    // On first ready frame, drop the pet beside the hero so it doesn't streak in
    // from the world origin.
    if (ready && !spawnedRef.current) {
      wrap.position.set(playerPos.x + 1.4, 0, playerPos.z + 1.4);
      spawnedRef.current = true;
    }

    const dx = playerPos.x - wrap.position.x;
    const dz = playerPos.z - wrap.position.z;
    const dist = Math.hypot(dx, dz);

    let gait: Gait = "idle";
    if (dist > REST_DIST + 0.35) {
      const ndx = dx / (dist || 1);
      const ndz = dz / (dist || 1);
      const run = dist > RUN_DIST;
      gait = run ? "run" : "walk";
      const speed = run ? RUN_SPEED : WALK_SPEED;
      const step = Math.min(dist - REST_DIST, speed * delta);
      wrap.position.x += ndx * step;
      wrap.position.z += ndz * step;

      // Face travel direction (model nose is +Z → yaw = atan2(x, z)).
      const targetYaw = Math.atan2(ndx, ndz);
      let d = targetYaw - yawRef.current;
      d = Math.atan2(Math.sin(d), Math.cos(d)); // shortest arc
      yawRef.current += d * Math.min(1, TURN_RATE * delta);
      wrap.rotation.y = yawRef.current;
    }

    // Crossfade locomotion to the closing gait.
    if (gait !== gaitRef.current) {
      const prev = locoRef.current[gaitRef.current];
      const next = locoRef.current[gait];
      if (next && next !== prev) {
        next.reset();
        next.enabled = true;
        next.setEffectiveWeight(1);
        if (prev) prev.crossFadeTo(next, 0.2, false);
        else next.play();
      }
      gaitRef.current = gait;
    }

    mixer?.update(delta);
  });

  return <group ref={wrapRef} visible={ready} />;
}

/**
 * Mounts the ranger's active beast companion in the 3D world, or nothing when no
 * pet is selected. Keyed by pet id so swapping companions cleanly remounts the
 * follower (fresh clone + mixer; the shared GLB cache makes it instant).
 */
export function PetLayer() {
  const petId = usePetStore((s) => s.selectedPetId);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  // The companion is the ranger's class signature — only spawn it for a ranger
  // loadout. The selection still persists, so switching back to ranger restores
  // the pet without re-picking (the picker HUD owns clearing it via Dismiss).
  const isRanger =
    selectedLoadout.kind === "class" && selectedLoadout.classId === "ranger";
  if (!petId || !isRanger) return null;
  return <PetFollower key={petId} petId={petId} />;
}
