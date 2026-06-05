// Schema-only lib: the Cloudflare Worker constructs the drizzle client from its
// own D1 binding (`drizzle(env.DB, { schema })`) so this package stays free of
// the workers runtime types and remains a portable, typecheckable schema source.
export * from "./schema";
export * as schema from "./schema";
