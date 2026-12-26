import Link from "next/link";
import { euro, label } from "@/lib/labels";
import { groupTitle } from "@/lib/categories";
import { CategoryIcon } from "./icons";

export const grow = (i: number) => ({ "--i": i }) as React.CSSProperties;
/** Runde Eurobeträge für enge Stellen */
export const euroShort = (n: number) =>
  n.toLocaleString("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: n < 10 && n % 1 ? 2 : 0 });

/**
 * Kategorien als Schmetterling: links der Anteil an den Teilen, rechts der Anteil am Wert, beide auf derselben
 * Prozent-Skala. Ist die rechte Seite länger, sind die Teile dort teurer als im Durchschnitt.
 */
export function CategoryButterfly({
  counts,
  values,
  averages,
}: {
  counts: Record<string, number>;
  values: Record<string, number>;
  /** Durchschnittspreis der Teile mit Preis */
  averages: Record<string, number>;
}) {
  const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const sum = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
  const totalCount = sum(counts) || 1;
  const totalValue = sum(values) || 1;
  const rows = keys.map((key) => ({
    key,
    count: counts[key],
    value: values[key] ?? 0,
    countShare: counts[key] / totalCount,
    valueShare: (values[key] ?? 0) / totalValue,
  }));
  const max = Math.max(...rows.flatMap((r) => [r.countShare, r.valueShare]), 0.01);
  const cols = "grid grid-cols-[minmax(0,1fr)_6.5rem_minmax(0,1fr)] items-center gap-2";

  return (
    <>
      <div className={`${cols} text-xs text-muted`}>
        <span className="flex items-center justify-end gap-1.5">
          Teile <span className="size-2 rounded-full bg-chart-1" />
        </span>
        <span />
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-chart-2" /> Wert
        </span>
      </div>
      <ul className="mt-1">
        {rows.map((r, i) => (
          <li key={r.key}>
            <Link
              href={`/?category=${encodeURIComponent(r.key)}`}
              title={`${groupTitle(r.key)}: ${r.count} Teile (${Math.round(r.countShare * 100)} %), ${euro(r.value)} (${Math.round(r.valueShare * 100)} %)`}
              className={`${cols} -mx-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2`}
            >
              {/* Zahl über dem Balken, damit beide Seiten dieselbe Skala haben */}
              <span className="flex flex-col items-end gap-1">
                <span className="leading-none tabular-nums">{r.count}</span>
                <span className="bar-grow bar-grow-left h-3 min-w-0.5 rounded-l bg-chart-1" style={{ ...grow(i), width: `${(r.countShare / max) * 100}%` }} />
              </span>
              <span className="flex min-w-0 flex-col items-center text-center leading-tight">
                <span className="flex max-w-full items-center gap-1.5">
                  <CategoryIcon category={r.key} className="size-4 shrink-0 text-muted" />
                  <span className="truncate">{label(r.key)}</span>
                </span>
                {averages[r.key] !== undefined && (
                  <span className="text-xs tabular-nums text-muted">Ø {euroShort(averages[r.key])}</span>
                )}
              </span>
              <span className="flex flex-col-reverse items-start gap-1">
                <span
                  className="bar-grow h-3 min-w-0.5 rounded-r bg-chart-2"
                  style={{ ...grow(i), width: `${(r.valueShare / max) * 100}%` }}
                />
                <span className="leading-none tabular-nums">{euroShort(r.value)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Balken = Anteil am Schrank. Rechts länger als links: Hier sind die Teile teurer als im Durchschnitt. Ø = Preis je Teil.
      </p>
    </>
  );
}

/** Marken als Balken, die größten oben. Marken mit nur einem Teil sind eingeklappt. */
export function BrandBars({ data }: { data: Record<string, number> }) {
  const sorted = Object.entries(data).sort(([a, x], [b, y]) => y - x || a.localeCompare(b, "de"));
  const several = sorted.filter(([, n]) => n > 1);
  // Lauter Einzelstücke: dann die ersten trotzdem zeigen, sonst bliebe die Karte leer
  const top = (several.length ? several : sorted).slice(0, 8);
  const rest = sorted.slice(top.length);
  const max = top[0]?.[1] ?? 1;
  const searchHref = (name: string) => `/?q=${encodeURIComponent(name)}`;

  return (
    <>
      <ul>
        {top.map(([name, n], i) => (
          <li key={name}>
            <Link
              href={searchHref(name)}
              title={`${name} im Kleiderschrank anzeigen`}
              className="-mx-2 grid grid-cols-[8rem_minmax(0,1fr)_1.5rem] items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface-2"
            >
              <span className="truncate">{name}</span>
              <span className="bar-grow h-3 rounded-r bg-chart-1" style={{ ...grow(i), width: `${(n / max) * 100}%` }} />
              <span className="text-right tabular-nums text-muted">{n}</span>
            </Link>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-muted hover:text-ink">
            {rest.length} weitere {rest.length === 1 ? "Marke" : "Marken"}
            {rest.every(([, n]) => n === 1) && " mit je einem Teil"}
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {rest.map(([name, n]) => (
              <Link key={name} href={searchHref(name)} className="chip">
                {name}
                {n > 1 && <span className="tabular-nums text-muted">{n}</span>}
              </Link>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

/** Ausgaben als Säulen je Jahr, lückenlos; füllt die Höhe der Karte (flex-col). Teile ohne Kaufdatum stehen schraffiert daneben, weil sie kein Jahr sind.
 * Ein Klick zeigt die Teile des Jahres im Schrank (allStatus: auch aussortierte, sie zählen hier mit) bzw. die Liste zum Nachtragen. */
export function YearColumns({ data, allStatus }: { data: Record<string, number>; allStatus: boolean }) {
  const years = Object.keys(data).filter((y) => /^\d{4}$/.test(y)).map(Number);
  const undated = Object.entries(data).reduce((s, [y, v]) => (/^\d{4}$/.test(y) ? s : s + v), 0);
  const first = Math.min(...years);
  const last = Math.max(...years);
  // Lücken nur bei plausibler Spanne auffüllen (Tippfehler im Datum)
  const shown = years.length && last - first <= 15 ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : years.sort();
  const max = Math.max(...Object.values(data), 1);

  const column = (key: string, value: number, i: number, hatched = false) => {
    // 1.75rem bleiben oben für den Betrag frei
    const height = `max(calc((100% - 1.75rem) * ${value / max}), 2px)`;
    const className = "flex min-w-0 flex-1 flex-col rounded-t-lg";
    const content = (
      <>
        <div className="relative flex-1">
          <span
            className="absolute inset-x-0 text-center text-sm font-medium whitespace-nowrap tabular-nums"
            style={{ bottom: `calc(${height} + 0.25rem)` }}
          >
            {euroShort(value)}
          </span>
          <span
            className={`col-grow absolute inset-x-0 bottom-0 mx-auto w-3/4 max-w-16 rounded-t ${hatched ? "border border-b-0 border-muted/50" : "bg-chart-2"}`}
            style={{
              ...grow(i),
              height,
              ...(hatched && {
                backgroundImage: "repeating-linear-gradient(45deg, color-mix(in oklab, var(--muted) 45%, transparent) 0 2px, transparent 2px 7px)",
              }),
            }}
          />
        </div>
        <span className="border-t border-line pt-1.5 text-center text-xs text-muted">{key}</span>
      </>
    );
    return (
      <li key={key} className="flex min-w-0 flex-1">
        {value === 0 ? (
          <div className={className}>{content}</div>
        ) : hatched ? (
          <a href="#kaufdaten" title="Kaufdaten nachtragen" className={`${className} hover:bg-surface-2`}>
            {content}
          </a>
        ) : (
          <Link href={`/?year=${key}${allStatus ? "&status=alle" : ""}`} title={`Käufe aus ${key} anzeigen`} className={`${className} hover:bg-surface-2`}>
            {content}
          </Link>
        )}
      </li>
    );
  };

  return (
    <>
      <ul className="flex min-h-44 flex-1">
        {shown.map((y, i) => column(String(y), data[y] ?? 0, i))}
        {undated > 0 && column("ohne Datum", undated, shown.length, true)}
      </ul>
      {undated > 0 && (
        <p className="mt-2 text-xs text-muted">Ein Jahr antippen zeigt die Käufe. Ohne Datum: Teile, bei denen kein Kaufdatum eingetragen ist.</p>
      )}
    </>
  );
}
