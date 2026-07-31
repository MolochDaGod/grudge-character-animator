/**
 * Warlords era create funnel (product law):
 *
 *   deck empty "+" / Captain quarters
 *     → Foundry `/foundry?era=warlords&cabin=1&from=captain_quarters`
 *     → Captain's quarters UI (race · class · name · attribute stats)
 *     → POST Railway /api/characters (era=warlords, grudge6 model3d, L20)
 *     → mintCharacterCNFT (non-blocking)
 *     → set active character UUID keys · enter play (airship / home-island / …)
 *
 * WCS AI avatar path is OPTIONAL (`?create=wcs` or launchWarlordsCreate).
 * Default board-crew path is Foundry cabin — never WCS.
 */

/** Production WCS (Warlord Crafting Suite) shell. */
export const WCS_ORIGIN =
  (typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string> }).env?.VITE_WCS_URL) ||
  "https://wcs.grudge-studio.com";

/** Fallback if custom domain is down (same Vercel project). */
export const WCS_FALLBACK_ORIGIN = "https://warlord-crafting-suite.vercel.app";

/**
 * GrudgeBuilder native create (race/class/skills + Puter AI avatar + cNFT mint).
 * Use as backup when WCS is unavailable; still hits Railway Engine Account DB.
 */
export const WARLORDS_NATIVE_CREATE =
  "https://client.grudge-studio.com/create-character?legacy=1";

export interface WarlordsCreateOptions {
  /** 0–3 slot index on the era scene */
  slot?: number;
  /**
   * Absolute URL WCS/Builder should bounce back to after mint.
   * Default: character.grudge-studio.com/?era=warlords
   */
  returnTo?: string;
  /** Prefer native Builder create UI (still full avatar+cNFT). */
  useNative?: boolean;
}

/** Hub URL after create — keeps era + optional characterId for attach. */
export function warlordsCreateReturnUrl(opts?: {
  slot?: number;
  characterId?: string;
  origin?: string;
}): string {
  const origin =
    opts?.origin ||
    (typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com");
  const u = new URL("/", origin);
  u.searchParams.set("era", "warlords");
  u.searchParams.set("from", "wcs-create");
  if (opts?.slot != null) u.searchParams.set("slot", String(opts.slot));
  if (opts?.characterId) u.searchParams.set("characterId", opts.characterId);
  return u.toString();
}

/**
 * Build the Warlords create launch URL (WCS primary).
 * WCS path: /character-creation?return=<hub>&era=warlords&slot=N
 */
export function buildWarlordsCreateUrl(options: WarlordsCreateOptions = {}): string {
  const returnTo =
    options.returnTo ||
    warlordsCreateReturnUrl({ slot: options.slot });

  if (options.useNative) {
    const u = new URL(WARLORDS_NATIVE_CREATE);
    u.searchParams.set("return", returnTo);
    u.searchParams.set("returnTo", returnTo);
    u.searchParams.set("era", "warlords");
    if (options.slot != null) u.searchParams.set("slot", String(options.slot));
    return u.toString();
  }

  const origin = WCS_ORIGIN || WCS_FALLBACK_ORIGIN;
  const u = new URL("/character-creation", origin);
  u.searchParams.set("return", returnTo);
  u.searchParams.set("era", "warlords");
  if (options.slot != null) u.searchParams.set("slot", String(options.slot));
  return u.toString();
}

/** Navigate browser into Warlords create (WCS → Engine Account + cNFT). */
export function launchWarlordsCreate(options: WarlordsCreateOptions = {}): void {
  if (typeof window === "undefined") return;
  window.location.assign(buildWarlordsCreateUrl(options));
}

/** Parse post-create handoff query (WCS or Builder return). */
export function readCreateHandoffFromUrl(search?: string): {
  characterId: string | null;
  fromWcs: boolean;
  slot: number | null;
} {
  const q = new URLSearchParams(
    search ?? (typeof window !== "undefined" ? window.location.search : ""),
  );
  const characterId =
    q.get("characterId") ||
    q.get("character_id") ||
    q.get("id") ||
    null;
  const from = (q.get("from") || "").toLowerCase();
  const fromWcs =
    from === "wcs-create" ||
    from === "wcs" ||
    from === "character-create" ||
    q.has("cnft") ||
    false;
  const slotRaw = q.get("slot");
  const slot =
    slotRaw != null && slotRaw !== "" && !Number.isNaN(Number(slotRaw))
      ? Math.max(0, Math.min(3, Number(slotRaw)))
      : null;
  return { characterId, fromWcs, slot };
}
