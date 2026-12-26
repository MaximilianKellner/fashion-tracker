"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, ViewTransition, type ReactNode } from "react";
import { CATEGORY_ORDER } from "@/lib/categories";
import { currentSeason, label } from "@/lib/labels";
import { ITEM_SORTS, OUTFIT_SORTS } from "@/lib/list-sorts";
import { sortChoices } from "@/lib/sort";
import { SEASONS } from "@lib/schema.mjs";
import { FilterButton, FilterPanel } from "./filter-panel";
import { Pencil, ShoppingBag, Trash2 } from "./icons";
import { itemTransition } from "./item-card";
import {
  BuilderHead,
  CARD_GRID,
  NewEntryHead,
  OutfitPicks,
  OutfitsHead,
  PICKS_GRID,
  ProfileHead,
  RecommendationsHead,
  WardrobeHead,
  WishlistBar,
  WishlistHead,
} from "./page-heads";
import { MorePicks } from "./outfit-suggestions";
import { QuestionForm } from "./question-form";
import { RerollButton } from "./reroll-button";
import { SearchField } from "./search-field";
import { SortSelect } from "./sort-select";

/**
 * Platzhalter, der beim Seitenwechsel sofort erscheint, bis der Server den Inhalt schickt (app/loading.tsx).
 * Alles, was ohne Daten feststeht (Titel, Buttons, Suche, Sortierung), ist schon echt; nur Daten sind graue Flächen mit
 * denselben Maßen wie der Inhalt. Links funktionieren sofort, Eingaben sind bis zum Inhalt gesperrt (inert), weil sie
 * beim Austausch verloren gingen.
 * path nur für die Demo (/demo/ladeansichten), sonst zählt die Adresse.
 */
export function PageSkeleton({ path }: { path?: string }) {
  const current = usePathname();
  const pathname = path ?? current;
  return (
    // Blendet aus, sobald der Inhalt da ist (globals.css `.swap`)
    <ViewTransition exit="swap" default="none">
      <div data-page-skeleton role="status" aria-label="Seite wird geladen">
        {skeletonFor(pathname)}
      </div>
    </ViewTransition>
  );
}

function skeletonFor(pathname: string): ReactNode {
  switch (pathname) {
    case "/":
      return <WardrobeSkeleton />;
    case "/outfits":
      return <OutfitsSkeleton />;
    case "/outfits/builder":
      return <BuilderSkeleton />;
    case "/outfits/swipen":
      return <SwipeSkeleton />;
    case "/wishlist":
      return <WishlistSkeleton />;
    case "/empfehlungen":
      return <RecommendationsSkeleton />;
    case "/stats":
      return <StatsSkeleton />;
    case "/profile":
      return <ProfileSkeleton />;
    case "/items/new":
      return <FormSkeleton head={<NewEntryHead title="Neues Teil" />} boxes={["h-[138px]", "h-[257px] sm:pointer-fine:h-[170px]", "h-[1148px] sm:pointer-fine:h-[858px]"]} />;
    case "/wishlist/new":
      return <FormSkeleton head={<NewEntryHead title="Neuer Wunsch" />} boxes={["h-[138px]", "h-[193px] sm:pointer-fine:h-[136px]", "h-[682px]"]} />;
  }
  const itemId = pathname.match(/^\/items\/([^/]+)$/)?.[1];
  if (itemId) return <ItemSkeleton id={itemId} />;
  const outfitId = pathname.match(/^\/outfits\/([^/]+)$/)?.[1];
  if (outfitId && outfitId !== "new") return <OutfitSkeleton id={outfitId} />;
  return (
    <FormSkeleton
      wide={pathname === "/profile/edit" || pathname === "/papierkorb"}
      head={
        <div className="mb-4 text-2xl">
          <Bar className="w-56" />
        </div>
      }
    />
  );
}

// ---------- Bausteine ----------

const PULSE = "motion-safe:animate-pulse";
const times = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Fläche, z. B. statt eines Fotos */
const Box = ({ className = "" }: { className?: string }) => <div className={`${PULSE} bg-surface-2 ${className}`} />;

/** Graue Textzeile: so hoch wie eine echte Zeile in der Schriftgröße drumherum */
const Bar = ({ className }: { className: string }) => (
  <span className={`${PULSE} inline-block h-[0.7em] max-w-full rounded-full bg-surface-2 ${className}`} />
);

/** Karte aus Kleiderschrank (ItemCard) bzw. Outfits (OutfitTile) */
function CardSkeleton({ photo, gap = "mt-1", className = "" }: { photo: string; gap?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-surface ${className}`}>
      <Box className={photo} />
      <div className="p-2.5">
        <div className="text-sm">
          <Bar className="w-4/5" />
        </div>
        <div className={`${gap} text-xs`}>
          <Bar className="w-1/2" />
        </div>
      </div>
    </div>
  );
}

/** Überschrift einer Kategorie-Gruppe und ihre Karten */
function GroupSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4">
      <div className="mb-2 text-lg">
        <Bar className="w-40" />
      </div>
      <div className={CARD_GRID}>{children}</div>
    </div>
  );
}

const Panel = ({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) => (
  <section className={`min-w-0 rounded-xl border border-line bg-surface p-4 ${className}`}>
    <h2 className="mb-3 font-semibold">{title}</h2>
    {children}
  </section>
);

// Filter-Chips, deren Beschriftung erst mit den Daten feststeht (nur zu sehen, wenn das Panel aufgeklappt bleibt)
const blankChips = (n: number) => times(n).map((i) => ({ href: `#${i}`, text: "\u00a0".repeat(10), active: false }));
const namedChips = (values: readonly string[]) => values.map((v) => ({ href: `#${v}`, text: label(v), active: false }));

const COMMON_CATEGORIES = CATEGORY_ORDER.filter((c) => !["kleid", "sport", "unterwaesche"].includes(c));

// ---------- Seiten ----------

function WardrobeSkeleton() {
  return (
    <div>
      <div inert>
        <WardrobeHead count={<Bar className="w-16" />} view="liste" />
        <FilterPanel
          rows={[
            { title: "Kategorie", chips: namedChips(COMMON_CATEGORIES) },
            { title: "Saison", chips: namedChips(SEASONS) },
            { title: "Farbe", chips: blankChips(25) },
          ]}
          active={0}
          resetHref="/"
          toolbarClassName="mt-4"
        >
          <div className="flex basis-full sm:basis-0 sm:flex-1">
            <SearchField suggestions={[]} />
          </div>
          <FilterButton count={0} />
          <div className="ml-auto flex">
            <SortSelect options={sortChoices(ITEM_SORTS)} value={ITEM_SORTS[0].id} />
          </div>
        </FilterPanel>
      </div>
      <GroupSkeleton>
        {times(8).map((i) => (
          <CardSkeleton key={i} photo="aspect-[3/4]" />
        ))}
      </GroupSkeleton>
    </div>
  );
}

function OutfitsSkeleton() {
  return (
    <div>
      <OutfitsHead />
      <div inert>
        <OutfitPicks action={<RerollButton />} more={<MorePicks />}>
          <div className={PICKS_GRID}>
            {["", "", "max-md:hidden", "max-md:hidden"].map((show, i) => (
              <CardSkeleton key={i} photo="aspect-square" gap="mt-0.5" className={show} />
            ))}
          </div>
        </OutfitPicks>
        <FilterPanel
          rows={[
            { title: "Saison", chips: namedChips(SEASONS) },
            { title: "Farbe", chips: blankChips(25) },
          ]}
          active={0}
          resetHref="/outfits"
          toolbarClassName="mt-8"
        >
          <h2 className="flex basis-full items-baseline gap-2 self-center text-lg font-semibold sm:mr-auto sm:basis-auto">Deine Outfits</h2>
          <FilterButton count={0} />
          <div className="ml-auto flex sm:ml-0">
            <SortSelect options={sortChoices(OUTFIT_SORTS)} value={OUTFIT_SORTS[0].id} />
          </div>
        </FilterPanel>
        <div className={`mt-4 ${CARD_GRID}`}>
          {times(8).map((i) => (
            <CardSkeleton key={i} photo="aspect-square" gap="mt-0.5" />
          ))}
        </div>
      </div>
    </div>
  );
}

function WishlistSkeleton() {
  const button = "btn-ghost flex-1 justify-center px-2 py-2";
  return (
    <div>
      <WishlistHead />
      <div inert>
        <WishlistBar 
          // Am Handy bricht die Zeile neben Sortierung und Umschalter um
          summary={
            <>
              <Bar className="w-16" /> <br className="sm:hidden" />
              <Bar className="w-14" />
            </>
          }
          sort="prioritaet" view="liste" />
        <GroupSkeleton>
          {times(8).map((i) => (
            <div key={i} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <Box className="aspect-[3/4]" />
              <div className="flex flex-1 flex-col p-2.5">
                <div className="text-sm leading-snug">
                  <Bar className="w-full" />
                  <Bar className="w-2/3" />
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    <Bar className="w-16" />
                  </span>
                  <span>
                    <Bar className="w-12" />
                  </span>
                </div>
                <div className="mt-auto flex gap-1.5 pt-2.5 text-sm">
                  {[ShoppingBag, Pencil].map((Icon, n) => (
                    <span key={n} className={button}>
                      <Icon className="size-4" />
                    </span>
                  ))}
                  <span className="btn bg-danger px-2.5 py-2 text-white hover:opacity-90 dark:text-[#141311]">
                    <Trash2 className="size-4" />
                  </span>
                </div>
                <span className="btn-primary mt-1.5 w-full justify-center py-1.5 text-sm">Gekauft</span>
              </div>
            </div>
          ))}
        </GroupSkeleton>
      </div>
    </div>
  );
}

// Plätze wie auf der Bühne des Builders (outfit-builder.tsx), Spalte für Spalte
const STAGE = [
  [["Kopf", "aspect-square"], ["Darunter", "aspect-[3/4]"], ["Accessoire", "aspect-square"]],
  [["Oberteil", "aspect-[4/5]"], ["Hose", "aspect-[3/4]"], ["Schuhe", "aspect-[4/3]"]],
  [["Jacke", "aspect-[3/4]"]],
];

function BuilderSkeleton() {
  const season = currentSeason();
  return (
    <div>
      <BuilderHead />
      <div inert className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-surface p-3 lg:self-start">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)] gap-2">
            {STAGE.map((column, i) => (
              <div key={i} className="space-y-2">
                {column.map(([name, shape]) => (
                  <div
                    key={name}
                    className={`flex items-center justify-center rounded-xl border-2 border-dashed border-line p-1 text-center text-xs text-muted ${shape} ${name === "Oberteil" ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
                  >
                    + {name}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3 text-sm text-muted">Noch leer</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="btn-primary py-1.5 text-sm">Auffüllen</span>
            <span className="btn-ghost py-1.5 text-sm">Würfeln</span>
          </div>
        </div>
        <div>
          <div className="-mx-4 flex gap-2 overflow-x-hidden px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {["Oberteil", "Hose", "Schuhe", "Jacke", "Darunter", "Kopf", "Accessoire"].map((s, i) => (
              <span key={s} className={`chip shrink-0 ${i === 0 ? "chip-active" : ""}`}>
                {s}
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Saison:</span>
            <span className="chip py-0.5">Egal</span>
            {SEASONS.map((s) => (
              <span key={s} className={`chip py-0.5 ${s === season ? "chip-active" : ""}`}>
                {label(s)}
              </span>
            ))}
          </div>
          <div className="mt-3 flex">
            <SearchField suggestions={[]} />
          </div>
          <div className="mt-3">
            <div className="mb-1.5 text-sm text-muted">Farbe</div>
            <div className="flex flex-wrap gap-1">
              {times(23).map((i) => (
                <span key={i} className="flex size-9 items-center justify-center">
                  <Box className="size-6 rounded-full" />
                </span>
              ))}
            </div>
          </div>
          <div className="mb-2 mt-4 text-sm">
            <Bar className="w-64" />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
            {times(10).map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border-2 border-transparent bg-surface">
                <Box className="aspect-[3/4]" />
                <div className="p-1.5 text-xs">
                  <Bar className="w-4/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SwipeSkeleton() {
  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Swipen</h1>
      <p className="mb-3 text-sm text-muted">
        Worauf hast du heute Lust? Rechts: gern, links: heute nicht. Nach ein paar Swipes bekommst du zwei Outfits. Diese Runde wird nicht
        gespeichert.
      </p>
      <div className="mb-2 h-[22px] text-xs">
        <Bar className="w-12" />
      </div>
      <Box className="h-[min(52svh,32rem)] min-h-64 rounded-2xl" />
      <div className="mt-4 flex items-center justify-center gap-3">
        {["h-10 w-10", "h-14 w-14", "h-14 w-14"].map((size, i) => (
          <Box key={i} className={`rounded-full ${size}`} />
        ))}
      </div>
    </div>
  );
}

function RecommendationsSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <RecommendationsHead />
      <div inert>
        <QuestionForm />
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-muted">Von Claude</h2>
        <div className="space-y-3">
          {times(3).map((i) => (
            <div key={i} className="rounded-xl border border-line bg-surface p-4">
              <Bar className="w-3/4" />
              <div className="mt-1 text-xs">
                <Bar className="w-1/3" />
              </div>
              <div className="mt-2 text-sm">
                <Bar className="w-full" />
                <Bar className="w-5/6" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function StatsSkeleton() {
  const bars = (n: number) => (
    <div className="space-y-2.5">
      {times(n).map((i) => (
        <div key={i}>
          <div className="text-sm">
            <Bar className="w-24" />
          </div>
          <Box className="mt-1 h-2 rounded" />
        </div>
      ))}
    </div>
  );
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Statistik</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {["Aktive Teile", "Wert (aktiv)", "Outfits", "Wunschliste"].map((t) => (
          <div key={t} className="rounded-xl border border-line bg-surface p-4">
            <div className="text-sm text-muted">{t}</div>
            <div className="mt-1 text-2xl">
              <Bar className="w-20" />
            </div>
            <div className="mt-0.5 text-xs">
              <Bar className="w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <Panel title="Farben" className="flex flex-col md:col-span-2 lg:row-span-2">
          <Box className="min-h-[292px] flex-1 rounded-lg" />
        </Panel>
        <Panel title="Kategorien" className="lg:col-span-2">
          {bars(5)}
        </Panel>
        <Panel title="Wert pro Kategorie" className="lg:col-span-2">
          {bars(5)}
        </Panel>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ProfileHead />
      <Panel title="Typ & Farben">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          {times(4).map((i) => (
            <div key={i}>
              {["w-16", "w-24", "w-20"].map((w) => (
                <div key={w}>
                  <Bar className={w} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-3">
          {[12, 7, 2].map((colors) => (
            <div key={colors}>
              <div className="text-sm">
                <Bar className="w-48" />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {times(colors).map((n) => (
                  <Box key={n} className="h-[34px] w-[92px] rounded-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Körpermaße">
        <Box className="h-[415px] rounded-lg sm:h-[562px]" />
      </Panel>
      <Panel title="Größen">
        <div className="text-sm">
          <Bar className="w-56" />
        </div>
      </Panel>
    </div>
  );
}

/** Formulare und alles ohne eigenen Platzhalter; `boxes`: Höhen der Karten (Foto-Block wie in photo-picker.tsx) */
function FormSkeleton({ head, wide = false, boxes = ["h-64", "h-72", "h-40"] }: { head: ReactNode; wide?: boolean; boxes?: string[] }) {
  return (
    <div className={`mx-auto ${wide ? "max-w-3xl" : "max-w-2xl"}`}>
      {head}
      <div className="space-y-4">
        {boxes.map((h) => (
          <Box key={h} className={`rounded-xl ${h}`} />
        ))}
      </div>
    </div>
  );
}

function OutfitSkeleton({ id }: { id: string }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-2xl">
            <Bar className="w-3/4" />
          </div>
          <div className="mt-1">
            <Bar className="w-1/2" />
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href={`/outfits/builder?outfit=${id}`} className="btn-ghost">
            Im Builder
          </Link>
          <Link href={`/outfits/${id}/edit`} className="btn-ghost">
            Bearbeiten
          </Link>
        </div>
      </div>
      <div className={`mt-4 ${CARD_GRID}`}>
        {times(4).map((i) => (
          <CardSkeleton key={i} photo="aspect-[3/4]" />
        ))}
      </div>
    </div>
  );
}

/**
 * Detailseite: Zeigt gleich das Foto, das auf der vorigen Seite schon geladen war, damit die angetippte Karte ohne
 * Warten zum großen Foto wird. Beim Rendern steht die vorige Seite noch im Dokument.
 */
function ItemSkeleton({ id }: { id: string }) {
  const [src] = useState(() =>
    typeof document === "undefined" ? null : (document.querySelector(`main img[src^="/photos/${CSS.escape(id)}/"]`)?.getAttribute("src") ?? null),
  );
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <ViewTransition name={itemTransition(id)} share="morph" default="none">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="w-full rounded-xl border border-line" />
        ) : (
          <Box className="aspect-[3/4] rounded-xl" />
        )}
      </ViewTransition>
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-2xl">
              <Bar className="w-3/4" />
            </div>
            <div className="mt-1">
              <Bar className="w-1/2" />
            </div>
          </div>
          <Link href={`/items/${id}/edit`} className="btn-ghost shrink-0">
            Bearbeiten
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {["w-20", "w-24", "w-20"].map((w, i) => (
            <Box key={i} className={`h-[30px] rounded-full ${w}`} />
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-line bg-surface px-4 py-1">
          {times(6).map((i) => (
            <div key={i} className="flex justify-between gap-4 border-b border-line py-2 text-sm last:border-0">
              <span>
                <Bar className="w-20" />
              </span>
              <span>
                <Bar className="w-28" />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
