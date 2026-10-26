// =====================================================================
//  MOTORE STATISTICO DEL DIARIO PSICOALIMENTARE
// ---------------------------------------------------------------------
//  Principi presi dalla letteratura su IBS e diari alimentari:
//
//  1. FINESTRE TEMPORALI FISIOLOGICHE (non "stesso giorno / giorno dopo")
//     - immediata   0–2 h   : riflesso gastrocolico / effetto osmotico
//     - fermentazione 2–12 h: FODMAP e malassorbimento (fermentazione colica)
//     - transito   12–48 h  : transito intestinale completo
//     (Monash FODMAP; Zia et al. 2016 usano una finestra di 4 h)
//
//  2. CONFRONTO CON IL BASALE: rischio relativo RR = P(molle|cibo) / P(molle|senza cibo)
//     con test esatto di Fisher (unilaterale) per non premiare casi isolati.
//
//  3. CONFONDENTI: cibi che compaiono sempre insieme (pizza+formaggio) vengono
//     separati con un'analisi stratificata; lo stress viene usato come strato.
//
//  4. STRESS: correlazioni dello stesso giorno E ritardate (Dancey 1998: sintomi ~
//     stress oggi + stress/sintomi dei 2 giorni prima), in ENTRAMBE le direzioni
//     perché nei pazienti IBS-D spesso sono i sintomi a predire lo stress
//     successivo (Chan et al. 2019), non il contrario.
//
//  5. CATEGORIE MECCANICISTICHE (lattosio, fruttani, GOS, grassi, caffeina, alcol,
//     polioli, piccante, fibre) per aumentare la potenza statistica con pochi dati.
//
//  6. CONFERMA: suggerimento di auto-esperimento n-of-1 (TummyTrials, Karkar 2017).
//
//  Tutto resta un'analisi di CORRELAZIONE, non una diagnosi.
// =====================================================================

const H = 3600 * 1000;
// Finestra primaria di esposizione: un pasto "conta" se avvenuto entro 24 h
// dall'evacuazione. La finestra 12–48 h (transito) viene analizzata a parte,
// perché estenderla all'esposizione primaria rende quasi ogni evento "esposto"
// per i cibi mangiati spesso, azzerando i controlli.
const PRIMARY_H = 24;
const MAX_H = 48;

export const WINDOWS = [
  { key: 'immediata', label: '0–2 h', mech: 'riflesso gastrocolico o effetto osmotico', from: 0, to: 2 },
  { key: 'fermentazione', label: '2–12 h', mech: 'fermentazione / malassorbimento (tipico FODMAP)', from: 2, to: 12 },
  { key: 'transito', label: '12–48 h', mech: 'transito intestinale completo', from: 12, to: 48 },
];

// Categorie meccanicistiche: ogni cibo viene mappato per parola chiave
export const FOOD_CATEGORIES = [
  { key: 'Latticini (lattosio)', kw: ['latte', 'formagg', 'yogurt', 'gelato', 'panna', 'mozzarella', 'burro', 'cappuccino'] },
  { key: 'Fruttani / grano (pane, pasta, pizza)', kw: ['pane', 'pasta', 'pizza', 'focaccia', 'cipolla', 'aglio', 'biscott', 'cereal', 'brioche', 'cornetto'] },
  { key: 'Legumi (GOS)', kw: ['legum', 'fagiol', 'ceci', 'lenticch', 'piselli', 'soia', 'hummus'] },
  { key: 'Grassi / fritti', kw: ['fritt', 'patatine', 'salum', 'salsicc', 'hamburger', 'fast food', 'maionese', 'carne rossa', 'lardo', 'panna'] },
  { key: 'Caffeina', kw: ['caff', 'espresso', 'tè', 'the ', 'energy', 'cola', 'matcha'] },
  { key: 'Alcol', kw: ['alcol', 'vino', 'birra', 'spritz', 'cocktail', 'amaro', 'grappa', 'prosecco'] },
  { key: 'Dolci / polioli', kw: ['dolc', 'cioccolat', 'gomm', 'caramell', 'dolcificant', 'gelato', 'torta', 'merendin'] },
  { key: 'Piccante', kw: ['piccant', 'peperonc', 'curry', 'spez'] },
  { key: 'Fibre / verdure crude / frutta', kw: ['verdur', 'insalat', 'frutta', 'mela', 'pera', 'crud', 'cavol', 'broccol', 'prugn', 'fich', 'anguria'] },
];

// ---------------------------------------------------------------------
//  Utilità matematiche
// ---------------------------------------------------------------------

// log(n!) con memoizzazione
const LOGFACT = [0];
function logFact(n) {
  for (let i = LOGFACT.length; i <= n; i++) LOGFACT[i] = LOGFACT[i - 1] + Math.log(i);
  return LOGFACT[n];
}
function logChoose(n, k) {
  if (k < 0 || k > n) return -Infinity;
  return logFact(n) - logFact(k) - logFact(n - k);
}

// Test esatto di Fisher, unilaterale ("il cibo AUMENTA il rischio")
// tabella: a = esposti&critici, b = esposti&ok, c = non esposti&critici, d = non esposti&ok
export function fisherGreater(a, b, c, d) {
  const n = a + b + c + d;
  const row1 = a + b;
  const col1 = a + c;
  if (n === 0 || row1 === 0 || col1 === 0) return 1;
  const kMax = Math.min(row1, col1);
  const denom = logChoose(n, col1);
  let p = 0;
  for (let k = a; k <= kMax; k++) {
    p += Math.exp(logChoose(row1, k) + logChoose(n - row1, col1 - k) - denom);
  }
  return Math.min(1, p);
}

// Rischio relativo con correzione di continuità (0.5) per evitare divisioni per zero
export function relativeRisk(a, b, c, d) {
  const pExp = (a + 0.5) / (a + b + 1);
  const pNo = (c + 0.5) / (c + d + 1);
  return pExp / pNo;
}

function ranks(arr) {
  const idx = arr.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(arr.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

// Correlazione di Spearman
export function spearman(x, y) {
  const n = x.length;
  if (n < 5) return null;
  const rx = ranks(x), ry = ranks(y);
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i] - mx) * (ry[i] - my);
    dx += (rx[i] - mx) ** 2;
    dy += (ry[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

// ---------------------------------------------------------------------
//  Preparazione dati
// ---------------------------------------------------------------------

export function entryTs(e) {
  const [y, m, d] = e.date.split('-').map(Number);
  const [hh, mm] = (e.time || '12:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
}

export const isBad = (e) => e.bristol === 6 || e.bristol === 7;
const norm = (s) => s.trim().toLowerCase();

function categoriesOf(food) {
  const f = norm(food);
  return FOOD_CATEGORIES.filter((c) => c.kw.some((k) => f.includes(k))).map((c) => c.key);
}

// Costruisce: eventi (evacuazioni), pasti, e mappa item -> timestamps dei pasti
function prepare(entries) {
  const events = entries
    .filter((e) => e.bristol)
    .map((e) => ({ ...e, ts: entryTs(e), bad: isBad(e) }))
    .sort((a, b) => a.ts - b.ts)
    .map((e, i) => ({ ...e, i }));

  const meals = entries
    .filter((e) => e.foods && e.foods.length)
    .map((e) => ({ ...e, ts: entryTs(e) }));

  const itemMeals = {}; // item -> [ts]
  const itemIsCategory = {};
  const itemLabel = {};
  meals.forEach((m) => {
    const seen = new Set();
    m.foods.forEach((f) => {
      const k = norm(f);
      if (!k || seen.has(k)) return;
      seen.add(k);
      if (!itemMeals[k]) itemMeals[k] = [];
      itemMeals[k].push(m.ts);
      itemLabel[k] = f.trim();
      categoriesOf(f).forEach((c) => {
        const ck = 'cat:' + c;
        if (seen.has(ck)) return;
        seen.add(ck);
        if (!itemMeals[ck]) itemMeals[ck] = [];
        itemMeals[ck].push(m.ts);
        itemIsCategory[ck] = true;
        itemLabel[ck] = c;
      });
    });
  });

  return { events, meals, itemMeals, itemIsCategory, itemLabel };
}

// Per un evento e un item: ritardo minimo (in ore) rispetto all'ultimo pasto
// con quell'item nelle 48 h precedenti, o null
function minLagHours(eventTs, mealTsList) {
  let best = null;
  for (const t of mealTsList) {
    const lag = (eventTs - t) / H;
    if (lag >= 0 && lag <= MAX_H && (best === null || lag < best)) best = lag;
  }
  return best;
}

function windowOf(lag) {
  if (lag === null) return null;
  return WINDOWS.find((w) => lag >= w.from && lag < w.to) || WINDOWS[WINDOWS.length - 1];
}

// ---------------------------------------------------------------------
//  Distribuzione, frequenza (invariate nella sostanza)
// ---------------------------------------------------------------------

export function bristolDistribution(entries) {
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  entries.forEach((e) => {
    if (e.bristol) dist[e.bristol] += 1;
  });
  return dist;
}

export function weeklyFrequency(entries) {
  const withBristol = entries.filter((e) => e.bristol);
  if (!withBristol.length) return [];
  const weeks = {};
  withBristol.forEach((e) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const jan1 = new Date(dt.getFullYear(), 0, 1);
    const week = Math.ceil(((dt - jan1) / 86400000 + jan1.getDay() + 1) / 7);
    const key = `${dt.getFullYear()}-${String(week).padStart(2, '0')}`;
    if (!weeks[key]) weeks[key] = { total: 0, bad: 0 };
    weeks[key].total += 1;
    if (isBad(e)) weeks[key].bad += 1;
  });
  return Object.entries(weeks)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([week, v]) => ({ week, ...v }));
}

// Copertura del diario: quanto è affidabile ciò che segue
export function coverage(entries) {
  const days = new Set(entries.map((e) => e.date));
  const stoolDays = new Set(entries.filter((e) => e.bristol).map((e) => e.date));
  const mealDays = new Set(entries.filter((e) => e.foods && e.foods.length).map((e) => e.date));
  const moodDays = new Set(entries.filter((e) => e.stress).map((e) => e.date));
  const events = entries.filter((e) => e.bristol);
  return {
    days: days.size,
    stoolDays: stoolDays.size,
    mealDays: mealDays.size,
    moodDays: moodDays.size,
    events: events.length,
    badEvents: events.filter(isBad).length,
  };
}

// ---------------------------------------------------------------------
//  CIBI E CATEGORIE SOSPETTE
// ---------------------------------------------------------------------

function grade(row) {
  if (row.exposedDays < 3 || row.exposed < 3 || row.notExposed < 2) return 'insufficiente';
  if (row.p < 0.05 && row.rr >= 2 && row.a >= 3) return 'forte';
  if (row.p < 0.10 && row.rr >= 1.5 && row.a >= 2) return 'moderata';
  if (row.rr >= 1.3 && row.a >= 2) return 'debole';
  return 'nessuna';
}

export const GRADE_ORDER = { forte: 4, moderata: 3, debole: 2, nessuna: 1, insufficiente: 0 };

// Calcola la tabella 2x2 di un item sugli eventi, con un predicato di esposizione
function table(events, isExposed) {
  let a = 0, b = 0, c = 0, d = 0;
  const expDays = new Set();
  events.forEach((ev) => {
    const exp = isExposed(ev);
    if (exp) {
      expDays.add(ev.date);
      if (ev.bad) a++; else b++;
    } else if (ev.bad) c++; else d++;
  });
  return { a, b, c, d, exposed: a + b, notExposed: c + d, exposedDays: expDays.size };
}

export function suspectFoods(entries) {
  const { events, itemMeals, itemIsCategory, itemLabel } = prepare(entries);
  if (events.length < 3) return [];

  // lag per evento e item, calcolato una volta
  const lagOf = {}; // item -> Map(eventIndex -> lag)
  Object.keys(itemMeals).forEach((item) => {
    const m = new Map();
    events.forEach((ev, i) => {
      const lag = minLagHours(ev.ts, itemMeals[item]);
      if (lag !== null) m.set(i, lag);
    });
    lagOf[item] = m;
  });

  const rows = Object.keys(itemMeals).map((item) => {
    const lags = lagOf[item];
    const overall = table(events, (ev) => lags.has(ev.i) && lags.get(ev.i) <= PRIMARY_H);
    const rr = relativeRisk(overall.a, overall.b, overall.c, overall.d);
    const p = fisherGreater(overall.a, overall.b, overall.c, overall.d);

    // Finestra più incriminata
    const byWindow = WINDOWS.map((w) => {
      // esposti nella finestra w; controlli = eventi senza alcun pasto con l'item in 0–48 h
      const subset = events.filter((ev) => {
        const lag = lags.get(ev.i);
        return lag === undefined || (lag >= w.from && lag < w.to);
      });
      const t = table(subset, (ev) => lags.has(ev.i));
      return {
        ...w,
        ...t,
        rr: relativeRisk(t.a, t.b, t.c, t.d),
        p: fisherGreater(t.a, t.b, t.c, t.d),
      };
    });
    const bestWindow = byWindow
      .filter((w) => w.a >= 2)
      .sort((x, y) => x.p - y.p || y.rr - x.rr)[0] || null;

    const row = {
      item,
      label: itemLabel[item],
      isCategory: !!itemIsCategory[item],
      ...overall,
      rr,
      p,
      consistency: overall.exposed ? overall.a / overall.exposed : 0,
      baseline: overall.notExposed ? overall.c / overall.notExposed : null,
      bestWindow,
      notes: [],
    };
    row.grade = grade(row);
    const share = overall.exposed + overall.notExposed
      ? overall.exposed / (overall.exposed + overall.notExposed) : 0;
    if (share >= 0.85 && overall.exposed >= 5) {
      row.ubiquitous = true;
      row.notes.push('Lo mangi quasi ogni giorno: senza giornate di confronto non è valutabile. L’unico modo per testarlo è toglierlo per qualche giorno.');
    }
    return row;
  });

  // Analisi dei confondenti: per i sospetti ≥ moderata, cerco item che compaiono
  // quasi sempre insieme e ricalcolo l'RR escludendo gli eventi esposti all'altro
  const candidates = rows.filter((r) => GRADE_ORDER[r.grade] >= 3);
  const primaryExposed = (item) =>
    new Set([...lagOf[item].entries()].filter(([, lag]) => lag <= PRIMARY_H).map(([i]) => i));
  candidates.forEach((r) => {
    const myEvents = primaryExposed(r.item);
    rows.forEach((o) => {
      if (o.item === r.item || o.isCategory !== r.isCategory) return;
      const otherEvents = primaryExposed(o.item);
      const inter = [...myEvents].filter((i) => otherEvents.has(i)).length;
      const union = new Set([...myEvents, ...otherEvents]).size;
      const jaccard = union ? inter / union : 0;
      if (jaccard < 0.6) return;
      // RR di r tra gli eventi NON esposti a o
      const sub = events.filter((ev, i) => !otherEvents.has(i));
      const t = table(sub, (ev) => myEvents.has(ev.i));
      if (t.exposed < 2) {
        r.notes.push(`Compare quasi sempre insieme a "${o.label}": impossibile distinguerli, servono pasti in cui sia presente uno solo dei due.`);
      } else {
        const adjRR = relativeRisk(t.a, t.b, t.c, t.d);
        if (adjRR < 1.3) {
          r.notes.push(`Senza "${o.label}" l'effetto sparisce: il vero sospetto potrebbe essere "${o.label}".`);
        } else {
          r.notes.push(`Effetto confermato anche nei pasti senza "${o.label}".`);
        }
      }
    });
  });

  const sorted = rows
    .filter((r) => r.exposed >= 2)
    .sort((x, y) => GRADE_ORDER[y.grade] - GRADE_ORDER[x.grade] || x.p - y.p || y.rr - x.rr);

  // Aggiustamento per il sospetto principale (Mantel-Haenszel):
  // un cibo che "va male" solo perché mangiato negli stessi giorni del vero
  // trigger viene ricalcolato a parità di esposizione al principale.
  const topItem = sorted.find((r) => !r.isCategory && GRADE_ORDER[r.grade] >= 3)
    || sorted.find((r) => GRADE_ORDER[r.grade] >= 3);
  if (topItem) {
    const topExposed = primaryExposed(topItem.item);
    sorted.forEach((r) => {
      if (r.item === topItem.item || GRADE_ORDER[r.grade] < 2) return;
      const mine = primaryExposed(r.item);
      let num = 0, den = 0;
      [true, false].forEach((inTop) => {
        const stratum = events.filter((ev) => topExposed.has(ev.i) === inTop);
        const t = table(stratum, (ev) => mine.has(ev.i));
        const n = t.a + t.b + t.c + t.d;
        if (n === 0) return;
        num += (t.a * (t.c + t.d)) / n;
        den += (t.c * (t.a + t.b)) / n;
      });
      if (den === 0) return;
      const adjRR = num / den;
      r.adjustedRR = adjRR;
      if (adjRR < 1.3 && r.rr >= 1.3) {
        r.notes.push(`A parità di "${topItem.label}" l'effetto sparisce (rischio aggiustato ×${adjRR.toFixed(1)}): probabilmente è solo coincidenza di giorni.`);
        if (GRADE_ORDER[r.grade] >= 3) r.grade = 'debole';
      }
    });
    sorted.sort((x, y) => GRADE_ORDER[y.grade] - GRADE_ORDER[x.grade] || x.p - y.p || y.rr - x.rr);
  }

  return sorted;
}

// ---------------------------------------------------------------------
//  STRESS, UMORE, LAVORO — analisi giornaliera ritardata e bidirezionale
// ---------------------------------------------------------------------

function dayKeyShift(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function stressAnalysis(entries) {
  // dati psicologici per giorno (media se più voci)
  const psy = {};
  entries.forEach((e) => {
    if (!e.stress && !e.mood && !e.workIssues) return;
    if (!psy[e.date]) psy[e.date] = { stress: [], mood: [], work: false };
    if (e.stress) psy[e.date].stress.push(e.stress);
    if (e.mood) psy[e.date].mood.push(e.mood);
    if (e.workIssues) psy[e.date].work = true;
  });
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  Object.keys(psy).forEach((d) => {
    psy[d].stress = avg(psy[d].stress);
    psy[d].mood = avg(psy[d].mood);
  });

  // punteggio intestinale per giorno: somma degli scostamenti oltre il tipo 4
  // + evacuazioni oltre la seconda; "critico" = almeno un tipo 6-7 o ≥3 evacuazioni
  const gut = {};
  entries.forEach((e) => {
    if (!e.bristol) return;
    if (!gut[e.date]) gut[e.date] = { score: 0, count: 0, bad: false };
    gut[e.date].score += Math.max(0, e.bristol - 4);
    gut[e.date].count += 1;
    if (isBad(e)) gut[e.date].bad = true;
  });
  Object.keys(gut).forEach((d) => {
    gut[d].score += Math.max(0, gut[d].count - 2);
    if (gut[d].count >= 3) gut[d].bad = true;
  });

  // Serie accoppiate
  const same = { s: [], g: [] };       // stress(d) vs intestino(d)
  const lag1 = { s: [], g: [] };       // stress(d-1) vs intestino(d)
  const reverse = { g: [], s: [] };    // intestino(d-1) vs stress(d)
  const moodSame = { m: [], g: [] };

  Object.keys(gut).forEach((d) => {
    const p = psy[d];
    const pPrev = psy[dayKeyShift(d, -1)];
    if (p && p.stress !== null) { same.s.push(p.stress); same.g.push(gut[d].score); }
    if (p && p.mood !== null) { moodSame.m.push(p.mood); moodSame.g.push(gut[d].score); }
    if (pPrev && pPrev.stress !== null) { lag1.s.push(pPrev.stress); lag1.g.push(gut[d].score); }
  });
  Object.keys(psy).forEach((d) => {
    const gPrev = gut[dayKeyShift(d, -1)];
    if (gPrev && psy[d].stress !== null) { reverse.g.push(gPrev.score); reverse.s.push(psy[d].stress); }
  });

  // Rischio relativo di giornata critica: stress alto (≥4) vs basso (≤2)
  let a = 0, b = 0, c = 0, d = 0;
  Object.keys(gut).forEach((day) => {
    const p = psy[day];
    if (!p || p.stress === null) return;
    if (p.stress >= 4) { if (gut[day].bad) a++; else b++; }
    else if (p.stress <= 2) { if (gut[day].bad) c++; else d++; }
  });
  const stressRR = { a, b, c, d, rr: relativeRisk(a, b, c, d), p: fisherGreater(a, b, c, d) };

  // Rischio relativo: giorni con problemi a lavoro vs senza
  let wa = 0, wb = 0, wc = 0, wd = 0;
  Object.keys(gut).forEach((day) => {
    const p = psy[day];
    if (!p) return;
    if (p.work) { if (gut[day].bad) wa++; else wb++; }
    else { if (gut[day].bad) wc++; else wd++; }
  });
  const workRR = { a: wa, b: wb, c: wc, d: wd, rr: relativeRisk(wa, wb, wc, wd), p: fisherGreater(wa, wb, wc, wd) };

  // Medie descrittive (giorni critici vs normali)
  const bad = { s: [], m: [], w: 0, n: 0 }, ok = { s: [], m: [], w: 0, n: 0 };
  Object.keys(gut).forEach((day) => {
    const p = psy[day];
    if (!p) return;
    const t = gut[day].bad ? bad : ok;
    t.n++;
    if (p.stress !== null) t.s.push(p.stress);
    if (p.mood !== null) t.m.push(p.mood);
    if (p.work) t.w++;
  });

  return {
    n: same.s.length,
    rhoSameDay: spearman(same.s, same.g),
    rhoLag1: spearman(lag1.s, lag1.g),
    nLag1: lag1.s.length,
    rhoReverse: spearman(reverse.g, reverse.s),
    nReverse: reverse.g.length,
    rhoMood: spearman(moodSame.m, moodSame.g),
    stressRR,
    workRR,
    badDays: { days: bad.n, avgStress: avg(bad.s), avgMood: avg(bad.m), workPct: bad.n ? bad.w / bad.n : null },
    normalDays: { days: ok.n, avgStress: avg(ok.s), avgMood: avg(ok.m), workPct: ok.n ? ok.w / ok.n : null },
    gut,
    psy,
  };
}

// Interazione: il cibo sospetto fa male solo nei giorni stressati?
export function foodStressInteraction(entries, item) {
  const { events, itemMeals } = prepare(entries);
  if (!itemMeals[item]) return null;
  const { psy } = stressAnalysis(entries);
  const exposedIdx = new Set();
  events.forEach((ev, i) => {
    const lag = minLagHours(ev.ts, itemMeals[item]);
    if (lag !== null && lag <= PRIMARY_H) exposedIdx.add(i);
  });
  const calc = (filter) => {
    const sub = events.filter((ev) => filter(psy[ev.date]));
    const t = table(sub, (ev) => exposedIdx.has(ev.i));
    return { ...t, rr: relativeRisk(t.a, t.b, t.c, t.d) };
  };
  const high = calc((p) => p && p.stress !== null && p.stress >= 4);
  const low = calc((p) => p && p.stress !== null && p.stress <= 3);
  if (high.exposed < 2 || low.exposed < 2) return null;
  return { high, low };
}

// ---------------------------------------------------------------------
//  VERDETTO
// ---------------------------------------------------------------------

function stressStrength(sa) {
  const rrSig = sa.stressRR.p < 0.05 && sa.stressRR.rr >= 1.5 && sa.stressRR.a >= 2;
  const rhoStrong = (sa.rhoSameDay !== null && sa.rhoSameDay >= 0.3 && sa.n >= 10)
    || (sa.rhoLag1 !== null && sa.rhoLag1 >= 0.3 && sa.nLag1 >= 10);
  const rhoWeak = (sa.rhoSameDay !== null && sa.rhoSameDay >= 0.2 && sa.n >= 7)
    || (sa.rhoLag1 !== null && sa.rhoLag1 >= 0.2 && sa.nLag1 >= 7);
  const workSig = sa.workRR.p < 0.05 && sa.workRR.rr >= 1.5 && sa.workRR.a >= 2;
  if (rrSig || rhoStrong || workSig) return 'forte';
  if (rhoWeak || (sa.stressRR.rr >= 1.5 && sa.stressRR.a >= 2) || (sa.workRR.rr >= 1.5 && sa.workRR.a >= 2)) return 'debole';
  return 'nessuna';
}

export function verdict(entries) {
  const cov = coverage(entries);
  if (cov.badEvents < 3 || cov.stoolDays < 7) {
    return {
      code: 'pochi-dati',
      title: 'Ancora presto per conclusioni',
      text: `Finora ${cov.events} evacuazioni in ${cov.stoolDays} giorni (${cov.badEvents} molli/liquide). Per correlazioni affidabili servono almeno 7 giorni di diario e 3 episodi critici — e soprattutto le giornate normali, che fanno da confronto. Continua così.`,
      top: null,
      stress: null,
    };
  }

  const foods = suspectFoods(entries);
  const sa = stressAnalysis(entries);
  const sStrength = stressStrength(sa);
  const top = foods.find((f) => GRADE_ORDER[f.grade] >= 3) || null;
  const topWeak = foods.find((f) => f.grade === 'debole') || null;

  const fmtRR = (x) => `×${x.toFixed(1)}`;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const foodSentence = (f) =>
    `"${f.label}" ${f.isCategory ? '(categoria) ' : ''}è seguito da feci molli/liquide nel ${pct(f.consistency)} dei casi (${f.a} su ${f.exposed}), contro il ${pct(f.baseline || 0)} quando non lo mangi: rischio ${fmtRR(f.rr)}${f.bestWindow ? `, soprattutto nella finestra ${f.bestWindow.label} (${f.bestWindow.mech})` : ''}.`;

  let stressSentence = '';
  if (sStrength !== 'nessuna') {
    const parts = [];
    if (sa.stressRR.a + sa.stressRR.c >= 2 && sa.stressRR.rr >= 1.3)
      parts.push(`nei giorni a stress alto il rischio di giornata critica è ${fmtRR(sa.stressRR.rr)} rispetto ai giorni tranquilli`);
    if (sa.rhoSameDay !== null && sa.rhoSameDay >= 0.2)
      parts.push(`lo stress dello stesso giorno segue l'andamento dell'intestino (ρ=${sa.rhoSameDay.toFixed(2)})`);
    if (sa.rhoLag1 !== null && sa.rhoLag1 >= 0.2)
      parts.push(`lo stress del giorno prima anticipa le giornate peggiori (ρ=${sa.rhoLag1.toFixed(2)})`);
    if (sa.workRR.rr >= 1.5 && sa.workRR.a >= 2)
      parts.push(`i problemi a lavoro aumentano il rischio ${fmtRR(sa.workRR.rr)}`);
    stressSentence = parts.join('; ') + '.';
  }

  // Direzione inversa: è l'intestino a generare stress?
  const reverseDominant =
    sa.rhoReverse !== null && sa.nReverse >= 10 && sa.rhoReverse >= 0.3 &&
    (sa.rhoLag1 === null || sa.rhoReverse > sa.rhoLag1 + 0.1);
  const reverseNote = reverseDominant
    ? ' Attenzione alla direzione: nei tuoi dati i giorni intestinali difficili precedono lo stress più di quanto lo stress preceda l’intestino — potrebbe essere l’intestino a stressarti, non il contrario (è un pattern frequente nell’IBS-D).'
    : '';

  let interactionNote = '';
  if (top) {
    const inter = foodStressInteraction(entries, top.item);
    if (inter && inter.high.rr >= 1.5 && inter.low.rr < 1.3) {
      interactionNote = ` Dettaglio interessante: "${top.label}" fa male soprattutto nei giorni stressati (rischio ${fmtRR(inter.high.rr)}) e quasi nulla in quelli tranquilli (${fmtRR(inter.low.rr)}): cibo e stress sembrano agire insieme.`;
    }
  }

  if (top && sStrength === 'forte') {
    return {
      code: 'entrambi',
      title: 'Doppio segnale: cibo e stress',
      text: `${foodSentence(top)} Allo stesso tempo ${stressSentence}${interactionNote}${reverseNote}`,
      top, stress: sa,
    };
  }
  if (top) {
    return {
      code: 'cibo',
      title: `Sospetto principale: ${top.label}`,
      text: `${foodSentence(top)}${top.notes.length ? ' ' + top.notes[0] : ''}${sStrength === 'debole' ? ' Lo stress mostra solo un segnale debole.' : ' Lo stress non mostra correlazioni rilevanti.'}${interactionNote}`,
      top, stress: sa,
    };
  }
  if (sStrength === 'forte') {
    return {
      code: 'stress',
      title: 'Il pattern punta sullo stress',
      text: `Nessun cibo supera la soglia di evidenza, mentre ${stressSentence}${reverseNote}${topWeak ? ` Un segnale debole c'è per "${topWeak.label}", ma servono più dati.` : ''}`,
      top: topWeak, stress: sa,
    };
  }
  if (topWeak || sStrength === 'debole') {
    return {
      code: 'debole',
      title: 'Solo segnali deboli, per ora',
      text: `${topWeak ? foodSentence(topWeak) + ' È però un’evidenza debole.' : ''}${sStrength === 'debole' ? ' Anche lo stress mostra una tendenza, non ancora solida.' : ''} Continua a registrare: con 2–3 settimane in più i segnali deboli si confermano o spariscono.${reverseNote}`,
      top: topWeak, stress: sa,
    };
  }
  return {
    code: 'nessuno',
    title: 'Nessuna correlazione solida',
    text: 'Né i cibi né lo stress mostrano un legame convincente con le feci molli/liquide. Può voler dire che la causa è altrove (farmaci, sonno, ciclo, infezione) o che serve ancora tempo. Se i sintomi continuano, questi dati sono comunque utili al medico.' + reverseNote,
    top: null, stress: sa,
  };
}

// Suggerimento di auto-esperimento n-of-1 (ispirato a TummyTrials)
export function selfTestSuggestion(top) {
  if (!top) return null;
  return {
    title: `Test di conferma per "${top.label}"`,
    text: `Il diario trova correlazioni, ma solo un esperimento conferma una causa. Metodo n-of-1 (12 giorni): alterna blocchi di 3 giorni SENZA e 3 giorni CON "${top.label}" (senza-con-senza-con), tenendo il resto della dieta il più simile possibile e continuando a registrare tutto. Al termine confronta: se nei blocchi "con" le feci molli/liquide sono almeno il doppio che nei blocchi "senza", il sospetto è confermato. Se è un sospetto forte o hai sintomi importanti, parlane prima con un medico o un dietista.`,
  };
}
