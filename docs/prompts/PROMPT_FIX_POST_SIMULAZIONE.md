# PROMPT FINALE DI RISOLUZIONE DIFETTI — POST-SIMULAZIONE CAMPAGNA 1 ANNO ("campagna prova")

````markdown
# RUOLO E MISSIONE
Sei un **Principal Full-Stack & Android Hybrid Engineer** specializzato in app D&D 5e offline-first.

Dopo aver eseguito uno stress-test completo su una campagna di **1 anno (52 sessioni settimanali, 52 incontri, 4 PG al Liv. 11)** salvata in `ref/Backup File Json Database/campagna prova.json`, sono emersi **8 difetti reali e verificati** (3 `P0` bloccanti, 4 `P1` funzionali/parità, 1 `P2` scalabilità UI/stampa) su **Grimorio Web App** (`ref/`) e **Grimorio Android App** (`ref/grimorio-android/`).

Il tuo obiettivo è **risolvere integralmente tutti gli 8 difetti in ordine di priorità (`P0` → `P1` → `P2`)**, mantenendo invariati:
- Retrocompatibilità 100% con i backup `grimorio-database` v1 (`grimorio-backup-2026-12-10 (1).json`) e v2 (`campagna prova.json`).
- 100% offline, zero dipendenze CDN aggiuntive, 6 temi fantasy, `prefers-reduced-motion`, non-divulgazione (`sanitizeForPlayers()` / `sanitizeCharacterForMaster()`).
- Parità totale dei moduli condivisi `js/{roles,sync,dm}.js` e `js/vendor/qr-svg.js` tra Web e Android.

---

# FASE 1 — DIFETTI BLOCCANTI (P0)

## P0.1 — Persistenza `activeCampaignId` e `publicEncounter` in Export/Import DB v2
- **File**: `ref/js/db.js` e `ref/grimorio-android/app/src/main/assets/www/js/db.js`
- **Difetto riscontrato**: `exportDatabaseJson()` non include `activeCampaignId` né `publicEncounter`; `importJsonPayload()` importa `parsed.dm` ma non imposta `activeCampaignId` (di conseguenza importando `campagna prova.json`, il Master resta sulla vecchia campagna di default invece di vedere `"campagna prova"`).
- **Correzione richiesta**:
  1. In `exportDatabaseJson()`: leggere `getActiveCampaignId()` e `getPublicEncounterState()` e includere `activeCampaignId` (quando Master) e `publicEncounter` nel payload `grimorio-database` v2.
  2. In `importJsonPayload()`: se `parsed.activeCampaignId` è presente, invocare `await setActiveCampaignId(parsed.activeCampaignId)`; altrimenti, se `parsed.dm` contiene almeno un record `type === 'campaign'`, attivare il primo se non esiste già una campagna attiva valida. Se `parsed.publicEncounter` è presente, salvarlo con `await savePublicEncounterState(parsed.publicEncounter)`.

## P0.2 — Accesso a Backup/Import (`archivio`) in Modalità Master (Web & Android)
- **File**: `ref/js/grimorio.js` (`MASTER_NAV_PAGES`) e `ref/grimorio-android/app/src/main/assets/www/js/app.js` (`openMoreSheet`)
- **Difetto riscontrato**: in Modalità Master su Web `MASTER_NAV_PAGES` non include `archivio.html`, impedendo al Master di importare `campagna prova.json` o esportare backup completi v2 (con lo store `dm`) senza prima cambiare ruolo. Su Android, `openMoreSheet()` in Modalità Master non espone la tile *Archivio / Backup*.
- **Correzione richiesta**:
  1. Aggiungere `{ id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Backup & Schede' }` in `MASTER_NAV_PAGES` di `ref/js/grimorio.js`.
  2. Aggiungere la tile *Backup / Archivio* (`GrimorioApp.navigate('archivio')`) nel ramo Master di `openMoreSheet()` in Android `app.js` (e assicurare che `archivio` sia presente in `MASTER_ROUTES` e `getSecondaryRoutesForRole('master')`).

## P0.3 — Applicazione reale di `dmHiddenRoll` nel Tracker Combattimento (Web & Android)
- **File**: `ref/combattimento.html` e `ref/grimorio-android/app/src/main/assets/www/js/views/combattimento.js`
- **Difetto riscontrato**: su Web il pulsante `toggleHiddenDmRoll()` imposta `dmHiddenRoll = true`, ma `runQuickAction()` e gli altri tiri scrivono comunque nel `combat.log` pubblico; su Android il toggle `dmHiddenRoll` è assente.
- **Correzione richiesta**:
  1. Quando `dmHiddenRoll === true`, mostrare il risultato **solo** nel toast privato del Master (con prefisso `🔒 Tiro Nascosto`) e **non** inserirlo mai in `combat.log`.
  2. Aggiungere il pulsante `dmHiddenRoll` anche in Android `views/combattimento.js` con la stessa logica.

---

# FASE 2 — DIFETTI FUNZIONALI & PARITÀ WEB ↔ ANDROID (P1)

## P1.1 — Filtro per Campagna Attiva (`campaignId`) nelle viste Master
- **File**: `ref/dm-bestiario.html`, `ref/dm-incontri.html`, `ref/dm-note.html`, `ref/party.html` e rispettive viste Android `views/dm-bestiario.js`, `views/dm-incontri.js`, `views/dm-note.js`, `views/party.js`.
- **Difetto riscontrato**: caricando più campagne, PNG, incontri e note DM vengono mostrati tutti insieme senza filtrare per `activeCampaignId`.
- **Correzione richiesta**:
  1. Filtrare `npc`, `encounter` e `dmNote` per `(!rec.campaignId || rec.campaignId === activeCampaignId)`, mantenendo i mostri SRD (`preset: true`) sempre disponibili in tutte le campagne e filtrando solo i mostri custom se hanno un `campaignId` diverso (con un toggle opzionale *"Mostra tutte le campagne"*).
  2. In `dm-campagna.html` / `views/dm-campagna.js` mostrare il badge della campagna attiva e il numero di PNG/incontri/note associati.

## P1.2 — Ottimizzazione Pacchetti `player-sync` & QR dopo 52 Settimane
- **File**: `ref/js/sync.js` (Web + Android), `ref/sync.html`, `ref/grimorio-android/app/src/main/assets/www/js/views/sync.js`
- **Difetto riscontrato**: misurazione reale su `campagna prova.json` (PG Lyra con 44 voci di diario pubbliche): il pacchetto `player-sync` genera **16.604 byte raw → 3.375 caratteri `GRM1:` → 19 QR Code separati** (`MAX_BYTES_PER_QR = 200`), impraticabili da scansionare al tavolo.
- **Correzione richiesta**:
  1. Aggiungere in `buildPlayerSyncPacket(character, { mode: 'compact' | 'full' })` una modalità **Compatta (default per QR)** che esclude lo storico completo del diario (includendo solo le ultime 3 voci pubbliche) e comprime il pacchetto a **1–3 QR**; mantenere la modalità **Completa** (tutto il diario pubblico) selezionabile per export file `.grimorio-pkt.json` o copia codice.
  2. In `presentPacket()` mostrare un avviso chiaro quando `chunks.length > 3`: *"Pacchetto grande (N QR): consigliato Copia codice o Esporta file .grimorio-pkt.json"*.

## P1.3 — Stampe Master A4 su Android (`rules.js`)
- **File**: `ref/grimorio-android/app/src/main/assets/www/js/rules.js`
- **Difetto riscontrato**: `printPage(pageId)` su Android non gestisce `dm-incontro`, `dm-incontri`, `dm-sessione`, `dm-campagna`, `dm-png`, `dm-bestiario` (ricade sulla stampa scheda PG).
- **Correzione richiesta**: aggiungere in Android `rules.js` gli stessi 3 builder di stampa Master presenti in `ref/js/grimorio.js` (scheda incontro, riepilogo campagna/sessioni/note DM, schede PNG) con stili `@media print` puliti (`break-inside: avoid`).

## P1.4 — Chiusura Gap di Parità nelle Viste Master Android
- **File**: `ref/grimorio-android/app/src/main/assets/www/js/views/{dm-bestiario,dm-campagna,dm-incontri,dm-note,combattimento}.js`
- **Difetti riscontrati**:
  1. `dm-campagna.js`: manca la UI del **Registro Sessioni** (le 52 sessioni di `campagna prova.json` non sono consultabili né modificabili su Android).
  2. `dm-bestiario.js`: manca creazione/modifica **Mostri custom** e modifica di **PNG esistenti**.
  3. `dm-incontri.js`: manca il pulsante **Elimina** sugli incontri salvati.
  4. `dm-note.js`: mancano barra di **ricerca** e filtro per **categoria** (indispensabili con 20+ note DM).
  5. `combattimento.js`: mancano *Iniziativa Mostri di gruppo* (`rollMonstersInitiative`) e aggiunta **condizioni con durata in round** da UI.
- **Correzione richiesta**: implementare tutte e 5 le funzioni nelle viste Android elencate, allineando al 100% Web e Android.

---

# FASE 3 — SCALABILITÀ UI & STAMPA SU 52 SETTIMANE (P2)

## P2.1 — Ricerca, Filtri e Paginazione Leggera su Liste Lunghe (52 Sessioni / 52 Incontri)
- **File**: `ref/dm-campagna.html`, `ref/dm-incontri.html`, `ref/css/grimorio.css`, Android `views/dm-campagna.js`, `views/dm-incontri.js`
- **Difetto riscontrato**: con 52 sessioni e 52 incontri, le pagine diventano molto lunghe senza filtro testuale né limitazione iniziale del DOM.
- **Correzione richiesta**:
  1. Aggiungere campo di ricerca testuale e filtro difficoltà/arco su **Incontri Salvati** (`dm-incontri`) e **Registro Sessioni** (`dm-campagna`).
  2. Mostrare per default gli ultimi 12 elementi con pulsante *"Mostra tutti (52)"* per mantenere il rendering istantaneo anche su smartphone Android.
  3. Aggiungere `break-inside: avoid` ai blocchi di stampa Master in `grimorio.css` e `app.css`.

---

# CRITERI DI ACCETTAZIONE FINALI
1. Importando `Backup File Json Database/campagna prova.json` in Web e Android:
   - La campagna `"campagna prova"` diventa automaticamente attiva.
   - Sono visibili tutte le 52 sessioni, i 52 incontri, i 4 PG (con 52 voci di diario ciascuno), i 12 mostri, i 12 PNG segreti, le 20 note DM e lo scontro finale della Settimana 52.
2. In Modalità Master è possibile raggiungere *Backup & Schede* (`archivio`) senza cambiare ruolo.
3. Un `player-sync` in modalità **Compatta** per Lyra (Liv. 11) produce ≤ 4 QR Code (contro i 19 precedenti), continuando a escludere `privateNotes` e diario `isPrivate`.
4. Con `dmHiddenRoll = true`, nessun tiro entra nel `combat.log` né in pacchetti pubblici.
5. `DEEP_AUDIT` automatico su tutti i file Web + Android: **0 errori**, parità hash SHA-256 sui 4 moduli condivisi, 0 regressioni sul backup v1 `grimorio-backup-2026-12-10 (1).json`.
````
