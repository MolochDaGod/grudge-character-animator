import { useMemo, useState, useEffect } from "react";
import { Star, Swords, Sparkles, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  useGrudgeMasterWeapons,
  useGrudgeWeaponSkills,
  masterWeaponLinesByCategory,
  parseWeaponSkills,
  findWeaponType,
  flattenWeaponSkills,
  grudgeAssetUrl,
  type ParsedWeaponSkill,
  type GrudgeWeaponSkill,
} from "@/lib/grudge-api";
import {
  CatalogError,
  CatalogLoading,
  CATEGORY_TO_API_WEAPON,
  CATEGORY_TO_MASTERY,
  WEAPON_CATEGORY_META,
  WEAPON_CATEGORY_ORDER,
  grudgeIcon,
} from "./catalogShared";
import { MasteryPreview } from "./MasteryPreview";

const SKILL_KIND_LABEL: Record<ParsedWeaponSkill["kind"], string> = {
  signature: "Signature",
  ability: "Ability",
  passive: "Passive",
};

const SKILL_KIND_COLOR: Record<ParsedWeaponSkill["kind"], string> = {
  signature: "#d4a84b",
  ability: "#4ade80",
  passive: "#94a3b8",
};

const STAT_KEYS: { key: string; label: string }[] = [
  { key: "damage", label: "DMG" },
  { key: "speed", label: "SPD" },
  { key: "crit", label: "CRIT" },
  { key: "combo", label: "CMB" },
  { key: "block", label: "BLK" },
  { key: "defense", label: "DEF" },
  { key: "mana", label: "MANA" },
  { key: "hp", label: "HP" },
];

function tierStats(stats: Record<string, number> | undefined) {
  if (!stats) return [];
  return STAT_KEYS.filter((s) => typeof stats[s.key] === "number" && stats[s.key] !== 0).map(
    (s) => ({ label: s.label, value: stats[s.key] }),
  );
}

function SkillMeta({ skill }: { skill: GrudgeWeaponSkill }) {
  const parts: string[] = [];
  if (skill.damage != null) parts.push(`${skill.damage} dmg`);
  if (skill.cooldown != null) parts.push(`${skill.cooldown}s CD`);
  if (skill.castTime != null) parts.push(`${skill.castTime}s cast`);
  if (skill.range != null) parts.push(`${skill.range} range`);
  if (skill.damageType) parts.push(skill.damageType);
  if (parts.length === 0) return null;
  return <span className="font-mono text-[10px] text-muted-foreground">{parts.join(" · ")}</span>;
}

export function WeaponsCatalogTab() {
  const masterQ = useGrudgeMasterWeapons();
  const skillsQ = useGrudgeWeaponSkills();

  const groups = useMemo(
    () => masterWeaponLinesByCategory(masterQ.data, WEAPON_CATEGORY_ORDER),
    [masterQ.data],
  );

  const [activeCat, setActiveCat] = useState("");
  const [selectedLineId, setSelectedLineId] = useState("");

  useEffect(() => {
    if (groups.length === 0) return;
    if (!groups.some((g) => g.category === activeCat)) setActiveCat(groups[0].category);
  }, [groups, activeCat]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.category === activeCat) ?? groups[0],
    [groups, activeCat],
  );

  useEffect(() => {
    if (!activeGroup) return;
    if (!activeGroup.lines.some((l) => l.baseUuid === selectedLineId)) {
      setSelectedLineId(activeGroup.lines[0]?.baseUuid ?? "");
    }
  }, [activeGroup, selectedLineId]);

  const selected = useMemo(
    () => activeGroup?.lines.find((l) => l.baseUuid === selectedLineId) ?? activeGroup?.lines[0],
    [activeGroup, selectedLineId],
  );

  const authoredSkills = useMemo(() => parseWeaponSkills(selected?.tiers[0]), [selected]);

  const apiWeaponId = activeCat ? CATEGORY_TO_API_WEAPON[activeCat] : undefined;
  const apiWeapon = useMemo(
    () => findWeaponType(skillsQ.data, apiWeaponId),
    [skillsQ.data, apiWeaponId],
  );
  const hotbarSkills = useMemo(() => flattenWeaponSkills(apiWeapon), [apiWeapon]);

  const masteryId = activeCat ? CATEGORY_TO_MASTERY[activeCat] : undefined;

  if (masterQ.isLoading) return <CatalogLoading label="weapon catalog" />;
  if (masterQ.isError || groups.length === 0) return <CatalogError label="Weapon" />;

  const lo = selected?.tiers[0];
  const hi = selected?.tiers[selected.tiers.length - 1];

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Named weapon lines from <code className="text-xs bg-muted px-1 rounded">master-weapons.json</code>,
        hotbar skills from <code className="text-xs bg-muted px-1 rounded">weaponSkills.json</code>,
        and mastery passives from shipped game-content defs.
      </p>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => {
          const meta = WEAPON_CATEGORY_META[g.category] ?? { name: g.category, icon: "" };
          const active = g.category === activeCat;
          return (
            <button
              key={g.category}
              onClick={() => setActiveCat(g.category)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:bg-accent/50"
              }`}
            >
              {meta.icon ? grudgeIcon(meta.icon, 18) : <Swords className="h-4 w-4" />}
              {meta.name}
              <Badge variant="secondary" className="text-[10px] font-mono">
                {g.lines.length}
              </Badge>
            </button>
          );
        })}
      </div>

      {/* Weapon line picker */}
      <div className="flex flex-wrap gap-2">
        {activeGroup?.lines.map((line) => {
          const isSel = line.baseUuid === selected?.baseUuid;
          return (
            <button
              key={line.baseUuid}
              onClick={() => setSelectedLineId(line.baseUuid)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm border transition-colors ${
                isSel
                  ? "border-primary/60 bg-primary/5 text-foreground"
                  : "border-border/40 hover:bg-accent/40 text-muted-foreground"
              }`}
            >
              {line.iconUrl ? grudgeIcon(line.iconUrl, 22) : <Swords className="h-4 w-4" />}
              {line.baseName}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Named weapon detail */}
          <Card className="border-border/50">
            <CardHeader>
              <div className="flex items-center gap-3">
                {selected.iconUrl ? grudgeIcon(selected.iconUrl, 40) : <Swords className="h-8 w-8 text-primary" />}
                <div>
                  <CardTitle className="font-serif text-xl">{selected.baseName}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {WEAPON_CATEGORY_META[selected.category]?.name ?? selected.category}
                    {" · "}
                    <span style={{ color: lo?.tierColor }}>{lo?.tierLabel}</span>
                    {" → "}
                    <span style={{ color: hi?.tierColor }}>{hi?.tierLabel}</span>
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {lo?.lore && (
                <p className="text-sm text-foreground/80 italic border-l-2 border-primary/30 pl-3">
                  {lo.lore}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">Crafted by</div>
                  <div>{lo?.craftedBy ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">Source</div>
                  <div>{lo?.source ?? "—"}</div>
                </div>
                {lo?.recipeUuid && (
                  <div className="col-span-2">
                    <div className="text-xs text-muted-foreground uppercase tracking-wide">Recipe UUID</div>
                    <code className="text-xs font-mono text-primary/80">{lo.recipeUuid}</code>
                  </div>
                )}
                {(lo?.primaryStat || lo?.secondaryStat) && (
                  <div className="col-span-2 flex gap-2 flex-wrap">
                    {lo.primaryStat && <Badge variant="outline">Primary: {lo.primaryStat}</Badge>}
                    {lo.secondaryStat && <Badge variant="outline">Secondary: {lo.secondaryStat}</Badge>}
                  </div>
                )}
              </div>

              {/* Tier ladder */}
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                  Tier progression (T1–T8)
                </div>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {selected.tiers.map((t) => (
                    <div
                      key={t.uuid}
                      className="flex items-center gap-2 p-2 rounded-md bg-muted/20 border border-border/30"
                      style={{ borderLeftWidth: 3, borderLeftColor: t.tierColor }}
                    >
                      <span className="font-mono text-xs font-bold w-6" style={{ color: t.tierColor }}>
                        T{t.tier}
                      </span>
                      <span className="text-sm min-w-[72px]" style={{ color: t.tierColor }}>
                        {t.tierLabel}
                      </span>
                      <span className="flex flex-wrap gap-2 ml-auto">
                        {tierStats(t.stats as Record<string, number>).map((st) => (
                          <span key={st.label} className="font-mono text-[10px] text-muted-foreground">
                            {st.label} {st.value}
                          </span>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Authored skills */}
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                  Authored skill loadout
                </div>
                {authoredSkills.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No authored skills.</p>
                ) : (
                  <div className="space-y-2">
                    {authoredSkills.map((sk, i) => (
                      <div
                        key={`${sk.kind}-${i}`}
                        className="p-3 rounded-md border border-border/40 bg-card/50"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Badge
                            variant="outline"
                            style={{ color: SKILL_KIND_COLOR[sk.kind], borderColor: SKILL_KIND_COLOR[sk.kind] }}
                          >
                            {SKILL_KIND_LABEL[sk.kind]}
                          </Badge>
                          <span className="font-medium">{sk.name}</span>
                        </div>
                        {sk.effect && <p className="text-sm text-muted-foreground">{sk.effect}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Hotbar + mastery column */}
          <div className="space-y-6">
            <Card className="border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-serif flex items-center gap-2">
                  <Zap className="h-4 w-4 text-primary" />
                  Hotbar skills — {apiWeapon?.name ?? apiWeaponId ?? "—"}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Live feed slot matrix (primary → ultimate). Procs and effects from weaponSkills.json.
                </p>
              </CardHeader>
              <CardContent>
                {skillsQ.isLoading ? (
                  <CatalogLoading label="weapon skills" />
                ) : hotbarSkills.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hotbar skills for this category.</p>
                ) : (
                  <div className="space-y-3">
                    {hotbarSkills.map((sk) => (
                      <div
                        key={sk.id}
                        className="flex gap-3 p-3 rounded-md border border-border/40"
                      >
                        <div className="shrink-0">
                          {sk.icon ? (
                            <img
                              src={grudgeAssetUrl(sk.icon)}
                              alt=""
                              width={36}
                              height={36}
                              className="rounded"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <Swords className="h-9 w-9 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{sk.name}</span>
                            <Badge variant="secondary" className="text-[10px]">
                              {sk.slotLabel} · T{sk.unlockTier}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">{sk.description}</p>
                          <div className="mt-1">
                            <SkillMeta skill={sk} />
                          </div>
                          {sk.effects.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {sk.effects.map((ef) => (
                                <Badge key={ef} variant="outline" className="text-[10px]">
                                  {ef}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {masteryId && <MasteryPreview treeId={masteryId} />}
          </div>
        </div>
      )}
    </div>
  );
}