import { defineConfig } from "drizzle-kit";
import path from "path";

// Cloudflare D1 is SQLite. `drizzle-kit generate` emits migration SQL straight
// from the schema with no DB connection, so this config needs no credentials —
// the user applies the generated migration with `wrangler d1 migrations apply`.
export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  out: path.join(__dirname, "./migrations"),
  dialect: "sqlite",
});
