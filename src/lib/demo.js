// Dati di esempio per esplorare l'app senza dover registrare settimane di
// diario. Contengono un pattern nascosto (latticini + stress alto) che
// l'analisi dovrebbe ritrovare: utile anche come test del motore.

import { shiftISO, timestamp, todayISO, weekdayMon0, hm } from './dates';
import { categoriesOf } from './foods';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BREAKFASTS = [
  ['Cappuccino', 'Cornetto'],
  ['Caffè', 'Biscotti'],
  ['Tè', 'Fette biscottate', 'Marmellata'],
  ['Yogurt', 'Cereali'],
  ['Caffè', 'Latte', 'Biscotti'],
  ['Caffè', 'Fette biscottate'],
];
const LUNCHES = [
  ['Pasta', 'Verdure cotte'],
  ['Riso', 'Pollo'],
  ['Panino', 'Mozzarella'],
  ['Pasta', 'Legumi'],
  ['Verdure crude', 'Uova', 'Pane'],
  ['Riso', 'Pesce', 'Verdure cotte'],
  ['Pasta', 'Formaggi stagionati'],
];
const DINNERS = [
  ['Pesce', 'Patate', 'Verdure cotte'],
  ['Carne rossa', 'Verdure crude'],
  ['Pizza', 'Birra'],
  ['Formaggi freschi', 'Pane', 'Verdure cotte'],
  ['Sushi'],
  ['Pollo', 'Patate'],
  ['Hamburger', 'Fritti', 'Bibite gassate'],
  ['Uova', 'Verdure cotte', 'Pane'],
];
const SNACKS = [['Gelato'], ['Cioccolato'], ['Frutta secca'], ['Caffè'], ['Mela']];

const NOTES_DAY = ['Riunione lunga e tesa', 'Giornata tranquilla', 'Scadenza a lavoro', 'Dormito poco', 'Cena con amici'];

export function generateDemo(today = todayISO(), days = 42, seed = 18) {
  const r = mulberry32(seed);
  // generatore separato per i campi aggiunti dopo (contesto, acqua, movimento):
  // non sposta la sequenza principale, quindi il pattern della demo resta lo stesso
  const r2 = mulberry32(seed + 7919);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const entries = [];
  const lactoseTs = [];
  let stress = 2.5;
  let prevBad = false;
  let n = 0;
  const id = () => `demo-${(n++).toString(36)}`;
  const push = (e) => entries.push({ ...e, id: id(), demo: true, note: e.note || '', createdAt: 0, updatedAt: 0 });

  for (let k = days; k >= 0; k--) {
    const date = shiftISO(today, -k);
    const isToday = k === 0;
    const weekend = weekdayMon0(date) >= 5;
    stress = Math.max(1, Math.min(5, stress * 0.5 + (weekend ? 1.6 : 2.9) * 0.5 + (r() - 0.5) * 2.2));
    const s = Math.round(stress);
    const sleep = Math.max(1, Math.min(5, Math.round(5.2 - s * 0.55 + (r() - 0.5) * 1.6)));
    const mood = Math.max(1, Math.min(5, Math.round(5.4 - s * 0.6 + (r() - 0.5) * 1.4)));

    // pasti del giorno
    const dayMeals = [
      { meal: 'colazione', time: hm(7, 15 + Math.floor(r() * 7) * 5), foods: pick(BREAKFASTS) },
      { meal: 'pranzo', time: hm(13, Math.floor(r() * 9) * 5), foods: pick(LUNCHES) },
    ];
    if (r() < 0.35) dayMeals.push({ meal: 'spuntino', time: hm(16, 30 + Math.floor(r() * 5) * 5), foods: pick(SNACKS) });
    dayMeals.push({ meal: 'cena', time: hm(20, 15 + Math.floor(r() * 8) * 5), foods: pick(DINNERS) });

    const visibleMeals = isToday ? dayMeals.slice(0, 1) : dayMeals.filter(() => r() > 0.06);
    dayMeals.forEach((m) => {
      if (m.foods.some((f) => categoriesOf(f).includes('lattosio'))) lactoseTs.push(timestamp(date, m.time));
    });
    const rushedTs = [];
    visibleMeals.forEach((m) => {
      const context = [];
      if (m.meal === 'pranzo' && s >= 4 && r2() < 0.6) context.push('fretta');
      if (m.meal === 'cena' && r2() < 0.18) context.push('fuori');
      if (m.meal === 'cena' && r2() < 0.15) context.push('abbondante');
      if (context.includes('fretta')) rushedTs.push(timestamp(date, m.time));
      push({ kind: 'meal', date, time: m.time, meal: m.meal, foods: m.foods, context });
    });

    // evacuazioni: il rischio sale con latticini nelle 24 h e con lo stress
    const times = [hm(8, 20 + Math.floor(r() * 6) * 5)];
    if (r() < 0.4) times.push(hm(14, Math.floor(r() * 10) * 5));
    if (isToday) times.length = 1;
    let dayBad = false;
    times.forEach((t) => {
      const ts = timestamp(date, t);
      const lactose = lactoseTs.some((x) => ts - x > 0 && ts - x <= 24 * 3600e3);
      const rushed = rushedTs.some((x) => ts - x > 0 && ts - x <= 3 * 3600e3);
      const p = 0.04 + (lactose ? 0.5 : 0) + (s >= 4 ? 0.3 : 0) + (rushed ? 0.15 : 0) + (sleep <= 2 ? 0.05 : 0) + (prevBad ? 0.05 : 0);
      const bad = r() < p;
      dayBad = dayBad || bad;
      const bristol = bad ? (r() < 0.6 ? 6 : 7) : pick([3, 4, 4, 4, 5, 3, 2]);
      push({
        kind: 'stool',
        date,
        time: t,
        bristol,
        urgency: bad && r() < 0.6,
        pain: bad ? 1 + Math.floor(r() * 2) : 0,
      });
    });
    prevBad = dayBad;

    if (!isToday && r() > 0.08) {
      push({
        kind: 'day',
        date,
        time: '22:00',
        mood,
        stress: s,
        sleep,
        workIssues: !weekend && s >= 4 && r() < 0.6,
        noStool: false,
        water: 1 + Math.floor(r2() * 3),
        activity: weekend ? 1 + Math.floor(r2() * 2) : Math.floor(r2() * 2),
        note: r() < 0.25 ? pick(NOTES_DAY) : '',
      });
    }
  }
  return entries;
}
