import type { ImportedProduct } from "./import";

/** Notiz-Text für importierte Teile: Material laut Shop und gekürzte Produktbeschreibung (eigene Datei, weil auch der Browser sie braucht) */
export function importNotes(p: ImportedProduct) {
  return [p.materialRaw && `Material laut Shop: ${p.materialRaw}`, p.description].filter(Boolean).join("\n\n");
}
