// Versionierte Foto-Adressen. Beim Umsortieren wird aus photo-2.webp photo-1.webp, der Dateiname allein sagt also nicht,
// welches Bild es ist. Änderungszeit und Größe bleiben beim Umbenennen an der Datei und ergeben zusammen die Version.
import fs from "node:fs/promises";
import path from "node:path";
import { photoDir } from "@lib/data.mjs";

const ROUTE = { items: "photos", wishlist: "wish-photos" };

export const photoVersion = (stat: { mtimeMs: number; size: number }) =>
  `${Math.trunc(stat.mtimeMs).toString(36)}-${stat.size.toString(36)}`;

/** Ergänzt einen Eintrag um photoUrls: die Adressen von data.photos in derselben Reihenfolge, mit Version (?v=…) */
export async function withPhotoUrls<T extends { id: string; data: { photos?: string[] } }>(kind: "items" | "wishlist", entry: T) {
  const photoUrls = await Promise.all(
    (entry.data.photos ?? []).map(async (file) => {
      const url = `/${ROUTE[kind]}/${entry.id}/${file}`;
      const stat = await fs.stat(path.join(photoDir(kind, entry.id), file)).catch(() => null);
      return stat ? `${url}?v=${photoVersion(stat)}` : url;
    }),
  );
  return { ...entry, photoUrls };
}
