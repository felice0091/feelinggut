import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { colors, type, bristolColors } from '../theme';
import { Card, SectionTitle, BarRow } from '../components/ui';
import { exportEntries } from '../export';
import {
  bristolDistribution,
  suspectFoods,
  stressComparison,
  weeklyFrequency,
  verdict,
} from '../stats';

export default function StatsScreen({ entries }) {
  const [exporting, setExporting] = useState(false);
  const withData = entries.length > 0;

  const doExport = async (format) => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportEntries(entries, format);
    } catch (err) {
      Alert.alert('Esportazione non riuscita', err.message || 'Riprova.');
    } finally {
      setExporting(false);
    }
  };

  if (!withData) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>📊</Text>
        <Text style={type.h2}>Ancora nessun dato</Text>
        <Text style={[type.small, { textAlign: 'center', marginTop: 6 }]}>
          Le statistiche compaiono man mano che riempi il diario.
        </Text>
      </View>
    );
  }

  const dist = bristolDistribution(entries);
  const maxDist = Math.max(1, ...Object.values(dist));
  const foods = suspectFoods(entries);
  const cmp = stressComparison(entries);
  const weeks = weeklyFrequency(entries);
  const maxWeek = Math.max(1, ...weeks.map((w) => w.total));
  const v = verdict(entries);

  const verdictColor =
    v.code === 'cibo' ? colors.warn
    : v.code === 'stress' ? colors.mood
    : v.code === 'entrambi' ? colors.danger
    : colors.primary;

  const pct = (x) => (x === null ? '—' : `${Math.round(x * 100)}%`);
  const num = (x) => (x === null ? '—' : x.toFixed(1));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={type.title}>Statistiche</Text>
      <Text style={[type.small, { marginBottom: 16 }]}>
        Correlazioni, non diagnosi: usale come mappa da mostrare anche al medico.
      </Text>

      <Card style={{ borderLeftWidth: 5, borderLeftColor: verdictColor }}>
        <SectionTitle>Cosa dicono i tuoi dati</SectionTitle>
        <Text style={type.body}>{v.text}</Text>
      </Card>

      <Card>
        <SectionTitle>Consistenza — dove si concentra</SectionTitle>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <BarRow
            key={n}
            label={`Tipo ${n}${n === 4 ? ' ✓' : n >= 6 ? ' ⚠︎' : ''}`}
            value={dist[n]}
            max={maxDist}
            color={bristolColors[n]}
            right={`${dist[n]}×`}
          />
        ))}
        <Text style={[type.small, { marginTop: 6 }]}>
          Tipo 3–4 è la zona sana. Se le barre si concentrano su 6–7, guarda i sospetti qui sotto.
        </Text>
      </Card>

      <Card>
        <SectionTitle>Cibi sospetti</SectionTitle>
        {foods.length === 0 ? (
          <Text style={type.small}>
            Servono almeno 2 giornate con lo stesso cibo per calcolare una correlazione.
          </Text>
        ) : (
          <>
            <Text style={[type.small, { marginBottom: 10 }]}>
              % di volte in cui, dopo quel cibo (stesso giorno o il giorno dopo), le feci erano molli o liquide.
            </Text>
            {foods.slice(0, 10).map((f) => (
              <BarRow
                key={f.food}
                label={f.food}
                value={f.score}
                max={1}
                color={f.score >= 0.6 ? colors.danger : f.score >= 0.3 ? colors.warn : colors.primary}
                right={`${Math.round(f.score * 100)}% (${f.badAfter}/${f.total})`}
              />
            ))}
          </>
        )}
      </Card>

      <Card>
        <SectionTitle>Stress e lavoro</SectionTitle>
        <View style={styles.cmpRow}>
          <View style={styles.cmpCol}>
            <Text style={[type.small, { marginBottom: 4 }]}>Giorni con feci molli/liquide</Text>
            <Text style={styles.cmpBig}>{num(cmp.badDays.avgStress)}</Text>
            <Text style={type.small}>stress medio (su 5)</Text>
            <Text style={[type.small, { marginTop: 6 }]}>
              Umore {num(cmp.badDays.avgMood)} · lavoro ⚠ {pct(cmp.badDays.workPct)}
            </Text>
          </View>
          <View style={styles.cmpDivider} />
          <View style={styles.cmpCol}>
            <Text style={[type.small, { marginBottom: 4 }]}>Giorni normali</Text>
            <Text style={[styles.cmpBig, { color: colors.primary }]}>
              {num(cmp.normalDays.avgStress)}
            </Text>
            <Text style={type.small}>stress medio (su 5)</Text>
            <Text style={[type.small, { marginTop: 6 }]}>
              Umore {num(cmp.normalDays.avgMood)} · lavoro ⚠ {pct(cmp.normalDays.workPct)}
            </Text>
          </View>
        </View>
        <Text style={[type.small, { marginTop: 10 }]}>
          Se lo stress medio nei giorni critici è chiaramente più alto, l’intestino potrebbe rispondere alla testa più che al piatto.
        </Text>
      </Card>

      <Card>
        <SectionTitle>Frequenza settimanale</SectionTitle>
        {weeks.length === 0 ? (
          <Text style={type.small}>Registra qualche evacuazione per vedere la frequenza.</Text>
        ) : (
          weeks.map((w) => (
            <BarRow
              key={w.week}
              label={`Sett. ${w.week.split('-')[1]}`}
              value={w.total}
              max={maxWeek}
              color={w.bad > 0 ? colors.warn : colors.primary}
              right={`${w.total}× (${w.bad}⚠)`}
            />
          ))
        )}
      </Card>

      <Card>
        <SectionTitle>Esporta i dati</SectionTitle>
        <Text style={[type.small, { marginBottom: 12 }]}>
          I dati vivono solo su questo telefono: esportali ogni tanto come backup, per analizzarli in Excel o per portarli al medico.
        </Text>
        <View style={styles.exportRow}>
          <Pressable
            style={[styles.exportBtn, exporting && { opacity: 0.5 }]}
            onPress={() => doExport('csv')}
          >
            <Text style={styles.exportIcon}>📊</Text>
            <Text style={styles.exportLabel}>CSV</Text>
            <Text style={styles.exportHint}>per Excel</Text>
          </Pressable>
          <Pressable
            style={[styles.exportBtn, exporting && { opacity: 0.5 }]}
            onPress={() => doExport('json')}
          >
            <Text style={styles.exportIcon}>💾</Text>
            <Text style={styles.exportLabel}>JSON</Text>
            <Text style={styles.exportHint}>backup</Text>
          </Pressable>
          <Pressable
            style={[styles.exportBtn, exporting && { opacity: 0.5 }]}
            onPress={() => doExport('report')}
          >
            <Text style={styles.exportIcon}>📄</Text>
            <Text style={styles.exportLabel}>Report</Text>
            <Text style={styles.exportHint}>per il medico</Text>
          </Pressable>
        </View>
      </Card>

      <Text style={[type.small, { textAlign: 'center', marginTop: 4 }]}>
        Questa app non sostituisce un medico. Se i sintomi persistono, porta questi dati a un gastroenterologo.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  cmpRow: { flexDirection: 'row' },
  cmpCol: { flex: 1 },
  cmpDivider: { width: 1, backgroundColor: colors.line, marginHorizontal: 12 },
  cmpBig: { fontSize: 30, fontWeight: '800', color: colors.danger },
  exportRow: { flexDirection: 'row', gap: 10 },
  exportBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  exportIcon: { fontSize: 20 },
  exportLabel: { fontSize: 14, fontWeight: '700', color: colors.primary, marginTop: 3 },
  exportHint: { fontSize: 11, color: colors.inkSoft, marginTop: 1 },
});
