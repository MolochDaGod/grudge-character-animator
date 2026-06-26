import { User, Swords, Palmtree, Cloud, HardDrive, LogIn } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { useAuthStore } from '@/state/authStore';
import { Card, StatCard } from './ui';
import { KitButton } from '@/components/kit';

const TABS: [string, string][] = [
  ['characters', 'Characters'],
  ['crafting', 'Crafting Log'],
  ['island', 'Home Island'],
];

export function AccountPage() {
  const { state, updateState } = useFoundry();
  const signedIn = useAuthStore((s) => s.signedIn);
  const user = useAuthStore((s) => s.user);
  const accountGid = useAuthStore((s) => s.accountGid);
  const busy = useAuthStore((s) => s.busy);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);
  const tab = state.acctTab;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-900/40 bg-black/40">
              <User size={20} className="text-amber-200/80" />
            </div>
            <div>
              <div className="text-[14px] font-bold text-amber-50">
                {signedIn ? user?.username ?? 'Warlord' : 'Guest Warlord'}
              </div>
              <div className="font-mono text-[11px] tracking-wider text-muted-foreground">{accountGid}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
              {signedIn ? (
                <><Cloud size={13} className="text-emerald-400" /><span className="text-emerald-300/90">Cloud synced</span></>
              ) : (
                <><HardDrive size={13} className="text-amber-400/80" /><span className="text-amber-200/80">Saved on this device</span></>
              )}
            </div>
            <KitButton tone={signedIn ? 'yellow' : 'green'} disabled={busy} onClick={() => (signedIn ? signOut() : signIn())}>
              <span className="inline-flex items-center gap-1.5">
                {signedIn ? 'Sign Out' : <><LogIn size={13} /> Sign In</>}
              </span>
            </KitButton>
          </div>
        </div>
        {!signedIn && (
          <p className="mt-3 border-t border-amber-900/20 pt-3 text-[11px] text-muted-foreground">
            Sign in with your Puter account to sync crafting progress across devices. Your GRUDGE ID is tied to your
            account. Until then, progress is saved locally on this device.
          </p>
        )}
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => updateState({ acctTab: id })}
            className={`rounded px-3 py-1 text-[11px] uppercase tracking-wide transition ${
              tab === id ? 'bg-amber-500/15 text-amber-200' : 'text-muted-foreground hover:text-amber-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'characters' && (
        <Card title={<span className="inline-flex items-center gap-2"><Swords size={14} /> Your Characters</span>}>
          {signedIn ? (
            <div className="text-[11px] leading-relaxed text-muted-foreground">
              Linked to <span className="text-amber-200">{user?.username}</span>. Characters authored in the viewer map
              to this account by GRUDGE ID <span className="font-mono text-amber-200">{accountGid}</span>.
            </div>
          ) : (
            <div className="text-[11px] text-muted-foreground">Sign in to link characters to your account.</div>
          )}
        </Card>
      )}

      {tab === 'crafting' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <StatCard value={state.stats.totalCrafts} label="Total Crafts" />
            <StatCard value={state.stats.itemsCrafted} label="Items Crafted" />
            <StatCard value={state.stats.materialsUsed} label="Mats Used" />
          </div>
          <Card title="Full Activity Log">
            <div className="kit-scroll max-h-[300px] space-y-1 overflow-y-auto pr-1">
              {state.log.length === 0 && <div className="text-[11px] text-muted-foreground">No activity yet.</div>}
              {state.log.map((l, i) => (
                <div key={i} className="flex items-center gap-2 border-b border-amber-900/10 py-1 text-[11px]">
                  <span className="font-mono text-[10px] text-muted-foreground">{l.time}</span>
                  <span
                    className={
                      l.type === 'craft'
                        ? 'text-emerald-300/90'
                        : l.type === 'fail'
                        ? 'text-red-400/90'
                        : 'text-amber-100/80'
                    }
                  >
                    {l.msg}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'island' && (
        <Card title={<span className="inline-flex items-center gap-2"><Palmtree size={14} /> Home Island</span>}>
          <div className="text-[11px] text-muted-foreground">
            {signedIn
              ? 'Your home island will sync to your Puter account once the world slice ships.'
              : 'Sign in to reserve a cloud-synced home island.'}
          </div>
        </Card>
      )}
    </div>
  );
}
