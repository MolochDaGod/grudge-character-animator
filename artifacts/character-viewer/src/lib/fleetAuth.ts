const AUTH_GATEWAY = import.meta.env.VITE_AUTH_GATEWAY || "https://id.grudge-studio.com";
const API_BASE = typeof window !== "undefined" ? "" : "https://grudge-api-production-0d46.up.railway.app";

export function getAuthToken(): string {
  return (
    localStorage.getItem("grudge_auth_token") ||
    localStorage.getItem("access_token") ||
    localStorage.getItem("grudge_session_token") ||
    ""
  );
}

export function getGrudgeId(): string {
  return localStorage.getItem("grudge_id") || localStorage.getItem("grudge_account_id") || "";
}

export function getDisplayName(): string {
  return (localStorage.getItem("grudge_username") || localStorage.getItem("name") || "GrudgeHero").trim();
}

export function isAuthenticated(): boolean {
  return !!getAuthToken();
}

/** Canonical Grudge ID sign-in URL (matches Warlords buildSsoLoginUrl). */
export function buildLoginUrl(returnUrl?: string): string {
  const redirect = returnUrl || window.location.href;
  return `${AUTH_GATEWAY}/auth/sso-check?return=${encodeURIComponent(redirect)}`;
}

export function logout(): void {
  const keys = [
    "grudge_auth_token",
    "grudge_user_id",
    "grudge_id",
    "grudge_username",
    "grudge_user",
    "grudge_account_id",
    "grudge_session_token",
    "access_token",
    "grudge.token",
    "grudge.token.exp",
  ];
  keys.forEach((k) => localStorage.removeItem(k));
}

function storeAuthProfile(token: string, grudgeId: string, name: string): void {
  localStorage.setItem("grudge_auth_token", token);
  localStorage.setItem("access_token", token);
  localStorage.setItem("grudge_session_token", token);
  if (grudgeId) {
    localStorage.setItem("grudge_id", grudgeId);
    localStorage.setItem("grudge_account_id", grudgeId);
  }
  if (name) localStorage.setItem("grudge_username", name);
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
    if (!res.ok) return false;
    const data = await res.json();
    const token = data.sessionToken || data.token;
    if (!token) return false;
    storeAuthProfile(
      token,
      data.grudgeId || data.user?.grudgeId || "",
      data.username || data.user?.username || data.displayName || "Player",
    );
    return true;
  } catch {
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

/** Consume ?grudge_token= from Warlords / Hydra launcher handoff. */
export function consumeGrudgeAuthFromUrl(): void {
  if (typeof window === "undefined") return;
  try {
    const sp = new URLSearchParams(location.search);
    const hs = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    const token =
      sp.get("grudge_token") || sp.get("token") || hs.get("token") || hs.get("grudge_token");
    if (!token) return;

    const grudgeId =
      sp.get("grudgeId") || hs.get("grudgeId") || sp.get("gid") || hs.get("gid") || "";
    const name =
      sp.get("name") || hs.get("name") || sp.get("username") || hs.get("username") || "Player";

    for (const params of [sp, hs]) {
      ["token", "grudge_token", "grudgeId", "gid", "name", "username"].forEach((k) =>
        params.delete(k),
      );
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
}

/** Best-effort bridge; trust existing Warlords/grudge6 token for save (API validates). */
export async function prepareFleetSessionForSave(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return ensureFleetSession();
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
      data.grudgeId || data.user?.grudgeId || "",
      data.username || data.user?.username || "Player",
    );
    void bridgeGrudgeLaunchToken(token).finally(() => onAuth?.());
  });
}