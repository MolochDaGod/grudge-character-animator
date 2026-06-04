import { useState } from "react";
import { CAMERA_MODES, GAME_ACTIONS, ACTION_BARS, bindingFor, CameraMode, PAD, PadButton, ActionCategory } from "@workspace/game-content";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function getPadName(idx: PadButton | null): string | null {
  if (idx === null) return null;
  const entry = Object.entries(PAD).find(([_, v]) => v === idx);
  return entry ? entry[0] : null;
}

export default function Controller() {
  const [mode, setMode] = useState<CameraMode>("action");

  const categories: ActionCategory[] = ["movement", "combat", "skill", "harvest", "interaction", "camera", "rts", "ui"];
  
  const activeBars = ACTION_BARS.filter(b => b.modes.includes(mode));

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Controller & Input</h1>
          <p className="text-muted-foreground mt-2">Unified action map across camera modes.</p>
        </div>
        <Select value={mode} onValueChange={(v) => setMode(v as CameraMode)}>
          <SelectTrigger className="w-[180px] bg-card">
            <SelectValue placeholder="Select mode" />
          </SelectTrigger>
          <SelectContent>
            {CAMERA_MODES.map(m => (
              <SelectItem key={m.id} value={m.id}>{m.label} Mode</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      <Card className="bg-card border-l-4 border-l-primary">
        <CardContent className="p-4">
          <p className="text-foreground/90">{CAMERA_MODES.find(m => m.id === mode)?.description}</p>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-2xl font-serif font-bold border-b border-border pb-2">Active Action Bars</h2>
        <div className="flex gap-4 flex-wrap">
          {activeBars.map(bar => (
            <Card key={bar.id} className="bg-card min-w-[200px]">
              <CardContent className="p-4">
                <h3 className="font-bold text-primary mb-2">{bar.label}</h3>
                <div className="flex flex-wrap gap-1">
                  {bar.slots.map(s => (
                    <Badge key={s} variant="secondary" className="font-mono text-[10px]">{s}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
          {activeBars.length === 0 && <p className="text-muted-foreground text-sm">No action bars in this mode.</p>}
        </div>
      </div>

      <div className="space-y-8">
        {categories.map(cat => {
          const actions = GAME_ACTIONS.filter(a => a.category === cat);
          if (actions.length === 0) return null;

          return (
            <section key={cat} className="space-y-4">
              <h2 className="text-xl font-serif font-bold text-foreground capitalize">{cat}</h2>
              <div className="rounded-md border border-border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[200px]">Action</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="w-[150px]">Keyboard</TableHead>
                      <TableHead className="w-[150px]">Gamepad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {actions.map(action => {
                      const binding = bindingFor(mode, action.id);
                      const padName = getPadName(binding?.pad ?? null);
                      
                      return (
                        <TableRow key={action.id} className="border-border hover:bg-accent/50">
                          <TableCell className="font-medium text-primary">{action.label}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{action.description}</TableCell>
                          <TableCell>
                            {binding?.key ? (
                              <kbd className="px-2 py-1 bg-black/40 rounded border border-border font-mono text-xs text-foreground">{binding.key}</kbd>
                            ) : <span className="text-muted-foreground">-</span>}
                          </TableCell>
                          <TableCell>
                            {padName ? (
                              <Badge variant="outline" className="bg-accent/50">{padName}</Badge>
                            ) : <span className="text-muted-foreground">-</span>}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  );
}
