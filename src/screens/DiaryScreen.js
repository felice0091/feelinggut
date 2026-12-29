import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Screen, T, Block, Segmented, Button } from '../components/ui';
import { MonthCalendar, EntryRow } from '../components/fields';
import { colors, space } from '../theme';
import { useStore } from '../store';
import { formatRelative } from '../lib/dates';
import { sortEntries } from '../lib/entries';

const FILTERS = [
  { value: 'all', label: 'Tutto' },
  { value: 'stool', label: 'Evacuazioni' },
  { value: 'meal', label: 'Pasti' },
  { value: 'day', label: 'Check-in' },
];

export default function DiaryScreen({ onEdit, onAddFor, selectedDate, onSelectDate }) {
  const { entries, analysis, today } = useStore();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(14);

  // se il giorno arriva da fuori (es. dall'orto in "Oggi"), mostra quel mese
  useEffect(() => {
    if (selectedDate) setMonth(selectedDate.slice(0, 7));
  }, [selectedDate]);

  const checkins = useMemo(() => {
    const m = {};
    entries.forEach((e) => { if (e.kind === 'day') m[e.date] = true; });
    return m;
  }, [entries]);
  const counts = useMemo(() => {
    const m = {};
    entries.forEach((e) => { m[e.date] = (m[e.date] || 0) + 1; });
    return m;
  }, [entries]);

  const visible = sortEntries(
    entries.filter((e) => (filter === 'all' || e.kind === filter) && (!selectedDate || e.date === selectedDate)),
    'desc',
  );
  const byDay = [];
  visible.forEach((e) => {
    const last = byDay[byDay.length - 1];
    if (last && last.date === e.date) last.items.push(e);
    else byDay.push({ date: e.date, items: [e] });
  });
  const shown = selectedDate ? byDay : byDay.slice(0, limit);

  return (
    <Screen>
      <T v="hero">Diario</T>
      <Block style={{ marginTop: space.l }}>
        <MonthCalendar
          month={month}
          onMonth={setMonth}
          selected={selectedDate}
          onSelect={(d) => onSelectDate(d)}
          gut={analysis.gut}
          checkins={checkins}
          counts={counts}
        />
      </Block>
      <T v="tiny" style={{ marginTop: 8 }}>Il pallino ha il colore dell’evacuazione peggiore del giorno; l’anello viola indica il check-in fatto.</T>

      <View style={{ marginTop: space.l }}>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      </View>

      {selectedDate ? (
        <View style={styles.dayHead}>
          <T v="h2" style={{ flex: 1 }}>{formatRelative(selectedDate)}</T>
          <Button label="Aggiungi" icon="add" kind="soft" small onPress={() => onAddFor(selectedDate)} />
        </View>
      ) : null}

      {shown.length === 0 ? (
        <Block style={{ marginTop: space.l }}>
          <T v="body" style={{ color: colors.inkSoft }}>
            {selectedDate ? 'Nessuna voce in questo giorno. Puoi aggiungerla ora: anche i giorni passati contano.' : 'Nessuna voce con questo filtro.'}
          </T>
        </Block>
      ) : null}

      {shown.map((g) => (
        <View key={g.date} style={{ marginTop: space.xl }}>
          {!selectedDate ? <T v="h3" style={{ marginBottom: 6 }}>{formatRelative(g.date)}</T> : null}
          <Block style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
            {g.items.map((e) => <EntryRow key={e.id} entry={e} onPress={() => onEdit(e)} />)}
          </Block>
        </View>
      ))}

      {!selectedDate && byDay.length > limit ? (
        <Button label="Mostra altri giorni" kind="ghost" onPress={() => setLimit((l) => l + 14)} style={{ marginTop: space.xl }} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.xl, gap: 10 },
});
