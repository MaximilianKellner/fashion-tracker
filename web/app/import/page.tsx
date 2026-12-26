import Link from "next/link";
import { parseImport } from "@/lib/import";
import { fetchProduct } from "@lib/product-page.mjs";
import { parseProductText } from "@lib/product-text.mjs";
import { FORMALITY, euro, label } from "@/lib/labels";
import { ColorDot } from "@/components/item-card";
import { Photo } from "@/components/photo";

/** Aus der Shop-App geteilt (share_target in app/manifest.ts): Link heraussuchen und das Produkt holen */
async function importShared(parts: (string | string[] | undefined)[]) {
  const text = parts.filter((p): p is string => typeof p === "string").join(" ").slice(0, 4000);
  const { link, name } = parseProductText({ text });
  if (!link) return null;
  const { status, url, raw } = await fetchProduct(link);
  return { status, d: JSON.stringify(raw ?? { url: url || link, name: name ?? "" }) };
}

// Ziel des Lesezeichens "Zum Kleiderschrank" und von „Teilen“: zeigt die erkannten Daten und fragt, wohin damit
export default async function ImportPage({ searchParams }: PageProps<"/import">) {
  const { d: param, title, text, url } = await searchParams;
  const shared = param ? null : await importShared([title, text, url]);
  const d = param ?? shared?.d;
  const product = parseImport(d);

  if (!product) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-semibold">Keine Produktdaten</h1>
        <p className="mt-3 text-muted">Diese Seite öffnet sich, wenn du ein Produkt aus einem Shop teilst oder am PC das Lesezeichen „Zum Kleiderschrank“ benutzt.</p>
        <Link href="/bookmarklet" className="btn-primary mt-6 hidden sm:inline-flex">
          Lesezeichen einrichten
        </Link>
      </div>
    );
  }

  const q = `import=${encodeURIComponent(d as string)}`;
  const facts = [
    ["Kategorie", [label(product.category), label(product.subcategory)].filter(Boolean).join(" · ")],
    ["Material", product.materialRaw],
    ["Schnitt", product.fit],
    ["Muster", label(product.pattern)],
    ["Formalität", product.formality && `${product.formality} · ${FORMALITY[product.formality]}`],
    ["Saisons", product.seasons.length === 4 ? "ganzjährig" : product.seasons.map(label).join(", ")],
    ["Shop", product.shop],
  ].filter(([, v]) => v);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Aus dem Shop übernehmen</h1>
      {shared && shared.status !== "ok" && (
        <p role="status" className="mb-4 text-sm text-muted">
          {shared.status === "blocked" ? "Der Shop lässt das automatische Auslesen nicht zu." : "Die Produktseite ließ sich nicht auslesen."} Übernommen
          ist nur, was im Link steht, den Rest kannst du im nächsten Schritt ergänzen.
        </p>
      )}
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        {product.images[0] ? (
          <Photo src={product.images[0]} remote lazy={false} className="aspect-[3/4] w-40 rounded-lg" />
        ) : (
          <div className="aspect-[3/4] w-40 rounded-lg bg-surface-2" />
        )}
        <div className="min-w-0">
          <div className="text-lg font-semibold">{product.name || "Unbenanntes Teil"}</div>
          <div className="text-muted">{[product.brand, euro(product.price)].filter((v) => v && v !== "–").join(" · ")}</div>
          {product.colors.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <span key={c} className="chip">
                  <ColorDot color={c} /> {label(c)}
                </span>
              ))}
            </div>
          )}
          <dl className="mt-3 space-y-1 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {!product.category && <p className="mt-2 text-sm text-danger">Kategorie nicht erkannt, bitte im nächsten Schritt wählen.</p>}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link href={`/items/new?${q}`} className="btn-primary py-3">
          Habe ich gekauft → Kleiderschrank
        </Link>
        <Link href={`/wishlist/new?${q}`} className="btn-ghost py-3">
          Auf die Wunschliste
        </Link>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Im nächsten Schritt kannst du alles prüfen und anpassen, auch die Größe.</p>
    </div>
  );
}
