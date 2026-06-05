import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Globe } from "@/components/kit";
import {
  useGrudgeClasses,
  useGrudgeWeaponSkills,
  useGrudgeWeapons,
  classList,
  allWeaponTypes,
  weaponSkillGrid,
  flattenWeaponSkills,
  flattenWeapons,
  computeWeaponStats,
  tierForRank,
  type FlatWeaponSkill,
} from "@/lib/grudge-api";
import {
  PartyFrame,
  CastBar,
  Minimap,
  QuestTracker,
  ChatPanel,
  XpBar,
  HudMenuButtons,
  WeaponSwap,
  ActionRow,
  classVitals,
  frac,
  useChatLines,
  type ChatTab,
  type Objective,
} from "@/components/hud";

const PLAYER_RANK = 24;

export default function GameHud() {
  const classesQ = useGrudgeClasses();
  const skillsQ = useGrudgeWeaponSkills();
  const weaponsQ = useGrudgeWeapons();
  const [classId, setClassId] = useState("warrior");
  const [weaponIdx, setWeaponIdx] = useState(0);
  const [castSkill, setCastSkill] = useState<FlatWeaponSkill | null>(null);
  const [castToken, setCastToken] = useState(0);
  const [chatTab, setChatTab] = useState<ChatTab>("Combat");

  const classes = classList(classesQ.data);
  const cls = classes.find((c) => c.id === classId) ?? classes[0];
  const party = classes;

  const weaponTypes = useMemo(() => allWeaponTypes(skillsQ.data), [skillsQ.data]);
  const activeWeapon = weaponTypes[Math.min(weaponIdx, Math.max(0, weaponTypes.length - 1))];
  const bar = weaponSkillGrid(activeWeapon, 10);

  const defaultCast = flattenWeaponSkills(activeWeapon)[0];
  const shownCast = castSkill ?? defaultCast;

  const tier = tierForRank(classesQ.data, PLAYER_RANK);

  // Real weapon catalog (weapons.json) → tooltip enrichment for the swap strip.
  // Maps a weapon-skill TYPE id (e.g. "SWORD") to a representative real weapon
  // and its top stat at the player's tier, so the strip reflects live gear data.
  const weaponTip = useMemo(() => {
    const items = flattenWeapons(weaponsQ.data);
    return (typeId: string): string | undefined => {
      const key = typeId.toLowerCase();
      const match = items.find(
        (it) =>
          it.categoryKey.toLowerCase().includes(key) ||
          key.includes(it.categoryKey.toLowerCase().replace(/s$/, "")),
      );
      if (!match) return undefined;
      const top = computeWeaponStats(match, Math.max(1, tier?.minRank ?? 1))[0];
      return top ? `${match.name} · ${top.label} ${top.value}` : match.name;
    };
  }, [weaponsQ.data, tier]);

  const objectives: Objective[] = useMemo(() => {
    if (!activeWeapon) return [];
    return activeWeapon.slots.slice(0, 5).map((slot) => ({
      text: `Master ${slot.label}: ${slot.skills[0]?.name ?? "—"}`,
      done: slot.unlockTier <= 2,
    }));
  }, [activeWeapon]);

  const chatLines = useChatLines(cls, party, activeWeapon, chatTab);

  if (classesQ.isLoading || skillsQ.isLoading) {
    return (
      <div className="kit-stage flex h-screen w-full items-center justify-center text-sm text-muted-foreground">
        Loading the battlefield…
      </div>
    );
  }
  if (classesQ.error || skillsQ.error || !cls) {
    return (
      <div className="kit-stage flex h-screen w-full items-center justify-center text-sm text-red-400">
        Couldn't reach the Grudge ObjectStore feed.
      </div>
    );
  }

  const v = classVitals(cls, true);

  const onCast = (s: FlatWeaponSkill) => {
    setCastSkill(s);
    setCastToken((t) => t + 1);
  };

  return (
    <div className="kit-stage relative h-screen w-full overflow-hidden">
      <Link
        href="/"
        className="absolute left-4 top-3 z-50 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
      >
        <ArrowLeft className="h-4 w-4" /> Codex
      </Link>

      {/* Player + party (top-left) */}
      <div className="absolute left-3 top-11 z-10 space-y-0.5">
        <PartyFrame cls={cls} rank={PLAYER_RANK} active />
        {party
          .filter((c) => c.id !== cls.id)
          .map((c) => (
            <PartyFrame
              key={c.id}
              cls={c}
              rank={8 + Math.round(frac(c.id) * 22)}
              onClick={() => {
                setClassId(c.id);
                setWeaponIdx(0);
                setCastSkill(null);
              }}
            />
          ))}
      </div>

      {/* Cast bar / focus (top-center) */}
      <div className="absolute left-1/2 top-12 z-10 w-[380px] -translate-x-1/2">
        <div className="mb-1 text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
          {cls.name} · {activeWeapon?.name ?? "Unarmed"}
        </div>
        <CastBar skill={shownCast} castToken={castToken} />
      </div>

      {/* Minimap + objectives (top-right) */}
      <div className="absolute right-3 top-10 z-10 flex flex-col items-end gap-2">
        <Minimap territory={tier?.name ? `${tier.name} Reach` : "The Ashen Reach"} />
        {objectives.length > 0 && <QuestTracker title={`${activeWeapon?.name ?? ""} Mastery`} objectives={objectives} />}
      </div>

      {/* Chat / combat log (bottom-left, lifted above the action bar) */}
      <div className="absolute bottom-[104px] left-3 z-10">
        <ChatPanel lines={chatLines} tab={chatTab} onTab={setChatTab} />
      </div>

      {/* Action bar cluster (bottom-center) */}
      <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
        <div className="mb-1.5 flex justify-center">
          <WeaponSwap
            weapons={weaponTypes}
            activeIdx={weaponIdx}
            tipFor={weaponTip}
            onPick={(i) => {
              setWeaponIdx(i);
              setCastSkill(null);
            }}
          />
        </div>
        <div className="flex items-end gap-3">
          <Globe kind="red" value={v.hpFrac} size={88} text={`${Math.round(v.hpFrac * 100)}%`} />
          <div className="flex flex-col items-stretch gap-1.5" style={{ width: 545 }}>
            <ActionRow skills={bar} selectedId={shownCast?.id ?? null} onCast={onCast} />
            <XpBar value={frac(cls.id + "xp") * 0.8 + 0.1} level={PLAYER_RANK} />
          </div>
          <Globe kind="blue" value={v.manaFrac} size={88} text={`${Math.round(v.manaFrac * 100)}%`} />
          <HudMenuButtons />
        </div>
      </div>
    </div>
  );
}
