// Liefert die Fotos aus <ordner>/<id>/photo-N.webp im Datenverzeichnis aus (sie liegen außerhalb von public/)
import fs from "node:fs/promises";
import path from "node:path";
import { photoDir } from "@lib/data.mjs";
import { isSafeId } from "@/lib/data";
import { photoVersion } from "@/lib/photo-version";

const YEAR = 31_536_000;

/**
 * Die Seiten verlinken Fotos mit ihrer Version (?v=…, siehe photo-version.ts). Passt sie zur Datei, darf der Browser das
 * Foto ein Jahr lang ohne Rückfrage behalten. Ohne oder mit veralteter Version fragt er jedes Mal nach und bekommt nur
 * „304 unverändert“, wenn er das Foto schon hat.
 */
export async function servePhoto(kind: "items" | "wishlist", id: string, file: string, req: Request) {
  if (!isSafeId(id) || !/^photo-\d+\.webp$/.test(file)) {
    return new Response("Nicht gefunden", { status: 404 });
  }
  try {
    const full = path.join(photoDir(kind, id), file);
    const version = photoVersion(await fs.stat(full));
    const etag = `"${version}"`;
    const current = new URL(req.url).searchParams.get("v") === version;
    const headers = {
      ETag: etag,
      "Cache-Control": current ? `private, max-age=${YEAR}, immutable` : "private, no-cache",
    };
    const known = req.headers.get("if-none-match")?.split(",").map((t) => t.trim().replace(/^W\//, ""));
    if (known?.includes(etag)) return new Response(null, { status: 304, headers });
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), { headers: { ...headers, "Content-Type": "image/webp" } });
  } catch {
    return new Response("Nicht gefunden", { status: 404 });
  }
}
