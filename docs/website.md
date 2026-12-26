# Die Website

Next.js-16-App in `web/`. Sie liest und schreibt über `scripts/lib/data.mjs` die Daten im Datenverzeichnis, je nach
Einstellung als Markdown-Dateien oder in SQLite (siehe [betrieb.md](betrieb.md)). Auf dem Home-PC läuft sie dauerhaft unter
http://192.168.178.151:3000 und committet jede Änderung automatisch ins Daten-Repo (siehe [home-pc.md](home-pc.md)).

Navigation: am Handy unten **Schrank, Outfits, Neu, Wünsche, Tipps**, oben rechts Statistik und Profil. **Neu** öffnet eine
Auswahl, die aus der Leiste herausfährt: links **Neues Produkt** (Formular „Neues Teil“), rechts **Neues Outfit** (Outfit-Builder). Der Schriftzug
„Kleiderschrank“ oben links führt immer zurück zum Schrank, ohne Filter.
Am PC alles in der oberen Leiste.

## Kleiderschrank (`/`)

![Kleiderschrank](screenshots/schrank.webp)

- Teile sind nach Kategorie gruppiert: Jacken & Mäntel, Oberteile, Hosen, Schuhe, Accessoires …
- **Sprungmarken** am rechten Rand: ein Punkt je Kategorie, der aktuelle ist hervorgehoben; Klick scrollt weich dorthin, am PC
  erscheint beim Darüberfahren der Name (`web/components/section-rail.tsx`).
- **Suche** oben (mit Lupe): findet Teile, deren Name, Marke, Unterkategorie, Farben oder Tags alle eingegebenen Wörter enthalten.
  Beim Tippen erscheinen bis zu 6 passende Namen, Marken, Tags und Farben; ein Klick (oder Pfeiltasten + Enter) sucht
  sofort danach. Das **✕** im Feld leert es und hebt eine Suche auf (`web/components/search-field.tsx`). Das Formular
  ist ein `next/form`: Suchen lädt die Seite nicht neu, die Liste blendet wie bei den Filtern über.
  Steht als `?q=` in der URL und lässt sich mit den Filtern kombinieren (Enter, kein JavaScript nötig). Bei Marken ist die
  Schreibweise egal: „HM“ findet auch „H&M“ (siehe [Marken](schema.md#marken)).
- **Werkzeugleiste**: Suche, Button **Filter** und Sortierung in einer Zeile (am Handy die Suche allein darüber).
- Filter: Kategorie, Saison, Farbe und Kaufjahr, frei kombinierbar. Sie sind eingeklappt; der Button **Filter** klappt ein Panel
  mit beschrifteten Zeilen auf (ohne JavaScript, per CSS). Ist ein Filter aktiv, ist es offen, der Button zeigt die Anzahl
  aktiver Filter und **Filter zurücksetzen** unten im Panel löscht alle (Suche, Sortierung und Ansicht bleiben).
  Mit der Checkbox **aufgeklappt lassen** unten im Panel ist es beim Aufruf von Kleiderschrank und Outfits immer offen.
  Das merkt sich der Browser (`localStorage`, `filter-open`); ein Skript im `<head>` öffnet das Panel schon vor dem
  ersten Zeichnen, also ohne Aufklapp-Animation (`web/components/filter-keep-open.tsx`, `web/lib/filter-open.ts`).
  Die Gruppierung bleibt beim Filtern erhalten. Am PC brechen die Chips um, am Handy scrollen sie seitlich
  (`web/components/filter-panel.tsx`, auch von den Outfits genutzt).
- **Sortieren** in der Werkzeugleiste (innerhalb jeder Kategorie): neueste (Standard)/älteste zuerst, Name A–Z/Z–A, teuerste/günstigste zuerst.
  Steht als `?sort=` in der URL und bleibt beim Filtern erhalten. Dieselbe Auswahl gibt es bei Outfits und Wunschliste
  (`web/lib/sort.ts`, `web/components/sort-select.tsx`).
- **Ansicht** rechts neben dem Titel: „Nach Kategorie“ (Standard, gruppiert) oder „Alle in einem Raster“ ohne Gruppen und Sprungleiste.
  Steht als `?view=raster` in der URL und bleibt beim Filtern erhalten; dieselbe Umschaltung hat die Wunschliste
  (`web/components/view-toggle.tsx`, Ansichten in `web/lib/categories.ts`).
- Unter jedem Teil: Farbpunkte, Marke und Unterkategorie.
- Fotos werden nie abgeschnitten. Schmale Hochkant-Fotos (z. B. Hosen) werden auf eine einfarbige Fläche in der Farbe ihrer
  linken oberen Ecke gesetzt (freigestellt `#eeeeee`, Shop-Fotos meist Weiß), damit sie ins Raster passen.
- Teile und Wünsche **ohne Foto** zeigen überall eine Zeichnung zu ihrer Unterkategorie (sonst Kategorie) in ihrer Hauptfarbe
  (`web/lib/placeholder-art.ts`, `web/components/placeholder.tsx`). Bei Wünschen kommen Art und Farbe aus dem Namen.

## Teil ansehen, erfassen und bearbeiten (`/items/…`)

![Detailseite](screenshots/teil.webp)

Die **Detailseite** zeigt alle Fotos, Farben, Status, Größe, Kauf (Datum, Preis, Shop-Link), den Beschreibungstext und die Outfits, in denen
das Teil vorkommt. „Outfit mit diesem Teil“ öffnet den Outfit-Builder mit diesem Teil.

**Neues Teil** (`/items/new`, am Handy der runde Knopf in der Mitte):

![Neues Teil mit Vorschlägen aus dem Namen](screenshots/neues-teil.webp)

- Fotos per **Kamera**, aus der **Galerie**, per **Drag & Drop** (auch Bilder direkt aus einem Shop-Tab) oder mit **Strg+V**.
  Am Handy, Tablet und in schmalen Fenstern sind Kamera und Galerie zwei runde Knöpfe nebeneinander, am PC stehen beide in einer
  Ablagefläche. Sobald Fotos da sind, steht stattdessen hinter ihnen eine **Plus-Kachel**, die sich beim Antippen in „Aufnehmen“ und
  „Galerie“ teilt; Ablegen und Einfügen gehen weiterhin auf der ganzen Seite. Bei Wünschen gibt es keine Kamera, das Plus öffnet gleich die Auswahl.
  Der Browser verkleinert sie vor dem Hochladen, der Server speichert sie als WebP mit max. 1024 px und **ohne EXIF-Daten**
  (die den GPS-Standort enthalten können).
- Alle Fotos stehen in **einer Liste**, egal ob neu hochgeladen, aus dem Shop-Import (Etikett „Shop“), vom Wunsch übernommen
  oder (beim Bearbeiten) schon gespeichert. Das **erste Foto ist das Hauptfoto** (Rahmen und „Hauptfoto“ darunter).
  Umsortieren per Drag & Drop oder mit den Pfeilen ‹ › unter jedem Foto. Beim Speichern werden die Dateien in
  dieser Reihenfolge zu `photo-1.webp`, `photo-2.webp` … umbenannt und so ins Frontmatter geschrieben.
- **×** nimmt ein Foto aus der Liste. Neue Dateien fallen weg, alles andere landet unter **„Weitere Bilder“** und kommt
  per Antippen wieder ans Ende der Liste. Dort stehen auch die übrigen Shop-Bilder (vorausgewählt ist nur das erste).
  Gespeicherte Fotos, die beim Speichern nicht in der Liste sind, werden gelöscht.
- **Foto antippen** öffnet einen Dialog zum Bearbeiten (für alle Fotos der Liste, auch Shop-Bilder und gespeicherte) mit
  drei Icon-Knöpfen (aktiv = gefüllt): **Zuschneiden** (Rahmen mit Drittel-Raster verschieben, an den Eckwinkeln die Größe
  ändern, der Zurücksetzen-Knopf (Pfeil im Kreis) zeigt wieder das ganze Bild), **Spiegeln** (horizontal; ein Zuschnitt bleibt dabei auf demselben Bildteil) und
  **Hintergrund entfernen** (Bild mit Schachbrett, siehe „Hintergrund weiß“ unten). Zuschnitt und Spiegelung rechnet
  der Browser per Canvas ins Bild (max. 2048 px, JPEG); bearbeitete Fotos werden beim Speichern wie neue Fotos hochgeladen.
  Geändert wird erst mit dem Speichern des Formulars.
- **Hintergrund weiß**: Im Bearbeiten-Dialog stellt der Knopf das Teil
  per KI frei und legt es auf helles Grau (`#eeeeee`, blendet weniger als reines Weiß), bei mehreren Fotos auch alle auf
  einmal („Alle Hintergründe weiß“). „Original“ schaltet zurück; die freigestellte Fassung bleibt dabei erhalten, sodass
  man ohne neue Berechnung hin- und herwechseln kann. Gespeichert wird, was gerade angezeigt wird. Shop-Bilder lädt der
  Browser dafür über `/image-proxy?url=…` vom eigenen Server (Shops erlauben kein CORS; gleiche Prüfung wie beim Speichern: nur öffentliche https-Adressen). Das läuft komplett im Browser
  (Modell [RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4) über onnxruntime-web, ohne API-Kosten). Gerechnet wird per
  **WebGPU** auf der Grafikkarte (etwa 1 Sekunde pro Foto, die Anzeige sagt dann „Wird freigestellt (GPU)“). WebGPU gibt es
  nur über HTTPS oder `localhost` und in Browsern, die es unterstützen; sonst (z. B. Handy im WLAN per `http://`) rechnet die
  CPU per WebAssembly wie früher, je nach Gerät 10–60 Sekunden. Das WebGPU-Paket von onnxruntime-web lädt der Worker nur,
  wenn eine Grafikkarte verfügbar ist (`lib/bg-removal.worker.ts`). Das Modell (88 MB) lädt der Server beim ersten Gebrauch einmalig nach `.cache/` und liefert es unter
  `/bg-model` aus; der Browser speichert es danach in IndexedDB. Lizenz von RMBG-1.4: nur nicht-kommerzielle Nutzung.
- **Kategorie** und **Unterkategorie** als Auswahl; die Unterkategorien hängen von der Kategorie ab (Liste in
  `scripts/lib/schema.mjs`).
- **Farben** aus einer festen Palette, die erste ist die Hauptfarbe.
- Muster, Material, Marke, Größe, Schnitt, Saisons, Formalität (1 Sport bis 5 formell), Status, Kaufdaten.
- **Vorschläge beim Tippen**: Aus Name und Produkt-Link liest das Formular Marke, Preis, Größe, Shop, Kategorie, Unterkategorie,
  Farben, Muster, Material und Schnitt („Zara Leinenhemd dunkelgrün Relaxed Fit statt 49,95 € jetzt 29,95 € Gr. M“ → Zara, 29,95 €, M,
  Oberteil · Hemd, Dunkelgrün, Leinen, relaxed). Daraus leitet es
  **Formalität**, **Saisons** und Muster ab (Hemd 4, mit „Leinen“ 3; Leinen → Frühling/Sommer; ohne Muster-Hinweis uni),
  damit der Outfit-Builder für jedes Teil alles hat. Vorgeschlagene Felder tragen das Etikett „Vorschlag“.
  Was man selbst ändert, bleibt; beim Bearbeiten werden nur leere Felder vorgeschlagen. Die Regeln stehen in
  `scripts/lib/item-guess.mjs` (Kategorie, Material …) und `scripts/lib/product-text.mjs` (Marke, Preis, Größe, Link).
  - **Name aufräumen**: Beim Verlassen des Namensfelds eines neuen Teils wandern Marke, Preis, Größe und Shop-Anhänge („| Vinted“)
    aus dem Namen in ihre Felder. Schreibt man die Marke wieder hinein, bleibt sie dort. Bei Wünschen bleibt die Marke immer im Namen,
    weil sie kein eigenes Feld haben.
  - **Nur ein Link** genügt auch: Steht der Produktname in der Adresse (Zalando, About You, Zara, C&A, Amazon …), wird er samt Marke,
    Farbe und Kategorie vorgeschlagen, ohne die Seite zu laden. Bei H&M und Uniqlo steht dort nur eine Nummer, erkannt werden dann
    nur Marke und Shop. Ein Preis steht nie im Link. Text samt Link aus einer Shop-App kann man in das Namens- oder Linkfeld einfügen.
  - **Marken**: erkannt werden die aus `scripts/lib/brands.mjs` und die aus dem eigenen Kleiderschrank. Händler wie Zalando, About You
    oder Amazon zählen nur als Shop, eigene Läden wie Zara oder H&M auch als Marke. Unbekannte Marken bleiben leer (außer bei
    About You und ASOS, dort nennt der Link die Marke), ebenso mehrdeutige Wörter mitten im Text („Jacke in Mango“).
  - **Preise**: nur in Euro. Bei reduzierten Preisen zählt der aktuelle; „ab 29 €“ und Spannen bleiben leer.
  - Beispiele, an denen das geprüft wird: `scripts/lib/product-text.cases.mjs` (`npm test`).

### Aus einem Online-Shop übernehmen

**Per Link** (am Handy der schnellste Weg): Ganz oben unter **Neues Teil** und **Neuer Wunsch** steht das Linkfeld. Einfügen genügt,
der Abruf startet von selbst (getippte Links mit „Holen“). Auch der ganze Text aus „Teilen → Kopieren“ einer Shop-App geht.
- Der Server ruft die Produktseite einmal ab und liest Name, Marke, aktuellen Preis, Farbe, Material, Kategorie und bis zu 4 Bilder
  aus den schema.org- und Open-Graph-Daten (`scripts/lib/product-page.mjs`), bei Uniqlo und Vinted aus den Seitendaten. Bei
  Shopify-Shops kommen weitere Bilder aus `/products/<name>.js`. Danach greifen dieselben Regeln wie beim Tippen.
- Der Link bestimmt die Variante (Farbe). Die Größe wird nur übernommen, wenn der Link sie nennt. Preise in anderen Währungen bleiben leer.
- Selbst Eingetragenes und eigene Fotos bleiben. Ein neuer Link ersetzt nur, was der vorige gebracht hat. Das erste Bild wird Hauptfoto,
  die übrigen stehen unter „Weitere Bilder“. Als Kaufdatum wird heute eingetragen, Beschreibung und Material laut Shop landen in den Notizen.
- Getestet unter anderem mit Zalando, About You, C&A, Uniqlo, Vinted, Snipes, Reserved, Marc O'Polo, Dr. Martens, Modivo, Everysize,
  Nike, Breuninger, Foot Locker, Deichmann, Carhartt WIP und mehreren Shopify-Shops.
- **Blockierte Shops**: Zara, H&M, Weekday, Bershka, Pull&Bear, Massimo Dutti, Mango, adidas, Levi's, Peek & Cloppenburg und Etsy lassen keine
  Abrufe durch Programme zu. Der Abruf nennt sich ehrlich „fashion-tracker“ und umgeht das nicht. Eingetragen wird dann, was im Link
  steht, am PC dazu ein Hinweis aufs Lesezeichen.
- Es werden nur öffentliche https-Adressen abgerufen, auch bei Weiterleitungen, damit niemand darüber Geräte im Heimnetz erreicht.

**Per Lesezeichen** (nur am PC, Button „Per Lesezeichen holen“ oben rechts, `/bookmarklet`): für blockierte Shops. „Zum Kleiderschrank“
zieht man einmal in die Lesezeichen-Symbolleiste. Angeklickt liest es die Produktseite, die gerade im eigenen Browser offen ist. Auf der
Zwischenseite (`/import`) wählt man, ob daraus ein **Kleidungsstück** oder ein **Wunsch** wird. Getestet mit Zara, H&M und About You.

**Per „Teilen“**: Ist die Website als App installiert (Android, nur über HTTPS), steht sie im Teilen-Menü von Browser und Shop-Apps
(`share_target` in `app/manifest.ts`) und öffnet ebenfalls `/import`.

Bekannte Marken landen beim Übernehmen und beim Speichern in der üblichen Schreibweise (siehe [Marken](schema.md#marken)). Alles läuft ohne KI.

## Outfits (`/outfits`)

![Outfits](screenshots/outfits.webp)

- **Vorschläge für heute** ganz oben: 2 frisch gewürfelte Outfits (wie „Würfeln“ im Builder, für die aktuelle Jahreszeit;
  Klick öffnet es im Builder zum Speichern) und 2 zufällige gespeicherte. Am PC stehen alle 4 in einer Zeile, am Handy
  eingeklappt nur je eines. **Mehr Vorschläge** klappt am Handy zuerst die übrigen 2 aus, danach kommen jedes Mal
  4 weitere dazu; **Einklappen** geht zurück auf eine Zeile. Der Würfel-Knopf (↻) ersetzt alles durch neue Vorschläge.
  Jedes gespeicherte Outfit kommt nur einmal, bis die Seite neu geöffnet wird. Sind alle gezeigt oder gibt es noch keine,
  füllen gewürfelte die volle Anzahl auf (`web/lib/suggestions.ts`, `web/components/outfit-suggestions.tsx`).
  Ein neuer Vorschlag soll sich in mindestens 2 Teilen von jedem gespeicherten und jedem gezeigten neuen Outfit
  unterscheiden (`differentParts` in `scripts/lib/outfit-match.mjs`). Findet sich nach 30 Würfen nicht genug, reicht ein Teil.
- Übersicht **Deine Outfits** als Collage mit Anlass, Bewertung und Hinweis, ob Claude das Outfit vorgeschlagen hat.
  Darüber Anzahl, Button **Filter** und Sortierung (Alter, Name, Punktzahl, Sterne). Filter wie im Kleiderschrank:
  **Saison** (die gespeicherten Saisons des Outfits, sonst die, zu denen alle Teile passen) und **Farbe** (mindestens
  ein Teil in dieser Farbe; angeboten werden nur Farben aus Outfits), als `?season=` bzw. `?color=` in der URL.
- Oben rechts auf jeder Karte die Punktzahl des Outfit-Builders (0–100, gleiche Farben wie im Builder); beim Darüberfahren
  Urteil und erkannte Probleme.
- **Outfit bauen** öffnet den Builder (siehe unten), **Aus Liste** die schlichte Auswahl per Raster (nur am PC, am Handy ausgeblendet), **Swipen** das Swipen.
- Auf der Outfit-Seite: **Im Builder** (visuell bearbeiten) oder **Bearbeiten** (Formular).

### Swipen (`/outfits/swipen`)

<img src="screenshots/swipen.webp" width="240" alt="Swipen am Handy">

Teile wie bei Tinder wischen (oder ✕/♥ antippen, am PC Pfeiltasten ←/→, ↶ macht den letzten Swipe rückgängig), um ein
Outfit für heute zu finden: 6, 10 oder 16 Teile für Oberteil, Hose, Schuhe (im Herbst und Winter auch Jacke), passend zur
Jahreszeit und abwechselnd gemischt. Rechts = heute gern, links = heute nicht. Danach zwei Outfits: „heute nicht“ fällt
raus, „gern“ bekommt einen kräftigen Bonus; das zweite hat ein anderes Oberteil und eine andere Hose. Von dort in den
Builder zum Anpassen und Speichern. Die Runde wird nicht gespeichert.

### Outfit-Builder (`/outfits/builder`)

![Outfit-Builder](screenshots/builder.webp)

<img src="screenshots/handy-builder.webp" width="240" alt="Outfit-Builder am Handy">

- Das Outfit liegt als Flatlay da: Oberteil, Hose und Schuhe in der Mitte, Jacke rechts, Kopf, „Darunter“ und Accessoire links.
- **Mehrere Accessoires**: Sobald im Accessoire-Feld eins gewählt ist, erscheint darunter ein weiteres leeres Feld
  („Accessoire 2“, „Accessoire 3“ …). Entfernt man eins, rücken die übrigen nach.
- Platz antippen, Teil wählen. Danach springt der Builder zum nächsten leeren Pflichtplatz und setzt den Farbfilter zurück.
- „Darunter“ bietet nur Shirts und Hemden an, die unter das gewählte Oberteil passen. Landet ein Hemd unter einem T-Shirt,
  tauschen die beiden die Plätze.
- Die Vorschläge für den gewählten Platz sind **live nach Passung sortiert** (0–100) und begründet, z. B. „Ton in Ton mit
  Bordeaux“, „neutral, erdet Bordeaux“, „zu lässig dafür“, „zu viele Farben“, „Fleecejacke über Hoodie“. Solange das Outfit
  leer ist, stehen sie nach Vielseitigkeit sortiert, aber ohne Punkte und Begründung; die erscheinen mit dem ersten Teil.
- **Suche und Farbfilter** über den Vorschlägen: Freitext (Name, Marke, Art, Farbe, Material, Muster, Tags; alle Wörter müssen passen) und Farbpunkte
  der Farben, die es für den gewählten Platz gibt (mehrere möglich, ein Teil passt, wenn es eine davon hat). Die Suche
  gilt für alle Plätze, bis man sie leert; der Farbfilter bis zum Sprung zum nächsten Platz.
- Unter dem Outfit: Farbpunkte, Gesamturteil (*Sehr stimmig*, *Stimmig*, *Mutig*, *Unruhig*) und erkannte Probleme mit dem
  betroffenen Teil, z. B. „zu schick dafür (Hemd)“. Teile mit Problem haben auf der Bühne einen roten Rahmen und ein „!“
  (Tooltip mit dem Grund); Zeigen auf ein Problem oder Antippen hebt seine Teile hervor.
- **Auffüllen** ergänzt leere Plätze so, dass das ganze Outfit am stimmigsten ist (mit Herbst oder Winter auch eine Jacke), **Würfeln**
  wählt zufällig eines der stimmigsten, **Leeren** fängt neu an.
- **Saisons des Outfits**: Der Saison-Filter über den Vorschlägen und die Saisons im Speicherformular sind dieselbe Auswahl
  (mehrere möglich, „Egal“ leert sie). Teile, die eine davon nicht abdecken, rutschen nach unten und werden markiert, z. B.
  „nicht für Sommer“ bei einer Herbstjacke im Sommer-Outfit. Vorausgewählt sind beim Bearbeiten die gespeicherten Saisons
  des Outfits, sonst die aktuelle Jahreszeit; „Saisons der Teile übernehmen“ setzt die Saisons, die alle Teile gemeinsam haben.
- Ab zwei Teilen erscheint das Speicherformular. Der Name ist aus den Farben vorgeschlagen.
- Aufruf mit Startteilen: `/outfits/builder?items=<id>,<id>`, ein gespeichertes Outfit bearbeiten: `?outfit=<id>`.

Wie die Bewertung rechnet: [outfit-builder.md](outfit-builder.md)

## Wunschliste (`/wishlist`)

![Wunschliste](screenshots/wunschliste.webp)

- Wünsche mit Bild, Priorität, Preis, Shop-Link, welche Lücke sie schließen und warum.
- Offene Wünsche stehen wie im Kleiderschrank nach Kategorie gruppiert (gleiche Reihenfolge, gleiches Raster, Sprungleiste
  am Rand); Wünsche ohne Kategorie kommen als letzte Gruppe „Ohne Kategorie“.
  Der Umschalter neben der Sortierung wechselt auf ein Raster mit allen Wünschen ohne Gruppen (`?view=raster`).
- Bilder per Upload, Drag & Drop oder automatisch beim Shop-Import.
- Name, Kategorie und Preis werden wie beim neuen Teil aus Name und Link vorgeschlagen.
- **Gekauft – erfassen** öffnet das Formular für ein neues Teil, vorausgefüllt mit den Daten des Wunsches; die Bilder lassen
  sich übernehmen. Danach steht der Wunsch auf „gekauft“.
- **Wieder öffnen** für erledigte Wünsche, die eingeklappt unten stehen.
- Das Papierkorb-Icon fragt per Popup in der Bildschirmmitte nach („Papierkorb“ oder „Abbrechen“).

## Papierkorb (`/papierkorb`)

Erreichbar über den Footer. Gelöschte Wünsche (Feld `trashed_at`) stehen nicht mehr auf der Wunschliste, lassen sich hier
**wiederherstellen** oder **endgültig löschen**. Nach 30 Tagen löscht `scripts/prepare-server.mjs` sie beim nächsten Start bzw.
Build automatisch (auch von Hand: `npm run purge-trash`).

## Empfehlungen (`/empfehlungen`)

![Empfehlungen](screenshots/empfehlungen.webp)

- Eine **Frage an Claude** stellen, optional mit Thema (Outfit, Kaufberatung, Analyse, Stil).
- Claude beantwortet offene Fragen im Repo mit `/empfehlungen`; die Antwort erscheint nach dem nächsten Abgleich hier, mit
  verlinkten Teilen, Outfits und Wünschen.
- `/outfit`, `/kaufempfehlung` und `/analyse` bieten an, ihre Ergebnisse ebenfalls hier abzulegen.
- Erledigtes lässt sich archivieren oder löschen.
- **Welche Farbe fehlt?** (unten, wird nach jeder Änderung am Schrank neu berechnet, ohne KI): Für Hosen, Oberteile, Schuhe und
  Jacken wird jede Farbe der Profilpalette in verschiedenen Arten als gedachtes neues Teil gegen alle Kombinationen der übrigen
  Plätze bewertet (z. B. neue Hose × jedes Oberteil × jedes Paar Schuhe, mit der Bewertung des Outfit-Builders). Arten sind die
  vorhandenen plus übliche weitere, z. B. bei Schuhen Sneaker, Loafer, Schnürschuh und Chelsea Boots, bei Jacken Blouson,
  Overshirt, Mantel und Lederjacke; Lederschuhe und Lederjacken nur in üblichen Lederfarben. Vorne stehen die bis zu drei
  Vorschläge, die am häufigsten sehr stimmig sind, sich am deutlichsten von ähnlichen vorhandenen Teilen unterscheiden
  (Chino und Stoffhose zählen als ähnlich, ebenso Loafer und Schnürschuh) und „Steht mir besonders“ sind. Als ähnlich gelten
  auch Farben mit derselben Rolle: ähnlicher Farbton und Helligkeit nah beieinander, z. B. Beige und Creme, Bordeaux und
  Weinrot (`sameColorRole` in `outfit-match.mjs`). Praktisch gleiche Teile, die man schon hat, fallen raus.
  **Andere Vorschläge** blättert weiter (bis zu fünf Seiten; je Seite jede Farbe einmal, jede Art höchstens zweimal, über alle
  Seiten jede Farbrolle je Familie nur einmal). **✕** blendet einen Vorschlag dauerhaft aus, der nächste rückt nach; gespeichert
  im Profil unter `hidden_gaps` (z. B. `schuhe/loafer/braun`), also auf allen Geräten. „… ausgeblendet · zurückholen“ holt die
  ausgeblendeten einer Kategorie zurück. Shorts und Funktionsjacken zählen nicht
  mit, weil sie eine eigene Rolle haben. Jede Karte zeigt die Teile, zu denen die Farbe besonders passt, und
  „Auf die Wunschliste“ legt einen vorausgefüllten Wunsch an. Rechnung: `scripts/lib/color-gaps.mjs`.

## Statistik (`/stats`)

![Statistik](screenshots/statistik.webp)

Oben die Kacheln Aktive Teile, Wert des Schranks, Outfits und offene Wünsche, darunter ab 768 px zwei Spalten, am Handy eine.
Diagramme liegen in `web/components/stats-charts.tsx`, `season-split.tsx`, `growth-chart.tsx`, `timeline-chart.tsx` und `color-treemap.tsx`.

- **Farben**: Mosaik in den echten Kleiderfarben (Fläche = Anzahl). Ein Klick öffnet den Kleiderschrank mit diesem Farbfilter,
  die Liste lässt sich darunter aufklappen. Einspaltig hat das Mosaik eine feste Höhe, sonst füllt es die Karte.
- **Kategorien und Wert**: links der Anteil an den Teilen, rechts der Anteil am Wert, beide auf derselben Prozent-Skala, in der
  Mitte der Durchschnittspreis (nur Teile mit Preis). Rechts länger als links heißt: teurer als der Durchschnitt.
- **Saisons**: Jedes Teil zählt genau einmal: *Warme Tage* (Sommer, nicht Winter), *Kalte Tage* (Winter, nicht Sommer),
  *Ganzjährig* (beides), *Übergang* (keins von beiden). Oben die Summen, darunter je Kategorie ein Balken
  (Länge = Teile der Kategorie, die größte füllt die Breite; am Handy gestaucht). Ein Klick filtert
  den Schrank nach der Kategorie. Ein Klick auf eine Summe blendet die Gruppe aus und wieder ein; beim Zeigen darauf erscheint dafür ein Auge.
- **Marken**: Balken, die größten oben, ein Klick sucht die Marke im Schrank. Marken mit nur einem Teil sind eingeklappt;
  verschiedene Schreibweisen [zählen als eine Marke](schema.md#marken).
- **Ausgaben pro Jahr**: Säulen; Teile ohne Kaufdatum stehen schraffiert daneben. Ein Klick auf ein Jahr öffnet den
  Kleiderschrank mit diesem Kaufjahr, einer auf „ohne Datum“ die Liste zum Nachtragen.
- **Bestand und Ausgaben**: drei Ansichten, darüber für alle derselbe Zeitraum (Gesamt / YTD / 1 J / 6 M / 3 M / 1 M; nur die, für
  die es ältere Daten gibt). Beim Wechsel des Zeitraums gleitet alles weich an seine neue Stelle. Bei „Gesamt“ stehen oben alle Teile
  und daneben, wie viele davon kein Kaufdatum haben; bei einem Zeitraum die neuen Teile und der übrige Bestand.
  *Monate*: Fotos der Zugänge nach oben, Ausgaben nach unten, in vollen Kalendermonaten (1 M = laufender Monat). Bei mehr als
  fünf Teilen klappt ein Klick auf die Zahl oder die „+n“-Kachel den Monat auf: Die übrigen Fotos kommen rechts in neuen Spalten dazu, die Höhe bleibt. Passen nicht alle Monate ins Bild, werden
  Lücken ohne Käufe zu „…“ zusammengefaltet. *Einkäufe*:
  jeder Kauf als Punkt nach Datum und Preis, Antippen zeigt das Teil; eine orange Linie markiert den Durchschnittspreis, Teile
  ohne Kaufdatum stehen bei „Gesamt“ in einem Streifen links. *Verlauf*: Bestand und
  Ausgaben kumuliert als Linien, jede in Prozent des Zuwachses, mit Fadenkreuz und Liste der Teile je Zugang.
  Teile ohne Kaufdatum sind im Verlauf der Grundstock: Bei „Gesamt“ beginnen die Zahlen mit ihnen, die Linien bei 0 %.
  Darunter klappt „N Teile ohne Kaufdatum“ eine Liste auf, in der man die Daten direkt nachträgt und zusammen speichert; auch
  Teile mit dem ersten Erfassungstag als Kaufdatum stehen dort zum Prüfen (`web/components/date-fixer.tsx`).

Orange (`--chart-1`) steht überall für Teile, gedämpftes Grün (`--chart-2`) für Geld, die Saisons sind Orangetöne. Im dunklen Design ist es dasselbe Grün wie `--accent`, im hellen sind Buttons und Links dunkler, damit sie lesbar bleiben.

Darunter stehen die Teile,
die **in keinem Outfit** vorkommen (Kandidaten für neue Kombinationen oder fürs Aussortieren; ein Klick auf „N Teile in
keinem Outfit“ in der Kachel „Outfits“ scrollt dorthin). Fehlt bei Teilen der Preis,
scrollt ein Klick auf „N Teile ohne Preis“ zur Liste **Ohne Preis** (aufgebaut wie „In keinem Outfit“, mit Links zu den
Teilen). Dieselben Zahlen liefert `npm run stats` im Terminal.

## Profil (`/profile`)

![Profil](screenshots/profil.webp)

- **Typ & Farben**: Haut, Haare, Kontrast, Brille, Unterton, Farbtyp und die Farbpalette in drei Stufen: *Steht mir
  besonders*, *Basis*, *Sparsam einsetzen*. Sie zählt nur für „Welche Farbe fehlt?“, nicht für die Bewertung von Outfits. Ist noch nichts
  eingetragen, verlinkt die Seite auf den Farbtyp-Test.
- **Farbtyp bestimmen** (im Formular unter „Typ“): vier Fragen zu Unterton, Helligkeit, Kontrast und Leuchtkraft ergeben
  einen der vier Farbtypen (Frühling, Sommer, Herbst, Winter). „Palette übernehmen“ füllt die drei Farbgruppen mit einer
  Startpalette und trägt Farbtyp, Unterton und Kontrast ein; danach frei anpassbar. So geht das Profil auch ohne Claude.
  Logik und Paletten: `scripts/lib/color-type.mjs`.
- **Über dich** (im Formular): Geschlecht (freiwillig) und getrennt davon, ob Kaufempfehlungen aus der Damen-, der
  Herrenabteilung oder beiden kommen sollen (`gender`, `shop_department`, siehe [schema.md](schema.md)).
- Oben **Größe, Gewicht, Alter** und, falls angegeben, das Geschlecht; das Alter wird aus dem Geburtsdatum berechnet.
- **Körpermaße** mit interaktiver Grafik: Die Figur folgt den Angaben (Breiten aus Brust, Taille, Hüfte, Schultern und Hals,
  Bein- und Armlänge, fehlende Maße geschätzt aus Größe und Gewicht) und zeigt darunter die geschätzte Statur (schlank,
  durchschnittlich, athletisch, kräftig). Im Formular ändert sie sich beim Tippen. Hover oder Tippen auf ein Maß zeigt, wo
  gemessen wird; durchgezogene Linie = erfasst, gestrichelt = fehlt. Die Messanleitung steht im Formular.
  Berechnung: `web/lib/body-shape.ts`.
- **Größen** pro Kleidungsart und Abweichungen je Marke.
- Darunter der freie Text aus `profile.md` mit Stil, Budget, Anlässen und Claudes Notizen.

Alles ist unter **Bearbeiten** änderbar und landet im Frontmatter von `profile.md`.

## Technisches

- Server Actions in `web/app/actions.ts` schreiben über `scripts/lib/data.mjs`; nach jeder Änderung folgt `commitAndPush`
  (nur mit `GIT_AUTOSYNC=1`).
- Vorschaubilder erzeugt der Server beim ersten Abruf und legt sie in `CACHE_DIR/thumbs` ab, nicht im Daten-Repo: `?thumb=s`
  (160 px) für Miniaturen in Statistik und Papierkorb, `?thumb=m` (640 px) für Karten in Schrank, Outfits, Outfit-Builder,
  Wunschliste und Empfehlungen. Detailseite, Swipe-Karte und Foto-Editor zeigen das ganze Foto.
- Fotos liegen außerhalb von `public/` und werden über `/photos/<id>/<datei>` bzw. `/wish-photos/<id>/<datei>` ausgeliefert.
  Die Seiten hängen eine Version aus Änderungszeit und Größe an (`?v=…`, `photoUrls` aus `web/lib/photo-version.ts`). Damit
  behält der Browser jedes Foto bis zu ein Jahr, und ein geändertes oder umsortiertes Foto bekommt sofort eine neue Adresse.
  Ohne passende Version (Formulare) fragt er per `ETag` nach und lädt nur Geändertes. Neue Stellen: immer `photoUrls` nutzen.
- Ladeansichten: Beim Seitenwechsel erscheint sofort ein Platzhalter (`web/app/loading.tsx`, `components/page-skeleton.tsx`),
  bis der Server den Inhalt schickt. Eine Datei reicht für alle Seiten, weil `PageTransition` den Inhalt je Pfad neu aufbaut;
  Filter und Sortierung zeigen keinen Platzhalter. Titel, Buttons, Suche und Sortierung sind schon echt (Seite und Platzhalter
  teilen sich `components/page-heads.tsx` und `lib/list-sorts.ts`), nur Daten sind graue Flächen mit gleichen Maßen. Wer den
  Kopf einer Seite ändert, tut das dort, sonst springt der Inhalt beim Eintreffen. Auf der Detailseite steht im Platzhalter schon das Foto der angetippten
  Karte. Ansehen kann man alle unter `/demo/ladeansichten` (nirgends verlinkt).
- Eben besuchte Seiten behält der Browser 30 Sekunden (`staleTimes` in `web/next.config.ts`), Zurückwechseln geht dann ohne
  Warten. Speichern leert diesen Cache; Änderungen von einem anderen Gerät erscheinen dadurch bis zu 30 Sekunden später.
- `DATA_DIR` zeigt die Website auf einen anderen Datenordner, z. B. für Tests mit Kopien der Daten.
- Footer: Version der geladenen Seite und **Nach Updates suchen** (sucht sofort nach neuem Code und baut ihn mit
  `CODE_AUTOUPDATE=1` im Hintergrund, siehe [home-pc.md](home-pc.md#git-abgleich-scriptslibgit-syncmjs)).
- Next.js 16 weicht in einigen APIs von älteren Versionen ab; vor Änderungen `web/AGENTS.md` lesen.
- Animationen: Seitenwechsel, die Karte, die beim Öffnen zum großen Foto der Detailseite wird, der Strich über dem
  aktiven Tab am Handy und das Überblenden der Liste bei neuer Suche, Ansicht, Filtern oder Sortierung (Kleiderschrank
  und Outfits; Teile-Karten, die sichtbar bleiben, gleiten als Ganzes an ihren neuen Platz) laufen über React
  `<ViewTransition>` (`web/components/page-transition.tsx`, `item-card.tsx`, `nav.tsx`, `app/page.tsx`,
  `app/outfits/page.tsx`). Die Abläufe stehen als CSS-Klassen (`.page`, `.swap`, `.morph`, `.indicator`) im Abschnitt
  „Animationen“ von `web/app/globals.css`, ebenso `card-lift` (Karten heben sich beim Überfahren), `animate-rise`
  (Update-Hinweis), `animate-pop` (Suchvorschläge), aufklappende `<details>` und das Popup (`<dialog>`). Der
  Hintergrund des aktiven Punkts in der oberen Leiste und im Ansichts-Umschalter gleitet als normales Element hinter dem
  Text (`web/components/sliding-pill.ts`); als `<ViewTransition>` läge er während der Animation über der Schrift. Ohne
  Browser-Unterstützung fehlt nur die Animation, und Listen außerhalb des sichtbaren Bereichs animieren nicht. Bei
  „Bewegung reduzieren“ im Betriebssystem ist alles aus. Gemeinsame `name`s müssen auf einer Seite eindeutig sein, sonst bricht der Übergang ab.

## Als App installieren

Die Seite hat ein Web-App-Manifest (`web/app/manifest.ts`, Icons in `web/public/` und `web/app/apple-icon.png`). Vom
Startbildschirm geöffnet läuft sie dann ohne Browserleiste, mit eigenem Icon und eigenem Eintrag im App-Wechsler.

- **iPhone (Safari):** Teilen → „Zum Home-Bildschirm“. Funktioniert auch über `http://` im WLAN.
- **Android (Chrome):** Menü → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ → „Installieren“. Chrome
  öffnet die Seite nur über **HTTPS** (oder `localhost`) als App; über `http://192.168.…` entsteht nur ein Lesezeichen,
  das im normalen Tab aufgeht. Abhilfe ohne Zertifikat: auf dem Handy `chrome://flags/#unsafely-treat-insecure-origin-as-secure`
  öffnen, die Adresse (z. B. `http://192.168.178.151:3000`) eintragen, aktivieren, Chrome neu starten, die alte
  Verknüpfung löschen und neu installieren. Dauerhaft sauberer ist HTTPS, z. B. über einen Reverse-Proxy oder `tailscale serve`.

## Screenshots

Die Bilder in `docs/screenshots/` nimmt `npm run screenshots` auf (`scripts/screenshots.mjs`): Es startet Chrome bzw. Edge
headless und steuert es über das DevTools-Protokoll, ohne Playwright. Vorher muss der Dev-Server laufen (`npm run dev`).
Desktop 1280 × 900 (Builder und Statistik 1000 hoch), Handy 390 × 844, dunkles Farbschema, ohne Animationen und ohne das
Next.js-Dev-Symbol. Gezeigt werden die eigenen Daten: das neueste Outfit im Builder, das neueste Teil, das in einem Outfit
vorkommt, und vom Profil nur „Typ & Farben“ (ohne Körpermaße). Im Kleiderschrank ist das Filter-Panel offen, im Formular
„Neues Teil“ ist ein Beispielname getippt, die Empfehlungen zeigen „Welche Farbe fehlt?“.

```bash
npm run screenshots -- --url http://localhost:3000 schrank builder
```

Ohne Namen entstehen alle Bilder; `--out <ordner>` schreibt woandershin, `CHROME=<pfad>` wählt den Browser.
