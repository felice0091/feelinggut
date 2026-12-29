// Funzioni che si comportano diversamente su telefono e su web:
// condivisione file, report PDF, scelta file, conferme, vibrazione,
// promemoria.

import { Alert, Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import * as Haptics from 'expo-haptics';
import { File, Paths } from 'expo-file-system';

export const isWeb = Platform.OS === 'web';

// ----- Vibrazione ----------------------------------------------------
export const haptic = {
  tap() {
    if (!isWeb) Haptics.selectionAsync().catch(() => {});
  },
  success() {
    if (!isWeb) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warn() {
    if (!isWeb) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
};

// ----- Conferme (Alert con pulsanti non esiste su web) ----------------
// Su web la conferma è una finestra dell'app (window.confirm è bloccato
// nelle pagine incorporate); il componente ConfirmHost si registra qui.
let webConfirm = null;
export function registerConfirm(fn) {
  webConfirm = fn;
}

export function confirm(title, message, okLabel = 'Conferma', destructive = false) {
  if (isWeb) {
    if (webConfirm) return webConfirm({ title, message, okLabel, destructive });
    // eslint-disable-next-line no-alert
    return Promise.resolve(typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : false);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Annulla', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// ----- File ----------------------------------------------------------
// Dentro una pagina incorporata (es. l'anteprima via link) download e
// stampa sono bloccati dal browser: meglio dirlo che non fare nulla.
function embedded() {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
}
const EMBED_MSG = 'In questa anteprima via link l’esportazione è bloccata dal browser. Avvia l’app in locale (npm run web) o sul telefono per esportare.';

function downloadOnWeb(filename, content, mimeType) {
  if (embedded()) throw new Error(EMBED_MSG);
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareTextFile(filename, content, mimeType) {
  if (isWeb) {
    downloadOnWeb(filename, content, mimeType);
    return 'downloaded';
  }
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(content);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('La condivisione non è disponibile su questo dispositivo.');
  }
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Esporta dal diario' });
  return 'shared';
}

// Report per il medico: PDF sul telefono, finestra di stampa sul web
// (da lì "Salva come PDF").
export async function shareReport(html, filename) {
  if (isWeb) {
    if (embedded()) throw new Error(EMBED_MSG);
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 400);
      return 'printed';
    }
    downloadOnWeb(filename.replace(/\.pdf$/, '.html'), html, 'text/html');
    return 'downloaded';
  }
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Report per il medico' });
  return 'shared';
}

export async function pickTextFile() {
  const res = await DocumentPicker.getDocumentAsync({
    type: isWeb ? ['application/json', '.json'] : ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || !res.assets.length) return null;
  const asset = res.assets[0];
  if (isWeb) {
    if (asset.file && asset.file.text) return asset.file.text();
    const r = await fetch(asset.uri);
    return r.text();
  }
  return new File(asset.uri).text();
}

// ----- Promemoria serale (solo telefono) -----------------------------
let notifications = null;
function notif() {
  if (isWeb) return null;
  if (!notifications) {
    try {
      // eslint-disable-next-line global-require
      notifications = require('expo-notifications');
    } catch (e) {
      notifications = null;
    }
  }
  return notifications;
}

export function initNotifications() {
  const N = notif();
  if (!N) return;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch (e) {
    // le notifiche non sono indispensabili
  }
}

export async function scheduleReminder(hour, minute) {
  const N = notif();
  if (!N) return { ok: false, reason: 'web' };
  initNotifications();
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('diario', {
      name: 'Promemoria del diario',
      importance: N.AndroidImportance.DEFAULT,
    });
  }
  let perm = await N.getPermissionsAsync();
  if (!perm.granted) perm = await N.requestPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'denied' };
  await N.cancelAllScheduledNotificationsAsync();
  await N.scheduleNotificationAsync({
    content: {
      title: 'Com’è andata oggi?',
      body: 'Un minuto per il check-in: umore, stress, sonno ed evacuazioni.',
    },
    trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'diario' },
  });
  return { ok: true };
}

export async function cancelReminders() {
  const N = notif();
  if (!N) return;
  await N.cancelAllScheduledNotificationsAsync();
}
