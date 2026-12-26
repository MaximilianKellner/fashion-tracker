import type { ReactNode } from "react";
import Link from "next/link";
import { getItems, getOutfits, getWishlist } from "@/lib/data";
import { computeStats } from "@lib/stats.mjs";
import { euro, formatDate, label } from "@/lib/labels";
import { ColorDot, photoUrl } from "@/components/item-card";
import { itemLook } from "@/lib/look";
import { ColorTreemap } from "@/components/color-treemap";
import { DateFixer, type DateFixItem } from "@/components/date-fixer";
import { GrowthChart } from "@/components/growth-chart";
import { SeasonSplit } from "@/components/season-split";
import { BrandBars, CategoryButterfly, YearColumns } from "@/components/stats-charts";

function Tile({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** Kachel im Bento-Raster. `className` legt die Spannweite fest; min-w-0, damit lange Inhalte die Spalte nicht verbreitern. */
function Card({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-4 ${className}`}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Farben als aufklappbare Liste unter dem Mosaik */
function ColorList({ data }: { data: Record<string, number> }) {
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer text-sm text-muted hover:text-ink">
        <span className="group-open:hidden">Als Liste anzeigen</span>
        <span className="hidden group-open:inline">Liste ausblenden</span>
      </summary>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
        {Object.entries(data).map(([color, n]) => (
          <li key={color} className="flex items-center gap-2">
            <ColorDot color={color} />
            <span className="min-w-0 flex-1 truncate">{label(color)}</span>
            <span className="tabular-nums text-muted">{n}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default async function StatsPage() {
  const [items, outfits, wishlist] = await Promise.all([getItems(), getOutfits(), getWishlist()]);
  const stats = computeStats(items, outfits, wishlist);
  const priced = stats.items.total - stats.value.itemsWithoutPrice;
  const unused = stats.outfits.itemsNotInAnyOutfit as string[];
  const noPrice = stats.value.idsWithoutPrice as string[];
  const byId = new Map(items.map((i) => [i.id, i]));

  // Name, Preis und Foto der Teile, die im Verlauf als Zugänge auftauchen (Liste unter dem Diagramm)
  const timelineItems = Object.fromEntries(
    (stats.timeline as { ids: string[] }[])
      .flatMap((d) => d.ids)
      .map((id) => byId.get(id))
      .filter((i) => i !== undefined)
      .map((i) => [i.id, { name: i.data.name, price: i.data.purchase?.price, photo: photoUrl(i), look: itemLook(i) }]),
  );

  const active = items.filter((i) => i.data.status === "aktiv");
  const today = new Date().toISOString().slice(0, 10);

  // Kaufdaten zum Nachtragen: ganz ohne Datum, oder mit dem Tag der Ersterfassung (dort meist nur eingetragen, nicht gekauft)
  const toFix = (list: typeof items): DateFixItem[] =>
    list.map((i) => ({ id: i.id, name: i.data.name, price: i.data.purchase?.price, photo: photoUrl(i), look: itemLook(i), date: i.data.purchase?.date ?? "" }));
  const undated = toFix(items.filter((i) => !i.data.purchase?.date));
  const captureDay = toFix(items.filter((i) => i.data.purchase?.date === stats.firstCaptured));
  const empty = <p className="text-sm text-muted">Noch keine Daten.</p>;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Statistik</h1>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Aktive Teile" value={String(stats.items.active)} sub={`${stats.items.total} insgesamt`} />
        <Tile
          label="Wert (aktiv)"
          value={euro(stats.value.totalActive)}
          sub={
            stats.value.itemsWithoutPrice ? (
              <a href="#ohne-preis" className="underline decoration-dotted underline-offset-2 hover:text-ink">
                {stats.value.itemsWithoutPrice} {stats.value.itemsWithoutPrice === 1 ? "Teil" : "Teile"} ohne Preis
              </a>
            ) : (
              `alle ${priced} mit Preis`
            )
          }
        />
        <Tile
          label="Outfits"
          value={String(stats.outfits.total)}
          sub={
            unused.length > 0 && stats.outfits.total > 0 ? (
              <a href="#kein-outfit" className="underline decoration-dotted underline-offset-2 hover:text-ink">
                {unused.length} {unused.length === 1 ? "Teil" : "Teile"} in keinem Outfit
              </a>
            ) : (
              `${unused.length} Teile in keinem Outfit`
            )
          }
        />
        <Tile label="Wunschliste" value={String(stats.wishlist.open)} sub={`offen · ${euro(stats.wishlist.openValue)}`} />
      </div>

      {/* Ab md zwei Spalten; Saisons und Verlauf brauchen die ganze Breite */}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Card title="Farben" className="flex flex-col">
          {Object.keys(stats.byColor).length === 0 ? (
            empty
          ) : (
            <>
              <ColorTreemap data={stats.byColor} />
              <ColorList data={stats.byColor} />
            </>
          )}
        </Card>
        <Card title="Kategorien und Wert">
          {active.length === 0 ? (
            empty
          ) : (
            <CategoryButterfly counts={stats.byCategory} values={stats.value.byCategory} averages={stats.value.averageByCategory} />
          )}
        </Card>
        <Card title="Saisons" className="md:col-span-2">{active.length === 0 ? empty : <SeasonSplit items={active.map((i) => ({ category: i.data.category, seasons: i.data.seasons }))} />}</Card>
        <Card title="Marken">
          {Object.keys(stats.byBrand).length === 0 ? empty : <BrandBars data={stats.byBrand} />}
        </Card>
        <Card title="Ausgaben pro Jahr" className="flex flex-col">
          {Object.keys(stats.value.spendByYear).length === 0 ? (
            <p className="text-sm text-muted">Noch keine Preise erfasst.</p>
          ) : (
            <YearColumns data={stats.value.spendByYear} allStatus={stats.items.total > stats.items.active} />
          )}
        </Card>
        <Card title="Bestand und Ausgaben" className="md:col-span-2">
          <GrowthChart
            data={stats.timeline}
            items={timelineItems}
            undated={undated.map((i) => i.id)}
            today={today}
          />
          {undated.length + captureDay.length > 0 && (
            <details className="mt-4 border-t border-line pt-3">
              <summary className="cursor-pointer text-sm font-medium text-accent hover:underline">
                {undated.length > 0
                  ? `${undated.length} ${undated.length === 1 ? "Teil" : "Teile"} ohne Kaufdatum: jetzt nachtragen`
                  : `${captureDay.length} ${captureDay.length === 1 ? "Kaufdatum" : "Kaufdaten"} prüfen`}
              </summary>
              {/* Sprungziel der Säule „ohne Datum“: Der Browser klappt die Liste dabei selbst auf */}
              <div id="kaufdaten" className="scroll-mt-24" />
              <DateFixer
                today={today}
                groups={[
                  { title: "Ohne Kaufdatum", hint: "Ein ungefähres Datum reicht, zum Beispiel der Monatsanfang.", items: undated },
                  {
                    title: "Datum vermutlich nur vom Erfassen",
                    hint: `Als Kaufdatum steht der ${formatDate(stats.firstCaptured)}, der erste Tag der Erfassung. Stimmt es, einfach stehen lassen.`,
                    items: captureDay,
                  },
                ]}
              />
            </details>
          )}
        </Card>
      </div>

      {[
        { id: "ohne-preis", title: "Ohne Preis", text: "Fehlen im Wert und in den Ausgaben pro Jahr.", ids: noPrice },
        { id: "kein-outfit", title: "In keinem Outfit", text: "Kandidaten für neue Kombinationen oder fürs Aussortieren.", ids: stats.outfits.total > 0 ? unused : [] },
      ].map(
        (s) =>
          s.ids.length > 0 && (
            <section key={s.id} id={s.id} className="mt-4 scroll-mt-20 rounded-xl border border-line bg-surface p-4">
              <h2 className="font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {s.ids.map((id) => (
                  <Link key={id} href={`/items/${id}`} className="chip">
                    {byId.get(id)?.data.name ?? id}
                  </Link>
                ))}
              </div>
            </section>
          ),
      )}
    </div>
  );
}
