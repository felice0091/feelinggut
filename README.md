# Diario Psicoalimentare 💩🍽️🧠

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
