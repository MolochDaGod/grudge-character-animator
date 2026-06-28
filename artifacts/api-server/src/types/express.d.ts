import type { PuterUserIdentity } from "../lib/puterAuth";

declare global {
  namespace Express {
    interface Request {
      puterAuth?: PuterUserIdentity;
    }
  }
}

export {};