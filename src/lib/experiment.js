// =====================================================================
//  ESPERIMENTO DI CONFERMA (n-of-1)
// ---------------------------------------------------------------------
//  Ispirato a TummyTrials (Karkar et al., CHI 2017): 12 giorni in blocchi
//  alterni da 3 (senza → con → senza → con). Il diario trova correlazioni,
//  solo un esperimento può confermare una causa.
//
//  Il primo giorno di ogni blocco dopo il primo è di "lavaggio": il transito
//  dura fino a 48 h, quindi quel giorno risente ancora del blocco precedente
//  e non entra nel confronto.
// =====================================================================

import { daysBetween, shiftISO, todayISO } from './dates';
import { categoriesOf, normKey, contextOf } from './foods';
import { makeId } from './entries';
import { fisherGreater, isBad, ilPct } from './stats';

export const BLOCK_DAYS = 3;
export const PATTERN = ['senza', 'con', 'senza', 'con'];
export const TOTAL_DAYS = BLOCK_DAYS * PATTERN.length;

export function createExperiment({ item, label, isCategory, startDate }) {
  return {
    id: makeId(),
    item, // 'cat:lattosio' oppure il nome normalizzato del cibo
    label,
    isCategory: !!isCategory,
    startDate,
    status: 'active',
    createdAt: Date.now(),
  };
}

export function endDate(exp) {
  return shiftISO(exp.startDate, TOTAL_DAYS - 1);
}

export function dayInfo(exp, date) {
  const idx = daysBetween(exp.startDate, date);
  if (idx < 0 || idx >= TOTAL_DAYS) return null;
  const block = Math.floor(idx / BLOCK_DAYS);
  const dayInBlock = idx % BLOCK_DAYS;
  return {
    index: idx,
    block,
    dayInBlock,
    phase: PATTERN[block],
    washout: block > 0 && dayInBlock === 0,
  };
}

export function mealHasTarget(meal, exp) {
  if (exp.item.startsWith('ctx:')) return contextOf(meal).includes(exp.item.slice(4));
  if (exp.isCategory) {
    const c = exp.item.replace(/^cat:/, '');
    return meal.foods.some((f) => categoriesOf(f).includes(c));
  }
  return meal.foods.some((f) => normKey(f) === exp.item);
}

export function evaluate(exp, entries, today = todayISO()) {
  const days = [];
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const date = shiftISO(exp.startDate, i);
    const info = dayInfo(exp, date);
    const meals = entries.filter((e) => e.kind === 'meal' && e.date === date);
    const stools = entries.filter((e) => e.kind === 'stool' && e.date === date);
    const ate = meals.some((m) => mealHasTarget(m, exp));
    const past = date <= today;
    const logged = meals.length > 0;
    days.push({
      date,
      ...info,
      past,
      logged,
      ate,
      adherent: !logged ? null : info.phase === 'con' ? ate : !ate,
      stools: stools.length,
      bad: stools.filter(isBad).length,
    });
  }

  const elapsed = days.filter((d) => d.past);
  const judged = elapsed.filter((d) => d.adherent !== null);
  const adherence = judged.length ? judged.filter((d) => d.adherent).length / judged.length : null;
  const current = dayInfo(exp, today);
  const finished = today > endDate(exp);

  const arm = (phase) => {
    const ds = days.filter((d) => d.past && d.phase === phase && !d.washout);
    const events = ds.reduce((s, d) => s + d.stools, 0);
    const bad = ds.reduce((s, d) => s + d.bad, 0);
    return { days: ds.length, events, bad, rate: events ? bad / events : null };
  };
  const con = arm('con');
  const senza = arm('senza');

  let result = null;
  if (finished || elapsed.length === TOTAL_DAYS) {
    const p = fisherGreater(con.bad, con.events - con.bad, senza.bad, senza.events - senza.bad);
    let outcome;
    let text;
    if (con.events < 3 || senza.events < 3) {
      outcome = 'incerto';
      text = 'Troppe poche evacuazioni registrate nei giorni utili per un confronto.';
    } else if (adherence !== null && adherence < 0.7) {
      outcome = 'incerto';
      text = 'Il piano è stato seguito meno del 70% dei giorni: il confronto non è affidabile.';
    } else {
      const rc = con.rate;
      const rs = senza.rate;
      if (con.bad >= 2 && rc >= 2 * Math.max(rs, 0.05)) {
        outcome = 'confermato';
        text = `Nei giorni CON era molle o liquido ${ilPct(rc)} delle evacuazioni, contro ${ilPct(rs)} nei giorni SENZA. Il sospetto è confermato.`;
      } else if (rc <= rs * 1.2 + 0.05) {
        outcome = 'smentito';
        text = `Nei giorni CON e SENZA i risultati sono simili (${Math.round(rc * 100)}% contro ${Math.round(rs * 100)}%). Probabilmente non è questo il colpevole.`;
      } else {
        outcome = 'incerto';
        text = `Un po’ peggio nei giorni CON (${Math.round(rc * 100)}% contro ${Math.round(rs * 100)}%), ma non abbastanza per una conclusione. Puoi ripetere il test.`;
      }
    }
    result = { outcome, text, p };
  }

  return { days, adherence, current, finished, con, senza, result };
}

export function todayInstruction(exp, today = todayISO()) {
  const info = dayInfo(exp, today);
  if (!info) return null;
  if (exp.item.startsWith('ctx:')) {
    const l = exp.label.toLowerCase();
    return { ...info, text: info.phase === 'con' ? `Oggi come capita, anche “${l}”` : `Oggi niente pasti “${l}”` };
  }
  return {
    ...info,
    text: info.phase === 'con'
      ? `Oggi CON ${exp.isCategory ? 'un alimento di questa categoria' : `"${exp.label}"`}`
      : `Oggi SENZA ${exp.isCategory ? 'alimenti di questa categoria' : `"${exp.label}"`}`,
  };
}
