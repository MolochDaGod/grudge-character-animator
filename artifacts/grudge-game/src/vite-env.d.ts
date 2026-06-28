/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Absolute origin (or origin+path) that serves the 3D world's `/assets/*` and
  // `/anims/*` files. Leave unset to use root-relative paths (same-origin /
  // dev proxy via character-viewer). Set when deploying grudge-game standalone.
  readonly VITE_ASSET_BASE?: string;
  // Bare Railway (or other) api-server origin — do NOT append `/api`.
  readonly VITE_API_BASE?: string;
  // In-world AI chat brain (cloudflare/grudge-worker bare origin).
  readonly VITE_AI_BASE?: string;
  // Alternate AI worker hook (lib/aiWorker.ts).
  readonly VITE_AI_WORKER_BASE?: string;
  // ObjectStore CDN for KV-cached canonical feeds.
  readonly VITE_OBJECTSTORE_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}