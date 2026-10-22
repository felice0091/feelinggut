import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, SafeAreaView, Platform, StatusBar } from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { colors } from './src/theme';
import { loadEntries } from './src/storage';
import NewEntryScreen from './src/screens/NewEntryScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import StatsScreen from './src/screens/StatsScreen';

const TABS = [
  { key: 'new', label: 'Nuova voce', icon: '✏️' },
  { key: 'history', label: 'Diario', icon: '📖' },
  { key: 'stats', label: 'Statistiche', icon: '📊' },
];

export default function App() {
  const [tab, setTab] = useState('new');
  const [entries, setEntries] = useState([]);
  const [editing, setEditing] = useState(null);

  const refresh = useCallback(async () => {
    const data = await loadEntries();
    setEntries(data);
  }, []);

  const startEdit = (entry) => {
    setEditing(entry);
    setTab('new');
  };

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Cibi già usati in passato, per i suggerimenti
  const knownFoods = Array.from(
    new Set(entries.flatMap((e) => e.foods || []))
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ExpoStatusBar style="dark" />
      <View style={{ flex: 1 }}>
        {tab === 'new' && (
          <NewEntryScreen
            onSaved={refresh}
            knownFoods={knownFoods}
            editingEntry={editing}
            onCancelEdit={() => setEditing(null)}
          />
        )}
        {tab === 'history' && (
          <HistoryScreen entries={entries} onChanged={refresh} onEdit={startEdit} />
        )}
        {tab === 'stats' && <StatsScreen entries={entries} />}
      </View>
      <View style={styles.tabbar}>
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            style={styles.tab}
            onPress={() => {
              setTab(t.key);
              refresh();
            }}
          >
            <Text style={[styles.tabIcon, tab !== t.key && { opacity: 0.45 }]}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  tabbar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingBottom: 6,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  tabLabelOn: { color: colors.primary, fontWeight: '700' },
});
