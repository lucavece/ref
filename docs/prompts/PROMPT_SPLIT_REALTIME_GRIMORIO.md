# Grimorio v3 — Suite Prompt "Split Master / Player & Tavolo Condiviso in Tempo Reale"

> **Progetti di riferimento (cartella `ref/`)**
> 1. **Grimorio Web (legacy, ruolo commutabile)** — `grimorio-web/*.html`, `grimorio-web/js/{db,roles,sync,dm,grimorio}.js`, `grimorio-web/css/grimorio.css`
> 2. **Grimorio Android** — `grimorio-android/app/build.gradle.kts`, `AndroidManifest.xml`, `MainActivity.kt`, SPA in `app/src/main/assets/www/` (`js/app.js` router `PLAYER_ROUTES`/`MASTER_ROUTES`, `js/rules.js` → `window.Grimorio`, `js/views/*.js`)
> 3. **Suite precedenti** — `docs/prompts/PROMPT_MASTER_GIOCATORI.md` (ruoli, PIN, pacchetti offline `GRM1:`), `PROMPT_UPGRADE_GRIMORIO.md`, `PROMPT_FIX_POST_SIMULAZIONE.md`
>
> **Decisioni di progetto (approvate)**
> - **Monorepo con core condiviso**: `grimorio-core/` + `grimorio-master-web/` + `grimorio-player-web/` + 2 `productFlavors` Android (`master`, `player`).
> - **Connessione ibrida**: server WebSocket Node.js **zero-dipendenze** (`grimorio-server/`, LAN o cloud) + trasporto `BroadcastChannel` (stesso browser, nessun server) + **fallback offline** `GRM1:` / QR / file invariato.
> - `grimorio-web/` resta funzionante come **hub/launcher** e versione classica.

---

## 0. Guida d'uso

| Modalità | Cosa eseguire | Quando |
|---|---|---|
| **Completa** | Master Prompt (§1) che richiama i prompt 1 → 4 | Sessione lunga unica, contesto ampio |
| **Per fasi (consigliata)** | §2 → verifica → §3 → verifica → §4 → §5 | Massimo controllo, test tra le fasi |

Ordine obbligatorio: **Prompt 1 prima di tutto** (core, protocollo realtime, server). **Prompt 4 (QA)** va rieseguito ogni volta che cambia il protocollo `grimorio-rt-v1` o il sanitizer.

---

## 1. MASTER PROMPT (coordinamento)

````markdown
# RUOLO
Sei un Principal Product Engineer e Prompt Architect specializzato in strumenti digitali per **Dungeons & Dragons 5e**
(riferimenti di qualità: D&D Beyond, Foundry VTT, Owlbear Rodeo, Shieldmaiden, Fight Club 5e). Conosci a fondo le regole SRD 5e,
il flusso di una sessione dal lato del Dungeon Master e dal lato del giocatore, e le architetture realtime leggere (WebSocket, BroadcastChannel).

# MISSIONE
Dividi "Il Grimorio" in **due applicazioni distinte che comunicano tra loro**:
- **Grimorio Master** (Web + APK `com.grimorio.app.master`): regia della campagna, stanza live, party live, battaglia + mappa tattica, richieste di tiro, bottino/PE/handout live, atmosfera.
- **Grimorio Player** (Web + APK `com.grimorio.app.player`): il proprio personaggio, tavolo live, iniziativa con avviso di turno, mappa filtrata, risposta ai tiri richiesti, chat/sussurri, richieste di riposo, level-up guidato.
Le due app condividono **un core unico** e una **connessione condivisa** (stanza `GRM-XXXX`).

# INVARIANTI NON NEGOZIABILI
1. **Zero regressioni**: tutte le funzioni attuali restano (scheda, incantesimi/slot, zaino/peso/monete, diario pubblico+privato, sessione/al tavolo,
   campagna, party, incontri 5e, bestiario SRD/PNG, iniziativa/AoE/condizioni, note DM/tabelle/timer, 6 temi, SFX, stampa A4, backup v1/v2, sync `GRM1:`/QR/file, PIN Master).
2. **Retrocompatibilità dati**: backup `grimorio-database` v1/v2 e `grimorio-character` v1 si importano in entrambe le app. Upgrade IndexedDB **non distruttivo**.
   Ogni app web usa un proprio database (`GrimorioMasterDB`, `GrimorioPlayerDB`) con **migrazione automatica una-tantum** dal legacy `GrimorioDB` se vuoto.
3. **Regola d'oro anti-leak**: nessun dato riservato al Master (combattenti `hidden`, PF esatti non pubblici, statblock, note DM, tiri segreti, celle in nebbia di guerra,
   CD segrete) può arrivare ai giocatori. Filtri centralizzati: `GrimorioSync.sanitizeForPlayers()` (incontro) e `GrimorioBattlemap.sanitizeForPlayers()` (mappa),
   applicati **sempre** dal mittente Master **e** riapplicati dal server per i tipi riservati. Il server rifiuta dai Player i tipi riservati al Master.
4. **Zero dipendenze esterne nuove**: server solo con moduli nativi Node (`http`, `fs`, `path`, `crypto`, `os`); nessuna CDN nuova; tutto funziona anche offline.
5. **Parità Web ↔ Android**: stesso protocollo, stessi moduli `realtime.js`/`battlemap.js`/`live.js`; UI adattata (Web: sidebar + drawer; Android: TopBar/BottomNav + bottom sheet).
6. **Design system**: solo CSS custom properties dei 6 temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`), `prefers-reduced-motion`,
   touch target ≥ 44px, ARIA corretti, `Escape`/Indietro chiude overlay, nessun overflow orizzontale da 320px a 1920px.

# ESECUZIONE
1. Prompt 1 — Core condiviso, protocollo realtime, server.
2. Prompt 2 — Split Web (Master + Player) e nuove funzioni.
3. Prompt 3 — Android a due flavor.
4. Prompt 4 — Audit QA, grafica, responsività, anti-leak.
Leggi sempre i file coinvolti prima di modificarli. Codice modulare (nuovi moduli in file dedicati). A fine fase riporta file toccati, funzioni aggiunte, test eseguiti.
````

---

## 2. PROMPT 1 — Core condiviso, protocollo `grimorio-rt-v1`, server

````markdown
# OBIETTIVO
Creare `grimorio-core/` (fonte unica di JS/CSS per le due web app) e `grimorio-server/`.

## 1A. Configurazione per app
- Ogni app definisce PRIMA degli script core `js/app-config.js`:
  `window.GRIMORIO_APP = { role: 'master'|'player', dbName, appName, pages: { scheda, sessione, ... }, otherAppUrl }`.
- `db.js`: `DB_NAME = GRIMORIO_APP.dbName || 'GrimorioDB'`, fallback localStorage per-app. Migrazione una-tantum dal legacy `GrimorioDB`
  (copia `characters`, `campaign`, e `dm` solo per il Master) se il nuovo DB è vuoto e il legacy esiste (`indexedDB.databases()`), flag in localStorage.
- `roles.js`: se `GRIMORIO_APP.role` è definito il ruolo è **bloccato**: niente schermata "Chi sei?"; "Cambia ruolo" porta all'altra app.
  Il PIN Master resta valido nell'app Master.
- `grimorio.js`: navigazione dell'app da `GRIMORIO_APP.pages`; helper `Grimorio.pageHref(id)` al posto degli `index.html` cablati.

## 1B. Protocollo realtime `grimorio-rt-v1`
Envelope (client → server): `{ t: 'hello'|'msg'|'ping', ... }`
- `hello`: `{ room: 'GRM-XXXX', role, name, clientId, characterId?, hostKey? }`
  - Il Master crea la stanza (o la riprende presentando lo stesso `hostKey`). I Player entrano solo in stanze esistenti (`error: room-not-found`).
- `msg`: `{ to: 'all'|'master'|<clientId>|'char:<characterId>', type, payload }`
Server → client: `welcome { clientId, room, peers, snapshot }`, `presence { peers }`, `msg { id, ts, from{clientId,role,name,characterId}, to, type, payload }`, `error { code, message }`, `pong`.

Tipi evento:
| Tipo | Da | A | Scopo |
|---|---|---|---|
| `combat:state` | Master | all | Incontro pubblico (già sanitizzato), snapshot sul server |
| `map:state` | Master | all | Mappa tattica sanitizzata, snapshot sul server |
| `map:token-move` | Player/Master | master | Richiesta spostamento token (validata dal Master) |
| `map:ping` | tutti | all | Ping tattico su cella |
| `roll:request` | Master | all / char | Richiesta TS / prova (abilità, CD opzionale/segreta, vantaggio) |
| `roll:result` | Player | master | Risultato tiro richiesto |
| `roll:announce` | tutti | all | Feed dadi condiviso (Master: solo se "tiri pubblici") |
| `chat:message` | tutti | all / whisper | Chat pubblica e sussurri |
| `loot:push` | Master | all / char | PE, monete, oggetti, handout, condizione, danno |
| `loot:ack` | Player | master | Conferma ricezione |
| `rest:request` / `rest:reply` | Player / Master | master / char | Richiesta riposo breve/lungo + approvazione |
| `char:vitals` | Player | master | PF, PF temp, CA, condizioni, concentrazione, TS morte, slot, ispirazione |
| `char:full-request` / `char:full` | Master / Player | char / master | Scheda completa sanitizzata (`sanitizeCharacterForMaster`) |
| `ambience:cue` | Master | all | Atmosfera (testo + suono) |
| `state:request` | Player | master | Ri-chiede gli snapshot (trasporto locale) |

Regole server: tipi solo-Master = `combat:state, map:state, roll:request, loot:push, rest:reply, char:full-request, ambience:cue`.
Snapshot `combat:state` e `map:state` inviati in `welcome` ai nuovi arrivati. Heartbeat 25s, stanze vuote eliminate dopo 6h, payload max 256 KB.

## 1C. Moduli core nuovi
- `realtime.js` → `GrimorioRealtime`: `connect({ room, server, transport:'auto'|'ws'|'local', name, characterId })`, `disconnect()`, `send(type, payload, to)`,
  `on(type, cb)`, `onStatus(cb)`, `getPeers()`, `getStatus()`, `createRoomCode()`, `buildJoinUrl()`. Riconnessione esponenziale (1s→15s),
  auto-riconnessione al cambio pagina (sessione in localStorage), log feed persistente per stanza (sessionStorage, 60 voci).
  Trasporto `local` = `BroadcastChannel('grimorio-rt-<ROOM>')` con presenza emulata e snapshot forniti dal Master.
- `battlemap.js` → `GrimorioBattlemap`: stato `{cols, rows, cellFt, terrain, fogEnabled, revealed[], walls[], tokens[], aoe[], playerMoveLocked}`,
  `render(container, state, opts)` SVG responsive con pointer events (drag token, pennello nebbia/muri, AoE sfera/cono/cubo/linea, righello in metri),
  `syncTokensFromCombat(state, combat)`, `sanitizeForPlayers(state)`.
- `live.js` → `GrimorioLive`: chip stanza nella sidebar, pannello connessione (crea/entra, QR con link di invito), drawer **Feed & Chat**,
  gestori globali (richieste di tiro, bottino, turno, riposo, atmosfera), sincronizzazione automatica vitali (Player) e stato incontro (Master).
- `sync.js`: estrarre `applyMasterPayload(character, payload)` riusato da pacchetti offline e `loot:push` live.
````

---

## 3. PROMPT 2 — Split Web App e nuove funzioni per ruolo

````markdown
# OBIETTIVO
Creare `grimorio-master-web/` e `grimorio-player-web/` che caricano solo `../grimorio-core/**` + il proprio `js/app-config.js`.

## 2A. Grimorio Master Web
Pagine: `index.html` (**Regia Live**, nuova), `dm-campagna.html`, `party.html`, `combattimento.html`, `dm-incontri.html`, `dm-bestiario.html`,
`dm-note.html`, `scheda.html`, `incantesimi.html`, `inventario.html`, `sync.html`, `archivio.html`.
Nuove funzioni:
1. **Regia Live**: crea/riprendi stanza `GRM-XXXX`, QR + link d'invito, giocatori connessi con vitali live (PF, CA, condizioni, concentrazione, TS morte),
   "Importa scheda completa" via `char:full-request`.
2. **Richieste di tiro**: TS/Prova/Attacco libero, CD visibile o segreta, vantaggio/svantaggio, a tutti o a un PG; tabellone risultati (successo/fallimento).
3. **Bottino live**: PE, monete, oggetti, handout, condizione o danno a tutti/un PG con conferma di ricezione.
4. **Coda richieste di riposo** con Approva/Rifiuta; **Atmosfera** (cue testuali + suono) verso il tavolo.
5. **Battaglia live**: ogni salvataggio del tracker pubblica `combat:state` sanitizzato; i PG ricevono avviso di turno.
6. **Mappa tattica** in `combattimento.html`: griglia, token dall'iniziativa, nebbia di guerra, muri, AoE, righello, blocco movimento giocatori.
7. **Tiri segreti**: per default i tiri del Master non vanno nel feed; interruttore "Tiri pubblici".

## 2B. Grimorio Player Web
Pagine: `index.html` (scheda), `sessione.html` (**Tavolo Live**), `incantesimi.html`, `inventario.html`, `diario.html`, `sync.html`, `archivio.html`.
Nessun file/pagina DM. Nuove funzioni:
1. **Entra al tavolo** con codice/QR/link `?room=GRM-XXXX&server=...`.
2. **Iniziativa live** con banner "È il tuo turno!" (+ suono + vibrazione) e preavviso "Sei il prossimo".
3. **Mappa tattica filtrata**: muovi il tuo token se il Master lo consente, ping tattico.
4. **Richieste di tiro** in un tocco con il modificatore corretto calcolato dalla scheda; vantaggio/svantaggio.
5. **Feed dadi & chat** (pubblico / sussurro al Master), **Richiedi riposo**, **Bottino** con Accetta, handout in archivio.
6. **Level-up guidato**: PF (media o tiro + COS), Dadi Vita, competenza, slot per incantatori pieni/mezzi/patto, avviso automatico quando PE ≥ soglia.
7. Vitali sincronizzati automaticamente al Master a ogni modifica della scheda.

## 2C. Hub
`grimorio-web/index.html` mostra un banner con i collegamenti alle due nuove app (versione classica invariata).
````

---

## 4. PROMPT 3 — Android a due flavor

````markdown
# OBIETTIVO
Un solo progetto `grimorio-android/`, due APK installabili affiancati.
1. `app/build.gradle.kts`: `flavorDimensions += "role"`; `master` (`applicationIdSuffix ".master"`, `app_name` "Grimorio Master", `APP_ROLE "master"`),
   `player` (`.player`, "Grimorio Player", `APP_ROLE "player"`). Rimuovi `app_name` da `strings.xml` (ora `resValue`).
2. `MainActivity.kt`: `AndroidBridge.getAppFlavorRole()`, `getLocalIpAddress()`, `vibrate(ms)`; `mixedContentMode = MIXED_CONTENT_ALWAYS_ALLOW`
   (necessario per `ws://` LAN dalla origine `https://appassets.androidplatform.net`); ruolo impostato prima del primo render.
3. `AndroidManifest.xml`: `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `VIBRATE`, `android:networkSecurityConfig="@xml/network_security_config"`.
4. SPA: includi `realtime.js`, `battlemap.js`, `live.js` (copie identiche del core); `roles.js` blocca il ruolo dal flavor; `app.js` monta chip Live nella TopBar,
   drawer Feed & Chat come bottom sheet; `views/sessione.js` (Tavolo Live + mappa), `views/combattimento.js` (pubblicazione live + mappa),
   `views/party.js` (vitali live + richieste tiro/bottino).
5. Shortcut launcher: solo quello del proprio ruolo per ciascun flavor.
````

---

## 5. PROMPT 4 — Audit finale QA, grafica, responsività, anti-leak

````markdown
# CHECKLIST (tutto deve passare)
1. **Integrità**: ogni `href`/`src` locale di `grimorio-master-web`, `grimorio-player-web`, `grimorio-web`, Android `www` esiste; nessun riferimento a pagine DM nel Player.
2. **Sintassi**: tutti i `.js` analizzati senza errori (Node `--check`); JSON/XML validi.
3. **Server**: test automatico con due client WebSocket reali: creazione stanza, join, presenza, relay, whisper, snapshot al join, rifiuto tipi riservati dai Player,
   `room-not-found`, hostKey errato rifiutato, frame grandi (>64KB) gestiti.
4. **Anti-leak**: test unitari su `sanitizeForPlayers` (incontro e mappa): combattenti `hidden` assenti, PF esatti solo con `hpVisibility: 'exact'`,
   token in nebbia rimossi, muri in nebbia rimossi.
5. **Flusso live end-to-end** (Master + Player in due schede): crea stanza → entra → incontro → turno → richiesta TS → risposta → mappa/token → chat/sussurro → bottino → riposo.
6. **Grafica**: 6 temi su Regia, Tavolo, Combattimento; contrasto AA; focus visibile.
7. **Responsività**: 360, 390, 768, 1024, 1440 px; drawer e mappa senza overflow; touch target ≥ 44px.
8. **Console**: zero errori su ogni pagina di entrambe le app.
````
