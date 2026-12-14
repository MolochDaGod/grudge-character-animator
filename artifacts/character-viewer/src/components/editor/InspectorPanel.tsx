import { useState, type ReactNode } from "react";
import {
  Activity,
  Bomb,
  ChevronDown,
  Clapperboard,
  Layers,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import { useEditorStore, type InspectorTab } from "../../hooks/useEditorStore";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useSkillEffects } from "../../hooks/useSkillEffects";
import { AnimationPanel } from "../viewer/AnimationPanel";
import { BlendControlsPanel } from "../viewer/BlendControlsPanel";
import { SparModePanel } from "../viewer/SparModePanel";
import { MeshPanel } from "../viewer/MeshPanel";
import { EditPanel } from "../viewer/EditPanel";
import { BodyPanel } from "../viewer/BodyPanel";
import { SkillVfxEditor } from "./SkillVfxEditor";
import { WeaponTunerPanel } from "./WeaponTunerPanel";
import { ExportPanel } from "../viewer/ExportPanel";
import { ControlsPanel } from "../viewer/ControlsPanel";
import { HarvestPanel } from "../viewer/HarvestPanel";
import { WeaponSkillBinder } from "../viewer/WeaponSkillBinder";
import { SkillForgePanel } from "../viewer/SkillForgePanel";
import { SkillTree } from "../selector/SkillTree";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { getClass } from "../../types/grudgeClasses";
import { fireBoundSkill } from "../../hooks/useSkillHotkeys";
import { CLASS_DOMAIN } from "@workspace/game-content";

const TABS: { id: InspectorTab; icon: typeof Activity; label: string; purpose: string }[] = [
  { id: "animation", icon: Clapperboard, label: "Anim", purpose: "Play baked Bip001 clips on the one mixer" },
  { id: "kit", icon: Layers, label: "Kit", purpose: "Mesh · armour · weapon grip (not a second loader)" },
  { id: "skills", icon: Sparkles, label: "Skills", purpose: "Class tree · attach mixer clips · fire VFX" },
  { id: "combat", icon: Swords, label: "Combat", purpose: "Dummy · Spar AI · ragdoll · AoE lab" },
  { id: "bake", icon: Zap, label: "Bake", purpose: "PATCH Railway character UUID · download project" },
];

function SelectionHeader() {
  const selection = useEditorStore((s) => s.selection);
  const currentAnim = useCharacterStore((s) => s.currentAnim);
  const lookYaw = useCharacterStore((s) => s.lookYaw);
  const lookPitch = useCharacterStore((s) => s.lookPitch);

  let title = "Scene";
  let sub = currentAnim.name;
  if (selection.kind === "bone") {
    title = selection.name.replace("Bip001 ", "");
    sub = "Skeleton bone";
  } else if (selection.kind === "mesh") {
    title = selection.id;
    sub = "Mesh part";
  } else if (selection.kind === "skill") {
    title = selection.name;
    sub = "Bound skill";
  } else if (selection.kind === "attachment") {
    title = selection.id;
    sub = "Attachment socket";
  }

  const yawDeg = ((lookYaw * 180) / Math.PI).toFixed(0);
  const pitchDeg = ((lookPitch * 180) / Math.PI).toFixed(0);

  return (
    <div className="flex-shrink-0 px-2 pt-2 pb-1 border-b border-amber-500/10">
      <div className="text-[9px] uppercase tracking-[0.28em] text-amber-200/50 mb-1">Inspector</div>
      <div className="font-display text-sm font-bold text-amber-100 truncate">{title}</div>
      <div className="text-[10px] text-slate-500 truncate">{sub}</div>
      <div className="flex gap-2 mt-1 text-[9px] font-mono text-slate-600">
        <span>yaw {yawDeg}°</span>
        <span>pitch {pitchDeg}°</span>
      </div>
    </div>
  );
}

function AnimationInspector() {
  const currentAnim = useCharacterStore((s) => s.currentAnim);
  const clipMeta = useCharacterStore((s) => s.clipMeta);
  const animProgress = useCharacterStore((s) => s.animProgress);
  const castProgress = useEditorStore((s) => s.castProgress);
  const castSpec = useEditorStore((s) => s.castSpec);
  const duration = clipMeta.get(currentAnim.file)?.duration;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded border border-amber-500/15 bg-slate-900/50 p-2">
        <div className="text-[10px] font-semibold text-amber-200/80 mb-1">Live clip</div>
        <div className="font-mono text-[11px] text-slate-300">{currentAnim.name}</div>
        <div className="text-[9px] text-slate-600 truncate">{currentAnim.file}</div>
        {duration != null && (
          <div className="mt-1 text-[9px] text-slate-500">
            {duration.toFixed(2)}s · frame {Math.round((animProgress / 100) * (duration * 30))}
          </div>
        )}
      </div>
      {castProgress.active && (
        <div className="rounded border border-violet-500/20 bg-violet-950/30 p-2">
          <div className="text-[10px] font-semibold text-violet-200/80 mb-1">Cast sync</div>
          <div className="text-[10px] text-slate-400">
            extend ×{castSpec.extend.toFixed(1)}
            {castSpec.followRel && " · follow chained"}
          </div>
        </div>
      )}
      <ContentDrawer id="blend" title="Blend layer · 1D/2D · masks">
        <BlendControlsPanel />
      </ContentDrawer>
      <AnimationPanel />
    </div>
  );
}

function CombatInspector() {
  const combat = useCharacterStore((s) => s.combat);
  const stats = useCharacterStore((s) => s.combatStats);
  const setCombat = useCharacterStore((s) => s.setCombat);
  const triggerStrike = useCharacterStore((s) => s.triggerIncomingStrike);
  const resetStats = useCharacterStore((s) => s.resetCombatStats);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Training dummy at the aim target. Weapon tips land hits; shields block counter-strikes.
        Tallies mirror /world collider combat without a damage model.
      </p>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={combat.enabled}
          onChange={(e) => setCombat({ enabled: e.target.checked })}
          className="accent-rose-500"
        />
        <span className="text-[10px] text-slate-300">Show training dummy</span>
      </label>
      <div className="grid grid-cols-3 gap-1 text-center">
        {(
          [
            ["Hits", stats.hits, "text-cyan-300"],
            ["Blocks", stats.blocks, "text-sky-300"],
            ["Taken", stats.taken, "text-rose-400"],
          ] as const
        ).map(([label, val, color]) => (
          <div key={label} className="rounded bg-slate-900/60 py-1.5">
            <div className={`text-sm font-bold ${color}`}>{val}</div>
            <div className="text-[8px] uppercase tracking-wider text-slate-500">{label}</div>
          </div>
        ))}
      </div>
      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Hit radius</span>
        <span className="font-mono text-amber-300">{combat.hitRadius.toFixed(2)}</span>
      </label>
      <input
        type="range"
        min={0.1}
        max={1}
        step={0.01}
        value={combat.hitRadius}
        onChange={(e) => setCombat({ hitRadius: parseFloat(e.target.value) })}
        className="w-full h-1 bg-slate-700 rounded-full accent-rose-500"
      />
      <div className="flex gap-1">
        <button
          onClick={triggerStrike}
          disabled={!combat.enabled}
          className="flex-1 py-1 rounded text-[10px] font-semibold bg-rose-700/70 text-rose-100 disabled:opacity-40"
        >
          Strike now
        </button>
        <button
          onClick={resetStats}
          className="px-2 py-1 rounded text-[10px] bg-slate-700 text-slate-300"
        >
          Clear
        </button>
      </div>
      <ContentDrawer id="spar" title="Spar mode · AI opponents">
        <SparModePanel />
      </ContentDrawer>
      <ContentDrawer id="physics" title="Ragdoll & AoE lab">
        <PhysicsInspector />
      </ContentDrawer>
    </div>
  );
}

function SkillsInspector() {
  const recent = useSkillEffects((s) => s.recent);
  const active = useSkillEffects((s) => s.active);
  const classId = useGrudgeStore((s) => s.classId);
  const cls = classId ? getClass(classId) : null;

  return (
    <div className="flex flex-col gap-3">
      {cls && CLASS_DOMAIN[cls.id] && (
        <div className="rounded border border-amber-500/20 bg-slate-900/50 px-2 py-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: cls.color }}>
            {cls.name} · {CLASS_DOMAIN[cls.id].label}
          </div>
          <div className="text-[9px] text-slate-400 leading-snug">{CLASS_DOMAIN[cls.id].domain}</div>
          <div className="text-[9px] text-slate-600 mt-0.5">Edit scene: /viewer · tree fires mixer + SkillAPI</div>
        </div>
      )}
      {cls && (
        <SkillTree
          cls={cls}
          onFire={(skill) => fireBoundSkill(skill.n)}
        />
      )}
      <WeaponSkillBinder />
      <ContentDrawer id="forge" title="Bind clip · key · pad">
        <SkillForgePanel />
      </ContentDrawer>
      {active && (
        <div
          className="rounded border p-2"
          style={{ borderColor: `${active.color}44`, background: `${active.color}11` }}
        >
          <div className="text-[10px] font-bold" style={{ color: active.color }}>
            {active.skillName}
          </div>
          <div className="text-[9px] text-slate-500">Active burst</div>
        </div>
      )}
      {recent.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="text-[9px] uppercase tracking-wider text-slate-600">Recent</div>
          {recent.map((evt) => (
            <div
              key={evt.id}
              className="flex items-center gap-2 rounded bg-slate-900/50 px-2 py-1 border border-slate-800"
            >
              <span className="text-[10px] text-slate-300 truncate flex-1">{evt.skillName}</span>
            </div>
          ))}
        </div>
      )}
      <ContentDrawer id="vfx" title="Skill VFX (optional)">
        <SkillVfxEditor />
      </ContentDrawer>
    </div>
  );
}

function PhysicsInspector() {
  const impact = useEditorStore((s) => s.impactLab);
  const patch = useEditorStore((s) => s.patchImpactLab);
  const triggerExplosion = useEditorStore((s) => s.triggerExplosion);
  const isRagdoll = useCharacterStore((s) => s.isRagdoll);
  const triggerDeath = useCharacterStore((s) => s.triggerDeath);
  const resetRagdoll = useCharacterStore((s) => s.resetRagdoll);
  const weaponAim = useCharacterStore((s) => s.weaponAim);

  const blastAtAim = () => {
    triggerExplosion(0, weaponAim.forward);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Ragdoll reactions and AoE knockback use the same math as /world. Explosion ring
        visualizes radius at the aim target.
      </p>

      <div className="rounded border border-slate-700/50 bg-slate-900/40 p-2 flex flex-col gap-2">
        <div className="text-[10px] font-semibold text-amber-200/80">Ragdoll</div>
        <div className="flex gap-1">
          <button
            onClick={triggerDeath}
            disabled={isRagdoll}
            className="flex-1 py-1 rounded text-[10px] font-semibold bg-rose-800/80 text-rose-100 disabled:opacity-40"
          >
            Trigger ragdoll
          </button>
          <button
            onClick={resetRagdoll}
            disabled={!isRagdoll}
            className="flex-1 py-1 rounded text-[10px] font-semibold bg-emerald-800/60 text-emerald-100 disabled:opacity-40"
          >
            Reset pose
          </button>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={impact.ragdollOnHeavy}
            onChange={(e) => patch({ ragdollOnHeavy: e.target.checked })}
            className="accent-amber-500"
          />
          <span className="text-[10px] text-slate-400">Ragdoll on heavy (blunt) hits</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={impact.ragdollOnExplosion}
            onChange={(e) => patch({ ragdollOnExplosion: e.target.checked })}
            className="accent-amber-500"
          />
          <span className="text-[10px] text-slate-400">Ragdoll inside explosion</span>
        </label>
      </div>

      <div className="rounded border border-orange-500/20 bg-orange-950/20 p-2 flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-orange-200/80">
          <Bomb className="w-3 h-3" />
          AoE impact lab
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={impact.showAoeRing}
            onChange={(e) => patch({ showAoeRing: e.target.checked })}
            className="accent-orange-500"
          />
          <span className="text-[10px] text-slate-400">Show blast ring</span>
        </label>
        <label className="flex justify-between text-[10px] text-slate-400">
          <span>Radius</span>
          <span className="font-mono text-orange-300">{impact.aoeRadius.toFixed(1)}m</span>
        </label>
        <input
          type="range"
          min={0.5}
          max={5}
          step={0.1}
          value={impact.aoeRadius}
          onChange={(e) => patch({ aoeRadius: parseFloat(e.target.value) })}
          className="w-full h-1 bg-slate-700 rounded-full accent-orange-500"
        />
        <label className="flex justify-between text-[10px] text-slate-400">
          <span>Impulse</span>
          <span className="font-mono text-orange-300">{impact.aoeImpulse.toFixed(1)}</span>
        </label>
        <input
          type="range"
          min={1}
          max={15}
          step={0.5}
          value={impact.aoeImpulse}
          onChange={(e) => patch({ aoeImpulse: parseFloat(e.target.value) })}
          className="w-full h-1 bg-slate-700 rounded-full accent-orange-500"
        />
        <button
          onClick={blastAtAim}
          className="w-full py-1.5 rounded text-[10px] font-semibold bg-orange-600/80 text-orange-50 hover:bg-orange-500 transition-colors"
        >
          Test explosion at aim target
        </button>
      </div>
    </div>
  );
}

function ContentDrawer({
  id,
  title,
  children,
  defaultOpen = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded border border-slate-700/40 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1.5 bg-slate-900/50 hover:bg-slate-800/50"
      >
        <span className="text-[10px] font-semibold text-slate-300">{title}</span>
        <ChevronDown className={`w-3 h-3 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="p-2 border-t border-slate-800/60">{children}</div>}
    </div>
  );
}

function KitInspector() {
  const setShowBoneMapEditor = useCharacterStore((s) => s.setShowBoneMapEditor);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Visibility and grip on the loaded Toon kit. Does not swap loaders.
      </p>
      <ContentDrawer id="meshes" title="Armour & mesh visibility" defaultOpen>
        <MeshPanel />
      </ContentDrawer>
      <ContentDrawer id="weapon" title="Weapon grip" defaultOpen>
        <WeaponTunerPanel />
      </ContentDrawer>
      <ContentDrawer id="body" title="Body & posture">
        <BodyPanel />
      </ContentDrawer>
      <ContentDrawer id="edit" title="Mesh edit gizmo">
        <EditPanel />
      </ContentDrawer>
      <ContentDrawer id="controls" title="Viewport & look">
        <ControlsPanel />
      </ContentDrawer>
      <ContentDrawer id="harvest" title="Harvest tools">
        <HarvestPanel />
      </ContentDrawer>
      <button
        onClick={() => setShowBoneMapEditor(true)}
        className="w-full py-1.5 rounded border border-amber-500/30 text-[10px] text-amber-200/80"
      >
        Bone map (lab retarget only)
      </button>
    </div>
  );
}

function BakeInspector() {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Writes mesh · armour · weapon pack · hotbar skills onto Railway{" "}
        <code className="text-amber-200/70">characters.id</code>. GRDG-… is display only.
      </p>
      <ExportPanel />
    </div>
  );
}

export function InspectorPanel() {
  const tab = useEditorStore((s) => s.inspectorTab);
  const setTab = useEditorStore((s) => s.setInspectorTab);

  return (
    <div className="flex flex-col h-full min-h-0">
      <SelectionHeader />
      <div className="flex-shrink-0 px-2 py-1 flex gap-0.5 border-b border-amber-500/10">
        {TABS.map(({ id, icon: Icon, label, purpose }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            title={purpose}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded text-[8px] font-semibold uppercase transition-colors ${
              tab === id ? "bg-amber-500/15 text-amber-200" : "text-slate-500 hover:text-slate-300"
            }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </button>
        ))}
      </div>
      <p className="px-2 pt-1 text-[9px] text-slate-500 leading-snug">
        {TABS.find((t) => t.id === tab)?.purpose}
      </p>
      <div className="panel-scroll flex-1 overflow-y-auto p-2 min-h-0">
        {tab === "animation" && <AnimationInspector />}
        {tab === "kit" && <KitInspector />}
        {tab === "skills" && <SkillsInspector />}
        {tab === "combat" && <CombatInspector />}
        {tab === "bake" && <BakeInspector />}
      </div>
    </div>
  );
}