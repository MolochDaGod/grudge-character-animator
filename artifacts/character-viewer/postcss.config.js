/**
 * Empty PostCSS config — stop Vite from walking up to GrudgeBuilder's
 * postcss.config (tailwind v4 as PostCSS plugin) which breaks this app.
 * Tailwind is applied via `@tailwindcss/vite` in vite.config.ts only.
 */
export default {
  plugins: [],
};
