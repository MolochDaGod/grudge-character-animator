/**
 * Warlords era 4-character scene — clean rebuild from project (2).json bake.
 *
 * Layers:
 *   0 environment · 1 colliders · 2 characters · 3 vfx · 4 ui helpers
 *
 * Systems:
 *   env → BVH colliders → fans-only motion → 4-slot crew + pirate lords
 *   → deck pathfinding → foot IK → drone camera → Danger Room combat HUD
 *
 * Purges the old monolithic airship cinema spaghetti.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Hammer, ExternalLink } from "lucide-react";
import type { FoundryCrewHero } from "../foundryCrewLoader";
import {
  loadFoundryCrewHero,
  setCrewAnim,
  type LoadedCrew,
} from "../foundryCrewLoader";
import { loadAllPirateLords, type PirateLordDef } from "../pirateLords";
import {
  createCrewAgent,
  updateCrewAgent,
  type CrewAgentState,
  type CrewAnimHint,
} from "../deck/DeckCrewAI";
import type { DeckLocId } from "../deck/DeckLocations";
import { DeckCollisionWorld } from "../deck/DeckCollision";
import type { LordIkHandle } from "../deck/LordFootIk";
import {
  discoverAirshipMotors,
  updateAirshipMotors,
  attachLanternLights,
  flickerLanterns,
  type MotoredMesh,
} from "../airshipMeshMotion";
import {
  createDroneState,
  updateDroneCamera,
  type DroneCameraConfig,
  type DroneCameraState,
} from "../droneCamera";
import { createCinemaPost, type CinemaPostHandle } from "../cinemaPost";
import { FoundryCombatHud } from "../FoundryCombatHud";
import { warlordsForgeEditUrl } from "../../../lib/eraScenePattern";
import {
  applySafeShadowMap,
  createSafeWebGLRenderer,
  disposeSafeWebGL,
} from "../../../lib/safeWebGL";
import { loadWarlordsEraEnv, type WarlordsEraEnv } from "./loadWarlordsEraEnv";
import { WARLORDS_ERA_CONFIG, SLOT_META } from "./WarlordsEraConfig";
import { enableCameraLayers, setSubtreeLayer } from "./layers";
import {
  bindCapeParachuteKeys,
  createCapeParachuteState,
  stepCapeParachute,
} from "../playground/capeParachute";
import {
  nearestTalkable,
  nextGreeting,
  PIRATE_GREETINGS,
  type TalkablePirate,
} from "../playground/pirateTalk";
import {
  spawnPlaygroundBoars,
  updatePlaygroundBoar,
  type PlaygroundBoar,
} from "../playground/playgroundFauna";

export interface WarlordsEraCinemaProps {
  slots: (FoundryCrewHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  /** Enter live play with selected (or first) grudge6 hero */
  onEnterPlay?: () => void;
  className?: string;
  /** Strip title / lord labels (hub parent paints THE GRUDGE) */
  minimalChrome?: boolean;
  showEditButton?: boolean;
  /**
   * When false, parent owns the 4 top circles (Entry hub).
   * Default true so standalone /scene/warlords still shows slots.
   */
  showSlotCircles?: boolean;
  /** Danger Room combat skill HUD — off on My Heroes hub (duplicate chrome). */
  showCombatHud?: boolean;
  /** Captain quarters / enter game bar — off when EntryPage owns bottom HUD. */
  showBottomActions?: boolean;
}

const ANCHOR_TO_LOC: Record<string, DeckLocId> = {
  wheel: "wheel",
  deckToWheel: "quarterdeck",
  stairsMid: "stairs_mid",
  captainEntry: "captain_door",
  stairsA: "stairs_fore",
  stairsB: "stairs_aft",
};

interface SlotRt {
  index: number;
  root: THREE.Group | null;
  crew: LoadedCrew | null;
  lastAnim: CrewAnimHint;
}

export function WarlordsEraCinema({
  slots,
  selectedIndex,
  onSelectSlot,
  onCreateSlot,
  onEnterPlay,
  className = "",
  minimalChrome = false,
  showEditButton = true,
  showSlotCircles = true,
  showCombatHud = true,
  showBottomActions = true,
}: WarlordsEraCinemaProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;
  const [status, setStatus] = useState("Loading Warlords era scene…");
  const [ready, setReady] = useState(false);
  const [lordNames, setLordNames] = useState<string[]>([]);
  const [talkLine, setTalkLine] = useState<string | null>(null);
  const [promptHint, setPromptHint] = useState<string | null>(null);
  const slotsKey = slots.map((s) => s?.id ?? "").join("|");
  const talkTickRef = useRef(0);
  const talkablesRef = useRef<TalkablePirate[]>([]);
  const boarsRef = useRef<PlaygroundBoar[]>([]);
  const capeRef = useRef(createCapeParachuteState(true));
  const playerPosRef = useRef(new THREE.Vector3());
  const lastHintRef = useRef<string | null>(null);
  const waterYRef = useRef(-12);
  const deckMaxYRef = useRef(0);
  const islandFeetRef = useRef<THREE.Vector3[]>([]);

  const runRef = useRef<{
    dispose: () => void;
    setSelection: (i: number | null) => void;
    reload: (s: (FoundryCrewHero | null)[]) => Promise<void>;
  } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let raf = 0;

    const w0 = el.clientWidth || 800;
    const h0 = el.clientHeight || 600;
    const created = createSafeWebGLRenderer({
      antialias: true,
      alpha: false,
      maxPixelRatio: 1.5,
      shadowMapSize: 1024,
    });
    if (!created.ok) {
      setStatus(
        "WebGL blocked or unavailable — hard-refresh this tab (Ctrl+Shift+R) or close other 3D tabs.",
      );
      setReady(false);
      console.error("[WarlordsEra] WebGL create failed:", created.error);
      return;
    }
    const renderer = created.renderer;
    renderer.setSize(w0, h0);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Fallback sky tint until GLB dome loads (camera is *inside* skybox)
    scene.background = new THREE.Color(0x6eb0e0);
    scene.fog = new THREE.FogExp2(0x7eb8e8, 0.0045);

    // near 0.5 m — avoid clipping into character interiors; far set after skyRadius
    const camera = new THREE.PerspectiveCamera(
      WARLORDS_ERA_CONFIG.vfovDeg,
      w0 / h0,
      0.5,
      2500,
    );
    enableCameraLayers(camera);
    // Safe start — replaced when env loads (skybox interior → airship)
    camera.position.set(18, 10, 22);
    camera.lookAt(0, 2, 0);

    // Ambient fill — scene GLB has lights too
    scene.add(new THREE.HemisphereLight(0xb8d4ff, 0x3a2818, 0.55));
    const sun = new THREE.DirectionalLight(0xfff0dd, 1.15);
    sun.position.set(12, 28, 8);
    applySafeShadowMap(sun, 1024);
    scene.add(sun);

    const clock = new THREE.Clock();
    let env: WarlordsEraEnv | null = null;
    let motors: MotoredMesh[] = [];
    let lanterns: THREE.PointLight[] = [];
    let deckCollision: DeckCollisionWorld | null = null;
    let drone: DroneCameraState | null = null;
    let droneCfg: DroneCameraConfig | null = null;
    let cinemaPost: CinemaPostHandle | null = null;
    let agents: CrewAgentState[] = [];
    const slotRuntimes: SlotRt[] = [0, 1, 2, 3].map((i) => ({
      index: i,
      root: null,
      crew: null,
      lastAnim: "idle" as CrewAnimHint,
    }));
    const lordRuntimes: Array<{
      def: PirateLordDef;
      root: THREE.Group | null;
      crew: LoadedCrew | null;
      lastAnim: CrewAnimHint;
      setGait?: (m: boolean, s?: number) => void;
      footIk?: LordIkHandle;
    }> = [];
    let lordAgents: CrewAgentState[] = [];
    const crewRoot = new THREE.Group();
    crewRoot.name = "Characters";
    setSubtreeLayer(crewRoot, "characters");
    scene.add(crewRoot);

    const locWorld = new Map<DeckLocId, THREE.Vector3>();
    const worldPos = (id: DeckLocId) =>
      locWorld.get(id)?.clone() ?? new THREE.Vector3();

    const plantY = (x: number, z: number, fallback: number) => {
      if (!deckCollision) return fallback;
      const gy = deckCollision.groundY(x, z, fallback + 1.8);
      return gy != null ? gy : fallback;
    };

    const setSelection = (idx: number | null) => {
      selectedRef.current = idx;
    };

    const reload = async (next: (FoundryCrewHero | null)[]) => {
      // Clear old crew
      for (const rt of slotRuntimes) {
        rt.crew?.mixer?.stopAllAction();
        if (rt.root) crewRoot.remove(rt.root);
        rt.root = null;
        rt.crew = null;
      }
      agents = [];
      if (!env) return;

      for (let i = 0; i < 4; i++) {
        const hero = next[i];
        const feet = env.slotFeet[i] ?? env.deckOrigin.clone();
        if (!hero) continue;
        try {
          const loaded = await loadFoundryCrewHero(hero);
          if (disposed) return;
          const g = loaded.root;
          setSubtreeLayer(g, "characters");
          g.position.copy(feet);
          g.position.y = plantY(feet.x, feet.z, feet.y);
          crewRoot.add(g);
          slotRuntimes[i] = {
            index: i,
            root: g,
            crew: loaded,
            lastAnim: "idle",
          };
          setCrewAnim(loaded, "idle");
          loaded.mixer?.update(1 / 30);
          // Scale/equip/anim already locked by deployGrudge6 SSOT — measure only, no second fit
          g.updateMatrixWorld(true);
          const hh =
            loaded.heightM ||
            new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).y;
          if (loaded.heightM <= 0 || loaded.root.userData.pipeline === "failed") {
            console.error(`[WarlordsEra] crew slot${i} ${hero.name} deploy FAILED — skipped`);
            g.removeFromParent();
            continue;
          }
          console.info(
            `[WarlordsEra] crew slot${i} ${hero.name} h=${hh.toFixed(2)}m (deployGrudge6)`,
          );
          const homeId =
            (ANCHOR_TO_LOC[WARLORDS_ERA_CONFIG.slotOrder[i]!] as DeckLocId) ||
            "wheel";
          const ag = createCrewAgent({
            slotIndex: i,
            homeId,
            walkSpeed: 1.0 + i * 0.08,
            seed: 100 + i * 17,
          });
          ag.position.copy(g.position);
          agents.push(ag);
        } catch (e) {
          console.warn("[WarlordsEra] crew fail", hero.id, e);
        }
      }
    };

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      cinemaPost?.setSize?.(w, h);
    };
    window.addEventListener("resize", onResize);

    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(crewRoot.children, true);
      if (!hits.length) return;
      let o: THREE.Object3D | null = hits[0]!.object;
      while (o) {
        const idx = slotRuntimes.findIndex((r) => r.root === o);
        if (idx >= 0) {
          onSelectSlot(idx);
          return;
        }
        o = o.parent;
      }
    };
    renderer.domElement.addEventListener("click", onClick);

    const unbindCape = bindCapeParachuteKeys(capeRef.current);
    const onKeyTalk = (ev: KeyboardEvent) => {
      if (ev.code !== "KeyE" || ev.repeat) return;
      const from =
        selectedRef.current != null && slotRuntimes[selectedRef.current]?.root
          ? slotRuntimes[selectedRef.current]!.root!.position
          : playerPosRef.current;
      const near = nearestTalkable(from, talkablesRef.current);
      if (!near) return;
      talkTickRef.current += 1;
      setTalkLine(`${near.name}: ${nextGreeting(near, talkTickRef.current)}`);
      window.setTimeout(() => setTalkLine(null), 5200);
    };
    window.addEventListener("keydown", onKeyTalk);

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const now = performance.now() / 1000;

      // Track selected hero (or camera look target) for talk range + boar threat
      const sel = selectedRef.current;
      if (sel != null && slotRuntimes[sel]?.root) {
        playerPosRef.current.copy(slotRuntimes[sel]!.root!.position);
      } else {
        playerPosRef.current.copy(camera.position);
      }
      const nearTalk = nearestTalkable(playerPosRef.current, talkablesRef.current);
      const hint = nearTalk
        ? `E · Talk to ${nearTalk.name}`
        : capeRef.current.airborne && capeRef.current.capeEquipped
          ? "Hold Space · Cape parachute"
          : "WASD cinema · E talk pirates · jump off deck to water/island";
      if (hint !== lastHintRef.current) {
        lastHintRef.current = hint;
        setPromptHint(hint);
      }

      // Selected hero leave-ship / cape parachute toward water or island
      if (sel != null && slotRuntimes[sel]?.root) {
        const hero = slotRuntimes[sel]!.root!;
        const deckY = deckMaxYRef.current;
        const waterY = waterYRef.current;
        const onDeck = hero.position.y >= deckY - 0.35;
        if (!onDeck || capeRef.current.airborne) {
          const ground = Math.max(waterY, waterYRef.current);
          // Prefer nearest island foot if closer in XZ than water-only
          let landY = ground;
          if (islandFeetRef.current.length) {
            let best = Infinity;
            for (const f of islandFeetRef.current) {
              const d =
                (f.x - hero.position.x) ** 2 + (f.z - hero.position.z) ** 2;
              if (d < best) {
                best = d;
                landY = Math.max(f.y, waterY);
              }
            }
          }
          hero.position.y = stepCapeParachute(
            capeRef.current,
            hero.position.y,
            landY,
            dt,
          );
          if (capeRef.current.glide > 0) {
            const forward = new THREE.Vector3(
              Math.sin(hero.rotation.y),
              0,
              Math.cos(hero.rotation.y),
            );
            hero.position.addScaledVector(forward, capeRef.current.glide * dt);
          }
        } else if (
          capeRef.current.holdingSpace &&
          !capeRef.current.airborne &&
          onDeck
        ) {
          // Tap/hold Space near rail → leap off toward look / -Z bow
          capeRef.current.airborne = true;
          capeRef.current.vy = 3.5;
          hero.position.y += 0.4;
          hero.position.z += Math.cos(hero.rotation.y) * 1.2;
          hero.position.x += Math.sin(hero.rotation.y) * 1.2;
        }
      }

      for (const boar of boarsRef.current) {
        updatePlaygroundBoar(boar, dt, playerPosRef.current);
      }

      if (drone && droneCfg) {
        const shot = updateDroneCamera(drone, droneCfg, dt, t);
        camera.position.lerp(shot.pos, 1 - Math.exp(-3.2 * dt));
        const look = new THREE.Vector3().copy(camera.position);
        // lookAt via temp
        const target = shot.look;
        const cur = new THREE.Vector3();
        camera.getWorldDirection(cur);
        const desired = target.clone().sub(camera.position).normalize();
        const blended = cur.lerp(desired, 1 - Math.exp(-3.2 * dt));
        camera.lookAt(camera.position.clone().add(blended));
        // simpler: direct lookAt with damp
        camera.lookAt(target);
      }

      updateAirshipMotors(motors, t);
      flickerLanterns(lanterns, t);

      for (const agent of agents) {
        const rt = slotRuntimes[agent.slotIndex];
        const isSelectedAirborne =
          selectedRef.current === agent.slotIndex && capeRef.current.airborne;
        if (!isSelectedAirborne) {
          updateCrewAgent(agent, dt, now, camera.position, worldPos);
          agent.position.y = plantY(
            agent.position.x,
            agent.position.z,
            agent.position.y,
          );
          if (!rt?.root || !rt.crew) continue;
          rt.root.position.copy(agent.position);
          rt.root.rotation.y = agent.yaw;
        } else if (rt?.root) {
          // Airborne selected hero — cape/jump owns XZ/Y; keep agent synced
          agent.position.copy(rt.root.position);
        }
        if (!rt?.root || !rt.crew) continue;
        const want: CrewAnimHint =
          isSelectedAirborne ? "idle" : agent.anim === "walk" ? "walk" : "idle";
        if (rt.lastAnim !== want) {
          setCrewAnim(rt.crew, want);
          rt.lastAnim = want;
        }
        rt.crew.mixer?.update(dt);
      }

      for (let li = 0; li < lordAgents.length; li++) {
        const agent = lordAgents[li]!;
        const rt = lordRuntimes[li];
        if (!rt?.root || !rt.crew) continue;
        updateCrewAgent(agent, dt, now, camera.position, worldPos);
        agent.position.y = plantY(
          agent.position.x,
          agent.position.z,
          agent.position.y,
        );
        rt.root.position.copy(agent.position);
        rt.root.rotation.y = agent.yaw;
        const want: CrewAnimHint = agent.anim === "walk" ? "walk" : "idle";
        const moving = want === "walk";
        if (rt.setGait) {
          rt.setGait(moving, moving ? 0.5 : 0);
          rt.lastAnim = want;
        } else if (rt.lastAnim !== want) {
          setCrewAnim(rt.crew, want);
          rt.lastAnim = want;
        }
        if (rt.footIk?.valid) {
          if (moving && rt.crew.walkAction)
            rt.footIk.setWalkAction(rt.crew.walkAction);
          else if (rt.crew.idleAction)
            rt.footIk.setWalkAction(rt.crew.idleAction);
          rt.footIk.beforeAnim(dt);
        }
        rt.crew.mixer?.update(dt);
        if (rt.footIk?.valid) rt.footIk.afterAnim(dt, moving);
      }

      if (cinemaPost) cinemaPost.render(dt);
      else renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };

    void createCinemaPost(renderer, scene, camera, w0, h0).then((p) => {
      if (disposed || !p) return;
      cinemaPost = p;
      cinemaPost.setTransition?.(0.3);
    });

    setStatus("Loading project scene…");
    void loadWarlordsEraEnv()
      .then(async (e) => {
        if (disposed) return;
        env = e;
        scene.add(e.root);

        // Deck graph world positions
        for (const [aid, locId] of Object.entries(ANCHOR_TO_LOC)) {
          const a = e.anchors.get(aid as never);
          if (a) locWorld.set(locId, a.feet.clone());
        }

        // BVH colliders — helpers stay invisible (layer 1; camera never enables colliders)
        deckCollision = new DeckCollisionWorld(e.ship, { includeHelpers: true });
        scene.add(deckCollision.helperRoot);
        setSubtreeLayer(deckCollision.helperRoot, "colliders");
        // Belt-and-suspenders: never show helper / merged collider meshes
        deckCollision.helperRoot.visible = false;
        deckCollision.helperRoot.traverse((o) => {
          o.visible = false;
        });

        // Fans only
        motors = discoverAirshipMotors(e.ship);
        lanterns = attachLanternLights(e.ship);

        // SI drone — camBand from buildSiDeckShots (2 m human / ~22 m deck)
        const band = e.camBand;
        droneCfg = {
          deckOrigin: e.deckOrigin.clone(),
          lookAt: e.lookAt.clone(),
          deckY: band.deckY,
          maxRadius: band.maxRadius,
          minHeight: band.minHeight,
          maxHeight: band.maxHeight,
          intro: e.intro,
          establish: e.establish,
          nearRadius: band.nearRadius,
          farRadius: band.farRadius,
          nearHeight: band.nearHeight,
          farHeight: band.farHeight,
          minSubjectDist: band.minSubjectDist,
        };
        drone = createDroneState(droneCfg);
        // Start *inside skybox*, looking at airship (full hull + deck crew + pirates)
        camera.position.copy(e.intro.pos);
        camera.near = 0.5;
        camera.far = Math.max(e.skyRadius * 3.2, 600);
        camera.fov = WARLORDS_ERA_CONFIG.vfovDeg;
        camera.updateProjectionMatrix();
        camera.lookAt(e.intro.look);
        // Soft fog so sky reads depth without hiding the ship
        if (scene.fog && scene.fog instanceof THREE.FogExp2) {
          scene.fog.density = Math.min(0.006, 1.2 / Math.max(e.skyRadius, 40));
        }
        console.info(
          `[WarlordsEra] skybox cam → airship start=(${e.intro.pos.x.toFixed(1)},${e.intro.pos.y.toFixed(1)},${e.intro.pos.z.toFixed(1)}) look=(${e.intro.look.x.toFixed(1)},${e.intro.look.y.toFixed(1)},${e.intro.look.z.toFixed(1)}) skyR=${e.skyRadius.toFixed(0)} farR=${band.farRadius.toFixed(1)} minDist=${band.minSubjectDist.toFixed(1)}m`,
        );

        setStatus("Boarding crew…");
        await reload(slots);
        if (disposed) return;

        // Pirate lords
        setStatus("Boarding Pirate Lords…");
        try {
          const lords = await loadAllPirateLords();
          if (disposed) return;
          lordAgents = [];
          lordRuntimes.length = 0;
          const names: string[] = [];
          lords.forEach((loaded, i) => {
            names.push(`${loaded.def.name} · ${loaded.def.title}`);
            loaded.attachFootIk?.({
              scene,
              collider: deckCollision?.mergedCollider ?? null,
            });
            const g = loaded.root;
            setSubtreeLayer(g, "characters");
            const home = loaded.def.homeId;
            const spawn = worldPos(home);
            // Station posts sit exact; wanderer starts slightly offset on deck
            if (loaded.def.deckMode !== "station") {
              spawn.x += (i - 1) * 0.55;
            }
            spawn.y = plantY(spawn.x, spawn.z, spawn.y);
            g.position.copy(spawn);
            crewRoot.add(g);
            const ag = createCrewAgent({
              slotIndex: 100 + i,
              homeId: home,
              walkSpeed:
                loaded.def.deckMode === "wander" ? 1.35 : 0.85,
              seed: 900 + i * 41,
              mode: loaded.def.deckMode ?? "wander",
            });
            ag.position.copy(spawn);
            lordAgents.push(ag);
            lordRuntimes.push({
              def: loaded.def,
              root: g,
              crew: loaded,
              lastAnim: "idle",
              setGait: loaded.setGait,
              footIk: loaded.footIk,
            });
            if (loaded.setGait) loaded.setGait(false, 0);
            else setCrewAnim(loaded, "idle");
            loaded.mixer?.update(1 / 30);
            // Log SI height after boarding so scale mistakes are obvious in console
            loaded.root.updateMatrixWorld(true);
            const bb = new THREE.Box3().setFromObject(loaded.root);
            const h = bb.getSize(new THREE.Vector3()).y;
            console.info(
              `[WarlordsEra] lord ${loaded.def.name} h=${h.toFixed(2)}m (target 2.0) @`,
              spawn.x.toFixed(2),
              spawn.y.toFixed(2),
              spawn.z.toFixed(2),
            );
          });
          setLordNames(names);
          talkablesRef.current = lordRuntimes
            .filter((r) => r.root && r.def)
            .map((r) => ({
              id: r.def.id,
              name: r.def.name,
              title: r.def.title,
              root: r.root!,
              lines: PIRATE_GREETINGS[r.def.id] || [],
            }));
          if (e.embeddedPirateNames.length) {
            console.info(
              "[WarlordsEra] bake embedded pirates",
              e.embeddedPirateNames.join(", "),
            );
          }
        } catch (err) {
          console.warn("[WarlordsEra] lords", err);
        }

        // Practice boars on island / off-bow points
        try {
          const faunaRoot = new THREE.Group();
          faunaRoot.name = "PlaygroundFauna";
          setSubtreeLayer(faunaRoot, "characters");
          scene.add(faunaRoot);
          boarsRef.current = await spawnPlaygroundBoars(faunaRoot, e.islandFeet);
          console.info(
            `[WarlordsEra] boars=${boarsRef.current.length} waterY=${e.waterY.toFixed(2)} palms=${e.harvestableNames.length}`,
          );
        } catch (err) {
          console.warn("[WarlordsEra] fauna", err);
        }

        // Cape default on for playground jump tests (model3d capeEnabled later)
        capeRef.current.capeEquipped = true;
        waterYRef.current = e.waterY;
        deckMaxYRef.current = e.deckBox.isEmpty()
          ? e.deckOrigin.y
          : e.deckBox.max.y;
        islandFeetRef.current = e.islandFeet.map((p) => p.clone());

        setStatus("");
        setReady(true);
        console.info(
          "[WarlordsEra] ready playground=env+pirates+talk+boars+cape systems=fans+path+ik",
        );
        raf = requestAnimationFrame(tick);
      })
      .catch((err) => {
        console.error(err);
        setStatus("Failed to load Warlords era scene — bake project GLB?");
      });

    runRef.current = {
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("keydown", onKeyTalk);
        unbindCape();
        renderer.domElement.removeEventListener("click", onClick);
        slotRuntimes.forEach((r) => r.crew?.mixer?.stopAllAction());
        lordRuntimes.forEach((r) => {
          r.crew?.mixer?.stopAllAction();
          r.footIk?.dispose();
        });
        talkablesRef.current = [];
        boarsRef.current = [];
        deckCollision?.dispose();
        try {
          cinemaPost?.dispose();
        } catch {
          /* ignore */
        }
        cinemaPost = null;
        // forceContextLoss — without this Chrome blocks the origin after GPU OOM
        disposeSafeWebGL(renderer);
      },
      setSelection,
      reload,
    };

    return () => {
      runRef.current?.dispose();
      runRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    runRef.current?.setSelection(selectedIndex);
  }, [selectedIndex]);

  useEffect(() => {
    void runRef.current?.reload(slots);
  }, [slotsKey]);

  const selected = selectedIndex != null ? slots[selectedIndex] : null;
  const heroName =
    selected?.name ??
    lordNames[0]?.split("·")[0]?.trim() ??
    "Warlord";
  const targetName =
    lordNames.find((_, i) => i !== (selectedIndex ?? 0))
      ?.split("·")[0]
      ?.trim() ?? "Deck";

  /** First empty slot (prefer captain / slot 4 for create) */
  const emptySlot =
    slots.findIndex((h) => !h) >= 0
      ? (() => {
          const empty = slots
            .map((h, i) => (!h ? i : -1))
            .filter((i) => i >= 0);
          return empty.includes(3) ? 3 : empty[0]!;
        })()
      : 3;

  // When parent hub owns chrome, cinema is canvas-only (no second HUD).
  const anyCinemaChrome =
    showCombatHud ||
    showEditButton ||
    showSlotCircles ||
    !minimalChrome ||
    showBottomActions;

  return (
    <div
      className={`absolute inset-0 w-full h-full overflow-hidden bg-[#6eb0e0] ${className}`}
    >
      <div ref={mountRef} className="absolute inset-0 z-[2]" />

      {showCombatHud && (
        <FoundryCombatHud
          heroName={heroName}
          targetName={targetName}
          className="z-[16]"
        />
      )}

      {showEditButton && (
        <div className="absolute top-3 right-3 z-[20] pointer-events-auto flex flex-col gap-1.5 items-end">
          <button
            type="button"
            onClick={() =>
              window.open(
                warlordsForgeEditUrl(),
                "_blank",
                "noopener,noreferrer",
              )
            }
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-violet-400/50 bg-black/70 hover:bg-violet-600/30 text-violet-100 text-[11px] font-display uppercase tracking-wider"
          >
            <Hammer className="w-3.5 h-3.5" />
            Edit in Forge
            <ExternalLink className="w-3 h-3 opacity-70" />
          </button>
        </div>
      )}

      {/* Title + circles — only for standalone /scene (hub paints its own) */}
      {(!minimalChrome || showSlotCircles) && (
        <div className="absolute top-2 left-0 right-0 z-[25] flex flex-col items-center gap-1 pointer-events-none">
          {!minimalChrome && (
            <>
              <div
                className="font-display text-xl sm:text-3xl font-bold tracking-[0.28em]"
                style={{
                  color: "#e8f0f8",
                  textShadow: "0 2px 12px rgba(0,0,0,0.45)",
                }}
              >
                THE GRUDGE
              </div>
              <p className="text-[10px] uppercase tracking-[0.3em] text-slate-100/80 font-display">
                Warlords airship · 4 hero slots
              </p>
              {lordNames.length > 0 && (
                <p className="text-[9px] text-amber-100/70 font-display max-w-lg text-center px-2">
                  {lordNames.join(" · ")}
                </p>
              )}
            </>
          )}
          {showSlotCircles && (
            <div className="flex gap-3 sm:gap-4 pointer-events-auto px-2 mt-2">
              {SLOT_META.map((st, i) => {
                const hero = slots[i];
                const sel = selectedIndex === i;
                return (
                  <button
                    key={st.id}
                    type="button"
                    title={
                      hero
                        ? `${hero.name} · ${st.role}`
                        : `Empty · ${st.label} · Captain quarters create`
                    }
                    onClick={() => (hero ? onSelectSlot(i) : onCreateSlot(i))}
                    className={
                      "w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center text-[11px] font-bold uppercase transition shadow-lg " +
                      (sel
                        ? "border-amber-400 bg-amber-500/35 text-amber-50 ring-2 ring-amber-300/40"
                        : hero
                          ? "border-sky-400/70 bg-black/55 text-sky-100 hover:border-sky-300"
                          : "border-white/35 bg-black/45 text-white/75 hover:border-amber-300/70")
                    }
                  >
                    {hero ? (
                      <span className="flex flex-col items-center leading-none gap-0.5">
                        <span>{i + 1}</span>
                        <span className="text-[7px] font-normal normal-case opacity-80 max-w-[2.6rem] truncate">
                          {hero.name}
                        </span>
                      </span>
                    ) : (
                      "+"
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showBottomActions && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[18] pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-2">
          <button
            type="button"
            onClick={() => onCreateSlot(emptySlot)}
            className="px-4 py-2 rounded-lg border border-amber-500/50 bg-black/70 hover:bg-amber-900/40 text-amber-100 text-[11px] font-display uppercase tracking-wider"
            title="Enter captain quarters · create a new grudge6 Warlords hero"
          >
            Captain quarters · create
          </button>
          {selected && onEnterPlay && (
            <button
              type="button"
              onClick={() => onEnterPlay()}
              className="px-4 py-2 rounded-lg border border-emerald-500/50 bg-emerald-900/50 hover:bg-emerald-800/60 text-emerald-50 text-[11px] font-display uppercase tracking-wider"
            >
              Enter game · {selected.name}
            </button>
          )}
        </div>
      )}

      {/* Playground prompts — talk / cape (hub chrome can sit above) */}
      {ready && (talkLine || promptHint) && (
        <div
          className={
            "absolute left-1/2 -translate-x-1/2 z-[17] pointer-events-none flex flex-col items-center gap-1.5 max-w-[min(92vw,28rem)] " +
            (showBottomActions ? "bottom-24" : "bottom-20")
          }
        >
          {talkLine && (
            <div className="px-3 py-2 rounded-lg border border-amber-400/40 bg-black/75 text-amber-50 text-sm text-center shadow-lg">
              {talkLine}
            </div>
          )}
          {promptHint && !talkLine && (
            <div className="px-2.5 py-1 rounded bg-black/55 text-sky-100/90 text-[11px] font-display tracking-wide">
              {promptHint}
            </div>
          )}
        </div>
      )}

      {/* Loading pill — always allow; park above hub bottom bar when hub owns chrome */}
      {(status || !ready) && (
        <div
          className={
            "absolute left-1/2 -translate-x-1/2 z-[15] px-3 py-1.5 rounded bg-black/60 text-amber-100/90 text-xs font-display tracking-wide " +
            (anyCinemaChrome && showBottomActions
              ? "bottom-24"
              : "bottom-28")
          }
        >
          {status || "Ready"}
        </div>
      )}
    </div>
  );
}

/** Alias for drop-in replacement of WarlordsAirshipCinema */
export { WarlordsEraCinema as WarlordsAirshipCinema };
