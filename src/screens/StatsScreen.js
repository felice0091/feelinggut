import React, { useState, useMemo } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { colors, type, bristolColors } from '../theme';
import { Card, SectionTitle, BarRow } from '../components/ui';
import { exportEntries, importEntriesFromFile } from '../export';
import { APP_NAME, APP_VERSION } from '../appInfo';
import {
  bristolDistribution,
  suspectFoods,
  stressAnalysis,
  weeklyFrequency,
  coverage,
  verdict,
  selfTestSuggestion,
  GRADE_ORDER,
} from '../stats';

const GRADE_STYLE = {
  forte: { label: 'Evidenza forte', color: colors.danger },
  moderata: { label: 'Evidenza moderata', color: colors.warn },
  debole: { label: 'Segnale debole', color: colors.inkSoft },
  nessuna: { label: 'Nessun legame', color: colors.primary },
  insufficiente: { label: 'Pochi dati', color: colors.line },
};

const VERDICT_COLOR = {
  cibo: colors.warn,
  stress: colors.mood,
  entrambi: colors.danger,
  debole: colors.inkSoft,
  nessuno: colors.primary,
  'pochi-dati': colors.primary,
};

export default function StatsScreen({ entries, onChanged }) {
  const [exporting, setExporting] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const doImport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const r = await importEntriesFromFile();
      if (!r) return;
      Alert.alert(
        'Importazione completata ✓',
        `${r.inFile} voci nel file, ${r.added} nuove aggiunte. Ora il diario ha ${r.total} voci. Nessuna voce esistente è stata toccata.`
      );
      onChanged && onChanged();
    } catch (err) {
      Alert.alert('Importazione non riuscita', err.message || 'Riprova.');
    } finally {
      setExporting(false);
    }
  };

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

  // Tutta l'analisi viene ricalcolata solo quando cambiano le voci
  const analysis = useMemo(() => {
    if (!entries.length) return null;
    return {
      cov: coverage(entries),
      dist: bristolDistribution(entries),
      foods: suspectFoods(entries),
      sa: stressAnalysis(entries),
      weeks: weeklyFrequency(entries),
      v: verdict(entries),
    };
  }, [entries]);

  if (!analysis) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>📊</Text>
        <Text style={type.h2}>Ancora nessun dato</Text>
        <Text style={[type.small, { textAlign: 'center', marginTop: 6, marginBottom: 16 }]}>
          Le statistiche compaiono man mano che riempi il diario.{'\n'}Hai un backup di una versione precedente? Importalo qui.
        </Text>
        <Pressable style={[styles.importBtn, { paddingHorizontal: 20 }]} onPress={doImport}>
          <Text style={styles.importText}>⤵️ Importa un backup JSON</Text>
        </Pressable>
      </View>
    );
  }

  const { cov, dist, foods, sa, weeks, v } = analysis;
  const maxDist = Math.max(1, ...Object.values(dist));
  const maxWeek = Math.max(1, ...weeks.map((w) => w.total));
  const test = selfTestSuggestion(v.top && GRADE_ORDER[v.top.grade] >= 3 ? v.top : null);

  const visibleFoods = showAll
    ? foods
    : foods.filter((f) => GRADE_ORDER[f.grade] >= 2).slice(0, 8);

  const num = (x, d = 1) => (x === null || x === undefined ? '—' : x.toFixed(d));
  const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);
  const rho = (r, n) => (r === null ? 'n/d' : `${r >= 0 ? '+' : ''}${r.toFixed(2)} (n=${n})`);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={type.title}>Statistiche</Text>
      <Text style={[type.small, { marginBottom: 14 }]}>
        Correlazioni calcolate sui tuoi dati, non diagnosi. Più il diario è completo, più sono affidabili.
      </Text>

      {/* Copertura */}
      <View style={styles.covRow}>
        <CovBox n={cov.days} label="giorni" />
        <CovBox n={cov.events} label="evacuazioni" />
        <CovBox n={cov.badEvents} label="molli/liquide" color={colors.danger} />
        <CovBox n={cov.moodDays} label="giorni umore" />
      </View>

      {/* Verdetto */}
      <Card style={{ borderLeftWidth: 5, borderLeftColor: VERDICT_COLOR[v.code] || colors.primary }}>
        <SectionTitle>{v.title}</SectionTitle>
        <Text style={type.body}>{v.text}</Text>
      </Card>

      {/* Test di conferma */}
      {test && (
        <Card style={{ backgroundColor: colors.primarySoft, borderColor: colors.primary }}>
          <SectionTitle>🧪 {test.title}</SectionTitle>
          <Text style={type.body}>{test.text}</Text>
        </Card>
      )}

      {/* Cibi sospetti */}
      <Card>
        <SectionTitle>Cibi e categorie: chi è sospetto</SectionTitle>
        <Text style={[type.small, { marginBottom: 12 }]}>
          Per ogni cibo: quante volte le feci sono state molli/liquide entro 24 h dal pasto, confrontato con le volte in cui non lo avevi mangiato. "Rischio ×2" = il doppio delle volte.
        </Text>
        {visibleFoods.length === 0 ? (
          <Text style={type.small}>
            Servono almeno 3 pasti con lo stesso cibo (e giornate senza) per calcolare qualcosa.
          </Text>
        ) : (
          visibleFoods.map((f) => <FoodRow key={f.item} f={f} />)
        )}
        {foods.length > visibleFoods.length || showAll ? (
          <Pressable onPress={() => setShowAll((s) => !s)} style={{ marginTop: 6 }}>
            <Text style={[type.small, { textDecorationLine: 'underline', textAlign: 'center' }]}>
              {showAll ? 'Mostra solo i sospetti' : `Mostra tutti i cibi (${foods.length})`}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      {/* Stress */}
      <Card>
        <SectionTitle>Stress, umore e lavoro</SectionTitle>
        <View style={styles.cmpRow}>
          <View style={styles.cmpCol}>
            <Text style={[type.small, { marginBottom: 4 }]}>Giornate critiche ({sa.badDays.days})</Text>
            <Text style={styles.cmpBig}>{num(sa.badDays.avgStress)}</Text>
            <Text style={type.small}>stress medio su 5</Text>
            <Text style={[type.small, { marginTop: 6 }]}>
              Umore {num(sa.badDays.avgMood)} · lavoro ⚠ {pct(sa.badDays.workPct)}
            </Text>
          </View>
          <View style={styles.cmpDivider} />
          <View style={styles.cmpCol}>
            <Text style={[type.small, { marginBottom: 4 }]}>Giornate normali ({sa.normalDays.days})</Text>
            <Text style={[styles.cmpBig, { color: colors.primary }]}>{num(sa.normalDays.avgStress)}</Text>
            <Text style={type.small}>stress medio su 5</Text>
            <Text style={[type.small, { marginTop: 6 }]}>
              Umore {num(sa.normalDays.avgMood)} · lavoro ⚠ {pct(sa.normalDays.workPct)}
            </Text>
          </View>
        </View>

        <View style={styles.statGrid}>
          <StatLine label="Stress alto → giornata critica" value={`rischio ×${num(sa.stressRR.rr)}`} hint={sa.stressRR.p < 0.05 ? 'significativo' : sa.stressRR.a + sa.stressRR.c < 3 ? 'pochi dati' : 'non significativo'} />
          <StatLine label="Problemi a lavoro → giornata critica" value={`rischio ×${num(sa.workRR.rr)}`} hint={sa.workRR.p < 0.05 ? 'significativo' : sa.workRR.a + sa.workRR.c < 3 ? 'pochi dati' : 'non significativo'} />
          <StatLine label="Stress oggi ↔ intestino oggi" value={rho(sa.rhoSameDay, sa.n)} />
          <StatLine label="Stress ieri → intestino oggi" value={rho(sa.rhoLag1, sa.nLag1)} />
          <StatLine label="Intestino ieri → stress oggi" value={rho(sa.rhoReverse, sa.nReverse)} />
          <StatLine label="Umore ↔ intestino" value={rho(sa.rhoMood, sa.n)} />
        </View>
        <Text style={[type.small, { marginTop: 10 }]}>
          Le ultime righe sono correlazioni (da −1 a +1): sopra +0,3 il legame è chiaro. Se "intestino ieri → stress oggi" è più alta di "stress ieri → intestino oggi", è probabile che sia la pancia a stressarti, non il contrario.
        </Text>
      </Card>

      {/* Consistenza */}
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
      </Card>

      {/* Frequenza */}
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

      {/* Export */}
      <Card>
        <SectionTitle>Esporta i dati</SectionTitle>
        <Text style={[type.small, { marginBottom: 12 }]}>
          I dati vivono solo su questo telefono: esportali ogni tanto come backup, per analizzarli in Excel o per portarli al medico.
        </Text>
        <View style={styles.exportRow}>
          <ExportBtn icon="📊" label="CSV" hint="per Excel" onPress={() => doExport('csv')} dim={exporting} />
          <ExportBtn icon="💾" label="JSON" hint="backup" onPress={() => doExport('json')} dim={exporting} />
          <ExportBtn icon="📄" label="Report" hint="per il medico" onPress={() => doExport('report')} dim={exporting} />
        </View>
        <Pressable
          style={[styles.importBtn, exporting && { opacity: 0.5 }]}
          onPress={() =>
            Alert.alert(
              'Importare un backup?',
              'Scegli un file JSON esportato da questa app (anche da un altro telefono o da una versione precedente). Le voci verranno aggiunte a quelle esistenti, senza cancellare nulla.',
              [
                { text: 'Annulla', style: 'cancel' },
                { text: 'Scegli file', onPress: doImport },
              ]
            )
          }
        >
          <Text style={styles.importText}>⤵️ Importa un backup JSON</Text>
        </Pressable>
      </Card>

      <Text style={[type.small, { textAlign: 'center', marginTop: 4 }]}>
        Questa app non sostituisce un medico. Se i sintomi persistono, porta questi dati a un gastroenterologo.
      </Text>
      <Text style={[type.small, { textAlign: 'center', marginTop: 12, opacity: 0.6 }]}>
        {APP_NAME} v{APP_VERSION}
      </Text>
    </ScrollView>
  );
}

function CovBox({ n, label, color }) {
  return (
    <View style={styles.covBox}>
      <Text style={[styles.covNum, color ? { color } : null]}>{n}</Text>
      <Text style={styles.covLabel}>{label}</Text>
    </View>
  );
}

function FoodRow({ f }) {
  const g = GRADE_STYLE[f.grade];
  return (
    <View style={styles.foodRow}>
      <View style={styles.foodTop}>
        <Text style={[type.body, { fontWeight: '700', flex: 1 }]} numberOfLines={2}>
          {f.isCategory ? '📂 ' : ''}{f.label}
        </Text>
        <View style={[styles.badge, { backgroundColor: g.color }]}>
          <Text style={styles.badgeText}>{g.label}</Text>
        </View>
      </View>
      <Text style={type.small}>
        {f.grade === 'insufficiente'
          ? `${f.a} su ${f.exposed} volte molli/liquide — servono più pasti e più giornate senza.`
          : `Rischio ×${f.rr.toFixed(1)} · con: ${f.a} su ${f.exposed} · senza: ${f.c} su ${f.notExposed}${f.adjustedRR !== undefined ? ` · aggiustato ×${f.adjustedRR.toFixed(1)}` : ''}`}
      </Text>
      {f.bestWindow && GRADE_ORDER[f.grade] >= 2 ? (
        <Text style={type.small}>⏱ Finestra più sospetta: {f.bestWindow.label} ({f.bestWindow.mech})</Text>
      ) : null}
      {f.notes.map((n, i) => (
        <Text key={i} style={[type.small, { marginTop: 3, fontStyle: 'italic' }]}>ℹ️ {n}</Text>
      ))}
    </View>
  );
}

function StatLine({ label, value, hint }) {
  return (
    <View style={styles.statLine}>
      <Text style={[type.small, { flex: 1 }]}>{label}</Text>
      <Text style={[type.small, { fontWeight: '700', color: colors.ink }]}>{value}</Text>
      {hint ? <Text style={[type.small, { marginLeft: 6 }]}>({hint})</Text> : null}
    </View>
  );
}

function ExportBtn({ icon, label, hint, onPress, dim }) {
  return (
    <Pressable style={[styles.exportBtn, dim && { opacity: 0.5 }]} onPress={onPress}>
      <Text style={styles.exportIcon}>{icon}</Text>
      <Text style={styles.exportLabel}>{label}</Text>
      <Text style={styles.exportHint}>{hint}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  covRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  covBox: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 10,
    alignItems: 'center',
  },
  covNum: { fontSize: 20, fontWeight: '800', color: colors.primary },
  covLabel: { fontSize: 10, color: colors.inkSoft, marginTop: 2, textAlign: 'center' },
  foodRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  foodTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  cmpRow: { flexDirection: 'row' },
  cmpCol: { flex: 1 },
  cmpDivider: { width: 1, backgroundColor: colors.line, marginHorizontal: 12 },
  cmpBig: { fontSize: 30, fontWeight: '800', color: colors.danger },
  statGrid: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  statLine: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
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
  importBtn: {
    marginTop: 10,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  importText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  exportIcon: { fontSize: 20 },
  exportLabel: { fontSize: 14, fontWeight: '700', color: colors.primary, marginTop: 3 },
  exportHint: { fontSize: 11, color: colors.inkSoft, marginTop: 1 },
});
