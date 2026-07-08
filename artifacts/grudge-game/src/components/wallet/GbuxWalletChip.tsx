import React, { useEffect, useId, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { useGbuxWallet } from "@/hooks/useGbuxWallet";
import { GBUX_ICON_URL } from "@/lib/gbuxWallet";
import "@/styles/gbuxWallet.css";

function truncateAddress(addr: string): string {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

export type GbuxWalletChipVariant = "inline" | "floating";

/** Panel / HUD chip — on-chain gBux balance + Phantom connect. */
export function GbuxWalletChip({
  compact = false,
  variant = "inline",
}: {
  compact?: boolean;
  variant?: GbuxWalletChipVariant;
}) {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { address, balance, connecting, loadingBalance, hasProvider, shortBalance, connect, disconnect } =
    useGbuxWallet();

  const floating = variant === "floating";

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const chipClass =
    "gbux-wallet-chip " +
    (floating ? "gbux-wallet-chip--floating " : "") +
    (address ? "gbux-wallet-chip--connected " : "gbux-wallet-chip--disconnected ");

  if (!address) {
    const connectLabel = connecting ? "Connecting wallet" : "Connect gBux wallet";
    return (
      <button
        type="button"
        className={chipClass}
        onClick={() => void connect()}
        disabled={connecting}
        aria-label={connectLabel}
        title={hasProvider ? "Connect Solana wallet for gBux" : "Install Phantom to hold gBux on-chain"}
      >
        <img src={GBUX_ICON_URL} alt="" width={16} height={16} className="gbux-wallet-icon" />
        <Wallet size={14} aria-hidden="true" />
        <span className="gbux-wallet-label">{connecting ? "Connecting…" : "Connect gBux"}</span>
      </button>
    );
  }

  const walletLabel = `${loadingBalance ? "Loading" : shortBalance} gBux, wallet ${truncateAddress(address)}`;

  return (
    <div ref={rootRef} className="gbux-wallet-root">
      <button
        type="button"
        className={chipClass}
        onClick={() => setMenuOpen((v) => !v)}
        aria-label={walletLabel}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuOpen ? menuId : undefined}
        title="gBux wallet"
      >
        <img src={GBUX_ICON_URL} alt="" width={16} height={16} className="gbux-wallet-icon" />
        <span className="gbux-wallet-balance">{loadingBalance ? "…" : shortBalance}</span>
        {!compact && <span className="gbux-wallet-addr">{truncateAddress(address)}</span>}
      </button>

      {menuOpen && (
        <div id={menuId} className="gbux-wallet-menu" role="menu" aria-label="gBux wallet">
          <div className="gbux-wallet-menu-row">
            <span className="gbux-wallet-menu-label">Balance</span>
            <span className="gbux-wallet-menu-value">
              {loadingBalance ? "…" : `${balance?.toLocaleString() ?? "0"} gBux`}
            </span>
          </div>
          <div className="gbux-wallet-menu-row">
            <span className="gbux-wallet-menu-label">Address</span>
            <span className="gbux-wallet-menu-value gbux-wallet-menu-mono">{truncateAddress(address)}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            className="gbux-wallet-menu-disconnect"
            onClick={() => {
              setMenuOpen(false);
              void disconnect();
            }}
          >
            Disconnect wallet
          </button>
        </div>
      )}
    </div>
  );
}