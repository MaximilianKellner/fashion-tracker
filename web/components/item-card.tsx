import Link from "next/link";
import { ViewTransition } from "react";
import { label, swatch } from "@/lib/labels";
import { normalizeBrand } from "@lib/brands.mjs";
import type { Item } from "@/lib/types";
import { Photo } from "./photo";

/**
 * Name für den Übergang eines Teils (globals.css `.morph`): Die ganze Karte gleitet bei neuer Ansicht, Filter oder
 * Sortierung an ihren neuen Platz und wird beim Öffnen zum großen Foto auf der Detailseite.
 */
export const itemTransition = (id: string) => `item-${id}`;

/** Erstes Foto eines Teils oder null (ohne Serverimport, damit auch Client-Komponenten es nutzen können) */
export const photoUrl = (item: Item) => item.photoUrls[0] ?? null;

export function ColorDot({ color, size = "h-3 w-3" }: { color: string; size?: string }) {
  return (
    <span
      title={label(color)}
      className={`inline-block shrink-0 rounded-full border border-black/15 ${size}`}
      style={{ backgroundColor: swatch(color) }}
    />
  );
}

export function ItemThumb({ item, className = "" }: { item: Item; className?: string }) {
  const src = photoUrl(item);
  return src ? (
    <Photo thumb="m" src={src} alt={item.data.name} className={`h-full w-full ${className}`} />
  ) : (
    <div className={`flex h-full w-full items-center justify-center bg-surface-2 ${className}`}>
      <ColorDot color={item.data.colors?.[0] ?? ""} size="h-8 w-8" />
    </div>
  );
}

export function ItemCard({ item }: { item: Item }) {
  const { data } = item;
  return (
    <ViewTransition name={itemTransition(item.id)} share="morph" default="none">
      <Link href={`/items/${item.id}`} className="card-lift group block overflow-hidden rounded-xl border border-line bg-surface">
        <div className="relative aspect-[3/4] overflow-hidden">
          <ItemThumb item={item} className="transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
          {data.status !== "aktiv" && (
            <span className="absolute left-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs text-muted">{label(data.status)}</span>
          )}
        </div>
        <div className="p-2.5">
          <div className="truncate text-sm font-medium">{data.name}</div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            {data.colors?.slice(0, 4).map((c) => <ColorDot key={c} color={c} />)}
            <span className="truncate">{[normalizeBrand(data.brand), label(data.subcategory ?? data.category)].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
      </Link>
    </ViewTransition>
  );
}
