import React, { useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors, type } from '../theme';
import { Card, SectionTitle, Chip, BristolPicker, ScalePicker, Toggle } from '../components/ui';
import { addEntry, todayISO, nowHM, shiftISO, formatIT } from '../storage';

const CIBI_FREQUENTI = [
  'Latte', 'Formaggi', 'Yogurt', 'Pane', 'Pasta', 'Pizza', 'Legumi',
  'Fritti', 'Carne rossa', 'Pesce', 'Uova', 'Caffè', 'Alcol',
  'Dolci', 'Cioccolato', 'Verdure crude', 'Frutta', 'Cibo piccante',
];

const MOOD_ICONS = ['😞', '🙁', '😐', '🙂', '😄'];

const MEALS = [
  { key: 'colazione', label: 'Colazione', icon: '☕' },
  { key: 'pranzo', label: 'Pranzo', icon: '🍝' },
  { key: 'cena', label: 'Cena', icon: '🍽️' },
  { key: 'spuntino', label: 'Spuntino', icon: '🥨' },
];

// Suggerisce il pasto in base all'ora
function guessMeal() {
  const h = new Date().getHours();
  if (h < 11) return 'colazione';
  if (h < 15) return 'pranzo';
  if (h >= 18 && h < 23) return 'cena';
  return 'spuntino';
}

export default function NewEntryScreen({ onSaved, knownFoods }) {
  // 'quick' = evacuazione, 'meal' = un pasto, 'day' = riepilogo serale
  const [mode, setMode] = useState('quick');

  const [date, setDate] = useState(todayISO());
  const [bristol, setBristol] = useState(null);
  const [meal, setMeal] = useState(guessMeal());
  const [foods, setFoods] = useState([]);
  const [customFood, setCustomFood] = useState('');
  const [mood, setMood] = useState(3);
  const [stress, setStress] = useState(3);
  const [workIssues, setWorkIssues] = useState(false);
  const [note, setNote] = useState('');

  const suggestions = Array.from(
    new Set([...(knownFoods || []), ...CIBI_FREQUENTI])
  );

  const toggleFood = (f) => {
    setFoods((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  };

  const addCustom = () => {
    const f = customFood.trim();
    if (!f) return;
    const nice = f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
    if (!foods.includes(nice)) setFoods((prev) => [...prev, nice]);
    setCustomFood('');
  };

  const resetForm = () => {
    setBristol(null);
    setFoods([]);
    setNote('');
    setWorkIssues(false);
    setMood(3);
    setStress(3);
    setDate(todayISO());
    setMeal(guessMeal());
  };

  const save = async () => {
    if (mode === 'quick' && !bristol) {
      Alert.alert('Manca la consistenza', 'Tocca un numero della scala di Bristol.');
      return;
    }
    if (mode === 'meal' && foods.length === 0) {
      Alert.alert('Pasto vuoto', 'Seleziona almeno un cibo.');
      return;
    }
    if (mode === 'day' && !note.trim() && mood === 3 && stress === 3 && !workIssues) {
      // Nessun blocco duro: il riepilogo può anche essere "giornata nella media"
    }
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      time: nowHM(),
      kind: mode, // 'quick' | 'meal' | 'day'
      meal: mode === 'meal' ? meal : null,
      bristol: mode === 'quick' ? bristol : null,
      foods: mode === 'meal' ? foods : [],
      mood: mode === 'day' ? mood : null,
      stress: mode === 'day' ? stress : null,
      workIssues: mode === 'day' ? workIssues : false,
      note: note.trim(),
    };
    await addEntry(entry);
    resetForm();
    const messages = {
      quick: 'Evacuazione registrata.',
      meal: 'Pasto registrato. Ricorda gli altri pasti e, la sera, il riepilogo Giornata.',
      day: 'Riepilogo della giornata salvato.',
    };
    Alert.alert('Salvato ✓', messages[mode]);
    onSaved && onSaved();
  };

  const hint = {
    quick: 'Dopo ogni bagno: consistenza e via, 10 secondi.',
    meal: 'Subito dopo mangiato, così non dimentichi nulla.',
    day: 'La sera: umore, stress e note. Registra anche le giornate tranquille.',
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={type.title}>Nuova voce</Text>

        <View style={styles.segment}>
          {[
            { key: 'quick', label: '💩 Rapida' },
            { key: 'meal', label: '🍽️ Pasto' },
            { key: 'day', label: '📝 Giornata' },
          ].map((t) => (
            <Pressable
              key={t.key}
              style={[styles.segmentBtn, mode === t.key && styles.segmentBtnOn]}
              onPress={() => setMode(t.key)}
            >
              <Text style={[styles.segmentText, mode === t.key && styles.segmentTextOn]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[type.small, { marginBottom: 14 }]}>{hint[mode]}</Text>

        <Card>
          <SectionTitle>Giorno</SectionTitle>
          <View style={styles.dateRow}>
            <Pressable style={styles.dateBtn} hitSlop={6} onPress={() => setDate(shiftISO(date, -1))}>
              <Text style={styles.dateBtnText}>‹</Text>
            </Pressable>
            <Text style={[type.body, { fontWeight: '600' }]}>
              {date === todayISO() ? `Oggi, ${formatIT(date)}` : formatIT(date)}
            </Text>
            <Pressable
              style={[styles.dateBtn, date === todayISO() && { opacity: 0.3 }]}
              hitSlop={6}
              disabled={date === todayISO()}
              onPress={() => setDate(shiftISO(date, 1))}
            >
              <Text style={styles.dateBtnText}>›</Text>
            </Pressable>
          </View>
        </Card>

        {mode === 'quick' && (
          <>
            <Card>
              <SectionTitle>Com’era? Scala di Bristol</SectionTitle>
              <BristolPicker value={bristol} onChange={setBristol} />
            </Card>
            <Card>
              <SectionTitle>Nota veloce (facoltativa)</SectionTitle>
              <TextInput
                style={styles.input}
                placeholder="Es. urgenza improvvisa, dolore, subito dopo pranzo…"
                placeholderTextColor={colors.inkSoft}
                value={note}
                onChangeText={setNote}
              />
            </Card>
          </>
        )}

        {mode === 'meal' && (
          <>
            <Card>
              <SectionTitle>Quale pasto?</SectionTitle>
              <View style={styles.mealRow}>
                {MEALS.map((m) => (
                  <Pressable
                    key={m.key}
                    style={[styles.mealBtn, meal === m.key && styles.mealBtnOn]}
                    onPress={() => setMeal(m.key)}
                  >
                    <Text style={styles.mealIcon}>{m.icon}</Text>
                    <Text style={[styles.mealLabel, meal === m.key && styles.mealLabelOn]}>
                      {m.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Card>

            <Card>
              <SectionTitle>Cosa hai mangiato</SectionTitle>
              <View style={styles.chipWrap}>
                {suggestions.map((f) => (
                  <Chip key={f} label={f} selected={foods.includes(f)} onPress={() => toggleFood(f)} />
                ))}
              </View>
              <View style={styles.customRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Altro cibo… (es. sushi)"
                  placeholderTextColor={colors.inkSoft}
                  value={customFood}
                  onChangeText={setCustomFood}
                  onSubmitEditing={addCustom}
                  returnKeyType="done"
                />
                <Pressable style={styles.addBtn} onPress={addCustom}>
                  <Text style={styles.addBtnText}>+</Text>
                </Pressable>
              </View>
            </Card>

            <Card>
              <SectionTitle>Nota sul pasto (facoltativa)</SectionTitle>
              <TextInput
                style={styles.input}
                placeholder="Es. mangiato di corsa, ristorante nuovo…"
                placeholderTextColor={colors.inkSoft}
                value={note}
                onChangeText={setNote}
              />
            </Card>
          </>
        )}

        {mode === 'day' && (
          <>
            <Card>
              <SectionTitle>Com’è andata la giornata</SectionTitle>
              <Text style={[type.small, { marginBottom: 8 }]}>Umore</Text>
              <ScalePicker
                value={mood}
                onChange={setMood}
                lowLabel="Pessimo"
                highLabel="Ottimo"
                color={colors.moodSoft}
                icons={MOOD_ICONS}
              />
              <Text style={[type.small, { marginTop: 16, marginBottom: 8 }]}>Stress</Text>
              <ScalePicker
                value={stress}
                onChange={setStress}
                lowLabel="Zero"
                highLabel="Altissimo"
                color={colors.danger}
              />
              <View style={{ marginTop: 14 }}>
                <Toggle
                  label="Oggi ho avuto problemi a lavoro"
                  value={workIssues}
                  onChange={setWorkIssues}
                />
              </View>
            </Card>

            <Card>
              <SectionTitle>Note del giorno</SectionTitle>
              <TextInput
                style={[styles.input, styles.noteInput]}
                placeholder="Es. riunione pesante, dormito male, litigato…"
                placeholderTextColor={colors.inkSoft}
                value={note}
                onChangeText={setNote}
                multiline
              />
            </Card>
          </>
        )}

        <Pressable style={styles.saveBtn} onPress={save}>
          <Text style={styles.saveBtnText}>
            {mode === 'quick'
              ? 'Salva evacuazione'
              : mode === 'meal'
              ? `Salva ${MEALS.find((m) => m.key === meal).label.toLowerCase()}`
              : 'Salva riepilogo'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
    marginBottom: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnOn: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  segmentTextOn: { color: '#fff' },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBtnText: { fontSize: 22, color: colors.primary, fontWeight: '700' },
  mealRow: { flexDirection: 'row', gap: 8 },
  mealBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  mealBtnOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  mealIcon: { fontSize: 20 },
  mealLabel: { fontSize: 11, color: colors.inkSoft, marginTop: 3, fontWeight: '600' },
  mealLabelOn: { color: '#fff' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  customRow: { flexDirection: 'row', marginTop: 4, gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
  },
  noteInput: { minHeight: 80, textAlignVertical: 'top' },
  addBtn: {
    width: 44,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
