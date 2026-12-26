import { getItems, getOutfit, getOutfits, getProfile } from "@/lib/data";
import { BuilderHead } from "@/components/page-heads";
import { OutfitBuilder } from "@/components/outfit-builder";
import { currentSeason } from "@/lib/labels";

export default async function OutfitBuilderPage({ searchParams }: PageProps<"/outfits/builder">) {
  const { items: itemParam, outfit: outfitParam } = await searchParams;
  const [items, outfits, profile] = await Promise.all([getItems(), getOutfits(), getProfile()]);

  // ?outfit=<id> bearbeitet ein gespeichertes Outfit, ?items=a,b startet mit diesen Teilen
  const outfit = typeof outfitParam === "string" ? await getOutfit(outfitParam) : null;
  const start = outfit?.data.items ?? (typeof itemParam === "string" ? itemParam.split(",") : []);

  return (
    <div>
      <BuilderHead title={outfit ? `${outfit.data.name} bearbeiten` : undefined} />
      <OutfitBuilder
        items={items.filter((i) => i.data.status === "aktiv" || start.includes(i.id))}
        outfits={outfits.map((o) => ({ items: o.data.items, rating: o.data.rating }))}
        palette={profile.data.palette}
        initialItems={start}
        initialSeasons={outfit?.data.seasons?.length ? outfit.data.seasons : [currentSeason()]}
        outfit={outfit ? { id: outfit.id, data: outfit.data, body: outfit.body } : undefined}
      />
    </div>
  );
}
