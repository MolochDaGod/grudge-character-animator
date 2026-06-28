import { grudgeId } from "@workspace/game-content";

const PUTER_WHOAMI_URL = "https://api.puter.com/whoami";

export interface PuterUserIdentity {
  puterUuid: string;
  username: string;
  accountGid: string;
}

export function accountGidFromPuterUuid(puterUuid: string): string {
  return grudgeId(`account:${puterUuid}`);
}

export function isPuterAuthRequired(): boolean {
  const flag = process.env["PUTER_AUTH_REQUIRED"];
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env["NODE_ENV"] === "production";
}

/**
 * Verify a browser or dashboard Puter token by calling the public whoami endpoint.
 * Returns null when the token is missing, invalid, or Puter is unreachable.
 */
export async function verifyPuterToken(
  token: string,
): Promise<PuterUserIdentity | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;

  try {
    const res = await fetch(PUTER_WHOAMI_URL, {
      headers: { Authorization: `Bearer ${trimmed}` },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { uuid?: string; username?: string };
    if (!data.uuid) return null;

    return {
      puterUuid: data.uuid,
      username: data.username ?? data.uuid,
      accountGid: accountGidFromPuterUuid(data.uuid),
    };
  } catch {
    return null;
  }
}

export function bearerTokenFromHeader(
  header: string | undefined,
): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() ?? null;
}