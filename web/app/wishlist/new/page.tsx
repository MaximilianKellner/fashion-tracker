import { NewEntryHead } from "@/components/page-heads";
import { getItems, ownBrands } from "@/lib/data";
import { parseImport } from "@/lib/import";
import { importNotes } from "@/lib/import-notes";
import { WishForm } from "@/components/wish-form";

export default async function NewWishPage({ searchParams }: PageProps<"/wishlist/new">) {
  const { import: importParam, name, category, fills_gap, reason } = await searchParams;
  // Vom Lesezeichen "Zum Kleiderschrank"
  const product = parseImport(importParam);
  // Aus „Welche Farbe fehlt?“ unter Empfehlungen: ?name=…&category=…&fills_gap=…&reason=…
  const text = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
  const data = product
    ? { name: [product.brand, product.name].filter(Boolean).join(" "), category: product.category, price: product.price, link: product.link }
    : { name: text(name), category: text(category), fills_gap: text(fills_gap), reason: text(reason) };

  return (
    <div className="mx-auto max-w-2xl">
      <NewEntryHead title="Neuer Wunsch" />
      <WishForm data={data} body={product ? importNotes(product) : ""} brands={ownBrands(await getItems())} importedPhotos={product?.images} />
    </div>
  );
}
