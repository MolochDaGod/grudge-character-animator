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

export interface PuterSDK {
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
