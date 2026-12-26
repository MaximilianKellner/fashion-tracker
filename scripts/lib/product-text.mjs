// Liest aus Produktname (auch Seitentitel oder geteilter Text) und Shop-Link heraus, was wirklich dasteht: Marke, Preis, Größe,
// Shop, Kategorie, Farben, Material … und den Namen ohne diese Angaben. Nichts wird geraten: Unklares bleibt leer.
// Rein und ohne Node-Abhängigkeiten, läuft live im Formular und im Shop-Import.
import { findBrand, knownBrand, normalizeBrand } from './brands.mjs';
import { guessFromText } from './item-guess.mjs';
import { normalizePrice } from './schema.mjs';

// ---------- Shops ----------

// Händler mit vielen Marken: Name in der Adresse -> Anzeigename. Sie sind nie die Marke.
const RETAILERS = {
  zalando: 'Zalando', 'zalando-lounge': 'Zalando Lounge', aboutyou: 'About You', amazon: 'Amazon', otto: 'Otto', ebay: 'eBay',
  kleinanzeigen: 'Kleinanzeigen', vinted: 'Vinted', etsy: 'Etsy', asos: 'ASOS', breuninger: 'Breuninger', 'peek-cloppenburg': 'Peek & Cloppenburg',
  bonprix: 'Bonprix', everysize: 'Everysize', snipes: 'Snipes', footlocker: 'Foot Locker', modivo: 'Modivo', bestsecret: 'BestSecret',
  limango: 'Limango', decathlon: 'Decathlon', galeria: 'Galeria', deichmann: 'Deichmann', farfetch: 'Farfetch', mytheresa: 'Mytheresa',
  sportscheck: 'SportScheck', engelhorn: 'Engelhorn', kaufland: 'Kaufland', temu: 'Temu', shein: 'Shein', defshop: 'DefShop', solebox: 'Solebox',
};
const plain = (s) => String(s ?? '').toLowerCase().replace(/\.(de|com|at|ch|se|fr|it|nl|co\.uk)\b.*$/, '').replace(/[^a-z]/g, '');
const RETAILER_BY_NAME = new Map(Object.entries(RETAILERS).flatMap(([host, name]) => [[plain(host), name], [plain(name), name]]));
// ASOS verkauft auch Eigenes ("ASOS Design"); als Marke zählt es, wenn es an der Stelle der Marke steht
export const isRetailer = (name) => RETAILER_BY_NAME.has(plain(name)) && plain(name) !== 'asos';

const words = (s) => s.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Pfadteile, die keine Produktnamen sind
const NO_NAME = /^(productpage|products?|items?|shop|herren|damen|men|women|listing|ref=.*|sortiment)\b/i;
// Artikelnummern: Wörter ab 5 Zeichen mit Ziffer, lange Zahlen, Zara "p01234567"; "w32l34" ist eine Größe
const isCode = (w) => /\d/.test(w) && w.length >= 5 && !/^w\d\dl\d\d$/i.test(w);

/** Shop-Link -> { shop?, brand?, text }: `text` ist der Produktname aus dem Pfad (klein, ohne Artikelnummern) oder leer. */
export function parseProductUrl(url, own = []) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { text: '' };
  }
  if (!/^https?:$/.test(u.protocol)) return { text: '' };
  const host = u.hostname.replace(/^www\d*\./, '');
  const labels = host.split('.');
  const site = (/\.(co|com)\.[a-z]{2}$/.test(host) ? labels.at(-3) : labels.at(-2)) ?? host;
  const retailer = RETAILERS[site];
  let brand = retailer ? undefined : knownBrand(site, own);

  let segments = u.pathname.split('/').map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  }).filter(Boolean);
  // Bei About You und ASOS ist die Marke ein eigener Pfadteil: /p/<marke>/<name>-<nummer>, /<marke>/<name>/prd/<nummer>
  const brandAt = site === 'aboutyou' ? segments.indexOf('p') + 1 : site === 'asos' ? segments.indexOf('prd') - 2 : -1;
  if (brandAt >= (site === 'aboutyou' ? 1 : 0) && segments[brandAt + 1]) {
    brand = knownBrand(segments[brandAt], own) ?? words(segments[brandAt]).split(' ').map(capitalize).join(' ');
    segments = [segments[brandAt + 1]];
  }

  // Produktname: der Pfadteil mit den meisten Wörtern
  let text = '';
  const count = (s) => (s.match(/[a-zäöüß]{3,}/gi) ?? []).length;
  for (const segment of segments) {
    if (NO_NAME.test(segment)) continue;
    const slug = segment.replace(/\.html?$/i, '').replace(/-[a-z0-9]{8,10}-[a-z0-9]\d\d$/i, '');
    const name = words(slug).split(' ').filter((w) => !isCode(w)).join(' ').replace(/ \d{4,}$/, '');
    if (/[-_+ ]/.test(slug) && count(name) && count(name) >= count(text)) text = name;
  }
  return { shop: retailer ?? brand ?? host, brand, text };
}

// ---------- Preis ----------

const NUM = String.raw`\d[\d.,]*(?:-(?!\d))?`;
const PRICE = String.raw`(?:(?:€|\bEUR\b)\s*(${NUM})|(?<![\d.,])(${NUM})\s*(?:€|\bEUR\b|\bEuro\b))`;
const OLD = String.raw`\b(?:statt|uvp|was|war|urspr(?:ü|ue)nglich|vorher|bisher|regul(?:ä|ae)r|original(?:preis)?|orig\.|(?:letzter )?niedrigster preis|30-tage-bestpreis)`;
const EXTRA = String.raw`\b(?:versand(?:kosten)?|zzgl\.?|gutschein|rabatt|spare|save)`;
const CURRENT = String.raw`\b(?:jetzt nur|nur noch|jetzt|nur|now|sale|preis|f(?:ü|ue)r)`;
const PRICES = new RegExp(String.raw`(?:(${OLD}|${EXTRA}|${CURRENT}|\bab|\bfrom)[:\s]*)?${PRICE}(\s*(?:gespart|sparen|rabatt|gutschein|versand(?:kosten)?|off\b))?`, 'gi');

/**
 * Euro-Preis im Text: { price, rest } mit dem Text ohne Preisangaben. Bei reduzierten Preisen zählt der aktuelle, alte Preise
 * ("statt", "UVP"), Versand und Ersparnis nicht. "ab 29 €" und Preisspannen sind unklar, dann bleibt der Text, wie er ist.
 */
export function extractPrice(text) {
  const none = { price: undefined, rest: text };
  if (new RegExp(String.raw`${PRICE}\s*(?:-|–|bis)\s*(?=${PRICE})`, 'i').test(text)) return none;
  const current = [];
  const other = [];
  for (const m of text.matchAll(PRICES)) {
    const [, label = '', a, b, suffix] = m;
    const price = normalizePrice((a ?? b).replace(/[.,-]+$/, ''));
    if (!price) continue;
    if (/^(ab|from)$/i.test(label)) return none;
    if (suffix || new RegExp(`^(?:${OLD}|${EXTRA})`, 'i').test(label)) continue;
    (label ? current : other).push(price);
  }
  const candidates = current.length ? current : other;
  if (!candidates.length) return none;
  const rest = text.replace(PRICES, ' ')
    .replace(/\(?\binkl\.?\s*(?:\d+\s*%\s*)?mwst\.?\)?|\bzzgl\.?(?:\s*versand(?:kosten)?)?/gi, ' ')
    .replace(/[-–]\s?\d{1,2}\s?%/g, ' ');
  return { price: Math.min(...candidates), rest };
}

// ---------- Größe ----------

const LETTERS = '(?:[2-5]?X{1,3}|)[SL]|M';
const SIZES = [
  // Mit Bezeichnung: "Größe L", "Gr. 44 2/3", "size 32/34", "EU 46"
  [new RegExp(String.raw`\b(?:gr(?:ö|oe|o)(?:ß|ss)e|gr\.?|size|eu)[:\s]\s*((?:${LETTERS})(?:\s?\/\s?(?:${LETTERS}))?|\d{2}(?:\s[12]\/3|[.,]5)?(?:\s?[\/-]\s?\d{2})?)(?![\p{L}\p{N}])`, 'iu'), (m) => m[1].toUpperCase()],
  [/(?<![\p{L}\p{N}])W\s?(\d{2})\s?[\/x-]?\s?L\s?(\d{2})(?!\d)/iu, (m) => `W${m[1]}/L${m[2]}`],
  // Ohne Bezeichnung nur, wo es nichts anderes heißen kann: "XL", am Ende auch ", M" oder "(M)"
  [/(?<![\p{L}\p{N}'’&/-])([2-5]XL|X{1,3}L|X{1,2}S)(?![\p{L}\p{N}'’&/-])/u, (m) => m[1]],
  [/(?:[,(|]|\s[-–])\s*([SML])\)?\s*$/u, (m) => m[1]],
];

/** Größe, wenn sie eindeutig dasteht: { size, rest } */
export function extractSize(text) {
  for (const [re, read] of SIZES) {
    const m = text.match(re);
    if (m) return { size: read(m).replace(/\s*([\/-])\s*/g, '$1').replace(/^(.*\d)(\s)([12])\/3$/, '$1 $3/3'), rest: `${text.slice(0, m.index)} , ${text.slice(m.index + m[0].length)}` };
  }
  return { size: undefined, rest: text };
}

// ---------- Name ----------

/** Übrig gebliebene Trennzeichen und Leerstellen nach dem Herauslösen aufräumen */
function tidy(text) {
  return text
    .replace(/\(\s*[,\s]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/(?:\s*[,|–]\s*|\s+-\s+)(?=[,|–]|-\s|$)/g, ' ')
    .replace(/^[\s,;:|–-]+|[\s,;:|–-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/i;

/** Seitentitel-Anhang: "… online kaufen | ABOUT YOU", "… | H&M DE", "… - Vinted" -> { shop, rest } */
function extractSite(text) {
  const m = text.match(/^(.*\S)\s*(\||\s[-–]\s)\s*([^|]+)$/);
  const site = m?.[3].trim();
  let rest = text;
  let shop = site && RETAILER_BY_NAME.get(plain(site));
  if (!shop && m?.[2] === '|') shop = knownBrand(site.replace(/\s+(DE|AT|CH|Deutschland|Germany)$/, ''));
  if (shop) rest = m[1];
  return { shop, rest: rest.replace(/\s+(?:online|günstig)\s+(?:kaufen|shoppen|bestellen)\s*$/i, '') };
}

// Umlaute in Namen aus Links, nur für Wörter, bei denen es sicher ist
const UMLAUTS = [['guertel', 'gürtel'], ['gruen', 'grün'], ['muetze', 'mütze'], ['schnuer', 'schnür'], ['aermel', 'ärmel'], ['weiss', 'weiß'], ['gefuettert', 'gefüttert'], ['reissverschluss', 'reißverschluss'], ['t shirt', 'T-Shirt']];
const nameFromSlug = (slug) => capitalize(UMLAUTS.reduce((s, [a, b]) => s.replaceAll(a, b), slug.toLowerCase()));

/** Marke herauslösen. "Calvin Klein Jeans schwarz": Ist "Jeans" das einzige Produktwort, bleibt es im Namen. */
function extractBrand(text, own) {
  const hit = findBrand(text, own);
  if (!hit) return { rest: text };
  let { end } = hit;
  const cut = (to) => `${text.slice(0, hit.start).replace(/\b(?:von|by|from)\s+$/i, '')} ${text.slice(to)}`;
  const lastWord = text.slice(hit.start, end).match(/\s(jeans|polo)$/i);
  if (lastWord && !guessFromText(cut(end)).category) end -= lastWord[0].length;
  return { brand: hit.brand, rest: cut(end) };
}

/**
 * Alles aus Name und Link. `brands`: eigene Marken aus dem Kleiderschrank, `more`: weitere Quellen wie Shop-Kategorie (nach dem Namen),
 * `fallback`: Beschreibung, `keepBrand`: Marke im Namen lassen (Wünsche haben kein eigenes Feld dafür).
 * @param {{ text?: string, url?: string, brands?: string[], more?: string[], fallback?: string, keepBrand?: boolean }} input
 * Ergebnis: { name?, link?, brand?, price?, size?, shop?, category?, subcategory?, pattern?, fit?, material?, colors[] }
 */
export function parseProductText({ text = '', url = '', brands = [], more = [], fallback = '', keepBrand = false }) {
  const shared = text.match(URL_IN_TEXT)?.[0].replace(/[.,;)]+$/, '');
  const link = url || shared;
  const fromUrl = parseProductUrl(link, brands);

  const input = (shared ? text.replace(shared, ' ').replace(/^\s*(?:schau (?:mal|dir das an)|check out|look at)[^:]*:\s*/i, '') : text).replace(/\s+/g, ' ').trim();
  const site = extractSite(input);
  const priced = extractPrice(site.rest);
  const sized = extractSize(priced.rest);
  const branded = extractBrand(sized.rest, brands);

  const slugSize = extractSize(fromUrl.text);
  const slug = extractBrand(slugSize.rest, brands);

  let name = tidy(keepBrand ? sized.rest : branded.rest);
  // Bliebe ohne Marke kein richtiges Wort übrig ("Bershka", "Levi's 501"), bleibt sie stehen
  if (!/\p{L}{3}/u.test(name)) name = tidy(sized.rest);
  // "zara strickpullover" -> "Strickpullover"
  if (branded.brand && name !== input) name = capitalize(name);
  if (!input && fromUrl.text) {
    const brand = keepBrand ? (slug.brand ?? fromUrl.brand) : undefined;
    name = [brand, nameFromSlug(tidy(slug.rest))].filter(Boolean).join(' ');
  }

  return {
    name: name || undefined,
    link: link || undefined,
    // Im Namen steht die Marke am sichersten: hm.com verkauft auch Arket
    brand: branded.brand ?? slug.brand ?? fromUrl.brand ?? (site.shop && !isRetailer(site.shop) ? normalizeBrand(site.shop) : undefined),
    price: priced.price,
    size: sized.size ?? slugSize.size,
    shop: fromUrl.shop ?? site.shop,
    ...guessFromText([branded.rest, ...more, slug.rest], fallback),
  };
}
