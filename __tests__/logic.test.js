import { nowHM5, shiftISO, daysBetween, weekStartISO, isValidISO } from '../src/lib/dates';
import { normalizeEntry, normalizeAll, isBadStool } from '../src/lib/entries';
import { mergeEntries } from '../src/lib/storage';
import { categoriesOf, cleanFoodName } from '../src/lib/foods';
import {
  fisherGreater, benjaminiHochberg, spearman, analyze, GRADE_ORDER, weeklyFrequency, gutByDay,
} from '../src/lib/stats';
import { trainModel } from '../src/lib/model';
import { gameState, levelFromXP, XP } from '../src/lib/game';
import { createExperiment, dayInfo, evaluate, TOTAL_DAYS } from '../src/lib/experiment';
import { generateDemo } from '../src/lib/demo';
import { toCSV, toJSON, toReportHTML } from '../src/lib/report';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const TODAY = '2026-12-08';

describe('date', () => {
  test('ora arrotondata per difetto, mai indietro di un’ora', () => {
    expect(nowHM5(new Date(2026, 11, 8, 14, 58))).toBe('14:55');
    expect(nowHM5(new Date(2026, 11, 8, 9, 3))).toBe('09:00');
  });
  test('spostamenti e differenze attraverso l’ora legale', () => {
    expect(shiftISO('2026-03-28', 2)).toBe('2026-03-30');
    expect(shiftISO('2026-10-24', 2)).toBe('2026-10-26');
    expect(daysBetween('2026-10-20', '2026-11-03')).toBe(14);
    expect(weekStartISO('2026-12-06')).toBe('2026-11-30'); // domenica → lunedì prima
    expect(isValidISO('2026-02-30')).toBe(false);
  });
});

describe('voci e migrazione', () => {
  test('una voce v1 mista viene separata senza perdere nulla', () => {
    const v1 = { id: 'x1', date: '2026-01-10', time: '13:00', bristol: 6, foods: ['Latte', 'Pane'], mood: 2, stress: 4, workIssues: true, note: 'riunione' };
    const out = normalizeEntry(v1);
    expect(out.map((e) => e.kind)).toEqual(['stool', 'meal', 'day']);
    expect(out[0].note).toBe('riunione');
    expect(out[1].foods).toEqual(['Latte', 'Pane']);
    expect(out[1].meal).toBe('pranzo');
    expect(out[2]).toMatchObject({ mood: 2, stress: 4, workIssues: true });
    expect(new Set(out.map((e) => e.id)).size).toBe(3);
  });
  test('le voci v2.0 "quick" diventano evacuazioni', () => {
    const [e] = normalizeEntry({ id: 'q', kind: 'quick', date: '2026-01-10', time: '08:00', bristol: 4 });
    expect(e.kind).toBe('stool');
    expect(e.bristol).toBe(4);
  });
  test('i dati importati non validi vengono scartati', () => {
    expect(normalizeEntry({ date: '2026-01-10', kind: 'stool', bristol: 9 })).toEqual([]);
    expect(normalizeEntry({ date: 'ieri', kind: 'meal', foods: ['Pane'] })).toEqual([]);
    expect(normalizeEntry({ date: '2026-01-10', kind: 'meal', foods: 'Pane' })).toEqual([]);
    const [m] = normalizeEntry({ date: '2026-01-10', kind: 'meal', foods: ['  pizza ', 'Pizza', 42] });
    expect(m.foods).toEqual(['Pizza']);
  });
  test('l’importazione non crea doppioni', () => {
    const local = normalizeAll([{ id: 'a', kind: 'stool', date: '2026-01-10', time: '08:00', bristol: 4 }]);
    const r = mergeEntries(local, [
      { id: 'a', kind: 'stool', date: '2026-01-10', time: '08:00', bristol: 4 },
      { id: 'zz', kind: 'stool', date: '2026-01-10', time: '08:00', bristol: 4 },
      { id: 'b', kind: 'stool', date: '2026-01-11', time: '08:00', bristol: 6 },
    ]);
    expect(r.added).toBe(1);
    expect(r.merged).toHaveLength(2);
  });
});

describe('cibi', () => {
  test('categorie da catalogo, alias e parole chiave', () => {
    expect(categoriesOf('Cappuccino')).toEqual(['lattosio', 'caffeina']);
    expect(categoriesOf('formaggi')).toContain('lattosio'); // nome della v2.0
    expect(categoriesOf('Tiramisù')).toContain('zuccheri');
    expect(categoriesOf('Formaggi stagionati')).not.toContain('lattosio');
    expect(cleanFoodName('  pIzZa  ')).toBe('Pizza');
  });
});

describe('statistica', () => {
  test('Fisher, Benjamini-Hochberg, Spearman', () => {
    expect(fisherGreater(3, 0, 0, 3)).toBeCloseTo(0.05, 6);
    expect(fisherGreater(0, 3, 3, 0)).toBeCloseTo(1, 6);
    const q = benjaminiHochberg([0.01, 0.04, 0.03, 0.2]);
    expect(q[0]).toBeCloseTo(0.04, 6);
    expect(q[1]).toBeCloseTo(0.0533, 3);
    expect(spearman([1, 2, 3, 4, 5], [2, 4, 6, 8, 10])).toBeCloseTo(1, 6);
    expect(spearman([1, 2], [1, 2])).toBeNull();
  });

  test('settimane ISO continue', () => {
    const e = normalizeAll([
      { id: '1', kind: 'stool', date: '2026-11-24', time: '08:00', bristol: 4 },
      { id: '2', kind: 'stool', date: '2026-12-07', time: '08:00', bristol: 7 },
    ]);
    const w = weeklyFrequency(e, 8, TODAY);
    expect(w.map((x) => x.start)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    expect(w[1].total).toBe(0);
    expect(w[2].bad).toBe(1);
  });

  test('i giorni "nessuna evacuazione" contano come normali', () => {
    const e = normalizeAll([{ id: 'd', kind: 'day', date: '2026-12-01', time: '22:00', stress: 2, noStool: true }]);
    expect(gutByDay(e)['2026-12-01']).toMatchObject({ count: 0, bad: false });
  });

  test('sui dati di esempio ritrova i latticini come sospetto principale', () => {
    const demo = generateDemo(TODAY);
    const a = analyze(demo, TODAY);
    expect(a.verdict.code).not.toBe('pochi-dati');
    const lact = a.foods.find((f) => f.item === 'cat:lattosio');
    expect(lact).toBeDefined();
    expect(GRADE_ORDER[lact.grade]).toBeGreaterThanOrEqual(3);
    expect(a.foods.indexOf(lact)).toBeLessThan(3);
    expect(['cibo', 'entrambi']).toContain(a.verdict.code);
  });
});

describe('modello personale', () => {
  test('non si attiva con pochi dati', () => {
    const m = trainModel(generateDemo(TODAY, 8), TODAY);
    expect(m.ready).toBe(false);
  });
  test('si allena sui dati di esempio e produce probabilità sensate', () => {
    const demo = generateDemo(TODAY, 60, 3);
    const m = trainModel(demo, TODAY, new Date(2026, 11, 8, 12, 0).getTime());
    expect(m.ready).toBe(true);
    expect(m.today.p).toBeGreaterThan(0);
    expect(m.today.p).toBeLessThan(1);
    expect(m.auc).toBeGreaterThan(0.55);
    expect(m.weights.length).toBeGreaterThan(0);
  });
});

describe('gamification', () => {
  test('i livelli crescono con la soglia 50·L·(L−1)', () => {
    expect(levelFromXP(0).level).toBe(1);
    expect(levelFromXP(99).level).toBe(1);
    expect(levelFromXP(100).level).toBe(2);
    expect(levelFromXP(300).level).toBe(3);
  });
  test('una giornata brutta vale quanto una bella', () => {
    const good = normalizeAll([{ id: 'g', kind: 'stool', date: TODAY, time: '08:00', bristol: 4 }]);
    const bad = normalizeAll([{ id: 'b', kind: 'stool', date: TODAY, time: '08:00', bristol: 7 }]);
    const cov = { gutDays: 0, badEvents: 0 };
    expect(gameState({ entries: good, cov, today: TODAY }).xp).toBe(gameState({ entries: bad, cov, today: TODAY }).xp);
    expect(gameState({ entries: good, cov, today: TODAY }).xp).toBe(XP.stool);
  });
  test('serie, missioni e giornata completa', () => {
    const e = normalizeAll([
      { id: '1', kind: 'day', date: '2026-12-06', time: '22:00', stress: 2 },
      { id: '2', kind: 'day', date: '2026-12-07', time: '22:00', stress: 2 },
      { id: '3', kind: 'meal', date: TODAY, time: '08:00', foods: ['Caffè'] },
      { id: '4', kind: 'meal', date: TODAY, time: '13:00', foods: ['Pasta'] },
      { id: '5', kind: 'day', date: TODAY, time: '22:00', stress: 3, noStool: true },
    ]);
    const g = gameState({ entries: e, cov: { gutDays: 1, badEvents: 0 }, today: TODAY });
    expect(g.streak.current).toBe(3);
    expect(g.completeToday).toBe(true);
    expect(g.missions.every((m) => m.done)).toBe(true);
    expect(g.garden[13]).toMatchObject({ isToday: true, stage: 3 });
  });
  test('le voci di esempio non danno punti quando ci sono voci vere', () => {
    const demo = generateDemo(TODAY, 10);
    const real = normalizeAll([{ id: 'r', kind: 'stool', date: TODAY, time: '08:00', bristol: 4 }]);
    const g = gameState({ entries: [...demo, ...real], cov: { gutDays: 0, badEvents: 0 }, today: TODAY });
    expect(g.xp).toBe(XP.stool);
    expect(g.demo).toBe(false);
  });
});

describe('esperimento n-of-1', () => {
  const exp = createExperiment({ item: 'latte', label: 'Latte', isCategory: false, startDate: '2026-11-20' });
  test('blocchi alterni e giorni di lavaggio', () => {
    expect(dayInfo(exp, '2026-11-20')).toMatchObject({ phase: 'senza', washout: false });
    expect(dayInfo(exp, '2026-11-23')).toMatchObject({ phase: 'con', washout: true });
    expect(dayInfo(exp, '2026-11-24')).toMatchObject({ phase: 'con', washout: false });
    expect(dayInfo(exp, '2026-12-02')).toBeNull();
  });
  test('conferma un effetto netto', () => {
    const entries = [];
    for (let i = 0; i < TOTAL_DAYS; i++) {
      const date = shiftISO('2026-11-20', i);
      const info = dayInfo(exp, date);
      const con = info.phase === 'con';
      entries.push({ id: `m${i}`, kind: 'meal', date, time: '08:00', meal: 'colazione', foods: con ? ['Latte', 'Biscotti'] : ['Tè', 'Biscotti'] });
      entries.push({ id: `s${i}`, kind: 'stool', date, time: '10:00', bristol: con ? 6 : 4 });
    }
    const r = evaluate(exp, normalizeAll(entries), TODAY);
    expect(r.adherence).toBe(1);
    expect(r.result.outcome).toBe('confermato');
  });
});

describe('esportazioni', () => {
  const demo = generateDemo(TODAY, 20);
  test('CSV con BOM e separatore ;', () => {
    const csv = toCSV(demo);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\n')[0]).toContain('data;ora;tipo');
  });
  test('il backup JSON esclude le voci di esempio', () => {
    expect(JSON.parse(toJSON(demo)).entries).toHaveLength(0);
  });
  test('il report HTML contiene il verdetto', () => {
    const a = analyze(demo, TODAY);
    const html = toReportHTML(demo, a, null, 'Michele');
    expect(html).toContain(a.verdict.title.replace(/"/g, '&quot;'));
    expect(isBadStool({ kind: 'stool', bristol: 7 })).toBe(true);
  });
});
