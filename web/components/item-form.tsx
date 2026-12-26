"use client";

import { startTransition, useActionState, useMemo, useState, type FormEvent } from "react";
import { saveItem } from "@/app/actions";
import { CATEGORIES, ITEM_STATUS, PATTERNS, SEASONS, SUBCATEGORIES, normalizeDate } from "@lib/schema.mjs";
import { guessDefaults } from "@lib/item-guess.mjs";
import { FORMALITY, formatPriceInput, label } from "@/lib/labels";
import type { ItemData } from "@/lib/types";
import { useProductText, type Found } from "@/lib/use-product-text";
import type { ImportedProduct } from "@/lib/import";
import { importNotes } from "@/lib/import-notes";
import { ColorPicker } from "./color-picker";
import { PhotoPicker, usePhotoPicker } from "./photo-picker";
import { ShopLink } from "./shop-link";
import { AutoBadge, Errors, Field, LabelOptions, Section } from "./form-bits";

type Props = {
  id?: string;
  data?: Partial<ItemData>;
  body?: string;
  fromWish?: string;
  colorSuggestions: string[];
  /** Marken aus dem Kleiderschrank, werden im Namen erkannt */
  brands?: string[];
  /** Produktbilder aus dem Shop-Import, werden beim Speichern vom Server heruntergeladen */
  importedPhotos?: string[];
  /** Fotos des Wunsches, aus dem das Teil gekauft wurde (werden auf Wunsch übernommen) */
  wishPhotos?: string[];
};

// Felder, die das Formular aus Name, Produkt-Link, Unterkategorie und Material vorschlagen kann
type Values = {
  category: string;
  subcategory: string;
  colors: string[];
  pattern: string;
  material: string;
  fit: string;
  formality: string;
  seasons: string[];
  brand: string;
  size: string;
  price: string;
  shop: string;
};
type Key = keyof Values;
// Aus den übrigen Feldern abgeleitet: bleiben Vorschlag, bis man sie selbst ändert, auch wenn der Shop-Import sie schon setzt
const DERIVED: Key[] = ["pattern", "formality", "seasons"];

const isEmpty = (v: string | string[]) => v.length === 0;
const subcategoriesOf = (category: string): Record<string, string> =>
  (SUBCATEGORIES as Record<string, Record<string, string>>)[category] ?? {};

/**
 * Was das Formular anzeigt: eigene Werte bleiben, leere bzw. noch nicht angefasste Felder bekommen einen Vorschlag
 * aus Name und Link (Kategorie, Farben, Marke, Preis …) und daraus abgeleitet Formalität, Saisons und Muster.
 */
function withSuggestions(name: string, found: Found, values: Values, own: Set<Key>) {
  const shown = { ...values };
  const auto = new Set<Key>();
  const take = <K extends Key>(key: K, value: Values[K] | undefined) => {
    if (own.has(key) || value === undefined || isEmpty(value)) return;
    shown[key] = value;
    auto.add(key);
  };

  take("category", found.category);
  if (found.subcategory && subcategoriesOf(shown.category)[found.subcategory]) take("subcategory", found.subcategory);
  take("colors", found.colors);
  take("material", found.material);
  take("fit", found.fit);
  take("pattern", found.pattern);
  take("brand", found.brand);
  take("size", found.size);
  take("price", found.price ? formatPriceInput(found.price) : undefined);
  take("shop", found.shop);

  const defaults = guessDefaults({ ...shown, name });
  if (!shown.pattern) take("pattern", defaults.pattern);
  take("formality", defaults.formality ? String(defaults.formality) : undefined);
  take("seasons", defaults.seasons);
  return { shown, auto };
}

export function ItemForm({ id, data = {}, body = "", fromWish, colorSuggestions, brands, importedPhotos = [], wishPhotos = [] }: Props) {
  const [state, formAction, pending] = useActionState(saveItem, null);
  const picker = usePhotoPicker({
    saved: id ? (data.photos ?? []).map((p) => ({ name: p, src: `/photos/${id}/${p}` })) : [],
    carried: wishPhotos.map((p) => ({ name: p, src: `/wish-photos/${fromWish}/${p}` })),
    imported: importedPhotos,
  });

  const product = useProductText({ name: data.name, link: data.link, brands, tidy: !id });
  const { name, found } = product;
  const [values, setValues] = useState<Values>(() => ({
    category: data.category ?? "",
    subcategory: data.subcategory ?? "",
    colors: data.colors ?? [],
    pattern: data.pattern ?? "",
    material: data.material ?? "",
    fit: data.fit ?? "",
    formality: data.formality ? String(data.formality) : "",
    seasons: data.seasons ?? [],
    brand: data.brand ?? "",
    size: data.size ?? "",
    price: formatPriceInput(data.purchase?.price),
    shop: data.purchase?.shop ?? "",
  }));
  // Felder mit eigenem Wert werden nie automatisch überschrieben: beim Bearbeiten alles Gespeicherte,
  // bei neuen Teilen, was Shop oder Wunschliste geliefert haben (außer den abgeleiteten Feldern), und alles von Hand Geänderte
  const [own, setOwn] = useState<Set<Key>>(
    () => new Set((Object.keys(values) as Key[]).filter((k) => !isEmpty(values[k]) && (id || !DERIVED.includes(k)))),
  );
  const { shown, auto } = useMemo(() => withSuggestions(name, found, values, own), [name, found, values, own]);

  function set<K extends Key>(key: K, value: Values[K], extra: Partial<Values> = {}) {
    setValues((v) => ({ ...v, ...extra, [key]: value }));
    setFetched((f) => ({ ...f, keys: new Set([...f.keys].filter((k) => k !== key && !(k in extra))) }));
    setOwn((o) => {
      const next = new Set(o).add(key);
      for (const k of Object.keys(extra) as Key[]) next.delete(k); // zurückgesetzte Felder dürfen wieder vorgeschlagen werden
      return next;
    });
  }

  const [notes, setNotes] = useState(body);
  const [date, setDate] = useState(normalizeDate(data.purchase?.date) ?? "");
  // Was der letzte Shop-Link gesetzt hat: ein neuer Link darf es ersetzen, von Hand Eingetragenes nicht
  const [fetched, setFetched] = useState<{ keys: Set<Key>; name?: string; notes?: string; images: string[] }>({ keys: new Set(), images: [] });

  function applyProduct(p: ImportedProduct) {
    const next: Values = {
      category: p.category ?? "",
      subcategory: p.subcategory ?? "",
      colors: p.colors,
      pattern: p.pattern ?? "",
      material: p.material ?? "",
      fit: p.fit ?? "",
      formality: "",
      seasons: [],
      brand: p.brand ?? "",
      size: p.size ?? "",
      price: formatPriceInput(p.price),
      shop: p.shop ?? "",
    };
    const free = (Object.keys(next) as Key[]).filter((k) => !own.has(k) || fetched.keys.has(k));
    const keys = new Set(free.filter((k) => !isEmpty(next[k]) && !DERIVED.includes(k)));
    setValues((v) => ({ ...v, ...Object.fromEntries(free.map((k) => [k, next[k]])) }));
    setOwn((o) => new Set([...[...o].filter((k) => !fetched.keys.has(k)), ...keys]));
    product.fill(p.name, p.link ?? product.linkProps.value, fetched.name);
    const text = importNotes(p);
    if (!notes.trim() || notes === fetched.notes) setNotes(text);
    if (!date) setDate(new Date().toLocaleDateString("sv-SE")); // JJJJ-MM-TT in Ortszeit
    picker.addImported(p.images, fetched.images);
    setFetched({ keys, name: p.name, notes: text, images: p.images });
  }

  const subOptions = subcategoriesOf(shown.category);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    // Eigenes Submit statt <form action>, damit das Formular bei Validierungsfehlern nicht geleert wird
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await picker.appendTo(fd);
    startTransition(() => formAction(fd));
  }

  const busy = pending || picker.preparing;
  const preparing = picker.preparing;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {id && <input type="hidden" name="id" value={id} />}
      {fromWish && <input type="hidden" name="fromWish" value={fromWish} />}

      {!id && <ShopLink link={product.linkProps.value} onLink={product.setLink} onProduct={applyProduct} />}

      <Section title="Fotos">
        <PhotoPicker
          picker={picker}
          tip="Am besten flach auf neutralem Hintergrund bei Tageslicht. Ein Foto vom Etikett hilft bei Marke und Material."
        />
      </Section>

      <Section title="Grunddaten">
        <Field
          label="Name *"
          auto={product.nameAuto}
          hint={id ? undefined : "Aus Name und Produkt-Link werden Marke, Preis, Kategorie, Farben und mehr vorgeschlagen (markiert mit „Vorschlag“)."}
        >
          <input name="name" required {...product.nameProps} placeholder="z. B. Navy Leinenhemd" className="field" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kategorie *" auto={auto.has("category")}>
            <select
              name="category"
              required
              value={shown.category}
              onChange={(e) => set("category", e.target.value, { subcategory: "" })}
              className="field"
            >
              <option value="" disabled>
                wählen …
              </option>
              <LabelOptions values={CATEGORIES} />
            </select>
          </Field>
          <Field label="Unterkategorie" auto={auto.has("subcategory")}>
            <select
              name="subcategory"
              value={shown.subcategory}
              onChange={(e) => set("subcategory", e.target.value)}
              disabled={!shown.category}
              className="field"
            >
              <option value="">{shown.category ? "keine" : "erst Kategorie wählen"}</option>
              {Object.entries(subOptions).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
              {/* Alter Freitext-Wert, der nicht in der Liste steht: anzeigen, damit er beim Speichern nicht verloren geht */}
              {shown.subcategory && !subOptions[shown.subcategory] && <option value={shown.subcategory}>{shown.subcategory}</option>}
            </select>
          </Field>
        </div>
        <div>
          <span className="mb-1 flex items-center gap-1.5 text-sm font-medium">
            Farben *{auto.has("colors") && <AutoBadge />}
          </span>
          <ColorPicker name="colors" value={shown.colors} onChange={(c) => set("colors", c)} extra={colorSuggestions} />
          <span className="mt-1 block text-xs text-muted">Die erste Farbe ist die Hauptfarbe. Klick auf eine gewählte Farbe macht sie zur Hauptfarbe.</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Muster" auto={auto.has("pattern")}>
            <select name="pattern" value={shown.pattern} onChange={(e) => set("pattern", e.target.value)} className="field">
              <option value="">–</option>
              <LabelOptions values={PATTERNS} />
            </select>
          </Field>
          <Field label="Material" auto={auto.has("material")}>
            <input name="material" value={shown.material} onChange={(e) => set("material", e.target.value)} placeholder="baumwolle" className="field" />
          </Field>
        </div>
      </Section>

      <Section title="Passform & Einsatz">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {/* Am Handy eigene Zeile, sonst ist neben den drei Beschriftungen kein Platz für „Vorschlag“ */}
          <div className="max-sm:col-span-2">
            <Field label="Marke" auto={auto.has("brand")}>
              <input name="brand" value={shown.brand} onChange={(e) => set("brand", e.target.value)} className="field" />
            </Field>
          </div>
          <Field label="Größe" auto={auto.has("size")}>
            <input name="size" value={shown.size} onChange={(e) => set("size", e.target.value)} placeholder="M, 32/32" className="field" />
          </Field>
          <Field label="Schnitt" auto={auto.has("fit")}>
            <input name="fit" value={shown.fit} onChange={(e) => set("fit", e.target.value)} placeholder="relaxed" className="field" />
          </Field>
        </div>
        <div>
          <span className="mb-1 flex items-center gap-1.5 text-sm font-medium">
            Saisons{auto.has("seasons") && <AutoBadge />}
          </span>
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((s) => (
              <label key={s} className="chip cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-accent-ink">
                <input
                  type="checkbox"
                  name="seasons"
                  value={s}
                  checked={shown.seasons.includes(s)}
                  onChange={(e) =>
                    set("seasons", e.target.checked ? SEASONS.filter((x) => x === s || shown.seasons.includes(x)) : shown.seasons.filter((x) => x !== s))
                  }
                  className="sr-only"
                />
                {label(s)}
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Formalität" auto={auto.has("formality")}>
            <select name="formality" value={shown.formality} onChange={(e) => set("formality", e.target.value)} className="field">
              <option value="">–</option>
              {Object.entries(FORMALITY).map(([n, l]) => (
                <option key={n} value={n}>
                  {n} · {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={data.status ?? "aktiv"} className="field">
              <LabelOptions values={ITEM_STATUS} />
            </select>
          </Field>
        </div>
        <Field label="Tags" hint="Mit Komma getrennt, z. B. lieblingsteil, buero">
          <input name="tags" defaultValue={data.tags?.join(", ")} className="field" />
        </Field>
      </Section>

      <Section title="Kauf">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {/* Am Handy eigene Zeile, sonst wird das Datum abgeschnitten */}
          <div className="max-sm:col-span-2">
            <Field label="Datum">
              <input name="purchaseDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field" />
            </Field>
          </div>
          <Field label="Preis (€)" auto={auto.has("price")}>
            <input
              name="purchasePrice"
              inputMode="decimal"
              value={shown.price}
              onChange={(e) => set("price", e.target.value)}
              placeholder="39,90"
              className="field"
            />
          </Field>
          <Field label="Shop" auto={auto.has("shop")}>
            <input name="purchaseShop" value={shown.shop} onChange={(e) => set("shop", e.target.value)} className="field" />
          </Field>
        </div>
        {/* Bei neuen Teilen steht der Link ganz oben */}
        {id && (
          <Field label="Produkt-Link">
            <input name="link" type="url" {...product.linkProps} placeholder="https://…" className="field" />
          </Field>
        )}
      </Section>

      <Section title="Notizen">
        <textarea
          name="body"
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Passform, Pflege, womit es gut aussieht …"
          className="field"
        />
      </Section>

      <Errors errors={state?.errors} />

      <div className="sticky bottom-20 z-10 sm:bottom-4">
        <button type="submit" disabled={busy} className="btn-primary w-full py-3 shadow-lg">
          {preparing ? "Fotos werden vorbereitet …" : pending ? "Speichern …" : "Speichern"}
        </button>
      </div>
    </form>
  );
}
