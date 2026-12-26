"use client";

import { startTransition, useEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import { PageSkeleton } from "./page-skeleton";

/** before: was vor dem Wechsel zu sehen ist (die Karte, die zum großen Foto wird) */
export type DemoView = { path: string; label: string; content: ReactNode; before?: ReactNode };
type Phase = "vorher" | "laden" | "inhalt";

const DELAYS = [
  { ms: 300, label: "0,3 s" },
  { ms: 1500, label: "1,5 s" },
  { ms: 4000, label: "4 s" },
];

/** Spielt die Ladeansicht jeder Seite mit gestellter Wartezeit ab (app/demo/ladeansichten) */
export function LoadingDemo({ views }: { views: DemoView[] }) {
  const [delay, setDelay] = useState(1500);
  // run zählt hoch, damit auch dieselbe Seite noch einmal wie ein Seitenwechsel abläuft
  const [state, setState] = useState<{ index: number; phase: Phase; run: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => timers.current.forEach(clearTimeout);
  useEffect(() => stop, []);

  function play(index: number) {
    stop();
    const run = (state?.run ?? 0) + 1;
    const show = (phase: Phase, r = run) => startTransition(() => setState({ index, phase, run: r }));
    const lead = views[index].before ? 1000 : 0;
    if (lead) show("vorher");
    const load = () => show("laden", lead ? run + 1 : run);
    if (lead) timers.current = [setTimeout(load, lead)];
    else {
      load();
      timers.current = [];
    }
    timers.current.push(setTimeout(() => show("inhalt", lead ? run + 1 : run), lead + delay));
  }

  const view = state && views[state.index];
  return (
    <div>
      <div className="mb-6 rounded-xl border border-line bg-surface p-3">
        <h1 className="font-semibold">Ladeansichten</h1>
        <p className="mt-1 text-sm text-muted">Seite antippen: erst der Platzhalter, nach der Wartezeit der echte Inhalt. Nochmal antippen wiederholt.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {views.map((v, i) => (
            <button key={v.path} type="button" onClick={() => play(i)} className={`chip ${state?.index === i ? "chip-active" : ""}`}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
          Wartezeit
          {DELAYS.map((d) => (
            <button key={d.ms} type="button" aria-pressed={delay === d.ms} onClick={() => setDelay(d.ms)} className={`chip ${delay === d.ms ? "chip-active" : ""}`}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      {view && (
        // Wie PageTransition beim echten Seitenwechsel
        <ViewTransition key={state.run} enter="page" exit="page" default="none">
          <div>
            {state.phase === "vorher" && <div className="w-44">{view.before}</div>}
            {state.phase === "laden" && <PageSkeleton path={view.path} />}
            {state.phase === "inhalt" && view.content}
          </div>
        </ViewTransition>
      )}
    </div>
  );
}
