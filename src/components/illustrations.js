import React from 'react';
import { View, Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect, Line, G } from 'react-native-svg';
import { colors, bristolColors, bristolLabels, bristolShort, fonts, radius } from '../theme';
import { T } from './ui';
import { haptic } from '../lib/platform';
import { dateFromISO } from '../lib/dates';

// ---------------------------------------------------------------------
//  Forme della scala di Bristol, disegnate a mano
// ---------------------------------------------------------------------
const drop = (x, y, s = 1) =>
  `M${x} ${y - 6 * s} C${x + 4.5 * s} ${y - 1 * s} ${x + 4.5 * s} ${y + 3.5 * s} ${x} ${y + 3.5 * s} C${x - 4.5 * s} ${y + 3.5 * s} ${x - 4.5 * s} ${y - 1 * s} ${x} ${y - 6 * s} Z`;

export function BristolShape({ n, size = 64, color }) {
  const c = color || bristolColors[n];
  const h = (size * 40) / 64;
  let body = null;
  if (n === 1) {
    body = [[12, 24, 5.5], [24, 15, 6], [35, 26, 5.5], [47, 16, 6], [56, 28, 4.5]].map(([x, y, r]) => (
      <Circle key={`${x}`} cx={x} cy={y} r={r} fill={c} />
    ));
  } else if (n === 2) {
    body = [[13, 21, 8], [23, 18, 8.5], [33, 21, 8], [43, 18, 8.5], [52, 21, 7.5]].map(([x, y, r]) => (
      <Circle key={`${x}`} cx={x} cy={y} r={r} fill={c} />
    ));
  } else if (n === 3) {
    body = (
      <G>
        <Rect x={6} y={11} width={52} height={18} rx={9} fill={c} />
        {['M17 11 l2.5 5', 'M29 29 l-1.5 -5.5', 'M38 11 l2 4.5', 'M49 29 l-2.5 -4.5'].map((d) => (
          <Path key={d} d={d} stroke={colors.paper} strokeWidth={1.8} strokeLinecap="round" />
        ))}
      </G>
    );
  } else if (n === 4) {
    body = <Path d="M8 27 C 18 7, 30 33, 42 18 S 54 10, 57 14" stroke={c} strokeWidth={10} strokeLinecap="round" fill="none" />;
  } else if (n === 5) {
    body = (
      <G>
        <Ellipse cx={15} cy={22} rx={9} ry={7} fill={c} />
        <Ellipse cx={33} cy={18} rx={8} ry={7.5} fill={c} />
        <Ellipse cx={50} cy={23} rx={9} ry={6.5} fill={c} />
      </G>
    );
  } else if (n === 6) {
    body = [[12, 24, 5], [18, 18, 6], [25, 23, 7], [32, 17, 6], [38, 24, 7], [45, 19, 6], [51, 25, 5], [56, 19, 4], [7, 16, 2.5], [59, 29, 2]].map(([x, y, r]) => (
      <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c} />
    ));
  } else {
    body = (
      <G>
        <Ellipse cx={32} cy={29} rx={25} ry={7} fill={c} />
        <Path d={drop(18, 12)} fill={c} />
        <Path d={drop(33, 9, 1.15)} fill={c} />
        <Path d={drop(47, 13, 0.9)} fill={c} />
      </G>
    );
  }
  return (
    <Svg width={size} height={h} viewBox="0 0 64 40">
      {body}
    </Svg>
  );
}

// Elenco verticale come la tabella clinica: forma, numero, descrizione
export function BristolPicker({ value, onChange }) {
  return (
    <View style={{ gap: 6 }}>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => {
        const on = value === n;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Tipo ${n}, ${bristolLabels[n]}`}
            onPress={() => {
              haptic.tap();
              onChange(n);
            }}
            style={({ pressed }) => [
              styles.bRow,
              on && { borderColor: bristolColors[n], backgroundColor: colors.surface },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={[styles.bNum, { backgroundColor: on ? bristolColors[n] : colors.sunken }]}>
              <Text style={[styles.bNumText, on && { color: colors.white }]}>{n}</Text>
            </View>
            <BristolShape n={n} size={58} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <T v="smallStrong">{bristolShort[n]}</T>
              <T v="tiny" numberOfLines={1}>{bristolLabels[n]}</T>
            </View>
            {on ? <View style={[styles.bDot, { backgroundColor: bristolColors[n] }]} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------
//  Faccine dell'umore
// ---------------------------------------------------------------------
export function MoodFace({ v, size = 44, selected }) {
  const fill = selected ? colors.plum : colors.plumSoft;
  const ink = selected ? colors.white : colors.plum;
  const curve = (v - 3) * 4.2;
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Circle cx={22} cy={22} r={21} fill={fill} />
      <Circle cx={15.5} cy={18} r={2.4} fill={ink} />
      <Circle cx={28.5} cy={18} r={2.4} fill={ink} />
      {v === 3 ? (
        <Line x1={14} y1={29} x2={30} y2={29} stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
      ) : (
        <Path d={`M13 ${28 - curve / 3} Q22 ${28 + curve} 31 ${28 - curve / 3}`} stroke={ink} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      )}
    </Svg>
  );
}

const MOOD_LABELS = ['Pessimo', 'Giù', 'Così così', 'Bene', 'Benissimo'];

export function MoodPicker({ value, onChange }) {
  return (
    <View style={styles.moodRow}>
      {[1, 2, 3, 4, 5].map((v) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === v }}
          accessibilityLabel={MOOD_LABELS[v - 1]}
          onPress={() => {
            haptic.tap();
            onChange(v);
          }}
          style={styles.moodBtn}
        >
          <MoodFace v={v} selected={value === v} size={48} />
          <T v="tiny" style={[{ marginTop: 4, textAlign: 'center' }, value === v && { color: colors.plum, fontFamily: fonts.bold }]}>
            {MOOD_LABELS[v - 1]}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------
//  Orto degli ultimi 14 giorni: una pianta per giorno, cresce con la
//  completezza del diario (non con la qualità delle feci).
// ---------------------------------------------------------------------
export function Plant({ stage }) {
  const stem = colors.floraDeep;
  const leaf = colors.flora;
  return (
    <G>
      <Path d="M3 47 Q20 38 37 47 L37 54 L3 54 Z" fill={stage ? colors.soil : colors.soilSoft} />
      {stage === 0 ? <Circle cx={20} cy={44} r={1.6} fill={colors.inkFaint} /> : null}
      {stage === 1 ? (
        <G>
          <Line x1={20} y1={44} x2={20} y2={35} stroke={stem} strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M20 37 Q13 31 9 35 Q14 40 20 37 Z" fill={leaf} />
          <Path d="M20 36 Q27 30 31 34 Q26 39 20 36 Z" fill={leaf} />
        </G>
      ) : null}
      {stage >= 2 ? (
        <G>
          <Line x1={20} y1={44} x2={20} y2={stage === 3 ? 17 : 23} stroke={stem} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M20 39 Q11 33 6 38 Q12 43 20 39 Z" fill={leaf} />
          <Path d="M20 35 Q29 29 34 34 Q28 39 20 35 Z" fill={leaf} />
          <Path d="M20 29 Q12 22 8 27 Q13 32 20 29 Z" fill={leaf} />
          {stage === 2 ? <Path d="M20 25 Q27 18 31 22 Q26 28 20 25 Z" fill={leaf} /> : null}
        </G>
      ) : null}
      {stage === 3 ? (
        <G>
          {[0, 72, 144, 216, 288].map((a) => {
            const r = (a * Math.PI) / 180;
            return <Circle key={a} cx={20 + Math.cos(r) * 5} cy={13 + Math.sin(r) * 5} r={4.2} fill={colors.amber} />;
          })}
          <Circle cx={20} cy={13} r={3.2} fill={colors.amberDeep} />
        </G>
      ) : null}
    </G>
  );
}

const DOW = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];

export function Garden({ days, onPressDay }) {
  const rows = [days.slice(0, 7), days.slice(7, 14)];
  return (
    <View style={{ gap: 6 }}>
      {rows.map((row, ri) => (
        <View key={ri} style={styles.gardenRow}>
          {row.map((d) => (
            <Pressable
              key={d.date}
              onPress={() => onPressDay && onPressDay(d.date)}
              accessibilityLabel={`${d.date}: ${['nessuna voce', 'qualche voce', 'quasi completa', 'giornata completa'][d.stage]}`}
              style={[styles.plot, d.isToday && styles.plotToday]}
            >
              <Svg width="100%" height={56} viewBox="0 0 40 56">
                <Plant stage={d.stage} />
              </Svg>
              <Text style={[styles.plotLabel, d.isToday && { color: colors.ink, fontFamily: fonts.bold }]}>
                {d.isToday ? 'oggi' : `${DOW[dateFromISO(d.date).getDay()]} ${dateFromISO(d.date).getDate()}`}
              </Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.row,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
    gap: 10,
  },
  bNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bNumText: { fontFamily: fonts.bold, fontSize: 14, color: colors.inkSoft },
  bDot: { width: 10, height: 10, borderRadius: 5 },
  moodRow: { flexDirection: 'row', justifyContent: 'space-between' },
  moodBtn: { alignItems: 'center', flex: 1 },
  gardenRow: { flexDirection: 'row', gap: 4 },
  plot: { flex: 1, alignItems: 'center', borderRadius: 12, paddingTop: 2, paddingBottom: 4 },
  plotToday: { backgroundColor: colors.amberSoft },
  plotLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.inkSoft, marginTop: -2 },
});

// Fila di piante per il tutorial: dai semi ai fiori
export function MiniGarden({ stages = [0, 1, 2, 3, 3, 2, 3], size = 40 }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 2 }}>
      {stages.map((st, i) => (
        <Svg key={i} width={size} height={size * 1.4} viewBox="0 0 40 56">
          <Plant stage={st} />
        </Svg>
      ))}
    </View>
  );
}
