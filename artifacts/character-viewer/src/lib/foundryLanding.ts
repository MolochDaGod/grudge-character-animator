/**
 * Character Foundry landing SSOT — character.grudge-studio.com
 *
 * Canonical surfaces (do not invent parallel hosts):
 *   /?era=warlords    → 4 Warlords characters (grudge6) · Enter play → warlords combat
 *   /?era=voxel       → 4character pack hub (Explorer/Brute/Striker/Skeleton) · play → GRUDOX
 *   /foundry          → Warlords create only (race/class/name → Railway gameEra=warlords)
 *   /foundry?scene=cabin → Optional captain-cabin cinema create (not default)
 *
 * Forbidden as product home:
 *   /foundry?era=warlords&from=captain_quarters&cabin=1&slot=1
 *   That deep-link was a cabin theater handoff — strip to hub or clean create.
 *
 * Identity: id.grudge-studio.com · JWT keys fleet SSOT
 * Player DB: Railway grudge-api (same as Warlords / Multiverse craft bag)
 */

import { normalizeGameEra, type GameEra } from "./gameEras";

/** Query keys that belong only on create theater / airship handoff — not hub home. */
export const CABIN_DEEP_LINK_KEYS = [
  "from",
  "cabin",
  "captain_quarters",
  "deck",
  "quarters",
] as const;

export const FOUNDRY_HUB_PATH = "/";
export const FOUNDRY_CREATE_PATH = "/foundry";

export type LandingIntent =
  | { kind: "hub"; era: GameEra }
  | { kind: "create"; era: GameEra; slot?: number; cabin: boolean }
  | { kind: "scene"; era: GameEra };

export function parseLandingIntent(
  search = typeof window !== "undefined" ? window.location.search : "",
  pathname = typeof window !== "undefined" ? window.location.pathname : "/",
): LandingIntent {
  const params = new URLSearchParams(search);
  const era = normalizeGameEra(params.get("era") || "warlords");
  const path = (pathname || "/").replace(/\/$/, "") || "/";

  if (params.get("scene") === "1" || params.get("sceneMode") === "1") {
    return { kind: "scene", era };
  }

  const cabin =
    params.get("cabin") === "1" ||
    params.get("from") === "captain_quarters" ||
    params.get("scene") === "cabin";

  const mode = (params.get("mode") || "").toLowerCase();
  const wantsCreate =
    mode === "create" ||
    path.endsWith("/foundry") ||
    path.endsWith("/selector") ||
    path.endsWith("/character") ||
    path.endsWith("/studio");

  if (wantsCreate) {
    const slotRaw = params.get("slot");
    const slot =
      slotRaw != null && Number.isFinite(Number(slotRaw))
        ? Math.max(0, Math.min(3, Number(slotRaw)))
        : undefined;
    return { kind: "create", era, slot, cabin };
  }

  return { kind: "hub", era };
}

/** Clean hub URL — account library home. */
export function hubUrl(era?: GameEra, origin?: string): string {
  const base =
    origin ||
    (typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com");
  const u = new URL(FOUNDRY_HUB_PATH, base);
  if (era) u.searchParams.set("era", era);
  return u.pathname + u.search;
}

/**
 * Clean create URL — no captain_quarters / cabin by default.
 * Pass cabin:true only for optional airship theater create.
 */
export function createFoundryUrl(opts?: {
  era?: GameEra;
  slot?: number;
  cabin?: boolean;
  origin?: string;
}): string {
  const base =
    opts?.origin ||
    (typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com");
  const era = opts?.era || "warlords";
  const u = new URL(era === "voxel" ? FOUNDRY_HUB_PATH : FOUNDRY_CREATE_PATH, base);
  u.searchParams.set("era", era);
  if (opts?.slot != null && Number.isFinite(opts.slot)) {
    u.searchParams.set("slot", String(opts.slot));
  }
  if (opts?.cabin) {
    u.searchParams.set("scene", "cabin");
  }
  return u.pathname + u.search;
}

/**
 * Normalize address bar on boot:
 * - captain_quarters deep links → clean create (if already on /foundry) or stay create intent
 * - hub with cabin junk → strip to hub
 * Returns new path+search if changed, else null.
 */
export function normalizeLandingLocation(
  href = typeof window !== "undefined" ? window.location.href : "",
): string | null {
  if (!href) return null;
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return null;
  }

  const intent = parseLandingIntent(u.search, u.pathname);
  const hadCabinJunk = CABIN_DEEP_LINK_KEYS.some(
    (k) => u.searchParams.has(k) && u.searchParams.get(k),
  );
  // also strip from=captain_quarters style
  const from = u.searchParams.get("from");
  const cabinish =
    hadCabinJunk ||
    from === "captain_quarters" ||
    u.searchParams.get("cabin") === "1";

  if (intent.kind === "create") {
    const clean = createFoundryUrl({
      era: intent.era,
      slot: intent.slot,
      cabin: intent.cabin && u.searchParams.get("scene") === "cabin",
    });
    // Force rewrite when captain_quarters / cabin=1 present without scene=cabin
    const current = u.pathname + u.search;
    if (cabinish && u.searchParams.get("scene") !== "cabin") {
      const forced = createFoundryUrl({ era: intent.era, slot: intent.slot, cabin: false });
      return forced !== current ? forced : null;
    }
    if (cabinish || current.includes("captain_quarters") || current.includes("cabin=1")) {
      return clean !== current ? clean : null;
    }
    return null;
  }

  // Hub: strip cabin/create theater junk; keep era + dest
  if (cabinish || u.searchParams.has("mode")) {
    const era = intent.era;
    const dest = u.searchParams.get("dest");
    const next = new URL(FOUNDRY_HUB_PATH, u.origin);
    next.searchParams.set("era", era);
    if (dest) next.searchParams.set("dest", dest);
    const out = next.pathname + next.search;
    return out !== u.pathname + u.search ? out : null;
  }

  return null;
}

/** Prefer hub as SSO return target (not cabin deep-link). */
export function preferredLoginReturnUrl(era?: GameEra): string {
  if (typeof window === "undefined") {
    return hubUrl(era || "warlords", "https://character.grudge-studio.com");
  }
  // If currently on foundry create with cabin junk, still return to hub after login
  const intent = parseLandingIntent();
  if (intent.kind === "create") {
    return new URL(hubUrl(intent.era), window.location.origin).href;
  }
  const clean = new URL(window.location.href);
  for (const k of CABIN_DEEP_LINK_KEYS) clean.searchParams.delete(k);
  clean.searchParams.delete("mode");
  clean.searchParams.delete("cabin");
  clean.hash = "";
  return clean.href;
}
