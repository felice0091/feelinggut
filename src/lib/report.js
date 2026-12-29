// Esportazioni: CSV (Excel italiano), JSON (backup) e report HTML per il
// medico (diventa PDF sul telefono, stampa/PDF sul web).

import { bristolLabels, bristolColors } from '../theme';
import { formatFull, todayISO } from './dates';
import { mealLabel, sortEntries } from './entries';
import { GRADE_ORDER } from './stats';
import { APP_NAME, APP_VERSION } from './appInfo';
import { contextOf, contextLabel, fodmapLoad } from './foods';
import { clinicalSummary, periodRange, warningSigns, ROME_TEXT } from './series';
import { dec } from './format';

function csvField(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

const KIND_LABEL = { stool: 'evacuazione', meal: 'pasto', day: 'giornata' };

export function toCSV(entries) {
  const header = ['data', 'ora', 'tipo', 'pasto', 'bristol', 'descrizione', 'urgenza', 'dolore_0_3',
    'cibi', 'umore_1_5', 'stress_1_5', 'sonno_1_5', 'problemi_lavoro', 'nessuna_evacuazione', 'note',
    'come_hai_mangiato', 'carico_fodmap', 'acqua_1_3', 'movimento_0_2', 'sangue'].join(';');
  const rows = sortEntries(entries, 'asc').map((e) => [
    e.date, e.time, KIND_LABEL[e.kind], e.kind === 'meal' ? mealLabel(e.meal) : '',
    e.bristol || '', e.bristol ? bristolLabels[e.bristol] : '',
    e.kind === 'stool' ? (e.urgency ? 'si' : 'no') : '', e.kind === 'stool' ? e.pain : '',
    (e.foods || []).join(', '), e.mood ?? '', e.stress ?? '', e.sleep ?? '',
    e.kind === 'day' ? (e.workIssues ? 'si' : 'no') : '', e.kind === 'day' ? (e.noStool ? 'si' : 'no') : '',
    e.note || '',
    e.kind === 'meal' ? contextOf(e).join(', ') : '',
    e.kind === 'meal' ? fodmapLoad(e.foods).load : '',
    e.kind === 'day' ? (e.water ?? '') : '',
    e.kind === 'day' ? (e.activity ?? '') : '',
    e.kind === 'stool' ? (e.blood ? 'si' : 'no') : '',
  ].map(csvField).join(';'));
  return `﻿${header}\n${rows.join('\n')}`; // BOM: Excel riconosce l'UTF-8
}

export function toJSON(entries, experiments = []) {
  return JSON.stringify({
    app: 'feelinggut',
    format: 3,
    exportedAt: new Date().toISOString(),
    entries: entries.filter((e) => !e.demo),
    experiments,
  }, null, 2);
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n2 = (x) => (x === null || x === undefined ? '–' : dec(x, 2));
const pct = (x) => (x === null || x === undefined ? '–' : `${Math.round(x * 100)}%`);

export function toReportHTML(entries, analysis, model, name, weigh = null) {
  const { cov, dist, foods, sa, verdict } = analysis;
  const totalStool = Object.values(dist).reduce((a, b) => a + b, 0);
  const maxDist = Math.max(1, ...Object.values(dist));
  const suspects = foods.filter((f) => GRADE_ORDER[f.grade] >= 2).slice(0, 12);

  const distRows = [1, 2, 3, 4, 5, 6, 7].map((k) => `
    <tr><td>Tipo ${k}</td><td>${esc(bristolLabels[k])}</td>
    <td class="bar"><span style="width:${(dist[k] / maxDist) * 100}%;background:${bristolColors[k]}"></span></td>
    <td class="num">${dist[k]}</td></tr>`).join('');

  const foodRows = suspects.map((f) => `
    <tr><td>${esc(f.label)}${f.isCategory ? ' <em>(categoria)</em>' : ''}</td><td>${esc(f.grade)}</td>
    <td class="num">×${dec(f.rr, 1)}</td><td class="num">${f.a}/${f.exposed}</td><td class="num">${f.c}/${f.notExposed}</td>
    <td class="num">${f.p < 0.001 ? '<0,001' : dec(f.p, 3)}</td><td>${f.bestWindow ? esc(f.bestWindow.label) : '–'}</td></tr>`).join('');

  const timeline = sortEntries(entries, 'asc').map((e) => {
    let what = '';
    if (e.kind === 'stool') what = `Evacuazione tipo ${e.bristol} (${esc(bristolLabels[e.bristol])})${e.blood ? ', <strong>sangue visibile</strong>' : ''}${e.urgency ? ', urgenza' : ''}${e.pain ? `, dolore ${e.pain}/3` : ''}`;
    if (e.kind === 'meal') {
      const ctx = contextOf(e).map((k) => contextLabel(k).toLowerCase());
      what = `${esc(mealLabel(e.meal))}: ${esc(e.foods.join(', '))}${ctx.length ? ` <em>(${esc(ctx.join(', '))})</em>` : ''}`;
    }
    if (e.kind === 'day') what = `Giornata: umore ${e.mood ?? '–'}/5, stress ${e.stress ?? '–'}/5, sonno ${e.sleep ?? '–'}/5${e.water ? `, acqua ${['poca', 'giusta', 'tanta'][e.water - 1]}` : ''}${e.activity != null ? `, movimento ${['nessuno', 'un po’', 'tanto'][e.activity]}` : ''}${e.workIssues ? ', problemi a lavoro' : ''}${e.noStool ? ', nessuna evacuazione' : ''}`;
    return `<tr><td>${esc(e.date)}</td><td>${esc(e.time)}</td><td>${what}${e.note ? `<br><span class="note">${esc(e.note)}</span>` : ''}</td></tr>`;
  }).join('');

  const range = periodRange('quarter', todayISO(), cov.first);
  const cs = clinicalSummary(entries, analysis.gut, analysis.psy, range, cov.first);
  const c = cs.cur;
  const r = (k, n) => (n ? `${Math.round((k / n) * 100)}% (${k} su ${n})` : '–');
  const signs = warningSigns(entries);
  const clinicalBlock = c.total ? `
    <h2>Indicatori clinici, ${esc(range.label)}</h2>
    <table>
    <tr><td>Giorni con dati sull’intestino</td><td class="num">${c.gutDays}</td></tr>
    <tr><td>Evacuazioni al giorno (media)</td><td class="num">${dec(c.perDay, 1)}</td></tr>
    <tr><td>Feci molli o liquide (Bristol 6–7)</td><td class="num">${r(c.loose, c.total)}</td></tr>
    <tr><td>Feci dure (Bristol 1–2)</td><td class="num">${r(c.hard, c.total)}</td></tr>
    <tr><td>Giornate senza disturbi</td><td class="num">${r(c.normalDays, c.gutDays)}</td></tr>
    <tr><td>Evacuazioni con urgenza</td><td class="num">${r(c.urgency, c.total)}</td></tr>
    <tr><td>Evacuazioni con dolore o crampi</td><td class="num">${r(c.pain, c.total)}</td></tr>
    <tr><td>Evacuazioni notturne (00–05)</td><td class="num">${c.nocturnal}</td></tr>
    <tr><td>Sangue visibile segnalato</td><td class="num">${c.blood}</td></tr>
    </table>
    <p>Profilo delle feci secondo le categorie di Roma IV: ${cs.rome.ready ? `${esc(ROME_TEXT[cs.rome.code])}${cs.rome.code !== 'normale' ? ` Nei giorni con feci anomale: ${Math.round(cs.rome.loosePct * 100)}% molli, ${Math.round(cs.rome.hardPct * 100)}% dure.` : ''}` : 'dati insufficienti.'}
    <span class="note">Riassunto descrittivo, non diagnostico.</span></p>` : '';
  const warnBlock = signs.length ? `<div class="warn"><strong>Da valutare:</strong> ${signs.map((x) => esc(x.text)).join(' ')}</div>` : '';
  const fm = analysis.fodmap;
  const fodmapBlock = fm && fm.ready ? `
    <h2>FODMAP: effetto della quantità</h2>
    <p>Carico medio ${dec(fm.avgLoad, 1)} punti al giorno. Giornate difficili con carico alto ${pct(fm.high && fm.high.rate)}, con carico basso ${pct(fm.low && fm.low.rate)}.</p>
    <table><tr><th>Sottogruppo</th><th class="num">Difficili con più</th><th class="num">con meno</th><th class="num">ρ</th><th>Esito</th></tr>
    ${fm.groups.map((g) => `<tr><td>${esc(g.label)}</td><td class="num">${g.testable ? pct(g.high.rate) : '–'}</td><td class="num">${g.testable ? pct(g.low.rate) : '–'}</td><td class="num">${g.testable ? n2(g.rho) : '–'}</td><td>${g.strong ? 'effetto dose' : g.testable ? 'nessun effetto chiaro' : 'non misurabile'}</td></tr>`).join('')}
    </table>` : '';
  const weighBlock = weigh && weigh.ready ? `
    <h2>Cibo o stress</h2>
    <p>${weigh.verdict === 'poco' ? 'Né i fattori di cibo né quelli di stress prevedono le giornate difficili meglio del caso (validazione su giorni non usati per il calcolo).'
    : `Quota spiegata (devianza in cross-validation): cibo ${Math.round(weigh.foodShare * 100)}%, stress ${Math.round(weigh.stressShare * 100)}%. Fattori di cibo: ${esc(weigh.suspects.join(', '))}, carico FODMAP.`}</p>
    <table><tr><th></th><th class="num">senza ${esc(weigh.topLabel || 'cibo')}</th><th class="num">con</th></tr>
    <tr><td>stress basso</td><td class="num">${pct(weigh.grid.none.rate)} (${weigh.grid.none.n} gg)</td><td class="num">${pct(weigh.grid.food.rate)} (${weigh.grid.food.n} gg)</td></tr>
    <tr><td>stress alto</td><td class="num">${pct(weigh.grid.stress.rate)} (${weigh.grid.stress.n} gg)</td><td class="num">${pct(weigh.grid.both.rate)} (${weigh.grid.both.n} gg)</td></tr></table>` : '';
  const modelBlock = model && model.ready ? `
    <h2>Modello personale di previsione</h2>
    <p>Regressione logistica regolarizzata addestrata su ${model.days} giorni (${model.bad} critici).
    Validazione incrociata a blocchi temporali: AUC ${n2(model.auc)}, Brier skill score ${n2(model.skill)} rispetto alla frequenza di base.
    Qualità: <strong>${esc(model.quality)}</strong>.</p>
    <p>Fattori con peso maggiore: ${model.weights.map((w) => `${esc(w.label)} (${w.w > 0 ? '+' : ''}${dec(w.w, 2)})`).join(', ') || '–'}.</p>` : '';

  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8">
<title>${APP_NAME} – report ${todayISO()}</title>
<style>
  body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#251A2E;margin:32px;max-width:820px;line-height:1.45;font-size:13px}
  h1{font-size:22px;margin:0 0 4px} h2{font-size:15px;margin:24px 0 8px;border-bottom:2px solid #E3DEEA;padding-bottom:4px}
  .meta{color:#6E6478;margin-bottom:16px} .verdict{background:#F4F2F8;border-left:4px solid #2E9E6A;padding:12px 14px;border-radius:6px}
  table{border-collapse:collapse;width:100%} td,th{padding:4px 6px;border-bottom:1px solid #EEE;text-align:left;vertical-align:top}
  th{font-weight:600;color:#6E6478} .num{text-align:right;font-variant-numeric:tabular-nums}
  .bar{width:40%} .bar span{display:block;height:10px;border-radius:5px}
  .note{color:#6E6478;font-style:italic} .warn{background:#F8E1E9;border-left:4px solid #C8416A;padding:10px 14px;border-radius:6px;margin-bottom:12px} .foot{margin-top:28px;color:#6E6478;font-size:11px}
</style></head><body>
<h1>Diario intestino, cibo e stress</h1>
<div class="meta">${name ? `${esc(name)}, ` : ''}generato il ${formatFull(todayISO())} con ${APP_NAME} ${APP_VERSION}<br>
${cov.days} giorni registrati, ${cov.events} evacuazioni (${cov.badEvents} molli o liquide), ${cov.mealDays} giorni con pasti, ${cov.checkinDays} check-in giornalieri.</div>
${warnBlock}
<div class="verdict"><strong>${esc(verdict.title)}</strong><br>${esc(verdict.text)}</div>
${clinicalBlock}
<h2>Consistenza (scala di Bristol), ${totalStool} evacuazioni</h2>
<table>${distRows}</table>
<h2>Cibi e categorie sospetti</h2>
${suspects.length ? `<table><tr><th>Cibo</th><th>Evidenza</th><th class="num">Rischio rel.</th><th class="num">Con</th><th class="num">Senza</th><th class="num">p</th><th>Finestra</th></tr>${foodRows}</table>
<p class="note">Rischio relativo di feci molli/liquide entro 24 h dal pasto rispetto alle evacuazioni senza quel cibo; test esatto di Fisher unilaterale con correzione di Benjamini-Hochberg.</p>` : '<p>Nessun cibo con segnale sufficiente.</p>'}
<h2>Stress, sonno e lavoro</h2>
<table>
<tr><td>Giornate critiche (${sa.badDays.days})</td><td>stress medio ${n2(sa.badDays.avgStress)}, umore ${n2(sa.badDays.avgMood)}, sonno ${n2(sa.badDays.avgSleep)}, lavoro ${pct(sa.badDays.workPct)}</td></tr>
<tr><td>Giornate normali (${sa.normalDays.days})</td><td>stress medio ${n2(sa.normalDays.avgStress)}, umore ${n2(sa.normalDays.avgMood)}, sonno ${n2(sa.normalDays.avgSleep)}, lavoro ${pct(sa.normalDays.workPct)}</td></tr>
<tr><td>Stress alto vs basso</td><td>rischio ×${n2(sa.stressRR.rr)} (p = ${n2(sa.stressRR.p)})</td></tr>
<tr><td>Problemi a lavoro</td><td>rischio ×${n2(sa.workRR.rr)} (p = ${n2(sa.workRR.p)})</td></tr>
<tr><td>Sonno scarso vs buono</td><td>rischio ×${n2(sa.sleepRR.rr)} (p = ${n2(sa.sleepRR.p)})</td></tr>
<tr><td>Spearman stress ↔ intestino (stesso giorno)</td><td>${n2(sa.rhoSameDay)} (n = ${sa.n})</td></tr>
<tr><td>Spearman stress ieri → intestino oggi</td><td>${n2(sa.rhoLag1)} (n = ${sa.nLag1})</td></tr>
<tr><td>Spearman intestino ieri → stress oggi</td><td>${n2(sa.rhoReverse)} (n = ${sa.nReverse})</td></tr>
</table>
${weighBlock}
${fodmapBlock}
${modelBlock}
<h2>Cronologia</h2>
<table>${timeline}</table>
<div class="foot">Report generato automaticamente da un diario personale. Mostra correlazioni, non costituisce una diagnosi medica.</div>
</body></html>`;
}
