// GBUX (gBux) — Solana SPL token constants shared across GRUDGE clients.

/** Mainnet SPL mint (6 decimals) — same as grudge-builder treasury service. */
export const GBUX_MINT_ADDRESS = "55TpSoMNxbfsNJ9U1dQoo9H3dRtDmjBZVMcKqvU2nray";

export const GBUX_DECIMALS = 6;

/** Default public Solana RPC for read-only balance queries. */
export const DEFAULT_SOLANA_RPC = "https://api.mainnet-beta.solana.com";

/** CDN icon used in HUD / panel chrome. */
export const GBUX_ICON_URL =
  "https://molochdagod.github.io/ObjectStore/images/icons/gbux.png";

export const GBUX_WALLET_STORAGE_KEY = "grudge_solana_wallet";

export const GBUX_CROSSMINT_STORAGE_KEY = "grudge_crossmint_wallet";

/** Swap proxy — grudge-game posts here; forwards to api.grudge-studio.com/ai/swap. */
export const GBUX_SWAP_PATH = "/api/gbux-swap";

export interface GbuxSwapRequest {
  direction: "buy" | "sell";
  amount: number;
  walletAddress: string;
  grudgeId?: string;
}

export interface GbuxSwapResult {
  success: boolean;
  txId?: string;
  amountIn?: number;
  amountOut?: number;
  error?: string;
}