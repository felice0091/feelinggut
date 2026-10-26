# FeelingGut 🧠💩 — Diario Psicoalimentare (v2.0.0)

App Android (React Native + Expo) per capire se le feci molli/liquide dipendono
dal cibo, dallo stress lavorativo, o da entrambi.

## Cosa fa

- **Nuova voce**: registri consistenza delle feci (scala di Bristol 1–7),
  cibi mangiati (chip rapidi + cibi personalizzati), umore, stress,
  problemi a lavoro e note libere. Puoi registrare anche giorni passati.
- **Diario**: storico completo, con eliminazione delle voci.
- **Statistiche**:
  - distribuzione della consistenza (dove si concentrano feci molli/liquide);
  - **cibi sospetti**: % di volte in cui un cibo è seguito da feci molli/liquide
    lo stesso giorno o il giorno dopo (lag digestivo);
  - confronto stress/umore/problemi a lavoro nei giorni critici vs normali;
  - frequenza settimanale delle evacuazioni;
  - **verdetto automatico**: cibo, stress, entrambi o dati insufficienti.

I dati restano solo sul tuo telefono (AsyncStorage), nessun server.

## Requisiti

- Node.js 18+ (https://nodejs.org)
- Un account Expo gratuito (https://expo.dev) per generare l'APK

## Provala subito sul telefono (senza APK)

```bash
cd diario-psicoalimentare
npm install
npx expo start
```

Installa l'app **Expo Go** dal Play Store e scansiona il QR code.

## Generare l'APK (distribuzione Android)

```bash
npm install -g eas-cli
eas login                      # accedi con l'account Expo
eas build -p android --profile preview
```

Il profilo `preview` in `eas.json` è già configurato con `buildType: apk`.
Al termine (5–15 min, la build avviene sui server Expo) ricevi un **link per
scaricare l'APK**, installabile direttamente sul telefono
(abilita "Installa da origini sconosciute").

Per pubblicare sul Play Store usa invece:

```bash
eas build -p android --profile production   # genera un .aab
```

Prima della build, personalizza in `app.json` il campo
`android.package` (es. `com.mario.diariopsicoalimentare`).

## Consigli d'uso per statistiche affidabili

1. Registra **ogni giorno**, anche quelli tranquilli: senza giorni "normali"
   di confronto, le correlazioni non significano nulla.
2. Servono almeno **2–3 settimane** di dati per pattern credibili.
3. Il "verdetto" è un'euristica, non una diagnosi: porta i dati a un
   gastroenterologo se i sintomi persistono.

## Struttura del progetto

```
App.js                      → navigazione a 3 tab
src/theme.js                → colori e tipografia (scala Bristol colorata)
src/storage.js              → persistenza AsyncStorage + utilità date
src/stats.js                → motore statistico (correlazioni, verdetto)
src/export.js               → esportazione CSV / JSON / report testuale
src/components/ui.js        → Card, Chip, BristolPicker, ScalePicker, barre
src/screens/NewEntryScreen  → inserimento voce
src/screens/HistoryScreen   → diario storico
src/screens/StatsScreen     → statistiche e verdetto
```

## Come funziona l'analisi (v2, basata sulla letteratura)

Il motore in `src/stats.js` non si limita a contare "dopo il cibo X è andata male":

1. **Finestre temporali fisiologiche.** Ogni evacuazione viene confrontata con i
   pasti precedenti in tre finestre: 0–2 h (riflesso gastrocolico / effetto
   osmotico), 2–12 h (fermentazione colica, tipica dei FODMAP), 12–48 h
   (transito completo). L'esposizione "primaria" è entro 24 h.
2. **Rischio relativo con confronto.** Per ogni cibo: P(molle | cibo) /
   P(molle | senza cibo), con correzione di continuità e test esatto di Fisher.
   Un cibo è "evidenza forte" solo se p < 0,05, rischio ≥ ×2 e almeno 3 episodi.
3. **Cibi co-occorrenti.** Se due cibi compaiono quasi sempre insieme
   (Jaccard ≥ 0,6) l'app lo dice e ricalcola l'effetto nei pasti in cui c'è
   solo uno dei due.
4. **Aggiustamento di Mantel-Haenszel.** I sospetti secondari vengono
   ricalcolati a parità di esposizione al sospetto principale: elimina i falsi
   positivi dovuti a coincidenza di giorni.
5. **Categorie meccanicistiche** (lattosio, fruttani, GOS, grassi, caffeina,
   alcol, polioli, piccante, fibre) analizzate come un cibo unico, per avere
   potenza statistica anche con pochi dati.
6. **Stress bidirezionale.** Correlazioni di Spearman stesso giorno, stress di
   ieri → intestino di oggi, e intestino di ieri → stress di oggi (nell'IBS-D
   è spesso l'intestino a stressare). Rischio relativo per stress alto e per
   problemi a lavoro. Interazione cibo × stress sul sospetto principale.
7. **Test di conferma n-of-1** (12 giorni, blocchi alterni senza/con) suggerito
   per ogni sospetto ≥ moderato, ispirato a TummyTrials (Karkar et al., CHI 2017).

Fonti principali: Zia et al. 2016/2017 (diari IBS, finestra 4 h, regressione);
Monash FODMAP (tempi di fermentazione 4–8 h, transito 12–48 h); Dancey 1998 e
Clin Gastroenterol Hepatol 2026 (stress stesso giorno e ritardato); Chan 2019
(direzione sintomi → stress nell'IBS-D); Karkar 2017 (TummyTrials, n-of-1).
