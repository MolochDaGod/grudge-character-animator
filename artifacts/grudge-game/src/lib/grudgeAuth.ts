/* ============================================================================
 * Grudge Studio JWT auth for Character Studio — bridges grudge_token SSO from
 * Warlords / id.grudge-studio.com into a Bearer token for /api/characters.
 * Same-origin /api/* rewrites proxy to Railway + id.grudge-studio.com on deploy.
 * ========================================================================== */

import { apiUrl } from "@/lib/apiOrigin";
import { puterReady } from "@/lib/puter";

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
  access_token?: string;
  grudgeId?: string;
  username?: string;
  displayName?: string;
  user?: { grudgeId?: string; username?: string };
}

function storeAuthProfile(token: string, grudgeId?: string, username?: string): void {
  setGrudgeToken(token);
  if (grudgeId) {
    localStorage.setItem("grudge_id", grudgeId);
    localStorage.setItem("grudge_account_id", grudgeId);
  }
  if (username) localStorage.setItem("grudge_username", username);
}

/** Exchange ?grudge_token= launch param for a Railway JWT. */
export async function bridgeGrudgeLaunchToken(launchToken: string): Promise<boolean> {
  try {
    const res = await fetch(apiUrl("/api/auth/grudge-bridge"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: launchToken, audience: window.location.origin }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as BridgeResponse;
    const jwt = data.token || data.sessionToken || data.access_token;
    if (!jwt) return false;
    storeAuthProfile(
      jwt,
      data.grudgeId || data.user?.grudgeId,
      data.username || data.displayName || data.user?.username,
    );
    return true;
  } catch {
    return false;
  }
}

/** Reuse cookie session from Warlords without another id.grudge-studio round-trip. */
export async function ensureFleetSession(): Promise<boolean> {
  if (getGrudgeToken()) return true;
  try {
    const res = await fetch(apiUrl("/api/auth/me"), { credentials: "include" });
    if (!res.ok) return false;
    const me = (await res.json()) as BridgeResponse & { id?: string };
    const token = me.token || me.sessionToken || me.access_token;
    if (!token) return false;
    storeAuthProfile(token, me.grudgeId || me.id, me.username || me.displayName);
    return true;
  } catch {
    return false;
  }
}

/** Mint a Railway JWT from a signed-in Puter session (Grudge ID bridge). */
export async function exchangePuterSession(): Promise<boolean> {
  if (getGrudgeToken()) return true;
  const puter = await puterReady();
  if (!puter?.auth.isSignedIn()) return false;
  try {
    const user = await puter.auth.getUser();
    const res = await fetch(apiUrl("/api/auth/puter"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        puterId: user.uuid,
        displayName: user.username,
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as BridgeResponse;
    const jwt = data.token || data.sessionToken || data.access_token;
    if (!jwt) return false;
    storeAuthProfile(
      jwt,
      data.grudgeId || data.user?.grudgeId,
      data.username || data.displayName || user.username,
    );
    return true;
  } catch {
    return false;
  }
}

function cleanLaunchParams(params: URLSearchParams): void {
  const clean = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${clean ? `?${clean}` : ""}${window.location.hash}`,
  );
}

/**
 * Full fleet auth bootstrap before character truth loads:
 * 1. ?grudge_token= bridge (awaited)
 * 2. Cookie session from /api/auth/me
 * 3. Puter UUID → /api/auth/puter JWT
 */
export async function bootstrapFleetAuth(search = window.location.search): Promise<{
  characterId: string | null;
}> {
  const params = new URLSearchParams(search);
  let characterId: string | null = null;

  const launchToken = params.get("grudge_token");
  if (launchToken) {
    params.delete("grudge_token");
    const ok = await bridgeGrudgeLaunchToken(launchToken);
    if (ok) window.dispatchEvent(new Event("grudge:auth:ready"));
  }

  const charParam = params.get("characterId");
  if (charParam) {
    characterId = charParam;
    setActiveCharacterId(charParam);
    params.delete("characterId");
  }

  if (launchToken || charParam) cleanLaunchParams(params);

  await ensureFleetSession();
  const puterOk = await exchangePuterSession();
  if (puterOk) window.dispatchEvent(new Event("grudge:auth:ready"));

  return { characterId };
}

/** @deprecated Use bootstrapFleetAuth — kept for WorldPage launch-param race/class hydration. */
export function consumeLaunchParams(search = window.location.search): {
  bridged: boolean;
  characterId: string | null;
} {
  const params = new URLSearchParams(search);
  const launchToken = params.get("grudge_token");
  const charId = params.get("characterId");
  return { bridged: !!launchToken, characterId: charId };
}