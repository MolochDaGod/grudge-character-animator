import { useMemo, useState } from "react";
import { FlaskConical, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  useGrudgeItems,
  useGrudgeSpellRecipes,
  spellsBySchool,
  grudgeAssetUrl,
  type GrudgeItem,
  type GrudgeSpellRecipe,
} from "@/lib/grudge-api";
import { CatalogError, CatalogLoading, IconImg } from "./catalogShared";

const SCHOOL_META: Record<string, { color: string; icon: string }> = {
  fire: { color: "#ff6b35", icon: "/icons/pack/misc/fire_05.png" },
  frost: { color: "#7dd3fc", icon: "/icons/pack/misc/frozen.png" },
  holy: { color: "#fde68a", icon: "/icons/pack/misc/Glow.png" },
  lightning: { color: "#4dc3ff", icon: "/icons/pack/misc/Lighting.png" },
  nature: { color: "#6bdc8b", icon: "/icons/pack/misc/Naturecircle.png" },
  shadow: { color: "#a78bfa", icon: "/icons/pack/misc/smoke.png" },
};

const SCHOOL_ORDER = ["fire", "frost", "holy", "lightning", "nature", "shadow"];

function ConsumableCard({ item }: { item: GrudgeItem }) {
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-3">
          {item.iconUrl ? (
            <IconImg src={grudgeAssetUrl(item.iconUrl)} size={36} />
          ) : (
            <FlaskConical className="h-8 w-8 text-muted-foreground" />
          )}
          <div>
            <CardTitle className="text-base font-serif">{item.name}</CardTitle>
            <div className="flex gap-2 mt-1">
              {item.tierLabel && (
                <Badge variant="outline" style={{ color: item.tierColor }}>
                  {item.tierLabel}
                </Badge>
              )}
              {item.subCategory && (
                <Badge variant="secondary" className="text-[10px]">
                  {item.subCategory}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardHeader>
      {item.description && (
        <CardContent>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </CardContent>
      )}
    </Card>
  );
}

function SpellRecipeCard({ recipe }: { recipe: GrudgeSpellRecipe }) {
  const school = SCHOOL_META[recipe.school] ?? { color: "#94a3b8", icon: "" };
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-3">
          {recipe.icon ? (
            <IconImg src={grudgeAssetUrl(recipe.icon)} size={36} />
          ) : (
            <Sparkles className="h-8 w-8" style={{ color: school.color }} />
          )}
          <div>
            <CardTitle className="text-base font-serif">{recipe.name}</CardTitle>
            <div className="flex flex-wrap gap-2 mt-1">
              <Badge variant="outline" style={{ color: school.color, borderColor: school.color }}>
                {recipe.school}
              </Badge>
              {recipe.spellwrightLevel != null && (
                <Badge variant="secondary" className="text-[10px]">
                  Spellwright Lv.{recipe.spellwrightLevel}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-muted-foreground">{recipe.description}</p>
        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
          {recipe.damage !== 0 && (
            <Badge variant="outline">
              {recipe.damage < 0 ? `${Math.abs(recipe.damage)} heal` : `${recipe.damage} dmg`}
            </Badge>
          )}
          <Badge variant="outline">{recipe.cooldown}s CD</Badge>
          <Badge variant="outline">{recipe.castTime}s cast</Badge>
          <Badge variant="outline">{recipe.range} range</Badge>
          <Badge variant="outline">{recipe.damageType}</Badge>
        </div>
        {recipe.effects.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {recipe.effects.map((ef) => (
              <Badge key={ef} variant="secondary" className="text-[10px]">
                {ef}
              </Badge>
            ))}
          </div>
        )}
        {recipe.materials && recipe.materials.length > 0 && (
          <div className="pt-2 border-t border-border/30">
            <div className="text-[10px] uppercase text-muted-foreground mb-1">Materials</div>
            <div className="flex flex-wrap gap-2">
              {recipe.materials.map((m) => (
                <span key={m.name} className="text-xs">
                  {m.quantity}× {m.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ConsumablesCatalogTab() {
  const itemsQ = useGrudgeItems();
  const spellsQ = useGrudgeSpellRecipes();
  const [school, setSchool] = useState<string>("all");
  const [subTab, setSubTab] = useState<"items" | "spellcraft">("items");

  const consumables = useMemo(() => {
    const items = itemsQ.data?.items ?? [];
    return items.filter((it) => it.type === "consumable");
  }, [itemsQ.data]);

  const byCategory = useMemo(() => {
    const map = new Map<string, GrudgeItem[]>();
    for (const it of consumables) {
      const cat = it.category || it.subCategory || "other";
      const list = map.get(cat);
      if (list) list.push(it);
      else map.set(cat, [it]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [consumables]);

  const spellList = useMemo(
    () => spellsBySchool(spellsQ.data, school === "all" ? null : school),
    [spellsQ.data, school],
  );

  if (itemsQ.isLoading && spellsQ.isLoading) {
    return <CatalogLoading label="consumables" />;
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Consumables from <code className="text-xs bg-muted px-1 rounded">master-items.json</code>
        {" "}and spellcraft recipes from{" "}
        <code className="text-xs bg-muted px-1 rounded">master-spellRecipes.json</code>.
      </p>

      <div className="flex gap-2">
        <SubTabBtn active={subTab === "items"} onClick={() => setSubTab("items")}>
          Item consumables ({consumables.length})
        </SubTabBtn>
        <SubTabBtn active={subTab === "spellcraft"} onClick={() => setSubTab("spellcraft")}>
          Spellcraft ({spellsQ.data?.totalRecipes ?? "…"})
        </SubTabBtn>
      </div>

      {subTab === "items" && (
        <>
          {itemsQ.isError ? (
            <CatalogError label="Consumables" />
          ) : consumables.length === 0 ? (
            <p className="text-muted-foreground">No consumables in master-items feed.</p>
          ) : (
            <div className="space-y-8">
              {byCategory.map(([cat, items]) => (
                <section key={cat}>
                  <h3 className="text-lg font-serif font-medium text-primary mb-3 capitalize">
                    {cat.replace(/-/g, " ")}
                    <Badge variant="secondary" className="ml-2 text-[10px]">
                      {items.length}
                    </Badge>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {items.map((it) => (
                      <ConsumableCard key={it.uuid} item={it} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === "spellcraft" && (
        <>
          {spellsQ.isError ? (
            <CatalogError label="Spell recipes" />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <FilterBtn active={school === "all"} onClick={() => setSchool("all")}>
                  All schools
                </FilterBtn>
                {SCHOOL_ORDER.map((s) => {
                  const meta = SCHOOL_META[s];
                  return (
                    <FilterBtn key={s} active={school === s} onClick={() => setSchool(s)}>
                      {meta?.icon && (
                        <IconImg src={grudgeAssetUrl(meta.icon)} size={14} className="inline mr-1" />
                      )}
                      {s}
                    </FilterBtn>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {spellList.map((r) => (
                  <SpellRecipeCard key={r.uuid} recipe={r} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function SubTabBtn({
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
      className={`px-4 py-2 rounded-md text-sm border transition-colors ${
        active
          ? "border-primary bg-primary/10 text-primary font-medium"
          : "border-border/50 text-muted-foreground hover:bg-accent/40"
      }`}
    >
      {children}
    </button>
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
      className={`inline-flex items-center px-2 py-1 rounded text-xs border transition-colors ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border/50 text-muted-foreground hover:bg-accent/40"
      }`}
    >
      {children}
    </button>
  );
}