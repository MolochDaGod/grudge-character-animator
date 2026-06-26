import { create } from "zustand";
import {
  PREFABS,
  PREFAB_BY_ID,
  resolveAttack,
  hash32,
  type PrefabCharacter,
  type ClassId,
  type FactionId,
  FACTION_BY_ID,
} from "@workspace/game-content";
import type { ChatLine } from "@/components/hud";

/** Combat resolves on a fixed 1s tick cadence (shown in the combat log HUD). */
export const COMBAT_TICK_MS = 1000;

export interface CombatDot {
  id: string;
  label: string;
  damagePerTick: number;
  damageType: string;
  ticksRemaining: number;
  sourceName: string;
}

export interface CombatEntity {
  id: string;
  name: string;
  raceId: string;
  classId: ClassId;
  faction: FactionId;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  defense: number;
  dots: CombatDot[];
  dead: boolean;
}

function frac(seed: string): number {
  return (parseInt(hash32(seed), 16) % 1000) / 1000;
}

function prefabLevel(p: PrefabCharacter): number {
  return 6 + p.stars * 4 + Math.round(frac(p.id) * 6);
}

function entityFromPrefab(p: PrefabCharacter, hpScale = 1): CombatEntity {
  const level = prefabLevel(p);
  const maxHp = Math.round(p.stats.hp * 18 * (1 + level * 0.04));
  const maxMana = Math.round(120 + p.stats.spd * 2.2 + (p.classId === "mage" ? 180 : 60));
  const startHp = Math.round(maxHp * hpScale);
  const startMana = Math.round(maxMana * (0.55 + frac(p.id + "mp") * 0.4));
  return {
    id: p.id,
    name: p.name,
    raceId: p.raceId,
    classId: p.classId,
    faction: p.faction,
    hp: startHp,
    maxHp,
    mana: startMana,
    maxMana,
    defense: p.stats.def * 42,
    dots: [],
    dead: false,
  };
}

function pushLog(log: ChatLine[], line: ChatLine): ChatLine[] {
  return [line, ...log].slice(0, 40);
}

const DOT_KEYWORDS = ["poison", "bleed", "burn", "dot", "venom", "plague", "curse"];

function wantsDot(skillName: string, damageType?: string): boolean {
  const hay = `${skillName} ${damageType ?? ""}`.toLowerCase();
  return DOT_KEYWORDS.some((k) => hay.includes(k));
}

export interface CastSkillInput {
  name: string;
  damage?: number | null;
  damageType?: string;
}

export interface CombatStore {
  entities: Record<string, CombatEntity>;
  activeId: string;
  targetId: string;
  tickCount: number;
  log: ChatLine[];
  initBattle: (activeId?: string, targetId?: string) => void;
  setActive: (id: string) => void;
  setTarget: (id: string) => void;
  tick: () => void;
  castSkill: (skill: CastSkillInput, attackerId?: string, targetId?: string) => void;
  entity: (id: string) => CombatEntity | undefined;
}

export const useCombatStore = create<CombatStore>((set, get) => ({
  entities: {},
  activeId: PREFABS[0]?.id ?? "",
  targetId: PREFABS[1]?.id ?? "",
  tickCount: 0,
  log: [],

  entity: (id) => get().entities[id],

  initBattle: (activeId, targetId) => {
    const entities: Record<string, CombatEntity> = {};
    for (const p of PREFABS) {
      const scale = p.id === activeId ? 1 : 0.72 + frac(p.id + "hp") * 0.26;
      entities[p.id] = entityFromPrefab(p, scale);
    }
    const active = activeId ?? PREFABS[0].id;
    const target = targetId ?? PREFABS.find((p) => p.id !== active)?.id ?? active;
    set({
      entities,
      activeId: active,
      targetId: target,
      tickCount: 0,
      log: pushLog([], {
        tag: "Combat",
        color: "#f5c45a",
        text: "Battle engaged — combat ticks every 1s.",
      }),
    });
  },

  setActive: (id) => set({ activeId: id }),

  setTarget: (id) => set({ targetId: id }),

  tick: () => {
    const { entities, tickCount, log } = get();
    const next: Record<string, CombatEntity> = { ...entities };
    let lines: ChatLine[] = log;
    const tickNo = tickCount + 1;

    for (const ent of Object.values(next)) {
      if (ent.dead || ent.dots.length === 0) continue;
      const remaining: CombatDot[] = [];
      for (const dot of ent.dots) {
        if (dot.ticksRemaining <= 0) continue;
        const dmg = Math.max(1, Math.round(dot.damagePerTick));
        ent.hp = Math.max(0, ent.hp - dmg);
        lines = pushLog(lines, {
          tag: `Tick ${tickNo}`,
          color: "#e07b54",
          text: `${ent.name} takes ${dmg} ${dot.damageType} from ${dot.label} (${dot.sourceName}).`,
        });
        const left = dot.ticksRemaining - 1;
        if (left > 0) remaining.push({ ...dot, ticksRemaining: left });
      }
      ent.dots = remaining;
      if (ent.hp <= 0) {
        ent.dead = true;
        lines = pushLog(lines, {
          tag: "Combat",
          color: "#ef4444",
          text: `${ent.name} has been defeated.`,
        });
      }
    }

    set({ entities: next, tickCount: tickNo, log: lines });
  },

  castSkill: (skill, attackerId, targetId) => {
    const state = get();
    const atkId = attackerId ?? state.activeId;
    const defId = targetId ?? state.targetId;
    const entities = { ...state.entities };
    const attacker = entities[atkId];
    const defender = entities[defId];
    if (!attacker || !defender || attacker.dead || defender.dead) return;

    const baseDamage = skill.damage ?? 48 + Math.round(frac(skill.name + atkId) * 220);
    const result = resolveAttack({
      baseDamage,
      defenderDefense: defender.defense,
      critChance: 0.12 + frac(atkId + skill.name) * 0.08,
      blockChance: 0.08 + frac(defId) * 0.1,
      rng: () => frac(`${state.tickCount}:${atkId}:${skill.name}:${defId}`),
    });

    defender.hp = Math.max(0, defender.hp - Math.round(result.netDamage));
    if (defender.hp <= 0) defender.dead = true;

    const dmgType = skill.damageType ?? "physical";
    let lines = state.log;
    const parts: string[] = [];
    if (result.crit) parts.push("CRIT");
    if (result.blocked) parts.push("blocked");
    const suffix = parts.length ? ` (${parts.join(", ")})` : "";
    lines = pushLog(lines, {
      tag: "Combat",
      color: FACTION_BY_ID[attacker.faction]?.color ?? "#f5a05a",
      text: `${attacker.name}'s ${skill.name} hits ${defender.name} for ${Math.round(result.netDamage)} ${dmgType} damage${suffix}.`,
    });

    if (wantsDot(skill.name, dmgType) && !defender.dead) {
      const dot: CombatDot = {
        id: `${skill.name}-${atkId}`,
        label: skill.name,
        damagePerTick: Math.max(4, Math.round(baseDamage * 0.18)),
        damageType: dmgType,
        ticksRemaining: 4,
        sourceName: attacker.name,
      };
      defender.dots = [...defender.dots.filter((d) => d.id !== dot.id), dot];
      lines = pushLog(lines, {
        tag: "Combat",
        color: "#a78bfa",
        text: `${defender.name} is afflicted by ${skill.name} (4 ticks).`,
      });
    }

    if (defender.dead) {
      lines = pushLog(lines, {
        tag: "Combat",
        color: "#ef4444",
        text: `${defender.name} has been defeated.`,
      });
    }

    set({ entities, log: lines });
  },
}));

/** Portrait + ring for a prefab chip. */
export function prefabFrameMeta(p: PrefabCharacter) {
  return {
    level: prefabLevel(p),
    ringColor: FACTION_BY_ID[p.faction]?.color ?? "#f5c45a",
    subtitle: p.title,
  };
}

export function prefabById(id: string): PrefabCharacter | undefined {
  return PREFAB_BY_ID[id];
}