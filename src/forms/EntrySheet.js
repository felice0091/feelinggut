import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, StyleSheet, Text } from 'react-native';
import { Sheet } from '../components/Sheet';
import { T, Button, Chip, Segmented, Toggle, Field, Label, Icon } from '../components/ui';
import { BristolPicker, MoodPicker, BristolShape } from '../components/illustrations';
import { DateTimeField } from '../components/fields';
import { colors, fonts, radius, space } from '../theme';
import { useStore } from '../store';
import { nowHM5, todayISO, minutesOf } from '../lib/dates';
import { MEALS, guessMeal } from '../lib/entries';
import { CATALOG, FOOD_GROUPS, MEAL_CONTEXT, cleanFoodName, foodEmoji, normKey, searchFoods, fodmapOf, fodmapLoad, contextOf, catalogItem } from '../lib/foods';
import { confirm, haptic } from '../lib/platform';
import { dayInfo } from '../lib/experiment';

const TITLES = { stool: 'Evacuazione', meal: 'Pasto', day: 'Check-in della giornata' };

// ---------------------------------------------------------------------
//  Scelta del tipo di voce
// ---------------------------------------------------------------------
const CHOICES = [
  { kind: 'stool', title: 'Evacuazione', text: 'Appena uscito dal bagno: due tocchi.', icon: 'water-outline', tint: colors.soilSoft, color: colors.soil },
  { kind: 'meal', title: 'Pasto', text: 'Cosa c’era nel piatto e nel bicchiere.', icon: 'restaurant-outline', tint: colors.floraSoft, color: colors.floraDeep },
  { kind: 'day', title: 'Check-in della giornata', text: 'La sera: umore, stress, sonno, lavoro.', icon: 'moon-outline', tint: colors.plumSoft, color: colors.plum },
];

export function AddChooser({ visible, onClose, onPick }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Cosa vuoi registrare?">
      <View style={{ gap: 10 }}>
        {CHOICES.map((c) => (
          <Pressable
            key={c.kind}
            accessibilityRole="button"
            onPress={() => { haptic.tap(); onPick(c.kind); }}
            style={({ pressed }) => [styles.choice, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.choiceIcon, { backgroundColor: c.tint }]}>
              <Icon name={c.icon} size={24} color={c.color} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h3">{c.title}</T>
              <T v="small">{c.text}</T>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.inkFaint} />
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------------
//  Modulo unico per creare o modificare una voce
// ---------------------------------------------------------------------
function initialState(kind, entry, date) {
  if (entry) return { ...entry };
  const d = date || todayISO();
  const time = d === todayISO() ? nowHM5() : kind === 'day' ? '22:00' : '12:00';
  return {
    kind,
    date: d,
    time,
    bristol: null,
    urgency: false,
    pain: 0,
    blood: false,
    meal: guessMeal(time),
    foods: [],
    context: [],
    water: null,
    activity: null,
    mood: null,
    stress: null,
    sleep: null,
    workIssues: false,
    noStool: false,
    note: '',
  };
}

export function EntrySheet({ request, onClose }) {
  const { actions, entries, activeExperiment } = useStore();
  const visible = !!request;
  const [s, setS] = useState(() => initialState('stool'));
  const [error, setError] = useState('');
  const editing = !!(request && request.entry);

  useEffect(() => {
    if (request) {
      setS(initialState(request.kind, request.entry, request.date));
      setError('');
    }
  }, [request]);

  const set = (patch) => {
    setError('');
    setS((prev) => ({ ...prev, ...patch }));
  };

  const save = () => {
    if (s.kind === 'stool' && !s.bristol) return setError('Scegli la forma più simile nella scala.');
    if (s.kind === 'meal' && !s.foods.length) return setError('Aggiungi almeno un cibo o una bevanda.');
    if (s.kind === 'day' && !s.mood && !s.stress && !s.sleep && s.water == null && s.activity == null && !s.workIssues && !s.noStool && !s.note.trim()) {
      return setError('Indica almeno umore, stress o sonno.');
    }
    const saved = actions.saveEntry(s);
    if (saved) onClose();
    return null;
  };

  const remove = async () => {
    const ok = await confirm('Eliminare questa voce?', 'L’eliminazione non si può annullare.', 'Elimina', true);
    if (ok) {
      actions.deleteEntry(s.id);
      onClose();
    }
  };

  if (!request) return null;
  const kind = s.kind;
  const subtitle = editing ? 'Stai modificando una voce del diario' : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={TITLES[kind]}
      subtitle={subtitle}
      full={kind === 'meal'}
      footer={(
        <View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {editing ? <Button label="Elimina" kind="danger" icon="trash-outline" onPress={remove} style={{ flexGrow: 0, flexShrink: 0 }} /> : null}
            <Button label={editing ? 'Salva modifiche' : `Salva ${TITLES[kind].toLowerCase()}`} onPress={save} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    >
      <Label>Quando</Label>
      <DateTimeField
        date={s.date}
        time={s.time}
        hideTime={kind === 'day'}
        onChange={({ date, time }) => set(kind === 'meal' && !editing && time !== s.time ? { date, time, meal: guessMeal(time) } : { date, time })}
      />

      {kind === 'stool' ? <StoolFields s={s} set={set} /> : null}
      {kind === 'meal' ? <MealFields s={s} set={set} entries={entries} experiment={activeExperiment} /> : null}
      {kind === 'day' ? <DayFields s={s} set={set} entries={entries} /> : null}

      <Label style={{ marginTop: space.xl }}>Note</Label>
      <Field
        value={s.note}
        onChangeText={(note) => set({ note })}
        multiline={kind === 'day'}
        placeholder={{
          stool: 'Es. crampi, subito dopo pranzo…',
          meal: 'Es. mangiato di corsa, ristorante nuovo…',
          day: 'Es. riunione pesante, bella serata con amici…',
        }[kind]}
      />
    </Sheet>
  );
}

function StoolFields({ s, set }) {
  return (
    <View>
      <Label style={{ marginTop: space.xl }}>Com’era? (scala di Bristol)</Label>
      <BristolPicker value={s.bristol} onChange={(bristol) => set({ bristol })} />
      <View style={{ marginTop: space.l, backgroundColor: colors.surface, borderRadius: radius.row, paddingHorizontal: space.l }}>
        <Toggle label="Urgenza improvvisa" hint="Hai dovuto correre in bagno" value={s.urgency} onChange={(urgency) => set({ urgency })} tone={colors.beet} />
        <Toggle label="Sangue visibile" hint="Rosso o molto scuro, sulla carta o nelle feci" value={!!s.blood} onChange={(blood) => set({ blood })} tone={colors.beet} />
      </View>
      {s.blood ? (
        <View style={styles.warnBox}>
          <Icon name="alert-circle" size={18} color={colors.beet} />
          <T v="small" style={{ flex: 1, color: colors.ink }}>Il sangue nelle feci va sempre riferito al medico, anche se pensi di conoscerne la causa. L’app lo segnalerà nell’Analisi e nel report.</T>
        </View>
      ) : null}
      <Label style={{ marginTop: space.l }}>Dolore o crampi</Label>
      <Segmented
        value={s.pain}
        onChange={(pain) => set({ pain })}
        options={[{ value: 0, label: 'Nessuno' }, { value: 1, label: 'Lieve' }, { value: 2, label: 'Medio' }, { value: 3, label: 'Forte' }]}
      />
    </View>
  );
}

const FOD_STYLE = {
  alto: { label: 'FODMAP alto', color: colors.beet, bg: colors.beetSoft },
  moderato: { label: 'FODMAP medio', color: colors.amberDeep, bg: colors.amberSoft },
  stimato: { label: 'FODMAP probabile', color: colors.inkSoft, bg: colors.sunken },
};

function FodBadge({ name }) {
  const fm = fodmapOf(name);
  const st = fm.level && FOD_STYLE[fm.level];
  if (!st) return null;
  return (
    <View style={[styles.fodBadge, { backgroundColor: st.bg }]}>
      <Text style={[styles.fodText, { color: st.color }]}>{st.label}</Text>
    </View>
  );
}

function loadText(foods) {
  const { load, groups } = fodmapLoad(foods);
  if (!foods.length) return null;
  const level = load >= 4 ? 'alto' : load >= 2 ? 'medio' : load >= 1 ? 'basso-medio' : 'basso';
  const names = groups.map((g) => ({ fruttani: 'fruttani', gos: 'GOS', lattosio: 'lattosio', fruttosio: 'fruttosio', polioli: 'polioli' }[g]));
  return { level, text: `Carico FODMAP del pasto: ${level}${names.length ? ` (${names.join(', ')})` : ''}` };
}

function MealFields({ s, set, entries, experiment }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState({});
  const frequent = useMemo(() => {
    const count = {};
    entries.forEach((e) => {
      if (e.kind !== 'meal' || e.demo) return;
      e.foods.forEach((f) => { count[f] = (count[f] || 0) + 1; });
    });
    return Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 10);
  }, [entries]);
  const customKnown = useMemo(() => {
    const catalog = new Set(CATALOG.map((c) => normKey(c.name)));
    return [...new Set(entries.filter((e) => e.kind === 'meal').flatMap((e) => e.foods))].filter((f) => !catalog.has(normKey(f)));
  }, [entries]);

  const selected = new Set(s.foods.map(normKey));
  const add = (name) => {
    const c = cleanFoodName(name);
    if (c && !selected.has(normKey(c))) set({ foods: [...s.foods, c] });
  };
  const remove = (name) => set({ foods: s.foods.filter((f) => normKey(f) !== normKey(name)) });
  const toggle = (name) => (selected.has(normKey(name)) ? remove(name) : add(name));
  const addQuery = () => {
    if (query.trim()) add(query);
    setQuery('');
  };
  const ctx = s.context || [];
  const toggleCtx = (k) => set({ context: ctx.includes(k) ? ctx.filter((x) => x !== k) : [...ctx, k] });
  const fromNotes = contextOf({ ...s, context: [] });

  const results = query.trim() ? searchFoods(query, customKnown).slice(0, 8) : [];
  const exact = results.some((r) => normKey(r) === normKey(query));
  const expDay = experiment ? dayInfo(experiment, s.date) : null;
  const minutes = minutesOf(s.time);
  const load = loadText(s.foods);

  return (
    <View>
      <Label style={{ marginTop: space.xl }}>Quale pasto</Label>
      <Segmented value={s.meal} onChange={(meal) => set({ meal })} options={MEALS.map((m) => ({ value: m.key, label: m.label }))} />
      {minutes < 300 && s.meal === 'colazione' ? <T v="tiny" style={{ marginTop: 4 }}>Orario insolito per una colazione: controlla l’ora.</T> : null}

      {expDay ? (
        <View style={styles.expHint}>
          <Icon name="flask-outline" size={16} color={colors.amberDeep} />
          <T v="small" style={{ flex: 1, color: colors.ink }}>
            Esperimento in corso: oggi è un giorno <Text style={{ fontFamily: fonts.bold }}>{expDay.phase.toUpperCase()}</Text> “{experiment.label}”.
          </T>
        </View>
      ) : null}

      {/* Lista di ciò che è nel piatto */}
      <Label style={{ marginTop: space.xl }}>Nel piatto ({s.foods.length})</Label>
      <View style={styles.plate}>
        {s.foods.length ? s.foods.map((f) => (
          <View key={f} style={styles.plateRow}>
            <Text style={styles.plateEmoji}>{foodEmoji(f)}</Text>
            <T v="bodyStrong" style={{ flex: 1 }}>{f}</T>
            <FodBadge name={f} />
            <Pressable onPress={() => remove(f)} hitSlop={8} accessibilityLabel={`Togli ${f}`}>
              <Icon name="close-circle" size={22} color={colors.inkFaint} />
            </Pressable>
          </View>
        )) : (
          <T v="small" style={{ padding: 12 }}>Cerca qui sotto o sfoglia il catalogo. Conta anche le bevande: caffè, alcol, bibite.</T>
        )}
        {load ? (
          <View style={styles.loadRow}>
            <View style={[styles.loadDot, { backgroundColor: load.level === 'alto' ? colors.beet : load.level === 'medio' ? colors.amber : colors.flora }]} />
            <T v="tiny" style={{ flex: 1, color: colors.ink }}>{load.text}</T>
          </View>
        ) : null}
      </View>

      {/* Ricerca con risultati a tendina */}
      <View style={styles.searchWrap}>
        <Icon name="search" size={18} color={colors.inkSoft} style={{ position: 'absolute', left: 14, top: 15, zIndex: 1 }} />
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Cerca o scrivi un cibo (es. sushi)"
          returnKeyType="done"
          onSubmitEditing={addQuery}
          style={{ paddingLeft: 40 }}
        />
        {query.trim() ? (
          <View style={styles.dropdown}>
            {results.map((f) => {
              const on = selected.has(normKey(f));
              const it = catalogItem(f);
              return (
                <Pressable key={f} onPress={() => { toggle(f); setQuery(''); }} style={styles.dropRow}>
                  <Text style={styles.plateEmoji}>{foodEmoji(f)}</Text>
                  <View style={{ flex: 1 }}>
                    <T v="bodyStrong">{f}</T>
                    <T v="tiny">{it ? it.group : 'Aggiunto da te'}</T>
                  </View>
                  <FodBadge name={f} />
                  <Icon name={on ? 'checkmark-circle' : 'add'} size={20} color={on ? colors.flora : colors.inkSoft} />
                </Pressable>
              );
            })}
            {!exact ? (
              <Pressable onPress={addQuery} style={[styles.dropRow, { borderBottomWidth: 0 }]}>
                <Icon name="add-circle" size={22} color={colors.floraDeep} />
                <T v="bodyStrong" style={{ flex: 1 }}>{results.length ? `Non c’è? Aggiungi “${cleanFoodName(query)}”` : `Aggiungi “${cleanFoodName(query)}”`}</T>
                <FodBadge name={query} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {frequent.length && !query.trim() ? (
        <View>
          <T v="tiny" style={styles.groupTitle}>I tuoi più frequenti</T>
          <View style={styles.wrap}>
            {frequent.map((f) => <Chip key={f} label={f} emoji={foodEmoji(f)} selected={selected.has(normKey(f))} onPress={() => toggle(f)} />)}
          </View>
        </View>
      ) : null}

      {/* Catalogo in gruppi apribili */}
      {!query.trim() ? (
        <View style={{ marginTop: space.l }}>
          <T v="tiny" style={[styles.groupTitle, { marginTop: 0 }]}>Sfoglia il catalogo</T>
          <View style={styles.accordion}>
            {FOOD_GROUPS.map((g) => {
              const items = CATALOG.filter((c) => c.group === g);
              const n = items.filter((c) => selected.has(normKey(c.name))).length;
              const isOpen = !!open[g];
              return (
                <View key={g} style={styles.accItem}>
                  <Pressable onPress={() => { haptic.tap(); setOpen((o) => ({ ...o, [g]: !o[g] })); }} style={styles.accHead} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}>
                    <T v="bodyStrong" style={{ flex: 1 }}>{g}</T>
                    {n ? <View style={styles.countPill}><Text style={styles.countText}>{n}</Text></View> : null}
                    <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkSoft} />
                  </Pressable>
                  {isOpen ? (
                    <View style={[styles.wrap, { paddingHorizontal: 12, paddingBottom: 6 }]}>
                      {items.map((c) => (
                        <Chip key={c.name} label={c.name} emoji={c.emoji} selected={selected.has(normKey(c.name))} onPress={() => toggle(c.name)}
                          style={c.fodmap.level === 'alto' && !selected.has(normKey(c.name)) ? { borderColor: colors.beetSoft, borderWidth: 2 } : null} />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          <T v="tiny" style={{ marginTop: 6 }}>Bordo rosa = FODMAP alto nella porzione tipica (dati Monash University).</T>
        </View>
      ) : null}

      {/* Come hai mangiato */}
      <Label style={{ marginTop: space.xl }}>Come hai mangiato? (facoltativo)</Label>
      <View style={styles.wrap}>
        {MEAL_CONTEXT.map((c) => (
          <Chip key={c.key} label={c.label} selected={ctx.includes(c.key)} onPress={() => toggleCtx(c.key)} tone="amber" />
        ))}
      </View>
      {fromNotes.filter((k) => !ctx.includes(k)).length ? (
        <T v="tiny">Dalle note e dall’orario riconosco anche: {fromNotes.filter((k) => !ctx.includes(k)).map((k) => MEAL_CONTEXT.find((c) => c.key === k).label.toLowerCase()).join(', ')}.</T>
      ) : null}
    </View>
  );
}

const STRESS = [
  { value: 1, label: 'Zero' }, { value: 2, label: 'Poco' }, { value: 3, label: 'Medio' }, { value: 4, label: 'Alto' }, { value: 5, label: 'Altissimo' },
];
const SLEEP = [
  { value: 1, label: 'Pessimo' }, { value: 2, label: 'Male' }, { value: 3, label: 'Così così' }, { value: 4, label: 'Bene' }, { value: 5, label: 'Ottimo' },
];

function DayFields({ s, set, entries }) {
  const stoolsThatDay = entries.filter((e) => e.kind === 'stool' && e.date === s.date).length;
  return (
    <View>
      <Label style={{ marginTop: space.xl }}>Umore</Label>
      <MoodPicker value={s.mood} onChange={(mood) => set({ mood })} />
      <Label style={{ marginTop: space.xl }}>Quanto stress hai sentito?</Label>
      <Segmented value={s.stress} onChange={(stress) => set({ stress })} options={STRESS} tone={colors.plum} />
      <Label style={{ marginTop: space.xl }}>Come hai dormito stanotte?</Label>
      <Segmented value={s.sleep} onChange={(sleep) => set({ sleep })} options={SLEEP} tone={colors.plum} />
      <Label style={{ marginTop: space.xl }}>Acqua bevuta oggi</Label>
      <Segmented value={s.water} onChange={(water) => set({ water })} options={[{ value: 1, label: 'Poca' }, { value: 2, label: 'Il giusto' }, { value: 3, label: 'Tanta' }]} tone={colors.plum} />
      <Label style={{ marginTop: space.xl }}>Movimento oggi</Label>
      <Segmented value={s.activity} onChange={(activity) => set({ activity })} options={[{ value: 0, label: 'Niente' }, { value: 1, label: 'Un po’' }, { value: 2, label: 'Tanto' }]} tone={colors.plum} />
      <T v="tiny" style={{ marginTop: 4 }}>Le linee guida per l’intestino irritabile consigliano di bere a sufficienza e muoversi: qui si misura se per te fa differenza.</T>
      <View style={{ marginTop: space.l, backgroundColor: colors.surface, borderRadius: radius.row, paddingHorizontal: space.l }}>
        <Toggle label="Problemi a lavoro" hint="Conflitti, scadenze, carichi pesanti" value={s.workIssues} onChange={(workIssues) => set({ workIssues })} tone={colors.plum} />
        {stoolsThatDay === 0 ? (
          <Toggle
            label="Oggi nessuna evacuazione"
            hint="Così la giornata conta come normale e non come dimenticata"
            value={s.noStool}
            onChange={(noStool) => set({ noStool })}
          />
        ) : (
          <View style={styles.stoolInfo}>
            <BristolShape n={4} size={34} color={colors.inkFaint} />
            <T v="small" style={{ flex: 1 }}>{stoolsThatDay === 1 ? '1 evacuazione registrata' : `${stoolsThatDay} evacuazioni registrate`} in questo giorno.</T>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.row, padding: space.l },
  choiceIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  groupTitle: { marginTop: space.l, marginBottom: 8, fontFamily: fonts.bold, color: colors.inkSoft },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.beet, marginBottom: 8, textAlign: 'center' },
  expHint: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.m, backgroundColor: colors.amberSoft, borderRadius: radius.control, padding: 10 },
  warnBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.beetSoft, borderRadius: radius.control, padding: 12, marginTop: 8 },
  plate: { backgroundColor: colors.surface, borderRadius: radius.row, paddingVertical: 4 },
  plateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  plateEmoji: { fontSize: 20, width: 26, textAlign: 'center' },
  loadRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.sunken },
  loadDot: { width: 10, height: 10, borderRadius: 5 },
  fodBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  fodText: { fontFamily: fonts.bold, fontSize: 11 },
  searchWrap: { marginTop: space.m },
  dropdown: { marginTop: 6, backgroundColor: colors.surface, borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  dropRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.sunken },
  accordion: { backgroundColor: colors.surface, borderRadius: radius.row, overflow: 'hidden' },
  accItem: { borderBottomWidth: 1, borderBottomColor: colors.sunken },
  accHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 14 },
  countPill: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { fontFamily: fonts.bold, fontSize: 12, color: colors.white },
  stoolInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
});
