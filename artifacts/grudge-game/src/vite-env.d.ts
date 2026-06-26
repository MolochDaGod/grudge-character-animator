/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Absolute origin (or origin+path) that serves the 3D world's `/assets/*` and
  // `/anims/*` files. Leave unset to use root-relative paths (same-origin /
  // dev proxy via character-viewer). Set when deploying grudge-game standalone.
  readonly VITE_ASSET_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
