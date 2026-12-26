// Verschiedene Schreibweisen derselben Marke ("ZARA", "zara", "Zara Man") zählen als eine Marke.
// Gilt beim Lesen (Statistik, Suche), die Daten bleiben unverändert. Läuft auch im Browser.

// Übliche Schreibweise -> andere Namen. Groß-/Kleinschreibung, Leerzeichen, Satzzeichen, Akzente und "&"/"und"/"and"
// brauchen keine eigenen Einträge (siehe squash). Nur Unterlinien derselben Marke eintragen, im Zweifel getrennt lassen.
const BRANDS = {
  Adidas: ['Adidas Originals', 'Adidas Performance', 'Adidas Sportswear'],
  'Calvin Klein': ['CK', 'Calvin Klein Jeans', 'Calvin Klein Underwear'],
  'C&A': [],
  'Dr. Martens': ['Doc Martens'],
  Esprit: [],
  'G-Star RAW': ['G-Star'],
  'H&M': ['Hennes & Mauritz'],
  'Hugo Boss': ['Boss'],
  'Jack & Jones': ['Jack & Jones Premium', 'Jack & Jones Originals'],
  "Levi's": ['Levi', 'Levi Strauss', 'Levi Strauss & Co.'],
  Mango: ['Mango Man'],
  "Marc O'Polo": [],
  'Massimo Dutti': [],
  'New Balance': [],
  Nike: ['Nike Sportswear', 'Nike SB'],
  Olymp: ['Olymp No. Six', 'Olymp No. 6', 'Olymp Level Five', 'Olymp Luxor'],
  'Only & Sons': [],
  'Pull&Bear': ['Pullandbear'],
  Puma: [],
  'Ralph Lauren': ['Polo Ralph Lauren'],
  's.Oliver': [],
  Seidensticker: [],
  'Selected Homme': ['Selected'],
  'The North Face': ['North Face'],
  'Tom Tailor': ['Tom Tailor Denim'],
  'Tommy Hilfiger': ['Tommy', 'Tommy Jeans'],
  Uniqlo: [],
  Zara: ['Zara Man'],
  // Ohne andere Schreibweisen: damit sie in Produktnamen und Links erkannt werden (findBrand)
  Arket: [], ASOS: ['ASOS Design'], Asics: [], 'Alpha Industries': [], 'Ben Sherman': [], Bershka: [], Birkenstock: [], Bugatti: [],
  'Camel Active': [], 'Carhartt WIP': ['Carhartt'], Champion: [], Clarks: [], Columbia: [], Converse: [], COS: [], Dickies: [], Diesel: [],
  Dockers: [], 'Dockers by Gerli': [], Ecco: [], Eterna: [], Fila: [], 'Fred Perry': [], Gant: [], Geox: [], Guess: [], Hollister: [],
  'Jack Wolfskin': [], Jordan: [], Lacoste: [], Lee: [], 'Lyle & Scott': [], Mammut: [], Mustang: [], Napapijri: [], Patagonia: [],
  Pepe: ['Pepe Jeans'], 'Pier One': [], Quechua: [], Reebok: [], Reserved: [], Salomon: [], Saucony: [], 'Scotch & Soda': [],
  'Stone Island': [], Superdry: [], Timberland: [], Triumph: [], Vans: [], Weekday: [], Wrangler: [], Zign: [],
};

/** Anhängsel aus Shop-Daten: "C&A Online Shop" -> "C&A", "Zara.com" -> "Zara" */
const SHOP_SUFFIX = /\s+(online[ -]?shop|official (online )?(store|shop))$|\.(com|de)$/i;

const clean = (brand) => String(brand ?? '').replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim();

/** Vergleichsform: "H & M", "h und m" und "HM" -> "hm" */
function squash(brand) {
  const name = clean(brand).replace(SHOP_SUFFIX, '').toLowerCase();
  const key = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/(?<=\S )(and|und)(?= \S)/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
  return key || name;
}

const KNOWN = new Map(
  Object.entries(BRANDS).flatMap(([name, aliases]) => [name, ...aliases].map((n) => [squash(n), name])),
);

/** Bekannte Marke in üblicher Schreibweise, unbekannte so wie eingegeben; ohne Marke undefined */
export function normalizeBrand(brand) {
  return KNOWN.get(squash(brand)) ?? (clean(brand) || undefined);
}

/** Schlüssel zum Vergleichen: gleich für alle Schreibweisen derselben Marke */
const brandKey = (brand) => squash(normalizeBrand(brand));

export const sameBrand = (a, b) => !!clean(a) && !!clean(b) && brandKey(a) === brandKey(b);

/**
 * Anzeigename je Marke über alle vorkommenden Schreibweisen: gibt eine Funktion (Schreibweise -> Anzeigename) zurück.
 * Bekannte Marken heißen wie in der Liste, unbekannte wie ihre häufigste Schreibweise
 * (bei Gleichstand lieber "Dunmore" als "DUNMORE" oder "dunmore").
 */
export function brandNames(brands) {
  const spellings = new Map();
  for (const brand of brands) {
    const name = clean(brand).replace(SHOP_SUFFIX, '');
    if (!name) continue;
    const key = brandKey(name);
    const counts = spellings.get(key) ?? new Map();
    spellings.set(key, counts.set(name, (counts.get(name) ?? 0) + 1));
  }
  const mixed = (s) => Number(s !== s.toUpperCase() && s !== s.toLowerCase());
  const names = new Map();
  for (const [key, counts] of spellings) {
    const [best] = [...counts].sort(([a, x], [b, y]) => y - x || mixed(b) - mixed(a) || a.localeCompare(b))[0];
    names.set(key, KNOWN.get(squash(best)) ?? best);
  }
  return (brand) => (clean(brand) ? (names.get(brandKey(brand)) ?? normalizeBrand(brand)) : undefined);
}

// ---------- Marken in Produktnamen und Links ----------

// Auch gewöhnliche Wörter oder Namen ("Jacke in Mango", "ca. 3 Jahre"): nur am Anfang, nach "von" oder als eigener Textteil
const AMBIGUOUS = new Set(
  ['Boss', 'CK', 'C&A', 'H&M', 'Champion', 'Columbia', 'COS', 'Diesel', 'Guess', 'Jordan', 'Lee', 'Levi', 'Mango', 'Mustang', 'Pepe',
    'Reserved', 'Selected', 'Tommy', 'Triumph', 'Weekday'].map(squash),
);
const MAX_WORDS = 5;

/**
 * Sucht eine Marke im Text: { brand, start, end } oder undefined. `own`: weitere Marken, z. B. aus dem Kleiderschrank; sie zählen
 * wie mehrdeutige Namen nur an eindeutiger Stelle. Unbekanntes wird nicht geraten.
 * @param {string} text
 * @param {string[]} [own]
 */
export function findBrand(text, own = []) {
  const known = new Map(own.filter((b) => squash(b).length > 2).map((b) => [squash(b), normalizeBrand(b)]));
  const words = [...text.matchAll(/[\p{L}\p{N}&'’´`.]+/gu)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  for (let i = 0; i < words.length; i++) {
    for (let n = Math.min(MAX_WORDS, words.length - i); n > 0; n--) {
      const { start } = words[i];
      const { end } = words[i + n - 1];
      const raw = text.slice(start, end);
      if (/[^\p{L}\p{N}&'’´`.\s-]/u.test(raw) || /^ca\.?$/i.test(raw)) continue;
      const key = squash(raw);
      const brand = KNOWN.get(key) ?? known.get(key);
      if (!brand) continue;
      if (!KNOWN.has(key) || (AMBIGUOUS.has(key) && !raw.includes('&'))) {
        const before = text.slice(0, start);
        const after = text.slice(end);
        const starts = !before.trim() && /^(\s|$)/.test(after);
        const separate = /[-–|,(]\s*$/.test(before) && /^\s*([-–|,)]|$)/.test(after);
        if (!starts && !separate && !/\b(von|by|from)\s+$/i.test(before)) continue;
      }
      return { brand, start, end };
    }
  }
  return undefined;
}

/**
 * Marke zu einem Namen aus einer Adresse ("c-and-a" -> "C&A"), nur wenn sie bekannt ist
 * @param {string} name
 * @param {string[]} [own]
 */
export function knownBrand(name, own = []) {
  const key = squash(String(name).replace(/[-_]+/g, ' '));
  return KNOWN.get(key) ?? normalizeBrand(own.find((b) => squash(b) === key));
}
