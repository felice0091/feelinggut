# Sviluppo

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm install` | installa le dipendenze |
| `npm run web` | app nel browser |
| `npm start` | server di sviluppo con QR per Expo Go |
| `npm test` | 45 test Jest |
| `npm run esempi` | rigenera i file in `esempi/` con date fino a oggi |
| `npm run verifica:expo-go` | controlla che le librerie siano incluse in Expo Go |
| `npm run build:web` | esporta la versione web in `dist/` |
| `npm run build:apk` | APK con EAS Build (serve account Expo) |

Per aggiungere librerie usa sempre `npx expo install <pacchetto>`, che sceglie
la versione compatibile con l'SDK, e poi `npm run verifica:expo-go`.

## Test

| File | Cosa verifica |
|---|---|
| `__tests__/logic.test.js` | date, voci, cibi, statistica, modello, gioco, esperimento, export |
| `__tests__/compat.test.js` | dati e backup della 2.0 e 1.x, migrazione sicura, FODMAP, contesto, cibo/stress |
| `__tests__/examples.test.js` | l'analisi ritrova il colpevole nascosto di ogni file di esempio |
| `__tests__/series.test.js` | periodi, raggruppamenti, indicatori clinici, segnali d'allarme |

I test girano su Node con il preset `jest-expo`; la logica in `src/lib/` non
importa componenti React Native, quindi si testa senza simulatori.

## Ricette

**Aggiungere un cibo al catalogo**: una riga nell'array `RAW` di
`src/lib/foods.js`:

```js
['Nome', '🍽️', 'Gruppo', ['meccanismi'], ['alto' | 'moderato' | 'basso', ['sottogruppi FODMAP']], ['alias']],
```

I gruppi sono quelli di `FOOD_GROUPS`; i meccanismi sono le chiavi non FODMAP
di `CATEGORIES` (`grassi`, `caffeina`, `alcol`, `zuccheri`, `piccante`,
`fibre`); i sottogruppi FODMAP sono `fruttani`, `gos`, `lattosio`, `fruttosio`,
`polioli`. Usa il livello per una porzione tipica secondo le tabelle Monash.

**Aggiungere un distintivo**: un elemento in `BADGES` e la sua regola in
`computeBadges` (`src/lib/game.js`). I distintivi devono premiare il
registrare, mai l'esito.

**Aggiungere un campo a una voce**: renderlo facoltativo in `normalizeEntry`
(`src/lib/entries.js`), aggiungerlo in fondo al CSV (`src/lib/report.js`),
aggiornare `docs/DATI.md` e il test di andata e ritorno in
`__tests__/compat.test.js`.

## Convenzioni

- Testi dell'interfaccia in italiano, frasi brevi, numeri con la virgola
  decimale (`dec()` in `src/lib/format.js`).
- Accanto a ogni percentuale, il conteggio ("12 su 20").
- Nessuna libreria nativa fuori da Expo Go.
- Codice della logica senza dipendenze da React Native.
