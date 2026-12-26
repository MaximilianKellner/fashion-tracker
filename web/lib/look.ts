import { guessFromText } from "@lib/item-guess.mjs";
import type { Item, Wish } from "./types";

/** Art und Hauptfarbe für die Zeichnung, wenn ein Foto fehlt (components/placeholder.tsx) */
export const itemLook = ({ data }: Item) => ({ category: data.category, subcategory: data.subcategory, color: data.colors?.[0] });

/** Wünsche haben nur eine Kategorie: Unterkategorie und Farbe kommen aus dem Namen */
export function wishLook({ data }: Wish) {
  const guess = guessFromText(data.name);
  const fits = !data.category || !guess.category || guess.category === data.category;
  return { category: data.category ?? guess.category, subcategory: fits ? guess.subcategory : undefined, color: guess.colors?.[0] };
}
