# PROMPT ESEGUIBILE v6 — Il Grimorio (D&D 5e): Ecosistema Completo, Interazioni Live & Verifica Zero-Bug

> **Uso**: Questo documento è una suite eseguibile in **6 moduli** progettata per far evolvere il monorepo **Il Grimorio** (`grimorio-core/`, `grimorio-master-web/`, `grimorio-player-web/`, `grimorio-server/`, `grimorio-android/`) senza dipendenze esterne, mantenendo isolamento `PLR-XXXX` rigoroso, retrocompatibilità JSON v1/v2 e parità Web + Android.

---

## MODULO 1 — Ruolo, Contesto & Invarianti Architetturali

Agisci come **Principal Full-Stack Architect, Senior Android/Web Engineer e Game Designer esperto di D&D 5e**.
Stai evolvendo **Il Grimorio**, un monorepo 100% offline/LAN per tavoli Dungeons & Dragons 5e composto da:
- `grimorio-core/`: CSS, temi (6 temi fantasy), `db.js`, `dm.js`, `grimorio.js`, `identity.js`, `live.js`, `battlemap.js`, `icons.js`, `demo-campaigns.js`.
- `grimorio-master-web/`: Regia Live (`index.html`), Combattimento & Battlemap (`combattimento.html`), Campagna (`dm-campagna.html`), Incontri & Bestiario (`dm-incontri.html`), Note Segrete (`dm-note.html`), Archivio (`archivio.html`), Scheda/Incantesimi/Inventario/Diario.
- `grimorio-player-web/`: Scheda Personale (`index.html`), Tavolo Live (`sessione.html`), Incantesimi (`incantesimi.html`), Inventario (`inventario.html`), Diario (`diario.html`).
- `grimorio-server/`: Server LAN Node.js (`server.js`) con WebSocket RFC 6455 e HTTP statico zero-dipendenze.
- `grimorio-android/`: App Android nativa (Kotlin `MainActivity.kt`, `GrimorioLanServer.kt`, `GrimorioWsClient.kt`) + PWA in `app/src/main/assets/www/` con Service Worker.

### Invarianti Non Negoziabili
1. **Zero dipendenze esterne**: nessuna CDN, nessun font esterno obbligatorio, nessun pacchetto npm/Gradle aggiunto. Tutto funziona offline, da `file://`, da server LAN e da Android WebView.
2. **Isolamento `PLR-XXXX` & Zero-Leak**:
   - Ogni giocatore accede solo alle schede assegnate al proprio `PLR-XXXX` (o create da lui).
   - Il server non fa MAI broadcast di `char:assign-sheets` verso `'all'`.
   - Nessuna nota segreta del Master (`dmNotes`, campi `secret`, nebbia di guerra, mostri nascosti) deve mai raggiungere i client Player.
   - Gli scambi P2P tra compagni (`trade:offer` / `trade:reply`) sono instradati solo al singolo `targetClientId` scelto, senza mai esporre le schede altrui.
3. **Retrocompatibilità 100%**: tutti i backup JSON v1/v2 esistenti e le 4 campagne di prova (5 giocatori × 3 PG) devono continuare a caricarsi e migrarsi in modo trasparente.
4. **Parità Web + Android**: ogni nuovo modulo core, icona SVG, stile CSS e flusso funzionale va portato anche in `grimorio-android/app/src/main/assets/www/` aggiornando `sw.js` (`grimorio-android-v10`).
5. **Icone 100% offline SVG**: ogni `<span class="material-symbols-outlined">nome</span>` usata nel progetto deve esistere in `icons.js` (0 icone fallback `⊙`).

---

## MODULO 2 — Compendio SRD 5e Offline, Risorse di Classe & Wizard PG

### 2.1 Nuovo Modulo `grimorio-core/js/compendium.js` (`window.GrimorioCompendium`)
Implementa un compendio SRD 5e in italiano completamente offline contenente:
- **50+ Incantesimi SRD 5e (Livelli 0–5)**: nome, livello, scuola, tempo di lancio, gittata, componenti, durata, `concentration`, `ritual`, `dice` (es. `8d6`, `1d10`, `1d8+mod`), `classes` e descrizione sintetica chiara.
- **30+ Oggetti, Armi, Armature & Pozioni SRD 5e**: nome, categoria (`arma`, `armatura`, `pozione`, `attrezzatura`, `magico`), `qty`, `weight`, `priceGp`, proprietà/danno/CA, descrizione, `equipped` default.
- **4 Preset Bottega/Mercante**:
  1. *Fabbro & Armeria della Forgia*
  2. *Alchimista & Erboristeria*
  3. *Emporio dell'Avventuriero*
  4. *Bottega Arcana & Pergamene*
- **Template delle 12 Classi 5e** (*Barbaro, Bardo, Chierico, Druido, Guerriero, Ladro, Mago, Monaco, Paladino, Ranger, Stregone, Warlock*) con Dado Vita (`d6..d12`), Tiri Salvezza competenti, Caratteristica da incantatore, formula CA suggerita, slot incantesimo per livello e **Risorse di Classe** (`Ira`, `Ispirazione Bardica`, `Incanalare Divinità`, `Forma Selvatica`, `Azione Impetuosa` + `Recuperare Energie`, `Attacco Furtivo`, `Recupero Arcano`, `Punti Ki`, `Imposizione delle Mani`, `Punti Stregoneria`, `Slot Patto`).
- **Bonus Razziali 5e** (*Umano, Elfo, Nano, Halfling, Dragonide, Gnomo, Mezzelfo, Mezzorco, Tiefling*).
- **Generatore Tesori & Bottini 5e per Fascia GS** (`generateTreasure(tier)` per `0-4`, `5-10`, `11-16`, `17+`): genera monete (MR/MA/MO/MP), gemme/oggetti d'arte, e eventuale oggetto magico/pozione coerente con la fascia.

### 2.2 Risorse di Classe & Riposo Automatico (`db.js`, `grimorio.js`)
- Estendi `normalizeCharacter()` in `db.js` con `classResources: [{ id, name, current, max, reset: 'short' | 'long' }]` (default `[]`, retrocompatibile).
- Aggiungi `getPublicQuests()` / `savePublicQuests(list)` in `db.js` per persistere la bacheca missioni sincronizzata dal Master anche in modalità offline.
- Aggiorna `triggerRest(type)` in `grimorio.js`:
  - `short` → ricarica automaticamente tutte le `classResources` con `reset === 'short'`.
  - `long` → ricarica automaticamente tutte le `classResources` (`short` e `long`).

### 2.3 Wizard Guidato Creazione PG 5e (`grimorio.js`)
Potenzia `openCreateCharacterModal()` con un Wizard rapido D&D 5e:
- Campi base: Nome, Razza (select con bonus razziali applicabili), Classe (select dalle 12 classi SRD), Livello (1–20), Background, Allineamento, Codice Giocatore (`ownerCode`, solo lato Master).
- Selettore Caratteristiche rapido: **Standard Array (15, 14, 13, 12, 10, 8)** applicato automaticamente per priorità di classe in 1 clic, oppure **Tira 4d6 (scarta il più basso)** con riepilogo tiri, oppure manuale.
- Calcolo automatico di PF Max, CA base, Dado Vita, Tiri Salvezza competenti, Slot incantesimo iniziali e Risorse di Classe del livello scelto.

---

## MODULO 3 — Nuove Interazioni Real-Time Master ↔ Player (`server.js`, `GrimorioLanServer.kt`, `live.js`)

Estendi il protocollo live (WebSocket + BroadcastChannel + Android LAN) con **7 nuove attività da tavolo**:

1. **Sondaggio / Bivio Live del Party (`poll:open`, `poll:vote`, `poll:close`)**:
   - Master crea una domanda con 2–4 opzioni (es. *"Dove va il party?"*).
   - I Player vedono la card sondaggio live in `sessione.html` e votano 1-tap; Master e Player vedono le barre percentuali e il conteggio in tempo reale; il Master può chiudere il sondaggio proclamando l'opzione vincente nel feed.
2. **Bottega / Mercante Live (`shop:open`, `shop:buy`, `shop:close`)**:
   - Master sceglie uno dei 4 preset SRD (o aggiunge articoli custom) e un moltiplicatore prezzi (`0.8×`, `1×`, `1.25×`, `1.5×`), quindi apre la bottega al tavolo.
   - I Player vedono il listino con i prezzi aggiornati e il proprio saldo in MO; cliccando **Acquista**, il sistema verifica il saldo, scala le MO (convertendo/gestendo monete in sicurezza), aggiunge l'oggetto nello Zaino, sincronizza i vitali e invia la ricevuta `shop:buy` al Master.
3. **Clessidra / Timer Scena Condiviso (`timer:sync`)**:
   - Master avvia un conto alla rovescia (30s, 60s, 2m, 5m o custom + etichetta scena) oppure lo mette in pausa/azzera.
   - Tutti i dispositivi mostrano una barra conto alla rovescia sincronizzata via timestamp `endsAt` (zero drift) con campanello sonoro allo scadere.
4. **Azione Diretta Master su PG Live (`char:apply-effect`)**:
   - Dalla Regia Live o dal Tracker Combattimento, il Master può inviare a uno specifico PG connesso:
     - ✨ **Concedi / Rimuovi Ispirazione Eroica**
     - ❤️‍🩹 **Applica Danno o Cura** (es. `-12 PF` o `+10 PF`, rispettando PF temporanei e innescando automaticamente il **Tiro Salvezza su Costituzione per Concentrazione** se il PG è concentrato!)
     - 🎭 **Aggiungi / Rimuovi Condizione** (es. *Avvelenato*, *Prono*, *Paralizzato*).
5. **Scambio P2P Oggetti & Monete tra Compagni (`trade:offer`, `trade:reply`)**:
   - Un Player seleziona un compagno connesso al tavolo (lista presenze pubbliche senza schede!), sceglie un oggetto dal proprio zaino e/o un importo in MO e invia la proposta.
   - `server.js` e `GrimorioLanServer.kt` inoltrano `trade:offer` / `trade:reply` esclusivamente al `targetClientId` indicato.
   - Il destinatario riceve un banner/modale **Accetta / Rifiuta**: all'accettazione, lo scambio si finalizza atomicamente su entrambi i dispositivi con log nel feed live.
6. **Bacheca Missioni Condivisa (`quest:sync`)**:
   - Il Master gestisce le missioni della campagna (titolo, committente, stato `attiva`/`completata`/`fallita`, obiettivi spuntabili, nota segreta DM) e le sincronizza con 1 clic ai Player escludendo rigorosamente ogni nota segreta.
7. **Handout Illustrati (`handout:push`)**:
   - Estende l'invio Handout con caricamento immagine locale (compressa via canvas HTML5 a DataURL ≤ 120 KB), anteprima e lightbox cliccabile sia su Master che su Player.

---

## MODULO 4 — Strumenti Master di Combattimento & Campagna + Miglioramenti Player

1. **Statblock & Attacchi 1-Tap del Mostro nel Combattimento** (`grimorio-master-web/combattimento.html` & Android `views/combattimento.js`):
   - Quando il turno attivo appartiene a un Mostro collegato al Bestiario (`statblockId`), il pannello *Azioni Rapide* mostra la scheda compatta del Mostro (CA, PF, Velocità, Caratteristiche, Tratti, Azioni Leggendarie) e pulsanti 1-tap per ogni attacco/azione (parsificando bonus tiro per colpire e formula danni) che rispettano il toggle **Tiri Nascosti DM** e scrivono nel Combat Log.
   - Su ogni combattente PG collegato al tavolo live, pulsanti rapidi per inviare **Danno/Cura/Condizione** e **Ispirazione** direttamente al dispositivo del giocatore.
2. **Generatore Tesori 5e** (accessibile dalla Regia Live e da `dm-campagna.html`):
   - Scegli fascia GS (0–4, 5–10, 11–16, 17+), genera monete/gemme/oggetti magici e distribuiscili al party in 1 clic tramite `loot:drop`!
3. **Bacheca Missioni** in `dm-campagna.html` (Master) e in `diario.html` + `sessione.html` (Player).
4. **Compendio SRD 1-Clic**:
   - Pulsante **«+ Dal Compendio 5e»** in `incantesimi.html` (Master & Player + Android) con filtro ricerca, livello e classe.
   - Pulsante **«+ Dal Compendio 5e»** in `inventario.html` (Master & Player + Android) con filtro ricerca e categoria.
5. **Card Risorse di Classe**:
   - Visibile nella Scheda Personaggio (`scheda.html` Master, `index.html` Player, Android `views/scheda.js`) e nel pannello rapido di `sessione.html` con pallini/stepper 1-tap e aggiunta risorsa personalizzata.

---

## MODULO 5 — Battlemap Tattica v2 (`battlemap.js`)

Evolvi `grimorio-core/js/battlemap.js` (e copia sincronizzata su Android) mantenendo il formato retrocompatibile:
- **Taglia Token (`size: 1 | 2 | 3`)**: supporto completo a creature Medie (`1×1`), Grandi (`2×2`) ed Enormi (`3×3`), con rendering scalato sulla griglia, hitbox multi-cella e selettore taglia rapido nel pannello token del Master.
- **Strumento Porta (`door`)**: celle porta (`doors: { "x,y": { open: boolean } }`); il Master piazza una porta con un clic e cliccando di nuovo su una porta esistente ne inverte lo stato aperta/chiusa (chiusa = barra spessa ambra/marrone che blocca il movimento; aperta = varco verde attraversabile).
- **Strumento Terreno Difficile (`difficult`)**: celle marcate in `difficult: ["x,y", ...]` con pattern visivo diagonale ambra.
- **Zoom Tattico (`0.75×`, `1×`, `1.25×`, `1.5×`)**: controlli `-` / `100%` / `+` sulla barra Battlemap per tablet e smartphone.
- **Zero-Leak garantito**: `sanitizeForPlayers()` oscura porte e terreno difficile coperti da Nebbia di Guerra e non espone mai token nascosti.

---

## MODULO 6 — Parità Android & Audit Zero-Bug Grafico e Funzionale

1. **Sincronizzazione Android**:
   - Copia tutti i moduli aggiornati in `grimorio-android/app/src/main/assets/www/js/` (`compendium.js`, `db.js`, `dm.js`, `battlemap.js`, `live.js`, `grimorio.js`, `icons.js`) e aggiorna `css/app.css`, `index.html` (inclusione `compendium.js`), viste `views/dm-regia.js`, `views/combattimento.js`, `views/sessione.js`, `views/incantesimi.js`, `views/inventario.js`, `views/scheda.js`, `views/dm-campagna.js`, `views/diario.js`, e `sw.js` (`grimorio-android-v10`).
2. **Checklist di Verifica Obbligatoria (Zero Bug)**:
   - **Audit Statico**: `0` errori di sintassi su tutti i file JS e script inline HTML, `0` link locali rotti, `0` icone SVG mancanti in `icons.js`, `0` leakage DM lato Player, sintassi Kotlin bilanciata.
   - **Test Unitari**: Compendio SRD (≥50 magie, ≥30 oggetti, 12 classi, 4 fasce tesoro), Reset Risorse di Classe (Short vs Long), Battlemap v2 (`size: 1/2/3`, porte, terreno difficile, `sanitizeForPlayers()`), sicurezza Server LAN (`trade:*` targeted vs blocco `char:assign-sheets` broadcast).
   - **Test E2E Multi-Dispositivo su Chrome Headless**: Master + 2 Player isolati (`PLR-MARC`, `PLR-GIUL`) su profili browser separati che eseguono realmente: Wizard PG, Compendio Magie/Oggetti, Risorse di Classe, Sondaggio Live, Bottega Mercante Live, Clessidra Condivisa, Ispirazione & Danno Master→Player (con check Concentrazione), Scambio P2P senza leak, Statblock Mostro 1-Tap, Bacheca Missioni (esclusione nota segreta) e Battlemap v2.
   - **Audit Visivo Completo**: cattura e ispezione visiva di screenshot su **tutti e 6 i temi** (`medievale`, `dark`, `arcano`, `elfico`, `nanico`, `miniato`) su Desktop (`1440×900`) e Mobile (`390×844`) verificando `0` overflow orizzontali, `0` errori console e leggibilità impeccabile.
