import { useMemo, useState } from "react";
import { Lock, Sparkles, Star, Swords, Zap } from "lucide-react";
import {
  findWeaponType,
  grudgeAssetUrl,
  useGrudgeMasterWeapons,
  useGrudgeWeaponSkills,
} from "@/lib/grudge-api";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import type { WorldSkill } from "./worldSkills";
import {
  buildWeaponSkillTree,
  equippedWeaponTier,
  findEquippedStudioWeapon,
  isWeaponBarSlotUnlocked,
  listAssignableWeaponSkills,
  WEAPON_BAR_SLOT_COUNT,
  WEAPON_SLOT_LABELS,
  WEAPON_SLOT_UNLOCK_TIER,
  worldSkillFromFeedId,
  type WeaponBarSlots,
  type WeaponTreeNode,
  type WeaponTreeNodeKind,
} from "./worldWeaponSkills";
import type { HudConfig } from "./hudConfig";

const KIND_META: Record<
  WeaponTreeNodeKind,
  { label: string; color: string; Icon: typeof Swords }
> = {
  signature: { label: "Signature", color: "text-amber-300", Icon: Star },
  active: { label: "Active", color: "text-emerald-300", Icon: Swords },
  passive: { label: "Passive", color: "text-slate-300", Icon: Sparkles },
  special: { label: "Special", color: "text-violet-300", Icon: Zap },
  proc: { label: "Proc", color: "text-cyan-300", Icon: Zap },
  upgrade: { label: "Upgrade", color: "text-rose-300", Icon: Star },
};

export interface WeaponSkillTreeTabProps {
  hud: HudConfig;
  weaponSkills: (WorldSkill | null)[];
  weaponBar: WeaponBarSlots;
  onWeaponBarChange: (next: WeaponBarSlots) => void;
  onCastWeapon: (slot: number) => void;
  blocking: boolean;
}

export function WeaponSkillTreeTab({
  hud,
  weaponSkills,
  weaponBar,
  onWeaponBarChange,
  onCastWeapon,
}: WeaponSkillTreeTabProps) {
  const [assignSlot, setAssignSlot] = useState<number | null>(null);
  const [hoverNode, setHoverNode] = useState<WeaponTreeNode | null>(null);

  const gear = usePanelStore((s) => s.gear);
  const { data: weaponSkillsDoc, isLoading } = useGrudgeWeaponSkills();
  const { data: masterWeaponsDoc } = useGrudgeMasterWeapons();

  const weaponTypeId = useMemo(
    () => inferWeaponTypeId(gear.equipped.mainhand),
    [gear.equipped.mainhand],
  );
  const weaponType = findWeaponType(weaponSkillsDoc, weaponTypeId);
  const studioWeapon = findEquippedStudioWeapon(masterWeaponsDoc, gear.equipped.mainhand);
  const weaponTier = equippedWeaponTier(
    masterWeaponsDoc,
    gear.equipped.mainhand,
    hud.devUnlockAll,
  );

  const assignable = useMemo(
    () => listAssignableWeaponSkills(weaponSkillsDoc, weaponTypeId, weaponTier),
    [weaponSkillsDoc, weaponTypeId, weaponTier],
  );

  const tree = useMemo(
    () => buildWeaponSkillTree(weaponSkillsDoc, studioWeapon, weaponTypeId, weaponTier),
    [weaponSkillsDoc, studioWeapon, weaponTypeId, weaponTier],
  );

  const tierLabel = studioWeapon?.tierLabel ?? `T${weaponTier}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="text-white/55">
          <span className="font-semibold text-emerald-200/90">{weaponType?.name ?? "Weapon"}</span>
          {" · "}
          <span style={{ color: studioWeapon?.tierColor ?? undefined }}>{tierLabel}</span>
        </span>
        <span className="text-white/35">slots 4–5 @ T2/T3</span>
      </div>

      <div className="grid grid-cols-[88px_1fr] gap-2">
        {/* Hotbar column */}
        <div className="space-y-1">
          <div className="text-[9px] font-semibold uppercase tracking-wide text-white/40">Bar</div>
          {Array.from({ length: WEAPON_BAR_SLOT_COUNT }, (_, i) => {
            const unlocked = isWeaponBarSlotUnlocked(i, weaponTier);
            const skillId = weaponBar[i];
            const ws =
              weaponSkills[i] ??
              (skillId && weaponTypeId
                ? worldSkillFromFeedId(weaponTypeId, skillId, i + 1)
                : null);
            const needTier = WEAPON_SLOT_UNLOCK_TIER[i];
            return (
              <button
                key={`wb-${i}`}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  setAssignSlot(assignSlot === i ? null : i);
                  if (ws) onCastWeapon(i);
                }}
                title={
                  unlocked
                    ? ws
                      ? `${ws.label} — slot ${i + 1}`
                      : `Assign slot ${i + 1}`
                    : `Unlocks at weapon tier ${needTier}`
                }
                className={
                  "flex h-11 w-full flex-col items-center justify-center rounded border p-0.5 text-[8px] " +
                  (!unlocked
                    ? "border-white/5 bg-black/30 opacity-50"
                    : assignSlot === i
                      ? "border-emerald-400 bg-emerald-900/50"
                      : "border-emerald-500/30 bg-emerald-950/30 hover:bg-emerald-900/40")
                }
              >
                <span className="flex w-full items-center justify-between px-1 font-mono text-[7px] text-white/35">
                  <span>{WEAPON_SLOT_LABELS[i]}</span>
                  {!unlocked ? <Lock className="h-2.5 w-2.5" /> : null}
                </span>
                {ws ? (
                  <span className="line-clamp-2 px-0.5 text-center font-semibold leading-tight text-white/85">
                    {ws.label}
                  </span>
                ) : unlocked ? (
                  <span className="text-white/30">assign</span>
                ) : (
                  <span className="text-amber-400/70">T{needTier}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Vertical skill tree */}
        <div className="min-w-0">
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-white/40">
            Skill tree
          </div>
          {isLoading ? (
            <div className="text-[10px] text-white/40">Loading…</div>
          ) : (
            <div className="relative max-h-52 space-y-0 overflow-y-auto pr-1">
              <div className="absolute bottom-2 left-[11px] top-2 w-px bg-gradient-to-b from-emerald-500/40 via-violet-500/25 to-rose-500/30" />
              {tree.map((node) => {
                const meta = KIND_META[node.kind];
                const KindIcon = meta.Icon;
                const active = node.skillId && weaponBar.includes(node.skillId);
                return (
                  <button
                    key={node.id}
                    type="button"
                    onMouseEnter={() => setHoverNode(node)}
                    onMouseLeave={() => setHoverNode((h) => (h?.id === node.id ? null : h))}
                    onClick={() => {
                      if (!node.unlocked || !node.skillId || !weaponTypeId) return;
                      if (assignSlot !== null) {
                        const next = [...weaponBar] as WeaponBarSlots;
                        next[assignSlot] = node.skillId;
                        onWeaponBarChange(next);
                        setAssignSlot(null);
                        return;
                      }
                      const idx = weaponBar.findIndex((id) => id === node.skillId);
                      if (idx >= 0) onCastWeapon(idx);
                    }}
                    className={
                      "relative mb-1 flex w-full items-start gap-2 rounded border py-1 pl-6 pr-1.5 text-left transition-colors " +
                      (node.unlocked
                        ? active
                          ? "border-emerald-400/50 bg-emerald-950/40"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                        : "border-white/5 bg-black/25 opacity-55")
                    }
                  >
                    <span
                      className={
                        "absolute left-1.5 top-2.5 flex h-[14px] w-[14px] items-center justify-center rounded-full border text-[7px] font-bold " +
                        (node.unlocked
                          ? "border-emerald-400/60 bg-emerald-950 text-emerald-200"
                          : "border-white/15 bg-black/50 text-white/35")
                      }
                    >
                      {node.unlocked ? "✓" : node.unlockTier}
                    </span>
                    {node.icon ? (
                      <img
                        src={grudgeAssetUrl(node.icon)}
                        alt=""
                        className="mt-0.5 h-5 w-5 shrink-0 object-contain"
                      />
                    ) : (
                      <KindIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${meta.color}`} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[10px] font-semibold text-white/90">
                          {node.name}
                        </span>
                        <span className={`shrink-0 text-[8px] font-bold uppercase ${meta.color}`}>
                          {meta.label}
                        </span>
                      </span>
                      <span className="text-[8px] text-white/40">T{node.unlockTier}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {(assignSlot !== null || hoverNode) && (
        <div className="rounded border border-white/10 bg-black/40 px-2 py-1.5 text-[10px] text-white/65">
          {assignSlot !== null ? (
            <span className="text-emerald-200/90">
              Pick an active skill for slot {WEAPON_SLOT_LABELS[assignSlot]}
            </span>
          ) : hoverNode ? (
            <>
              <span className="font-semibold text-white/90">{hoverNode.name}</span>
              {hoverNode.description ? (
                <span className="mt-0.5 block text-white/50">{hoverNode.description}</span>
              ) : null}
            </>
          ) : null}
        </div>
      )}

      {assignSlot !== null && (
        <div className="max-h-36 space-y-1 overflow-y-auto">
          {assignable.map((sk) => {
            const playable =
              weaponTypeId && worldSkillFromFeedId(weaponTypeId, sk.id, assignSlot + 1) !== null;
            return (
              <button
                key={sk.id}
                type="button"
                disabled={!playable}
                onClick={() => {
                  const next = [...weaponBar] as WeaponBarSlots;
                  next[assignSlot] = sk.id;
                  onWeaponBarChange(next);
                  setAssignSlot(null);
                }}
                className="flex w-full items-start gap-2 rounded border border-white/10 bg-white/5 px-2 py-1.5 text-left hover:bg-white/10 disabled:opacity-40"
              >
                <img
                  src={grudgeAssetUrl(sk.icon)}
                  alt=""
                  className="mt-0.5 h-4 w-4 shrink-0 object-contain"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold text-white/90">{sk.name}</span>
                  <span className="line-clamp-2 text-[9px] text-white/50">{sk.description}</span>
                  <span className="text-[8px] text-emerald-400/80">
                    {sk.slotType} · skill T{sk.tier}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}