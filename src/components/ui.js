import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, type, bristolColors, bristolLabels } from '../theme';

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }) {
  return <Text style={[type.h2, { marginBottom: 10 }]}>{children}</Text>;
}

// Chip selezionabile (per i cibi)
export function Chip({ label, selected, onPress, onLongPress }) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// Selettore scala di Bristol 1..7
export function BristolPicker({ value, onChange }) {
  return (
    <View>
      <View style={styles.bristolRow}>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <Pressable
            key={n}
            onPress={() => onChange(value === n ? null : n)}
            hitSlop={6}
            style={[
              styles.bristolDot,
              { backgroundColor: bristolColors[n] },
              value === n && styles.bristolDotOn,
            ]}
          >
            <Text style={styles.bristolNum}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[type.small, { marginTop: 8, minHeight: 18 }]}>
        {value
          ? `Tipo ${value} — ${bristolLabels[value]}`
          : 'Tocca un numero (1 = dura, 7 = liquida). Lascia vuoto se oggi niente evacuazione.'}
      </Text>
    </View>
  );
}

// Scala 1..5 per umore e stress (con emoji opzionali)
export function ScalePicker({ value, onChange, lowLabel, highLabel, color, icons }) {
  return (
    <View>
      <View style={styles.scaleRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            hitSlop={6}
            style={[
              styles.scaleDot,
              value === n && { backgroundColor: color, borderColor: color },
            ]}
          >
            {icons ? (
              <Text style={[styles.scaleEmoji, value !== n && { opacity: 0.45 }]}>
                {icons[n - 1]}
              </Text>
            ) : (
              <Text style={[styles.scaleNum, value === n && { color: '#fff' }]}>{n}</Text>
            )}
          </Pressable>
        ))}
      </View>
      <View style={styles.scaleLabels}>
        <Text style={type.small}>{lowLabel}</Text>
        <Text style={type.small}>{highLabel}</Text>
      </View>
    </View>
  );
}

// Barra orizzontale per le statistiche
export function BarRow({ label, value, max, color, right }) {
  const pct = max > 0 ? Math.max(0.02, value / max) : 0;
  return (
    <View style={styles.barRow}>
      <Text style={[type.small, styles.barLabel]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { flex: pct, backgroundColor: color }]} />
        <View style={{ flex: 1 - pct }} />
      </View>
      <Text style={[type.small, styles.barValue]}>{right}</Text>
    </View>
  );
}

// Interruttore sì/no
export function Toggle({ label, value, onChange }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggleRow}>
      <View style={[styles.toggleBox, value && styles.toggleBoxOn]}>
        {value ? <Text style={styles.toggleCheck}>✓</Text> : null}
      </View>
      <Text style={type.body}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    marginRight: 8,
    marginBottom: 8,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.ink },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  bristolRow: { flexDirection: 'row', justifyContent: 'space-between' },
  bristolDot: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.45,
  },
  bristolDotOn: { opacity: 1, transform: [{ scale: 1.15 }] },
  bristolNum: { color: '#fff', fontWeight: '700', fontSize: 16 },
  scaleRow: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleDot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  scaleNum: { fontSize: 16, fontWeight: '600', color: colors.inkSoft },
  scaleEmoji: { fontSize: 24 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { width: 96 },
  barTrack: {
    flex: 1,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  barFill: { borderRadius: 8 },
  barValue: { width: 56, textAlign: 'right' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  toggleBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  toggleBoxOn: { backgroundColor: colors.mood, borderColor: colors.mood },
  toggleCheck: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
