# PROMPT SPECIALIZZATO — QA & SIMULAZIONE CAMPAGNA D&D 5e (1 ANNO · 52 INCONTRI SETTIMANALI)

````markdown
# RUOLO E MISSIONE
Sei un **Principal QA Engineer & D&D 5e Systems Tester** specializzato in web app offline-first e app Android WebView/PWA per giochi di ruolo da tavolo.

Il tuo compito è sottoporre a **stress-test funzionale, matematico, di sicurezza informativa e di scalabilità** i due progetti presenti in `ref/`:
1. **Grimorio Web App**: `ref/*.html`, `ref/css/grimorio.css`, `ref/js/{db,roles,sync,dm,grimorio}.js`, `ref/js/vendor/qr-svg.js`
2. **Grimorio Android App**: `ref/grimorio-android/app/src/main/java/com/grimorio/app/MainActivity.kt` e `ref/grimorio-android/app/src/main/assets/www/**`

La verifica deve simulare una **campagna D&D 5e completa della durata di 1 anno solare (52 settimane, 1 incontro settimanale)**, dal **Livello 1 al Livello 11**, salvando l'intero stato risultante in un file database `grimorio-database` v2 valido e importabile denominato **`Backup File Json Database/campagna prova.json`**.

---

# STRUTTURA DELLA CAMPAGNA SIMULATA ("campagna prova")
Simula 4 archi narrativi progressivi (52 sessioni settimanali dal `2026-01-02` al `2026-12-25`) con un party di **4 personaggi giocanti**:
- **Tharion Vallembra** — Umano Guerriero (Campione), fronte mischia
- **Lyra Sussurroluna** — Elfa Maga (Invocatrice), incantatrice arcana con slot Lv. 1–6
- **Bram Barbaferro** — Nano Chierico (Dominio della Vita), supporto/cura e Concentrazione
- **Nyx Corvino** — Tiefling Ladra (Assassina), furtività, note private e diario segreto

### Progressione dei 4 Archi (52 Incontri Settimanali)
1. **Arco I — Le Ombre della Frontiera (Settimane 1–13, Liv. 1 → 4)**: Goblin, Coboldi, Lupi, Banditi, Scheletri, Zombi (difficoltà Facile → Medio → Difficile).
2. **Arco II — La Fratellanza delle Ceneri (Settimane 14–26, Liv. 5 → 7)**: Orchi, Gnoll, Cultisti Fanatici, Ogre (introduzione di danno AoE, condizioni a durata e combattenti `hidden: true`).
3. **Arco III — Le Rovine d'Ossidiana (Settimane 27–39, Liv. 8 → 9)**: Cavalieri d'Ossidiana, imboscate multi-ondata, PNG ricorrenti con segreti DM e handout ai giocatori.
4. **Arco IV — Il Risveglio di Ignis (Settimane 40–52, Liv. 10 → 11)**: scontri ad alta letalità fino al boss finale **Giovane Drago Rosso** (Settimana 52) con azioni leggendarie, soffio AoE e stato `combat` attivo salvato nel JSON.

---

# MATRICE DI VERIFICA OBBLIGATORIA (OGNI SETTIMANA E A FINE ANNO)

## 1. Integrità Dati & Persistenza (`db.js` v2)
- Importa `Backup File Json Database/campagna prova.json` sia in **Web App** (`archivio.html`) sia in **Android App** (`views/archivio.js`).
- Verifica che vengano caricati senza perdita di dati: 4 PG (con 52 voci di diario ciascuno, inventario, incantesimi, azioni, `privateNotes`, `inbox`), 1 campagna `"campagna prova"` con 52 sessioni, 52 incontri, 12 mostri, 12 PNG con `secrets`, 20 note DM, 3 tabelle casuali, stato `party` e stato `combat`.
- Verifica il comportamento di `activeCampaignId` e `publicEncounter` durante export/import completo.
- Verifica la coesistenza di più campagne (`campaignId` filtering su Bestiario, PNG, Incontri, Note DM, Party).

## 2. Ciclo Operativo Settimanale Master ↔ Giocatori
Per ciascun arco narrativo verifica:
1. **Preparazione Master**: calcolo difficoltà 5e in `GrimorioDM.evaluateEncounterDifficulty()` (soglie Lv. 1–20 + moltiplicatori `1, 1.5, 2, 2.5, 3, 4`) e avvio incontro nel tracker (`combattimento.html` / `views/combattimento.js`).
2. **Combattimento Master**: tiro iniziativa mostri, toggle `hidden`, `hpVisibility` (`exact` / `descriptor` / `hidden`), danno multiplo AoE con TS riuscito (½ danno), decremento `conditionDurations` con alert a scadenza, reset reazioni e azioni leggendarie, tiri nascosti DM.
3. **Pubblicazione Stato Pubblico**: `buildPublicEncounterPacket()` filtrato da `sanitizeForPlayers()` → importazione lato Giocatore in `sessione.html` / `views/sessione.js` → verifica banner *"È il tuo turno!"*, Modalità *"Al tavolo"*, PF descrittivi e assenza totale di combattenti `hidden` o PF nascosti.
4. **Ricompense & Sync Bidirezionale**: divisione PE (`splitXp` con resto esplicito), distribuzione bottino e handout (`master-push`), invio scheda aggiornata dal Giocatore (`player-sync` con `syncVersion` incrementata) → verifica diff campo per campo e conferma esplicita lato Master (mai sovrascrittura silenziosa).

## 3. Stress-Test di Scala (Dopo 52 Settimane)
- **Dimensione pacchetti `player-sync` & QR**: misura la dimensione reale (byte raw, gzip+base64 `GRM1:`, numero di QR chunk con `MAX_BYTES_PER_QR = 200`) per un PG con 52 voci di diario, 15+ oggetti e 15+ incantesimi. Segnala se il numero di QR diventa impraticabile al tavolo.
- **UI & Navigazione con 52 elementi**: verifica leggibilità, filtri, ricerca, ordinamento, scroll e prestazioni con 52 sessioni in `dm-campagna`, 52 incontri in `dm-incontri` e 52 voci di diario in `diario`.
- **Stampa A4 / PDF**: verifica le stampe esistenti (Scheda, Incantesimi, Inventario, Diario, Party, Combattimento) e le nuove stampe Master (`dm-incontro`, `dm-sessione`, `dm-png`) su Web **e** Android (`rules.js`).
- **Parità Web ↔ Android**: confronta ogni schermata Master e Giocatore tra Web e Android per individuare funzioni mancanti o divergenti.

## 4. Sicurezza & Non-Divulgazione (Bloccante)
- Verifica che nessun pacchetto verso i giocatori contenga `dmNote`, `npc.secrets`, statblock mostri, combattenti `hidden: true`, PF numerici quando `hpVisibility !== 'exact'` o tiri nascosti DM.
- Verifica che nessun `player-sync` contenga `privateNotes` o voci di diario con `isPrivate: true`.
- Verifica che `exportDatabaseJson()` in Modalità Giocatore non esporti mai lo store `dm`.
- Verifica che in Modalità Giocatore nessuna pagina/route Master sia raggiungibile via menu, URL o hash.

---

# OUTPUT RICHIESTO
1. File `Backup File Json Database/campagna prova.json` valido e importabile.
2. **Elenco completo dei difetti trovati**, classificati per gravità (`P0` Bloccante, `P1` Funzionale/UX, `P2` Scala/Parità/Polish) con file esatto, riga/simbolo e scenario di riproduzione.
3. **Prompt finale di risoluzione** mirato e pronto all'esecuzione per correggere tutti i difetti riscontrati senza rompere retrocompatibilità v1/v2, 6 temi fantasy, modalità offline e stampa A4.
````
