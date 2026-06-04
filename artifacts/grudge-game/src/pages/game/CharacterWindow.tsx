import { useMemo, useState } from "react";
import { CLASSES, grudgeId, hash32, type ClassId } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import {
  ModalPanel,
  EquipSlot,
  KitTabs,
  KitButton,
  tex,
  type Rarity,
} from "@/components/kit";
import { classEmblem } from "@/lib/emblems";

const LEFT_SLOTS = ["Head", "Shoulders", "Chest", "Shirt", "Bracers", "Gloves"] as const;
const RIGHT_SLOTS = ["Belt", "Pants", "Boots", "Necklace", "Finger", "Trinket"] as const;
const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

function seeded(seed: string) {
  let h = parseInt(hash32(seed).slice(0, 8), 16) || 1;
  return () => {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    return h / 0x7fffffff;
  };
}

export default function CharacterWindow() {
  const [classId, setClassId] = useState<ClassId>("warrior");
  const [tab, setTab] = useState<"stats" | "reps" | "titles">("stats");
  const cls = CLASSES.find((c) => c.id === classId)!;
  const gid = grudgeId(`character:${classId}`);

  const data = useMemo(() => {
    const rnd = seeded(gid);
    const r = (lo: number, hi: number) => Math.round(lo + rnd() * (hi - lo));
    const equip = (n: number) => RARITIES[Math.min(RARITIES.length - 1, Math.floor(rnd() * 6))] ?? "common";
    return {
      hp: r(40000, 90000),
      energy: 1000,
      str: r(200, 700),
      agi: r(150, 500),
      sta: r(400, 1000),
      avoid: r(100, 300),
      intel: r(40, 600),
      spirit: r(40, 400),
      dmgLo: r(400, 900),
      dmgHi: r(1500, 3000),
      atkSpd: (r(10, 24) / 10).toFixed(1),
      dps: r(800, 2400),
      armor: r(4000, 12000),
      durability: r(80, 100),
      speed: (r(10, 18) / 10).toFixed(1),
      mobility: r(60, 110),
      level: r(10, 40),
      talent: r(2, 12),
      xp: r(2000, 9999),
      equipRarity: Array.from({ length: 14 }, (_, i) => equip(i)),
    };
  }, [gid]);

  const StatRow = ({ k, v, accent }: { k: string; v: React.ReactNode; accent?: boolean }) => (
    <div className="flex items-center justify-between py-[3px] text-[13px]">
      <span className="text-muted-foreground">{k}</span>
      <span className={accent ? "font-semibold text-red-400" : "font-semibold text-amber-100/90"}>{v}</span>
    </div>
  );

  const Sep = () => (
    <img src={tex("Character_Window/CharacterWindow_Stats_Separator.png")} alt="" className="my-2 w-full opacity-80" />
  );

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        <ModalPanel
          title="Character"
          onClose={() => {}}
          className="w-[760px] max-w-full"
          style={{ minHeight: 560 }}
        >
          <KitTabs
            className="mb-4"
            active={tab}
            onChange={(id) => setTab(id as typeof tab)}
            tabs={[
              { id: "stats", label: "Statistics" },
              { id: "reps", label: "Reputations" },
              { id: "titles", label: "Titles" },
            ]}
          />

          <div className="grid grid-cols-[1fr_320px] gap-4">
            {/* Paper doll */}
            <div>
              <div className="flex flex-col items-center text-center">
                <img
                  src={classEmblem(classId)}
                  alt={cls.name}
                  className="mb-1 h-16 w-16 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                />
                <div className="font-serif text-lg font-bold text-amber-200">CHARACTERNAME</div>
                <div className="text-xs italic text-muted-foreground">{cls.name}</div>
              </div>
              <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
                <div className="flex flex-col gap-2">
                  {LEFT_SLOTS.map((s, i) => (
                    <EquipSlot key={s} type={s} rarity={data.equipRarity[i]} />
                  ))}
                </div>
                <div className="relative flex items-end justify-center">
                  <img
                    src={tex("Character_Window/CharacterWindow_Character_Example.png")}
                    alt="character"
                    className="max-h-[360px] object-contain opacity-90 drop-shadow-[0_0_30px_rgba(0,0,0,0.8)]"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  {RIGHT_SLOTS.map((s, i) => (
                    <EquipSlot key={s} type={s} rarity={data.equipRarity[i + 6]} />
                  ))}
                </div>
              </div>
              <div className="mt-3 flex justify-center gap-2">
                <EquipSlot type="Weapon" rarity={data.equipRarity[12]} />
                <EquipSlot type="Shield" rarity={data.equipRarity[13]} />
              </div>
            </div>

            {/* Stats */}
            <div className="kit-scroll max-h-[460px] overflow-y-auto pr-1">
              {tab === "stats" && (
                <>
                  <StatRow k="Health Points" v={data.hp.toLocaleString()} />
                  <StatRow k="Energie" v={data.energy} />
                  <Sep />
                  <StatRow k="Strength" v={data.str} />
                  <StatRow k="Agility" v={data.agi} />
                  <StatRow k="Stamina" v={data.sta} />
                  <StatRow k="Avoidance" v={data.avoid} />
                  <StatRow k="Intelect" v={data.intel} />
                  <StatRow k="Spirit" v={data.spirit} />
                  <Sep />
                  <StatRow k="Damage" v={`${data.dmgLo}-${data.dmgHi}`} />
                  <StatRow k="Attack Speed" v={data.atkSpd} />
                  <StatRow k="DPS" v={data.dps} accent />
                  <Sep />
                  <StatRow k="Armor" v={data.armor.toLocaleString()} />
                  <StatRow k="Durability" v={`${data.durability}/100`} />
                  <StatRow k="Speed" v={data.speed} />
                  <StatRow k="Mobility" v={data.mobility} />
                  <Sep />
                  <StatRow k="Level" v={data.level} />
                  <StatRow k="Talent Points" v={data.talent} />
                  <StatRow k="Experience" v={`${data.xp}/10 000`} />
                </>
              )}
              {tab === "reps" && (
                <div className="space-y-3 pt-2">
                  {["Iron Covenant", "Ashen Order", "Worg Clans", "Free Cities"].map((f, i) => {
                    const pct = [0.8, 0.45, 0.6, 0.3][i];
                    return (
                      <div key={f}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="text-amber-100/90">{f}</span>
                          <span className="text-muted-foreground">{Math.round(pct * 100)}%</span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-sm bg-black/50 ring-1 ring-black/60">
                          <div className="h-full bg-gradient-to-r from-amber-700 to-amber-400" style={{ width: `${pct * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {tab === "titles" && (
                <div className="space-y-2 pt-2 text-sm">
                  {["The Unbroken", "Ember-Touched", "Slayer of Kings", "Warlord", "Worgbane"].map((t, i) => (
                    <div
                      key={t}
                      className={`flex items-center gap-2 rounded px-2 py-1.5 ${i === 0 ? "bg-amber-500/10 text-amber-200" : "text-muted-foreground"}`}
                    >
                      <span className={`h-3 w-3 rounded-sm ${i === 0 ? "bg-amber-400" : "border border-muted-foreground/40"}`} />
                      {t}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="flex gap-1">
              {CLASSES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setClassId(c.id)}
                  className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] uppercase tracking-wide transition ${
                    c.id === classId ? "bg-amber-500/15 text-amber-200" : "text-muted-foreground hover:text-amber-100"
                  }`}
                >
                  <img
                    src={classEmblem(c.id)}
                    alt=""
                    className={`h-5 w-5 object-contain transition ${c.id === classId ? "" : "opacity-60"}`}
                  />
                  {c.name.split(" ")[0]}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">{gid}</span>
          </div>
        </ModalPanel>
      </div>
    </GameScreen>
  );
}
