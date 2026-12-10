# Grimorio — Suite Prompt Specializzata (Upgrade Grafica & Interattività)

> **Progetti revisionati:**
> 1. **Grimorio Web App (Desktop/Browser)**: `ref/index.html`, `incantesimi.html`, `inventario.html`, `combattimento.html`, `diario.html`, `party.html`, `archivio.html`, `css/grimorio.css`, `js/db.js`, `js/grimorio.js`
> 2. **Grimorio Android App (Smartphone & Tablet)**: `ref/grimorio-android/` (`app/src/main/java/com/grimorio/app/MainActivity.kt`, `app/src/main/assets/www/**`)

---

## Guida Rapida all'Uso della Suite

Puoi usare questa suite in **due modalità**:

| Modalità | Cosa copiare | Quando sceglierla |
|---|---|---|
| **Upgrade Completo Coordinato** | Copia il **Master Prompt Unificato** (e allega o fai riferimento a Prompt A + Prompt B) | Quando vuoi aggiornare entrambi i progetti mantenendo 100% parità grafica, meccanica e di formato dati. |
| **Upgrade Modulare (Consigliata)** | Esegui prima **Prompt A** (Web App), verifica, poi **Prompt B** (Android App), e infine **Prompt C** (QA) | Massima qualità di esecuzione, zero saturazione di contesto, controllo puntuale tra una fase e l'altra. |

---

## 1. MASTER PROMPT UNIFICATO (Coordinamento Web + Android)

Copia e incolla il blocco seguente per coordinare l'upgrade completo di entrambi i progetti nella cartella `ref/`:

````markdown
# RUOLO E MISSIONE
Sei un Principal Frontend Architect, Mobile UX Designer e Senior Game UI Engineer specializzato in strumenti digitali da tavolo per **Dungeons & Dragons 5e** (standard qualitativo di riferimento: *D&D Beyond*, *Roll20*, *Foundry VTT*, *Fight Club 5e*).

Il tuo obiettivo è eseguire un **upgrade drastico di grafica, micro-interazioni, ergonomia al tavolo e interattività D&D 5e** sui due progetti presenti nella cartella `ref`:
1. **Grimorio Web App (Desktop/Browser)**: `ref/*.html`, `ref/css/grimorio.css`, `ref/js/db.js`, `ref/js/grimorio.js`
2. **Grimorio Android App (Smartphone & Tablet)**: `ref/grimorio-android/app/src/main/java/com/grimorio/app/MainActivity.kt` e `ref/grimorio-android/app/src/main/assets/www/**`

---

# INVARIANTI ARCHITETTURALI NON NEGOZIABILI
Rispetta rigorosamente questi 6 vincoli in ogni modifica:
1. **Retrocompatibilità 100% con i backup JSON esistenti**: il formato `grimorio-database` / `grimorio-character` (versione 1) e i file in `ref/Backup File Json Database/` devono continuare a importarsi ed esportarsi senza errori tra Web App e App Android. Ogni nuovo campo sul personaggio (es. `deathSaves: { successes: 0, failures: 0 }`, `hitDiceRemaining`, `xpHistory`) deve essere **opzionale** e normalizzato con valori di default sicuri dentro `GrimorioDB.normalizeCharacter()` in **entrambi** i file `js/db.js`.
2. **100% Offline & Zero Dipendenze Esterne Pesanti**: non introdurre framework (React/Vue/Tailwind CDN) né file audio/asset remoti obbligatori. Tutte le icone D&D custom vanno realizzate in **SVG inline leggero**, le animazioni in **CSS/SVG/Web Animations API** e gli effetti sonori opzionali tramite **sintesi procedurale Web Audio API**.
3. **Coerenza Integrale sui 6 Temi Fantasy**: ogni nuovo componente UI, badge, animazione, scudo CA, gemma slot o pannello deve usare **esclusivamente** le CSS custom properties definite per tutti e 6 i temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`) mantenendo contrasto leggibile (WCAG AA) sia sui temi chiari che su `dark` e `arcano`.
4. **Accessibilità & Motion Discipline**: rispetta sempre `@media (prefers-reduced-motion: reduce)`, gestisci il focus, la chiusura modali con `Escape` e gli attributi `aria-label` / `aria-pressed` / `aria-live`.
5. **Parità Funzionale tra Web e Android**: ogni nuova meccanica D&D 5e aggiunta (Death Saves, Keypad PF con PF Temp e Concentrazione automatica, Vantaggio/Svantaggio contestuale, Dadi Vita nel Riposo Breve, Condizioni con regole SRD, Audio SFX opzionale) deve funzionare con la stessa logica di regole su entrambi i progetti, adattando però il pattern UI alla piattaforma (Desktop hover/popover/shortcut su Web; Touch/Bottom Sheet/Swipe/Long-press su Android).
6. **Stampa A4 / PDF intatta**: tutte le migliorie grafiche a schermo non devono rompere i fogli `@media print` né `#grimorio-print-doc`.

---

# PIANO DI ESECUZIONE COORDINATO
Esegui il lavoro in 3 fasi ordinate e verificabili:
- **Fase 1 (Progetto Web `ref/`)**: applica integralmente le specifiche del **Prompt A**.
- **Fase 2 (Progetto Android `ref/grimorio-android/`)**: applica integralmente le specifiche del **Prompt B**, mantenendo sincronizzati schema `db.js` e motore regole `rules.js`.
- **Fase 3 (Verifica QA Cross-Project)**: esegui i controlli del **Prompt C** verificando zero riferimenti rotti, compatibilità con `ref/Backup File Json Database/grimorio-backup-2026-12-10 (1).json`, integrità XML/Kotlin/JS e resa su viewport `360×800`, `768×1024`, `1024×768` e `1440×900`.

Prima di scrivere codice, leggi i file coinvolti in ciascuna fase e procedi con modifiche pulite, modulari e prive di duplicazioni.
````

---

## 2. PROMPT A — Upgrade Grafica & Interattività: Grimorio Web App (`ref/`)

Copia e incolla questo prompt per potenziare al massimo la **Web App Desktop** in `ref/`:

````markdown
# RUOLO E CONTESTO
Sei un Senior Game UI/UX Designer e Frontend Engineer esperto di web app per **Dungeons & Dragons 5e**.
Lavorerai esclusivamente sulla **Web App Grimorio** nella cartella `ref/` (NON modificare `ref/grimorio-android/`).

File chiave del progetto:
- Pagine HTML: `ref/index.html`, `ref/incantesimi.html`, `ref/inventario.html`, `ref/combattimento.html`, `ref/diario.html`, `ref/party.html`, `ref/archivio.html`
- Stili: `ref/css/grimorio.css` (6 temi: `medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`)
- Dati & Core: `ref/js/db.js` (`GrimorioDB`), `ref/js/grimorio.js` (`Grimorio`)

---

# OBIETTIVO
Trasformare la Web App Grimorio da scheda digitale statica a un **tomo interattivo tattile di qualità editoriale AAA**, intervenendo su 4 pilastri: **Visual Craft & Animazioni**, **Motore Interattivo D&D 5e**, **Combattimento Pro & Mini-Compendio** e **Ergonomia Desktop & Audio Procedurale**.

---

# PILASTRO 1 — GRAFICA, ICONOGRAFIA D&D & MICRO-ANIMAZIONI (`css/grimorio.css` + `js/grimorio.js`)

1. **Cartiglio Animato Lancio Dadi Poliedrici (SVG + CSS Keyframes)**:
   - Sostituisci il semplice toast testuale sui tiri di dado con un **Dice Result Cartouche** evoluto (o overlay compatto non bloccante in basso a destra) contenente l'icona **SVG poliedrica reale** del dado lanciato (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`).
   - Aggiungi un'animazione rapida di rotolamento/decodifica numerica (`~380ms`, saltata se `prefers-reduced-motion`).
   - **Effetto Critico (20 naturale su d20)**: bagliore dorato radiale, bordo luminoso e micro-particelle/scintille CSS oro con etichetta "CRITICO NATURALE!".
   - **Effetto Fallimento Critico (1 naturale su d20)**: breve micro-shake orizzontale (`260ms`) con bordo cremisi e badge "FALLIMENTO CRITICO!".
2. **Iconografia Araldica D&D 5e**:
   - **Scudo CA sagomato SVG**: nella fascia parametri vitali di `index.html`, incornicia il valore di Classe Armatura dentro uno stemma/scudo araldico SVG che eredita `--color-primary` e `--color-gold-border`.
   - **Floating HP Numbers**: ogni volta che i PF cambiano (danno, cura, riposo), mostra un badge numerico animato (`-12`, `+8 PF`) che sale e svanisce dolcemente sopra la card PF.
   - **Gemme Slot Incantesimo vive**: aggiungi un effetto shimmer/pulse breve quando uno slot viene consumato o ripristinato, e un badge pulsante morbido quando è attiva almeno una condizione di **Concentrazione**.
3. **Transizioni Modali & Profondità UI**:
   - Anima apertura/chiusura di tutti i `.modal-backdrop` / `.modal-panel` (fade + scale-in morbido `180ms` + leggero `backdrop-filter: blur(3px)`).
   - Aggiungi chiusura globale con tasto `Escape` per qualsiasi modal aperto in tutte e 7 le pagine.
   - Rifinisci il contrasto e gli stati `:hover`/`:active`/`:focus-visible` su tutti e 6 i temi (verificando in particolare `dark` e `arcano`).

---

# PILASTRO 2 — INTERATTIVITÀ D&D 5E AVANZATA (`js/db.js`, `js/grimorio.js`, `index.html`, `incantesimi.html`, `inventario.html`)

1. **Vantaggio / Svantaggio Contestuale Ovunque**:
   - Aggiungi nella sidebar (sopra il vassoio dadi) un **selettore rapido 3-stati**: `Normale` | `Vantaggio (2d20↑)` | `Svantaggio (2d20↓)` (persistente in `sessionStorage` o resettato dopo 1 tiro con toggle "Auto-reset").
   - Supporta anche il **Click Destro (`contextmenu`)** su qualsiasi Caratteristica, Tiro Salvezza, Abilità, Iniziativa o Attacco per aprire un mini-menu contestuale rapidissimo: *Tira Normale / Tira con Vantaggio / Tira con Svantaggio*.
   - Aggiorna `Grimorio.rollD20(label, mod, mode)` per mostrare chiaramente entrambi i dadi estratti (es. `[18, 7] + 5 = 23` evidenziando il dado scartato barrato/attenuato).
2. **Smart HP Popover / Calcolatore Rapido PF (`index.html`)**:
   - Oltre ai pulsanti rapidi `-5/-1/+1/+5`, rendi cliccabile il valore PF (o aggiungi pulsante `Calcola PF`) per aprire un popover/modal rapido con:
     - Campo numerico immediato (focus automatico) + pulsanti: **Applica Danno**, **Dimezza Danno (TS riuscito)**, **Cura PF**, **Imposta PF Temp**.
     - **Regola D&D 5e PF Temporanei**: i danni vengono sottratti automaticamente prima da `vitals.tempHp` e l'eventuale eccedenza scala `vitals.hp`.
     - **Controllo Automatico Concentrazione**: se il personaggio ha uno stato contenente `"Concentrazione"` o `"(Conc.)"` e subisce danni, mostra subito un avviso interattivo con pulsante **"Tira TS Costituzione (CD X)"** dove `CD = Math.max(10, Math.floor(danno / 2))`, segnalando se la concentrazione è mantenuta o persa (con pulsante 1-click per rimuovere la concentrazione se fallita).
3. **Tiri Salvezza contro la Morte (Death Saving Throws)**:
   - Estendi `GrimorioDB.normalizeCharacter()` con `deathSaves: { successes: 0, failures: 0 }` (default sicuro per vecchi backup).
   - Quando `char.vitals.hp === 0`, mostra automaticamente un **banner drammatico "A Terra — Tiri Salvezza contro la Morte"** nella fascia vitale di `index.html` con 3 pallini Successi (verde), 3 Fallimenti (cremisi), pulsante **"Tira TS Morte (d20)"** (gestisce `20` = torna a 1 PF e resetta; `1` = +2 fallimenti; `≥10` = +1 successo; `<10` = +1 fallimento; 3 successi = Stabilizzato; 3 fallimenti = Caduto) e reset automatico appena il PG riceve cure (`hp > 0`).
4. **Riposo Breve Interattivo con Dadi Vita**:
   - Aggiungi `hitDiceRemaining` (default = `level`) normalizzato in `db.js`.
   - Cliccando **Riposo Breve**, apri un dialog compatto dove il giocatore vede i Dadi Vita disponibili (`es. 5 / 5 d8`) e può cliccare **"Spendi 1 Dado Vita"** (tira `1dX + mod COS`, cura e decrementa `hitDiceRemaining`) quante volte desidera.
   - Il **Riposo Lungo** ripristina PF max, tutti gli slot incantesimo e recupera metà dei Dadi Vita massimi (minimo 1) secondo regole D&D 5e.
5. **Barra PE & Helper Avanzamento Livello**:
   - Aggiungi nella testata di `index.html` una sottile barra di progressione PE cliccabile (`+ Aggiungi PE`) con badge dorato **"Pronto al Livello X!"** quando `xp >= xpNext`.

---

# PILASTRO 3 — COMBATTIMENTO PRO & MINI-COMPENDIO SRD 5E (`combattimento.html`, `index.html`)

1. **Tracker di Combattimento Potenziato (`combattimento.html`)**:
   - **Iniziativa modificabile inline**: clicca sul box iniziativa di un combattente per modificarne il punteggio al volo.
   - **Condizioni rapide anche sui Nemici**: aggiungi un pulsante `+ Stato` su ogni card combattente (alleati e nemici) con chip rimovibili.
   - **Avviso Concentrazione in combattimento**: quando un combattente con stato Concentrazione subisce danno, evidenzia subito la CD del TS Costituzione nel toast e nel registro scontro.
   - **Timer di turno opzionale** (toggle start/pause compatto nella barra round) per mantenere ritmo al tavolo.
2. **Mini-Compendio Regole Condizioni D&D 5e (SRD Italiano)**:
   - Inserisci in `js/grimorio.js` un dizionario compatto e 100% offline delle **14 condizioni standard 5e** (Accecato, Afferrato, Assordato, Avvelenato, Incapacitato, Invisibile, Paralizzato, Pietrificato, Privo di Sensi, Prono, Sbigottito/Stordito, Spaventato, Trattenuto, Affascinato + Concentrazione).
   - Cliccando (o in hover/tooltip) su qualsiasi chip stato attivo in Scheda o Combattimento, mostra un popover leggibile con gli effetti meccanici in italiano (es. *Prono: svantaggio ai tiri per colpire...*).
3. **Preset Rapidi D&D 5e nei Modali**:
   - In `inventario.html` (Nuovo Oggetto): aggiungi chip preset 1-click (*Pozione di Guarigione 2d4+2*, *Pozione Superiore 4d4+4*, *Torcia*, *Razioni*, *Corda di Canapa*).
   - In `index.html` (Nuova Azione): aggiungi preset rapidi per compilazione veloce (*Attacco con Arma*, *Incantesimo con Tiro Salvezza*, *Azione Bonus*).

---

# PILASTRO 4 — ERGONOMIA DESKTOP, LOG PERSISTENTE & AUDIO PROCEDURALE (`js/grimorio.js`)

1. **Cronologia Tiri Persistente Cross-Page (`sessionStorage`)**:
   - Salva gli ultimi 30 tiri in `sessionStorage` (`grimorio_roll_history_v1`) così navigando tra Scheda, Incantesimi e Combattimento il log non vada mai perso.
   - Aggiungi nella sidebar (accanto al vassoio dadi) un pulsante **"Registro Dadi"** che apre un cassetto/popover con tutti i tiri recenti, orario, formula e pulsante "Svuota".
2. **Scorciatoie da Tastiera Desktop** (disattivate automaticamente quando il focus è in `input`, `textarea` o `select`):
   - `Escape`: chiude modali, menu temi e popover aperti
   - `R`: lancia un `d20` rapido (rispettando il selettore Vantaggio/Svantaggio)
   - `E`: attiva/disattiva Modalità Modifica (su `index.html`)
   - `T`: apre il selettore Temi
   - `?`: mostra un piccolo popover legenda scorciatoie
3. **Audio Procedurale Opzionale (Web Audio API, Zero file esterni)**:
   - Crea un modulo leggero `Grimorio.sfx` (con toggle On/Off salvato in `localStorage`, default discreto o attivabile da icona volume nella sidebar) che sintetizza suoni brevi, puliti e non invasivi:
     - Rotolio/click secco al lancio dadi + arpeggio breve sul 20 naturale / nota grave sull'1
     - Suono cristallino su slot incantesimo
     - Suono metallico breve su modifica monete
     - Rintocco leggero al cambio round in combattimento

---

# VINCOLI DI QUALITÀ & ANTI-PATTERN DA EVITARE
- NON alterare la compatibilità con i file JSON in `ref/Backup File Json Database/`.
- NON usare `eval()` né CDN aggiuntive.
- NON introdurre animazioni infinite distraenti o glassmorphism pesanti che compromettano la leggibilità su pergamena.
- Mantieni il codice JS ben strutturato dentro gli IIFE `GrimorioDB` e `Grimorio` senza inquinare il global scope.
- Al termine, verifica che tutti i selettori DOM, i listener e i 6 temi funzionino senza errori in console su `index.html`, `incantesimi.html`, `inventario.html`, `combattimento.html`, `diario.html`, `party.html` e `archivio.html`.
````

---

## 3. PROMPT B — Upgrade Grafica, Gesture & Interattività: Grimorio Android (`ref/grimorio-android/`)

Copia e incolla questo prompt per potenziare al massimo l'**App Android Smartphone & Tablet** in `ref/grimorio-android/`:

````markdown
# RUOLO E CONTESTO
Sei un Principal Android Mobile UX Engineer e Game UI Specialist esperto di app **Dungeons & Dragons 5e** per smartphone e tablet Android.
Lavorerai esclusivamente sul progetto Android nella cartella `ref/grimorio-android/` (NON modificare i file desktop nella root `ref/`).

File chiave del progetto:
- Wrapper Nativo Kotlin: `ref/grimorio-android/app/src/main/java/com/grimorio/app/MainActivity.kt` e `AndroidManifest.xml`
- Shell & Stili: `app/src/main/assets/www/index.html`, `css/themes.css`, `css/app.css`
- Core JS: `js/db.js` (`GrimorioDB`), `js/rules.js` (`Grimorio`), `js/app.js` (`GrimorioApp`)
- Viste SPA: `js/views/scheda.js`, `incantesimi.js`, `inventario.js`, `combattimento.js`, `diario.js`, `party.js`, `archivio.js`
- PWA: `manifest.webmanifest`, `sw.js`

---

# OBIETTIVO
Elevare **Grimorio Android** al livello di una **vera app Android native-feel di classe AAA per il gioco al tavolo** (sia su smartphone a una mano che su tablet 10"–12"), potenziando 4 pilastri: **Gesture Touch & UX Nativa**, **Bridge Kotlin Avanzato**, **Grafica Mobile/Tablet & Feedback Sensoriale** e **Parità Completa Meccaniche D&D 5e Touch-First**.

---

# PILASTRO 1 — GESTURE TOUCH NATIVI & ERGONOMIA SMARTPHONE/TABLET (`js/app.js`, `css/app.css`, `js/views/scheda.js`)

1. **Swipe-to-Dismiss Reale su Tutti i Bottom Sheet**:
   - Trasforma `.sheet-handle` e l'area header di `.bottom-sheet` in un vero gesto touch (`touchstart` / `touchmove` / `touchend`): trascinando verso il basso il foglio segue il dito con `translateY`, attenua il backdrop in proporzione, e oltre una soglia (`> 90px` o velocità rapida) chiude il sheet con transizione fluida; sotto soglia rimbalza dolcemente in posizione.
2. **Swipe Orizzontale tra Sotto-Sezioni Scheda Smartphone**:
   - Su viewport `< 900px` in `scheda.js`, consenti lo swipe orizzontale (con soglia anti-conflitto sullo scroll verticale) per passare fluidamente tra `Caratteristiche & TS` ↔ `Abilità (18)` ↔ `Azioni, Magia & Tratti`, accompagnato da animazione slide leggera e haptic feedback.
3. **Long-Press Contestuale per Vantaggio / Svantaggio**:
   - Implementa un handler riutilizzabile `GrimorioApp.bindRollPress(el, label, mod)` (long-press `~420ms` su touch + click destro su mouse/tablet con tastiera):
     - Tap breve → tiro `d20` immediato (secondo modalità attiva).
     - Pressione prolungata (con feedback aptico) → apre un mini Bottom Sheet / popover rapidissimo con 3 pulsanti grandi: **Tira Normale**, **Vantaggio (2d20↑)**, **Svantaggio (2d20↓)**.
   - Applicalo a Caratteristiche, Tiri Salvezza, 18 Abilità, Iniziativa, Attacco Incantesimi e Azioni.
4. **Sticky Compact Vitals Bar su Smartphone**:
   - Quando il giocatore scorre verso il basso nella Scheda Personaggio su smartphone (`< 720px`), mostra una barra compatta sticky agganciata sotto la Top App Bar con **PF attuali/max + CA + tap rapido sul Keypad PF**, così i parametri vitali restano sempre leggibili e modificabili senza tornare in cima.
5. **Transizioni Fluide tra Viste SPA**:
   - Aggiungi una micro-transizione `fade + subtle translateY(6px)` (`160ms`, rispettando `prefers-reduced-motion`) al cambio vista in `GrimorioApp.navigate()`, preservando la posizione di scroll per vista dove utile.

---

# PILASTRO 2 — POTENZIAMENTO WRAPPER NATIVO KOTLIN (`MainActivity.kt`)

1. **Schermo Sempre Acceso al Tavolo (`Keep Screen On`)**:
   - Aggiungi in `GrimorioAndroidBridge`:
     ```kotlin
     @JavascriptInterface
     fun setKeepScreenOn(enabled: Boolean)
     ```
     che aggiunge/rimuove `WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON` su `runOnUiThread`.
   - Aggiungi un toggle **"Mantieni schermo acceso"** nel Bottom Sheet Menu (`openMoreSheet()`) e nella Sidebar tablet, salvato in `localStorage` e applicato automaticamente all'avvio dell'app.
2. **Pattern Aptici Differenziati**:
   - Potenzia `haptic(kind: String)` in `MainActivity.kt` per supportare 4 profili distinti:
     - `"tap"`: `KEYBOARD_TAP` (click leggero UI / slot)
     - `"roll"`: `CLOCK_TICK` / `CONTEXT_CLICK` (rotolio dado)
     - `"crit"`: `CONFIRM` (su API 30+, fallback `LONG_PRESS`) per 20 naturale / Riposo Lungo
     - `"alert"`: `REJECT` (su API 30+, fallback `LONG_PRESS`) per 1 naturale / danno critico / 0 PF
3. **Conferma Doppio-Back per Uscita**:
   - In `GrimorioApp.handleAndroidBack()`, quando non ci sono overlay né pagine precedenti nello stack, la prima pressione del tasto Indietro mostra un toast `"Premi ancora Indietro per uscire"` (finestra 2 secondi) e restituisce `'handled'`; la seconda pressione entro 2 secondi restituisce `'exit'`, prevenendo chiusure accidentali durante le sessioni!

---

# PILASTRO 3 — GRAFICA ARALDICA MOBILE/TABLET, DADI ANIMATI & AUDIO SFX (`css/app.css`, `css/themes.css`, `js/rules.js`)

1. **Estetica Manuscript Rifinita anche su Smartphone**:
   - Aggiungi dettagli ornamentali leggeri anche su `< 720px` (linea filettata oro sottile in testa alla pagina, **Scudo CA sagomato SVG**, gemme slot incantesimo con riflesso 3D e animazione glow al tap, chip Condizioni con colore semantico ad alto contrasto).
   - Assicura che i 6 temi (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`) mantengano contrasto WCAG AA su TopBar, BottomNav, Navigation Rail, Bottom Sheets e Card.
2. **Cartiglio Animato Lancio Dadi Poliedrici SVG**:
   - Aggiorna il Toast/Cartiglio dei tiri di dado e il **Vassoio Dadi Bottom Sheet** con icone **SVG poliedriche reali** (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`), animazione tumble + reveal, bagliore dorato su **Critico 20** e shake cremisi su **Fallimento 1**.
   - Nel Vassoio Dadi, aggiungi anche un campo rapido **Formula libera** (es. `2d6+4`, `8d6`) con preset frequenti (`2d6`, `3d6`, `4d6`, `8d6`).
3. **Floating HP Delta & Audio Procedurale Web Audio API**:
   - Mostra numeri fluttuanti (`-10`, `+6`) alle variazioni PF in Scheda, Party e Combattimento.
   - Integra un sintetizzatore opzionale `Grimorio.sfx` (Web Audio API 100% offline, toggle On/Off nel menu Altro/Sidebar) per dadi, critici, slot incantesimo, monete e cambio round.

---

# PILASTRO 4 — PARITÀ COMPLETA MECCANICHE D&D 5E TOUCH-FIRST (`js/db.js`, `js/views/*.js`)

1. **Keypad Numerico Touch PF (Bottom Sheet)**:
   - Toccando il blocco PF in `scheda.js` (o il pulsante dedicato) apri un **Bottom Sheet Tastierino Numerico stile calcolatrice mobile** (tasti grandi `0–9`, `⌫`, `÷2 Dimezza`, **Danno**, **Cura**, **PF Temp**).
   - Gestisce automaticamente l'assorbimento da `vitals.tempHp` e, se il personaggio è in **Concentrazione** e subisce danno, propone subito il pulsante **"Tira TS Costituzione (CD max(10, danno/2))"** con gestione mantenimento/rottura concentrazione.
2. **Tiri Salvezza contro la Morte (`deathSaves`)**:
   - Aggiungi `deathSaves: { successes: 0, failures: 0 }` e `hitDiceRemaining` in `js/db.js` mantenendo 100% retrocompatibilità con i backup JSON di Grimorio Web.
   - A `0 PF`, mostra automaticamente la card interattiva **TS contro la Morte** in `scheda.js` con tap sui pallini e bottone **"Tira TS Morte"** (regole complete 20 nat / 1 nat / stabilizzato / caduto).
3. **Riposo Breve Interattivo con Dadi Vita & Barra PE**:
   - Riposo Breve apre un Bottom Sheet con selettore/bottone "Spendi 1 Dado Vita" che scala `hitDiceRemaining` e cura `1dX + mod COS`.
   - Barra PE cliccabile in intestazione Scheda (`+ Aggiungi PE` via Bottom Sheet) con badge "Pronto al Level-Up!".
4. **Combattimento Pro & Mini-Compendio Condizioni SRD 5e**:
   - In `combattimento.js`: modifica iniziativa con 1 tap sul box iniziativa, gestione **condizioni sui nemici** via Bottom Sheet con le 14 condizioni 5e e **spiegazione regole in italiano** al tap su ogni chip condizione (anche in `scheda.js`), avviso Concentrazione al danno e timer turno opzionale.
   - In `inventario.js` e `scheda.js`: aggiungi chip preset rapidi (pozioni comuni, torcia, armi standard) nei modali di creazione.
5. **Aggiorna Service Worker (`sw.js`)**:
   - Incrementa `CACHE_NAME` (es. `grimorio-android-v2`) e aggiungi ogni nuovo file JS/CSS eventualmente creato a `CORE_ASSETS`.

---

# VINCOLI DI QUALITÀ & VERIFICA FINALE
- Mantieni **0 errori JS** e verifica che ogni chiamata `window.AndroidBridge.*` abbia il corrispondente `@JavascriptInterface` in `MainActivity.kt` e un fallback pulito quando aperta nel browser/PWA.
- Mantieni **touch target ≥ 44px**, safe-area `env(safe-area-inset-*)` e zero overflow orizzontale da `360px` (smartphone stretto) a `1280px` (tablet landscape).
- Preserva 100% la stampa A4 (`PrintManager` / `@media print`) e l'importazione di `ref/Backup File Json Database/grimorio-backup-2026-12-10 (1).json`.
````

---

## 4. PROMPT C (BONUS) — Audit & Verifica QA Post-Upgrade

Usa questo prompt al termine del Prompt A e/o del Prompt B per far eseguire all'agente un controllo rigoroso di qualità e correzione bug:

````markdown
# RUOLO E OBIETTIVO
Sei un QA Automation & Accessibility Engineer specializzato in web app e app Android WebView.
Esegui un audit completo post-upgrade su entrambi i progetti in `ref/` e `ref/grimorio-android/` e correggi immediatamente qualsiasi regressione trovata.

# CHECKLIST DI VERIFICA OBBLIGATORIA
1. **Integrità Sintattica & Cross-Reference**:
   - Verifica che tutti i file JS in `ref/js/` e `ref/grimorio-android/app/src/main/assets/www/js/` non abbiano errori di sintassi, backtick sbilanciati o riferimenti `onclick`/`onchange`/`oninput` a metodi inesistenti.
   - Verifica che tutte le chiamate `window.AndroidBridge.*` corrispondano ai metodi `@JavascriptInterface` di `MainActivity.kt` (inclusi `setKeepScreenOn` e i profili `haptic`).
   - Verifica validità di tutti i file XML Android, `manifest.webmanifest` e completezza di `CORE_ASSETS` in `sw.js`.
2. **Retrocompatibilità Dati JSON (Web ↔ Android)**:
   - Verifica che `ref/Backup File Json Database/grimorio-backup-2026-12-10 (1).json` venga normalizzato correttamente da entrambi i `db.js` senza perdere dati né generare `NaN` / `undefined` sui nuovi campi (`deathSaves`, `hitDiceRemaining`, ecc.).
   - Verifica che un backup esportato dalla versione aggiornata resti leggibile senza errori su entrambi i progetti.
3. **Audit Visivo, Temi & Accessibilità**:
   - Controlla che ogni nuovo componente rispetti tutti e **6 i temi fantasy** (`medievale`, `dark`, `elfico`, `arcano`, `nanico`, `miniato`) senza colori hardcoded illeggibili su sfondi scuri (`dark`, `arcano`).
   - Verifica supporto `@media (prefers-reduced-motion: reduce)`, chiusura con `Escape`, tasto Indietro Android e integrità di `@media print`.
4. **Report Finale**:
   - Riporta una tabella sintetica con esito di ogni controllo, eventuali bug individuati e corretti, e l'elenco dei file modificati.
````
