import { Router, type IRouter, type Request, type Response } from "express";

/** Proxies gBux swap requests to the Grudge AI agent backend. */
const router: IRouter = Router();

const GRUDGE_BACKEND = process.env.GRUDGE_BACKEND_URL ?? "https://api.grudge-studio.com";

router.post("/api/gbux-swap", async (req: Request, res: Response) => {
  const { direction, amount, walletAddress, grudgeId } = req.body ?? {};

  if (!direction || amount == null || !walletAddress) {
    res.status(400).json({ error: "Missing: direction, amount, walletAddress" });
    return;
  }
  if (direction !== "buy" && direction !== "sell") {
    res.status(400).json({ error: 'direction must be "buy" or "sell"' });
    return;
  }
  if (typeof amount !== "number" || amount <= 0) {
    res.status(400).json({ error: "amount must be a positive number" });
    return;
  }

  try {
    const upstream = await fetch(`${GRUDGE_BACKEND}/ai/swap`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(req.headers.authorization
          ? { Authorization: String(req.headers.authorization) }
          : {}),
      },
      body: JSON.stringify({ direction, amount, walletAddress, grudgeId }),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      res.status(upstream.status).json({
        success: false,
        error: (data as { error?: string }).error ?? "Swap failed",
        details: data,
      });
      return;
    }

    res.json({
      success: true,
      txId: (data as { txId?: string }).txId,
      amountIn: (data as { amountIn?: number }).amountIn,
      amountOut: (data as { amountOut?: number }).amountOut,
    });
  } catch (err) {
    res.status(502).json({
      success: false,
      error: "AI agent unreachable",
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;