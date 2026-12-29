import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, fonts, radius, bristolColors, bristolShort } from '../theme';
import { Icon, T } from './ui';
import { haptic } from '../lib/platform';
import {
  formatRelative, shiftISO, todayISO, minutesOf, hmFromMinutes, nowHM5, dateFromISO, isoFromDate,
  monthName, GIORNI_BREVI_LUN,
} from '../lib/dates';
import { mealLabel } from '../lib/entries';
import { foodEmoji, contextOf, contextLabel } from '../lib/foods';

function Stepper({ onMinus, onPlus, children, minusDisabled, plusDisabled, label }) {
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityLabel={`${label}: indietro`} disabled={minusDisabled} hitSlop={6}
        onPress={() => { haptic.tap(); onMinus(); }} style={[styles.stepBtn, minusDisabled && { opacity: 0.3 }]}>
        <Icon name="chevron-back" size={18} color={colors.ink} />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>{children}</View>
      <Pressable accessibilityLabel={`${label}: avanti`} disabled={plusDisabled} hitSlop={6}
        onPress={() => { haptic.tap(); onPlus(); }} style={[styles.stepBtn, plusDisabled && { opacity: 0.3 }]}>
        <Icon name="chevron-forward" size={18} color={colors.ink} />
      </Pressable>
    </View>
  );
}

// Giorno + ora. L'ora non può andare nel futuro se il giorno è oggi.
export function DateTimeField({ date, time, onChange, hideTime }) {
  const today = todayISO();
  const isToday = date === today;
  const maxMin = isToday ? minutesOf(nowHM5()) : 23 * 60 + 55;
  const setTime = (m) => onChange({ date, time: hmFromMinutes(Math.max(0, Math.min(maxMin, m))) });
  const isNow = isToday && time === nowHM5();
  return (
    <View style={{ gap: 8 }}>
      <Stepper
        label="Giorno"
        onMinus={() => onChange({ date: shiftISO(date, -1), time })}
        onPlus={() => {
          const next = shiftISO(date, 1);
          const t = next === today && minutesOf(time) > minutesOf(nowHM5()) ? nowHM5() : time;
          onChange({ date: next, time: t });
        }}
        plusDisabled={isToday}
      >
        <Text style={styles.stepMain}>{formatRelative(date, today)}</Text>
      </Stepper>
      {hideTime ? null : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Stepper label="Ora" onMinus={() => setTime(minutesOf(time) - 15)} onPlus={() => setTime(minutesOf(time) + 15)}
              plusDisabled={minutesOf(time) >= maxMin}>
              <Text style={styles.stepTime}>{time}</Text>
            </Stepper>
          </View>
          <Pressable
            onPress={() => { haptic.tap(); onChange({ date: today, time: nowHM5() }); }}
            style={[styles.nowBtn, isNow && { backgroundColor: colors.ink }]}
          >
            <Text style={[styles.nowText, isNow && { color: colors.white }]}>Adesso</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// Calendario mensile: punto colorato = evacuazione peggiore del giorno,
// anello = check-in fatto
export function MonthCalendar({ month, onMonth, selected, onSelect, gut, checkins, counts }) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(y, m, 0).getDate();
  const today = todayISO();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysIn; d++) cells.push(isoFromDate(new Date(y, m - 1, d)));
  while (cells.length % 7) cells.push(null);
  const shiftMonth = (k) => {
    const dt = new Date(y, m - 1 + k, 1);
    onMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };
  const isCurrent = month === today.slice(0, 7);
  return (
    <View>
      <View style={styles.calHead}>
        <Pressable onPress={() => shiftMonth(-1)} hitSlop={10} style={styles.stepBtn} accessibilityLabel="Mese precedente">
          <Icon name="chevron-back" size={18} />
        </Pressable>
        <T v="h3" style={{ flex: 1, textAlign: 'center' }}>{`${monthName(m - 1).charAt(0).toUpperCase()}${monthName(m - 1).slice(1)} ${y}`}</T>
        <Pressable onPress={() => shiftMonth(1)} hitSlop={10} disabled={isCurrent} style={[styles.stepBtn, isCurrent && { opacity: 0.3 }]} accessibilityLabel="Mese successivo">
          <Icon name="chevron-forward" size={18} />
        </Pressable>
      </View>
      <View style={styles.calRow}>
        {GIORNI_BREVI_LUN.map((g, i) => <Text key={i} style={styles.calDow}>{g}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.calRow}>
          {cells.slice(r * 7, r * 7 + 7).map((iso, i) => {
            if (!iso) return <View key={`e${i}`} style={styles.calCell} />;
            const g = gut[iso];
            const future = iso > today;
            const sel = iso === selected;
            return (
              <Pressable
                key={iso}
                disabled={future}
                onPress={() => { haptic.tap(); onSelect(sel ? null : iso); }}
                style={[styles.calCell, sel && styles.calSel]}
                accessibilityLabel={`${iso}${counts[iso] ? `, ${counts[iso]} voci` : ''}`}
              >
                <Text style={[styles.calNum, future && { color: colors.inkFaint }, iso === today && { fontFamily: fonts.bold, color: colors.floraDeep }, sel && { color: colors.white }]}>
                  {dateFromISO(iso).getDate()}
                </Text>
                <View style={[
                  styles.calDot,
                  g && g.worst ? { backgroundColor: bristolColors[g.worst] } : counts[iso] ? { backgroundColor: colors.line } : null,
                  checkins[iso] && styles.calRing,
                ]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const KIND_META = {
  stool: { icon: 'water-outline', tint: colors.soilSoft, color: colors.soil },
  meal: { icon: 'restaurant-outline', tint: colors.floraSoft, color: colors.floraDeep },
  day: { icon: 'moon-outline', tint: colors.plumSoft, color: colors.plum },
};

export function entryTitle(e) {
  if (e.kind === 'stool') return `Tipo ${e.bristol}, ${bristolShort[e.bristol].toLowerCase()}`;
  if (e.kind === 'meal') return mealLabel(e.meal);
  return 'Check-in della giornata';
}

export function entryDetail(e) {
  if (e.kind === 'stool') {
    const bits = [];
    if (e.blood) bits.push('sangue visibile');
    if (e.urgency) bits.push('urgenza');
    if (e.pain) bits.push(['', 'dolore lieve', 'dolore medio', 'dolore forte'][e.pain]);
    return bits.join(', ');
  }
  if (e.kind === 'meal') {
    const ctx = contextOf(e).map((k) => contextLabel(k).toLowerCase());
    return `${e.foods.map((f) => `${foodEmoji(f)} ${f}`).join('   ')}${ctx.length ? `\n${ctx.join(', ')}` : ''}`;
  }
  const bits = [];
  if (e.mood) bits.push(`umore ${e.mood}/5`);
  if (e.stress) bits.push(`stress ${e.stress}/5`);
  if (e.sleep) bits.push(`sonno ${e.sleep}/5`);
  if (e.water) bits.push(`acqua ${['poca', 'giusta', 'tanta'][e.water - 1]}`);
  if (e.activity !== null && e.activity !== undefined) bits.push(`movimento ${['nessuno', 'un po’', 'tanto'][e.activity]}`);
  if (e.workIssues) bits.push('problemi a lavoro');
  if (e.noStool) bits.push('nessuna evacuazione');
  return bits.join(', ');
}

export function EntryRow({ entry, onPress, showDate }) {
  const meta = KIND_META[entry.kind];
  const detail = entryDetail(entry);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.sunken }]}
      accessibilityRole="button" accessibilityLabel={`${entryTitle(entry)} alle ${entry.time}. Tocca per modificare`}>
      <Text style={styles.rowTime}>{entry.time}</Text>
      <View style={[styles.rowIcon, { backgroundColor: entry.kind === 'stool' ? bristolColors[entry.bristol] : meta.tint }]}>
        {entry.kind === 'stool'
          ? <Text style={styles.rowIconNum}>{entry.bristol}</Text>
          : <Icon name={meta.icon} size={17} color={meta.color} />}
      </View>
      <View style={{ flex: 1 }}>
        <T v="smallStrong">{entryTitle(entry)}{showDate ? `, ${formatRelative(entry.date).toLowerCase()}` : ''}</T>
        {detail ? <T v="small" numberOfLines={2}>{detail}</T> : null}
        {entry.note ? <T v="small" style={{ fontStyle: 'italic' }} numberOfLines={2}>{entry.note}</T> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.control, padding: 4, minHeight: 48 },
  stepBtn: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunken },
  stepMain: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  stepTime: { fontFamily: fonts.displayHeavy, fontSize: 20, color: colors.ink, letterSpacing: 0.5 },
  nowBtn: { paddingHorizontal: 16, borderRadius: radius.control, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  nowText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  calHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  calRow: { flexDirection: 'row' },
  calDow: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft, paddingVertical: 4 },
  calCell: { flex: 1, aspectRatio: 1, maxHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  calSel: { backgroundColor: colors.ink },
  calNum: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
  calDot: { width: 9, height: 9, borderRadius: 5, marginTop: 3 },
  calRing: { borderWidth: 2, borderColor: colors.plum, width: 11, height: 11, borderRadius: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, paddingHorizontal: 6, gap: 12, borderRadius: radius.row },
  rowTime: { width: 44, fontFamily: fonts.semibold, fontSize: 13, color: colors.inkSoft, paddingTop: 7 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowIconNum: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
});
