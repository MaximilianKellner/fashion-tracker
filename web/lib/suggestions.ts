import { completeOutfit, differentParts, outfitSlots, scoreOutfit } from "@lib/outfit-match.mjs";
import { getItems, getOutfits } from "./data";
import { currentSeason, label } from "./labels";
import { shuffle } from "./sort";
import type { Item } from "./types";

/** Vorgeschlagenes Outfit: frisch gewürfelt oder (mit savedId) ein gespeichertes */
export type Pick = {
  savedId?: string;
  parts: Item[];
  name: string;
  rating?: number;
  score: ReturnType<typeof scoreOutfit>;
};

const HALF = 2;
// Neue Vorschläge sollen sich in so vielen Teilen von jedem gespeicherten und jedem schon gezeigten neuen Outfit
// unterscheiden. Findet sich nach MAX_TRIES Würfen nicht genug, reicht ein anderes Teil, damit die Anzahl stimmt.
const MIN_NEW = [2, 1];
const MAX_TRIES = 30;

/**
 * Ein Schwung „Vorschläge für heute“: 2 frisch gewürfelte Outfits (wie „Würfeln“ im Builder, für die aktuelle Jahreszeit)
 * und 2 zufällige gespeicherte. Gibt es keine gespeicherten mehr, die nicht in `seen` stehen, füllen neue den Rest auf.
 * Reihenfolge: neu, gespeichert, neu, gespeichert (eingeklappt sind am Handy nur die ersten zwei zu sehen).
 * seen: IDs schon gezeigter gespeicherter Outfits, shown: Item-IDs der gerade gezeigten neuen Outfits
 */
export async function suggestOutfits(seen: string[] = [], shown: string[][] = []): Promise<Pick[]> {
  const [outfits, items] = await Promise.all([getOutfits(), getItems()]);
  const byId = new Map(items.map((i) => [i.id, i]));
  const all = outfits.map((o) => ({ id: o.id, items: o.data.items, rating: o.data.rating }));

  const saved: Pick[] = shuffle(outfits.filter((o) => !seen.includes(o.id)))
    .slice(0, HALF)
    .map((o) => {
      const parts = o.data.items.map((id) => byId.get(id)).filter((i): i is Item => !!i);
      const score = scoreOutfit(parts, { outfits: all.filter((x) => x.id !== o.id), seasons: o.data.seasons });
      return { savedId: o.id, parts, name: o.data.name, rating: o.data.rating, score };
    });

  const season = currentSeason();
  const context = { outfits: all, seasons: [season] };
  const slots = outfitSlots([season]);
  const pool = items.filter((i) => i.data.status === "aktiv");
  const fresh: Pick[] = [];
  const used = [...shown];
  const wanted = 2 * HALF - saved.length;
  for (const min of MIN_NEW) {
    for (let tries = 0; fresh.length < wanted && tries < MAX_TRIES && pool.length; tries++) {
      const chosen = completeOutfit({}, pool, context, { slots, random: 1 }) as Record<string, Item | undefined>;
      const parts = slots.map((s) => chosen[s]).filter((i): i is Item => !!i);
      const ids = parts.map((p) => p.id);
      const isNew =
        all.every((o) => differentParts(ids, o.items) >= min) &&
        used.every((u) => differentParts(ids, u) >= min && differentParts(u, ids) >= min);
      if (parts.length < 2 || !isNew) continue;
      const name = [chosen.oberteil, chosen.hose].map((i) => i && label(i.data.colors?.[0])).filter(Boolean).join(" & ");
      used.push(ids);
      fresh.push({ parts, name: name || "Vorschlag", score: scoreOutfit(parts, context) });
    }
  }

  const rest = [...saved, ...fresh.slice(HALF)];
  return [fresh[0], rest[0], fresh[1], rest[1]].filter(Boolean);
}
