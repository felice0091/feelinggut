import React from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, Alert } from 'react-native';
import { colors, type, bristolColors, bristolLabels } from '../theme';
import { Card } from '../components/ui';
import { deleteEntry, formatIT } from '../storage';
import { APP_NAME, APP_TAGLINE } from '../appInfo';

const MOOD_EMOJI = { 1: '😞', 2: '🙁', 3: '😐', 4: '🙂', 5: '😄' };

const MEAL_LABELS = {
  colazione: '☕ Colazione',
  pranzo: '🍝 Pranzo',
  cena: '🍽️ Cena',
  spuntino: '🥨 Spuntino',
};

export default function HistoryScreen({ entries, onChanged, onEdit }) {
  const remove = (id) => {
    Alert.alert(
      'Vuoi eliminare questa voce?',
      'Se devi solo correggere qualcosa, usa ✏️ Modifica. L’eliminazione invece non si può annullare.',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: async () => {
            await deleteEntry(id);
            onChanged && onChanged();
          },
        },
      ]
    );
  };

  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '')
  );

  if (!sorted.length) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>📖</Text>
        <Text style={type.h2}>Benvenuto in {APP_NAME}</Text>
        <Text style={[type.small, { marginTop: 2 }]}>{APP_TAGLINE}</Text>
        <Text style={[type.small, { textAlign: 'center', marginTop: 6 }]}>
          Inizia dalla scheda ✏️ Nuova voce: bastano pochi secondi.{'\n'}Un consiglio: registra ogni giorno, anche quelli tranquilli — è il confronto che fa parlare le statistiche.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={sorted}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListHeaderComponent={
          <Text style={[type.title, { marginBottom: 12 }]}>Diario</Text>
        }
        renderItem={({ item }) => (
          <Card>
            <View style={styles.rowTop}>
              <Text style={[type.body, { fontWeight: '700', flex: 1 }]}>
                {formatIT(item.date)}
                {item.time ? `  ·  ${item.time}` : ''}
              </Text>
              <Pressable onPress={() => onEdit && onEdit(item)} hitSlop={10} style={styles.actionBtn}>
                <Text style={styles.edit}>✏️</Text>
              </Pressable>
              <Pressable onPress={() => remove(item.id)} hitSlop={10} style={styles.actionBtn}>
                <Text style={styles.delete}>✕</Text>
              </Pressable>
            </View>

            {item.meal ? (
              <Text style={[type.small, styles.mealTag]}>
                {MEAL_LABELS[item.meal] || item.meal}
              </Text>
            ) : null}

            {item.bristol ? (
              <View style={styles.bristolRow}>
                <View style={[styles.dot, { backgroundColor: bristolColors[item.bristol] }]}>
                  <Text style={styles.dotText}>{item.bristol}</Text>
                </View>
                <Text style={type.small}>{bristolLabels[item.bristol]}</Text>
              </View>
            ) : null}

            {item.foods && item.foods.length > 0 && (
              <Text style={[type.body, { marginTop: 8 }]}>
                🍽️ {item.foods.join(', ')}
              </Text>
            )}

            {item.mood || item.stress ? (
              <Text style={[type.small, { marginTop: 8 }]}>
                {MOOD_EMOJI[item.mood] || '😐'} Umore {item.mood}/5   ·   ⚡ Stress {item.stress}/5
                {item.workIssues ? '   ·   💼 problemi a lavoro' : ''}
              </Text>
            ) : null}

            {item.note ? (
              <Text style={[type.small, styles.note]}>“{item.note}”</Text>
            ) : null}
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  rowTop: { flexDirection: 'row', alignItems: 'center' },
  actionBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  edit: { fontSize: 15 },
  delete: { color: colors.inkSoft, fontSize: 16 },
  bristolRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  note: { marginTop: 8, fontStyle: 'italic' },
  mealTag: {
    marginTop: 6,
    color: colors.primary,
    fontWeight: '600',
  },
});
