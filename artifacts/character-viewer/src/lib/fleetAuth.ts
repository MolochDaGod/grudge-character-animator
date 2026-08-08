/**
 * Grudge ID fleet auth for Character Foundry (character.grudge-studio.com).
 * Token keys + SSO handoff must match Warlords / grudge-game-bootstrap SSOT.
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
      // Fall through: long JWT may already be usable without bridge.
      if (launchToken.split(".").length === 3) {
        storeAuthProfile(launchToken, getGrudgeId(), getDisplayName());
        return true;
      }
      return false;
    }
    const data = await res.json();
    const token = data.sessionToken || data.token || data.access_token;
    if (!token) {
      if (launchToken.split(".").length === 3) {
        storeAuthProfile(
          launchToken,
          data.grudgeId || data.user?.grudgeId || getGrudgeId(),
          data.username || data.user?.username || data.displayName || getDisplayName(),
        );
        return true;
      }
      return false;
    }
    storeAuthProfile(
      token,
      data.grudgeId || data.user?.grudgeId || data.user?.id || "",
      data.username || data.user?.username || data.displayName || "Player",
    );
    return true;
  } catch {
    if (launchToken.split(".").length === 3) {
      storeAuthProfile(launchToken, getGrudgeId(), getDisplayName());
      return true;
    }
    return false;
  }
}

/** Recover session from cookie when no local token exists. Never wipes Warlords handoff tokens. */
export async function ensureFleetSession(): Promise<boolean> {
  const existing = getAuthToken();
  if (existing) {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: "include",
        headers: { Authorization: `Bearer ${existing}` },
      });
      if (res.ok) {
        const me = await res.json();
        storeAuthProfile(
          me.token || me.sessionToken || existing,
          me.grudgeId || me.id || getGrudgeId(),
          me.username || me.displayName || getDisplayName(),
        );
      }
    } catch {
      /* offline — keep token */
    }
    return true;
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, { credentials: "include" });
    if (!res.ok) return false;
    const me = await res.json();
    const token = me.token || me.sessionToken;
    if (token) {
      storeAuthProfile(token, me.grudgeId || me.id || "", me.username || me.displayName || "");
      return true;
    }
    return false;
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
    void bridgeGrudgeLaunchToken(token);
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

/** Best-effort bridge; trust existing Warlords/grudge6 token for save (API validates). */
export async function prepareFleetSessionForSave(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return ensureFleetSession();
  // Long JWT (3 segments) is already a Railway session — skip re-bridge.
  if (token.split(".").length === 3) {
    await ensureFleetSession();
    return !!getAuthToken();
  }
  await bridgeGrudgeLaunchToken(token);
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
