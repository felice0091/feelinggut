import React, { useState, useEffect } from 'react';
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
import {
  addEntry,
  updateEntry,
  todayISO,
  nowHour,
  nowMinute5,
  hmString,
  shiftISO,
  formatIT,
} from '../storage';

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

function guessMeal() {
  const h = new Date().getHours();
  if (h < 11) return 'colazione';
  if (h < 15) return 'pranzo';
  if (h >= 18 && h < 23) return 'cena';
  return 'spuntino';
}

export default function NewEntryScreen({ onSaved, knownFoods, editingEntry, onCancelEdit }) {
  // 'quick' = evacuazione, 'meal' = un pasto, 'day' = come è andata la giornata
  const [mode, setMode] = useState('quick');

  const [date, setDate] = useState(todayISO());
  const [hour, setHour] = useState(nowHour());
  const [minute, setMinute] = useState(nowMinute5());
  const [bristol, setBristol] = useState(null);
  const [meal, setMeal] = useState(guessMeal());
  const [foods, setFoods] = useState([]);
  const [customFood, setCustomFood] = useState('');
  const [mood, setMood] = useState(3);
  const [stress, setStress] = useState(3);
  const [workIssues, setWorkIssues] = useState(false);
  const [note, setNote] = useState('');

  const isEditing = !!editingEntry;

  // Quando arriva una voce da modificare, precompila tutti i campi
  useEffect(() => {
    if (!editingEntry) return;
    setMode(editingEntry.kind || (editingEntry.bristol ? 'quick' : editingEntry.meal ? 'meal' : 'day'));
    setDate(editingEntry.date || todayISO());
    if (editingEntry.time && /^\d{2}:\d{2}$/.test(editingEntry.time)) {
      setHour(Number(editingEntry.time.slice(0, 2)));
      setMinute(Number(editingEntry.time.slice(3, 5)));
    }
    setBristol(editingEntry.bristol || null);
    setMeal(editingEntry.meal || guessMeal());
    setFoods(editingEntry.foods || []);
    setMood(editingEntry.mood || 3);
    setStress(editingEntry.stress || 3);
    setWorkIssues(!!editingEntry.workIssues);
    setNote(editingEntry.note || '');
  }, [editingEntry]);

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
    setHour(nowHour());
    setMinute(nowMinute5());
    setMeal(guessMeal());
  };

  const cancelEdit = () => {
    resetForm();
    onCancelEdit && onCancelEdit();
  };

  const save = async () => {
    if (mode === 'quick' && !bristol) {
      Alert.alert(
        'Manca solo una cosa ✋',
        'Tocca sulla scala colorata il cerchio che somiglia di più a com’era.'
      );
      return;
    }
    if (mode === 'meal' && foods.length === 0) {
      Alert.alert(
        'Il piatto è vuoto 🍽️',
        'Tocca almeno un cibo tra quelli proposti, o aggiungine uno tuo.'
      );
      return;
    }
    const entry = {
      id: isEditing ? editingEntry.id : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      time: hmString(hour, minute),
      kind: mode,
      meal: mode === 'meal' ? meal : null,
      bristol: mode === 'quick' ? bristol : null,
      foods: mode === 'meal' ? foods : [],
      mood: mode === 'day' ? mood : null,
      stress: mode === 'day' ? stress : null,
      workIssues: mode === 'day' ? workIssues : false,
      note: note.trim(),
    };

    if (isEditing) {
      await updateEntry(entry);
      resetForm();
      onCancelEdit && onCancelEdit();
      Alert.alert('Modifiche salvate ✓', 'La voce del diario è stata aggiornata.');
    } else {
      await addEntry(entry);
      resetForm();
      const messages = {
        quick: 'Evacuazione nel diario. Ci vediamo al prossimo giro 😉',
        meal: 'Pasto salvato! Ricorda gli altri pasti e, prima di dormire, il riepilogo 📝 Giornata.',
        day: 'Giornata registrata. A domani! 🌙',
      };
      Alert.alert('Fatto ✓', messages[mode]);
    }
    onSaved && onSaved();
  };

  const hint = {
    quick: 'Appena uscito dal bagno? Due tocchi e hai finito.',
    meal: 'Appena mangiato? Segna cosa c’era nel piatto, prima di dimenticarlo.',
    day: 'A fine giornata: racconta come ti sei sentito. Vale anche nei giorni tranquilli!',
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={type.title}>{isEditing ? 'Modifica voce' : 'Nuova voce'}</Text>

        {isEditing && (
          <View style={styles.editBanner}>
            <Text style={[type.small, { flex: 1, color: colors.ink }]}>
              ✏️ Stai modificando la voce del {formatIT(editingEntry.date)}
            </Text>
            <Pressable onPress={cancelEdit} hitSlop={8}>
              <Text style={styles.editCancel}>Annulla</Text>
            </Pressable>
          </View>
        )}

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
          <SectionTitle>Quando è successo?</SectionTitle>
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
          <View style={styles.timeRow}>
            <View style={styles.timeGroup}>
              <Pressable style={styles.timeBtn} hitSlop={6} onPress={() => setHour((h) => (h + 23) % 24)}>
                <Text style={styles.dateBtnText}>‹</Text>
              </Pressable>
              <Text style={styles.timeText}>{String(hour).padStart(2, '0')}</Text>
              <Pressable style={styles.timeBtn} hitSlop={6} onPress={() => setHour((h) => (h + 1) % 24)}>
                <Text style={styles.dateBtnText}>›</Text>
              </Pressable>
            </View>
            <Text style={styles.timeColon}>:</Text>
            <View style={styles.timeGroup}>
              <Pressable style={styles.timeBtn} hitSlop={6} onPress={() => setMinute((m) => (m + 55) % 60)}>
                <Text style={styles.dateBtnText}>‹</Text>
              </Pressable>
              <Text style={styles.timeText}>{String(minute).padStart(2, '0')}</Text>
              <Pressable style={styles.timeBtn} hitSlop={6} onPress={() => setMinute((m) => (m + 5) % 60)}>
                <Text style={styles.dateBtnText}>›</Text>
              </Pressable>
            </View>
          </View>
          <Text style={[type.small, { marginTop: 8 }]}>
            Se è successo adesso, l’orario è già giusto ✓ Le frecce servono per registrare cose di ieri o di qualche ora fa (minuti a passi di 5).
          </Text>
        </Card>

        {mode === 'quick' && (
          <>
            <Card>
              <SectionTitle>Com’era?</SectionTitle>
              <BristolPicker value={bristol} onChange={setBristol} />
            </Card>
            <Card>
              <SectionTitle>Vuoi aggiungere un dettaglio?</SectionTitle>
              <TextInput
                style={styles.input}
                placeholder="Es. urgenza improvvisa, crampi, subito dopo pranzo…"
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
              <SectionTitle>Quale pasto era?</SectionTitle>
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
              <SectionTitle>Cosa c’era nel piatto?</SectionTitle>
              <Text style={[type.small, { marginBottom: 10 }]}>
                Tocca tutto quello che hai mangiato e bevuto. Più sei completo, più le statistiche saranno affidabili.
              </Text>
              <View style={styles.chipWrap}>
                {suggestions.map((f) => (
                  <Chip key={f} label={f} selected={foods.includes(f)} onPress={() => toggleFood(f)} />
                ))}
              </View>
              <View style={styles.customRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Manca qualcosa? Scrivilo qui (es. sushi)"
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
              <SectionTitle>Vuoi aggiungere un dettaglio?</SectionTitle>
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
              <SectionTitle>Com’è andata oggi?</SectionTitle>
              <Text style={[type.small, { marginBottom: 8 }]}>Il tuo umore, in una faccina</Text>
              <ScalePicker
                value={mood}
                onChange={setMood}
                lowLabel="Pessimo"
                highLabel="Ottimo"
                color={colors.moodSoft}
                icons={MOOD_ICONS}
              />
              <Text style={[type.small, { marginTop: 16, marginBottom: 8 }]}>Quanto stress hai sentito?</Text>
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
              <SectionTitle>Qualcosa da ricordare di oggi?</SectionTitle>
              <TextInput
                style={[styles.input, styles.noteInput]}
                placeholder="Es. riunione pesante, dormito male, bella serata con amici…"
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
            {isEditing
              ? 'Salva modifiche'
              : mode === 'quick'
              ? 'Salva evacuazione'
              : mode === 'meal'
              ? `Salva ${MEALS.find((m) => m.key === meal).label.toLowerCase()}`
              : 'Salva giornata'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  editBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.moodSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  editCancel: {
    color: colors.mood,
    fontWeight: '700',
    fontSize: 14,
  },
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
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  timeGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: { fontSize: 20, fontWeight: '700', color: colors.ink, minWidth: 32, textAlign: 'center' },
  timeColon: { fontSize: 20, fontWeight: '700', color: colors.inkSoft },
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
