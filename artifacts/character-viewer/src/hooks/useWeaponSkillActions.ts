import { bakedClipUrl, loadBakedClip } from "@workspace/character-kit";
import {
  previewColorForSkillId,
  skillBlendFor,
  skillCastExtendFor,
  type WorldSkill,
} from "@workspace/game-content";
import { vfxConfigForSkillId } from "../lib/skillVfxOverrides";
import { bakedRelForWeaponSkill } from "../lib/weaponSkillClipOverrides";
import type { AnimationClip } from "../types/animations";
import { LOCOMOTION_ANIMS } from "../types/animations";
import { useCharacterStore } from "./useCharacterStore";
import { useEditorStore } from "./useEditorStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { useSkillEffects } from "./useSkillEffects";
import {
  getStudioDirector,
  STUDIO_ANIM_FADE,
} from "../lib/studioAnimDirector";

let castTimers: ReturnType<typeof setTimeout>[] = [];
function cancelCastTimers(): void {
  for (const t of castTimers) clearTimeout(t);
  castTimers = [];
}

function animClipForBaked(skill: WorldSkill): AnimationClip {
  return {
    name: skill.label,
    file: bakedClipUrl(skill.baked),
    pack: "combat",
    category: "combat",
    loop: false,
  };
}

function returnToIdle(): void {
  const idle = LOCOMOTION_ANIMS[0];
  if (idle) useCharacterStore.getState().setCurrentAnim(idle);
}

/** Play a canonical API weapon skill — same baked clip + VFX seam as /world. */
export function fireWeaponSkill(skill: WorldSkill): void {
  const store = useCharacterStore.getState();
  if (store.isRagdoll) return;

  cancelCastTimers();

  const classId = useGrudgeStore.getState().classId;
  const vfx = vfxConfigForSkillId(skill.id);
  const color =
    vfx && vfx.impact.enabled
      ? vfx.impact.color
      : vfx && vfx.cast.enabled
        ? vfx.cast.color
        : previewColorForSkillId(skill.id, "#f59e0b");
  const blend = skill.blend ?? skillBlendFor(skill.id, skill.animKey);
  const extend = skill.cast?.extend ?? skillCastExtendFor(skill.id);
  const baked = bakedRelForWeaponSkill(skill.id, skill.baked);
  const skillOnMixer: WorldSkill = { ...skill, baked };

  const fireEffect = () => {
    if (!classId) return;
    if (vfx && vfx.aoe.radius > 0 && vfx.physics.impulse > 0) {
      useEditorStore.getState().patchImpactLab({
        aoeRadius: vfx.aoe.radius,
        aoeImpulse: vfx.physics.impulse,
        aoeUp: vfx.physics.up,
        falloff: vfx.physics.falloff,
        showAoeRing: vfx.ground.enabled,
      });
      useEditorStore.getState().triggerExplosion(0, 2.5);
    }
    useSkillEffects.getState().fire(
      {
        id: skill.id,
        n: skill.label,
        i: "⚔",
        d: skill.description,
        icon: "",
        stats: {
          dmg: skill.damage,
          type: skill.damageType,
          ...(skill.cost?.mana != null ? { mana: skill.cost.mana } : {}),
          ...(skill.cost?.stamina != null ? { stamina: skill.cost.stamina } : {}),
        },
      },
      { classId, tier: 0, color },
    );
  };

  const playViaDirector = (rel: string, opts: { timeScale?: number; onEnd?: () => void }) => {
    const dir = getStudioDirector();
    if (!dir) {
      store.setCurrentAnim(animClipForBaked(skillOnMixer));
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        if (useCharacterStore.getState().isRagdoll) return;
        if (getStudioDirector() !== dir) return;
        dir.requestOneShot(clip, {
          fade: STUDIO_ANIM_FADE,
          timeScale: opts.timeScale ?? 1,
          blend,
          onEnd: opts.onEnd,
        });
      })
      .catch((err) => console.error("[studio] skill clip load failed", err));
  };

  if (extend > 1) {
    const extendSec = Math.max(0.1, extend);
    const castMs = 1200 * extendSec;
    const sessionAtCast = store.castSessionId;
    const castStillValid = () => {
      const s = useCharacterStore.getState();
      return !s.isRagdoll && s.castSessionId === sessionAtCast;
    };

    store.setCastTimeScale(1 / extendSec);
    store.setCurrentAnim(animClipForBaked(skillOnMixer));
    fireEffect();
    useEditorStore.getState().beginCast({
      skillName: skill.label,
      rel: baked,
      extend: extendSec,
      durationSec: castMs / 1000,
      followRel: skill.cast?.follow ?? null,
      channeling: true,
    });

    playViaDirector(baked, { timeScale: 1 / extendSec });

    castTimers.push(
      setTimeout(() => {
        if (!castStillValid()) return;
        useEditorStore.getState().endCast();
        const s1 = useCharacterStore.getState();
        s1.setCastTimeScale(1);
        if (skill.cast?.follow) {
          playViaDirector(skill.cast.follow, {
            onEnd: () => {
              if (!castStillValid()) return;
              useCharacterStore.getState().endHoverCast();
              returnToIdle();
            },
          });
          useEditorStore.getState().chainFollow();
        } else {
          s1.endHoverCast();
          returnToIdle();
        }
      }, castMs),
    );
    return;
  }

  if (store.castHoverHeight != null || store.castTimeScale !== 1) store.endHoverCast();
  store.setCurrentAnim(animClipForBaked(skillOnMixer));
  fireEffect();
  playViaDirector(baked, { onEnd: returnToIdle });
  useEditorStore.getState().select({ kind: "skill", name: skill.label });
}