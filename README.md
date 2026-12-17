# Il Grimorio — D&D 5e (Web App & Android App)

Struttura ordinata del progetto:

```text
ref/
├── grimorio-web/          # 🌐 Web App Desktop/Browser (apri index.html)
│   ├── index.html         # Punto di ingresso — Scheda Personaggio
│   ├── incantesimi.html   # Magia & Slot
│   ├── inventario.html    # Zaino, Peso & Monete
│   ├── diario.html        # Diario di Sessione (pubblico + privato)
│   ├── sessione.html      # Giocatore: Vista Sessione & Modalità Al Tavolo
│   ├── sync.html          # Centro Sincronizzazione Offline (QR / Codice / File)
│   ├── archivio.html      # Backup JSON & Archivio Schede
│   ├── dm-campagna.html   # Master: Campagne, Sessioni & Distribuzione Ricompense
│   ├── party.html         # Master: Dashboard Party & Freschezza Sync
│   ├── dm-incontri.html   # Master: Costruttore Incontri 5e
│   ├── dm-bestiario.html  # Master: Bestiario SRD & PNG Segreti
│   ├── combattimento.html # Master: Tracker Iniziativa, AoE & Condizioni
│   ├── dm-note.html       # Master: Note Segrete, Tabelle Casuali & Timer
│   ├── css/               # Fogli di stile (6 temi fantasy + stampa A4)
│   └── js/                # Motore DB v2, Ruoli/PIN, Sync, DM 5e, QR SVG
│
├── grimorio-android/      # 📱 App Android nativa (Kotlin + WebView/PWA)
│   └── app/src/main/      # MainActivity.kt, AndroidManifest.xml, assets/www/
│
├── backups/               # 💾 Database JSON pronti da importare in Archivio
│   ├── campagna prova.json                 # Campagna simulata 1 anno (52 sessioni, v2)
│   └── grimorio-backup-2026-12-10 (1).json # Backup originale retrocompatibile (v1)
│
├── docs/                  # 📚 Design System e Prompt generati
│   ├── grimorio_design_system.md
│   └── prompts/
│       ├── PROMPT_UPGRADE_GRIMORIO.md
│       ├── PROMPT_MASTER_GIOCATORI.md
│       ├── PROMPT_SIMULAZIONE_CAMPAGNA_QA.md
│       └── PROMPT_FIX_POST_SIMULAZIONE.md
│
└── design-reference/      # 🎨 Mockup HTML iniziali di riferimento
```

## Avvio rapido
- **Web App**: apri `grimorio-web/index.html` nel browser.
- **App Android**: apri la cartella `grimorio-android/` in Android Studio per compilare l'APK/AAB (oppure servi `grimorio-android/app/src/main/assets/www/` come PWA).
- **Importa la campagna di prova**: entra in *Modalità Master* → **Backup & Schede** → **Importa JSON** e seleziona `backups/campagna prova.json`.
