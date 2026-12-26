// Outfit-Builder: bewertet, wie gut ein Teil zu einem angefangenen Outfit passt.
// Rein und ohne Node-Abhängigkeiten, läuft im Browser (Website) und in Node (Skripte, Claude).
//
// Grundidee: Farben werden in OKLCH (wahrgenommene Helligkeit, Buntheit, Farbton) umgerechnet.
// Neutrale Farben (Schwarz bis Beige, Brauntöne, Navy, Denim) passen fast zu allem; zwei bunte Farben passen,
// wenn sie im Farbkreis nah beieinander (Ton in Ton) oder gegenüber (Komplementär) liegen und nicht beide grell sind.
// Verglichen werden alle Farben aller Teile, gewichtet danach, wie sichtbar ein Teil ist (Jacke außen voll, Shirt unterm Pulli kaum).
// Dazu kommen Regeln für Schichten (keine zwei Jacken oder Pullover übereinander), Muster, Anzahl der Farben, Formalität,
// Sportteile, Wärme und Saison, Schnitt und gespeicherte Outfits (was schon zusammen getragen wurde).

import { colorInfo } from './colors.mjs';
import { DEFAULT_FORMALITY, DEFAULT_SEASONS } from './item-guess.mjs';
import { SUBCATEGORIES } from './schema.mjs';

// ---------- Plätze im Outfit ----------

/** Plätze im Builder, in der Reihenfolge, in der sie gefüllt werden */
export const SLOTS = [
  { id: 'oberteil', label: 'Oberteil', required: true },
  { id: 'hose', label: 'Hose', required: true },
  { id: 'schuhe', label: 'Schuhe', required: true },
  { id: 'jacke', label: 'Jacke' },
  { id: 'darunter', label: 'Darunter' },
  { id: 'kopf', label: 'Kopf' },
  { id: 'accessoire', label: 'Accessoire' },
];

const HEADWEAR = new Set(['cap', 'muetze']);
const SPORT_SLOTS = { sportshirt: 'oberteil', sporthose: 'hose', trainingsjacke: 'jacke', sportschuh: 'schuhe', badehose: 'hose' };

// ---------- Schichten ----------

// Wie weit außen ein Teil sitzt: 1 Shirt, 2 Hemd, 3 Pullover/Fleece, 4 Jacke, 5 Mantel und Wetterjacke.
// Pro Schicht nur ein Teil; ein Teil mit kleinerer Zahl kann unter einem mit größerer getragen werden.
const LAYERS = {
  tanktop: 1, 't-shirt': 1, longsleeve: 1, polo: 1, sportshirt: 1,
  hemd: 2,
  strickpullover: 3, rollkragenpullover: 3, cardigan: 3, sweatshirt: 3, hoodie: 3, 'quarter-zip': 3, fleecejacke: 3,
  trainingsjacke: 3,
  blouson: 4, overshirt: 4, jeansjacke: 4, lederjacke: 4, bomberjacke: 4, softshelljacke: 4, blazer: 4, weste: 4,
  steppjacke: 5, parka: 5, regenjacke: 5, mantel: 5,
};
// Jacken, die man trotzdem unter einem Mantel tragen kann
const UNDER_COAT = new Set(['blazer', 'weste', 'overshirt']);
const COATS = new Set(['mantel', 'parka']);

/** Schicht eines Oberteils oder einer Jacke (undefined für alles andere) */
export function layerOf(item) {
  const { category, subcategory } = item.data;
  if (LAYERS[subcategory]) return LAYERS[subcategory];
  return { oberteil: 1, jacke: 4 }[category];
}

const subLabel = (item) => SUBCATEGORIES[item.data.category]?.[item.data.subcategory] ?? item.data.name;

/** Passen zwei Teile nicht übereinander? Gibt den Grund zurück, sonst null */
function layerClash(a, b) {
  const la = layerOf(a), lb = layerOf(b);
  if (!la || !lb) return null;
  // Außen liegt die höhere Schicht, bei gleicher Schicht die Jacke (Fleece über Hoodie)
  const [inner, outer] = la < lb || (la === lb && a.data.category !== 'jacke') ? [a, b] : [b, a];
  const text = `${subLabel(outer)} über ${subLabel(inner)}`;
  if (la === lb && a.data.category === b.data.category) return `${[subLabel(a), subLabel(b)].sort().join(' und ')} übereinander`;
  if (la === lb) return text;
  // Zwei Jacken nur als Mantel über Sakko, Weste oder Overshirt
  if (la >= 4 && lb >= 4 && !(COATS.has(outer.data.subcategory) && UNDER_COAT.has(inner.data.subcategory))) return text;
  return null;
}

/** Plätze, in die ein Teil passt (leer: gar nicht, z. B. Unterwäsche) */
export function slotsFor(item) {
  const { category, subcategory } = item.data;
  switch (category) {
    case 'oberteil':
      // Darunter passen nur Shirts und Hemden, kein Pullover
      return layerOf(item) <= 2 ? ['oberteil', 'darunter'] : ['oberteil'];
    case 'kleid':
      return ['oberteil'];
    case 'hose':
      return ['hose'];
    case 'jacke':
      return ['jacke'];
    case 'schuhe':
      return ['schuhe'];
    case 'accessoire':
      return HEADWEAR.has(subcategory) ? ['kopf'] : ['accessoire'];
    case 'sport':
      return [SPORT_SLOTS[subcategory] ?? 'oberteil'];
    default:
      return [];
  }
}

/** Oberteile (ohne Jacken) */
const isBaseTop = (item) => layerOf(item) !== undefined && slotsFor(item).includes('oberteil');
/** Wird das Teil unter einem anderen Oberteil getragen (T-Shirt unter Hemd oder Pullover)? */
const isUnderlayer = (item, items) => isBaseTop(item) && items.some((o) => o !== item && isBaseTop(o) && layerOf(o) > layerOf(item));

// ---------- Farben ----------

/** Hex -> OKLCH: l 0..1, c ~0..0.37, h 0..360 */
function oklch(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const r = lin((n >> 16) & 255), g = lin((n >> 8) & 255), b = lin(n & 255);
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

// In der Herrenmode wie Neutrale behandelt, obwohl sie etwas Farbe haben
const STYLE_NEUTRALS = new Set(['navy', 'denim', 'hellblau', 'braun', 'cognac', 'camel', 'khaki', 'taupe', 'sand', 'beige', 'ecru', 'creme', 'oliv', 'silber', 'gold']);
// Neutrale Paare, die trotzdem oft unruhig wirken
const NEUTRAL_CLASHES = { 'braun|schwarz': 0.55, 'navy|schwarz': 0.5, 'cognac|schwarz': 0.6, 'gold|silber': 0.4 };
// … aber nur auf großen Flächen: schwarze Schuhe oder Cap zu Navy sind völlig normal
const SMALL_AREA_OK = new Set(['navy|schwarz']);

const cache = new Map();
function color(id) {
  if (!cache.has(id)) {
    const info = colorInfo(id);
    if (!info) cache.set(id, null);
    else {
      const o = oklch(info.hex);
      cache.set(id, { id, label: info.label, ...o, neutral: o.c < 0.045 || STYLE_NEUTRALS.has(id) });
    }
  }
  return cache.get(id);
}

const hueDistance = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** Wie verschieden sehen zwei Farben aus? Abstand in OKLab, 0 = gleich, ab ca. 0.15 deutlich verschieden */
export function colorDistance(aId, bId) {
  const a = color(aId), b = color(bId);
  if (!a || !b) return 1;
  const ab = (c) => [c.c * Math.cos((c.h * Math.PI) / 180), c.c * Math.sin((c.h * Math.PI) / 180)];
  const [aa, ba] = ab(a), [ab_, bb] = ab(b);
  return Math.hypot(a.l - b.l, aa - ab_, ba - bb);
}

/**
 * Spielen zwei Farben im Schrank dieselbe Rolle? Ähnlicher Farbton und höchstens 0,15 Helligkeit auseinander:
 * Beige/Creme, Braun/Cognac, Bordeaux/Weinrot ja; Braun/Oliv (anderer Ton) und Grau/Hellgrau (zu weit) nein.
 * Fast farblose Töne (Grau, Weiß, Creme) gelten als ein Farbton; zu einer deutlichen Farbe wie Navy passen sie nicht.
 */
export function sameColorRole(aId, bId) {
  const a = color(aId), b = color(bId);
  if (!a || !b) return false;
  if (Math.abs(a.l - b.l) > 0.15) return false;
  const GREYISH = 0.035;
  if (a.c < GREYISH && b.c < GREYISH) return true;
  if (a.c < GREYISH || b.c < GREYISH) {
    const [grey, other] = a.c < b.c ? [a, b] : [b, a];
    // Reines Grau/Schwarz/Weiß hat keinen Farbton: nur zu fast farblosen Tönen (Taupe), nicht zu Navy
    if (grey.c < 0.01) return other.c < 0.04;
    return other.c < 0.07 && hueDistance(grey.h, other.h) < 30; // Creme zu Beige
  }
  return hueDistance(a.h, b.h) < 25;
}

const pairs = new Map();
/** Wie gut passen zwei Farben zusammen? score 0..1 und die Art der Beziehung (gemerkt, beim Würfeln zigtausendfach gebraucht) */
export function colorPair(aId, bId) {
  const key = `${aId}|${bId}`;
  if (!pairs.has(key)) pairs.set(key, computePair(aId, bId));
  return pairs.get(key);
}

function computePair(aId, bId) {
  const a = color(aId), b = color(bId);
  if (!a || !b) return { score: 0.6, kind: 'unbekannt' };
  if (aId === bId) return { score: a.neutral ? 0.85 : 0.75, kind: 'gleich' };

  if (a.neutral && b.neutral) {
    const clash = NEUTRAL_CLASHES[[aId, bId].sort().join('|')];
    if (clash) return { score: clash, kind: 'neutral-clash' };
    // Neutrale brauchen Helligkeitsabstand: Creme zu Schwarz wirkt gewollt, Navy zu Anthrazit wie ein Versehen
    return { score: 0.78 + Math.min(0.14, Math.abs(a.l - b.l) * 0.35), kind: 'neutral' };
  }
  if (a.neutral || b.neutral) {
    const [n, col] = a.neutral ? [a, b] : [b, a];
    // Neutral erdet eine Farbe; Kontrast in der Helligkeit hilft, kräftige Farben bekommen etwas Abzug
    return { score: 0.8 + Math.min(0.1, Math.abs(n.l - col.l) * 0.3) - Math.max(0, col.c - 0.17) * 0.6, kind: 'neutral-akzent' };
  }

  const dh = hueDistance(a.h, b.h);
  const bothLoud = a.c > 0.14 && b.c > 0.14;
  let score, kind;
  if (dh < 25) [score, kind] = [0.82, 'ton-in-ton'];
  else if (dh < 55) [score, kind] = [0.7, 'analog'];
  // Ab ca. 110° gilt es in der Mode schon als Komplementär (Rot/Grün, Blau/Orange liegen im Malerfarbkreis gegenüber)
  else if (dh < 110) [score, kind] = [0.32, 'beissend'];
  else [score, kind] = [bothLoud ? 0.45 : 0.68, 'komplementaer'];
  if (bothLoud) score -= 0.12;
  if (kind === 'ton-in-ton') score += Math.min(0.08, Math.abs(a.l - b.l) * 0.3); // hell/dunkel im selben Ton
  return { score: Math.max(0, Math.min(1, score)), kind };
}

// ---------- Formalität und Saison ----------

// Funktionsjacken: praktisch bei Wetter, wirken zu gepflegten Outfits aber sportlich
const FUNCTIONAL = new Set(['regenjacke', 'softshelljacke', 'fleecejacke', 'trainingsjacke']);
// Fallback für Teile ohne seasons bzw. formality: Standardwerte nach Unterkategorie (item-guess.mjs)
export const seasonsOf = (item) => (item.data.seasons?.length ? item.data.seasons : DEFAULT_SEASONS[item.data.subcategory]);
// Leichte Teile, die nicht zu warmen passen, auch wenn beide z. B. für den Frühling eingetragen sind
const LIGHT = new Set(['shorts', 'badehose', 'sandale']);
const WARM = new Set([
  'strickpullover', 'rollkragenpullover', 'cardigan', 'quarter-zip', 'mantel', 'parka', 'steppjacke', 'muetze', 'schal', 'handschuhe',
]);
const SEASON_LABELS = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' };

export const formalityOf = (item) => item.data.formality ?? DEFAULT_FORMALITY[item.data.subcategory] ?? (item.data.category === 'sport' ? 1 : undefined);

/** Sportteil: Sportkategorie, Funktionsjacke oder Formalität 1 (Laufschuh, Jogginghose); ein Tanktop ist nur lässig */
const isSporty = (item) =>
  item.data.category === 'sport' || FUNCTIONAL.has(item.data.subcategory) || (formalityOf(item) === 1 && item.data.category !== 'oberteil');

// ---------- Schnitt ----------

const fitText = (item) => `${item.data.fit ?? ''} ${item.data.name ?? ''}`.toLowerCase();
const isSlim = (item) => /\b(slim|skinny)\b/.test(fitText(item));
const isRoomy = (item) => /\b(oversized?|boxy|baggy|loose|wide)\b/.test(fitText(item));

/** Schmale Jacke über weitem Oberteil: staut sich an Schultern und Ärmeln. Gibt den Grund zurück, sonst null */
function fitClash(a, b) {
  const [jacket, top] = a.data.category === 'jacke' ? [a, b] : [b, a];
  if (jacket.data.category !== 'jacke' || !isBaseTop(top) || !isSlim(jacket) || !isRoomy(top)) return null;
  return `${subLabel(jacket)} zu schmal für ${subLabel(top)}`;
}

// ---------- Bewertung ----------

const isPatterned = (item) => item.data.pattern && item.data.pattern !== 'uni';
const isShoe = (item) => item.data.category === 'schuhe';
const isSmall = (item) => isShoe(item) || item.data.category === 'accessoire';
const isTop = (item) => layerOf(item) !== undefined && slotsFor(item).some((s) => s === 'oberteil' || s === 'jacke');
const isTopAndTrousers = (a, b) => (isBaseTop(a) && b.data.category === 'hose') || (isBaseTop(b) && a.data.category === 'hose');
const SAME_TOP_BOTTOM = 0.55;
// Hauptfarbe zählt voll, Nebenfarben (Streifen, Sohle, Logo) weniger
const colorWeight = (index) => (index === 0 ? 1 : 0.4);

/**
 * Wie sichtbar ist jedes Teil im Outfit (0..1)? Das äußerste Oberteil voll, das unter einer Jacke fast voll (drinnen ist
 * sie aus), ein Shirt unter offenem Hemd weniger, unter einem Pullover kaum (nur der Kragen).
 * Hose voll, Schuhe und Accessoires kleiner. Danach werden Farbpaare gewichtet.
 */
export function visibility(items) {
  const map = new Map();
  const tops = items.filter(isTop).sort((a, b) => layerOf(b) - layerOf(a));
  tops.forEach((item, i) => {
    const over = tops.slice(0, i).filter((o) => isBaseTop(o) && layerOf(o) > layerOf(item));
    map.set(item, over.some((o) => layerOf(o) >= 3) ? HIDDEN : over.length ? 0.6 : i ? 0.85 : 1);
  });
  for (const item of items) {
    if (map.has(item)) continue;
    const { category, subcategory } = item.data;
    map.set(item, category === 'schuhe' ? 0.6 : category === 'accessoire' ? (HEADWEAR.has(subcategory) ? 0.5 : 0.35) : 1);
  }
  return map;
}

// Sichtbarkeit eines Shirts unter einem Pullover
const HIDDEN = 0.2;

/** Bunte Farbfamilien (30°-Sektoren im Farbkreis) im Outfit, gewichtet nach Fläche */
function colorFamilies(items, vis) {
  const families = new Map();
  for (const item of items) {
    for (const [i, id] of (item.data.colors ?? []).entries()) {
      const c = color(id);
      if (!c || c.neutral) continue;
      const sector = Math.round(c.h / 30) % 12;
      families.set(sector, (families.get(sector) ?? 0) + colorWeight(i) * vis.get(item));
    }
  }
  // Ein kleiner Tupfer (Logo, Sohle) zählt nicht als eigene Farbe
  return new Set([...families].filter(([, w]) => w >= 0.3).map(([s]) => s));
}

/**
 * Wie gut passt `candidate` zu den schon gewählten Teilen?
 * context: { outfits?: [{ items: string[], rating?: number }],
 *   seasons?: string[] } – Saisons, für die das Outfit gedacht ist (`season` als einzelner Wert geht auch)
 * Ergebnis: { score 0..100, reasons: [{ text, good }] } – reasons nach Wichtigkeit sortiert.
 */
export function scoreCandidate(candidate, selected, context = {}) {
  const reasons = [];
  const colors = candidate.data.colors ?? [];
  const main = colors[0];
  let score;

  if (selected.length === 0) {
    score = 0.7;
  } else {
    const vis = visibility([...selected, candidate]);
    const own = vis.get(candidate);

    // Alle Farben des Kandidaten gegen alle Farben der übrigen Teile, gewichtet nach Haupt-/Nebenfarbe und Sichtbarkeit.
    // Das schlechteste deutlich sichtbare Paar zählt extra, damit ein Ausreißer nicht im Durchschnitt untergeht.
    let sum = 0, weight = 0, worst = null, best = null;
    for (const [ci, c] of colors.entries()) {
      for (const other of selected) {
        for (const [oi, o] of (other.data.colors ?? []).entries()) {
          const w = colorWeight(ci) * colorWeight(oi) * own * vis.get(other);
          let pair = colorPair(c, o);
          if (pair.kind === 'neutral-clash' && (isSmall(candidate) || isSmall(other)) && SMALL_AREA_OK.has([c, o].sort().join('|'))) {
            pair = { score: 0.82, kind: 'neutral' };
          }
          // Schuhe und Accessoires sind kleine Flächen: Ein Akzent zu Neutralen (Bordeaux-Sneaker zum Mantel) braucht keinen
          // Helligkeitskontrast, und ein gedeckter Ton beißt sich dort nicht (Bordeaux zu Gelb)
          const small = isSmall(candidate) ? c : isSmall(other) ? o : null;
          if (small && pair.kind === 'neutral-akzent' && !color(small).neutral) pair = { ...pair, score: Math.max(pair.score, 0.88) };
          if (small && pair.kind === 'beissend' && color(small).c < 0.14) pair = { score: 0.7, kind: 'analog' };
          // Oberteil und Hose in praktisch derselben Farbe wirken wie ein Schlafanzug oder ein misslungener Anzug; Schwarz geht
          if (ci === 0 && oi === 0 && isTopAndTrousers(candidate, other) && c !== 'schwarz' && colorDistance(c, o) < 0.05) {
            pair = { score: SAME_TOP_BOTTOM, kind: 'einerlei' };
          }
          sum += pair.score * w;
          weight += w;
          // Ein Kragen unterm Pullover beißt sich nicht mit der Hose
          if (w > HIDDEN && (!worst || pair.score < worst.score)) worst = { ...pair, a: c, b: o };
          // Bester Grund: Hauptfarben, sichtbarere Teile bevorzugt
          const rank = pair.score + 0.1 * vis.get(other);
          if (ci === 0 && oi === 0 && (!best || rank > best.rank)) best = { ...pair, a: c, b: o, rank };
        }
      }
    }
    score = weight ? sum / weight : 0.6;
    if (worst) score = 0.7 * score + 0.3 * Math.min(score, worst.score);
    if (best) {
      const other = colorInfo(best.b)?.label ?? best.b;
      const texts = {
        'ton-in-ton': `Ton in Ton mit ${other}`,
        analog: `harmoniert mit ${other}`,
        komplementaer: `Kontrast zu ${other}`,
        'neutral-akzent': color(best.a)?.neutral ? `neutral, erdet ${other}` : `Akzent zu ${other}`,
        neutral: 'ruhige neutrale Farben',
        gleich: `gleiche Farbe wie ${other}`,
      };
      if (best.score >= 0.75 && texts[best.kind]) reasons.push({ text: texts[best.kind], good: true });
    }
    if (worst && worst.score < 0.6) {
      const [a, b] = [colorInfo(worst.a)?.label ?? worst.a, colorInfo(worst.b)?.label ?? worst.b];
      const text =
        worst.kind === 'einerlei' ? 'Oberteil und Hose fast gleich'
        : worst.kind === 'neutral-clash' ? `${[a, b].sort().join(' und ')} sind heikel`
        : `${a} beißt sich mit ${b}`;
      reasons.push({ text, good: false });
    }

    // Mehr als zwei bunte Farbfamilien (über alle Farben aller Teile) wirken unruhig;
    // genau ein Akzent zu sonst neutralen Teilen ist das Ziel aus dem Profil
    const before = colorFamilies(selected, vis);
    const after = colorFamilies([...selected, candidate], vis);
    if (after.size > 2 && after.size > before.size) {
      score -= 0.15;
      reasons.push({ text: 'zu viele Farben', good: false });
    } else if (after.size === 1 && before.size === 0 && selected.length >= 2) {
      score += 0.02;
      reasons.push({ text: 'gezielter Farbakzent', good: true });
    }

    // Schuhe und Accessoires, die eine Farbe aus dem Outfit aufgreifen
    if (isSmall(candidate) && main && !['schwarz', 'weiss', 'grau'].includes(main) && selected.some((s) => s.data.colors?.includes(main))) {
      score += 0.04;
      reasons.push({ text: `greift ${colorInfo(main)?.label ?? main} auf`, good: true });
    }

    // Schichten: keine zwei Jacken, Pullover oder Hemden übereinander
    const clash = selected.map((other) => layerClash(candidate, other)).find(Boolean);
    if (clash) {
      score -= 0.3;
      reasons.push({ text: clash, good: false });
    }

    // Zwei Muster nur mit Vorsicht
    if (isPatterned(candidate) && selected.some(isPatterned)) {
      score -= 0.12;
      reasons.push({ text: 'zweites Muster', good: false });
    }

    // Schmaler Mantel über weitem Hoodie (was unter einem anderen Oberteil steckt, zählt hier und bei der Formalität nicht)
    const all = [...selected, candidate];
    const tight = selected.map((other) => !isUnderlayer(candidate, all) && !isUnderlayer(other, all) && fitClash(candidate, other)).find(Boolean);
    if (tight) {
      score -= 0.1;
      reasons.push({ text: tight, good: false });
    }

    // Formalität: Abstand zum Schnitt der gewählten Teile. Schuhe dürfen bewusst brechen
    // (Sneaker zur Bundfaltenhose), deshalb zählen sie nicht in den Schnitt und haben mehr Spielraum.
    const f = isUnderlayer(candidate, all) ? undefined : formalityOf(candidate);
    const others = selected
      .filter((s) => (isShoe(candidate) || !isShoe(s)) && !isUnderlayer(s, all))
      .map(formalityOf)
      .filter((x) => x !== undefined);
    const mean = others.length ? others.reduce((s, x) => s + x, 0) / others.length : undefined;
    const tolerance = isShoe(candidate) ? 2.25 : 2; // 2: T-Shirt zur Bundfaltenhose ist gewollt
    if (f !== undefined && mean !== undefined) {
      const gap = Math.abs(f - mean);
      if (isSporty(candidate) && mean >= 2.25) {
        // Sport ist kein „etwas lässiger“, sondern ein eigener Stil: Der Laufschuh passt zu T-Shirt und Jeans, nicht zum Wollmantel
        score -= Math.min(0.25, 0.14 * (mean - 1.75));
        reasons.push({ text: 'zu sportlich dafür', good: false });
      } else if (gap > tolerance) {
        score -= 0.08 * (gap - tolerance + 0.5);
        reasons.push({ text: f > mean ? 'zu schick dafür' : 'zu lässig dafür', good: false });
      }
    }

    // Wärme: Shorts oder Sandalen zu Strick oder Mantel
    const cold = selected.find((o) => (LIGHT.has(candidate.data.subcategory) && WARM.has(o.data.subcategory)) || (WARM.has(candidate.data.subcategory) && LIGHT.has(o.data.subcategory)));
    if (cold) {
      const [light, warm] = LIGHT.has(candidate.data.subcategory) ? [candidate, cold] : [cold, candidate];
      score -= 0.15;
      reasons.push({ text: `${subLabel(light)} zu ${subLabel(warm)}`, good: false });
    }

    // Saison: keine Überschneidung mit den gewählten Teilen
    const seasons = seasonsOf(candidate);
    const shared = selected.map(seasonsOf).filter((s) => s?.length);
    if (seasons?.length && shared.some((s) => !s.some((x) => seasons.includes(x)))) {
      score -= 0.1;
      reasons.push({ text: 'andere Saison', good: false });
    }

    // Schon zusammen in einem gespeicherten Outfit: zählt nach Anteil der gewählten Teile, die dort auch vorkommen.
    // Sonst bekämen die schwarzen Sneaker, die in jedem zweiten Outfit stecken, den Bonus immer.
    let worn = null;
    for (const o of context.outfits ?? []) {
      if (!o.items.includes(candidate.id)) continue;
      const share = selected.filter((s) => o.items.includes(s.id)).length / selected.length;
      const rating = o.rating ?? 3;
      // 3 Sterne oder ohne: +4, 5 Sterne: +8; 1 und 2 Sterne heißen „gefiel nicht“ und kosten
      const value = share * (rating >= 3 ? 0.04 + 0.02 * (rating - 3) : -0.04 * (3 - rating));
      if (share && (!worn || value > worn.value)) worn = { value, share };
    }
    if (worn) {
      score += worn.value;
      if (worn.share >= 0.5) reasons.push(worn.value > 0 ? { text: 'schon zusammen getragen', good: true } : { text: 'zusammen schlecht bewertet', good: false });
    }
  }

  // Saisons des Outfits: Abzug je nach Anteil, den das Teil nicht abdeckt (Herbstjacke im Sommer-Outfit)
  const own = seasonsOf(candidate);
  const wanted = context.seasons ?? (context.season ? [context.season] : []);
  const missing = own?.length ? wanted.filter((s) => !own.includes(s)) : [];
  if (missing.length) {
    score -= (0.25 * missing.length) / wanted.length;
    reasons.push({ text: `nicht für ${missing.map((s) => SEASON_LABELS[s] ?? s).join(' & ')}`, good: false });
  }

  // Shirt oder Hemd ohne Pullover ist im Winter zu dünn, auch wenn das Teil ganzjährig eingetragen ist
  if (wanted.includes('winter') && !missing.includes('winter') && isBaseTop(candidate) && layerOf(candidate) <= 2 && !selected.some((s) => layerOf(s) === 3)) {
    score -= (layerOf(candidate) === 1 ? 0.25 : 0.12) / wanted.length;
    reasons.push({ text: 'für Winter fehlt ein Pullover', good: false });
  }

  reasons.sort((a, b) => Number(a.good) - Number(b.good)); // Probleme zuerst
  return { score: Math.round(Math.max(0, Math.min(1, score)) * 100), reasons };
}

/**
 * Swipe-Runde im Modus „Outfit finden“ (Website → Outfits → „Swipen“): `context.liked` / `context.disliked` (Item-IDs)
 * ergeben +2 bzw. −2, sonst 0. Wirkt nur auf Vorschläge, nicht auf die Bewertung eines Outfits.
 */
export function likeFactor(item, context = {}) {
  if (context.liked?.includes(item.id)) return 2;
  if (context.disliked?.includes(item.id)) return -2;
  return 0;
}
// Punkte je Stufe beim Sortieren von Vorschlägen bzw. beim besten Outfit
const LIKE_POINTS = 8;
/** Abzug beim Sortieren aus der Swipe-Runde (negativ = Bonus) */
export const suggestPenalty = (item, context = {}) => -LIKE_POINTS * likeFactor(item, context);
/** Gewicht beim Würfeln: in der Swipe-Runde gemochte häufiger, abgelehnte seltener (×1,8 je Stufe) */
const drawWeight = (item, context) => 1.8 ** likeFactor(item, context);

/**
 * Gesamturteil über ein Outfit: jedes Teil gegen die übrigen, gewichtet nach Sichtbarkeit.
 * Das schwächste sichtbare Teil zählt zur Hälfte, damit ein einzelner Fehlgriff nicht im Durchschnitt verschwindet.
 * Ergebnis: { score, verdict, problems: string[], issues: [{ text, items: Item-IDs }] } oder null bei weniger als zwei Teilen.
 */
export function scoreOutfit(selected, context = {}) {
  if (selected.length < 2) return null;
  const vis = visibility(selected);
  let sum = 0, weight = 0, min = 100;
  // Problem -> IDs der Teile, bei denen es auftritt (z. B. „zu schick dafür“ beim Hemd)
  const problems = new Map();
  for (const item of selected) {
    const { score, reasons } = scoreCandidate(item, selected.filter((s) => s !== item), context);
    sum += score * vis.get(item);
    weight += vis.get(item);
    if (vis.get(item) > HIDDEN) min = Math.min(min, score);
    for (const r of reasons) if (!r.good) problems.set(r.text, [...(problems.get(r.text) ?? []), item.id]);
  }
  // „zu schick“ und „zu lässig“ bzw. „zu sportlich“ sind derselbe Konflikt von zwei Seiten: nur eine nennen
  if (problems.has('zu sportlich dafür')) problems.delete('zu schick dafür');
  const dressy = problems.get('zu schick dafür'), casual = problems.get('zu lässig dafür');
  if (dressy && casual) problems.delete(dressy.length < casual.length ? 'zu lässig dafür' : 'zu schick dafür');
  const score = Math.round(0.5 * (sum / weight) + 0.5 * min);
  const verdict = score >= 80 ? 'Sehr stimmig' : score >= 68 ? 'Stimmig' : score >= 55 ? 'Mutig' : 'Unruhig';
  return { score, verdict, problems: [...problems.keys()], issues: [...problems].map(([text, items]) => ({ text, items })) };
}

/**
 * Wie viele Teile aus `ids` in `other` fehlen (beides Listen von Item-IDs), also wie viel an `ids` neu ist.
 * Gerichtet: Ist `ids` in `other` enthalten (z. B. ein gespeichertes Outfit mit zusätzlichem Gürtel), ist das Ergebnis 0.
 * Für den Vergleich zweier gleichwertiger Outfits beide Richtungen prüfen.
 */
export function differentParts(ids, other) {
  const set = new Set(other);
  return new Set(ids.filter((id) => !set.has(id))).size;
}

// Beim Würfeln kommen alle Outfits ab dieser Punktzahl in Frage (dazu alle, die höchstens 5 Punkte hinter dem besten liegen)
const GOOD_ENOUGH = 84;

/** Plätze, die ein Outfit für diese Saisons braucht: in Herbst und Winter auch eine Jacke */
export const outfitSlots = (seasons = []) =>
  ['oberteil', 'hose', 'schuhe', ...(seasons.includes('herbst') || seasons.includes('winter') ? ['jacke'] : [])];

/**
 * Füllt leere Plätze (standardmäßig Oberteil, Hose, Schuhe) so, dass das ganze Outfit möglichst stimmig ist.
 * Statt Platz für Platz das gerade beste Teil zu nehmen, werden mehrere Kombinationen parallel verfolgt
 * und mit scoreOutfit verglichen (Beam-Suche).
 * random 0..1: würfelt viele Outfits aus guten Kandidaten und nimmt zufällig eines der stimmigsten (für „Würfeln“).
 */
export function completeOutfit(chosen, items, context = {}, { slots = ['oberteil', 'hose', 'schuhe'], random = 0 } = {}) {
  const open = slots.filter((s) => !chosen[s]);
  const filled = (partial) => Object.values(partial).filter(Boolean);
  // penalty: in der Swipe-Runde abgelehnte Teile mit Abzug sortieren, gemochte mit Bonus
  // (beim Würfeln stattdessen seltener bzw. häufiger ziehen)
  const rank = (partial, slot, penalty = true) => {
    const selected = filled(partial);
    const used = new Set(selected.map((s) => s.id));
    return items
      .filter((i) => !used.has(i.id) && slotsFor(i).includes(slot))
      .map((i) => ({ item: i, score: scoreCandidate(i, selected, context).score - (penalty ? suggestPenalty(i, context) : 0) }))
      .sort((a, b) => b.score - a.score);
  };
  const total = (partial, penalty = true) => {
    const selected = filled(partial);
    const base = scoreOutfit(selected, context)?.score ?? (selected[0] ? scoreCandidate(selected[0], [], context).score : 0);
    return base - (penalty ? selected.reduce((sum, i) => sum + suggestPenalty(i, context), 0) : 0);
  };
  // Zufällig ziehen: bessere Teile häufiger (6 Punkte weniger = gut ein Drittel der Chance), dazu die Swipe-Runde
  const draw = (pool) => {
    const weights = pool.map((r) => Math.exp((r.score - pool[0].score) / 6) * drawWeight(r.item, context));
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    return pool.find((_, i) => (x -= weights[i]) < 0) ?? pool.at(-1);
  };

  if (random) {
    const runs = [];
    for (let n = 0; n < 24; n++) {
      const partial = { ...chosen };
      for (const slot of open) {
        const ranked = rank(partial, slot, false);
        if (!ranked.length) continue;
        // Alle guten Kandidaten, nicht nur die ersten fünf: Beim ersten Platz haben viele Teile dieselbe Punktzahl,
        // sonst kämen immer dieselben (die mit der kleinsten ID) dran
        const pool = ranked.filter((r) => r.score >= ranked[0].score - 12);
        partial[slot] = draw(pool).item;
      }
      runs.push({ partial, score: total(partial, false) });
    }
    const top = Math.max(...runs.map((r) => r.score));
    // Ab GOOD_ENOUGH ist ein Outfit gut genug, auch wenn ein anderes noch mehr Punkte hat: das hält die Vorschläge abwechslungsreich
    const good = runs.filter((r) => r.score >= Math.min(top - 5, GOOD_ENOUGH));
    // Unter den stimmigsten Outfits ebenfalls seltener eines mit abgelehnten Teilen
    const weights = good.map((r) => 1.8 ** filled(r.partial).reduce((s, i) => s + likeFactor(i, context), 0));
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    return (good.find((_, i) => (x -= weights[i]) < 0) ?? good.at(-1)).partial;
  }

  // Ohne gewähltes Teil sagt die Bewertung noch wenig: dann breiter starten
  let beam = [{ partial: { ...chosen }, score: 0 }];
  for (const slot of open) {
    const next = [];
    for (const { partial } of beam) {
      const ranked = rank(partial, slot).slice(0, filled(partial).length ? 6 : undefined);
      if (!ranked.length) next.push({ partial, score: total(partial) });
      for (const { item } of ranked) {
        const extended = { ...partial, [slot]: item };
        next.push({ partial: extended, score: total(extended) });
      }
    }
    next.sort((a, b) => b.score - a.score);
    beam = next.slice(0, filled(next[0].partial).length < 2 ? 40 : 8);
  }
  return beam[0].partial;
}
