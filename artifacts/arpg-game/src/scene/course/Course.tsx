import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolveAssetUrl, assetLoadError } from "@workspace/character-kit";
import { CollisionWorld } from "./collision";
import { buildNavGrid, type NavGrid } from "./navmesh";
import { courseRefs } from "../worldRefs";
import {
  getCourseState,
  subscribeCourseState,
  setNavGrid,
} from "./courseStore";
import { CourseDebug } from "./CourseDebug";

const COURSE_URL = "/assets/grudges/course/obstacle-course.glb";

// Headroom the AI needs to stand in a navmesh cell.
const NAV_HEADROOM = 1.7;
// Navmesh sampling resolution (world units per cell) and a hard cell-count cap.
const NAV_CELL = 0.6;
const NAV_MAX_CELLS = 30000;

interface CourseProps {
  onError?: (message: string) => void;
}

export function Course({ onError }: CourseProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Group | null>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const collisionRef = useRef<CollisionWorld | null>(null);
  const [scene, setScene] = useState<THREE.Group | null>(null);

  const { transform, debug, navGrid } = useSyncExternalStore(
    subscribeCourseState,
    getCourseState,
    getCourseState,
  );

  // Load the course GLB once. Generic SketchUp meshes ("Material2") get one
  // shared matte material so they render predictably under the lab lights and a
  // wireframe toggle is trivial.
  useEffect(() => {
    if (!transform.enabled || sceneRef.current) return;
    let cancelled = false;
    const url = resolveAssetUrl(COURSE_URL);
    const mat = new THREE.MeshStandardMaterial({
      color: "#6b7280",
      roughness: 1,
      metalness: 0,
    });
    materialRef.current = mat;
    new GLTFLoader().load(
      url,
      (gltf) => {
        if (cancelled) return;
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.material = mat;
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        sceneRef.current = gltf.scene;
        setScene(gltf.scene);
      },
      undefined,
      (err) => {
        if (!cancelled) onError?.(assetLoadError(url, err).message);
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transform.enabled]);

  // Apply the (tunable) transform, then (re)build the collision world + navmesh.
  // Runs whenever the transform changes or the scene first loads.
  useEffect(() => {
    const g = groupRef.current;
    const s = sceneRef.current;
    if (!g || !s || !transform.enabled) return;

    g.scale.setScalar(transform.scale);
    g.position.set(transform.posX, transform.posY, transform.posZ);
    g.rotation.y = (transform.yawDeg * Math.PI) / 180;
    g.updateWorldMatrix(true, true);

    collisionRef.current?.dispose();
    const cw = new CollisionWorld(g);
    collisionRef.current = cw;
    courseRefs.collision = cw;

    setNavGrid(buildCourseNavGrid(g, cw));

    return () => {
      if (courseRefs.collision === cw) courseRefs.collision = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scene,
    transform.enabled,
    transform.scale,
    transform.posX,
    transform.posY,
    transform.posZ,
    transform.yawDeg,
  ]);

  // Wireframe collision-debug toggle.
  useEffect(() => {
    if (materialRef.current) materialRef.current.wireframe = debug.showCollision;
  }, [debug.showCollision]);

  // Full teardown on unmount.
  useEffect(() => {
    return () => {
      collisionRef.current?.dispose();
      collisionRef.current = null;
      courseRefs.collision = null;
      setNavGrid(null);
      const s = sceneRef.current;
      if (s) {
        s.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        });
      }
      materialRef.current?.dispose();
    };
  }, []);

  if (!transform.enabled) return null;

  return (
    <>
      <group ref={groupRef}>{scene && <primitive object={scene} />}</group>
      <CourseDebug navGrid={navGrid} />
    </>
  );
}

// Sample the collision world from above on a uniform grid over the course
// footprint to derive a walkable navmesh. CPU raycasting → headless-safe.
function buildCourseNavGrid(
  group: THREE.Object3D,
  cw: CollisionWorld,
): NavGrid | null {
  const box = new THREE.Box3().setFromObject(group);
  if (!isFinite(box.min.x) || box.isEmpty()) return null;
  const pad = NAV_CELL;
  const minX = box.min.x - pad;
  const maxX = box.max.x + pad;
  const minZ = box.min.z - pad;
  const maxZ = box.max.z + pad;
  // Guard against a pathological (e.g. huge-scale) grid.
  const approx =
    ((maxX - minX) / NAV_CELL) * ((maxZ - minZ) / NAV_CELL);
  const cell = approx > NAV_MAX_CELLS
    ? Math.sqrt(((maxX - minX) * (maxZ - minZ)) / NAV_MAX_CELLS)
    : NAV_CELL;
  const fromY = box.max.y + 1;
  return buildNavGrid({
    minX,
    maxX,
    minZ,
    maxZ,
    cell,
    minHeadroom: NAV_HEADROOM,
    sample: (x, z) => {
      const gy = cw.groundY(x, z, fromY);
      if (gy == null) return { groundY: null, headroom: 0 };
      return { groundY: gy, headroom: cw.headroom(x, z, gy) };
    },
  });
}
