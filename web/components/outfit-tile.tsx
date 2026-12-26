import Link from "next/link";
import type { scoreOutfit } from "@lib/outfit-match.mjs";
import { scoreTone } from "@/lib/labels";
import type { Item } from "@/lib/types";
import { OutfitCollage } from "./outfit-collage";

/** Outfit-Karte: Collage, Punktzahl oben rechts, Name und eine Zeile Zusatzinfo */
export function OutfitTile({
  href,
  parts,
  score,
  name,
  meta,
  rating,
  badge,
  metaClass = "",
  className = "",
}: {
  href: string;
  parts: Item[];
  score: ReturnType<typeof scoreOutfit>;
  name: string;
  meta: string;
  rating?: number;
  /** Etikett oben links, z.B. „Neu“ für gewürfelte Vorschläge */
  badge?: string;
  /** Zusätzliche Klassen für die Info-Zeile, z.B. Akzentfarbe bei gewürfelten Vorschlägen */
  metaClass?: string;
  className?: string;
}) {
  return (
    <Link href={href} className={`card-lift block overflow-hidden rounded-xl border border-line bg-surface ${className}`}>
      <div className="relative">
        <OutfitCollage items={parts} />
        {badge && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-ink shadow-sm">{badge}</span>
        )}
        {score && (
          <span
            title={`${score.verdict}${score.problems.length ? `: ${score.problems.join(", ")}` : ""}`}
            className={`absolute right-1.5 top-1.5 rounded-full px-2 py-0.5 text-xs font-semibold shadow-sm ${scoreTone(score.score)}`}
          >
            {score.score}
          </span>
        )}
      </div>
      <div className="p-2.5">
        <div className="truncate text-sm font-medium">{name}</div>
        <div className="mt-0.5 flex justify-between text-xs text-muted">
          <span className={`truncate ${metaClass}`}>{meta}</span>
          {rating && <span className="shrink-0">{"★".repeat(rating)}</span>}
        </div>
      </div>
    </Link>
  );
}
