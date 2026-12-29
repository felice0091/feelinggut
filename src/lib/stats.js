// =====================================================================
//  MOTORE STATISTICO
// ---------------------------------------------------------------------
//  1. Finestre temporali fisiologiche: 0–2 h (riflesso gastrocolico /
//     effetto osmotico), 2–12 h (fermentazione, tipica dei FODMAP),
//     12–48 h (transito completo). Esposizione primaria: pasto entro 24 h.
//  2. Rischio relativo P(molle|cibo)/P(molle|senza) con correzione 0,5 e
//     test esatto di Fisher unilaterale, poi correzione di Benjamini-Hochberg:
//     con 40 cibi testati, ~2 risulterebbero "significativi" per puro caso.
//  3. Confondenti: cibi co-occorrenti (Jaccard ≥ 0,6) e aggiustamento di
//     Mantel-Haenszel rispetto al sospetto principale.
//  4. Categorie meccanicistiche (lattosio, fruttani, ...) per avere potenza
//     anche con pochi dati.
//  5. Stress, sonno e lavoro: correlazioni di Spearman stesso giorno, ritardate
//     e inverse (intestino → stress, frequente nell'IBS-D).
//  È un'analisi di correlazione, non una diagnosi.
// =====================================================================

import { timestamp, shiftISO, weekStartISO, todayISO, daysBetween, formatShort } from './dates';
import { categoriesOf, normKey, CATEGORIES, contextOf, contextLabel, fodmapLoad, fodmapOf, FODMAP_GROUPS } from './foods';
import { dec } from './format';

const H = 3600 * 1000;
export const PRIMARY_H = 24;
export const MAX_H = 48;

export const WINDOWS = [
  { key: 'immediata', label: '0–2 ore', mech: 'riflesso gastrocolico o effetto osmotico', from: 0, to: 2 },
  { key: 'fermentazione', label: '2–12 ore', mech: 'fermentazione nel colon, tipica dei FODMAP', from: 2, to: 12 },
  { key: 'transito', label: '12–48 ore', mech: 'transito intestinale completo', from: 12, to: 48 },
];

export const GRADE_ORDER = { forte: 4, moderata: 3, debole: 2, nessuna: 1, insufficiente: 0 };

// ---------------------------------------------------------------------
//  Matematica
// ---------------------------------------------------------------------

const LOGFACT = [0];
function logFact(n) {
  for (let i = LOGFACT.length; i <= n; i++) LOGFACT[i] = LOGFACT[i - 1] + Math.log(i);
  return LOGFACT[n];
}
function logChoose(n, k) {
  if (k < 0 || k > n) return -Infinity;
  return logFact(n) - logFact(k) - logFact(n - k);
}

// Fisher unilaterale: P(X ≥ a) sotto l'ipotesi nulla (ipergeometrica).
// a = esposti&critici, b = esposti&ok, c = non esposti&critici, d = non esposti&ok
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

export function relativeRisk(a, b, c, d) {
  const pExp = (a + 0.5) / (a + b + 1);
  const pNo = (c + 0.5) / (c + d + 1);
  return pExp / pNo;
}

// Benjamini-Hochberg: q-value per ogni p-value (stesso ordine dell'input)
export function benjaminiHochberg(ps) {
  const m = ps.length;
  if (!m) return [];
  const idx = ps.map((p, i) => [p, i]).sort((x, y) => x[0] - y[0]);
  const q = new Array(m);
  let prev = 1;
  for (let r = m - 1; r >= 0; r--) {
    const [p, i] = idx[r];
    prev = Math.min(prev, (p * m) / (r + 1));
    q[i] = Math.min(1, prev);
  }
  return q;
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

export function spearman(x, y) {
  const n = x.length;
  if (n < 5) return null;
  const rx = ranks(x);
  const ry = ranks(y);
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i] - mx) * (ry[i] - my);
    dx += (rx[i] - mx) ** 2;
    dy += (ry[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// ---------------------------------------------------------------------
//  Preparazione
// ---------------------------------------------------------------------

export const isBad = (e) => e.bristol === 6 || e.bristol === 7;

export function prepare(entries) {
  const events = entries
    .filter((e) => e.kind === 'stool')
    .map((e) => ({ ...e, ts: timestamp(e.date, e.time), bad: isBad(e) }))
    .sort((a, b) => a.ts - b.ts)
    .map((e, i) => ({ ...e, i }));

  const meals = entries
    .filter((e) => e.kind === 'meal' && e.foods && e.foods.length)
    .map((e) => ({ ...e, ts: timestamp(e.date, e.time) }))
    .sort((a, b) => a.ts - b.ts);

  const itemMeals = {};
  const itemIsCategory = {};
  const itemType = {};
  const itemLabel = {};
  const catMembers = {};
  meals.forEach((m) => {
    const seen = new Set();
    // come si è mangiato: scelte esplicite, note e orario
    contextOf(m).forEach((c) => {
      const ck = `ctx:${c}`;
      (itemMeals[ck] = itemMeals[ck] || []).push(m.ts);
      itemType[ck] = 'ctx';
      itemLabel[ck] = contextLabel(c);
    });
    m.foods.forEach((f) => {
      const k = normKey(f);
      if (!k || seen.has(k)) return;
      seen.add(k);
      (itemMeals[k] = itemMeals[k] || []).push(m.ts);
      itemLabel[k] = f;
      itemType[k] = 'food';
      categoriesOf(f).forEach((c) => {
        const ck = `cat:${c}`;
        (catMembers[ck] = catMembers[ck] || new Set()).add(k);
        if (seen.has(ck)) return;
        seen.add(ck);
        (itemMeals[ck] = itemMeals[ck] || []).push(m.ts);
        itemIsCategory[ck] = true;
        itemType[ck] = 'cat';
        itemLabel[ck] = CATEGORIES[c].label;
      });
    });
  });

  return { events, meals, itemMeals, itemIsCategory, itemType, itemLabel, catMembers };
}

// Ritardo minimo (ore) tra un evento e l'ultimo pasto con l'item nelle 48 h prima
function minLagHours(eventTs, mealTsList) {
  let best = null;
  for (const t of mealTsList) {
    const lag = (eventTs - t) / H;
    if (lag >= 0 && lag <= MAX_H && (best === null || lag < best)) best = lag;
  }
  return best;
}

// ---------------------------------------------------------------------
//  Descrittive
// ---------------------------------------------------------------------

export function coverage(entries) {
  const days = new Set(entries.map((e) => e.date));
  const stool = entries.filter((e) => e.kind === 'stool');
  const checkins = entries.filter((e) => e.kind === 'day');
  const noStoolDays = new Set(checkins.filter((e) => e.noStool).map((e) => e.date));
  const stoolDays = new Set(stool.map((e) => e.date));
  const sorted = [...days].sort();
  return {
    days: days.size,
    stoolDays: stoolDays.size,
    gutDays: new Set([...stoolDays, ...noStoolDays]).size,
    mealDays: new Set(entries.filter((e) => e.kind === 'meal').map((e) => e.date)).size,
    checkinDays: new Set(checkins.map((e) => e.date)).size,
    events: stool.length,
    badEvents: stool.filter(isBad).length,
    first: sorted[0] || null,
    last: sorted[sorted.length - 1] || null,
  };
}

export function bristolDistribution(entries) {
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  entries.forEach((e) => {
    if (e.kind === 'stool') dist[e.bristol] += 1;
  });
  return dist;
}

// Settimane ISO (da lunedì), continue: anche quelle vuote compaiono
export function weeklyFrequency(entries, n = 8, today = todayISO()) {
  const stool = entries.filter((e) => e.kind === 'stool');
  const out = [];
  let ws = weekStartISO(today);
  for (let k = 0; k < n; k++) {
    out.unshift({ start: ws, label: formatShort(ws), total: 0, bad: 0 });
    ws = shiftISO(ws, -7);
  }
  const byStart = new Map(out.map((w) => [w.start, w]));
  stool.forEach((e) => {
    const w = byStart.get(weekStartISO(e.date));
    if (!w) return;
    w.total += 1;
    if (isBad(e)) w.bad += 1;
  });
  const firstWithData = out.findIndex((w) => w.total > 0);
  return firstWithData < 0 ? [] : out.slice(firstWithData);
}

// Intestino per giorno. "Critico" = almeno un tipo 6–7 oppure ≥ 3 evacuazioni.
// I giorni con check-in "nessuna evacuazione" contano come giorni normali.
export function gutByDay(entries) {
  const gut = {};
  entries.forEach((e) => {
    if (e.kind !== 'stool') return;
    const g = (gut[e.date] = gut[e.date] || { score: 0, count: 0, bad: false, worst: 0 });
    g.score += Math.max(0, e.bristol - 4);
    g.count += 1;
    g.worst = Math.max(g.worst, e.bristol);
    if (isBad(e)) g.bad = true;
  });
  Object.values(gut).forEach((g) => {
    g.score += Math.max(0, g.count - 2);
    if (g.count >= 3) g.bad = true;
  });
  entries.forEach((e) => {
    if (e.kind === 'day' && e.noStool && !gut[e.date]) {
      gut[e.date] = { score: 0, count: 0, bad: false, worst: 0 };
    }
  });
  return gut;
}

export function psyByDay(entries) {
  const acc = {};
  entries.forEach((e) => {
    if (e.kind !== 'day') return;
    const p = (acc[e.date] = acc[e.date] || { stress: [], mood: [], sleep: [], water: [], activity: [], work: false });
    if (e.stress) p.stress.push(e.stress);
    if (e.water) p.water.push(e.water);
    if (e.activity !== null && e.activity !== undefined) p.activity.push(e.activity);
    if (e.mood) p.mood.push(e.mood);
    if (e.sleep) p.sleep.push(e.sleep);
    if (e.workIssues) p.work = true;
  });
  const psy = {};
  Object.entries(acc).forEach(([d, p]) => {
    psy[d] = { stress: mean(p.stress), mood: mean(p.mood), sleep: mean(p.sleep), water: mean(p.water), activity: mean(p.activity), work: p.work };
  });
  return psy;
}

// ---------------------------------------------------------------------
//  Cibi e categorie
// ---------------------------------------------------------------------

function table(events, isExposed) {
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  const expDays = new Set();
  events.forEach((ev) => {
    if (isExposed(ev)) {
      expDays.add(ev.date);
      if (ev.bad) a++;
      else b++;
    } else if (ev.bad) c++;
    else d++;
  });
  return { a, b, c, d, exposed: a + b, notExposed: c + d, exposedDays: expDays.size };
}

function grade(row) {
  if (row.exposedDays < 3 || row.exposed < 3 || row.notExposed < 2) return 'insufficiente';
  if (row.q <= 0.2 && row.p < 0.05 && row.rr >= 2 && row.a >= 3) return 'forte';
  // "moderata" richiede anche la correzione per test multipli: senza, con
  // decine di cibi testati qualche p < 0,1 esce sempre per caso
  if (row.p < 0.1 && row.q <= 0.4 && row.rr >= 1.5 && row.a >= 2) return 'moderata';
  if (row.p < 0.1 && row.rr >= 1.5 && row.a >= 2) return 'debole';
  if (row.rr >= 1.3 && row.a >= 2) return 'debole';
  return 'nessuna';
}

const byGrade = (x, y) => GRADE_ORDER[y.grade] - GRADE_ORDER[x.grade] || x.p - y.p || y.rr - x.rr;

export function suspectFoods(entries, prep = prepare(entries)) {
  const { events, itemMeals, itemIsCategory, itemType, itemLabel, catMembers } = prep;
  if (events.length < 3) return [];

  // Una categoria con un solo cibo duplicherebbe la riga del cibo
  const items = Object.keys(itemMeals).filter(
    (it) => !itemIsCategory[it] || (catMembers[it] && catMembers[it].size >= 2)
  );

  const lagOf = {};
  items.forEach((item) => {
    const m = new Map();
    events.forEach((ev) => {
      const lag = minLagHours(ev.ts, itemMeals[item]);
      if (lag !== null) m.set(ev.i, lag);
    });
    lagOf[item] = m;
  });
  const primaryExposed = (item) =>
    new Set([...lagOf[item].entries()].filter(([, lag]) => lag <= PRIMARY_H).map(([i]) => i));

  const rows = items.map((item) => {
    const lags = lagOf[item];
    const overall = table(events, (ev) => lags.has(ev.i) && lags.get(ev.i) <= PRIMARY_H);
    const byWindow = WINDOWS.map((w) => {
      // esposti nella finestra; controlli = eventi senza l'item nelle 48 h
      const subset = events.filter((ev) => {
        const lag = lags.get(ev.i);
        return lag === undefined || (lag >= w.from && lag < w.to);
      });
      const t = table(subset, (ev) => lags.has(ev.i));
      return { ...w, ...t, rr: relativeRisk(t.a, t.b, t.c, t.d), p: fisherGreater(t.a, t.b, t.c, t.d) };
    });
    const bestWindow = byWindow.filter((w) => w.a >= 2).sort((x, y) => x.p - y.p || y.rr - x.rr)[0] || null;
    const total = overall.exposed + overall.notExposed;
    const row = {
      item,
      label: itemLabel[item],
      type: itemType[item],
      isCategory: !!itemIsCategory[item],
      isContext: itemType[item] === 'ctx',
      isFodmap: !!itemIsCategory[item] && FODMAP_GROUPS.includes(item.slice(4)),
      members: itemIsCategory[item] ? [...catMembers[item]].map((k) => itemLabel[k]) : null,
      ...overall,
      rr: relativeRisk(overall.a, overall.b, overall.c, overall.d),
      p: fisherGreater(overall.a, overall.b, overall.c, overall.d),
      consistency: overall.exposed ? overall.a / overall.exposed : 0,
      baseline: overall.notExposed ? overall.c / overall.notExposed : null,
      share: total ? overall.exposed / total : 0,
      bestWindow,
      notes: [],
    };
    if (row.share >= 0.85 && overall.exposed >= 5) {
      row.ubiquitous = true;
      row.notes.push('Lo mangi quasi sempre: mancano giornate di confronto. Per valutarlo serve toglierlo per qualche giorno.');
    }
    return row;
  });

  // Correzione per test multipli sulle righe valutabili
  const testable = rows.filter((r) => r.exposedDays >= 3 && r.exposed >= 3 && r.notExposed >= 2);
  const qs = benjaminiHochberg(testable.map((r) => r.p));
  testable.forEach((r, i) => {
    r.q = qs[i];
  });
  rows.forEach((r) => {
    if (r.q === undefined) r.q = 1;
    r.grade = grade(r);
  });

  // Cibi con esposizioni IDENTICHE (mangiati sempre insieme): una riga sola
  const groups = new Map();
  rows.forEach((r) => {
    const sig = `${r.type}|${[...primaryExposed(r.item)].sort((x, y) => x - y).join(',')}`;
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig).push(r);
  });
  const merged = new Set();
  groups.forEach((list) => {
    if (list.length < 2 || list[0].exposed < 2) return;
    const [head, ...rest] = list;
    head.baseLabel = head.label;
    head.label = [head.label, ...rest.map((x) => x.label)].join(' + ');
    head.together = true;
    head.notes.unshift('Registrati sempre insieme: per separarli servono pasti con uno solo di questi.');
    rest.forEach((x) => merged.add(x.item));
  });
  for (let i = rows.length - 1; i >= 0; i--) if (merged.has(rows[i].item)) rows.splice(i, 1);

  // Cibi co-occorrenti (escludendo quelli onnipresenti, che non sono
  // un confronto informativo, e quelli senza alcun segnale)
  rows.filter((r) => GRADE_ORDER[r.grade] >= 3).forEach((r) => {
    const mine = primaryExposed(r.item);
    rows.forEach((o) => {
      if (o.item === r.item || o.type !== r.type || o.ubiquitous) return;
      if (GRADE_ORDER[o.grade] < 2) return;
      const other = primaryExposed(o.item);
      const inter = [...mine].filter((i) => other.has(i)).length;
      const union = new Set([...mine, ...other]).size;
      if (!union || inter / union < 0.6) return;
      const sub = events.filter((ev) => !other.has(ev.i));
      const t = table(sub, (ev) => mine.has(ev.i));
      if (t.exposed < 2) {
        r.notes.push(`Compare quasi sempre insieme a "${o.label}": servono pasti con uno solo dei due per distinguerli.`);
      } else if (relativeRisk(t.a, t.b, t.c, t.d) < 1.3) {
        r.notes.push(`Senza "${o.label}" l’effetto sparisce: il vero sospetto potrebbe essere "${o.label}".`);
      } else {
        r.notes.push(`L’effetto resta anche nei pasti senza "${o.label}".`);
      }
    });
  });

  const sorted = rows.filter((r) => r.exposed >= 2).sort(byGrade);

  // Mantel-Haenszel rispetto ai sospetti principali (il cibo più forte e la
  // categoria più forte): un cibo che "va male" solo perché mangiato negli
  // stessi giorni del vero colpevole viene ricalcolato a parità di esposizione.
  const adjusters = [
    sorted.find((r) => r.type === 'food' && GRADE_ORDER[r.grade] >= 3),
    sorted.find((r) => r.type === 'cat' && GRADE_ORDER[r.grade] >= 3),
  ].filter(Boolean);
  const mh = (mine, adjExp) => {
    let num = 0;
    let den = 0;
    [true, false].forEach((inAdj) => {
      const t = table(events.filter((ev) => adjExp.has(ev.i) === inAdj), (ev) => mine.has(ev.i));
      const n = t.a + t.b + t.c + t.d;
      if (!n) return;
      num += (t.a * (t.c + t.d)) / n;
      den += (t.c * (t.a + t.b)) / n;
    });
    return den ? num / den : null;
  };
  const related = (r, adj) => {
    const lbl = (x) => x.baseLabel || x.label;
    if (adj.isCategory && r.type === 'food') return categoriesOf(lbl(r)).includes(adj.item.slice(4));
    if (r.isCategory && adj.type === 'food') return categoriesOf(lbl(adj)).includes(r.item.slice(4));
    if (r.isCategory && adj.isCategory) return false;
    return false;
  };
  if (adjusters.length) {
    const adjExp = adjusters.map((a) => primaryExposed(a.item));
    sorted.forEach((r) => {
      if (adjusters.includes(r) || GRADE_ORDER[r.grade] < 2) return;
      const mine = primaryExposed(r.item);
      let worst = null;
      adjusters.forEach((a, k) => {
        if (related(r, a)) return;
        const v = mh(mine, adjExp[k]);
        if (v !== null && (worst === null || v < worst.v)) worst = { v, a };
      });
      if (!worst) return;
      r.adjustedRR = worst.v;
      if (worst.v < 1.3 && r.rr >= 1.3) {
        r.notes.push(`A parità di "${worst.a.baseLabel || worst.a.label}" l’effetto sparisce (rischio aggiustato ×${dec(worst.v, 1)}): probabilmente è una coincidenza di giorni.`);
        if (GRADE_ORDER[r.grade] >= 3) r.grade = 'debole';
      }
    });
    sorted.sort(byGrade);
  }
  return sorted;
}

// ---------------------------------------------------------------------
//  Stress, umore, sonno, lavoro
// ---------------------------------------------------------------------

function rrFromDays(days, gut, isExp, isCtrl) {
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  days.forEach((day) => {
    const g = gut[day];
    if (isExp(day)) {
      if (g.bad) a++;
      else b++;
    } else if (isCtrl(day)) {
      if (g.bad) c++;
      else d++;
    }
  });
  return { a, b, c, d, rr: relativeRisk(a, b, c, d), p: fisherGreater(a, b, c, d), n: a + b + c + d };
}

export function stressAnalysis(entries, gut = gutByDay(entries), psy = psyByDay(entries)) {
  const gutDays = Object.keys(gut);
  const pair = (getX, shift = 0) => {
    const xs = [];
    const ys = [];
    gutDays.forEach((d) => {
      const p = psy[shiftISO(d, shift)];
      const v = p ? getX(p) : null;
      if (v !== null && v !== undefined) {
        xs.push(v);
        ys.push(gut[d].score);
      }
    });
    return { rho: spearman(xs, ys), n: xs.length };
  };
  const same = pair((p) => p.stress);
  const lag1 = pair((p) => p.stress, -1);
  const mood = pair((p) => p.mood);
  const sleep = pair((p) => p.sleep);

  // Direzione inversa: intestino di ieri → stress di oggi
  const rx = [];
  const ry = [];
  Object.keys(psy).forEach((d) => {
    const g = gut[shiftISO(d, -1)];
    if (g && psy[d].stress !== null) {
      rx.push(g.score);
      ry.push(psy[d].stress);
    }
  });

  const withPsy = gutDays.filter((d) => psy[d]);
  const stressRR = rrFromDays(withPsy, gut, (d) => psy[d].stress >= 4, (d) => psy[d].stress !== null && psy[d].stress <= 2);
  const workRR = rrFromDays(withPsy, gut, (d) => psy[d].work, (d) => !psy[d].work);
  const sleepRR = rrFromDays(withPsy, gut, (d) => psy[d].sleep !== null && psy[d].sleep <= 2, (d) => psy[d].sleep !== null && psy[d].sleep >= 4);
  const waterRR = rrFromDays(withPsy, gut, (d) => psy[d].water !== null && psy[d].water < 1.5, (d) => psy[d].water !== null && psy[d].water >= 2);
  const activityRR = rrFromDays(withPsy, gut, (d) => psy[d].activity !== null && psy[d].activity < 0.5, (d) => psy[d].activity !== null && psy[d].activity >= 1);

  const group = (bad) => {
    const days = withPsy.filter((d) => gut[d].bad === bad);
    const vals = (k) => days.map((d) => psy[d][k]).filter((v) => v !== null);
    return {
      days: days.length,
      avgStress: mean(vals('stress')),
      avgMood: mean(vals('mood')),
      avgSleep: mean(vals('sleep')),
      workPct: days.length ? days.filter((d) => psy[d].work).length / days.length : null,
    };
  };

  return {
    n: same.n,
    rhoSameDay: same.rho,
    rhoLag1: lag1.rho,
    nLag1: lag1.n,
    rhoReverse: spearman(rx, ry),
    nReverse: rx.length,
    rhoMood: mood.rho,
    nMood: mood.n,
    rhoSleep: sleep.rho,
    nSleep: sleep.n,
    stressRR,
    workRR,
    sleepRR,
    waterRR,
    activityRR,
    badDays: group(true),
    normalDays: group(false),
  };
}

export function foodStressInteraction(prep, psy, item) {
  const { events, itemMeals } = prep;
  if (!itemMeals[item]) return null;
  const exposed = new Set();
  events.forEach((ev) => {
    const lag = minLagHours(ev.ts, itemMeals[item]);
    if (lag !== null && lag <= PRIMARY_H) exposed.add(ev.i);
  });
  const calc = (f) => {
    const t = table(events.filter((ev) => f(psy[ev.date])), (ev) => exposed.has(ev.i));
    return { ...t, rr: relativeRisk(t.a, t.b, t.c, t.d) };
  };
  const high = calc((p) => p && p.stress !== null && p.stress >= 4);
  const low = calc((p) => p && p.stress !== null && p.stress <= 3);
  if (high.exposed < 2 || low.exposed < 2) return null;
  return { high, low };
}

// ---------------------------------------------------------------------
//  FODMAP: carico giornaliero (da ieri alle 12 all'ultima evacuazione)
// ---------------------------------------------------------------------

export function dayWindows(entries) {
  const last = {};
  entries.forEach((e) => {
    if (e.kind !== 'stool') return;
    const t = timestamp(e.date, e.time);
    if (!last[e.date] || t > last[e.date]) last[e.date] = t;
  });
  return (day) => [timestamp(shiftISO(day, -1), '12:00'), last[day] || timestamp(day, '23:59')];
}

// p-value unilaterale approssimato per una correlazione di Spearman positiva
function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const q = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - q : q;
}
export function rhoPValue(r, n) {
  if (r === null || n < 8) return 1;
  const tStat = r * Math.sqrt((n - 2) / Math.max(1e-9, 1 - r * r));
  return 1 - normCdf(tStat);
}

const LOADW = { alto: 2, moderato: 1, stimato: 1 };

// Dose-risposta: i giorni con PIÙ carico vanno peggio di quelli con meno?
// Funziona anche quando un alimento si mangia quasi ogni giorno (pane,
// pasta), caso in cui il confronto "mangiato sì / no" è impossibile.
function doseResponse(days, getLoad) {
  const xs = days.map(getLoad);
  if (new Set(xs).size < 2) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length / 3)];
  const q2 = sorted[Math.floor((2 * sorted.length) / 3)];
  const lowDays = days.filter((d, i) => xs[i] <= q1);
  let highDays = days.filter((d, i) => xs[i] > q2);
  if (!highDays.length) highDays = days.filter((d, i) => xs[i] > q1);
  const hb = highDays.filter((d) => d.bad).length;
  const lb = lowDays.filter((d) => d.bad).length;
  const rho = spearman(xs, days.map((d) => d.score));
  return {
    thresholds: [q1, q2],
    high: { days: highDays.length, bad: hb, rate: highDays.length ? hb / highDays.length : null },
    low: { days: lowDays.length, bad: lb, rate: lowDays.length ? lb / lowDays.length : null },
    rr: relativeRisk(hb, highDays.length - hb, lb, lowDays.length - lb),
    p: fisherGreater(hb, highDays.length - hb, lb, lowDays.length - lb),
    rho,
    rhoP: rhoPValue(rho, days.length),
  };
}

// alpha = 0,05 per il carico totale; 0,05/5 per i singoli sottogruppi
// (correzione di Bonferroni: sono 5 test, uno uscirebbe "per caso")
const doseStrong = (r, alpha = 0.05) => !!r &&
  ((r.rr >= 2 && r.p < alpha && r.high.bad >= 3) || (r.rho !== null && r.rho >= 0.25 && r.rhoP < alpha));

export function fodmapAnalysis(entries, gut, prep = prepare(entries)) {
  const win = dayWindows(entries);
  const days = Object.keys(gut).sort().map((d) => {
    const [from, to] = win(d);
    const foods = prep.meals.filter((m) => m.ts >= from && m.ts <= to).flatMap((m) => m.foods);
    const { load, groups } = fodmapLoad(foods);
    const byGroup = {};
    FODMAP_GROUPS.forEach((g) => {
      byGroup[g] = foods.reduce((sum, f) => {
        const fm = fodmapOf(f);
        return sum + (fm.level && fm.level !== 'basso' && fm.groups.includes(g) ? LOADW[fm.level] : 0);
      }, 0);
    });
    return { date: d, load, groups, byGroup, meals: foods.length, bad: gut[d].bad, score: gut[d].score };
  }).filter((d) => d.meals > 0);
  if (days.length < 8) return { ready: false, days: days.length };

  const overall = doseResponse(days, (d) => d.load);
  const groups = FODMAP_GROUPS.map((g) => {
    const r = doseResponse(days, (d) => d.byGroup[g]);
    return { group: g, label: CATEGORIES[g].label, ...(r || {}), testable: !!r, strong: doseStrong(r, 0.05 / FODMAP_GROUPS.length), avg: mean(days.map((d) => d.byGroup[g])) };
  });
  const strongGroups = groups.filter((g) => g.strong).sort((a, b) => (b.rho || 0) - (a.rho || 0));
  return {
    ready: true,
    days: days.length,
    ...overall,
    strong: doseStrong(overall),
    avgLoad: mean(days.map((d) => d.load)),
    groups,
    strongGroups,
  };
}

// ---------------------------------------------------------------------
//  Verdetto
// ---------------------------------------------------------------------

function factorStrength(rr, rhos) {
  const rrSig = rr.p < 0.05 && rr.rr >= 1.5 && rr.a >= 2;
  const rhoStrong = rhos.some(([r, n]) => r !== null && r >= 0.3 && n >= 10);
  const rhoWeak = rhos.some(([r, n]) => r !== null && r >= 0.2 && n >= 7);
  if (rrSig || rhoStrong) return 'forte';
  if (rhoWeak || (rr.rr >= 1.5 && rr.a >= 2)) return 'debole';
  return 'nessuna';
}

export function stressStrength(sa) {
  const s = factorStrength(sa.stressRR, [[sa.rhoSameDay, sa.n], [sa.rhoLag1, sa.nLag1]]);
  const w = factorStrength(sa.workRR, []);
  if (s === 'forte' || w === 'forte') return 'forte';
  if (s === 'debole' || w === 'debole') return 'debole';
  return 'nessuna';
}

export function sleepStrength(sa) {
  // sonno alto = buono, quindi la correlazione "cattiva" è negativa
  return factorStrength(sa.sleepRR, [[sa.rhoSleep === null ? null : -sa.rhoSleep, sa.nSleep]]);
}

const fmtRR = (x) => `×${dec(x, 1)}`;
const pctS = (x) => `${Math.round(x * 100)}%`;
// "l'8%", "l'11%", "l'80%" ma "il 67%": l'articolo segue la pronuncia
const elides = (x) => {
  const n = Math.round(x * 100);
  return n === 1 || n === 11 || String(n).startsWith('8');
};
const isZero = (x) => Math.round(x * 100) === 0;
export const nelPct = (x) => `${isZero(x) ? 'nello ' : elides(x) ? 'nell’' : 'nel '}${pctS(x)}`;
export const ilPct = (x) => `${isZero(x) ? 'lo ' : elides(x) ? 'l’' : 'il '}${pctS(x)}`;

export function foodSentence(f) {
  const what = f.isContext
    ? `Dopo i pasti con “${f.label.toLowerCase()}”`
    : f.isCategory ? `Dopo gli alimenti della categoria "${f.label}"` : `Dopo "${f.label}"`;
  const win = f.bestWindow ? `, soprattutto ${f.bestWindow.label} dopo il pasto (${f.bestWindow.mech})` : '';
  return `${what} le feci sono state molli o liquide ${nelPct(f.consistency)} dei casi (${f.a} su ${f.exposed}), contro ${ilPct(f.baseline || 0)} quando mancano: rischio ${fmtRR(f.rr)}${win}.`;
}

export function verdict(cov, foods, sa, interaction, fodmap = null) {
  if (cov.badEvents < 3 || cov.gutDays < 7) {
    const needDays = Math.max(0, 7 - cov.gutDays);
    const needBad = Math.max(0, 3 - cov.badEvents);
    const parts = [];
    if (needDays) parts.push(`${needDays} ${needDays === 1 ? 'giorno' : 'giorni'} di diario`);
    if (needBad) parts.push(`${needBad} ${needBad === 1 ? 'episodio' : 'episodi'} di feci molli`);
    return {
      code: 'pochi-dati',
      title: 'Ancora presto per conclusioni',
      text: `Mancano ${parts.join(' e ')} prima che i confronti abbiano senso. Registra anche le giornate tranquille: sono loro il termine di paragone.`,
      top: null,
    };
  }

  const sStr = stressStrength(sa);
  const slStr = sleepStrength(sa);
  const top = foods.find((f) => GRADE_ORDER[f.grade] >= 3) || null;
  const fg = fodmap && fodmap.ready && fodmap.strongGroups.length ? fodmap.strongGroups[0] : null;
  const fodmapSentence = fg
    ? ` Conta anche la quantità: nei giorni con più ${fg.label.toLowerCase()} le giornate difficili sono state ${ilPct(fg.high.rate || 0)}, contro ${ilPct(fg.low.rate || 0)} nei giorni con meno (sottogruppo FODMAP).`
    : '';
  const topWeak = foods.find((f) => f.grade === 'debole') || null;

  const parts = [];
  if (sa.stressRR.a + sa.stressRR.c >= 2 && sa.stressRR.rr >= 1.3) parts.push(`nei giorni a stress alto il rischio di una giornata difficile è ${fmtRR(sa.stressRR.rr)} rispetto ai giorni tranquilli`);
  if (sa.rhoLag1 !== null && sa.rhoLag1 >= 0.2) parts.push(`lo stress del giorno prima anticipa le giornate peggiori (ρ = ${dec(sa.rhoLag1, 2)})`);
  else if (sa.rhoSameDay !== null && sa.rhoSameDay >= 0.2) parts.push(`stress e intestino peggiorano negli stessi giorni (ρ = ${dec(sa.rhoSameDay, 2)})`);
  if (sa.workRR.rr >= 1.5 && sa.workRR.a >= 2) parts.push(`i problemi a lavoro aumentano il rischio ${fmtRR(sa.workRR.rr)}`);
  const stressSentence = parts.length ? `${parts.join('; ')}.` : '';
  const sleepSentence = slStr !== 'nessuna' && sa.sleepRR.rr >= 1.3
    ? ` Anche il sonno conta: dopo le notti peggiori il rischio è ${fmtRR(sa.sleepRR.rr)}.`
    : '';

  const reverseDominant = sa.rhoReverse !== null && sa.nReverse >= 10 && sa.rhoReverse >= 0.3 &&
    (sa.rhoLag1 === null || sa.rhoReverse > sa.rhoLag1 + 0.1);
  const reverseNote = reverseDominant
    ? ' Attenzione alla direzione: le giornate intestinali difficili precedono lo stress più di quanto lo stress preceda l’intestino. Potrebbe essere la pancia a stressarti, non il contrario (succede spesso nell’IBS con diarrea).'
    : '';

  const interNote = top && interaction && interaction.high.rr >= 1.5 && interaction.low.rr < 1.3
    ? ` "${top.label}" pesa soprattutto nei giorni stressati (rischio ${fmtRR(interaction.high.rr)}) e quasi per niente in quelli tranquilli (${fmtRR(interaction.low.rr)}): cibo e stress sembrano agire insieme.`
    : '';

  if (top && sStr === 'forte') {
    return { code: 'entrambi', title: 'Cibo e stress, insieme', text: `${foodSentence(top)}${fodmapSentence} In più, ${stressSentence}${interNote}${sleepSentence}${reverseNote}`, top };
  }
  if (top) {
    const stressBit = sStr === 'debole' ? ' Lo stress mostra solo una tendenza debole.' : ' Lo stress non mostra legami rilevanti.';
    return { code: 'cibo', title: `Sospetto principale: ${top.label}`, text: `${foodSentence(top)}${top.notes.length ? ` ${top.notes[0]}` : ''}${fodmapSentence}${stressBit}${interNote}${sleepSentence}`, top };
  }
  if (fg) {
    const stressBit = sStr === 'forte' ? ` In più, ${stressSentence}` : sStr === 'debole' ? ' Lo stress mostra solo una tendenza debole.' : ' Lo stress non mostra legami rilevanti.';
    return {
      code: sStr === 'forte' ? 'entrambi' : 'fodmap',
      title: `Conta la quantità di ${fg.label.split(' (')[0].toLowerCase()}`,
      text: `Nessun singolo cibo spicca, perché lo mangi quasi ogni giorno, ma la dose sì: nei giorni con più ${fg.label.toLowerCase()} le giornate difficili sono state ${ilPct(fg.high.rate || 0)}, contro ${ilPct(fg.low.rate || 0)} nei giorni con meno (rischio ×${dec(fg.rr, 1)}). È un sottogruppo FODMAP: si verifica riducendo la quantità per qualche giorno, con l’esperimento di conferma.${stressBit}${sleepSentence}`,
      top: { item: `cat:${fg.group}`, label: fg.label, isCategory: true, grade: 'moderata', rr: fg.rr },
    };
  }
  if (sStr === 'forte') {
    const weak = topWeak ? ` Un segnale debole c’è per "${topWeak.label}", ma servono più dati.` : '';
    return { code: 'stress', title: 'Il pattern punta sullo stress', text: `Nessun cibo supera la soglia di evidenza, mentre ${stressSentence}${sleepSentence}${reverseNote}${weak}`, top: topWeak };
  }
  if (topWeak || sStr === 'debole' || slStr !== 'nessuna') {
    const food = topWeak ? `${foodSentence(topWeak)} È però un’evidenza debole.` : '';
    const st = sStr === 'debole' ? ' Anche lo stress mostra una tendenza, non ancora solida.' : '';
    return { code: 'debole', title: 'Solo segnali deboli, per ora', text: `${food}${st}${sleepSentence} Con 2–3 settimane in più i segnali deboli si confermano o spariscono.${reverseNote}`.trim(), top: topWeak };
  }
  return {
    code: 'nessuno',
    title: 'Nessun legame solido',
    text: `Né i cibi né lo stress mostrano un legame convincente con le feci molli. La causa potrebbe essere altrove (farmaci, sonno, ciclo, infezioni) o serve ancora tempo. In ogni caso questi dati sono utili al medico.${reverseNote}`,
    top: null,
  };
}

// ---------------------------------------------------------------------
//  Serie per i grafici
// ---------------------------------------------------------------------

export function recentSeries(entries, gut, psy, days = 30, today = todayISO()) {
  const out = [];
  for (let k = days - 1; k >= 0; k--) {
    const d = shiftISO(today, -k);
    const stools = entries
      .filter((e) => e.kind === 'stool' && e.date === d)
      .map((e) => ({ bristol: e.bristol, time: e.time }));
    out.push({ date: d, stools, gut: gut[d] || null, psy: psy[d] || null });
  }
  return out;
}

// ---------------------------------------------------------------------
//  Analisi completa, calcolata una volta sola
// ---------------------------------------------------------------------

export function analyze(entries, today = todayISO()) {
  const prep = prepare(entries);
  const cov = coverage(entries);
  const gut = gutByDay(entries);
  const psy = psyByDay(entries);
  const foods = suspectFoods(entries, prep);
  const sa = stressAnalysis(entries, gut, psy);
  const topFood = foods.find((f) => GRADE_ORDER[f.grade] >= 3);
  const interaction = topFood ? foodStressInteraction(prep, psy, topFood.item) : null;
  const fodmap = fodmapAnalysis(entries, gut, prep);
  const v = verdict(cov, foods, sa, interaction, fodmap);
  return {
    fodmap,
    cov,
    dist: bristolDistribution(entries),
    foods,
    sa,
    weeks: weeklyFrequency(entries, 8, today),
    verdict: v,
    gut,
    psy,
    series: recentSeries(entries, gut, psy, 30, today),
    daysSinceStart: cov.first ? daysBetween(cov.first, today) + 1 : 0,
  };
}
