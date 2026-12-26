"use client";

import { useState } from "react";
import Link from "next/link";
import { categoryRank, groupTitle } from "@/lib/categories";
import { label } from "@/lib/labels";
import { CategoryIcon } from "./icons";
import { grow } from "./stats-charts";

// Icons aus Lucide (sun, wind, refresh-cw, snowflake, minus, eye, eye-off)
const SEASON_ICONS: Record<string, string[]> = {
  warm: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  uebergang: ["M12.8 19.6A2 2 0 1 0 14 16H2", "M17.5 8a2.5 2.5 0 1 1 2 4H2", "M9.8 4.4A2 2 0 1 1 11 8H2"],
  immer: ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"],
  kalt: ["m10 20-1.25-2.5L6 18", "M10 4 8.75 6.5 6 6", "m14 20 1.25-2.5L18 18", "m14 4 1.25 2.5L18 6", "m17 21-3-6h-4", "m17 3-3 6 1.5 3", "M2 12h6.5L10 9", "m20 10-1.5 2 1.5 2", "M22 12h-6.5L14 15", "m4 10 1.5 2L4 14", "m7 21 3-6-1.5-3", "m7 3 3 6h4"],
  ohne: ["M5 12h14"],
};
const EYE_OFF = ["M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49", "M14.084 14.158a3 3 0 0 1-4.242-4.242", "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143", "m2 2 20 20"];
const EYE = ["M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"];

function Icon({ paths, className }: { paths: string[]; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-4.5 fill-none stroke-current stroke-[1.75] sm:size-5.5 ${className}`} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Jedes Teil gehört in genau eine Gruppe, damit die Zahlen zusammen den Bestand ergeben. Reihenfolge warm -> kalt */
const SEASON_GROUPS = [
  { id: "warm", label: "Warme Tage", color: "var(--season-warm)", ink: "text-(--season-ink)" },
  { id: "uebergang", label: "Übergang", color: "var(--surface-2)", ink: "text-ink" },
  { id: "immer", label: "Ganzjährig", color: "var(--season-all)", ink: "text-(--season-ink)" },
  { id: "kalt", label: "Kalte Tage", color: "var(--season-cold)", ink: "text-white" },
  { id: "ohne", label: "Ohne Saison", color: "transparent", ink: "text-muted ring-1 ring-inset ring-line" },
] as const;

function seasonGroup(seasons: string[] = []): (typeof SEASON_GROUPS)[number]["id"] {
  if (seasons.length === 0) return "ohne";
  const summer = seasons.includes("sommer");
  const winter = seasons.includes("winter");
  return summer && winter ? "immer" : summer ? "warm" : winter ? "kalt" : "uebergang";
}

type SeasonItem = { category: string; seasons?: string[] };
const MOVE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * Wann sich die Teile tragen lassen: oben die Summen, darunter je Kategorie ein Balken. Alle Balken haben dieselbe
 * Skala: Die größte Kategorie füllt die Breite. Ein Klick auf eine Summe blendet die Gruppe aus, der Rest rückt nach.
 */
export function SeasonSplit({ items }: { items: SeasonItem[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const categories = [...new Set(items.map((i) => i.category))].sort((a, b) => categoryRank(a) - categoryRank(b));
  const split = (list: SeasonItem[]) =>
    SEASON_GROUPS.map((g) => ({ ...g, n: list.filter((i) => seasonGroup(i.seasons) === g.id).length })).filter((g) => g.n > 0);
  const total = split(items);
  const rows = categories.map((c) => {
    const groups = split(items.filter((i) => i.category === c));
    return { c, groups, n: groups.reduce((s, g) => s + (hidden.includes(g.id) ? 0 : g.n), 0) };
  });
  const max = Math.max(...rows.map((r) => r.n), 1);
  const toggle = (id: string) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));

  return (
    <>
      {/* Bis drei Gruppen bleiben auch am Handy in einer Zeile */}
      <div role="group" aria-label="Saisons ein- und ausblenden" className={`-mx-1.5 flex gap-y-2 sm:justify-start sm:gap-x-3 ${total.length > 3 ? "flex-wrap" : "justify-between"}`}>
        {total.map((g) => {
          const off = hidden.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={!off}
              title={`${g.label} ${off ? "einblenden" : "ausblenden"}`}
              onClick={() => toggle(g.id)}
              className="group flex cursor-pointer items-center gap-1.5 rounded-lg p-1.5 text-left transition-colors hover:bg-surface-2 sm:gap-2.5"
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-9 ${off ? "text-muted ring-1 ring-line ring-inset" : g.ink}`}
                style={{ backgroundColor: off ? "transparent" : g.color }}
              >
                {/* Beim Zeigen steht dort, was ein Klick bewirkt: durchgestrichenes Auge = ausblenden, offenes = wieder einblenden */}
                <Icon paths={off ? EYE_OFF : SEASON_ICONS[g.id]} className="group-hover:hidden group-focus-visible:hidden" />
                <Icon paths={off ? EYE : EYE_OFF} className="hidden group-hover:block group-focus-visible:block" />
              </span>
              <span className={`transition-opacity ${off ? "opacity-50" : ""}`}>
                <span className="block text-lg leading-tight font-semibold tabular-nums">{g.n}</span>
                <span className="block text-[11px] whitespace-nowrap text-muted sm:text-xs">{g.label}</span>
              </span>
            </button>
          );
        })}
      </div>
      <ul className="mt-3">
        {rows.map(({ c, groups, n }, row) => (
          <li key={c}>
            <Link
              href={`/?category=${encodeURIComponent(c)}`}
              className="-mx-2 grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <CategoryIcon category={c} className="hidden size-4 shrink-0 text-muted sm:block" />
                <span className="truncate">{label(c)}</span>
              </span>
              {/* Rechts bleibt Platz für die Summe, die direkt hinter dem Balken steht */}
              <span className="flex items-center pr-7">
                <span
                  className={`bar-grow flex h-7 w-(--len-phone) transition-[width] sm:w-(--len) ${MOVE}`}
                  // Am Handy gestaucht (Wurzel), sonst blieben von Kategorien mit wenigen Teilen nur schmale Striche
                  style={{ ...grow(row), "--len": `${(n / max) * 100}%`, "--len-phone": `${Math.sqrt(n / max) * 100}%` } as React.CSSProperties}
                >
                  {groups.map((g) => {
                    const off = hidden.includes(g.id);
                    return (
                      <span
                        key={g.id}
                        title={`${groupTitle(c)}, ${g.label}: ${g.n}`}
                        aria-hidden={off}
                        // Mindestbreite, damit auch am Handy die Zahl hineinpasst; der Rand trennt die Abschnitte
                        className={`flex basis-0 items-center justify-center overflow-hidden rounded-sm bg-clip-padding text-xs leading-none font-medium tabular-nums transition-[flex-grow,min-width,opacity] ${MOVE} ${g.ink} ${off ? "min-w-0 opacity-0" : "min-w-5 border-r border-transparent"}`}
                        style={{ flexGrow: off ? 0 : g.n, backgroundColor: g.color }}
                      >
                        <span className="sr-only">{g.label}: </span>
                        {g.n}
                      </span>
                    );
                  })}
                </span>
                <span className="ml-2 w-0 shrink-0 tabular-nums text-muted">{n}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Jedes Teil zählt einmal. Warm: für den Sommer, nicht für den Winter. Kalt: umgekehrt. Ganzjährig: für beides.
        Antippen blendet eine Gruppe aus.
        <span className="sm:hidden"> Am Handy sind die Längen gestaucht, damit kleine Kategorien lesbar bleiben.</span>
      </p>
    </>
  );
}
