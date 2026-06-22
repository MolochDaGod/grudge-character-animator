import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import {
  getCourseState,
  subscribeCourseState,
} from "./courseStore";
import { VOLUME_COLORS } from "./volumes";
import type { NavGrid } from "./navmesh";
import {
  cellCenterX,
  cellCenterZ,
} from "./navmesh";

interface CourseDebugProps {
  navGrid: NavGrid | null;
}

export function CourseDebug({ navGrid }: CourseDebugProps) {
  const { volumes, debug, selectedId } = useSyncExternalStore(
    subscribeCourseState,
    getCourseState,
    getCourseState,
  );

  return (
    <>
      {debug.showVolumes &&
        volumes.map((v) => (
          <mesh
            key={v.id}
            position={v.pos}
            rotation={[0, (v.yawDeg * Math.PI) / 180, 0]}
          >
            <boxGeometry args={v.size} />
            <meshBasicMaterial
              color={VOLUME_COLORS[v.kind]}
              wireframe
              transparent
              opacity={selectedId === v.id ? 1 : 0.5}
            />
          </mesh>
        ))}
      {debug.showNavmesh && navGrid && <NavmeshViz grid={navGrid} />}
    </>
  );
}

function NavmeshViz({ grid }: { grid: NavGrid }) {
  const ref = useRef<THREE.InstancedMesh | null>(null);

  const count = grid.walkableCount;
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(grid.cell * 0.9, grid.cell * 0.9);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [grid.cell]);

  useEffect(() => () => geom.dispose(), [geom]);

  useEffect(() => {
    const inst = ref.current;
    if (!inst) return;
    const m = new THREE.Matrix4();
    let i = 0;
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const idx = r * grid.cols + c;
        if (!grid.walkable[idx]) continue;
        const y = grid.height[idx];
        if (!isFinite(y)) continue;
        m.makeTranslation(
          cellCenterX(grid, c),
          y + 0.03,
          cellCenterZ(grid, r),
        );
        inst.setMatrixAt(i, m);
        i++;
      }
    }
    inst.count = i;
    inst.instanceMatrix.needsUpdate = true;
  }, [grid]);

  if (count === 0) return null;

  return (
    <instancedMesh ref={ref} args={[geom, undefined, count]}>
      <meshBasicMaterial
        color="#22d3ee"
        transparent
        opacity={0.35}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </instancedMesh>
  );
}
