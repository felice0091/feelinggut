import React, { useMemo, useState } from 'react';
import { View, Pressable, StyleSheet, Text } from 'react-native';
import { Screen, T, Block, SectionHead, Pill, Button, ProgressBar, Icon, Segmented } from '../components/ui';
import {
  BristolTimeline, StressGutChart, DistributionBars, ColumnChart, CompositionChart, CompareBars,
} from '../components/charts';
import { colors, fonts, radius, space } from '../theme';
import { useStore } from '../store';
import { GRADE_ORDER } from '../lib/stats';
import { CATEGORIES } from '../lib/foods';
import { MIN_DAYS } from '../lib/model';
import { dec } from '../lib/format';
import { todayISO, daysBetween } from '../lib/dates';
import { haptic } from '../lib/platform';
import {
  PERIODS, periodRange, shiftAnchor, allowedUnits, defaultUnit, series, clinicalSummary, warningSigns, ROME_TEXT,
} from '../lib/series';

export const GRADE_STYLE = {
  forte: { label: 'Evidenza forte', color: colors.white, bg: colors.beet },
  moderata: { label: 'Evidenza moderata', color: colors.ink, bg: colors.amber },
  debole: { label: 'Segnale debole', color: colors.ink, bg: colors.sunken },
  nessuna: { label: 'Nessun legame', color: colors.floraDeep, bg: colors.floraSoft },
  insufficiente: { label: 'Pochi dati', color: colors.inkSoft, bg: colors.sunken },
};

// Il tipo di verdetto si legge dal colore del blocco e dall'icona
const VERDICT_TONE = {
  cibo: { bg: colors.amberSoft, icon: 'restaurant', color: colors.amberDeep },
  stress: { bg: colors.plumSoft, icon: 'pulse', color: colors.plum },
  entrambi: { bg: colors.beetSoft, icon: 'link', color: colors.beet },
  debole: { bg: colors.surface, icon: 'help-circle', color: colors.inkSoft },
  nessuno: { bg: colors.floraSoft, icon: 'leaf', color: colors.floraDeep },
  'pochi-dati': { bg: colors.surface, icon: 'hourglass', color: colors.inkSoft },
  fodmap: { bg: colors.amberSoft, icon: 'nutrition', color: colors.amberDeep },
};

const pct = (x) => (x === null || x === undefined || Number.isNaN(x) ? '–' : `${Math.round(x * 100)}%`);

// Etichette dei confronti, uguali in tutta la pagina
const VERDICTS = {
  conta: { label: 'Conta', color: colors.white, bg: colors.beet },
  forse: { label: 'Forse: servono più giorni', color: colors.ink, bg: colors.amberSoft },
  no: { label: 'Nessuna differenza chiara', color: colors.floraDeep, bg: colors.floraSoft },
  pochi: { label: 'Pochi giorni', color: colors.inkSoft, bg: colors.sunken },
};

function compareVerdict(rr) {
  if (rr.a + rr.b < 3 || rr.c + rr.d < 3) return 'pochi';
  if (rr.p < 0.05 && rr.rr >= 1.5 && rr.a >= 3) return 'conta';
  if (rr.rr >= 1.5 && rr.a >= 2) return 'forse';
  return 'no';
}

// ---------------------------------------------------------------------
//  Piccoli componenti
// ---------------------------------------------------------------------
function More({ label = 'Come si legge', children }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 8 }}>
      <Pressable onPress={() => { haptic.tap(); setOpen((o) => !o); }} style={styles.moreBtn} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Icon name={open ? 'chevron-up' : 'information-circle-outline'} size={16} color={colors.floraDeep} />
        <Text style={styles.moreText}>{open ? 'Chiudi la spiegazione' : label}</Text>
      </Pressable>
      {open ? <View style={styles.moreBody}>{children}</View> : null}
    </View>
  );
}

function Glossary() {
  return (
    <More label="Come leggere questa pagina">
      <T v="small" style={styles.gl}><Text style={styles.glb}>Giornata difficile</Text>: almeno un’evacuazione molle o liquida (tipo 6–7 della scala di Bristol) oppure 3 o più evacuazioni nello stesso giorno.</T>
      <T v="small" style={styles.gl}><Text style={styles.glb}>Rischio ×2</Text>: dopo quel cibo le feci molli sono capitate il doppio delle volte rispetto a quando non c’era. ×1 vuol dire nessuna differenza.</T>
      <T v="small" style={styles.gl}><Text style={styles.glb}>Evidenza forte, moderata, debole</Text>: quanto è improbabile che la differenza sia solo un caso. Il calcolo tiene conto che si confrontano decine di cibi insieme, quindi una differenza deve essere netta per contare.</T>
      <T v="small" style={styles.gl}><Text style={styles.glb}>“12 su 20”</Text>: accanto a ogni percentuale c’è sempre da quanti casi viene. Con pochi casi una percentuale alta può essere fortuna.</T>
      <T v="small" style={styles.gl}>Le analisi in alto usano tutto il diario. In “Andamento nel tempo” scegli tu il periodo e come raggruppare i giorni.</T>
    </More>
  );
}

function WarningCard({ signs }) {
  if (!signs.length) return null;
  return (
    <View style={styles.warn}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="alert-circle" size={20} color={colors.beet} />
        <T v="h3" style={{ flex: 1 }}>Da riferire al medico</T>
      </View>
      {signs.map((s) => <T key={s.key} v="small" style={{ color: colors.ink, marginTop: 6 }}>{s.text}</T>)}
      <T v="tiny" style={{ marginTop: 8 }}>
        Sangue nelle feci, sintomi che svegliano di notte, perdita di peso non voluta, febbre o disturbi iniziati dopo i 50 anni vanno sempre valutati da un medico, qualunque cosa dica l’analisi dei cibi.
      </T>
    </View>
  );
}

// ---------------------------------------------------------------------
//  Cibo o stress
// ---------------------------------------------------------------------
const WEIGH_TEXT = {
  cibo: 'Pesa di più il cibo',
  stress: 'Pesa di più lo stress',
  pari: 'Cibo e stress pesano in modo simile',
  poco: 'Per ora né il cibo né lo stress spiegano molto',
};

function WeighBlock({ w }) {
  if (!w.ready) {
    return (
      <Block>
        <T v="body">Per confrontare cibo e stress servono almeno {w.needed} giorni con evacuazioni e check-in serale, con giornate sia difficili sia normali.</T>
        <View style={[styles.lockRow, { marginTop: 12 }]}><T v="tiny">Giorni utili</T><T v="tiny">{Math.min(w.days, w.needed)} di {w.needed}</T></View>
        <ProgressBar value={w.days / w.needed} color={colors.plum} />
      </Block>
    );
  }
  const f = Math.round(w.foodShare * 100);
  const g = w.grid;
  const Cell = ({ c, label }) => (
    <View style={[styles.gridCell, { backgroundColor: c.rate === null ? colors.sunken : c.rate >= 0.5 ? colors.beetSoft : c.rate >= 0.25 ? colors.amberSoft : colors.floraSoft }]}>
      <Text style={styles.gridNum}>{pct(c.rate)}</Text>
      <T v="tiny" style={{ textAlign: 'center' }}>{label}</T>
      <T v="tiny">{c.n ? `${c.bad} su ${c.n} giorni` : 'nessun giorno'}</T>
    </View>
  );
  return (
    <Block>
      <T v="h3">{WEIGH_TEXT[w.verdict]}</T>
      {w.verdict !== 'poco' ? (
        <View style={[styles.split, { marginTop: 12 }]}>
          <View style={{ flex: Math.max(f, 1), backgroundColor: colors.amber, justifyContent: 'center', paddingLeft: 10 }}>
            {f >= 18 ? <Text style={styles.splitText}>Cibo {f}%</Text> : null}
          </View>
          <View style={{ flex: Math.max(100 - f, 1), backgroundColor: colors.plum, justifyContent: 'center', paddingLeft: 10 }}>
            {100 - f >= 18 ? <Text style={[styles.splitText, { color: colors.white }]}>Stress {100 - f}%</Text> : null}
          </View>
        </View>
      ) : null}
      <T v="small" style={{ marginTop: 10, color: colors.ink }}>
        {w.verdict === 'poco'
          ? 'Sapere cosa hai mangiato o com’era lo stress non aiuta, per ora, a indovinare quali giorni saranno difficili. Servono più dati, oppure la causa è altrove.'
          : 'La barra dice quanto aiuta ciascuno dei due a indovinare quali giorni saranno difficili.'}
      </T>
      <More>
        <T v="small" style={styles.gl}>Immagina di dover indovinare, giorno per giorno, se sarà una giornata difficile. L’app prova con i soli fattori di cibo ({[...w.suspects, 'carico FODMAP'].join(', ')}), poi con i soli fattori di stress (stress di oggi e di ieri, lavoro, sonno), poi con tutti insieme.</T>
        <T v="small" style={styles.gl}>Per non barare, ogni prova è fatta su giorni tenuti da parte e non usati per il calcolo (validazione incrociata). La barra divide il miglioramento ottenuto tra cibo e stress.</T>
      </More>

      <T v="smallStrong" style={{ marginTop: space.l }}>Quante giornate sono state difficili</T>
      <T v="tiny" style={{ marginBottom: 8 }}>
        Giorni divisi secondo {w.topLabel ? `“${w.topLabel}”` : 'il cibo'} e lo stress (alto oggi o ieri, oppure problemi a lavoro).
      </T>
      <View style={styles.gridRow}>
        <View style={styles.gridLabel} />
        <T v="tiny" style={styles.gridColHead}>senza</T>
        <T v="tiny" style={styles.gridColHead} numberOfLines={2}>{w.gridCon}</T>
      </View>
      <View style={styles.gridRow}>
        <T v="tiny" style={styles.gridLabel}>stress basso</T>
        <Cell c={g.none} label="né l’uno né l’altro" />
        <Cell c={g.food} label="solo cibo" />
      </View>
      <View style={styles.gridRow}>
        <T v="tiny" style={styles.gridLabel}>stress alto</T>
        <Cell c={g.stress} label="solo stress" />
        <Cell c={g.both} label="tutti e due" />
      </View>
    </Block>
  );
}

// ---------------------------------------------------------------------
//  Cibi
// ---------------------------------------------------------------------
function FoodRow({ f, onTest, canTest }) {
  const [open, setOpen] = useState(false);
  const g = GRADE_STYLE[f.grade];
  const catKey = f.isCategory ? f.item.replace(/^cat:/, '') : null;
  const what = f.isContext ? 'pasti così' : f.isCategory ? 'questa categoria' : 'questo cibo';
  return (
    <Pressable onPress={() => setOpen((o) => !o)} style={styles.foodRow} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T v="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>{f.label}</T>
        <Pill label={g.label} color={g.color} bg={g.bg} />
      </View>
      {f.isCategory ? <T v="tiny" style={{ marginTop: 2 }}>Comprende: {f.members.slice(0, 5).join(', ')}{f.members.length > 5 ? '…' : ''}</T> : null}
      <T v="tiny" style={{ marginTop: 10, marginBottom: 6 }}>Evacuazioni molli o liquide nelle 24 ore dopo il pasto</T>
      <CompareBars rows={[
        { label: `con ${what}`, k: f.a, n: f.exposed, color: colors.beet },
        { label: 'senza', k: f.c, n: f.notExposed, color: colors.inkFaint },
      ]} />
      {f.grade !== 'insufficiente' ? (
        <T v="small" style={{ marginTop: 6, color: colors.ink }}>
          {f.rr >= 1.15 ? `Rischio ×${dec(f.rr, 1)}: ` : ''}
          {GRADE_ORDER[f.grade] >= 3 ? 'differenza troppo grande per essere un caso.' : f.grade === 'debole' ? 'una differenza c’è, ma potrebbe essere un caso.' : 'nessuna differenza che conti.'}
        </T>
      ) : <T v="small" style={{ marginTop: 6 }}>Servono più pasti con e senza, in giorni diversi.</T>}
      {open ? (
        <View style={{ marginTop: 8, gap: 4 }}>
          {f.bestWindow ? <T v="small">Quando colpisce di più: {f.bestWindow.label} dopo il pasto ({f.bestWindow.mech}).</T> : null}
          {catKey ? <T v="small">Perché può dare problemi: {CATEGORIES[catKey].why}.</T> : null}
          {f.adjustedRR !== undefined ? <T v="small">Rischio ricalcolato tenendo fermo il sospetto principale: ×{dec(f.adjustedRR, 1)}.</T> : null}
          <T v="tiny">Test esatto di Fisher p = {f.p < 0.001 ? '< 0,001' : dec(f.p, 3)}; corretto per i test multipli q = {dec(f.q, 2)}.</T>
          {f.notes.map((n) => <T key={n} v="small" style={{ fontStyle: 'italic' }}>{n}</T>)}
          {canTest && GRADE_ORDER[f.grade] >= 2 ? (
            <Button label="Verificalo con un esperimento" icon="flask-outline" kind="soft" small onPress={() => onTest(f)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
          ) : null}
        </View>
      ) : <T v="tiny" style={{ marginTop: 4, color: colors.floraDeep }}>Tocca per i dettagli</T>}
    </Pressable>
  );
}

// ---------------------------------------------------------------------
//  FODMAP
// ---------------------------------------------------------------------
function fodVerdict(g) {
  if (!g.testable) return { label: 'Sempre la stessa quantità', color: colors.inkSoft, bg: colors.sunken };
  if (g.strong) return { label: 'La quantità conta', color: colors.white, bg: colors.beet };
  if (g.high.days < 3 || g.low.days < 3) return VERDICTS.pochi;
  if (g.rr >= 1.5 && g.high.bad >= 2) return VERDICTS.forse;
  return VERDICTS.no;
}

function FodmapBlock({ fm }) {
  if (!fm.ready) {
    return <Block><T v="small">Servono almeno 8 giorni con pasti ed evacuazioni registrati per capire se la quantità di FODMAP fa differenza.</T></Block>;
  }
  return (
    <Block>
      <T v="small" style={{ color: colors.ink }}>
        Divido i tuoi giorni in tre gruppi, da quelli con meno FODMAP a quelli con di più, e confronto il gruppo “più” con il gruppo “meno”: quante di quelle giornate sono state difficili?
      </T>
      <T v="smallStrong" style={{ marginTop: space.l, marginBottom: 6 }}>Tutti i FODMAP insieme</T>
      <CompareBars rows={[
        { label: 'giorni con più', k: fm.high.bad, n: fm.high.days, color: colors.beet },
        { label: 'giorni con meno', k: fm.low.bad, n: fm.low.days, color: colors.inkFaint },
      ]} />
      {fm.strong ? <T v="small" style={{ marginTop: 4, color: colors.beet, fontFamily: fonts.semibold }}>La quantità conta: differenza troppo grande per essere un caso.</T> : null}
      {fm.groups.map((g) => {
        const v = fodVerdict(g);
        return (
          <View key={g.group} style={styles.fodRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <T v="smallStrong" style={{ flex: 1 }}>{g.label}</T>
              <Pill label={v.label} color={v.color} bg={v.bg} />
            </View>
            {g.testable ? (
              <CompareBars rows={[
                { label: 'giorni con più', k: g.high.bad, n: g.high.days, color: colors.beet },
                { label: 'giorni con meno', k: g.low.bad, n: g.low.days, color: colors.inkFaint },
              ]} />
            ) : <T v="tiny">Ne hai mangiato sempre più o meno la stessa quantità, quindi non c’è niente da confrontare.</T>}
          </View>
        );
      })}
      <More>
        <T v="small" style={styles.gl}><Text style={styles.glb}>Quanti FODMAP in un giorno</Text>: 2 punti per ogni cibo ad alto contenuto e 1 per quelli medi (porzioni tipiche, dati Monash University). Si contano i pasti da ieri a mezzogiorno fino all’ultima evacuazione del giorno, perché il cibo impiega ore ad arrivare al colon. Il tuo giorno medio vale {dec(fm.avgLoad, 1)} punti.</T>
        <T v="small" style={styles.gl}><Text style={styles.glb}>Perché “nessuna differenza chiara” anche con numeri diversi</Text>: con pochi giorni per gruppo, 4 su 6 contro 9 su 20 può succedere per caso. Una differenza “conta” solo se supera un test statistico, corretto perché i sottogruppi sono cinque.</T>
        <T v="small" style={styles.gl}><Text style={styles.glb}>Cosa fare</Text>: un sottogruppo che conta si verifica riducendolo per qualche giorno con l’esperimento di 12 giorni, come nella fase di reintroduzione della dieta low-FODMAP, meglio se seguiti da un dietista.</T>
      </More>
    </Block>
  );
}

// ---------------------------------------------------------------------
//  Andamento nel tempo (periodo e raggruppamento a scelta)
// ---------------------------------------------------------------------
function Delta({ cur, prev, goodWhenLower = true, neutral }) {
  if (prev === null || prev === undefined || cur === null || cur === undefined) return null;
  const d = cur - prev;
  if (Math.abs(d) < 0.02) return <T v="tiny">come prima</T>;
  const better = goodWhenLower ? d < 0 : d > 0;
  const color = neutral ? colors.inkSoft : better ? colors.floraDeep : colors.beet;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Icon name={d > 0 ? 'arrow-up' : 'arrow-down'} size={12} color={color} />
      <T v="tiny" style={{ color }}>prima {neutral ? dec(prev, 1) : pct(prev)}</T>
    </View>
  );
}

function Tile({ title, value, sub, delta }) {
  return (
    <View style={styles.tile}>
      <T v="tiny">{title}</T>
      <Text style={styles.tileNum}>{value}</Text>
      {delta}
      {sub ? <T v="tiny" style={{ marginTop: 2 }}>{sub}</T> : null}
    </View>
  );
}

function TrendSection({ entries, analysis, today }) {
  const first = analysis.cov.first;
  const [kind, setKind] = useState('month');
  const [anchor, setAnchor] = useState(today);
  const [unitPick, setUnitPick] = useState(null);
  const range = periodRange(kind, anchor, first, today);
  const units = allowedUnits(range);
  const unit = unitPick && units.some((u) => u.key === unitPick) ? unitPick : defaultUnit(range);
  const items = useMemo(() => series(entries, analysis.gut, analysis.psy, range, unit), [entries, analysis, range.start, range.end, unit]);
  const sum = useMemo(() => clinicalSummary(entries, analysis.gut, analysis.psy, range, first), [entries, analysis, range.start, range.end, first]);
  const { cur, prev, rome } = sum;
  const canBack = kind !== 'all' && first && range.start > first;
  const canFwd = kind !== 'all' && range.fullEnd < today;
  const days = daysBetween(range.start, range.end) + 1;
  const dist = useMemo(() => {
    const d = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
    entries.forEach((e) => { if (e.kind === 'stool' && e.date >= range.start && e.date <= range.end) d[e.bristol] += 1; });
    return d;
  }, [entries, range.start, range.end]);
  const unitWord = { day: 'giorno', week: 'settimana', month: 'mese' }[unit];
  const r = (k, n) => (n ? k / n : null);
  const pr = (k, n) => (prev && n ? k / n : null);

  return (
    <View>
      <Segmented
        options={PERIODS.map((p) => ({ value: p.key, label: p.key === 'week' ? 'Sett.' : p.label }))}
        value={kind}
        onChange={(k) => { setKind(k); setAnchor(today); setUnitPick(null); }}
      />
      <View style={styles.navRow}>
        <Pressable disabled={!canBack} onPress={() => { haptic.tap(); setAnchor(shiftAnchor(kind, anchor, -1)); }} style={[styles.navBtn, !canBack && { opacity: 0.3 }]} accessibilityLabel="Periodo precedente">
          <Icon name="chevron-back" size={18} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="h3">{range.label}</T>
          <T v="tiny">{cur.gutDays} giorni registrati su {days}</T>
        </View>
        <Pressable disabled={!canFwd} onPress={() => { haptic.tap(); setAnchor(shiftAnchor(kind, anchor, 1)); }} style={[styles.navBtn, !canFwd && { opacity: 0.3 }]} accessibilityLabel="Periodo successivo">
          <Icon name="chevron-forward" size={18} />
        </Pressable>
      </View>
      {units.length > 1 ? (
        <View style={styles.unitRow}>
          <T v="tiny">Raggruppa per</T>
          {units.map((u) => (
            <Pressable key={u.key} onPress={() => { haptic.tap(); setUnitPick(u.key); }} style={[styles.unitChip, unit === u.key && styles.unitChipOn]}>
              <Text style={[styles.unitText, unit === u.key && { color: colors.white }]}>{u.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {!cur.total && !cur.gutDays ? (
        <Block style={{ marginTop: space.l }}><T v="small">Nessuna evacuazione registrata in questo periodo.</T></Block>
      ) : (
        <View>
          {/* Indicatori clinici */}
          <Block style={{ marginTop: space.l }}>
            <T v="h3">Indicatori del periodo</T>
            <T v="tiny" style={{ marginBottom: 10 }}>{prev ? `Freccia: confronto con il periodo precedente (${sum.prevRange.label}).` : 'Nessun periodo precedente con dati da confrontare.'}</T>
            <View style={styles.tiles}>
              <Tile title="Evacuazioni al giorno" value={cur.perDay !== null ? dec(cur.perDay, 1) : '–'}
                delta={<Delta cur={cur.perDay} prev={prev && prev.perDay} neutral />} sub="normale: da 3 a settimana a 3 al giorno" />
              <Tile title="Molli o liquide (6–7)" value={pct(r(cur.loose, cur.total))} sub={`${cur.loose} su ${cur.total}`}
                delta={<Delta cur={r(cur.loose, cur.total)} prev={pr(prev && prev.loose, prev && prev.total)} />} />
              <Tile title="Dure (1–2)" value={pct(r(cur.hard, cur.total))} sub={`${cur.hard} su ${cur.total}`}
                delta={<Delta cur={r(cur.hard, cur.total)} prev={pr(prev && prev.hard, prev && prev.total)} />} />
              <Tile title="Giornate senza disturbi" value={pct(r(cur.normalDays, cur.gutDays))} sub={`${cur.normalDays} su ${cur.gutDays} giorni`}
                delta={<Delta cur={r(cur.normalDays, cur.gutDays)} prev={pr(prev && prev.normalDays, prev && prev.gutDays)} goodWhenLower={false} />} />
              <Tile title="Con urgenza" value={pct(r(cur.urgency, cur.total))} sub={`${cur.urgency} su ${cur.total}`}
                delta={<Delta cur={r(cur.urgency, cur.total)} prev={pr(prev && prev.urgency, prev && prev.total)} />} />
              <Tile title="Con dolore o crampi" value={pct(r(cur.pain, cur.total))} sub={`${cur.pain} su ${cur.total}`}
                delta={<Delta cur={r(cur.pain, cur.total)} prev={pr(prev && prev.pain, prev && prev.total)} />} />
            </View>
            <View style={styles.rome}>
              <T v="smallStrong">Profilo delle feci (criteri di Roma IV)</T>
              {rome.ready ? (
                <T v="small" style={{ color: colors.ink, marginTop: 2 }}>
                  {ROME_TEXT[rome.code]}{rome.code !== 'normale' ? ` Nei giorni con feci anomale: ${pct(rome.loosePct)} molli, ${pct(rome.hardPct)} dure.` : ''}
                </T>
              ) : <T v="small" style={{ marginTop: 2 }}>Servono almeno 14 giorni e 10 evacuazioni nel periodo.</T>}
              <T v="tiny" style={{ marginTop: 4 }}>
                Le categorie di Roma IV sono il modo standard con cui i gastroenterologi descrivono le feci. Qui sono solo un riassunto da mostrare al medico: non dicono se hai l’intestino irritabile, che si diagnostica in visita.
              </T>
            </View>
          </Block>

          {/* Consistenza */}
          <T v="h3" style={styles.chartTitle}>Consistenza</T>
          <T v="tiny" style={{ marginBottom: 8 }}>
            {unit === 'day'
              ? 'Ogni punto è un’evacuazione: in alto le molli, in basso le dure. La fascia verde (tipi 3–5) è la zona normale.'
              : `Per ogni ${unitWord}, quante evacuazioni erano dure, normali o molli.`}
          </T>
          <Block>
            {unit === 'day'
              ? <BristolTimeline series={items.map((b) => ({ date: b.start, stools: b.stools }))} />
              : <CompositionChart items={items} />}
          </Block>

          {/* Giornate difficili e stress */}
          <T v="h3" style={styles.chartTitle}>Giornate difficili e stress</T>
          <T v="tiny" style={{ marginBottom: 8 }}>
            {unit === 'day'
              ? 'Le colonne mostrano quanto è andata male la pancia ogni giorno (rosa = giornata difficile); la linea viola è lo stress. Se salgono insieme, lo stress conta.'
              : `Le colonne sono la percentuale di giornate difficili per ${unitWord}; la linea viola è lo stress medio (da 1 a 5).`}
          </T>
          <Block>
            {unit === 'day'
              ? <StressGutChart series={items.map((b) => ({ date: b.start, gut: analysis.gut[b.start] || null, psy: analysis.psy[b.start] || null }))} />
              : (
                <View>
                  <ColumnChart items={items} value={(b) => (b.gutDays ? b.badDays / b.gutDays : null)} max={1}
                    color={(b, v) => (v >= 0.5 ? colors.beet : v >= 0.25 ? colors.amber : colors.flora)} line={(b) => b.avgStress} />
                  <View style={styles.legendRow}>
                    <View style={[styles.key, { backgroundColor: colors.beet }]} /><T v="tiny">% giornate difficili</T>
                    <View style={[styles.keyLine, { marginLeft: 12 }]} /><T v="tiny">stress medio</T>
                  </View>
                </View>
              )}
          </Block>

          {/* Frequenza */}
          <T v="h3" style={styles.chartTitle}>Quante evacuazioni</T>
          <T v="tiny" style={{ marginBottom: 8 }}>
            {unit === 'day' ? 'Evacuazioni di ogni giorno.' : `Media di evacuazioni al giorno, per ${unitWord}.`} La fascia verde va da 3 a settimana a 3 al giorno, l’intervallo considerato normale.
          </T>
          <Block>
            <ColumnChart items={items} value={(b) => (b.gutDays ? (unit === 'day' ? b.total : b.perDay) : null)} max={3.5} band={[3 / 7, 3]}
              color={(b, v) => (v > 3 ? colors.beet : colors.plum)} />
          </Block>

          {/* Distribuzione */}
          <T v="h3" style={styles.chartTitle}>Come si distribuiscono</T>
          <T v="tiny" style={{ marginBottom: 8 }}>Quota di evacuazioni per ogni tipo della scala di Bristol nel periodo.</T>
          <Block><DistributionBars dist={dist} /></Block>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------
//  Schermata
// ---------------------------------------------------------------------
function rhoWords(r, n) {
  if (r === null) return n < 5 ? 'pochi dati' : 'non calcolabile';
  const a = Math.abs(r);
  const w = a >= 0.5 ? 'legame forte' : a >= 0.3 ? 'legame chiaro' : a >= 0.15 ? 'legame debole' : 'nessun legame';
  return `${w} (ρ ${r >= 0 ? '+' : '−'}${dec(a, 2)})`;
}

export default function InsightsScreen({ onOpenExperiment }) {
  const { analysis, model, weigh, activeExperiment, actions, entries, today } = useStore();
  const [showAll, setShowAll] = useState(false);
  const { cov, verdict, sa } = analysis;
  const foods = analysis.foods.filter((f) => !f.isContext);
  const ctxRows = analysis.foods.filter((f) => f.isContext);
  const visibleFoods = showAll ? foods : foods.filter((f) => GRADE_ORDER[f.grade] >= 2).slice(0, 6);
  const locked = verdict.code === 'pochi-dati';
  const signs = useMemo(() => warningSigns(entries, today || todayISO()), [entries, today]);

  const startTest = (f) => {
    actions.startExperiment({ item: f.item, label: f.baseLabel || f.label, isCategory: f.isCategory });
    onOpenExperiment();
  };

  const life = [
    { key: 'stress', title: 'Stress alto (4–5)', rr: sa.stressRR, a: 'giorni di stress alto', b: 'giorni tranquilli (1–2)' },
    { key: 'work', title: 'Problemi a lavoro', rr: sa.workRR, a: 'con problemi', b: 'senza problemi' },
    { key: 'sleep', title: 'Notte dormita male', rr: sa.sleepRR, a: 'dopo notti cattive', b: 'dopo notti buone' },
    { key: 'water', title: 'Poca acqua', rr: sa.waterRR, a: 'giorni con poca', b: 'giorni con il giusto' },
    { key: 'activity', title: 'Nessun movimento', rr: sa.activityRR, a: 'giorni fermi', b: 'giorni con movimento' },
  ];

  return (
    <Screen>
      <T v="hero">Analisi</T>
      <T v="small" style={{ marginTop: 4 }}>
        {cov.days ? `${cov.days} giorni nel diario, ${cov.events} evacuazioni di cui ${cov.badEvents} molli o liquide.` : 'Ancora nessun dato.'}
      </T>
      <Glossary />
      <WarningCard signs={signs} />

      {/* Verdetto */}
      <View style={[styles.verdict, { backgroundColor: VERDICT_TONE[verdict.code].bg }]}>
        <View style={styles.verdictHead}>
          <View style={[styles.verdictIcon, { backgroundColor: VERDICT_TONE[verdict.code].color }]}>
            <Icon name={VERDICT_TONE[verdict.code].icon} size={20} color={colors.white} />
          </View>
          <Text style={styles.verdictTitle}>{verdict.title}</Text>
        </View>
        <T v="body" style={{ marginTop: 8 }}>{verdict.text}</T>
        {locked ? (
          <View style={{ marginTop: space.l, gap: 10 }}>
            <View>
              <View style={styles.lockRow}><T v="tiny">Giorni con dati sull’intestino</T><T v="tiny">{Math.min(cov.gutDays, 7)} di 7</T></View>
              <ProgressBar value={cov.gutDays / 7} color={colors.flora} />
            </View>
            <View>
              <View style={styles.lockRow}><T v="tiny">Episodi di feci molli o liquide</T><T v="tiny">{Math.min(cov.badEvents, 3)} di 3</T></View>
              <ProgressBar value={cov.badEvents / 3} color={colors.beet} />
            </View>
          </View>
        ) : null}
        {verdict.top && GRADE_ORDER[verdict.top.grade] >= 3 && !activeExperiment ? (
          <Button label="Conferma con 12 giorni di test" icon="flask-outline" kind="dark" small onPress={() => startTest(verdict.top)} style={{ marginTop: space.l, alignSelf: 'flex-start' }} />
        ) : null}
        {activeExperiment ? (
          <Button label="Vai all’esperimento in corso" icon="flask" kind="ghost" small onPress={onOpenExperiment} style={{ marginTop: space.l, alignSelf: 'flex-start' }} />
        ) : null}
      </View>

      <SectionHead title="Cibo o stress: cosa pesa di più" />
      <WeighBlock w={weigh} />

      <SectionHead title="Cibi e categorie" action={foods.length ? (showAll ? 'Solo sospetti' : `Tutti (${foods.length})`) : null} onAction={() => setShowAll((v) => !v)} />
      <T v="small" style={{ marginBottom: 10 }}>
        Per ogni cibo: quante evacuazioni sono state molli o liquide nelle 24 ore dopo averlo mangiato, rispetto a quando non c’era.
      </T>
      <Block style={{ paddingVertical: 4 }}>
        {visibleFoods.length ? visibleFoods.map((f) => (
          <FoodRow key={f.item} f={f} onTest={startTest} canTest={!activeExperiment} />
        )) : (
          <T v="small" style={{ paddingVertical: 12 }}>
            {foods.length ? 'Nessun cibo mostra un segnale, per ora. Tocca “Tutti” per vedere l’elenco completo.' : 'Servono almeno 3 pasti con lo stesso cibo, e giornate senza, per calcolare qualcosa.'}
          </T>
        )}
      </Block>

      <SectionHead title="FODMAP: la quantità conta?" />
      <FodmapBlock fm={analysis.fodmap} />

      <SectionHead title="Come mangi" />
      <T v="small" style={{ marginBottom: 10 }}>Pasti di fretta, abbondanti, fuori casa o molto tardi: dalle scelte nel pasto, dalle note e dall’orario.</T>
      <Block style={{ paddingVertical: 4 }}>
        {ctxRows.length ? ctxRows.map((f) => <FoodRow key={f.item} f={f} onTest={startTest} canTest={!activeExperiment} />) : (
          <T v="small" style={{ paddingVertical: 12 }}>Ancora nessun pasto con queste indicazioni. Puoi segnarle nel pasto, alla voce “Come hai mangiato?”.</T>
        )}
      </Block>

      <SectionHead title="Stress, sonno e stile di vita" />
      <T v="small" style={{ marginBottom: 10 }}>Quante giornate sono state difficili, a confronto.</T>
      <Block>
        {life.map((l, i) => {
          const v = VERDICTS[compareVerdict(l.rr)];
          return (
            <View key={l.key} style={[styles.lifeRow, i === 0 && { borderTopWidth: 0, paddingTop: 0 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <T v="smallStrong" style={{ flex: 1 }}>{l.title}</T>
                <Pill label={v.label} color={v.color} bg={v.bg} />
              </View>
              <CompareBars rows={[
                { label: l.a, k: l.rr.a, n: l.rr.a + l.rr.b, color: colors.plum },
                { label: l.b, k: l.rr.c, n: l.rr.c + l.rr.d, color: colors.inkFaint },
              ]} />
            </View>
          );
        })}
        <View style={styles.lifeRow}>
          <T v="smallStrong">In che direzione va?</T>
          <T v="small" style={{ marginTop: 4, color: colors.ink }}>Stress di ieri → intestino di oggi: {rhoWords(sa.rhoLag1, sa.nLag1)}.</T>
          <T v="small" style={{ color: colors.ink }}>Intestino di ieri → stress di oggi: {rhoWords(sa.rhoReverse, sa.nReverse)}.</T>
          <More>
            <T v="small" style={styles.gl}>ρ (rho di Spearman) misura quanto due cose salgono e scendono insieme, da −1 a +1. Sopra +0,3 il legame è chiaro.</T>
            <T v="small" style={styles.gl}>Se la seconda riga è più forte della prima, è più probabile che sia la pancia a stressarti che il contrario: succede spesso nell’intestino irritabile con diarrea.</T>
          </More>
        </View>
      </Block>

      <SectionHead title="Andamento nel tempo" />
      <TrendSection entries={entries} analysis={analysis} today={today || todayISO()} />

      <SectionHead title="Modello personale" />
      <View style={styles.model}>
        {!model.ready ? (
          <View>
            <T v="body">Il modello di previsione si allena sui tuoi giorni. Servono almeno {MIN_DAYS} giorni con dati sull’intestino, con almeno 3 giornate difficili e 3 normali.</T>
            <View style={[styles.lockRow, { marginTop: 12 }]}><T v="tiny">Giorni disponibili</T><T v="tiny">{Math.min(model.days, MIN_DAYS)} di {MIN_DAYS}</T></View>
            <ProgressBar value={model.days / MIN_DAYS} color={colors.plum} />
          </View>
        ) : (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="sparkles" size={18} color={colors.plum} />
              <T v="bodyStrong" style={{ flex: 1 }}>Affidabilità {model.quality}</T>
            </View>
            <T v="small" style={{ marginTop: 6, color: colors.ink }}>
              {model.auc !== null && model.auc >= 0.6
                ? `Messo alla prova su giorni che non aveva visto, riconosce la giornata più difficile tra due nel ${Math.round(model.auc * 100)}% dei casi (a caso sarebbe il 50%).`
                : 'Per ora non riconosce i giorni difficili meglio del caso, quindi in “Oggi” la previsione non compare.'}
            </T>
            {model.weights.length ? (
              <View style={{ marginTop: 10, gap: 6 }}>
                <T v="tiny">Cosa guarda di più</T>
                {model.weights.map((w) => (
                  <View key={w.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name={w.w > 0 ? 'arrow-up' : 'arrow-down'} size={14} color={w.w > 0 ? colors.beet : colors.floraDeep} />
                    <T v="small" style={{ flex: 1, color: colors.ink }}>{w.label}</T>
                    <T v="tiny">{w.w > 0 ? 'più rischio' : 'meno rischio'}</T>
                  </View>
                ))}
              </View>
            ) : null}
            <More label="Come funziona">
              <T v="small" style={styles.gl}>È una regressione logistica allenata sul dispositivo con i soli tuoi giorni. Usa ciò che si sa durante la giornata: cosa hai mangiato da ieri a pranzo, come hai mangiato, il carico FODMAP, lo stress e il lavoro di ieri, se ieri è stata una giornata difficile.</T>
              <T v="small" style={styles.gl}>Non usa lo stress di oggi, perché lo registri la sera: per questo se i tuoi disturbi dipendono dallo stress del giorno stesso il modello resta “scarso”, mentre il confronto cibo/stress qui sopra lo vede.</T>
            </More>
          </View>
        )}
      </View>

      <T v="small" style={{ marginTop: space.xxl, textAlign: 'center' }}>
        Sono correlazioni calcolate sui tuoi dati, non una diagnosi. Se i sintomi continuano, porta il report a un gastroenterologo.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  moreText: { fontFamily: fonts.bold, fontSize: 13, color: colors.floraDeep },
  moreBody: { backgroundColor: colors.paper, borderRadius: radius.control, padding: 12, marginTop: 4, gap: 6 },
  gl: { color: colors.ink },
  glb: { fontFamily: fonts.bold },
  warn: { marginTop: space.l, backgroundColor: colors.beetSoft, borderRadius: radius.block, padding: space.l },
  verdict: { marginTop: space.xl, borderRadius: radius.block, padding: space.xl },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verdictIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  verdictTitle: { flex: 1, fontFamily: fonts.display, fontSize: 24, lineHeight: 29, color: colors.ink },
  lockRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  foodRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  fodRow: { paddingTop: 12, marginTop: 12, borderTopWidth: 1, borderTopColor: colors.sunken },
  lifeRow: { paddingTop: 12, marginTop: 12, borderTopWidth: 1, borderTopColor: colors.sunken },
  split: { flexDirection: 'row', height: 40, borderRadius: radius.control, overflow: 'hidden' },
  splitText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  gridLabel: { width: 64 },
  gridColHead: { flex: 1, textAlign: 'center' },
  gridCell: { flex: 1, borderRadius: radius.control, padding: 10, alignItems: 'center' },
  gridNum: { fontFamily: fonts.displayHeavy, fontSize: 24, color: colors.ink },
  navRow: { flexDirection: 'row', alignItems: 'center', marginTop: space.m, gap: 8 },
  navBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.m, flexWrap: 'wrap' },
  unitChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surface },
  unitChipOn: { backgroundColor: colors.ink },
  unitText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', flexGrow: 1, backgroundColor: colors.paper, borderRadius: radius.control, padding: 10 },
  tileNum: { fontFamily: fonts.displayHeavy, fontSize: 24, color: colors.ink },
  rome: { marginTop: space.l, borderTopWidth: 1, borderTopColor: colors.sunken, paddingTop: space.m },
  chartTitle: { marginTop: space.xl, marginBottom: 2 },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
  key: { width: 10, height: 10, borderRadius: 3, marginRight: 5 },
  keyLine: { width: 14, height: 3, borderRadius: 2, backgroundColor: colors.plum, marginRight: 5 },
  model: { backgroundColor: colors.plumSoft, borderRadius: radius.block, padding: space.l },
});
