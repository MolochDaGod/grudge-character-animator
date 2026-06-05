import { CLASSES } from "@workspace/game-content";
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
                <span style={{ color: c.color }}>{c.name}</span>
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">{c.role} — {c.description}</p>
            </div>

            <div className="space-y-8 pl-4 border-l border-border/50">
              {c.tiers.map((tier) => (
                <div key={`${c.id}-tier-${tier.level}`} className="space-y-4 relative">
                  <div className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-background border-2" style={{ borderColor: c.color }} />
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold">Lvl {tier.level}: {tier.label}</h3>
                    <Badge variant="outline" className="bg-accent text-accent-foreground">
                      {tier.auto ? "Auto-Unlock" : (tier.hint ?? `Pick ${tier.picks}`)}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {tier.skills.map((skill) => (
                      <Card key={skill.id} className="bg-card hover:bg-accent/50 transition-colors border-border/50" data-testid={`skill-card-${skill.id}`}>
                        <CardHeader className="p-4 pb-2">
                          <div className="flex items-center gap-3">
                            {skill.icon && (
                              <span
                                className="grid place-items-center h-9 w-9 shrink-0 rounded-md text-lg"
                                style={{ background: `${c.color}22`, color: c.color }}
                                aria-hidden
                              >
                                {skill.icon}
                              </span>
                            )}
                            <CardTitle className="text-lg">{skill.label}</CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent className="p-4 pt-0 space-y-3">
                          <p className="text-sm text-foreground/80">{skill.description}</p>
                          {skill.stats && Object.keys(skill.stats).length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(skill.stats).map(([k, v]) => (
                                <Badge key={k} variant="outline" className="border-border/60 bg-black/20 font-mono text-xs">
                                  <span className="text-muted-foreground">{k}</span>
                                  <span className="ml-1 text-foreground">{v}</span>
                                </Badge>
                              ))}
                            </div>
                          )}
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
