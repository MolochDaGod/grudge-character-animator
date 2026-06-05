import { LogIn, LogOut, User, Loader2 } from "lucide-react";
import { useAuthStore } from "@/state/authStore";

/* ============================================================================
 * Shared, app-wide account widget. Surfaces the Puter login state + the
 * account GRUDGE ID across the whole game (HUD, Character, Foundry).
 * ========================================================================== */

export function AccountBadge({ className = "" }: { className?: string }) {
  const ready = useAuthStore((s) => s.ready);
  const signedIn = useAuthStore((s) => s.signedIn);
  const user = useAuthStore((s) => s.user);
  const accountGid = useAuthStore((s) => s.accountGid);
  const busy = useAuthStore((s) => s.busy);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <div
      className={`flex items-center gap-2 rounded-md border border-amber-900/40 bg-black/45 px-2.5 py-1.5 backdrop-blur-sm ${className}`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${
          signedIn ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" : "bg-stone-500"
        }`}
        aria-hidden
      />
      <div className="flex flex-col leading-tight">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-100/90">
          <User size={11} className="opacity-70" />
          {signedIn ? user?.username ?? "Warlord" : "Guest"}
        </span>
        <span className="font-mono text-[10px] tracking-wider text-muted-foreground">
          {accountGid}
        </span>
      </div>
      <button
        type="button"
        onClick={() => (signedIn ? signOut() : signIn())}
        disabled={busy || !ready}
        title={signedIn ? "Sign out" : "Sign in with Puter"}
        className="ml-1 flex h-7 w-7 items-center justify-center rounded border border-amber-900/40 text-amber-200/80 transition hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={signedIn ? "Sign out" : "Sign in with Puter"}
      >
        {busy ? (
          <Loader2 size={14} className="animate-spin" />
        ) : signedIn ? (
          <LogOut size={14} />
        ) : (
          <LogIn size={14} />
        )}
      </button>
    </div>
  );
}
