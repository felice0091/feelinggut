// Schema delle voci del diario e normalizzazione dei dati vecchi o importati.
//
//   stool: { bristol 1..7, urgency bool, pain 0..3, blood? bool }
//   meal:  { meal 'colazione'|'pranzo'|'cena'|'spuntino', foods string[], context? string[] }
//   day:   { mood 1..5, stress 1..5, sleep 1..5, workIssues bool, noStool bool,
//            water? 1..3, activity? 0..2 }
//
// Compatibilità: tutti i campi aggiunti dopo la 2.0 (urgency, pain, blood, sleep,
// noStool, context, water, activity) sono facoltativi. Una voce che non li ha
// resta valida e si comporta come prima; nessuna migrazione serve per leggerla.
//   tutte: { id, kind, date 'YYYY-MM-DD', time 'HH:MM', note, createdAt, updatedAt, demo? }

import { isValidISO, isValidHM, minutesOf } from './dates';
import { cleanFoodName, MEAL_CONTEXT } from './foods';

export const KINDS = ['stool', 'meal', 'day'];
export const MEALS = [
  { key: 'colazione', label: 'Colazione' },
  { key: 'pranzo', label: 'Pranzo' },
  { key: 'cena', label: 'Cena' },
  { key: 'spuntino', label: 'Spuntino' },
];
export const mealLabel = (k) => (MEALS.find((m) => m.key === k) || { label: 'Pasto' }).label;

export function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function guessMeal(hmStr) {
  const m = minutesOf(hmStr);
  if (m >= 5 * 60 && m < 11 * 60) return 'colazione';
  if (m >= 11 * 60 + 30 && m < 15 * 60 + 30) return 'pranzo';
  if (m >= 18 * 60 + 30 && m < 23 * 60) return 'cena';
  return 'spuntino';
}

const intIn = (v, lo, hi) => {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null; // Number(null) === 0!
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
};

function cleanFoods(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  list.forEach((f) => {
    if (typeof f !== 'string') return;
    const c = cleanFoodName(f);
    const k = c.toLowerCase();
    if (c && !seen.has(k)) {
      seen.add(k);
      out.push(c);
    }
  });
  return out.slice(0, 40);
}

function base(raw, kind, id) {
  const now = Date.now();
  return {
    id: String(id),
    kind,
    date: raw.date,
    time: isValidHM(raw.time) ? raw.time : '12:00',
    note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 500) : '',
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    ...(raw.demo ? { demo: true } : {}),
  };
}

function asStool(raw, id) {
  const bristol = intIn(raw.bristol, 1, 7);
  if (!bristol) return null;
  return {
    ...base(raw, 'stool', id),
    bristol,
    urgency: !!raw.urgency,
    pain: intIn(raw.pain, 0, 3) ?? 0,
    blood: raw.blood === true,
  };
}

function asMeal(raw, id) {
  const foods = cleanFoods(raw.foods);
  if (!foods.length) return null;
  const time = isValidHM(raw.time) ? raw.time : '12:00';
  const meal = MEALS.some((m) => m.key === raw.meal) ? raw.meal : guessMeal(time);
  const allowed = new Set(MEAL_CONTEXT.map((c) => c.key));
  const context = Array.isArray(raw.context) ? [...new Set(raw.context.filter((c) => allowed.has(c)))] : [];
  return { ...base(raw, 'meal', id), meal, foods, context };
}

function asDay(raw, id) {
  const mood = intIn(raw.mood, 1, 5);
  const stress = intIn(raw.stress, 1, 5);
  const sleep = intIn(raw.sleep, 1, 5);
  const water = intIn(raw.water, 1, 3);
  const activity = intIn(raw.activity, 0, 2);
  if (!mood && !stress && !sleep && water === null && activity === null && !raw.workIssues && !raw.noStool && !raw.note) return null;
  return {
    ...base(raw, 'day', id),
    mood,
    stress,
    sleep,
    water,
    activity,
    workIssues: !!raw.workIssues,
    noStool: !!raw.noStool,
  };
}

// Restituisce 0..3 voci valide a partire da qualunque formato:
//   - v3 (kind stool/meal/day)
//   - v2.0 (kind quick/meal/day)
//   - v1 (nessun kind: evacuazione, cibi e umore nella STESSA voce)
// Le voci v1 vengono separate senza perdere nulla: era il bug per cui
// modificarle cancellava cibi e umore.
export function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || !isValidISO(raw.date)) return [];
  const id = raw.id ? String(raw.id) : `imp-${raw.date}-${raw.time || ''}-${Math.random().toString(36).slice(2, 7)}`;
  const kind = raw.kind === 'quick' ? 'stool' : raw.kind;

  if (KINDS.includes(kind)) {
    const fn = { stool: asStool, meal: asMeal, day: asDay }[kind];
    const e = fn(raw, id);
    return e ? [e] : [];
  }

  // Formato misto (v1)
  const out = [];
  const st = asStool(raw, id);
  if (st) out.push(st);
  const ml = asMeal({ ...raw, note: out.length ? '' : raw.note }, out.length ? `${id}-m` : id);
  if (ml) out.push(ml);
  const dy = asDay({ ...raw, note: out.length ? '' : raw.note }, out.length ? `${id}-d` : id);
  if (dy) out.push(dy);
  return out;
}

export function normalizeAll(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  list.flatMap(normalizeEntry).forEach((e) => {
    if (seen.has(e.id)) return;
    seen.add(e.id);
    out.push(e);
  });
  return out;
}

export function sortEntries(list, dir = 'desc') {
  const s = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return dir === 'desc' ? s.reverse() : s;
}

export const isBadStool = (e) => e.kind === 'stool' && (e.bristol === 6 || e.bristol === 7);
