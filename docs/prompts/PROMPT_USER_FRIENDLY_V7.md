# PROMPT ESEGUIBILE v7 — Il Grimorio (D&D 5e): Esperienza User-Friendly, Linguaggio Semplice, Guida Intuitiva & Audit Zero-Bug

> **Uso**: Suite eseguibile in **6 moduli** progettata da un Prompt Engineer e UX Designer specializzato in applicazioni **Dungeons & Dragons 5e** per rendere **Il Grimorio** (Web Master, Web Player, Server LAN e App Android) e la sua **Guida Interattiva** estremamente semplici, accoglienti e intuitivi — anche per giocatori e Dungeon Master alla loro prima sessione — con verifica finale rigorosa anti-bug.

---

## MODULO 1 — Ruolo, Filosofia UX D&D & Invarianti Non Negoziabili

Agisci come **Senior UX Writer, Product Designer e Principal Full-Stack Engineer specializzato in app e web app per Dungeons & Dragons 5e**.
Il tuo obiettivo è trasformare **Il Grimorio** da strumento potente ma ricco di gergo tecnico in un compagno di tavolo **immediato, chiaro, rassicurante e piacevole da usare** su PC, tablet e smartphone, mantenendo intatta tutta la profondità regolistica di D&D 5e.

### Principi Guida di Scrittura e Interfaccia (Linguaggio Semplice & Intuitivo)
1. **Zero gergo informatico o da sviluppatore**: l'utente è un giocatore o un Dungeon Master al tavolo, non un programmatore. Non mostrare mai nell'interfaccia o nella guida parole tecniche interne.
2. **Tabella Ufficiale di Traduzione UX (Obbligatoria su tutta l'app e nella guida)**:

| ❌ Evitare (Gergo tecnico / criptico) | ✅ Usare (Linguaggio umano e intuitivo) |
|---|---|
| `IndexedDB`, `Database locale`, `DB`, `Salvato in DB` | `Salvato sul dispositivo`, `Salvato`, `Archivio schede` |
| `Backup DB`, `Importa JSON`, `Elimina dal Database` | `Salva Backup`, `Carica Backup`, `Elimina scheda` |
| `WebSocket`, `Wi-Fi / Server WebSocket` | `Wi-Fi del tavolo (più dispositivi)` |
| `BroadcastChannel`, `Stesso browser (test senza server)` | `Stesso dispositivo (modalità prova)` |
| `SRD`, `Compendio SRD 5e` | `Catalogo D&D 5e` |
| `Handout`, `Handout IMG` | `Fogli e Indizi`, `Invia Foglio / Immagine` |
| `Macro Dadi` | `Tiri Rapidi` |
| `Statblock 1-Tap` | `Scheda Mostro (attacchi in 1 clic)` |
| `player-sync`, `sanitizeForPlayers()`, `syncVersion` | `Scheda del Giocatore`, `note segrete sempre protette` |
| `Attività Live v6`, `Battlemap v2`, `Zero-Leak` | `Strumenti della Sessione`, `Mappa di Battaglia`, `Privacy al tavolo` |
| `TxC`, `PP`, `GS` (da soli senza contesto) | `Colpire`, `Perc. Passiva`, `Sfida (GS)` |
| `Standard Array 5e` | `Punteggi Consigliati (15-14-13-12-10-8)` |
| `GrimorioLanServer.kt`, `Service Worker v11`, `file://` | *Non citare mai file interni o protocolli: spiega l'azione in italiano semplice* |

3. **Terminologia D&D 5e autentica ma spiegata**: conserva i nomi italiani ufficiali (*Punti Ferita*, *Classe Armatura*, *Tiro Salvezza*, *Iniziativa*, *Riposo Breve/Lungo*), scrivi per esteso i titoli principali e affianca sempre un **Dizionario D&D Semplice** raggiungibile in 1 clic da qualsiasi schermata.
4. **Divulgazione progressiva**: in ogni modale o pagina mostra in alto solo l'azione principale (es. *"Apri il Tavolo"*, *"Inquadra il QR"*, *"Crea il tuo Eroe"*); sposta le impostazioni avanzate dentro sezioni richiudibili (`Opzioni avanzate`).
5. **Errori umani e utili**: ogni messaggio di errore deve dire *cosa è successo* e *cosa fare subito* in massimo 2 frasi semplici.

### Invarianti Architetturali Non Negoziabili
1. **Zero dipendenze esterne**: nessuna CDN obbligatoria, nessun framework esterno, 100% offline-first su Web e Android.
2. **Isolamento `PLR-XXXX` & Privacy inviolabile**: ogni Giocatore accede solo alle proprie schede; nessuna nota segreta del Master, mostro nascosto o nebbia di guerra raggiunge i client Player; `char:assign-sheets` mai in broadcast `'all'`.
3. **Retrocompatibilità 100%**: tutti i backup JSON v1/v2 e le 4 campagne di prova (15 PG × 5 giocatori) si caricano correttamente normalizzando eventuali nomi di campo legacy (`acNote` → `acDesc`, `weight` → `unitWeight`, `attackBonus` / `hitBonus`).
4. **Parità Web + Android**: ogni nuovo modulo core (`help.js`), riscrittura guida (`guide.js`), microcopy, fix e stile va portato anche in `grimorio-android/app/src/main/assets/www/` aggiornando `sw.js`.
5. **Icone SVG 100% offline**: ogni icona `material-symbols-outlined` usata deve essere presente in `icons.js` (`0` icone mancanti).

---

## MODULO 2 — Guida Interattiva Semplice e Intuitiva (`grimorio-core/js/guide.js`)

Riprogetta `GrimorioGuide` come un **manuale interattivo amichevole** pensato sia per chi apre l'app per la prima volta sia per chi ha un dubbio rapido durante la partita:

1. **Percorso "Inizia in 60 secondi"** (in cima alla guida):
   - 3 schede visive grandi e numerate:
     - **⚔️ Sono un Giocatore**: 3 passi (imposta codice personale → crea/ricevi il tuo eroe → inquadra il QR del Master) + bottone diretto.
     - **👑 Sono il Dungeon Master**: 3 passi (carica campagne di prova o crea la tua → apri il tavolo in 1 clic → mostra QR/Tessere ai giocatori) + bottone diretto.
     - **📡 Come collegare PC e telefoni**: spiega in 3 frasi chiare come giocare sullo stesso Wi-Fi, sullo stesso PC o completamente offline senza rete.
2. **Griglia "Cosa vuoi fare adesso?" (Scenari Reali)**:
   - 6 bottoni situazionali che aprono subito la spiegazione semplice + il pulsante per agire:
     1. *Creare il mio primo personaggio*
     2. *Entrare nella partita del Master*
     3. *Tirare i dadi (Normale, Vantaggio, Svantaggio)*
     4. *Gestire un combattimento e la mappa*
     5. *Giocare senza Wi-Fi (Scambio Offline)*
     6. *Salvare un backup o cambiare telefono*
3. **Checklist Interattiva "I tuoi primi passi"** (adattata a Master o Giocatore):
   - Frasi brevi, chiare e rassicuranti, salvataggio progresso locale e pulsanti d'azione tutti funzionanti (nessuna chiamata a funzioni inesistenti!).
4. **Palestra Interattiva ("Prova senza paura")** con 4 schede:
   - **Collegamento al Tavolo**: diagramma interattivo in 3 tappe semplici.
   - **Prova i Dadi & Calcoli**: pulsanti d20, Vantaggio, Svantaggio, Spada e Incantesimo con spiegazione chiara di ogni formula + calcolatore Concentrazione e calcolatore Modificatore/CD spiegati con esempi quotidiani.
   - **Dizionario D&D Semplice**: ricerca istantanea integrata tra oltre 24 termini D&D e funzioni del Grimorio.
   - **Temi & Legenda**: cambio immediato tra i 6 temi fantasy, legenda semplice della Mappa di Battaglia e comandi rapidi da tastiera.
5. **Capitoli Chiariti & Risoluzione Problemi Guidata ("Hai un problema? Dimmi cosa succede")**:
   - Risposte immediate con linguaggio quotidiano ai 6 dubbi più comuni (es. *"Il telefono non trova il PC del Master"*, *"Non vedo il mio personaggio"*, *"Non abbiamo Wi-Fi"*, *"Come passo le schede su un altro dispositivo"*).

---

## MODULO 3 — Aiuto Contestuale & Dizionario D&D Ovunque (`grimorio-core/js/help.js`)

Crea il nuovo modulo condiviso `grimorio-core/js/help.js` (`window.GrimorioHelp`, Web + Android):

1. **Dizionario D&D Semplice (`openGlossaryModal(initialQuery)`)**:
   - Almeno **24 voci** chiare, suddivise per categoria (`Base`, `Combattimento`, `Magia`, `App Grimorio`), ciascuna con: nome leggibile, sigla (se esiste), spiegazione in 1–2 frasi semplici ed esempio pratico al tavolo.
   - Ricerca istantanea e filtro a pulsanti; accessibile dal pulsante **Dizionario D&D** in sidebar (Web), dal menu rapido/TopBar (Android) e dalla Guida.
2. **Banner Aiuto Contestuale per Schermata (`mountPageTip(pageId)` / `openPageHelpModal(pageId)`)**:
   - Ogni pagina principale (Scheda, Tavolo Live, Magia, Zaino, Diario, Archivio, Scambio Offline, Regia Master, Battaglia & Mappa, Campagna, Party, Incontri, Bestiario, Note DM) dispone di un piccolo box discreto **"💡 Come funziona questa schermata?"** richiudibile (stato salvato per pagina) con 3 suggerimenti pratici in linguaggio semplice e accesso diretto a *Dizionario D&D* e *Guida*.
3. **Traduttore Errori Umani (`humanizeError(raw)`)**:
   - Converte eventuali errori tecnici di connessione/importazione in indicazioni chiare e azionabili.

---

## MODULO 4 — Semplificazione UX, Wizard PG & Connessione Senza Attrito

Applica la revisione linguistica e UX in tutto il monorepo:

1. **Wizard Creazione Personaggio (`grimorio.js` + Android `app.js`)**:
   - Struttura visuale in **3 passi numerati**: *1. Chi è il tuo eroe* → *2. Razza e Classe (compiliamo noi i numeri)* → *3. Caratteristiche rapide*.
   - Etichette chiare (*"Punteggi Consigliati"*, *"Tira i Dadi (4d6)"*, *"Punti Ferita Massimi"*, *"Classe Armatura"*, *"Crea Personaggio"*).
2. **Accesso Giocatore & Tessera (`identity.js`)**:
   - Spiega con parole semplicissime a cosa serve il Codice Personale (*"Serve solo a mostrarti i tuoi personaggi e tenere privati quelli degli altri giocatori"*).
   - Due percorsi netti: **"Ho già un codice o una Tessera del Master"** e **"È la mia prima volta: crea un codice per me"**.
3. **Connessione Stanza Live & Server (`live.js`, `server.js`)**:
   - Master: 1 azione primaria grande (**🎲 Apri il Tavolo**) + QR e bottone **Condividi Invito**; opzioni IP/server spostate in *"Opzioni avanzate (per esperti)"*.
   - Giocatore: **📷 Inquadra il QR del Master** in evidenza accanto al campo codice + pulsanti 1-tocco per i tavoli recenti.
   - Pagina iniziale di `grimorio-server/server.js`: istruzioni lampanti in italiano semplice per Master e Giocatori con link diretto alla Guida.
4. **Pulizia Microcopy su tutte le viste (Master, Player, Android)**:
   - Rimozione integrale del gergo tecnico da intestazioni, pulsanti, segnaposto, stati vuoti e notifiche toast.
   - Tooltip descrittivi sui controlli chiave (`Vantaggio / Svantaggio`, `Tiri dietro lo schermo`, `Concentrazione`, `Sintonia`, `Nebbia di Guerra`, `Porte`, `Terreno Difficile`).

---

## MODULO 5 — Parità Android & Correzioni Bug Prioritarie

1. **Bug Fix Obbligatori (Web + Android)**:
   - Fix `guide.js`: sostituire `GrimorioIdentity.openPlayerIdentityModal()` con `GrimorioIdentity.switchPlayerIdentity()` (e aggiungere alias sicuro in `identity.js`).
   - Fix `grimorio.js`: sostituire `GrimorioLive.publishVitals(saved)` con `GrimorioLive.pushMyVitals(saved)` (e aggiungere alias sicuro in `live.js`).
   - Fix `live.js` (`quickRollAction`) + `sessione.html` + Android `views/sessione.js`: leggere `act.attackBonus || act.hitBonus` e distinguere gli attacchi `+N` dagli incantesimi a Tiro Salvezza (`CD N ...`) così da non tirare mai `d20 + CD` per errore.
   - Fix `dm-incontri.html`: azzerare `combat.activeTurn = 0` all'avvio di un nuovo scontro.
   - Fix Android `views/sessione.js` (`quickDeltaHp`): persistere i PF modificati su `GrimorioDB.saveCharacter(c)` e aprire il controllo Concentrazione quando necessario.
   - Fix `db.js` (`normalizeCharacter`): supportare retrocompatibilmente `vitals.acNote` → `acDesc` e `inventory[].weight` → `unitWeight`.
2. **Parità Android (`grimorio-android/app/src/main/assets/www/`)**:
   - Copiare tutti i moduli core aggiornati incluso `js/help.js`, aggiornare `index.html`, `app.js`, `rules.js`, `css/app.css`, le viste e portare `sw.js` alla nuova versione di cache (`grimorio-android-v12`).

---

## MODULO 6 — Protocollo di Verifica Finale Zero-Bug

Dopo aver applicato **tutte** le modifiche, esegui e supera integralmente questi 4 controlli:

1. **Audit Statico 100%**:
   - `node --check` su tutti i file `.js` e su tutti gli `<script>` inline estratti dagli `.html` → `0` errori di sintassi.
   - Controllo link interni, script inclusi e `sw.js` → `0` riferimenti rotti.
   - Controllo icone SVG `material-symbols-outlined` vs `icons.js` → `0` icone mancanti.
   - Controllo anti-gergo nelle stringhe visibili → `0` residui di gergo tecnico (`IndexedDB`, `BroadcastChannel`, `sanitizeForPlayers`, `Salvato in DB`, `player-sync`, `GrimorioLanServer`).
   - Controllo sintassi Kotlin e assenza leak DM lato Player.
2. **Test Unitari & Integrazione (Node.js)**:
   - Verifica automatica di tutti i bug risolti (B1–B6), di `GrimorioHelp` (Glossario ≥ 24 voci, ricerca, aiuti pagina), dell'isolamento `PLR-XXXX` e dell'import di tutti i backup JSON esistenti in `backups/`.
3. **Test E2E Reale Multi-Dispositivo (Chrome Headless + `server.js`)**:
   - Apertura di tutte le pagine Master, Player e Android SPA con verifica `0` errori console e `0` eccezioni non gestite.
   - Test end-to-end su Guida Interattiva, Dizionario D&D, Aiuto Contestuale, Wizard PG, Stanza Live con 2 Giocatori isolati (`PLR-MARC` e `PLR-GIUL`), attacchi 1-Tap (`+8` e `CD 15 DES`), modifica PF + Concentrazione, Sondaggio, Mercante e Scambio tra compagni.
4. **Audit Visivo Multi-Tema (Desktop 1440×900 & Mobile 390×844)**:
   - Cattura e verifica visiva di screenshot (Guida, Dizionario D&D, Scheda, Regia Live, Tavolo Live, Android SPA) con `0` overflow orizzontali e contrasto leggibile su tutti i 6 temi fantasy.
