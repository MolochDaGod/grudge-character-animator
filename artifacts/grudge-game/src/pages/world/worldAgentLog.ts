// ── Agent-visible gameplay log ────────────────────────────────────────────────
//
// Ring buffer of recent /world events the AI assistant reads each chat turn.
// Intentionally lightweight — not React state. Game systems push lines; the
// snapshot is serialized into WorldAiContext.recentLogs.

export interface AgentLogEntry {
  ts: number;
  tag: string;
  message: string;
}

const MAX_ENTRIES = 48;
const entries: AgentLogEntry[] = [];

export function pushAgentLog(tag: string, message: string): void {
  entries.push({ ts: Date.now(), tag, message });
  if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
}

export function getAgentLogSnapshot(limit = 16): AgentLogEntry[] {
  return entries.slice(-limit);
}

export function clearAgentLog(): void {
  entries.length = 0;
}