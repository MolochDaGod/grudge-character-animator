import { Loader2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { grudgeAssetUrl } from "@/lib/grudge-api";
import type { MasteryTreeId } from "@workspace/game-content";

export const WEAPON_CATEGORY_META: Record<string, { name: string; icon: string }> = {
  swords: { name: "Sword", icon: "/icons/pack/weapons/Sword_01.png" },
  axes1h: { name: "Axe", icon: "/icons/pack/weapons/Axe_01.png" },
  daggers: { name: "Dagger", icon: "/icons/pack/weapons/Dagger_01.png" },
  greatswords: { name: "Greatsword", icon: "/icons/pack/weapons/Sword_11.png" },
  greataxes: { name: "Greataxe", icon: "/icons/pack/weapons/Axe_49.png" },
  hammers1h: { name: "Hammer", icon: "/icons/pack/weapons/Hammer_01.png" },
  hammers2h: { name: "Warhammer", icon: "/icons/pack/weapons/Hammer_43.png" },
  spears: { name: "Spear", icon: "/icons/pack/weapons/Spear_01.png" },
  bows: { name: "Bow", icon: "/icons/pack/weapons/Bow_01.png" },
  crossbows: { name: "Crossbow", icon: "/icons/pack/weapons/Crossbow_01.png" },
  guns: { name: "Gun", icon: "/icons/pack/weapons/Sword_22.png" },
  shields: { name: "Shield", icon: "/icons/pack/weapons/shield_01.png" },
  "offhand-tome": { name: "Tome", icon: "/icons/pack/weapons/staff_10.png" },
  fireStaves: { name: "Fire Staff", icon: "/icons/pack/weapons/staff_01.png" },
  frostStaves: { name: "Frost Staff", icon: "/icons/pack/weapons/staff_05.png" },
  holyStaves: { name: "Holy Staff", icon: "/icons/pack/weapons/staff_10.png" },
  lightningStaves: { name: "Lightning Staff", icon: "/icons/pack/weapons/staff_15.png" },
  natureStaves: { name: "Nature Staff", icon: "/icons/pack/weapons/staff_20.png" },
  tools: { name: "Tool", icon: "/icons/pack/weapons/Sword_02.png" },
};

export const WEAPON_CATEGORY_ORDER = Object.keys(WEAPON_CATEGORY_META);

/** master-weapons category → API weaponSkills.json id for hotbar matrix lookup. */
export const CATEGORY_TO_API_WEAPON: Record<string, string> = {
  swords: "SWORD",
  greatswords: "GREATSWORD",
  axes1h: "AXE",
  greataxes: "GREATAXE",
  hammers1h: "HAMMER",
  hammers2h: "MACE",
  spears: "SPEAR",
  daggers: "DAGGER",
  bows: "BOW",
  crossbows: "CROSSBOW",
  guns: "GUN",
  shields: "SHIELD",
  "offhand-tome": "TOME",
  fireStaves: "STAFF",
  frostStaves: "STAFF",
  holyStaves: "STAFF",
  lightningStaves: "STAFF",
  natureStaves: "STAFF",
  tools: "SCYTHE",
};

/** master-weapons category → mastery tree id (game-content SSOT). */
export const CATEGORY_TO_MASTERY: Record<string, MasteryTreeId> = {
  swords: "swords",
  greatswords: "swords",
  daggers: "swords",
  axes1h: "axes",
  greataxes: "axes",
  hammers1h: "hammers",
  hammers2h: "hammers",
  spears: "spears",
  bows: "bows",
  crossbows: "crossbows",
  guns: "guns",
  fireStaves: "staves",
  frostStaves: "staves",
  holyStaves: "staves",
  lightningStaves: "staves",
  natureStaves: "staves",
  shields: "swords",
  "offhand-tome": "staffs",
  tools: "bows",
};

export const TIER_COLORS: Record<number, string> = {
  1: "#8b7355",
  2: "#a8a8a8",
  3: "#4a9eff",
  4: "#9d4dff",
  5: "#ff4d4d",
  6: "#ffaa00",
  7: "#d4a84b",
  8: "#f0d890",
};

export function IconImg({
  src,
  alt = "",
  size = 28,
  className,
}: {
  src: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      className={className}
      style={{ objectFit: "contain" }}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}

export function CatalogLoading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground py-12 justify-center">
      <Loader2 className="h-5 w-5 animate-spin" />
      Loading {label}…
    </div>
  );
}

export function CatalogError({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-destructive py-12 justify-center">
      <AlertCircle className="h-5 w-5" />
      {label} feed unavailable — try again later.
    </div>
  );
}

export interface FeedMeta {
  label: string;
  version?: string;
  generated?: string;
  count?: number;
  countLabel?: string;
}

export function FeedVerificationFooter({ feeds }: { feeds: FeedMeta[] }) {
  const resolved = feeds.filter((f) => f.version || f.generated || f.count != null);
  if (resolved.length === 0) return null;

  return (
    <footer className="mt-12 pt-6 border-t border-border/60">
      <div className="text-xs text-muted-foreground uppercase tracking-wider mb-3">
        Production verification
      </div>
      <div className="flex flex-wrap gap-2">
        {resolved.map((f) => (
          <Badge
            key={f.label}
            variant="outline"
            className="font-mono text-[11px] py-1 px-2"
          >
            {f.label}
            {f.version ? ` v${f.version}` : ""}
            {f.count != null ? ` · ${f.count} ${f.countLabel ?? "items"}` : ""}
            {f.generated ? ` · ${f.generated.slice(0, 10)}` : ""}
          </Badge>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-3">
        Live feeds from api.grudge-studio.com / ObjectStore — cached 24h in-app.
      </p>
    </footer>
  );
}

export function grudgeIcon(path: string | undefined | null, size = 28) {
  if (!path) return null;
  return <IconImg src={grudgeAssetUrl(path)} size={size} />;
}