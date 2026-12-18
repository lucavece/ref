# Grimorio Server (LAN / Cloud WebSocket Relay)

Server leggero **zero-dipendenze** in Node.js puro (usa solo `http`, `fs`, `path`, `crypto`, `os`) che:
1. Serve staticamente `grimorio-master-web/`, `grimorio-player-web/`, `grimorio-core/` e `grimorio-web/`.
2. Gestisce le stanze live `GRM-XXXX` tramite WebSocket (`/ws`, protocollo `grimorio-rt-v1`).
3. Applica i permessi di ruolo (solo il Master può inviare stato combattimento, mappa, richieste di tiro, bottino, atmosfera) e mantiene gli snapshot per chi si riconnette.

## Avvio rapido

- **Windows (1 clic)**: fai doppio clic su `Avvia-Grimorio-Tavolo.bat` (apre automaticamente la Regia Live del Master nel browser).
- **macOS / Linux**: `./avvia-grimorio-tavolo.sh`
- **Terminale**:
  ```bash
  node server.js
  ```

Opzioni disponibili (o variabili d'ambiente `GRIMORIO_PORT`, `GRIMORIO_HOST`):

```bash
node server.js --port 8765 --host 0.0.0.0
```

All'avvio il server rileva automaticamente l'IP Wi-Fi locale (esposto su `GET /api/server-info`): il QR e il codice invito `GRMLIVE:...` generati dalla Regia Master punteranno sempre all'IP LAN reale del PC, pronti per gli smartphone/tablet al tavolo.

## Endpoints
- `GET /` — Pagina hub con link a Master, Player e indirizzi LAN
- `GET /health` — Stato JSON (`{ ok: true, rooms, protocol }`)
- `GET /api/server-info` — IP Wi-Fi LAN rilevati, URL WebSocket e link di join per QR
- `WS /ws` — Relay WebSocket `grimorio-rt-v1`
