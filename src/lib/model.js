// =====================================================================
//  MODELLO PERSONALE DI PREVISIONE
// ---------------------------------------------------------------------
//  Regressione logistica con regolarizzazione L2, addestrata sul telefono
//  solo con i dati dell'utente. Predice la probabilità che OGGI sia una
//  giornata difficile (almeno un tipo 6–7 o ≥ 3 evacuazioni).
//
//  Usa solo informazioni disponibili durante la giornata:
//    - categorie e cibi frequenti mangiati da ieri alle 12 a ora
//    - stress e problemi a lavoro di ieri
//    - se ieri è stata una giornata difficile (gli episodi tendono a
//      raggrupparsi)
//
//  Validazione onesta: cross-validation a 5 blocchi temporali, confronto
//  con il predittore banale (frequenza di base) tramite Brier skill score
//  e AUC. Se il modello non batte il caso, l'app lo dice.
// =====================================================================

import { shiftISO, timestamp, todayISO } from './dates';
import { categoriesOf, normKey, CATEGORIES, MEAL_CONTEXT, contextOf, fodmapLoad, fodmapOf } from './foods';
import { gutByDay, psyByDay, dayWindows, GRADE_ORDER } from './stats';

export const MIN_DAYS = 14;
const CTX_FEATURE_LABEL = {
  fretta: 'Pasti di fretta',
  abbondante: 'Porzioni abbondanti',
  fuori: 'Pasti fuori casa',
  tardi: 'Pasti molto tardi',
};
const LAMBDA = 4;

function windowStart(day) {
  return timestamp(shiftISO(day, -1), '12:00');
}

function buildFeatureSpace(entries, labelDays) {
  const meals = entries.filter((e) => e.kind === 'meal');
  const catKeys = Object.keys(CATEGORIES);
  // cibi singoli presenti in una quota "informativa" di giornate
  const foodDays = {};
  const foodLabel = {};
  meals.forEach((m) => m.foods.forEach((f) => {
    const k = normKey(f);
    (foodDays[k] = foodDays[k] || new Set()).add(m.date);
    foodLabel[k] = f;
  }));
  const nDays = Math.max(1, labelDays.length);
  // con pochi giorni i singoli cibi aggiungono solo rumore: bastano le categorie
  const maxFoods = nDays >= 45 ? 6 : nDays >= 30 ? 3 : 0;
  const foods = Object.keys(foodDays)
    .filter((k) => {
      const share = foodDays[k].size / nDays;
      return share >= 0.12 && share <= 0.85;
    })
    .sort((a, b) => foodDays[b].size - foodDays[a].size)
    .slice(0, maxFoods);

  const features = [
    ...catKeys.map((c) => ({ key: `cat:${c}`, label: CATEGORIES[c].label, kind: 'cat', c })),
    ...foods.map((k) => ({ key: `food:${k}`, label: foodLabel[k], kind: 'food', k })),
    ...MEAL_CONTEXT.map((c) => ({ key: `ctx:${c.key}`, label: CTX_FEATURE_LABEL[c.key], kind: 'ctx', c: c.key })),
    { key: 'fodmap', label: 'Carico FODMAP alto', kind: 'fodmap' },
    { key: 'stressPrev', label: 'Stress alto ieri', kind: 'psy' },
    { key: 'workPrev', label: 'Problemi a lavoro ieri', kind: 'psy' },
    { key: 'badPrev', label: 'Giornata difficile ieri', kind: 'gut' },
  ];
  // Per l'addestramento i pasti contano solo fino all'ultima evacuazione del
  // giorno: una cena dopo l'ultima evacuazione non può averla causata.
  const lastStool = {};
  entries.forEach((e) => {
    if (e.kind !== 'stool') return;
    const t = timestamp(e.date, e.time);
    if (!lastStool[e.date] || t > lastStool[e.date]) lastStool[e.date] = t;
  });
  return { features, meals, lastStool };
}

function rawVector(day, untilTs, space, gut, psy) {
  const from = windowStart(day);
  const to = untilTs ?? space.lastStool[day] ?? timestamp(day, '23:59');
  const cats = new Set();
  const foods = new Set();
  const ctx = new Set();
  const eaten = [];
  space.meals.forEach((m) => {
    const t = timestamp(m.date, m.time);
    if (t < from || t > to) return;
    contextOf(m).forEach((c) => ctx.add(c));
    m.foods.forEach((f) => {
      eaten.push(f);
      foods.add(normKey(f));
      categoriesOf(f).forEach((c) => cats.add(c));
    });
  });
  const prev = shiftISO(day, -1);
  const p = psy[prev];
  return space.features.map((f) => {
    if (f.kind === 'cat') return cats.has(f.c) ? 1 : 0;
    if (f.kind === 'food') return foods.has(f.k) ? 1 : 0;
    if (f.kind === 'ctx') return ctx.has(f.c) ? 1 : 0;
    if (f.kind === 'fodmap') return fodmapLoad(eaten).load / 4;
    if (f.key === 'stressPrev') return p && p.stress !== null ? (p.stress - 3) / 2 : null;
    if (f.key === 'workPrev') return p ? (p.work ? 1 : 0) : null;
    if (f.key === 'badPrev') return gut[prev] ? (gut[prev].bad ? 1 : 0) : null;
    return 0;
  });
}

// Standardizzazione con imputazione della media per i valori mancanti
function fitScaler(X) {
  const d = X[0].length;
  const mu = new Array(d).fill(0);
  const sd = new Array(d).fill(1);
  for (let j = 0; j < d; j++) {
    const vals = X.map((r) => r[j]).filter((v) => v !== null);
    if (!vals.length) continue;
    mu[j] = vals.reduce((a, b) => a + b, 0) / vals.length;
    const v = vals.reduce((a, b) => a + (b - mu[j]) ** 2, 0) / vals.length;
    sd[j] = v > 1e-9 ? Math.sqrt(v) : 1;
  }
  return { mu, sd };
}
const scale = (row, s) => row.map((v, j) => (v === null ? 0 : (v - s.mu[j]) / s.sd[j]));

const sigmoid = (z) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

// Newton-Raphson (IRLS) con penalità L2 sui pesi, non sull'intercetta
function solve(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / piv;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}

export function fitLogistic(Z, y, lambda = LAMBDA, iters = 25) {
  const d = Z[0].length + 1;
  let w = new Array(d).fill(0);
  const rows = Z.map((r) => [1, ...r]);
  for (let it = 0; it < iters; it++) {
    const g = new Array(d).fill(0);
    const Hm = Array.from({ length: d }, () => new Array(d).fill(0));
    rows.forEach((x, i) => {
      const p = sigmoid(x.reduce((s, v, j) => s + v * w[j], 0));
      const r = p - y[i];
      const wt = Math.max(p * (1 - p), 1e-6);
      for (let j = 0; j < d; j++) {
        g[j] += r * x[j];
        for (let k = j; k < d; k++) Hm[j][k] += wt * x[j] * x[k];
      }
    });
    for (let j = 0; j < d; j++) {
      for (let k = 0; k < j; k++) Hm[j][k] = Hm[k][j];
      if (j > 0) {
        g[j] += lambda * w[j];
        Hm[j][j] += lambda;
      }
    }
    const step = solve(Hm, g);
    let maxStep = 0;
    w = w.map((v, j) => {
      maxStep = Math.max(maxStep, Math.abs(step[j]));
      return v - step[j];
    });
    if (maxStep < 1e-6) break;
  }
  return w;
}

const predictRow = (w, z) => sigmoid(w[0] + z.reduce((s, v, j) => s + v * w[j + 1], 0));

export function auc(scores, labels, groups = null) {
  let wins = 0;
  let pairs = 0;
  scores.forEach((si, i) => {
    if (!labels[i]) return;
    scores.forEach((sj, j) => {
      if (labels[j] || (groups && groups[i] !== groups[j])) return;
      pairs += 1;
      wins += si > sj ? 1 : si === sj ? 0.5 : 0;
    });
  });
  return pairs ? wins / pairs : null;
}

export function trainModel(entries, today = todayISO(), nowTs = Date.now()) {
  const gut = gutByDay(entries);
  const psy = psyByDay(entries);
  const days = Object.keys(gut).filter((d) => d < today).sort();
  const nBad = days.filter((d) => gut[d].bad).length;
  const status = { days: days.length, bad: nBad, needed: MIN_DAYS };
  if (days.length < MIN_DAYS || nBad < 3 || days.length - nBad < 3) {
    return { ready: false, ...status };
  }

  const space = buildFeatureSpace(entries, days);
  const X = days.map((d) => rawVector(d, null, space, gut, psy));
  const y = days.map((d) => (gut[d].bad ? 1 : 0));

  // Cross-validation a blocchi temporali contigui
  const K = Math.min(5, Math.floor(days.length / 4));
  const preds = new Array(days.length);
  const baseP = new Array(days.length);
  const foldOf = new Array(days.length);
  for (let k = 0; k < K; k++) {
    const lo = Math.floor((k * days.length) / K);
    const hi = Math.floor(((k + 1) * days.length) / K);
    for (let i = lo; i < hi; i++) foldOf[i] = k;
    const trI = days.map((_, i) => i).filter((i) => i < lo || i >= hi);
    const trY = trI.map((i) => y[i]);
    const rate = (trY.reduce((a, b) => a + b, 0) + 0.5) / (trY.length + 1);
    if (trY.every((v) => v === trY[0])) {
      for (let i = lo; i < hi; i++) {
        preds[i] = rate;
        baseP[i] = rate;
      }
      continue;
    }
    const sc = fitScaler(trI.map((i) => X[i]));
    const w = fitLogistic(trI.map((i) => scale(X[i], sc)), trY);
    for (let i = lo; i < hi; i++) {
      preds[i] = predictRow(w, scale(X[i], sc));
      baseP[i] = rate;
    }
  }
  const brier = y.reduce((s, v, i) => s + (preds[i] - v) ** 2, 0) / y.length;
  const brierBase = y.reduce((s, v, i) => s + (baseP[i] - v) ** 2, 0) / y.length;
  const skill = brierBase > 0 ? 1 - brier / brierBase : 0;
  // AUC calcolata solo tra coppie dello STESSO blocco: mettere insieme i
  // blocchi introduce un artefatto (ogni blocco ha un'intercetta diversa)
  // che con pochi dati spinge l'AUC sotto 0,5 anche senza alcun errore.
  const a = auc(preds, y, foldOf);
  const quality = skill > 0.05 && a !== null && a >= 0.65 ? 'buona' : a !== null && a >= 0.6 && skill > 0 ? 'parziale' : 'scarsa';

  // Modello finale su tutti i giorni
  const sc = fitScaler(X);
  const w = fitLogistic(X.map((r) => scale(r, sc)), y);
  const weights = space.features
    .map((f, j) => ({ ...f, w: w[j + 1] }))
    .sort((p, q) => Math.abs(q.w) - Math.abs(p.w));

  // Previsione per oggi con i dati registrati finora
  const rawToday = rawVector(today, nowTs, space, gut, psy);
  const zToday = scale(rawToday, sc);
  const pToday = predictRow(w, zToday);
  // Si mostrano solo i fattori PRESENTI oggi che spingono il rischio in su
  // (non "non hai mangiato X", che sarebbe fuorviante)
  const contrib = space.features
    .map((f, j) => ({ label: f.label, value: w[j + 1] * zToday[j], present: rawToday[j] !== null && rawToday[j] > 0 }))
    .filter((c) => c.present && c.value > 0.1)
    .sort((p, q) => q.value - p.value)
    .slice(0, 3);
  const baseRate = y.reduce((s, v) => s + v, 0) / y.length;

  return {
    ready: true,
    ...status,
    quality,
    skill,
    auc: a,
    brier,
    baseRate,
    today: { p: pToday, contrib, ratio: baseRate > 0 ? pToday / baseRate : null },
    weights: weights.filter((f) => Math.abs(f.w) > 0.05).slice(0, 6),
  };
}

// =====================================================================
//  COSA PESA DI PIÙ: CIBO O STRESS?
// ---------------------------------------------------------------------
//  Sui giorni con dati su intestino E stress si stima un modello logistico
//  con due blocchi di fattori:
//    cibo   = i sospetti principali (fino a 3) + carico FODMAP
//    stress = stress di oggi e di ieri, problemi a lavoro, sonno
//  Il peso di un blocco è quanto peggiora la spiegazione dei giorni
//  difficili (devianza) togliendolo dal modello completo. La parte che i
//  due blocchi spiegano solo insieme resta "condivisa".
// =====================================================================

// Devianza fuori campione: ogni giorno viene previsto da un modello che non
// l'ha visto (blocchi temporali contigui). Così un blocco di fattori "pesa"
// solo se migliora davvero la previsione, non perché si adatta al rumore.
function cvDeviance(Z, y, cols, K = 5) {
  const n = y.length;
  let dev = 0;
  for (let k = 0; k < K; k++) {
    const lo = Math.floor((k * n) / K);
    const hi = Math.floor(((k + 1) * n) / K);
    const tr = [];
    for (let i = 0; i < n; i++) if (i < lo || i >= hi) tr.push(i);
    const trY = tr.map((i) => y[i]);
    const rate = Math.min(0.97, Math.max(0.03, (trY.reduce((a, b) => a + b, 0) + 0.5) / (trY.length + 1)));
    let w = null;
    if (cols.length && !trY.every((v) => v === trY[0])) {
      w = fitLogistic(tr.map((i) => cols.map((j) => Z[i][j])), trY);
    }
    for (let i = lo; i < hi; i++) {
      const p = w ? predictRow(w, cols.map((j) => Z[i][j])) : rate;
      const pc = Math.min(0.97, Math.max(0.03, p));
      dev += -2 * (y[i] ? Math.log(pc) : Math.log(1 - pc));
    }
  }
  return dev;
}

export function weighFactors(entries, analysis) {
  const gut = analysis.gut;
  const psy = analysis.psy;
  const days = Object.keys(gut).filter((d) => psy[d] && psy[d].stress !== null).sort();
  const nBad = days.filter((d) => gut[d].bad).length;
  if (days.length < MIN_DAYS || nBad < 3 || days.length - nBad < 3) {
    return { ready: false, days: days.length, needed: MIN_DAYS };
  }
  // solo sospetti con evidenza almeno moderata: i segnali deboli sono rumore
  let suspects = analysis.foods.filter((f) => !f.isContext && !f.ubiquitous && GRADE_ORDER[f.grade] >= 3).slice(0, 3);
  const vt = analysis.verdict && analysis.verdict.top;
  const strongDose = analysis.fodmap && analysis.fodmap.strongGroups ? analysis.fodmap.strongGroups : [];
  const win = dayWindows(entries);
  const meals = entries.filter((e) => e.kind === 'meal').map((m) => ({ ...m, ts: timestamp(m.date, m.time) }));
  const exposed = (d, item) => {
    const [from, to] = win(d);
    return meals.some((m) => m.ts >= from && m.ts <= to && m.foods.some((f) => (
      item.startsWith('cat:') ? categoriesOf(f).includes(item.slice(4)) : normKey(f) === item
    )));
  };
  const eatenOn = (d) => {
    const [from, to] = win(d);
    return meals.filter((m) => m.ts >= from && m.ts <= to).flatMap((m) => m.foods);
  };
  const loadOf = (d) => fodmapLoad(eatenOn(d)).load;
  // i sottogruppi FODMAP con un effetto dose entrano nel blocco "cibo"
  const doseGroups = strongDose.slice(0, 2).map((g) => g.group);
  if (!suspects.length && !doseGroups.length) {
    suspects = analysis.foods.filter((f) => !f.isContext && !f.ubiquitous && f.exposed >= 3).slice(0, 2);
  }
  const groupLoad = (d, g) => eatenOn(d).reduce((sum, f) => {
    const fm = fodmapOf(f);
    return sum + (fm.level && fm.level !== 'basso' && fm.groups.includes(g) ? (fm.level === 'alto' ? 2 : 1) : 0);
  }, 0);

  const X = days.map((d) => {
    const prev = psy[shiftISO(d, -1)];
    return [
      ...suspects.map((f) => (exposed(d, f.item) ? 1 : 0)),
      loadOf(d) / 4,
      ...doseGroups.map((g) => groupLoad(d, g) / 4),
      (psy[d].stress - 3) / 2,
      prev && prev.stress !== null ? (prev.stress - 3) / 2 : null,
      psy[d].work ? 1 : 0,
      psy[d].sleep !== null ? (3 - psy[d].sleep) / 2 : null,
    ];
  });
  const y = days.map((d) => (gut[d].bad ? 1 : 0));
  const sc = fitScaler(X);
  const Z = X.map((r) => scale(r, sc));
  const nf = suspects.length + 1 + doseGroups.length;
  const foodCols = Array.from({ length: nf }, (_, j) => j);
  const stressCols = [nf, nf + 1, nf + 2, nf + 3];
  const D0 = cvDeviance(Z, y, []);
  const Dfull = cvDeviance(Z, y, [...foodCols, ...stressCols]);
  const Dfood = cvDeviance(Z, y, foodCols); // solo cibo
  const Dstress = cvDeviance(Z, y, stressCols); // solo stress
  // contributo di un blocco = guadagno rispetto al modello senza di esso,
  // misurato sia aggiungendolo al nulla sia aggiungendolo all'altro blocco
  const gainFood = Math.max(0, ((D0 - Dfood) + (Dstress - Dfull)) / 2);
  const gainStress = Math.max(0, ((D0 - Dstress) + (Dfood - Dfull)) / 2);
  const uniqueFood = gainFood;
  const uniqueStress = gainStress;
  const explained = Math.max(0, D0 - Math.min(Dfull, Dfood, Dstress));
  const shared = 0;
  const totalU = uniqueFood + uniqueStress;
  const foodShare = totalU > 0 ? uniqueFood / totalU : 0.5;
  const r2 = D0 > 0 ? explained / D0 : 0;

  // Griglia 2×2 con il colpevole del verdetto (o la dose FODMAP) e lo stress alto
  // la dose si usa solo se il colpevole è stato trovato con la dose (cioè non
  // è già un sospetto del confronto "mangiato sì / no")
  let doseTop = vt && vt.item && vt.item.startsWith('cat:') && doseGroups.includes(vt.item.slice(4)) &&
    !suspects.some((f) => f.item === vt.item) ? vt.item.slice(4) : null;
  // nessun sospetto "sì/no" ma un effetto dose: la griglia usa la dose
  if (!doseTop && !suspects.length && doseGroups.length) doseTop = doseGroups[0];
  const top = doseTop ? null : (vt && suspects.find((f) => f.item === vt.item)) || suspects[0];
  const loads = doseTop ? days.map((d) => groupLoad(d, doseTop)) : null;
  const median = loads ? [...loads].sort((a, b) => a - b)[Math.floor(loads.length / 2)] : null;
  const cells = { none: [0, 0], food: [0, 0], stress: [0, 0], both: [0, 0] };
  days.forEach((d, i) => {
    const prev = psy[shiftISO(d, -1)];
    const hiStress = psy[d].stress >= 4 || (prev && prev.stress !== null && prev.stress >= 4) || psy[d].work;
    const f = doseTop ? loads[i] > median : top ? exposed(d, top.item) : false;
    const key = f && hiStress ? 'both' : f ? 'food' : hiStress ? 'stress' : 'none';
    cells[key][0] += y[i];
    cells[key][1] += 1;
  });
  const grid = Object.fromEntries(Object.entries(cells).map(([k, [bad, n]]) => [k, { bad, n, rate: n ? bad / n : null }]));

  let verdict;
  if (r2 < 0.03 || totalU <= 0) verdict = 'poco';
  else if (foodShare >= 0.65) verdict = 'cibo';
  else if (foodShare <= 0.35) verdict = 'stress';
  else verdict = 'pari';

  return {
    ready: true,
    days: days.length,
    suspects: [...suspects.map((f) => f.baseLabel || f.label), ...doseGroups.map((g) => `quantità di ${CATEGORIES[g].label.toLowerCase()}`)],
    topLabel: doseTop ? CATEGORIES[doseTop].label : top ? (top.baseLabel || top.label) : null,
    gridCon: doseTop ? `con più ${CATEGORIES[doseTop].label.split(' (')[0].split(',')[0].toLowerCase()}` : top ? `con ${(top.baseLabel || top.label).split(' (')[0].toLowerCase()}` : 'con il cibo',
    foodShare,
    stressShare: 1 - foodShare,
    r2,
    verdict,
    grid,
  };
}
