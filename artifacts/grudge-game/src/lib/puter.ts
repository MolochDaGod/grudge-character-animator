/* ============================================================================
 * Puter.js SDK accessor.
 *
 * Puter is a free, client-side cloud platform. The SDK is injected by the
 * <script src="https://js.puter.com/v2/"> tag in index.html and attaches itself
 * to `window.puter`. It needs NO API key — auth is a popup flow, and per-user
 * key/value storage (puter.kv) is automatically scoped to the signed-in user
 * and this app. We use it for app-wide login + cloud-saved crafting progress.
 * ========================================================================== */

export interface PuterUser {
  uuid: string;
  username: string;
  [key: string]: unknown;
}

export interface PuterFsEntry {
  name: string;
  [key: string]: unknown;
}

export interface PuterSDK {
  /** Session token for Bearer auth against the GRUDGE api-server. */
  authToken?: string;
  auth: {
    isSignedIn: () => boolean;
    getUser: () => Promise<PuterUser>;
    signIn: () => Promise<unknown>;
    signOut: () => void;
  };
  kv: {
    get: (key: string) => Promise<unknown>;
    set: (key: string, value: string) => Promise<boolean>;
    del: (key: string) => Promise<boolean>;
  };
  fs: {
    write: (path: string, data: Blob | string) => Promise<unknown>;
    read: (path: string) => Promise<Blob>;
    readdir: (path: string) => Promise<PuterFsEntry[]>;
  };
  ai: {
    txt2img: (prompt: string) => Promise<Blob>;
    chat: (prompt: string, options?: { model?: string }) => Promise<string>;
  };
}

declare global {
  interface Window {
    puter?: PuterSDK;
  }
}

/**
 * Resolve once `window.puter` is available (the script loads asynchronously).
 * Resolves to `null` if the SDK never loads within `timeoutMs` so callers can
 * gracefully fall back to local-only behaviour (e.g. offline / blocked CDN).
 */
export function puterReady(timeoutMs = 8000): Promise<PuterSDK | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.puter) return Promise.resolve(window.puter);
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (window.puter) return resolve(window.puter);
      if (Date.now() - start > timeoutMs) return resolve(null);
      setTimeout(tick, 50);
    };
    tick();
  });
}

/** Bearer token for api-server Puter auth middleware (null when signed out). */
export async function getPuterAuthToken(): Promise<string | null> {
  const puter = await puterReady();
  if (!puter?.auth.isSignedIn()) return null;
  return puter.authToken?.trim() || null;
}