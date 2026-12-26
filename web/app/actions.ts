"use server";

import fs from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as lib from "@lib/data.mjs";
import { translit } from "@lib/colors.mjs";
import { normalizeBrand } from "@lib/brands.mjs";
import { processPhoto } from "@lib/photo.mjs";
import { checkForUpdate as checkCode, commitAndPush } from "@lib/git-sync.mjs";
import { downloadImage, normalizeProduct } from "@lib/product-import.mjs";
import { fetchProduct } from "@lib/product-page.mjs";
import { parseProductText, parseProductUrl } from "@lib/product-text.mjs";
import {
  ITEM_FIELDS,
  APPEARANCE,
  ageFromBirthdate,
  MEASUREMENTS,
  OUTFIT_FIELDS,
  PALETTE,
  PROFILE_FIELDS,
  RECOMMENDATION_FIELDS,
  RECOMMENDATION_STATUS,
  SIZES,
  WISHLIST_FIELDS,
  isIsoDate,
  normalizeDate,
  normalizePrice,
  subcategoryError,
  validateFields,
} from "@lib/schema.mjs";
import { isSafeId } from "@/lib/data";
import type { ImportedProduct } from "@/lib/import";
import { suggestOutfits } from "@/lib/suggestions";
import type { FormState, ItemData, OutfitData, ProfileData, RecommendationData, WishData } from "@/lib/types";

// ---------- Hilfsfunktionen zum Auslesen der Formulare ----------

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
};

const num = (fd: FormData, key: string) => {
  const v = text(fd, key);
  if (v === undefined) return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

/** Preis aus dem Formular: "49,95 €", "1.299,00" usw. -> Zahl; NaN bei ungültiger Eingabe */
const price = (fd: FormData, key: string) => {
  const v = text(fd, key);
  return v === undefined ? undefined : (normalizePrice(v) ?? NaN);
};

const all = (fd: FormData, key: string) =>
  fd.getAll(key).filter((v): v is string => typeof v === "string" && v.trim() !== "");

/** "Navy, Weiß" -> ["navy", "weiss"] */
const list = (fd: FormData, key: string) =>
  (text(fd, key) ?? "")
    .split(",")
    .map(translit)
    .filter(Boolean);

const PHOTO_FILE = /^photo-\d+\.webp$/;

/** Ein Foto des Formulars in Speicher-Reihenfolge: schon gespeichert, oder Bild bzw. Datei, die neu verarbeitet wird */
type PhotoPlan = { keep: string } | { input: Buffer | string; what: string };

/**
 * Liest die Fotoauswahl (Feld photoOrder, siehe usePhotoPicker): gespeicherte Fotos (saved:), Fotos aus carryDir
 * (carried:, z. B. vom Wunsch), Bilder aus dem Web (web:) und hochgeladene Dateien (upload, Feld photos).
 * Lädt die Web-Bilder schon hier herunter, damit bei einem Fehler nichts halb angelegt wird.
 */
async function planPhotos(fd: FormData, saved: string[], carryDir?: string): Promise<PhotoPlan[] | { error: string }> {
  const uploads = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const plan: PhotoPlan[] = [];
  let webCount = 0;
  for (const entry of all(fd, "photoOrder")) {
    const [type, ...rest] = entry.split(":");
    const value = rest.join(":");
    if (type === "saved" && saved.includes(value)) plan.push({ keep: value });
    else if (type === "carried" && carryDir && PHOTO_FILE.test(value)) plan.push({ input: path.join(carryDir, value), what: "Ein übernommenes Foto" });
    else if (type === "upload" && uploads.length) {
      const file = uploads.shift()!;
      plan.push({ input: Buffer.from(await file.arrayBuffer()), what: `Foto "${file.name}"` });
    } else if (type === "web" && ++webCount <= 8) {
      try {
        plan.push({ input: await downloadImage(value), what: "Ein Produktbild" });
      } catch (err) {
        return { error: `Produktbild konnte nicht geladen werden (${(err as Error).message}). Bild entfernen und erneut speichern.` };
      }
    }
  }
  return plan;
}

/**
 * Speichert die Fotos in dir: neue werden verarbeitet, nicht mehr gewählte gespeicherte gelöscht und alle in der
 * gewählten Reihenfolge zu photo-1.webp, photo-2.webp … umbenannt. Gibt die Dateinamen in dieser Reihenfolge zurück.
 */
async function storePhotos(plan: PhotoPlan[], dir: string, saved: string[]): Promise<string[] | { error: string }> {
  const names: string[] = [];
  for (const p of plan) {
    if ("keep" in p) {
      names.push(p.keep);
      continue;
    }
    try {
      names.push(await processPhoto(p.input, dir));
    } catch {
      return { error: `${p.what} konnte nicht gelesen werden (Format nicht unterstützt?)` };
    }
  }
  for (const photo of saved) {
    if (PHOTO_FILE.test(photo) && !names.includes(photo)) await fs.rm(path.join(dir, photo), { force: true });
  }
  // Erst auf Zwischennamen, damit sich die Umbenennungen nicht gegenseitig überschreiben
  const target = names.map((_, i) => `photo-${i + 1}.webp`);
  if (names.some((n, i) => n !== target[i])) {
    for (const [i, n] of names.entries()) await fs.rename(path.join(dir, n), path.join(dir, `sort-${i}.tmp`));
    for (const [i, t] of target.entries()) await fs.rename(path.join(dir, `sort-${i}.tmp`), path.join(dir, t));
  }
  return target;
}

/** Seiten neu laden lassen und die Änderung (falls GIT_AUTOSYNC=1) committen und pushen */
function refreshAll(commitMessage: string) {
  revalidatePath("/", "layout");
  commitAndPush(commitMessage);
}

// ---------- Kleidungsstücke ----------

export async function saveItem(_prev: FormState, fd: FormData): Promise<FormState> {
  const existingId = text(fd, "id");
  if (existingId !== undefined && !isSafeId(existingId)) return { errors: ["Ungültige ID"] };

  const previous = existingId ? await lib.readItem(existingId).catch(() => null) : null;
  if (existingId && !previous) return { errors: ["Teil nicht gefunden"] };

  const savedPhotos = (previous?.data.photos as string[] | undefined) ?? [];

  const rawDate = text(fd, "purchaseDate");
  const purchase = {
    date: rawDate === undefined ? undefined : (normalizeDate(rawDate) ?? rawDate),
    price: price(fd, "purchasePrice"),
    shop: text(fd, "purchaseShop"),
  };
  const data: ItemData = {
    name: text(fd, "name") ?? "",
    category: text(fd, "category") ?? "",
    subcategory: text(fd, "subcategory"),
    colors: list(fd, "colors"),
    pattern: text(fd, "pattern"),
    material: text(fd, "material"),
    brand: normalizeBrand(text(fd, "brand")),
    size: text(fd, "size"),
    fit: text(fd, "fit"),
    seasons: all(fd, "seasons"),
    formality: num(fd, "formality"),
    status: text(fd, "status") ?? "aktiv",
    purchase: Object.values(purchase).some((v) => v !== undefined) ? purchase : undefined,
    tags: list(fd, "tags"),
    link: text(fd, "link"),
  };

  const errors = validateFields(data, ITEM_FIELDS);
  const subError = subcategoryError(data.category, data.subcategory);
  if (subError) errors.push(subError);
  if (purchase.price !== undefined && Number.isNaN(purchase.price)) errors.push("Preis nicht erkannt (z. B. 39,90 oder 39,90 €)");
  if (purchase.date !== undefined && !isIsoDate(purchase.date)) errors.push("Kaufdatum ist kein gültiges Datum (JJJJ-MM-TT oder TT.MM.JJJJ)");
  if (data.link && !/^https?:\/\//.test(data.link)) errors.push("Link muss mit http:// oder https:// beginnen");
  if (errors.length) return { errors };

  // Aus der Wunschliste gekauft: ausgewählte Fotos des Wunsches übernehmen
  const fromWish = text(fd, "fromWish");
  const plan = await planPhotos(fd, savedPhotos, fromWish && isSafeId(fromWish) ? lib.photoDir("wishlist", fromWish) : undefined);
  if ("error" in plan) return { errors: [plan.error] };

  const id = existingId ?? lib.makeId(data.name, await lib.listIds("items"));
  const photos = await storePhotos(plan, lib.photoDir("items", id), savedPhotos);
  if ("error" in photos) return { errors: [photos.error] };
  data.photos = photos;

  // Leere Listen nicht in die Datei schreiben
  if (!data.seasons?.length) delete data.seasons;
  if (!data.tags?.length) delete data.tags;
  if (!data.photos?.length) delete data.photos;

  await lib.writeItem(id, data, text(fd, "body") ?? "");

  // Item aus der Wunschliste gekauft -> Wunsch abhaken
  if (fromWish && isSafeId(fromWish)) {
    const wish = await lib.readWish(fromWish).catch(() => null);
    if (wish) await lib.writeWish(fromWish, { ...wish.data, status: "gekauft" }, wish.body);
  }

  refreshAll(`Website: ${existingId ? "Teil geändert" : "Teil hinzugefügt"}: ${data.name}`);
  redirect(`/items/${id}`);
}

/** Kaufdaten mehrerer Teile auf einmal setzen (Statistik); ein leeres Datum entfernt es */
export async function savePurchaseDates(entries: { id: string; date: string }[]): Promise<FormState> {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  // Erst alles prüfen, damit bei einem Fehler nichts halb gespeichert ist
  const items = [];
  for (const { id, date } of entries) {
    if (!isSafeId(id) || typeof date !== "string") return { errors: ["Ungültige Eingabe."] };
    const item = await lib.readItem(id).catch(() => null);
    if (!item) return { errors: ["Ein Teil wurde nicht gefunden. Bitte die Seite neu laden."] };
    if (date && !isIsoDate(date)) return { errors: [`Das Datum bei „${item.data.name}“ ist ungültig.`] };
    if (date > lib.today()) return { errors: [`Das Datum bei „${item.data.name}“ liegt in der Zukunft.`] };
    items.push({ id, date, item });
  }
  for (const { id, date, item } of items) {
    // Leere Felder lässt der Speicher weg, wie in saveItem
    const purchase = { ...(item.data.purchase as ItemData["purchase"]), date: date || undefined };
    const filled = Object.values(purchase).some((v) => v !== undefined);
    await lib.writeItem(id, { ...item.data, purchase: filled ? purchase : undefined }, item.body);
  }
  refreshAll(`Website: Kaufdatum geändert: ${items.length === 1 ? items[0].item.data.name : `${items.length} Teile`}`);
  return null;
}

export async function deleteItem(id: string) {
  if (!isSafeId(id)) return;
  await lib.deleteItem(id);
  // Verweise in Outfits entfernen, damit die Daten gültig bleiben
  for (const outfit of await lib.readOutfits()) {
    const items = (outfit.data.items as string[]) ?? [];
    if (items.includes(id)) {
      await lib.writeOutfit(outfit.id, { ...outfit.data, items: items.filter((i) => i !== id) }, outfit.body);
    }
  }
  refreshAll(`Website: Teil gelöscht: ${id}`);
  redirect("/");
}

// ---------- Outfits ----------

export async function saveOutfit(_prev: FormState, fd: FormData): Promise<FormState> {
  const existingId = text(fd, "id");
  if (existingId !== undefined && !isSafeId(existingId)) return { errors: ["Ungültige ID"] };

  const data: OutfitData = {
    name: text(fd, "name") ?? "",
    items: all(fd, "items").filter(isSafeId),
    occasion: text(fd, "occasion"),
    seasons: all(fd, "seasons"),
    rating: num(fd, "rating"),
    source: text(fd, "source") ?? "ich",
  };
  const errors = validateFields(data, OUTFIT_FIELDS);
  if (errors.length) return { errors };
  if (!data.seasons?.length) delete data.seasons;

  const id = existingId ?? lib.makeId(data.name, await lib.listIds("outfits"));
  await lib.writeOutfit(id, data, text(fd, "body") ?? "");
  refreshAll(`Website: Outfit ${existingId ? "geändert" : "gespeichert"}: ${data.name}`);
  redirect("/outfits");
}

export async function deleteOutfit(id: string) {
  if (!isSafeId(id)) return;
  await lib.deleteOutfit(id);
  refreshAll(`Website: Outfit gelöscht: ${id}`);
}

// ---------- Wunschliste ----------

export async function saveWish(_prev: FormState, fd: FormData): Promise<FormState> {
  const existingId = text(fd, "id");
  if (existingId !== undefined && !isSafeId(existingId)) return { errors: ["Ungültige ID"] };

  const previous = existingId ? await lib.readWish(existingId).catch(() => null) : null;
  if (existingId && !previous) return { errors: ["Wunsch nicht gefunden"] };
  const savedPhotos = (previous?.data.photos as string[] | undefined) ?? [];

  const data: WishData = {
    name: text(fd, "name") ?? "",
    category: text(fd, "category"),
    link: text(fd, "link"),
    price: price(fd, "price"),
    priority: num(fd, "priority"),
    reason: text(fd, "reason"),
    status: text(fd, "status") ?? "offen",
    fills_gap: text(fd, "fills_gap"),
  };
  const errors = validateFields(data, WISHLIST_FIELDS);
  if (data.price !== undefined && Number.isNaN(data.price)) errors.push("Preis nicht erkannt (z. B. 39,90 oder 39,90 €)");
  if (data.link && !/^https?:\/\//.test(data.link)) errors.push("Link muss mit http:// oder https:// beginnen");
  if (errors.length) return { errors };

  const plan = await planPhotos(fd, savedPhotos);
  if ("error" in plan) return { errors: [plan.error] };

  const id = existingId ?? lib.makeId(data.name, await lib.listIds("wishlist"));
  const photos = await storePhotos(plan, lib.photoDir("wishlist", id), savedPhotos);
  if ("error" in photos) return { errors: [photos.error] };
  data.photos = photos;
  if (!data.photos?.length) {
    delete data.photos;
    await fs.rm(lib.photoDir("wishlist", id), { recursive: true, force: true });
  }

  await lib.writeWish(id, data, text(fd, "body") ?? "");
  refreshAll(`Website: Wunsch ${existingId ? "geändert" : "hinzugefügt"}: ${data.name}`);
  redirect("/wishlist");
}

export async function setWishStatus(id: string, status: string) {
  if (!isSafeId(id) || !["offen", "gekauft", "verworfen"].includes(status)) return;
  const wish = await lib.readWish(id);
  await lib.writeWish(id, { ...wish.data, status }, wish.body);
  refreshAll(`Website: Wunsch ${status}: ${wish.data.name}`);
}

/** Wunsch in den Papierkorb legen; nach 30 Tagen wird er beim nächsten Build endgültig gelöscht (scripts/lib/trash.mjs) */
export async function trashWish(id: string) {
  if (!isSafeId(id)) return;
  const wish = await lib.readWish(id);
  await lib.writeWish(id, { ...wish.data, trashed_at: new Date().toISOString().slice(0, 10) }, wish.body);
  refreshAll(`Website: Wunsch in den Papierkorb: ${wish.data.name}`);
}

export async function restoreWish(id: string) {
  if (!isSafeId(id)) return;
  const wish = await lib.readWish(id);
  const { trashed_at: _trashedAt, ...data } = wish.data as WishData;
  await lib.writeWish(id, data, wish.body);
  refreshAll(`Website: Wunsch wiederhergestellt: ${wish.data.name}`);
}

/** Endgültig löschen (aus dem Papierkorb) */
export async function deleteWish(id: string) {
  if (!isSafeId(id)) return;
  await lib.deleteWish(id);
  refreshAll(`Website: Wunsch gelöscht: ${id}`);
}

// ---------- Empfehlungen ----------

/** Frage an den Stilberater. Claude beantwortet offene Fragen im Repo mit /empfehlungen. */
export async function askQuestion(_prev: FormState, fd: FormData): Promise<FormState> {
  const question = text(fd, "question");
  if (!question) return { errors: ["Bitte eine Frage eingeben"] };
  // Titel: erster Satz bzw. die ersten Wörter der Frage
  const firstLine = question.split(/\n|(?<=[.?!])\s/)[0];
  const title = firstLine.length > 80 ? `${firstLine.slice(0, 77).trimEnd()}…` : firstLine;
  const data: RecommendationData = {
    title,
    kind: "frage",
    topic: text(fd, "topic"),
    date: lib.today(),
    status: "offen",
  };
  const errors = validateFields(data, RECOMMENDATION_FIELDS);
  if (errors.length) return { errors };

  const id = lib.makeId(title, await lib.listIds("recommendations"));
  await lib.writeRecommendation(id, data, question);
  refreshAll(`Website: Frage an Claude: ${title}`);
  redirect("/empfehlungen");
}

export async function setRecommendationStatus(id: string, status: string) {
  if (!isSafeId(id) || !RECOMMENDATION_STATUS.includes(status)) return;
  const rec = await lib.readRecommendation(id);
  await lib.writeRecommendation(id, { ...rec.data, status }, rec.body);
  refreshAll(`Website: Empfehlung ${status}: ${rec.data.title}`);
}

export async function deleteRecommendation(id: string) {
  if (!isSafeId(id)) return;
  await lib.deleteRecommendation(id);
  // Antworten auf eine gelöschte Frage verlieren nur den Verweis
  for (const rec of await lib.readRecommendations()) {
    if (rec.data.answers === id) {
      await lib.writeRecommendation(rec.id, { ...rec.data, answers: undefined }, rec.body);
    }
  }
  refreshAll(`Website: Empfehlung gelöscht: ${id}`);
  redirect("/empfehlungen");
}

// ---------- Farb-Lücken (Empfehlungen → „Welche Farbe fehlt?“) ----------

const GAP_KEY = /^[a-z]+\/[a-z-]+\/[a-z]+$/;

/** Blendet einen Vorschlag dauerhaft aus (Schlüssel wie „schuhe/loafer/braun“, gespeichert im Profil) */
export async function hideGap(key: string) {
  if (!GAP_KEY.test(key)) return;
  const profile = await lib.readProfile();
  const hidden = new Set(profile.data.hidden_gaps ?? []).add(key);
  await lib.writeProfile({ ...profile.data, hidden_gaps: [...hidden].sort() }, profile.body);
  refreshAll(`Website: Farbempfehlung ausgeblendet: ${key}`);
}

/** Holt die ausgeblendeten Vorschläge einer Kategorie (z. B. „schuhe“) zurück */
export async function restoreGaps(slot: string) {
  if (!/^[a-z]+$/.test(slot)) return;
  const profile = await lib.readProfile();
  const hidden = (profile.data.hidden_gaps ?? []).filter((k: string) => !k.startsWith(`${slot}/`));
  await lib.writeProfile({ ...profile.data, hidden_gaps: hidden.length ? hidden : undefined }, profile.body);
  refreshAll(`Website: Farbempfehlungen zurückgeholt: ${slot}`);
}

// ---------- Profil ----------

export async function saveProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const previous = await lib.readProfile();
  const errors: string[] = [];

  // Zahlen in cm/kg; leere Felder werden weggelassen
  const measure = (key: string, what: string) => {
    const n = num(fd, key);
    if (Number.isNaN(n) || (n !== undefined && n <= 0)) errors.push(`${what}: bitte eine Zahl eingeben`);
    return n !== undefined && !Number.isNaN(n) ? Math.round(n * 10) / 10 : undefined;
  };

  const measurements: Record<string, number> = {};
  for (const [key, { label }] of Object.entries(MEASUREMENTS) as [string, { label: string }][]) {
    const n = measure(`m_${key}`, label);
    if (n !== undefined) measurements[key] = n;
  }
  const appearance: Record<string, string> = {};
  for (const key of Object.keys(APPEARANCE)) {
    const v = text(fd, `a_${key}`);
    if (v) appearance[key] = v;
  }
  const palette: Record<string, string[]> = {};
  for (const key of Object.keys(PALETTE)) {
    const colors = list(fd, `p_${key}`);
    if (colors.length) palette[key] = colors;
  }
  const sizes: Record<string, string> = {};
  for (const key of Object.keys(SIZES)) {
    const v = text(fd, `s_${key}`);
    if (v) sizes[key] = v;
  }

  // Geburtsdatum als JJJJ-MM-TT (das Datumsfeld liefert es so, getippt geht auch TT.MM.JJJJ)
  const birthdate = () => {
    const raw = text(fd, "birthdate");
    if (raw === undefined) return undefined;
    const iso = normalizeDate(raw);
    const age = iso ? ageFromBirthdate(iso, lib.today()) : null;
    if (!iso || age === null || age < 5 || age > 120) errors.push("Geburtsdatum ist kein gültiges Datum (JJJJ-MM-TT oder TT.MM.JJJJ)");
    return iso ?? raw;
  };

  const data: ProfileData = {
    ...previous.data,
    height_cm: measure("height_cm", "Größe"),
    weight_kg: measure("weight_kg", "Gewicht"),
    gender: text(fd, "gender"),
    shop_department: text(fd, "shop_department"),
    birthdate: birthdate(),
    appearance,
    palette,
    measurements,
    sizes,
  };
  errors.push(...validateFields(data, PROFILE_FIELDS));
  if (errors.length) return { errors };

  const body = fd.has("body") ? (text(fd, "body") ?? "") : previous.body;
  await lib.writeProfile(data, body);
  refreshAll("Website: Profil geändert");
  redirect("/profile");
}

// ---------- Update (Footer → „Nach Updates suchen“) ----------

export type UpdateCheck = "off" | "building" | "new" | "current" | "error";

/** Sucht sofort nach neuem Code und startet ggf. den Build im Hintergrund (nur mit CODE_AUTOUPDATE=1) */
export async function checkForUpdate(): Promise<UpdateCheck> {
  return (await checkCode()) as UpdateCheck;
}

/** Weitere „Vorschläge für heute“ (components/outfit-suggestions.tsx); liest nur */
export async function moreSuggestions(seen: string[], shown: string[][]) {
  return suggestOutfits(seen, shown);
}

export type LinkImport = { status: "ok" | "blocked" | "missing" | "empty" | "error"; shop?: string; product?: ImportedProduct };
/**
 * Produktdaten und Bild-Adressen zu einem Shop-Link holen (components/shop-link.tsx); speichert nichts.
 * `text` darf auch der geteilte Text einer Shop-App samt Link sein. Ist die Seite nicht lesbar, zählt, was in Text und Link steht.
 */
export async function importFromLink(text: string): Promise<LinkImport> {
  if (typeof text !== "string" || text.length > 4000) return { status: "error" };
  const { link } = parseProductText({ text });
  if (!link) return { status: "error" };
  const { status, url, raw } = await fetchProduct(link);
  const page = url || link;
  const name = text.replace(link, " ").trim() && parseProductText({ text }).name;
  return { status, shop: parseProductUrl(page).shop, product: normalizeProduct(raw ?? { url: page, name: name || "" }) };
}
