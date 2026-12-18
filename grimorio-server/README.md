# Grimorio Server (LAN / Cloud WebSocket Relay)

Server leggero **zero-dipendenze** in Node.js puro (usa solo `http`, `fs`, `path`, `crypto`, `os`) che:
1. Serve staticamente `grimorio-master-web/`, `grimorio-player-web/`, `grimorio-core/` e `grimorio-web/`.
2. Gestisce le stanze live `GRM-XXXX` tramite WebSocket (`/ws`, protocollo `grimorio-rt-v1`).
3. Applica i permessi di ruolo (solo il Master può inviare stato combattimento, mappa, richieste di tiro, bottino, atmosfera) e mantiene gli snapshot per chi si riconnette.

## Avvio rapido

```bash
node server.js
```

Opzioni disponibili (o variabili d'ambiente `GRIMORIO_PORT`, `GRIMORIO_HOST`):

```bash
node server.js --port 8765 --host 0.0.0.0
```

All'avvio il server stampa gli indirizzi IP della rete Wi-Fi locale (es. `http://192.168.1.20:8765/`):
- Il **Master** apre `/grimorio-master-web/index.html` e crea una stanza `GRM-XXXX`.
- I **Giocatori** aprono `/grimorio-player-web/sessione.html` (da browser o dall'app Android *Grimorio Player*) e scansionano il QR o inseriscono il codice stanza.

## Endpoints
- `GET /` — Pagina hub con link a Master, Player e indirizzi LAN
- `GET /health` — Stato JSON (`{ ok: true, rooms, protocol }`)
- `WS /ws` — Relay WebSocket `grimorio-rt-v1`
