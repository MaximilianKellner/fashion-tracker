"use client";

import { useMemo, useState, type ChangeEvent, type ClipboardEvent } from "react";
import { parseProductText } from "@lib/product-text.mjs";

export type Found = ReturnType<typeof parseProductText>;
/** Angaben, die beim Aufräumen aus dem Namen verschwunden sind. `name`: der Name danach */
type Kept = Partial<Pick<Found, "brand" | "price" | "size" | "shop">> & { name?: string };

const wordsOf = (s = ""): string[] => s.toLowerCase().match(/\p{L}{3,}/gu) ?? [];

/**
 * Name und Produkt-Link eines Formulars mit allem, was sich daraus lesen lässt (`found`). Ohne eigenen Namen wird einer aus dem Link
 * vorgeschlagen. Mit `tidy` (neue Einträge) wandern Marke, Preis, Größe und ein mitkopierter Link beim Verlassen des Felds aus
 * dem Namen in ihre Felder; `keepBrand` lässt die Marke im Namen.
 */
export function useProductText({
  name: initialName = "",
  link: initialLink = "",
  brands,
  tidy,
  keepBrand = false,
}: {
  name?: string;
  link?: string;
  brands?: string[];
  tidy: boolean;
  keepBrand?: boolean;
}) {
  function cleaned(text: string, url: string, before: Kept = {}) {
    const first = parseProductText({ text, url, brands, keepBrand });
    // Wer die Marke wieder in den Namen schreibt, will sie dort haben
    const again = !!before.brand && first.brand === before.brand;
    const p = again ? parseProductText({ text, url, brands, keepBrand: true }) : first;
    const name = p.name ?? text;
    if (name === text) return { name, link: url, kept: before };
    // Nur merken, was im Namen selbst stand; Angaben aus dem Link kommen weiter aus dem Link
    const own = parseProductText({ text, brands });
    return {
      name,
      link: url || p.link || "",
      kept: { brand: own.brand ?? before.brand, price: own.price ?? before.price, size: own.size ?? before.size, shop: own.shop ?? before.shop, name },
    };
  }

  const [state, setState] = useState(() => {
    const start: { name: string | null; link: string; kept: Kept } = { name: initialName || null, link: initialLink, kept: {} };
    return tidy && initialName ? cleaned(initialName, initialLink) : start;
  });
  const { link, kept } = state;

  const found: Found = useMemo(() => {
    const p = parseProductText({ text: state.name ?? "", url: link, brands, keepBrand });
    // Gemerktes gilt nur, solange noch derselbe Name dasteht
    const words = wordsOf(state.name ?? "");
    const same = wordsOf(kept.name).some((w) => words.includes(w));
    if (!same) return p;
    const text = parseProductText({ text: state.name ?? "", brands });
    return {
      ...p,
      brand: text.brand ?? kept.brand ?? p.brand,
      price: p.price ?? kept.price,
      size: text.size ?? kept.size ?? p.size,
      shop: p.shop ?? kept.shop,
    };
  }, [state.name, link, kept, brands, keepBrand]);

  const name = state.name ?? found.name ?? "";

  return {
    name,
    found,
    nameAuto: state.name === null && !!found.name,
    nameProps: {
      value: name,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setState((s) => ({ ...s, name: value }));
      },
      onBlur: () => {
        if (tidy) setState((s) => (s.name?.trim() ? cleaned(s.name, s.link, s.kept) : s));
      },
    },
    /** Link aus dem Linkfeld übernehmen, mitkopierten Text als Namen, wenn noch keiner dasteht */
    setLink: (url: string, text?: string) =>
      setState((s) => (text && !s.name?.trim() ? { ...cleaned(text, url), link: url } : { ...s, name: s.name?.trim() ? s.name : null, link: url })),
    /** Name aus dem Shop. Ersetzt nur einen leeren oder den zuletzt geholten (`replace`) */
    fill: (shopName: string, url: string, replace?: string) =>
      setState((s) => ({ ...s, link: url, name: !s.name?.trim() || s.name === replace ? shopName || null : s.name })),
    linkProps: {
      value: link,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        // Leerer Name: wieder einen aus dem Link vorschlagen
        setState((s) => ({ ...s, name: s.name?.trim() ? s.name : null, link: value }));
      },
      // Shop-Apps teilen oft Text und Link zusammen: den Link übernehmen, den Text als Namen, wenn noch keiner dasteht
      onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
        const text = e.clipboardData.getData("text").trim();
        const url = parseProductText({ text }).link;
        if (!url || url === text) return;
        e.preventDefault();
        setState((s) => (s.name?.trim() ? { ...s, link: url } : { ...cleaned(text, url, {}), link: url }));
      },
    },
  };
}
