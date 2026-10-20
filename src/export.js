import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { formatIT, todayISO } from './storage';
import { bristolLabels } from './theme';
import { suspectFoods, stressComparison, bristolDistribution, verdict } from './stats';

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
  lines.push('DIARIO PSICOALIMENTARE — REPORT');
  lines.push(`Generato il ${formatIT(todayISO())} · ${entries.length} voci`);
  lines.push('');

  // Sintesi
  const v = verdict(entries);
  lines.push('SINTESI');
  lines.push(v.text);
  lines.push('');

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
    lines.push('CIBI SOSPETTI (% episodi molli/liquidi stesso giorno o giorno dopo)');
    foods.slice(0, 10).forEach((f) => {
      lines.push(`  ${f.food}: ${Math.round(f.score * 100)}% (${f.badAfter} su ${f.total})`);
    });
    lines.push('');
  }

  const cmp = stressComparison(entries);
  const num = (x) => (x === null ? '-' : x.toFixed(1));
  const pct = (x) => (x === null ? '-' : Math.round(x * 100) + '%');
  lines.push('STRESS E LAVORO');
  lines.push(
    `  Giorni con feci molli/liquide: stress medio ${num(cmp.badDays.avgStress)}, umore ${num(cmp.badDays.avgMood)}, problemi a lavoro ${pct(cmp.badDays.workPct)}`
  );
  lines.push(
    `  Giorni normali:                stress medio ${num(cmp.normalDays.avgStress)}, umore ${num(cmp.normalDays.avgMood)}, problemi a lavoro ${pct(cmp.normalDays.workPct)}`
  );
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
