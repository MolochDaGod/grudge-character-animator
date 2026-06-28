import type { Request, Response, NextFunction, RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db, playerSavesTable } from "@workspace/db";
import {
  bearerTokenFromHeader,
  isPuterAuthRequired,
  verifyPuterToken,
  type PuterUserIdentity,
} from "../lib/puterAuth";

/** Attach `req.puterAuth` when a valid Bearer token is present; never rejects. */
export const optionalPuterAuth: RequestHandler = async (req, _res, next) => {
  const token = bearerTokenFromHeader(req.headers.authorization);
  if (token) {
    const identity = await verifyPuterToken(token);
    if (identity) req.puterAuth = identity;
  }
  next();
};

/** Require a valid Puter token when `PUTER_AUTH_REQUIRED` is true (default in production). */
export const requirePuterAuth: RequestHandler = async (req, res, next) => {
  const token = bearerTokenFromHeader(req.headers.authorization);
  if (token) {
    const identity = await verifyPuterToken(token);
    if (identity) {
      req.puterAuth = identity;
      return next();
    }
  }

  if (!isPuterAuthRequired()) return next();

  res.status(401).json({
    error: "Authentication required.",
    detail: "Sign in with Puter and send Authorization: Bearer <token>.",
  });
};

/** Reject when the authenticated account does not own the saveId prefix. */
export function assertSaveOwnership(
  saveId: string,
  auth: PuterUserIdentity,
): boolean {
  const idx = saveId.indexOf(":");
  const prefix = idx === -1 ? saveId : saveId.slice(0, idx);
  return prefix === auth.accountGid;
}

/** True when a player save row ties this grudgeId to the signed-in account. */
export async function ownsGrudgeId(
  accountGid: string,
  targetGrudgeId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: playerSavesTable.id })
    .from(playerSavesTable)
    .where(
      and(
        eq(playerSavesTable.accountGid, accountGid),
        eq(playerSavesTable.grudgeId, targetGrudgeId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export function forbidUnlessOwned(
  check: boolean,
  res: Response,
  next: NextFunction,
): void {
  if (check) {
    next();
    return;
  }
  res.status(403).json({ error: "Forbidden — resource belongs to another account." });
}