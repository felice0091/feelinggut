import { shiftISO } from './storage';

// Una voce è "critica" se le feci sono molli (6) o liquide (7)
const isBad = (e) => e.bristol === 6 || e.bristol === 7;
const isNormal = (e) => e.bristol >= 3 && e.bristol <= 5;

// Distribuzione dei tipi di Bristol (1..7) -> conteggi
export function bristolDistribution(entries) {
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  entries.forEach((e) => {
    if (e.bristol) dist[e.bristol] += 1;
  });
  return dist;
}

// Insieme dei giorni con almeno una voce critica
function badDays(entries) {
  const s = new Set();
  entries.forEach((e) => {
    if (isBad(e)) s.add(e.date);
  });
  return s;
}

// Giorni con voci normali e nessuna critica
function normalDays(entries) {
  const bad = badDays(entries);
  const s = new Set();
  entries.forEach((e) => {
    if (isNormal(e) && !bad.has(e.date)) s.add(e.date);
  });
  return s;
}

// CIBI SOSPETTI
// Per ogni cibo: quante volte è stato mangiato, e in quante di quelle occasioni
// c'è stata una voce critica lo stesso giorno o il giorno dopo (lag digestivo).
// Restituisce [{ food, total, badAfter, score }] ordinato per score.
export function suspectFoods(entries) {
  const bad = badDays(entries);
  const foodDays = {}; // food -> Set di giorni in cui è stato mangiato

  entries.forEach((e) => {
    (e.foods || []).forEach((f) => {
      const key = f.trim().toLowerCase();
      if (!key) return;
      if (!foodDays[key]) foodDays[key] = new Set();
      foodDays[key].add(e.date);
    });
  });

  const rows = Object.entries(foodDays).map(([food, days]) => {
    let badAfter = 0;
    days.forEach((day) => {
      if (bad.has(day) || bad.has(shiftISO(day, 1))) badAfter += 1;
    });
    const total = days.size;
    return { food, total, badAfter, score: total > 0 ? badAfter / total : 0 };
  });

  // Servono almeno 2 occorrenze per dire qualcosa di sensato
  return rows
    .filter((r) => r.total >= 2)
    .sort((a, b) => b.score - a.score || b.total - a.total);
}

// STRESS E UMORE
// Confronta stress/umore medi e % di problemi a lavoro
// nei giorni critici vs giorni normali.
export function stressComparison(entries) {
  const bad = badDays(entries);
  const norm = normalDays(entries);

  // Per ogni giorno prendo la media di stress/umore e se c'erano problemi a lavoro
  const dayData = {};
  entries.forEach((e) => {
    if (!dayData[e.date]) dayData[e.date] = { stress: [], mood: [], work: false };
    if (e.stress) dayData[e.date].stress.push(e.stress);
    if (e.mood) dayData[e.date].mood.push(e.mood);
    if (e.workIssues) dayData[e.date].work = true;
  });

  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

  const collect = (daySet) => {
    const stress = [];
    const mood = [];
    let workCount = 0;
    let dayCount = 0;
    daySet.forEach((day) => {
      const d = dayData[day];
      if (!d) return;
      dayCount += 1;
      const s = avg(d.stress);
      const m = avg(d.mood);
      if (s !== null) stress.push(s);
      if (m !== null) mood.push(m);
      if (d.work) workCount += 1;
    });
    return {
      days: dayCount,
      avgStress: avg(stress),
      avgMood: avg(mood),
      workPct: dayCount ? workCount / dayCount : null,
    };
  };

  return { badDays: collect(bad), normalDays: collect(norm) };
}

// FREQUENZA: evacuazioni per settimana (ultime 6 settimane)
export function weeklyFrequency(entries) {
  const withBristol = entries.filter((e) => e.bristol);
  if (!withBristol.length) return [];
  const weeks = {}; // 'YYYY-WW' -> { total, bad }
  withBristol.forEach((e) => {
    const [y, m, d] = e.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    // numero settimana ISO semplificato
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

// VERDETTO: prova a dire se pesa di più il cibo o lo stress.
// È un'euristica indicativa, non una diagnosi.
export function verdict(entries) {
  const foods = suspectFoods(entries);
  const cmp = stressComparison(entries);

  const totalBad = entries.filter(isBad).length;
  if (totalBad < 3) {
    return {
      code: 'pochi-dati',
      text: 'Servono ancora dati: registra almeno 3 episodi di feci molli o liquide (e i giorni normali!) per avere correlazioni sensate.',
    };
  }

  const topFood = foods.find((f) => f.score >= 0.6 && f.badAfter >= 2);
  const stressGap =
    cmp.badDays.avgStress !== null && cmp.normalDays.avgStress !== null
      ? cmp.badDays.avgStress - cmp.normalDays.avgStress
      : 0;
  const workGap =
    cmp.badDays.workPct !== null && cmp.normalDays.workPct !== null
      ? cmp.badDays.workPct - cmp.normalDays.workPct
      : 0;

  const stressSignal = stressGap >= 0.8 || workGap >= 0.3;

  if (topFood && stressSignal) {
    return {
      code: 'entrambi',
      text: `Segnale doppio: "${topFood.food}" è associato a feci molli/liquide nel ${Math.round(topFood.score * 100)}% dei casi, ma nei giorni critici anche lo stress è più alto (+${stressGap.toFixed(1)} punti). Potrebbe essere una combinazione cibo + stress.`,
    };
  }
  if (topFood) {
    return {
      code: 'cibo',
      text: `Il principale sospetto è il cibo: "${topFood.food}" è seguito da feci molli/liquide nel ${Math.round(topFood.score * 100)}% delle volte in cui lo mangi (${topFood.badAfter} su ${topFood.total}). Prova a eliminarlo per 2 settimane e osserva.`,
    };
  }
  if (stressSignal) {
    return {
      code: 'stress',
      text: `Il pattern punta più sullo stress che sul cibo: nei giorni con feci molli/liquide lo stress medio è più alto (+${stressGap.toFixed(1)} punti su 5)${workGap > 0 ? ` e i problemi a lavoro sono più frequenti (+${Math.round(workGap * 100)}%)` : ''}. Nessun cibo mostra una correlazione forte.`,
    };
  }
  return {
    code: 'nessuno',
    text: 'Per ora nessuna correlazione forte, né con un cibo specifico né con lo stress. Continua a registrare: i pattern emergono con il tempo.',
  };
}
