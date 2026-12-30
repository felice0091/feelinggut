# FeelingGut 3.1

Diario di pancia, cibo e stress. Registri pasti, evacuazioni (scala di Bristol)
e un check-in serale con umore, stress e sonno. L'app confronta i giorni difficili
con quelli normali, indica cibi e fattori sospetti, guida un esperimento di
conferma di 12 giorni e allena sul dispositivo un piccolo modello di previsione.
Funziona su Android, iPhone e nel browser. Tutti i dati restano sul dispositivo.

## Documentazione

| Guida | Contenuto |
|---|---|
| [docs/DEPLOY.md](docs/DEPLOY.md) | locale, Expo Go, sito web (Netlify, Vercel, GitHub Pages), APK/AAB, iPhone, aggiornamenti OTA, checklist di release |
| [docs/ANALISI.md](docs/ANALISI.md) | come ragiona l'analisi, passo per passo, con le fonti |
| [docs/DATI.md](docs/DATI.md) | schema delle voci, backup, CSV, migrazione, compatibilità |
| [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md) | struttura del codice e principi |
| [docs/SVILUPPO.md](docs/SVILUPPO.md) | comandi, test, come aggiungere cibi, distintivi, campi |

## Provarla sul Mac

Serve Node.js 22 (dalla 22.13) o più recente. Se non c’è: `brew install node` (con Homebrew)
oppure l'installer LTS da nodejs.org.

```bash
cd feelinggut
npm install
npm run web          # apre l'app nel browser su http://localhost:8081
```

Al primo avvio puoi scegliere "Prima esploro con dati di esempio": carica sei
settimane di diario generate apposta (spariscono da sole alla prima voce vera).

### Con Expo Go (telefono)

1. Installa **Expo Go** dall'App Store o dal Play Store (deve essere la
   versione aggiornata: Expo Go supporta l’SDK più recente, oggi la 58).
2. Sul Mac, nella cartella del progetto: `npx expo start`
3. Inquadra il QR code: con la fotocamera su iPhone, dall'app Expo Go su
   Android. Mac e telefono devono essere sulla stessa rete Wi-Fi; se non lo
   sono (o la rete blocca i dispositivi) usa `npx expo start --tunnel`.

Tutte le librerie native usate sono incluse in Expo Go SDK 58 (verificato una
per una), quindi non serve nessuna build. I promemoria funzionano in Expo Go
perché sono notifiche locali.

Simulatore iOS: con Xcode installato, `npx expo start` e poi tasto `i`.

## File di esempio per provare l'analisi

Nella cartella `esempi/` ci sono backup pronti da importare
(Impostazioni → Importa un backup). Ognuno ha un "colpevole" nascosto deciso
dallo script che li genera, non dall'app: servono a vedere se l'analisi lo
ritrova da sola.

| File | Cosa c'è dentro | Cosa dovrebbe dire l'app |
|---|---|---|
| `esempio-1-lattosio.json` | intolleranza al lattosio | sospetto principale: latticini; pesa il cibo |
| `esempio-2-stress.json` | intestino da stress | il pattern punta sullo stress; pesa lo stress |
| `esempio-3-fodmap-fruttani.json` | sensibilità ai fruttani, che si mangiano ogni giorno | conta la quantità di grano, aglio e cipolla |
| `esempio-4-nessun-pattern.json` | feci molli a caso | solo segnali deboli, nessun colpevole |
| `esempio-5-backup-vecchio-v2.json` | backup nel formato della 2.0 | si importa e trova i latticini |

L'import aggiunge le voci senza cancellare nulla: per provare un esempio alla
volta, Impostazioni → Cancella tutti i dati tra un import e l'altro (prima
esporta un backup se hai dati tuoi). Per rigenerarli con date che finiscono
oggi: `npm run esempi`. Gli stessi file sono usati dai test automatici.

## APK per Android

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview      # APK installabile
npx eas-cli@latest build -p android --profile production   # .aab per il Play Store
```

La build avviene sui server Expo e alla fine restituisce un link all'APK.
Il pacchetto è `it.feelinggut.app` (in `app.json`): è l'identificativo
definitivo dell'app, non va cambiato.

## Cosa c'è di nuovo rispetto alla 2.0

Correzioni:

- **Modificare una voce della v1 cancellava dati.** Le vecchie voci "miste"
  (evacuazione + cibi + umore insieme) vengono separate in voci distinte al
  primo avvio, senza perdere nulla. La vecchia chiave di salvataggio resta
  intatta come copia di sicurezza.
- **L'importazione non aggiornava le statistiche.** Ora lo stato è centralizzato
  e ogni modifica aggiorna tutto subito.
- **L'ora poteva essere indietro di quasi un'ora** (14:58 diventava 14:00).
  Ora l'arrotondamento è per difetto ai 5 minuti e non va mai nel futuro.
- **Import senza controlli.** Ora i file importati vengono validati: niente
  Bristol fuori scala o cibi in formato sbagliato, e niente doppioni.
- **Statistica:** correzione di Benjamini-Hochberg per i test multipli (con 40
  cibi testati, un paio risultano "significativi" per caso), settimane ISO dal
  lunedì, cibi mangiati sempre insieme raggruppati in un'unica riga, niente
  confronti fuorvianti con cibi onnipresenti, analisi calcolata una volta sola.
- `app.json` allineato (colori, icone, splash, package), Expo aggiornato da
  SDK 51 a SDK 58: con la 51 Expo Go non apriva più l'app.

Novità:

- **Tutorial** al primo avvio (e da Impostazioni → Come funziona l'app):
  cosa fa l'app, come si registra, come ragionano analisi e modello.
- Interfaccia ridisegnata: home "Oggi", diario con calendario, analisi con
  grafici, traguardi. Forme della scala di Bristol disegnate a mano.
- **Gamification:** XP, livelli, serie di giorni consecutivi, tre missioni
  quotidiane, 12 distintivi e un orto degli ultimi 14 giorni in cui ogni giorno
  registrato fa crescere una pianta. Regola fissa: si premia il registrare, mai
  l'esito. Una giornata con feci liquide vale quanto una perfetta, altrimenti si
  smetterebbe di segnare i giorni brutti e i dati sarebbero falsati.
- **Pasti più comodi:** lista di ciò che è nel piatto, ricerca con risultati a
  tendina, catalogo di 57 cibi in gruppi apribili, cibi frequenti in alto.
- **FODMAP integrati:** livello FODMAP (dati Monash University, porzioni
  tipiche) e sottogruppi (fruttani, GOS, lattosio, fruttosio in eccesso,
  polioli) per ogni cibo, carico FODMAP di pasti e giornate, analisi
  dose-risposta per sottogruppo.
- **Come hai mangiato:** di fretta, porzione abbondante, fuori casa, molto
  tardi. Si segna nel pasto, ma l'app lo riconosce anche dalle note ("di corsa",
  "al ristorante") e dall'orario. Entra nell'analisi come ogni cibo.
- **Cibo o stress, cosa pesa di più:** scomposizione della devianza di un
  modello logistico, misurata in cross-validation, più una griglia 2×2 dei
  giorni (né l'uno né l'altro, solo cibo, solo stress, tutti e due).
- **Esperimento di conferma (n-of-1):** 12 giorni in blocchi di 3 SENZA / CON il
  sospetto (cibo, categoria FODMAP o modo di mangiare), con verifica automatica
  dell'aderenza dai pasti, giorni di "lavaggio" esclusi e verdetto finale.
- **Modello personale di previsione** (vedi sotto).
- **Andamento nel tempo:** grafici per settimana, mese, 3 mesi, anno o tutto il
  diario, navigabili e raggruppabili per giorno, settimana o mese: consistenza,
  giornate difficili con lo stress, evacuazioni al giorno con l'intervallo
  normale, distribuzione della scala di Bristol.
- **Indicatori clinici del periodo** con confronto sul periodo precedente
  (evacuazioni al giorno, quota di feci molli e dure, giornate senza disturbi,
  urgenza, dolore) e profilo delle feci secondo le categorie di Roma IV, da
  mostrare al medico.
- **Segnali da riferire al medico:** sangue visibile (nuovo campo facoltativo)
  ed evacuazioni notturne compaiono in evidenza in Analisi e nel report.
- **Spiegazioni chiare:** ogni percentuale ha accanto "X su Y", ogni confronto
  dice in parole cosa significa, e una legenda spiega i termini.
- Nuovi dati dalle linee guida per l'intestino irritabile (NICE, British
  Dietetic Association): sonno, acqua, movimento, urgenza, dolore, "oggi nessuna
  evacuazione" (così una giornata senza evacuazioni conta come normale e non
  come dimenticata).
- Report per il medico in PDF, export CSV, backup JSON, import anche dai backup
  della v1 e v2.0, promemoria serale (sul telefono).
- Funziona anche nel browser.

## Compatibilità e sicurezza dei dati

- Al primo avvio le voci della 1.x e della 2.0 vengono copiate nel nuovo
  formato; la **vecchia chiave di salvataggio non viene mai modificata** e resta
  come copia di sicurezza.
- Tutti i campi aggiunti dopo la 2.0 sono facoltativi: una voce che non li ha
  resta valida. Le colonne nuove del CSV sono in fondo.
- I backup della 2.0 (`{"app":"diario-psicoalimentare", ...}`), quelli nuovi e
  i semplici array di voci si importano tutti. L'import aggiunge e non
  sovrascrive, scarta i dati non validi e non crea doppioni.
- Cancellazioni sempre con conferma, nessuna rete, nessun account.
- Tutto questo è coperto da test: voci nel formato esatto della 2.0, backup
  della 2.0, andata e ritorno export → import identico e ripetibile,
  migrazione che non tocca la vecchia chiave, "cancella tutto" che non fa
  ricomparire i vecchi dati. Dettagli in [docs/DATI.md](docs/DATI.md).

## Come funziona l'analisi (`src/lib/stats.js`)

1. **Finestre fisiologiche:** ogni evacuazione è confrontata con i pasti
   precedenti nelle finestre 0–2 h (riflesso gastrocolico / effetto osmotico),
   2–12 h (fermentazione, tipica dei FODMAP) e 12–48 h (transito).
   L'esposizione principale è un pasto nelle 24 h prima.
2. **Rischio relativo** P(molle | cibo) / P(molle | senza), con correzione 0,5,
   test esatto di Fisher unilaterale e q-value di Benjamini-Hochberg.
   "Evidenza forte" richiede p < 0,05, q ≤ 0,2, rischio ≥ ×2 e almeno 3 episodi.
3. **Confondenti:** cibi co-occorrenti (Jaccard ≥ 0,6) e aggiustamento di
   Mantel-Haenszel rispetto al sospetto principale.
4. **Categorie per meccanismo** (lattosio, fruttani, GOS, grassi, caffeina,
   alcol, fruttosio, polioli, zuccheri, piccante, fibre): un catalogo di 57 cibi
   con categorie e livello FODMAP già assegnati, più parole chiave per i cibi
   scritti a mano.
6. **Dose-risposta FODMAP:** per ogni sottogruppo, i giorni con più carico
   (terzile alto) contro quelli con meno, più la correlazione di Spearman, con
   correzione di Bonferroni sui cinque sottogruppi. Serve per i cibi che si
   mangiano ogni giorno, dove il confronto "sì / no" è impossibile.
7. **Come si mangia:** di fretta, abbondante, fuori casa, tardi sono trattati
   come cibi (stesso test, stessa correzione).
8. **Cibo o stress:** modello logistico con due blocchi di fattori (cibo:
   sospetti principali, dose FODMAP; stress: stress di oggi e di ieri, lavoro,
   sonno). Il peso di ciascun blocco è il miglioramento della devianza
   **fuori campione** (cross-validation a blocchi temporali) che porta al
   modello. Sui dati casuali il risultato è "spiegano poco", non un 50/50
   inventato.
5. **Stress, sonno e lavoro:** Spearman stesso giorno, con un giorno di ritardo e
   in senso inverso (intestino di ieri → stress di oggi, frequente nell'IBS-D),
   rischio relativo per stress alto, problemi a lavoro e notti scarse.

## Il modello personale (`src/lib/model.js`)

Regressione logistica con penalità L2, addestrata sul dispositivo solo con i
dati dell'utente (Newton-Raphson, nessuna libreria esterna). Predice la
probabilità che oggi sia una giornata difficile usando le categorie di cibo
mangiate da ieri alle 12, i cibi più frequenti (solo con almeno 30 giorni di
dati), lo stress e i problemi a lavoro di ieri e se ieri è stata una giornata
difficile, come hai mangiato (di fretta, fuori casa…) e il carico FODMAP.
Si attiva con almeno 14 giorni, 3 difficili e 3 normali.

La validazione è una cross-validation a blocchi temporali contigui, con AUC
calcolata dentro ogni blocco e Brier skill score rispetto alla frequenza di base.
Se il modello non batte il caso, la previsione non compare in "Oggi" e l'app lo
dice. Sui dati di esempio integrati raggiunge un'AUC di circa 0,85; sullo scenario "nessun pattern" resta sotto 0,5 e l'app lo dichiara scarso.

Perché non un modello pre-addestrato: un classificatore di foto di cibo o un
modello linguistico peserebbero decine o centinaia di MB, funzionerebbero solo
nella versione web o in una build nativa dedicata (non in Expo Go) e non
saprebbero nulla della pancia di chi usa l'app. Un modello piccolo allenato sui
dati personali è più utile per questa domanda specifica.

## Struttura

```
App.js                     caratteri, splash, navigazione a schede, fogli
src/theme.js               colori, scala tipografica, scala di Bristol
src/store.js               stato globale: voci, impostazioni, derivati
src/lib/
  entries.js               schema delle voci, migrazione v1/v2, validazione
  storage.js               AsyncStorage (localStorage sul web), merge import
  foods.js                 catalogo cibi, categorie, FODMAP, modo di mangiare
  stats.js                 motore statistico
  model.js                 modello personale e confronto cibo / stress
  series.js                periodi, grafici nel tempo, indicatori clinici
  game.js                  XP, livelli, serie, missioni, distintivi, orto
  format.js                numeri con la virgola decimale
  experiment.js            esperimento n-of-1
  report.js                CSV, JSON, report HTML/PDF
  demo.js                  dati di esempio con un pattern nascosto
  platform.js              condivisione, PDF, file, conferme, promemoria
src/components/            UI, grafici SVG, illustrazioni, calendario
src/forms/EntrySheet.js    inserimento e modifica delle voci
src/screens/               Oggi, Diario, Analisi, Traguardi, Tutorial, fogli
esempi/                    file di esempio da importare + script che li genera
__tests__/                 45 test: logica, compatibilità, esempi, grafici (npm test)
docs/                      guide: deploy, analisi, dati, architettura, sviluppo
scripts/                   verifica della compatibilità con Expo Go
```

## Comandi utili

```bash
npm test                 # 45 test
npm run verifica:expo-go # librerie compatibili con Expo Go
npm run esempi           # rigenera i file di esempio con date fino a oggi
npm run build:web        # esporta la versione web statica in dist/
npx expo export -p android   # verifica che il bundle Android compili
```

## Avvertenze

L'app mostra correlazioni, non diagnosi. Il verdetto e il modello sono
strumenti per osservare meglio, da portare a un gastroenterologo se i sintomi
continuano. Se il sospetto è importante, l'esperimento di conferma va fatto
sentendo prima un medico o un dietista.

Fonti principali del metodo: Zia et al. 2016/2017 (diari IBS), Monash FODMAP
(tempi di fermentazione e transito), Dancey 1998 (stress stesso giorno e
ritardato), Chan 2019 (direzione sintomi → stress nell'IBS-D), Karkar et al.
2017 (TummyTrials, esperimenti n-of-1).
