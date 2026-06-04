import { WEAPON_SKILL_TREES, WEAPON_ATTACK_ANIM, ANIM_BY_KEY, CLASS_EFFECT_BY_ID } from "@workspace/game-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Weapons() {
  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-4xl font-serif font-bold text-foreground">Weapon Skill Trees</h1>
        <p className="text-muted-foreground mt-2">Combat styles unlocked by wielding specific weapon types.</p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {WEAPON_SKILL_TREES.map((tree) => {
          const defaultAnimKey = WEAPON_ATTACK_ANIM[tree.type];
          const defaultAnim = defaultAnimKey ? ANIM_BY_KEY[defaultAnimKey] : null;

          return (
            <section key={tree.type} className="space-y-4" data-testid={`weapon-tree-${tree.type}`}>
              <div className="border-b border-border pb-2 flex justify-between items-end">
                <h2 className="text-2xl font-serif font-bold text-primary">{tree.label}</h2>
                <Badge variant="secondary" className="font-mono">{tree.type}</Badge>
              </div>
              
              {defaultAnim && (
                <div className="text-sm text-muted-foreground flex gap-2 items-center">
                  <span>Default Light Attack:</span>
                  <code className="bg-black/30 px-1.5 py-0.5 rounded text-primary/80">{defaultAnim.clip}</code>
                </div>
              )}

              <div className="space-y-3">
                {[...tree.nodes].sort((a, b) => a.rank - b.rank).map(node => (
                  <Card key={node.id} className="bg-card hover:bg-accent/50 transition-colors border-border/50" data-testid={`weapon-node-${node.id}`}>
                    <CardHeader className="p-4 pb-2">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-background">Rank {node.rank}</Badge>
                          <CardTitle className="text-lg">{node.label}</CardTitle>
                        </div>
                        {node.cooldown !== undefined && (
                          <span className="text-xs text-muted-foreground font-mono">{node.cooldown}s CD</span>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 space-y-3">
                      <p className="text-sm text-foreground/80">{node.description}</p>
                      <div className="flex flex-col gap-2">
                        {node.animKey && ANIM_BY_KEY[node.animKey] && (
                          <div className="text-xs flex items-center gap-2">
                            <span className="text-muted-foreground">Anim:</span>
                            <code className="bg-black/30 px-1.5 py-0.5 rounded text-primary/80">{ANIM_BY_KEY[node.animKey].clip}</code>
                          </div>
                        )}
                        {node.effects.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {node.effects.map(efId => {
                              const effect = CLASS_EFFECT_BY_ID[efId];
                              if (!effect) return null;
                              return (
                                <Badge key={efId} variant="outline" className="border-opacity-30 bg-black/20" style={{ borderColor: effect.color, color: effect.color }}>
                                  {effect.label} ({effect.kind})
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
