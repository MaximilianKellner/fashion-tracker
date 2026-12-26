// Übersetzt Rohdaten einer Shop-Produktseite (vom Lesezeichen "Zum Kleiderschrank" oder aus product-page.mjs) in das Datenschema
// und lädt Produktbilder herunter. Getestet mit Zara, H&M und About You (schema.org ProductGroup).
import dns from 'node:dns/promises';
import net from 'node:net';
import { normalizeBrand } from './brands.mjs';
import { normalizePrice } from './schema.mjs';
import { colorInfo, mapColors, translit } from './colors.mjs';
import { guessDefaults, guessFromText } from './item-guess.mjs';
import { isRetailer, parseProductText } from './product-text.mjs';

export { mapColors };

// ---------- Text ----------

/** Entfernt unsichtbare Zeichen (About You hängt z. B. U+200C an Namen) und doppelte Leerzeichen. */
export function cleanText(text) {
  return String(text ?? '')
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "STRICKPULLOVER MIT REISSVERSCHLUSS" -> "Strickpullover mit reissverschluss" (Großschreibung kennt man nicht) */
function fixCaps(text) {
  const letters = text.replace(/[^A-Za-zÄÖÜäöü]/g, '');
  if (letters && letters === letters.toUpperCase()) {
    const lower = text.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return text;
}

// ---------- Material ----------

/** "100% baumwolle" -> "baumwolle", "Polyester/Elasthan" -> "polyester", "70% Wolle, 30% Polyamid" -> "wolle" */
export function mainMaterial(raw) {
  const text = translit(cleanText(raw));
  if (!text) return undefined;
  const parts = [...text.matchAll(/(\d{1,3})\s*%\s*([a-z-]+)/g)].map((m) => ({ pct: Number(m[1]), name: m[2] }));
  if (parts.length) return parts.sort((a, b) => b.pct - a.pct)[0].name;
  return text.split(/[\/,;]/)[0].trim().split(' ')[0] || undefined;
}

// ---------- Normalisieren ----------

const IMAGE_SIZE_PARAMS = ['w', 'width', 'imwidth'];

/** Nur https, keine Dubletten (gleiches Bild in anderer Größe), Größenparameter auf mind. 1024px anheben. */
function normalizeImages(urls) {
  const seen = new Set();
  const result = [];
  for (const raw of urls) {
    if (typeof raw !== 'string' || !raw.startsWith('https://')) continue;
    let u;
    try {
      u = new URL(raw);
    } catch {
      continue;
    }
    const id = u.origin + u.pathname;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const p of IMAGE_SIZE_PARAMS) {
      const n = Number(u.searchParams.get(p));
      if (n && n < 1024) u.searchParams.set(p, '1024');
    }
    u.searchParams.delete('height'); // sonst wird beschnitten bzw. verzerrt
    result.push(u.toString());
    if (result.length === 4) break;
  }
  return result;
}

/**
 * Rohdaten vom Lesezeichen -> Vorschlag für Kleidungsstück/Wunsch.
 * raw: { url, name, brand, price, color, material, pattern, category, size, breadcrumbs[], images[], description, site }
 */
export function normalizeProduct(raw) {
  // Manche Händler nennen sich selbst als Marke (og:site_name "ABOUT YOU")
  // oder tragen eine Artikelnummer ein ("ls-008")
  const shopBrand = isRetailer(raw.brand) || /^[a-z]{0,4}[-_ ]?\d{2,}$/i.test(cleanText(raw.brand)) ? '' : cleanText(raw.brand);
  const url = typeof raw.url === 'string' && /^https?:\/\//.test(raw.url) ? raw.url : undefined;
  let name = fixCaps(cleanText(raw.name));
  // Marke steht schon im eigenen Feld; Farbanhänge wie "- Braun" entfernen
  // (in der Schreibweise des Shops oder der üblichen)
  const prefix = [shopBrand, normalizeBrand(shopBrand)].find((b) => b && name.toLowerCase().startsWith(b.toLowerCase() + ' '));
  if (prefix) name = name.slice(prefix.length + 1);
  const withColor = name; // die angehängte Farbe ("… - Beige") zählt beim Erkennen mit
  name = name.replace(/\s+-\s+[^-]+$/, (m) => (mapColors(m.slice(3)).length ? '' : m)).trim();

  // Angehängte Farbe und Artikelnummer ("Runfalcon 2.0 K FY9496 Weiß")
  const shopColor = cleanText(raw.color);
  if (shopColor && name.toLowerCase().endsWith(` ${shopColor.toLowerCase()}`)) name = name.slice(0, -shopColor.length).trim();
  name = name.replace(/(\S+\s.*)\s[A-Z]{1,3}\d{4,}[A-Z\d-]*$/, '$1').trim();

  const breadcrumbs = (raw.breadcrumbs ?? []).map(cleanText).filter(Boolean);
  const description = cleanText(raw.description).slice(0, 400);
  // Name zuerst, dann Shop-Kategorie, Brotkrumen und Link, die Beschreibung als Fallback
  const guess = parseProductText({
    text: withColor,
    url,
    brands: shopBrand ? [shopBrand] : [],
    more: [cleanText(raw.category), ...breadcrumbs.slice(-2).reverse()],
    fallback: description,
  });
  // Ohne Name (Shop blockiert) den aus dem Link nehmen
  name = parseProductText({ text: name, brands: shopBrand ? [shopBrand] : [] }).name ?? guess.name;
  const brand = normalizeBrand(shopBrand) ?? guess.brand;
  const { category, subcategory } = guess;
  const pattern = guessFromText(raw.pattern ?? '').pattern ?? guess.pattern;
  // Hauptmaterial in die üblichen Werte übersetzen ("merinowolle" -> "merino")
  const shopMaterial = mainMaterial(raw.material);
  const material = (shopMaterial && (guessFromText(shopMaterial).material ?? guess.material ?? shopMaterial)) || guess.material;
  // Neben bekannten Farben sind unbekannte Wörter nur Shop-Namen dafür ("dark red/mörkröd", "Focus Olive/Black")
  const shopColors = mapColors(raw.color ?? '');
  const known = shopColors.filter(colorInfo);
  const colors = known.length ? known : shopColors;
  // Formalität und Saisons aus Unterkategorie, Material und Name, damit der Outfit-Builder alles hat
  const { formality, seasons } = guessDefaults({ category, subcategory, material, name, pattern });
  const price = normalizePrice(raw.price) || guess.price;

  return {
    name: name || '',
    brand,
    category,
    subcategory,
    colors: colors.length ? colors : guess.colors,
    material,
    materialRaw: cleanText(raw.material) || undefined,
    fit: guess.fit,
    pattern: pattern ?? 'uni',
    formality,
    seasons,
    price: price && price > 0 ? price : undefined,
    size: cleanText(raw.size) || guess.size,
    // Bekannte Shops in üblicher Schreibweise ("Zalando Shop" -> "Zalando"), sonst wie sich die Seite nennt
    shop: guess.shop && !guess.shop.includes('.') ? guess.shop : cleanText(raw.site) || guess.shop,
    link: url,
    images: normalizeImages(raw.images ?? []),
    description,
  };
}

// ---------- Bilder herunterladen ----------

export const USER_AGENT = 'fashion-tracker/1.0 (privater Kleiderschrank)';
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const v6 = ip.toLowerCase();
  return v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80') || v6.startsWith('::ffff:');
}

/** Nur öffentliche https-Adressen, damit niemand über die Website Geräte im Heimnetz abfragen kann. */
export async function assertPublicHttps(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('Nur https-Bilder werden geladen');
  const addresses = net.isIP(u.hostname) ? [{ address: u.hostname }] : await dns.lookup(u.hostname, { all: true });
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new Error('Adresse im lokalen Netz nicht erlaubt');
}

/** Lädt ein Produktbild herunter und gibt es als Buffer zurück (wird danach mit processPhoto verarbeitet). */
export async function downloadImage(url) {
  await assertPublicHttps(url);
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
    signal: AbortSignal.timeout(20_000),
    redirect: 'follow',
  });
  if (res.url !== url) await assertPublicHttps(res.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error('Kein Bild');
  if (Number(res.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) throw new Error('Bild zu groß');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_IMAGE_BYTES) throw new Error('Bild zu groß');
  return buf;
}
