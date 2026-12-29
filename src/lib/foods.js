// Catalogo dei cibi e categorie "meccanicistiche" (perché un cibo può
// ammorbidire le feci). Le categorie aggregano cibi diversi con lo stesso
// meccanismo, così l'analisi ha potenza statistica anche con pochi dati.

export const CATEGORIES = {
  // Sottogruppi FODMAP (Monash University)
  fruttani: { label: 'Grano, aglio e cipolla (fruttani)', why: 'i fruttani fermentano nel colon', fodmap: true },
  gos: { label: 'Legumi (GOS)', why: 'i galatto-oligosaccaridi fermentano nel colon', fodmap: true },
  lattosio: { label: 'Latticini con lattosio', why: 'il lattosio non digerito richiama acqua nell’intestino', fodmap: true },
  fruttosio: { label: 'Fruttosio in eccesso', why: 'il fruttosio in eccesso sul glucosio ha effetto osmotico', fodmap: true },
  polioli: { label: 'Polioli (sorbitolo, mannitolo)', why: 'i polioli sono assorbiti poco e richiamano acqua', fodmap: true },
  // Altri meccanismi
  grassi: { label: 'Grassi e fritti', why: 'i pasti molto grassi rinforzano il riflesso gastrocolico' },
  caffeina: { label: 'Caffeina', why: 'la caffeina stimola la motilità del colon' },
  alcol: { label: 'Alcol', why: 'l’alcol irrita la mucosa e accelera il transito' },
  zuccheri: { label: 'Dolci e zuccheri', why: 'molti zuccheri insieme possono avere effetto osmotico' },
  piccante: { label: 'Piccante', why: 'la capsaicina accelera il transito in alcune persone' },
  fibre: { label: 'Verdure crude e fibre', why: 'molta fibra insolubile accelera il transito' },
};

export const FODMAP_GROUPS = ['fruttani', 'gos', 'lattosio', 'fruttosio', 'polioli'];
export const FODMAP_LEVEL_LABEL = { alto: 'FODMAP alto', moderato: 'FODMAP moderato', basso: 'FODMAP basso', stimato: 'FODMAP probabile' };

export const FOOD_GROUPS = [
  'Colazione', 'Primi e pane', 'Secondi', 'Latticini', 'Verdura e frutta', 'Dolci e snack', 'Bevande',
];

// name, emoji, group, cats (meccanismi non FODMAP), fod [livello, sottogruppi],
// aliases (anche nomi della versione precedente).
// Livelli FODMAP per porzioni tipiche, dalle tabelle Monash University.
const RAW = [
  ['Caffè', '☕', 'Colazione', ['caffeina'], ['basso', []], ['caffe', 'espresso']],
  ['Cappuccino', '☕', 'Colazione', ['caffeina'], ['alto', ['lattosio']], ['caffelatte', 'caffè latte']],
  ['Tè', '🍵', 'Colazione', ['caffeina'], ['basso', []], ['te', 'the']],
  ['Biscotti', '🍪', 'Colazione', ['zuccheri'], ['alto', ['fruttani']]],
  ['Cornetto', '🥐', 'Colazione', ['grassi', 'zuccheri'], ['alto', ['fruttani']], ['brioche', 'croissant']],
  ['Fette biscottate', '🍞', 'Colazione', [], ['moderato', ['fruttani']]],
  ['Cereali', '🥣', 'Colazione', [], ['moderato', ['fruttani']]],
  ['Marmellata', '🍓', 'Colazione', ['zuccheri'], ['basso', []]],
  ['Miele', '🍯', 'Colazione', ['zuccheri'], ['alto', ['fruttosio']]],

  ['Pasta', '🍝', 'Primi e pane', [], ['alto', ['fruttani']]],
  ['Pizza', '🍕', 'Primi e pane', ['grassi'], ['alto', ['fruttani']]],
  ['Pane', '🍞', 'Primi e pane', [], ['alto', ['fruttani']]],
  ['Focaccia', '🫓', 'Primi e pane', ['grassi'], ['alto', ['fruttani']]],
  ['Panino', '🥪', 'Primi e pane', [], ['alto', ['fruttani']]],
  ['Riso', '🍚', 'Primi e pane', [], ['basso', []]],
  ['Patate', '🥔', 'Primi e pane', [], ['basso', []]],
  ['Sushi', '🍣', 'Primi e pane', [], ['basso', []]],

  ['Carne rossa', '🥩', 'Secondi', ['grassi'], ['basso', []]],
  ['Pollo', '🍗', 'Secondi', [], ['basso', []]],
  ['Pesce', '🐟', 'Secondi', [], ['basso', []]],
  ['Uova', '🥚', 'Secondi', [], ['basso', []]],
  ['Salumi', '🥓', 'Secondi', ['grassi'], ['basso', []], ['salsiccia', 'prosciutto']],
  ['Legumi', '🫘', 'Secondi', [], ['alto', ['gos']], ['fagioli', 'ceci', 'lenticchie']],
  ['Hamburger', '🍔', 'Secondi', ['grassi'], ['alto', ['fruttani']], ['fast food']],
  ['Fritti', '🍟', 'Secondi', ['grassi'], ['basso', []], ['fritto', 'patatine fritte']],

  ['Latte', '🥛', 'Latticini', [], ['alto', ['lattosio']]],
  ['Yogurt', '🥄', 'Latticini', [], ['alto', ['lattosio']]],
  ['Mozzarella', '🧀', 'Latticini', [], ['basso', []], ['burrata']],
  ['Ricotta', '🧀', 'Latticini', [], ['moderato', ['lattosio']]],
  ['Formaggi freschi', '🧀', 'Latticini', ['grassi'], ['moderato', ['lattosio']], ['formaggi', 'formaggio', 'stracchino']],
  ['Formaggi stagionati', '🧀', 'Latticini', ['grassi'], ['basso', []], ['parmigiano', 'grana', 'pecorino']],
  ['Gelato', '🍦', 'Latticini', ['zuccheri', 'grassi'], ['alto', ['lattosio']]],
  ['Panna', '🍶', 'Latticini', ['grassi'], ['moderato', ['lattosio']]],

  ['Verdure crude', '🥗', 'Verdura e frutta', ['fibre'], ['basso', []], ['insalata']],
  ['Verdure cotte', '🥦', 'Verdura e frutta', [], ['basso', []]],
  ['Aglio e cipolla', '🧅', 'Verdura e frutta', [], ['alto', ['fruttani']], ['cipolla', 'aglio']],
  ['Cavolfiore', '🥬', 'Verdura e frutta', ['fibre'], ['alto', ['polioli']], ['cavoli']],
  ['Funghi', '🍄', 'Verdura e frutta', [], ['alto', ['polioli']]],
  ['Mela', '🍎', 'Verdura e frutta', [], ['alto', ['fruttosio', 'polioli']]],
  ['Pera', '🍐', 'Verdura e frutta', [], ['alto', ['fruttosio', 'polioli']]],
  ['Anguria', '🍉', 'Verdura e frutta', [], ['alto', ['fruttosio', 'polioli', 'fruttani']], ['cocomero']],
  ['Banana', '🍌', 'Verdura e frutta', [], ['moderato', ['fruttani']]],
  ['Agrumi', '🍊', 'Verdura e frutta', [], ['basso', []], ['arancia', 'mandarino']],
  ['Frutta secca', '🥜', 'Verdura e frutta', ['grassi'], ['moderato', ['gos']], ['noci', 'mandorle']],
  ['Frutta', '🍇', 'Verdura e frutta', ['fibre'], [null, []]],

  ['Dolci', '🍰', 'Dolci e snack', ['zuccheri', 'grassi'], ['alto', ['fruttani', 'lattosio']], ['torta']],
  ['Cioccolato', '🍫', 'Dolci e snack', ['zuccheri', 'grassi'], ['basso', []]],
  ['Merendine', '🧁', 'Dolci e snack', ['zuccheri'], ['alto', ['fruttani']]],
  ['Patatine', '🥨', 'Dolci e snack', ['grassi'], ['basso', []], ['snack salati']],
  ['Gomme senza zucchero', '🍬', 'Dolci e snack', [], ['alto', ['polioli']], ['chewing gum', 'caramelle senza zucchero']],
  ['Cibo piccante', '🌶️', 'Dolci e snack', ['piccante'], ['basso', []], ['piccante', 'peperoncino']],

  ['Bibite gassate', '🥤', 'Bevande', ['zuccheri', 'caffeina'], ['basso', []], ['cola', 'coca cola']],
  ['Succo di frutta', '🧃', 'Bevande', ['zuccheri'], ['alto', ['fruttosio']]],
  ['Energy drink', '⚡', 'Bevande', ['caffeina', 'zuccheri'], ['basso', []]],
  ['Birra', '🍺', 'Bevande', ['alcol'], ['basso', []]],
  ['Vino', '🍷', 'Bevande', ['alcol'], ['basso', []], ['prosecco', 'spritz']],
  ['Superalcolici', '🥃', 'Bevande', ['alcol'], ['basso', []], ['alcol', 'cocktail', 'amaro', 'grappa']],
];

export const CATALOG = RAW.map(([name, emoji, group, mech, [level, groups], aliases]) => ({
  name,
  emoji,
  group,
  fodmap: { level, groups },
  // i sottogruppi FODMAP diventano categorie solo se la porzione tipica non è "basso"
  cats: [...(level && level !== 'basso' ? groups : []), ...mech],
  aliases: aliases || [],
}));

// Parole chiave per i cibi scritti a mano che non sono nel catalogo
const KEYWORDS = {
  grassi: ['fritt', 'patatine', 'salum', 'salsicc', 'hamburger', 'fast food', 'maionese', 'carne rossa', 'lardo', 'pancett', 'kebab', 'burro', 'carbonara', 'frittur'],
  caffeina: ['caff', 'espresso', 'energy', 'cola', 'matcha', 'ginseng'],
  alcol: ['alcol', 'vino', 'birra', 'spritz', 'cocktail', 'amaro', 'grappa', 'prosecco', 'rum', 'vodka', 'gin', 'whisky', 'limoncell'],
  zuccheri: ['dolc', 'cioccolat', 'caramell', 'torta', 'merendin', 'zucchero', 'nutella', 'tiramis', 'crostat', 'pasticc'],
  piccante: ['piccant', 'peperonc', 'curry', 'spezie', 'nduja', 'jalap', 'wasabi'],
  fibre: ['verdur', 'insalat', 'crud', 'cavol', 'broccol', 'carciof', 'crusca', 'integral', 'frutta'],
};
const FODMAP_KEYWORDS = {
  fruttani: ['pane', 'pasta', 'pizza', 'focacc', 'cipoll', 'aglio', 'biscott', 'cereal', 'brioche', 'cornett', 'cracker', 'grissin', 'piadin', 'lasagn', 'gnocch', 'cous', 'frumento', 'segale', 'orzo', 'carciof', 'porr'],
  gos: ['legum', 'fagiol', 'ceci', 'lenticch', 'piselli', 'latte di soia', 'hummus', 'fave', 'anacard', 'pistacch'],
  lattosio: ['latte', 'yogurt', 'gelato', 'panna', 'ricott', 'stracchin', 'besciamell', 'cappuccin', 'budino', 'mascarpon', 'formaggio fresco'],
  fruttosio: ['mela', 'mele', 'pera', 'pere', 'anguria', 'mango', 'miele', 'ciliegi', 'fich', 'sciroppo', 'agave', 'succo', 'asparag'],
  polioli: ['funghi', 'cavolfior', 'prugn', 'albicocc', 'pesca', 'pesche', 'sorbitol', 'xilitol', 'mannitol', 'maltitol', 'senza zucchero', 'avocado', 'more '],
};

// Come si è mangiato: dalla letteratura su intestino irritabile e
// alimentazione (linee guida NICE e British Dietetic Association:
// pasti regolari, prendersi tempo per mangiare, porzioni moderate).
export const MEAL_CONTEXT = [
  { key: 'fretta', label: 'Di fretta', why: 'mangiare in fretta fa ingerire aria e accelera lo svuotamento dello stomaco',
    kw: ['fretta', 'di corsa', 'velocemente', 'in piedi', 'al volo', 'in macchina'] },
  { key: 'abbondante', label: 'Porzione abbondante', why: 'i pasti grandi rinforzano il riflesso gastrocolico',
    kw: ['abbondant*', 'abbuff*', 'bis', 'doppia porzione', 'troppo', 'mangiato tanto', 'strapieno'] },
  { key: 'fuori', label: 'Fuori casa o da asporto', why: 'ingredienti e grassi sono meno controllabili',
    kw: ['ristorant*', 'pizzeria', 'trattoria', 'fuori', 'asporto', 'delivery', 'take away', 'mensa', 'fast food', 'aperitiv*', 'sagra'] },
  { key: 'tardi', label: 'Molto tardi', why: 'mangiare a tarda sera altera i ritmi dell’intestino',
    kw: ['tardi', 'mezzanotte', 'di notte'] },
];
export const contextLabel = (k) => (MEAL_CONTEXT.find((c) => c.key === k) || { label: k }).label;

const byKey = new Map();
CATALOG.forEach((f) => {
  byKey.set(normKey(f.name), f);
  (f.aliases || []).forEach((a) => {
    if (!byKey.has(normKey(a))) byKey.set(normKey(a), f);
  });
});

export function normKey(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');
}

// "  pizza   margherita " → "Pizza margherita"
export function cleanFoodName(s) {
  const t = String(s || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!t) return '';
  const known = byKey.get(normKey(t));
  if (known && normKey(known.name) === normKey(t)) return known.name;
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

export function catalogItem(name) {
  return byKey.get(normKey(name)) || null;
}

export function foodEmoji(name) {
  const it = catalogItem(name);
  return it ? it.emoji : '🍽️';
}

export function fodmapOf(name) {
  const it = catalogItem(name);
  if (it) return it.fodmap;
  const k = normKey(name);
  const groups = FODMAP_GROUPS.filter((g) => FODMAP_KEYWORDS[g].some((w) => k.includes(w)));
  return { level: groups.length ? 'stimato' : null, groups };
}

export function categoriesOf(name) {
  const it = catalogItem(name);
  if (it) return it.cats;
  const k = normKey(name);
  const fod = fodmapOf(name).groups;
  return [...fod, ...Object.keys(KEYWORDS).filter((c) => KEYWORDS[c].some((w) => k.includes(w)))];
}

const LOAD = { alto: 2, moderato: 1, stimato: 1, basso: 0 };

// Carico FODMAP di un pasto o di un insieme di cibi: alto = 2, moderato = 1
export function fodmapLoad(foods) {
  let load = 0;
  const groups = new Set();
  foods.forEach((f) => {
    const fm = fodmapOf(f);
    if (!fm.level) return;
    load += LOAD[fm.level] || 0;
    if (fm.level !== 'basso') fm.groups.forEach((g) => groups.add(g));
  });
  return { load, groups: FODMAP_GROUPS.filter((g) => groups.has(g)) };
}

const ctxRegex = MEAL_CONTEXT.map((c) => ({
  key: c.key,
  re: new RegExp(c.kw.map((w) => (w.endsWith('*')
    ? `\\b${normKey(w.slice(0, -1))}`
    : `\\b${normKey(w)}\\b`)).join('|')),
}));

// Contesto di un pasto: scelte esplicite + parole nelle note + orario
export function contextOf(meal) {
  const out = new Set(Array.isArray(meal.context) ? meal.context : []);
  if (meal.note) {
    const t = normKey(meal.note);
    ctxRegex.forEach((c) => {
      if (c.re.test(t)) out.add(c.key);
    });
  }
  if (meal.time && meal.meal !== 'colazione') {
    const h = Number(meal.time.slice(0, 2));
    if (h >= 22 || h < 4) out.add('tardi');
  }
  return MEAL_CONTEXT.map((c) => c.key).filter((k) => out.has(k));
}

// Ricerca nel catalogo + cibi già usati dall'utente
export function searchFoods(query, extra = []) {
  const q = normKey(query);
  const pool = [...CATALOG.map((f) => f.name), ...extra];
  const seen = new Set();
  const out = [];
  pool.forEach((n) => {
    const k = normKey(n);
    if (seen.has(k)) return;
    const it = catalogItem(n);
    const hay = [k, ...((it && it.aliases) || []).map(normKey)];
    if (!q || hay.some((h) => h.includes(q))) {
      seen.add(k);
      out.push(n);
    }
  });
  return out;
}
