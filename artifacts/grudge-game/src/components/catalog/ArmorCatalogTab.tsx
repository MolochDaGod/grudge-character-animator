import { useMemo, useState } from "react";
import { Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  useGrudgeArmor,
  armorItems,
  armorSlot,
  armorIconCandidates,
  grudgeAssetUrl,
  type GrudgeArmorItem,
  type GrudgeArmorStats,
} from "@/lib/grudge-api";
import { CatalogError, CatalogLoading, TIER_COLORS, IconImg } from "./catalogShared";

const SLOT_ORDER = [
  "helm",
  "shoulder",
  "chest",
  "hands",
  "legs",
  "feet",
  "ring",
  "necklace",
  "relic",
];

const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  mana: "Mana",
  crit: "Crit %",
  block: "Block %",
  defense: "Defense",
};

function computeArmorStats(stats: GrudgeArmorStats, tier: number) {
  const t = Math.max(1, tier);
  const lines: { key: string; label: string; value: number }[] = [];
  for (const key of ["hp", "mana", "crit", "block", "defense"] as const) {
    const base = stats[`${key}Base`] ?? 0;
    const per = stats[`${key}PerTier`] ?? 0;
    const value = Math.round((base + per * (t - 1)) * 10) / 10;
    if (value !== 0) {
      lines.push({ key, label: STAT_LABELS[key], value });
    }
  }
  return lines;
}

function ArmorDetail({ item, tier }: { item: GrudgeArmorItem; tier: number }) {
  const stats = computeArmorStats(item.stats, tier);
  const hasProc = item.proc && item.proc !== "—" && item.proc.trim() !== "";
  const hasPassive = item.passive && item.passive !== "—";
  const hasEffect = item.effect && item.effect !== "—";
  const hasSet = item.setBonus && item.setBonus !== "—";

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-serif">{item.name}</CardTitle>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="secondary">{item.type}</Badge>
          <Badge variant="outline">{item.material}</Badge>
          <Badge variant="outline" style={{ color: TIER_COLORS[tier] }}>
            Tier {tier}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {item.lore && (
          <p className="text-muted-foreground italic border-l-2 border-primary/20 pl-3">{item.lore}</p>
        )}

        {stats.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {stats.map((s) => (
              <Badge key={s.key} variant="outline" className="font-mono text-[11px]">
                {s.label} {s.value}
              </Badge>
            ))}
          </div>
        )}

        {item.attribute && item.attribute !== "—" && (
          <div>
            <span className="text-xs text-muted-foreground uppercase">Attribute · </span>
            {item.attribute}
          </div>
        )}

        {hasPassive && (
          <div className="p-2 rounded bg-muted/30 border border-border/30">
            <div className="text-[10px] uppercase text-muted-foreground mb-0.5">Passive</div>
            {item.passive}
          </div>
        )}

        {hasEffect && (
          <div className="p-2 rounded bg-muted/30 border border-border/30">
            <div className="text-[10px] uppercase text-muted-foreground mb-0.5">Effect</div>
            {item.effect}
          </div>
        )}

        {hasProc && (
          <div className="p-2 rounded bg-primary/5 border border-primary/20">
            <div className="text-[10px] uppercase text-primary mb-0.5">Proc</div>
            {item.proc}
          </div>
        )}

        {hasSet && (
          <div className="p-2 rounded bg-muted/30 border border-border/30">
            <div className="text-[10px] uppercase text-muted-foreground mb-0.5">Set bonus</div>
            {item.setBonus}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ArmorCatalogTab() {
  const armorQ = useGrudgeArmor();
  const [slotFilter, setSlotFilter] = useState<string>("all");
  const [materialFilter, setMaterialFilter] = useState<string>("all");
  const [tier, setTier] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const allItems = useMemo(() => armorItems(armorQ.data), [armorQ.data]);

  const materials = useMemo(() => {
    if (!armorQ.data) return [];
    return Object.keys(armorQ.data.materials);
  }, [armorQ.data]);

  const filtered = useMemo(() => {
    return allItems.filter((it) => {
      if (slotFilter !== "all" && it.type.toLowerCase() !== slotFilter) return false;
      if (materialFilter !== "all" && it.material.toLowerCase() !== materialFilter) return false;
      return true;
    });
  }, [allItems, slotFilter, materialFilter]);

  const selected = useMemo(
    () => filtered.find((it) => it.id === selectedId) ?? filtered[0],
    [filtered, selectedId],
  );

  if (armorQ.isLoading) return <CatalogLoading label="armor catalog" />;
  if (armorQ.isError || !armorQ.data) return <CatalogError label="Armor" />;

  const doc = armorQ.data;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Full armour roster from <code className="text-xs bg-muted px-1 rounded">armor.json</code>
        {" "}— {doc.total} pieces, {doc.sets.length} sets, passives/procs/set bonuses per piece.
      </p>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <div className="text-xs text-muted-foreground mb-1">Slot</div>
          <div className="flex flex-wrap gap-1">
            <FilterBtn active={slotFilter === "all"} onClick={() => setSlotFilter("all")}>
              All
            </FilterBtn>
            {SLOT_ORDER.filter((s) => doc.slots[s]).map((s) => (
              <FilterBtn
                key={s}
                active={slotFilter === s}
                onClick={() => setSlotFilter(s)}
              >
                {doc.slots[s]?.name ?? s}
              </FilterBtn>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-muted-foreground mb-1">Material</div>
          <div className="flex flex-wrap gap-1">
            <FilterBtn active={materialFilter === "all"} onClick={() => setMaterialFilter("all")}>
              All
            </FilterBtn>
            {materials.map((m) => (
              <FilterBtn
                key={m}
                active={materialFilter === m}
                onClick={() => setMaterialFilter(m)}
              >
                {doc.materials[m]?.name ?? m}
              </FilterBtn>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-muted-foreground mb-1">Preview tier</div>
          <div className="flex gap-1">
            {Array.from({ length: doc.tiers ?? 8 }, (_, i) => i + 1).map((t) => (
              <FilterBtn key={t} active={tier === t} onClick={() => setTier(t)}>
                T{t}
              </FilterBtn>
            ))}
          </div>
        </div>
      </div>

      {/* Set themes */}
      {doc.setDescriptions && Object.keys(doc.setDescriptions).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(doc.setDescriptions).map(([name, desc]) => (
            <div
              key={name}
              className="p-3 rounded-lg border border-border/40 bg-muted/20 text-sm"
            >
              <div className="font-serif font-medium text-primary">{name}</div>
              <div className="text-xs text-muted-foreground">{desc.theme}</div>
              <p className="text-xs mt-1 text-foreground/80">{desc.description}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Item list */}
        <div className="space-y-1 max-h-[70vh] overflow-y-auto pr-1 border border-border/40 rounded-lg p-2">
          <div className="text-xs text-muted-foreground px-2 py-1 sticky top-0 bg-background/95">
            {filtered.length} pieces
          </div>
          {filtered.map((it) => {
            const slotDef = armorSlot(doc, it.type.toLowerCase());
            const iconUrl = slotDef
              ? armorIconCandidates(slotDef, it.id)[0]
              : undefined;
            const active = selected?.id === it.id;
            return (
              <button
                key={it.id}
                onClick={() => setSelectedId(it.id)}
                className={`w-full flex items-center gap-2 px-2 py-2 rounded-md text-left text-sm transition-colors ${
                  active ? "bg-primary/10 text-foreground" : "hover:bg-accent/50 text-muted-foreground"
                }`}
              >
                {iconUrl ? (
                  <IconImg src={grudgeAssetUrl(iconUrl)} size={22} />
                ) : (
                  <Shield className="h-5 w-5 shrink-0" />
                )}
                <span className="truncate">{it.name}</span>
              </button>
            );
          })}
        </div>

        {/* Detail */}
        {selected ? (
          <ArmorDetail item={selected} tier={tier} />
        ) : (
          <p className="text-muted-foreground">No armour matches filters.</p>
        )}
      </div>
    </div>
  );
}

function FilterBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-2 py-1 rounded text-xs border transition-colors ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border/50 text-muted-foreground hover:bg-accent/40"
      }`}
    >
      {children}
    </button>
  );
}