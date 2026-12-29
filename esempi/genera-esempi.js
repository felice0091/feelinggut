#!/usr/bin/env node
// Genera i file di esempio da importare in FeelingGut (Impostazioni → Importa
// un backup). Ogni scenario ha un "colpevole" nascosto, deciso qui e non
// nell'app: serve a verificare che l'analisi lo ritrovi da sola.
//
//   node esempi/genera-esempi.js            (date che finiscono oggi)
//   node esempi/genera-esempi.js 2027-01-15 (date che finiscono quel giorno)

const fs = require('fs');
const path = require('path');

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (h, m) => `${pad(h)}:${pad(m)}`;
const ts = (date, time) => {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi).getTime();
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Definiti qui, indipendentemente dal catalogo dell'app
const LATTOSIO = new Set(['Latte', 'Cappuccino', 'Yogurt', 'Gelato', 'Formaggi freschi', 'Ricotta', 'Panna']);
const FRUTTANI = { Pasta: 2, Pane: 2, Pizza: 2, Biscotti: 2, Cornetto: 2, Focaccia: 2, Panino: 2, 'Aglio e cipolla': 2, Merendine: 2, Hamburger: 2, 'Fette biscottate': 1, Cereali: 1 };

const MENU = {
  colazione: [['Cappuccino', 'Cornetto'], ['Caffè', 'Biscotti'], ['Tè', 'Fette biscottate', 'Marmellata'], ['Yogurt', 'Cereali'], ['Caffè', 'Latte', 'Biscotti'], ['Caffè', 'Fette biscottate'], ['Tè', 'Uova']],
  pranzo: [['Pasta', 'Verdure cotte'], ['Riso', 'Pollo'], ['Panino', 'Mozzarella'], ['Pasta', 'Legumi'], ['Verdure crude', 'Uova', 'Pane'], ['Riso', 'Pesce', 'Verdure cotte'], ['Pasta', 'Formaggi stagionati'], ['Patate', 'Carne rossa']],
  cena: [['Pesce', 'Patate', 'Verdure cotte'], ['Carne rossa', 'Verdure crude'], ['Pizza', 'Birra'], ['Formaggi freschi', 'Pane', 'Verdure cotte'], ['Sushi'], ['Pollo', 'Patate'], ['Hamburger', 'Fritti', 'Bibite gassate'], ['Uova', 'Verdure cotte', 'Riso'], ['Pasta', 'Aglio e cipolla', 'Pesce']],
  spuntino: [['Gelato'], ['Cioccolato'], ['Frutta secca'], ['Caffè'], ['Mela'], ['Banana'], ['Merendine']],
};

const SCENARI = {
  lattosio: {
    file: 'esempio-1-lattosio.json',
    descr: 'Intolleranza al lattosio: le feci peggiorano entro poche ore da latte, yogurt, cappuccino, gelato e formaggi freschi. Lo stress conta poco.',
    days: 49, seed: 101,
    risk: (c) => 0.05 + (c.lattosio ? 0.55 : 0) + (c.stress >= 4 ? 0.05 : 0),
  },
  stress: {
    file: 'esempio-2-stress.json',
    descr: 'Intestino da stress: le giornate difficili seguono lo stress alto e i problemi a lavoro (anche del giorno prima). Il cibo non c’entra.',
    days: 49, seed: 202,
    risk: (c) => 0.06 + (c.stress >= 4 ? 0.4 : 0) + (c.stressIeri >= 4 ? 0.15 : 0) + (c.lavoro ? 0.1 : 0),
  },
  fruttani: {
    file: 'esempio-3-fodmap-fruttani.json',
    descr: 'Sensibilità ai fruttani (FODMAP): il rischio cresce con la quantità di grano, aglio e cipolla del giorno prima. Mangiare di fretta peggiora le cose.',
    days: 56, seed: 303,
    risk: (c) => 0.04 + Math.min(0.6, 0.08 * c.fruttani) + (c.fretta ? 0.2 : 0),
  },
  nessuno: {
    file: 'esempio-4-nessun-pattern.json',
    descr: 'Nessun colpevole: le feci molli arrivano a caso, indipendentemente da cibo e stress. L’app dovrebbe dire che non trova legami solidi.',
    days: 49, seed: 404,
    risk: () => 0.22,
  },
};

function genera(sc, endIso) {
  const r = rng(sc.seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const end = new Date(`${endIso}T12:00:00`);
  const entries = [];
  const pasti = []; // { t, foods, fretta }
  let stress = 2.5;
  let stressIeri = 2;
  let n = 0;
  const id = () => `es-${sc.seed}-${(n++).toString(36)}`;
  for (let k = sc.days; k >= 1; k--) {
    const d = new Date(end);
    d.setDate(d.getDate() - k);
    const date = iso(d);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    stress = Math.max(1, Math.min(5, stress * 0.5 + (weekend ? 1.6 : 2.9) * 0.5 + (r() - 0.5) * 2.4));
    const s = Math.round(stress);
    const lavoro = !weekend && s >= 4 && r() < 0.6;

    const giorno = [
      { meal: 'colazione', time: hm(7, 10 + Math.floor(r() * 8) * 5), foods: pick(MENU.colazione) },
      { meal: 'pranzo', time: hm(13, Math.floor(r() * 9) * 5), foods: pick(MENU.pranzo) },
    ];
    if (r() < 0.35) giorno.push({ meal: 'spuntino', time: hm(16, 30 + Math.floor(r() * 5) * 5), foods: pick(MENU.spuntino) });
    giorno.push({ meal: 'cena', time: hm(20, 10 + Math.floor(r() * 9) * 5), foods: pick(MENU.cena) });
    giorno.forEach((m) => {
      const context = [];
      let note = '';
      if (m.meal === 'pranzo' && s >= 4 && r() < 0.5) {
        if (r() < 0.5) context.push('fretta');
        else note = 'mangiato di corsa alla scrivania';
      }
      if (m.meal === 'cena' && r() < 0.15) note = 'cena al ristorante';
      if (m.meal === 'cena' && r() < 0.12) context.push('abbondante');
      const fretta = context.includes('fretta') || /di corsa/.test(note);
      pasti.push({ t: ts(date, m.time), foods: m.foods, fretta });
      if (r() > 0.05) entries.push({ id: id(), kind: 'meal', date, time: m.time, meal: m.meal, foods: m.foods, context, note });
    });

    const ore = [hm(8, 20 + Math.floor(r() * 6) * 5)];
    if (r() < 0.45) ore.push(hm(14, 10 + Math.floor(r() * 8) * 5));
    if (r() < 0.06) ore.length = 0; // giornata senza evacuazioni
    ore.forEach((t) => {
      const now = ts(date, t);
      const recenti = pasti.filter((p) => now - p.t > 0 && now - p.t <= 24 * 3600e3);
      const c = {
        lattosio: recenti.some((p) => p.foods.some((f) => LATTOSIO.has(f))),
        fruttani: recenti.reduce((sum, p) => sum + p.foods.reduce((a, f) => a + (FRUTTANI[f] || 0), 0), 0),
        fretta: pasti.some((p) => p.fretta && now - p.t > 0 && now - p.t <= 4 * 3600e3),
        stress: s,
        stressIeri,
        lavoro,
      };
      const bad = r() < Math.min(0.95, sc.risk(c));
      const bristol = bad ? (r() < 0.6 ? 6 : 7) : pick([3, 4, 4, 4, 5, 3, 2]);
      entries.push({ id: id(), kind: 'stool', date, time: t, bristol, urgency: bad && r() < 0.6, pain: bad ? 1 + Math.floor(r() * 2) : 0, note: '' });
    });

    if (r() > 0.07) {
      entries.push({
        id: id(),
        kind: 'day',
        date,
        time: '22:00',
        mood: Math.max(1, Math.min(5, Math.round(5.4 - s * 0.6 + (r() - 0.5) * 1.4))),
        stress: s,
        sleep: Math.max(1, Math.min(5, Math.round(5.2 - s * 0.5 + (r() - 0.5) * 1.6))),
        water: 1 + Math.floor(r() * 3),
        activity: weekend ? 1 + Math.floor(r() * 2) : Math.floor(r() * 2),
        workIssues: lavoro,
        noStool: ore.length === 0,
        note: lavoro && r() < 0.4 ? 'giornata pesante a lavoro' : '',
      });
    }
    stressIeri = s;
  }
  return entries.map((e) => ({ ...e, createdAt: ts(e.date, e.time), updatedAt: ts(e.date, e.time) }));
}

// Backup nel formato della 2.0 (per provare l'import dalle versioni vecchie)
function formatoV2(entries) {
  return entries.map((e) => ({
    id: e.id,
    date: e.date,
    time: e.time,
    kind: e.kind === 'stool' ? 'quick' : e.kind,
    meal: e.kind === 'meal' ? e.meal : null,
    bristol: e.kind === 'stool' ? e.bristol : null,
    foods: e.kind === 'meal' ? e.foods.map((f) => (f === 'Formaggi freschi' ? 'Formaggi' : f)) : [],
    mood: e.kind === 'day' ? e.mood : null,
    stress: e.kind === 'day' ? e.stress : null,
    workIssues: e.kind === 'day' ? e.workIssues : false,
    note: e.note || '',
  }));
}

const endIso = process.argv[2] || iso(new Date());
const outDir = __dirname;
Object.entries(SCENARI).forEach(([key, sc]) => {
  const entries = genera(sc, endIso);
  const file = {
    app: 'feelinggut',
    format: 3,
    exportedAt: new Date().toISOString(),
    scenario: { key, descrizione: sc.descr },
    entries,
    experiments: [],
  };
  fs.writeFileSync(path.join(outDir, sc.file), `${JSON.stringify(file, null, 1)}\n`);
  console.log(`${sc.file}: ${entries.length} voci, ${sc.days} giorni`);
});

const v2 = formatoV2(genera({ ...SCENARI.lattosio, days: 28, seed: 505 }, endIso));
// più due voci "miste" della 1.x, con tutto nella stessa voce
v2.push({ id: 'v1-a', date: v2[0].date, time: '19:30', bristol: 6, foods: ['Latte', 'Biscotti'], mood: 2, stress: 4, workIssues: true, note: 'voce in formato 1.x' });
v2.push({ id: 'v1-b', date: v2[3].date, time: '19:45', bristol: 4, foods: ['Riso'], mood: 4, stress: 2, workIssues: false, note: '' });
fs.writeFileSync(
  path.join(outDir, 'esempio-5-backup-vecchio-v2.json'),
  `${JSON.stringify({ app: 'diario-psicoalimentare', version: 1, exportedAt: new Date().toISOString(), entries: v2 }, null, 1)}\n`,
);
console.log(`esempio-5-backup-vecchio-v2.json: ${v2.length} voci nel formato della 2.0`);
