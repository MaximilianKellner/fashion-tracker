// Kennzahlen zum Kleiderschrank, genutzt von scripts/stats.mjs und der Website.

import { brandNames } from './brands.mjs';

export function computeStats(items, outfits, wishlist) {
  const active = items.filter((i) => i.data.status === 'aktiv');
  const count = (list, key) => {
    const result = {};
    for (const i of list) {
      const values = [i.data[key]].flat().filter(Boolean);
      for (const v of values) result[v] = (result[v] ?? 0) + 1;
    }
    return Object.fromEntries(Object.entries(result).sort((a, b) => b[1] - a[1]));
  };

  const brandName = brandNames(items.map((i) => i.data.brand));

  const valueByCategory = {};
  const pricedByCategory = {};
  const spendByYear = {};
  let totalValue = 0;
  const withoutPrice = [];
  for (const i of items) {
    const price = i.data.purchase?.price;
    if (typeof price !== 'number') {
      withoutPrice.push(i.id);
      continue;
    }
    if (i.data.status === 'aktiv') {
      totalValue += price;
      valueByCategory[i.data.category] = (valueByCategory[i.data.category] ?? 0) + price;
      pricedByCategory[i.data.category] = (pricedByCategory[i.data.category] ?? 0) + 1;
    }
    const year = String(i.data.purchase?.date ?? '').slice(0, 4) || 'unbekannt';
    spendByYear[year] = (spendByYear[year] ?? 0) + price;
  }

  // Teile, die in keinem gespeicherten Outfit vorkommen
  const used = new Set(outfits.flatMap((o) => o.data.items ?? []));
  const notInOutfit = active.filter((i) => !used.has(i.id)).map((i) => i.id);

  return {
    items: { total: items.length, active: active.length, byStatus: count(items, 'status') },
    byCategory: count(active, 'category'),
    byColor: count(active, 'colors'),
    bySeason: count(active, 'seasons'),
    byBrand: count(active.map((i) => ({ data: { brand: brandName(i.data.brand) } })), 'brand'),
    value: {
      totalActive: round(totalValue),
      byCategory: mapValues(valueByCategory, round),
      // Durchschnitt nur über Teile mit Preis
      averageByCategory: Object.fromEntries(
        Object.entries(valueByCategory).map(([c, v]) => [c, round(v / pricedByCategory[c])]),
      ),
      spendByYear: mapValues(spendByYear, round),
      itemsWithoutPrice: withoutPrice.length,
      idsWithoutPrice: withoutPrice,
    },
    timeline: timeline(items),
    // Erster Tag der Erfassung (aus den IDs): Alles mit diesem Datum ist Grundstock, kein Einzelkauf
    firstCaptured: items.map((i) => i.id.match(/^\d{4}-\d{2}-\d{2}/)?.[0]).filter(Boolean).sort()[0] ?? timeline(items)[0]?.date ?? '',
    outfits: { total: outfits.length, itemsNotInAnyOutfit: notInOutfit },
    wishlist: {
      open: wishlist.filter((w) => w.data.status === 'offen').length,
      openValue: round(
        wishlist.filter((w) => w.data.status === 'offen').reduce((s, w) => s + (w.data.price ?? 0), 0),
      ),
    },
  };
}

/**
 * Zugänge und Ausgaben pro Tag, chronologisch (alle Teile, auch aussortierte). Nur Tage mit Zugängen; `ids` sind die Teile.
 * Datum ist das Kaufdatum, sonst der Tag der Erfassung aus der ID (`JJJJ-MM-TT-slug`).
 */
function timeline(items) {
  const days = {};
  for (const i of items) {
    const date = String(i.data.purchase?.date ?? i.id).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    if (!date) continue;
    const d = (days[date] ??= { count: 0, spend: 0, ids: [] });
    d.count += 1;
    d.ids.push(i.id);
    if (typeof i.data.purchase?.price === 'number') d.spend += i.data.purchase.price;
  }
  return Object.keys(days)
    .sort()
    .map((date) => ({ date, count: days[date].count, spend: round(days[date].spend), ids: days[date].ids }));
}

const round = (n) => Math.round(n * 100) / 100;
const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v)]));
