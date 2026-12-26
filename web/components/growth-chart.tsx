"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { euro, formatDate, swatch } from "@/lib/labels";
import { Photo } from "./photo";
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
// So viele Fotos stapelt ein Monat, der Rest steht als „+n“ darüber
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
 * Bestand und Ausgaben. Beim ersten Erfassen landet fast der ganze Schrank auf einem Tag. Dieser Grundstock steht deshalb
 * nur als Summe oben, sonst würde er alles andere überdecken. „Verlauf“ zeigt weiter alles als Linien.
 * Der Zeitraum gilt für alle drei Ansichten und bleibt beim Umschalten erhalten.
 */
export function GrowthChart({
  data,
  items,
  since,
  today,
}: {
  data: Point[];
  items: Record<string, ItemInfo>;
  /** Tag, an dem das erste Teil erfasst wurde */
  since: string;
  today: string;
}) {
  const [view, setView] = useState<View>("monate");
  const [range, setRange] = useState<RangeId>("alles");
  if (data.length === 0) return <p className="text-sm text-muted">Noch keine Daten.</p>;

  const sum = (list: Point[]) => list.reduce((s, p) => ({ count: s.count + p.count, spend: s.spend + p.spend }), { count: 0, spend: 0 });
  const end = [today, data.at(-1)!.date].sort().at(-1)!;
  // Zeiträume nur anbieten, wenn die Daten weiter zurückreichen
  const ranges = RANGES.filter((r) => r.months === 0 || startOf(r.id, end, false)! > data[0].date);
  const start = startOf(range, end, view === "monate");
  const inRange = data.filter((p) => p.date !== since && (!start || p.date >= start));
  const plus = sum(inRange);
  const all = sum(data);
  const added: Added[] = data.filter((p) => p.date !== since).flatMap((p) =>
    (p.ids ?? []).filter((id) => items[id]).map((id) => ({ id, date: p.date, info: items[id] })),
  );
  // Frühester Tag, den irgendein Zeitraum zeigt
  const earliest = [added[0]?.date ?? end, ...ranges.map((r) => startOf(r.id, end, true) ?? end)].sort()[0];
  const figures = [
    {
      title: start ? "Übriger Bestand" : "Grundstock",
      value: { count: all.count - plus.count, spend: all.spend - plus.spend },
      sign: "",
      bar: "bg-muted/40",
    },
    { title: "Neu", value: plus, sign: "+", bar: "bg-chart-1" },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full rounded-full bg-surface-2 p-1 text-sm sm:w-fit" role="group" aria-label="Darstellung">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className={`flex-1 rounded-full px-4 py-1 transition-colors ${view === v.id ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {v.label}
            </button>
          ))}
        </div>
        {ranges.length > 1 && (
          // Am Handy eine gleichmäßige Leiste über die volle Breite
          <div
            className="grid w-full gap-1 sm:flex sm:w-auto"
            style={{ gridTemplateColumns: `repeat(${ranges.length}, minmax(0, 1fr))` }}
            role="group"
            aria-label="Zeitraum"
          >
            {ranges.map((r) => (
              <button
                key={r.id}
                type="button"
                title={r.title}
                aria-label={r.title}
                aria-pressed={range === r.id}
                onClick={() => setRange(r.id)}
                className={`chip justify-center px-0! text-xs! sm:px-3! sm:text-sm! ${range === r.id ? "chip-active" : ""}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === "verlauf" ? (
        <TimelineChart data={data} items={items} today={today} range={range} />
      ) : (
        <>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded" aria-hidden>
            {figures.map((f) => f.value.count > 0 && <span key={f.bar} className={`transition-[flex-grow] ${MOVE} ${f.bar}`} style={{ flexGrow: f.value.count }} />)}
          </div>
          <dl className="mt-2 flex justify-between gap-4">
            {figures.map((f, i) => (
              <div key={f.title} className={i ? "text-right" : ""}>
                <dt className={`flex items-center gap-1.5 text-xs text-muted ${i ? "justify-end" : ""}`}>
                  <span className={`size-2 rounded-full ${f.bar}`} />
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
              <p className="text-sm text-muted">Außer dem Grundstock ist noch nichts dazugekommen.</p>
            ) : view === "monate" ? (
              <MonthStacks added={added} earliest={earliest} start={start ?? added[0].date} end={end} />
            ) : (
              <PurchaseDots added={added} from={time(start ?? added[0].date)} end={time(end)} />
            )}
          </div>
          <p className="mt-3 text-xs text-muted">
            Grundstock = alles mit dem Datum {formatDate(since)}, dem ersten Tag der Erfassung. Er steht nur in der Summe. Sonst zählt das
            Kaufdatum oder der Tag der Erfassung.{view === "monate" && start && " Gezeigt werden volle Kalendermonate."}
            {view === "monate" && " … = mehrere Monate ohne Käufe."}
          </p>
        </>
      )}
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
        return (
        // Monate außerhalb des Zeitraums fallen auf Breite 0 zusammen, die übrigen rücken nach
        <li
          key={m.key}
          inert={!open}
          title={gap ? `${gap} Monate ohne Käufe` : undefined}
          className={`flex basis-0 flex-col items-center overflow-hidden transition-[flex-grow,min-width,opacity] ${MOVE} ${!open ? "min-w-0 grow-0 opacity-0" : gap ? "min-w-5 grow-[0.5]" : "min-w-10.5 grow"}`}
          // Was am Ende links außerhalb liegt, würde beim Wachsen kurz durchs Bild rutschen: erst danach einblenden, sofort ausblenden
          style={outside.has(m.key) ? { transitionDuration: "600ms, 600ms, 0ms", transitionDelay: `0ms, 0ms, ${m.on ? 600 : 0}ms` } : undefined}
        >
          <div className={`flex w-full flex-col items-center justify-end gap-1 transition-[height] ${MOVE}`} style={{ height: `${tallest * 3.25 + 1.5}rem` }}>
            <span className={`text-sm tabular-nums ${m.list.length ? "font-medium" : "text-muted"}`}>
              {m.list.length ? `+${m.list.length}` : gap ? "" : "–"}
            </span>
            {m.list.slice(-STACK).reverse().map((a) => (
              <Link
                key={a.id}
                href={`/items/${a.id}`}
                title={`${a.info.name} · ${formatDate(a.date)} · ${a.info.price === undefined ? "ohne Preis" : euro(a.info.price)}`}
                aria-label={a.info.name}
                className="h-12 w-10 shrink-0 overflow-hidden rounded ring-1 ring-line transition-[scale] hover:scale-105"
              >
                <Thumb info={a.info} />
              </Link>
            ))}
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

function Thumb({ info }: { info: ItemInfo }) {
  return info.photo ? (
    <Photo src={info.photo} className="h-full w-full" />
  ) : (
    <span className="block h-full w-full" style={{ backgroundColor: swatch(info.color ?? "") }} />
  );
}

/** Jeder Kauf als Punkt in der Farbe des Teils: waagerecht das Datum, senkrecht der Preis. Antippen zeigt das Teil. */
function PurchaseDots({ added, from, end }: { added: Added[]; from: number; end: number }) {
  const [picked, setPicked] = useState<string | null>(null);
  // Etwas Luft vor dem ersten und nach dem letzten Punkt
  const pad = Math.max((end - from) * 0.03, DAY);
  const [start, stop] = [from - pad, end + pad];
  const visible = added.filter((a) => time(a.date) >= from);
  const top = Math.max(...(visible.length ? visible : added).map((a) => a.info.price ?? 0), 1);
  // Runder Höchstwert der Achse
  const unit = 10 ** Math.floor(Math.log10(top));
  const max = [1, 2, 3, 4, 5, 6, 8, 10].map((f) => f * unit).find((v) => v >= top)!;
  // Käufe vor dem Zeitraum warten unsichtbar knapp links vom Rand, sonst würde die Seite breiter
  const x = (t: number) => `${Math.max((t - start) / (stop - start), -0.03) * 100}%`;
  const current = visible.find((a) => a.id === picked) ?? visible.at(-1);

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative h-52 w-11 shrink-0 text-right text-xs tabular-nums text-muted" aria-hidden>
          {[1, 0.5, 0].map((s) => (
            <span key={s} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - s) * 100}%` }}>
              {euroShort(max * s)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52">
            {[1, 0.5, 0].map((s) => (
              <span key={s} className={`absolute inset-x-0 border-t border-line ${s ? "border-dashed" : ""}`} style={{ top: `${(1 - s) * 100}%` }} />
            ))}
            {added.map((a, i) => {
              // Mehrere Käufe an einem Tag nebeneinander, zur Mitte hin, damit nichts aus dem Diagramm ragt
              const t = time(a.date);
              const same = (added.slice(0, i).filter((b) => b.date === a.date).length % 5) * (t > (start + stop) / 2 ? -14 : 14);
              const height = `${Math.min((a.info.price ?? 0) / max, 1) * 100}%`;
              const on = a.id === current?.id;
              const inside = t >= from;
              return (
                <button
                  key={a.id}
                  type="button"
                  inert={!inside}
                  aria-pressed={on}
                  aria-label={`${a.info.name}, ${formatDate(a.date)}, ${a.info.price === undefined ? "ohne Preis" : euro(a.info.price)}`}
                  onClick={() => setPicked(a.id)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(a.id)}
                  onFocus={() => setPicked(a.id)}
                  className={`absolute bottom-0 h-full w-6 -translate-x-1/2 outline-none transition-[left,opacity] ${MOVE} ${on ? "z-10" : ""} ${inside ? "" : "opacity-0"}`}
                  style={{ left: `calc(${x(t)} + ${same}px)` }}
                >
                  <span
                    className={`absolute bottom-0 left-1/2 w-0.5 -translate-x-1/2 transition-[height,background-color] ${MOVE} ${on ? "bg-chart-2" : "bg-line"}`}
                    style={{ height }}
                  />
                  <span
                    className={`absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface ring-2 transition-[bottom,scale] ${MOVE} ${on ? "scale-125 ring-chart-2" : "ring-muted"}`}
                    style={{ bottom: height, backgroundColor: swatch(a.info.color ?? "") }}
                  />
                </button>
              );
            })}
          </div>
          <div className="relative mt-3 h-4 text-xs text-muted" aria-hidden>
            {ticks(start, stop).map((t) => (
              <span key={t.t} className={`absolute -translate-x-1/2 whitespace-nowrap transition-[left,opacity] starting:opacity-0 ${MOVE}`} style={{ left: x(t.t) }}>
                {t.text}
              </span>
            ))}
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
            <span className="text-xs text-muted">{fmtDate(time(current.date))}</span>
          </span>
          <span className="shrink-0 pr-1 text-sm tabular-nums">{current.info.price === undefined ? "ohne Preis" : euro(current.info.price)}</span>
        </Link>
      ) : (
        <p className="mt-3 text-sm text-muted">In diesem Zeitraum ist nichts dazugekommen.</p>
      )}
    </div>
  );
}
