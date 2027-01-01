// Global keyboard + game-controller listener for GRUDGE skill hotkeys.
//
// Reads the active class's skill bindings (see useSkillBindings). On a matching
// key press OR gamepad button press it plays the bound animation clip and fires
// the skill's effect through the existing useSkillEffects seam. Stores are read
// via getState() inside the listeners so the handlers never go stale and don't
// need to re-subscribe on every binding change.
import { useEffect } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { useSkillEffects } from "./useSkillEffects";
import { useSkillBindings } from "./useSkillBindings";
import { getClass, findSkillInClass } from "../types/grudgeClasses";
import { findClip } from "../types/animLibrary";
import { LOCOMOTION_ANIMS } from "../types/animations";
import { useEditorStore } from "./useEditorStore";
import {
  ANIM_BY_KEY,
  metaForClassSkill,
  previewColorForSkillId,
  stanceToPlayHud,
} from "@workspace/game-content";
import { bakedClipUrl, loadBakedClip } from "@workspace/character-kit";
import {
  getStudioDirector,
  STUDIO_ANIM_FADE,
} from "../lib/studioAnimDirector";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/**
 * Fire a bound skill by name for the active class: play its assigned animation
 * (if any) and dispatch its placeholder effect. Exported so the Forge panel's
 * "test" buttons and the on-screen hotbar can trigger the exact same path.
 */
// Pending timers for an in-flight extended hover-cast, kept at module scope so a
// new cast (or any re-fire) cancels the previous one instead of overlapping.
let castTimers: ReturnType<typeof setTimeout>[] = [];
function cancelCastTimers(): void {
  for (const t of castTimers) clearTimeout(t);
  castTimers = [];
}

/** `as` is the class whose skill it is, when that isn't the studio's own (a hero picked on deck). */
export function fireBoundSkill(
  skillName: string,
  as?: ReturnType<typeof useGrudgeStore.getState>["classId"],
): void {
  const classId = as ?? useGrudgeStore.getState().classId;
  if (!classId) return;
  const cls = getClass(classId);
  if (!cls) return;
  const found = findSkillInClass(cls, skillName);
  if (!found) return;

  const store = useCharacterStore.getState();
  // While ragdolled the Die/Reset contract owns the bones — refuse to fire so a
  // skill can never yank the character out of physics or schedule a lift.
  if (store.isRagdoll) return;

  const binding = useSkillBindings.getState().bindingFor(classId, skillName);
  const clip = findClip(binding.animFile);
  const meta = metaForClassSkill(found.skill.id);
  const bakedRel = meta ? ANIM_BY_KEY[meta.animKey]?.baked : undefined;

  // Any fresh skill press supersedes an in-flight cast.
  cancelCastTimers();

  const fireEffect = () =>
    useSkillEffects.getState().fire(found.skill, {
      classId,
      tier: found.tier,
      color: previewColorForSkillId(found.skill.id, cls.color),
    });

  const playBakedOnMixer = (rel: string, onEnd?: () => void) => {
    const dir = getStudioDirector();
    if (!dir) {
      store.setCurrentAnim({
        name: skillName,
        file: bakedClipUrl(rel),
        pack: "combat",
        category: "combat",
        loop: false,
      });
      return;
    }
    loadBakedClip(rel)
      .then((threeClip) => {
        if (useCharacterStore.getState().isRagdoll) return;
        if (getStudioDirector() !== dir) return;
        dir.requestOneShot(threeClip, {
          fade: STUDIO_ANIM_FADE,
          onEnd,
        });
      })
      .catch((err) => console.error("[studio] class skill clip load failed", err));
  };

  // ── Extended hover-cast path ───────────────────────────────────────────
  // Lift to `hoverHeight`, stretch the cast clip over `castSeconds` (slowed by
  // `castExtend`×), optionally chain a follow-up attack, then settle back to a
  // grounded idle. Purely presentational; the ragdoll path forcibly clears it.
  if (binding.hoverCast && clip) {
    const extend = Math.max(0.1, binding.castExtend || 1);
    const castMs = Math.max(0, binding.castSeconds) * 1000;
    const attack = findClip(binding.attackFile);
    const idle = LOCOMOTION_ANIMS[0] ?? null;

    // A delayed callback must no-op if the world moved on under it. The store
    // bumps `castSessionId` on death, revive, and race change, so capturing it
    // here and comparing later permanently invalidates this cast across any of
    // those — even a quick die→reset before the timeout fires. The isRagdoll
    // check is a redundant fast-path for the common mid-cast death.
    const sessionAtCast = store.castSessionId;
    const castStillValid = () => {
      const s = useCharacterStore.getState();
      return !s.isRagdoll && s.castSessionId === sessionAtCast;
    };

    store.setCastTimeScale(1 / extend);
    store.setCastHoverHeight(binding.hoverHeight);
    store.setCurrentAnim(clip);
    fireEffect();

    useEditorStore.getState().beginCast({
      skillName,
      rel: binding.animFile ?? null,
      extend,
      durationSec: binding.castSeconds,
      followRel: binding.attackFile ?? null,
      channeling: true,
    });

    castTimers.push(
      setTimeout(() => {
        if (!castStillValid()) return;
        useEditorStore.getState().endCast();
        // Cast finished: restore full speed for the follow-up / settle.
        const s1 = useCharacterStore.getState();
        s1.setCastTimeScale(1);
        if (attack) {
          s1.setCurrentAnim(attack);
          useEditorStore.getState().chainFollow();
          // Hold the lift briefly through the attack, then settle to ground.
          castTimers.push(
            setTimeout(() => {
              if (!castStillValid()) return;
              const s2 = useCharacterStore.getState();
              s2.endHoverCast();
              if (idle) s2.setCurrentAnim(idle);
            }, 700),
          );
        } else {
          s1.endHoverCast();
          if (idle) s1.setCurrentAnim(idle);
        }
      }, castMs),
    );
    return;
  }

  // ── Default (instant) path ─────────────────────────────────────────────
  // If a hover-cast was mid-flight, clear it so this plain skill plays grounded
  // and at normal speed instead of inheriting the cast's lift / time scale.
  if (store.castHoverHeight != null || store.castTimeScale !== 1) store.endHoverCast();
  if (bakedRel) {
    store.setCurrentAnim({
      name: skillName,
      file: bakedClipUrl(bakedRel),
      pack: "combat",
      category: "combat",
      loop: false,
    });
    playBakedOnMixer(bakedRel, () => {
      const idle = LOCOMOTION_ANIMS[0];
      if (idle) useCharacterStore.getState().setCurrentAnim(idle);
    });
  } else if (clip) {
    store.setCurrentAnim(clip);
  }
  fireEffect();
  useEditorStore.getState().select({ kind: "skill", name: skillName });

  if (found.skill.id === "worge.bear-form" || found.skill.id === "worge.alpha-bear") {
    useCharacterStore.getState().setForm("bear");
  }
  if (found.skill.id === "verduror.jade-mist-form" || found.skill.id === "verduror.celestial-form") {
    useCharacterStore.getState().setForm("iguana");
  }
}

export function useSkillHotkeys(): void {
  // Clear any pending hover-cast timers when the hotkey host unmounts (e.g.
  // navigating away from the viewer) so stale callbacks can't mutate the store.
  useEffect(() => cancelCastTimers, []);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(document.activeElement)) return;
      // While shapeshifted, the form hotkeys own keys 1-5 — yield entirely.
      if (useCharacterStore.getState().currentFormId) return;
      if (stanceToPlayHud(useCharacterStore.getState().stanceMode) !== "combat") return;
      const classId = useGrudgeStore.getState().classId;
      if (!classId) return;
      const binds = useSkillBindings.getState().bindingsFor(classId);
      const hit = Object.entries(binds).find(([, b]) => b.key === e.code);
      if (!hit) return;
      e.preventDefault();
      fireBoundSkill(hit[0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Gamepad — poll on rAF, fire on the rising edge of each button.
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    let raf = 0;
    const prev: boolean[] = [];
    const poll = () => {
      const pads = navigator.getGamepads();
      const gp = Array.from(pads).find((p) => p) ?? null;
      if (gp) {
        const classId = useGrudgeStore.getState().classId;
        if (
          classId &&
          !useCharacterStore.getState().currentFormId &&
          stanceToPlayHud(useCharacterStore.getState().stanceMode) === "combat"
        ) {
          const binds = useSkillBindings.getState().bindingsFor(classId);
          gp.buttons.forEach((btn, i) => {
            const pressed = btn.pressed || btn.value > 0.5;
            if (pressed && !prev[i]) {
              const hit = Object.entries(binds).find(([, b]) => b.pad === i);
              if (hit) fireBoundSkill(hit[0]);
            }
            prev[i] = pressed;
          });
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, []);
}
