const AUTH_GATEWAY = import.meta.env.VITE_AUTH_GATEWAY || "https://id.grudge-studio.com";

export function getAuthToken(): string {
  return (
    localStorage.getItem("grudge_auth_token") ||
    localStorage.getItem("access_token") ||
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

export function buildLoginUrl(returnUrl?: string): string {
  const redirectUri = encodeURIComponent(returnUrl || window.location.href);
  return `${AUTH_GATEWAY}/login?redirect_uri=${redirectUri}`;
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
  ];
  keys.forEach((k) => localStorage.removeItem(k));
}

function storeAuthProfile(token: string, grudgeId: string, name: string): void {
  localStorage.setItem("grudge_auth_token", token);
  localStorage.setItem("access_token", token);
  if (grudgeId) {
    localStorage.setItem("grudge_id", grudgeId);
    localStorage.setItem("grudge_account_id", grudgeId);
  }
  if (name) localStorage.setItem("grudge_username", name);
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
    storeAuthProfile(token, grudgeId, name);

    for (const params of [sp, hs]) {
      ["token", "grudge_token", "grudgeId", "gid", "name", "username"].forEach((k) =>
        params.delete(k),
      );
    }
    const cleanSearch = sp.toString() ? `?${sp.toString()}` : "";
    const cleanHash = hs.toString() ? `#${hs.toString()}` : "";
    window.history.replaceState(null, "", location.pathname + cleanSearch + cleanHash);
  } catch {
    /* ignore malformed URL */
  }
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
    onAuth?.();
  });
}