                                                                                                                            # Grimorio — App Android (Smartphone & Tablet)

Applicazione Android completa per la gestione delle schede personaggio D&D 5e, progettata per **smartphone e tablet Android** con parità funzionale al 100% rispetto alla web app **Grimorio**.

## Caratteristiche Principali

- **7 Sezioni complete**: Scheda Personaggio, Lista Incantesimi, Inventario ed Equipaggiamento, Tracker di Combattimento, Diario di Sessione, Panoramica del Party, Archivio Schede.
- **Layout adattivo Android**:
  - **Smartphone (`< 720dp`)**: Top App Bar compatta con selettore rapido personaggio, Bottom Navigation Bar, Bottom Sheet per dettagli (Incantesimi, Inventario, Diario), Vassoio Dadi a comparsa e gestione nativa del tasto Indietro Android.
  - **Tablet (`720dp–1023dp`)**: Navigation Rail laterale e Split View Master-Detail affiancato.
  - **Tablet Landscape (`≥ 1024dp`)**: Sidebar rilegata in pelle completa con selettore PG, temi e lancio rapido dadi.
- **6 Temi Fantasy originali**: Medievale, Dark Fantasy, Elfico, Arcano, Nanico, Codice Miniato (con sincronizzazione automatica della Status Bar e Navigation Bar Android).
- **100% Offline & Compatibile con Grimorio Web**: database IndexedDB locale con Import/Export JSON pienamente compatibile con i file `.json` (`grimorio-database` e `grimorio-character`) di Grimorio Web.
- **Integrazioni Native Android (`MainActivity.kt`)**:
  - Salvataggio JSON tramite Storage Access Framework (`Salva con nome`) e condivisione nativa Android (`Share`).
  - Selezione file JSON e ritratti dalla Galleria tramite `onShowFileChooser`.
  - Stampa e salvataggio PDF A4 tematizzato tramite `PrintManager` Android.
  - Feedback aptico sui tiri di dado.

---

## Opzione 1 — Compilare l'APK con Android Studio

1. Apri **Android Studio** (Ladybug / Meerkat o successivo).
2. Seleziona **Open** e scegli questa cartella (`grimorio-android`).
3. Attendi la sincronizzazione Gradle automatica.
4. Per installare direttamente sul dispositivo: collega il telefono o tablet Android (con Debug USB attivo) e premi **Run ▶**.
5. Per generare l'APK da trasferire manualmente: **Build → Build Bundle(s) / APK(s) → Build APK(s)**. L'APK sarà in `app/build/outputs/apk/debug/app-debug.apk`.

## Opzione 2 — Compilare l'APK in Cloud con GitHub Actions (senza installare nulla)

1. Carica la cartella `grimorio-android` in un repository GitHub.
2. Apri la scheda **Actions → Build Grimorio Android APK → Run workflow**.
3. Al termine della build (circa 2 minuti), scarica `grimorio-android-debug-apk` dagli artifact e installalo sul tuo smartphone o tablet Android.

## Opzione 3 — Usare e testare subito come PWA Offline su Android

La directory `app/src/main/assets/www/` è anche una **PWA offline completa**:
1. Avvia un server locale dalla cartella `app/src/main/assets/www/`:
   ```bash
   python -m http.server 8080
   ```
2. Apri `http://localhost:8080` dal browser (o l'IP del PC dal browser Chrome del telefono/tablet sulla stessa rete Wi-Fi, oppure pubblica la cartella `www` su GitHub Pages / Netlify per HTTPS).
3. Su Chrome Android tocca il menu **⋮ → Aggiungi a schermata Home / Installa app**.
