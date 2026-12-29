import React from 'react';
import { View, Text, Pressable, StyleSheet, TextInput, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type, fonts, radius, space, MAX_WIDTH } from '../theme';
import { haptic } from '../lib/platform';

export function T({ v = 'body', style, children, ...rest }) {
  return <Text style={[type[v], style]} {...rest}>{children}</Text>;
}

export function Icon({ name, size = 20, color = colors.ink, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

// Schermata a colonna singola, larghezza massima su web/tablet
export function Screen({ children, scroll = true, contentStyle, refreshControl }) {
  const insets = useSafeAreaInsets();
  const inner = (
    <View style={[styles.column, { paddingTop: insets.top + space.l }, contentStyle]}>{children}</View>
  );
  if (!scroll) return <View style={styles.screen}>{inner}</View>;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {inner}
    </ScrollView>
  );
}

export function Button({ label, onPress, icon, kind = 'primary', disabled, style, small }) {
  const k = BTN[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress && onPress();
      }}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: k.bg, borderColor: k.border },
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 16 : 19} color={k.fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 14 }, { color: k.fg }]}>{label}</Text>
    </Pressable>
  );
}

const BTN = {
  primary: { bg: colors.flora, fg: colors.white, border: colors.flora },
  dark: { bg: colors.ink, fg: colors.white, border: colors.ink },
  soft: { bg: colors.floraSoft, fg: colors.floraDeep, border: colors.floraSoft },
  ghost: { bg: 'transparent', fg: colors.ink, border: colors.line },
  danger: { bg: 'transparent', fg: colors.beet, border: colors.beetSoft },
  amber: { bg: colors.amber, fg: colors.ink, border: colors.amber },
};

export function IconButton({ name, onPress, label, color = colors.ink, bg = colors.surface, size = 40 }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptic.tap();
        onPress && onPress();
      }}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name={name} size={size * 0.5} color={color} />
    </Pressable>
  );
}

export function Chip({ label, emoji, selected, onPress, tone = 'flora', style }) {
  const on = tone === 'amber' ? colors.amber : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        haptic.tap();
        onPress && onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: on, borderColor: on },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {emoji ? <Text style={styles.chipEmoji}>{emoji}</Text> : null}
      <Text style={[styles.chipText, selected && { color: tone === 'amber' ? colors.ink : colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, color = colors.inkSoft, bg = colors.sunken, icon }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={13} color={color} style={{ marginRight: 4 }} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

// Controllo a segmenti (una scelta tra poche opzioni)
export function Segmented({ options, value, onChange, tone = colors.ink }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              haptic.tap();
              onChange(o.value);
            }}
            style={[styles.segmentBtn, on && { backgroundColor: tone }]}
          >
            {o.icon ? <Icon name={o.icon} size={16} color={on ? colors.white : colors.inkSoft} /> : null}
            <Text style={[styles.segmentText, on && { color: colors.white }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, hint, value, onChange, tone = colors.flora }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: !!value }}
      onPress={() => {
        haptic.tap();
        onChange(!value);
      }}
      style={styles.toggleRow}
    >
      <View style={{ flex: 1 }}>
        <T v="bodyStrong">{label}</T>
        {hint ? <T v="small">{hint}</T> : null}
      </View>
      <View style={[styles.switch, value && { backgroundColor: tone }]}>
        <View style={[styles.knob, value && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  );
}

export function Field({ value, onChangeText, placeholder, multiline, style, ...rest }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.inkFaint}
      multiline={multiline}
      style={[styles.input, multiline && { minHeight: 84, textAlignVertical: 'top' }, style]}
      {...rest}
    />
  );
}

// Intestazione di sezione: titolo + eventuale azione a destra
export function SectionHead({ title, action, onAction, style }) {
  return (
    <View style={[styles.sectionHead, style]}>
      <T v="h2" style={{ flex: 1 }}>{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.link}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Block({ children, style, tone }) {
  return <View style={[styles.block, tone && { backgroundColor: tone }, style]}>{children}</View>;
}

export function ProgressBar({ value, color = colors.amber, track = colors.sunken, height = 10 }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${v * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Label({ children, style }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl },
  btn: {
    minHeight: 52,
    borderRadius: radius.row,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  btnSmall: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.control },
  btnText: { fontFamily: fonts.bold, fontSize: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    marginRight: 8,
    marginBottom: 8,
  },
  chipEmoji: { fontSize: 15, marginRight: 6 },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  pillText: { fontFamily: fonts.bold, fontSize: 12 },
  segment: { flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: radius.control, padding: 4, gap: 4 },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 4,
  },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.inkSoft },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  switch: { width: 46, height: 28, borderRadius: 14, backgroundColor: colors.line, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: fonts.body,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.xxl, marginBottom: space.m },
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.floraDeep },
  block: { backgroundColor: colors.surface, borderRadius: radius.block, padding: space.l },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.inkSoft, marginBottom: 8 },
});
