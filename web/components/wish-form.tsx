"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveWish } from "@/app/actions";
import { CATEGORIES, WISHLIST_STATUS } from "@lib/schema.mjs";
import { formatPriceInput, PRIORITY } from "@/lib/labels";
import type { WishData } from "@/lib/types";
import { useProductText } from "@/lib/use-product-text";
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

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await picker.appendTo(fd);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {id && <input type="hidden" name="id" value={id} />}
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
        <Field label="Link">
          <input name="link" type="url" {...product.linkProps} placeholder="https://…" className="field" />
        </Field>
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
          <textarea name="body" rows={3} defaultValue={body} className="field" />
        </Field>
      </Section>

      <Errors errors={state?.errors} />

      <button type="submit" disabled={pending || picker.preparing} className="btn-primary w-full py-3">
        {picker.preparing ? "Bilder werden vorbereitet …" : pending ? "Speichern …" : "Speichern"}
      </button>
    </form>
  );
}
