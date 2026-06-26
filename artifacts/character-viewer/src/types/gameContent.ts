/**
 * Game content types + schema for the viewer.
 *
 * The single source of truth lives in the shared `@workspace/game-content` lib so
 * the admin editors, the api-server write path, the production-readiness validator,
 * and this viewer all validate against the same contract. This module simply
 * re-exports it to keep the existing `../types/gameContent` import paths stable.
 */
export * from "@workspace/game-content";
