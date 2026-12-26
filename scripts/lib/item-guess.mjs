// Errät Felder eines Kleidungsstücks aus Name, Shop-Kategorie, Unterkategorie und Material.
// Genutzt vom Shop-Import (Lesezeichen), live im Formular beim Erfassen und vom Outfit-Builder als Fallback
// für Teile ohne Formalität oder Saison. Rein und ohne Node-Abhängigkeiten, läuft auch im Browser.
import { colorsInText, translit } from './colors.mjs';
import { SUBCATEGORIES } from './schema.mjs';

// ---------- Kategorie, Muster, Schnitt, Material aus Text ----------

// Eindeutige Produktwörter. Sie zählen auch am Ende zusammengesetzter Wörter ("Leinenhemd", "Winterjacke") und im Plural,
// kurze mit "=" nur als ganzes Wort ("cap" nicht in "Escape"). Bei Überschneidungen gewinnt das längste ("Hemdjacke").
const PRODUCT_WORDS = {
  sport: ['trainingsjacke', 'trainingsanzug', 'badehose', 'badeshorts', 'schwimmshorts', '=swim shorts', 'sporthose', 'sportshirt', 'funktionsshirt', 'laufshirt', 'trainingsshirt', 'sportschuh', 'laufschuh', 'fussballschuh', 'running shoe'],
  unterwaesche: ['unterhose', 'boxershort', 'boxer short', 'boxer brief', 'socke', '=sock', '=strumpf', '=struempfe', 'unterwaesche', 'unterhemd'],
  accessoire: ['handschuh', '=glove', 'guertel', '=belt', 'muetze', 'beanie', 'schal', 'scarf', '=cap', '=hat', '=hut', 'tasche', '=bag', 'rucksack', 'backpack', 'krawatte', 'sonnenbrille', 'sunglasse', '=kette', 'halskette', 'armband', '=uhr', 'armbanduhr', '=watch', 'halstuch'],
  schuhe: ['schuh', '=shoe', 'sneaker', 'stiefel', 'stiefelette', 'boot', 'loafer', 'sandale', '=sandal', 'slipper', 'mokassin', 'schnuerer', 'pantolette', 'espadrille'],
  kleid: ['kleid', '=dress', '=rock', 'minirock', 'jeansrock', '=skirt', 'jumpsuit'],
  jacke: ['jacke', '=jacka', 'jacket', 'mantel', 'maentel', 'coat', 'blazer', 'sakko', 'parka', 'overshirt', 'hemdjacke', 'weste', '=vest', '=gilet', 'blouson', 'anorak', 'windbreaker'],
  hose: ['hose', 'jeans', 'chino', 'shorts', '=short', 'jogger', 'trouser', 'pants', 'bermuda', 'leggings'],
  oberteil: ['hemd', 'shirt', 'dress shirt', 'pullover', 'pulli', 'hoodie', '=hoody', 'sweater', 'jumper', 'polo', '=top', 'tanktop', 'cardigan', 'strickjacke', 'longsleeve', '=tee', 'troyer', 'bluse', '=blouse', '=henley'],
};
const PRODUCTS = Object.entries(PRODUCT_WORDS)
  .flatMap(([category, words]) => words.map((w) => ({ category, word: w.replace('=', ''), whole: w.startsWith('=') })))
  .sort((a, b) => b.word.length - a.word.length)
  .map(({ category, word, whole }) => ({ category, re: new RegExp(`${whole ? '(?<![a-z])' : ''}${word}(?:s|n|e|en|er)?(?![a-z])`, 'g') }));

// Dahinter stehen nur noch Einzelheiten ("Hemd mit Brusttasche", "Hose mit Gürtel")
const PARTS = /\s(?:-|–|—|\||mit|with|aus|in|im|fuer|for)\s|[,;:()|]/;

/**
 * Das Produktwort im Text: { category, words }. Maßgeblich ist der erste Textteil mit einem Treffer; stehen Produktwörter direkt
 * hintereinander, zählt das letzte ("Jeans Jacke", "Sneaker Socken"), sonst das erste.
 */
function findProduct(text) {
  for (const part of text.split(PARTS)) {
    let rest = part;
    const hits = [];
    for (const { category, re } of PRODUCTS) {
      rest = rest.replace(re, (m, at) => {
        hits.push({ category, start: at, end: at + m.length });
        return ' '.repeat(m.length);
      });
    }
    if (!hits.length) continue;
    hits.sort((a, b) => a.start - b.start);
    let last = 0;
    while (hits[last + 1] && /^[\s-]*$/.test(part.slice(hits[last].end, hits[last + 1].start))) last++;
    const from = part.lastIndexOf(' ', hits[0].start) + 1;
    return { category: hits[last].category, words: part.slice(from, hits[last].end) };
  }
  return undefined;
}

// Schwächere Hinweise (Modellnamen, Stoffe, Wortteile), wenn kein Produktwort dasteht; am Wortanfang.
// Reihenfolge ist wichtig: die erste Übereinstimmung gewinnt
const CATEGORY_KEYWORDS = [
  ['schuhe', ['campus', 'samba', 'gazelle', 'handball spezial', 'runfalcon', 'stan smith', 'air force', 'air max', 'chuck', 'old skool', 'chelsea', 'schnuer', 'moc lace']],
  ['jacke', ['bomber', 'softshell', 'fleece', 'harrington']],
  ['hose', ['cargo', 'jogging']],
  ['oberteil', ['strick', 'knit', 'sweat', 'rollkragen', 'turtleneck', 'half zip', 'half-zip', 'quarter zip', 'quarter-zip', 'zip', 'crewneck', 'kapuze']],
];

// Spezifische Unterkategorien (Werte aus SUBCATEGORIES in schema.mjs), die erste Übereinstimmung in der Kategorie gewinnt
const SUBCATEGORY_KEYWORDS = [
  ['trainingsjacke', ['trainingsjacke']], ['badehose', ['badehose', 'badeshorts', 'schwimmshorts', 'swim shorts']], ['sporthose', ['sporthose']],
  ['sportshirt', ['sportshirt', 'funktionsshirt', 'laufshirt', 'trainingsshirt']],
  ['sportschuh', ['sportschuh', 'laufschuh', 'fussballschuh', 'running shoe']],
  ['quarter-zip', ['quarter zip', 'quarter-zip', 'half zip', 'half-zip', 'troyer']],
  ['anzughose', ['anzughose', 'suit pants', 'suit trousers', 'elegante hose', 'stoffhose', 'bundfalte', 'pleated']],
  ['chino', ['chino']], ['jeans', ['jeans']], ['cordhose', ['cordhose']], ['cargohose', ['cargo']],
  ['jogginghose', ['jogger', 'jogginghose', 'sweatpants']], ['shorts', ['shorts', 'bermuda']],
  ['weste', ['weste', 'vest', 'gilet']],
  ['overshirt', ['overshirt', 'hemdjacke']], ['fleecejacke', ['fleece']], ['jeansjacke', ['jeansjacke', 'jeans jacke', 'denim jacket']],
  ['lederjacke', ['lederjacke', 'leather jacket']], ['bomberjacke', ['bomber']], ['steppjacke', ['stepp', 'daunen', 'puffer']],
  ['parka', ['parka']], ['regenjacke', ['regenjacke', 'rain jacket', 'raincoat']], ['softshelljacke', ['softshell']], ['mantel', ['mantel', 'maentel', 'coat']],
  ['blazer', ['blazer', 'sakko']], ['blouson', ['blouson', 'harrington', 'zip-up', 'leichte jacke']],
  ['hoodie', ['hoodie', 'hoody', 'kapuze', 'hooded']], ['cardigan', ['cardigan', 'strickjacke']],
  ['rollkragenpullover', ['rollkragen', 'turtleneck']], ['polo', ['polo']],
  ['strickpullover', ['sweater', 'jumper']], ['sweatshirt', ['sweat', 'crewneck']],
  ['strickpullover', ['strick', 'knit', 'pullover', 'pulli']],
  ['tanktop', ['tanktop', 'tank top']], ['longsleeve', ['longsleeve', 'langarmshirt']],
  ['t-shirt', ['t-shirt', 't shirt', 'tshirt', 'tee', 'ringer']],
  ['hemd', ['hemd', 'oxford shirt', 'dress shirt', 'denim shirt', 'linen shirt', 'flannel shirt']],
  ['hausschuh', ['hausschuh']],
  ['sneaker', ['sneaker', 'turnschuh', 'campus', 'samba', 'gazelle', 'spezial', 'runfalcon', 'stan smith', 'air force', 'air max', 'chuck', 'old skool']],
  ['chelsea-boots', ['chelsea']], ['stiefel', ['stiefel', 'boot']], ['loafer', ['loafer']],
  ['schnuerschuh', ['schnuerer', 'schnuerschuh', 'derby', 'oxford']], ['sandale', ['sandal']],
  ['guertel', ['guertel', 'belt']], ['cap', ['cap']], ['muetze', ['muetze', 'beanie']], ['schal', ['schal', 'scarf']],
  ['handschuhe', ['handschuh', 'glove']], ['rucksack', ['rucksack', 'backpack']], ['tasche', ['tasche', 'bag']],
  ['sonnenbrille', ['sonnenbrille', 'sunglasse']], ['uhr', ['armbanduhr', 'uhr', 'watch']], ['schmuck', ['kette', 'armband']], ['krawatte', ['krawatte']],
  ['kleid', ['kleid', 'dress']], ['rock', ['rock', 'skirt']], ['jumpsuit', ['jumpsuit']],
  ['boxershorts', ['boxer']], ['unterhemd', ['unterhemd']], ['socken', ['sock', 'strumpf', 'struempfe']],
];
// Allgemeine Unterkategorien: Einzelheiten aus dem übrigen Text gehen vor ("Pullover mit Half-Zip")
const GENERIC_SUBCATEGORIES = new Set(['strickpullover', 'sweatshirt', 'stiefel']);

// "uni" nur als ganzes Wort (sonst wäre "Unisex" einfarbig), siehe guessFromText
const PATTERN_KEYWORDS = [
  ['gestreift', ['streif', 'stripe', 'nadelstreifen']],
  ['kariert', ['karo', 'kariert', 'check', 'hahnentritt', 'plaid', 'tartan']],
  ['print', [' print', '-print', 'fotoprint', 'rueckenprint', 'logoprint', 'bedruckt', 'grafik', 'graphic']],
  ['gemustert', ['muster', 'jacquard', 'pattern', 'zopf', 'fischgrat', 'herringbone', 'paisley', 'camouflage', 'gepunktet', 'gebluemt', 'floral']],
];

// Material am Wortanfang, damit "Baumwolle" nicht als Wolle zählt; Werte wie in den Daten (klein, deutsch)
const MATERIAL_KEYWORDS = [
  ['kunstleder', ['kunstleder', 'lederimitat', 'lederoptik', 'faux leather']],
  ['merino', ['merino']], ['kaschmir', ['kaschmir', 'cashmere']], ['baumwolle', ['baumwoll', 'cotton']],
  ['wolle', ['wolle', 'wool', 'woll(?!weiss)']], ['leinen', ['leinen', 'linen']], ['cord', ['cord']],
  ['leder', ['leder', 'leather', 'veloursleder', 'wildleder', 'glattleder', 'suede']],
  ['seide', ['seide', 'silk']], ['fleece', ['fleece']], ['denim', ['denim', 'jeans(?!bl)']], ['viskose', ['viskose', 'viscose']], ['polyester', ['polyester']],
];

const findKeyword = (text, list) => list.find(([, words]) => words.some((w) => text.includes(w)))?.[0];
const findAtWordStart = (text, list) => list.find(([, words]) => words.some((w) => new RegExp(`(?<![a-z])${w}`).test(text)))?.[0];

// Markennamen, die wie Farben oder Materialien klingen ("S.Oliver" ist nicht oliv, "Seidensticker" nicht aus Seide)
const MISLEADING_BRANDS = /\bs\.? ?oliver\b|\bseidensticker\b|\bcamel active\b|\bmarc o.?polo\b/g;
const withoutBrands = (text) => translit(text).replace(MISLEADING_BRANDS, ' ');

const FITS = 'loose|regular|relaxed|slim|oversized?|comfort|wide|straight|boxy|baggy|skinny|tapered|modern|body';

/**
 * Was sich aus Text erkennen lässt. `text`: Name, gern auch mehrere Quellen als Liste, die beste zuerst (Name, Shop-Kategorie, Link);
 * `fallback`: Beschreibung als schwächste Quelle, nur für Kategorie, Unterkategorie und Schnitt.
 * Ergebnis: { category?, subcategory?, pattern?, fit?, material?, colors[] } – nur Gefundenes ist gesetzt.
 * @param {string | string[]} text
 * @returns {{ category?: string, subcategory?: string, pattern?: string, fit?: string, material?: string, colors: string[] }}
 */
export function guessFromText(text, fallback = '') {
  const sources = [text].flat().map(withoutBrands).filter(Boolean);
  const all = [...sources, withoutBrands(fallback)];
  const first = (find, list = sources) => {
    for (const source of list) {
      const hit = find(source);
      if (hit?.length !== 0 && hit !== undefined) return hit;
    }
    return undefined;
  };

  const product = first(findProduct, sources) ?? first((t) => { const c = findAtWordStart(t, CATEGORY_KEYWORDS); return c && { category: c, words: '' }; }) ?? findProduct(all.at(-1));
  const category = product?.category;
  const subcategories = SUBCATEGORY_KEYWORDS.filter(([sub]) => SUBCATEGORIES[category]?.[sub]);
  const named = product && findKeyword(product.words, subcategories);
  const subcategory = named && !GENERIC_SUBCATEGORIES.has(named) ? named : (first((t) => findKeyword(t, subcategories), all) ?? named);

  const fit = first((t) => t.match(new RegExp(`\\b(${FITS})[ -]fit\\b`))?.[1], all) ??
    first((t) => t.match(/\b(oversized?|baggy|relaxed|wide(?=[ -]leg)|boxy|skinny|slim)\b/)?.[1]);
  return {
    category,
    subcategory,
    pattern: first((t) => findKeyword(` ${t}`, PATTERN_KEYWORDS) ?? (/\buni\b|einfarbig|unifarben|solid/.test(t) ? 'uni' : undefined)),
    fit: fit === 'oversize' ? 'oversized' : fit,
    material: first((t) => findAtWordStart(t, MATERIAL_KEYWORDS)) ?? (subcategory === 'jeans' ? 'denim' : undefined),
    colors: first(colorsInText) ?? [],
  };
}

// ---------- Formalität und Saison ----------

/** Formalität nach Unterkategorie (1 Sport/Lounge ... 5 formell) */
export const DEFAULT_FORMALITY = {
  't-shirt': 2, longsleeve: 2, tanktop: 1, polo: 3, hemd: 4, strickpullover: 3, rollkragenpullover: 3, cardigan: 3,
  sweatshirt: 2, hoodie: 2, 'quarter-zip': 3, jeans: 2, chino: 3, anzughose: 4, cordhose: 3, cargohose: 2,
  jogginghose: 1, shorts: 2, blouson: 3, overshirt: 2, fleecejacke: 1, jeansjacke: 2, lederjacke: 3,
  bomberjacke: 2, steppjacke: 2, parka: 2, regenjacke: 1, softshelljacke: 1, mantel: 4, blazer: 4, weste: 3,
  sneaker: 2, schnuerschuh: 4, loafer: 4, 'chelsea-boots': 3, stiefel: 3, sandale: 1, hausschuh: 1,
};
// Ohne Unterkategorie: grob nach Kategorie
const CATEGORY_FORMALITY = { oberteil: 2, hose: 2, jacke: 3, schuhe: 2, kleid: 3, sport: 1 };

/** Saisons nach Unterkategorie; fehlt eine, gilt das Teil als ganzjährig */
export const DEFAULT_SEASONS = {
  shorts: ['fruehling', 'sommer'], tanktop: ['fruehling', 'sommer'], sandale: ['sommer'], badehose: ['sommer'],
  steppjacke: ['herbst', 'winter'], parka: ['herbst', 'winter'], mantel: ['herbst', 'winter'], muetze: ['herbst', 'winter'],
  rollkragenpullover: ['herbst', 'winter'], handschuhe: ['herbst', 'winter'], schal: ['herbst', 'winter'],
  strickpullover: ['fruehling', 'herbst', 'winter'], cardigan: ['fruehling', 'herbst', 'winter'],
  sweatshirt: ['fruehling', 'herbst', 'winter'], hoodie: ['fruehling', 'herbst', 'winter'],
  'quarter-zip': ['fruehling', 'herbst', 'winter'], fleecejacke: ['fruehling', 'herbst', 'winter'],
  softshelljacke: ['fruehling', 'herbst', 'winter'],
  blouson: ['fruehling', 'sommer', 'herbst'], jeansjacke: ['fruehling', 'sommer', 'herbst'], overshirt: ['fruehling', 'sommer', 'herbst'],
};
const ALL_SEASONS = ['fruehling', 'sommer', 'herbst', 'winter'];
const WARM_MATERIALS = new Set(['wolle', 'merino', 'kaschmir', 'cord', 'fleece']);

// Wörter im Namen, die die Formalität verschieben
const DRESSY = ['anzug', 'bundfalte', 'pleated', 'elegant', 'tailored', 'business', 'buegelfrei', 'seide', 'kaschmir', 'cashmere'];
const CASUAL = ['freizeit', 'kurzarm', 'short sleeve', 'oversize', 'baggy', 'distressed', 'washed', 'print', 'grafik', 'graphic', 'waffel', 'leinen', 'linen'];
// Nur diese drücken bis auf 1 (Sport/Lounge), die übrigen lässigen Wörter höchstens auf 2
const SPORTY = ['jogger', 'sport', 'training', 'gym', 'lounge'];
// Wörter, die die Saison festlegen
const SUMMERY = ['kurzarm', 'short sleeve', 'sommer', 'summer', 'leinen', 'linen'];
const WINTERY = ['thermo', 'gefuettert', 'winter', 'teddy', 'sherpa', 'wattiert', 'daunen', 'puffer'];

const has = (text, words) => words.some((w) => text.includes(w));

/**
 * Vorschläge für Formalität, Saisons und Muster. item: { category, subcategory, material, name, pattern }.
 * Ergebnis: { formality?, seasons[], pattern }. Formalität fehlt nur, wo sie keinen Sinn hat (z. B. Unterwäsche).
 */
export function guessDefaults({ category, subcategory, material, name = '', pattern } = {}) {
  const text = translit(name);
  const mat = translit(material);

  let formality = DEFAULT_FORMALITY[subcategory] ?? CATEGORY_FORMALITY[category];
  if (formality !== undefined) {
    const up = has(text, DRESSY);
    const down = has(text, CASUAL) || has(text, SPORTY);
    if (up && !down) formality = Math.min(4, formality + 1); // 5 (Anzug, Smoking) nur von Hand
    if (down && !up) formality = Math.max(has(text, SPORTY) ? 1 : Math.min(2, formality), formality - 1);
  }

  let seasons;
  if (has(text, WINTERY)) seasons = ['herbst', 'winter'];
  else if (has(text, SUMMERY) || mat === 'leinen') seasons = ['fruehling', 'sommer'];
  else if (DEFAULT_SEASONS[subcategory]) seasons = DEFAULT_SEASONS[subcategory];
  else if (WARM_MATERIALS.has(mat)) seasons = ['herbst', 'winter'];
  else seasons = ALL_SEASONS;

  return { formality, seasons: [...seasons], pattern: pattern || 'uni' };
}
