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
  'Pull&Bear': [],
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
