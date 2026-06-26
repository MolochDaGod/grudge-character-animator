import { useState } from "react";
import { X } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  BIP001_ORDERED, MIXAMO_ORDERED,
  BIP001_LABELS, MIXAMO_LABELS,
  BIP001_COLORS,
} from "../../types/boneMap";

const ROW_H  = 30;
const SVG_W  = 120;
const COL_W  = 270;

export function BoneMapEditor() {
  const { boneMap, setBoneMap, setShowBoneMapEditor } = useCharacterStore();

  const [localMap, setLocalMap] = useState<Record<string, string>>({ ...boneMap });
  const [pendingBip, setPendingBip] = useState<string | null>(null);

  const reverseMap: Record<string, string> = {};
  for (const [bip, mix] of Object.entries(localMap)) reverseMap[mix] = bip;

  const maxRows = Math.max(BIP001_ORDERED.length, MIXAMO_ORDERED.length);
  const totalH  = maxRows * ROW_H;

  function clickBip(name: string) {
    if (pendingBip === name) { setPendingBip(null); return; }
    setPendingBip(name);
  }

  function clickMixamo(mixName: string) {
    if (!pendingBip) {
      const bip = reverseMap[mixName];
      if (bip) setPendingBip(bip);
      return;
    }
    setLocalMap((prev) => ({ ...prev, [pendingBip]: mixName }));
    setPendingBip(null);
  }

  function clearBip(bip: string) {
    setLocalMap((prev) => { const n = { ...prev }; delete n[bip]; return n; });
    if (pendingBip === bip) setPendingBip(null);
  }

  function apply() {
    setBoneMap(localMap);
    setShowBoneMapEditor(false);
  }

  function reset() {
    import("../../types/boneMap").then(({ DEFAULT_BONE_MAP }) => setLocalMap({ ...DEFAULT_BONE_MAP }));
    setPendingBip(null);
  }

  function copyCode() {
    const lines = [...BIP001_ORDERED]
      .filter((b) => localMap[b])
      .map((b) => `  ${b.padEnd(22)}: "${localMap[b]}",`)
      .join("\n");
    const code = `const BIP001_TO_MIXAMO: Record<string, string> = {\n${lines}\n};`;
    navigator.clipboard.writeText(code).catch(() => {});
  }

  const mappedCount   = Object.keys(localMap).length;
  const unmappedBip   = BIP001_ORDERED.filter((b) => !localMap[b]).length;
  const unmappedMix   = MIXAMO_ORDERED.filter((m) => !reverseMap[m]).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
      <div
        className="bg-slate-900 border border-slate-600 rounded-xl shadow-2xl flex flex-col overflow-hidden"
        style={{ width: COL_W * 2 + SVG_W + 80, maxHeight: "92vh" }}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-700 flex-shrink-0">
          <div>
            <div className="font-bold text-slate-100 text-sm">Bone Map Editor</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Click a <span className="text-amber-300 font-semibold">Bip001</span> bone, then its{" "}
              <span className="text-indigo-300 font-semibold">Mixamo</span> match.
              Right-click a Bip001 bone to unmap it.
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={reset}    className="text-[11px] px-3 py-1.5 rounded bg-slate-700 text-slate-300 hover:bg-slate-600">Reset</button>
            <button onClick={copyCode} className="text-[11px] px-3 py-1.5 rounded bg-slate-700 text-slate-300 hover:bg-slate-600">Copy code</button>
            <button onClick={apply}    className="text-[11px] px-3 py-1.5 rounded bg-amber-500 text-black font-bold hover:bg-amber-400">Apply & Close</button>
            <button onClick={() => setShowBoneMapEditor(false)} className="px-2 py-1.5 rounded bg-slate-700 text-slate-400 hover:text-white"><X size={14} /></button>
          </div>
        </div>

        {/* ── Column labels ── */}
        <div className="flex px-5 pt-2 pb-1 flex-shrink-0 gap-0" style={{ paddingLeft: 20 }}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400" style={{ width: COL_W }}>
            Bip001  (target skeleton)
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-center text-slate-500" style={{ width: SVG_W }}>
            ← link →
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-400" style={{ width: COL_W }}>
            Mixamo  (source animation)
          </div>
        </div>

        {/* ── Main scrollable body ── */}
        <div className="overflow-y-auto flex-1 min-h-0 px-5 pb-4">
          <div className="relative flex" style={{ height: totalH }}>

            {/* Left: Bip001 */}
            <div style={{ width: COL_W, position: "relative" }}>
              {BIP001_ORDERED.map((name, i) => {
                const color   = BIP001_COLORS[name] ?? "#64748b";
                const mapped  = localMap[name];
                const isPend  = pendingBip === name;
                return (
                  <div
                    key={name}
                    style={{ position: "absolute", top: i * ROW_H, height: ROW_H, width: "100%", display: "flex", alignItems: "center" }}
                  >
                    <button
                      onClick={() => clickBip(name)}
                      onContextMenu={(e) => { e.preventDefault(); clearBip(name); }}
                      title={`${name}${mapped ? ` → ${mapped}` : " (unmapped — click to select)"}`}
                      style={{ width: COL_W - 12 }}
                      className={`flex items-center gap-2 px-2 py-1 rounded text-[11px] transition-all text-left select-none ${
                        isPend
                          ? "ring-2 ring-white bg-white/10 text-white"
                          : mapped
                          ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
                          : "bg-slate-800/30 text-slate-500 hover:bg-slate-800/60 hover:text-slate-300"
                      }`}
                    >
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                      <span className="font-mono flex-1">{BIP001_LABELS[name] ?? name}</span>
                      {mapped
                        ? <span className="text-[9px] text-slate-500 truncate">{MIXAMO_LABELS[mapped] ?? mapped}</span>
                        : <span className="text-[9px] text-slate-700">–</span>
                      }
                    </button>
                    {/* Right-edge connector dot */}
                    <div className="w-2 h-2 rounded-full ml-1 flex-shrink-0"
                      style={{ backgroundColor: mapped ? color : "#1e293b" }} />
                  </div>
                );
              })}
            </div>

            {/* Centre: SVG bezier lines */}
            <div style={{ width: SVG_W, position: "relative", flexShrink: 0 }}>
              <svg
                width={SVG_W} height={totalH}
                style={{ position: "absolute", top: 0, left: 0, overflow: "visible" }}
              >
                {BIP001_ORDERED.map((bip) => {
                  const mix = localMap[bip];
                  if (!mix) return null;
                  const mixIdx = MIXAMO_ORDERED.indexOf(mix as typeof MIXAMO_ORDERED[number]);
                  if (mixIdx < 0) return null;
                  const y1    = BIP001_ORDERED.indexOf(bip as typeof BIP001_ORDERED[number]) * ROW_H + ROW_H / 2;
                  const y2    = mixIdx * ROW_H + ROW_H / 2;
                  const color = BIP001_COLORS[bip] ?? "#64748b";
                  const isPend = pendingBip === bip;
                  return (
                    <path
                      key={bip}
                      d={`M 0 ${y1} C ${SVG_W * 0.35} ${y1} ${SVG_W * 0.65} ${y2} ${SVG_W} ${y2}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={isPend ? 2.5 : 1.5}
                      strokeOpacity={isPend ? 1 : 0.6}
                    />
                  );
                })}
                {/* Pulsing circle for pending (unmapped) */}
                {pendingBip && !localMap[pendingBip] && (() => {
                  const y = BIP001_ORDERED.indexOf(pendingBip as typeof BIP001_ORDERED[number]) * ROW_H + ROW_H / 2;
                  return (
                    <g>
                      <circle cx={4} cy={y} r={5} fill="white" fillOpacity={0.2} />
                      <circle cx={4} cy={y} r={3} fill="white" />
                      <line x1={4} y1={y} x2={SVG_W - 4} y2={y} stroke="white" strokeWidth={1} strokeDasharray="4 3" strokeOpacity={0.4} />
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* Right: Mixamo */}
            <div style={{ width: COL_W, position: "relative" }}>
              {MIXAMO_ORDERED.map((name, i) => {
                const bipMatch = reverseMap[name];
                const color    = bipMatch ? BIP001_COLORS[bipMatch] : undefined;
                const isPendTarget = pendingBip !== null;
                return (
                  <div
                    key={name}
                    style={{ position: "absolute", top: i * ROW_H, height: ROW_H, width: "100%", display: "flex", alignItems: "center", gap: 4 }}
                  >
                    {/* Left-edge dot */}
                    <div className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: color ?? "#1e293b" }} />
                    <button
                      onClick={() => clickMixamo(name)}
                      title={name + (bipMatch ? ` ← ${bipMatch}` : "")}
                      style={{ width: COL_W - 12 }}
                      className={`flex items-center gap-2 px-2 py-1 rounded text-[11px] transition-all text-left select-none ${
                        bipMatch
                          ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
                          : isPendTarget
                          ? "bg-slate-800/50 hover:bg-indigo-900/60 text-slate-300 cursor-crosshair"
                          : "bg-slate-800/30 text-slate-500"
                      }`}
                    >
                      {color
                        ? <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                        : <div className="w-2.5 h-2.5 rounded-full bg-slate-700 flex-shrink-0" />
                      }
                      <span className="font-mono flex-1">{MIXAMO_LABELS[name] ?? name}</span>
                      {bipMatch && (
                        <span className="text-[9px] text-slate-500 truncate">{BIP001_LABELS[bipMatch] ?? bipMatch}</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

          </div>
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center gap-3 px-5 py-2 border-t border-slate-700 text-[11px] text-slate-500 flex-shrink-0 flex-wrap">
          <span className="text-slate-300 font-semibold">{mappedCount} pairs</span>
          <span>·</span>
          <span className={unmappedBip > 0 ? "text-amber-400" : "text-slate-500"}>
            {unmappedBip} Bip001 unmapped
          </span>
          <span>·</span>
          <span className={unmappedMix > 0 ? "text-indigo-400" : "text-slate-500"}>
            {unmappedMix} Mixamo unmapped
          </span>
          {pendingBip && (
            <>
              <span>·</span>
              <span className="text-white animate-pulse">
                → now click a Mixamo bone for <strong>{BIP001_LABELS[pendingBip] ?? pendingBip}</strong>
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
