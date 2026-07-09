import { ExternalLink } from "lucide-react";
import {
  MASTERY_TREE_BY_ID,
  MASTERY_BONUS_DEFS,
  type MasteryTreeId,
} from "@workspace/game-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function MasteryPreview({ treeId }: { treeId: MasteryTreeId }) {
  const tree = MASTERY_TREE_BY_ID[treeId];
  if (!tree) return null;

  return (
    <Card className="border-border/50 bg-card/80">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-lg font-serif" style={{ color: tree.color }}>
            {tree.label} Mastery
          </CardTitle>
          <a
            href={`${import.meta.env.BASE_URL}mastery.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <ExternalLink className="h-3 w-3" /> Full guide
          </a>
        </div>
        <p className="text-sm text-muted-foreground">{tree.tagline}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="text-xs text-muted-foreground mb-2">
          Shared pool · max {tree.maxPoints} points per tree · generic passives fold into combat stats
        </div>
        <div className="grid gap-2">
          {tree.nodes.map((node) => {
            const bonus = MASTERY_BONUS_DEFS[node.bonusKind];
            return (
              <div
                key={node.id}
                className="flex items-start gap-3 p-2 rounded-md bg-muted/30 border border-border/40"
              >
                <Badge
                  variant="outline"
                  className="shrink-0 font-mono text-[10px]"
                  style={{ borderColor: tree.color, color: tree.color }}
                >
                  T{node.tier + 1}
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{node.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {bonus.label} +{bonus.perRank}%/rank · {node.maxRanks} ranks
                    {node.reqPoints > 0 ? ` · requires ${node.reqPoints} pts in lower tiers` : ""}
                    {node.signature ? " · capstone" : ""}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}