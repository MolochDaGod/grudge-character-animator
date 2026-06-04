import { useState } from "react";
import { ANIM_LIBRARY, animsByCategory, AnimCategory } from "@workspace/game-content";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function Animations() {
  const [search, setSearch] = useState("");
  
  const categories: AnimCategory[] = [
    "locomotion", "traversal", "swimming", "survival", 
    "combat", "combat_sword", "combat_shield", "combat_unarmed", "combat_throw", 
    "idle_variant", "interaction", "social", "enemy"
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex justify-between items-end gap-4">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Animation Library</h1>
          <p className="text-muted-foreground mt-2">Index of {ANIM_LIBRARY.length} animation clips available to the game.</p>
        </div>
        <div className="w-72">
          <Input 
            placeholder="Search keys or clips..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card"
          />
        </div>
      </header>

      <div className="space-y-12">
        {categories.map(cat => {
          const clips = animsByCategory(cat).filter(c => 
            !search || 
            c.key.toLowerCase().includes(search.toLowerCase()) || 
            c.clip.toLowerCase().includes(search.toLowerCase()) ||
            c.label?.toLowerCase().includes(search.toLowerCase())
          );
          
          if (clips.length === 0) return null;

          return (
            <section key={cat} className="space-y-4" data-testid={`anim-cat-${cat}`}>
              <h2 className="text-2xl font-serif font-bold text-primary capitalize border-b border-border pb-2">
                {cat.replace("_", " ")}
              </h2>
              <div className="rounded-md border border-border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[200px]">Key</TableHead>
                      <TableHead>Source Clip</TableHead>
                      <TableHead>Label</TableHead>
                      <TableHead className="w-[100px]">Type</TableHead>
                      <TableHead className="w-[100px] text-right">Duration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clips.map(clip => (
                      <TableRow key={clip.key} className="border-border hover:bg-accent/50 transition-colors">
                        <TableCell className="font-mono font-medium">{clip.key}</TableCell>
                        <TableCell>
                          <code className="text-xs bg-black/30 px-1.5 py-0.5 rounded text-primary/80">{clip.clip}</code>
                        </TableCell>
                        <TableCell>{clip.label || "-"}</TableCell>
                        <TableCell>
                          {clip.loop ? (
                            <Badge variant="outline" className="bg-blue-900/20 text-blue-400 border-blue-900/50">Loop</Badge>
                          ) : (
                            <Badge variant="outline" className="bg-orange-900/20 text-orange-400 border-orange-900/50">1-Shot</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {clip.duration ? `${clip.duration}s` : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
