import Link from "next/link";
import { euro, label } from "@/lib/labels";
import { categoryRank, groupTitle } from "@/lib/categories";
import type { Item } from "@/lib/types";
import { CategoryIcon } from "./icons";

const grow = (i: number) => ({ "--i": i }) as React.CSSProperties;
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

// Icons aus Lucide (sun, wind, refresh-cw, snowflake, minus)
const SEASON_ICONS: Record<string, string[]> = {
  warm: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  uebergang: ["M12.8 19.6A2 2 0 1 0 14 16H2", "M17.5 8a2.5 2.5 0 1 1 2 4H2", "M9.8 4.4A2 2 0 1 1 11 8H2"],
  immer: ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"],
  kalt: ["m10 20-1.25-2.5L6 18", "M10 4 8.75 6.5 6 6", "m14 20 1.25-2.5L18 18", "m14 4 1.25 2.5L18 6", "m17 21-3-6h-4", "m17 3-3 6 1.5 3", "M2 12h6.5L10 9", "m20 10-1.5 2 1.5 2", "M22 12h-6.5L14 15", "m4 10 1.5 2L4 14", "m7 21 3-6-1.5-3", "m7 3 3 6h4"],
  ohne: ["M5 12h14"],
};

/** Jedes Teil gehört in genau eine Gruppe, damit die Zahlen zusammen den Bestand ergeben. Reihenfolge warm -> kalt */
const SEASON_GROUPS = [
  { id: "warm", label: "Warme Tage", color: "var(--season-warm)", ink: "text-(--season-ink)" },
  { id: "uebergang", label: "Übergang", color: "var(--surface-2)", ink: "text-ink" },
  { id: "immer", label: "Ganzjährig", color: "var(--season-all)", ink: "text-(--season-ink)" },
  { id: "kalt", label: "Kalte Tage", color: "var(--season-cold)", ink: "text-white" },
  { id: "ohne", label: "Ohne Saison", color: "transparent", ink: "text-muted ring-1 ring-inset ring-line" },
] as const;

function seasonGroup(seasons: string[] = []): (typeof SEASON_GROUPS)[number]["id"] {
  if (seasons.length === 0) return "ohne";
  const summer = seasons.includes("sommer");
  const winter = seasons.includes("winter");
  return summer && winter ? "immer" : summer ? "warm" : winter ? "kalt" : "uebergang";
}

/**
 * Wann sich die Teile tragen lassen: oben die Summen, darunter je Kategorie ein Balken. Alle Balken haben dieselbe
 * Skala: Die größte Kategorie füllt die Breite, jedes Teil ist überall gleich breit.
 */
export function SeasonSplit({ items }: { items: Item[] }) {
  const categories = [...new Set(items.map((i) => i.data.category))].sort((a, b) => categoryRank(a) - categoryRank(b));
  const split = (list: Item[]) =>
    SEASON_GROUPS.map((g) => ({ ...g, n: list.filter((i) => seasonGroup(i.data.seasons) === g.id).length })).filter((g) => g.n > 0);
  const total = split(items);
  const max = Math.max(...categories.map((c) => items.filter((i) => i.data.category === c).length), 1);

  return (
    <>
      {/* Bis drei Gruppen bleiben auch am Handy in einer Zeile */}
      <dl className={`flex gap-x-2 gap-y-3 sm:justify-start sm:gap-x-6 ${total.length > 3 ? "flex-wrap" : "justify-between"}`}>
        {total.map((g) => (
          <div key={g.id} className="flex items-center gap-1.5 sm:gap-2.5">
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-9 ${g.ink}`} style={{ backgroundColor: g.color }}>
              <svg viewBox="0 0 24 24" className="size-4.5 fill-none sm:size-5.5 stroke-current stroke-[1.75]" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {SEASON_ICONS[g.id].map((d) => (
                  <path key={d} d={d} />
                ))}
              </svg>
            </span>
            <div className="flex flex-col-reverse">
              <dt className="text-[11px] whitespace-nowrap text-muted sm:text-xs">{g.label}</dt>
              <dd className="text-lg leading-tight font-semibold tabular-nums">{g.n}</dd>
            </div>
          </div>
        ))}
      </dl>
      <ul className="mt-4">
        {categories.map((c, row) => {
          const own = items.filter((i) => i.data.category === c);
          return (
            <li key={c}>
              <Link
                href={`/?category=${encodeURIComponent(c)}`}
                className="-mx-2 grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CategoryIcon category={c} className="hidden size-4 shrink-0 text-muted sm:block" />
                  <span className="truncate">{label(c)}</span>
                </span>
                {/* Rechts bleibt Platz für die Summe, die direkt hinter dem Balken steht */}
                <span className="flex items-center pr-7">
                  <span
                    className="bar-grow flex h-7 w-(--len-phone) gap-px sm:w-(--len)"
                    // Am Handy gestaucht (Wurzel), sonst blieben von Kategorien mit wenigen Teilen nur schmale Striche
                    style={
                      {
                        ...grow(row),
                        "--len": `${(own.length / max) * 100}%`,
                        "--len-phone": `${Math.sqrt(own.length / max) * 100}%`,
                      } as React.CSSProperties
                    }
                  >
                    {split(own).map((g) => (
                    <span
                      key={g.id}
                      title={`${groupTitle(c)}, ${g.label}: ${g.n} von ${own.length}`}
                      className={`flex min-w-5 basis-0 items-center justify-center rounded-sm text-xs leading-none font-medium tabular-nums ${g.ink}`}
                      // Mindestbreite, damit auch am Handy die Zahl hineinpasst
                      style={{ flexGrow: g.n, backgroundColor: g.color }}
                    >
                      <span className="sr-only">{g.label}: </span>
                      {g.n}
                    </span>
                  ))}
                  </span>
                  <span className="ml-2 w-0 shrink-0 tabular-nums text-muted">{own.length}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Je länger der Balken, desto mehr Teile. Jedes Teil zählt einmal. Warm: für den Sommer, nicht für den Winter. Kalt: umgekehrt. Ganzjährig: für beides.
        <span className="sm:hidden"> Am Handy sind die Längen gestaucht, damit kleine Kategorien lesbar bleiben.</span>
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
