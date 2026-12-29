import React from 'react';
import { Modal, View, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, MAX_WIDTH } from '../theme';
import { T, IconButton } from './ui';

// Foglio che sale dal basso. Su web resta una colonna centrata.
export function Sheet({ visible, onClose, title, subtitle, children, footer, full }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Chiudi" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.wrap, full && { height: '94%' }]}
          pointerEvents="box-none"
        >
          <View style={[styles.sheet, full && { flex: 1 }]}>
            <View style={styles.grabber} />
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <T v="title">{title}</T>
                {subtitle ? <T v="small" style={{ marginTop: 2 }}>{subtitle}</T> : null}
              </View>
              <IconButton name="close" label="Chiudi" onPress={onClose} bg={colors.sunken} size={36} />
            </View>
            <ScrollView
              style={full ? { flex: 1 } : { maxHeight: 620 }}
              contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: footer ? space.l : insets.bottom + space.xl }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer ? (
              <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.l) }]}>{footer}</View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  wrap: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', maxHeight: '94%' },
  sheet: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden',
  },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, alignSelf: 'center', marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.xl, paddingTop: space.m, paddingBottom: space.l, gap: 12 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.m, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.paper },
});
