import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'dpa_entries_v1';

// Struttura di una voce:
// {
//   id: string,
//   date: 'YYYY-MM-DD',
//   time: 'HH:MM',
//   bristol: 1..7 | null   (null = giornata senza evacuazione, solo cibo/umore)
//   foods: string[],
//   mood: 1..5,            (1 = pessimo, 5 = ottimo)
//   stress: 1..5,          (1 = zero stress, 5 = altissimo)
//   workIssues: boolean,   (problemi a lavoro quel giorno)
//   note: string
// }

export async function loadEntries() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export async function saveEntries(entries) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(entries));
    return true;
  } catch (e) {
    return false;
  }
}

export async function addEntry(entry) {
  const entries = await loadEntries();
  entries.unshift(entry);
  await saveEntries(entries);
  return entries;
}

// Sostituisce una voce esistente (stesso id)
export async function updateEntry(updated) {
  const entries = await loadEntries();
  const next = entries.map((e) => (e.id === updated.id ? updated : e));
  await saveEntries(next);
  return next;
}

export async function deleteEntry(id) {
  const entries = await loadEntries();
  const next = entries.filter((e) => e.id !== id);
  await saveEntries(next);
  return next;
}

export function todayISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Ora corrente come intero 0..23
export function nowHour() {
  return new Date().getHours();
}

// Minuti correnti arrotondati al passo di 5 (0, 5, 10 … 55)
export function nowMinute5() {
  return Math.round(new Date().getMinutes() / 5) * 5 % 60;
}

export function hmString(h, m) {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function shiftISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

export function formatIT(iso) {
  const [y, m, d] = iso.split('-');
  const mesi = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  return `${Number(d)} ${mesi[Number(m) - 1]} ${y}`;
}
