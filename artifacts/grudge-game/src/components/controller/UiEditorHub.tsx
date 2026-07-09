import { useState } from "react";
import { Link } from "wouter";
import {
  ExternalLink,
  Globe,
  Layout,
  Palette,
  PanelsTopLeft,
  Sparkles,
  Box,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  useHudStore,
  WIDGET_META,
  THEME_META,
  type WidgetId,
} from "@/state/hudStore";
import { usePanelStore } from "@/state/panelStore";
import { tex } from "@/components/kit";

const UI_STUDIO = "https://ui.grudge-studio.com";
const UI_ASSETS = `${UI_STUDIO}/assets`;

const QUICK_LINKS = [
  { href: UI_STUDIO, label: "UI Kit & Showcase", icon: Layout, external: true },
  { href: UI_ASSETS, label: "3D Assets & Icons", icon: Box, external: true },
  { href: "/hud", label: "Combat HUD Layout", icon: PanelsTopLeft, external: false },
  { href: "/world?panel=open", label: "Main Panel (in-world)", icon: Sparkles, external: false },
] as const;

export function UiEditorHub() {
  const [embed, setEmbed] = useState<"kit" | "assets">("kit");
  const editMode = useHudStore((s) => s.editMode);
  const cameraMode = useHudStore((s) => s.cameraMode);
  const widgets = useHudStore((s) => s.widgets);
  const theme = useHudStore((s) => s.theme);
  const setWidgetHidden = useHudStore((s) => s.setWidgetHidden);
  const setThemeColor = useHudStore((s) => s.setThemeColor);
  const resetLayout = useHudStore((s) => s.resetLayout);
  const resetTheme = useHudStore((s) => s.resetTheme);
  const setMainPanelOpen = usePanelStore((s) => s.setMainPanelOpen);

  const embedUrl = embed === "kit" ? UI_STUDIO : UI_ASSETS;

  return (
    <div className="space-y-6">
      <Card className="border-l-4 border-l-amber-500 bg-card">
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-foreground/90">
            Edit HUD chrome, icons, and window frames with the{" "}
            <a href={UI_STUDIO} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              ui.grudge-studio.com
            </a>{" "}
            2D UI editor. Layout and theme tweaks below sync with the live Combat HUD and in-world overlays.
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_LINKS.map((link) => {
              const Icon = link.icon;
              if (link.external) {
                return (
                  <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <Icon className="h-3.5 w-3.5" />
                      {link.label}
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </Button>
                  </a>
                );
              }
              if (link.href.includes("panel=open")) {
                return (
                  <Button
                    key={link.href}
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setMainPanelOpen(true)}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {link.label}
                  </Button>
                );
              }
              return (
                <Link key={link.href} href={link.href}>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {link.label}
                  </Button>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tabs value={embed} onValueChange={(v) => setEmbed(v as "kit" | "assets")}>
              <TabsList>
                <TabsTrigger value="kit">UI Kit</TabsTrigger>
                <TabsTrigger value="assets">Assets & Icons</TabsTrigger>
              </TabsList>
            </Tabs>
            <a href={embedUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm">
                <Globe className="mr-1.5 h-3.5 w-3.5" />
                Open in new tab
              </Button>
            </a>
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-black/40 shadow-inner">
            <iframe
              title="Grudge UI Editor"
              src={embedUrl}
              className="h-[min(72vh,640px)] w-full bg-[#0a0705]"
              allow="clipboard-read; clipboard-write"
            />
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <Card className="bg-card">
            <CardContent className="space-y-4 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-foreground">HUD Widgets</h3>
                <Badge variant="outline" className="font-mono text-[10px]">{cameraMode} binds</Badge>
              </div>
              <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <Label htmlFor="hud-edit-mode" className="text-sm">Layout edit mode</Label>
                <Switch id="hud-edit-mode" checked={editMode} onCheckedChange={(v) => useHudStore.getState().setEditMode(v)} />
              </div>
              <div className="space-y-2">
                {WIDGET_META.map((w) => (
                  <div key={w.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">{w.label}</span>
                    <Switch
                      checked={!(widgets[w.id as WidgetId]?.hidden ?? false)}
                      onCheckedChange={(on) => setWidgetHidden(w.id, !on)}
                    />
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={() => resetLayout()}>
                Reset widget layout
              </Button>
              <Link href="/hud">
                <Button size="sm" className="w-full gap-1.5">
                  <PanelsTopLeft className="h-3.5 w-3.5" />
                  Open HUD preview
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                <h3 className="font-serif font-bold text-foreground">HUD Theme</h3>
              </div>
              {THEME_META.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">{t.label}</Label>
                  <input
                    type="color"
                    value={theme[t.id]}
                    onChange={(e) => setThemeColor(t.id, e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
                  />
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-full" onClick={() => resetTheme()}>
                Reset theme colors
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="space-y-2 p-4">
              <h3 className="font-serif font-bold text-foreground">Local UI Assets</h3>
              <p className="text-xs text-muted-foreground">
                CraftPix kit sprites served from <code className="text-foreground/80">/game/assets/ui</code> — same
                frames the HUD and Main Panel use.
              </p>
              <div className="grid grid-cols-4 gap-1">
                {["Window/Window_Background.png", "Action_Bar/ActionBar_Background.png", "Inventory/Inventory_Slot_Background.png", "Unit_Frame/UnitFrame_Health_Background.png"].map((p) => (
                  <div
                    key={p}
                    className="aspect-square overflow-hidden rounded border border-border bg-black/50"
                    title={p}
                  >
                    <img src={tex(p)} alt="" className="h-full w-full object-contain p-0.5" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}