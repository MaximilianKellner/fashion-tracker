// Holt eine Shop-Produktseite über ihren Link und liest die Produktdaten heraus: schema.org (JSON-LD), Open Graph und ein paar
// Shop-Besonderheiten. Ergebnis sind dieselben Rohdaten, die auch das Lesezeichen liefert (-> normalizeProduct).
// Es ist ein einzelner, als fashion-tracker gekennzeichneter Abruf. Lehnt ein Shop das ab (H&M, Zara), wird das nicht umgangen,
// sondern gemeldet: dann hilft das Lesezeichen im eigenen Browser.
import { colorsInText } from './colors.mjs';
import { guessFromText } from './item-guess.mjs';
import { assertPublicHttps, cleanText, USER_AGENT } from './product-import.mjs';

const MAX_PAGE_BYTES = 8 * 1024 * 1024;
const MAX_REDIRECTS = 6;
const TIMEOUT = 15_000;

// ---------- Link ----------

const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|dclid|igshid|ttclid|epik|srsltid|awc|wt_\w+|mc_[ce]id|_ga|_gl|bm-verify)$/i;

/** Werbe-Parameter entfernen und http auf https heben. Ungültiges -> undefined */
export function cleanLink(link) {
  let u;
  try {
    u = new URL(String(link ?? '').trim());
  } catch {
    return undefined;
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return undefined;
  u.protocol = 'https:';
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  return u.toString();
}

// ---------- HTML ----------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', euro: '€', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é' };
const decode = (s) =>
  String(s ?? '').replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
const stripTags = (s) => cleanText(decode(String(s ?? '').replace(/<[^>]*>/g, ' ')));

function readMeta(html) {
  const meta = new Map();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attr = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3]]));
    const key = (attr.property ?? attr.name)?.toLowerCase();
    if (key && attr.content && !meta.has(key)) meta.set(key, cleanText(decode(attr.content)));
  }
  return meta;
}

function readJsonLd(html) {
  const nodes = [];
  const collect = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(collect);
    nodes.push(node);
    collect(node['@graph']);
    collect(node.mainEntity);
  };
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      // Manche Shops lassen Zeilenumbrüche mitten in Texten stehen, das ist kein gültiges JSON
      collect(JSON.parse(json.replace(/[\u0000-\u001f]+/g, ' ')));
    } catch {
      // kaputter Block: die anderen reichen meist
    }
  }
  return nodes;
}

// ---------- schema.org ----------

const list = (v) => (v === undefined || v === null ? [] : [v].flat());
const isType = (n, t) => list(n['@type']).some((x) => String(x).replace(/^https?:\/\/schema\.org\//, '') === t);
const nameOf = (v) => {
  const x = list(v)[0];
  return typeof x === 'string' ? x : typeof x?.name === 'string' ? x.name : '';
};
const imagesOf = (v) => list(v).flatMap((i) => (typeof i === 'string' ? i : (i?.contentUrl ?? i?.url ?? []))).filter((i) => typeof i === 'string');
const offersOf = (n) => list(n?.offers).flatMap((o) => [o, ...list(o?.offers)]).filter((o) => o && typeof o === 'object');

/** Euro-Preis der Angebote; Fremdwährungen zählen nicht (die App rechnet nur in Euro) */
function priceOf(n) {
  for (const o of offersOf(n)) {
    const spec = list(o.priceSpecification)[0];
    const price = o.price ?? spec?.price ?? o.lowPrice;
    const currency = o.priceCurrency ?? spec?.priceCurrency ?? 'EUR';
    if (price && currency === 'EUR') return price;
  }
  return undefined;
}

const variantUrl = (v) => offersOf(v)[0]?.url ?? v.url ?? v['@id'] ?? '';

/** Variante, die der Link meint. `exact`: der Link nennt sie genau (dann stimmt auch die Größe) */
function pickVariant(variants, url, title) {
  const here = new URL(url);
  const at = variants.map((variant) => {
    try {
      return { variant, u: new URL(variantUrl(variant), url) };
    } catch {
      return { variant };
    }
  });
  const samePath = at.filter(({ u }) => u?.pathname === here.pathname);
  const params = [...here.searchParams].filter(([k]) => /^(v1|vid|variant|size|sku|color|colou?rDisplayCode)$/i.test(k));
  const hits = params.length ? samePath.filter(({ u }) => params.every(([k, v]) => u.searchParams.get(k) === v)) : [];
  if (hits.length) return { variant: hits[0].variant, exact: hits.length === 1 };
  const low = title.toLowerCase();
  const byColor = variants.find((v) => typeof v.color === 'string' && v.color && low.includes(v.color.toLowerCase()));
  return { variant: samePath[0]?.variant ?? byColor ?? variants[0], exact: variants.length === 1 };
}

// ---------- Material ----------

const PART = String.raw`\d{1,3}\s?%\s?(?:(?:recycl|recycel|bio|organic)\p{L}*[ -])?\p{L}[\p{L}\- ]{2,40}?`;
// Zwischen den Teilen darf das Komma fehlen. Ende: Satzzeichen, HTML-Grenze (¦), ein großgeschriebenes Wort oder eine Zahl
const COMPOSITION = new RegExp(String.raw`(${PART}(?:\s?[,;/|+]?\s?${PART})*)(?=\s?[,;/|+"'\\.)\]¦]|\s-\s|\s?$|\s\p{Lu}|\s\d)`, 'gu');
const MATERIAL_LABEL = /(material|stoff|composition|zusammensetzung|k(?:ö|oe)rper|gewebe|fabric)/i;
const NOT_OUTER = /(futter|f(?:ü|ue)llung|sohle|lining|padding|foder|taschen|bes(?:a|ä)tz)/i;

/** "70% Polyester, 21% Wolle" aus der Seite. Nur mit Beschriftung davor, sonst wären es leicht Angaben anderer Produkte. */
export function findComposition(text, needLabel = true) {
  for (const m of text.matchAll(COMPOSITION)) {
    const parts = [...m[1].matchAll(/(\d{1,3})\s?%\s?([\p{L}][\p{L}\- ]*)/gu)];
    const sum = parts.reduce((s, p) => s + Number(p[1]), 0);
    if (sum < 95 || sum > 101) continue;
    if (!parts.some((p) => guessFromText(p[2]).material)) continue;
    const before = text.slice(Math.max(0, m.index - 70), m.index);
    // Die letzte Beschriftung davor zählt: "Körper: 66 % … / Futter: 100 % …"
    const label = before.split(/[%;]/).at(-1);
    if (NOT_OUTER.test(label) && !/oberstoff|obermaterial|au(?:ß|ss)en/i.test(label)) continue;
    if (needLabel && !MATERIAL_LABEL.test(label)) continue;
    return cleanText(m[1]);
  }
  return '';
}

// ---------- Shops ohne vollständige schema.org-Daten ----------

const unescapeJson = (s) => s.replace(/\\+"/g, '"').replace(/\\+u002F/gi, '/').replace(/\\+\//g, '/');

const SHOPS = [
  {
    // Uniqlo: Farbe steckt als Nummer im Link, der Aktionspreis steht neben dem alten
    host: /(^|\.)uniqlo\.com$/,
    read(html, url) {
      const prices = html.match(/"prices":\{"base":\{"currency":\{"code":"(\w+)"[^}]*\},"value":([\d.]+)\}(?:,"promo":\{"currency":\{[^}]*\},"value":([\d.]+))?/);
      const own = html.match(/property="og:image" content="([^"]+)"/)?.[1] ?? '';
      const id = own.match(/imagesgoods\/(\d+)\//)?.[1];
      const code = new URL(url).searchParams.get('colorDisplayCode') ?? own.match(/goods_(\d{2})_/)?.[1];
      const chip = id && html.match(new RegExp(`goods_${/^\d{2}$/.test(code) ? code : '\\d{2}'}_${id}_chip[^"]*"\\s+alt="([^"]+)"`));
      return {
        brand: 'UNIQLO',
        price: prices?.[1] === 'EUR' ? (prices[3] ?? prices[2]) : undefined,
        color: chip ? decode(chip[1]) : '',
        images: id && /^\d{2}$/.test(code) ? [own.replace(/goods_\d{2}_/, `goods_${code}_`)] : [],
      };
    },
  },
  {
    // Vinted: gebraucht, ohne schema.org. Marke und Preis stehen in den Seitendaten
    host: /(^|\.)vinted\.[a-z.]+$/,
    read(html) {
      const text = unescapeJson(html);
      const price = text.match(/"price":\{"amount":"([\d.]+)","currency_code":"EUR"\}/)?.[1];
      const brand = text.match(/"brand_dto":\{[^}]*"title":"([^"]+)"/)?.[1];
      const images = [...html.matchAll(/data-testid="item-photo-\d+"[^>]*>\s*<img[^>]*\ssrc="([^"]+)"/g)].map((m) => decode(m[1]));
      return { brand, price, images: [...new Set(images)] };
    },
  },
];

// ---------- Auslesen ----------

const filled = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => (Array.isArray(v) ? v.length : v)));

/** Produktseite -> Rohdaten wie vom Lesezeichen, oder null, wenn kein Produkt darauf steht */
export function parseProductPage(html, url) {
  const meta = readMeta(html);
  const nodes = readJsonLd(html);
  const title = stripTags(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
  const ogTitle = meta.get('og:title') ?? '';

  const group = nodes.find((n) => isType(n, 'ProductGroup'));
  // Bei mehreren Produkten (Empfehlungen, Bewertungen) das mit Angebot und Bild
  const products = nodes.filter((n) => isType(n, 'Product') && !n.isVariantOf);
  const product = products.find((n) => priceOf(n) && n.image) ?? products.find((n) => n.offers) ?? products[0];
  const base = group ?? product ?? {};
  const variants = list(group?.hasVariant).filter((v) => v && typeof v === 'object');
  const { variant, exact } = variants.length ? pickVariant(variants, url, `${title} ${ogTitle}`) : { variant: product ?? {}, exact: false };
  const shop = filled(SHOPS.find((s) => s.host.test(new URL(url).hostname))?.read(html, url));

  // Ohne schema.org nur, wenn die Seite sich als Produkt ausweist oder der Shop bekannt ist
  const isProduct = nameOf(base.name) || /product/i.test(meta.get('og:type') ?? '') || meta.has('product:price:amount') || shop.price;
  if (!isProduct) return null;

  const crumbs = nodes
    .filter((n) => isType(n, 'BreadcrumbList'))
    .flatMap((b) => list(b.itemListElement).map((el) => el?.name || el?.item?.name))
    .filter((n) => typeof n === 'string')
    .map(decode);

  const description = stripTags(decode(nameOf(base.description) || nameOf(variant.description) || meta.get('og:description')));
  const h1 = stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const name = stripTags(decode(nameOf(base.name) || nameOf(variant.name))) || ogTitle || h1 || title;

  // Farbe: Feld, sonst die Texte, in denen Shops sie üblicherweise nennen
  let color = [variant.color, base.color, meta.get('product:color')].map((c) => cleanText(decode(nameOf(c)))).find(Boolean) ?? '';
  if (!color && !colorsInText(name).length) {
    const from = [nameOf(variant.name).match(/\(([^)]+)\)\s*$/)?.[1], ogTitle, meta.get('og:image:alt'), meta.get('twitter:image:alt'), title];
    color = colorsInText(from.find((t) => t && colorsInText(t).length) ?? '').join('/');
  }

  const currency = meta.get('product:price:currency') ?? meta.get('og:price:currency') ?? 'EUR';
  const metaPrice = currency === 'EUR' ? (meta.get('product:price:amount') ?? meta.get('og:price:amount')) : undefined;
  const material =
    cleanText(decode(nameOf(variant.material) || nameOf(base.material))) ||
    findComposition(description, false);
  const composition = /%/.test(material) ? material : findComposition(decode(html).replace(/\\u003c.*?\\u003e|<[^>]*>/g, ' ¦ '));

  const absolute = (src) => {
    try {
      const u = new URL(decode(src), url);
      u.protocol = 'https:';
      return u.toString();
    } catch {
      return '';
    }
  };
  // Vorschaubilder für soziale Netze sind oft beschnitten, deshalb nur ohne andere Bilder
  const own = [...imagesOf(shop.images), ...imagesOf(variant.image), ...imagesOf(base.image), ...imagesOf(product?.image)];
  const social = meta.get('og:image:secure_url') ?? meta.get('og:image') ?? '';
  // Dasselbe Bild mit Größenangabe: ohne liefert z. B. Marc O'Polo nur eine Briefmarke
  const images = own.length ? own.map((src) => (!src.includes('?') && social.startsWith(`${src}?`) ? social : src)) : [social].filter(Boolean);

  return {
    url,
    name,
    brand: shop.brand ?? cleanText(decode(nameOf(base.brand) || nameOf(variant.brand) || (meta.get('product:brand') ?? meta.get('og:brand') ?? ''))),
    price: shop.price ?? priceOf(variant) ?? priceOf(base) ?? priceOf(product) ?? metaPrice,
    color: shop.color ?? color,
    material: composition || material,
    pattern: nameOf(variant.pattern) || nameOf(base.pattern),
    size: exact ? cleanText(nameOf(variant.size)) : '',
    category: cleanText(decode(nameOf(base.category) || (meta.get('product:category') ?? ''))),
    breadcrumbs: crumbs.slice(-4),
    images: [...new Set(images.map(absolute).filter(Boolean))].slice(0, 12),
    description: description.slice(0, 400),
    site: meta.get('og:site_name') ?? '',
  };
}

// ---------- Abrufen ----------

/** Folgt Weiterleitungen einzeln, damit keine ins Heimnetz führt. */
async function fetchPage(start, accept, signal) {
  let url = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublicHttps(url);
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5' },
      redirect: 'manual',
      signal,
    });
    const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!to) return { res, url };
    await res.body?.cancel();
    url = cleanLink(new URL(to, url).toString()) ?? url;
  }
  throw new Error('Zu viele Weiterleitungen');
}

async function readText(res) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    size += chunk.length;
    if (size > MAX_PAGE_BYTES) break; // die Produktdaten stehen weit vorne
    chunks.push(chunk);
  }
  const charset = res.headers.get('content-type')?.match(/charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(charset).decode(Buffer.concat(chunks));
  } catch {
    return Buffer.concat(chunks).toString('utf8');
  }
}

/** Shopify-Shops nennen in schema.org oft nur ein Bild; unter /products/<name>.js stehen alle, öffentlich und dafür gedacht. */
async function shopifyImages(html, url, signal) {
  const path = new URL(url).pathname.match(/\/products\/[^/]+/)?.[0];
  if (!path || !/\/cdn\/shop\/|cdn\.shopify\.com/.test(html)) return [];
  try {
    const { res } = await fetchPage(new URL(`${path}.js`, url).toString(), 'application/json', signal);
    if (!res.ok) return [];
    const { images } = JSON.parse(await readText(res));
    return list(images).filter((i) => typeof i === 'string').map((i) => new URL(i, url).toString().replace(/^http:/, 'https:'));
  } catch {
    return [];
  }
}

/**
 * Produkt über seinen Link holen.
 * @returns {Promise<{ status: 'ok' | 'blocked' | 'missing' | 'empty' | 'error', url: string, raw?: object }>}
 *   blocked = der Shop lässt Abrufe durch Programme nicht zu, missing = Seite gibt es nicht mehr, empty = keine Produktseite
 */
export async function fetchProduct(link) {
  const start = cleanLink(link);
  if (!start) return { status: 'error', url: '' };
  const signal = AbortSignal.timeout(TIMEOUT);
  try {
    const { res, url } = await fetchPage(start, 'text/html,application/xhtml+xml', signal);
    if (res.status === 404 || res.status === 410) return { status: 'missing', url };
    if ([401, 403, 405, 406, 429, 503].includes(res.status)) return { status: 'blocked', url };
    if (!res.ok) return { status: 'error', url };
    if (!/html/i.test(res.headers.get('content-type') ?? 'text/html')) return { status: 'empty', url };
    const html = await readText(res);
    const raw = parseProductPage(html, url);
    if (raw) {
      if (raw.images.length < 2) raw.images = [...new Set([...raw.images, ...(await shopifyImages(html, url, signal))])].slice(0, 12);
      return { status: 'ok', url, raw };
    }
    // Statt des Produkts eine Prüfseite ("Sind Sie ein Mensch?")
    const challenge = /bm-verify|captcha|challenge-platform|_Incapsula_|px-captcha|datadome|Access Denied|Just a moment/i.test(html.slice(0, 60_000));
    return { status: challenge && html.length < 100_000 ? 'blocked' : 'empty', url };
  } catch (e) {
    return { status: 'error', url: start, message: e.message };
  }
}
