"use client";

import { useRef, useState, useTransition } from "react";
import { moreSuggestions } from "@/app/actions";
import type { Pick } from "@/lib/suggestions";
import { OutfitTile } from "./outfit-tile";
import { OutfitPicks, PICK_ORDER, PICKS_GRID } from "./page-heads";
import { RerollButton } from "./reroll-button";

// Ab hier passt ein ganzer Schwung in eine Zeile (Tailwind `md`, wie PICKS_GRID)
const isWide = () => matchMedia("(min-width: 48rem)").matches;
const savedIds = (picks: Pick[]) => picks.flatMap((p) => p.savedId ?? []);
const newOutfits = (picks: Pick[]) => picks.filter((p) => !p.savedId).map((p) => p.parts.map((i) => i.id));

/**
 * „Vorschläge für heute“. Eingeklappt (open = 0) eine Zeile, sonst so viele Schwünge zu 2 neuen und 2 gespeicherten Outfits.
 * Jedes gespeicherte kommt nur einmal, danach gibt es nur noch neue (lib/suggestions.ts).
 */
export function OutfitSuggestions({ initial }: { initial: Pick[] }) {
  const [batches, setBatches] = useState([{ id: 0, picks: initial }]);
  const [open, setOpen] = useState(0);
  // Gespeicherte aus schon weggewürfelten Vorschlägen
  const [seen, setSeen] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const [rolling, setRolling] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const nextId = batches[batches.length - 1].id + 1;

  function more() {
    // Am PC ist der erste Schwung auch eingeklappt ganz zu sehen
    const next = Math.max(open, isWide() ? 1 : 0) + 1;
    if (next <= batches.length) return setOpen(next);
    setRolling(false);
    startTransition(async () => {
      const shown = batches.flatMap((b) => b.picks);
      const picks = await moreSuggestions([...seen, ...savedIds(shown)], newOutfits(shown));
      startTransition(() => {
        if (picks.length) setBatches([...batches, { id: nextId, picks }]);
        setOpen(next);
      });
    });
  }

  function less() {
    setOpen(0);
    // Beim Einklappen langer Listen den Kasten im Blick behalten
    if (box.current && box.current.getBoundingClientRect().top < 0) box.current.scrollIntoView({ block: "start" });
  }

  function reroll() {
    setRolling(true);
    startTransition(async () => {
      const visible = batches.slice(0, Math.max(1, open)).flatMap((b) => (open || isWide() ? b.picks : b.picks.slice(0, 2)));
      const nowSeen = [...seen, ...savedIds(visible)];
      const picks = await moreSuggestions(nowSeen, newOutfits(visible));
      startTransition(() => {
        setSeen(nowSeen);
        if (picks.length) setBatches([{ id: nextId, picks }]);
        setOpen(Math.min(open, 1));
      });
    });
  }

  return (
    <div ref={box} className="scroll-mt-20">
      <OutfitPicks
        action={<RerollButton pending={pending && rolling} onClick={reroll} />}
        more={<MorePicks pending={pending && !rolling} onMore={more} onLess={open ? less : undefined} />}
      >
        {batches.slice(0, Math.max(1, open)).map(({ id, picks }) => (
          <div key={id} className={PICKS_GRID}>
            {picks.map((p, i) => {
              // Neue Schwünge blenden ganz ein, vom ersten am Handy nur die zwei ausgeklappten Karten
              const rise = id > 0 ? "animate-rise" : i > 1 && open ? "max-md:animate-rise" : "";
              const className = `${PICK_ORDER[i]} ${rise} ${i > 1 && !open ? "max-md:hidden" : ""}`;
              return p.savedId ? (
                <OutfitTile
                  key={p.savedId}
                  href={`/outfits/${p.savedId}`}
                  parts={p.parts}
                  score={p.score}
                  name={p.name}
                  meta="Aus deinen Outfits"
                  rating={p.rating}
                  className={className}
                />
              ) : (
                <OutfitTile
                  key={`neu-${i}`}
                  href={`/outfits/builder?items=${p.parts.map((x) => x.id).join(",")}`}
                  parts={p.parts}
                  score={p.score}
                  name={p.name}
                  meta="Neu gewürfelt · im Builder speichern"
                  metaClass="font-medium text-accent"
                  badge="Neu"
                  className={className}
                />
              );
            })}
          </div>
        ))}
      </OutfitPicks>
    </div>
  );
}

const Chevron = ({ up = false }: { up?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={`size-4 ${up ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/** Fußzeile des Kastens: weitere Vorschläge ausklappen, wieder einklappen (auch in der Ladeansicht, page-skeleton.tsx) */
export function MorePicks({ pending = false, onMore, onLess }: { pending?: boolean; onMore?: () => void; onLess?: () => void }) {
  const button = "flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-medium transition-colors";
  return (
    <div className="-mb-1.5 mt-1.5 flex gap-2">
      <button type="button" onClick={onMore} disabled={pending} aria-busy={pending} className={`${button} text-accent hover:bg-accent/10 disabled:opacity-60`}>
        {pending ? "Würfelt …" : "Mehr Vorschläge"} <Chevron />
      </button>
      {onLess && (
        <button type="button" onClick={onLess} className={`${button} text-muted hover:bg-accent/10`}>
          Einklappen <Chevron up />
        </button>
      )}
    </div>
  );
}
