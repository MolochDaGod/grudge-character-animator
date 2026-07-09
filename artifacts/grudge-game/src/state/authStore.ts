import { create } from "zustand";
import { grudgeId } from "@workspace/game-content";
import { exchangePuterSession } from "@/lib/grudgeAuth";
import { puterReady, type PuterUser } from "@/lib/puter";

/* ============================================================================
 * App-wide account state, shared by the whole GRUDGE game (HUD, Character,
 * Foundry). Backed by Puter auth. The deterministic GRUDGE ID is derived from
 * the signed-in account (falls back to a stable "guest" code when signed out).
 * ========================================================================== */

function gidFor(user: PuterUser | null): string {
  return grudgeId(user ? `account:${user.uuid}` : "account:guest");
}

export interface AuthState {
  /** True once the initial Puter sign-in check has completed (or timed out). */
  ready: boolean;
  signedIn: boolean;
  user: PuterUser | null;
  /** Deterministic GRDG-XXXXXX tied to the account (guest code when signed out). */
  accountGid: string;
  /** A sign-in / sign-out request is in flight. */
  busy: boolean;
  init: () => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

let initStarted = false;

export const useAuthStore = create<AuthState>((set) => ({
  ready: false,
  signedIn: false,
  user: null,
  accountGid: gidFor(null),
  busy: false,

  init: async () => {
    if (initStarted) return;
    initStarted = true;
    const puter = await puterReady();
    if (!puter) {
      set({ ready: true });
      return;
    }
    try {
      if (puter.auth.isSignedIn()) {
        const user = await puter.auth.getUser();
        set({ signedIn: true, user, accountGid: gidFor(user) });
      }
    } catch {
      /* leave as guest */
    }
    set({ ready: true });
  },

  signIn: async () => {
    const puter = await puterReady();
    if (!puter) return;
    set({ busy: true });
    try {
      await puter.auth.signIn();
      const user = await puter.auth.getUser();
      set({ signedIn: true, user, accountGid: gidFor(user) });
      if (await exchangePuterSession()) {
        window.dispatchEvent(new Event("grudge:auth:ready"));
      }
    } catch {
      /* user cancelled the popup or sign-in failed */
    } finally {
      set({ busy: false });
    }
  },

  signOut: async () => {
    const puter = await puterReady();
    set({ busy: true });
    try {
      puter?.auth.signOut();
    } catch {
      /* ignore */
    }
    set({ signedIn: false, user: null, accountGid: gidFor(null), busy: false });
  },
}));
