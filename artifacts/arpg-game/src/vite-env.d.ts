/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASSET_BASE?: string;
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Injected by vite.config.ts `define`, keyed off the Vite `command`:
//   serve  → "" (root-relative; served same-origin by character-viewer)
//   build  → the grudge-assets R2 bucket (https://assets.grudge-studio.com)
declare const __GRUDGE_ASSET_BASE_DEFAULT__: string;
