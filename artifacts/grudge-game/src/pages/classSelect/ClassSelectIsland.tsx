import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { PirateIslandBackdrop } from "./PirateIslandBackdrop";

/** Full-screen WebGL layer behind the 2D class-selector UI. */
export function ClassSelectIsland() {
  return (
    <Canvas
      className="gw-sel-canvas"
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      dpr={[1, 1.75]}
      camera={{ position: [10, 5, 12], fov: 42, near: 0.1, far: 80 }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <Suspense fallback={null}>
        <PirateIslandBackdrop />
      </Suspense>
    </Canvas>
  );
}