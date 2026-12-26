/**
 * Platzhalter für Teile und Wünsche ohne Foto: je Unterkategorie (sonst je Kategorie) eine Zeichnung im Format 3:4.
 * Zeichenfläche 120 × 160. Die Ebenen liegen in dieser Reihenfolge übereinander; alles außer trim nimmt die Farbe des Teils an.
 */
export type Art = {
  /** Henkel, Bügel, Ketten, Fransen: dicke Linie */
  straps: string;
  /** Rückseite, die hinter dem Teil hervorschaut: abgedunkelt */
  behind: string;
  body: string;
  /** Innenseite von Kragen und Bund, Sohlen: stark abgedunkelt */
  deep: string;
  /** Bündchen, Taschen, Revers: leicht abgedunkelt */
  shade: string;
  /** Sohlen, Knöpfe, Schnallen: immer hell */
  trim: string;
  /** Nähte */
  lines: string;
};

type Point = [x: number, y: number, r: number];

// Punkte als "x y r, x y r": r ist, wie weit die Ecke abgerundet wird (Standard 4)
const parse = (points: string): Point[] =>
  points.split(",").map((p) => {
    const [x, y, r = 4] = p.trim().split(/\s+/).map(Number);
    return [x, y, r];
  });
const flip = (points: Point[]): Point[] => points.map(([x, y, r]) => [120 - x, y, r]);

function draw(points: Point[], closed: boolean): string {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  const toward = ([x, y, r]: Point, [tx, ty]: Point) => {
    const length = Math.hypot(tx - x, ty - y) || 1;
    const part = Math.min(r, length / 2) / length;
    return `${+(x + (tx - x) * part).toFixed(1)} ${+(y + (ty - y) * part).toFixed(1)}`;
  };
  const path = points.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return `${i ? "L" : "M"}${p[0]} ${p[1]}`;
    return `${i ? "L" : "M"}${toward(p, at(i - 1))}Q${p[0]} ${p[1]} ${toward(p, at(i + 1))}`;
  });
  return path.join("") + (closed ? "Z" : "");
}

// Gleiche Umlaufrichtung für alle Flächen, sonst stanzen sich überlappende gegenseitig aus
const area = (points: Point[]) => {
  const turn = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  return draw(turn < 0 ? [...points].reverse() : points, true);
};

const blob = (points: string) => area(parse(points));
const line = (points: string) => draw(parse(points), false);
/** Fläche bzw. Linie links, dazu gespiegelt rechts */
const blobs = (points: string) => blob(points) + area(flip(parse(points)));
const pair = (points: string) => line(points) + draw(flip(parse(points)), false);
/** Symmetrische Fläche: linke Hälfte von der Mitte oben bis zur Mitte unten */
const sym = (points: string) => {
  const left = parse(points);
  return area([...left, ...flip(left.slice(1, -1)).reverse()]);
};
const dot = (x: number, y: number, r = 1.7) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const dots = (x: number, ...ys: number[]) => ys.map((y) => dot(x, y)).join("");
const art = (parts: Partial<Art>): Art => ({ straps: "", behind: "", body: "", deep: "", shade: "", trim: "", lines: "", ...parts });

// Oberteile und Jacken
const SHORT_SLEEVES = "27 40 14, 7 70 6, 24 83 6, 35 70 3, 34 127 8, 60 129";
const LONG_SLEEVES = "27 40 14, 16 62 24, 6 115 6, 22 121 6, 35 76 4, 34 127 8, 60 129";
const TEE = sym(`60 34, 46 32 4, ${SHORT_SLEEVES}`);
const LONG = sym(`60 34, 46 32 4, ${LONG_SLEEVES}`);
const HIGH_NECK = sym(`60 20, 48 19 5, 46 33 6, ${LONG_SLEEVES}`);
const HOOD = sym("60 11, 41 13 18, 36 38 14, 46 53 8, 60 57");
const HOOD_INSIDE = sym("60 19, 48 21 11, 45 38 12, 60 50 8");
const NECK = sym("60 35, 47 33 3, 50 47 9, 60 50 8");
const NECK_RIB = pair("43 34, 47 51 12, 60 55");
const SLEEVES = pair("29 41, 37 58 16, 35 75");
const CUFFS = blobs("8 106 2, 25.5 109 2, 22 121 6, 6 115 6");
const HEM = sym("60 118, 34 117 1, 34 127 8, 60 129");
const COLLAR = blobs("47 31 4, 41 42 4, 51 57 4, 60 45 2");
const COLLAR_INSIDE = sym("60 34, 48 32 3, 60 46 2");
const STAND = sym("60 20, 48 19 5, 46 35 7, 60 40");
const STAND_INSIDE = sym("60 20, 50 20 3, 60 31 3");
const SLANTED = pair("41 98, 46 113");

// Hosen
const WAIST = sym("60 23, 38 22 4, 37 33 1, 60 34");
const WAIST_INSIDE = sym("60 21, 41 22 2, 60 27 10");
const LEGS = sym("60 22, 38 21 5, 33 52 30, 25 137 6, 52 141 6, 60 68 5");
const FLY = line("60 34, 60 64") + line("67 34, 67 50 9, 60 56");
const POCKETS = pair("46 34, 45 45 9, 35 47");
const SHORTS = sym("60 42, 36 41 5, 21 107 7, 53 114 7, 60 84 5");
const SHORTS_WAIST = sym("60 43, 36 41 5, 33.5 53 1, 60 54");
const SHORTS_INSIDE = sym("60 41, 39 42 2, 60 47 10");

/** Schuh mit dunkler Sohle: Die Sohle liegt auch in der Farbe des Teils darunter */
const shoe = (sole: string, parts: Partial<Art>) => art({ ...parts, body: (parts.body ?? "") + sole, deep: sole });

const ART: Record<string, Art> = {
  // Oberteile
  "t-shirt": art({ body: TEE, deep: NECK, lines: NECK_RIB + pair("29 41, 37 56 14, 35 70") + pair("10 66, 27 78") }),
  longsleeve: art({ body: LONG, deep: NECK, lines: NECK_RIB + SLEEVES + pair("8 108, 25 112") }),
  tanktop: art({
    body: sym("60 42 13, 49 28 3, 41 28 3, 42 54 14, 31 72 7, 32 127 8, 60 129"),
    deep: sym("60 38, 49 29 2, 48 52 11, 60 60 10"),
    lines: pair("45 29, 45 55 13, 60 64") + line("33 121, 60 123 20, 87 121"),
  }),
  polo: art({ body: TEE, deep: COLLAR_INSIDE, shade: COLLAR + blob("55 50 2, 65 50 2, 65 78 3, 55 78 3") + blobs("11 64 2, 28 76 2, 24 83 6, 7 70 6"), trim: dots(60, 60, 70), lines: pair("29 41, 37 56 14, 35 70") }),
  hemd: art({ body: LONG, deep: COLLAR_INSIDE, shade: COLLAR + CUFFS + blob("67 72 2, 80 72 2, 80 86 4, 73.5 90 3, 67 86 4"), trim: dots(60, 62, 77, 92, 107, 121), lines: SLEEVES + line("55 54, 55 129") }),
  strickpullover: art({
    body: LONG,
    deep: NECK,
    shade: CUFFS + HEM,
    lines: NECK_RIB + SLEEVES + [46, 60, 74].map((x) => line(`${x} 64, ${x - 5} 71, ${x + 5} 82, ${x - 5} 93, ${x + 5} 104, ${x} 111`) + line(`${x} 64, ${x + 5} 71, ${x - 5} 82, ${x + 5} 93, ${x - 5} 104, ${x} 111`)).join(""),
  }),
  rollkragenpullover: art({ body: HIGH_NECK, shade: STAND + CUFFS + HEM, lines: SLEEVES + line("48 28, 60 32 12, 72 28") }),
  cardigan: art({
    body: LONG,
    deep: sym("60 35, 48 33 3, 60 77 3"),
    shade: CUFFS + HEM + blobs("38 92 2, 52 92 2, 52 110 5, 38 110 5"),
    trim: dots(63, 84, 96, 108, 122),
    lines: SLEEVES + pair("44 34, 57 80 10, 57 129") + line("60 80, 60 129"),
  }),
  sweatshirt: art({ body: LONG, deep: NECK, shade: CUFFS + HEM + blob("54 55 2, 66 55 2, 60 65 3"), lines: NECK_RIB + SLEEVES }),
  hoodie: art({ body: LONG + HOOD, deep: HOOD_INSIDE, shade: CUFFS + HEM + sym("60 90, 47 90 5, 38 107 4, 39 115 3, 60 115"), lines: SLEEVES + pair("54 55, 52 66 6, 54 77") + pair("36 40, 45 54 9, 60 58") }),
  "quarter-zip": art({ body: HIGH_NECK, deep: STAND_INSIDE, shade: STAND + CUFFS + HEM, trim: blob("58 70 1, 62 70 1, 62 78 2, 58 78 2"), lines: SLEEVES + line("60 31, 60 72") }),
  // Hosen
  anzughose: art({ body: LEGS, deep: WAIST_INSIDE, shade: WAIST, lines: FLY + pair("45 34, 38 47") + pair("48 36, 44 80 20, 39 138") }),
  jeans: art({ body: LEGS, deep: WAIST_INSIDE, shade: WAIST + blobs("26 127 2, 53.5 130 2, 52 141 6, 25 137 6"), trim: dot(60, 29, 2), lines: FLY + POCKETS + pair("34 60, 29 126") + pair("45 23, 45 33") }),
  chino: art({ body: LEGS, deep: WAIST_INSIDE, shade: WAIST, trim: dot(60, 29, 2), lines: FLY + pair("47 34, 37 50") + pair("26 131, 53 135") }),
  cordhose: art({ body: LEGS, deep: WAIST_INSIDE, shade: WAIST, lines: FLY + POCKETS + pair("39 52, 31 137") + pair("44 50, 37 138") + pair("49 42, 42 139") + pair("54 42, 48 140") }),
  cargohose: art({ body: LEGS, deep: WAIST_INSIDE, shade: WAIST + blobs("30 78 3, 49 80 3, 47 103 5, 27 101 5"), lines: FLY + POCKETS + pair("30 85, 39 90 6, 48 87") }),
  jogginghose: art({
    body: sym("60 22, 38 21 6, 31 56 30, 30 126 6, 33 130 3, 34 141 5, 50 142 5, 53 131 3, 60 70 6"),
    deep: WAIST_INSIDE,
    shade: WAIST + blobs("33 129 2, 52 131 2, 50 142 5, 34 141 5"),
    lines: POCKETS + pair("57 34, 54 44 5, 56 55"),
  }),
  shorts: art({ body: SHORTS, deep: SHORTS_INSIDE, shade: SHORTS_WAIST, lines: line("60 54, 60 82") + pair("45 54, 43 65 9, 31 67") + pair("23 100, 54 107") }),
  // Jacken
  blouson: art({ body: HIGH_NECK, deep: STAND_INSIDE, shade: STAND + CUFFS + HEM, lines: SLEEVES + SLANTED + line("60 31, 60 129") }),
  overshirt: art({ body: LONG, deep: COLLAR_INSIDE, shade: COLLAR + CUFFS + blobs("39 68 3, 53 68 3, 53 87 5, 39 87 5"), trim: dots(60, 62, 78, 94, 110), lines: SLEEVES + line("55 54, 55 129") + pair("39 75, 53 75") }),
  fleecejacke: art({
    body: HIGH_NECK,
    deep: STAND_INSIDE,
    shade: STAND + CUFFS + blob("66 64 3, 80 64 3, 80 82 4, 66 82 4"),
    lines: SLEEVES + SLANTED + line("60 31, 60 129") + line("66 69, 80 69") + pair("36 58, 48 60 10, 60 56"),
  }),
  jeansjacke: art({
    body: LONG,
    deep: COLLAR_INSIDE,
    shade: COLLAR + CUFFS + HEM + blobs("40 68 2, 54 68 2, 54 75 3, 47 80 3, 40 75 3"),
    trim: dots(60, 56, 70, 84, 98, 111) + dots(47, 74) + dots(73, 74),
    lines: SLEEVES + pair("36 66, 56 66") + pair("42 80, 47 117") + pair("53 80, 51 117") + line("56 56, 56 129"),
  }),
  lederjacke: art({
    body: LONG,
    deep: sym("60 34, 48 32 3, 60 64 3"),
    shade: blobs("47 31 4, 38 46 4, 42 62 5, 60 72 3") + CUFFS + HEM,
    lines: SLEEVES + line("60 70, 71 78 8, 71 129") + pair("40 98, 51 93") + pair("38 47, 48 49") + line("74 64, 82 60"),
  }),
  bomberjacke: art({
    body: LONG,
    deep: sym("60 35, 48 33 3, 60 46 9"),
    shade: blobs("46 32 4, 42 37 3, 58 54 7, 60 48 3") + CUFFS + HEM + blob("15 68 2, 27 71 2, 25 83 3, 12 80 3"),
    lines: SLEEVES + SLANTED + line("60 50, 60 129") + [42, 48, 54, 66, 72, 78].map((x) => line(`${x} 119, ${x} 127`)).join(""),
  }),
  steppjacke: art({
    body: sym("60 20, 47 18 6, 45 34 6, 25 39 14, 11 58 11, 12 64 2, 6 79 9, 8 86 2, 3 99 9, 5 106 2, 3 115 6, 23 121 7, 35 79 4, 32 89 6, 34 98 2, 31 109 7, 33 117 2, 32 128 8, 60 129"),
    deep: STAND_INSIDE,
    shade: STAND,
    lines: SLEEVES + line("60 31, 60 129") + [60, 79, 98, 117].map((y) => pair(`35 ${y}, 47 ${y + 4} 12, 60 ${y}`)).join("") + pair("14 65, 24 71 9, 35 70") + pair("9 87, 18 93 8, 30 92") + pair("6 107, 14 112 7, 25 111"),
  }),
  parka: art({
    body: sym("60 28, 46 27 4, 28 34 14, 17 56 24, 8 107 6, 24 112 6, 35 70 4, 35 92 18, 30 143 7, 60 145") + sym("60 8, 41 10 18, 34 35 14, 45 49 8, 60 53"),
    deep: sym("60 18, 50 19 9, 47 33 10, 60 42 7"),
    shade: blobs("36 104 3, 53 104 3, 53 126 5, 35 126 5") + blobs("10 98 2, 27 101 2, 24 112 6, 8 107 6"),
    trim: sym("60 12, 45 14 13, 41 34 12, 60 48 9") + sym("60 18, 50 19 9, 47 33 10, 60 42 7"),
    lines: pair("30 36, 37 52 16, 35 69") + line("60 53, 60 145") + line("66 52, 66 145") + pair("35 88, 48 90 8, 60 88") + pair("36 111, 53 111"),
  }),
  regenjacke: art({
    body: sym("60 34, 46 32 4, 27 40 14, 16 62 24, 6 115 6, 22 121 6, 35 78 4, 31 133 7, 60 135") + HOOD,
    deep: HOOD_INSIDE,
    shade: blob("56 57 2, 66 56 2, 66 134 2, 56 134 2") + blobs("36 98 2, 51 94 2, 52 101 2, 37 106 2"),
    trim: dots(61, 66, 84, 102, 120),
    lines: SLEEVES + pair("8 107, 25 111") + pair("36 40, 45 54 9, 60 58"),
  }),
  softshelljacke: art({
    body: HIGH_NECK,
    deep: STAND_INSIDE,
    shade: STAND + blobs("46 34 5, 27 40 14, 16 62 24, 13 78 2, 32 84 2, 35 76 4, 40 58 14"),
    lines: SLANTED + line("60 31, 60 129") + line("71 66, 71 81") + pair("8 108, 25 112"),
  }),
  trainingsjacke: art({ body: HIGH_NECK, deep: STAND_INSIDE, shade: STAND + CUFFS + HEM, trim: blobs("33 38 1, 37 36 1, 24 60 20, 17 106 1, 14 105 1, 20 59 20") + blobs("26 41 2, 30 39 1, 17 62 20, 11 104 1, 9 103 1, 15 61 20"), lines: SLANTED + line("60 31, 60 129") }),
  mantel: art({
    body: sym("60 17, 48 15 4, 31 22 13, 20 46 24, 12 98 5, 28 103 6, 36 64 4, 37 84 18, 28 149 6, 60 151"),
    deep: sym("60 18, 49 16 3, 60 74 2"),
    shade: blobs("48 14 4, 38 29 4, 43 39 2, 53 40 1") + blobs("54 42 1, 45 42 1, 34 45 3, 40 58 9, 60 80 2") + blobs("35 100 2, 51 102 2, 50 109 2, 34 107 2") + blobs("14 88 2, 31 92 2, 28 103 6, 12 98 5"),
    trim: dots(51, 88, 104) + dots(69, 88, 104),
    lines: pair("32 24, 38 44 16, 36 63") + line("60 78, 74 84 8, 75 151"),
  }),
  blazer: art({
    body: sym("60 34, 48 31 4, 28 38 13, 17 62 24, 8 115 5, 23 120 6, 35 76 4, 38 94 14, 32 127 7, 54 132 12, 60 108 2"),
    deep: sym("60 34, 49 32 3, 60 87 2"),
    shade: blobs("48 30 4, 39 44 4, 44 53 2, 53 54 1") + blobs("54 56 1, 45 56 1, 35 59 3, 41 71 9, 60 92 2") + blobs("36 104 2, 50 106 2, 49 112 2, 35 110 2"),
    trim: dots(62, 96, 106),
    lines: pair("30 40, 37 58 16, 35 75") + line("73 76, 82 74"),
  }),
  weste: art({
    body: sym("60 22, 48 21 5, 46 34 6, 33 39 6, 38 56 14, 29 74 9, 32 81 1, 28 93 7, 32 99 1, 28 111 7, 32 117 1, 31 128 7, 60 129"),
    deep: sym("60 22, 50 22 3, 60 33 3"),
    shade: sym("60 22, 48 21 5, 46 36 7, 60 41"),
    lines: line("60 33, 60 129") + [62, 81, 99, 117].map((y) => pair(`${y === 62 ? 37 : 32} ${y}, 46 ${y + 4} 12, 60 ${y}`)).join(""),
  }),
  // Schuhe
  sneaker: art({
    body: blob("14 62 6, 31 74 15, 47 54 6, 58 59 5, 79 82 18, 109 89 16, 110 108 6, 14 108 6, 18 84 8"),
    shade: blob("89 86 6, 109 89 16, 110 106 2, 82 106 8") + blob("14 62 6, 28 72 4, 28 86 7, 17 86 5"),
    trim: blob("10 102 4, 112 102 4, 112 116 8, 10 116 8"),
    lines: line("53 63, 45 70") + line("59 69, 51 76") + line("65 75, 57 82") + line("71 81, 63 88") + line("40 64, 54 92 14, 80 96") + line("30 102, 40 86 10, 54 88"),
  }),
  stiefel: shoe(blob("25 108 3, 111 108 3, 111 119 4, 58 119 3, 54 115 2, 50 121 3, 25 121 3"), {
    body: blob("29 32 6, 62 32 6, 62 72 12, 82 84 14, 108 91 16, 108 114 4, 28 114 4, 32 78 20"),
    shade: blob("29 32 6, 62 32 6, 62 43 3, 30 43 3") + blob("90 87 6, 108 91 16, 108 108 1, 84 108 9"),
    lines: line("62 52, 51 54") + line("62 62, 51 64") + line("63 72, 52 74") + line("70 78, 61 85") + line("50 43, 50 80 12, 66 94 10, 62 108"),
  }),
  schnuerschuh: shoe(blob("12 107 3, 112 107 3, 112 114 3, 48 114 3, 44 119 3, 12 119 3"), {
    body: blob("14 70 6, 32 80 16, 48 63 6, 78 84 20, 110 92 16, 110 111 4, 15 111 4, 18 88 8"),
    shade: blob("89 86 6, 110 92 16, 110 107 1, 84 107 9"),
    lines: line("45 68, 50 90 9, 72 92 6, 74 83") + line("56 70, 50 76") + line("63 75, 57 81") + line("70 79, 64 86") + line("30 80, 34 107"),
  }),
  "chelsea-boots": shoe(blob("26 107 3, 111 107 3, 111 114 3, 58 114 3, 54 119 3, 26 119 3"), {
    straps: line("35 38, 35 29 4, 43 29 4, 43 38"),
    body: blob("30 35 5, 64 37 5, 64 74 15, 84 86 16, 109 94 16, 109 112 4, 28 112 4, 33 78 20"),
    shade: blob("42 36 1, 57 37 1, 55 74 9, 45 74 9"),
    lines: line("50 73, 54 92 10, 48 107"),
  }),
  hausschuh: shoe(blob("8 104 5, 112 104 5, 112 116 7, 8 116 7"), {
    body: blob("44 108 3, 43 82 8, 62 68 18, 92 73 22, 111 98 14, 109 110 4"),
    trim: blob("10 96 5, 42 97 2, 42 105 2, 10 105 5") + blob("38 80 7, 53 73 7, 54 104 5, 40 104 5"),
    lines: line("66 104, 74 84 14, 98 88"),
  }),
  loafer: shoe(blob("12 107 3, 112 107 3, 112 114 3, 48 114 3, 44 119 3, 12 119 3"), {
    body: blob("14 74 6, 30 86 18, 50 80 8, 60 72 6, 82 85 20, 110 94 16, 110 111 4, 15 111 4, 18 90 8"),
    shade: blob("53 77 3, 66 75 3, 74 81 3, 66 107 2, 48 107 2"),
    lines: line("72 88, 84 88 6, 104 98") + line("60 86, 67 88"),
  }),
  sandale: shoe(blob("9 108 3, 111 108 3, 110 116 5, 10 116 5"), {
    body: blob("24 104 2, 31 72 10, 52 72 10, 60 104 2") + blob("64 104 2, 69 79 10, 91 82 12, 102 104 2"),
    trim: blob("8 95 6, 30 100 16, 66 101 20, 112 97 7, 111 110 4, 9 110 4") + dot(42, 86, 4) + dot(82, 90, 4),
    lines: line("31 80, 53 80") + line("70 86, 94 88"),
  }),
  // Übrige Kategorien
  kleid: art({
    body: sym("60 38 14, 50 22 3, 43 22 3, 43 42 13, 38 54 7, 43 70 9, 20 136 9, 60 143 20"),
    deep: sym("60 34, 50 23 2, 49 41 9, 60 47 9"),
    shade: sym("60 66, 42 65 2, 42.5 72 2, 60 74"),
    lines: pair("51 76, 47 105 20, 38 137") + line("60 76, 60 141"),
  }),
  rock: art({ body: sym("60 38, 42 37 5, 19 116 9, 60 125 24"), deep: sym("60 37, 45 38 2, 60 42 8"), shade: sym("60 39, 42 37 5, 39.5 48 1, 60 50"), lines: pair("51 50, 46 86 20, 38 119") + line("60 50, 60 123") }),
  jumpsuit: art({
    body: sym("60 21, 49 18 4, 37 23 7, 41 44 14, 37 56 7, 43 72 9, 28 142 6, 55 145 6, 60 96 4"),
    deep: sym("60 21, 50 19 3, 60 48 3"),
    shade: sym("60 69, 42 68 2, 42 76 2, 60 77") + blobs("49 18 4, 43 24 3, 58 54 5, 60 47 2"),
    lines: line("60 54, 60 94") + pair("47 78, 43 90 8, 38 92") + pair("50 90, 42 143"),
  }),
  sport: art({
    body: sym("60 42 13, 50 28 3, 41 28 3, 43 54 16, 31 70 7, 33 127 8, 60 129"),
    deep: sym("60 38, 50 29 2, 49 47 10, 60 53 9"),
    shade: blobs("31 70 7, 40 64 5, 44 96 24, 41 128 2, 33 127 8"),
    trim: blob("66 70 2, 74 70 2, 70 78 2, 75 78 2, 65 91 1, 68 81 1, 63 81 2"),
    lines: pair("45 29, 45 51 13, 60 57"),
  }),
  unterwaesche: art({ body: sym("60 52, 27 51 5, 20 101 7, 53 108 7, 60 92 5"), deep: sym("60 51, 30 52 2, 60 57 12"), shade: sym("60 53, 27 51 5, 25 63 1, 60 65"), lines: pair("50 65, 49 82 12, 60 91") + pair("21 96, 54 102") }),
  socken: art({
    behind: blob("56 26 5, 80 26 5, 80 78 14, 104 98 13, 98 116 12, 80 114 14, 56 92 14"),
    body: blob("36 32 5, 62 32 5, 62 84 14, 90 106 14, 85 128 14, 64 126 16, 36 100 16"),
    shade: blob("36 32 5, 62 32 5, 62 46 2, 36 46 2") + blob("36 86 2, 52 98 12, 48 113 2, 36 100 16") + blob("80 98 3, 90 106 14, 85 128 14, 71 127 3, 72 112 10"),
    lines: [43, 49, 55].map((x) => line(`${x} 35, ${x} 44`)).join(""),
  }),
  badehose: art({ body: SHORTS, deep: SHORTS_INSIDE, shade: SHORTS_WAIST + blobs("33 54 1, 39 54 1, 34 109 2, 21 107 7"), trim: blobs("58 53 1, 55 54 1, 52 68 5, 55 74 1, 57 72 1, 56 67 5"), lines: line("60 54, 60 82") }),
  // Accessoires
  cap: art({
    body: blob("19 91 5, 19 48 34, 86 44 38, 90 90 4, 56 86 20") + blob("44 85 8, 90 84 8, 116 98 8, 110 107 7, 76 96 20"),
    shade: blob("44 87 8, 90 84 8, 116 98 8, 110 107 7, 76 96 20"),
    trim: dot(56, 51, 3),
    lines: line("56 54, 44 66 14, 43 87") + line("58 54, 75 64 14, 77 85"),
  }),
  muetze: art({
    body: sym("60 32, 29 34 30, 26 96 4, 60 98") + sym("60 88, 23 87 6, 23 114 8, 60 117"),
    shade: sym("60 88, 23 87 6, 23 114 8, 60 117"),
    lines: pair("37 86, 38 58 20, 52 37") + pair("48 86, 49 58 20, 57 36") + line("60 35, 60 86") + [30, 38, 46, 54, 66, 74, 82, 90].map((x) => line(`${x} 93, ${x} 110`)).join(""),
  }),
  schal: art({
    straps: [41, 47, 53, 59].map((x) => line(`${x} 128, ${x - 1} 136`)).join("") + [68, 74, 80].map((x) => line(`${x} 110, ${x + 1} 118`)).join(""),
    behind: sym("60 24, 38 25 16, 33 48 10, 60 52") + blob("58 58 4, 76 56 4, 84 111 3, 64 113 3"),
    body: sym("60 41 14, 35 32 6, 28 48 12, 46 65 14, 60 68") + blob("43 54 6, 66 56 8, 62 129 3, 38 129 3"),
    shade: blob("47 47 8, 71 46 8, 70 70 9, 47 70 9"),
    lines: line("40 116, 62 116") + line("40 110, 62 110") + line("31 46, 40 55 8, 47 57") + line("89 46, 80 55 8, 71 57"),
  }),
  guertel: art({
    behind: "M9 70A51 20 0 0 1 111 70V84A51 20 0 0 0 9 84Z",
    body: "M9 70A51 20 0 0 0 111 70V88A51 20 0 0 1 9 88Z",
    shade: blob("82 89 2, 89 87 2, 89 103 2, 82 105 2"),
    trim: blob("42 83 6, 76 83 6, 76 115 6, 42 115 6") + blob("48 89 3, 70 89 3, 70 109 3, 48 109 3") + blob("47 97 1.5, 73 97 1.5, 73 101 1.5, 47 101 1.5"),
    lines: dot(34, 96, 1) + dot(26, 93, 1) + dot(18, 88, 1),
  }),
  uhr: art({
    body: blob("50 18 5, 70 18 5, 75 56 10, 75 104 10, 70 142 5, 50 142 5, 45 104 10, 45 56 10"),
    trim: dot(60, 80, 28) + blob("86 76 2, 92 76 2, 92 84 2, 86 84 2"),
    lines: dot(60, 80, 22) + line("60 66, 60 80 0, 69 86") + dot(60, 126, 1) + dot(60, 133, 1),
  }),
  tasche: art({ straps: line("44 70, 44 34 16, 76 34 16, 76 70"), body: sym("60 62, 29 61 7, 21 129 12, 60 133 20"), shade: sym("60 110, 23.5 108 2, 21 129 12, 60 133 20"), trim: dot(44, 72, 2.2) + dot(76, 72, 2.2), lines: line("28 70, 60 72 20, 92 70") }),
  rucksack: art({
    straps: line("51 38, 51 26 6, 69 26 6, 69 38"),
    body: sym("60 33, 34 34 24, 28 76 16, 27 131 11, 60 134") + blobs("32 90 5, 19 92 7, 19 123 8, 32 125 4"),
    shade: sym("60 90, 39 90 6, 38 123 8, 60 124") + blobs("28 90 1, 19 92 7, 19 123 8, 27 125 1"),
    trim: blob("58 99 1, 62 99 1, 62 107 2, 58 107 2"),
    lines: line("35 70, 36 50 14, 60 48 10, 84 50 14, 85 70") + line("44 99, 76 99"),
  }),
  handschuhe: art({
    body: blob("40 104 6, 39 46 6, 51 46 6, 52 80 1, 51 34 6, 63 34 6, 64 80 1, 64 39 6, 76 39 6, 76 82 1, 77 52 5, 87 52 5, 86 104 8") + blob("44 104 8, 17 74 7, 27 63 7, 46 82 6") + blob("42 100 3, 84 100 3, 86 131 6, 40 131 6"),
    shade: blob("41 109 3, 85 109 3, 86 131 6, 40 131 6"),
    lines: line("51.5 60, 52 80") + line("64 54, 64 80") + line("76 62, 76 82") + [48, 55.5, 63, 70.5, 78].map((x) => line(`${x} 114, ${x} 126`)).join(""),
  }),
  sonnenbrille: art({
    straps: line("53 74, 60 69 6, 67 74") + line("17 72, 12 64 4, 20 54") + line("103 72, 108 64 4, 100 54"),
    body: blobs("14 66 7, 55 67 8, 53 99 16, 19 98 16"),
    deep: blobs("19 71 5, 50 72 6, 48 94 13, 23 93 13"),
    lines: line("27 78, 32 87") + line("75 78, 80 87"),
  }),
  schmuck: art({ straps: line("28 34, 32 72 26, 60 86 6, 88 72 26, 92 34"), body: sym("60 86, 50 99 8, 48 118 11, 60 120"), trim: dot(60, 87, 4), lines: line("55 110, 54 104 4, 58 98") }),
  krawatte: art({ body: sym("60 24, 49 24 5, 53 43 4, 45 112 6, 60 137 5"), shade: sym("60 24, 49 24 5, 53 43 4, 60 44"), lines: line("51.5 60, 67 70") + line("50 74, 69 86") + line("48 88, 71 102") + line("46 102, 72 118") }),
};

const SAME_ART: Record<string, string> = {
  oberteil: "t-shirt",
  hose: "chino",
  jacke: "blouson",
  schuhe: "sneaker",
  accessoire: "tasche",
  // Unterkategorien, die eine andere Zeichnung mitbenutzen
  sportshirt: "t-shirt",
  sporthose: "shorts",
  sportschuh: "sneaker",
  boxershorts: "unterwaesche",
  unterhemd: "tanktop",
};

export const placeholderKeys = Object.keys(ART);

const find = (key = "") => ART[key] ?? ART[SAME_ART[key]];

/** Zeichnung zu einem Teil: erst nach Unterkategorie, sonst nach Kategorie */
export const placeholderArt = (category?: string, subcategory?: string): Art => find(subcategory) ?? find(category) ?? ART["t-shirt"];
