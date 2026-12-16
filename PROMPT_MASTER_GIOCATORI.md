# Grimorio — Suite Prompt "Modalità Master & Giocatore"

> **Progetti di riferimento**
> 1. **Grimorio Web App** — `ref/index.html`, `incantesimi.html`, `inventario.html`, `combattimento.html`, `diario.html`, `party.html`, `archivio.html`, `css/grimorio.css`, `js/db.js`, `js/grimorio.js`
> 2. **Grimorio Android** — `ref/grimorio-android/app/src/main/java/com/grimorio/app/MainActivity.kt`, `AndroidManifest.xml`, `app/src/main/assets/www/**` (`js/db.js`, `js/rules.js`, `js/app.js`, `js/views/*.js`, `css/app.css`, `css/themes.css`, `sw.js`)
>
> **Decisioni di progetto**: un dispositivo per persona, **offline-first** (nessun server), scambio dati tramite **codice testuale / QR / file JSON**, schermata iniziale **"Chi sei?"** con **PIN Master opzionale**.

---

## 0. Guida d'uso

| Modalità | Cosa eseguire | Quando |
|---|---|---|
| **Completa** | Master Prompt (§1), che richiama in ordine i prompt A → E | Vuoi l'intera evoluzione in un'unica sessione lunga |
| **Per fasi (consigliata)** | §2 A → verifica → §3 B → §4 C → §5 D → §6 E | Massimo controllo, contesto pulito, test tra una fase e l'altra |

Ordine obbligatorio: **A prima di tutto** (ruoli, dati, sincronizzazione sono la base di B, C e D). **E** va eseguito alla fine e ogni volta che si modifica il protocollo di sincronizzazione.

---

## 1. MASTER PROMPT (coordinamento)

````markdown
# RUOLO
Sei un Principal Product Engineer specializzato in strumenti digitali per **Dungeons & Dragons 5e** (riferimenti di qualità: D&D Beyond, Foundry VTT, Fight Club 5e, Shieldmaiden). Conosci a fondo le regole SRD 5e, le esigenze di un Dungeon Master durante la sessione e quelle di un giocatore al tavolo.

# MISSIONE
Evolvi i due progetti nella cartella `ref/` in un'applicazione con **due esperienze distinte**, selezionabili all'avvio:
- **Modalità Giocatore**: tutto ruota attorno al *proprio* personaggio, interfaccia essenziale e veloce al tavolo.
- **Modalità Master (DM)**: strumenti di regia — campagna, party, bestiario/PNG, costruttore di incontri, iniziativa con informazioni nascoste, note segrete, distribuzione di PE/bottino/handout.

Progetti:
1. **Grimorio Web App**: `ref/*.html`, `ref/css/grimorio.css`, `ref/js/db.js`, `ref/js/grimorio.js` (multi-pagina, sidebar generata da `Grimorio.renderSidebar()` a partire da `NAV_PAGES`).
2. **Grimorio Android**: `ref/grimorio-android/` (wrapper Kotlin `MainActivity.kt` con `WebViewAssetLoader` e `GrimorioAndroidBridge`; SPA in `app/src/main/assets/www/` con router in `js/app.js` basato su `ROUTES` / `SECONDARY_ROUTES`).

Ogni dispositivo appartiene a **una persona**. Non esiste alcun server: Master e Giocatori si scambiano **pacchetti JSON versionati** tramite codice testuale, QR code o file.

# INVARIANTI NON NEGOZIABILI
1. **Retrocompatibilità dati**: i backup `grimorio-database` / `grimorio-character` versione 1 (es. `ref/Backup File Json Database/grimorio-backup-2026-12-10 (1).json`) devono continuare a importarsi senza perdita. La migrazione IndexedDB da `DB_VERSION = 1` a `2` deve essere **non distruttiva** (gli store `characters` e `campaign` restano intatti). Ogni nuovo campo è **opzionale** e normalizzato con default sicuri in `normalizeCharacter()` in **entrambi** i `js/db.js`.
2. **100% offline, zero dipendenze remote**: nessun backend, nessuna CDN nuova. Eventuali librerie (es. encoder QR) vanno **incluse localmente** nel progetto, piccole e con licenza permissiva dichiarata in un commento.
3. **Separazione delle informazioni (regola d'oro)**: nessun dato riservato al Master — note DM, combattenti nascosti, PF esatti dei nemici quando non pubblici, statblock completi, tiri nascosti — può mai finire in un pacchetto diretto ai Giocatori. Il filtro avviene in **una sola funzione centralizzata** (`sanitizeForPlayers()`), coperta da test.
4. **Coerenza visiva**: ogni nuovo componente usa solo le CSS custom properties dei 6 temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`), rispetta `prefers-reduced-motion`, ha touch target ≥ 44px su Android, attributi ARIA corretti e chiusura con `Escape` / tasto Indietro.
5. **Parità Web ↔ Android**: stessa logica di regole e stesso formato pacchetti; pattern UI adattati (Web: sidebar, popover, scorciatoie; Android: Bottom Nav, Bottom Sheet, long-press, swipe).
6. **Nessuna regressione**: le funzioni esistenti (Death Saves, Concentrazione automatica, Dadi Vita, Vantaggio/Svantaggio, SFX, temi, stampa A4 con `#grimorio-print-doc` / `PrintManager`) continuano a funzionare.

# ESECUZIONE
Procedi in quest'ordine, completando e verificando ogni fase prima della successiva:
1. **Prompt A** — Fondamenta comuni: ruoli, PIN, schema dati v2, protocollo pacchetti, Sync Center, navigazione per ruolo.
2. **Prompt B** — Modalità Giocatore.
3. **Prompt C** — Modalità Master.
4. **Prompt D** — Integrazioni native Android.
5. **Prompt E** — QA e test di non-divulgazione delle informazioni.

Prima di scrivere codice leggi i file coinvolti. Mantieni il codice modulare: nuovi moduli in file dedicati (es. `js/roles.js`, `js/sync.js`, `js/dm.js`, `js/views/dm-*.js`) invece di gonfiare quelli esistenti. Alla fine di ogni fase riporta: file modificati/creati, funzioni aggiunte, test eseguiti.
````

---

## 2. PROMPT A — Fondamenta comuni (ruoli, PIN, dati, sincronizzazione)

````markdown
# CONTESTO
Lavori su entrambi i progetti in `ref/` (Web) e `ref/grimorio-android/` (Android). Oggi l'app non ha il concetto di ruolo né di campagna, e tutti i dati vivono in un unico IndexedDB `GrimorioDB` (versione 1, store `characters` con keyPath `id` e store `campaign` con keyPath `key` e chiavi `active`, `party`, `combat`).

# OBIETTIVO
Costruire le fondamenta condivise su cui poggiano Modalità Giocatore e Modalità Master.

## A1. Ruolo e schermata "Chi sei?"
- Nuovo modulo `js/roles.js` (in entrambi i progetti) che espone `GrimorioRoles` con: `getRole()`, `setRole(role)`, `isMaster()`, `isPlayer()`, `requireRole(role)`, `onRoleChange(cb)`.
- Ruolo salvato in `localStorage['grimorio_role']` con valori `'master' | 'player'`.
- Se il ruolo non è impostato, mostra a tutto schermo la schermata **"Chi sei?"** tematizzata, con due grandi carte:
  - **Master** (icona scudo/corona): "Gestisci campagna, incontri e PNG".
  - **Giocatore** (icona d20): "Gioca con il tuo personaggio".
- Web: la schermata è un overlay montato da `grimorio.js` prima di `renderSidebar()` su qualunque pagina. Android: è una route `#role` gestita da `GrimorioApp` prima del primo `navigate()`.
- Badge ruolo sempre visibile (sidebar Web, TopBar Android) con colore distintivo e azione "Cambia ruolo".

## A2. PIN Master opzionale
- Impostabile da Impostazioni (solo in Modalità Master): 4–6 cifre, salvato come hash in `localStorage['grimorio_master_pin_hash']` calcolato con `crypto.subtle.digest('SHA-256', ...)` su PIN + salt casuale (`grimorio_master_pin_salt`).
- Richiesto quando si passa a Master o si apre l'app già in Master. Tastierino numerico grande (riusa lo stile `.hp-keypad-*` su Android).
- Dopo 5 tentativi errati: blocco 60 secondi. "PIN dimenticato" → reset con conferma esplicita che avvisa che verranno solo rimosse le protezioni, non i dati.
- Dichiara nell'interfaccia che è una protezione **da tavolo** contro sbirciate, non una cifratura dei dati.

## A3. Schema dati v2 (non distruttivo)
- Porta `DB_VERSION` a `2`. In `onupgradeneeded` crea **solo** i nuovi store se assenti; non toccare `characters` e `campaign`.
- Nuovo store `dm` (keyPath `id`, indice `type`) per record di tipo: `campaign`, `npc`, `monster`, `encounter`, `dmNote`, `handout`, `randomTable`.
- Nuovo store `syncInbox` (keyPath `id`) per pacchetti ricevuti in attesa di conferma.
- Fallback `localStorage` esistente esteso agli stessi bucket.
- Nuovi campi **opzionali** del personaggio, normalizzati in `normalizeCharacter()`:
  - `campaignId: string|null` (default `null`)
  - `syncVersion: number` (default `0`, incrementato a ogni modifica significativa)
  - `lastSyncedAt: string|null`
  - `privateNotes: string` (default `''`, **mai** incluso nei pacchetti verso il Master)
  - `inbox: Array` (default `[]`, messaggi/handout ricevuti)
- Nuovi campi **opzionali** del combattente in `combat.combatants[]`: `hidden: boolean` (default `false`), `hpVisibility: 'exact'|'descriptor'|'hidden'` (default `'exact'` per alleati, `'descriptor'` per nemici), `statblockId: string|null`, `conditionDurations: { [nome]: roundsRimanenti }`.
- `exportDatabaseJson()` esporta `version: 2` e include la sezione `dm` **solo** se il ruolo è Master. `importJsonPayload()` accetta v1 e v2.

## A4. Protocollo pacchetti di sincronizzazione
Nuovo modulo `js/sync.js` → `GrimorioSync`. Ogni pacchetto ha la forma:
```json
{
  "format": "grimorio-packet",
  "version": 1,
  "type": "campaign-invite | player-sync | master-push",
  "campaignId": "cmp_xxxx",
  "sender": { "role": "master|player", "name": "...", "deviceId": "dev_xxxx" },
  "recipient": "all | <characterId>",
  "createdAt": "ISO-8601",
  "payload": { },
  "checksum": "sha256-esadecimale-del-payload"
}
```
- `deviceId` generato una volta e salvato in `localStorage['grimorio_device_id']`.
- Funzioni: `createPacket(type, payload, opts)`, `encodeText(packet)`, `decodeText(text)`, `validatePacket(packet)`, `sanitizeForPlayers(packet)`.
- **Codice testuale**: JSON → `CompressionStream('deflate-raw')` → base64url, con prefisso `GRM1:`. Fallback senza compressione (`GRM0:`) se `CompressionStream` non è disponibile.
- **QR**: encoder QR incluso localmente (file in `js/vendor/`), livello correzione `M`. Se il codice supera la capacità di un singolo QR, dividilo in parti `GRM1:<n>/<tot>:...` mostrate in sequenza con "Avanti/Indietro", oppure suggerisci codice testuale o file.
- **File**: estensione `.grimorio-pkt.json`; su Android usa `AndroidBridge.exportJson` / `shareJson`, su Web download + `<input type="file">`.
- `validatePacket` rifiuta: formato/versione sconosciuti, checksum errato, `campaignId` diverso dalla campagna attiva (con messaggio chiaro), pacchetto già importato (idempotenza tramite hash).

## A5. Sync Center (UI condivisa)
Una schermata disponibile in entrambi i ruoli con tre schede:
- **Invia**: scegli cosa inviare (dipende dal ruolo), anteprima leggibile del contenuto, poi "Mostra QR", "Copia codice", "Condividi", "Salva file".
- **Ricevi**: "Scansiona QR" (se disponibile), "Incolla codice", "Importa file".
- **In arrivo**: pacchetti in `syncInbox` con anteprima, differenze rispetto ai dati locali e pulsanti "Applica" / "Scarta". Niente viene applicato senza conferma.

## A6. Navigazione guidata dal ruolo
- Web: sostituisci l'uso diretto di `NAV_PAGES` con `getNavForRole(role)`; ogni pagina dichiara i ruoli ammessi e reindirizza se non consentita. Le nuove pagine Master sono nuovi file HTML (`dm-campagna.html`, `dm-incontri.html`, `dm-bestiario.html`, `dm-note.html`, `sync.html`) che riusano `css/grimorio.css` e la sidebar.
- Android: `ROUTES` diventa `getRoutesForRole(role)`; la Bottom Nav e la NavRail si ricostruiscono al cambio ruolo con `renderShell()`, mentre la navigazione normale continua a usare `updateNavActiveState()`. Aggiorna `CORE_ASSETS` e `CACHE_NAME` in `sw.js`.

# CRITERI DI ACCETTAZIONE
- Al primo avvio compare "Chi sei?"; la scelta persiste dopo il riavvio.
- Con PIN impostato, la Modalità Master è inaccessibile senza PIN.
- Un backup v1 reale si importa senza errori dopo la migrazione a v2; nessun personaggio perde campi.
- Un pacchetto codificato in `GRM1:` sul Web viene decodificato correttamente su Android e viceversa.
````

---

## 3. PROMPT B — Modalità GIOCATORE

````markdown
# CONTESTO
Le fondamenta del Prompt A sono già presenti (`GrimorioRoles`, `GrimorioSync`, schema v2). Ora costruisci l'esperienza del Giocatore in entrambi i progetti, riusando le viste esistenti (scheda, incantesimi, inventario, diario) e nascondendo tutto ciò che è da Master.

# NAVIGAZIONE GIOCATORE
**Il mio PG · Magia · Zaino · Diario · Sessione** + nel menu secondario: Archivio (solo i propri personaggi), Sync, Impostazioni.
- Android smartphone: Bottom Nav a 5 voci (`Scheda`, `Magia`, `Zaino`, `Sessione`, `Altro`).
- Le pagine Party e Combattimento complete diventano esclusive del Master.

# FUNZIONI DEDICATE

## B1. Unisciti a una campagna
- Da Sync → Ricevi, importa un pacchetto `campaign-invite`: mostra nome campagna, Master, membri; il giocatore sceglie quale suo PG associare (`campaignId`).
- Banner nella scheda: "Campagna: <nome> — ultimo invio al Master: <data>".

## B2. Invia al Master
- Pulsante sempre raggiungibile "Invia al Master" (scheda e Sync) che genera un pacchetto `player-sync` con la scheda completa **escluso** `privateNotes` e le voci di diario marcate private.
- Indicatore "Modifiche non inviate" quando `syncVersion` locale è maggiore di quella dell'ultimo invio.

## B3. Inbox del giocatore (pacchetti `master-push`)
Applicazione sempre con anteprima e conferma:
- **PE**: aggiunti a `xp`, con animazione e invito al Level-Up già esistente se si raggiunge `xpNext`.
- **Bottino**: oggetti e monete aggiunti a `inventory` / `coins` (gli oggetti duplicati per nome aumentano `qty`).
- **Handout**: testo (e immagine compressa ≤ 256px come i ritratti) salvato in `inbox`, consultabile in una sezione "Messaggi dal Master".
- **Condizioni imposte / danni**: proposti come modifiche da accettare, con ricalcolo automatico Concentrazione tramite la funzione esistente `applyHpChange()`.

## B4. Vista Sessione
- Mostra l'ultimo **stato pubblico dell'incontro** ricevuto: ordine di iniziativa con solo i combattenti visibili, PF dei nemici in forma descrittiva ("Illeso", "Ferito", "Gravemente ferito", "A terra") quando il Master ha scelto `descriptor`, turno attivo evidenziato, round corrente.
- Evidenzia "È il tuo turno" con feedback aptico su Android.
- Pannello personale: economia del turno (Azione, Bonus, Reazione, Movimento), azioni rapide del proprio PG, Concentrazione, slot, Death Saves.
- Indicazione chiara "Aggiornato al <ora>" perché i dati arrivano solo tramite pacchetto.

## B5. Modalità "Al tavolo"
- Schermata compatta a pulsanti grandi: PF con tastierino, CA, iniziativa, TS, Percezione passiva, slot, Concentrazione, ultimo tiro.
- Su Android attiva automaticamente `setKeepScreenOn(true)` mentre è aperta.

## B6. Privacy del giocatore
- Campo `privateNotes` nella scheda e flag "Privata" per le voci del diario: mai incluse in nessun pacchetto.
- Prima di ogni invio, anteprima di ciò che verrà condiviso.

## B7. Tiri annunciati (opzionale)
- Ogni tiro può essere marcato "da annunciare": i tiri marcati vengono allegati al prossimo `player-sync` come lista (`label`, risultato, orario) così il Master può consultarli.

# CRITERI DI ACCETTAZIONE
- In Modalità Giocatore non è raggiungibile nessuna pagina o route Master (né da menu né da URL/hash).
- Un `player-sync` generato non contiene `privateNotes` né voci di diario private.
- Un `master-push` con PE, bottino e handout viene applicato correttamente solo dopo conferma.
````

---

## 4. PROMPT C — Modalità MASTER

````markdown
# CONTESTO
Le fondamenta del Prompt A sono presenti. Costruisci l'esperienza del Dungeon Master in entrambi i progetti, riusando il tracker di combattimento esistente (`combattimento.html` / `js/views/combattimento.js`, stato in `GrimorioDB.getCombatState()`) e la panoramica party (`party.html` / `js/views/party.js`).

# NAVIGAZIONE MASTER
**Campagna · Party · Incontri · Bestiario & PNG · Iniziativa · Note DM · Sync** (+ Impostazioni).
- Android smartphone: Bottom Nav (`Party`, `Iniziativa`, `Incontri`, `Note`, `Altro`); tablet: NavRail/Sidebar con le sezioni raggruppate.
- Le schede dei PG ricevute dai giocatori sono consultabili in sola lettura con azione "Modifica come Master" esplicita.

# FUNZIONI DEDICATE

## C1. Campagne
- CRUD campagne (record `dm` di tipo `campaign`): nome, descrizione, membri (personaggi importati), sessioni con data e riepilogo.
- "Invita giocatori": genera un pacchetto `campaign-invite` (QR, codice, file).
- Campagna attiva selezionabile; tutti i dati Master sono filtrati per `campaignId`.

## C2. Dashboard Party
- Griglia dei PG della campagna con PF, PF temporanei, CA, Percezione passiva, CD incantesimi, condizioni, Concentrazione, Death Saves, slot rimanenti.
- Per ogni PG: "Dati aggiornati al <lastSyncedAt>" con evidenza se più vecchi della sessione corrente.
- Alla ricezione di un `player-sync`: vista **differenze** campo per campo (PF, slot, inventario, PE, livello…) e conferma; mai sovrascritture silenziose. In caso di conflitto prevale il dato con `syncVersion` maggiore, ma il Master può scegliere manualmente.
- Azioni rapide di gruppo esistenti (Riposo Lungo party) mantenute.

## C3. Bestiario & PNG
- Statblock essenziali 5e (record `monster`): nome, taglia/tipo, CA, PF fissi e dado PF (es. `7d8+14`, tirabile), velocità, 6 caratteristiche, TS, sensi, linguaggi, Grado di Sfida e PE, tratti, azioni con bonus di attacco e formula danni (tirabili con il motore esistente `rollDiceExpression`), reazioni, azioni leggendarie.
- Set iniziale di mostri SRD comuni in italiano (es. Goblin, Coboldo, Scheletro, Zombi, Lupo, Orco, Bandito, Gnoll, Ogre, Giovane Drago) inseriti come preset modificabili.
- PNG (record `npc`): nome, ruolo, fazione, luogo, aspetto, motivazioni, **segreti** (solo DM), relazioni, ritratto compresso.

## C4. Costruttore di Incontri (regole 5e)
- Seleziona mostri e quantità; calcola la difficoltà rispetto ai PG della campagna:
  - **Soglie PE per personaggio** (Facile / Medio / Difficile / Letale):
    `1: 25/50/75/100 · 2: 50/100/150/200 · 3: 75/150/225/400 · 4: 125/250/375/500 · 5: 250/500/750/1100 · 6: 300/600/900/1400 · 7: 350/750/1100/1700 · 8: 450/900/1400/2100 · 9: 550/1100/1600/2400 · 10: 600/1200/1900/2800 · 11: 800/1600/2400/3600 · 12: 1000/2000/3000/4500 · 13: 1100/2200/3400/5100 · 14: 1250/2500/3800/5700 · 15: 1400/2800/4300/6400 · 16: 1600/3200/4800/7200 · 17: 2000/3900/5900/8800 · 18: 2100/4200/6300/9500 · 19: 2400/4900/7300/10900 · 20: 2800/5700/8500/12700`
  - **Moltiplicatore per numero di mostri**: 1 → ×1 · 2 → ×1,5 · 3–6 → ×2 · 7–10 → ×2,5 · 11–14 → ×3 · 15+ → ×4.
  - Mostra PE base, PE adattati, soglie del party e un indicatore colorato della difficoltà.
- Salva incontri pronti (record `encounter`) e "Avvia incontro" li carica nel tracker di iniziativa.

## C5. Iniziativa Master (evoluzione del tracker esistente)
- Tiro iniziativa automatico per tutti i mostri (singolo o di gruppo per mostri identici); PG inseriti con il valore comunicato dal giocatore o tirato.
- PF esatti sempre visibili al Master; per ogni combattente toggle `hidden` e selettore `hpVisibility` (`exact` / `descriptor` / `hidden`).
- **Danno multiplo**: seleziona più bersagli, inserisci danno, opzione "TS riuscito = metà danno" per ciascuno.
- **Condizioni con durata**: `conditionDurations` decrementate automaticamente a inizio/fine turno del combattente, con promemoria a schermo quando scadono.
- Contatori per azioni leggendarie e reazioni, azzerati al momento corretto del round.
- Tiri nascosti del Master: non compaiono in nessun pacchetto né nella cronologia pubblica.
- "Pubblica stato incontro": genera un `master-push` con lo stato pubblico filtrato da `sanitizeForPlayers()`.

## C6. Distribuzione ai giocatori
- **Distribuisci PE**: totale dell'incontro (o manuale) diviso tra i PG presenti, con arrotondamento esplicito.
- **Distribuisci bottino**: oggetti e monete assegnati a singoli PG o al bottino condiviso del party (`party.sharedLoot` esistente).
- **Invia handout**: testo, immagine compressa, destinatario (tutti o singolo PG).
- Ogni distribuzione genera pacchetti `master-push` (uno per destinatario o uno "a tutti") dal Sync Center.

## C7. Note DM & preparazione
- Note segrete per sessione, luogo, PNG, fazione (record `dmNote`) con ricerca e tag.
- Checklist di preparazione sessione e ganci di trama con stato (aperto/risolto).
- Tabelle casuali personalizzabili (record `randomTable`, es. `d20` incontri, nomi taverne) con tiro e storico.
- Strumenti rapidi: generatore di nomi semplice, timer di sessione.

## C8. Stampe Master
Usando il motore di stampa esistente: scheda incontro (mostri con statblock compatto e iniziativa), riepilogo sessione, schede PNG.

# CRITERI DI ACCETTAZIONE
- Il calcolo difficoltà riproduce le soglie e i moltiplicatori indicati (verifica con almeno 3 casi: party di 4 PG di livello 3 contro 6 goblin; 1 ogre contro 4 PG di livello 2; 2 lupi contro 3 PG di livello 1).
- Un combattente `hidden` o con `hpVisibility: 'hidden'` non compare mai nello stato pubblico pubblicato.
- Le modifiche ricevute dai giocatori non sono applicate senza conferma del Master.
````

---

## 5. PROMPT D — Integrazioni native Android

````markdown
# CONTESTO
Lavori su `ref/grimorio-android/`. Il bridge `GrimorioAndroidBridge` in `MainActivity.kt` espone oggi: `isAndroidApp`, `exportJson`, `shareJson`, `printDocument`, `setSystemBars`, `setKeepScreenOn`, `haptic`. I prompt A–C hanno introdotto ruoli e pacchetti di sincronizzazione.

# OBIETTIVO
Rendere lo scambio di pacchetti e il cambio ruolo naturali su smartphone e tablet.

## D1. Condivisione testo
- Nuovo `@JavascriptInterface fun shareText(title: String, text: String)` che apre la share sheet di sistema con un codice `GRM1:`.
- Gestione di testo condiviso **verso** Grimorio: intent-filter `ACTION_SEND` con `text/plain`; se il testo inizia con `GRM`, apri direttamente Sync → In arrivo con il pacchetto pronto.

## D2. Apertura file pacchetto
- Intent-filter `ACTION_VIEW` / `ACTION_SEND` per `application/json` e file `.grimorio-pkt.json`; il contenuto viene letto via `ContentResolver` e passato alla WebView con `evaluateJavascript("GrimorioSync.receiveExternal(...)")` (stringa correttamente escapata/JSON-encoded).
- Gestisci sia l'avvio a freddo (`onCreate`) sia l'app già aperta (`onNewIntent`, `launchMode="singleTop"` già presente).

## D3. Scansione QR (opzionale, con fallback sempre attivo)
- Implementa la scansione solo se non rompe la build: preferisci l'API web `BarcodeDetector` + `getUserMedia` quando disponibile nella WebView; in alternativa un metodo nativo `@JavascriptInterface fun scanQr()` che usa un componente di scansione leggero e restituisce il testo via callback JavaScript (`GrimorioSync.onQrScanned(text)`).
- Se aggiungi il permesso `CAMERA`, richiedilo **solo** al momento della scansione (runtime permission) e gestisci il rifiuto con un messaggio e il fallback "Incolla codice".
- Se la scansione non è disponibile, il pulsante "Scansiona QR" è nascosto o disabilitato con spiegazione: "Incolla codice" e "Importa file" restano sempre utilizzabili.

## D4. Scorciatoie e ruolo
- App shortcut statiche (`res/xml/shortcuts.xml`): "Apri come Giocatore", "Apri come Master" (il Master chiede comunque il PIN se impostato).
- Colori di `setSystemBars` leggermente distinti per ruolo (stesso tema, accento diverso) per riconoscere a colpo d'occhio la modalità attiva.

## D5. Aptica per ruolo
- Giocatore: `crit` quando arriva "È il tuo turno" nella Vista Sessione.
- Master: `alert` alla scadenza di una condizione con durata o quando un PG scende a 0 PF in base all'ultimo sync.

# CRITERI DI ACCETTAZIONE
- Ogni nuova chiamata `AndroidBridge.*` nel JavaScript ha il corrispondente metodo `@JavascriptInterface` e un fallback pulito nel browser/PWA.
- Condividere un codice da un'altra app verso Grimorio apre il pacchetto in "In arrivo".
- La build Gradle resta valida (nessun import o permesso inutilizzato, XML validi).
````

---

## 6. PROMPT E — QA, compatibilità e non-divulgazione

````markdown
# RUOLO
Sei un QA Engineer specializzato in app offline-first e in sicurezza delle informazioni tra ruoli.

# CHECKLIST OBBLIGATORIA (entrambi i progetti)
1. **Integrità codice**: nessun errore di sintassi, backtick bilanciati, nessun riferimento `onclick`/`onchange`/`oninput` o `Grimorio*.metodo` a simboli inesistenti; `CORE_ASSETS` di `sw.js` completo e `CACHE_NAME` incrementato; XML Android validi.
2. **Migrazione dati**: partendo da un IndexedDB v1 popolato importando `ref/Backup File Json Database/grimorio-backup-2026-12-10 (1).json`, aprire l'app aggiornata e verificare che tutti i 5 personaggi siano intatti e che i nuovi campi abbiano i default previsti.
3. **Round-trip pacchetti**: generare su Web e decodificare su Android (e viceversa) ciascun tipo: `campaign-invite`, `player-sync`, `master-push`; verificare checksum, idempotenza (seconda importazione rifiutata) e rifiuto di pacchetti di un'altra campagna.
4. **Test di non-divulgazione** (bloccante): per ogni pacchetto destinato ai giocatori, verificare l'assenza di:
   - record `dmNote`, `npc.secrets`, statblock completi dei mostri;
   - combattenti con `hidden: true`;
   - valori numerici di PF per combattenti con `hpVisibility` diverso da `exact`;
   - tiri nascosti del Master.
   E per ogni `player-sync`, l'assenza di `privateNotes` e voci di diario private.
5. **Ruoli e PIN**: in Modalità Giocatore nessuna pagina/route Master raggiungibile da menu, URL o hash; PIN richiesto all'ingresso Master, blocco dopo 5 tentativi, reset funzionante.
6. **Regole 5e**: verifica il calcolatore di difficoltà con i 3 casi indicati nel Prompt C e la divisione dei PE tra i presenti.
7. **UI**: entrambe le modalità su viewport `360×800`, `768×1024`, `1024×768`, `1440×900`; tutti e 6 i temi; `prefers-reduced-motion`; chiusura con `Escape` e tasto Indietro Android; stampa A4 delle pagine esistenti e delle nuove stampe Master.

# REPORT
Tabella con esito di ogni controllo, bug trovati e corretti, file modificati.
````
