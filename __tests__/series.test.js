import { periodRange, shiftAnchor, buckets, allowedUnits, defaultUnit, series, romeProfile, warningSigns, clinicalSummary, previousRange } from '../src/lib/series';
import { normalizeAll } from '../src/lib/entries';
import { gutByDay, psyByDay } from '../src/lib/stats';
import { generateDemo } from '../src/lib/demo';

jest.mock('@react-native-async-storage/async-storage', () => ({}));
const T = '2026-12-08';

test('periodi di calendario e navigazione', () => {
  expect(periodRange('month', T, null, T)).toMatchObject({ start: '2026-12-01', end: T, fullEnd: '2026-12-31', label: 'Dicembre 2026' });
  expect(periodRange('week', T, null, T)).toMatchObject({ start: '2026-12-07', end: T });
  expect(periodRange('quarter', T, null, T)).toMatchObject({ start: '2026-10-01', label: 'ott – dic 2026' });
  expect(periodRange('year', '2025-06-10', null, T)).toMatchObject({ start: '2025-01-01', end: '2025-12-31', label: '2025' });
  expect(shiftAnchor('month', '2026-01-31', -1)).toBe('2025-12-01');
  expect(shiftAnchor('quarter', T, -1).slice(0, 7)).toBe('2026-09');
  expect(previousRange(periodRange('month', T, null, T), '2026-10-01')).toMatchObject({ start: '2026-11-01', end: '2026-11-30' });
});

test('raggruppamenti permessi e conteggio dei gruppi', () => {
  const m = periodRange('month', T, null, T);
  expect(defaultUnit(m)).toBe('day');
  expect(buckets(m, 'day')).toHaveLength(8);
  const y = periodRange('year', '2026-06-01', null, T);
  expect(allowedUnits(y).map((u) => u.key)).toEqual(['week', 'month']);
  expect(buckets(y, 'month')).toHaveLength(12);
  expect(buckets(y, 'week')[0].start).toBe('2026-01-01');
});

test('aggregazione per settimana sui dati di esempio', () => {
  const d = generateDemo(T);
  const s = series(d, gutByDay(d), psyByDay(d), periodRange('quarter', T, '2026-10-27', T), 'week');
  const total = s.reduce((a, b) => a + b.total, 0);
  expect(total).toBe(d.filter((e) => e.kind === 'stool').length);
  s.filter((b) => b.total).forEach((b) => expect(b.hard + b.normal + b.loose).toBe(b.total));
});

test('profilo di Roma IV e indicatori', () => {
  const d = generateDemo(T);
  const r = romeProfile(d, '2026-10-01', T);
  expect(r.ready).toBe(true);
  expect(r.code).toBe('D'); // la demo ha feci molli, non dure
  const c = clinicalSummary(d, gutByDay(d), psyByDay(d), periodRange('month', T, '2026-10-27', T), '2026-10-27');
  expect(c.cur.total).toBeGreaterThan(0);
  expect(c.prev).not.toBeNull();
});

test('segnali da riferire al medico', () => {
  const e = normalizeAll([
    { id: '1', kind: 'stool', date: '2026-12-05', time: '08:00', bristol: 6, blood: true },
    { id: '2', kind: 'stool', date: '2026-12-06', time: '03:10', bristol: 7 },
    { id: '3', kind: 'stool', date: '2026-12-07', time: '02:40', bristol: 6 },
    { id: '4', kind: 'stool', date: '2026-10-01', time: '08:00', bristol: 4, blood: true },
  ]);
  expect(warningSigns(e, T).map((w) => w.key)).toEqual(['blood', 'night']);
  expect(warningSigns(normalizeAll([{ id: 'x', kind: 'stool', date: T, time: '09:00', bristol: 4 }]), T)).toEqual([]);
});
