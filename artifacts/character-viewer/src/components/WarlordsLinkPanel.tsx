// ── Grudge Warlords live link panel (Prefab Lab) ─────────────────────────────
//
// Connects the prefab to the live Grudge Warlords catalogs on the ObjectStore:
// pick any of the 868 weapons and it is fitted into the hand container (feed
// model fitted at runtime, or a pre-fitted pack mesh when the feed model is not
// a real weapon); its weapon type's skills list with a play button per skill
// that runs the mapped baked clip; armour sets dress the kit's own armour slots.
// Self-contained so it mounts with one line in any page that has a kit.

import { useCallback, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import {
  ARMOR_SLOT_TO_KIT,
  animPackForWeaponType,
  armorPieces,
  armorSets,
  clipCandidatesForSkill,
  kitVariantForArmor,
  loadWarlordsCatalog,
  skillsForWeaponType,
  SKILL_ROLE_CLIPS,
  warlordsWeaponVisual,
  weaponTypeIdFor,
  type WarlordsArmorItem,
  type WarlordsCatalog,
  type WarlordsSkill,
  type WarlordsWeaponItem,
} from "@workspace/game-content";
import {
  containerForFamily,
  createGltfLoader,
  loadBakedClip,
  wrapFitted,
  type FitFamily,
  type HandWeaponRig,
  type LoadedRaceKit,
} from "@workspace/character-kit";

interface Props {
  getKit: () => LoadedRaceKit | null;
  getRig: () => HandWeaponRig | null;
}

const draco = new DRACOLoader();
draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
const modelCache = new Map<string, Promise<THREE.Object3D>>();
function loadModel(url: string): Promise<THREE.Object3D> {
  let p = modelCache.get(url);
  if (!p) {
    const loader = createGltfLoader();
    loader.setDRACOLoader(draco);
    loader.crossOrigin = "anonymous";
    p = loader.loadAsync(url).then((g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = true;
      });
      return g.scene;
    });
    p.catch(() => modelCache.delete(url));
    modelCache.set(url, p);
  }
  return p.then((s) => s.clone(true));
}

async function firstClip(cands: string[]): Promise<THREE.AnimationClip | null> {
  for (const c of cands) {
    try {
      return await loadBakedClip(c);
    } catch {
      /* next candidate */
    }
  }
  return null;
}

const pill = (on: boolean) =>
  `text-[10px] px-1.5 py-1 rounded border truncate text-left ${
    on ? "border-amber-400/60 bg-amber-500/15 text-amber-50" : "border-white/10 text-slate-400 hover:border-white/25"
  }`;

export function WarlordsLinkPanel({ getKit, getRig }: Props) {
  const [cat, setCat] = useState<WarlordsCatalog | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"weapons" | "armour">("weapons");
  const [category, setCategory] = useState("swords");
  const [held, setHeld] = useState<WarlordsWeaponItem | null>(null);
  const [setName, setSetName] = useState("");
  const [material, setMaterial] = useState("metal");
  const [tier, setTier] = useState(1);
  const [worn, setWorn] = useState<Record<string, string>>({});
  const baseArmour = useRef<Record<string, string> | null>(null);

  const connect = useCallback(async () => {
    setBusy(true);
    setMsg("Loading Grudge Warlords catalogs…");
    try {
      const c = await loadWarlordsCatalog();
      setCat(c);
      setSetName(armorSets(c)[0] ?? "");
      setMsg(
        `master-weapons ${c.versions.weapons} · ${c.weapons.length} weapons · weaponSkills ${c.versions.weaponSkills} · armor ${c.versions.armor} · ${c.armor.length} pieces`,
      );
    } catch (e) {
      setMsg(`ObjectStore unreachable: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  }, []);

  const categories = useMemo(() => {
    if (!cat) return [] as Array<[string, number]>;
    const m = new Map<string, number>();
    for (const w of cat.weapons) m.set(w.category, (m.get(w.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [cat]);

  const items = useMemo(
    () => (cat ? cat.weapons.filter((w) => w.category === category).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name)) : []),
    [cat, category],
  );

  const playClip = useCallback(
    async (cands: string[], label: string, returnTo?: string[]) => {
      const kit = getKit();
      if (!kit?.mixer) return setMsg("No kit loaded");
      const clip = await firstClip(cands);
      if (!clip) return setMsg(`${label}: no clip loaded (${cands.join(" | ")})`);
      const mixer = kit.mixer;
      mixer.stopAllAction();
      const a = mixer.clipAction(clip);
      a.reset().setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play();
      setMsg(`${label} → ${String(clip.userData?.bakedRel ?? cands[0])}`);
      if (returnTo?.length) {
        const idle = await firstClip(returnTo);
        const onDone = (ev: { action: THREE.AnimationAction }) => {
          if (ev.action !== a) return;
          mixer.removeEventListener("finished", onDone as never);
          if (!idle) return;
          const i = mixer.clipAction(idle);
          i.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play();
          a.fadeOut(0.2);
        };
        mixer.addEventListener("finished", onDone as never);
      }
    },
    [getKit],
  );

  const idleFor = (typeId: string) => SKILL_ROLE_CLIPS[animPackForWeaponType(typeId)]?.idle ?? [];

  const equipWeapon = useCallback(
    async (item: WarlordsWeaponItem) => {
      const rig = getRig();
      if (!rig) return setMsg("No kit loaded");
      const vis = warlordsWeaponVisual(item);
      const family = vis.family as FitFamily;
      const attach = containerForFamily(family);
      if (held?.uuid === item.uuid) {
        rig.detach(attach);
        setHeld(null);
        return setMsg(`${item.name} unequipped`);
      }
      setBusy(true);
      try {
        const twoHand = /2h/i.test(item.subCategory ?? "") || family === "polearm" || family === "crossbow";
        const group = attach === "L_shield_container" ? "shield" : attach === "L_hand_container" ? "weapon_l" : "weapon_r";
        if (vis.modelUrl) {
          const model = await loadModel(vis.modelUrl);
          const fitted = wrapFitted(model, family);
          rig.equipObject({ id: item.uuid, attach, group, slot: twoHand ? "twohand" : "mainhand" }, fitted);
          setMsg(`${item.name} · feed model fitted (${family}, head ${String(fitted.userData.fit?.head)})`);
        } else if (vis.fallback) {
          await rig.equip({ ...vis.fallback, id: item.uuid });
          setMsg(`${item.name} · ${vis.note} → pack mesh ${vis.fallback.label}`);
        } else {
          setMsg(`${item.name}: ${vis.note ?? "no mesh"} and no pack mesh for ${family}`);
        }
        setHeld(item);
        const typeId = weaponTypeIdFor(item);
        const idle = idleFor(typeId);
        if (idle.length) void playClip(idle, `${typeId} idle`);
      } catch (e) {
        setMsg(`${item.name}: ${e instanceof Error ? e.message : e}`);
      } finally {
        setBusy(false);
      }
    },
    [getRig, held, playClip],
  );

  const heldType = held ? weaponTypeIdFor(held) : null;
  const skills = useMemo(() => (cat && heldType ? skillsForWeaponType(cat, heldType) : []), [cat, heldType]);

  // ── armour ──
  const tiers = useMemo(() => (cat ? [...new Set(cat.armor.map((a) => a.tier))].sort((a, b) => a - b) : []), [cat]);
  const materials = useMemo(() => (cat ? [...new Set(cat.armor.filter((a) => a.setName === setName).map((a) => a.material))] : []), [cat, setName]);
  const pieces = useMemo(() => (cat && setName ? armorPieces(cat, setName, material, tier) : []), [cat, setName, material, tier]);

  const wear = useCallback(
    (list: WarlordsArmorItem[]) => {
      const kit = getKit();
      if (!kit) return setMsg("No kit loaded");
      if (!baseArmour.current) baseArmour.current = { ...kit.equipment.equipped };
      const summary = kit.equipment.getSlotSummary();
      const next = { ...worn };
      const done: string[] = [];
      for (const p of list) {
        const slot = ARMOR_SLOT_TO_KIT[p.slotType];
        if (!slot) continue;
        const letters = (summary[slot] ?? []).filter((v) => /^[A-Z]$/.test(v));
        const v = kitVariantForArmor(p, letters);
        if (v && kit.equipment.equip(slot, v)) {
          next[slot] = p.uuid;
          done.push(`${p.slotType}→${slot} ${v}`);
        }
      }
      setWorn(next);
      setMsg(done.length ? `Wearing ${list[0]?.setName} ${material} T${tier}: ${done.join(", ")}` : "This kit has no matching armour slots");
    },
    [getKit, worn, material, tier],
  );

  const resetArmour = useCallback(() => {
    const kit = getKit();
    if (!kit || !baseArmour.current) return;
    for (const [slot, v] of Object.entries(baseArmour.current)) kit.equipment.equip(slot, v);
    setWorn({});
    setMsg("Kit armour restored");
  }, [getKit]);

  return (
    <section>
      <h2 className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Grudge Warlords · live</h2>
      {!cat ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void connect()}
          className="w-full text-left text-xs px-2 py-1.5 rounded border border-amber-400/40 text-amber-100"
        >
          {busy ? "Connecting…" : "Connect to ObjectStore (weapons, skills, armour)"}
        </button>
      ) : (
        <>
          <div className="flex gap-1 mb-1.5">
            {(["weapons", "armour"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={pill(tab === t) + " capitalize flex-1 text-center"}>
                {t}
              </button>
            ))}
          </div>

          {tab === "weapons" && (
            <div className="space-y-1.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-[11px] bg-black/40 border border-white/10 rounded px-1.5 py-1 text-slate-300"
              >
                {categories.map(([c, n]) => (
                  <option key={c} value={c}>
                    {c} ({n})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto">
                {items.map((w) => (
                  <button
                    key={w.uuid}
                    type="button"
                    disabled={busy}
                    onClick={() => void equipWeapon(w)}
                    title={`${w.name} · T${w.tier} ${w.tierLabel ?? ""} · ${w.category} ${w.subCategory ?? ""}\n${w.description ?? ""}\n${w.uuid}`}
                    className={pill(held?.uuid === w.uuid) + " flex items-center gap-1"}
                  >
                    {w.iconUrl && <img src={w.iconUrl} alt="" className="w-4 h-4 shrink-0" loading="lazy" />}
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: w.tierColor ?? "#888" }} />
                    <span className="truncate">{w.name}</span>
                  </button>
                ))}
              </div>
              {held && (
                <div className="rounded border border-white/10 p-1.5 space-y-1">
                  <div className="text-[11px] text-amber-100">
                    {held.name} · {heldType} · T{held.tier}
                  </div>
                  {held.signature && <div className="text-[10px] text-slate-400">Signature: {held.signature}</div>}
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 pt-1">{heldType} skills ({skills.length})</div>
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {skills.map((s: WarlordsSkill & { slotLabel: string }) => (
                      <button
                        key={s.uuid ?? s.id}
                        type="button"
                        onClick={() => void playClip(clipCandidatesForSkill(s), s.name, idleFor(heldType!))}
                        title={`${s.slotLabel} · ${s.description ?? ""}\n${s.animPack}/${s.animRole} · ${s.uuid}`}
                        className="w-full flex items-center gap-1.5 text-left text-[10px] px-1 py-0.5 rounded hover:bg-white/5"
                      >
                        <span className="text-emerald-300">▶</span>
                        {(s.iconUrl ?? s.icon) && <img src={s.iconUrl ?? s.icon} alt="" className="w-4 h-4" loading="lazy" />}
                        <span className="text-slate-200 truncate flex-1">{s.name}</span>
                        <span className="text-slate-500">
                          {s.damage ? `${s.damage} ${s.damageType ?? ""}` : ""}
                          {s.resourceCost?.mana ? ` · ${s.resourceCost.mana} mp` : s.resourceCost?.stamina ? ` · ${s.resourceCost.stamina} st` : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "armour" && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1">
                <select value={setName} onChange={(e) => setSetName(e.target.value)} className="col-span-3 text-[11px] bg-black/40 border border-white/10 rounded px-1.5 py-1 text-slate-300">
                  {armorSets(cat).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select value={material} onChange={(e) => setMaterial(e.target.value)} className="col-span-2 text-[11px] bg-black/40 border border-white/10 rounded px-1.5 py-1 text-slate-300">
                  {materials.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select value={tier} onChange={(e) => setTier(Number(e.target.value))} className="text-[11px] bg-black/40 border border-white/10 rounded px-1.5 py-1 text-slate-300">
                  {tiers.map((t) => (
                    <option key={t} value={t}>T{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => wear(pieces)} className={pill(false) + " flex-1 text-center"}>Wear set</button>
                <button type="button" onClick={resetArmour} className={pill(false) + " flex-1 text-center"}>Kit armour</button>
              </div>
              <div className="space-y-0.5 max-h-56 overflow-y-auto">
                {pieces.map((p) => {
                  const slot = ARMOR_SLOT_TO_KIT[p.slotType];
                  return (
                    <button
                      key={p.uuid}
                      type="button"
                      disabled={!slot}
                      onClick={() => wear([p])}
                      title={`${p.name}\n${Object.entries(p.stats ?? {}).map(([k, v]) => `${k} ${v}`).join(" · ")}\n${p.passive ?? ""}\n${p.uuid}`}
                      className={pill(!!slot && worn[slot] === p.uuid) + " w-full flex items-center gap-1.5"}
                    >
                      {p.iconUrl && <img src={p.iconUrl} alt="" className="w-4 h-4" loading="lazy" />}
                      <span className="truncate flex-1">{p.name}</span>
                      <span className="text-slate-500">{slot ? `→ ${slot}` : "stats only"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      {msg && <p className="text-[10px] text-emerald-400/80 mt-1 break-words">{msg}</p>}
    </section>
  );
}
