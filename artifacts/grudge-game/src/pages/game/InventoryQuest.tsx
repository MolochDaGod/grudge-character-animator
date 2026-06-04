import { useMemo, useState } from "react";
import { grudgeId, hash32 } from "@workspace/game-content";
import { GameScreen } from "@/components/kit/GameScreen";
import { ModalPanel, Slot, KitButton, KitTooltip, iconForIndex, tex, RARITY, type Rarity } from "@/components/kit";

const GRID = 28; // 7 x 4
const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];
const REWARD_TEX: Record<Rarity, string> = {
  common: "Dialog/Dialog_Rewards_ItemSlot_Gray.png",
  uncommon: "Dialog/Dialog_Rewards_ItemSlot_Green.png",
  rare: "Dialog/Dialog_Rewards_ItemSlot_Blue.png",
  epic: "Dialog/Dialog_Rewards_ItemSlot_Purple.png",
  legendary: "Dialog/Dialog_Rewards_ItemSlot_Orange.png",
};

export default function InventoryQuest() {
  const [accepted, setAccepted] = useState(false);
  const gid = grudgeId("inventory:demo");

  const items = useMemo(() => {
    return Array.from({ length: GRID }, (_, i) => {
      const h = parseInt(hash32(`${gid}:${i}`).slice(0, 4), 16);
      const filled = h % 5 !== 0; // ~80% filled
      return filled
        ? { icon: iconForIndex(h), rarity: RARITIES[h % RARITIES.length], qty: h % 3 === 0 ? (h % 40) + 1 : undefined }
        : null;
    });
  }, [gid]);

  return (
    <GameScreen title="">
      <div className="flex flex-wrap items-start justify-center gap-6 px-4 pb-10">
        {/* Inventory */}
        <ModalPanel title="Inventory" onClose={() => {}} className="w-[420px] max-w-full">
          <div className="grid grid-cols-7 justify-items-center gap-1.5">
            {items.map((it, i) => (
              <div key={i} className="group relative">
                <Slot
                  variant="inventory"
                  size={48}
                  icon={it?.icon}
                  rarity={it?.rarity}
                  cornerText={it?.qty}
                />
                {it && i === 0 && (
                  <div className="pointer-events-none absolute left-[52px] top-0 z-40 hidden w-60 group-hover:block">
                    <KitTooltip>
                      <div className="font-serif text-sm font-bold" style={{ color: RARITY[it.rarity] }}>
                        Ashfang, One-Hand Sword
                      </div>
                      <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>One-Hand Sword</span>
                        <span style={{ color: RARITY[it.rarity] }}>Unique</span>
                      </div>
                      <div className="flex justify-between text-[11px]"><span>Damage</span><span className="text-amber-100">402-895</span></div>
                      <div className="flex justify-between text-[11px]"><span>Attack Speed</span><span className="text-amber-100">1.8</span></div>
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-emerald-400">
                        <div>+ 345 Strength</div>
                        <div>+ 230 Stamina</div>
                        <div>+ 240 Agility</div>
                      </div>
                      <div className="mt-1.5 text-[11px] text-sky-300">+ 5% Crit Chance</div>
                      <div className="mt-1.5 text-[10px] text-muted-foreground">Requires Level 15 · Durability 90/90</div>
                      <div className="mt-1.5 border-t border-amber-900/30 pt-1.5 text-[10px] italic text-amber-200/60">
                        "Forged in the last ember of a dying forge."
                      </div>
                    </KitTooltip>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-amber-900/30 pt-3">
            <div className="flex items-center gap-3 text-sm font-semibold">
              <span className="flex items-center gap-1 text-amber-300"><span className="h-3 w-3 rounded-full bg-amber-400" />5 874</span>
              <span className="flex items-center gap-1 text-slate-300"><span className="h-3 w-3 rounded-full bg-slate-300" />254</span>
              <span className="flex items-center gap-1 text-orange-400"><span className="h-3 w-3 rounded-full bg-orange-600" />264</span>
            </div>
            <KitButton size="md">Send</KitButton>
          </div>
        </ModalPanel>

        {/* Quest dialog */}
        <ModalPanel title="Dialog" onClose={() => {}} className="w-[440px] max-w-full">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-lg text-amber-400">!</span>
            <h3 className="font-serif text-base font-bold text-amber-200">The Ashen Vanguard's Plea</h3>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The Iron Covenant has held the Ember Gate for three winters, but the worg
            clans press harder each night. Cull their numbers, recover the stolen
            tokens, and break their warbands before the gate falls.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Return to me when the deed is done and the Covenant will not forget your
            service, warlord.
          </p>

          <div className="mt-4 space-y-1.5">
            {[
              ["0/20", "Creatures Slain"],
              ["0/5", "Tokens Collected"],
              ["0/10", "Captains Slain"],
            ].map(([n, label]) => (
              <div key={label} className="flex items-center gap-2 text-sm">
                <span className="font-mono text-amber-300">{n}</span>
                <span className="text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>

          <img src={tex("Dialog/Dialog_Rewards_Separator.png")} alt="" className="my-3 w-full opacity-80" />
          <div className="text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/80">Rewards</div>
          <div className="mt-2 flex justify-center gap-3">
            {(["legendary", "rare", "epic"] as Rarity[]).map((r, i) => (
              <Slot key={i} size={56} bgSrc={REWARD_TEX[r]} icon={iconForIndex(i + 2)} />
            ))}
          </div>

          <div className="mt-5 flex justify-center">
            <KitButton size="lg" tone={accepted ? "green" : "yellow"} onClick={() => setAccepted(true)}>
              {accepted ? "Accepted" : "Accept"}
            </KitButton>
          </div>
        </ModalPanel>
      </div>
    </GameScreen>
  );
}
