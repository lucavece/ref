/* ==========================================================================
   GrimorioLive — Live Room UI, Feed & Chat/Whisper Drawer, Interactive Table
   Events (Roll Requests, Live Loot/XP/Handout, Rest Requests, Ambience, Vitals,
   Turn Alerts, Guided Level-Up). Works on both Web MPA and Android SPA.
   ========================================================================== */

(function () {
  'use strict';

  const SECRET_ROLLS_KEY = 'grimorio_dm_secret_rolls';
  const LIVE_STATE_PREFIX = 'grimorio_live_mem_v1_';

  const AMBIENCE_CUES = [
    { id: 'combat',  icon: 'swords',       label: 'Inizio Battaglia',  text: 'Le lame vengono sguainate: inizia lo scontro!', tone: [220, 277, 330, 440] },
    { id: 'tavern',  icon: 'local_bar',    label: 'Taverna & Riposo',  text: 'Il crepitio del camino e le risate della locanda vi accolgono.', tone: [392, 440, 523] },
    { id: 'mystery', icon: 'visibility',   label: 'Tensione / Mistero', text: 'Un silenzio innaturale cala attorno al gruppo...', tone: [185, 174, 155] },
    { id: 'victory', icon: 'emoji_events', label: 'Vittoria!',         text: 'La minaccia è stata sconfitta. Il bottino vi attende!', tone: [392, 494, 587, 784] },
    { id: 'trap',    icon: 'warning',      label: 'Trappola / Agitato', text: 'Un clic metallico risuona sotto i vostri piedi!', tone: [520, 310, 190] }
  ];

  // Shared live state (in-memory per tab, hydrated via snapshots/sessionStorage)
  const state = {
    mounted: false,
    drawerOpen: false,
    unreadCount: 0,
    liveVitals: {},       // characterId -> { name, className, level, hp, maxHp, tempHp, ac, conditions, concentration, deathSaves, passivePerception, updatedAt, clientId }
    rollRequests: [],     // Master tracks sent requests + responses: [{ id, title, kind, key, dc, secretDc, mode, to, ts, results: [] }]
    restRequests: [],     // Master queue: [{ id, fromClientId, characterId, charName, kind, note, ts, status }]
    lootLog: [],          // Master delivery acks: [{ id, summary, to, ts, acks: [] }]
    liveMap: null,        // Player receives sanitized battlemap here
    lastTurnId: null
  };

  function esc(s) {
    return window.Grimorio ? Grimorio.escapeHtml(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function isMaster() {
    return window.GrimorioRoles ? GrimorioRoles.isMaster() : false;
  }

  function isSecretRolls() {
    const v = localStorage.getItem(SECRET_ROLLS_KEY);
    return v === null ? isMaster() : v === '1';
  }

  function setSecretRolls(flag) {
    localStorage.setItem(SECRET_ROLLS_KEY, flag ? '1' : '0');
    dispatchUpdate('settings');
  }

  function dispatchUpdate(topic, detail = {}) {
    try {
      window.dispatchEvent(new CustomEvent('grimorio:live-update', { detail: Object.assign({ topic }, detail) }));
    } catch { /* ignore */ }
  }

  function playCueTones(freqs) {
    if (!window.Grimorio || !Grimorio.isSfxEnabled || !Grimorio.isSfxEnabled()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      (freqs || [440]).forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + idx * 0.11);
        g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + idx * 0.11 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.11 + 0.25);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.11);
        osc.stop(ctx.currentTime + idx * 0.11 + 0.27);
      });
    } catch { /* ignore */ }
  }

  function vibrateDevice(ms = 120) {
    try {
      if (window.AndroidBridge && typeof AndroidBridge.vibrate === 'function') AndroidBridge.vibrate(ms);
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch { /* ignore */ }
  }

  function openDialog(title, bodyHtml) {
    if (window.GrimorioApp && GrimorioApp.openSheet) GrimorioApp.openSheet(title, bodyHtml);
    else if (window.Grimorio && Grimorio.openUtilityModal) Grimorio.openUtilityModal(title, bodyHtml);
  }

  function closeDialog() {
    if (window.GrimorioApp && GrimorioApp.closeSheet) GrimorioApp.closeSheet();
    else if (window.Grimorio && Grimorio.closeUtilityModal) Grimorio.closeUtilityModal();
  }

  function pushToFeed(entry) {
    if (!window.GrimorioRealtime) return;
    GrimorioRealtime.pushFeed(entry);
    if (!state.drawerOpen) {
      state.unreadCount++;
      renderSidebarChip();
    } else {
      renderDrawerBody();
    }
    dispatchUpdate('feed', entry);
  }

  // ---------------- Sidebar / Header Live Status Chip ----------------
  function renderSidebarChip() {
    const slot = document.getElementById('sidebar-live-slot');
    if (!slot || !window.GrimorioRealtime) return;
    const st = GrimorioRealtime.getStatus();
    const sess = GrimorioRealtime.getSession();
    const peers = GrimorioRealtime.getPeers();
    const playersCount = peers.filter(p => p.role === 'player').length;
    const dotCls = st === 'online' ? 'online' : (st === 'connecting' || st === 'reconnecting') ? 'pending' : st === 'error' ? 'error' : 'offline';
    const label = st === 'online' && sess
      ? `${sess.room} · ${peers.length} al tavolo`
      : st === 'reconnecting' ? 'Riconnessione...'
      : st === 'connecting' ? 'Connessione...'
      : st === 'error' ? 'Errore stanza'
      : 'Tavolo Offline';

    slot.innerHTML = `
      <div class="live-chip-row">
        <button type="button" class="live-chip ${dotCls}" onclick="GrimorioLive.openConnectModal()" title="Gestisci connessione Stanza Live">
          <span class="live-dot ${dotCls}" aria-hidden="true"></span>
          <span class="live-chip-text">${esc(label)}</span>
          ${st === 'online' && isMaster() ? `<span class="live-chip-sub">${playersCount} PG</span>` : ''}
        </button>
        <button type="button" class="live-chat-btn" onclick="GrimorioLive.toggleDrawer()" aria-label="Apri Feed e Chat del tavolo" title="Feed Dadi &amp; Chat">
          <span class="material-symbols-outlined" style="font-size:18px" aria-hidden="true">forum</span>
          ${state.unreadCount > 0 ? `<span class="live-unread-badge">${state.unreadCount > 9 ? '9+' : state.unreadCount}</span>` : ''}
        </button>
      </div>
    `;
  }

  // ---------------- Zero-Friction Connect / Create Room Modal ----------------
  let activeQrStream = null;
  let activeQrRaf = null;
  const knownPeerIds = new Set();

  function stopQrScanner() {
    if (activeQrRaf) { cancelAnimationFrame(activeQrRaf); activeQrRaf = null; }
    if (activeQrStream) {
      activeQrStream.getTracks().forEach(t => { try { t.stop(); } catch { /* ignore */ } });
      activeQrStream = null;
    }
  }

  async function ensureAndroidLanServer() {
    if (!isMaster() || !window.AndroidBridge || typeof AndroidBridge.startLanServer !== 'function') return null;
    try {
      const raw = AndroidBridge.startLanServer(8765);
      const info = raw ? JSON.parse(raw) : null;
      if (info && info.ok && info.wsUrl) {
        await GrimorioRealtime.refreshServerInfo();
        return info;
      }
    } catch { /* ignore */ }
    return null;
  }

  async function quickHostRoom(opts = {}) {
    if (!isMaster() || !window.GrimorioRealtime) return null;
    await GrimorioRealtime.refreshServerInfo();
    let srvInfo = GrimorioRealtime.getServerInfo();
    let transport = opts.transport || 'auto';
    let server = opts.server || '';

    if (transport !== 'local') {
      if (!server && window.AndroidBridge && typeof AndroidBridge.startLanServer === 'function') {
        const lan = await ensureAndroidLanServer();
        if (lan && lan.wsUrl) {
          server = lan.wsUrl;
          transport = 'ws';
          srvInfo = GrimorioRealtime.getServerInfo();
        }
      }
      if (!server && srvInfo && srvInfo.wsLanUrl) {
        server = srvInfo.wsLanUrl;
        transport = 'ws';
      } else if (!server) {
        const def = GrimorioRealtime.defaultServerUrl();
        if (def) { server = def; transport = 'ws'; }
        else { transport = 'local'; }
      }
    }

    const room = opts.room ? GrimorioRealtime.normalizeRoom(opts.room) : GrimorioRealtime.createRoomCode();
    const name = (opts.name || 'Dungeon Master').trim() || 'Dungeon Master';
    GrimorioRealtime.connect({ room, server, transport, name });
    if (window.Grimorio) {
      Grimorio.showToast(
        'Tavolo Aperto',
        `Stanza ${room} pronta (${transport === 'local' ? 'stesso browser' : 'Wi-Fi / WebSocket'})`,
        'podcasts',
        false
      );
    }
    return room;
  }

  async function connectFromInvite(rawInput, nameOverride = '') {
    if (!window.GrimorioRealtime) return false;
    try {
      const parsed = GrimorioRealtime.parseInviteInput(rawInput);
      const activeChar = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
      const name = (nameOverride || (isMaster() ? 'Dungeon Master' : (activeChar ? activeChar.name : 'Giocatore'))).trim();
      GrimorioRealtime.connect({
        room: parsed.room,
        server: parsed.server,
        transport: parsed.transport,
        name,
        characterId: activeChar ? activeChar.id : null
      });
      if (window.Grimorio) {
        Grimorio.showToast('Connessione al Tavolo', `Entro in ${parsed.room}...`, 'wifi', false);
      }
      return true;
    } catch (err) {
      if (window.Grimorio) Grimorio.showToast('Codice non valido', err.message, 'error', false);
      return false;
    }
  }

  async function openQrScannerModal(onDecoded) {
    stopQrScanner();
    const canDetect = typeof window.BarcodeDetector !== 'undefined';
    const hasCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    const html = `
      <div class="stack-md">
        ${hasCam && canDetect ? `
          <div class="qr-scanner-box">
            <video id="qr-scan-video" autoplay playsinline muted class="qr-scanner-video"></video>
            <div class="qr-scanner-frame" aria-hidden="true"></div>
          </div>
          <div id="qr-scan-status" class="t-body-sm c-muted" style="text-align:center;">Inquadra il QR sullo schermo del Master...</div>
        ` : `
          <div class="sub-panel stack-xs">
            <div class="t-title-sm">Scanner fotocamera non disponibile in questo browser</div>
            <p class="t-body-sm c-muted">Inquadra il QR con l'app Fotocamera del telefono (aprirà automaticamente Grimorio Player) oppure incolla qui sotto il codice <code>GRMLIVE:...</code> ricevuto dal Master.</p>
          </div>
        `}
        <form id="qr-manual-fallback" class="row-xs">
          <input id="qr-manual-inp" class="input-field t-mono-sm" placeholder="Incolla GRMLIVE:... o GRM-XXXX" autocomplete="off">
          <button type="submit" class="btn btn-primary btn-sm">Entra</button>
        </form>
        <button type="button" id="qr-scan-cancel" class="btn btn-secondary btn-full">Chiudi</button>
      </div>
    `;
    openDialog('Scansiona QR del Master', html);

    const finish = async (val) => {
      stopQrScanner();
      closeDialog();
      if (typeof onDecoded === 'function') onDecoded(val);
      else await connectFromInvite(val);
    };

    document.getElementById('qr-scan-cancel')?.addEventListener('click', () => { stopQrScanner(); closeDialog(); });
    document.getElementById('qr-manual-fallback')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const val = (document.getElementById('qr-manual-inp')?.value || '').trim();
      if (val) finish(val);
    });

    if (hasCam && canDetect) {
      const video = document.getElementById('qr-scan-video');
      const statusEl = document.getElementById('qr-scan-status');
      try {
        activeQrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (video) {
          video.srcObject = activeQrStream;
          await video.play();
        }
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!activeQrStream || !video || !document.getElementById('qr-scan-video')) { stopQrScanner(); return; }
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              vibrateDevice(100);
              playCueTones([523, 659]);
              await finish(codes[0].rawValue);
              return;
            }
          } catch { /* retry next frame */ }
          activeQrRaf = requestAnimationFrame(tick);
        };
        activeQrRaf = requestAnimationFrame(tick);
      } catch (err) {
        if (statusEl) statusEl.textContent = `Fotocamera non accessibile (${err.message || 'permesso negato'}). Incolla il codice qui sotto.`;
      }
    }
  }

  async function openConnectModal() {
    if (!window.GrimorioRealtime) return;
    await GrimorioRealtime.refreshServerInfo();
    const st = GrimorioRealtime.getStatus();
    const sess = GrimorioRealtime.getSession();
    const err = GrimorioRealtime.getError();
    const peers = GrimorioRealtime.getPeers();
    const srvInfo = GrimorioRealtime.getServerInfo();
    const recent = GrimorioRealtime.getRecentRooms();
    const defServer = (sess && sess.server) || (srvInfo && srvInfo.wsLanUrl) || GrimorioRealtime.defaultServerUrl() || '';
    const char = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    const defName = (sess && sess.name) || (isMaster() ? 'Dungeon Master' : (char ? char.name : 'Giocatore'));
    const suggestedRoom = (sess && sess.room) || (isMaster() ? GrimorioRealtime.createRoomCode() : '');
    const joinUrl = st === 'online' ? GrimorioRealtime.buildJoinUrl() : '';
    const inviteCode = st === 'online' ? GrimorioRealtime.encodeInviteCode() : '';
    const qrPayload = joinUrl || inviteCode;
    const qrSvg = qrPayload && window.GrimorioQR ? GrimorioQR.toSvg(qrPayload, 200) : '';
    const hasAndroidServer = isMaster() && !!(window.AndroidBridge && typeof AndroidBridge.startLanServer === 'function');
    const lanHint = (srvInfo && srvInfo.primaryLanIp)
      ? `Wi-Fi pronto: ${srvInfo.primaryLanIp}:${srvInfo.port}`
      : (hasAndroidServer ? 'Server Wi-Fi integrato su questo dispositivo Android' : (defServer ? 'Server pronto' : 'Modalità stesso browser (nessun server)'));

    const html = `
      <div class="stack-md">
        ${err ? `<div class="sub-panel c-error t-body-sm" role="alert">${esc(err)}</div>` : ''}
        ${st === 'online' && sess ? `
          <div class="sub-panel stack-sm">
            <div class="row-between">
              <div>
                <div class="t-label-sm c-muted">TAVOLO ATTIVO · ${sess.transport === 'local' ? 'STESSO BROWSER' : 'WIFI / LIVE'}</div>
                <div class="t-display-sm c-primary t-mono-lg">${esc(sess.room)}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.disconnectRoom()">Chiudi</button>
            </div>
            ${isMaster() ? `
              ${qrSvg ? `<div class="qr-box" style="padding:12px;">${qrSvg}<div class="t-body-sm c-muted" style="text-align:center;">Fai inquadrare questo QR ai giocatori</div></div>` : ''}
              <div class="invite-code-pill">
                <span class="t-label-sm c-muted">CODICE INVITO RAPIDO</span>
                <code class="t-mono-sm" style="word-break:break-all;">${esc(inviteCode)}</code>
              </div>
              <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="GrimorioLive.shareInvite()">Condividi Invito</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.copyInviteCode()">Copia Codice</button>
                ${joinUrl && joinUrl.startsWith('http') ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.copyJoinLink()">Copia Link</button>` : ''}
              </div>
            ` : ''}
            <div>
              <div class="t-label-sm c-muted" style="margin-bottom:6px;">AL TAVOLO ORA (${peers.length})</div>
              <div class="row-sm" style="flex-wrap:wrap;gap:6px;">
                ${peers.map(p => `<span class="badge">${p.role === 'master' ? '👑' : '⚔️'} ${esc(p.name)}</span>`).join('') || '<span class="t-body-sm c-muted">In attesa di giocatori...</span>'}
              </div>
            </div>
          </div>
        ` : (isMaster() ? `
          <div class="sub-panel stack-sm">
            <div class="t-title-md">Apri un Tavolo Condiviso in 1 clic</div>
            <p class="t-body-sm c-muted">${esc(lanHint)}. Verranno generati automaticamente QR e codice invito <code>GRMLIVE:</code> per i tuoi giocatori.</p>
            <button type="button" id="live-quick-host-btn" class="btn btn-primary btn-full" style="min-height:48px;">
              🎲 Apri Tavolo Live (${esc(suggestedRoom)})
            </button>
          </div>
          <details class="sub-panel">
            <summary class="t-label-sm c-muted" style="cursor:pointer;">OPZIONI AVANZATE (CODICE / SERVER PERSONALIZZATO)</summary>
            <form id="live-connect-form" class="stack-sm" style="margin-top:10px;">
              <div class="row-xs">
                <input id="live-room-inp" class="input-field t-mono-md" value="${esc(suggestedRoom)}" placeholder="GRM-ABCD" maxlength="12" required style="text-transform:uppercase;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('live-room-inp').value=GrimorioRealtime.createRoomCode()">Nuovo</button>
              </div>
              <input id="live-name-inp" class="input-field" value="${esc(defName)}" maxlength="40" placeholder="Nome Master" required>
              <select id="live-transport-sel" class="input-field">
                <option value="ws" ${(defServer || hasAndroidServer) ? 'selected' : ''}>Wi-Fi / Server WebSocket</option>
                <option value="local" ${!(defServer || hasAndroidServer) ? 'selected' : ''}>Stesso browser (test senza server)</option>
              </select>
              <div id="live-server-wrap" ${!(defServer || hasAndroidServer) ? 'style="display:none;"' : ''}>
                <input id="live-server-inp" class="input-field t-mono-sm" value="${esc(defServer || 'ws://localhost:8765/ws')}" placeholder="ws://192.168.1.20:8765/ws">
              </div>
              <button type="submit" class="btn btn-secondary btn-full">Avvia con impostazioni manuali</button>
            </form>
          </details>
        ` : `
          <form id="live-player-join-form" class="stack-sm">
            <div>
              <label class="t-label-sm c-muted" for="live-invite-inp">CODICE INVITO O CODICE STANZA</label>
              <input id="live-invite-inp" class="input-field t-mono-sm" placeholder="Incolla GRMLIVE:... oppure GRM-ABCD" autocomplete="off" required>
            </div>
            <div>
              <label class="t-label-sm c-muted" for="live-player-name">NOME AL TAVOLO</label>
              <input id="live-player-name" class="input-field" value="${esc(defName)}" maxlength="40" required>
            </div>
            <div class="row-sm" style="gap:8px;">
              <button type="submit" class="btn btn-primary" style="flex:1;min-height:46px;">Entra al Tavolo</button>
              <button type="button" id="live-open-qr-btn" class="btn btn-secondary" style="min-height:46px;" title="Scansiona QR del Master">📷 QR</button>
            </div>
          </form>
          ${recent.length ? `
            <div class="sub-panel stack-xs">
              <div class="t-label-sm c-muted">TAVOLI RECENTI (1 TAP)</div>
              <div class="row-sm" style="flex-wrap:wrap;gap:6px;">
                ${recent.map((r, i) => `
                  <button type="button" class="btn btn-secondary btn-sm" data-recent-idx="${i}">
                    ⚡ ${esc(r.room)} ${r.transport === 'local' ? '(Locale)' : ''}
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
          <details class="sub-panel">
            <summary class="t-label-sm c-muted" style="cursor:pointer;">IMPOSTAZIONI AVANZATE</summary>
            <form id="live-connect-form" class="stack-sm" style="margin-top:10px;">
              <input id="live-room-inp" class="input-field t-mono-md" value="${esc(suggestedRoom)}" placeholder="GRM-ABCD" maxlength="12" required style="text-transform:uppercase;">
              <input id="live-name-inp" class="input-field" value="${esc(defName)}" maxlength="40" required>
              <select id="live-transport-sel" class="input-field">
                <option value="ws" ${defServer ? 'selected' : ''}>Wi-Fi / Server WebSocket</option>
                <option value="local" ${!defServer ? 'selected' : ''}>Stesso browser (senza server)</option>
              </select>
              <div id="live-server-wrap" ${!defServer ? 'style="display:none;"' : ''}>
                <input id="live-server-inp" class="input-field t-mono-sm" value="${esc(defServer || 'ws://localhost:8765/ws')}" placeholder="ws://192.168.1.20:8765/ws">
              </div>
              <button type="submit" class="btn btn-secondary btn-full">Connetti manualmente</button>
            </form>
          </details>
        `)}
        ${isMaster() ? `
          <label class="sub-panel row-between" style="cursor:pointer;">
            <div>
              <div class="t-title-sm">Tiri segreti dietro lo schermo</div>
              <div class="t-body-sm c-muted">Se attivo, i tuoi tiri non compaiono nel feed dei giocatori.</div>
            </div>
            <input type="checkbox" ${isSecretRolls() ? 'checked' : ''} onchange="GrimorioLive.setSecretRolls(this.checked)" style="width:20px;height:20px;">
          </label>
        ` : ''}
      </div>
    `;

    openDialog(isMaster() ? 'Stanza Live — Dungeon Master' : 'Unisciti al Tavolo Live', html);

    document.getElementById('live-quick-host-btn')?.addEventListener('click', async () => {
      await quickHostRoom({ room: suggestedRoom, name: defName });
      closeDialog();
    });

    document.getElementById('live-open-qr-btn')?.addEventListener('click', () => {
      openQrScannerModal((val) => connectFromInvite(val, document.getElementById('live-player-name')?.value || defName));
    });

    document.getElementById('live-player-join-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const raw = document.getElementById('live-invite-inp').value;
      const nm = document.getElementById('live-player-name').value;
      const ok = await connectFromInvite(raw, nm);
      if (ok) closeDialog();
    });

    document.querySelectorAll('[data-recent-idx]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const rec = recent[parseInt(btn.dataset.recentIdx, 10)];
        if (!rec) return;
        const activeChar = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
        GrimorioRealtime.connect({
          room: rec.room,
          server: rec.server,
          transport: rec.transport,
          name: activeChar ? activeChar.name : defName,
          characterId: activeChar ? activeChar.id : null
        });
        closeDialog();
      });
    });

    const sel = document.getElementById('live-transport-sel');
    const wrap = document.getElementById('live-server-wrap');
    if (sel && wrap) {
      sel.addEventListener('change', () => { wrap.style.display = sel.value === 'ws' ? '' : 'none'; });
    }
    const form = document.getElementById('live-connect-form');
    if (form) {
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const room = document.getElementById('live-room-inp').value;
        const name = document.getElementById('live-name-inp').value;
        const tr = document.getElementById('live-transport-sel').value;
        let srv = document.getElementById('live-server-inp').value;
        if (isMaster() && tr === 'ws' && hasAndroidServer && (!srv || srv.includes('localhost'))) {
          const lan = await ensureAndroidLanServer();
          if (lan && lan.wsUrl) srv = lan.wsUrl;
        }
        const activeChar = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
        try {
          GrimorioRealtime.connect({
            room,
            name,
            transport: tr,
            server: tr === 'ws' ? srv : '',
            characterId: activeChar ? activeChar.id : null
          });
          closeDialog();
          if (window.Grimorio) Grimorio.showToast('Stanza Live', `Connessione a ${GrimorioRealtime.normalizeRoom(room)}...`, 'wifi', false);
        } catch (e) {
          if (window.Grimorio) Grimorio.showToast('Errore connessione', e.message, 'error', false);
        }
      });
    }
  }

  function disconnectRoom() {
    stopQrScanner();
    if (window.GrimorioRealtime) GrimorioRealtime.disconnect();
    if (isMaster() && window.AndroidBridge && typeof AndroidBridge.stopLanServer === 'function') {
      try { AndroidBridge.stopLanServer(); } catch { /* ignore */ }
    }
    closeDialog();
    renderSidebarChip();
    dispatchUpdate('status');
  }

  async function copyJoinLink() {
    const url = GrimorioRealtime.buildJoinUrl();
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    if (window.Grimorio) Grimorio.showToast('Link copiato', url, 'link', false);
  }

  async function copyInviteCode() {
    const code = GrimorioRealtime.encodeInviteCode();
    if (!code) return;
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    if (window.Grimorio) Grimorio.showToast('Codice invito copiato', code, 'content_copy', false);
  }

  async function shareInvite() {
    const code = GrimorioRealtime.encodeInviteCode();
    const url = GrimorioRealtime.buildJoinUrl();
    const sess = GrimorioRealtime.getSession();
    if (!code || !sess) return;
    const text = `🎲 Unisciti al tavolo D&D "${sess.room}" su Il Grimorio!\nCodice invito: ${code}${url && url.startsWith('http') ? `\nApri dal browser: ${url}` : ''}`;
    if (window.AndroidBridge && typeof AndroidBridge.shareText === 'function') {
      AndroidBridge.shareText(`Invito Tavolo ${sess.room}`, text);
      return;
    }
    if (navigator.share) {
      try { await navigator.share({ title: `Invito Tavolo ${sess.room}`, text }); return; } catch { /* fallback */ }
    }
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    if (window.Grimorio) Grimorio.showToast('Invito copiato', 'Incollalo su WhatsApp o Telegram per i giocatori!', 'share', false);
  }

  async function copyRoomCode() {
    const s = GrimorioRealtime.getSession();
    if (!s) return;
    try { await navigator.clipboard.writeText(s.room); } catch { /* ignore */ }
    if (window.Grimorio) Grimorio.showToast('Codice copiato', s.room, 'content_copy', false);
  }

  // ---------------- Slide-over Live Feed & Chat/Whisper Drawer ----------------
  function ensureDrawer() {
    let el = document.getElementById('grimorio-live-drawer');
    if (el) return el;
    el = document.createElement('aside');
    el.id = 'grimorio-live-drawer';
    el.className = 'live-drawer';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Feed dadi e chat del tavolo');
    el.hidden = true;
    document.body.appendChild(el);
    return el;
  }

  function toggleDrawer(force) {
    const el = ensureDrawer();
    state.drawerOpen = typeof force === 'boolean' ? force : !state.drawerOpen;
    el.hidden = !state.drawerOpen;
    if (state.drawerOpen) {
      state.unreadCount = 0;
      renderSidebarChip();
      renderDrawerBody();
    }
  }

  function renderDrawerBody() {
    const el = document.getElementById('grimorio-live-drawer');
    if (!el || !state.drawerOpen) return;
    const feed = window.GrimorioRealtime ? GrimorioRealtime.getFeed() : [];
    const peers = window.GrimorioRealtime ? GrimorioRealtime.getPeers() : [];
    const online = window.GrimorioRealtime && GrimorioRealtime.isConnected();
    const targets = isMaster()
      ? [{ val: 'all', label: 'Tutti al tavolo' }, ...peers.filter(p => p.role === 'player').map(p => ({ val: p.clientId, label: `Sussurro a ${p.name}` }))]
      : [{ val: 'all', label: 'Tutti al tavolo' }, { val: 'master', label: 'Sussurro al Master' }];

    el.innerHTML = `
      <div class="live-drawer-header">
        <div>
          <div class="t-title-md">Feed &amp; Chat del Tavolo</div>
          <div class="t-body-sm c-muted">${online ? `Connesso · ${peers.length} presenti` : 'Non connesso (modalità offline)'}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.toggleDrawer(false)" aria-label="Chiudi chat">
          <span class="material-symbols-outlined" style="font-size:18px">close</span>
        </button>
      </div>
      <div id="live-drawer-list" class="live-drawer-list">
        ${feed.length ? feed.map(item => `
          <div class="live-feed-item kind-${esc(item.kind || 'chat')}${item.whisper ? ' is-whisper' : ''}">
            <div class="row-between">
              <strong class="t-body-sm">${item.whisper ? '🔒 ' : ''}${esc(item.sender || 'Sistema')}</strong>
              <span class="t-label-sm c-muted">${new Date(item.ts || Date.now()).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            ${item.title ? `<div class="t-label-sm c-primary">${esc(item.title)}</div>` : ''}
            <div class="t-body-sm" style="white-space:pre-wrap;">${esc(item.text || '')}</div>
          </div>
        `).join('') : '<p class="t-body-sm c-muted" style="text-align:center;margin-top:24px;">I tiri di dado, i sussurri e gli avvisi del tavolo appariranno qui.</p>'}
      </div>
      <form id="live-chat-form" class="live-drawer-footer">
        <select id="live-chat-to" class="input-field" style="margin-bottom:6px;">
          ${targets.map(t => `<option value="${esc(t.val)}">${esc(t.label)}</option>`).join('')}
        </select>
        <div class="row-xs">
          <input id="live-chat-inp" class="input-field" placeholder="${online ? 'Scrivi al tavolo o sussurra...' : 'Connettiti a una stanza per chattare'}" ${online ? '' : 'disabled'} maxlength="500" autocomplete="off">
          <button type="submit" class="btn btn-primary btn-sm" ${online ? '' : 'disabled'}>Invia</button>
        </div>
      </form>
    `;

    const listEl = document.getElementById('live-drawer-list');
    if (listEl) listEl.scrollTop = listEl.scrollHeight;

    const form = document.getElementById('live-chat-form');
    if (form) {
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const inp = document.getElementById('live-chat-inp');
        const toSel = document.getElementById('live-chat-to');
        const text = (inp.value || '').trim();
        if (!text) return;
        sendChatMessage(text, toSel.value);
        inp.value = '';
      });
    }
  }

  function sendChatMessage(text, to = 'all') {
    const sess = GrimorioRealtime.getSession();
    const whisper = to !== 'all';
    const ok = GrimorioRealtime.send('chat:message', { text, whisper }, to);
    if (!ok) {
      if (window.Grimorio) Grimorio.showToast('Non connesso', 'Connettiti prima a una stanza live.', 'wifi_off', false);
      return false;
    }
    pushToFeed({
      kind: 'chat',
      whisper,
      sender: `${sess ? sess.name : 'Tu'}${whisper ? ' (sussurro inviato)' : ''}`,
      text
    });
    return true;
  }

  // ---------------- Master Live Actions ----------------
  async function publishCombat(combat, allChars) {
    if (!isMaster() || !window.GrimorioRealtime || !GrimorioRealtime.isConnected()) return false;
    const pkt = await GrimorioSync.buildPublicEncounterPacket(combat, allChars);
    return GrimorioRealtime.send('combat:state', pkt.payload.publicEncounter, 'all');
  }

  function publishBattlemap(mapState) {
    if (!isMaster() || !window.GrimorioRealtime || !GrimorioRealtime.isConnected() || !window.GrimorioBattlemap) return false;
    const clean = GrimorioBattlemap.sanitizeForPlayers(mapState);
    return GrimorioRealtime.send('map:state', clean, 'all');
  }

  function sendRollRequest({ title, kind = 'save', key = 'des', dc = null, secretDc = true, mode = 'normal', to = 'all' }) {
    if (!isMaster() || !GrimorioRealtime.isConnected()) {
      if (window.Grimorio) Grimorio.showToast('Stanza offline', 'Apri una stanza live per richiedere tiri.', 'wifi_off', false);
      return null;
    }
    const req = {
      id: `rr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: title || 'Prova richiesta dal Master',
      kind, // 'save' | 'skill' | 'ability' | 'init' | 'flat'
      key,
      dc: dc ? parseInt(dc, 10) : null,
      secretDc: !!secretDc,
      mode,
      to,
      ts: Date.now(),
      results: []
    };
    state.rollRequests.unshift(req);
    if (state.rollRequests.length > 15) state.rollRequests.pop();

    // NEVER send secret DC to players!
    const wire = {
      id: req.id,
      title: req.title,
      kind: req.kind,
      key: req.key,
      dc: req.secretDc ? null : req.dc,
      mode: req.mode
    };
    GrimorioRealtime.send('roll:request', wire, to);
    pushToFeed({ kind: 'system', sender: 'Richiesta Tiro', title: req.title, text: `Inviata a ${to === 'all' ? 'tutto il party' : 'un giocatore'}${req.dc ? ` (CD ${req.dc}${req.secretDc ? ' segreta' : ''})` : ''}` });
    dispatchUpdate('rollRequests');
    return req;
  }

  function sendLootPush({ to = 'all', xp = 0, coins = null, loot = [], handout = null, condition = null, damage = 0 }) {
    if (!isMaster() || !GrimorioRealtime.isConnected()) {
      if (window.Grimorio) Grimorio.showToast('Stanza offline', 'Apri una stanza live per inviare bottino.', 'wifi_off', false);
      return null;
    }
    const id = `lp_${Date.now().toString(36)}`;
    const payload = { id };
    const parts = [];
    if (xp > 0) { payload.xp = parseInt(xp, 10); parts.push(`+${payload.xp} PE`); }
    if (coins && (coins.mo || coins.ma || coins.mr)) {
      payload.coins = { mo: parseInt(coins.mo, 10) || 0, ma: parseInt(coins.ma, 10) || 0, mr: parseInt(coins.mr, 10) || 0 };
      parts.push(`${payload.coins.mo} mo ${payload.coins.ma} ma ${payload.coins.mr} mr`);
    }
    if (Array.isArray(loot) && loot.length) { payload.loot = loot; parts.push(loot.map(i => i.name).join(', ')); }
    if (handout && (handout.title || handout.body)) {
      payload.handout = { title: handout.title || 'Handout', body: handout.body || '' };
      parts.push(`Handout: ${payload.handout.title}`);
    }
    if (condition) { payload.condition = condition; parts.push(`Condizione: ${condition}`); }
    if (damage > 0) { payload.damage = parseInt(damage, 10); parts.push(`Danno: ${payload.damage}`); }
    if (!parts.length) return null;

    GrimorioRealtime.send('loot:push', payload, to);
    const rec = { id, summary: parts.join(' · '), to, ts: Date.now(), acks: [] };
    state.lootLog.unshift(rec);
    if (state.lootLog.length > 20) state.lootLog.pop();
    pushToFeed({ kind: 'loot', sender: 'Dungeon Master', title: 'Distribuzione Live', text: rec.summary });
    dispatchUpdate('lootLog');
    return rec;
  }

  function sendAmbience(cueId, customText = '') {
    if (!isMaster() || !GrimorioRealtime.isConnected()) return false;
    const cue = AMBIENCE_CUES.find(c => c.id === cueId) || AMBIENCE_CUES[0];
    const payload = { id: cue.id, label: cue.label, icon: cue.icon, text: customText || cue.text };
    GrimorioRealtime.send('ambience:cue', payload, 'all');
    playCueTones(cue.tone);
    pushToFeed({ kind: 'ambience', sender: 'Atmosfera', title: payload.label, text: payload.text });
    return true;
  }

  function replyRest(reqId, approved, note = '') {
    const req = state.restRequests.find(r => r.id === reqId);
    if (!req) return;
    req.status = approved ? 'approved' : 'denied';
    GrimorioRealtime.send('rest:reply', { id: req.id, kind: req.kind, approved: !!approved, note }, req.fromClientId || `char:${req.characterId}`);
    pushToFeed({ kind: 'system', sender: 'Riposo', text: `${req.charName}: ${req.kind} ${approved ? 'approvato' : 'rifiutato'}` });
    dispatchUpdate('restRequests');
  }

  function requestFullSheet(characterId) {
    if (!isMaster() || !GrimorioRealtime.isConnected() || !characterId) return false;
    return GrimorioRealtime.send('char:full-request', { characterId }, `char:${characterId}`);
  }

  // ---------------- Player Live Actions ----------------
  async function pushMyVitals(charOverride = null) {
    if (isMaster() || !window.GrimorioRealtime || !GrimorioRealtime.isConnected() || !window.GrimorioDB) return false;
    const c = charOverride || (await GrimorioDB.getActiveCharacter());
    if (!c) return false;
    const passivePerc = window.Grimorio && Grimorio.rules ? Grimorio.rules.passivePerception(c) : 10;
    const slotsSummary = {};
    Object.keys((c.spellcasting && c.spellcasting.slots) || {}).forEach(lvl => {
      const arr = c.spellcasting.slots[lvl] || [];
      if (arr.length) slotsSummary[lvl] = { avail: arr.filter(Boolean).length, total: arr.length };
    });
    return GrimorioRealtime.send('char:vitals', {
      characterId: c.id,
      name: c.name,
      className: c.className || '',
      level: c.level || 1,
      hp: c.vitals.hp,
      maxHp: c.vitals.maxHp,
      tempHp: c.vitals.tempHp || 0,
      ac: c.vitals.ac,
      conditions: [...(c.conditions || [])],
      concentration: window.Grimorio ? Grimorio.hasConcentration(c) : false,
      deathSaves: c.deathSaves || { successes: 0, failures: 0 },
      inspiration: !!c.vitals.inspiration,
      passivePerception: passivePerc,
      slots: slotsSummary
    }, 'master');
  }

  async function requestRest(kind = 'Riposo Breve', note = '') {
    if (isMaster() || !GrimorioRealtime.isConnected()) {
      if (window.Grimorio) Grimorio.showToast('Stanza offline', 'Connettiti al tavolo per chiedere il riposo al Master.', 'wifi_off', false);
      return false;
    }
    const c = await GrimorioDB.getActiveCharacter();
    const id = `rst_${Date.now().toString(36)}`;
    GrimorioRealtime.send('rest:request', {
      id,
      characterId: c ? c.id : null,
      charName: c ? c.name : 'Giocatore',
      kind,
      note
    }, 'master');
    if (window.Grimorio) Grimorio.showToast('Richiesta inviata', `Richiesto ${kind} al Dungeon Master`, 'bedtime', false);
    pushToFeed({ kind: 'system', sender: c ? c.name : 'Giocatore', text: `Ha richiesto un ${kind}` });
    return true;
  }

  function requestTokenMove(tokenId, x, y) {
    if (!GrimorioRealtime.isConnected()) return false;
    return GrimorioRealtime.send('map:token-move', { tokenId, x, y }, 'master');
  }

  function sendMapPing(x, y) {
    const sess = GrimorioRealtime.getSession();
    if (window.GrimorioBattlemap) GrimorioBattlemap.addPing(x, y, sess ? sess.name : 'Tu');
    if (GrimorioRealtime.isConnected()) GrimorioRealtime.send('map:ping', { x, y }, 'all');
    dispatchUpdate('mapPing');
  }

  // ---------------- Player Interactive Modals (Roll Request & Live Loot) ----------------
  async function openRollRequestModal(req, from) {
    const char = window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    let mod = 0;
    let modLabel = '';
    if (char && window.Grimorio && Grimorio.rules) {
      if (req.kind === 'save') { mod = Grimorio.rules.saveMod(char, req.key); modLabel = `TS ${(req.key || '').toUpperCase()}`; }
      else if (req.kind === 'skill') {
        mod = Grimorio.rules.skillMod(char, req.key);
        const meta = (Grimorio.SKILLS_META || []).find(s => s.key === req.key);
        modLabel = meta ? meta.name : req.key;
      } else if (req.kind === 'ability') {
        mod = Grimorio.rules.abilityMod(char.abilities[req.key] || 10);
        modLabel = `Prova ${(req.key || '').toUpperCase()}`;
      } else if (req.kind === 'init') {
        mod = Grimorio.rules.initiativeMod(char);
        modLabel = 'Iniziativa';
      } else {
        modLabel = 'Tiro d20';
      }
    }
    const signed = window.Grimorio ? Grimorio.rules.formatSigned(mod) : (mod >= 0 ? `+${mod}` : `${mod}`);
    const modeLabel = req.mode === 'adv' ? 'Vantaggio' : req.mode === 'dis' ? 'Svantaggio' : 'Normale';
    vibrateDevice(140);
    playCueTones([440, 554]);

    const body = `
      <div class="stack-md">
        <div class="sub-panel">
          <div class="t-label-sm c-muted">RICHIESTO DA ${esc((from && from.name) || 'DUNGEON MASTER')}</div>
          <div class="t-headline-md c-primary" style="margin-top:4px;">${esc(req.title)}</div>
          <div class="row-sm" style="margin-top:8px;flex-wrap:wrap;gap:6px;">
            <span class="badge">${esc(modLabel)} ${esc(signed)}</span>
            <span class="badge">${esc(modeLabel)}</span>
            ${req.dc ? `<span class="badge">CD ${req.dc}</span>` : '<span class="badge">CD segreta</span>'}
          </div>
        </div>
        <div class="row-sm" style="gap:8px;flex-wrap:wrap;">
          <button type="button" id="rr-roll-btn" class="btn btn-primary" style="flex:1;min-height:46px;">
            🎲 Tira ${esc(modLabel)} (${esc(signed)})
          </button>
          <button type="button" id="rr-adv-btn" class="btn btn-secondary btn-sm" style="min-height:46px;">V↑</button>
          <button type="button" id="rr-dis-btn" class="btn btn-secondary btn-sm" style="min-height:46px;">S↓</button>
        </div>
      </div>
    `;
    openDialog('Tiro Richiesto dal Master', body);

    const doRoll = (modeOvr) => {
      const res = Grimorio.rollD20(req.title, mod, modeOvr || req.mode || 'normal');
      GrimorioRealtime.send('roll:result', {
        requestId: req.id,
        characterId: char ? char.id : null,
        charName: char ? char.name : 'Giocatore',
        total: res.total,
        d20: res.d20,
        text: res.text,
        outcome: res.outcome
      }, 'master');
      closeDialog();
    };
    document.getElementById('rr-roll-btn')?.addEventListener('click', () => doRoll(req.mode));
    document.getElementById('rr-adv-btn')?.addEventListener('click', () => doRoll('adv'));
    document.getElementById('rr-dis-btn')?.addEventListener('click', () => doRoll('dis'));
  }

  function openLiveLootModal(payload) {
    vibrateDevice(100);
    playCueTones([523, 659]);
    const items = [];
    if (payload.xp > 0) items.push(`<li><strong>+${payload.xp} PE</strong> (Punti Esperienza)</li>`);
    if (payload.coins) items.push(`<li><strong>Monete:</strong> ${payload.coins.mo || 0} mo, ${payload.coins.ma || 0} ma, ${payload.coins.mr || 0} mr</li>`);
    if (Array.isArray(payload.loot) && payload.loot.length) {
      payload.loot.forEach(i => items.push(`<li><strong>Oggetto:</strong> ${esc(i.name)} ×${i.qty || 1}</li>`));
    }
    if (payload.handout) items.push(`<li><strong>Handout:</strong> ${esc(payload.handout.title)}<div class="t-body-sm c-muted" style="margin-top:4px;white-space:pre-wrap;">${esc(payload.handout.body || '')}</div></li>`);
    if (payload.condition) items.push(`<li><strong>Condizione applicata:</strong> ${esc(payload.condition)}</li>`);
    if (payload.damage > 0) items.push(`<li class="c-error"><strong>Danno subito:</strong> ${payload.damage} PF</li>`);

    const body = `
      <div class="stack-md">
        <p class="t-body-md">Il Dungeon Master ti ha inviato in tempo reale:</p>
        <ul class="stack-xs" style="padding-left:18px;">${items.join('')}</ul>
        <div class="row-sm" style="gap:8px;">
          <button type="button" id="loot-accept-btn" class="btn btn-primary" style="flex:1;min-height:46px;">Accetta e applica</button>
          <button type="button" id="loot-dismiss-btn" class="btn btn-secondary btn-sm" style="min-height:46px;">Ignora</button>
        </div>
      </div>
    `;
    openDialog('Dal Dungeon Master', body);

    document.getElementById('loot-accept-btn')?.addEventListener('click', async () => {
      const ch = await GrimorioDB.getActiveCharacter();
      if (ch && window.GrimorioSync && GrimorioSync.applyMasterPayload) {
        await GrimorioSync.applyMasterPayload(ch, payload);
        GrimorioRealtime.send('loot:ack', { id: payload.id, charName: ch.name }, 'master');
        await pushMyVitals(ch);
        if (window.Grimorio) Grimorio.showToast('Applicato', `Scheda di ${ch.name} aggiornata`, 'check_circle', false);
        dispatchUpdate('characterChanged');
      }
      closeDialog();
    });
    document.getElementById('loot-dismiss-btn')?.addEventListener('click', closeDialog);
  }

  // ---------------- Guided Level-Up Wizard (Player) ----------------
  function openLevelUpWizard(character, onAfter) {
    if (!character || character.level >= 20) {
      if (window.Grimorio) Grimorio.showToast('Livello massimo', 'Questo personaggio è già al livello 20.', 'star', false);
      return;
    }
    const nextLvl = character.level + 1;
    const dieMatch = String(character.hitDice || `${character.level}d8`).match(/d(\d+)/i);
    const hdSides = dieMatch ? parseInt(dieMatch[1], 10) : 8;
    const conMod = Grimorio.rules.abilityMod(character.abilities.cos);
    const avgGain = Math.max(1, Math.floor(hdSides / 2) + 1 + conMod);
    const prevProf = Grimorio.rules.proficiencyBonus(character.level);
    const nextProf = Grimorio.rules.proficiencyBonus(nextLvl);
    const isAsi = [4, 8, 12, 16, 19].includes(nextLvl);

    const body = `
      <div class="stack-md">
        <div class="sub-panel row-between">
          <div>
            <div class="t-label-sm c-muted">AVANZAMENTO PERSONAGGIO</div>
            <div class="t-headline-md c-primary">${esc(character.name)}: Liv. ${character.level} → ${nextLvl}</div>
          </div>
          <span class="badge">Comp. +${prevProf} → +${nextProf}</span>
        </div>
        <div class="sub-panel stack-xs">
          <div class="t-label-sm c-muted">PUNTI FERITA MASSIMI (DADO VITA d${hdSides}, COS ${Grimorio.rules.formatSigned(conMod)})</div>
          <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
            <input id="lu-hp-gain" type="number" min="1" max="${hdSides + Math.max(0, conMod) + 5}" value="${avgGain}" class="input-field t-mono-md" style="max-width:110px;">
            <button type="button" id="lu-roll-hp" class="btn btn-secondary btn-sm">🎲 Tira 1d${hdSides}${Grimorio.rules.formatSigned(conMod)}</button>
            <button type="button" id="lu-avg-hp" class="btn btn-secondary btn-sm">Media (${avgGain})</button>
          </div>
          <div class="t-body-sm c-muted">Nuovi PF max: <strong id="lu-hp-preview">${character.vitals.maxHp + avgGain}</strong> (erano ${character.vitals.maxHp})</div>
        </div>
        ${isAsi ? `
          <div class="sub-panel stack-xs">
            <div class="t-label-sm c-primary">AUMENTO PUNTEGGIO DI CARATTERISTICA (LIV. ${nextLvl})</div>
            <p class="t-body-sm c-muted">Puoi aumentare fino a +2 un punteggio o +1 a due caratteristiche (o scegliere un Talento).</p>
            <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
              <select id="lu-asi-1" class="input-field" style="flex:1;">
                <option value="">Nessun +1 (scelgo Talento)</option>
                ${(Grimorio.ABILITIES_META || []).map(a => `<option value="${a.key}">${a.name} (${character.abilities[a.key]} → ${Math.min(20, character.abilities[a.key] + 1)})</option>`).join('')}
              </select>
              <select id="lu-asi-2" class="input-field" style="flex:1;">
                <option value="">Secondo +1 (opzionale)</option>
                ${(Grimorio.ABILITIES_META || []).map(a => `<option value="${a.key}">${a.name} (${character.abilities[a.key]})</option>`).join('')}
              </select>
            </div>
          </div>
        ` : ''}
        <div>
          <label class="t-label-sm c-muted" for="lu-feature-inp">NUOVO PRIVILEGIO DI CLASSE / TALENTO (OPZIONALE)</label>
          <input id="lu-feature-inp" class="input-field" placeholder="es. Attacco Extra, Incantesimi di 3° livello...">
        </div>
        <button type="button" id="lu-confirm-btn" class="btn btn-primary btn-full" style="min-height:46px;">Conferma Livello ${nextLvl}</button>
      </div>
    `;
    openDialog(`Level-Up al Livello ${nextLvl}`, body);

    const hpInp = document.getElementById('lu-hp-gain');
    const prevEl = document.getElementById('lu-hp-preview');
    const updatePrev = () => {
      const g = Math.max(1, parseInt(hpInp.value, 10) || 1);
      if (prevEl) prevEl.textContent = String(character.vitals.maxHp + g);
    };
    hpInp?.addEventListener('input', updatePrev);
    document.getElementById('lu-avg-hp')?.addEventListener('click', () => { hpInp.value = String(avgGain); updatePrev(); });
    document.getElementById('lu-roll-hp')?.addEventListener('click', () => {
      const r = Math.floor(Math.random() * hdSides) + 1;
      hpInp.value = String(Math.max(1, r + conMod));
      updatePrev();
      Grimorio.showToast('Dado Vita', `1d${hdSides} (${r}) ${Grimorio.rules.formatSigned(conMod)} = +${hpInp.value} PF`, 'casino', true);
    });
    document.getElementById('lu-confirm-btn')?.addEventListener('click', async () => {
      const gain = Math.max(1, parseInt(hpInp.value, 10) || avgGain);
      character.level = nextLvl;
      character.xpNext = GrimorioDB.XP_THRESHOLDS[Math.min(nextLvl, 19)] || 355000;
      character.vitals.maxHp += gain;
      character.vitals.hp += gain;
      character.hitDice = `${nextLvl}d${hdSides}`;
      character.hitDiceRemaining = Math.min(nextLvl, (character.hitDiceRemaining ?? (nextLvl - 1)) + 1);
      if (isAsi) {
        const a1 = document.getElementById('lu-asi-1')?.value;
        const a2 = document.getElementById('lu-asi-2')?.value;
        if (a1 && character.abilities[a1] < 20) character.abilities[a1]++;
        if (a2 && character.abilities[a2] < 20) character.abilities[a2]++;
      }
      const feat = (document.getElementById('lu-feature-inp')?.value || '').trim();
      if (feat) {
        character.features = character.features || [];
        character.features.unshift({ id: GrimorioDB.uid('ft'), name: feat, source: `Livello ${nextLvl}`, description: '' });
      }
      const saved = await GrimorioDB.saveCharacter(character);
      closeDialog();
      playCueTones([392, 494, 587, 784]);
      Grimorio.showToast('Level-Up!', `${saved.name} ha raggiunto il livello ${nextLvl} (+${gain} PF max)!`, 'stars', false);
      if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
        pushMyVitals(saved);
        GrimorioRealtime.send('chat:message', { text: `🌟 ${saved.name} è salito al livello ${nextLvl}!`, whisper: false }, 'all');
      }
      if (typeof onAfter === 'function') onAfter(saved);
    });
  }

  // ---------------- Wire Protocol Listeners (once per page) ----------------
  function bindRealtimeListeners() {
    if (!window.GrimorioRealtime) return;

    GrimorioRealtime.onStatus((st, err) => {
      renderSidebarChip();
      renderDrawerBody();
      dispatchUpdate('status', { status: st, error: err });
      if (st === 'error' && err && window.Grimorio) {
        Grimorio.showToast('Stanza Live', err, 'error', false);
      }
    });

    GrimorioRealtime.onPresence((list) => {
      if (isMaster()) {
        (list || []).forEach(p => {
          if (p.role === 'player' && !knownPeerIds.has(p.clientId)) {
            knownPeerIds.add(p.clientId);
            playCueTones([440, 587]);
            if (window.Grimorio) Grimorio.showToast('Giocatore Connesso', `⚔️ ${p.name} è entrato al tavolo!`, 'person_add', false);
          }
        });
      }
      renderSidebarChip();
      renderDrawerBody();
      dispatchUpdate('presence');
    });

    GrimorioRealtime.on('room:welcome', async () => {
      if (isMaster()) {
        // Re-publish current combat & map snapshot so late joiners receive fresh state
        if (window.GrimorioDB) {
          const [combat, chars] = await Promise.all([GrimorioDB.getCombatState(), GrimorioDB.getAllCharacters()]);
          if (combat && combat.combatants && combat.combatants.length) await publishCombat(combat, chars);
          if (window.GrimorioBattlemap) {
            const bm = await GrimorioBattlemap.loadState();
            if (bm.tokens.length || bm.walls.length || bm.aoe.length) publishBattlemap(bm);
          }
        }
      } else {
        await pushMyVitals();
      }
    });

    // Public & Whisper Chat
    GrimorioRealtime.on('chat:message', (p, msg) => {
      const fromName = (msg.from && msg.from.name) || 'Tavolo';
      pushToFeed({ kind: 'chat', whisper: !!p.whisper, sender: fromName, text: p.text || '' });
      if (p.whisper && window.Grimorio) {
        vibrateDevice(80);
        Grimorio.showToast(`Sussurro da ${fromName}`, p.text || '', 'lock', false);
      }
    });

    // Announced Dice Rolls
    GrimorioRealtime.on('roll:announce', (p, msg) => {
      const fromName = (msg.from && msg.from.name) || 'Tavolo';
      pushToFeed({ kind: 'roll', sender: fromName, title: p.label || 'Tiro di dado', text: p.text || '' });
    });

    // Tactical Map Ping
    GrimorioRealtime.on('map:ping', (p, msg) => {
      if (window.GrimorioBattlemap) {
        GrimorioBattlemap.addPing(p.x, p.y, (msg.from && msg.from.name) || 'Ping');
        dispatchUpdate('mapPing', p);
      }
    });

    // ---- Player-only inbound handlers ----
    if (!isMaster()) {
      GrimorioRealtime.on('combat:state', async (pubEnc) => {
        if (!pubEnc || !window.GrimorioDB) return;
        await GrimorioDB.savePublicEncounterState(pubEnc);
        const activeChar = await GrimorioDB.getActiveCharacter();
        const list = pubEnc.combatants || [];
        const cur = list[pubEnc.activeTurn || 0];
        if (cur && activeChar && (cur.characterId === activeChar.id || (cur.name || '').toLowerCase() === (activeChar.name || '').toLowerCase())) {
          if (state.lastTurnId !== `${pubEnc.round}:${cur.id}`) {
            state.lastTurnId = `${pubEnc.round}:${cur.id}`;
            vibrateDevice(180);
            playCueTones([440, 587, 659]);
            if (window.Grimorio) Grimorio.showToast('È IL TUO TURNO!', `${activeChar.name} — Round ${pubEnc.round || 1}`, 'swords', false);
          }
        }
        dispatchUpdate('combat', pubEnc);
      });

      GrimorioRealtime.on('map:state', (cleanMap) => {
        state.liveMap = cleanMap;
        dispatchUpdate('map', cleanMap);
      });

      GrimorioRealtime.on('roll:request', (req, msg) => {
        openRollRequestModal(req, msg.from);
      });

      GrimorioRealtime.on('loot:push', (payload) => {
        openLiveLootModal(payload);
      });

      GrimorioRealtime.on('rest:reply', async (reply) => {
        if (!window.Grimorio) return;
        if (reply.approved) {
          playCueTones([392, 523]);
          Grimorio.showToast('Riposo Approvato', `${reply.kind} approvato dal Master!`, 'bedtime', false);
          const ch = await GrimorioDB.getActiveCharacter();
          if (ch) Grimorio.triggerRest(reply.kind, ch, async (saved) => { await pushMyVitals(saved); dispatchUpdate('characterChanged'); });
        } else {
          Grimorio.showToast('Riposo Rifiutato', reply.note || `Il Master non ha concesso il ${reply.kind}.`, 'block', false);
        }
      });

      GrimorioRealtime.on('ambience:cue', (cue) => {
        const preset = AMBIENCE_CUES.find(c => c.id === cue.id);
        playCueTones(preset ? preset.tone : [330, 392]);
        if (window.Grimorio) Grimorio.showToast(cue.label || 'Atmosfera', cue.text || '', cue.icon || 'auto_awesome', false);
        pushToFeed({ kind: 'ambience', sender: 'Atmosfera', title: cue.label, text: cue.text });
      });

      GrimorioRealtime.on('char:full-request', async () => {
        const ch = await GrimorioDB.getActiveCharacter();
        if (!ch || !window.GrimorioSync) return;
        const clean = GrimorioSync.sanitizeCharacterForMaster(ch, { mode: 'full' });
        GrimorioRealtime.send('char:full', { character: clean }, 'master');
        if (window.Grimorio) Grimorio.showToast('Scheda inviata', 'Scheda sincronizzata con il Master (note private escluse).', 'sync', false);
      });
    }

    // ---- Master-only inbound handlers ----
    if (isMaster()) {
      GrimorioRealtime.on('char:vitals', async (v, msg) => {
        if (!v || !v.characterId) return;
        state.liveVitals[v.characterId] = Object.assign({}, v, {
          clientId: msg.from ? msg.from.clientId : null,
          updatedAt: new Date().toISOString()
        });
        // Also update local character HP/conditions if Master already has that character in DB
        if (window.GrimorioDB) {
          const existing = await GrimorioDB.getCharacter(v.characterId);
          if (existing) {
            existing.vitals.hp = v.hp;
            existing.vitals.maxHp = v.maxHp;
            existing.vitals.tempHp = v.tempHp || 0;
            existing.vitals.ac = v.ac;
            existing.conditions = Array.isArray(v.conditions) ? [...v.conditions] : existing.conditions;
            existing.lastSyncedAt = new Date().toISOString();
            await GrimorioDB.saveCharacter(existing, { preserveSyncVersion: true });
          }
        }
        dispatchUpdate('vitals', v);
      });

      GrimorioRealtime.on('char:full', async (p) => {
        if (!p || !p.character || !window.GrimorioDB) return;
        const incoming = GrimorioDB.normalizeCharacter(p.character);
        incoming.lastSyncedAt = new Date().toISOString();
        await GrimorioDB.saveCharacter(incoming, { preserveSyncVersion: true });
        const party = await GrimorioDB.getPartyConfig();
        if (!party.memberIds.includes(incoming.id)) {
          party.memberIds.push(incoming.id);
          await GrimorioDB.savePartyConfig(party);
        }
        if (window.Grimorio) Grimorio.showToast('Scheda Ricevuta', `${incoming.name} aggiornato nel Party!`, 'sync', false);
        dispatchUpdate('characterImported', incoming);
      });

      GrimorioRealtime.on('roll:result', (res) => {
        const req = state.rollRequests.find(r => r.id === res.requestId);
        let verdict = '';
        if (req) {
          if (req.dc) verdict = res.total >= req.dc ? '✅ Successo' : '❌ Fallimento';
          req.results.push(Object.assign({}, res, { verdict, ts: Date.now() }));
        }
        pushToFeed({ kind: 'roll', sender: res.charName || 'Giocatore', title: req ? req.title : 'Risultato tiro', text: `${res.text}${verdict ? ` — ${verdict}` : ''}` });
        if (window.Grimorio) Grimorio.showToast(`${res.charName}: ${res.total}`, `${req ? req.title : 'Tiro'} ${verdict}`, 'casino', false);
        dispatchUpdate('rollRequests');
      });

      GrimorioRealtime.on('loot:ack', (ack) => {
        const rec = state.lootLog.find(r => r.id === ack.id);
        if (rec && !rec.acks.includes(ack.charName)) rec.acks.push(ack.charName);
        dispatchUpdate('lootLog');
      });

      GrimorioRealtime.on('rest:request', (req, msg) => {
        state.restRequests.unshift({
          id: req.id || `rst_${Date.now().toString(36)}`,
          fromClientId: msg.from ? msg.from.clientId : null,
          characterId: req.characterId,
          charName: req.charName || (msg.from && msg.from.name) || 'Giocatore',
          kind: req.kind || 'Riposo Breve',
          note: req.note || '',
          ts: Date.now(),
          status: 'pending'
        });
        if (window.Grimorio) Grimorio.showToast('Richiesta Riposo', `${req.charName} chiede un ${req.kind}`, 'bedtime', false);
        pushToFeed({ kind: 'system', sender: req.charName, text: `Richiede un ${req.kind}` });
        dispatchUpdate('restRequests');
      });

      GrimorioRealtime.on('map:token-move', async (mv, msg) => {
        if (!window.GrimorioBattlemap) return;
        const bm = await GrimorioBattlemap.loadState();
        if (bm.playerMoveLocked) return;
        const tok = bm.tokens.find(t => t.id === mv.tokenId);
        if (!tok) return;
        // Ensure player only moves their own character token
        const senderCharId = msg.from ? msg.from.characterId : null;
        if (senderCharId && tok.characterId !== senderCharId) return;
        if (mv.x < 0 || mv.x >= bm.cols || mv.y < 0 || mv.y >= bm.rows) return;
        if (bm.walls.includes(GrimorioBattlemap.cellKey(mv.x, mv.y))) return;
        tok.x = mv.x;
        tok.y = mv.y;
        await GrimorioBattlemap.saveState(bm);
        publishBattlemap(bm);
        dispatchUpdate('map', bm);
      });
    }

    // Hook every dice roll from Grimorio into the live feed (respecting DM secret rolls)
    window.addEventListener('grimorio:roll', (ev) => {
      if (!GrimorioRealtime.isConnected()) return;
      if (isMaster() && isSecretRolls()) return;
      const d = ev.detail || {};
      const sess = GrimorioRealtime.getSession();
      GrimorioRealtime.send('roll:announce', { label: d.label, text: d.text, badge: d.badge }, 'all');
      pushToFeed({ kind: 'roll', sender: sess ? sess.name : 'Tu', title: d.label, text: d.text });
    });

    // Escape closes the drawer
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && state.drawerOpen) toggleDrawer(false);
    });
  }

  // ---------------- DM Quick Reference Screen 5e (Master) ----------------
  function openDmScreenModal(activeTab = 'dc') {
    const tabs = [
      { id: 'dc', label: 'CD & Prove' },
      { id: 'combat', label: 'Combattimento' },
      { id: 'conditions', label: 'Condizioni' },
      { id: 'world', label: 'Ambiente & Costi' }
    ];

    const panels = {
      dc: `
        <table class="dm-ref-table">
          <thead><tr><th>Difficoltà</th><th>CD</th><th>Esempio tipico</th></tr></thead>
          <tbody>
            <tr><td>Molto Facile</td><td class="t-mono-sm">5</td><td>Scalare una corda con nodi, ricordare un evento recente</td></tr>
            <tr><td>Facile</td><td class="t-mono-sm">10</td><td>Ascoltare attraverso una porta di legno, saltare un fosso</td></tr>
            <tr><td>Media</td><td class="t-mono-sm">15</td><td>Scassinare una serratura comune, seguire tracce su terra</td></tr>
            <tr><td>Difficile</td><td class="t-mono-sm">20</td><td>Convincere una guardia sospettosa, nuotare in corrente forte</td></tr>
            <tr><td>Molto Difficile</td><td class="t-mono-sm">25</td><td>Scassinare una cassaforte nanica, scalare muro bagnato</td></tr>
            <tr><td>Quasi Impossibile</td><td class="t-mono-sm">30</td><td>Impresa leggendaria ai limiti del sovrumano</td></tr>
          </tbody>
        </table>
        <div class="sub-panel t-body-sm" style="margin-top:10px;">
          <strong>Danni da Trappola per Livello:</strong> Liv. 1–4 (1d10 / 2d10 / 4d10) · Liv. 5–10 (2d10 / 4d10 / 10d10) · Liv. 11–16 (4d10 / 10d10 / 18d10).
        </div>
      `,
      combat: `
        <table class="dm-ref-table">
          <thead><tr><th>Regola</th><th>Effetto meccanico 5e</th></tr></thead>
          <tbody>
            <tr><td><strong>Mezza Copertura</strong></td><td>+2 alla CA e ai TS su Destrezza</td></tr>
            <tr><td><strong>Tre Quarti Copertura</strong></td><td>+5 alla CA e ai TS su Destrezza</td></tr>
            <tr><td><strong>Copertura Totale</strong></td><td>Non può essere bersaglio diretto di attacchi o incantesimi</td></tr>
            <tr><td><strong>Schivare (Dodge)</strong></td><td>Svantaggio agli attacchi subiti; Vantaggio ai TS su DES</td></tr>
            <tr><td><strong>Aiutare (Help)</strong></td><td>Concede Vantaggio alla prova o al prossimo attacco di un alleato</td></tr>
            <tr><td><strong>Disimpegno</strong></td><td>Il movimento non provoca attacchi di opportunità nel turno</td></tr>
            <tr><td><strong>Afferra / Spingi</strong></td><td>Atletica vs Atletica o Acrobazia del bersaglio</td></tr>
            <tr><td><strong>Concentrazione</strong></td><td>TS COS con CD = max(10, metà del danno subito)</td></tr>
          </tbody>
        </table>
      `,
      conditions: `
        <div class="stack-xs" style="max-height:52vh;overflow:auto;">
          ${Object.entries((window.Grimorio && Grimorio.CONDITIONS_SRD) || {}).map(([name, desc]) => `
            <div class="sub-panel">
              <strong class="c-primary">${esc(name)}</strong>
              <div class="t-body-sm c-muted" style="margin-top:2px;">${esc(desc)}</div>
            </div>
          `).join('')}
        </div>
      `,
      world: `
        <table class="dm-ref-table">
          <thead><tr><th>Situazione / Servizio</th><th>Regola / Costo SRD 5e</th></tr></thead>
          <tbody>
            <tr><td><strong>Caduta</strong></td><td>1d6 contundenti ogni 3 m (10 ft), max 20d6; atterra prono</td></tr>
            <tr><td><strong>Soffocamento</strong></td><td>Trattiene fiato (1 + mod COS) min (min 30s); poi sopravvive mod COS round</td></tr>
            <tr><td><strong>Luce Fioca</strong></td><td>Area leggermente oscurata (svantaggio a Percezione basata sulla vista)</td></tr>
            <tr><td><strong>Buio</strong></td><td>Area pesantemente oscurata (conta come Accecato senza Scurovisione)</td></tr>
            <tr><td><strong>Ritmo di Viaggio</strong></td><td>Lento 27 km/g (furtivo) · Normale 36 km/g · Veloce 45 km/g (-5 PP)</td></tr>
            <tr><td><strong>Locanda &amp; Pasto</strong></td><td>Modesto 5 ma/g · Confortevole 8 ma/g · Ricco 2 mo/g</td></tr>
            <tr><td><strong>Pozione Guarigione</strong></td><td>50 mo (2d4 + 2 PF) · Maggiore 200 mo (4d4 + 4 PF)</td></tr>
          </tbody>
        </table>
      `
    };

    const html = `
      <div class="stack-md">
        <div class="row-sm" style="flex-wrap:wrap;gap:6px;" role="tablist">
          ${tabs.map(t => `
            <button type="button" role="tab" aria-selected="${t.id === activeTab}" class="btn ${t.id === activeTab ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="GrimorioLive.openDmScreenModal('${t.id}')">${esc(t.label)}</button>
          `).join('')}
        </div>
        <div>${panels[activeTab] || panels.dc}</div>
      </div>
    `;
    openDialog('Schermo del Dungeon Master (5e)', html);
  }

  // ---------------- Player Live Combat Actions, Spells, Death Saves & Dice Macros ----------------
  const MACROS_PREFIX = 'grimorio_dice_macros_v1_';

  function getDiceMacros(charId) {
    if (!charId) return [];
    try {
      const raw = localStorage.getItem(MACROS_PREFIX + charId);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function saveDiceMacro(charId, name, expr) {
    if (!charId || !name || !expr) return [];
    const list = getDiceMacros(charId);
    list.push({ id: `mac_${Date.now().toString(36)}`, name: name.trim(), expr: expr.trim() });
    try { localStorage.setItem(MACROS_PREFIX + charId, JSON.stringify(list)); } catch { /* ignore */ }
    return list;
  }

  function deleteDiceMacro(charId, macroId) {
    const list = getDiceMacros(charId).filter(m => m.id !== macroId);
    try { localStorage.setItem(MACROS_PREFIX + charId, JSON.stringify(list)); } catch { /* ignore */ }
    return list;
  }

  function openDiceMacrosModal(character, onAfter) {
    if (!character) return;
    const list = getDiceMacros(character.id);
    const html = `
      <div class="stack-md">
        <p class="t-body-sm c-muted">Crea formule rapide per <strong>${esc(character.name)}</strong> (es. <em>Attacco Furtivo 3d6</em>, <em>Punizione Divina 2d8 radianti</em>).</p>
        <form id="macro-add-form" class="stack-xs">
          <div class="row-xs">
            <input id="macro-name-inp" class="input-field" placeholder="Nome (es. Attacco Furtivo)" required style="flex:1;">
            <input id="macro-expr-inp" class="input-field t-mono-sm" placeholder="3d6" required style="width:120px;">
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Aggiungi Macro</button>
        </form>
        <div class="stack-xs">
          ${list.length ? list.map(m => `
            <div class="sub-panel row-between">
              <div><strong>${esc(m.name)}</strong> <span class="badge t-mono-sm">${esc(m.expr)}</span></div>
              <div class="row-xs">
                <button type="button" class="btn btn-primary btn-sm" onclick="Grimorio.rollDiceExpression('${esc(m.name)}', '${esc(m.expr)}')">🎲</button>
                <button type="button" class="btn btn-secondary btn-sm" data-del-macro="${esc(m.id)}">✕</button>
              </div>
            </div>
          `).join('') : '<div class="t-body-sm c-muted">Nessuna macro salvata.</div>'}
        </div>
      </div>
    `;
    openDialog('Macro Dadi Rapide', html);
    document.getElementById('macro-add-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      saveDiceMacro(character.id, document.getElementById('macro-name-inp').value, document.getElementById('macro-expr-inp').value);
      openDiceMacrosModal(character, onAfter);
      if (typeof onAfter === 'function') onAfter();
    });
    document.querySelectorAll('[data-del-macro]').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteDiceMacro(character.id, btn.dataset.delMacro);
        openDiceMacrosModal(character, onAfter);
        if (typeof onAfter === 'function') onAfter();
      });
    });
  }

  function quickRollAction(char, actionId) {
    if (!char || !window.Grimorio) return null;
    const act = (char.actions || []).find(a => a.id === actionId);
    if (!act) return null;
    const hitMatch = String(act.hitBonus || '').match(/([+-]?\d+)/);
    if (hitMatch) {
      const bonus = parseInt(hitMatch[1], 10) || 0;
      const hitRes = Grimorio.rollD20(`${act.name} (TxC)`, bonus);
      if (act.damageFormula) {
        setTimeout(() => Grimorio.rollDiceExpression(`${act.name} (Danno)`, act.damageFormula), 220);
      }
      return hitRes;
    }
    if (act.damageFormula) {
      return Grimorio.rollDiceExpression(act.name, act.damageFormula);
    }
    Grimorio.showToast(act.name, act.description || 'Azione eseguita', 'swords', false);
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('chat:message', { text: `⚔️ ${char.name} usa ${act.name}`, whisper: false }, 'all');
    }
    return { ok: true };
  }

  async function quickCastSpell(char, spellId) {
    if (!char || !window.GrimorioDB) return { ok: false };
    const sp = (char.spells || []).find(s => s.id === spellId);
    if (!sp) return { ok: false };
    const lvl = Math.max(0, parseInt(sp.level, 10) || 0);
    let slotUsedNote = 'Trucchetto';
    if (lvl > 0) {
      const slots = (char.spellcasting && char.spellcasting.slots && char.spellcasting.slots[lvl]) || [];
      const availIdx = slots.findIndex(v => v === true);
      if (availIdx < 0) {
        if (window.Grimorio) Grimorio.showToast('Slot esauriti', `Nessuno slot di ${lvl}° livello disponibile per ${sp.name}.`, 'warning', false);
        return { ok: false, reason: 'no-slots' };
      }
      slots[availIdx] = false;
      slotUsedNote = `Slot ${lvl}° liv. (${slots.filter(Boolean).length}/${slots.length} rimasti)`;
    }
    if (sp.concentration && !(char.conditions || []).some(c => /conc/i.test(c))) {
      char.conditions = char.conditions || [];
      char.conditions.push(`Concentrazione (${sp.name})`);
    }
    const saved = await GrimorioDB.saveCharacter(char);
    await pushMyVitals(saved);

    const dmgExpr = sp.damage || sp.formula || '';
    if (dmgExpr && /\d+\s*d\s*\d+/i.test(dmgExpr)) {
      Grimorio.rollDiceExpression(`${sp.name} (${slotUsedNote})`, dmgExpr);
    } else if (window.Grimorio) {
      Grimorio.showToast(`✨ ${sp.name}`, `${slotUsedNote}${sp.concentration ? ' • Concentrazione attiva' : ''}`, 'auto_awesome', false);
      if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
        GrimorioRealtime.send('chat:message', {
          text: `✨ ${saved.name} lancia ${sp.name} (${slotUsedNote})${sp.concentration ? ' [Concentrazione]' : ''}`,
          whisper: false
        }, 'all');
      }
    }
    dispatchUpdate('characterChanged');
    return { ok: true, character: saved, slotUsedNote };
  }

  async function rollDeathSave(char) {
    if (!char || !window.GrimorioDB) return null;
    char.deathSaves = char.deathSaves || { successes: 0, failures: 0 };
    const d20 = Math.floor(Math.random() * 20) + 1;
    let msg = '';
    if (d20 === 20) {
      char.vitals.hp = 1;
      char.deathSaves = { successes: 0, failures: 0 };
      msg = '20 NATURALE! Riprendi coscienza con 1 PF!';
      playCueTones([440, 554, 659, 880]);
    } else if (d20 === 1) {
      char.deathSaves.failures = Math.min(3, (char.deathSaves.failures || 0) + 2);
      msg = `1 NATURALE! +2 Fallimenti (${char.deathSaves.failures}/3)`;
      playCueTones([220, 165]);
    } else if (d20 >= 10) {
      char.deathSaves.successes = Math.min(3, (char.deathSaves.successes || 0) + 1);
      msg = `${d20} — Successo! (${char.deathSaves.successes}/3)${char.deathSaves.successes >= 3 ? ' • Stabilizzato!' : ''}`;
      playCueTones([440, 523]);
    } else {
      char.deathSaves.failures = Math.min(3, (char.deathSaves.failures || 0) + 1);
      msg = `${d20} — Fallimento (${char.deathSaves.failures}/3)${char.deathSaves.failures >= 3 ? ' • Deceduto!' : ''}`;
      playCueTones([260, 196]);
    }
    const saved = await GrimorioDB.saveCharacter(char);
    await pushMyVitals(saved);
    if (window.Grimorio) Grimorio.showToast('TS contro la Morte', msg, 'skull', false);
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('roll:announce', { label: 'TS contro la Morte', text: `${saved.name}: ${msg}` }, 'all');
      pushToFeed({ kind: 'roll', sender: saved.name, title: 'TS contro la Morte', text: msg });
    }
    dispatchUpdate('characterChanged');
    return { d20, msg, character: saved };
  }

  // ---------------- Mount & Auto-Join from URL ----------------
  async function mount() {
    if (!state.mounted) {
      state.mounted = true;
      bindRealtimeListeners();
    }
    renderSidebarChip();
    await GrimorioRealtime.refreshServerInfo();

    // Check URL invite params (?invite=GRMLIVE:... or ?room=GRM-XXXX&server=...&transport=...)
    const params = new URLSearchParams(location.search);
    const urlInvite = params.get('invite');
    const urlRoom = params.get('room');
    if (urlInvite) {
      await connectFromInvite(urlInvite);
    } else if (urlRoom && GrimorioRealtime.isValidRoom(urlRoom)) {
      const char = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
      const tr = params.get('transport') || (params.get('server') ? 'ws' : 'auto');
      try {
        GrimorioRealtime.connect({
          room: urlRoom,
          server: params.get('server') || undefined,
          transport: tr,
          name: isMaster() ? 'Dungeon Master' : (char ? char.name : 'Giocatore'),
          characterId: char ? char.id : null
        });
      } catch { /* ignore invalid */ }
    } else {
      GrimorioRealtime.resume();
    }
  }

  window.GrimorioLive = {
    AMBIENCE_CUES,
    mount,
    renderSidebarChip,
    openConnectModal,
    quickHostRoom,
    connectFromInvite,
    openQrScannerModal,
    stopQrScanner,
    disconnectRoom,
    copyJoinLink,
    copyInviteCode,
    shareInvite,
    copyRoomCode,
    toggleDrawer,
    sendChatMessage,
    isSecretRolls,
    setSecretRolls,
    publishCombat,
    publishBattlemap,
    sendRollRequest,
    sendLootPush,
    sendAmbience,
    replyRest,
    requestFullSheet,
    pushMyVitals,
    requestRest,
    requestTokenMove,
    sendMapPing,
    openLevelUpWizard,
    openDmScreenModal,
    getDiceMacros,
    saveDiceMacro,
    deleteDiceMacro,
    openDiceMacrosModal,
    quickRollAction,
    quickCastSpell,
    rollDeathSave,
    getState: () => state
  };
})();
