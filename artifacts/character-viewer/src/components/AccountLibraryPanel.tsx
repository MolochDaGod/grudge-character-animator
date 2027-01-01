/**
 * Grudge ID Account Library — multi-era heroes, shared bag, cNFT, local studio projects.
 * Data SSOT: Railway Engine account DB (same as Warlords / Multiverse craft).
 */
import { useMemo, useState } from "react";
import {
  ERA_META,
  ERA_SLOT_COUNT,
  GAME_ERAS,
  type GameEra,
} from "../lib/gameEras";
import type {
  EngineAccount,
  EngineCharacter,
  EngineNft,
} from "../lib/engineAccount";
import { createFoundryUrl } from "../lib/foundryLanding";
import { CopyId } from "./CopyId";
import { heroLine, heroMadeIn } from "../lib/accountHeroes";
import {
  buildForceLoginUrl,
  getDisplayName,
  getGrudgeId,
  logout,
  isGuestSession,
} from "../lib/fleetAuth";
import { preferredLoginReturnUrl } from "../lib/foundryLanding";

export type LibraryTab = "heroes" | "inventory" | "resources" | "cnft" | "projects";

type Props = {
  open: boolean;
  onClose: () => void;
  era: GameEra;
  onSwitchEra: (e: GameEra) => void;
  signedIn: boolean;
  account: EngineAccount | null;
  charactersByEra: Partial<Record<GameEra, EngineCharacter[]>>;
  inventory: unknown[];
  resources: Record<string, unknown>;
  nfts: EngineNft[];
  wallet?: Record<string, unknown> | null;
  engineOk: boolean | null;
  spawn?: { userId: string; username: string } | null;
  rosterError?: string | null;
  onSelectHero?: (era: GameEra, characterId: string) => void;
  onCreateInEra?: (era: GameEra, slot: number) => void;
};

function itemLabel(it: unknown): string {
  if (!it || typeof it !== "object") return String(it ?? "item");
  const o = it as Record<string, unknown>;
  const name = o.name || o.itemId || o.id || o.resourceId;
  const qty = o.qty ?? o.quantity ?? o.amount;
  const era = o.era || o.gameEra;
  const base = String(name || "item");
  const q = qty != null ? ` ×${qty}` : "";
  const e = era ? ` · ${era}` : "";
  return `${base}${q}${e}`;
}

/** Local studio project keys (Foundry / viewer exports) — not a second DB. */
function listLocalStudioProjects(): { key: string; label: string }[] {
  if (typeof window === "undefined") return [];
  const out: { key: string; label: string }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        /^cv:|^forge:|character.?project|gfscene|grudge.?project/i.test(k) ||
        k.includes("CharacterProject") ||
        k.startsWith("grudge_offline")
      ) {
        out.push({ key: k, label: k.length > 48 ? k.slice(0, 45) + "…" : k });
      }
    }
  } catch {
    /* private mode */
  }
  return out.slice(0, 40);
}

export function AccountLibraryPanel(props: Props) {
  const {
    open,
    onClose,
    era,
    onSwitchEra,
    signedIn,
    account,
    charactersByEra,
    inventory,
    resources,
    nfts,
    wallet,
    engineOk,
    spawn,
    rosterError,
    onSelectHero,
    onCreateInEra,
  } = props;

  const [tab, setTab] = useState<LibraryTab>("heroes");
  const projects = useMemo(() => listLocalStudioProjects(), [open]);

  if (!open) return null;

  const grudgeId = account?.grudgeId || getGrudgeId() || "—";
  const display = account?.displayName || getDisplayName() || "Guest";
  const resEntries = Object.entries(resources || {}).filter(
    ([, v]) => v != null && v !== "" && typeof v !== "object",
  );

  const tabs: { id: LibraryTab; label: string }[] = [
    { id: "heroes", label: "Heroes" },
    { id: "inventory", label: "Inventory" },
    { id: "resources", label: "Resources" },
    { id: "cnft", label: "cNFT" },
    { id: "projects", label: "Projects" },
  ];

  return (
    <div
      className="fixed inset-y-0 left-0 right-11 z-[80] flex items-stretch justify-end bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-label="Account library"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md h-full bg-[#0c0e14]/95 border-l border-amber-800/40 shadow-2xl flex flex-col text-slate-100">
        <header className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-sm tracking-[0.2em] uppercase text-amber-100">
              Grudge ID · Account
            </div>
            <div className="text-sm font-medium truncate mt-0.5">{display}</div>
            <div className="mt-1 flex flex-col gap-0.5 text-[11px] text-slate-400">
              {grudgeId !== "—" && <CopyId label="Grudge ID" id={grudgeId} />}
              {account?.id && <CopyId label="Account UUID" id={account.id} />}
              {signedIn &&
                (spawn?.userId ? (
                  <CopyId label={`Spawn ID (${spawn.username})`} id={spawn.userId} />
                ) : (
                  <span>
                    Spawn ID:{" "}
                    <a className="underline text-sky-300" href="https://id.grudge-studio.com/account" target="_blank" rel="noopener noreferrer">
                      connect it
                    </a>
                  </span>
                ))}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {engineOk === false ? "The account server isn't answering" : ""}
              {wallet && typeof wallet === "object" && "address" in wallet
                ? `Wallet ${(wallet as { address?: string }).address?.slice?.(0, 8) || "…"}`
                : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2 py-1 rounded border border-white/15 hover:bg-white/5"
          >
            Close
          </button>
        </header>

        {!signedIn ? (
          <div className="p-4 flex flex-col gap-3">
            <p className="text-sm text-slate-300">
              Sign in with Grudge ID to load era heroes, shared bag, cNFT mints, and
              account resources from the Engine database.
            </p>
            <button
              type="button"
              onClick={() => {
                if (isGuestSession()) logout();
                window.location.assign(buildForceLoginUrl(preferredLoginReturnUrl(era)));
              }}
              className="inline-flex justify-center px-4 py-2 rounded border border-amber-600/50 bg-amber-900/40 font-display text-sm uppercase tracking-wider text-amber-50"
            >
              Sign in · id.grudge-studio.com
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              Guest sessions cannot load your account bag. Use Account login for Discord /
              Puter / wallet.
            </p>
          </div>
        ) : (
          <>
            <nav className="flex flex-wrap gap-1 px-3 py-2 border-b border-white/10">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-2.5 py-1 rounded text-[10px] font-display uppercase tracking-wider border ${
                    tab === t.id
                      ? "border-amber-400/50 bg-amber-500/15 text-amber-50"
                      : "border-white/10 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {tab === "heroes" && (
                <div className="space-y-4">
                  <p className="text-[12px] text-slate-300">
                    {rosterError ||
                      "Every hero on your account, by era. The UUID is the hero's own ID in every Grudge game."}
                  </p>
                  {GAME_ERAS.map((e) => {
                    const list = charactersByEra[e] || [];
                    const meta = ERA_META[e];
                    const on = e === era;
                    return (
                      <section
                        key={e}
                        className={`rounded-lg border p-2.5 ${
                          on
                            ? "border-amber-500/40 bg-amber-500/5"
                            : "border-white/10 bg-black/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <button
                            type="button"
                            onClick={() => onSwitchEra(e)}
                            className="font-display text-xs uppercase tracking-wider text-left hover:text-amber-100"
                          >
                            {meta.shortLabel}
                            <span className="text-slate-500 font-normal normal-case ml-1">
                              {list.length}/{ERA_SLOT_COUNT}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={list.length >= ERA_SLOT_COUNT}
                            onClick={() =>
                              onCreateInEra
                                ? onCreateInEra(e, list.length)
                                : window.location.assign(
                                    createFoundryUrl({ era: e, slot: list.length }),
                                  )
                            }
                            className="text-[10px] px-2 py-0.5 rounded border border-white/15 disabled:opacity-40"
                          >
                            + Create
                          </button>
                        </div>
                        {list.length === 0 ? (
                          <p className="text-[11px] text-slate-500">No heroes in this era</p>
                        ) : (
                          <ul className="space-y-1">
                            {list.map((c) => (
                              <li key={c.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSwitchEra(e);
                                    onSelectHero?.(e, c.id);
                                  }}
                                  className="w-full text-left text-[12px] px-2 py-1.5 rounded bg-black/40 hover:bg-white/5 border border-transparent hover:border-white/10"
                                >
                                  <span className="font-medium">{c.name || "Hero"}</span>
                                  <span className="text-slate-400 ml-1 capitalize">
                                    {heroLine(c)} · L{c.level ?? 0}
                                  </span>
                                  {heroMadeIn(c) === "Grudge Lords" && (
                                    <span className="text-slate-400 ml-1">· Grudge Lords</span>
                                  )}
                                  {c.activeForEra && <span className="text-emerald-300 ml-1">· playing</span>}
                                </button>
                                <div className="px-2 pt-1 pb-1.5 flex flex-col gap-0.5 text-[11px] text-slate-400">
                                  {c.grudgeCode && <CopyId label="Code" id={c.grudgeCode} />}
                                  <CopyId label="UUID" id={c.id} />
                                  {c.gear?.map((g, i) => (
                                    <span key={`${g.slot}${i}`} className="truncate" title={g.uuid || undefined}>
                                      <span className="capitalize">{g.slot}</span>: <span className="capitalize">{g.name}</span>
                                      {g.tier ? ` T${g.tier}` : ""}
                                      {g.uuid ? <span className="font-mono text-[10px]"> {g.uuid}</span> : ""}
                                    </span>
                                  ))}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}

              {tab === "inventory" && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Account bag (shared across eras) ·{" "}
                    <code className="text-slate-500">/api/account/inventory</code>
                  </p>
                  {inventory.length === 0 ? (
                    <p className="text-sm text-slate-500">Bag empty</p>
                  ) : (
                    <ul className="space-y-1 max-h-[60vh] overflow-y-auto">
                      {inventory.map((it, i) => (
                        <li
                          key={i}
                          className="text-[12px] px-2 py-1.5 rounded bg-black/40 border border-white/5"
                        >
                          {itemLabel(it)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === "resources" && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Mats / harvest pool ·{" "}
                    <code className="text-slate-500">/api/account/resources</code>
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded bg-black/40 border border-white/5 p-2">
                      GBUX {account?.gbuxBalance ?? "—"}
                    </div>
                    <div className="rounded bg-black/40 border border-white/5 p-2">
                      Gold {account?.gold ?? "—"}
                    </div>
                    {resEntries.length === 0 ? (
                      <p className="col-span-2 text-slate-500 text-sm">No resource rows</p>
                    ) : (
                      resEntries.map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded bg-black/40 border border-white/5 p-2 flex justify-between gap-2"
                        >
                          <span className="text-slate-400 truncate">{k}</span>
                          <span className="font-mono">{String(v)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "cnft" && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Character / island cNFT mints · Railway{" "}
                    <code className="text-slate-500">/api/nfts</code> + hero cnft fields
                  </p>
                  {nfts.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No cNFTs on this account yet. Mint runs after Foundry create when
                      Crossmint is wired.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {nfts.map((n, i) => (
                        <li
                          key={String(n.id || n.cnftId || i)}
                          className="rounded border border-white/10 bg-black/40 p-2 text-[12px]"
                        >
                          <div className="font-medium">
                            {n.name || n.kind || "cNFT"}{" "}
                            {n.era ? (
                              <span className="text-slate-500">· {n.era}</span>
                            ) : null}
                          </div>
                          {n.cnftId && (
                            <div className="font-mono text-[10px] text-slate-500 truncate">
                              id {n.cnftId}
                            </div>
                          )}
                          {n.cnftAddress && (
                            <div className="font-mono text-[10px] text-slate-500 truncate">
                              {n.cnftAddress}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === "projects" && (
                <div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Local studio / Forge-related keys on this browser (not Railway). Forge
                    cloud scenes stay on forge.grudge-studio.com — open Forge to edit
                    world projects.
                  </p>
                  <a
                    href="https://forge.grudge-studio.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mb-3 text-[11px] text-sky-300/90 underline"
                  >
                    Open Grudge Forge ↗
                  </a>
                  {projects.length === 0 ? (
                    <p className="text-sm text-slate-500">No local project keys found</p>
                  ) : (
                    <ul className="space-y-1">
                      {projects.map((p) => (
                        <li
                          key={p.key}
                          className="text-[11px] font-mono px-2 py-1 rounded bg-black/40 border border-white/5 truncate"
                          title={p.key}
                        >
                          {p.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <footer className="px-3 py-2 border-t border-white/10 text-[10px] text-slate-500">
              Your heroes and bag are kept on your Grudge ID, so every Grudge game sees the same ones.
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
