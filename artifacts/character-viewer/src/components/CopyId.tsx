import { useState } from "react";

/** An id people can read and copy: "UUID 1f2e… Copy". The whole id is shown, cut only when there is no room. */
export function CopyId({ label, id }: { label: string; id: string }) {
  const [said, setSaid] = useState("");
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
      <span className="shrink-0">{label}</span>
      <code className="font-mono truncate select-all text-slate-200" title={id}>{id}</code>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        className="shrink-0 px-1.5 py-0.5 rounded border border-white/20 text-slate-200 hover:bg-white/10"
        onClick={() => {
          const say = (words: string) => {
            setSaid(words);
            window.setTimeout(() => setSaid(""), 2000);
          };
          // Some browsers only allow copying on a secure page. The id itself can still be selected.
          if (!navigator.clipboard) return say("Select it to copy");
          navigator.clipboard.writeText(id).then(() => say("Copied"), () => say("Select it to copy"));
        }}
      >
        {said || "Copy"}
      </button>
      <span className="sr-only" role="status">{said}</span>
    </span>
  );
}
