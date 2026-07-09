import { GbuxWalletChip } from "@/components/wallet/GbuxWalletChip";
import { useRadialMenuStore } from "@/state/radialMenuStore";
import "@/styles/gbuxWallet.css";

/**
 * Fixed top-right gBux wallet — mounted once in App so every route
 * (codex, world, panel, foundry, HUD, etc.) offers connect + balance.
 */
export function GlobalGbuxWallet() {
  const radialOpen = useRadialMenuStore((s) => s.isOpen);

  return (
    <div
      className={`global-gbux-wallet ${radialOpen ? "global-gbux-wallet--hidden" : ""}`}
      data-testid="global-gbux-wallet"
      aria-hidden={radialOpen}
    >
      <GbuxWalletChip compact variant="floating" />
    </div>
  );
}