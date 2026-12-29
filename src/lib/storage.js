// Persistenza locale (AsyncStorage: SharedPreferences/SQLite su Android,
// localStorage sul web). Nessun dato lascia il dispositivo.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeAll } from './entries';

const KEYS = {
  entries: 'feelinggut.v3.entries',
  settings: 'feelinggut.v3.settings',
  experiments: 'feelinggut.v3.experiments',
  legacy: 'dpa_entries_v1', // chiave usata dalle versioni 1.x e 2.0
};

export const DEFAULT_SETTINGS = {
  name: '',
  reminder: { enabled: false, hour: 21, minute: 30 },
  seenBadges: [],
  lastLevel: 1,
  flags: { reportExported: false },
  onboarded: false,
};

async function readJSON(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

// Un errore di scrittura (spazio finito, storage del browser bloccato)
// non deve far cadere l'app: i dati restano in memoria per la sessione.
async function writeJSON(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

// Carica le voci; al primo avvio migra i dati della v1/v2.0 lasciando
// intatta la vecchia chiave come copia di sicurezza.
export async function loadEntries() {
  const current = await readJSON(KEYS.entries, null);
  if (Array.isArray(current)) return { entries: normalizeAll(current), migrated: 0 };

  const legacy = await readJSON(KEYS.legacy, null);
  if (Array.isArray(legacy) && legacy.length) {
    const entries = normalizeAll(legacy);
    await writeJSON(KEYS.entries, entries);
    return { entries, migrated: entries.length };
  }
  return { entries: [], migrated: 0 };
}

export async function saveEntries(entries) {
  await writeJSON(KEYS.entries, entries);
}

export async function loadSettings() {
  const s = await readJSON(KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    reminder: { ...DEFAULT_SETTINGS.reminder, ...(s.reminder || {}) },
    flags: { ...DEFAULT_SETTINGS.flags, ...(s.flags || {}) },
    seenBadges: Array.isArray(s.seenBadges) ? s.seenBadges : [],
  };
}

export async function saveSettings(settings) {
  await writeJSON(KEYS.settings, settings);
}

export async function loadExperiments() {
  const list = await readJSON(KEYS.experiments, []);
  return Array.isArray(list) ? list : [];
}

export async function saveExperiments(list) {
  await writeJSON(KEYS.experiments, list);
}

// Cancella il diario lasciando un elenco VUOTO (non una chiave assente):
// altrimenti al riavvio l'app crederebbe di essere al primo avvio e
// reimporterebbe i dati della 2.0 dalla vecchia chiave, che resta intatta.
export async function wipeAll() {
  try {
    await AsyncStorage.multiRemove([KEYS.settings, KEYS.experiments]);
  } catch (e) {
    // niente da fare: lo stato in memoria viene comunque azzerato
  }
  await writeJSON(KEYS.entries, []);
}

// Unisce le voci importate a quelle esistenti, senza sovrascrivere nulla
export function mergeEntries(local, incomingRaw) {
  const incoming = normalizeAll(incomingRaw);
  const ids = new Set(local.map((e) => e.id));
  // evita doppioni anche quando l'id è diverso ma il contenuto è identico
  const sig = (e) => `${e.kind}|${e.date}|${e.time}|${e.bristol || ''}|${(e.foods || []).join(',')}|${e.mood || ''}|${e.stress || ''}`;
  const sigs = new Set(local.map(sig));
  const added = [];
  incoming.forEach((e) => {
    if (ids.has(e.id) || sigs.has(sig(e))) return;
    ids.add(e.id);
    sigs.add(sig(e));
    added.push(e);
  });
  return { merged: [...local, ...added], added: added.length, inFile: incoming.length };
}

// Legge un backup in qualunque formato uscito da questa app:
//   - v3:   { app: 'feelinggut', format: 3, entries, experiments }
//   - v2.0: { app: 'diario-psicoalimentare', version: 1, entries }
//   - array semplice di voci
export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    throw new Error('Il file non è un backup JSON valido.');
  }
  const entries = Array.isArray(parsed) ? parsed : parsed && parsed.entries;
  if (!Array.isArray(entries)) throw new Error('Nel file non ci sono voci del diario.');
  const experiments = parsed && Array.isArray(parsed.experiments)
    ? parsed.experiments.filter((x) => x && typeof x === 'object' && x.id && x.startDate && x.item && x.label)
    : [];
  return { entries, experiments };
}
