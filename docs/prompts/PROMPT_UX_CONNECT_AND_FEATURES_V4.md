# Grimorio v4 — Suite Prompt "Connessione Zero-Attrito & Potenziamento Master / Player (Web + Android)"

> **Contesto di partenza (Monorepo v3 in `ref/`)**
> - `grimorio-core/`: `js/{db,roles,sync,dm,grimorio,realtime,battlemap,live}.js`, `js/vendor/qr-svg.js`, `css/grimorio.css`
> - `grimorio-server/`: `server.js` (HTTP + WebSocket RFC 6455 zero-dipendenze, protocollo `grimorio-rt-v1`)
> - `grimorio-master-web/` & `grimorio-player-web/`: due Web App separate con DB e ruoli isolati
> - `grimorio-android/`: wrapper Kotlin `MainActivity.kt` + 2 `productFlavors` (`master`, `player`) + SPA in `app/src/main/assets/www/`
>
> **Obiettivo v4**: rendere il collegamento Master ↔ Player **istantaneo e senza gergo tecnico** (su PC, smartphone e tablet Android), raggiungere la **piena parità di funzioni tra Web e Android**, introdurre strumenti ad alto valore specifici per Master e Giocatore, e garantire **0 bug / 0 leak / 0 errori console**.

---

## 0. Guida d'uso

| Modalità | Cosa eseguire | Quando |
|---|---|---|
| **Completa** | Master Prompt (§1) → esegue in sequenza i moduli 1 → 4 | Evoluzione end-to-end in una sessione |
| **Per fasi (consigliata)** | §2 Modulo 1 → test → §3 Modulo 2 → §4 Modulo 3 → §5 Modulo 4 | Controllo granulare e verifica tra fasi |

---

## 1. MASTER PROMPT (coordinamento)

````markdown
# RUOLO
Sei un Principal Product Engineer & UX Architect specializzato in applicazioni **Dungeons & Dragons 5e** multipiattaforma (Web + Android). Unisci conoscenza profonda del regolamento SRD 5e, UX design per sessioni al tavolo (dove i giocatori non vogliono configurare IP o porte) e ingegneria di rete locale (WebSocket RFC 6455, LAN discovery, WebView Android).

# MISSIONE
Evolvi entrambe le app di **Il Grimorio** (**Master** e **Player**, su **Web** e **Android**) affinché:
1. **Connettersi sia banale quanto inquadrare un QR o incollare un codice**: nessuna porta o URL `ws://` visibile nel flusso principale; auto-rilevamento IP Wi-Fi reale del Master; **codice invito universale `GRMLIVE:`**; **scanner QR da fotocamera in-app**; **server LAN integrato in Kotlin** nell'app Android Master; launcher 1-click su PC.
2. **Master e Player abbiano strumenti dedicati eccellenti e coerenti su Web e Android**:
   - Master: Regia Live & Mappa Tattica anche su Android, Schermo DM Rapido 5e, sfondi/preset mappa tattica, decremento automatico durata condizioni.
   - Player: Azioni/Armi/Incantesimi 1-tap direttamente dal Tavolo Live (con consumo slot e concentrazione), Death Saves live a 0 PF, Macro Dadi rapide, cronologia Tavoli Recenti.
3. **Qualità da produzione**: zero bug, zero link rotti, zero eccezioni in console, zero leak DM → Player, workflow GitHub Actions Android aggiornato ai 2 flavor (`master` e `player`).

# INVARIANTI NON NEGOZIABILI
1. **Zero regressioni**: tutte le funzioni v1/v2/v3 (backup JSON, offline `GRM1:`, 6 temi fantasy, stampa A4, PIN Master, isolamento `grimorio-player-web`) restano integre.
2. **Zero dipendenze esterne nuove**: né `npm install` su server/web né librerie di terze parti in Gradle (solo JDK/Android SDK standard e Web APIs).
3. **Zero-Leak assoluto**: combattenti nascosti, nemici/muri in nebbia di guerra, CD segrete, note DM e tiri segreti non vengono MAI trasmessi ai giocatori.
4. **Accessibilità & Responsività**: touch target ≥ 44px, 0 overflow orizzontale da 360px a 1440px, rispetto di tutti i 6 temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`) e `prefers-reduced-motion`.

# ESECUZIONE
Procedi nell'ordine: Modulo 1 (Connessione Zero-Attrito & Core/Server) → Modulo 2 (Potenziamento Master & Player Web) → Modulo 3 (Android Server LAN, Regia, Mappa & CI) → Modulo 4 (Audit totale, Test E2E e Fix).
````

---

## 2. MODULO 1 — Connessione Zero-Attrito, Codice `GRMLIVE:`, Scanner QR & Core

````markdown
# OBIETTIVO
Eliminare ogni attrito di rete tra Master e Giocatori e potenziare i moduli condivisi in `grimorio-server/` e `grimorio-core/`.

## 1A. Server LAN Smart & Launcher 1-Click (`grimorio-server/`)
- In `server.js`:
  - Aggiungi `GET /api/server-info` (CORS `*`) che ritorna `{ ok: true, port, lanIps, primaryLanIp, wsLanUrl, playerJoinLanUrl, protocol: 'grimorio-rt-v1', roomsCount }`.
  - Questo elimina il bug del QR generato su `localhost`: anche se il Master apre `http://localhost:8765`, il QR e i link di invito punteranno automaticamente all'IP Wi-Fi LAN (`http://192.168.x.x:8765/...`).
- Crea launcher 1-click:
  - `grimorio-server/Avvia-Grimorio-Tavolo.bat` (Windows): verifica Node.js, avvia `server.js` e apre automaticamente `http://localhost:8765/grimorio-master-web/index.html`.
  - `grimorio-server/avvia-grimorio-tavolo.sh` (macOS/Linux): equivalente POSIX.

## 1B. Codice Invito Universale `GRMLIVE:` & Tavoli Recenti (`grimorio-core/js/realtime.js`)
- `refreshServerInfo()`: interroga `/api/server-info` (o `AndroidBridge.getLanServerInfo()` su Android) per conoscere l'IP Wi-Fi reale della stanza.
- `encodeInviteCode()`: genera un codice breve e auto-contenuto:
  - `GRMLIVE:<ROOM>@<host:port>` (per LAN/WebSocket) oppure `GRMLIVE:<ROOM>@local` (per stesso browser).
- `parseInviteInput(raw)`: accetta indistintamente:
  1. Codice compatto `GRMLIVE:GRM-XXXX@192.168.1.20:8765` (o `@local`)
  2. URL completo `http://...?room=GRM-XXXX&server=...`
  3. Codice stanza semplice `GRM-XXXX` (usa il server predefinito / locale)
  e restituisce `{ room, server, transport }`.
- `getRecentRooms()` / `saveRecentRoom()` / `removeRecentRoom()`: salva gli ultimi 3 tavoli in `localStorage` per rientro 1-tap.

## 1C. Modale Connessione Zero-Attrito, Scanner QR Camera, Schermo DM & Macro (`grimorio-core/js/live.js`)
- **Per il Master**:
  - 1 pulsante primario **"Apri Tavolo Live"** (su Android avvia automaticamente il server LAN integrato; su PC usa l'IP LAN rilevato; se offline/file:// propone automaticamente la modalità Stesso Browser).
  - Quando aperto: mostra **QR Grande**, **Codice Invito `GRMLIVE:`**, bottoni **"Condividi Invito"** (Web Share / Android `shareText`), **"Copia Codice"**, **"Copia Link"** e lista live dei giocatori connessi con avviso sonoro all'arrivo di ogni nuovo PG.
  - Opzioni avanzate (server custom/cloud o cambio trasporto) collassate in `<details>`.
- **Per il Giocatore**:
  - Box unico **"Incolla codice invito o codice stanza"** + pulsante **"📷 Scansiona QR"** (scanner fotocamera in-app basato su `navigator.mediaDevices.getUserMedia` + `BarcodeDetector` con chiusura pulita dello stream e gestione permessi/fallback).
  - Lista **Tavoli Recenti** con 1 tap per rientrare subito.
- **Schermo del DM Rapido 5e (`openDmScreenModal`)**: riferimento istantaneo a schede (CD tipiche 5–30, Copertura & Azioni in combattimento, Condizioni SRD 5e, Luce/Caduta/Soffocamento/Viaggio).
- **Macro Dadi Rapide (`openDiceMacrosModal`)**: salva e lancia formule personalizzate per personaggio (es. *Attacco Furtivo 3d6*, *Punizione Divina 2d8*, *Palla di Fuoco 8d6*) con invio live al Feed.

## 1D. Mappa Tattica con Preset & Sfondi Personalizzati (`grimorio-core/js/battlemap.js`)
- Aggiungi 4 preset pronti all'uso (`MAP_PRESETS`: *Taverna*, *Radura nel Bosco*, *Corridoio Dungeon*, *Arena Gladiatoria*) con dimensioni, terreno e muri pre-disegnati.
- Supporta `bgImage` (immagine compressa JPEG max 768px per restare entro il limite payload WS) disegnata come `<image>` sotto la griglia e coperta dalla Nebbia di Guerra nelle celle non rivelate.
````

---

## 3. MODULO 2 — Potenziamento Master & Player Web

````markdown
# OBIETTIVO
Integrare le nuove capacità in `grimorio-master-web/` e `grimorio-player-web/`.

## 2A. Grimorio Master Web
- `index.html` (Regia Live):
  - Pulsante **Schermo DM 5e** nell'header.
  - Card Stanza Live con IP Wi-Fi rilevato, codice `GRMLIVE:`, tasto **Condividi Invito**, QR ad alto contrasto.
  - Feedback sonoro quando un giocatore entra al tavolo.
- `combattimento.html`:
  - Pulsante **Schermo DM 5e** nell'header.
  - Nella Mappa Tattica: selettore **Preset Mappa**, caricamento **Sfondo Immagine** (compresso client-side) e **Rimuovi Sfondo**.
  - **Decremento automatico `conditionDurations`**: ad ogni avanzamento turno, riduce di 1 i round residui delle condizioni del combattente attivo e mostra un toast quando una condizione scade.

## 2B. Grimorio Player Web
- `sessione.html` (Tavolo Live):
  - **Unisciti Rapido inline** (se offline): campo codice `GRMLIVE:` / `GRM-XXXX`, bottone **Unisciti**, bottone **📷 Scansiona QR** e pillole **Tavoli Recenti** direttamente in pagina senza nemmeno aprire la modale!
  - **Azioni & Armi Rapide (1-tap)**: legge `char.actions` e permette di tirare TxC (`1d20 + bonus`) e Danno (`rollDiceExpression`) con un solo clic, annunciando subito al tavolo live.
  - **Incantesimi Rapidi (1-tap)**: mostra trucchetti e incantesimi preparati; cliccando **Lancia** scala automaticamente uno slot disponibile del livello richiesto, attiva la condizione `Concentrazione` se l'incantesimo la richiede, aggiorna i vitali live verso il Master e annuncia il lancio nel Feed!
  - **Death Saves Live a 0 PF**: quando `hp === 0`, mostra automaticamente il pannello Tiri Salvezza contro la Morte (Successi/Fallimenti + bottone 1-tap "Tira TS Morte 1d20" con regole 5e: 20 = 1 PF, 1 = 2 fallimenti, 3 successi = Stabilizzato) sincronizzato live al Master.
  - **Macro Dadi del Personaggio**: pulsanti rapidi personalizzabili (es. `2d6+3`) direttamente nel pannello combattimento.
````

---

## 4. MODULO 3 — Android Server LAN Kotlin, Regia Live, Mappa Master & CI

````markdown
# OBIETTIVO
Portare la controparte Android (`grimorio-android/`) alla piena parità con il Web e permettere a un Master su Android di ospitare stanze Wi-Fi senza PC.

## 3A. Server LAN Integrato in Kotlin (`GrimorioLanServer.kt`)
- Nuovo file `app/src/main/java/com/grimorio/app/GrimorioLanServer.kt`:
  - Usa solo librerie standard JVM (`java.net.ServerSocket`, `java.security.MessageDigest`, `org.json.JSONObject`, thread pool).
  - Implementa il protocollo `grimorio-rt-v1` (RFC 6455 handshake, frame fino a 256 KB, stanze `GRM-XXXX`, `hostKey`, `welcome` + snapshot `combat:state`/`map:state`, `presence`, blocco tipi solo-Master dai Player, ping/pong).
- In `MainActivity.kt`:
  - Esponi in `GrimorioAndroidBridge`: `startLanServer(port: Int): String`, `stopLanServer(): Boolean`, `getLanServerInfo(): String` (attivo solo per `BuildConfig.APP_ROLE == "master"`).
  - Gestisci `onDestroy()` chiudendo il server in modo pulito.
  - Aggiungi `WebChromeClient.onPermissionRequest` per autorizzare la fotocamera (QR scanner) previa richiesta runtime `Manifest.permission.CAMERA`.
  - In `handleIncomingIntent`: riconosci anche codici `GRMLIVE:...` condivisi da WhatsApp/Telegram per aprire subito il join!
- In `AndroidManifest.xml`: aggiungi `<uses-permission android:name="android.permission.CAMERA" />` e `<uses-feature android:name="android.hardware.camera" android:required="false" />`.

## 3B. Parità SPA Android (`assets/www/`)
- Copia i moduli aggiornati `realtime.js`, `battlemap.js`, `live.js` in `assets/www/js/`.
- Crea `assets/www/js/views/dm-regia.js` (**Regia Live Master** touch-friendly su Android) e impostala come prima tab di `MASTER_ROUTES` in `app.js`.
- Integra la **Mappa Tattica Master** in `views/combattimento.js`.
- Potenzia `views/sessione.js` con **Unisciti Rapido (`GRMLIVE:` + QR)**, **Azioni/Incantesimi 1-tap**, **Death Saves a 0 PF** e **Macro Dadi**.
- Aggiorna `index.html` e `sw.js` (`CACHE_NAME = 'grimorio-android-v6'`).

## 3C. CI GitHub Actions (`grimorio-android/.github/workflows/android-apk.yml`)
- Compila entrambi i flavor (`gradle assembleMasterDebug assemblePlayerDebug --stacktrace`) e carica entrambi gli artifact (`grimorio-master-debug.apk` e `grimorio-player-debug.apk`).
````

---

## 5. MODULO 4 — Audit Finale, Test E2E & Zero Bug

````markdown
# VERIFICHE OBBLIGATORIE
1. **Audit Statico**: 100% file JS esterni + inline privi di errori sintattici; 100% link/asset locali e `sw.js` esistenti; 0 leak DM in `grimorio-player-web/`; XML/JSON/Gradle/Kotlin validi.
2. **Test Unitari & Server**: `GET /api/server-info` valido, `encodeInviteCode` / `parseInviteInput` su tutti i formati (`GRMLIVE:`, URL, `GRM-XXXX`), anti-leak su `bgImage`/nebbia/combattenti nascosti, protocollo WebSocket completo.
3. **Test E2E Chrome Headless**:
   - Master apre stanza → ottiene `GRMLIVE:` → Player incolla `GRMLIVE:` nel box Unisciti Rapido → connessione `online` in 1 tap.
   - Master apre Schermo DM 5e, carica un preset Mappa Tattica, decrementa durata condizioni.
   - Player usa Azione 1-tap, lancia Incantesimo 1-tap (slot scalato + concentrazione attiva), testa Death Saves a 0 PF, crea e lancia una Macro Dado.
   - 0 eccezioni runtime in console; 0 overflow orizzontale su 1440px, 768px, 390px su tutte le viste principali.
````
