import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  LOCOMOTION_ANIMS,
  ACTION_ANIMS,
  MOVEMENT_ANIMS,
  UNIVERSAL_BANK_ANIMS,
  WEAPON_PACKS,
  RACE_SPECIFIC_ANIMS,
} from "../../types/animations";
import { UPLOADED_ANIMS } from "../../types/uploadedAnims";
import { presetsForRace } from "../../types/meshCatalog";
import type { AnimationClip, AnimationCategory } from "../../types/animations";
import { useEffect, useMemo, useState } from "react";
import type { ComponentType } from "react";
import { Wand2, Swords, Axe, Settings, Repeat, Play } from "lucide-react";
import { GiBowArrow, GiPunchBlast } from "react-icons/gi";
import {
  groupPlayableByCategory,
  mergePlayableAnimCatalog,
  type AnimManifest,
  type PlayableAnimEntry,
} from "@workspace/game-content";
import { bakedClipUrl } from "@workspace/character-kit";
import { assetUrl } from "../../config/assets";

type Tab = "all" | "gear" | "loco" | "action" | "combat" | "race" | "uploads";

type IconComponent = ComponentType<{ size?: number; className?: string }>;

const PRESET_ICONS: Record<string, IconComponent> = {
  mage:    Wand2,
  worge:   Swords,
  ranger:  GiBowArrow,
  warrior: Axe,
  unarmed: GiPunchBlast,
};

const RACE_COLORS: Record<string, string> = {
  BRB: "bg-orange-700/80 text-orange-100",
  DWF: "bg-amber-700/80 text-amber-100",
  ORC: "bg-green-700/80 text-green-100",
  ELF: "bg-cyan-700/80 text-cyan-100",
  UD:  "bg-purple-700/80 text-purple-100",
  WK:  "bg-slate-600/80 text-slate-100",
};

function RaceBadge({ race }: { race: string }) {
  const cls = RACE_COLORS[race] ?? "bg-slate-600/80 text-slate-100";
  return (
    <span className={`inline-block px-1.5 py-0 rounded text-[10px] font-bold leading-5 ${cls}`}>
      {race}
    </span>
  );
}

const CATEGORY_LABELS: Record<AnimationCategory, string> = {
  locomotion: "Locomotion",
  action: "Action",
  combat: "Combat",
  special: "Special",
};

const CATEGORY_ORDER: AnimationCategory[] = ["locomotion", "action", "combat", "special"];

function groupByCategory(clips: AnimationClip[]): [AnimationCategory, AnimationClip[]][] {
  const map = new Map<AnimationCategory, AnimationClip[]>();
  for (const clip of clips) {
    const list = map.get(clip.category) ?? [];
    list.push(clip);
    map.set(clip.category, list);
  }
  return CATEGORY_ORDER.filter((c) => map.has(c)).map((c) => [c, map.get(c)!]);
}

export function AnimationPanel() {
  const {
    currentAnim, setCurrentAnim,
    activeWeapon,
    gearPresetId, applyGearPreset,
    meshNames, selectedRace,
    clipMeta,
  } = useCharacterStore();

  const [tab, setTab] = useState<Tab>("all");
  const [showCrossRace, setShowCrossRace] = useState(false);
  const [uploadQuery, setUploadQuery] = useState("");
  const [libQuery, setLibQuery] = useState("");
  const [library, setLibrary] = useState<PlayableAnimEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl("/anims/baked/anim-manifest.json"))
      .then((r) => (r.ok ? r.json() : null))
      .then((json: AnimManifest | null) => {
        if (cancelled) return;
        setLibrary(mergePlayableAnimCatalog(json));
      })
      .catch(() => {
        if (!cancelled) setLibrary(mergePlayableAnimCatalog(null));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const libraryGroups = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    const rows = q
      ? library.filter(
          (e) =>
            e.label.toLowerCase().includes(q) ||
            e.rel.toLowerCase().includes(q) ||
            (e.animKey && e.animKey.toLowerCase().includes(q)),
        )
      : library;
    return groupPlayableByCategory(rows);
  }, [library, libQuery]);

  const playLibrary = (e: PlayableAnimEntry) => {
    setCurrentAnim({
      name: e.label,
      file: bakedClipUrl(e.rel),
      pack: e.category,
      category: "combat",
      loop: e.loop,
    });
  };

  const filteredUploads = useMemo(() => {
    const q = uploadQuery.trim().toLowerCase();
    return q ? UPLOADED_ANIMS.filter((a) => a.name.toLowerCase().includes(q)) : UPLOADED_ANIMS;
  }, [uploadQuery]);

  const presets = presetsForRace(selectedRace.id);
  const combatPack = WEAPON_PACKS.find((p) => p.weapon === activeWeapon);

  const ownRaceClips = RACE_SPECIFIC_ANIMS.filter((a) => a.sourceRace === selectedRace.abbr);
  const crossRaceClips = RACE_SPECIFIC_ANIMS.filter((a) => a.sourceRace !== selectedRace.abbr);

  const renderAnimBtn = (anim: AnimationClip, showBadge = false) => {
    const isActive = currentAnim.file === anim.file;
    const loops = anim.loop !== false;
    const meta = clipMeta.get(anim.file);
    return (
      <button
        key={anim.file}
        onClick={() => setCurrentAnim(anim)}
        className={`px-2 py-1.5 rounded text-xs font-medium transition-all text-left flex items-center gap-1.5 ${
          isActive
            ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
            : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
        }`}
      >
        <span
          title={loops ? "Loops" : "Plays once"}
          className="leading-none flex-shrink-0"
        >
          {loops ? <Repeat size={12} /> : <Play size={12} />}
        </span>
        <span className="flex-1">{anim.name}</span>
        {meta && (
          <span className={`text-[10px] tabular-nums flex-shrink-0 ${isActive ? "text-black/70" : "text-slate-500"}`}>
            {meta.duration.toFixed(1)} s
          </span>
        )}
        {showBadge && anim.sourceRace && <RaceBadge race={anim.sourceRace} />}
      </button>
    );
  };

  const renderRaceAnimBtn = (anim: AnimationClip, showBadge = false) => {
    const isActive = currentAnim.file === anim.file && currentAnim.sourceRace === anim.sourceRace;
    const loops = anim.loop !== false;
    const meta = clipMeta.get(anim.file);
    return (
      <button
        key={`${anim.sourceRace || "x"}:${anim.file}:${anim.name}`}
        onClick={() => setCurrentAnim(anim)}
        className={`px-2 py-1.5 rounded text-xs font-medium transition-all text-left flex items-center gap-1.5 ${
          isActive
            ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
            : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
        }`}
      >
        <span
          title={loops ? "Loops" : "Plays once"}
          className="leading-none flex-shrink-0"
        >
          {loops ? <Repeat size={12} /> : <Play size={12} />}
        </span>
        <span className="flex-1">{anim.name}</span>
        <span className={`text-[10px] tabular-nums flex-shrink-0 ${isActive ? "text-black/70" : "text-slate-500"}`}>
          {meta ? `${meta.duration.toFixed(1)} s` : "—"}
        </span>
        {showBadge && anim.sourceRace && <RaceBadge race={anim.sourceRace} />}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      {/* Tab bar */}
      <div className="flex gap-1 flex-shrink-0 flex-wrap">
        {(["all", "gear", "loco", "action", "combat", "race", "uploads"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors min-w-0 ${
              tab === t
                ? "bg-indigo-600 text-white"
                : "bg-slate-700 text-slate-400 hover:text-white"
            }`}
          >
            {t === "all"
              ? "All"
              : t === "gear"
                ? "Gear"
                : t === "loco"
                  ? "Loco"
                  : t === "action"
                    ? "Action"
                    : t === "combat"
                      ? "Combat"
                      : t === "race"
                        ? "Race"
                        : "Uploads"}
          </button>
        ))}
      </div>

      {tab === "all" && (
        <div className="flex flex-col gap-2 overflow-y-auto flex-1 min-h-0">
          <p className="text-[11px] text-slate-500 px-1">
            Baked Bip001 library ({library.length}). Plays through the existing loader — JSON
            only, no Mixamo remesh.
          </p>
          <input
            value={libQuery}
            onChange={(e) => setLibQuery(e.target.value)}
            placeholder="Filter idle, attack, roll…"
            className="text-[10px] bg-slate-900/80 border border-amber-500/20 rounded px-2 py-1 text-slate-200"
          />
          {libraryGroups.map(([cat, clips]) => (
            <div key={cat} className="flex flex-col gap-1">
              <div className="text-[9px] uppercase tracking-wider text-slate-500 px-1">
                {cat} · {clips.length}
              </div>
              <div className="flex flex-col gap-0.5">
                {clips.map((e) => {
                  const file = bakedClipUrl(e.rel);
                  const isActive = currentAnim.file === file;
                  return (
                    <button
                      key={e.rel}
                      type="button"
                      onClick={() => playLibrary(e)}
                      className={`px-2 py-1 rounded text-[11px] text-left flex items-center gap-1.5 ${
                        isActive
                          ? "bg-amber-500 text-black"
                          : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {e.loop ? <Repeat size={11} /> : <Play size={11} />}
                      <span className="flex-1 truncate">{e.label}</span>
                      {e.wired && (
                        <span className={`text-[8px] ${isActive ? "text-black/60" : "text-emerald-400/70"}`}>
                          key
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* GEAR TAB — 4 starting presets */}
      {tab === "gear" && (
        <div className="flex flex-col gap-2 overflow-y-auto flex-1 min-h-0">
          <p className="text-[11px] text-slate-500 px-1">Starting gear presets — sets equipment and animations.</p>
          {presets.map((preset) => {
            const active = gearPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => applyGearPreset(preset, meshNames)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left ${
                  active
                    ? "border-transparent shadow-lg"
                    : "border-slate-700 bg-slate-800/50 hover:border-slate-500"
                }`}
                style={active ? { background: preset.color, borderColor: preset.color } : {}}
              >
                <span className="leading-none flex-shrink-0">
                  {(() => {
                    const Icon = PRESET_ICONS[preset.id] ?? Settings;
                    return <Icon size={24} className={active ? "text-white" : "text-amber-200"} />;
                  })()}
                </span>
                <div>
                  <div className={`text-sm font-bold ${active ? "text-white" : "text-slate-200"}`}>
                    {preset.label}
                  </div>
                  <div className={`text-[11px] ${active ? "text-white/80" : "text-slate-500"}`}>
                    {preset.description}
                  </div>
                </div>
                {active && (
                  <div className="ml-auto text-white/80">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 16 16">
                      <path d="M2.5 8l4 4 7-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                )}
              </button>
            );
          })}

          <div className="border-t border-slate-700 pt-2 mt-1">
            <p className="text-[11px] text-slate-500 px-1 leading-relaxed">
              Combat animations now follow the weapon you equip in the{" "}
              <span className="text-slate-300 font-semibold">Weapons</span> tab.
            </p>
          </div>
        </div>
      )}

      {/* LOCO TAB */}
      {tab === "loco" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {LOCOMOTION_ANIMS.map((a) => renderAnimBtn(a))}
        </div>
      )}

      {/* ACTION TAB */}
      {tab === "action" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {ACTION_ANIMS.map((a) => renderAnimBtn(a))}
          <div className="text-[9px] uppercase tracking-wider text-slate-500 px-1 pt-2">
            Universal bank · cast / ki
          </div>
          {UNIVERSAL_BANK_ANIMS.filter((a) => a.category === "action").map((a) => renderAnimBtn(a))}
        </div>
      )}

      {/* COMBAT TAB */}
      {tab === "combat" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {combatPack ? (
            combatPack.anims.map((a) => renderAnimBtn(a))
          ) : (
            <p className="text-xs text-slate-500 italic px-1">
              Select a combat pack in the Gear tab first.
            </p>
          )}
          <div className="text-[9px] uppercase tracking-wider text-slate-500 px-1 pt-2">
            Universal bank · all eras
          </div>
          {UNIVERSAL_BANK_ANIMS.filter((a) => a.category === "combat").map((a) => renderAnimBtn(a))}
          {(() => {
            const packFiles = new Set((combatPack?.anims ?? []).map((a) => a.file));
            const movement = MOVEMENT_ANIMS.filter((a) => !packFiles.has(a.file));
            return (
              <div className="border-t border-slate-700 pt-2 mt-2">
                <p className="text-[11px] text-slate-500 px-1 mb-1">
                  Movement (blend) — reusable with any weapon
                </p>
                {movement.map((a) => renderAnimBtn(a))}
              </div>
            );
          })()}
        </div>
      )}

      {/* RACE TAB */}
      {tab === "race" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-2 pr-1">
          {/* Own-race clips — grouped by category */}
          <div className="flex flex-col gap-1">
            <p className="text-[11px] text-slate-500 px-1 flex items-center gap-1">
              <RaceBadge race={selectedRace.abbr} />
              <span>{selectedRace.name} animations</span>
            </p>
            {ownRaceClips.length > 0 ? (
              groupByCategory(ownRaceClips).map(([cat, clips]) => (
                <div key={cat} className="flex flex-col gap-1">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide px-1 mt-1">
                    {CATEGORY_LABELS[cat]}
                  </p>
                  {clips.map((a) => renderRaceAnimBtn(a, false))}
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic px-1">
                No race-specific animations found for {selectedRace.name}.
              </p>
            )}
            {(selectedRace.abbr === "ELF" || selectedRace.abbr === "DWF") && (
              <p className="text-[10px] text-slate-500 px-1 mt-1 leading-relaxed">
                Combat clips are the shared Bip001 sword/bow pack (idle, walk, run, attack, cast).
                Click Attack or Cast — the body plays and a VFX burst fires.
              </p>
            )}
          </div>

          {/* Cross-race divider + toggle */}
          <div className="border-t border-slate-700 pt-2 mt-1">
            <button
              onClick={() => setShowCrossRace((v) => !v)}
              className="w-full flex items-center justify-between px-1 py-1 text-[11px] text-slate-400 hover:text-white transition-colors"
            >
              <span className="font-semibold">Cross-Race Animations</span>
              <span className={`transition-transform duration-200 ${showCrossRace ? "rotate-180" : ""}`}>
                ▼
              </span>
            </button>
            {showCrossRace && (
              <div className="flex flex-col gap-1 mt-1">
                <p className="text-[10px] text-slate-500 px-1 mb-1">
                  All races share the Bip001 skeleton — clips play on the current model with no remapping.
                </p>
                {groupByCategory(crossRaceClips).map(([cat, clips]) => (
                  <div key={cat} className="flex flex-col gap-1">
                    <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide px-1 mt-1">
                      {CATEGORY_LABELS[cat]}
                    </p>
                    {clips.map((a) => renderRaceAnimBtn(a, true))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPLOADS TAB — every imported clip, grouped by category */}
      {tab === "uploads" && (
        <div className="flex-1 overflow-hidden min-h-0 flex flex-col gap-2">
          <div className="flex-shrink-0 flex flex-col gap-1">
            <input
              type="text"
              value={uploadQuery}
              onChange={(e) => setUploadQuery(e.target.value)}
              placeholder={`Search ${UPLOADED_ANIMS.length} uploaded clips…`}
              className="w-full px-2 py-1.5 rounded text-xs bg-slate-700/60 text-slate-200 placeholder-slate-500 outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <p className="text-[10px] text-slate-500 px-1">
              All uploaded Mixamo clips, retargeted to Bip001. Play on the current model with no remapping.
            </p>
          </div>
          <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
            {filteredUploads.length > 0 ? (
              groupByCategory(filteredUploads).map(([cat, clips]) => (
                <div key={cat} className="flex flex-col gap-1">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide px-1 mt-1">
                    {CATEGORY_LABELS[cat]} ({clips.length})
                  </p>
                  {clips.map((a) => renderAnimBtn(a))}
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 italic px-1">No clips match “{uploadQuery}”.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
