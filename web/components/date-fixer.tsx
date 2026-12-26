"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { savePurchaseDates } from "@/app/actions";
import { euro } from "@/lib/labels";
import { Photo } from "./photo";

export type DateFixItem = { id: string; name: string; price?: number; photo: string | null; date: string };

/**
 * Kaufdaten direkt in der Statistik nachtragen: Datum eintragen, alles zusammen speichern. Fertige Teile verschwinden
 * danach aus der Liste, weil die Seite neu geladen wird.
 */
export function DateFixer({ groups, today }: { groups: { title: string; hint: string; items: DateFixItem[] }[]; today: string }) {
  const [dates, setDates] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = groups
    .flatMap((g) => g.items)
    .filter((i) => dates[i.id] !== undefined && dates[i.id] !== i.date)
    .map((i) => ({ id: i.id, date: dates[i.id] }));

  function save() {
    startTransition(async () => {
      const result = await savePurchaseDates(changed);
      setError(result?.errors?.join(" ") ?? null);
      if (!result?.errors) setDates({});
    });
  }

  return (
    <div>
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="mt-4">
              <h3 className="text-sm font-medium">
                {g.title} <span className="font-normal text-muted tabular-nums">({g.items.length})</span>
              </h3>
              <p className="text-xs text-muted">{g.hint}</p>
              <ul className="mt-2 grid gap-x-8 md:grid-cols-2">
                {g.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 border-b border-line py-2">
                    <Link href={`/items/${i.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      {i.photo ? (
                        <Photo thumb="s" src={i.photo} className="aspect-[3/4] w-9 shrink-0 rounded" />
                      ) : (
                        <span className="aspect-[3/4] w-9 shrink-0 rounded bg-surface-2" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{i.name}</span>
                        <span className="text-xs tabular-nums text-muted">{i.price === undefined ? "ohne Preis" : euro(i.price)}</span>
                      </span>
                    </Link>
                    <input
                      type="date"
                      max={today}
                      aria-label={`Kaufdatum: ${i.name}`}
                      value={dates[i.id] ?? i.date}
                      onChange={(e) => setDates((d) => ({ ...d, [i.id]: e.target.value }))}
                      className="field w-38! shrink-0 px-2! py-1!"
                    />
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {(changed.length > 0 || error) && (
        // Bleibt beim Scrollen durch die Liste erreichbar, am Handy über der Navigationsleiste
        <div className="sticky bottom-20 z-10 mt-3 flex items-center justify-end gap-3 sm:bottom-4">
          {error && (
            <p role="alert" className="rounded-lg bg-surface px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button type="button" className="btn-primary shadow-lg" disabled={pending || changed.length === 0} onClick={save}>
            {pending ? "Speichert …" : `${changed.length} ${changed.length === 1 ? "Änderung" : "Änderungen"} speichern`}
          </button>
        </div>
      )}
    </div>
  );
}
