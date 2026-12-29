# Dati, formati e compatibilità

## Dove stanno i dati

Solo sul dispositivo, in AsyncStorage (sul telefono) o nel `localStorage` del
browser (sul web). Nessun account, nessuna chiamata di rete.

| Chiave | Contenuto |
|---|---|
| `feelinggut.v3.entries` | elenco delle voci del diario |
| `feelinggut.v3.settings` | nome, promemoria, traguardi già visti |
| `feelinggut.v3.experiments` | esperimenti di conferma |
| `dpa_entries_v1` | dati delle versioni 1.x e 2.0: **letti una volta e mai modificati** |

## Schema di una voce

Campi comuni: `id`, `kind` (`stool`, `meal`, `day`), `date` (`AAAA-MM-GG`),
`time` (`HH:MM`), `note`, `createdAt`, `updatedAt` e, solo per i dati di
esempio, `demo: true`.

| kind | Campo | Valori | Dalla versione |
|---|---|---|---|
| stool | `bristol` | 1–7 | 1.x |
| stool | `urgency` | vero/falso | 3.0, facoltativo |
| stool | `pain` | 0–3 | 3.0, facoltativo |
| stool | `blood` | vero/falso | 3.0, facoltativo |
| meal | `meal` | `colazione`, `pranzo`, `cena`, `spuntino` | 2.0 |
| meal | `foods` | elenco di nomi | 1.x |
| meal | `context` | `fretta`, `abbondante`, `fuori`, `tardi` | 3.0, facoltativo |
| day | `mood`, `stress` | 1–5 | 1.x |
| day | `sleep` | 1–5 | 3.0, facoltativo |
| day | `water` | 1–3 | 3.0, facoltativo |
| day | `activity` | 0–2 | 3.0, facoltativo |
| day | `workIssues` | vero/falso | 1.x |
| day | `noStool` | vero/falso | 3.0, facoltativo |

Ogni campo aggiunto dopo la 2.0 è facoltativo: una voce che non lo ha resta
valida e viene trattata come prima.

## Migrazione dalle versioni precedenti

Al primo avvio, se `feelinggut.v3.entries` non esiste, l'app legge
`dpa_entries_v1` e converte le voci:

- 2.0 (`kind` = `quick`, `meal`, `day`): `quick` diventa `stool`, il resto resta;
- 1.x (nessun `kind`, evacuazione + cibi + umore nella stessa voce): la voce
  viene **separata** in evacuazione, pasto e check-in, con id `X`, `X-m`, `X-d`.
  Nella 2.0 modificare una voce così cancellava cibi e umore.

La chiave vecchia non viene mai riscritta né cancellata: è la copia di sicurezza.

## Validazione

Ogni voce, nuova, importata o migrata, passa da `normalizeEntry`
(`src/lib/entries.js`), che scarta date non valide, Bristol fuori scala, cibi
non testuali e valori fuori intervallo. Un `null` resta `null` (non diventa 0).

## Backup JSON

Formato scritto dalla 3.0:

```json
{
  "app": "feelinggut",
  "format": 3,
  "exportedAt": "2026-12-08T15:00:00.000Z",
  "entries": [ ... ],
  "experiments": [ ... ]
}
```

L'import accetta anche:

- i backup della 2.0: `{ "app": "diario-psicoalimentare", "version": 1, "entries": [...] }`;
- un semplice array di voci.

L'import **aggiunge senza sovrascrivere**: salta le voci con id già presente e
anche quelle identiche con id diverso. Importare due volte lo stesso file non
cambia nulla. Un esperimento attivo importato mentre ce n'è già uno diventa
"interrotto". I dati di esempio non finiscono mai nei backup.

## CSV

Separatore `;`, codifica UTF-8 con BOM (Excel lo apre direttamente). Colonne:

`data, ora, tipo, pasto, bristol, descrizione, urgenza, dolore_0_3, cibi,
umore_1_5, stress_1_5, sonno_1_5, problemi_lavoro, nessuna_evacuazione, note,
come_hai_mangiato, carico_fodmap, acqua_1_3, movimento_0_2, sangue`

Le colonne nuove sono sempre aggiunte in fondo, così i fogli di calcolo già
fatti continuano a funzionare.

## Dati di esempio

"Esplora con dati di esempio" carica 6 settimane di voci marcate `demo: true`.
Spariscono da sole alla prima voce vera e non si mescolano mai ai dati reali.
I file in `esempi/` invece sono backup normali da importare.

## Sicurezza

- Cancellazioni sempre con conferma; "Cancella tutti i dati" non tocca la
  vecchia chiave della 2.0.
- Una scrittura fallita (spazio finito, storage del browser bloccato) non fa
  cadere l'app: i dati restano in memoria per la sessione.
- Tutto è coperto da test (`__tests__/compat.test.js`): voci nel formato esatto
  della 2.0, backup della 2.0, export → import identico e ripetibile,
  migrazione che non tocca la vecchia chiave.
