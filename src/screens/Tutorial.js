import React, { useEffect, useState } from 'react';
import { Modal, View, StyleSheet, ScrollView, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T, Button, Field, Icon, Label } from '../components/ui';
import { BristolShape, MiniGarden, MoodFace } from '../components/illustrations';
import { RiskScale } from '../components/charts';
import { colors, fonts, radius, space, MAX_WIDTH } from '../theme';
import { useStore } from '../store';
import { haptic } from '../lib/platform';

function Bubble({ icon, tint, color, size = 64 }) {
  return (
    <View style={[styles.bubble, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint }]}>
      <Icon name={icon} size={size * 0.45} color={color} />
    </View>
  );
}

// ---------------------------------------------------------------------
//  Illustrazioni delle pagine
// ---------------------------------------------------------------------
const PicTriangle = () => (
  <View style={{ alignItems: 'center' }}>
    <Bubble icon="water" tint={colors.soilSoft} color={colors.soil} size={76} />
    <View style={{ flexDirection: 'row', gap: 70, marginTop: -6 }}>
      <Bubble icon="restaurant" tint={colors.floraSoft} color={colors.floraDeep} size={76} />
      <Bubble icon="pulse" tint={colors.plumSoft} color={colors.plum} size={76} />
    </View>
  </View>
);

const PicEntries = () => (
  <View style={{ gap: 8, width: '100%' }}>
    {[
      ['water-outline', colors.soilSoft, colors.soil, 'Evacuazione', 'quando succede'],
      ['restaurant-outline', colors.floraSoft, colors.floraDeep, 'Pasto', 'appena mangiato'],
      ['moon-outline', colors.plumSoft, colors.plum, 'Check-in', 'la sera'],
    ].map(([ic, tint, col, a, b]) => (
      <View key={a} style={styles.miniRow}>
        <Bubble icon={ic} tint={tint} color={col} size={36} />
        <T v="smallStrong" style={{ flex: 1 }}>{a}</T>
        <T v="tiny">{b}</T>
      </View>
    ))}
  </View>
);

const PicGame = () => (
  <View style={{ alignItems: 'center' }}>
    <MiniGarden />
    <View style={styles.xpPill}>
      <Icon name="flame" size={16} color={colors.amberDeep} />
      <Text style={styles.xpText}>12 giorni di fila</Text>
      <Text style={[styles.xpText, { color: colors.amberDeep }]}>+25 XP</Text>
    </View>
  </View>
);

const PicAnalysis = () => (
  <View style={{ width: '100%', gap: 14 }}>
    <View style={styles.windowRow}>
      {[['0–2 h', 'riflesso'], ['2–12 h', 'fermentazione'], ['12–48 h', 'transito']].map(([a, b], i) => (
        <View key={a} style={[styles.windowCell, { backgroundColor: [colors.amberSoft, colors.floraSoft, colors.plumSoft][i] }]}>
          <T v="smallStrong">{a}</T>
          <T v="tiny">{b}</T>
        </View>
      ))}
    </View>
    <View>
      <RiskScale rr={2.4} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <T v="tiny">meno</T>
        <T v="tiny" style={{ color: colors.ink, fontFamily: fonts.bold }}>rischio ×2,4</T>
        <T v="tiny">più</T>
      </View>
    </View>
  </View>
);

const PicFodmap = () => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
    {[['🍞', 'Fruttani'], ['🫘', 'GOS'], ['🥛', 'Lattosio'], ['🍎', 'Fruttosio'], ['🍄', 'Polioli']].map(([e, l]) => (
      <View key={l} style={styles.fodPill}>
        <Text style={{ fontSize: 22 }}>{e}</Text>
        <T v="smallStrong">{l}</T>
      </View>
    ))}
  </View>
);

const PicWeigh = () => (
  <View style={{ width: '100%' }}>
    <View style={styles.split}>
      <View style={{ flex: 64, backgroundColor: colors.amber, justifyContent: 'center', paddingLeft: 12 }}>
        <Text style={styles.splitText}>Cibo 64%</Text>
      </View>
      <View style={{ flex: 36, backgroundColor: colors.plum, justifyContent: 'center', paddingLeft: 10 }}>
        <Text style={[styles.splitText, { color: colors.white }]}>Stress 36%</Text>
      </View>
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 16 }}>
      <BristolShape n={6} size={56} />
      <Icon name="swap-horizontal" size={24} color={colors.inkSoft} style={{ marginTop: 6 }} />
      <MoodFace v={2} size={40} />
    </View>
  </View>
);

const PicModel = () => (
  <View style={styles.modelPic}>
    <Icon name="sparkles" size={22} color={colors.plum} />
    <Text style={styles.modelNum}>28%</Text>
    <T v="small" style={{ textAlign: 'center' }}>rischio stimato per oggi</T>
  </View>
);

const PicExperiment = () => (
  <View style={{ flexDirection: 'row', gap: 6, width: '100%' }}>
    {['SENZA', 'CON', 'SENZA', 'CON'].map((p, i) => (
      <View key={i} style={[styles.planBlock, { backgroundColor: p === 'CON' ? colors.amber : colors.surface }]}>
        <Text style={styles.planText}>{p}</Text>
        <T v="tiny">3 giorni</T>
      </View>
    ))}
  </View>
);

const PAGES = [
  {
    pic: PicTriangle,
    title: 'Pancia, cibo e testa',
    text: 'FeelingGut ti aiuta a capire cosa rende le tue feci molli o liquide: un cibo, lo stress, il modo in cui mangi, o tutto insieme. Tu registri, l’app confronta, poi verifichi con un esperimento.',
  },
  {
    pic: PicEntries,
    title: 'Tre tipi di voce',
    text: 'Evacuazione con la scala di Bristol, appena succede. Pasto: cosa c’era e come hai mangiato (di fretta, fuori casa…). La sera il check-in: umore, stress, sonno, acqua e movimento. Registra anche i giorni tranquilli: sono il termine di paragone.',
  },
  {
    pic: PicGame,
    title: 'Missioni, serie e un orto',
    text: 'Ogni giorno hai tre missioni. Ogni giorno registrato fa crescere una pianta, quelli completi fioriscono. I punti premiano la costanza, mai il risultato: una giornata con feci liquide vale quanto una perfetta, così nessuno è tentato di saltare i giorni brutti.',
  },
  {
    pic: PicAnalysis,
    title: 'Come ragiona l’analisi',
    text: 'Per ogni cibo guarda le evacuazioni nelle ore dopo il pasto, in tre finestre fisiologiche, e le confronta con quelle senza quel cibo: è il rischio relativo. Un test statistico, corretto perché si testano molti cibi insieme, separa i colpevoli dal caso. Cibi mangiati sempre insieme e coincidenze vengono riconosciuti.',
  },
  {
    pic: PicFodmap,
    title: 'FODMAP e quantità',
    text: 'I FODMAP sono zuccheri che fermentano nel colon, in cinque gruppi. Ogni cibo del catalogo ha il suo livello (dati Monash University). Se mangi pane o pasta ogni giorno il confronto “sì o no” non basta, quindi l’app misura anche la dose: i giorni con più fruttani vanno peggio?',
  },
  {
    pic: PicWeigh,
    title: 'Cibo o stress?',
    text: 'L’app stima quanto spiegano i fattori di cibo e quelli di stress, mettendoli alla prova su giorni che non ha usato per il calcolo. Guarda anche la direzione: a volte è la pancia a stressarti, non il contrario.',
  },
  {
    pic: PicModel,
    title: 'Un’intelligenza tutta tua',
    text: 'Un piccolo modello di machine learning (regressione logistica) si allena solo sui tuoi dati, direttamente sul telefono: impara cosa precede le tue giornate difficili e stima il rischio di oggi a ogni pasto registrato. Viene messo alla prova su giorni che non ha visto. Se non batte il caso, la previsione non compare.',
  },
  {
    pic: PicExperiment,
    title: 'Dal sospetto alla prova',
    text: 'Il diario trova correlazioni, solo un esperimento conferma una causa. Per 12 giorni alterni blocchi SENZA e CON il sospetto; l’app controlla dai pasti se segui il piano e alla fine confronta. È il principio della reintroduzione nella dieta low-FODMAP.',
  },
];

export function Tutorial({ visible, onClose, firstRun }) {
  const insets = useSafeAreaInsets();
  const { actions, settings } = useStore();
  const [i, setI] = useState(0);
  const [name, setName] = useState(settings.name || '');
  const last = PAGES.length; // pagina finale
  useEffect(() => {
    if (visible) setI(0);
  }, [visible]);

  const finish = (demo) => {
    actions.updateSettings({ name: name.trim().slice(0, 30), onboarded: true });
    if (demo) actions.loadDemo();
    onClose();
  };
  const go = (k) => {
    haptic.tap();
    setI(Math.max(0, Math.min(last, k)));
  };
  const page = PAGES[i];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => (firstRun ? finish(false) : onClose())}>
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.column}>
          <View style={styles.top}>
            <View style={styles.dots}>
              {[...PAGES, null].map((_, k) => (
                <View key={k} style={[styles.dot, k === i && styles.dotOn, k < i && { backgroundColor: colors.flora }]} />
              ))}
            </View>
            <Pressable onPress={() => (firstRun ? go(last) : onClose())} hitSlop={10}>
              <Text style={styles.skip}>{firstRun ? (i < last ? 'Salta' : '') : 'Chiudi'}</Text>
            </Pressable>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
            {page ? (
              <View>
                <View style={styles.picBox}>{React.createElement(page.pic)}</View>
                <T v="tiny" style={{ marginTop: space.xl }}>{i + 1} di {PAGES.length}</T>
                <T v="hero" style={{ marginTop: 4 }}>{page.title}</T>
                <T v="body" style={{ marginTop: space.m, color: colors.ink }}>{page.text}</T>
              </View>
            ) : (
              <View>
                <View style={styles.picBox}>
                  <Bubble icon="shield-checkmark" tint={colors.floraSoft} color={colors.floraDeep} size={84} />
                </View>
                <T v="hero" style={{ marginTop: space.xl }}>Tutto resta qui</T>
                <T v="body" style={{ marginTop: space.m }}>
                  Nessun account, nessun server: diario, analisi e modello vivono su questo dispositivo. Puoi esportare un backup o il report per il medico quando vuoi.
                </T>
                <T v="small" style={{ marginTop: space.m }}>
                  L’app mostra correlazioni, non diagnosi. Se i sintomi continuano, porta i dati a un gastroenterologo.
                </T>
                {firstRun ? (
                  <View style={{ marginTop: space.xl }}>
                    <Label>Come ti chiami? (facoltativo)</Label>
                    <Field value={name} onChangeText={setName} placeholder="Il tuo nome" returnKeyType="done" />
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>

          {i < last ? (
            <View style={styles.nav}>
              {i > 0 ? <Button label="Indietro" kind="ghost" onPress={() => go(i - 1)} style={{ flex: 1 }} /> : null}
              <Button label="Avanti" kind="dark" onPress={() => go(i + 1)} style={{ flex: 2 }} />
            </View>
          ) : firstRun ? (
            <View style={{ gap: 8 }}>
              <Button label="Inizia il mio diario" onPress={() => finish(false)} />
              <Button label="Prima esploro con dati di esempio" kind="ghost" onPress={() => finish(true)} />
            </View>
          ) : (
            <Button label="Ho capito" kind="dark" onPress={onClose} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: space.l, minHeight: 32 },
  dots: { flex: 1, flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { width: 22, backgroundColor: colors.ink },
  skip: { fontFamily: fonts.bold, fontSize: 15, color: colors.inkSoft },
  picBox: { minHeight: 210, borderRadius: radius.block, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.paper, borderRadius: radius.row, padding: 8 },
  xpPill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.amberSoft, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, marginTop: 10 },
  xpText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  windowRow: { flexDirection: 'row', gap: 6 },
  windowCell: { flex: 1, borderRadius: radius.control, padding: 10, alignItems: 'center' },
  fodPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.paper, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  split: { flexDirection: 'row', height: 44, borderRadius: radius.control, overflow: 'hidden' },
  splitText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  modelPic: { width: 170, height: 170, borderRadius: 85, backgroundColor: colors.plumSoft, alignItems: 'center', justifyContent: 'center', padding: 16 },
  modelNum: { fontFamily: fonts.displayHeavy, fontSize: 48, color: colors.ink },
  planBlock: { flex: 1, borderRadius: radius.control, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.amber },
  planText: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  nav: { flexDirection: 'row', gap: 10 },
});
