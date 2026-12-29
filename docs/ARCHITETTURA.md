# Architettura

App Expo (SDK 58, React Native 0.88, React 19), JavaScript, una sola base di
codice per Android, iOS e web. Nessun backend.

```
App.js                  caratteri, splash, schede, fogli, tutorial
 └─ StoreProvider       src/store.js: stato + derivati calcolati una volta
     ├─ voci, impostazioni, esperimenti  ──►  src/lib/storage.js (AsyncStorage)
     ├─ analysis  = analyze(voci)        ──►  src/lib/stats.js
     ├─ model     = trainModel(voci)     ──►  src/lib/model.js
     ├─ weigh     = weighFactors(...)    ──►  src/lib/model.js
     ├─ game      = gameState(...)       ──►  src/lib/game.js
     └─ experimentEval                   ──►  src/lib/experiment.js
 └─ schermate (src/screens) e fogli (src/forms, src/screens/*Sheet.js)
```

## Principi

- **La logica non dipende da React Native.** Tutto in `src/lib/` è JavaScript
  puro e testato con Jest; le schermate si limitano a mostrare.
- **Tutto ciò che si può derivare si deriva.** Analisi, livelli, distintivi,
  serie e missioni si ricalcolano dalle voci (con `useMemo`): niente punteggi
  salvati che possano andare fuori sincrono dopo una modifica o un import.
- **Navigazione semplice.** Quattro schede e fogli modali fatti a mano, senza
  librerie di navigazione: meno dipendenze e pieno controllo della grafica.
- **Differenze di piattaforma in un solo file.** `src/lib/platform.js` gestisce
  condivisione file, PDF, scelta file, conferme, vibrazione e notifiche su
  telefono e web.
- **Solo librerie incluse in Expo Go**, per poterla provare senza build.

## Cartelle

| Percorso | Contenuto |
|---|---|
| `src/theme.js` | colori, caratteri (Fredoka per i titoli, Figtree per il testo), spaziature |
| `src/store.js` | stato globale, azioni (salva, elimina, importa, esperimenti), festeggiamenti |
| `src/lib/dates.js` | date locali, settimane ISO, formattazione italiana |
| `src/lib/entries.js` | schema delle voci, migrazione, validazione |
| `src/lib/storage.js` | lettura/scrittura, migrazione, unione dei backup |
| `src/lib/foods.js` | catalogo di 57 cibi, categorie, FODMAP, modo di mangiare |
| `src/lib/stats.js` | motore statistico (vedi `ANALISI.md`) |
| `src/lib/model.js` | modello personale e confronto cibo / stress |
| `src/lib/series.js` | periodi, raggruppamenti, indicatori clinici, segnali d'allarme |
| `src/lib/game.js` | XP, livelli, serie, missioni, distintivi, orto |
| `src/lib/experiment.js` | esperimento n-of-1 |
| `src/lib/report.js` | CSV, JSON, report HTML/PDF |
| `src/lib/demo.js` | dati di esempio con un pattern nascosto |
| `src/lib/platform.js` | funzioni che cambiano tra telefono e web |
| `src/components/` | UI di base, grafici SVG, illustrazioni, calendario, barra delle schede |
| `src/forms/EntrySheet.js` | inserimento e modifica di evacuazioni, pasti, check-in |
| `src/screens/` | Oggi, Diario, Analisi, Traguardi, Tutorial, Impostazioni, Esperimento |
| `esempi/` | backup di esempio e script che li genera |
| `docs/` | questa documentazione |
| `__tests__/` | test Jest |
| `scripts/` | verifica della compatibilità con Expo Go |

## Grafica

- Palette: fondo lilla-grigio `#F4F2F8`, testo melanzana `#251A2E`, verde
  `#2E9E6A` per l'azione principale, ambra per premi e cibo, viola per stress e
  modello, barbabietola per allarmi e feci molli.
- Grafici disegnati con `react-native-svg`, senza librerie di grafici.
- Illustrazioni (scala di Bristol, faccine, orto) in SVG fatte a mano.
- Gamification legata solo al registrare, mai all'esito delle feci.
