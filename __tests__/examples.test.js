// I file in esempi/ hanno un colpevole nascosto deciso dallo script che li
// genera, non dall'app. L'analisi deve ritrovarlo da sola: è il test più
// diretto che il motore statistico faccia il suo lavoro.
import fs from 'fs';
import path from 'path';
import { parseBackup, mergeEntries } from '../src/lib/storage';
import { analyze } from '../src/lib/stats';
import { weighFactors } from '../src/lib/model';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const T = '2026-12-08';
const load = (f) => {
  const { entries } = parseBackup(fs.readFileSync(path.join(__dirname, '..', 'esempi', f), 'utf8'));
  const data = mergeEntries([], entries).merged;
  const a = analyze(data, T);
  return { a, w: weighFactors(data, a) };
};

test('lattosio: trova i latticini e dice che pesa il cibo', () => {
  const { a, w } = load('esempio-1-lattosio.json');
  expect(a.verdict.code).toBe('cibo');
  expect(a.verdict.top.item).toBe('cat:lattosio');
  expect(w.verdict).toBe('cibo');
});

test('stress: punta sullo stress, non su un cibo', () => {
  const { a, w } = load('esempio-2-stress.json');
  expect(a.verdict.code).toBe('stress');
  expect(w.verdict).toBe('stress');
});

test('fruttani: li trova con la dose-risposta anche se si mangiano ogni giorno', () => {
  const { a } = load('esempio-3-fodmap-fruttani.json');
  expect(a.verdict.code).toBe('fodmap');
  expect(a.fodmap.strongGroups[0].group).toBe('fruttani');
});

test('nessun pattern: non inventa un colpevole', () => {
  const { a, w } = load('esempio-4-nessun-pattern.json');
  expect(['debole', 'nessuno']).toContain(a.verdict.code);
  expect(w.verdict).toBe('poco');
});

test('backup nel formato 2.0: si importa e dà lo stesso risultato', () => {
  const { a } = load('esempio-5-backup-vecchio-v2.json');
  expect(a.verdict.top.item).toBe('cat:lattosio');
});
