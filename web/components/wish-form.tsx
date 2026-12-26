"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveWish } from "@/app/actions";
import { CATEGORIES, WISHLIST_STATUS } from "@lib/schema.mjs";
import { formatPriceInput, PRIORITY } from "@/lib/labels";
import type { WishData } from "@/lib/types";
import { useProductText } from "@/lib/use-product-text";
import type { ImportedProduct } from "@/lib/import";
import { importNotes } from "@/lib/import-notes";
import { ShopLink } from "./shop-link";
import { Errors, Field, LabelOptions, Section } from "./form-bits";
import { PhotoPicker, usePhotoPicker } from "./photo-picker";

export function WishForm({
  id,
  data = {},
  body = "",
  brands,
  importedPhotos = [],
}: {
  id?: string;
  data?: Partial<WishData>;
  body?: string;
  /** Marken aus dem Kleiderschrank, werden im Namen erkannt */
  brands?: string[];
  /** Produktbilder aus dem Shop-Import, werden beim Speichern vom Server heruntergeladen */
  importedPhotos?: string[];
}) {
  const [state, formAction, pending] = useActionState(saveWish, null);
  const picker = usePhotoPicker({
    saved: id ? (data.photos ?? []).map((p) => ({ name: p, src: `/wish-photos/${id}/${p}` })) : [],
    imported: importedPhotos,
  });

  // Wünsche haben kein Feld für die Marke, deshalb bleibt sie im Namen
  const product = useProductText({ name: data.name, link: data.link, brands, tidy: !id, keepBrand: true });
  // null = nicht angefasst und leer, dann steht dort der Vorschlag aus Name und Link
  const [category, setCategory] = useState<string | null>(data.category ?? null);
  const [price, setPrice] = useState<string | null>(data.price === undefined ? null : formatPriceInput(data.price));

  const [notes, setNotes] = useState(body);
  // Was der letzte Shop-Link gesetzt hat: ein neuer Link darf es ersetzen, von Hand Eingetragenes nicht
  const [fetched, setFetched] = useState<{ name?: string; category?: string; price?: string; notes?: string; images: string[] }>({ images: [] });

  function applyProduct(p: ImportedProduct) {
    const next = {
      name: [p.brand, p.name].filter(Boolean).join(" "),
      category: p.category,
      price: p.price ? formatPriceInput(p.price) : undefined,
      notes: importNotes(p),
      images: p.images,
    };
    product.fill(next.name, p.link ?? product.linkProps.value, fetched.name);
    if (!category || category === fetched.category) setCategory(next.category ?? null);
    if (!price || price === fetched.price) setPrice(next.price ?? null);
    if (!notes.trim() || notes === fetched.notes) setNotes(next.notes);
    picker.addImported(p.images, fetched.images);
    setFetched(next);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await picker.appendTo(fd);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {id && <input type="hidden" name="id" value={id} />}
      {!id && <ShopLink link={product.linkProps.value} onLink={product.setLink} onProduct={applyProduct} />}

      <Section title="Bilder">
        <PhotoPicker
          picker={picker}
          camera={false}
        />
      </Section>

      <Section title="Wunsch">
        <Field
          label="Name *"
          auto={product.nameAuto}
          hint={id ? undefined : "Aus Name und Link werden Kategorie und Preis vorgeschlagen (markiert mit „Vorschlag“)."}
        >
          <input name="name" required {...product.nameProps} placeholder="z. B. Dunkelgrüner Merino-Pullover" className="field" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kategorie" auto={category === null && !!product.found.category}>
            <select name="category" value={category ?? product.found.category ?? ""} onChange={(e) => setCategory(e.target.value)} className="field">
              <option value="">–</option>
              <LabelOptions values={CATEGORIES} />
            </select>
          </Field>
          <Field label="Preis (€)" auto={price === null && !!product.found.price}>
            <input
              name="price"
              inputMode="decimal"
              value={price ?? formatPriceInput(product.found.price)}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="39,90"
              className="field"
            />
          </Field>
        </div>
        {/* Bei neuen Wünschen steht der Link ganz oben */}
        {id && (
          <Field label="Link">
            <input name="link" type="url" {...product.linkProps} placeholder="https://…" className="field" />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priorität">
            <select name="priority" defaultValue={data.priority ?? 2} className="field">
              {Object.entries(PRIORITY).map(([n, l]) => (
                <option key={n} value={n}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={data.status ?? "offen"} className="field">
              <LabelOptions values={WISHLIST_STATUS} />
            </select>
          </Field>
        </div>
        <Field label="Welche Lücke schließt es?">
          <input name="fills_gap" defaultValue={data.fills_gap} placeholder="warme Schicht fürs Büro" className="field" />
        </Field>
        <Field label="Warum?">
          <input name="reason" defaultValue={data.reason} className="field" />
        </Field>
        <Field label="Notizen">
          <textarea name="body" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="field" />
        </Field>
      </Section>

      <Errors errors={state?.errors} />

      <button type="submit" disabled={pending || picker.preparing} className="btn-primary w-full py-3">
        {picker.preparing ? "Bilder werden vorbereitet …" : pending ? "Speichern …" : "Speichern"}
      </button>
    </form>
  );
}
