import { BookmarkletLink } from "@/components/bookmarklet-link";

export default function BookmarkletPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Produkte per Lesezeichen holen</h1>
      <p className="mt-2 text-muted">
        Bei den meisten Shops genügt der Link unter „Neues Teil“. Einige lassen das nicht zu, zum Beispiel Zara, H&amp;M, Bershka,
        Mango und adidas. Dort liest das Lesezeichen „Zum Kleiderschrank“ die Produktseite aus, die du gerade im Browser offen hast.
      </p>

      <section className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="font-semibold">Einrichten (einmalig, am PC mit Firefox)</h2>
        <ol className="mt-3 list-outside list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            Lesezeichen-Symbolleiste einblenden: <kbd className="rounded border border-line px-1">Strg</kbd> +{" "}
            <kbd className="rounded border border-line px-1">Umschalt</kbd> + <kbd className="rounded border border-line px-1">B</kbd>
          </li>
          <li>Den grünen Button unten mit der Maus in die Symbolleiste ziehen.</li>
          <li>Im Shop die Produktseite öffnen, Farbe wählen und das Lesezeichen anklicken.</li>
        </ol>
        <div className="mt-6">
          <BookmarkletLink />
        </div>
      </section>

      <p className="mt-4 text-xs text-muted">
        Das Lesezeichen schickt die Produktdaten nur an deinen Kleiderschrank. Der PC muss dafür im selben Netz sein wie der Server.
      </p>
    </div>
  );
}
