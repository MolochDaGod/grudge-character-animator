import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, FileCheck2, Plus, Trash2, RefreshCw } from "lucide-react";
import type {
  GameContent,
  WeaponContentDef,
  SkillDef,
  EffectDef,
  ItemDef,
  HarvestNodeDef,
  ProfessionDef,
  GearSlotId,
  ItemCategory,
} from "../../types/gameContent";

const API = `${import.meta.env.BASE_URL}api/admin`.replace(/\/{2,}/g, "/");

// Mirrors animations.ts WEAPON_PACKS ids (validated server-side by validate-content).
const ANIM_PACKS = [
  "unarmed", "axe", "sword_shield", "magic", "rifle", "pistol", "longbow", "sword", "club", "dual",
] as const;
const WEAPON_TYPES = [
  "axe", "sword", "hammer", "mace", "staff", "bow", "spear", "dagger", "shield", "pick", "other",
] as const;
const SOCKETS = ["right", "left", "both", "off"] as const;
const EFFECT_KINDS = ["particle", "projectile", "aura", "impact", "buff"] as const;
const ITEM_CATEGORIES: ItemCategory[] = [
  "helmet", "armor", "gloves", "legs", "weapon", "offhand", "relic", "consumable", "material", "portal",
];

type Section = "weapons" | "equipment" | "items" | "professions";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "weapons", label: "Weapons · Skills · VFX" },
  { id: "equipment", label: "Equipment / Inventory" },
  { id: "items", label: "Items" },
  { id: "professions", label: "Harvesting · Professions" },
];

function authHeaders(pw: string): HeadersInit {
  return { "x-admin-password": pw };
}

const selectCls =
  "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

function rid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
}

// ── Toggle chips for multi-id references ──────────────────────────────────────
function ChipSelect({
  options,
  selected,
  onChange,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  if (options.length === 0) {
    return <span className="text-xs text-muted-foreground">none available</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            onClick={() =>
              onChange(on ? selected.filter((x) => x !== o.id) : [...selected, o.id])
            }
            className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background text-muted-foreground hover:border-primary/50"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ContentAdmin({ pw }: { pw: string }) {
  const [content, setContent] = useState<GameContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("weapons");
  const [verifying, setVerifying] = useState(false);
  const [verify, setVerify] = useState<{ ok: boolean; output: string } | null>(null);

  const headers = authHeaders(pw);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`${API}/content`, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as GameContent;
      setContent(j);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pw]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = useCallback((next: Partial<GameContent>) => {
    setContent((c) => (c ? { ...c, ...next } : c));
    setDirty(true);
    setSaveMsg(null);
  }, []);

  const save = async () => {
    if (!content) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const r = await fetch(`${API}/content`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Save failed");
      setSaveMsg("Saved to repo config.");
      setDirty(false);
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const runValidate = async () => {
    setVerifying(true);
    setVerify(null);
    try {
      const r = await fetch(`${API}/verify`, { method: "POST", headers });
      const j = await r.json();
      const check = Array.isArray(j.checks)
        ? j.checks.find((c: { name: string }) => c.name === "Game content")
        : null;
      setVerify({
        ok: check ? check.ok : false,
        output: check ? check.output : j.error ?? "No content check returned.",
      });
    } catch (e) {
      setVerify({ ok: false, output: e instanceof Error ? e.message : String(e) });
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground py-12 justify-center">
        <Loader2 className="size-5 animate-spin" /> Loading content…
      </div>
    );
  }
  if (error || !content) {
    return (
      <Card>
        <CardContent className="py-8 space-y-3 text-center">
          <p className="text-sm text-destructive">{error ?? "No content."}</p>
          <Button variant="outline" onClick={load}>
            <RefreshCw className="size-4" /> Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const skillOpts = content.skills.map((s) => ({ id: s.id, label: s.label }));
  const effectOpts = content.effects.map((e) => ({ id: e.id, label: e.label }));
  const materialItemOpts = content.items
    .filter((i) => i.category === "material")
    .map((i) => ({ id: i.id, label: i.label }));
  const nodeOpts = content.harvestNodes.map((n) => ({ id: n.id, label: n.label }));
  const allItemOpts = content.items.map((i) => ({ id: i.id, label: i.label }));

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button variant="outline" onClick={runValidate} disabled={verifying}>
          {verifying ? <Loader2 className="size-4 animate-spin" /> : <FileCheck2 className="size-4" />}
          Validate
        </Button>
        <Button variant="ghost" onClick={load} disabled={loading}>
          <RefreshCw className="size-4" /> Reload
        </Button>
        {dirty && <Badge variant="secondary">Unsaved changes</Badge>}
        {saveMsg && <span className="text-sm text-muted-foreground">{saveMsg}</span>}
      </div>

      {verify && (
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-sm font-medium">Production checks</span>
            {verify.ok ? (
              <Badge className="bg-green-600">Passed</Badge>
            ) : (
              <Badge variant="destructive">Failed</Badge>
            )}
          </div>
          <pre className="text-xs bg-muted rounded-md p-3 overflow-auto max-h-56 whitespace-pre-wrap">
            {verify.output}
          </pre>
        </div>
      )}

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
              section === s.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === "weapons" && (
        <WeaponsSection
          content={content}
          patch={patch}
          skillOpts={skillOpts}
          effectOpts={effectOpts}
        />
      )}
      {section === "equipment" && <EquipmentSection content={content} patch={patch} />}
      {section === "items" && <ItemsSection content={content} patch={patch} />}
      {section === "professions" && (
        <ProfessionsSection
          content={content}
          patch={patch}
          materialItemOpts={materialItemOpts}
          nodeOpts={nodeOpts}
          allItemOpts={allItemOpts}
        />
      )}
    </div>
  );
}

// ── Weapons · Skills · VFX ────────────────────────────────────────────────────
function WeaponsSection({
  content,
  patch,
  skillOpts,
  effectOpts,
}: {
  content: GameContent;
  patch: (n: Partial<GameContent>) => void;
  skillOpts: { id: string; label: string }[];
  effectOpts: { id: string; label: string }[];
}) {
  const setWeapon = (i: number, w: Partial<WeaponContentDef>) => {
    const weapons = content.weapons.map((x, idx) => (idx === i ? { ...x, ...w } : x));
    patch({ weapons });
  };
  const setSkill = (i: number, s: Partial<SkillDef>) => {
    const skills = content.skills.map((x, idx) => (idx === i ? { ...x, ...s } : x));
    patch({ skills });
  };
  const setEffect = (i: number, e: Partial<EffectDef>) => {
    const effects = content.effects.map((x, idx) => (idx === i ? { ...x, ...e } : x));
    patch({ effects });
  };

  return (
    <div className="space-y-5">
      {/* Weapons */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Weapons</CardTitle>
            <CardDescription>Each weapon needs an anim pack and ≥1 skill.</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              patch({
                weapons: [
                  ...content.weapons,
                  { id: rid("wpn"), label: "New Weapon", type: "sword", animPack: "sword", skills: [], socket: "right" },
                ],
              })
            }
          >
            <Plus className="size-4" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {content.weapons.map((w, i) => (
            <div key={w.id} className="rounded-md border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Input value={w.label} onChange={(e) => setWeapon(i, { label: e.target.value })} className="max-w-xs" />
                <code className="text-xs text-muted-foreground">{w.id}</code>
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-auto text-destructive"
                  onClick={() => patch({ weapons: content.weapons.filter((_, idx) => idx !== i) })}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">Type</span>
                  <select className={selectCls} value={w.type} onChange={(e) => setWeapon(i, { type: e.target.value as WeaponContentDef["type"] })}>
                    {WEAPON_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">Anim pack</span>
                  <select className={selectCls} value={w.animPack} onChange={(e) => setWeapon(i, { animPack: e.target.value })}>
                    {ANIM_PACKS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">Socket</span>
                  <select className={selectCls} value={w.socket} onChange={(e) => setWeapon(i, { socket: e.target.value as WeaponContentDef["socket"] })}>
                    {SOCKETS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">Registry id</span>
                  <Input value={w.registryId ?? ""} onChange={(e) => setWeapon(i, { registryId: e.target.value || undefined })} placeholder="uni-…" />
                </label>
              </div>
              <div className="text-xs space-y-1">
                <span className="text-muted-foreground">Skills granted</span>
                <ChipSelect options={skillOpts} selected={w.skills} onChange={(skills) => setWeapon(i, { skills })} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Skills</CardTitle>
            <CardDescription>Bind an animation clip and VFX effects to each skill.</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              patch({ skills: [...content.skills, { id: rid("sk"), label: "New Skill", weaponType: "any", effects: [] }] })
            }
          >
            <Plus className="size-4" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {content.skills.map((s, i) => (
            <div key={s.id} className="rounded-md border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Input value={s.label} onChange={(e) => setSkill(i, { label: e.target.value })} className="max-w-xs" />
                <code className="text-xs text-muted-foreground">{s.id}</code>
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-auto text-destructive"
                  onClick={() => patch({ skills: content.skills.filter((_, idx) => idx !== i) })}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">Weapon type</span>
                  <select className={selectCls} value={s.weaponType} onChange={(e) => setSkill(i, { weaponType: e.target.value as SkillDef["weaponType"] })}>
                    <option value="any">any</option>
                    {WEAPON_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1 sm:col-span-2">
                  <span className="text-muted-foreground">Anim clip path</span>
                  <Input value={s.animClip ?? ""} onChange={(e) => setSkill(i, { animClip: e.target.value || undefined })} placeholder="/anims/…" />
                </label>
              </div>
              <div className="text-xs space-y-1">
                <span className="text-muted-foreground">VFX effects</span>
                <ChipSelect options={effectOpts} selected={s.effects} onChange={(effects) => setSkill(i, { effects })} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Effects / VFX */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Effects / VFX</CardTitle>
            <CardDescription>Placeholder bindings — color + kind until real shaders land.</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              patch({ effects: [...content.effects, { id: rid("fx"), label: "New Effect", kind: "impact", color: "#888888", placeholder: true }] })
            }
          >
            <Plus className="size-4" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {content.effects.map((e, i) => (
            <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2">
              <span className="inline-block size-5 rounded border" style={{ background: e.color }} />
              <Input value={e.label} onChange={(ev) => setEffect(i, { label: ev.target.value })} className="max-w-[180px]" />
              <select className={`${selectCls} max-w-[140px]`} value={e.kind} onChange={(ev) => setEffect(i, { kind: ev.target.value as EffectDef["kind"] })}>
                {EFFECT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
              <input type="color" value={e.color} onChange={(ev) => setEffect(i, { color: ev.target.value })} className="h-8 w-10 rounded border bg-background" />
              <code className="text-xs text-muted-foreground">{e.id}</code>
              <Button
                size="icon"
                variant="ghost"
                className="ml-auto text-destructive"
                onClick={() => patch({ effects: content.effects.filter((_, idx) => idx !== i) })}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Equipment / Inventory paper-doll ──────────────────────────────────────────
function EquipmentSection({
  content,
  patch,
}: {
  content: GameContent;
  patch: (n: Partial<GameContent>) => void;
}) {
  const { loadout, gearSlots, items } = content;
  const slotById = new Map(gearSlots.map((s) => [s.id, s]));

  const setSlot = (slot: GearSlotId, itemId: string) => {
    const slots = { ...loadout.slots };
    if (itemId) slots[slot] = itemId;
    else delete slots[slot];
    patch({ loadout: { ...loadout, slots } });
  };
  const setBag = (index: number, itemId: string) => {
    const bag = [...loadout.bag];
    bag[index] = itemId || null;
    patch({ loadout: { ...loadout, bag } });
  };

  const SlotBox = ({ slot }: { slot: GearSlotId }) => {
    const def = slotById.get(slot);
    if (!def) return null;
    const fitting = items.filter((i) => def.accepts.includes(i.category));
    return (
      <div className={`rounded-md border p-2 ${def.active ? "border-amber-500/60 bg-amber-500/5" : "border-border"}`}>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">{def.label}</div>
        <select className={selectCls} value={loadout.slots[slot] ?? ""} onChange={(e) => setSlot(slot, e.target.value)}>
          <option value="">— empty —</option>
          {fitting.map((it) => <option key={it.id} value={it.id}>{it.label}</option>)}
        </select>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Equipment</CardTitle>
          <CardDescription>Paper-doll loadout — slots accept matching item categories.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2"><SlotBox slot="head" /></div>
            <SlotBox slot="offHand" />
            <SlotBox slot="body" />
            <SlotBox slot="gloves" />
            <SlotBox slot="relic" />
            <SlotBox slot="legs" />
            <div className="col-span-2"><SlotBox slot="mainHand" /></div>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <SlotBox slot="item6" />
            <SlotBox slot="item7" />
            <SlotBox slot="portal" />
          </div>
          <label className="block text-xs space-y-1 pt-2">
            <span className="text-muted-foreground">Race</span>
            <Input value={loadout.race} onChange={(e) => patch({ loadout: { ...loadout, race: e.target.value } })} className="max-w-[200px]" />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Inventory ({loadout.bag.length})</CardTitle>
            <CardDescription>Bag cells — assign any item or leave empty.</CardDescription>
          </div>
          <div className="flex gap-1">
            <Button size="icon" variant="outline" onClick={() => patch({ loadout: { ...loadout, bag: [...loadout.bag, null] } })}>
              <Plus className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              disabled={loadout.bag.length === 0}
              onClick={() => patch({ loadout: { ...loadout, bag: loadout.bag.slice(0, -1) } })}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[420px] overflow-auto">
            {loadout.bag.map((cell, idx) => (
              <select key={idx} className={`${selectCls} ${cell ? "" : "text-muted-foreground"}`} value={cell ?? ""} onChange={(e) => setBag(idx, e.target.value)}>
                <option value="">· empty ·</option>
                {items.map((it) => <option key={it.id} value={it.id}>{it.label}</option>)}
              </select>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Items ─────────────────────────────────────────────────────────────────────
function ItemsSection({
  content,
  patch,
}: {
  content: GameContent;
  patch: (n: Partial<GameContent>) => void;
}) {
  const setItem = (i: number, it: Partial<ItemDef>) => {
    patch({ items: content.items.map((x, idx) => (idx === i ? { ...x, ...it } : x)) });
  };
  const weaponOpts = content.weapons;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base">Items</CardTitle>
          <CardDescription>Slot must accept the item's category (validated).</CardDescription>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => patch({ items: [...content.items, { id: rid("it"), label: "New Item", category: "material" }] })}
        >
          <Plus className="size-4" /> Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {content.items.map((it, i) => (
          <div key={it.id} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end rounded-md border p-2">
            <label className="text-xs space-y-1 col-span-2 sm:col-span-1">
              <span className="text-muted-foreground">Label</span>
              <Input value={it.label} onChange={(e) => setItem(i, { label: e.target.value })} />
            </label>
            <label className="text-xs space-y-1">
              <span className="text-muted-foreground">Category</span>
              <select className={selectCls} value={it.category} onChange={(e) => setItem(i, { category: e.target.value as ItemCategory })}>
                {ITEM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="text-muted-foreground">Slot</span>
              <select className={selectCls} value={it.slot ?? ""} onChange={(e) => setItem(i, { slot: (e.target.value || undefined) as GearSlotId | undefined })}>
                <option value="">— none —</option>
                {content.gearSlots.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="text-muted-foreground">Weapon</span>
              <select className={selectCls} value={it.weaponId ?? ""} onChange={(e) => setItem(i, { weaponId: e.target.value || undefined })}>
                <option value="">— none —</option>
                {weaponOpts.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
            </label>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={!!it.stackable} onChange={(e) => setItem(i, { stackable: e.target.checked })} />
                stack
              </label>
              <Button size="icon" variant="ghost" className="text-destructive" onClick={() => patch({ items: content.items.filter((_, idx) => idx !== i) })}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ── Harvesting · Professions ──────────────────────────────────────────────────
function ProfessionsSection({
  content,
  patch,
  materialItemOpts,
  nodeOpts,
  allItemOpts,
}: {
  content: GameContent;
  patch: (n: Partial<GameContent>) => void;
  materialItemOpts: { id: string; label: string }[];
  nodeOpts: { id: string; label: string }[];
  allItemOpts: { id: string; label: string }[];
}) {
  const setNode = (i: number, n: Partial<HarvestNodeDef>) => {
    patch({ harvestNodes: content.harvestNodes.map((x, idx) => (idx === i ? { ...x, ...n } : x)) });
  };
  const setProf = (i: number, p: Partial<ProfessionDef>) => {
    patch({ professions: content.professions.map((x, idx) => (idx === i ? { ...x, ...p } : x)) });
  };
  const profOpts = content.professions;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Harvest nodes</CardTitle>
            <CardDescription>Each node belongs to a profession and yields items.</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              patch({
                harvestNodes: [
                  ...content.harvestNodes,
                  { id: rid("hn"), label: "New Node", profession: content.professions[0]?.id ?? "", yields: [] },
                ],
              })
            }
          >
            <Plus className="size-4" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {content.harvestNodes.map((n, i) => (
            <div key={n.id} className="rounded-md border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Input value={n.label} onChange={(e) => setNode(i, { label: e.target.value })} className="max-w-xs" />
                <code className="text-xs text-muted-foreground">{n.id}</code>
                <Button size="icon" variant="ghost" className="ml-auto text-destructive" onClick={() => patch({ harvestNodes: content.harvestNodes.filter((_, idx) => idx !== i) })}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <label className="text-xs space-y-1 block max-w-xs">
                <span className="text-muted-foreground">Profession</span>
                <select className={selectCls} value={n.profession} onChange={(e) => setNode(i, { profession: e.target.value })}>
                  <option value="">— none —</option>
                  {profOpts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </label>
              <div className="text-xs space-y-1">
                <span className="text-muted-foreground">Yields</span>
                <ChipSelect options={materialItemOpts} selected={n.yields} onChange={(yields) => setNode(i, { yields })} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Professions</CardTitle>
            <CardDescription>Gathering professions work nodes; crafting professions produce items.</CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => patch({ professions: [...content.professions, { id: rid("prof"), label: "New Profession", kind: "gathering", nodes: [], produces: [] }] })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {content.professions.map((p, i) => (
            <div key={p.id} className="rounded-md border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Input value={p.label} onChange={(e) => setProf(i, { label: e.target.value })} className="max-w-xs" />
                <select className={`${selectCls} max-w-[140px]`} value={p.kind} onChange={(e) => setProf(i, { kind: e.target.value as ProfessionDef["kind"] })}>
                  <option value="gathering">gathering</option>
                  <option value="crafting">crafting</option>
                </select>
                <code className="text-xs text-muted-foreground">{p.id}</code>
                <Button size="icon" variant="ghost" className="ml-auto text-destructive" onClick={() => patch({ professions: content.professions.filter((_, idx) => idx !== i) })}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <div className="text-xs space-y-1">
                <span className="text-muted-foreground">Nodes</span>
                <ChipSelect options={nodeOpts} selected={p.nodes} onChange={(nodes) => setProf(i, { nodes })} />
              </div>
              <div className="text-xs space-y-1">
                <span className="text-muted-foreground">Produces</span>
                <ChipSelect options={allItemOpts} selected={p.produces} onChange={(produces) => setProf(i, { produces })} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
