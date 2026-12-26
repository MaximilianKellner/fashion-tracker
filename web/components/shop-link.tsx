"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import { importFromLink, type LinkImport } from "@/app/actions";
import type { ImportedProduct } from "@/lib/import";
import { parseProductText } from "@lib/product-text.mjs";
import { Section } from "./form-bits";

type State = { step: "idle" } | { step: "loading" } | { step: "done"; status: LinkImport["status"]; shop?: string; found: string[] };

/** Was der Abruf geliefert hat, für die Rückmeldung unter dem Feld */
function foundParts(p: ImportedProduct) {
  return [
    p.name && "Name",
    p.brand && "Marke",
    p.price && "Preis",
    p.category && "Kategorie",
    p.colors.length > 0 && "Farbe",
    p.material && "Material",
    p.images.length > 0 && (p.images.length === 1 ? "1 Bild" : `${p.images.length} Bilder`),
  ].filter((x): x is string => !!x);
}

/** Wie viele Zeichen am Stück neu sind. Viele = eingefügt, auch wenn dabei ein alter Link ersetzt wurde */
function inserted(before: string, after: string) {
  const max = Math.min(before.length, after.length);
  let start = 0;
  while (start < max && before[start] === after[start]) start++;
  let end = 0;
  while (end < max - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return after.length - start - end;
}

/**
 * Linkfeld ganz oben im Formular: Link aus Shop oder Shop-App einfügen, der Server holt Produktdaten und Bilder.
 * Eingefügtes startet sofort, Getipptes mit „Holen“ oder Enter. `onLink` bekommt Link und den mitkopierten Text.
 */
export function ShopLink({
  link,
  onLink,
  onProduct,
}: {
  link: string;
  onLink: (link: string, text?: string) => void;
  onProduct: (product: ImportedProduct) => void;
}) {
  const [state, setState] = useState<State>({ step: "idle" });
  // Nur die Antwort auf den zuletzt eingegebenen Link zählt
  const latest = useRef(0);
  // Schlägt nur der erneute Abruf desselben Links fehl, bleiben die Daten stehen
  const lastOk = useRef("");

  async function load(text: string) {
    const url = parseProductText({ text }).link;
    if (!url) return;
    const run = ++latest.current;
    onLink(url, text.trim() === url ? undefined : text);
    setState({ step: "loading" });
    let result: LinkImport;
    try {
      result = await importFromLink(text);
    } catch {
      result = { status: "error" };
    }
    if (run !== latest.current) return;
    // Auch ohne Seite kommt ein Ergebnis: das, was im Link steht. So bleibt nichts vom vorigen Produkt übrig
    if (result.product && !(result.status === "error" && lastOk.current === url)) onProduct(result.product);
    if (result.status === "ok") lastOk.current = url;
    setState({ step: "done", status: result.status, shop: result.shop, found: result.product ? foundParts(result.product) : [] });
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    // Einfügen auch über die Vorschläge der Handy-Tastatur erkennen (die lösen kein paste aus)
    if (inserted(link, value) > 8 && parseProductText({ text: value }).link) return void load(value);
    latest.current++;
    setState({ step: "idle" });
    onLink(value);
  }

  const loading = state.step === "loading";
  const shop = (state.step === "done" && state.shop) || "Der Shop";

  return (
    <Section title="Aus Online-Shop holen">
      <div>
        <div className="flex gap-2">
          <input
            name="link"
            type="url"
            value={link}
            onChange={onChange}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault(); // sonst speichert Enter das Formular
              void load(link);
            }}
            aria-label="Produkt-Link"
            aria-describedby="shop-link-status"
            placeholder="Produkt-Link einfügen"
            autoComplete="off"
            enterKeyHint="go"
            className="field min-w-0 flex-1"
          />
          <button type="button" onClick={() => load(link)} disabled={loading || !link.trim()} className="btn-primary shrink-0">
            {loading ? "Holt …" : "Holen"}
          </button>
        </div>
        <div id="shop-link-status" role="status" className="mt-2 text-xs text-muted">
          {state.step === "idle" && "Füllt Name, Marke, Preis, Farbe, Material und Bilder aus."}
          {loading && <span className="animate-pulse">Produktseite wird gelesen …</span>}
          {state.step === "done" && state.status === "ok" && (
            <>
              <span className="font-medium text-accent">Übernommen: {state.found.join(", ")}.</span> Bitte kurz prüfen.
            </>
          )}
          {state.step === "done" && state.status === "blocked" && (
            <>
              <span className="font-medium text-ink">{shop} lässt das automatische Auslesen nicht zu.</span> Eingetragen ist nur, was im Link
              steht, den Rest bitte ergänzen:{" "}
              <a href={link} target="_blank" rel="noreferrer" className="text-accent underline">
                Produktseite öffnen
              </a>
              .
              <span className="hidden sm:inline">
                {" "}
                Oder{" "}
                <Link href="/bookmarklet" className="text-accent underline">
                  per Lesezeichen holen
                </Link>
                .
              </span>
            </>
          )}
          {state.step === "done" && state.status === "missing" && "Diese Produktseite gibt es nicht mehr. Eingetragen ist nur, was im Link steht."}
          {state.step === "done" && state.status === "empty" && "Auf dieser Seite wurde kein Produkt gefunden. Ist es der Link zu einem einzelnen Produkt?"}
          {state.step === "done" && state.status === "error" && "Die Seite war nicht erreichbar. Prüfe den Link oder versuche es noch einmal."}
        </div>
      </div>
    </Section>
  );
}
