# Come ragiona l'analisi

Spiegazione completa del metodo, per chi usa l'app e per il medico a cui si
mostra il report. Codice: `src/lib/stats.js`, `src/lib/model.js`,
`src/lib/series.js`, `src/lib/experiment.js`.

> FeelingGut misura **correlazioni** nel diario di una persona. Non fa
> diagnosi. Un sospetto diventa una causa solo con l'esperimento di conferma
> o con il medico.

## Definizioni

| Termine | Significato |
|---|---|
| Evacuazione molle | tipo 6 o 7 della scala di Bristol |
| Giornata difficile | almeno un'evacuazione di tipo 6–7, oppure 3 o più evacuazioni nello stesso giorno |
| Giornata senza disturbi | tutte le evacuazioni di tipo 3–5 e al massimo 3 |
| Giorno con dati sull'intestino | giorno con almeno un'evacuazione registrata, o con il check-in "oggi nessuna evacuazione" |
| Esposizione a un cibo | il cibo è stato mangiato nelle 24 ore prima dell'evacuazione |

## 1. Cibi, categorie e modo di mangiare

Per ogni elemento (un cibo, una categoria come "Latticini con lattosio", un
modo di mangiare come "di fretta") si costruisce una tabella 2×2 sulle
evacuazioni:

|  | molle | non molle |
|---|---|---|
| esposte (elemento nelle 24 h prima) | a | b |
| non esposte | c | d |

- **Rischio relativo** = (a / (a+b)) / (c / (c+d)), con correzione di 0,5 per
  evitare divisioni per zero. ×1 = nessuna differenza, ×2 = il doppio.
- **Test esatto di Fisher** unilaterale (l'elemento aumenta il rischio?).
- **Correzione per test multipli** di Benjamini-Hochberg (q-value): con 40
  elementi testati, un paio risulterebbero "significativi" per puro caso.

Gradi di evidenza:

| Grado | Condizioni |
|---|---|
| Forte | p < 0,05, q ≤ 0,2, rischio ≥ ×2, almeno 3 evacuazioni molli esposte |
| Moderata | p < 0,1, q ≤ 0,4, rischio ≥ ×1,5, almeno 2 |
| Debole | rischio ≥ ×1,3 con almeno 2 casi, ma senza superare la correzione |
| Pochi dati | meno di 3 giorni esposti, o meno di 3 evacuazioni esposte o 2 non esposte |

Controlli aggiuntivi:

- **Finestre fisiologiche**: per i sospetti si indica quando colpiscono di più:
  0–2 ore (riflesso gastrocolico, effetto osmotico), 2–12 ore (fermentazione
  nel colon, tipica dei FODMAP), 12–48 ore (transito completo).
- **Cibi sempre insieme**: elementi con esposizioni identiche vengono uniti in
  una riga ("Hamburger + Fritti"); se due elementi si sovrappongono molto
  (indice di Jaccard ≥ 0,6) si ricalcola l'effetto nei pasti con uno solo dei due.
- **Coincidenze**: gli altri sospetti vengono ricalcolati con
  l'aggiustamento di Mantel-Haenszel, a parità di esposizione al cibo e alla
  categoria principali. Se l'effetto sparisce, il grado scende.
- **Cibi onnipresenti** (in oltre l'85% dei casi) non sono confrontabili con
  il "sì / no": per loro serve la dose (sezione 2).
- **Modo di mangiare**: di fretta, porzione abbondante, fuori casa, molto tardi.
  Si ricava dalle scelte nel pasto, dalle note ("di corsa", "al ristorante") e
  dall'orario (dopo le 22).

## 2. FODMAP

Ogni cibo del catalogo ha un livello FODMAP per porzione tipica (alto, medio,
basso; dati Monash University) e i sottogruppi coinvolti: fruttani, GOS,
lattosio, fruttosio in eccesso, polioli. I cibi scritti a mano ricevono una
stima per parole chiave ("probabile").

**Carico del giorno**: 2 punti per ogni cibo ad alto contenuto e 1 per quelli
medi, contando i pasti da ieri a mezzogiorno fino all'ultima evacuazione del
giorno.

**Dose-risposta**: i giorni vengono divisi in terzili secondo il carico. Si
confrontano le giornate difficili del terzile "più" con quelle del terzile
"meno" (rischio relativo, Fisher) e si calcola la correlazione di Spearman tra
carico e gravità della giornata. Il confronto si fa per il carico totale e per
ogni sottogruppo, con correzione di Bonferroni sui cinque sottogruppi
(soglia 0,01). Serve per i cibi che si mangiano ogni giorno, come pane e
pasta, dove il confronto "sì / no" è impossibile.

Esiti mostrati: "La quantità conta", "Forse: servono più giorni",
"Nessuna differenza chiara", "Pochi giorni", "Sempre la stessa quantità".

## 3. Stress, sonno e stile di vita

Per ogni giorno con dati sull'intestino e check-in:

- rischio di giornata difficile con **stress alto** (4–5) rispetto a
  **stress basso** (1–2), con **problemi a lavoro** rispetto a senza, dopo una
  **notte cattiva** (sonno 1–2) rispetto a una buona (4–5), con **poca acqua**
  e **senza movimento**;
- correlazioni di Spearman tra stress e gravità della giornata, lo stesso
  giorno e con un giorno di ritardo, **in entrambe le direzioni**: stress di
  ieri → intestino di oggi, e intestino di ieri → stress di oggi. Nell'IBS con
  diarrea è frequente che siano i sintomi a precedere lo stress.

## 4. Cibo o stress: cosa pesa di più

Sui giorni con dati su intestino e stress si stimano quattro regressioni
logistiche (con penalità L2): nessun fattore, solo cibo, solo stress, tutti.

- Fattori di cibo: i sospetti con evidenza almeno moderata (massimo 3), il
  carico FODMAP e la dose dei sottogruppi con effetto.
- Fattori di stress: stress di oggi e di ieri, problemi a lavoro, sonno.

Ogni modello è valutato con la **devianza fuori campione** (cross-validation a
5 blocchi temporali contigui): conta solo quanto migliora la previsione di
giorni non usati per stimarlo. Il peso di un blocco è il miglioramento medio
che porta (aggiunto al modello vuoto e aggiunto all'altro blocco). Se nessun
modello migliora di almeno il 3% la devianza del modello vuoto, l'esito è
"spiegano poco", non un 50/50 inventato.

La **griglia 2×2** mostra la percentuale di giornate difficili nelle quattro
combinazioni (né l'uno né l'altro, solo cibo, solo stress, tutti e due).

## 5. Modello personale di previsione

Regressione logistica con penalità L2 (λ = 4), stimata con Newton-Raphson sul
dispositivo, solo con i dati dell'utente. Si attiva con almeno 14 giorni, 3
difficili e 3 normali.

Usa solo ciò che si sa durante il giorno: categorie di cibo e cibi frequenti
mangiati da ieri a mezzogiorno, modo di mangiare, carico FODMAP, stress e
problemi a lavoro di ieri, se ieri è stata una giornata difficile. Non usa lo
stress di oggi, che si registra la sera.

Validazione: cross-validation a 5 blocchi temporali, **AUC calcolata dentro
ogni blocco** (mettere insieme i blocchi introduce un artefatto che con pochi
dati porta l'AUC sotto 0,5) e Brier skill score rispetto alla frequenza di base.

| Affidabilità | Condizione | Effetto |
|---|---|---|
| buona | skill > 0,05 e AUC ≥ 0,65 | previsione mostrata in "Oggi" |
| parziale | skill > 0 e AUC ≥ 0,6 | previsione mostrata |
| scarsa | altrimenti | previsione nascosta |

## 6. Esperimento di conferma (n-of-1)

12 giorni in quattro blocchi da 3: SENZA, CON, SENZA, CON l'elemento sospetto
(ispirato a TummyTrials, Karkar et al. 2017, e alla fase di reintroduzione
della dieta low-FODMAP). Il primo giorno di ogni blocco dopo il primo è di
"lavaggio" e non entra nel confronto, perché il transito dura fino a 48 ore.
L'aderenza si ricava dai pasti registrati.

Esito: **confermato** se nei giorni CON le evacuazioni molli sono almeno il
doppio (e almeno 2); **smentito** se i due periodi sono simili; **non
conclusivo** con meno di 3 evacuazioni per periodo o aderenza sotto il 70%.

## 7. Andamento nel tempo e indicatori clinici

I grafici usano un periodo di calendario scelto dall'utente (settimana, mese,
3 mesi, anno, tutto), navigabile, con raggruppamento per giorno, settimana o
mese. Indicatori del periodo, con confronto sul periodo precedente:

- evacuazioni al giorno (media sui giorni con dati); intervallo di riferimento
  da 3 a settimana a 3 al giorno;
- quota di evacuazioni molli (6–7) e dure (1–2);
- giornate senza disturbi;
- evacuazioni con urgenza e con dolore.

**Profilo secondo le categorie di Roma IV**: nei soli giorni con almeno
un'evacuazione anomala, si contano le evacuazioni di tipo 1–2 e 6–7.
Prevalenza molle (oltre 25% di 6–7 e meno del 25% di 1–2), prevalenza dura
(il contrario), mista (oltre il 25% di entrambe), non classificabile. Richiede
almeno 14 giorni e 10 evacuazioni. È un riassunto standard da mostrare al
medico: i criteri di Roma IV per l'intestino irritabile richiedono anche dolore
addominale ricorrente e una valutazione clinica.

## 8. Segnali da riferire al medico

L'app mostra un avviso in Analisi e nel report se negli ultimi 30 giorni:

- è stato segnato **sangue visibile** nelle feci;
- ci sono state almeno 2 evacuazioni tra mezzanotte e le 5.

L'avviso ricorda anche gli altri segnali d'allarme che l'app non registra:
perdita di peso non voluta, febbre, disturbi iniziati dopo i 50 anni.

## 9. Validazione del motore

`esempi/genera-esempi.js` genera diari con un colpevole nascosto deciso dallo
script, non dall'app; `__tests__/examples.test.js` verifica che l'analisi lo
ritrovi: lattosio, stress, fruttani (solo con la dose-risposta), nessun pattern
(nessun colpevole inventato), backup nel formato della 2.0.

## Fonti

- Zia et al. 2016 e 2017, diari alimentari nell'intestino irritabile.
- Monash University, FODMAP: tempi di fermentazione e contenuto degli alimenti.
- Dancey et al. 1998, stress e sintomi lo stesso giorno e nei giorni dopo.
- Chan et al. 2019, direzione sintomi → stress nell'IBS con diarrea.
- Karkar et al. 2017, TummyTrials: esperimenti n-of-1 per i trigger alimentari.
- Lacy et al. 2016, criteri di Roma IV per i disturbi intestinali funzionali.
- Linee guida NICE e British Dietetic Association sull'intestino irritabile:
  pasti regolari, prendersi tempo per mangiare, bere a sufficienza, attività fisica.
