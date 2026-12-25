#!/usr/bin/env node
/* ==========================================================================
   Grimorio Server — zero-dependency HTTP static server + WebSocket relay
   Protocol: grimorio-rt-v1 (see docs/prompts/PROMPT_SPLIT_REALTIME_GRIMORIO.md)
   Usage:   node server.js [--port 8765] [--host 0.0.0.0]
   Only Node.js core modules are used (http, fs, path, crypto, os).
   ========================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// ---------------- Configuration ----------------
function argValue(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return process.env[`GRIMORIO_${name.toUpperCase()}`] || fallback;
}

const PORT = parseInt(argValue('port', '8765'), 10);
const HOST = argValue('host', '0.0.0.0');
const ROOT = path.resolve(__dirname, '..');
const STATIC_DIRS = ['grimorio-core', 'grimorio-master-web', 'grimorio-player-web', 'grimorio-web'];
const MAX_PAYLOAD = 256 * 1024;
const HEARTBEAT_MS = 25000;
const ROOM_IDLE_MS = 6 * 60 * 60 * 1000;
const ROOM_RE = /^GRM-[A-Z0-9]{4,8}$/;
const PLR_RE = /^PLR-[A-Z0-9]{4,8}$/;

const MASTER_ONLY_TYPES = new Set([
  'combat:state', 'map:state', 'roll:request', 'loot:push', 'rest:reply', 'char:full-request', 'char:assign-sheets', 'ambience:cue',
  'poll:open', 'poll:close', 'shop:open', 'shop:close', 'timer:sync', 'char:apply-effect', 'quest:sync', 'handout:push'
]);
const KNOWN_TYPES = new Set([
  ...MASTER_ONLY_TYPES,
  'map:token-move', 'map:ping', 'roll:result', 'roll:announce', 'chat:message', 'loot:ack',
  'rest:request', 'char:vitals', 'char:full', 'char:request-my-sheets', 'combat:end-turn', 'table:signal', 'state:request',
  'poll:vote', 'shop:buy', 'trade:offer', 'trade:reply'
]);
const SNAPSHOT_TYPES = new Set(['combat:state', 'map:state', 'poll:open', 'shop:open', 'timer:sync', 'quest:sync']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8'
};

// ---------------- Helpers ----------------
function lanAddresses() {
  const candidates = [];
  const ifaces = os.networkInterfaces();
  const virtualRe = /vethernet|wsl|hyper-v|virtualbox|vmware|vbox|docker|tailscale|zerotier|hamachi|loopback|nordlynx|wireguard|tun|tap/i;
  const wifiRe = /wi-?fi|wlan|wireless|airport|en0|eth0|ethernet/i;
  Object.keys(ifaces).forEach((name) => {
    (ifaces[name] || []).forEach((i) => {
      if (i.family !== 'IPv4' || i.internal) return;
      if (i.address.startsWith('169.254.')) return; // link-local unusable
      let score = 50;
      if (virtualRe.test(name)) score -= 40;
      if (wifiRe.test(name)) score += 30;
      if (i.address.startsWith('192.168.')) score += 20;
      else if (i.address.startsWith('10.')) score += 10;
      else if (i.address.startsWith('172.')) score -= 5;
      candidates.push({ address: i.address, name, score });
    });
  });
  candidates.sort((a, b) => b.score - a.score);
  return candidates.map(c => c.address);
}

function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function cleanStr(v, max = 80) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').slice(0, max);
}

function log(...args) {
  if (process.env.GRIMORIO_QUIET) return;
  console.log(new Date().toISOString().slice(11, 19), ...args);
}

// ---------------- Static HTTP ----------------
function landingPage() {
  const ips = lanAddresses();
  const primaryUrl = ips[0] ? `http://${ips[0]}:${PORT}/grimorio-player-web/index.html` : '';
  const links = ips.map(ip => `<li><code>http://${ip}:${PORT}/</code></li>`).join('');
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Il Grimorio — Tavolo Pronto</title>
<style>body{font-family:Georgia,serif;background:#231710;color:#f3e7d3;margin:0;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box;line-height:1.5}
main{max-width:680px;width:100%}h1{font-size:2rem;margin:0 0 8px}p{opacity:.9}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin:20px 0}
a.card{display:block;padding:22px;border-radius:14px;background:#3a271a;color:#f3e7d3;text-decoration:none;border:1.5px solid #8a623d;min-height:44px;transition:transform .15s,background .15s}
a.card:hover,a.card:focus-visible{background:#4a3221;outline:2px solid #d9a441;transform:translateY(-2px)}
a.card strong{display:block;font-size:1.3rem;margin-bottom:6px;color:#f7d794}
.box{padding:14px 16px;border-radius:12px;background:#2f1f15;border:1px solid #5c3f27;margin:16px 0}
code{background:#00000045;padding:3px 7px;border-radius:6px;font-size:.95rem}
.links{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}
.links a{color:#e7b85c;text-decoration:none;font-weight:bold}
.links a:hover{text-decoration:underline}</style></head>
<body><main>
<h1>Il Grimorio — Il Tavolo è Pronto!</h1>
<p>Scegli qui sotto chi sei in questa partita di Dungeons &amp; Dragons:</p>
<div class="grid">
  <a class="card" href="/grimorio-master-web/index.html"><strong>👑 Sono il Dungeon Master</strong>Apri la Regia del Tavolo, mostra il QR ai giocatori, gestisci campagne, mostri e mappa.</a>
  <a class="card" href="/grimorio-player-web/index.html"><strong>⚔️ Sono un Giocatore</strong>Apri la scheda del tuo eroe, tira i dadi e collegati al tavolo del Master.</a>
</div>
<div class="box">
  <strong>📱 Come far entrare gli altri telefoni e tablet (stesso Wi-Fi):</strong>
  <p style="margin:6px 0 8px;">Una volta aperta la Regia del Master, premi <strong>"🎲 Apri il Tavolo"</strong> e mostra il QR Code. In alternativa, gli altri dispositivi possono scrivere nel browser questo indirizzo:</p>
  <ul style="margin:0;padding-left:20px;">${links || '<li>Collega il PC al Wi-Fi di casa per vedere l\'indirizzo da condividere.</li>'}</ul>
  ${primaryUrl ? `<p style="margin:8px 0 0;font-size:.92rem;opacity:.85;">Accesso diretto per i Giocatori: <code>${primaryUrl}</code></p>` : ''}
</div>
<div class="links">
  <a href="/grimorio-master-web/guida.html">📖 Guida Semplice (Master)</a>
  <a href="/grimorio-player-web/guida.html">📖 Guida Semplice (Giocatori)</a>
  <a href="/grimorio-web/index.html">Versione classica</a>
</div>
</main></body></html>`;
}

function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400); res.end('Bad request'); return;
  }

  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
    res.end(landingPage());
    return;
  }
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, protocol: 'grimorio-rt-v1' }));
    return;
  }
  if (urlPath === '/api/server-info') {
    const isLoopbackOnly = HOST === '127.0.0.1' || HOST === 'localhost' || HOST === '::1';
    const ips = isLoopbackOnly ? ['127.0.0.1'] : lanAddresses();
    const addr = server.address();
    const actualPort = (addr && typeof addr === 'object' && addr.port) ? addr.port : PORT;
    const primaryLanIp = ips[0] || null;
    res.writeHead(200, {
      'Content-Type': MIME['.json'],
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({
      ok: true,
      protocol: 'grimorio-rt-v1',
      port: actualPort,
      lanIps: ips,
      primaryLanIp,
      wsLanUrl: primaryLanIp ? `ws://${primaryLanIp}:${actualPort}/ws` : null,
      playerJoinLanUrl: primaryLanIp ? `http://${primaryLanIp}:${actualPort}/grimorio-player-web/sessione.html` : null,
      roomsCount: rooms.size
    }));
    return;
  }

  const segments = urlPath.split('/').filter(Boolean);
  if (!segments.length || !STATIC_DIRS.includes(segments[0])) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
  }
  let filePath = path.resolve(ROOT, ...segments);
  const base = path.resolve(ROOT, segments[0]);
  if (filePath !== base && !filePath.startsWith(base + path.sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.stat(filePath, (err, st) => {
    if (!err && st.isDirectory()) {
      if (!urlPath.endsWith('/')) {
        res.writeHead(301, { Location: urlPath + '/' }); res.end(); return;
      }
      filePath = path.join(filePath, 'index.html');
    }
    fs.readFile(filePath, (err2, data) => {
      if (err2) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(data);
    });
  });
}

// ---------------- WebSocket (RFC 6455) ----------------
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload || '');
  const len = data.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  header[0] = 0x80 | opcode;
  return Buffer.concat([header, data]);
}

class WsConnection {
  constructor(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragOpcode = 0;
    this.alive = true;
    this.closed = false;
    this.onmessage = null;
    this.onclose = null;
    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._finalize());
    socket.on('error', () => this._finalize());
  }

  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    if (this.buffer.length > MAX_PAYLOAD * 2 + 16) { this.close(1009, 'Message too big'); return; }
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        const big = this.buffer.readBigUInt64BE(2);
        if (big > BigInt(MAX_PAYLOAD)) { this.close(1009, 'Message too big'); return; }
        len = Number(big);
        offset = 10;
      }
      if (!masked) { this.close(1002, 'Client frames must be masked'); return; }
      if (len > MAX_PAYLOAD) { this.close(1009, 'Message too big'); return; }
      if (this.buffer.length < offset + 4 + len) return;
      const mask = this.buffer.slice(offset, offset + 4);
      const payload = Buffer.alloc(len);
      for (let i = 0; i < len; i++) payload[i] = this.buffer[offset + 4 + i] ^ mask[i % 4];
      this.buffer = this.buffer.slice(offset + 4 + len);
      this._handleFrame(fin, opcode, payload);
      if (this.closed) return;
    }
  }

  _handleFrame(fin, opcode, payload) {
    if (opcode === 0x8) { this.close(1000, ''); return; }
    if (opcode === 0x9) { this._write(encodeFrame(0xA, payload)); return; }
    if (opcode === 0xA) { this.alive = true; return; }
    if (opcode === 0x1 || opcode === 0x2) {
      this.fragments = [payload];
      this.fragOpcode = opcode;
    } else if (opcode === 0x0) {
      this.fragments.push(payload);
    } else {
      return;
    }
    const total = this.fragments.reduce((s, b) => s + b.length, 0);
    if (total > MAX_PAYLOAD) { this.close(1009, 'Message too big'); return; }
    if (!fin) return;
    const msg = Buffer.concat(this.fragments);
    this.fragments = [];
    if (this.fragOpcode === 0x1 && typeof this.onmessage === 'function') {
      this.alive = true;
      this.onmessage(msg.toString('utf8'));
    }
  }

  _write(buf) {
    if (this.closed || this.socket.destroyed) return;
    try { this.socket.write(buf); } catch { /* ignore */ }
  }

  send(obj) {
    this._write(encodeFrame(0x1, JSON.stringify(obj)));
  }

  ping() {
    this._write(encodeFrame(0x9, Buffer.alloc(0)));
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const body = Buffer.alloc(2 + Buffer.byteLength(reason));
    body.writeUInt16BE(code, 0);
    body.write(reason, 2);
    this._write(encodeFrame(0x8, body));
    try { this.socket.end(); } catch { /* ignore */ }
    this._finalize();
  }

  _finalize() {
    if (this.closed) return;
    this.closed = true;
    try { this.socket.destroy(); } catch { /* ignore */ }
    if (typeof this.onclose === 'function') this.onclose();
  }
}

// ---------------- Rooms ----------------
const rooms = new Map(); // code -> { code, hostKeyHash, clients: Map, snapshot: {}, lastActivity }

function hashKey(k) {
  return crypto.createHash('sha256').update(String(k || '')).digest('hex');
}

function peerInfo(c) {
  return {
    clientId: c.clientId,
    role: c.role,
    name: c.name,
    characterId: c.characterId || null,
    playerCode: c.playerCode || null
  };
}

function broadcastPresence(room) {
  const peers = [...room.clients.values()].map(peerInfo);
  room.clients.forEach(c => c.ws.send({ t: 'presence', room: room.code, peers }));
}

function resolveTargets(room, sender, to) {
  const all = [...room.clients.values()];
  if (!to || to === 'all') return all.filter(c => c !== sender);
  if (to === 'master') return all.filter(c => c.role === 'master' && c !== sender);
  if (typeof to === 'string' && to.startsWith('char:')) {
    const cid = to.slice(5);
    return all.filter(c => c.characterId === cid && c !== sender);
  }
  return all.filter(c => c.clientId === to && c !== sender);
}

function handleHello(conn, msg) {
  const code = cleanStr(msg.room, 16).toUpperCase();
  const role = msg.role === 'master' ? 'master' : 'player';
  if (!ROOM_RE.test(code)) {
    conn.ws.send({ t: 'error', code: 'bad-room', message: 'Codice stanza non valido (formato GRM-XXXX).' });
    return;
  }
  let room = rooms.get(code);
  if (role === 'master') {
    const keyHash = hashKey(msg.hostKey);
    if (!msg.hostKey || String(msg.hostKey).length < 8) {
      conn.ws.send({ t: 'error', code: 'bad-host-key', message: 'Chiave Master mancante.' });
      return;
    }
    if (!room) {
      room = { code, hostKeyHash: keyHash, clients: new Map(), snapshot: {}, lastActivity: Date.now() };
      rooms.set(code, room);
      log(`[room] creata ${code}`);
    } else if (room.hostKeyHash !== keyHash) {
      conn.ws.send({ t: 'error', code: 'host-key-mismatch', message: 'Questa stanza appartiene a un altro Master.' });
      return;
    }
  } else if (!room) {
    conn.ws.send({ t: 'error', code: 'room-not-found', message: `La stanza ${code} non esiste o il Master non l'ha ancora aperta.` });
    return;
  }

  // Leave a previous room if the same socket says hello again
  if (conn.room && conn.room !== room) leaveRoom(conn);

  conn.room = room;
  conn.role = role;
  conn.name = cleanStr(msg.name, 40) || (role === 'master' ? 'Dungeon Master' : 'Giocatore');
  conn.characterId = role === 'player' ? (cleanStr(msg.characterId, 60) || null) : null;
  const rawPlr = cleanStr(msg.playerCode, 20).toUpperCase();
  conn.playerCode = (role === 'player' && PLR_RE.test(rawPlr)) ? rawPlr : null;
  conn.clientId = conn.clientId || uid('cl');
  room.clients.set(conn.clientId, conn);
  room.lastActivity = Date.now();

  conn.ws.send({
    t: 'welcome',
    protocol: 'grimorio-rt-v1',
    room: code,
    clientId: conn.clientId,
    role,
    peers: [...room.clients.values()].map(peerInfo),
    snapshot: room.snapshot
  });
  broadcastPresence(room);
  log(`[room] ${code} + ${role} "${conn.name}" (${room.clients.size} connessi)`);
}

function handleMsg(conn, msg) {
  const room = conn.room;
  if (!room) { conn.ws.send({ t: 'error', code: 'not-joined', message: 'Entra prima in una stanza.' }); return; }
  const type = cleanStr(msg.type, 40);
  if (!KNOWN_TYPES.has(type)) { conn.ws.send({ t: 'error', code: 'unknown-type', message: `Tipo evento sconosciuto: ${type}` }); return; }
  if (MASTER_ONLY_TYPES.has(type) && conn.role !== 'master') {
    conn.ws.send({ t: 'error', code: 'forbidden', message: `Solo il Master può inviare "${type}".` });
    return;
  }
  let to = msg.to == null ? 'all' : cleanStr(msg.to, 80);
  // Personal character sheet delivery MUST NEVER be broadcast to all players!
  if (type === 'char:assign-sheets' && (!to || to === 'all' || to === 'master')) {
    conn.ws.send({ t: 'error', code: 'forbidden', message: 'Le schede personali devono essere inviate solo al singolo giocatore destinatario.' });
    return;
  }
  // Players may address the whole table, the Master, or a specific peer ONLY for P2P trade offers/replies
  if (conn.role === 'player' && to !== 'all' && to !== 'master') {
    const target = room.clients.get(to);
    if (type === 'trade:offer' || type === 'trade:reply') {
      if (!target || target === conn) {
        conn.ws.send({ t: 'error', code: 'invalid-target', message: 'Compagno destinatario dello scambio non connesso.' });
        return;
      }
    } else if (!target || target.role !== 'master') {
      to = 'master';
    }
  }
  const out = {
    t: 'msg',
    id: uid('m'),
    ts: Date.now(),
    from: peerInfo(conn),
    to,
    type,
    payload: msg.payload == null ? {} : msg.payload
  };
  if (SNAPSHOT_TYPES.has(type) && to === 'all') {
    if (type === 'timer:sync' && msg.payload && msg.payload.active === false) {
      delete room.snapshot['timer:sync'];
    } else {
      room.snapshot[type] = out;
    }
  } else if (type === 'poll:close' && to === 'all') {
    delete room.snapshot['poll:open'];
  } else if (type === 'shop:close' && to === 'all') {
    delete room.snapshot['shop:open'];
  }
  room.lastActivity = Date.now();
  resolveTargets(room, conn, to).forEach(c => c.ws.send(out));
  if (msg.ack) conn.ws.send({ t: 'ack', id: out.id, ref: cleanStr(msg.ack, 40) });
}

function leaveRoom(conn) {
  const room = conn.room;
  if (!room) return;
  room.clients.delete(conn.clientId);
  room.lastActivity = Date.now();
  conn.room = null;
  broadcastPresence(room);
  log(`[room] ${room.code} - "${conn.name}" (${room.clients.size} connessi)`);
}

function onUpgrade(req, socket) {
  let pathname = '/';
  try { pathname = new URL(req.url, 'http://x').pathname; } catch { /* ignore */ }
  const key = req.headers['sec-websocket-key'];
  if (pathname !== '/ws' || !key || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '', ''
  ].join('\r\n'));
  socket.setNoDelay(true);

  const ws = new WsConnection(socket);
  const conn = { ws, room: null, role: null, name: '', clientId: null, characterId: null };
  connections.add(conn);

  ws.onmessage = (text) => {
    let msg;
    try { msg = JSON.parse(text); } catch {
      ws.send({ t: 'error', code: 'bad-json', message: 'Messaggio non valido.' });
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ping') { ws.send({ t: 'pong', ts: Date.now() }); return; }
    if (msg.t === 'hello') { handleHello(conn, msg); return; }
    if (msg.t === 'msg') { handleMsg(conn, msg); return; }
    if (msg.t === 'leave') { leaveRoom(conn); return; }
  };
  ws.onclose = () => {
    leaveRoom(conn);
    connections.delete(conn);
  };
}

const connections = new Set();

// Heartbeat + idle room cleanup
setInterval(() => {
  connections.forEach((conn) => {
    if (!conn.ws.alive) { conn.ws.close(1001, 'Heartbeat timeout'); return; }
    conn.ws.alive = false;
    conn.ws.ping();
  });
  const now = Date.now();
  rooms.forEach((room, code) => {
    if (room.clients.size === 0 && now - room.lastActivity > ROOM_IDLE_MS) {
      rooms.delete(code);
      log(`[room] eliminata ${code} (inattiva)`);
    }
  });
}, HEARTBEAT_MS).unref();

// ---------------- Boot ----------------
const server = http.createServer(serveStatic);
server.on('upgrade', onUpgrade);
server.listen(PORT, HOST, () => {
  log(`Grimorio Server in ascolto su http://localhost:${PORT}/  (WebSocket: ws://localhost:${PORT}/ws)`);
  lanAddresses().forEach(ip => log(`  Rete locale: http://${ip}:${PORT}/`));
});

module.exports = { server, rooms };
