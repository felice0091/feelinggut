// Periodi di calendario, raggruppamenti (giorno / settimana / mese) e
// indicatori clinici del periodo. Le analisi dei sospetti usano sempre tutto
// il diario; questi servono ai grafici e al riassunto "da medico".

import {
  todayISO, shiftISO, weekStartISO, dateFromISO, isoFromDate, daysBetween, formatShort, monthName, minutesOf,
} from './dates';
import { isBad } from './stats';

export const PERIODS = [
  { key: 'week', label: 'Settimana' },
  { key: 'month', label: 'Mese' },
  { key: 'quarter', label: '3 mesi' },
  { key: 'year', label: 'Anno' },
  { key: 'all', label: 'Tutto' },
];

export const UNITS = [
  { key: 'day', label: 'Giorno' },
  { key: 'week', label: 'Settimana' },
  { key: 'month', label: 'Mese' },
];

const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function monthStart(iso) {
  return `${iso.slice(0, 7)}-01`;
}
function addMonths(iso, k) {
  const d = dateFromISO(monthStart(iso));
  d.setMonth(d.getMonth() + k);
  return isoFromDate(d);
}
function monthEnd(iso) {
  const d = dateFromISO(monthStart(iso));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return isoFromDate(d);
}

// Periodo che contiene "anchor"; step sposta di un periodo intero
export function periodRange(kind, anchor, first, today = todayISO()) {
  let start;
  let end;
  let label;
  if (kind === 'week') {
    start = weekStartISO(anchor);
    end = shiftISO(start, 6);
    label = `${formatShort(start)} – ${formatShort(end)}`;
  } else if (kind === 'month') {
    start = monthStart(anchor);
    end = monthEnd(anchor);
    const d = dateFromISO(start);
    label = `${cap(monthName(d.getMonth()))} ${d.getFullYear()}`;
  } else if (kind === 'quarter') {
    end = monthEnd(anchor);
    start = addMonths(anchor, -2);
    const a = dateFromISO(start);
    const b = dateFromISO(end);
    label = `${MESI_BREVI[a.getMonth()]} ${a.getFullYear() !== b.getFullYear() ? `${a.getFullYear()} ` : ''}– ${MESI_BREVI[b.getMonth()]} ${b.getFullYear()}`;
  } else if (kind === 'year') {
    start = `${anchor.slice(0, 4)}-01-01`;
    end = `${anchor.slice(0, 4)}-12-31`;
    label = anchor.slice(0, 4);
  } else {
    start = first || today;
    end = today;
    label = 'Tutto il diario';
  }
  return { kind, start, end: end > today ? today : end, fullEnd: end, label };
}

export function shiftAnchor(kind, anchor, dir) {
  if (kind === 'week') return shiftISO(anchor, 7 * dir);
  if (kind === 'month') return addMonths(anchor, dir);
  if (kind === 'quarter') return addMonths(anchor, 3 * dir);
  if (kind === 'year') return `${Number(anchor.slice(0, 4)) + dir}${anchor.slice(4)}`;
  return anchor;
}

// Il periodo precedente di pari tipo, per il confronto
export function previousRange(range, first) {
  if (range.kind === 'all') return null;
  const prev = periodRange(range.kind, shiftAnchor(range.kind, range.start, -1), first);
  return first && prev.end < first ? null : prev;
}

export function allowedUnits(range) {
  const days = daysBetween(range.start, range.end) + 1;
  return UNITS.filter((u) => (u.key === 'day' ? days <= 92 : u.key === 'week' ? days >= 14 && days <= 800 : days >= 60));
}

export function defaultUnit(range) {
  const days = daysBetween(range.start, range.end) + 1;
  if (days <= 62) return 'day';
  if (days <= 200) return 'week';
  return 'month';
}

export function buckets(range, unit) {
  const out = [];
  if (range.start > range.end) return out;
  if (unit === 'day') {
    for (let d = range.start; d <= range.end; d = shiftISO(d, 1)) {
      out.push({ start: d, end: d, label: formatShort(d) });
    }
  } else if (unit === 'week') {
    for (let d = weekStartISO(range.start); d <= range.end; d = shiftISO(d, 7)) {
      out.push({ start: d < range.start ? range.start : d, end: shiftISO(d, 6) > range.end ? range.end : shiftISO(d, 6), label: formatShort(d) });
    }
  } else {
    for (let d = monthStart(range.start); d <= range.end; d = addMonths(d, 1)) {
      const md = dateFromISO(d);
      const e = monthEnd(d);
      out.push({ start: d < range.start ? range.start : d, end: e > range.end ? range.end : e, label: `${MESI_BREVI[md.getMonth()]}${md.getMonth() === 0 ? ` ${String(md.getFullYear()).slice(2)}` : ''}` });
    }
  }
  return out;
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const night = (t) => minutesOf(t) < 5 * 60;

// Aggrega le voci di un intervallo [start, end]
export function aggregate(entries, gut, psy, start, end) {
  const stools = entries.filter((e) => e.kind === 'stool' && e.date >= start && e.date <= end);
  const gutDays = Object.keys(gut).filter((d) => d >= start && d <= end);
  const psyDays = Object.keys(psy).filter((d) => d >= start && d <= end);
  const badDays = gutDays.filter((d) => gut[d].bad);
  const normalDays = gutDays.filter((d) => {
    const ds = stools.filter((s) => s.date === d);
    return ds.length <= 3 && ds.every((s) => s.bristol >= 3 && s.bristol <= 5);
  });
  const n = stools.length;
  return {
    start,
    end,
    stools: stools.map((s) => ({ date: s.date, time: s.time, bristol: s.bristol })),
    total: n,
    hard: stools.filter((s) => s.bristol <= 2).length,
    normal: stools.filter((s) => s.bristol >= 3 && s.bristol <= 5).length,
    loose: stools.filter(isBad).length,
    gutDays: gutDays.length,
    badDays: badDays.length,
    normalDays: normalDays.length,
    perDay: gutDays.length ? n / gutDays.length : null,
    avgBristol: mean(stools.map((s) => s.bristol)),
    avgStress: mean(psyDays.map((d) => psy[d].stress).filter((v) => v !== null)),
    avgSleep: mean(psyDays.map((d) => psy[d].sleep).filter((v) => v !== null)),
    urgency: stools.filter((s) => s.urgency).length,
    pain: stools.filter((s) => s.pain > 0).length,
    blood: stools.filter((s) => s.blood).length,
    nocturnal: stools.filter((s) => night(s.time)).length,
  };
}

export function series(entries, gut, psy, range, unit) {
  return buckets(range, unit).map((b) => ({ ...b, ...aggregate(entries, gut, psy, b.start, b.end) }));
}

// Profilo delle feci secondo le categorie di Roma IV: si contano le
// evacuazioni nei soli giorni con almeno un'evacuazione anomala (1–2 o 6–7).
// È un riassunto standard da mostrare al medico, non una diagnosi.
export function romeProfile(entries, start, end) {
  const stools = entries.filter((e) => e.kind === 'stool' && e.date >= start && e.date <= end);
  const abnormalDays = new Set(stools.filter((s) => s.bristol <= 2 || s.bristol >= 6).map((s) => s.date));
  const pool = stools.filter((s) => abnormalDays.has(s.date));
  const days = new Set(stools.map((s) => s.date)).size;
  if (stools.length < 10 || days < 14) return { ready: false, events: stools.length, days };
  if (!pool.length) return { ready: true, code: 'normale', hardPct: 0, loosePct: 0, events: stools.length, days };
  const hardPct = pool.filter((s) => s.bristol <= 2).length / pool.length;
  const loosePct = pool.filter((s) => s.bristol >= 6).length / pool.length;
  let code = 'nc';
  if (loosePct > 0.25 && hardPct < 0.25) code = 'D';
  else if (hardPct > 0.25 && loosePct < 0.25) code = 'C';
  else if (hardPct > 0.25 && loosePct > 0.25) code = 'M';
  return { ready: true, code, hardPct, loosePct, events: stools.length, days };
}

export const ROME_TEXT = {
  D: 'Prevalgono le feci molli o liquide (profilo “a prevalenza diarroica”).',
  C: 'Prevalgono le feci dure (profilo “a prevalenza stitica”).',
  M: 'Si alternano feci dure e molli (profilo “misto”).',
  nc: 'Nessuna prevalenza netta (profilo “non classificabile”).',
  normale: 'Nessun giorno con feci anomale nel periodo.',
};

export function clinicalSummary(entries, gut, psy, range, first) {
  const cur = aggregate(entries, gut, psy, range.start, range.end);
  const prevRange = previousRange(range, first);
  const prev = prevRange ? aggregate(entries, gut, psy, prevRange.start, prevRange.end) : null;
  return { cur, prev: prev && prev.gutDays ? prev : null, prevRange, rome: romeProfile(entries, range.start, range.end) };
}

// Segnali che vanno sempre riferiti al medico (ultimi 30 giorni)
export function warningSigns(entries, today = todayISO()) {
  const from = shiftISO(today, -29);
  const recent = entries.filter((e) => e.kind === 'stool' && e.date >= from && e.date <= today);
  const blood = recent.filter((s) => s.blood);
  const nocturnal = recent.filter((s) => night(s.time));
  const list = [];
  if (blood.length) list.push({ key: 'blood', text: `Sangue visibile segnato ${blood.length === 1 ? 'una volta' : `${blood.length} volte`} negli ultimi 30 giorni.` });
  if (nocturnal.length >= 2) list.push({ key: 'night', text: `${nocturnal.length} evacuazioni tra mezzanotte e le 5 negli ultimi 30 giorni: i sintomi che svegliano di notte vanno riferiti al medico.` });
  return list;
}
