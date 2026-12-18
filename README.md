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

## Avvio rapido (Web + LAN)
1. **Con server LAN condiviso** (richiede Node.js 18+, zero `npm install`):
   ```bash
   node grimorio-server/server.js
   ```
   Apri l'indirizzo stampato a console (es. `http://localhost:8765/`):
   - **Master**: `/grimorio-master-web/index.html` → clicca **Apri Stanza Live** per generare codice `GRM-XXXX` e QR.
   - **Giocatori**: `/grimorio-player-web/sessione.html` (o app Android *Grimorio Player*) → entra con codice o QR.
2. **Senza server (stesso PC / test doppio monitor)**: apri `grimorio-master-web/index.html` e `grimorio-player-web/sessione.html` in due schede del browser e scegli la modalità **Locale stesso browser (`BroadcastChannel`)**.
3. **100% Offline**: in entrambe le app resta sempre disponibile il centro **Sync Offline** (`GRM1:` / QR / `.grimorio-pkt.json`).

## Compilazione Android (2 APK distinti)
Apri `grimorio-android/` in Android Studio e compila i due flavor:
- `assembleMasterDebug` / `assembleMasterRelease` → **Grimorio Master** (`com.grimorio.app.master`)
- `assemblePlayerDebug` / `assemblePlayerRelease` → **Grimorio Player** (`com.grimorio.app.player`)
