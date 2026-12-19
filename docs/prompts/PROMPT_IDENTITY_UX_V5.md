# Grimorio v5 — Suite Prompt "Identità Giocatore (`PLR-XXXX`), Schede Univoche, Interazioni Live & Restyling Grafico"

> **Contesto di partenza (Monorepo v4 in `ref/`)**
> - `grimorio-core/`: `js/{db,roles,sync,dm,grimorio,realtime,battlemap,live}.js`, `js/vendor/qr-svg.js`, `css/grimorio.css`
> - `grimorio-server/`: `server.js` (HTTP + WebSocket RFC 6455 `grimorio-rt-v1`, `/api/server-info`), `Avvia-Grimorio-Tavolo.bat`
> - `grimorio-master-web/` & `grimorio-player-web/`: due Web App separate con DB isolati
> - `grimorio-android/`: `MainActivity.kt`, `GrimorioLanServer.kt`, `GrimorioWsClient.kt`, 2 `productFlavors` (`master`, `player`) e SPA in `assets/www/`
>
> **Obiettivo v5**: introdurre l'**univocità crittografica/seriale delle schede** (`sheetUid`) e il **riconoscimento personale di ogni Giocatore tramite Codice Personale (`PLR-XXXX`)** con isolamento stretto lato Player (accesso **esclusivamente** alle proprie schede, mai a quelle del resto del party) e accesso completo sempre garantito al Master; potenziare le interazioni dal vivo Master ↔ Player e rifinire la grafica con icone vettoriali SVG resilienti al 100% offline.

---

## 0. Guida d'uso

| Modalità | Cosa eseguire | Quando |
|---|---|---|
| **Completa** | Master Prompt (§1) → esegue in ordine i Moduli 1 → 4 | Evoluzione end-to-end completa |
| **Per fasi (consigliata)** | §2 Modulo 1 → verifica → §3 Modulo 2 → §4 Modulo 3 → §5 Modulo 4 | Controllo granulare tra le fasi |

---

## 1. MASTER PROMPT (coordinamento)

````markdown
# RUOLO
Sei un Principal Product Engineer, Security Architect & UI Designer specializzato in applicazioni **Dungeons & Dragons 5e** (Web + Android). Conosci a fondo il flusso reale di una campagna al tavolo, il controllo accessi tra Master e Giocatori e il design editoriale fantasy ad alto contrasto.

# MISSIONE
Potenzia **Il Grimorio** (Web + Server + Android) su tre pilastri:
1. **Schede Univoche & Accesso Personale tramite Codice Giocatore (`PLR-XXXX`)**:
   - Ogni scheda ha un seriale univoco immutabile (`sheetUid`: `SH-XXXX-XXXX`) e un proprietario (`ownerCode`: `PLR-XXXX`, `ownerName`).
   - Il **Giocatore** si identifica con il proprio Codice Personale `PLR-XXXX` (o scansionando la **Tessera Giocatore QR** del Master `GRMPLR:...`) e ha accesso **esclusivamente** alle proprie schede. Le schede degli altri membri del party non devono mai comparire nel selettore, nell'archivio, nei backup importati o via WebSocket.
   - Il **Master** mantiene sempre accesso completo a **tutte** le schede del party, assegna/riassegna i codici `PLR-XXXX`, stampa/condivide le **Tessere Giocatore** e, quando un giocatore si collega alla Stanza Live, lo riconosce automaticamente dal codice personale consegnandogli **solo** le sue schede.
2. **Interazioni Avanzate Master ↔ Player**:
   - **Auto-consegna schede al join** (`char:assign-sheets` strettamente indirizzato al singolo `clientId`, MAI broadcast `'all'`).
   - **Iniziativa Live Automatica**: i tiri iniziativa dei giocatori aggiornano e ordinano in tempo reale il Tracker di Combattimento del Master.
   - **Fine Turno ⏭** dal Player verso il Master + **Segnali discreti al tavolo** (`✋ Reazione!`, `❓ Domanda al DM`) + **Riepilogo Prove di Gruppo** (`✅ X/Y superati`).
3. **Salto Grafico & Icone 100% Offline**:
   - Sistema automatico di **fallback SVG inline** per le icone Material Symbols così da eliminare definitivamente sigle spezzate (`fo`, `wi`, `sv`) quando si gioca offline in Wi-Fi locale senza Internet.
   - Restyling *Editorial Fantasy* su tutti i 6 temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`) con micro-interazioni, badge identità `PLR-XXXX`, tessere giocatore e animazioni rispettose di `prefers-reduced-motion`.

# INVARIANTI NON NEGOZIABILI
1. **Isolamento Player inviolabile**: in modalità Player, `GrimorioDB.getAllCharacters()`, `getCharacter(id)`, `saveCharacter()`, `exportDatabaseJson()` e `importJsonPayload()` devono applicare lo scope su `ownerCode === activePlayerCode`.
2. **Accesso Master totale**: il Master non è mai limitato dallo scope `ownerCode`.
3. **Zero broadcast di schede altrui**: il server (`server.js` e `GrimorioLanServer.kt`) rifiuta `char:assign-sheets` se `to === 'all'`.
4. **Retrocompatibilità v1/v2/v3/v4**: backup precedenti si importano senza perdita; nuove proprietà sempre opzionali con default sicuri.
5. **Zero dipendenze esterne nuove**: 100% JavaScript vanilla, CSS nativo, Node.js core e Kotlin puro.
````

---

## 2. MODULO 1 — Identità Giocatore (`PLR-XXXX`), Univocità (`sheetUid`) & Isolamento DB

````markdown
# OBIETTIVO
Creare `grimorio-core/js/identity.js` e potenziare `grimorio-core/js/db.js`.

## 1A. Modulo Identità (`grimorio-core/js/identity.js` → `GrimorioIdentity`)
- `generatePlayerCode()` → `PLR-XXXX` (alfabeto leggibile senza `0/O/1/I`).
- `generateSheetUid()` → `SH-XXXX-XXXX`.
- `normalizePlayerCode(raw)` / `isValidPlayerCode(code)` (accetta anche 4 caratteri nudi → `PLR-XXXX`).
- `encodePlayerCard(playerCode, ownerName, liveInvite?)` → `GRMPLR:PLR-XXXX|Nome` (o `GRMPLR:PLR-XXXX|Nome|GRMLIVE:...`).
- `parsePlayerCard(raw)` → riconosce `GRMPLR:...`, `PLR-XXXX` o URL con `?playerCode=PLR-XXXX`.
- Storage locale Player (`localStorage['grimorio_player_identity_v1']`): `{ code, name }`.
- **Gate "Identificati al Tavolo"** (`ensurePlayerIdentity()`): se nell'app Player non c'è ancora un `PLR-XXXX` attivo, mostra overlay tematizzato con:
  1. Inserimento del codice personale `PLR-XXXX` (o Tessera `GRMPLR:...`) ricevuto dal Master + pulsante **📷 Scansiona Tessera QR**.
  2. Pulsante **"Genera il mio Codice Personale"** per chi crea schede offline prima di unirsi a un Master.
- **Modale "Tessera Giocatore & Proprietario"** (`openAssignOwnerModal(charId, onUpdated)`, lato Master):
  - Mostra `sheetUid` della scheda, selettore codici `PLR-XXXX` già esistenti nel party oppure genera un nuovo `PLR-XXXX`, campo Nome Giocatore.
  - Genera e mostra la **Tessera Giocatore** con QR combinato (`GRMPLR:` + eventuale Stanza Live attiva), pulsante **Copia Codice `PLR-XXXX`**, **Condividi Tessera**.

## 1B. Univocità & Isolamento in `grimorio-core/js/db.js`
- Ogni personaggio normalizzato include: `sheetUid` (univoco, rigenerato in `duplicateCharacter()`), `ownerCode: string|null`, `ownerName: string`.
- In modalità **Player**:
  - `getAllCharacters()` ritorna **solo** schede con `ownerCode === activePlayerCode`.
  - `getCharacter(id)` ritorna `null` se la scheda appartiene a un altro `ownerCode`.
  - `saveCharacter(ch)` assegna `ownerCode = activePlayerCode` se mancante e impedisce di modificare una scheda di un altro `ownerCode`.
  - `importJsonPayload(parsed)` su backup multi-scheda (`grimorio-database`) importa **esclusivamente** le schede con `ownerCode === activePlayerCode` (contando le altre come ignorate per privacy); su singola scheda non assegnata permette di reclamarla con il proprio codice.
  - Helper `countUnownedCharacters()` + `claimUnownedCharacters(code, name)` per migrare eventuali schede pre-v5 salvate sullo stesso dispositivo Player.
- In modalità **Master**: accesso completo senza alcun filtro, più helper `assignCharacterOwner(charId, ownerCode, ownerName)` e `getCharactersByOwnerCode(ownerCode)`.
````

---

## 3. MODULO 2 — Protocollo Server, Auto-Consegna Schede & Nuove Interazioni Live

````markdown
# OBIETTIVO
Integrare riconoscimento `playerCode` e nuove interazioni in `server.js`, `GrimorioLanServer.kt`, `realtime.js` e `live.js`.

## 2A. Server (`server.js` & `GrimorioLanServer.kt`)
- `hello` trasporta `playerCode` (validato `^PLR-[A-Z0-9]{4,8}$`), propagato in `peerInfo`.
- Nuovi tipi evento:
  - Master-only: `char:assign-sheets` (RIFIUTATO dal server se `to === 'all'` — solo consegna mirata al singolo `clientId`!).
  - Player → Master: `combat:end-turn`, `table:signal` (`reaction` | `question` | `ready`), `char:request-my-sheets`.

## 2B. Auto-Riconoscimento & Interazioni Live (`realtime.js` & `live.js`)
- **Master**:
  - Al join/presenza di un Player con `playerCode`, cerca automaticamente in `GrimorioDB` tutte le schede con `ownerCode === playerCode` e le invia tramite `char:assign-sheets` solo a quel `clientId` (senza note segrete DM).
  - Verifica anti-spoofing: rifiuta `char:vitals`, `char:full`, `map:token-move` e `combat:end-turn` se il `characterId` appartiene a un altro `ownerCode`.
  - **Iniziativa Live Automatica**: quando riceve `roll:result` per una richiesta `kind === 'init'`, aggiorna automaticamente `init` del combattente nel `combat` DB, riordina per iniziativa e ripubblica `combat:state`!
  - **Fine Turno (`combat:end-turn`)**: notifica immediata al Master con bottone 1-tap **"Avanza Turno"** in Regia/Battaglia.
  - **Segnali Tavolo (`table:signal`)**: badge live visibili al Master (*"✋ Thorin vuole usare una Reazione!"*, *"❓ Lyra ha una domanda"*).
  - **Riepilogo Prove di Gruppo**: mostra conteggio `✅ X/Y Superati` sulle richieste di tiro con CD.
- **Player**:
  - Riceve `char:assign-sheets` → salva solo le proprie schede nel DB locale, imposta la scheda attiva e aggiorna la vista con toast *"Benvenuto! Caricate N schede personali"*.
  - Nel **Tavolo Live**: pulsante **"Fine Turno ⏭"** nel banner *"È IL TUO TURNO!"* + barra segnali rapidi **"✋ Reazione!"** / **"❓ Domanda al DM"**.
````

---

## 4. MODULO 3 — Restyling Grafico & Icone SVG 100% Offline

````markdown
# OBIETTIVO
Garantire grafica impeccabile sia online che completamente offline su tutti i 6 temi.

## 3A. Fallback Icone SVG Offline (`grimorio-core/js/icons.js`)
- Rileva via `document.fonts` se `Material Symbols Outlined` è effettivamente caricato.
- Se offline / font non disponibile, sostituisce automaticamente via `MutationObserver` gli `<span class="material-symbols-outlined">` con SVG inline nitidi (`viewBox="0 0 24 24"`, `currentColor`), coprendo tutte le icone usate in Master, Player e Android.

## 3B. Polish Visivo Editorial Fantasy (`grimorio.css` + Android `app.css`)
- Card Identità Giocatore (`PLR-XXXX`) in sidebar Web e TopBar Android con cambio codice rapido.
- Stile dedicato per **Tessera Giocatore** (`player-pass-card`), badge `sheetUid` + `ownerCode`, barra segnali rapidi (`signal-bar`), banner di turno con pulsazione fluida, bagliore oro su 20 naturale e shake cremisi su 1 naturale, rispettando `prefers-reduced-motion` e touch target ≥ 44px.
````

---

## 5. MODULO 4 — Parità Android & Audit QA Isolamento/Anti-Bug

````markdown
# CHECKLIST OBBLIGATORIA
1. **Isolamento Player (test unitario + E2E)**:
   - Master assegna Thorin a `PLR-M1A2` e Lyra a `PLR-L9K4`.
   - Player 1 (`PLR-M1A2`) entra live → riceve SOLO Thorin; `getCharacter('pg_lyra') === null`; import backup party ignora Lyra/Kael/Sera.
   - Player 2 (`PLR-L9K4`) entra live → riceve SOLO Lyra; `getCharacter('pg_thorin') === null`.
   - Tentativo di invio `char:assign-sheets` a `'all'` rifiutato dal server.
   - Master vede SEMPRE tutte le schede e può riassegnare proprietari in qualsiasi momento.
2. **Interazioni Live**: Iniziativa live auto-sort, Fine Turno ⏭, ✋ Reazione!, Riepilogo Prove di Gruppo.
3. **Icone Offline & Grafica**: 0 ligature rotte anche senza accesso a Google Fonts; 0 overflow su 1440px e 390px; 0 eccezioni console su Web Master, Web Player, Android Master SPA e Android Player SPA.
````
