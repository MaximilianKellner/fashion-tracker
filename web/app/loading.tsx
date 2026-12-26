import { PageSkeleton } from "@/components/page-skeleton";

// Gilt für alle Seiten: PageTransition (layout.tsx) baut den Inhalt bei jedem Pfadwechsel neu auf, damit auch diese Grenze
export default function Loading() {
  return <PageSkeleton />;
}
