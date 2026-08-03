/**
 * Grudge ID fleet auth for Character Foundry (character.grudge-studio.com).
 * Token keys + SSO handoff must match Warlords / grudge-game-bootstrap SSOT.
 *
 * Production law:
 *   - "signed in" = Railway accepts Bearer (or claim cookie → JWT), not mere localStorage.
 *   - Bad tokens must be cleared; then session/claim; then full login.
 */

const AUTH_GATEWAY = import.meta.env.VITE_AUTH_GATEWAY || "https://id.grudge-studio.com";
const API_BASE =
  typeof window !== "undefined" ? "" : "https://grudge-api-production-0d46.up.railway.app";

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

/**
 * Token present only. Prefer `isSessionVerified` / last ensureFleetSession result
 * for product UI; this remains for quick chrome.
 */
export function isAuthenticated(): boolean {
  return !!getAuthToken();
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
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com";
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
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://character.grudge-studio.com";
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
  ];
  keys.forEach((k) => localStorage.removeItem(k));
  try {
    sessionStorage.removeItem("grudge_session_verified");
  } catch {
    /* ignore */
  }
}

/** Clear only token keys (keep grudge_id/username if present). */
export function clearFleetTokens(): void {
  FLEET_AUTH_TOKEN_KEYS.forEach((k) => localStorage.removeItem(k));
  try {
    sessionStorage.removeItem("grudge_session_verified");
  } catch {
    /* ignore */
  }
}

function storeAuthProfile(token: string, grudgeId: string, name: string): void {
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
    sessionStorage.setItem("grudge_session_verified", "1");
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(new CustomEvent("grudge:auth:ready", { detail: { grudgeId, name } }));
  } catch {
    /* ignore */
  }
}

function applyMePayload(me: Record<string, unknown>, fallbackToken?: string): boolean {
  const token =
    (typeof me.token === "string" && me.token) ||
    (typeof me.sessionToken === "string" && me.sessionToken) ||
    (typeof me.access_token === "string" && me.access_token) ||
    fallbackToken ||
    "";
  if (!token) return false;
  const user =
    me.user && typeof me.user === "object" ? (me.user as Record<string, unknown>) : null;
  const grudgeId = String(
    me.grudgeId || me.id || user?.grudgeId || user?.id || getGrudgeId() || "",
  );
  const name = String(
    me.username || me.displayName || user?.username || user?.displayName || getDisplayName() || "Player",
  );
  storeAuthProfile(token, grudgeId, name);
  return true;
}

async function fetchAuthMe(bearer?: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  try {
    const headers: Record<string, string> = {};
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: "include",
      headers,
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/**
 * Silent fleet re-entry: Domain=.grudge-studio.com cookie → fresh Railway JWT.
 * See GrudgeBuilder POST/GET /api/auth/session/claim
 */
export async function claimFleetSession(): Promise<boolean> {
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_BASE}/api/auth/session/claim`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(token ? { token } : {}),
    });
    if (!res.ok) {
      // GET fallback (some proxies strip body)
      const getRes = await fetch(`${API_BASE}/api/auth/session/claim`, {
        method: "GET",
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!getRes.ok) return false;
      const data = (await getRes.json().catch(() => null)) as Record<string, unknown> | null;
      return data ? applyMePayload(data) : false;
    }
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return data ? applyMePayload(data) : false;
  } catch {
    return false;
  }
}

/** Bridge id.grudge-studio launch token → Railway Bearer JWT (Warlords pattern). */
export async function bridgeGrudgeLaunchToken(launchToken: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/grudge-bridge`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: launchToken,
        audience: window.location.origin,
      }),
    });
    if (!res.ok) {
      // Only keep raw JWT if /me accepts it
      if (launchToken.split(".").length === 3) {
        const me = await fetchAuthMe(launchToken);
        if (me.ok && me.data) {
          applyMePayload(me.data, launchToken);
          return true;
        }
      }
      return false;
    }
    const data = (await res.json()) as Record<string, unknown>;
    const token =
      (typeof data.sessionToken === "string" && data.sessionToken) ||
      (typeof data.token === "string" && data.token) ||
      (typeof data.access_token === "string" && data.access_token) ||
      "";
    if (token) {
      applyMePayload(data, token);
      return true;
    }
    if (launchToken.split(".").length === 3) {
      const me = await fetchAuthMe(launchToken);
      if (me.ok && me.data) {
        applyMePayload(me.data, launchToken);
        return true;
      }
    }
    return false;
  } catch {
    if (launchToken.split(".").length === 3) {
      const me = await fetchAuthMe(launchToken);
      if (me.ok && me.data) {
        applyMePayload(me.data, launchToken);
        return true;
      }
    }
    return false;
  }
}

/** Railway direct fallback when same-origin /api proxy fails (status 0). */
const RAILWAY_DIRECT = "https://grudge-api-production-0d46.up.railway.app";

async function fetchAuthMeDirect(
  bearer?: string,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  try {
    const headers: Record<string, string> = {};
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    const res = await fetch(`${RAILWAY_DIRECT}/api/auth/me`, {
      credentials: "include",
      headers,
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

async function claimFleetSessionDirect(): Promise<boolean> {
  const token = getAuthToken();
  try {
    const res = await fetch(`${RAILWAY_DIRECT}/api/auth/session/claim`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(token ? { token } : {}),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return data ? applyMePayload(data) : false;
  } catch {
    return false;
  }
}

/**
 * Recover / validate session.
 * Returns true only when Railway accepts the session (Bearer or claim).
 * Clears dead local tokens so UI does not show a fake signed-in state.
 *
 * NEVER returns true on network fail + stale localStorage (that caused
 * "Authentication required" mid-create on character.*).
 */
export async function ensureFleetSession(): Promise<boolean> {
  const existing = getAuthToken();

  if (existing) {
    let me = await fetchAuthMe(existing);
    // Same-origin proxy down → try Railway direct (CORS allows *.grudge-studio.com)
    if (me.status === 0) {
      me = await fetchAuthMeDirect(existing);
    }
    if (me.ok && me.data) {
      applyMePayload(me.data, existing);
      return true;
    }
    // 401 / invalid — wipe bad tokens and try claim from cookie
    if (me.status === 401 || me.status === 403 || me.status === 0) {
      if (me.status === 401 || me.status === 403) clearFleetTokens();
      // do not return true on status 0 with dead token
    } else {
      clearFleetTokens();
    }
  }

  // Fleet cookie → JWT (works when user signed in on id.* / other *.grudge-studio.com)
  if (await claimFleetSession()) return true;
  if (await claimFleetSessionDirect()) return true;

  // Cookie-only /me (some deployments attach session cookie without claim)
  let cookieMe = await fetchAuthMe();
  if (cookieMe.status === 0) cookieMe = await fetchAuthMeDirect();
  if (cookieMe.ok && cookieMe.data) {
    return applyMePayload(cookieMe.data);
  }

  return false;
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
    void bridgeGrudgeLaunchToken(token).then((ok) => {
      if (!ok) void ensureFleetSession();
    });
  } catch {
    /* ignore malformed URL */
  }
}

/** Run once on app boot — URL token handoff, SSO popup listener, era persistence. */
export function bootstrapFleetAuth(): void {
  if (typeof window === "undefined") return;
  consumeGrudgeAuthFromUrl();
  installGrudgeSsoListener();
  void ensureFleetSession();
}

/**
 * Before create/save: require a Railway-valid session.
 * Order: URL handoff → bridge launch token → claim cookie → /me must succeed.
 * Never returns true on dead localStorage JWT or network-fail optimistic token.
 */
export async function prepareFleetSessionForSave(): Promise<boolean> {
  // Re-consume URL tokens if user returned from id.* mid-session
  consumeGrudgeAuthFromUrl();

  let token = getAuthToken();

  // Opaque / launch token — bridge to Railway JWT first
  if (token && token.split(".").length !== 3) {
    const bridged = await bridgeGrudgeLaunchToken(token);
    if (!bridged) {
      clearFleetTokens();
      return false;
    }
    token = getAuthToken();
  }

  // Full JWT: re-verify /me (same-origin then Railway direct)
  if (token && token.split(".").length === 3) {
    let me = await fetchAuthMe(token);
    if (me.status === 0) me = await fetchAuthMeDirect(token);
    if (me.ok && me.data) {
      applyMePayload(me.data, token);
      return true;
    }
    if (me.status === 401 || me.status === 403) {
      clearFleetTokens();
    }
  }

  // Cookie claim (Domain=.grudge-studio.com after id.* login)
  if (await claimFleetSession()) return true;
  if (await claimFleetSessionDirect()) return true;

  // Final ensure (covers empty token → claim → cookie me)
  if (await ensureFleetSession()) {
    // Double-check we have a JWT that /me accepts — not just a flag
    const t = getAuthToken();
    if (!t) return false;
    let me = await fetchAuthMe(t);
    if (me.status === 0) me = await fetchAuthMeDirect(t);
    if (me.ok) return true;
    clearFleetTokens();
    return false;
  }

  return false;
}

/** True if last successful /me or claim wrote sessionStorage flag (this tab). */
export function isSessionVerified(): boolean {
  try {
    return sessionStorage.getItem("grudge_session_verified") === "1" && !!getAuthToken();
  } catch {
    return !!getAuthToken();
  }
}

/** Match Railway / client auth failure messages for redirect-to-login. */
export function isAuthFailureMessage(msg: string): boolean {
  return /auth|401|unauthorized|session|guest|sign\s*in|login required/i.test(msg || "");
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
    void bridgeGrudgeLaunchToken(token)
      .then((ok) => (ok ? true : ensureFleetSession()))
      .finally(() => onAuth?.());
  });
}
