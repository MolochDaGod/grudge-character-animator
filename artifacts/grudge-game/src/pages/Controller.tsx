import { useState } from "react";
import {
  CAMERA_MODES,
  GAME_ACTIONS,
  type CameraMode,
} from "@workspace/game-content";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useBindingsStore } from "@/state/bindingsStore";
import { HotkeyModeEditor } from "@/components/controller/HotkeyModeEditor";
import { UiEditorHub } from "@/components/controller/UiEditorHub";
import {
  effectiveKey,
  isOverridden,
  keyLabel,
} from "@/lib/hotkeys";
import {
  Download,
  RotateCcw,
  Gamepad2,
  Swords,
  Globe,
  LayoutGrid,
  Layers,
} from "lucide-react";

type ControllerTab = CameraMode | "uis";

const TAB_META: { id: ControllerTab; label: string; icon: typeof Gamepad2; blurb: string }[] = [
  { id: "action", label: "Action", icon: Swords, blurb: "Over-the-shoulder combat — reticle aim, dodge, and skill bar." },
  { id: "mmo", label: "MMO", icon: Globe, blurb: "Tab-target and ground skills with free-orbit third-person camera." },
  { id: "rts", label: "RTS", icon: Layers, blurb: "Top-down command camera, unit selection, and build hotkeys." },
  { id: "uis", label: "UIs", icon: LayoutGrid, blurb: "HUD layout, ui.grudge-studio.com editor, icons, and in-game Main Panel." },
];

function downloadConfig(overrides: ReturnType<typeof useBindingsStore.getState>["overrides"]) {
  const bindings = CAMERA_MODES.reduce<Record<string, unknown>>((acc, m) => {
    acc[m.id] = GAME_ACTIONS.map((a) => ({
      action: a.id,
      label: a.label,
      key: effectiveKey(overrides[m.id], m.id, a.id),
      custom: isOverridden(overrides[m.id], a.id),
    }));
    return acc;
  }, {});
  const blob = new Blob(
    [JSON.stringify({ game: "GRUDGE", kind: "hotkeys", version: 1, generatedAt: new Date().toISOString(), bindings }, null, 2)],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grudge-hotkeys.json";
  a.click();
  URL.revokeObjectURL(url);
}

export default function Controller() {
  const [tab, setTab] = useState<ControllerTab>("action");
  const overrides = useBindingsStore((s) => s.overrides);
  const resetAll = useBindingsStore((s) => s.resetAll);

  const inventoryKey = keyLabel(effectiveKey(overrides.mmo, "mmo", "inventory"));

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-4xl font-serif font-bold text-foreground">Production Controller</h1>
            <Badge variant="outline" className="border-primary/40 text-primary">Live</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Four control surfaces for GRUDGE: <strong className="text-foreground/90">Action</strong>,{" "}
            <strong className="text-foreground/90">MMO</strong>, and <strong className="text-foreground/90">RTS</strong> hotkey
            schemes plus the <strong className="text-foreground/90">UIs</strong> hub (HUD editor, ui.grudge-studio.com, Main Panel overlay).
            Settings persist per camera mode. Open the Main Panel in-world with{" "}
            <kbd className="rounded border border-border bg-black/40 px-1.5 py-0.5 font-mono text-xs">{inventoryKey}</kbd> (inventory bind).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => resetAll()}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset All Modes
          </Button>
          <Button size="sm" onClick={() => downloadConfig(overrides)}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Config
          </Button>
        </div>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as ControllerTab)}>
        <TabsList className="flex h-auto flex-wrap gap-1 bg-card p-1">
          {TAB_META.map((t) => {
            const Icon = t.icon;
            return (
              <TabsTrigger key={t.id} value={t.id} className="gap-1.5 px-4 py-2 data-[state=active]:bg-primary/15">
                <Icon className="h-4 w-4" />
                {t.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {TAB_META.filter((t) => t.id !== "uis").map((t) => (
          <TabsContent key={t.id} value={t.id} className="mt-6 space-y-4">
            <Card className="bg-card/60">
              <CardContent className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
                <Gamepad2 className="h-5 w-5 shrink-0 text-primary" />
                {t.blurb}
              </CardContent>
            </Card>
            <HotkeyModeEditor mode={t.id as CameraMode} />
          </TabsContent>
        ))}

        <TabsContent value="uis" className="mt-6">
          <UiEditorHub />
        </TabsContent>
      </Tabs>
    </div>
  );
}