/* ============================================================================
 * Grudge Studio JWT auth for Character Studio — bridges grudge_token SSO from
 * Warlords / id.grudge-studio.com into a Bearer token for /api/characters.
 * Same-origin /api/* rewrites to api.grudge-studio.com on Vercel deploys.
 * ========================================================================== */

const AUTH_TOKEN_KEY = "grudge_auth_token";
const LEGACY_TOKEN_KEY = "grudge_session_token";
const ACTIVE_CHAR_KEY = "grudge_active_character_id";

export function getGrudgeToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
}

export function setGrudgeToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(LEGACY_TOKEN_KEY, token);
}

export function clearGrudgeToken(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
}

export function getActiveCharacterId(): string | null {
  return localStorage.getItem(ACTIVE_CHAR_KEY);
}

export function setActiveCharacterId(id: string): void {
  localStorage.setItem(ACTIVE_CHAR_KEY, id);
}

export function authHeaders(): HeadersInit {
  const token = getGrudgeToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

interface BridgeResponse {
  token?: string;
  sessionToken?: string;
  grudgeId?: string;
  username?: string;
}

/** Exchange ?grudge_token= launch param for a Railway JWT. */
export async function bridgeGrudgeLaunchToken(launchToken: string): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/grudge-bridge", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: launchToken, audience: window.location.origin }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as BridgeResponse;
    const jwt = data.token || data.sessionToken;
    if (!jwt) return false;
    setGrudgeToken(jwt);
    if (data.grudgeId) localStorage.setItem("grudge_id", data.grudgeId);
    if (data.username) localStorage.setItem("grudge_username", data.username);
    return true;
  } catch {
    return false;
  }
}

/** Pick up grudge_token / characterId from URL on first load. */
export function consumeLaunchParams(search = window.location.search): {
  bridged: boolean;
  characterId: string | null;
} {
  const params = new URLSearchParams(search);
  let bridged = false;

  const launchToken = params.get("grudge_token");
  if (launchToken) {
    params.delete("grudge_token");
    void bridgeGrudgeLaunchToken(launchToken).then((ok) => {
      if (ok) window.dispatchEvent(new Event("grudge:auth:ready"));
    });
    bridged = true;
  }

  const charId = params.get("characterId");
  if (charId) {
    setActiveCharacterId(charId);
    params.delete("characterId");
  }

  if (launchToken || charId) {
    const clean = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${clean ? `?${clean}` : ""}${window.location.hash}`,
    );
  }

  return { bridged, characterId: charId };
}