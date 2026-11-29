/**
 * Grudge ID fleet auth for Character Foundry (character.grudge-studio.com).
 * Token keys + SSO handoff must match Warlords / grudge-game-bootstrap SSOT.
 *
 * Guest vs real account (product law 2026-08):
 * - Guest JWT is allowed only for free create retry (mintGuestFleetSession).
 * - Hub UI treats guest as NOT signed in — always offer Sign in (force login).
 * - Logout clears tokens + cookie + blocks silent guest re-claim until real SSO.
 */

const AUTH_GATEWAY = import.meta.env.VITE_AUTH_GATEWAY || "https://id.grudge-studio.com";
/** Browser always same-origin /api (Pages worker → Railway). SSR falls back to Railway. */
const RAILWAY_API = "https://grudge-api-production-0d46.up.railway.app";

/** After Sign out — do not silently re-enter guest cookie/session. */
const BLOCK_GUEST_KEY = "grudge_foundry_block_guest";
/** Auth provenance: "sso" | "guest" | "claim" */
const AUTH_SOURCE_KEY = "grudge_auth_source";

function apiBase(): string {
  if (typeof window !== "undefined") return "";
  return RAILWAY_API;
}

/** Fleet SSOT — read order matches FLEET_AUTH_TOKEN_KEYS (authConnect.ts). */
export const FLEET_AUTH_TOKEN_KEYS = [
  "grudge_auth_token",
  "grudge_session_token",
  "grudge.token",
  "sso_token",
  "grudge_token",
  "access_token",
] as const;

export function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  for (const key of FLEET_AUTH_TOKEN_KEYS) {
    const v = localStorage.getItem(key);
    if (v && v.trim()) return v.trim();
  }
  return "";
}

/** Drop only token keys (keep grudge_id labels for UI). */
export function clearAuthTokens(): void {
  if (typeof window === "undefined") return;
  for (const key of FLEET_AUTH_TOKEN_KEYS) {
    localStorage.removeItem(key);
  }
  localStorage.removeItem("grudge.token.exp");
}

export function getGrudgeId(): string {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("grudge_id") ||
    localStorage.getItem("grudge_account_id") ||
    localStorage.getItem("grudge_user_id") ||
    ""
  );
}

export function getDisplayName(): string {
  if (typeof window === "undefined") return "GrudgeHero";
  return (
    localStorage.getItem("grudge_username") ||
    localStorage.getItem("name") ||
    "GrudgeHero"
  ).trim();
}

function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** True when identity looks like Railway guest_ / Guest display (not Discord/Puter real). */
export function isGuestIdentity(
  grudgeId?: string | null,
  username?: string | null,
  token?: string | null,
): boolean {
  if (typeof window !== "undefined") {
    if (localStorage.getItem(AUTH_SOURCE_KEY) === "guest") return true;
  }
  const gid = String(grudgeId || "").trim();
  const name = String(username || "").trim();
  if (/^guest[_-]/i.test(gid) || /^guest_/i.test(gid)) return true;
  if (/^guest[_-]/i.test(name) || /^guest$/i.test(name)) return true;
  if (/^Guest_/i.test(name) || name === "Guest") return true;
  if (/^puter:guest_/i.test(name) || /^puter:guest_/i.test(gid)) return true;
  const tok = token || (typeof window !== "undefined" ? getAuthToken() : "");
  if (tok) {
    const p = parseJwtPayload(tok);
    if (p) {
      if (p.isGuest === true || p.guest === true) return true;
      const un = String(p.username || p.displayName || "");
      const jg = String(p.grudgeId || "");
      if (/^guest/i.test(un) || un === "Guest" || /^guest_/i.test(jg)) return true;
    }
  }
  return false;
}

export function isGuestSession(): boolean {
  if (!getAuthToken()) return false;
  return isGuestIdentity(getGrudgeId(), getDisplayName(), getAuthToken());
}

function guestBlocked(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(BLOCK_GUEST_KEY) === "1";
}

export function setGuestBlocked(blocked: boolean): void {
  if (typeof window === "undefined") return;
  if (blocked) localStorage.setItem(BLOCK_GUEST_KEY, "1");
  else localStorage.removeItem(BLOCK_GUEST_KEY);
}

/** True when an API/error string means re-login (not a generic save failure). */
export function isAuthFailureMessage(msg: unknown): boolean {
  const s = String(msg || "").toLowerCase();
  if (!s) return false;
  return (
    /unauthorized|unauthenticated|not logged|not signed|login required|auth required|invalid token|expired token|401|403|jwt|session expired|please (log|sign) ?in/.test(
      s,
    ) || s.includes("no grudge") || s.includes("no account")
  );
}

/** Any Bearer present (including guest). Use for API calls that need a token. */
export function hasAuthToken(): boolean {
  return !!getAuthToken();
}

const GUEST_FLAG = "grudge_guest";

/** Railway guest JWT — not a Grudge ID account. Hub treats this as unsigned-in. */
export function isGuestSession(): boolean {
  if (typeof window === "undefined") return false;
  if (!getAuthToken()) return false;
  if (localStorage.getItem(GUEST_FLAG) === "1") return true;
  return getDisplayName().toLowerCase() === "guest";
}

/** Real Grudge ID session (Discord / Puter / wallet) — excludes guest mint. */
export function isRealSignedIn(): boolean {
  return isAuthenticated() && !isGuestSession();
}

/**
 * @deprecated Prefer hasAuthToken() or isRealSignedIn().
 * Kept for call sites — true if any token exists (guest counts).
 */
export function isAuthenticated(): boolean {
  return !!getAuthToken();
}

/** Product signed-in: real Grudge ID (Discord/Puter/wallet), not guest. */
export function isRealSignedIn(): boolean {
  if (!getAuthToken()) return false;
  return !isGuestSession();
}

/**
 * Sign-in URL. Guest or post-logout always uses force login (no silent guest cookie).
 * Real SSO may use sso-check for cookie re-entry of non-guest sessions.
 */
export function buildLoginUrl(returnUrl?: string): string {
  // Always force full login when guest or blocked — silent claim was trapping users on guest.
  if (isGuestSession() || guestBlocked() || !getAuthToken()) {
    return buildForceLoginUrl(returnUrl);
  }
  const redirect = returnUrl || (typeof window !== "undefined" ? window.location.href : "/");
  let clean = redirect;
  try {
    const u = new URL(redirect);
    ["token", "sso_token", "jwt", "access_token", "grudge_token", "launch_token"].forEach((k) =>
      u.searchParams.delete(k),
    );
    u.hash = "";
    clean = u.toString();
  } catch {
    /* keep raw */
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com";
  const q =
    `return=${encodeURIComponent(clean)}` +
    `&redirect_uri=${encodeURIComponent(clean)}` +
    `&redirect=${encodeURIComponent(clean)}` +
    `&origin=${encodeURIComponent(origin)}` +
    `&app=character-foundry`;
  return `${AUTH_GATEWAY.replace(/\/$/, "")}/auth/sso-check?${q}`;
}

/** Force full login UI (no silent cookie re-entry). */
export function buildForceLoginUrl(returnUrl?: string): string {
  const redirect = returnUrl || (typeof window !== "undefined" ? window.location.href : "/");
  let clean = redirect;
  try {
    const u = new URL(redirect);
    ["token", "sso_token", "jwt", "access_token", "grudge_token", "launch_token"].forEach((k) =>
      u.searchParams.delete(k),
    );
    u.hash = "";
    clean = u.toString();
  } catch {
    /* keep */
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com";
  const q =
    `redirect_uri=${encodeURIComponent(clean)}` +
    `&redirect=${encodeURIComponent(clean)}` +
    `&return=${encodeURIComponent(clean)}` +
    `&origin=${encodeURIComponent(origin)}` +
    `&app=character-foundry` +
    `&force=1`;
  return `${AUTH_GATEWAY.replace(/\/$/, "")}/login?${q}`;
}

/** Best-effort clear HttpOnly-inaccessible sibling cookies we can reach. */
function clearClientAuthCookies(): void {
  if (typeof document === "undefined") return;
  const names = ["grudge_auth_token", "sso_token", "grudge_session_token", "grudge_token"];
  const hosts = [
    "",
    "domain=character.grudge-studio.com",
    "domain=.grudge-studio.com",
    "domain=grudge-studio.com",
  ];
  for (const name of names) {
    for (const d of hosts) {
      const base = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
      document.cookie = d ? `${base}; ${d}` : base;
    }
  }
}

/**
 * Sign out: clear fleet keys, block guest auto re-entry, notify UI.
 * Does not mint guest afterward (ensureFleetSession respects block).
 */
export function logout(): void {
  const keys = [
    ...FLEET_AUTH_TOKEN_KEYS,
    "grudge_user_id",
    "grudge_id",
    "grudge_username",
    "grudge_user",
    "grudge_account_id",
    "grudge.token.exp",
    "access_token",
    GUEST_FLAG,
    AUTH_SOURCE_KEY,
  ];
  keys.forEach((k) => localStorage.removeItem(k));
  setGuestBlocked(true);
  clearClientAuthCookies();
  // Fire-and-forget server logout if worker/API supports it
  try {
    void fetch(`${apiBase()}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => {});
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(new CustomEvent("grudge:auth:logout"));
    window.dispatchEvent(
      new CustomEvent("grudge:auth:ready", { detail: { grudgeId: "", name: "", signedOut: true } }),
    );
  } catch {
    /* ignore */
  }
}

function storeAuthProfile(
  token: string,
  grudgeId: string,
  name: string,
  source: "sso" | "guest" | "claim" = "sso",
): void {
  // Write all fleet keys so client.grudge-studio.com / Puter share the session.
  localStorage.setItem("grudge_auth_token", token);
  localStorage.setItem("grudge_session_token", token);
  localStorage.setItem("grudge.token", token);
  localStorage.setItem("sso_token", token);
  localStorage.setItem("access_token", token);
  if (grudgeId) {
    localStorage.setItem("grudge_id", grudgeId);
    localStorage.setItem("grudge_account_id", grudgeId);
    localStorage.setItem("grudge_user_id", grudgeId);
  }
  if (name) localStorage.setItem("grudge_username", name);

  const guest = source === "guest" || isGuestIdentity(grudgeId, name, token);
  if (guest) {
    localStorage.setItem(AUTH_SOURCE_KEY, "guest");
  } else {
    localStorage.setItem(AUTH_SOURCE_KEY, source === "claim" ? "claim" : "sso");
    setGuestBlocked(false);
  }
  try {
    window.dispatchEvent(
      new CustomEvent("grudge:auth:ready", {
        detail: { grudgeId, name, isGuest: guest, source },
      }),
    );
  } catch {
    /* ignore */
  }
}

function applyAuthJson(
  data: Record<string, unknown>,
  fallbackToken?: string,
  source: "sso" | "guest" | "claim" = "sso",
): boolean {
  const token =
    (typeof data.sessionToken === "string" && data.sessionToken) ||
    (typeof data.token === "string" && data.token) ||
    (typeof data.access_token === "string" && data.access_token) ||
    fallbackToken ||
    "";
  if (!token) return false;
  const user = (data.user && typeof data.user === "object" ? data.user : {}) as Record<
    string,
    unknown
  >;
  const grudgeId = String(
    data.grudgeId || user.grudgeId || data.id || user.id || getGrudgeId() || "",
  );
  const name = String(
    data.username ||
      data.displayName ||
      user.username ||
      user.displayName ||
      getDisplayName() ||
      "Player",
  );
  const guest =
    source === "guest" ||
    data.isGuest === true ||
    user.isGuest === true ||
    isGuestIdentity(grudgeId, name, token);

  // After Sign out, refuse to re-apply guest cookie sessions
  if (guest && guestBlocked() && source !== "guest") {
    clearAuthTokens();
    return false;
  }
  // Explicit guest mint while blocked is only for create path (caller clears block or uses mintGuest)
  storeAuthProfile(token, grudgeId, name, guest ? "guest" : source);
  return true;
}

/** Bridge id.grudge-studio launch token → Railway Bearer JWT (Warlords pattern). */
export async function bridgeGrudgeLaunchToken(launchToken: string): Promise<boolean> {
  try {
    const res = await fetch(`${apiBase()}/api/auth/grudge-bridge`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: launchToken,
        audience: typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com",
      }),
    });
    if (!res.ok) {
      // Fall through: long JWT may already be usable without bridge.
      if (launchToken.split(".").length === 3) {
        storeAuthProfile(launchToken, getGrudgeId(), getDisplayName());
        return true;
      }
      return false;
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (applyAuthJson(data, launchToken.split(".").length === 3 ? launchToken : undefined)) {
      return true;
    }
    if (launchToken.split(".").length === 3) {
      storeAuthProfile(launchToken, getGrudgeId(), getDisplayName());
      return true;
    }
    return false;
  } catch {
    if (launchToken.split(".").length === 3) {
      storeAuthProfile(launchToken, getGrudgeId(), getDisplayName());
      return true;
    }
    return false;
  }
}

/** Skip claim after Sign out. One boot claim still runs so HttpOnly Domain cookies can mint JWT. */
function canAttemptSessionClaim(): boolean {
  return !guestBlocked();
}

/**
 * Mint Railway JWT from shared fleet cookie (id.* / client.* sign-in).
 * After Sign out, skip. Boot still claims once for HttpOnly Domain cookies.
 */
export async function claimFleetSession(): Promise<boolean> {
  if (!canAttemptSessionClaim()) return false;
  try {
    const res = await fetch(`${apiBase()}/api/auth/session/claim`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        origin: typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com",
        audience: typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com",
        app: "character-foundry",
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as Record<string, unknown>;
    // Reject guest cookies after logout / when user wants a real account
    return applyAuthJson(data, undefined, "claim");
  } catch {
    return false;
  }
}

/**
 * Free Foundry create only: mint guest JWT when no SSO.
 * Does not run on hub boot. Clears guest block only for this create path.
 */
export async function mintGuestFleetSession(): Promise<boolean> {
  try {
    // Explicit create path only (prepareFleetSessionForSave) — not hub boot.
    const res = await fetch(`${apiBase()}/api/auth/guest`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        origin: typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com",
        app: "character-foundry",
        displayName: "Guest",
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as Record<string, unknown>;
    setGuestBlocked(false);
    const ok = applyAuthJson(data, undefined, "guest");
    if (ok && typeof window !== "undefined") localStorage.setItem(GUEST_FLAG, "1");
    return ok;
  } catch {
    return false;
  }
}

let ensureFleetSessionInflight: Promise<boolean> | null = null;

async function ensureFleetSessionOnce(): Promise<boolean> {
  const existing = getAuthToken();
  if (existing) {
    const payload = parseJwtPayload(existing);
    const exp = typeof payload?.exp === "number" ? payload.exp * 1000 : 0;
    if (exp && exp < Date.now() - 5000) {
      clearAuthTokens();
    } else if (isGuestIdentity(getGrudgeId(), getDisplayName(), existing) && guestBlocked()) {
      clearAuthTokens();
      localStorage.removeItem(AUTH_SOURCE_KEY);
    } else {
      try {
        const res = await fetch(`${apiBase()}/api/auth/me`, {
          credentials: "include",
          headers: { Authorization: `Bearer ${existing}` },
        });
        if (res.ok) {
          const me = (await res.json()) as Record<string, unknown>;
          const ok = applyAuthJson(me, existing, isGuestSession() ? "guest" : "sso");
          if (ok && isGuestSession() && guestBlocked()) {
            clearAuthTokens();
            localStorage.removeItem(AUTH_SOURCE_KEY);
          } else if (ok) {
            return true;
          }
        } else if (res.status === 401 || res.status === 403) {
          clearAuthTokens();
        } else {
          // Offline / 5xx — keep token so save can still try
          return !guestBlocked() || !isGuestSession();
        }
      } catch {
        return !!getAuthToken() && !(isGuestSession() && guestBlocked());
      }
    }
  }

  // No Bearer: claim at most once (HttpOnly .grudge-studio.com cookie).
  // Do not GET /me without a token — that 401 is unsigned noise.
  if (!canAttemptSessionClaim()) return false;

  if (await claimFleetSession()) {
    if (isGuestSession() && guestBlocked()) {
      clearAuthTokens();
      localStorage.removeItem(AUTH_SOURCE_KEY);
      return false;
    }
    return true;
  }

  // Claim failed — do not also GET /me without a Bearer (second 401).
  return false;
}

/**
 * Recover / validate fleet session.
 * Order: existing Bearer → visible-cookie claim.
 * Does NOT mint guest (that is only on explicit create).
 * Does NOT accept guest claim when guest is blocked (after Sign out).
 * Single-flight: boot + nav + hub all share one attempt.
 */
export function ensureFleetSession(): Promise<boolean> {
  if (ensureFleetSessionInflight) return ensureFleetSessionInflight;
  ensureFleetSessionInflight = ensureFleetSessionOnce().finally(() => {
    ensureFleetSessionInflight = null;
  });
  return ensureFleetSessionInflight;
}

/** Consume ?sso_token= / ?grudge_token= from id.grudge-studio.com return. */
export function consumeGrudgeAuthFromUrl(): void {
  if (typeof window === "undefined") return;
  try {
    const sp = new URLSearchParams(location.search);
    const hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    const token =
      sp.get("sso_token") ||
      sp.get("grudge_token") ||
      sp.get("token") ||
      hs.get("sso_token") ||
      hs.get("token") ||
      hs.get("grudge_token");
    if (!token) return;

    const grudgeId =
      sp.get("grudgeId") ||
      sp.get("grudge_id") ||
      hs.get("grudgeId") ||
      hs.get("grudge_id") ||
      sp.get("gid") ||
      hs.get("gid") ||
      "";
    const name =
      sp.get("name") ||
      hs.get("name") ||
      sp.get("username") ||
      hs.get("username") ||
      sp.get("grudge_username") ||
      "Player";

    for (const params of [sp, hs]) {
      [
        "token",
        "grudge_token",
        "sso_token",
        "grudgeId",
        "grudge_id",
        "gid",
        "name",
        "username",
        "grudge_username",
        "provider",
      ].forEach((k) => params.delete(k));
    }
    const cleanSearch = sp.toString() ? `?${sp.toString()}` : "";
    const cleanHash = hs.toString() ? `#${hs.toString()}` : "";
    window.history.replaceState(null, "", location.pathname + cleanSearch + cleanHash);

    setGuestBlocked(false);
    storeAuthProfile(token, grudgeId, name, "sso");
    localStorage.removeItem(GUEST_FLAG);
    void bridgeGrudgeLaunchToken(token).catch((err) => {
      console.warn("[fleetAuth] Token bridge failed:", err);
    });
  } catch (err) {
    console.error("[fleetAuth] URL token consume error:", err);
  }
}

/** Run once on app boot — URL token handoff, SSO popup listener, claim cookie session. */
export function bootstrapFleetAuth(): void {
  if (typeof window === "undefined") return;
  try {
    consumeGrudgeAuthFromUrl();
    installGrudgeSsoListener();
    void ensureFleetSession().catch((err) => {
      console.warn("[fleetAuth] Session recovery failed (will retry on save):", err);
    });
  } catch (err) {
    console.error("[fleetAuth] Bootstrap error:", err);
  }
}

/**
 * Before create/save: ensure a Railway Bearer JWT exists.
 * 1) URL/SSO token bridge
 * 2) claim cookie session (signed-in fleet)
 * 3) guest mint (free create product — real grudgeId + JWT)
 */
export async function prepareFleetSessionForSave(): Promise<boolean> {
  // Re-consume if user returned mid-session with ?sso_token=
  consumeGrudgeAuthFromUrl();

  let token = getAuthToken();
  if (token && token.split(".").length !== 3) {
    await bridgeGrudgeLaunchToken(token);
    token = getAuthToken();
  }

  if (await ensureFleetSession()) {
    if (getAuthToken()) return true;
  }

  // Free create: always mint guest if no SSO (account is real Railway user)
  if (await mintGuestFleetSession()) {
    return !!getAuthToken();
  }

  // Last try claim again after guest cookie write
  if (await claimFleetSession()) return !!getAuthToken();

  return !!getAuthToken();
}

/** Grudge ID popup postMessage handoff (matches GCS / Warlords). */
export function installGrudgeSsoListener(onAuth?: () => void): void {
  if (typeof window === "undefined") return;
  const w = window as Window & { __grudgeSsoListenerInstalled?: boolean };
  if (w.__grudgeSsoListenerInstalled) return;
  w.__grudgeSsoListenerInstalled = true;

  window.addEventListener("message", (event) => {
    const origin = event.origin || "";
    if (
      !/id\.grudge-studio\.com$/.test(origin) &&
      !/grudge-studio\.com$/.test(origin) &&
      !/grudgewarlords\.com$/.test(origin) &&
      !/localhost/.test(origin)
    ) {
      return;
    }
    const data = event.data || {};
    const t = data.type;
    if (t !== "grudge:auth:success" && t !== "grudge-auth:success") return;
    const token = data.token || data.access_token || data.user?.token || data.user?.access_token;
    if (!token) return;
    setGuestBlocked(false);
    storeAuthProfile(
      token,
      data.grudgeId || data.user?.grudgeId || data.user?.id || "",
      data.username || data.user?.username || "Player",
      "sso",
    );
    void bridgeGrudgeLaunchToken(token).finally(() => onAuth?.());
  });
}
