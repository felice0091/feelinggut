# Deploy e distribuzione

Questa guida copre tutti i modi di far girare e distribuire FeelingGut:
in locale, con Expo Go, come sito web statico, come APK/AAB per Android e su
iPhone. Comandi verificati sul progetto con Expo SDK 58 (React Native 0.88).

## 1. Requisiti

| Cosa | Versione | Note |
|---|---|---|
| Node.js | 22.13+ oppure 24.3+ | richiesto da Expo 58. Su Mac: `brew install node` o installer LTS da nodejs.org |
| npm | quello incluso in Node | |
| Expo Go (telefono) | versione per SDK 58 | Expo Go supporta solo l'SDK più recente |
| Account Expo | gratuito | solo per build nel cloud (APK/AAB/iOS) e aggiornamenti OTA |
| Account Apple Developer | a pagamento | solo per installare su iPhone fuori da Expo Go |

Controllo rapido:

```bash
node -v          # v22.13 o più recente
npm -v
```

## 2. Sviluppo locale

```bash
npm install          # la prima volta, o dopo aver cambiato package.json
npm run web          # browser su http://localhost:8081
npx expo start       # server di sviluppo + QR code per Expo Go
npx expo start -c    # come sopra, svuotando la cache di Metro
```

Nel terminale di `npx expo start`: `w` apre il web, `i` il simulatore iOS
(serve Xcode), `a` l'emulatore Android (serve Android Studio), `r` ricarica.

## 3. Expo Go (telefono, senza build)

1. Installa Expo Go dall'App Store o dal Play Store.
2. `npx expo start` sul computer.
3. Inquadra il QR code (fotocamera su iPhone, app Expo Go su Android).

Mac e telefono devono stare sulla stessa rete Wi-Fi. Se la rete isola i
dispositivi (reti universitarie, hotspot aziendali) usa:

```bash
npx expo start --tunnel
```

Tutte le librerie native del progetto sono incluse in Expo Go SDK 58. Per
verificarlo dopo ogni aggiornamento delle dipendenze:

```bash
npm run verifica:expo-go
```

Lo script confronta ogni dipendenza con l'elenco dei moduli inclusi in Expo Go
(`node_modules/expo/bundledNativeModules.json`) e segnala librerie native
mancanti o con versioni diverse. Se aggiungi una libreria nativa che Expo Go
non contiene, l'app non funzionerà più in Expo Go e servirà una development
build (`npx eas-cli@latest build --profile development`).

Le notifiche del promemoria serale sono locali e funzionano in Expo Go. Le
notifiche push remote su Android in Expo Go non sono disponibili dall'SDK 53,
ma l'app non le usa.

## 4. Sito web statico

L'app gira anche nel browser. La build web è una pagina singola con file
statici:

```bash
npx expo export -p web     # oppure: npm run build:web
npx expo serve             # prova locale della build su http://localhost:8081
```

Il risultato è nella cartella `dist/`: si può pubblicare su qualunque hosting
statico. I dati restano nel `localStorage` del browser di chi usa il sito, per
dominio: nessun dato passa dal server.

### Netlify

```bash
npm install --global netlify-cli
npx expo export -p web
netlify deploy --dir dist          # anteprima
netlify deploy --dir dist --prod   # produzione
```

L'app non usa percorsi (tutto è in una pagina), quindi non servono regole di
redirect. Se in futuro si aggiungessero percorsi, creare `public/_redirects`
con la riga `/*    /index.html   200` e rifare l'export.

### Vercel

```bash
npm install --global vercel@latest
vercel
```

Con un `vercel.json` nella radice del progetto:

```json
{
  "buildCommand": "expo export -p web",
  "outputDirectory": "dist",
  "devCommand": "expo",
  "cleanUrls": true,
  "framework": null,
  "rewrites": [{ "source": "/:path*", "destination": "/" }]
}
```

### GitHub Pages

Il sito vive in una sottocartella (`https://utente.github.io/nome-repo/`),
quindi va indicato il percorso base in `app.json`:

```json
{ "expo": { "experiments": { "baseUrl": "/nome-repo" } } }
```

Poi:

```bash
npm install --save-dev gh-pages
```

In `package.json`, negli script:

```json
"predeploy": "expo export -p web",
"deploy": "gh-pages --nojekyll -d dist"
```

e infine `npm run deploy`. Su GitHub: Settings → Pages → Source "Deploy from a
branch", ramo `gh-pages`, cartella `root`.

### EAS Hosting

Expo offre anche un hosting proprio (`npx expo export -p web` e poi
`npx eas-cli@latest deploy`, con URL del tipo `https://nome.expo.app`). La
documentazione lo descrive per progetti con Expo Router; questa app non usa
Expo Router, quindi è una strada non verificata: meglio Netlify, Vercel o
GitHub Pages.

### Limiti della versione web

- Promemoria e vibrazione non esistono nel browser.
- Il report per il medico apre la finestra di stampa del browser (da lì
  "Salva come PDF"); export CSV e backup sono download.
- Dentro pagine incorporate (iframe con sandbox, come le anteprime) il browser
  blocca download e stampa: l'app lo dice con un messaggio.

## 5. Android: APK e Play Store (EAS Build)

I profili sono già in `eas.json`:

| Profilo | Risultato | Uso |
|---|---|---|
| `preview` | `.apk` | installazione diretta, prove, amici |
| `production` | `.aab` | pubblicazione sul Play Store |
| `development` | build di sviluppo | solo se si aggiungono librerie native fuori da Expo Go |

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview      # APK
npx eas-cli@latest build -p android --profile production   # AAB
```

La build avviene sui server Expo e alla fine dà un link per scaricare il file.
L'APK si installa sul telefono aprendo il link (serve consentire
"Installa da origini sconosciute").

Per il Play Store serve un account Google Play Console. Il primo caricamento si
fa a mano dalla console; dopo si può usare:

```bash
npx eas-cli@latest submit -p android
```

Prima di ogni nuova versione: aumentare `expo.android.versionCode` e
`expo.version` in `app.json`, e `APP_VERSION` in `src/lib/appInfo.js`.

Il pacchetto è `it.feelinggut.app`: va cambiato in un identificativo tuo prima
della prima pubblicazione, poi non si può più cambiare.

## 6. iPhone

Senza account Apple Developer l'unico modo è Expo Go (sezione 3).
Con l'account:

```bash
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios       # invio a App Store Connect / TestFlight
```

Il bundle identifier è `it.feelinggut.app` in `app.json`.

## 7. Aggiornamenti senza nuova build (EAS Update)

Opzionale. Permette di mandare correzioni JavaScript alle app già installate
senza ripassare dagli store. Richiede una build EAS (non vale per Expo Go).

```bash
npx expo install expo-updates
npx eas-cli@latest update:configure
npx eas-cli@latest build -p android --profile production
# poi, per ogni aggiornamento:
npx eas-cli@latest update --channel production --message "Descrizione" --environment production
```

`update:configure` aggiunge `runtimeVersion` e `updates.url` in `app.json`.
Dall'SDK 55 l'opzione `--environment` è obbligatoria.

## 8. Checklist prima di una release

```bash
npm test                          # 45 test: logica, compatibilità dati, esempi
npm run verifica:expo-go          # librerie compatibili con Expo Go
npx expo export -p android        # il bundle Android compila
npx expo export -p web            # il bundle web compila
```

- Versione aggiornata in `app.json` (`version`, `android.versionCode`) e in
  `src/lib/appInfo.js`.
- Provata almeno una volta su telefono con Expo Go: inserimento, modifica,
  import di un backup della versione precedente, export.

## 9. Problemi comuni

| Sintomo | Soluzione |
|---|---|
| Expo Go dice che il progetto è per un SDK diverso | aggiorna Expo Go dallo store |
| Il QR non si collega | stessa rete Wi-Fi, oppure `npx expo start --tunnel` |
| Porta 8081 occupata | chiudi l'altro server o `npx expo start --port 8082` |
| Errori strani dopo aver cambiato dipendenze | `rm -rf node_modules && npm install`, poi `npx expo start -c` |
| `npm install` fallisce per la versione di Node | serve Node 22.13 o più recente |
| Sul web i dati "spariscono" | sono legati a browser e dominio: un altro browser o indirizzo parte vuoto |
