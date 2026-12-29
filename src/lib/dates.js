// Utilità per date locali in formato ISO 'YYYY-MM-DD' e orari 'HH:MM'.
// Tutto è in ora locale: il diario ragiona in "giorni vissuti", non in UTC.

const pad = (n) => String(n).padStart(2, '0');

export function isoFromDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dateFromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(now = new Date()) {
  return isoFromDate(now);
}

export function shiftISO(iso, days) {
  const dt = dateFromISO(iso);
  dt.setDate(dt.getDate() + days); // setDate è sicuro rispetto all'ora legale
  return isoFromDate(dt);
}

// Differenza in giorni di calendario (b - a)
export function daysBetween(aIso, bIso) {
  const a = dateFromISO(aIso);
  const b = dateFromISO(bIso);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

export function isValidISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = dateFromISO(s);
  return isoFromDate(d) === s;
}

export function isValidHM(s) {
  if (typeof s !== 'string' || !/^\d{2}:\d{2}$/.test(s)) return false;
  const [h, m] = s.split(':').map(Number);
  return h >= 0 && h < 24 && m >= 0 && m < 60;
}

export function hm(h, m) {
  return `${pad(h)}:${pad(m)}`;
}

// Ora attuale arrotondata per DIFETTO ai 5 minuti: mai nel futuro e mai
// "14:58 → 14:00" come nella versione precedente.
export function nowHM5(now = new Date()) {
  return hm(now.getHours(), Math.floor(now.getMinutes() / 5) * 5);
}

export function minutesOf(hmStr) {
  const [h, m] = (hmStr || '12:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function hmFromMinutes(total) {
  const t = ((total % 1440) + 1440) % 1440;
  return hm(Math.floor(t / 60), t % 60);
}

export function timestamp(dateIso, hmStr) {
  const d = dateFromISO(dateIso);
  const mins = minutesOf(hmStr);
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d.getTime();
}

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio',
  'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
export const GIORNI_BREVI_LUN = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

export function monthName(m) {
  return MESI[m];
}

export function formatLong(iso) {
  const d = dateFromISO(iso);
  return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
}

export function formatShort(iso) {
  const d = dateFromISO(iso);
  return `${d.getDate()} ${MESI_BREVI[d.getMonth()]}`;
}

export function formatFull(iso) {
  const d = dateFromISO(iso);
  return `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
}

// "Oggi", "Ieri", oppure "lunedì 3 marzo"
export function formatRelative(iso, today = todayISO()) {
  const diff = daysBetween(iso, today);
  if (diff === 0) return 'Oggi';
  if (diff === 1) return 'Ieri';
  if (diff === -1) return 'Domani';
  const s = formatLong(iso);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Lunedì della settimana ISO che contiene la data
export function weekStartISO(iso) {
  const d = dateFromISO(iso);
  const dow = (d.getDay() + 6) % 7; // 0 = lunedì
  d.setDate(d.getDate() - dow);
  return isoFromDate(d);
}

export function weekdayMon0(iso) {
  return (dateFromISO(iso).getDay() + 6) % 7;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return 'Buonanotte';
  if (h < 13) return 'Buongiorno';
  if (h < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}
