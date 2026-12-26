// Sortier-Optionen der drei Listen, je mit dem Standard zuerst. Eigene Datei, weil die Seiten damit sortieren und der
// Platzhalter beim Laden (page-skeleton.tsx) dieselbe Auswahl zeigt.
import type { Item, Outfit, Wish } from "./types";
import { basicSorts, byId, byNumber, type SortOption } from "./sort";

/** Kleiderschrank: innerhalb jeder Kategorie, zuletzt erfasste Teile zuerst */
export const ITEM_SORTS: SortOption<Item>[] = [
  ...basicSorts<Item>((i) => i.data.name, true),
  { id: "preis-ab", label: "Teuerste zuerst", compare: (a, b) => byNumber(a.data.purchase?.price, b.data.purchase?.price, -1) || byId(a, b) },
  { id: "preis-auf", label: "Günstigste zuerst", compare: (a, b) => byNumber(a.data.purchase?.price, b.data.purchase?.price, 1) || byId(a, b) },
];

type ScoredOutfit = Outfit & { score: { score: number } | null };

/** Outfits: nach Erstellung */
export const OUTFIT_SORTS: SortOption<ScoredOutfit>[] = [
  ...basicSorts<ScoredOutfit>((o) => o.data.name),
  { id: "punkte", label: "Beste Punktzahl", compare: (a, b) => byNumber(a.score?.score, b.score?.score, -1) || byId(a, b) },
  { id: "sterne", label: "Meiste Sterne", compare: (a, b) => byNumber(a.data.rating, b.data.rating, -1) || byId(a, b) },
];

/** Wunschliste: hohe Priorität zuerst (1 = hoch, ohne Angabe mittel) */
export const WISH_SORTS: SortOption<Wish>[] = [
  { id: "prioritaet", label: "Priorität", compare: (a, b) => (a.data.priority ?? 2) - (b.data.priority ?? 2) || byId(a, b) },
  ...basicSorts<Wish>((w) => w.data.name),
  { id: "preis-auf", label: "Günstigste zuerst", compare: (a, b) => byNumber(a.data.price, b.data.price, 1) || byId(a, b) },
  { id: "preis-ab", label: "Teuerste zuerst", compare: (a, b) => byNumber(a.data.price, b.data.price, -1) || byId(a, b) },
];
