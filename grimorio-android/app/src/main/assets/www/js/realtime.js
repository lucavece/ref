/* ==========================================================================
   GrimorioRealtime — shared live connection between Master and Players
   Transports: WebSocket (grimorio-server, LAN/cloud) or BroadcastChannel (same browser).
   Protocol: grimorio-rt-v1. Shared by Web (Master / Player) and Android.
   ========================================================================== */

(function () {
  'use strict';

  const KEYS = {
    session: 'grimorio_rt_session_v1',   // { room, server, transport, name, characterId, auto }
    hostKeys: 'grimorio_rt_hostkeys_v1', // { [room]: hostKey } (Master only)
    server: 'grimorio_rt_server_v1',
    recent: 'grimorio_rt_recent_v1'      // [{ room, server, transport, label, lastUsedAt }]
  };
  let detectedServerInfo = null; // { primaryLanIp, port, wsLanUrl, playerJoinLanUrl, source }
  const FEED_PREFIX = 'grimorio_rt_feed_v1_';
  const FEED_MAX = 60;
  const MASTER_ONLY_TYPES = [
    'combat:state', 'map:state', 'roll:request', 'loot:push', 'rest:reply', 'char:full-request', 'char:assign-sheets', 'ambience:cue',
    'poll:open', 'poll:close', 'shop:open', 'shop:close', 'timer:sync', 'char:apply-effect', 'quest:sync', 'handout:push'
  ];
  const SNAPSHOT_TYPES = ['combat:state', 'map:state', 'poll:open', 'shop:open', 'timer:sync', 'quest:sync'];
  const ROOM_RE = /^GRM-[A-Z0-9]{4,8}$/;

  const listeners = {};   // type -> [cb]
  const statusListeners = [];
  const presenceListeners = [];

  let transport = null;   // active transport object
  let status = 'offline'; // offline | connecting | online | reconnecting | error
  let lastError = '';
  let session = null;
  let clientId = null;
  let peers = [];
  let snapshot = {};
  let reconnectTimer = null;
  let reconnectDelay = 1000;
  let manualClose = false;
  let everConnected = false;
  let connectAttempts = 0;
  const MAX_INITIAL_ATTEMPTS = 3;
  const MAX_RECONNECT_ATTEMPTS = 8;

  // ---------------- Utilities ----------------
  function readJson(store, key, fallback) {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function writeJson(store, key, value) {
    try { store.setItem(key, JSON.stringify(value)); } catch { /* ignore quota */ }
  }

  function randomId(prefix, len = 8) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    if (window.crypto && crypto.getRandomValues) {
      const arr = new Uint8Array(len);
      crypto.getRandomValues(arr);
      arr.forEach(b => { out += chars[b % chars.length]; });
    } else {
      for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    }
    return `${prefix}_${out}`;
  }

  function getRole() {
    if (window.GrimorioRoles && typeof GrimorioRoles.getRole === 'function') return GrimorioRoles.getRole() || 'player';
    return 'player';
  }

  function isMaster() { return getRole() === 'master'; }

  function normalizeRoom(code) {
    let c = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (/^[A-Z0-9]{4,8}$/.test(c)) c = `GRM-${c}`;
    return c;
  }

  function isValidRoom(code) { return ROOM_RE.test(normalizeRoom(code)); }

  function createRoomCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous 0/O/1/I
    let out = '';
    const arr = new Uint8Array(4);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for (let i = 0; i < 4; i++) arr[i] = Math.floor(Math.random() * 256);
    arr.forEach(b => { out += alphabet[b % alphabet.length]; });
    return `GRM-${out}`;
  }

  function getHostKey(room) {
    const map = readJson(localStorage, KEYS.hostKeys, {});
    if (!map[room]) {
      map[room] = randomId('hk', 24);
      writeJson(localStorage, KEYS.hostKeys, map);
    }
    return map[room];
  }

  function isLocalhostHost(h) {
    return !h || h === 'localhost' || h === '127.0.0.1' || h === '::1';
  }

  async function probeServerUrl(httpBase, timeoutMs = 1100) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(`${httpBase}/api/server-info`, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      if (resp.ok) {
        const info = await resp.json();
        if (info && info.ok && info.protocol === 'grimorio-rt-v1') return info;
      }
    } catch { /* unreachable */ }
    finally { if (timer) clearTimeout(timer); }
    return null;
  }

  async function refreshServerInfo() {
    detectedServerInfo = null;
    // 1. Check embedded Android Master LAN server first
    if (window.AndroidBridge && typeof AndroidBridge.getLanServerInfo === 'function') {
      try {
        const raw = AndroidBridge.getLanServerInfo();
        const info = raw ? JSON.parse(raw) : null;
        if (info && info.running) {
          const p = info.port || 8765;
          const ip = info.ip || '';
          detectedServerInfo = {
            primaryLanIp: ip || null,
            port: p,
            wsLocalUrl: info.wsLocalUrl || `ws://127.0.0.1:${p}/ws`,
            wsLanUrl: ip ? `ws://${ip}:${p}/ws` : `ws://127.0.0.1:${p}/ws`,
            playerJoinLanUrl: ip ? `http://${ip}:${p}/grimorio-player-web/sessione.html` : null,
            source: 'android-lan'
          };
          return detectedServerInfo;
        }
      } catch { /* ignore */ }
    }
    // 2. Probe current HTTP(S) origin for grimorio-server /api/server-info
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      if (location.hostname !== 'appassets.androidplatform.net') {
        const info = await probeServerUrl('');
        if (info) {
          detectedServerInfo = Object.assign({
            source: 'node-server',
            wsLocalUrl: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
          }, info);
          return detectedServerInfo;
        }
      }
    }
    // 3. Also probe local PC grimorio-server on default port 8765 (useful when opened via file:// or Live Server)
    if (location.hostname !== 'appassets.androidplatform.net') {
      const localInfo = await probeServerUrl('http://127.0.0.1:8765', 900);
      if (localInfo) {
        detectedServerInfo = Object.assign({
          source: 'node-local-8765',
          wsLocalUrl: `ws://127.0.0.1:${localInfo.port || 8765}/ws`
        }, localInfo);
        return detectedServerInfo;
      }
    }
    return null;
  }

  function getServerInfo() { return detectedServerInfo; }

  // ---------------- Universal Zero-Friction Invite Code (GRMLIVE:) ----------------
  function getPublicWsUrl() {
    if (!session || session.transport === 'local') return '';
    const srv = session.server || '';
    if (!srv) return '';
    try {
      const u = new URL(srv);
      if (isLocalhostHost(u.hostname) && detectedServerInfo && detectedServerInfo.wsLanUrl) {
        return detectedServerInfo.wsLanUrl;
      }
    } catch { /* ignore */ }
    return srv;
  }

  function encodeInviteCode() {
    if (!session || !session.room) return '';
    if (session.transport === 'local') return `GRMLIVE:${session.room}@local`;
    const ws = getPublicWsUrl();
    if (!ws) return `GRMLIVE:${session.room}@local`;
    try {
      const u = new URL(ws);
      const proto = u.protocol === 'wss:' ? 'wss://' : '';
      const pathPart = (u.pathname && u.pathname !== '/ws' && u.pathname !== '/') ? u.pathname : '';
      return `GRMLIVE:${session.room}@${proto}${u.host}${pathPart}`;
    } catch {
      return `GRMLIVE:${session.room}@${ws}`;
    }
  }

  function parseInviteInput(raw) {
    const txt = String(raw || '').trim();
    if (!txt) throw new Error('Inserisci un codice invito o un codice stanza.');

    // 1. Compact GRMLIVE:<ROOM>@<host[:port]|local|wss://...>
    const liveMatch = txt.match(/GRMLIVE:([A-Z0-9-]+)(?:@([^\s]+))?/i);
    if (liveMatch) {
      const room = normalizeRoom(liveMatch[1]);
      if (!isValidRoom(room)) throw new Error('Codice stanza non valido.');
      const target = (liveMatch[2] || '').trim();
      if (!target || target.toLowerCase() === 'local') {
        return { room, server: '', transport: 'local' };
      }
      const server = normalizeServerUrl(target);
      if (!server) throw new Error('Indirizzo server nel codice invito non valido.');
      return { room, server, transport: 'ws' };
    }

    // 2. Full join URL (?room=GRM-XXXX&server=...&transport=...)
    if (/^https?:\/\//i.test(txt) || txt.includes('room=')) {
      try {
        const u = new URL(txt.startsWith('http') ? txt : `http://x/?${txt.replace(/^\?/, '')}`);
        const room = normalizeRoom(u.searchParams.get('room') || '');
        if (!isValidRoom(room)) throw new Error('Link invito senza codice stanza valido.');
        const tr = u.searchParams.get('transport');
        const srv = u.searchParams.get('server');
        if (tr === 'local') return { room, server: '', transport: 'local' };
        if (srv) return { room, server: normalizeServerUrl(srv), transport: 'ws' };
        if (/^https?:\/\//i.test(txt) && !isLocalhostHost(u.hostname)) {
          return { room, server: `${u.protocol === 'https:' ? 'wss' : 'ws'}://${u.host}/ws`, transport: 'ws' };
        }
        const def = defaultServerUrl();
        return { room, server: def, transport: def ? 'ws' : 'local' };
      } catch (e) {
        if (e.message && e.message.includes('stanza')) throw e;
      }
    }

    // 3. Bare room code (e.g. GRM-ABCD or ABCD)
    const room = normalizeRoom(txt);
    if (!isValidRoom(room)) {
      throw new Error('Formato non riconosciuto. Usa un codice invito GRMLIVE:... oppure GRM-XXXX.');
    }
    const def = (detectedServerInfo && detectedServerInfo.wsLanUrl) || defaultServerUrl();
    return { room, server: def, transport: def ? 'ws' : 'local' };
  }

  // ---------------- Recent Rooms (1-tap reconnect) ----------------
  function getRecentRooms() {
    const list = readJson(localStorage, KEYS.recent, []);
    return Array.isArray(list) ? list : [];
  }

  function saveRecentRoom(entry) {
    if (!entry || !entry.room) return;
    const list = getRecentRooms().filter(r => !(r.room === entry.room && r.server === (entry.server || '')));
    list.unshift({
      room: entry.room,
      server: entry.server || '',
      transport: entry.transport || (entry.server ? 'ws' : 'local'),
      label: entry.label || entry.room,
      lastUsedAt: new Date().toISOString()
    });
    writeJson(localStorage, KEYS.recent, list.slice(0, 4));
  }

  function removeRecentRoom(room) {
    const list = getRecentRooms().filter(r => r.room !== room);
    writeJson(localStorage, KEYS.recent, list);
  }

  function defaultServerUrl() {
    if (detectedServerInfo && detectedServerInfo.wsLocalUrl) return detectedServerInfo.wsLocalUrl;
    const saved = localStorage.getItem(KEYS.server);
    if (saved) return saved;
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      if (location.hostname === 'appassets.androidplatform.net') return '';
      // Only assume same-origin /ws if server-info verified it OR port is 8765
      if (detectedServerInfo || location.port === '8765') {
        return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
      }
    }
    return '';
  }

  function normalizeServerUrl(url) {
    let u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) u = u.replace(/^http/i, 'ws');
    if (!/^wss?:\/\//i.test(u)) u = `ws://${u}`;
    try {
      const parsed = new URL(u);
      if (!parsed.pathname || parsed.pathname === '/') parsed.pathname = '/ws';
      return parsed.toString().replace(/\/$/, '');
    } catch { return ''; }
  }

  function setStatus(next, err = '') {
    status = next;
    lastError = err || (next === 'error' ? lastError : '');
    statusListeners.forEach(fn => { try { fn(status, lastError); } catch (e) { console.warn(e); } });
  }

  function setPeers(list) {
    peers = Array.isArray(list) ? list : [];
    presenceListeners.forEach(fn => { try { fn(peers); } catch (e) { console.warn(e); } });
  }

  function emit(type, msg) {
    (listeners[type] || []).forEach(fn => { try { fn(msg.payload, msg); } catch (e) { console.warn('[GrimorioRealtime]', type, e); } });
    (listeners['*'] || []).forEach(fn => { try { fn(msg.payload, msg); } catch (e) { console.warn(e); } });
  }

  // ---------------- Persistent session feed (survives MPA navigation) ----------------
  function feedKey() { return FEED_PREFIX + (session ? session.room : 'none'); }

  function getFeed() { return readJson(sessionStorage, feedKey(), []); }

  function pushFeed(entry) {
    const list = getFeed();
    list.push(Object.assign({ ts: Date.now() }, entry));
    while (list.length > FEED_MAX) list.shift();
    writeJson(sessionStorage, feedKey(), list);
    return list;
  }

  function clearFeed() { try { sessionStorage.removeItem(feedKey()); } catch { /* ignore */ } }

  // ---------------- Inbound routing ----------------
  function myCharacterId() { return session ? (session.characterId || null) : null; }
  function myPlayerCode() {
    if (isMaster()) return null;
    if (session && session.playerCode) return session.playerCode;
    return (window.GrimorioIdentity && GrimorioIdentity.getPlayerCode) ? GrimorioIdentity.getPlayerCode() : null;
  }

  function isAddressedToMe(to) {
    if (!to || to === 'all') return true;
    if (to === 'master') return isMaster();
    if (to === clientId) return true;
    if (typeof to === 'string' && to.startsWith('char:')) return !isMaster() && to.slice(5) === myCharacterId();
    return false;
  }

  function handleInbound(msg) {
    if (!msg || msg.t !== 'msg' || !msg.type) return;
    if (msg.from && msg.from.clientId === clientId) return;
    // Defence in depth: players ignore Master-only events coming from non-Master senders
    if (MASTER_ONLY_TYPES.includes(msg.type) && (!msg.from || msg.from.role !== 'master')) return;
    if (!isAddressedToMe(msg.to)) return;
    if (SNAPSHOT_TYPES.includes(msg.type) && (!msg.to || msg.to === 'all')) snapshot[msg.type] = msg;
    emit(msg.type, msg);
  }

  // ---------------- Native Android WebSocket Bridge (bypasses https->ws mixed content on LAN) ----------------
  let activeNativeWs = null; // { id, onopen, onmessage, onclose, onerror }

  function _onNativeWs(id, ev, data) {
    if (!activeNativeWs || activeNativeWs.id !== id) return;
    if (ev === 'open' && activeNativeWs.onopen) activeNativeWs.onopen();
    else if (ev === 'message' && activeNativeWs.onmessage) activeNativeWs.onmessage({ data });
    else if (ev === 'error' && activeNativeWs.onerror) activeNativeWs.onerror(data);
    else if (ev === 'close' && activeNativeWs.onclose) activeNativeWs.onclose(data);
  }

  // ---------------- WebSocket transport ----------------
  function createWsTransport(url) {
    let ws = null;
    let nativeId = 0;
    let pingTimer = null;
    let openTimeout = null;
    const useNative = !!(window.AndroidBridge && typeof AndroidBridge.wsConnect === 'function' && /^ws:\/\//i.test(url));
    const sendRawText = (txt) => {
      if (useNative) return nativeId > 0 && AndroidBridge.wsSend(nativeId, txt);
      if (ws && ws.readyState === 1) { ws.send(txt); return true; }
      return false;
    };
    const handleOpen = () => {
      clearTimeout(openTimeout);
      const hello = {
        t: 'hello',
        room: session.room,
        role: getRole(),
        name: session.name,
        characterId: myCharacterId(),
        playerCode: myPlayerCode()
      };
      if (isMaster()) hello.hostKey = getHostKey(session.room);
      sendRawText(JSON.stringify(hello));
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { sendRawText(JSON.stringify({ t: 'ping' })); }, 20000);
    };
    const handleMessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.t === 'welcome') {
        everConnected = true;
        connectAttempts = 0;
        clientId = msg.clientId;
        reconnectDelay = 1000;
        snapshot = {};
        setPeers(msg.peers);
        setStatus('online');
        const snap = msg.snapshot || {};
        Object.keys(snap).forEach(type => handleInbound(snap[type]));
        emit('room:welcome', { payload: msg, type: 'room:welcome' });
      } else if (msg.t === 'presence') {
        setPeers(msg.peers);
      } else if (msg.t === 'msg') {
        handleInbound(msg);
      } else if (msg.t === 'error') {
        const fatal = ['room-not-found', 'host-key-mismatch', 'bad-room', 'bad-host-key'].includes(msg.code);
        emit('room:error', { payload: msg, type: 'room:error' });
        if (fatal) {
          manualClose = true;
          setStatus('error', msg.message || msg.code);
          t.close();
        }
      }
    };
    const handleClose = () => {
      clearTimeout(openTimeout);
      clearInterval(pingTimer);
      if (transport !== t) return;
      setPeers([]);
      if (!manualClose) scheduleReconnect();
      else if (status !== 'error') setStatus('offline');
    };
    const t = {
      kind: 'ws',
      open() {
        connectAttempts++;
        if (useNative) {
          nativeId = AndroidBridge.wsConnect(url);
          activeNativeWs = { id: nativeId, onopen: handleOpen, onmessage: handleMessage, onclose: handleClose, onerror: () => {} };
          clearTimeout(openTimeout);
          openTimeout = setTimeout(() => {
            if (transport === t && status !== 'online') {
              try { AndroidBridge.wsClose(nativeId); } catch { /* ignore */ }
              handleClose();
            }
          }, 5000);
          return;
        }
        try {
          ws = new WebSocket(url);
        } catch (err) {
          manualClose = true;
          setStatus('error', `URL server non valido: ${err.message}`);
          return;
        }
        // Fail fast if a dead LAN/firewalled IP hangs SYN packets
        clearTimeout(openTimeout);
        openTimeout = setTimeout(() => {
          if (ws && ws.readyState === 0) {
            try { ws.close(); } catch { /* ignore */ }
          }
        }, 4500);
        ws.onopen = handleOpen;
        ws.onmessage = handleMessage;
        ws.onclose = handleClose;
        ws.onerror = () => { /* onclose follows */ };
      },
      send(envelope) {
        return sendRawText(JSON.stringify(Object.assign({ t: 'msg' }, envelope)));
      },
      close() {
        clearTimeout(openTimeout);
        clearInterval(pingTimer);
        if (useNative && nativeId > 0) {
          try { AndroidBridge.wsSend(nativeId, JSON.stringify({ t: 'leave' })); } catch { /* ignore */ }
          try { AndroidBridge.wsClose(nativeId); } catch { /* ignore */ }
          if (activeNativeWs && activeNativeWs.id === nativeId) activeNativeWs = null;
          nativeId = 0;
          return;
        }
        if (ws) {
          try { ws.send(JSON.stringify({ t: 'leave' })); } catch { /* ignore */ }
          try { ws.close(); } catch { /* ignore */ }
        }
        ws = null;
      }
    };
    return t;
  }

  // ---------------- BroadcastChannel transport (no server, same browser) ----------------
  function createLocalTransport() {
    let ch = null;
    let beat = null;
    let pruneTimer = null;
    const seen = new Map(); // clientId -> { info, last }
    const t = {
      kind: 'local',
      open() {
        if (typeof BroadcastChannel === 'undefined') {
          setStatus('error', 'Modalità stesso dispositivo non supportata da questo browser: usa il collegamento Wi-Fi.');
          return;
        }
        clientId = clientId || randomId('cl');
        ch = new BroadcastChannel(`grimorio-rt-${session.room}`);
        const me = () => ({ clientId, role: getRole(), name: session.name, characterId: myCharacterId(), playerCode: myPlayerCode() });
        const refreshPeers = () => {
          const list = [me(), ...[...seen.values()].map(v => v.info)];
          setPeers(list);
        };
        ch.onmessage = (ev) => {
          const m = ev.data || {};
          if (m.t === 'beat' || m.t === 'hello') {
            if (!m.info || m.info.clientId === clientId) return;
            const isNew = !seen.has(m.info.clientId);
            seen.set(m.info.clientId, { info: m.info, last: Date.now() });
            if (isNew) refreshPeers();
            if (m.t === 'hello') {
              ch.postMessage({ t: 'beat', info: me() });
              // Master replays its snapshots to newcomers
              if (isMaster()) {
                Object.keys(snapshot).forEach(type => {
                  const s = snapshot[type];
                  if (s && s.from && s.from.clientId === clientId) ch.postMessage(Object.assign({}, s, { to: m.info.clientId }));
                });
              }
            }
          } else if (m.t === 'bye') {
            if (seen.delete(m.clientId)) refreshPeers();
          } else if (m.t === 'msg') {
            // Recipient filtering for direct messages addressed to a clientId
            if (m.to && m.to !== 'all' && m.to !== 'master' && !String(m.to).startsWith('char:') && m.to !== clientId) return;
            handleInbound(m);
          }
        };
        ch.postMessage({ t: 'hello', info: me() });
        beat = setInterval(() => ch && ch.postMessage({ t: 'beat', info: me() }), 4000);
        pruneTimer = setInterval(() => {
          const now = Date.now();
          let changed = false;
          seen.forEach((v, k) => { if (now - v.last > 12000) { seen.delete(k); changed = true; } });
          if (changed) refreshPeers();
        }, 5000);
        snapshot = {};
        setStatus('online');
        refreshPeers();
        emit('room:welcome', { payload: { room: session.room, clientId, transport: 'local' }, type: 'room:welcome' });
      },
      send(envelope) {
        if (!ch) return false;
        const role = getRole();
        if (MASTER_ONLY_TYPES.includes(envelope.type) && role !== 'master') return false;
        const msg = {
          t: 'msg',
          id: randomId('m'),
          ts: Date.now(),
          from: { clientId, role, name: session.name, characterId: myCharacterId(), playerCode: myPlayerCode() },
          to: envelope.to || 'all',
          type: envelope.type,
          payload: envelope.payload || {}
        };
        if (SNAPSHOT_TYPES.includes(msg.type) && msg.to === 'all') {
          if (msg.type === 'timer:sync' && msg.payload && msg.payload.active === false) delete snapshot['timer:sync'];
          else snapshot[msg.type] = msg;
        } else if (msg.type === 'poll:close' && msg.to === 'all') {
          delete snapshot['poll:open'];
        } else if (msg.type === 'shop:close' && msg.to === 'all') {
          delete snapshot['shop:open'];
        }
        ch.postMessage(msg);
        return true;
      },
      close() {
        clearInterval(beat);
        clearInterval(pruneTimer);
        if (ch) {
          try { ch.postMessage({ t: 'bye', clientId }); } catch { /* ignore */ }
          ch.close();
        }
        ch = null;
        seen.clear();
      }
    };
    return t;
  }

  // ---------------- Lifecycle ----------------
  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    if (manualClose || !session) return;
    const limit = everConnected ? MAX_RECONNECT_ATTEMPTS : MAX_INITIAL_ATTEMPTS;
    if (connectAttempts >= limit) {
      manualClose = true;
      if (session) {
        session.auto = false;
        writeJson(localStorage, KEYS.session, session);
      }
      const srv = session ? session.server : '';
      setStatus(
        'error',
        `Impossibile collegarsi al tavolo del Master (${srv || 'Wi-Fi'}). Avvia "Avvia-Grimorio-Tavolo" sul PC del Master e controlla il Wi-Fi, oppure usa "Stesso dispositivo".`
      );
      return;
    }
    setStatus('reconnecting');
    reconnectTimer = setTimeout(() => {
      if (!session || manualClose) return;
      openTransport();
    }, reconnectDelay);
    reconnectDelay = Math.min(8000, Math.round(reconnectDelay * 1.6));
  }

  function openTransport() {
    if (transport) { const old = transport; transport = null; old.close(); }
    const wantLocal = session.transport === 'local' || (session.transport === 'auto' && !session.server);
    if (wantLocal && location.protocol === 'file:') {
      manualClose = true;
      setStatus('error', 'La modalità Stesso Browser non funziona da file://. Avvia "Avvia-Grimorio-Tavolo.bat" (server LAN) oppure usa Sync Offline.');
      return;
    }
    transport = wantLocal ? createLocalTransport() : createWsTransport(session.server);
    session.transport = wantLocal ? 'local' : 'ws';
    setStatus(status === 'reconnecting' ? 'reconnecting' : 'connecting');
    transport.open();
  }

  /**
   * connect({ room, server, transport: 'auto'|'ws'|'local', name, characterId })
   */
  function connect(opts = {}) {
    const room = normalizeRoom(opts.room);
    if (!isValidRoom(room)) throw new Error('Codice stanza non valido (formato GRM-XXXX).');
    const server = opts.transport === 'local' ? '' : normalizeServerUrl(opts.server != null ? opts.server : defaultServerUrl());
    if (opts.transport === 'ws' && !server) throw new Error('Indirizzo server non valido.');
    if (server) { try { localStorage.setItem(KEYS.server, server); } catch { /* ignore */ } }
    disconnect({ keepSession: false, silent: true });
    manualClose = false;
    everConnected = false;
    connectAttempts = 0;
    reconnectDelay = 1000;
    session = {
      room,
      server,
      transport: opts.transport || 'auto',
      name: String(opts.name || (isMaster() ? 'Dungeon Master' : 'Giocatore')).slice(0, 40),
      characterId: opts.characterId || null,
      playerCode: !isMaster() ? (opts.playerCode || ((window.GrimorioIdentity && GrimorioIdentity.getPlayerCode) ? GrimorioIdentity.getPlayerCode() : null)) : null,
      auto: true
    };
    writeJson(localStorage, KEYS.session, session);
    saveRecentRoom({ room, server, transport: session.transport === 'auto' ? (server ? 'ws' : 'local') : session.transport, label: room });
    openTransport();
    return session;
  }

  function disconnect(opts = {}) {
    clearTimeout(reconnectTimer);
    manualClose = true;
    if (transport) { const old = transport; transport = null; old.close(); }
    setPeers([]);
    if (!opts.keepSession) {
      session = null;
      try { localStorage.removeItem(KEYS.session); } catch { /* ignore */ }
    }
    if (!opts.silent) setStatus('offline');
    else status = 'offline';
  }

  function resume() {
    const saved = readJson(localStorage, KEYS.session, null);
    if (!saved || !saved.auto || !isValidRoom(saved.room)) return false;
    if (transport && session && session.room === saved.room) return true;
    // Upgrade stale saved localhost/LAN URLs to the currently verified local server endpoint
    if (saved.transport !== 'local' && detectedServerInfo && detectedServerInfo.wsLocalUrl) {
      saved.server = detectedServerInfo.wsLocalUrl;
      writeJson(localStorage, KEYS.session, saved);
    }
    session = saved;
    manualClose = false;
    everConnected = false;
    connectAttempts = 0;
    openTransport();
    return true;
  }

  function updateIdentity({ name, characterId, playerCode } = {}) {
    if (!session) return;
    let changed = false;
    if (name != null && name !== session.name) { session.name = String(name).slice(0, 40); changed = true; }
    if (characterId !== undefined && characterId !== session.characterId) { session.characterId = characterId; changed = true; }
    if (playerCode !== undefined && playerCode !== session.playerCode) { session.playerCode = playerCode; changed = true; }
    if (changed) {
      writeJson(localStorage, KEYS.session, session);
      if (status === 'online') openTransport(); // re-hello with the new identity
    }
  }

  function send(type, payload, to = 'all') {
    if (!transport || status !== 'online') return false;
    if (MASTER_ONLY_TYPES.includes(type) && !isMaster()) return false;
    const ok = transport.send({ type, payload: payload || {}, to });
    if (ok && SNAPSHOT_TYPES.includes(type) && to === 'all') {
      snapshot[type] = { type, payload, to, from: { clientId, role: getRole() } };
    }
    return ok;
  }

  function on(type, cb) {
    if (typeof cb !== 'function') return () => {};
    (listeners[type] = listeners[type] || []).push(cb);
    return () => { listeners[type] = (listeners[type] || []).filter(f => f !== cb); };
  }

  function onStatus(cb) {
    if (typeof cb === 'function') statusListeners.push(cb);
    return () => { const i = statusListeners.indexOf(cb); if (i >= 0) statusListeners.splice(i, 1); };
  }

  function onPresence(cb) {
    if (typeof cb === 'function') presenceListeners.push(cb);
    return () => { const i = presenceListeners.indexOf(cb); if (i >= 0) presenceListeners.splice(i, 1); };
  }

  function buildJoinUrl(baseUrl) {
    if (!session) return '';
    let base = baseUrl;
    const publicWs = getPublicWsUrl();
    if (!base) {
      const cfg = window.GRIMORIO_APP || {};
      if (detectedServerInfo && detectedServerInfo.playerJoinLanUrl && isLocalhostHost(location.hostname)) {
        base = detectedServerInfo.playerJoinLanUrl;
      } else if (location.protocol === 'http:' || location.protocol === 'https:') {
        if (location.hostname === 'appassets.androidplatform.net' && publicWs) {
          // On Android Master hosting LAN server, encode GRMLIVE invite directly
          return encodeInviteCode();
        }
        base = new URL(cfg.playerJoinPath || '../grimorio-player-web/sessione.html', location.href).toString();
      } else {
        base = cfg.playerJoinPath || '../grimorio-player-web/sessione.html';
      }
    }
    const params = new URLSearchParams({ room: session.room });
    if (publicWs) params.set('server', publicWs);
    if (session.transport === 'local') params.set('transport', 'local');
    return `${base}${base.includes('?') ? '&' : '?'}${params.toString()}`;
  }

  window.GrimorioRealtime = {
    PROTOCOL: 'grimorio-rt-v1',
    MASTER_ONLY_TYPES,
    connect,
    disconnect,
    resume,
    send,
    on,
    onStatus,
    onPresence,
    updateIdentity,
    createRoomCode,
    normalizeRoom,
    isValidRoom,
    normalizeServerUrl,
    defaultServerUrl,
    refreshServerInfo,
    getServerInfo,
    getPublicWsUrl,
    encodeInviteCode,
    parseInviteInput,
    getRecentRooms,
    saveRecentRoom,
    removeRecentRoom,
    buildJoinUrl,
    getStatus: () => status,
    getError: () => lastError,
    getConnectAttempts: () => connectAttempts,
    getSession: () => (session ? Object.assign({}, session) : null),
    getPeers: () => peers.slice(),
    getClientId: () => clientId,
    getSnapshot: (type) => snapshot[type] || null,
    getFeed,
    pushFeed,
    clearFeed,
    _onNativeWs,
    isConnected: () => status === 'online'
  };
})();
