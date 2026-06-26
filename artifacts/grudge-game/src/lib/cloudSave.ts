import { puterReady } from "@/lib/puter";
import { useAuthStore } from "@/state/authStore";

/* ============================================================================
 * Auth-aware persistence for the Foundry crafting save.
 *
 * - Signed in : the player's Puter account (puter.kv) is the source of truth,
 *   syncing across devices. We also mirror to localStorage as an offline cache.
 * - Signed out: localStorage only.
 *
 * puter.kv is automatically scoped per-user + per-app, so no namespacing of the
 * key by user id is needed.
 * ========================================================================== */

const SAVE_KEY = "grudge-foundry-save-v1";

function readLocal(): unknown | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Load the crafting save from the active backend for the current auth state. */
export async function loadFoundrySave(): Promise<unknown | null> {
  if (useAuthStore.getState().signedIn) {
    const puter = await puterReady();
    if (puter) {
      try {
        const raw = await puter.kv.get(SAVE_KEY);
        if (raw != null) return typeof raw === "string" ? JSON.parse(raw) : raw;
        return null; // signed in but no cloud save yet
      } catch {
        /* fall through to local cache */
      }
    }
  }
  return readLocal();
}

/** Persist the crafting save to the active backend (always mirrors locally). */
export async function saveFoundrySave(data: unknown): Promise<void> {
  const json = JSON.stringify(data);
  try {
    localStorage.setItem(SAVE_KEY, json);
  } catch {
    /* storage full / unavailable */
  }
  if (useAuthStore.getState().signedIn) {
    const puter = await puterReady();
    if (puter) {
      try {
        await puter.kv.set(SAVE_KEY, json);
      } catch {
        /* keep the local mirror; cloud write failed */
      }
    }
  }
}
