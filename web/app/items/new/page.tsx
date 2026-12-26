import { NewEntryHead } from "@/components/page-heads";
import { getItems, getWish, ownBrands } from "@/lib/data";
import { parseImport } from "@/lib/import";
import { importNotes } from "@/lib/import-notes";
import { KNOWN_COLORS } from "@/lib/labels";
import { ItemForm } from "@/components/item-form";
import type { ItemData } from "@/lib/types";
import { today } from "@lib/data.mjs";

export default async function NewItemPage({ searchParams }: PageProps<"/items/new">) {
  const { fromWish, import: importParam } = await searchParams;
  const items = await getItems();
  const colors = [...new Set([...items.flatMap((i) => i.data.colors ?? []), ...KNOWN_COLORS])].sort();

  // Aus der Wunschliste gekauft: Name, Kategorie, Preis und Link übernehmen
  const wish = typeof fromWish === "string" ? await getWish(fromWish) : null;
  // Vom Lesezeichen "Zum Kleiderschrank": alles übernehmen, was aus der Shop-Seite erkannt wurde
  const product = parseImport(importParam);

  let prefill: Partial<ItemData> | undefined;
  let body = "";
  if (product) {
    prefill = {
      name: product.name,
      brand: product.brand,
      category: product.category,
      subcategory: product.subcategory,
      colors: product.colors,
      material: product.material,
      fit: product.fit,
      size: product.size,
      pattern: product.pattern,
      link: product.link,
      purchase: { price: product.price, shop: product.shop, date: today() },
    };
    body = importNotes(product);
  } else if (wish) {
    prefill = {
      name: wish.data.name,
      category: wish.data.category,
      link: wish.data.link,
      purchase: { price: wish.data.price, date: today() },
    };
  }

  return (
    <div className="mx-auto max-w-2xl">
      <NewEntryHead title={wish ? "Gekauftes Teil erfassen" : product ? "Teil aus dem Shop" : "Neues Teil"} />
      <ItemForm data={prefill} body={body} fromWish={wish?.id} colorSuggestions={colors} brands={ownBrands(items)} importedPhotos={product?.images} wishPhotos={wish?.data.photos} />
    </div>
  );
}
