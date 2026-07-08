import {
  GBUX_MINT_ADDRESS,
  DEFAULT_SOLANA_RPC,
  GBUX_WALLET_STORAGE_KEY,
  GBUX_CROSSMINT_STORAGE_KEY,
  GBUX_SWAP_PATH,
  type GbuxSwapRequest,
  type GbuxSwapResult,
} from "@workspace/game-content";

export {
  GBUX_MINT_ADDRESS,
  DEFAULT_SOLANA_RPC,
  GBUX_ICON_URL,
} from "@workspace/game-content";

const BALANCE_CACHE_TTL = 30_000;

let cachedBalance: number | null = null;
let lastBalanceFetch = 0;
let walletAddress: string | null = null;

/** Phantom / Solflare inject `window.solana`. */
export interface SolanaProvider {
  isPhantom?: boolean;
  publicKey?: { toBase58(): string };
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toBase58(): string } }>;
  disconnect(): Promise<void>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    __grudge_solana_wallet?: string;
  }
}

export function getSolanaProvider(): SolanaProvider | null {
  if (typeof window === "undefined") return null;
  return window.solana ?? null;
}

export function getWalletAddress(): string | null {
  if (walletAddress) return walletAddress;
  if (typeof window === "undefined") return null;

  if (window.__grudge_solana_wallet) {
    walletAddress = window.__grudge_solana_wallet;
    return walletAddress;
  }

  const crossmint = localStorage.getItem(GBUX_CROSSMINT_STORAGE_KEY);
  if (crossmint) {
    walletAddress = crossmint;
    return walletAddress;
  }

  const linked = localStorage.getItem(GBUX_WALLET_STORAGE_KEY);
  if (linked) {
    walletAddress = linked;
    return walletAddress;
  }

  const provider = getSolanaProvider();
  if (provider?.publicKey) {
    walletAddress = provider.publicKey.toBase58();
    return walletAddress;
  }

  return null;
}

export function setWalletAddress(address: string): void {
  walletAddress = address;
  if (typeof window !== "undefined") {
    window.__grudge_solana_wallet = address;
    localStorage.setItem(GBUX_WALLET_STORAGE_KEY, address);
  }
  cachedBalance = null;
}

export function clearWalletAddress(): void {
  walletAddress = null;
  cachedBalance = null;
  if (typeof window !== "undefined") {
    delete window.__grudge_solana_wallet;
    localStorage.removeItem(GBUX_WALLET_STORAGE_KEY);
  }
}

/** Connect Phantom (or compatible) wallet; persists address for balance reads. */
export async function connectSolanaWallet(): Promise<string> {
  const provider = getSolanaProvider();
  if (!provider?.connect) {
    throw new Error("No Solana wallet found. Install Phantom or Solflare.");
  }
  const resp = await provider.connect();
  const addr = resp.publicKey.toBase58();
  setWalletAddress(addr);
  return addr;
}

export async function disconnectSolanaWallet(): Promise<void> {
  const provider = getSolanaProvider();
  if (provider?.disconnect) {
    try {
      await provider.disconnect();
    } catch {
      /* ignore */
    }
  }
  clearWalletAddress();
}

export async function fetchGbuxBalance(forceRefresh = false): Promise<number> {
  const now = Date.now();
  if (!forceRefresh && cachedBalance !== null && now - lastBalanceFetch < BALANCE_CACHE_TTL) {
    return cachedBalance;
  }

  const wallet = getWalletAddress();
  if (!wallet) {
    cachedBalance = 0;
    return 0;
  }

  try {
    const resp = await fetch(DEFAULT_SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccountsByOwner",
        params: [wallet, { mint: GBUX_MINT_ADDRESS }, { encoding: "jsonParsed" }],
      }),
    });

    const data = await resp.json();
    const accounts: Array<{ account?: { data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number } } } } } }> =
      data?.result?.value ?? [];

    let total = 0;
    for (const acc of accounts) {
      const ui = acc?.account?.data?.parsed?.info?.tokenAmount?.uiAmount;
      if (typeof ui === "number") total += ui;
    }

    cachedBalance = total;
    lastBalanceFetch = now;
    return total;
  } catch (err) {
    console.warn("[gBux] balance fetch failed:", err);
    return cachedBalance ?? 0;
  }
}

export function formatGbux(amount: number): string {
  if (amount === 0) return "0";
  if (amount < 0.01) return "<0.01";
  return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatGbuxShort(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)}K`;
  return amount.toFixed(amount < 10 ? 2 : 0);
}

function swapEndpoint(): string {
  const base = import.meta.env.VITE_API_BASE?.replace(/\/$/, "") ?? "";
  return `${base}${GBUX_SWAP_PATH}`;
}

export async function requestGbuxSwap(req: GbuxSwapRequest): Promise<GbuxSwapResult> {
  try {
    const resp = await fetch(swapEndpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { success: false, error: data.error || `HTTP ${resp.status}` };
    }
    cachedBalance = null;
    return {
      success: true,
      txId: data.txId,
      amountIn: data.amountIn,
      amountOut: data.amountOut,
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Swap failed" };
  }
}