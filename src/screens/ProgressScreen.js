import React from 'react';
import { View, StyleSheet, Text, Pressable } from 'react-native';
import { Screen, T, Block, SectionHead, ProgressBar, Icon, IconButton } from '../components/ui';
import { colors, fonts, radius, space } from '../theme';
import { useStore } from '../store';
import { formatShort } from '../lib/dates';
import { XP } from '../lib/game';

const OUTCOME = {
  confermato: { label: 'Confermato', color: colors.beet },
  smentito: { label: 'Non è lui', color: colors.floraDeep },
  incerto: { label: 'Non conclusivo', color: colors.inkSoft },
};

export default function ProgressScreen({ onOpenSettings, onOpenExperiment }) {
  const { game, entries, experiments } = useStore();
  const real = game.demo ? entries : entries.filter((e) => !e.demo);
  const done = experiments.filter((x) => x.status === 'completed' || x.status === 'stopped');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <T v="hero" style={{ flex: 1 }}>Traguardi</T>
        <IconButton name="settings-outline" label="Impostazioni" onPress={onOpenSettings} />
      </View>
      {game.demo ? <T v="small" style={{ marginTop: 4 }}>Calcolati sui dati di esempio: ripartono da zero con la prima voce vera.</T> : null}

      <View style={styles.hero}>
        <View style={styles.levelDisc}>
          <Text style={styles.levelNum}>{game.level}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <T v="h2">Livello {game.level}</T>
          <T v="small">{game.xp} XP in totale</T>
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={game.progress} />
          </View>
          <T v="tiny" style={{ marginTop: 6 }}>Mancano {game.to - game.xp} XP al livello {game.level + 1}</T>
        </View>
      </View>

      <View style={styles.stats}>
        <Stat n={game.streak.current} label="giorni di fila" icon="flame" tone={colors.amberDeep} />
        <Stat n={game.streak.best} label="serie migliore" icon="ribbon-outline" tone={colors.plum} />
        <Stat n={game.totalDays} label="giorni nel diario" icon="calendar-outline" tone={colors.floraDeep} />
      </View>

      <SectionHead title={`Distintivi, ${game.unlockedCount} di ${game.badges.length}`} />
      <View style={styles.grid}>
        {game.badges.map((b) => (
          <View key={b.key} style={[styles.badge, !b.unlocked && styles.badgeLocked]}>
            <View style={[styles.badgeIcon, { backgroundColor: b.unlocked ? colors.amber : colors.sunken }]}>
              <Icon name={b.unlocked ? b.icon : 'lock-closed'} size={22} color={b.unlocked ? colors.ink : colors.inkFaint} />
            </View>
            <T v="smallStrong" style={{ marginTop: 10 }}>{b.title}</T>
            <T v="tiny" style={{ marginTop: 2 }}>{b.desc}</T>
            {!b.unlocked && b.target > 1 ? (
              <View style={{ marginTop: 8 }}>
                <ProgressBar value={b.current / b.target} height={6} color={colors.inkFaint} />
                <T v="tiny" style={{ marginTop: 4 }}>{b.current} di {b.target}</T>
              </View>
            ) : null}
          </View>
        ))}
      </View>

      <SectionHead title="Come si guadagnano XP" />
      <Block>
        {[
          ['Evacuazione registrata', XP.stool],
          ['Pasto registrato', XP.meal],
          ['Check-in della giornata', XP.day],
          ['Nota di almeno 15 caratteri', XP.note],
          ['Giornata completa (bonus)', XP.completeDay],
          ['Esperimento concluso', XP.experiment],
        ].map(([l, v]) => (
          <View key={l} style={styles.xpLine}>
            <T v="small" style={{ flex: 1, color: colors.ink }}>{l}</T>
            <T v="smallStrong" style={{ color: colors.amberDeep }}>+{v}</T>
          </View>
        ))}
        <T v="tiny" style={{ marginTop: 10 }}>
          I punti premiano la costanza, mai il risultato: una giornata con feci liquide vale quanto una perfetta. Così nessuno è tentato di non registrare i giorni brutti.
        </T>
      </Block>

      <SectionHead title="Esperimenti" action="Apri" onAction={onOpenExperiment} />
      {done.length ? (
        <Block style={{ paddingVertical: 4 }}>
          {done.slice().reverse().map((x) => {
            const o = x.result ? OUTCOME[x.result.outcome] : null;
            return (
              <Pressable key={x.id} onPress={onOpenExperiment} style={styles.expRow}>
                <Icon name="flask-outline" size={18} color={colors.inkSoft} />
                <View style={{ flex: 1 }}>
                  <T v="smallStrong">{x.label}</T>
                  <T v="tiny">dal {formatShort(x.startDate)}{x.status === 'stopped' ? ', interrotto' : ''}</T>
                </View>
                {o ? <T v="smallStrong" style={{ color: o.color }}>{o.label}</T> : null}
              </Pressable>
            );
          })}
        </Block>
      ) : (
        <T v="small">Quando l’analisi trova un sospetto, puoi verificarlo con un test di 12 giorni. I risultati finiscono qui.</T>
      )}
      <T v="tiny" style={{ marginTop: space.xl, textAlign: 'center' }}>{real.length} voci in totale</T>
    </Screen>
  );
}

function Stat({ n, label, icon, tone }) {
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={18} color={tone} />
      <Text style={styles.statNum}>{n}</Text>
      <T v="tiny">{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.l, marginTop: space.xl, backgroundColor: colors.surface, borderRadius: radius.block, padding: space.l },
  levelDisc: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: colors.amberSoft },
  levelNum: { fontFamily: fonts.displayHeavy, fontSize: 42, color: colors.ink, marginTop: -3 },
  stats: { flexDirection: 'row', gap: 8, marginTop: space.m },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.row, padding: 12 },
  statNum: { fontFamily: fonts.displayHeavy, fontSize: 26, color: colors.ink, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { width: '48.8%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.row, padding: 14 },
  badgeLocked: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
  badgeIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  xpLine: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.sunken },
  expRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
});
