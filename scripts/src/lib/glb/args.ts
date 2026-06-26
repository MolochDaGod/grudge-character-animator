// Shared CLI arg parsing for the GLB scripts. pnpm forwards a standalone "--"
// separator into argv; parseArgs would treat everything after it as positional,
// so we strip it first. Thin wrapper over node:util parseArgs.
import { parseArgs, type ParseArgsConfig } from "node:util";

export function parseScriptArgs<T extends ParseArgsConfig["options"]>(
  options: T,
): ReturnType<typeof parseArgs<{ options: T; allowPositionals: true }>> {
  const args = process.argv.slice(2).filter((a) => a !== "--");
  return parseArgs({ args, allowPositionals: true, options });
}
