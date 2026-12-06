/**
 * Prefab Lab — local learn surface for grudge6 race kits + 24 race×class prefabs.
 *
 * Unity parity:
 *   - One race kit FBX/GLB
 *   - EquipmentManager: hide all → show mesh_ids (prefabVisuals)
 *   - Race atlas texture (sRGB, flipY=false)
 *   - Unarmed first, then class starting kit
 *
 * Routes: /prefab · /prefabs · /learn
 */
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  HAND_WEAPON_FAMILIES,
  HAND_WEAPON_PACKS,
  HAND_WEAPONS,
  type HandWeaponDef,
  PREFABS,
  PRODUCT_CLASS_IDS,
  prefabVisual,
  type ClassId,
  type GearTintSlot,
  type PrefabCharacter,
  type PrefabRaceId,
} from "@workspace/game-content";
import {
  attachClassFx,
  type ClassFxHandle,
  HandWeaponRig,
  loadRaceKit,
  fleetRaceToKitId,
  type LoadedRaceKit,
  type RaceId,
} from "@workspace/character-kit";
import { SITE_PAGES, ERA_FREE_SLOTS } from "../lib/siteRoutes";
import { WarlordsLinkPanel } from "../components/WarlordsLinkPanel";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { warlordsForgeEditUrl } from "../lib/eraScenePattern";
import { Hammer, ExternalLink, Hand, RefreshCw } from "lucide-react";

const PREFAB_RACES: PrefabRaceId[] = [
  "human",
  "barbarian",
  "dwarf",
  "elf",
  "orc",
  "undead",
];
const PREFAB_CLASSES = PRODUCT_CLASS_IDS;

export function PrefabLabPage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const kitRef = useRef<LoadedRaceKit | null>(null);
  const fxRef = useRef<ClassFxHandle | null>(null);
  const fxOnRef = useRef(true);
  const [fxOn, setFxOn] = useState(true);
  // Pack weapons (Craftpix, Fantasy Armory, Kickin It) on the hand containers; held ids survive reloads.
  const weaponRigRef = useRef<HandWeaponRig | null>(null);
  const heldRef = useRef<string[]>([]);
  const [held, setHeld] = useState<string[]>([]);
  const [cpxFamily, setCpxFamily] = useState<string | null>(null);
  const [cpxMsg, setCpxMsg] = useState("");
  const [cpxPack, setCpxPack] = useState("all");
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    root: THREE.Group;
    dispose: () => void;
  } | null>(null);

  const [raceId, setRaceId] = useState<PrefabRaceId>("human");
  const [classId, setClassId] = useState<ClassId | "unarmed">("unarmed");
  const [liveTint, setLiveTint] = useState<Partial<Record<GearTintSlot, string>>>({});
  const [status, setStatus] = useState("Pick race → unarmed kit loads");
  const [equipInfo, setEquipInfo] = useState<string>("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [slotSummary, setSlotSummary] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const prefab: PrefabCharacter | null =
    classId === "unarmed"
      ? null
      : (PREFABS as PrefabCharacter[]).find(
          (p: PrefabCharacter) => p.raceId === raceId && p.classId === classId,
        ) ?? null;

  const ensureScene = useCallback(() => {
    if (sceneRef.current || !mountRef.current) return sceneRef.current;
    const el = mountRef.current;
    const w = Math.max(el.clientWidth, 4);
    const h = Math.max(el.clientHeight, 4);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a2230);
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 80);
    camera.position.set(0, 1.4, 3.2);
    camera.lookAt(0, 0.9, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xfff0e0, 0.65));
    scene.add(new THREE.HemisphereLight(0xc8e4ff, 0x3a2a1a, 0.7));
    const sun = new THREE.DirectionalLight(0xfff5e0, 1.2);
    sun.position.set(4, 8, 5);
    sun.castShadow = true;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 48),
      new THREE.MeshStandardMaterial({ color: 0x2a3344, roughness: 0.9 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const root = new THREE.Group();
    scene.add(root);

    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      const dt = clock.getDelta();
      kitRef.current?.mixer?.update(dt);
      fxRef.current?.update(dt);
      if (kitRef.current?.root) {
        kitRef.current.root.rotation.y += dt * 0.25;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      const nw = el.clientWidth;
      const nh = el.clientHeight;
      if (nw < 2) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    sceneRef.current = {
      scene,
      camera,
      renderer,
      root,
      dispose: () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
        renderer.dispose();
        el.innerHTML = "";
      },
    };
    return sceneRef.current;
  }, []);

  const reloadKit = useCallback(async () => {
    const host = ensureScene();
    if (!host) return;
    setLoading(true);
    setStatus("Loading race kit…");
    try {
      const kitId = fleetRaceToKitId(raceId) as RaceId;
      const meshIds =
        prefab != null ? prefabVisual(prefab).visibleMeshes : undefined;

      // PLAY: Toon RTS only via deployGrudge6 — never forceAtlas
      const vis = prefab != null ? prefabVisual(prefab) : null;
      const kit = await loadRaceKit(kitId, {
        targetHeight: 1.8,
        unarmed: classId === "unarmed" || !prefab,
        meshIds,
      });

      // Clear previous
      while (host.root.children.length) {
        const c = host.root.children[0]!;
        host.root.remove(c);
      }
      kitRef.current?.mixer?.stopAllAction();
      kitRef.current = kit;
      host.root.add(kit.root);
      fxRef.current?.dispose();
      fxRef.current = prefab ? attachClassFx(kit.root, classId, host.root) : null;
      fxRef.current?.setEnabled(fxOnRef.current);
      weaponRigRef.current?.dispose();
      const rig = new HandWeaponRig(kit.root);
      weaponRigRef.current = rig;
      for (const id of heldRef.current) {
        const w = HAND_WEAPONS.find((x) => x.id === id);
        if (w) await rig.equip(w).catch(() => undefined);
      }
      heldRef.current = rig.heldIds();
      setHeld(heldRef.current);
      const tints = { ...(vis?.pieceTint ?? {}), ...liveTint };
      kit.equipment.applyPieceTints(tints);

      setSourceUrl(kit.sourceUrl);
      setSlotSummary(kit.equipment.getSlotSummary());
      const eq = kit.lastEquip;
      const pipe = (kit.root as { userData?: Record<string, unknown> }).userData || {};
      const contractTag = pipe.warlordsPlayContract
        ? `PLAY · ${String(pipe.importPipeline || "toon-rts-glb")} · ${String(pipe.warlordsPlayContract)}`
        : kit.sourceUrl.includes("toon-rts-characters")
          ? "PLAY · toon-rts-glb"
          : `WARN non-toon · ${kit.sourceUrl.split("/").slice(-2).join("/")}`;
      if (eq) {
        setEquipInfo(
          `${contractTag} · matched ${eq.matched.length}` +
            (eq.missing.length
              ? ` · missing ${eq.missing.length}: ${eq.missing.slice(0, 4).join(", ")}`
              : ""),
        );
      } else {
        setEquipInfo(
          `${contractTag} · slots ${kit.equipment.meshCount} · ${Object.keys(kit.equipment.equipped).join(", ") || "base"}`,
        );
      }
      setStatus(
        prefab
          ? `${prefab.name} · ${prefab.title}`
          : `${raceId} unarmed · Toon RTS play kit`,
      );
    } catch (e) {
      console.error(e);
      const hostClear = sceneRef.current;
      if (hostClear) {
        while (hostClear.root.children.length) {
          hostClear.root.remove(hostClear.root.children[0]!);
        }
      }
      kitRef.current = null;
      setStatus(e instanceof Error ? e.message : "Load failed — no bad fallback");
      setEquipInfo("PURGED: refused non-Toon / load error");
      setSourceUrl("");
      setSlotSummary({});
    } finally {
      setLoading(false);
    }
  }, [raceId, classId, prefab, ensureScene]);

  const toggleHandWeapon = useCallback(async (w: HandWeaponDef) => {
    const rig = weaponRigRef.current;
    if (!rig) return;
    try {
      // Clicking the lit weapon takes it off and the kit's own weapon comes back.
      const on = await rig.toggle(w);
      setCpxMsg(on ? `${w.label} → ${w.attach}` : `${w.label} unequipped`);
    } catch (e) {
      setCpxMsg(e instanceof Error ? e.message : "weapon load failed");
    }
    heldRef.current = rig.heldIds();
    setHeld(heldRef.current);
  }, []);

  useEffect(() => {
    ensureScene();
    void reloadKit();
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
      kitRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void reloadKit();
  }, [raceId, classId, reloadKit]);

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0a0e16] text-slate-100">
      <header className="border-b border-white/10 bg-black/70 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            className="text-[10px] uppercase tracking-wider px-2 py-1 rounded border border-white/15"
          >
            Menu
          </button>
          <div className="leading-tight min-w-0">
            <div className="font-display font-bold tracking-[0.2em] text-sm text-sky-100">
              {SITE_PAGES.prefabLab.title.toUpperCase()}
            </div>
            <div className="text-[9px] text-slate-400 truncate">
              Unity-parity equipment · 6 races × 8 classes · color-edit helm/cloak/mage · free {ERA_FREE_SLOTS}/era create
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void reloadKit()}
            className="flex items-center gap-1 text-[11px] px-2 py-1 rounded border border-white/15 hover:bg-white/5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Reload
          </button>
          <a
            href={warlordsForgeEditUrl()}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[11px] px-2 py-1 rounded border border-violet-500/40 text-violet-100"
          >
            <Hammer className="w-3.5 h-3.5" /> Forge
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/foundry?era=warlords"
            className="text-[11px] px-2 py-1 rounded border border-amber-500/40 text-amber-100"
          >
            Create
          </a>
        </div>
      </header>
      {navOpen && (
        <div className="px-3 py-2 border-b border-white/10 bg-black/90">
          <StudioWorkspaceNav />
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Controls */}
        <aside className="lg:col-span-3 border-r border-white/10 p-3 overflow-y-auto space-y-4">
          <section>
            <h2 className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Race</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {PREFAB_RACES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setLiveTint({});
                    setRaceId(r);
                  }}
                  className={`text-left text-xs px-2 py-1.5 rounded border capitalize ${
                    raceId === r
                      ? "border-sky-400/60 bg-sky-500/15 text-sky-50"
                      : "border-white/10 text-slate-400 hover:border-white/25"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">
              Loadout (equipment)
            </h2>
            <button
              type="button"
              onClick={() => {
                setLiveTint({});
                setClassId("unarmed");
              }}
              className={`w-full flex items-center gap-2 text-left text-xs px-2 py-2 rounded border mb-1.5 ${
                classId === "unarmed"
                  ? "border-lime-400/50 bg-lime-500/15 text-lime-50"
                  : "border-white/10 text-slate-400"
              }`}
            >
              <Hand className="w-4 h-4" /> Unarmed (race only)
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !fxOn;
                setFxOn(next);
                fxOnRef.current = next;
                fxRef.current?.setEnabled(next);
              }}
              title={fxRef.current?.label ?? "Class signature effect"}
              className={`w-full text-left text-[11px] px-2 py-1.5 rounded border mb-1.5 ${
                fxOn ? "border-sky-400/50 bg-sky-500/10 text-sky-100" : "border-white/10 text-slate-500"
              }`}
            >
              Class effect: {fxOn ? "on" : "off (plain model)"}
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              {PREFAB_CLASSES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setLiveTint({});
                    // Clicking the lit option again turns it off (back to unarmed / race only).
                    setClassId(classId === c ? "unarmed" : c);
                  }}
                  className={`text-left text-xs px-2 py-1.5 rounded border capitalize ${
                    classId === c
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-50"
                      : "border-white/10 text-slate-400 hover:border-white/25"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </section>

          <WarlordsLinkPanel getKit={() => kitRef.current} getRig={() => weaponRigRef.current} />

          <section>
            <h2 className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">
              Weapon packs (hand bones)
            </h2>
            <p className="text-[10px] text-slate-500 mb-1.5">
              {HAND_WEAPONS.length} weapons, fitted and sized to the kit's R_hand / L_hand / L_shield
              containers. Click a lit weapon to take it off.
            </p>
            <select
              value={cpxPack}
              onChange={(e) => setCpxPack(e.target.value)}
              className="w-full text-[11px] bg-black/40 border border-white/10 rounded px-1.5 py-1 mb-1.5 text-slate-300"
            >
              <option value="all">All packs</option>
              {Object.entries(HAND_WEAPON_PACKS).map(([k, p]) => (
                <option key={k} value={k}>{p.label}</option>
              ))}
            </select>
            {held.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  weaponRigRef.current?.detach();
                  heldRef.current = [];
                  setHeld([]);
                  setCpxMsg("All pack weapons off");
                }}
                className="w-full text-left text-[11px] px-2 py-1 rounded border border-white/10 text-slate-400 mb-1.5"
              >
                Clear all ({held.length} held)
              </button>
            )}
            <div className="space-y-1">
              {HAND_WEAPON_FAMILIES.map((fam) => {
                const items = HAND_WEAPONS.filter((w) => w.family === fam && (cpxPack === "all" || w.pack === cpxPack));
                if (!items.length) return null;
                const open = cpxFamily === fam;
                const heldHere = items.some((w) => held.includes(w.id));
                return (
                  <div key={fam} className="rounded border border-white/10">
                    <button
                      type="button"
                      onClick={() => setCpxFamily(open ? null : fam)}
                      className={`w-full flex justify-between text-left text-xs px-2 py-1.5 capitalize ${
                        heldHere ? "text-amber-100" : "text-slate-300"
                      }`}
                    >
                      <span>{fam}</span>
                      <span className="text-slate-500">{items.length} {open ? "▾" : "▸"}</span>
                    </button>
                    {open && (
                      <div className="grid grid-cols-2 gap-1 p-1.5 pt-0 max-h-56 overflow-y-auto">
                        {items.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            disabled={loading}
                            onClick={() => void toggleHandWeapon(w)}
                            title={`${w.label} · ${HAND_WEAPON_PACKS[w.pack]?.label ?? w.pack} · ${w.slot} · ${w.tris} tris · ${w.uuid}`}
                            className={`text-[10px] px-1 py-1 rounded border truncate ${
                              held.includes(w.id)
                                ? "border-amber-400/60 bg-amber-500/15 text-amber-50"
                                : "border-white/10 text-slate-400 hover:border-white/25"
                            }`}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {cpxMsg && <p className="text-[10px] text-emerald-400/80 mt-1">{cpxMsg}</p>}
          </section>

          {prefab && (
            <section className="rounded-lg border border-white/10 bg-black/30 p-3 text-xs space-y-2">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">
                Color variants (shared kit meshes)
              </div>
              {(["head", "body", "staff"] as const).map((slot) => {
                const vis = prefabVisual(prefab);
                const hex = liveTint[slot] ?? vis.pieceTint?.[slot] ?? "#ffffff";
                const label = slot === "head" ? "Helm" : slot === "body" ? "Cloak / robe" : "Mage staff";
                return (
                  <label key={slot} className="flex items-center justify-between gap-2">
                    <span className="text-slate-300">{label}</span>
                    <input
                      type="color"
                      value={hex.length === 7 ? hex : "#ffffff"}
                      onChange={(e) => {
                        const next = { ...liveTint, [slot]: e.target.value };
                        setLiveTint(next);
                        const kit = kitRef.current;
                        if (kit) {
                          kit.equipment.applyPieceTints({
                            ...(vis.pieceTint ?? {}),
                            ...next,
                          });
                        }
                      }}
                      className="h-6 w-10 cursor-pointer bg-transparent border-0"
                    />
                  </label>
                );
              })}
              <p className="text-[9px] text-slate-500">
                Atlas multiply only — no remesh. Priest/raider/thief/verduror share family armour.
              </p>
            </section>
          )}

          {prefab && (
            <section className="rounded-lg border border-white/10 bg-black/40 p-3 text-xs space-y-1">
              <div className="font-display text-amber-100">{prefab.name}</div>
              <div className="text-slate-400 italic">{prefab.title}</div>
              <div className="text-[10px] text-slate-500 pt-1 line-clamp-4">{prefab.lore}</div>
              <div className="font-mono text-[9px] text-sky-300/80 pt-1">
                prefab:{prefab.id}
              </div>
            </section>
          )}

          <section className="text-[10px] text-slate-500 space-y-1 border-t border-white/10 pt-3">
            <p>
              <strong className="text-slate-300">Pipeline:</strong> load race kit → atlas →
              EquipmentManager.catalog → hide all → show mesh_ids
            </p>
            <p className="font-mono break-all text-slate-600">{sourceUrl || "—"}</p>
            <p className="text-emerald-400/80">{equipInfo}</p>
          </section>
        </aside>

        {/* Viewport */}
        <section className="lg:col-span-6 relative min-h-[320px]">
          <div ref={mountRef} className="absolute inset-0" />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="px-3 py-1.5 rounded bg-black/70 border border-white/20 text-xs">
                Loading…
              </span>
            </div>
          )}
          <div className="absolute bottom-3 left-3 right-3 text-center text-[11px] font-display tracking-wide text-white/80 drop-shadow">
            {status}
          </div>
        </section>

        {/* Slot catalog */}
        <aside className="lg:col-span-3 border-l border-white/10 p-3 overflow-y-auto">
          <h2 className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">
            Catalogued slots (Unity)
          </h2>
          {Object.keys(slotSummary).length === 0 ? (
            <p className="text-xs text-slate-500">Load a kit to see Units_* slots.</p>
          ) : (
            <ul className="space-y-2">
              {Object.entries(slotSummary).map(([slot, variants]) => (
                <li key={slot} className="text-[11px]">
                  <span className="font-mono text-sky-200/90">{slot}</span>
                  <span className="text-slate-500 ml-1">
                    {variants.join(" ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[10px] text-slate-500 leading-relaxed">
            Same system as Unity Toon_RTS character-select: exclusive armor/weapon groups,
            fuzzy mesh_ids, Bip001 containers (R_hand / L_shield / quiver). Use Foundry to
            create up to {ERA_FREE_SLOTS} free heroes per era for account play.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default PrefabLabPage;
