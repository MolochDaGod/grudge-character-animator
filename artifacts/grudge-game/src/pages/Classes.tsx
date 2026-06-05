import { CLASSES, ANIM_BY_KEY, CLASS_EFFECT_BY_ID } from "@workspace/game-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { classEmblem } from "@/lib/emblems";

export default function Classes() {
  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-4xl font-serif font-bold text-foreground">Class Skill Trees</h1>
        <p className="text-muted-foreground mt-2">Progression paths for the four Warlord classes.</p>
      </header>

      <div className="space-y-16">
        {CLASSES.map((c) => (
          <section key={c.id} className="space-y-6" data-testid={`class-section-${c.id}`}>
            <div className="border-b border-border pb-2">
              <h2 className="text-3xl font-serif font-bold flex items-center gap-3">
                <img
                  src={classEmblem(c.id)}
                  alt={c.name}
                  className="h-12 w-12 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                  data-testid={`class-emblem-${c.id}`}
                />
                {c.name}
              </h2>
            </div>
            
            <div className="space-y-8 pl-4 border-l border-border/50">
              {c.tiers.map((tier) => (
                <div key={`${c.id}-tier-${tier.level}`} className="space-y-4 relative">
                  <div className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-background border-2" style={{ borderColor: c.color }} />
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold">Lvl {tier.level}: {tier.label}</h3>
                    <Badge variant="outline" className="bg-accent text-accent-foreground">
                      {tier.auto ? "Auto-Unlock" : `Pick ${tier.picks}`}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {tier.skills.map((skill) => (
                      <Card key={skill.id} className="bg-card hover:bg-accent/50 transition-colors border-border/50" data-testid={`skill-card-${skill.id}`}>
                        <CardHeader className="p-4 pb-2">
                          <div className="flex justify-between items-start">
                            <CardTitle className="text-lg">{skill.label}</CardTitle>
                            {skill.cooldown !== undefined && (
                              <span className="text-xs text-muted-foreground font-mono">{skill.cooldown}s CD</span>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent className="p-4 pt-0 space-y-3">
                          <p className="text-sm text-foreground/80">{skill.description}</p>
                          <div className="flex flex-col gap-2">
                            {skill.animKey && ANIM_BY_KEY[skill.animKey] && (
                              <div className="text-xs flex items-center gap-2">
                                <span className="text-muted-foreground">Anim:</span>
                                <code className="bg-black/30 px-1.5 py-0.5 rounded text-primary/80">{ANIM_BY_KEY[skill.animKey].clip}</code>
                              </div>
                            )}
                            {skill.effects.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {skill.effects.map(efId => {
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
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
