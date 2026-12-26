"use client";

import { RefreshCw } from "./icons";

/** Neu würfeln (components/outfit-suggestions.tsx) */
export function RerollButton({ label = "Neue Vorschläge", pending, onClick }: { label?: string; pending?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      title={label}
      aria-label={label}
      className="-m-2.5 rounded-full p-3 text-accent transition hover:bg-accent/15 disabled:opacity-60"
    >
      <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} />
    </button>
  );
}
