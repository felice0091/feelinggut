import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Solo i pesi usati, importati uno per uno (l'indice del pacchetto li includerebbe tutti)
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';

import { StoreProvider, useStore } from './src/store';
import { colors } from './src/theme';
import { TabBar, Toast, Celebration, ConfirmHost } from './src/components/chrome';
import TodayScreen from './src/screens/TodayScreen';
import DiaryScreen from './src/screens/DiaryScreen';
import InsightsScreen from './src/screens/InsightsScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import { AddChooser, EntrySheet } from './src/forms/EntrySheet';
import { ExperimentSheet } from './src/screens/ExperimentSheet';
import { SettingsSheet } from './src/screens/SettingsSheet';
import { Tutorial } from './src/screens/Tutorial';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { ready, toast, celebration, actions, settings, entries } = useStore();
  const [tab, setTab] = useState('today');
  const [chooser, setChooser] = useState(false);
  const [request, setRequest] = useState(null); // { kind, entry?, date? }
  const [sheet, setSheet] = useState(null); // 'settings' | 'experiment'
  const [diaryDate, setDiaryDate] = useState(null);
  const [tutorial, setTutorial] = useState(null); // null | 'first' | 'again'
  const [chooserDate, setChooserDate] = useState(null); // giorno scelto dal Diario

  useEffect(() => {
    if (ready && !settings.onboarded && entries.length === 0) setTutorial('first');
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback((kind, date) => {
    if (typeof kind === 'string') setRequest({ kind, date });
    else setChooser(true);
  }, []);
  const edit = useCallback((entry) => setRequest({ kind: entry.kind, entry }), []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;

  return (
    <View style={styles.app}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        {tab === 'today' ? (
          <TodayScreen
            onAdd={add}
            onEdit={edit}
            onOpenSettings={() => setSheet('settings')}
            onOpenExperiment={() => setSheet('experiment')}
            onGoTab={setTab}
            onOpenDay={(d) => { setDiaryDate(d); setTab('diary'); }}
          />
        ) : null}
        {tab === 'diary' ? (
          <DiaryScreen onEdit={edit} onAddFor={(d) => { setChooserDate(d); setChooser(true); }} selectedDate={diaryDate} onSelectDate={setDiaryDate} />
        ) : null}
        {tab === 'insights' ? <InsightsScreen onOpenExperiment={() => setSheet('experiment')} /> : null}
        {tab === 'progress' ? (
          <ProgressScreen onOpenSettings={() => setSheet('settings')} onOpenExperiment={() => setSheet('experiment')} />
        ) : null}
      </View>
      <TabBar tab={tab} onTab={(t) => { setTab(t); if (t !== 'diary') setDiaryDate(null); }} onAdd={() => { setChooserDate(null); setChooser(true); }} />

      <AddChooser
        visible={chooser}
        onClose={() => { setChooser(false); setChooserDate(null); }}
        onPick={(kind) => { setChooser(false); setRequest({ kind, date: chooserDate }); setChooserDate(null); }}
      />
      <EntrySheet request={request} onClose={() => setRequest(null)} />
      <SettingsSheet visible={sheet === 'settings'} onClose={() => setSheet(null)} onOpenTutorial={() => { setSheet(null); setTutorial('again'); }} />
      <ExperimentSheet visible={sheet === 'experiment'} onClose={() => setSheet(null)} />
      <Tutorial visible={!!tutorial} firstRun={tutorial === 'first'} onClose={() => setTutorial(null)} />
      <Toast toast={toast} onDone={actions.dismissToast} />
      <Celebration data={celebration} onClose={actions.dismissCelebration} />
      <ConfirmHost />
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    ...Ionicons.font,
  });

  const onLayout = useCallback(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <View style={{ flex: 1 }} onLayout={onLayout}>
          <Shell />
        </View>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.paper },
});
