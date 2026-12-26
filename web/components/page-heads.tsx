// Köpfe der Seiten (Titel, Buttons, Umschalter). Seite und Platzhalter (page-skeleton.tsx) benutzen dieselben Komponenten,
// damit beim Eintreffen des Inhalts nichts springt. Deshalb hier keine Serverimporte.
import Link from "next/link";
import type { ReactNode } from "react";
import { CATEGORY_VIEWS } from "@/lib/categories";
import { WISH_SORTS } from "@/lib/list-sorts";
import { sortChoices } from "@/lib/sort";
import { SortSelect } from "./sort-select";
import { ViewToggle } from "./view-toggle";

const TITLE = "text-2xl font-semibold tracking-tight";

export function WardrobeHead({ count, view }: { count: ReactNode; view: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h1 className={TITLE}>Kleiderschrank</h1>
        <p className="mt-1 text-sm text-muted">{count}</p>
      </div>
      <ViewToggle options={[...CATEGORY_VIEWS]} value={view} />
    </div>
  );
}

export function OutfitsHead() {
  return (
    <div className="flex items-center justify-between">
      <h1 className={TITLE}>Outfits</h1>
      <div className="flex gap-2">
        {/* Am Handy ausgeblendet: drei Buttons passen nicht neben den Titel */}
        <Link href="/outfits/new" className="btn-ghost max-sm:hidden">
          Aus Liste
        </Link>
        <Link href="/outfits/swipen" className="btn-ghost">
          Swipen
        </Link>
        <Link href="/outfits/builder" className="btn-primary">
          Outfit bauen
        </Link>
      </div>
    </div>
  );
}

/** Kasten „Vorschläge für heute“: Akzent-Rahmen und -Tönung, damit er sich klar von der Liste darunter abhebt */
/** Kasten „Vorschläge für heute“; children: Zeilen im PICKS_GRID, more: Knöpfe zum Aus- und Einklappen */
export function OutfitPicks({ action, more, children }: { action: ReactNode; more: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-4 rounded-2xl border border-accent/50 bg-accent/10 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <span aria-hidden className="text-accent">✦</span>
          Vorschläge für heute
        </h2>
        {action}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
      {more}
    </section>
  );
}

/** Ein Schwung Vorschläge (4 Karten): 2×2 am Handy, eine Zeile am PC */
export const PICKS_GRID = "grid grid-cols-2 gap-3 md:grid-cols-4";
// Am PC stehen die neuen vorn: neu, gespeichert, neu, gespeichert wird zu neu, neu, gespeichert, gespeichert
export const PICK_ORDER = ["md:order-1", "md:order-3", "md:order-2", "md:order-4"];

/** Raster der Karten in Kleiderschrank, Outfits und Wunschliste */
export const CARD_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";

export function WishlistHead() {
  return (
    <div className="flex items-center justify-between">
      <h1 className={TITLE}>Wunschliste</h1>
      <Link href="/wishlist/new" className="btn-primary">
        Neuer Wunsch
      </Link>
    </div>
  );
}

export function WishlistBar({ summary, sort, view }: { summary: ReactNode; sort: string; view: string }) {
  return (
    <div className="mt-2 flex items-center justify-between gap-3">
      <span className="min-w-0 text-sm text-muted">{summary}</span>
      {/* items-stretch: der Umschalter übernimmt die Höhe der Sortierung */}
      <div className="flex items-stretch gap-2">
        <SortSelect options={sortChoices(WISH_SORTS)} value={sort} />
        <ViewToggle options={[...CATEGORY_VIEWS]} value={view} />
      </div>
    </div>
  );
}

export function ProfileHead() {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className={TITLE}>Profil</h1>
      <Link href="/profile/edit" className="btn-primary">
        Bearbeiten
      </Link>
    </div>
  );
}

export function RecommendationsHead() {
  return (
    <div>
      <h1 className={TITLE}>Empfehlungen</h1>
      <p className="mt-1 text-sm text-muted">
        Outfit-Ideen, Kaufberatung und Analysen von Claude, deinem Stilberater, und unten die Farben, die deinem Schrank fehlen.
      </p>
    </div>
  );
}

export function BuilderHead({ title = "Outfit-Builder" }: { title?: string }) {
  return (
    <>
      <h1 className={`mb-1 ${TITLE}`}>{title}</h1>
      <p className="mb-4 text-sm text-muted">
        Wähle einen Platz und ein Teil. Die Vorschläge sortieren sich live danach, wie gut Farben, Formalität und Saison zum Rest passen.
      </p>
    </>
  );
}

/** Kopf der Formulare „Neues Teil“ und „Neuer Wunsch“ */
export function NewEntryHead({ title }: { title: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className={TITLE}>{title}</h1>
      {/* Für Shops, die den Abruf per Link blockieren. Nur am PC, dort lässt sich das Lesezeichen in die Leiste ziehen */}
      <Link href="/bookmarklet" className="btn-ghost hidden shrink-0 px-3 py-1.5 text-sm sm:inline-flex">
        Per Lesezeichen holen
      </Link>
    </div>
  );
}
