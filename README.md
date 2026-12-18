# Il Grimorio v3 — D&D 5e (Split Master / Player & Tavolo Condiviso Live)

Struttura del monorepo:

```text
ref/
├── grimorio-core/         # 🧩 Core condiviso (DB, Ruoli, Sync GRM1:, Realtime WS/BC, Mappa Tattica, Live UI, 6 Temi)
├── grimorio-server/       # 📡 Server WebSocket + HTTP zero-dipendenze (LAN / Cloud, protocollo grimorio-rt-v1)
├── grimorio-master-web/   # 👑 Web App dedicata al Dungeon Master (Regia Live, Battaglia & Mappa, Party, Bestiario, Note)
├── grimorio-player-web/   # ⚔️ Web App dedicata al Giocatore (Scheda PG, Tavolo Live, Magia, Zaino, Diario, Level-Up)
├── grimorio-web/          # 🌐 Hub di avvio / Versione classica retrocompatibile
├── grimorio-android/      # 📱 App Android nativa con 2 productFlavors:
│                          #    - master -> com.grimorio.app.master ("Grimorio Master")
│                          #    - player -> com.grimorio.app.player ("Grimorio Player")
├── backups/               # 💾 Database JSON v1/v2 pronti da importare
├── docs/                  # 📚 Design System & Suite di Prompt (incluso PROMPT_SPLIT_REALTIME_GRIMORIO.md)
└── design-reference/      # 🎨 Mockup HTML iniziali di riferimento
```

## Avvio rapido (Connessione Zero-Attrito Web + Android)
1. **Master su PC (1 clic)**: fai doppio clic su `grimorio-server/Avvia-Grimorio-Tavolo.bat` (Windows) oppure esegui `node grimorio-server/server.js`. Si aprirà la **Regia Live**: clicca **🎲 Apri Tavolo Live** per ottenere QR (con IP Wi-Fi reale) e codice invito `GRMLIVE:...`.
2. **Master su Tablet/Smartphone Android**: apri **Grimorio Master** → **Regia Live** → **🎲 Apri Tavolo Wi-Fi**. Il dispositivo avvia automaticamente il server LAN integrato (`GrimorioLanServer.kt`) senza bisogno di un PC!
3. **Giocatori (Web o Android)**: apri **Grimorio Player** → **Tavolo Live** → inquadra il QR con **📷 QR**, incolla `GRMLIVE:...` oppure tocca uno dei **Tavoli Recenti**.
4. **Senza server (doppio monitor / stesso PC)**: apri Master e Player nello stesso browser e usa la modalità *Stesso browser (`BroadcastChannel`)*.
5. **100% Offline**: in entrambe le app resta sempre disponibile **Sync Offline** (`GRM1:` / QR / `.grimorio-pkt.json`).

## Compilazione Android (2 APK distinti)
Apri `grimorio-android/` in Android Studio e compila i due flavor:
- `assembleMasterDebug` / `assembleMasterRelease` → **Grimorio Master** (`com.grimorio.app.master`)
- `assemblePlayerDebug` / `assemblePlayerRelease` → **Grimorio Player** (`com.grimorio.app.player`)
