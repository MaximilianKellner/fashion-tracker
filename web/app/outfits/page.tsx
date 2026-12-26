import { ViewTransition } from "react";
import { getItems, getOutfits } from "@/lib/data";
import { label } from "@/lib/labels";
import { suggestOutfits } from "@/lib/suggestions";
import { scoreOutfit } from "@lib/outfit-match.mjs";
import { OutfitSuggestions } from "@/components/outfit-suggestions";
import { OutfitTile } from "@/components/outfit-tile";
import { SortSelect } from "@/components/sort-select";
import { CARD_GRID, OutfitsHead } from "@/components/page-heads";
import { FilterButton, FilterPanel, toggleHref, withParams } from "@/components/filter-panel";
import { SEASONS } from "@lib/schema.mjs";
import { OUTFIT_SORTS } from "@/lib/list-sorts";
import { pickSort, sortChoices } from "@/lib/sort";
import type { Item, Outfit } from "@/lib/types";

type Card = Outfit & { parts: Item[]; score: ReturnType<typeof scoreOutfit> };

export default async function OutfitsPage({ searchParams }: PageProps<"/outfits">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filters = { sort: one(sp.sort), color: one(sp.color), season: one(sp.season) };
  const sort = pickSort(OUTFIT_SORTS, filters.sort);
  const [outfits, items, picks] = await Promise.all([getOutfits(), getItems(), suggestOutfits()]);
  const byId = new Map(items.map((i) => [i.id, i]));
  const saved = outfits.map((o) => ({ id: o.id, items: o.data.items, rating: o.data.rating }));
  // Bewertung wie im Builder (mit den Saisons des Outfits); das Outfit selbst zählt nicht als „schon zusammen getragen“
  const scoreOf = (id: string, parts: Item[], seasons?: string[]) =>
    scoreOutfit(parts, { outfits: saved.filter((o) => o.id !== id), seasons });
  const cards: Card[] = outfits
    .map((o) => {
      const parts = o.data.items.map((id) => byId.get(id)).filter((i): i is Item => !!i);
      return { ...o, parts, score: scoreOf(o.id, parts, o.data.seasons) };
    })
    .sort(sort.compare);

  // Saisons eines Outfits: die gespeicherten, sonst die, zu denen alle Teile passen (Teile ohne Saison passen immer)
  const seasonsOf = (o: Card) =>
    o.data.seasons?.length ? o.data.seasons : SEASONS.filter((s) => o.parts.every((p) => !p.data.seasons?.length || p.data.seasons.includes(s)));
  const shown = cards.filter(
    (o) =>
      (!filters.color || o.parts.some((p) => p.data.colors?.includes(filters.color!))) &&
      (!filters.season || seasonsOf(o).includes(filters.season)),
  );
  const colors = [...new Set(cards.flatMap((o) => o.parts.flatMap((p) => p.data.colors ?? [])))].sort();
  const activeFilters = [filters.color, filters.season].filter(Boolean).length;
  const chip = (key: "color" | "season", value: string, color?: string) => ({
    href: toggleHref("/outfits", filters, key, value),
    text: label(value),
    color,
    active: filters[key] === value,
  });

  return (
    <div>
      <OutfitsHead />

      {picks.length > 0 && <OutfitSuggestions initial={picks} />}

      {outfits.length > 1 && (
        // Kopf der eigenen Outfits: Titel mit Anzahl, Filter und Sortierung; Zurücksetzen behält die Sortierung
        <FilterPanel
          rows={[
            { title: "Saison", chips: SEASONS.map((x) => chip("season", x)) },
            { title: "Farbe", chips: colors.map((c) => chip("color", c, c)) },
          ]}
          active={activeFilters}
          resetHref={withParams("/outfits", { sort: filters.sort })}
          toolbarClassName="mt-8"
        >
          {/* Am Handy steht der Titel allein, darunter Filter links und Sortierung rechts */}
          <h2 className="flex basis-full items-baseline gap-2 self-center text-lg font-semibold sm:mr-auto sm:basis-auto">
            Deine Outfits
            <span className="text-sm font-normal text-muted">
              {shown.length === cards.length ? cards.length : `${shown.length} von ${cards.length}`}
            </span>
          </h2>
          <FilterButton count={activeFilters} />
          <div className="ml-auto flex sm:ml-0">
            <SortSelect options={sortChoices(OUTFIT_SORTS)} value={sort.id} />
          </div>
        </FilterPanel>
      )}

      {outfits.length === 0 ? (
        <div className="mx-auto max-w-md py-16 text-center text-muted">
          <p>Noch keine Outfits gespeichert.</p>
          <p className="mt-2">
            Stell eins selbst zusammen oder frag Claude im Repo mit <code>/outfit büro</code> nach Vorschlägen.
          </p>
        </div>
      ) : (
        // Neue Filter oder Sortierung: Liste blendet über (globals.css `.swap`)
        <ViewTransition key={JSON.stringify(filters)} enter="swap" exit="swap" default="none">
        {shown.length === 0 ? (
        <p className="py-12 text-center text-muted">Keine Outfits für diese Filter.</p>
      ) : (
        <div className={`mt-4 ${CARD_GRID}`}>
          {shown.map((o) => (
            <OutfitTile
              key={o.id}
              href={`/outfits/${o.id}`}
              parts={o.parts}
              score={o.score}
              name={o.data.name}
              meta={[label(o.data.occasion), o.data.source === "claude" ? "von Claude" : ""].filter(Boolean).join(" · ")}
              rating={o.data.rating}
            />
          ))}
        </div>
        )}
        </ViewTransition>
      )}
    </div>
  );
}
