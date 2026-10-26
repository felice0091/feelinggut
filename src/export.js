import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { formatIT, todayISO } from './storage';
import { bristolLabels } from './theme';
import { APP_NAME, APP_VERSION } from './appInfo';
import { suspectFoods, stressAnalysis, bristolDistribution, verdict, coverage, selfTestSuggestion, GRADE_ORDER } from './stats';

const MEAL_LABELS = {
  colazione: 'Colazione',
  pranzo: 'Pranzo',
  cena: 'Cena',
  spuntino: 'Spuntino',
};

// Campo CSV: virgolette raddoppiate, separatore ; (Excel italiano)
function csvField(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCSV(entries) {
  const header = [
    'data', 'ora', 'tipo_voce', 'pasto', 'bristol', 'bristol_descrizione',
    'cibi', 'umore_1_5', 'stress_1_5', 'problemi_lavoro', 'note',
  ].join(';');
  const sorted = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')
  );
  const rows = sorted.map((e) =>
    [
      csvField(e.date),
      csvField(e.time || ''),
      csvField(e.kind || (e.bristol ? 'quick' : 'day')),
      csvField(e.meal ? MEAL_LABELS[e.meal] || e.meal : ''),
      csvField(e.bristol || ''),
      csvField(e.bristol ? bristolLabels[e.bristol] : ''),
      csvField((e.foods || []).join(', ')),
      csvField(e.mood ?? ''),
      csvField(e.stress ?? ''),
      csvField(e.workIssues ? 'si' : ''),
      csvField(e.note || ''),
    ].join(';')
  );
  // BOM per far riconoscere l'UTF-8 a Excel
  return '\uFEFF' + header + '\n' + rows.join('\n');
}

export function toJSON(entries) {
  return JSON.stringify(
    { app: 'diario-psicoalimentare', version: 1, exportedAt: new Date().toISOString(), entries },
    null,
    2
  );
}

export function toReport(entries) {
  const lines = [];
  lines.push(`${APP_NAME.toUpperCase()} v${APP_VERSION} — REPORT DEL DIARIO PSICOALIMENTARE`);
  lines.push(`Generato il ${formatIT(todayISO())} · ${entries.length} voci`);
  lines.push('');

  // Sintesi
  const cov = coverage(entries);
  lines.push(`COPERTURA: ${cov.days} giorni, ${cov.events} evacuazioni (${cov.badEvents} molli/liquide), ${cov.mealDays} giorni con pasti, ${cov.moodDays} giorni con umore/stress`);
  lines.push('');
  const v = verdict(entries);
  lines.push('SINTESI — ' + v.title);
  lines.push(v.text);
  lines.push('');
  const test = selfTestSuggestion(v.top && GRADE_ORDER[v.top.grade] >= 3 ? v.top : null);
  if (test) {
    lines.push(test.title.toUpperCase());
    lines.push(test.text);
    lines.push('');
  }

  const dist = bristolDistribution(entries);
  const totalBm = Object.values(dist).reduce((a, b) => a + b, 0);
  if (totalBm > 0) {
    lines.push('CONSISTENZA (scala di Bristol)');
    for (let n = 1; n <= 7; n++) {
      if (dist[n] > 0) lines.push(`  Tipo ${n} (${bristolLabels[n]}): ${dist[n]} volte`);
    }
    lines.push('');
  }

  const foods = suspectFoods(entries);
  if (foods.length > 0) {
    lines.push('CIBI E CATEGORIE — rischio relativo di feci molli/liquide entro 24 h dal pasto');
    lines.push('  (con = episodi critici / evacuazioni dopo il cibo; senza = idem senza il cibo)');
    foods.slice(0, 15).forEach((f) => {
      lines.push(
        `  [${f.grade}] ${f.isCategory ? '(categoria) ' : ''}${f.label}: rischio x${f.rr.toFixed(1)}, con ${f.a}/${f.exposed}, senza ${f.c}/${f.notExposed}` +
        (f.adjustedRR !== undefined ? `, aggiustato x${f.adjustedRR.toFixed(1)}` : '') +
        (f.bestWindow && GRADE_ORDER[f.grade] >= 2 ? `, finestra ${f.bestWindow.label} (${f.bestWindow.mech})` : '')
      );
      f.notes.forEach((n) => lines.push(`      nota: ${n}`));
    });
    lines.push('');
  }

  const sa = stressAnalysis(entries);
  const num = (x) => (x === null || x === undefined ? '-' : x.toFixed(2));
  const pct = (x) => (x === null || x === undefined ? '-' : Math.round(x * 100) + '%');
  lines.push('STRESS, UMORE E LAVORO');
  lines.push(`  Giornate critiche (${sa.badDays.days}): stress medio ${num(sa.badDays.avgStress)}, umore ${num(sa.badDays.avgMood)}, problemi a lavoro ${pct(sa.badDays.workPct)}`);
  lines.push(`  Giornate normali (${sa.normalDays.days}): stress medio ${num(sa.normalDays.avgStress)}, umore ${num(sa.normalDays.avgMood)}, problemi a lavoro ${pct(sa.normalDays.workPct)}`);
  lines.push(`  Stress alto (>=4) vs basso (<=2) -> giornata critica: rischio x${num(sa.stressRR.rr)} (p=${num(sa.stressRR.p)})`);
  lines.push(`  Problemi a lavoro -> giornata critica: rischio x${num(sa.workRR.rr)} (p=${num(sa.workRR.p)})`);
  lines.push(`  Correlazione stress oggi <-> intestino oggi: ${num(sa.rhoSameDay)} (n=${sa.n})`);
  lines.push(`  Correlazione stress ieri -> intestino oggi: ${num(sa.rhoLag1)} (n=${sa.nLag1})`);
  lines.push(`  Correlazione intestino ieri -> stress oggi: ${num(sa.rhoReverse)} (n=${sa.nReverse})`);
  lines.push(`  Correlazione umore <-> intestino: ${num(sa.rhoMood)}`);
  lines.push('');

  lines.push('METODO');
  lines.push('  Finestre temporali: 0-2 h (riflesso gastrocolico/osmotico), 2-12 h (fermentazione, tipico FODMAP), 12-48 h (transito).');
  lines.push('  Rischio relativo con correzione di continuita, test esatto di Fisher unilaterale, aggiustamento di Mantel-Haenszel per il sospetto principale,');
  lines.push('  analisi dei cibi co-occorrenti, correlazioni di Spearman stesso giorno e ritardate (bidirezionali).');
  lines.push('');

  // Cronologia
  lines.push('CRONOLOGIA');
  const sorted = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')
  );
  let lastDate = '';
  sorted.forEach((e) => {
    if (e.date !== lastDate) {
      lines.push('');
      lines.push(`— ${formatIT(e.date)} —`);
      lastDate = e.date;
    }
    const parts = [];
    if (e.time) parts.push(e.time);
    if (e.meal) parts.push(MEAL_LABELS[e.meal] || e.meal);
    if (e.bristol) parts.push(`Bristol ${e.bristol} (${bristolLabels[e.bristol]})`);
    if (e.foods && e.foods.length) parts.push(`Cibi: ${e.foods.join(', ')}`);
    if (e.mood) parts.push(`Umore ${e.mood}/5`);
    if (e.stress) parts.push(`Stress ${e.stress}/5`);
    if (e.workIssues) parts.push('Problemi a lavoro');
    if (e.note) parts.push(`Note: ${e.note}`);
    lines.push('  ' + parts.join(' · '));
  });
  lines.push('');
  lines.push('Nota: report generato automaticamente, non costituisce diagnosi medica.');
  return lines.join('\n');
}

// Scrive il file in cache e apre il foglio di condivisione Android
export async function exportEntries(entries, format) {
  const stamp = todayISO();
  let content, filename, mimeType;
  if (format === 'csv') {
    content = toCSV(entries);
    filename = `diario-psicoalimentare-${stamp}.csv`;
    mimeType = 'text/csv';
  } else if (format === 'json') {
    content = toJSON(entries);
    filename = `diario-psicoalimentare-${stamp}.json`;
    mimeType = 'application/json';
  } else {
    content = toReport(entries);
    filename = `diario-psicoalimentare-report-${stamp}.txt`;
    mimeType = 'text/plain';
  }

  const uri = FileSystem.cacheDirectory + filename;
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Condivisione non disponibile su questo dispositivo.');
  }
  await Sharing.shareAsync(uri, {
    mimeType,
    dialogTitle: 'Esporta diario psicoalimentare',
  });
}

// ---------------------------------------------------------------------
//  IMPORTAZIONE di un backup JSON (esportato da questa app)
//  Unisce le voci del file a quelle locali senza cancellare nulla.
// ---------------------------------------------------------------------
import * as DocumentPicker from 'expo-document-picker';
import { loadEntries, saveEntries } from './storage';

export async function importEntriesFromFile() {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || !res.assets.length) return null;

  const uri = res.assets[0].uri;
  const raw = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Il file non è un backup JSON valido.');
  }
  const incoming = Array.isArray(parsed) ? parsed : parsed.entries;
  if (!Array.isArray(incoming)) {
    throw new Error('Nel file non trovo le voci del diario.');
  }

  const valid = incoming.filter(
    (e) => e && typeof e === 'object' && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
  );

  const local = await loadEntries();
  const byId = new Map();
  local.forEach((e) => byId.set(e.id, e));
  let added = 0;
  valid.forEach((e) => {
    const id = e.id || `${e.date}-${e.time || ''}-${(e.foods || []).join('|')}-${e.bristol || ''}`;
    if (!byId.has(id)) {
      byId.set(id, { ...e, id });
      added += 1;
    }
  });
  const merged = Array.from(byId.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '')
  );
  await saveEntries(merged);
  return { total: merged.length, added, inFile: valid.length };
}
