import { getItems } from "@/lib/data";
import { ItemCard } from "@/components/item-card";
import { LoadingDemo, type DemoView } from "@/components/loading-demo";
import WardrobePage from "@/app/page";
import EmpfehlungenPage from "@/app/empfehlungen/page";
import ItemPage from "@/app/items/[id]/page";
import OutfitsPage from "@/app/outfits/page";
import BuilderPage from "@/app/outfits/builder/page";
import ProfilePage from "@/app/profile/page";
import StatsPage from "@/app/stats/page";
import WishlistPage from "@/app/wishlist/page";

// Alle Ladeansichten zum Ansehen: echte Platzhalter und echte Seiten, nur die Wartezeit ist gestellt. Nirgends verlinkt.
export default async function LoadingDemoPage() {
  const item = (await getItems()).find((i) => i.photoUrls.length);
  const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) };
  const views: DemoView[] = [
    { path: "/", label: "Kleiderschrank", content: <WardrobePage {...props} /> },
    { path: "/outfits", label: "Outfits", content: <OutfitsPage {...props} /> },
    { path: "/wishlist", label: "Wunschliste", content: <WishlistPage {...props} /> },
    { path: "/empfehlungen", label: "Empfehlungen", content: <EmpfehlungenPage {...props} /> },
    { path: "/stats", label: "Statistik", content: <StatsPage /> },
    { path: "/profile", label: "Profil", content: <ProfilePage /> },
    { path: "/outfits/builder", label: "Outfit-Builder", content: <BuilderPage {...props} /> },
  ];
  if (item) {
    views.push({
      path: `/items/${item.id}`,
      label: "Karte → Detailseite",
      before: <ItemCard item={item} />,
      content: <ItemPage params={Promise.resolve({ id: item.id })} searchParams={Promise.resolve({})} />,
    });
  }
  return <LoadingDemo views={views} />;
}
