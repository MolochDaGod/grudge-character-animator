/**
 * Grudge ID fleet auth for Character Foundry (character.grudge-studio.com).
 * Token keys + SSO handoff must match Warlords / grudge-game-bootstrap SSOT.
 */

const AUTH_GATEWAY = import.meta.env.VITE_AUTH_GATEWAY || "https://id.grudge-studio.com";
/** Browser always same-origin /api (Pages worker → Railway). SSR falls back to Railway. */
const RAILWAY_API = "https://grudge-api-production-0d46.up.railway.app";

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

export function isAuthenticated(): boolean {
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
 * Canonical Grudge ID sign-in URL.
 * Prefer sso-check (silent re-entry) with dual return params like bootstrap.
 */
export function buildLoginUrl(returnUrl?: string): string {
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
  const origin = typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com";
  const q =
    `redirect_uri=${encodeURIComponent(redirect)}` +
    `&redirect=${encodeURIComponent(redirect)}` +
    `&return=${encodeURIComponent(redirect)}` +
    `&origin=${encodeURIComponent(origin)}` +
    `&app=character-foundry`;
  return `${AUTH_GATEWAY.replace(/\/$/, "")}/login?${q}`;
}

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
  ];
  keys.forEach((k) => localStorage.removeItem(k));
}

function storeAuthProfile(token: string, grudgeId: string, name: string): void {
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
  try {
    window.dispatchEvent(new CustomEvent("grudge:auth:ready", { detail: { grudgeId, name } }));
  } catch {
    /* ignore */
  }
}

function applyAuthJson(data: Record<string, unknown>, fallbackToken?: string): boolean {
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
  storeAuthProfile(token, grudgeId, name);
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

/**
 * Mint Railway JWT from shared fleet cookie (id.* / client.* sign-in).
 * SSOT gap fix: Foundry must POST /api/auth/session/claim — /me alone is not enough.
 */
export async function claimFleetSession(): Promise<boolean> {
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
    return applyAuthJson(data);
  } catch {
    return false;
  }
}

/**
 * Free Foundry create: mint a real Railway guest account + JWT when no SSO yet.
 * Product: 4 free heroes/era — must not hard-wall on Sign in alone.
 */
export async function mintGuestFleetSession(): Promise<boolean> {
  try {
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
    const ok = applyAuthJson(data);
    if (ok && typeof window !== "undefined") localStorage.setItem(GUEST_FLAG, "1");
    return ok;
  } catch {
    return false;
  }
}

/**
 * Recover / validate fleet session.
 * Order: existing Bearer → cookie claim → cookie /me.
 * Does NOT mint guest (that is only on explicit create).
 */
export async function ensureFleetSession(): Promise<boolean> {
  const existing = getAuthToken();
  if (existing) {
    try {
      const res = await fetch(`${apiBase()}/api/auth/me`, {
        credentials: "include",
        headers: { Authorization: `Bearer ${existing}` },
      });
      if (res.ok) {
        const me = (await res.json()) as Record<string, unknown>;
        applyAuthJson(me, existing);
        return true;
      }
      if (res.status === 401 || res.status === 403) {
        // Stale token blocks create — clear and fall through to claim
        clearAuthTokens();
      } else {
        // Offline / 5xx — keep token so save can still try
        return true;
      }
    } catch {
      return true;
    }
  }

  if (await claimFleetSession()) return true;

  try {
    const res = await fetch(`${apiBase()}/api/auth/me`, { credentials: "include" });
    if (!res.ok) return false;
    const me = (await res.json()) as Record<string, unknown>;
    return applyAuthJson(me);
  } catch {
    return false;
  }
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

    // Stash immediately so Save & Play works while the async bridge runs.
    storeAuthProfile(token, grudgeId, name);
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
    storeAuthProfile(
      token,
      data.grudgeId || data.user?.grudgeId || data.user?.id || "",
      data.username || data.user?.username || "Player",
    );
    void bridgeGrudgeLaunchToken(token).finally(() => onAuth?.());
  });
}
