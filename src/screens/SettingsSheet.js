import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Sheet } from '../components/Sheet';
import { T, Field, Toggle, Label, Icon, Block } from '../components/ui';
import { colors, radius, space } from '../theme';
import { useStore } from '../store';
import { todayISO, hm } from '../lib/dates';
import { toCSV, toJSON, toReportHTML } from '../lib/report';
import { shareTextFile, shareReport, pickTextFile, confirm, isWeb, scheduleReminder, cancelReminders } from '../lib/platform';
import { APP_NAME, APP_VERSION } from '../lib/appInfo';

function Row({ icon, title, text, onPress, danger }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.sunken }]} accessibilityRole="button">
      <Icon name={icon} size={20} color={danger ? colors.beet : colors.ink} />
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" style={danger && { color: colors.beet }}>{title}</T>
        {text ? <T v="small">{text}</T> : null}
      </View>
      <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
    </Pressable>
  );
}

export function SettingsSheet({ visible, onClose, onOpenTutorial }) {
  const { settings, entries, analysis, model, weigh, experiments, actions, hasDemo } = useStore();
  const [msg, setMsg] = useState('');
  const real = entries.filter((e) => !e.demo);
  const stamp = todayISO();

  const run = (fn) => async () => {
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(e && e.message ? e.message : 'Operazione non riuscita.');
    }
  };

  const setReminder = async (enabled, hour = settings.reminder.hour, minute = settings.reminder.minute) => {
    if (enabled) {
      const r = await scheduleReminder(hour, minute);
      if (!r.ok) {
        setMsg(r.reason === 'denied' ? 'Le notifiche sono disattivate per l’app: abilitale dalle impostazioni del telefono.' : 'I promemoria funzionano nell’app sul telefono.');
        return;
      }
    } else {
      await cancelReminders();
    }
    actions.updateSettings({ reminder: { enabled, hour, minute } });
  };
  const shiftReminder = (delta) => {
    const total = (settings.reminder.hour * 60 + settings.reminder.minute + delta + 1440) % 1440;
    setReminder(true, Math.floor(total / 60), total % 60);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Impostazioni" full>
      <Label>Come ti chiami?</Label>
      <Field value={settings.name} onChangeText={(name) => actions.updateSettings({ name: name.slice(0, 30) })} placeholder="Facoltativo, serve solo per il saluto" />

      <Block style={{ paddingVertical: 4, paddingHorizontal: 6, marginTop: space.l }}>
        <Row icon="school-outline" title="Come funziona l’app" text="Il tutorial: cosa registrare, come ragionano analisi e modello" onPress={onOpenTutorial} />
      </Block>

      <Label style={{ marginTop: space.xl }}>Promemoria serale</Label>
      <Block style={{ paddingVertical: 4 }}>
        <Toggle
          label="Ricordami il check-in"
          hint={isWeb ? 'Disponibile nell’app sul telefono' : `Ogni giorno alle ${hm(settings.reminder.hour, settings.reminder.minute)}`}
          value={settings.reminder.enabled}
          onChange={(v) => setReminder(v)}
        />
        {settings.reminder.enabled && !isWeb ? (
          <View style={styles.timeRow}>
            <Pressable onPress={() => shiftReminder(-30)} style={styles.timeBtn}><Icon name="chevron-back" size={18} /></Pressable>
            <T v="h2">{hm(settings.reminder.hour, settings.reminder.minute)}</T>
            <Pressable onPress={() => shiftReminder(30)} style={styles.timeBtn}><Icon name="chevron-forward" size={18} /></Pressable>
          </View>
        ) : null}
      </Block>

      <Label style={{ marginTop: space.xl }}>I tuoi dati</Label>
      <Block style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
        <Row icon="document-text-outline" title="Report per il medico" text={isWeb ? 'Si apre la stampa: scegli “Salva come PDF”' : 'PDF con analisi, grafici e cronologia'}
          onPress={run(async () => {
            await shareReport(toReportHTML(entries, analysis, model, settings.name, weigh), `feelinggut-report-${stamp}.pdf`);
            actions.updateSettings((s) => ({ ...s, flags: { ...s.flags, reportExported: true } }));
          })} />
        <Row icon="grid-outline" title="Esporta in CSV" text="Per Excel o Numbers" onPress={run(() => shareTextFile(`feelinggut-${stamp}.csv`, toCSV(real), 'text/csv'))} />
        <Row icon="download-outline" title="Backup completo (JSON)" text="Per spostare il diario su un altro dispositivo" onPress={run(() => shareTextFile(`feelinggut-backup-${stamp}.json`, toJSON(real, experiments), 'application/json'))} />
        <Row icon="cloud-upload-outline" title="Importa un backup" text="Anche dalle versioni precedenti, senza cancellare nulla"
          onPress={run(async () => {
            const text = await pickTextFile();
            if (!text) return;
            const r = actions.importBackup(text);
            setMsg(`Importazione completata: ${r.added} voci nuove su ${r.inFile} nel file. Ora il diario ne ha ${r.total}.`);
          })} />
      </Block>
      {msg ? <T v="small" style={styles.msg}>{msg}</T> : null}

      <Label style={{ marginTop: space.xl }}>Dati di esempio</Label>
      <Block style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
        {hasDemo ? (
          <Row icon="trash-outline" title="Rimuovi i dati di esempio" text="Spariscono anche da soli con la tua prima voce" onPress={actions.clearDemo} />
        ) : real.length === 0 ? (
          <Row icon="flask-outline" title="Carica 6 settimane di esempio" text="Per vedere analisi e modello all’opera. Si rimuovono con un tocco." onPress={actions.loadDemo} />
        ) : (
          <T v="small" style={{ padding: 12 }}>Disponibili solo con il diario vuoto, per non mescolarli ai tuoi dati.</T>
        )}
      </Block>

      <Label style={{ marginTop: space.xl }}>Zona pericolosa</Label>
      <Block style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
        <Row icon="warning-outline" title="Cancella tutti i dati" danger text="Voci, esperimenti e impostazioni, in modo definitivo"
          onPress={async () => {
            const ok = await confirm('Cancellare tutto?', 'Tutte le voci, gli esperimenti e le impostazioni verranno eliminati da questo dispositivo. Non si può annullare: esporta prima un backup.', 'Cancella tutto', true);
            if (ok) {
              await actions.wipe();
              onClose();
            }
          }} />
      </Block>

      <View style={styles.about}>
        <Icon name="shield-checkmark-outline" size={18} color={colors.floraDeep} />
        <T v="small" style={{ flex: 1 }}>
          I dati restano solo su questo dispositivo: nessun account, nessun server. Anche il modello di previsione si allena qui.
        </T>
      </View>
      <T v="tiny" style={{ textAlign: 'center', marginTop: space.l }}>{APP_NAME} {APP_VERSION}. Non sostituisce il parere di un medico.</T>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.control },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingBottom: 12 },
  timeBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' },
  msg: { marginTop: 10, color: colors.ink, backgroundColor: colors.amberSoft, padding: 12, borderRadius: radius.control },
  about: { flexDirection: 'row', gap: 10, marginTop: space.xxl, backgroundColor: colors.floraSoft, padding: 14, borderRadius: radius.row },
});
