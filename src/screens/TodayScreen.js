import React from 'react';
import { View, Pressable, StyleSheet, Text } from 'react-native';
import { Screen, T, Icon, IconButton, Button, ProgressBar, SectionHead, Block } from '../components/ui';
import { Garden } from '../components/illustrations';
import { EntryRow } from '../components/fields';
import { colors, fonts, radius, space } from '../theme';
import { useStore } from '../store';
import { formatLong, greeting } from '../lib/dates';
import { sortEntries } from '../lib/entries';
import { todayInstruction, TOTAL_DAYS } from '../lib/experiment';
import { XP } from '../lib/game';

export default function TodayScreen({ onAdd, onEdit, onOpenSettings, onOpenExperiment, onGoTab, onOpenDay }) {
  const { today, entries, settings, game, model, activeExperiment, experimentEval, hasDemo, actions, migrated } = useStore();
  const todays = sortEntries(entries.filter((e) => e.date === today), 'asc');
  const empty = entries.length === 0;
  const hello = `${greeting()}${settings.name ? `, ${settings.name}` : ''}`;
  const doneCount = game.missions.filter((m) => m.done).length;

  return (
    <Screen>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <T v="small">{formatLong(today).charAt(0).toUpperCase() + formatLong(today).slice(1)}</T>
          <T v="hero" style={{ marginTop: 2 }}>{hello}</T>
        </View>
        <IconButton name="settings-outline" label="Impostazioni" onPress={onOpenSettings} />
      </View>

      {migrated ? (
        <Pressable onPress={actions.dismissMigrated} style={[styles.banner, { backgroundColor: colors.floraSoft }]}>
          <Icon name="checkmark-circle" size={20} color={colors.floraDeep} />
          <T v="small" style={styles.bannerText}>Ho importato {migrated} voci dalla versione precedente. La copia originale resta intatta.</T>
          <Icon name="close" size={18} color={colors.inkSoft} />
        </Pressable>
      ) : null}

      {hasDemo ? (
        <View style={[styles.banner, { backgroundColor: colors.amberSoft }]}>
          <Icon name="flask-outline" size={20} color={colors.amberDeep} />
          <T v="small" style={styles.bannerText}>Stai guardando dati di esempio. Spariscono da soli con la tua prima voce.</T>
          <Pressable onPress={actions.clearDemo} hitSlop={8}><Text style={styles.bannerLink}>Rimuovi</Text></Pressable>
        </View>
      ) : null}

      {empty ? (
        <Block style={{ marginTop: space.xl }}>
          <T v="h2">Il diario parte da qui</T>
          <T v="body" style={{ marginTop: 6, color: colors.inkSoft }}>
            Registra pasti, evacuazioni e, la sera, come è andata la giornata. Dopo una settimana l’app inizia a confrontare i giorni buoni con quelli difficili.
          </T>
          <Button label="Registra la prima voce" icon="add" onPress={onAdd} style={{ marginTop: space.l }} />
          <Button label="Esplora con dati di esempio" kind="ghost" onPress={actions.loadDemo} style={{ marginTop: 8 }} />
        </Block>
      ) : null}

      {/* Streak e livello */}
      <View style={styles.statusRow}>
        <View style={[styles.statusPill, { backgroundColor: game.streak.current ? colors.amberSoft : colors.sunken }]}>
          <Icon name={game.streak.current ? 'flame' : 'flame-outline'} size={18} color={game.streak.current ? colors.amberDeep : colors.inkFaint} />
          <Text style={styles.statusText}>
            {game.streak.current === 1 ? '1 giorno di fila' : `${game.streak.current} giorni di fila`}
          </Text>
        </View>
        <Pressable onPress={() => onGoTab('progress')} style={[styles.statusPill, { backgroundColor: colors.surface }]}>
          <Text style={styles.statusText}>Livello</Text>
          <Text style={styles.statusLevel}>{game.level}</Text>
        </Pressable>
      </View>
      {!game.streak.todayActive && game.streak.current > 0 ? (
        <T v="small" style={{ marginTop: 6 }}>Registra qualcosa oggi per non interrompere la serie.</T>
      ) : null}

      {/* Orto degli ultimi 14 giorni */}
      <SectionHead title="Ultimi 14 giorni" />
      <Block style={{ paddingHorizontal: 10, paddingTop: 12 }}>
        <Garden days={game.garden} onPressDay={onOpenDay} />
        <View style={styles.xpRow}>
          <T v="tiny" style={{ color: colors.ink, fontFamily: fonts.bold }}>Livello {game.level}</T>
          <T v="tiny">{game.inLevel} di {game.span} XP per il livello {game.level + 1}</T>
        </View>
        <ProgressBar value={game.progress} />
        <T v="tiny" style={{ marginTop: 8 }}>Ogni giorno registrato fa crescere una pianta; i giorni completi fioriscono.</T>
      </Block>

      {/* Missioni */}
      <SectionHead title="Oggi" action={`${doneCount} di 3`} />
      <View style={{ gap: 8 }}>
        {game.missions.map((m) => (
          <Pressable
            key={m.key}
            accessibilityRole="button"
            onPress={() => onAdd(m.action)}
            style={({ pressed }) => [styles.mission, m.done && styles.missionDone, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.check, m.done && { backgroundColor: colors.flora, borderColor: colors.flora }]}>
              {m.done ? <Icon name="checkmark" size={16} color={colors.white} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <T v="bodyStrong" style={m.done && { color: colors.inkSoft }}>{m.title}</T>
              <T v="small">{m.detail}</T>
            </View>
            {!m.done ? <Icon name="add" size={22} color={colors.floraDeep} /> : null}
          </Pressable>
        ))}
      </View>
      <T v="tiny" style={{ marginTop: 8 }}>
        {game.completeToday ? `Giornata completa: +${XP.completeDay} XP di bonus.` : `Completa le tre voci per +${XP.completeDay} XP di bonus.`}
      </T>

      {/* Esperimento in corso */}
      {activeExperiment && experimentEval ? (
        <Pressable onPress={onOpenExperiment} style={styles.expCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="flask" size={18} color={colors.amberDeep} />
            <T v="smallStrong" style={{ flex: 1 }}>Esperimento: {activeExperiment.label}</T>
            <T v="tiny">giorno {(experimentEval.current ? experimentEval.current.index : TOTAL_DAYS - 1) + 1} di {TOTAL_DAYS}</T>
          </View>
          {todayInstruction(activeExperiment, today) ? (
            <Text style={styles.expBig}>{todayInstruction(activeExperiment, today).text}</Text>
          ) : null}
          <View style={styles.expStrip}>
            {experimentEval.days.map((d) => (
              <View key={d.date} style={[
                styles.expCell,
                { backgroundColor: d.phase === 'con' ? colors.amber : colors.surface },
                d.date === today && { borderColor: colors.ink, borderWidth: 2 },
                d.past && d.adherent === false && { backgroundColor: colors.beetSoft },
              ]} />
            ))}
          </View>
        </Pressable>
      ) : null}

      {/* Previsione del modello personale */}
      {model.ready && model.quality !== 'scarsa' ? (
        <Pressable onPress={() => onGoTab('insights')} style={styles.predict}>
          <T v="smallStrong" style={{ color: colors.plum }}>Previsione per oggi</T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <Text style={styles.predictNum}>{Math.round(model.today.p * 100)}%</Text>
            <T v="small" style={{ flex: 1 }}>
              probabilità di una giornata difficile{model.today.ratio ? `, ${model.today.ratio >= 1.15 ? 'sopra' : model.today.ratio <= 0.85 ? 'sotto' : 'in linea con'} la tua media (${Math.round(model.baseRate * 100)}%)` : ''}
            </T>
          </View>
          {model.today.contrib.length ? (
            <T v="small" style={{ marginTop: 6 }}>Pesa di più: {model.today.contrib.map((c) => c.label.toLowerCase()).join(', ')}.</T>
          ) : null}
          <T v="tiny" style={{ marginTop: 6 }}>Modello addestrato solo sui tuoi dati, affidabilità {model.quality}. Si aggiorna a ogni pasto registrato.</T>
        </Pressable>
      ) : null}

      {/* Cronologia di oggi */}
      <SectionHead title="Registrato oggi" action={todays.length ? 'Diario completo' : null} onAction={() => onGoTab('diary')} />
      {todays.length ? (
        <Block style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
          {todays.map((e) => <EntryRow key={e.id} entry={e} onPress={() => onEdit(e)} />)}
        </Block>
      ) : (
        <T v="small">Ancora niente. Il pulsante verde in basso aggiunge una voce.</T>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.row, padding: 12, marginTop: space.l },
  bannerText: { flex: 1, color: colors.ink },
  bannerLink: { fontFamily: fonts.bold, fontSize: 14, color: colors.amberDeep },
  statusRow: { flexDirection: 'row', gap: 8, marginTop: space.l },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  statusText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  statusLevel: { fontFamily: fonts.displayHeavy, fontSize: 18, color: colors.ink, marginTop: -2 },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 6, paddingHorizontal: 4 },
  mission: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.row, padding: 14 },
  missionDone: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  expCard: { marginTop: space.xxl, backgroundColor: colors.amberSoft, borderRadius: radius.block, padding: space.l },
  expBig: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: colors.ink, marginTop: 8 },
  expStrip: { flexDirection: 'row', gap: 4, marginTop: 12 },
  expCell: { flex: 1, height: 12, borderRadius: 4, borderWidth: 1, borderColor: colors.amber },
  predict: { marginTop: space.xxl, backgroundColor: colors.plumSoft, borderRadius: radius.block, padding: space.l },
  predictNum: { fontFamily: fonts.displayHeavy, fontSize: 40, color: colors.ink },
});
