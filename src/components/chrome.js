import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Easing, AccessibilityInfo, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, space, MAX_WIDTH } from '../theme';
import { Icon, T, Button } from './ui';
import { haptic, registerConfirm } from '../lib/platform';

const TABS = [
  { key: 'today', label: 'Oggi', icon: 'sunny-outline', iconOn: 'sunny' },
  { key: 'diary', label: 'Diario', icon: 'calendar-outline', iconOn: 'calendar' },
  { key: 'add' },
  { key: 'insights', label: 'Analisi', icon: 'analytics-outline', iconOn: 'analytics' },
  { key: 'progress', label: 'Traguardi', icon: 'trophy-outline', iconOn: 'trophy' },
];

export function TabBar({ tab, onTab, onAdd }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.barInner}>
        {TABS.map((t) => {
          if (t.key === 'add') {
            return (
              <View key="add" style={styles.tab}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aggiungi una voce"
                  onPress={() => {
                    haptic.tap();
                    onAdd();
                  }}
                  style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}
                >
                  <Icon name="add" size={32} color={colors.white} />
                </Pressable>
              </View>
            );
          }
          const on = tab === t.key;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptic.tap();
                onTab(t.key);
              }}
              style={styles.tab}
            >
              <Icon name={on ? t.iconOn : t.icon} size={23} color={on ? colors.ink : colors.inkFaint} />
              <Text style={[styles.tabLabel, on && styles.tabLabelOn]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Toast({ toast, onDone }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return undefined;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true, easing: Easing.out(Easing.cubic) }).start();
    const id = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => onDone());
    }, 2200);
    return () => clearTimeout(id);
  }, [toast, anim, onDone]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}
    >
      <Icon name="checkmark-circle" size={20} color={colors.flora} />
      <Text style={styles.toastText}>{toast.text}</Text>
      {toast.xp ? <Text style={styles.toastXp}>+{toast.xp} XP</Text> : null}
    </Animated.View>
  );
}

// L'unico momento "orchestrato" dell'app: livello nuovo o traguardo
export function Celebration({ data, onClose }) {
  const burst = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!data) return;
    haptic.success();
    burst.setValue(0);
    pop.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) {
        burst.setValue(1);
        pop.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      ]).start();
    }).catch(() => {
      burst.setValue(1);
      pop.setValue(1);
    });
  }, [data, burst, pop]);
  if (!data) return null;
  const isLevel = data.type === 'level';
  const badge = data.badges && data.badges[0];
  const dots = Array.from({ length: 14 }, (_, i) => i);
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={styles.celebRoot}>
        <View style={styles.celebCard}>
          <View style={styles.celebStage}>
            {dots.map((i) => {
              const a = (i / dots.length) * Math.PI * 2;
              const dist = 70 + (i % 3) * 14;
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.spark,
                    {
                      backgroundColor: [colors.amber, colors.flora, colors.plum][i % 3],
                      opacity: burst.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                      transform: [
                        { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * dist] }) },
                        { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * dist] }) },
                      ],
                    },
                  ]}
                />
              );
            })}
            <Animated.View style={[styles.medal, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
              {isLevel ? (
                <Text style={styles.medalNum}>{data.level}</Text>
              ) : (
                <Icon name={badge ? badge.icon : 'trophy'} size={44} color={colors.ink} />
              )}
            </Animated.View>
          </View>
          <T v="title" style={{ textAlign: 'center' }}>
            {isLevel ? `Livello ${data.level}` : badge ? badge.title : 'Nuovo traguardo'}
          </T>
          <T v="body" style={{ textAlign: 'center', color: colors.inkSoft, marginTop: 6 }}>
            {isLevel
              ? 'La costanza è ciò che rende affidabili le analisi. Continua così.'
              : badge ? badge.desc : ''}
          </T>
          {isLevel && data.badges && data.badges.length ? (
            <T v="small" style={{ textAlign: 'center', marginTop: 8 }}>
              Sbloccato anche: {data.badges.map((b) => b.title).join(', ')}
            </T>
          ) : null}
          {!isLevel && data.badges && data.badges.length > 1 ? (
            <T v="small" style={{ textAlign: 'center', marginTop: 8 }}>
              E anche: {data.badges.slice(1).map((b) => b.title).join(', ')}
            </T>
          ) : null}
          <Button label="Continua" onPress={onClose} kind="dark" style={{ marginTop: space.xl, alignSelf: 'stretch' }} />
        </View>
      </View>
    </Modal>
  );
}

// Finestra di conferma usata su web
export function ConfirmHost() {
  const [req, setReq] = useState(null);
  useEffect(() => {
    registerConfirm((opts) => new Promise((resolve) => setReq({ ...opts, resolve })));
    return () => registerConfirm(null);
  }, []);
  if (!req) return null;
  const done = (v) => {
    req.resolve(v);
    setReq(null);
  };
  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => done(false)}>
      <View style={styles.celebRoot}>
        <View style={[styles.celebCard, { alignItems: 'stretch' }]}>
          <T v="h2">{req.title}</T>
          <T v="body" style={{ color: colors.inkSoft, marginTop: 8 }}>{req.message}</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.xl }}>
            <Button label="Annulla" kind="ghost" onPress={() => done(false)} style={{ flex: 1 }} />
            <Button label={req.okLabel} kind={req.destructive ? 'dark' : 'primary'} onPress={() => done(true)}
              style={[{ flex: 1 }, req.destructive && { backgroundColor: colors.beet, borderColor: colors.beet }]} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  barInner: { flexDirection: 'row', width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  tabLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  tabLabelOn: { color: colors.ink, fontFamily: fonts.bold },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.flora,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 4,
    borderColor: colors.paper,
    ...shadow,
  },
  toast: {
    position: 'absolute',
    bottom: 110,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.pill,
    ...shadow,
  },
  toastText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  toastXp: { fontFamily: fonts.bold, fontSize: 14, color: colors.amber },
  celebRoot: { flex: 1, backgroundColor: colors.backdrop, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  celebCard: { width: '100%', maxWidth: 380, backgroundColor: colors.paper, borderRadius: radius.sheet, padding: space.xxl, alignItems: 'center' },
  celebStage: { width: 200, height: 170, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
  medal: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 6,
    borderColor: colors.amberSoft,
  },
  medalNum: { fontFamily: fonts.displayHeavy, fontSize: 48, color: colors.ink, marginTop: -2 },
});
