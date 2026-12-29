import React from 'react';
import { View, StyleSheet, Text, Pressable } from 'react-native';
import { Sheet } from '../components/Sheet';
import { T, Button, Block, Icon, ProgressBar } from '../components/ui';
import { colors, fonts, radius, space } from '../theme';
import { useStore } from '../store';
import { formatShort, formatRelative } from '../lib/dates';
import { GRADE_ORDER } from '../lib/stats';
import { CATEGORIES } from '../lib/foods';
import { PATTERN, BLOCK_DAYS, TOTAL_DAYS, todayInstruction } from '../lib/experiment';
import { confirm } from '../lib/platform';
import { dec } from '../lib/format';

const OUTCOME = {
  confermato: { title: 'Sospetto confermato', color: colors.beet, bg: colors.beetSoft },
  smentito: { title: 'Probabilmente non è lui', color: colors.floraDeep, bg: colors.floraSoft },
  incerto: { title: 'Risultato non conclusivo', color: colors.ink, bg: colors.sunken },
};

function Plan() {
  return (
    <View style={styles.plan}>
      {PATTERN.map((p, i) => (
        <View key={i} style={[styles.planBlock, { backgroundColor: p === 'con' ? colors.amber : colors.surface }]}>
          <Text style={styles.planText}>{p.toUpperCase()}</Text>
          <T v="tiny">{BLOCK_DAYS} giorni</T>
        </View>
      ))}
    </View>
  );
}

export function ExperimentSheet({ visible, onClose }) {
  const { activeExperiment: exp, experimentEval: ev, experiments, analysis, actions, today } = useStore();
  const last = experiments.filter((x) => x.status === 'completed').slice(-1)[0];
  const candidates = analysis.foods.filter((f) => GRADE_ORDER[f.grade] >= 2).slice(0, 6);
  const categories = Object.keys(CATEGORIES).filter((k) => !candidates.some((c) => c.item === `cat:${k}`));

  const stop = async () => {
    const ok = await confirm('Interrompere l’esperimento?', 'I dati raccolti restano nel diario, ma il confronto non verrà calcolato.', 'Interrompi', true);
    if (ok) actions.stopExperiment();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Esperimento di conferma" subtitle="12 giorni per passare da “sospetto” a “causa”">
      {exp && ev ? (
        <View>
          <T v="tiny">Stai testando</T>
          <T v="title">{exp.label}</T>
          {todayInstruction(exp, today) ? (
            <View style={styles.today}>
              <T v="tiny" style={{ color: colors.ink }}>Giorno {todayInstruction(exp, today).index + 1} di {TOTAL_DAYS}</T>
              <Text style={styles.todayText}>{todayInstruction(exp, today).text}</Text>
              {todayInstruction(exp, today).washout ? (
                <T v="small" style={{ color: colors.ink, marginTop: 4 }}>Primo giorno del blocco: serve da “lavaggio” e non entra nel confronto.</T>
              ) : null}
            </View>
          ) : null}
          <View style={styles.daysGrid}>
            {ev.days.map((d) => (
              <View key={d.date} style={[
                styles.dayCell,
                { backgroundColor: d.phase === 'con' ? colors.amberSoft : colors.surface },
                d.date === today && { borderColor: colors.ink, borderWidth: 2 },
              ]}>
                <T v="tiny">{formatShort(d.date)}</T>
                <Text style={styles.dayPhase}>{d.phase}</Text>
                <Icon
                  name={!d.past ? 'ellipse-outline' : d.adherent === null ? 'help-circle-outline' : d.adherent ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={!d.past ? colors.inkFaint : d.adherent === null ? colors.inkFaint : d.adherent ? colors.flora : colors.beet}
                />
              </View>
            ))}
          </View>
          <T v="tiny" style={{ marginTop: 6 }}>✓ piano rispettato, ✗ non rispettato, ? nessun pasto registrato quel giorno.</T>
          {ev.adherence !== null ? (
            <View style={{ marginTop: space.l }}>
              <T v="small">Aderenza al piano: {Math.round(ev.adherence * 100)}%</T>
              <ProgressBar value={ev.adherence} color={ev.adherence >= 0.7 ? colors.flora : colors.beet} />
            </View>
          ) : null}
          <T v="small" style={{ marginTop: space.l }}>
            Registra tutti i pasti, anche nei giorni CON: l’app verifica da sola se hai seguito il piano. Alla fine confronta le evacuazioni dei giorni CON e SENZA.
          </T>
          <Button label="Interrompi esperimento" kind="danger" onPress={stop} style={{ marginTop: space.xl }} />
        </View>
      ) : (
        <View>
          {last && last.result ? (
            <View style={[styles.result, { backgroundColor: OUTCOME[last.result.outcome].bg }]}>
              <T v="tiny">Ultimo esperimento: {last.label}</T>
              <T v="h2" style={{ color: OUTCOME[last.result.outcome].color, marginTop: 4 }}>{OUTCOME[last.result.outcome].title}</T>
              <T v="body" style={{ marginTop: 6 }}>{last.result.text}</T>
            </View>
          ) : null}
          <T v="body">
            Per 12 giorni alterni blocchi da 3 giorni SENZA e CON l’alimento sospetto, tenendo il resto della dieta il più simile possibile. Il diario misura la differenza.
          </T>
          <Plan />
          <T v="small" style={{ marginBottom: space.l }}>
            Metodo n-of-1 ispirato a TummyTrials (Karkar et al., 2017). Se hai sintomi importanti o il sospetto è forte, parlane prima con un medico o un dietista.
          </T>
          {candidates.length ? <T v="h3" style={{ marginBottom: 8 }}>I sospetti del tuo diario</T> : null}
          <View style={{ gap: 8 }}>
            {candidates.map((f) => (
              <Pressable key={f.item} style={styles.pick} onPress={() => actions.startExperiment({ item: f.item, label: f.baseLabel || f.label, isCategory: f.isCategory })}>
                <View style={{ flex: 1 }}>
                  <T v="smallStrong">{f.baseLabel || f.label}</T>
                  <T v="tiny">rischio ×{dec(f.rr, 1)} nel diario</T>
                </View>
                <T v="smallStrong" style={{ color: colors.floraDeep }}>Inizia oggi</T>
              </Pressable>
            ))}
          </View>
          <T v="h3" style={{ marginTop: space.xl, marginBottom: 8 }}>Oppure una categoria</T>
          <View style={{ gap: 8 }}>
            {categories.map((k) => (
              <Pressable key={k} style={styles.pick} onPress={() => actions.startExperiment({ item: `cat:${k}`, label: CATEGORIES[k].label, isCategory: true })}>
                <T v="small" style={{ flex: 1, color: colors.ink }}>{CATEGORIES[k].label}</T>
                <Icon name="play" size={14} color={colors.floraDeep} />
              </Pressable>
            ))}
          </View>
          {experiments.length ? <T v="tiny" style={{ marginTop: space.l }}>Esperimenti fatti finora: {experiments.filter((x) => x.status !== 'active').length}. Ultimo avviato {formatRelative(experiments[experiments.length - 1].startDate).toLowerCase()}.</T> : null}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  plan: { flexDirection: 'row', gap: 6, marginVertical: space.l },
  planBlock: { flex: 1, borderRadius: radius.control, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.amber },
  planText: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  today: { backgroundColor: colors.amber, borderRadius: radius.row, padding: space.l, marginTop: space.l },
  todayText: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, color: colors.ink, marginTop: 4 },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.l },
  dayCell: { width: '23%', flexGrow: 1, borderRadius: radius.control, padding: 8, alignItems: 'center', gap: 2, borderWidth: 1, borderColor: colors.line },
  dayPhase: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink, textTransform: 'uppercase' },
  result: { borderRadius: radius.row, padding: space.l, marginBottom: space.l },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.row, padding: 14 },
});
