// =====================================================================
//  GAMIFICATION
// ---------------------------------------------------------------------
//  Regola d'oro: si premia il REGISTRARE, mai l'esito. Una giornata con
//  feci liquide vale esattamente quanto una perfetta, altrimenti si
//  smetterebbe di segnare i giorni brutti e i dati diventerebbero falsi.
//
//  Tutto è derivato dalle voci (niente punteggi salvati a parte), così
//  modifiche, cancellazioni e importazioni restano sempre coerenti.
//  Le voci di esempio non danno punti.
// =====================================================================

import { todayISO, shiftISO, daysBetween } from './dates';
import { normKey } from './foods';

export const XP = { stool: 10, meal: 10, day: 15, note: 3, completeDay: 25, experiment: 100 };

// Soglia del livello L: 50·L·(L−1) → 0, 100, 300, 600, 1000, 1500, ...
export const levelThreshold = (L) => 50 * L * (L - 1);

export function levelFromXP(xp) {
  let L = 1;
  while (levelThreshold(L + 1) <= xp) L++;
  const from = levelThreshold(L);
  const to = levelThreshold(L + 1);
  return { level: L, from, to, inLevel: xp - from, span: to - from, progress: (xp - from) / (to - from) };
}

export function daysMap(entries) {
  const map = {};
  entries.forEach((e) => {
    const d = (map[e.date] = map[e.date] || { stool: 0, meals: 0, checkin: false, noStool: false, count: 0 });
    d.count += 1;
    if (e.kind === 'stool') d.stool += 1;
    if (e.kind === 'meal') d.meals += 1;
    if (e.kind === 'day') {
      d.checkin = true;
      if (e.noStool) d.noStool = true;
    }
  });
  return map;
}

export function missionsFor(day) {
  const d = day || { stool: 0, meals: 0, checkin: false, noStool: false, count: 0 };
  return [
    {
      key: 'meals',
      title: 'Registra i pasti',
      detail: d.meals >= 2 ? `${d.meals} pasti registrati` : `${d.meals} di 2`,
      done: d.meals >= 2,
      progress: Math.min(1, d.meals / 2),
      action: 'meal',
    },
    {
      key: 'stool',
      title: 'Registra le evacuazioni',
      detail: d.stool ? `${d.stool} ${d.stool === 1 ? 'registrata' : 'registrate'}` : d.noStool ? 'Nessuna oggi' : 'Anche “nessuna” vale',
      done: d.stool > 0 || d.noStool,
      progress: d.stool > 0 || d.noStool ? 1 : 0,
      action: 'stool',
    },
    {
      key: 'checkin',
      title: 'Fai il check-in della giornata',
      detail: d.checkin ? 'Fatto' : 'Umore, stress e sonno',
      done: d.checkin,
      progress: d.checkin ? 1 : 0,
      action: 'day',
    },
  ];
}

const isComplete = (d) => !!d && missionsFor(d).every((m) => m.done);
const isActive = (d) => !!d && (d.checkin || d.count >= 2);

// 0 = niente, 1 = qualche voce, 2 = due missioni su tre, 3 = giornata completa
export function dayStage(d) {
  if (!d || !d.count) return 0;
  const done = missionsFor(d).filter((m) => m.done).length;
  if (done === 3) return 3;
  if (done === 2) return 2;
  return 1;
}

export function streaks(map, today = todayISO()) {
  // serie corrente: se oggi non è ancora "attivo", la serie resta viva da ieri
  let cur = 0;
  let d = isActive(map[today]) ? today : shiftISO(today, -1);
  while (isActive(map[d])) {
    cur++;
    d = shiftISO(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev = null;
  Object.keys(map).sort().forEach((day) => {
    if (!isActive(map[day])) return;
    run = prev && daysBetween(prev, day) === 1 ? run + 1 : 1;
    prev = day;
    best = Math.max(best, run);
  });
  return { current: cur, best: Math.max(best, cur), todayActive: isActive(map[today]) };
}

export function computeXP(entries, map, experiments) {
  let xp = 0;
  entries.forEach((e) => {
    xp += XP[e.kind] || 0;
    if (e.note && e.note.length >= 15) xp += XP.note;
  });
  Object.values(map).forEach((d) => {
    if (isComplete(d)) xp += XP.completeDay;
  });
  xp += experiments.filter((x) => x.status === 'completed').length * XP.experiment;
  return xp;
}

export const BADGES = [
  { key: 'first', title: 'Prima voce', desc: 'Hai iniziato il diario.', icon: 'leaf-outline' },
  { key: 'checkin', title: 'Primo check-in', desc: 'Hai raccontato com’è andata una giornata.', icon: 'moon-outline' },
  { key: 'streak3', title: '3 giorni di fila', desc: 'Tre giorni consecutivi nel diario.', icon: 'flame-outline', target: 3 },
  { key: 'streak7', title: '7 giorni di fila', desc: 'Una settimana senza saltare un giorno.', icon: 'flame', target: 7 },
  { key: 'streak30', title: '30 giorni di fila', desc: 'Un mese intero, giorno dopo giorno.', icon: 'bonfire-outline', target: 30 },
  { key: 'complete7', title: '7 giornate complete', desc: 'Pasti, evacuazioni e check-in, per sette giorni.', icon: 'checkmark-done-outline', target: 7 },
  { key: 'meals50', title: '50 pasti', desc: 'Cinquanta pasti registrati.', icon: 'restaurant-outline', target: 50 },
  { key: 'foods20', title: '20 cibi diversi', desc: 'Più varietà registri, più l’analisi distingue.', icon: 'nutrition-outline', target: 20 },
  { key: 'analysis', title: 'Prime analisi', desc: 'Abbastanza dati per i primi confronti.', icon: 'analytics-outline' },
  { key: 'model', title: 'Modello personale attivo', desc: 'Il modello di previsione si è allenato sui tuoi dati.', icon: 'sparkles-outline' },
  { key: 'experiment', title: 'Esperimento concluso', desc: 'Hai portato a termine un test di conferma.', icon: 'flask-outline' },
  { key: 'report', title: 'Report per il medico', desc: 'Hai esportato il report da portare in visita.', icon: 'document-text-outline' },
];

export function computeBadges({ entries, map, streak, experiments, cov, modelReady, flags }) {
  const meals = entries.filter((e) => e.kind === 'meal');
  const foods = new Set(meals.flatMap((m) => m.foods.map(normKey)));
  const complete = Object.values(map).filter(isComplete).length;
  const progress = {
    first: [entries.length ? 1 : 0, 1],
    checkin: [entries.some((e) => e.kind === 'day') ? 1 : 0, 1],
    streak3: [streak.best, 3],
    streak7: [streak.best, 7],
    streak30: [streak.best, 30],
    complete7: [complete, 7],
    meals50: [meals.length, 50],
    foods20: [foods.size, 20],
    analysis: [cov.gutDays >= 7 && cov.badEvents >= 3 ? 1 : 0, 1],
    model: [modelReady ? 1 : 0, 1],
    experiment: [experiments.some((x) => x.status === 'completed') ? 1 : 0, 1],
    report: [flags && flags.reportExported ? 1 : 0, 1],
  };
  return BADGES.map((b) => {
    const [cur, target] = progress[b.key];
    return { ...b, current: Math.min(cur, target), target, unlocked: cur >= target };
  });
}

export function garden(map, today = todayISO(), n = 14) {
  const out = [];
  for (let k = n - 1; k >= 0; k--) {
    const d = shiftISO(today, -k);
    out.push({ date: d, stage: dayStage(map[d]), isToday: k === 0 });
  }
  return out;
}

export function gameState({ entries, experiments = [], settings, cov, modelReady, today = todayISO() }) {
  // Le voci di esempio contano solo finché non ce ne sono di vere,
  // così la demo mostra un'app "viva" ma non regala punti dopo.
  const realOnly = entries.filter((e) => !e.demo);
  const demo = realOnly.length === 0 && entries.length > 0;
  const real = demo ? entries : realOnly;
  const map = daysMap(real);
  const streak = streaks(map, today);
  const xp = computeXP(real, map, experiments);
  const lvl = levelFromXP(xp);
  const badges = computeBadges({ entries: real, map, streak, experiments, cov, modelReady, flags: settings && settings.flags });
  return {
    demo,
    xp,
    ...lvl,
    streak,
    today: map[today] || null,
    missions: missionsFor(map[today]),
    completeToday: isComplete(map[today]),
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
    garden: garden(map, today),
    totalDays: Object.keys(map).length,
  };
}
