// Fotos verkleinern, nach WebP konvertieren und Metadaten (EXIF inkl. GPS) entfernen.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const MAX_SIZE = 1024;
// Vorschaubilder, längste Seite in px: s für Miniaturen bis etwa 75 px Höhe, m für Karten (scharf auch bei hoher Pixeldichte)
export const THUMB_SIZES = { s: 160, m: 640 };

/**
 * Vorschaubild zu einem Foto (`size`: s oder m). Liegt im Cache-Ordner, nicht bei den Daten: Es lässt sich jederzeit neu erzeugen.
 * `version` gehört zum Dateinamen, ein geändertes Foto bekommt also ein neues Vorschaubild und das alte wird gelöscht.
 */
export async function thumbnail(source, cacheDir, size, key, version) {
  const dir = path.join(cacheDir, size);
  const file = path.join(dir, `${key}@${version}.webp`);
  const cached = await fs.readFile(file).catch(() => null);
  if (cached) return cached;
  const data = await sharp(source).resize({ width: THUMB_SIZES[size], height: THUMB_SIZES[size], fit: 'inside', withoutEnlargement: true }).webp({ quality: size === 's' ? 75 : 80 }).toBuffer();
  try {
    await fs.mkdir(dir, { recursive: true });
    for (const old of await fs.readdir(dir)) {
      if (old.startsWith(`${key}@`)) await fs.rm(path.join(dir, old), { force: true });
    }
    // Erst daneben schreiben: So liest niemand eine halb fertige Datei
    const temp = `${file}.${process.pid}-${Math.random().toString(36).slice(2)}`;
    await fs.writeFile(temp, data);
    await fs.rename(temp, file);
  } catch {
    // Cache nicht beschreibbar: Das Bild wird dann eben jedes Mal neu erzeugt
  }
  return data;
}

/**
 * Verarbeitet ein Foto (Pfad oder Buffer) und speichert es als nächstes photo-N.webp in itemDir.
 * Gibt den Dateinamen zurück (z. B. "photo-2.webp").
 */
export async function processPhoto(input, itemDir) {
  await fs.mkdir(itemDir, { recursive: true });
  const existing = await fs.readdir(itemDir);
  let n = 1;
  while (existing.includes(`photo-${n}.webp`)) n++;
  const name = `photo-${n}.webp`;

  await sharp(input)
    .rotate() // Handy-Fotos anhand der EXIF-Ausrichtung drehen, bevor die Metadaten wegfallen
    .resize({ width: MAX_SIZE, height: MAX_SIZE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(itemDir, name));
  // sharp übernimmt Metadaten nur mit .withMetadata() – ohne den Aufruf ist die Ausgabe EXIF-frei.

  return name;
}
