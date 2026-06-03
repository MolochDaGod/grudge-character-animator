import { useEffect, useState } from "react";
import { gameContentSchema, type GameContent } from "../types/gameContent";

const CONTENT_URL = `${import.meta.env.BASE_URL}content/gameContent.json`;

interface GameContentState {
  content: GameContent | null;
  loading: boolean;
  error: string | null;
}

let cache: GameContent | null = null;

/**
 * Fetches the authored game content (`public/content/gameContent.json`) once and
 * caches it for the session. Used by the viewer to apply authored weapons/skills.
 */
export function useGameContent(): GameContentState {
  const [content, setContent] = useState<GameContent | null>(cache);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    setLoading(true);
    fetch(CONTENT_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw: unknown) => {
        if (cancelled) return;
        const parsed = gameContentSchema.safeParse(raw);
        if (!parsed.success) {
          throw new Error(
            `Invalid game content: ${parsed.error.issues[0]?.message ?? "schema mismatch"}`,
          );
        }
        const data = parsed.data as GameContent;
        cache = data;
        setContent(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { content, loading, error };
}
