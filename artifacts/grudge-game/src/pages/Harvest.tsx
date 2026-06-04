import { HARVEST_TOOLS, TOOL_CYCLE_ORDER, ANIM_BY_KEY } from "@workspace/game-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";

export default function Harvest() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-4xl font-serif font-bold text-foreground">Harvest Tools</h1>
        <p className="text-muted-foreground mt-2">Tools equipped in harvest mode to gather resources.</p>
      </header>

      <div className="space-y-4">
        <h2 className="text-xl font-serif font-bold text-primary border-b border-border pb-2">Tool Cycle Order</h2>
        <div className="flex items-center flex-wrap gap-2 text-sm">
          {TOOL_CYCLE_ORDER.map((id, idx) => {
            const tool = HARVEST_TOOLS.find(t => t.id === id);
            if (!tool) return null;
            return (
              <div key={id} className="flex items-center gap-2">
                <Badge variant="secondary" className="bg-card text-foreground py-1 px-3 border border-border">
                  {tool.label}
                </Badge>
                {idx < TOOL_CYCLE_ORDER.length - 1 && <ArrowRight className="w-4 h-4 text-muted-foreground" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        {HARVEST_TOOLS.map(tool => (
          <Card key={tool.id} className="bg-card hover:bg-accent/30 transition-colors" data-testid={`tool-${tool.id}`}>
            <CardHeader className="p-4 pb-2">
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl font-serif text-primary">{tool.label}</CardTitle>
                <Badge variant="outline" className="font-mono bg-background">{tool.type}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-4">
              <p className="text-sm text-foreground/80">{tool.description}</p>
              
              <div className="grid grid-cols-2 gap-4 text-sm bg-black/20 p-3 rounded border border-border/50">
                <div>
                  <span className="text-muted-foreground block mb-1 text-xs">Socket</span>
                  <span className="font-mono">{tool.socket}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1 text-xs">Anim Key</span>
                  <code className="bg-black/40 px-1.5 py-0.5 rounded text-primary/80">{ANIM_BY_KEY[tool.animKey]?.clip || tool.animKey}</code>
                </div>
              </div>

              <div>
                <span className="text-muted-foreground block mb-2 text-xs uppercase tracking-wider">Gathers Nodes</span>
                <div className="flex flex-wrap gap-1.5">
                  {tool.gathers.map(node => (
                    <Badge key={node} variant="outline" className="bg-accent/50 border-primary/20 text-foreground/90">
                      {node}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
