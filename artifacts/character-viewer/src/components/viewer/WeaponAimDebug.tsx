/**
 * Weapon aim + hit-volume debug overlay for the Warlords viewer.
 * Toggle via weaponAim.showDebug (Weapon panel).
 */
import { useEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  impactWindowActive,
  itemCombatForWeaponType,
  type ItemCombatProfile,
} from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { WeaponDamageRole, WeaponType } from "../../types/weapons";
import { capsuleEndsFromTip, volumeParams } from "../../utils/hitVolume";

export type AimCloneEntry = {
  clone: THREE.Object3D;
  role: "primary" | "secondary" | "stow";
  damageRole?: WeaponDamageRole;
  weaponType?: WeaponType;
  tip?: THREE.Vector3;
  edge?: THREE.Vector3;
  gripQuat: THREE.Quaternion;
  impactLive?: boolean;
  hitProfile?: ItemCombatProfile;
};

export function WeaponAimDebug({
  modelObj,
  clonesRef,
}: {
  modelObj: THREE.Group;
  clonesRef: MutableRefObject<AimCloneEntry[]>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRef = useRef<THREE.Mesh>(null);
  const tipRef = useRef<THREE.Mesh>(null);
  const socketLRef = useRef<THREE.Mesh>(null);
  const socketRRef = useRef<THREE.Mesh>(null);
  const capsuleRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);

  const arrow = useMemo(
    () =>
      new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(),
        0.25,
        0xff4040,
      ),
    [],
  );
  const lineObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6), 3),
    );
    const l = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({
        color: 0xffcc00,
        transparent: true,
        opacity: 0.8,
      }),
    );
    l.frustumCulled = false;
    return l;
  }, []);

  useEffect(() => {
    [arrow.line.material, arrow.cone.material, lineObj.material].forEach((m) => {
      (m as THREE.Material).depthTest = false;
    });
    arrow.renderOrder = 999;
    lineObj.renderOrder = 999;
    return () => {
      arrow.dispose();
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [arrow, lineObj]);

  const _t = useRef(new THREE.Vector3());
  const _tip = useRef(new THREE.Vector3());
  const _edge = useRef(new THREE.Vector3());
  const _nm = useRef(new THREE.Matrix3());
  const _capA = useRef(new THREE.Vector3());
  const _capB = useRef(new THREE.Vector3());
  const _capMid = useRef(new THREE.Vector3());
  const _capDir = useRef(new THREE.Vector3());
  const _qCap = useRef(new THREE.Quaternion());
  const _up = useRef(new THREE.Vector3(0, 1, 0));

  useFrame(() => {
    const aim = useCharacterStore.getState().weaponAim;
    const animProgress = useCharacterStore.getState().animProgress;
    const on = aim.showDebug;
    if (groupRef.current) groupRef.current.visible = on;
    arrow.visible = on;
    lineObj.visible = on;
    if (!on) return;

    modelObj.updateWorldMatrix(true, false);
    _t.current
      .set(aim.side, aim.height, aim.forward)
      .applyMatrix4(modelObj.matrixWorld);
    if (targetRef.current) targetRef.current.position.copy(_t.current);

    let foundL: THREE.Object3D | null = null;
    let foundR: THREE.Object3D | null = null;
    modelObj.traverse((o) => {
      if (o.name === "Bip001_L_Hand" || o.name === "Bip001 L Hand") foundL = o;
      if (o.name === "Bip001_R_Hand" || o.name === "Bip001 R Hand") foundR = o;
    });
    if (socketLRef.current) {
      socketLRef.current.visible = !!foundL;
      if (foundL) foundL.getWorldPosition(socketLRef.current.position);
    }
    if (socketRRef.current) {
      socketRRef.current.visible = !!foundR;
      if (foundR) foundR.getWorldPosition(socketRRef.current.position);
    }

    const entry = clonesRef.current.find(
      (e) =>
        e.role === "primary" &&
        e.tip &&
        e.edge &&
        e.damageRole &&
        e.damageRole !== "none",
    );
    if (entry?.tip && entry.edge) {
      const clone = entry.clone;
      clone.updateWorldMatrix(true, false);
      _tip.current.copy(entry.tip).applyMatrix4(clone.matrixWorld);
      _edge.current
        .copy(entry.edge)
        .applyMatrix3(_nm.current.getNormalMatrix(clone.matrixWorld))
        .normalize();

      if (tipRef.current) {
        tipRef.current.visible = true;
        tipRef.current.position.copy(_tip.current);
      }
      arrow.visible = true;
      arrow.position.copy(_tip.current);
      arrow.setDirection(_edge.current);
      arrow.setLength(Math.max(_tip.current.distanceTo(_t.current) * 0.3, 0.08));

      const lp = lineObj.geometry.attributes.position as THREE.BufferAttribute;
      lp.setXYZ(0, _tip.current.x, _tip.current.y, _tip.current.z);
      lp.setXYZ(1, _t.current.x, _t.current.y, _t.current.z);
      lp.needsUpdate = true;
      lineObj.visible = true;

      const profile =
        entry.hitProfile ??
        itemCombatForWeaponType(entry.weaponType ?? "sword");
      const { length, radius } = volumeParams(profile.hitVolume);
      const live =
        entry.impactLive ??
        impactWindowActive(animProgress / 100, profile.impact);

      if (labelRef.current) {
        labelRef.current.textContent = live
          ? `IMPACT ${Math.round(profile.impact.start * 100)}–${Math.round(profile.impact.end * 100)}%`
          : `window ${Math.round(profile.impact.start * 100)}–${Math.round(profile.impact.end * 100)}% · t=${Math.round(animProgress)}%`;
        labelRef.current.style.color = live ? "#ff4466" : "#cc8899";
      }

      if (capsuleRef.current) {
        // Grip = weapon clone origin (hand socket); tip = authored/auto tip.
        clone.getWorldPosition(_capA.current);
        capsuleEndsFromTip(
          _tip.current,
          _edge.current,
          length,
          _capA.current,
          _capB.current,
          _capA.current,
        );
        _capMid.current
          .copy(_capA.current)
          .add(_capB.current)
          .multiplyScalar(0.5);
        _capDir.current.copy(_capB.current).sub(_capA.current);
        const len = Math.max(0.01, _capDir.current.length());
        _capDir.current.normalize();
        _qCap.current.setFromUnitVectors(_up.current, _capDir.current);
        capsuleRef.current.visible = true;
        capsuleRef.current.position.copy(_capMid.current);
        capsuleRef.current.quaternion.copy(_qCap.current);
        // Base capsuleGeometry args={[0.05, 0.1]} → cylindrical height 0.1 + caps.
        // Total visual length ≈ 0.2 at scale 1; scale Y so cylinder spans grip→tip.
        capsuleRef.current.scale.set(radius / 0.05, len / 0.2, radius / 0.05);
        const mat = capsuleRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(live ? "#ff2244" : "#884444");
        mat.opacity = live ? 0.55 : 0.22;
      }
    } else {
      if (tipRef.current) tipRef.current.visible = false;
      arrow.visible = false;
      lineObj.visible = false;
      if (capsuleRef.current) capsuleRef.current.visible = false;
      if (labelRef.current) labelRef.current.textContent = "";
    }
  });

  return (
    <group ref={groupRef}>
      <mesh ref={targetRef}>
        <sphereGeometry args={[0.05, 14, 14]} />
        <meshBasicMaterial
          color="#36e0ff"
          transparent
          opacity={0.85}
          depthTest={false}
        />
      </mesh>
      <mesh ref={tipRef} visible={false}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshBasicMaterial color="#ffcc00" depthTest={false} />
      </mesh>
      <mesh ref={socketLRef} visible={false}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshBasicMaterial
          color="#66ff99"
          transparent
          opacity={0.7}
          depthTest={false}
        />
      </mesh>
      <mesh ref={socketRRef} visible={false}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshBasicMaterial
          color="#66ff99"
          transparent
          opacity={0.7}
          depthTest={false}
        />
      </mesh>
      <mesh ref={capsuleRef} visible={false} renderOrder={998}>
        <capsuleGeometry args={[0.05, 0.1, 4, 8]} />
        <meshBasicMaterial
          color="#ff2244"
          transparent
          opacity={0.4}
          depthTest={false}
        />
      </mesh>
      <primitive object={arrow} />
      <primitive object={lineObj} />
      <Html style={{ pointerEvents: "none" }} position={[0, 2.15, 0]} center>
        <div
          ref={labelRef}
          style={{
            font: "600 11px/1.2 ui-monospace, monospace",
            textShadow: "0 1px 2px #000",
            whiteSpace: "nowrap",
            color: "#cc8899",
          }}
        />
      </Html>
    </group>
  );
}
