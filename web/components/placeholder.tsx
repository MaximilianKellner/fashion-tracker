import { swatch } from "@/lib/labels";
import { placeholderArt } from "@/lib/placeholder-art";
import { Photo } from "./photo";

/** Woraus die Zeichnung für ein Teil ohne Foto entsteht (Farbe = ID der Hauptfarbe) */
export type Look = { category?: string; subcategory?: string; color?: string };

/** Zeichnung in der Farbe des Teils. Die Kachel ist wie bei den Fotos in beiden Designs hell, sonst verschwinden dunkle Teile */
function Placeholder({ look, alt, className }: { look: Look; alt: string; className: string }) {
  const art = placeholderArt(look.category, look.subcategory);
  const color = swatch(look.color ?? "");
  const n = parseInt(color.slice(1), 16);
  // Fast schwarze Teile bekommen helle statt dunkler Abstufungen
  const dark = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 51;
  const tint = (onLight: number, onDark: number) => (dark ? `rgb(255 255 255 / ${onDark})` : `rgb(0 0 0 / ${onLight})`);
  const edge = tint(0.16, 0.25);
  return (
    <svg
      viewBox="0 0 120 160"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt || undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      className={`block bg-[#eae6de] ${className}`}
    >
      <path d={art.straps} stroke={edge} strokeWidth="5.5" />
      <path d={art.straps} stroke={color} strokeWidth="4" />
      <path d={art.behind} stroke={edge} strokeWidth="2" />
      <path d={art.behind} fill={color} />
      <path d={art.behind} fill={tint(0.32, 0.2)} />
      <path d={art.body} stroke={edge} strokeWidth="2" />
      <path d={art.body} fill={color} />
      <path d={art.deep} fill={tint(0.38, 0.26)} />
      <path d={art.shade} fill={tint(0.13, 0.13)} />
      <path d={art.trim} fill="#f7f4ee" fillRule="evenodd" stroke="rgb(0 0 0 / 0.2)" />
      <path d={art.lines} stroke={tint(0.3, 0.34)} strokeWidth="1.5" />
    </svg>
  );
}

/** Eigenes Foto eines Teils oder Wunsches; fehlt es, steht dort die Zeichnung zur Art und Farbe */
export function Picture({
  src,
  look,
  thumb,
  alt = "",
  className = "",
  lazy,
}: {
  src?: string | null;
  look: Look;
  thumb?: "s" | "m";
  alt?: string;
  className?: string;
  lazy?: boolean;
}) {
  return src ? <Photo src={src} thumb={thumb} alt={alt} className={className} lazy={lazy} /> : <Placeholder look={look} alt={alt} className={className} />;
}
