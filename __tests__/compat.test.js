// Compatibilità con i dati e i backup delle versioni precedenti, e
// sicurezza della migrazione (la vecchia chiave non viene mai toccata).
import { normalizeAll, normalizeEntry } from '../src/lib/entries';
import { loadEntries, mergeEntries, parseBackup, saveEntries, wipeAll } from '../src/lib/storage';
import { toJSON } from '../src/lib/report';
import { fodmapOf, fodmapLoad, contextOf, categoriesOf } from '../src/lib/foods';
import { analyze } from '../src/lib/stats';
import { weighFactors } from '../src/lib/model';
import { generateDemo } from '../src/lib/demo';
import { createExperiment, mealHasTarget } from '../src/lib/experiment';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = {};
  const writes = [];
  return {
    getItem: async (k) => (k in mem ? mem[k] : null),
    setItem: async (k, v) => { writes.push(k); mem[k] = v; },
    multiRemove: async (ks) => ks.forEach((k) => delete mem[k]),
    __mem: mem,
    __writes: writes,
  };
});
const AsyncStorage = require('@react-native-async-storage/async-storage');

// Voci esattamente come le salvava la 2.0 (NewEntryScreen)
const V2 = [
  { id: '1733650000000-a1b2c', date: '2026-11-30', time: '08:15', kind: 'quick', meal: null, bristol: 6, foods: [], mood: null, stress: null, workIssues: false, note: 'urgenza' },
  { id: '1733650000001-d3e4f', date: '2026-11-30', time: '13:05', kind: 'meal', meal: 'pranzo', bristol: null, foods: ['Pasta', 'Formaggi'], mood: null, stress: null, workIssues: false, note: '' },
  { id: '1733650000002-g5h6i', date: '2026-11-30', time: '22:10', kind: 'day', meal: null, bristol: null, foods: [], mood: 2, stress: 4, workIssues: true, note: 'riunione' },
];
// Voce della 1.x: tutto nella stessa voce, nessun "kind"
const V1 = [{ id: 'old-1', date: '2026-11-29', time: '20:00', bristol: 5, foods: ['Latte'], mood: 3, stress: 3, workIssues: false, note: '' }];

describe('compatibilità con la 2.0 e la 1.x', () => {
  test('le voci della 2.0 si leggono senza perdere nulla', () => {
    const out = normalizeAll(V2);
    expect(out).toHaveLength(3);
    expect(out[0]).toMatchObject({ id: V2[0].id, kind: 'stool', bristol: 6, note: 'urgenza', urgency: false, pain: 0 });
    expect(out[1]).toMatchObject({ id: V2[1].id, kind: 'meal', meal: 'pranzo', foods: ['Pasta', 'Formaggi'], context: [] });
    expect(out[2]).toMatchObject({ id: V2[2].id, kind: 'day', mood: 2, stress: 4, workIssues: true, note: 'riunione', water: null, activity: null, sleep: null });
  });

  test('"Formaggi" della 2.0 resta un latticino con lattosio', () => {
    expect(categoriesOf('Formaggi')).toContain('lattosio');
  });

  test('il backup JSON della 2.0 si importa', () => {
    const backup = JSON.stringify({ app: 'diario-psicoalimentare', version: 1, exportedAt: '2026-12-01T10:00:00Z', entries: [...V2, ...V1] });
    const { entries } = parseBackup(backup);
    const r = mergeEntries([], entries);
    expect(r.inFile).toBe(6); // 3 della 2.0 + la voce 1.x separata in 3
    expect(r.added).toBe(6);
  });

  test('anche un semplice array di voci si importa', () => {
    expect(parseBackup(JSON.stringify(V2)).entries).toHaveLength(3);
  });

  test('file non validi danno un errore chiaro, senza toccare i dati', () => {
    expect(() => parseBackup('ciao')).toThrow('non è un backup JSON valido');
    expect(() => parseBackup('{"foo":1}')).toThrow('non ci sono voci');
  });

  test('export → import: identico e idempotente', () => {
    const local = normalizeAll([...V2, ...V1, { id: 'n1', kind: 'meal', date: '2026-12-01', time: '13:00', meal: 'pranzo', foods: ['Pizza'], context: ['fretta', 'fuori'] },
      { id: 'n2', kind: 'day', date: '2026-12-01', time: '22:00', mood: 4, water: 3, activity: 0 }]);
    const { entries } = parseBackup(toJSON(local, []));
    const first = mergeEntries([], entries);
    expect(first.merged).toEqual(local);
    const again = mergeEntries(first.merged, entries);
    expect(again.added).toBe(0);
  });

  test('i campi nuovi sono facoltativi e validati', () => {
    const [m] = normalizeEntry({ id: 'x', kind: 'meal', date: '2026-12-01', time: '13:00', foods: ['Pane'], context: ['fretta', 'inventato', 'fretta'] });
    expect(m.context).toEqual(['fretta']);
    const [d] = normalizeEntry({ id: 'y', kind: 'day', date: '2026-12-01', time: '22:00', water: 7, activity: 0 });
    expect(d.water).toBeNull();
    expect(d.activity).toBe(0);
  });
});

describe('migrazione sicura', () => {
  test('al primo avvio i dati della vecchia chiave vengono copiati, la vecchia chiave resta intatta', async () => {
    const legacy = JSON.stringify([...V2, ...V1]);
    AsyncStorage.__mem.dpa_entries_v1 = legacy;
    const { entries, migrated } = await loadEntries();
    expect(migrated).toBe(6);
    expect(entries).toHaveLength(6);
    expect(AsyncStorage.__mem.dpa_entries_v1).toBe(legacy);
    expect(AsyncStorage.__writes).not.toContain('dpa_entries_v1');
    // al secondo avvio legge la nuova chiave e non migra di nuovo
    await saveEntries(entries.slice(0, 2));
    const again = await loadEntries();
    expect(again.migrated).toBe(0);
    expect(again.entries).toHaveLength(2);
  });

  test('"Cancella tutti i dati" non fa ricomparire i dati della 2.0 al riavvio', async () => {
    await wipeAll();
    const after = await loadEntries();
    expect(after.entries).toHaveLength(0);
    expect(after.migrated).toBe(0);
    expect(AsyncStorage.__mem.dpa_entries_v1).toBeDefined(); // la copia di sicurezza resta
  });
});

describe('FODMAP e contesto del pasto', () => {
  test('livelli e sottogruppi dal catalogo', () => {
    expect(fodmapOf('Mela')).toEqual({ level: 'alto', groups: ['fruttosio', 'polioli'] });
    expect(fodmapOf('Birra').level).toBe('basso');
    expect(fodmapOf('Mozzarella').level).toBe('basso');
    expect(fodmapOf('Pasta e fagioli')).toEqual({ level: 'stimato', groups: ['fruttani', 'gos'] });
    expect(fodmapLoad(['Pasta', 'Latte', 'Riso'])).toEqual({ load: 4, groups: ['fruttani', 'lattosio'] });
  });
  test('il contesto si legge anche dalle note e dall’orario', () => {
    expect(contextOf({ meal: 'pranzo', time: '13:00', note: 'Mangiato di corsa al ristorante' })).toEqual(['fretta', 'fuori']);
    expect(contextOf({ meal: 'spuntino', time: '16:00', note: 'biscotti e tè' })).toEqual([]);
    expect(contextOf({ meal: 'cena', time: '23:10', note: '' })).toEqual(['tardi']);
    expect(contextOf({ meal: 'cena', time: '20:00', context: ['abbondante'] })).toEqual(['abbondante']);
  });
  test('un esperimento può riguardare anche il modo di mangiare', () => {
    const exp = createExperiment({ item: 'ctx:fretta', label: 'Di fretta', isCategory: false, startDate: '2026-12-01' });
    expect(mealHasTarget({ foods: ['Pasta'], meal: 'pranzo', time: '13:00', note: 'di fretta' }, exp)).toBe(true);
    expect(mealHasTarget({ foods: ['Pasta'], meal: 'pranzo', time: '13:00', note: '' }, exp)).toBe(false);
  });
});

describe('cibo o stress', () => {
  test('sui dati di esempio il cibo pesa più dello stress, e la griglia è coerente', () => {
    const demo = generateDemo('2026-12-08');
    const a = analyze(demo, '2026-12-08');
    const w = weighFactors(demo, a);
    expect(w.ready).toBe(true);
    expect(w.foodShare).toBeGreaterThan(0.5);
    expect(w.foodShare).toBeLessThanOrEqual(1);
    const n = Object.values(w.grid).reduce((s, c) => s + c.n, 0);
    expect(n).toBe(w.days);
    expect(a.fodmap.ready).toBe(true);
    expect(a.fodmap.rr).toBeGreaterThan(1);
  });
});
