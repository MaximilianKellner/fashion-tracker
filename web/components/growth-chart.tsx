"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { euro, formatDate, swatch } from "@/lib/labels";
import { Photo } from "./photo";
import { PILL_CLASS, useSlidingPill } from "./sliding-pill";
import { euroShort } from "./stats-charts";
import { fmtDate, RANGES, ticks, time, TimelineChart, type ItemInfo, type Point, type RangeId } from "./timeline-chart";

const VIEWS = [
  { id: "monate", label: "Monate" },
  { id: "einkaeufe", label: "Einkäufe" },
  { id: "verlauf", label: "Verlauf" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DAY = 86_400_000;
// Wechsel des Zeitraums: Alles bleibt im DOM und gleitet an die neue Stelle, was herausfällt, blendet aus
const MOVE = "duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
// Mindestbreite eines Monats in px (min-w-10.5)
const MONTH_WIDTH = 42;
// Zusammengefaltete leere Monate (min-w-5)
const GAP_WIDTH = 20;
// Breite des Streifens für Teile ohne Kaufdatum
const STRIP = "w-[30%] sm:w-[22%]";
// So viele Fotos stapelt ein Monat, sind es mehr, klappt ein Klick ihn in die Breite auf
const STACK = 5;

type Added = { id: string; date: string; info: ItemInfo };

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Erster Tag eines Zeitraums; undefined = alles. „Monate“ rechnet in vollen Kalendermonaten (1 M = laufender Monat),
 * sonst stünde der angeschnittene erste Monat mit zu wenig Teilen da.
 */
function startOf(range: RangeId, end: string, fullMonths: boolean) {
  const months = RANGES.find((r) => r.id === range)!.months;
  if (months === 0) return undefined;
  const [y, m] = end.split("-").map(Number);
  if (months < 0) return `${y}-01-01`;
  return fullMonths ? iso(Date.UTC(y, m - months, 1)) : iso(time(end) - months * 30.44 * DAY);
}

/**
 * Bestand und Ausgaben. Teile ohne Kaufdatum haben keinen Platz auf der Zeitachse: „Einkäufe“ zeigt sie bei „Gesamt“ links
 * daneben, „Monate“ nur in der Summe, „Verlauf“ als Grundstock, mit dem die Linien beginnen.
 * Der Zeitraum gilt für alle drei Ansichten und bleibt beim Umschalten erhalten.
 */
export function GrowthChart({
  data,
  items,
  undated,
  today,
}: {
  data: Point[];
  items: Record<string, ItemInfo>;
  /** IDs der Teile ohne Kaufdatum */
  undated: string[];
  today: string;
}) {
  const [view, setView] = useState<View>("monate");
  const [range, setRange] = useState<RangeId>("alles");
  if (data.length === 0) return <p className="text-sm text-muted">Noch keine Daten.</p>;

  const sum = (list: Added[]) => ({ count: list.length, spend: list.reduce((n, a) => n + (a.info.price ?? 0), 0) });
  const end = [today, data.at(-1)!.date].sort().at(-1)!;
  // Zeiträume nur anbieten, wenn die Daten weiter zurückreichen
  const ranges = RANGES.filter((r) => r.months === 0 || startOf(r.id, end, false)! > data[0].date);
  const start = startOf(range, end, view === "monate");
  const everything: Added[] = data.flatMap((p) =>
    (p.ids ?? []).filter((id) => items[id]).map((id) => ({ id, date: p.date, info: items[id] })),
  );
  const noDate = new Set(undated);
  const loose = everything.filter((a) => noDate.has(a.id));
  const added = everything.filter((a) => !noDate.has(a.id));
  // Verlauf ohne die Teile ohne Kaufdatum, sie bilden dort den Grundstock
  const dated: Point[] = [...new Set(added.map((a) => a.date))].map((date) => {
    const list = added.filter((a) => a.date === date);
    return { date, ...sum(list), ids: list.map((a) => a.id) };
  });
  const inRange = added.filter((a) => !start || a.date >= start);
  // Frühester Tag, den irgendein Zeitraum zeigt
  const earliest = [added[0]?.date ?? end, ...ranges.map((r) => startOf(r.id, end, true) ?? end)].sort()[0];
  // bar = Anteil am Balken darüber. Bei „Gesamt“ steht rechts der ganze Schrank, links der Teil davon ohne Kaufdatum
  const figures = start
    ? [
        { title: "Übriger Bestand", value: sum(everything.filter((a) => !inRange.includes(a))), sign: "", bar: everything.length - inRange.length, color: "bg-muted/40" },
        { title: "Neu", value: sum(inRange), sign: "+", bar: inRange.length, color: "bg-chart-1" },
      ]
    : [
        { title: "Ohne Kaufdatum", value: sum(loose), sign: "", bar: loose.length, color: "bg-muted/40" },
        { title: "Alle Teile", value: sum(everything), sign: "", bar: added.length, color: "bg-chart-1" },
      ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <PillGroup label="Darstellung" options={VIEWS} value={view} onChange={setView} />
        {ranges.length > 1 && <PillGroup label="Zeitraum" options={ranges} value={range} onChange={setRange} compact />}
      </div>

      {view === "verlauf" ? (
        <TimelineChart data={dated} base={{ ...sum(loose), ids: undated }} items={items} today={today} range={range} />
      ) : (
        <>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded" aria-hidden>
            {figures.map((f) => f.bar > 0 && <span key={f.color} className={`transition-[flex-grow] ${MOVE} ${f.color}`} style={{ flexGrow: f.bar }} />)}
          </div>
          <dl className="mt-2 flex justify-between gap-4">
            {figures.map((f, i) => (
              <div key={f.title} className={i ? "text-right" : ""}>
                <dt className={`flex items-center gap-1.5 text-xs text-muted ${i ? "justify-end" : ""}`}>
                  <span className={`size-2 rounded-full ${f.color}`} />
                  {f.title}
                </dt>
                <dd className="text-lg font-semibold tabular-nums tracking-tight">
                  {f.sign}
                  {f.value.count} {f.value.count === 1 ? "Teil" : "Teile"}
                </dd>
                <dd className="text-sm tabular-nums text-muted">
                  {f.sign}
                  {euro(f.value.spend)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            {added.length === 0 ? (
              <p className="text-sm text-muted">Noch bei keinem Teil ist ein Kaufdatum eingetragen.</p>
            ) : view === "monate" ? (
              <MonthStacks added={added} earliest={earliest} start={start ?? added[0].date} end={end} />
            ) : (
              <PurchaseDots added={added} loose={start ? [] : loose} from={time(start ?? added[0].date)} end={time(end)} />
            )}
          </div>
          <p className="mt-3 text-xs text-muted">
            {loose.length > 0 && !start && (view === "monate" ? "Teile ohne Kaufdatum stehen nur in der Summe." : "Teile ohne Kaufdatum stehen links neben der Zeitachse.")}
            {view === "einkaeufe" && " Ø = Durchschnittspreis der gezeigten Teile."}
            {view === "monate" && start && " Gezeigt werden volle Kalendermonate."}
            {view === "monate" && " … = mehrere Monate ohne Käufe."}
          </p>
        </>
      )}
    </div>
  );
}

/** Auswahl in einer Leiste; die Markierung gleitet zum gewählten Punkt. Am Handy über die volle Breite */
function PillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  options: readonly { id: T; label: string; title?: string }[];
  value: T;
  onChange: (id: T) => void;
  compact?: boolean;
}) {
  const { container, pill } = useSlidingPill<HTMLDivElement>(value);
  return (
    <div ref={container} className="group/pill relative flex w-full rounded-full bg-surface-2 p-1 text-sm sm:w-fit" role="group" aria-label={label}>
      <span ref={pill} aria-hidden className={`${PILL_CLASS} rounded-full bg-surface shadow-sm`} />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          title={o.title}
          aria-label={o.title}
          aria-pressed={value === o.id}
          data-active={value === o.id || undefined}
          onClick={() => onChange(o.id)}
          className={`relative flex-1 rounded-full py-1 whitespace-nowrap transition-colors duration-300 ${compact ? "px-1 text-xs sm:px-3 sm:text-sm" : "px-4"} ${value === o.id ? "bg-surface text-ink group-data-[pill]/pill:bg-transparent" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Faltet mindestens zwei leere Monate hintereinander zusammen: Der neueste steht für alle (Wert = Anzahl), die übrigen
 * verschwinden (Wert 0). `months` beginnt mit dem neuesten Monat.
 */
function foldEmpty(months: { key: string; list: Added[] }[]) {
  const folds = new Map<string, number>();
  for (let i = 0; i < months.length; ) {
    let n = 0;
    while (months[i + n]?.list.length === 0) n++;
    if (n > 1) months.slice(i, i + n).forEach((m, k) => folds.set(m.key, k === 0 ? n : 0));
    i += Math.max(n, 1);
  }
  return folds;
}

/**
 * Je Monat: Zugänge als Fotostapel nach oben, Ausgaben als Balken nach unten. Passen nicht alle Monate ins Bild, werden
 * Lücken zusammengefaltet, damit auch alte Käufe ohne Scrollen zu sehen sind.
 */
function MonthStacks({ added, earliest, start, end }: { added: Added[]; earliest: string; start: string; end: string }) {
  const list = useRef<HTMLOListElement>(null);
  // 0 = noch nicht gemessen, dann gefaltet
  const [width, setWidth] = useState(0);
  // Aufgeklappter Monat: zeigt alle Fotos nebeneinander statt der ersten STACK
  const [expanded, setExpanded] = useState<string | null>(null);
  // Schon einmal aufgeklappte Monate: Erst dann laden die übrigen Fotos, und beim Zuklappen bleiben sie bis zum Ende der Bewegung da
  const [opened, setOpened] = useState<string[]>([]);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const months: { key: string; list: Added[]; spend: number; on: boolean }[] = [];
  const lastMonth = end.slice(0, 7);
  for (let [y, m] = earliest.split("-").map(Number); ; m === 12 ? [y, m] = [y + 1, 1] : m++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > lastMonth) break;
    const list = added.filter((a) => a.date.startsWith(key));
    months.push({ key, list, spend: list.reduce((s, a) => s + (a.info.price ?? 0), 0), on: key >= start.slice(0, 7) });
  }
  months.reverse();
  const shown = months.filter((m) => m.on);
  const folds = shown.length * MONTH_WIDTH > width ? foldEmpty(shown) : new Map<string, number>();
  // Erster gezeigter Monat eines Jahres: Er trägt die Jahreszahl, weil der Januar in einer Lücke stecken kann
  const visible = shown.filter((m) => !folds.has(m.key));
  const withYear = new Set(visible.filter((m, i) => m.key.slice(0, 4) !== visible[i + 1]?.key.slice(0, 4)).map((m) => m.key));
  // Monate, die auch gefaltet ganz außerhalb des Bildes liegen (nur durch Scrollen erreichbar). Angeschnittene zählen nicht
  // dazu, sonst tauchten sie erst verspätet auf
  const outside = new Set<string>();
  const allFolds = foldEmpty(months);
  let x = 0;
  for (const m of months) {
    if (x >= width) outside.add(m.key);
    const n = allFolds.get(m.key);
    x += n === undefined ? MONTH_WIDTH : n > 0 ? GAP_WIDTH : 0;
  }
  const max = Math.max(...shown.map((m) => m.spend), 1);
  const tallest = Math.min(Math.max(...shown.map((m) => m.list.length)), STACK);
  const name = (key: string) => {
    const month = new Date(`${key}-01T12:00:00`).toLocaleDateString("de-DE", { month: "short" });
    return key.endsWith("-01") || (folds.size > 0 && withYear.has(key)) ? `${month} ${key.slice(2, 4)}` : month;
  };

  return (
    // Umgekehrte Reihenfolge: Bei vielen Monaten beginnt der Scrollbereich beim neuesten
    <ol ref={list} className="flex flex-row-reverse overflow-x-auto pb-1 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]">
      {months.map((m) => {
        const gap = folds.get(m.key);
        const open = m.on && gap !== 0;
        const more = m.list.length > STACK;
        const wide = more && expanded === m.key;
        // Die Höhe bleibt immer gleich: Aufgeklappt kommen rechts Spalten mit den übrigen Fotos dazu
        const photos = [...m.list].reverse();
        const extra = Array.from({ length: Math.ceil(m.list.length / STACK) - 1 }, (_, i) =>
          photos.slice(Math.max(0, photos.length - (i + 2) * STACK), photos.length - (i + 1) * STACK),
        );
        const columns = wide ? extra.length + 1 : 1;
        const loaded = opened.includes(m.key);
        const toggle = () => {
          setExpanded(wide ? null : m.key);
          if (!loaded) setOpened([...opened, m.key]);
        };
        return (
        // Monate außerhalb des Zeitraums fallen auf Breite 0 zusammen, die übrigen rücken nach
        <li
          key={m.key}
          inert={!open}
          title={gap ? `${gap} Monate ohne Käufe` : undefined}
          className={`flex basis-0 flex-col items-center overflow-hidden transition-[flex-grow,min-width,opacity] ${MOVE} ${!open ? "min-w-0 grow-0 opacity-0" : gap ? "min-w-5 grow-[0.5]" : "min-w-10.5 grow"}`}
          // Was am Ende links außerhalb liegt, würde beim Wachsen kurz durchs Bild rutschen: erst danach einblenden, sofort ausblenden
          style={{
            ...(outside.has(m.key) && { transitionDuration: "600ms, 600ms, 0ms", transitionDelay: `0ms, 0ms, ${m.on ? 600 : 0}ms` }),
            ...(wide && open && { minWidth: `${columns * 2.75}rem`, flexGrow: columns }),
          }}
        >
          <div className={`flex w-full flex-col items-center justify-end gap-1 transition-[height] ${MOVE}`} style={{ height: `${tallest * 3.25 + 1.5}rem` }}>
            {more ? (
              <button
                type="button"
                aria-expanded={wide}
                aria-label={`${name(m.key)}: ${m.list.length} Teile, ${wide ? "zuklappen" : "alle zeigen"}`}
                title={wide ? "Zuklappen" : "Alle zeigen"}
                onClick={toggle}
                className="cursor-pointer rounded px-2 text-sm font-medium tabular-nums underline decoration-muted decoration-dotted underline-offset-4 hover:bg-surface-2"
              >
                {m.list.length}
              </button>
            ) : (
              <span className={`text-sm tabular-nums ${m.list.length ? "font-medium" : "text-muted"}`}>{m.list.length || (gap ? "" : "–")}</span>
            )}
            <div className="flex shrink-0 items-end">
              <div className="flex flex-col gap-1">
                {more && (
                  // Zugeklappt sagt die oberste Kachel, wie viele Fotos noch fehlen; aufgeklappt gibt sie ihr Foto frei
                  <div className="relative h-12 w-10">
                    {loaded && <PhotoTile item={photos.at(-STACK)!} hidden={!wide} />}
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      title="Alle zeigen"
                      onClick={toggle}
                      className={`absolute inset-0 cursor-pointer rounded bg-surface-2 text-sm font-medium text-muted ring-1 ring-line transition-opacity hover:text-ink ${MOVE} ${wide ? "pointer-events-none opacity-0" : ""}`}
                    >
                      +{m.list.length - STACK + 1}
                    </button>
                  </div>
                )}
                {(more ? photos.slice(1 - STACK) : photos).map((a) => (
                  <PhotoTile key={a.id} item={a} />
                ))}
              </div>
              {extra.map((column, i) => (
                <div
                  key={i}
                  inert={!wide}
                  className={`flex flex-col gap-1 overflow-clip transition-[width,margin,opacity] [overflow-clip-margin:3px] ${MOVE} ${wide ? "ml-1 w-10" : "ml-0 w-0 opacity-0"}`}
                >
                  {loaded && column.map((a) => <PhotoTile key={a.id} item={a} />)}
                </div>
              ))}
            </div>
          </div>
          <span className="my-1.5 w-full border-y border-line py-1 text-center text-xs whitespace-nowrap text-muted">{gap ? "…" : name(m.key)}</span>
          <span
            className={`w-10 shrink-0 rounded-b bg-chart-2 transition-[height] ${MOVE}`}
            style={{ height: `${Math.min(m.spend / max, 1) * 4}rem` }}
          />
          <span className="mt-1 text-sm whitespace-nowrap tabular-nums">{m.list.length > 0 && euroShort(m.spend)}</span>
        </li>
        );
      })}
    </ol>
  );
}

function PhotoTile({ item: { id, date, info }, hidden = false }: { item: Added; hidden?: boolean }) {
  return (
    <Link
      href={`/items/${id}`}
      inert={hidden}
      title={`${info.name} · ${formatDate(date)} · ${info.price === undefined ? "ohne Preis" : euro(info.price)}`}
      aria-label={info.name}
      className="block h-12 w-10 shrink-0 overflow-hidden rounded ring-1 ring-line transition-[scale] duration-300 hover:scale-105"
    >
      <Thumb info={info} />
    </Link>
  );
}

function Thumb({ info }: { info: ItemInfo }) {
  return info.photo ? (
    <Photo thumb="s" src={info.photo} className="h-full w-full" />
  ) : (
    <span className="block h-full w-full" style={{ backgroundColor: swatch(info.color ?? "") }} />
  );
}

/** Jeder Kauf als Punkt in der Farbe des Teils: waagerecht das Datum, senkrecht der Preis. Antippen zeigt das Teil.
 * loose = Teile ohne Kaufdatum, sie stehen in einem eigenen Streifen links. Die Linie zeigt den Durchschnittspreis. */
function PurchaseDots({ added, loose, from, end }: { added: Added[]; loose: Added[]; from: number; end: number }) {
  const [picked, setPicked] = useState<string | null>(null);
  // Etwas Luft vor dem ersten und nach dem letzten Punkt
  const pad = Math.max((end - from) * 0.03, DAY);
  const [start, stop] = [from - pad, end + pad];
  const visible = added.filter((a) => time(a.date) >= from);
  const top = Math.max(...(visible.length ? [...visible, ...loose] : added).map((a) => a.info.price ?? 0), 1);
  // Runder Höchstwert der Achse
  const unit = 10 ** Math.floor(Math.log10(top));
  const max = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((f) => f * unit).find((v) => v >= top)!;
  // Käufe vor dem Zeitraum warten unsichtbar knapp links vom Rand, sonst würde die Seite breiter
  const x = (t: number) => `${Math.max((t - start) / (stop - start), -0.03) * 100}%`;
  const current = [...visible, ...loose].find((a) => a.id === picked) ?? visible.at(-1);
  const prices = [...visible, ...loose].flatMap((a) => a.info.price ?? []);
  const average = prices.length ? prices.reduce((s, p) => s + p, 0) / prices.length : undefined;
  // Nach Preis sortiert über den Streifen verteilt (goldener Schnitt), damit gleiche Preise nicht übereinanderliegen
  const spread = [...loose].sort((a, b) => (a.info.price ?? 0) - (b.info.price ?? 0));

  const dot = (a: Added, left: string, inside: boolean, dated: boolean) => {
    const height = `${Math.min((a.info.price ?? 0) / max, 1) * 100}%`;
    const on = a.id === current?.id;
    return (
      <button
        key={a.id}
        type="button"
        inert={!inside}
        aria-pressed={on}
        aria-label={`${a.info.name}, ${dated ? formatDate(a.date) : "ohne Kaufdatum"}, ${a.info.price === undefined ? "ohne Preis" : euro(a.info.price)}`}
        onClick={() => setPicked(a.id)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(a.id)}
        onFocus={() => setPicked(a.id)}
        className={`absolute -translate-x-1/2 outline-none transition-[left,opacity] ${MOVE} ${on ? "z-10" : ""} ${inside ? "" : "opacity-0"} ${dated ? "bottom-0 h-full w-6" : "size-5 translate-y-1/2"}`}
        style={{ left, ...(!dated && { bottom: height }) }}
      >
        {dated && (
          <span
            className={`absolute bottom-0 left-1/2 w-0.5 -translate-x-1/2 transition-[height,background-color] ${MOVE} ${on ? "bg-chart-2" : "bg-line"}`}
            style={{ height }}
          />
        )}
        <span
          className={`absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface ring-2 transition-[bottom,scale] ${MOVE} ${on ? "scale-125 ring-chart-2" : "ring-muted"}`}
          style={{ bottom: dated ? height : "50%", backgroundColor: swatch(a.info.color ?? "") }}
        />
      </button>
    );
  };

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative h-52 w-11 shrink-0 text-right text-xs tabular-nums text-muted" aria-hidden>
          {[1, 0.5, 0].map((s) => (
            // Der Durchschnitt verdrängt eine Beschriftung, die er überdecken würde
            <span key={s} className={`absolute right-0 -translate-y-1/2 ${average !== undefined && Math.abs(average / max - s) < 0.09 ? "opacity-0" : ""}`} style={{ top: `${(1 - s) * 100}%` }}>
              {euroShort(max * s)}
            </span>
          ))}
          {average !== undefined && (
            <span className={`absolute right-0 -translate-y-1/2 font-medium whitespace-nowrap text-ink transition-[top] ${MOVE}`} style={{ top: `${(1 - average / max) * 100}%` }}>
              Ø {Math.round(average)} €
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative flex h-52">
            {[1, 0.5, 0].map((s) => (
              <span key={s} className={`absolute inset-x-0 border-t border-line ${s ? "border-dashed" : ""}`} style={{ top: `${(1 - s) * 100}%` }} />
            ))}
            <div className={`relative h-full shrink-0 transition-[width] ${MOVE} ${loose.length ? STRIP : "w-0"}`}>
              {spread.map((a, i) => dot(a, `${8 + ((i * 0.618) % 1) * 80}%`, true, false))}
              {loose.length > 0 && <span className="absolute inset-y-0 right-0 border-r border-dashed border-line" />}
            </div>
            <div className="relative h-full min-w-0 flex-1">
              {added.map((a, i) => {
                // Mehrere Käufe an einem Tag nebeneinander, zur Mitte hin, damit nichts aus dem Diagramm ragt
                const t = time(a.date);
                const same = (added.slice(0, i).filter((b) => b.date === a.date).length % 5) * (t > (start + stop) / 2 ? -14 : 14);
                return dot(a, `calc(${x(t)} + ${same}px)`, t >= from, true);
              })}
            </div>
            {average !== undefined && (
              <span
                className={`pointer-events-none absolute inset-x-0 border-t border-chart-1 transition-[top] ${MOVE}`}
                style={{ top: `${(1 - average / max) * 100}%` }}
                title={`Durchschnittspreis ${euro(average)}`}
              />
            )}
          </div>
          <div className="mt-3 flex h-4 text-xs text-muted" aria-hidden>
            <span className={`shrink-0 overflow-hidden text-center whitespace-nowrap transition-[width] ${MOVE} ${loose.length ? STRIP : "w-0"}`}>ohne Datum</span>
            <div className="relative min-w-0 flex-1">
            {ticks(start, stop).map((t) => (
              <span key={t.t} className={`absolute -translate-x-1/2 whitespace-nowrap transition-[left,opacity] starting:opacity-0 ${MOVE}`} style={{ left: x(t.t) }}>
                {t.text}
              </span>
            ))}
            </div>
          </div>
        </div>
      </div>
      {current ? (
        <Link href={`/items/${current.id}`} className="mt-3 flex items-center gap-3 rounded-lg bg-surface-2 p-2 hover:opacity-90">
          <span className="h-14 w-11 shrink-0 overflow-hidden rounded">
            <Thumb key={current.id} info={current.info} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{current.info.name}</span>
            <span className="text-xs text-muted">{loose.includes(current) ? "ohne Kaufdatum" : fmtDate(time(current.date))}</span>
          </span>
          <span className="shrink-0 pr-1 text-sm tabular-nums">{current.info.price === undefined ? "ohne Preis" : euro(current.info.price)}</span>
        </Link>
      ) : (
        <p className="mt-3 text-sm text-muted">In diesem Zeitraum ist nichts dazugekommen.</p>
      )}
    </div>
  );
}
