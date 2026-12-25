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
    signals: [],          // Master active table signals: [{ id, kind, charName, playerCode, note, ts }]
    endTurnAlerts: [],    // Master end-turn alerts: [{ id, charName, characterId, ts }]
    liveMap: null,        // Player receives sanitized battlemap here
    lastTurnId: null,
    activePoll: null,     // { id, question, options: [{id, label}], votes: { [clientId]: { optionId, charName } }, closed, winnerLabel }
    activeShop: null,     // { id, name, keeper, subtitle, items: [...], sales: [] }
    activeTimer: null,    // { id, label, durationSec, endsAt, active }
    outgoingTrades: {},   // offerId -> { targetClientId, targetName, item, coinsMo, characterId }
    publicQuests: [],     // Synced quests (without DM secrets)
    handouts: []          // Received/sent illustrated handouts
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
      if (info && info.ok && (info.wsLocalUrl || info.wsUrl)) {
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
        if (lan && (lan.wsLocalUrl || lan.wsUrl)) {
          // Master's own WebView ALWAYS connects to 127.0.0.1 (never blocked by Wi-Fi isolation),
          // while QR & GRMLIVE invite use the real Wi-Fi LAN IP!
          server = lan.wsLocalUrl || lan.wsUrl;
          transport = 'ws';
          srvInfo = GrimorioRealtime.getServerInfo();
        }
      }
      if (!server && srvInfo && (srvInfo.wsLocalUrl || srvInfo.wsLanUrl)) {
        // Master's own PC browser connects to verified local endpoint (ws://localhost:8765/ws),
        // while QR & GRMLIVE invite automatically advertise srvInfo.wsLanUrl (192.168.x.x)!
        server = srvInfo.wsLocalUrl || srvInfo.wsLanUrl;
        transport = 'ws';
      } else if (!server) {
        // No live WebSocket server detected! Don't loop forever on a dead socket:
        // use instant local BroadcastChannel on http(s), or clearly inform the user on file://.
        if (location.protocol === 'file:') {
          if (window.Grimorio) {
            Grimorio.showToast(
              'Avvia prima il Tavolo su PC',
              'Fai doppio clic su "Avvia-Grimorio-Tavolo" nella cartella grimorio-server, poi premi "Apri il Tavolo".',
              'wifi_off',
              false
            );
          }
          openConnectModal();
          return null;
        }
        transport = 'local';
      }
    }

    const room = opts.room ? GrimorioRealtime.normalizeRoom(opts.room) : GrimorioRealtime.createRoomCode();
    const name = (opts.name || 'Dungeon Master').trim() || 'Dungeon Master';
    GrimorioRealtime.connect({ room, server, transport, name });
    if (window.Grimorio) {
      Grimorio.showToast(
        'Apertura Tavolo...',
        `Connessione stanza ${room} (${transport === 'local' ? 'stesso browser' : 'server LAN'})`,
        'podcasts',
        false
      );
    }
    return room;
  }

  async function connectFromInvite(rawInput, nameOverride = '') {
    if (!window.GrimorioRealtime) return false;
    try {
      let inviteStr = String(rawInput || '').trim();
      // Support combined Master Player Pass card: GRMPLR:PLR-XXXX|Nome|GRMLIVE:...
      if (/GRMPLR:/i.test(inviteStr) && window.GrimorioIdentity) {
        const card = GrimorioIdentity.parsePlayerCard(inviteStr);
        GrimorioIdentity.setPlayerIdentity(card.code, nameOverride || card.name || '');
        if (!card.liveInvite) {
          if (window.Grimorio) Grimorio.showToast('Tessera Attivata', `Codice personale ${card.code} impostato!`, 'badge', false);
          if (window.Grimorio && Grimorio.refreshSidebarSwitcher) Grimorio.refreshSidebarSwitcher();
          dispatchUpdate('characterChanged');
          return true;
        }
        inviteStr = card.liveInvite;
        if (!nameOverride && card.name) nameOverride = card.name;
      }
      const parsed = GrimorioRealtime.parseInviteInput(inviteStr);
      const activeChar = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
      const plrCode = !isMaster() && window.GrimorioIdentity ? GrimorioIdentity.getPlayerCode() : null;
      const plrName = !isMaster() && window.GrimorioIdentity ? GrimorioIdentity.getPlayerName() : '';
      const name = (nameOverride || (isMaster() ? 'Dungeon Master' : (activeChar ? activeChar.name : (plrName || 'Giocatore')))).trim();
      GrimorioRealtime.connect({
        room: parsed.room,
        server: parsed.server,
        transport: parsed.transport,
        name,
        characterId: activeChar ? activeChar.id : null,
        playerCode: plrCode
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
      ? `Pronto sul Wi-Fi di casa (${srvInfo.primaryLanIp})`
      : (hasAndroidServer ? 'Pronto sul Wi-Fi di questo dispositivo Android (nessun PC richiesto)' : (defServer ? 'Pronto per collegare i dispositivi' : 'Modalità prova sullo stesso dispositivo'));

    const html = `
      <div class="stack-md">
        ${err ? `
          <div class="sub-panel stack-xs" role="alert" style="border:1px solid var(--color-error);">
            <div class="c-error t-body-sm">${esc(err)}</div>
            ${isMaster() && location.protocol !== 'file:' ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.quickHostRoom({ transport: 'local' });GrimorioLive.openConnectModal();">Usa Modalità Stesso Browser (senza server)</button>` : ''}
          </div>
        ` : ''}
        ${(st === 'connecting' || st === 'reconnecting') && sess ? `
          <div class="sub-panel stack-sm">
            <div class="row-between">
              <div>
                <div class="t-label-sm c-muted">${st === 'reconnecting' ? `RICONNESSIONE (TENTATIVO ${GrimorioRealtime.getConnectAttempts()}/3)...` : 'CONNESSIONE IN CORSO...'}</div>
                <div class="t-title-md t-mono-md">${esc(sess.room)}</div>
                <div class="t-body-sm c-muted">${esc(sess.server || 'Stesso browser')}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.disconnectRoom()">Annulla</button>
            </div>
            ${isMaster() && location.protocol !== 'file:' ? `<button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.quickHostRoom({ room: '${esc(sess.room)}', transport: 'local' });">Passa subito a Stesso Browser (senza server)</button>` : ''}
          </div>
        ` : ''}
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
          ${location.protocol === 'file:' && !srvInfo ? `
            <div class="sub-panel stack-xs" style="border:1px solid var(--color-warning, #b45309);">
              <strong class="t-body-sm">Per collegare telefoni e tablet dal PC serve un passo veloce</strong>
              <p class="t-body-sm c-muted">Fai doppio clic su <code>Avvia-Grimorio-Tavolo</code> nella cartella del progetto e usa la finestra che si apre. Se invece giocate senza Wi-Fi, puoi usare subito <strong>Scambio Offline (QR)</strong>.</p>
            </div>
          ` : ''}
          <div class="sub-panel stack-sm">
            <div class="t-title-md">Apri il Tavolo in 1 clic</div>
            <p class="t-body-sm c-muted">${esc(lanHint)}. Creeremo subito un QR Code e un codice stanza da mostrare ai tuoi giocatori.</p>
            <button type="button" id="live-quick-host-btn" class="btn btn-primary btn-full" style="min-height:48px;">
              🎲 Apri il Tavolo (${esc(suggestedRoom)})
            </button>
          </div>
          <details class="sub-panel">
            <summary class="t-label-sm c-muted" style="cursor:pointer;">OPZIONI AVANZATE (PER ESPERTI)</summary>
            <form id="live-connect-form" class="stack-sm" style="margin-top:10px;">
              <div class="row-xs">
                <input id="live-room-inp" class="input-field t-mono-md" value="${esc(suggestedRoom)}" placeholder="GRM-ABCD" maxlength="12" required style="text-transform:uppercase;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('live-room-inp').value=GrimorioRealtime.createRoomCode()">Nuovo</button>
              </div>
              <input id="live-name-inp" class="input-field" value="${esc(defName)}" maxlength="40" placeholder="Nome Master" required>
              <select id="live-transport-sel" class="input-field">
                <option value="ws" ${(defServer || hasAndroidServer) ? 'selected' : ''}>Wi-Fi del tavolo (più dispositivi)</option>
                <option value="local" ${!(defServer || hasAndroidServer) ? 'selected' : ''}>Stesso dispositivo (modalità prova)</option>
              </select>
              <div id="live-server-wrap" ${!(defServer || hasAndroidServer) ? 'style="display:none;"' : ''}>
                <input id="live-server-inp" class="input-field t-mono-sm" value="${esc(defServer || 'ws://localhost:8765/ws')}" placeholder="Indirizzo tavolo Wi-Fi">
              </div>
              <button type="submit" class="btn btn-secondary btn-full">Avvia con impostazioni manuali</button>
            </form>
          </details>
        ` : `
          <form id="live-player-join-form" class="stack-sm">
            <p class="t-body-sm c-muted">Inquadra il QR sullo schermo del Master oppure incolla il codice stanza ricevuto.</p>
            <div>
              <label class="t-label-sm c-muted" for="live-invite-inp">CODICE STANZA DEL MASTER</label>
              <input id="live-invite-inp" class="input-field t-mono-sm" placeholder="Incolla il codice del Master (es. GRM-ABCD)" autocomplete="off" required>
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
            <summary class="t-label-sm c-muted" style="cursor:pointer;">OPZIONI AVANZATE (PER ESPERTI)</summary>
            <form id="live-connect-form" class="stack-sm" style="margin-top:10px;">
              <input id="live-room-inp" class="input-field t-mono-md" value="${esc(suggestedRoom)}" placeholder="GRM-ABCD" maxlength="12" required style="text-transform:uppercase;">
              <input id="live-name-inp" class="input-field" value="${esc(defName)}" maxlength="40" required>
              <select id="live-transport-sel" class="input-field">
                <option value="ws" ${defServer ? 'selected' : ''}>Wi-Fi del tavolo (più dispositivi)</option>
                <option value="local" ${!defServer ? 'selected' : ''}>Stesso dispositivo (modalità prova)</option>
              </select>
              <div id="live-server-wrap" ${!defServer ? 'style="display:none;"' : ''}>
                <input id="live-server-inp" class="input-field t-mono-sm" value="${esc(defServer || 'ws://localhost:8765/ws')}" placeholder="Indirizzo tavolo Wi-Fi">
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
      const openedRoom = await quickHostRoom({ room: suggestedRoom, name: defName });
      if (openedRoom) closeDialog();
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
      payload.handout = { title: handout.title || 'Foglio / Indizio', body: handout.body || '' };
      parts.push(`Indizio: ${payload.handout.title}`);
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
    if (payload.handout) items.push(`<li><strong>Foglio / Indizio:</strong> ${esc(payload.handout.title)}<div class="t-body-sm c-muted" style="margin-top:4px;white-space:pre-wrap;">${esc(payload.handout.body || '')}</div></li>`);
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

  // ---------------- Master Auto-Recognition & Personal Sheet Delivery ----------------
  async function pushAssignedSheetsToOnlinePlayer(playerCode, specificClientId = null) {
    if (!isMaster() || !playerCode || !window.GrimorioDB || !window.GrimorioRealtime || !GrimorioRealtime.isConnected()) return 0;
    const sheets = await GrimorioDB.getCharactersByOwnerCode(playerCode);
    if (!sheets.length) return 0;
    const peers = GrimorioRealtime.getPeers().filter(p =>
      p.role === 'player' &&
      p.playerCode === playerCode &&
      (!specificClientId || p.clientId === specificClientId)
    );
    if (!peers.length) return 0;
    // Strip any DM-side privateNotes before delivering sheet(s) to their rightful owner
    const cleanSheets = sheets.map(s => {
      const copy = JSON.parse(JSON.stringify(s));
      copy.privateNotes = '';
      return copy;
    });
    let sent = 0;
    peers.forEach(p => {
      // Strictly addressed to the individual clientId — NEVER 'all'!
      if (GrimorioRealtime.send('char:assign-sheets', { ownerCode: playerCode, sheets: cleanSheets }, p.clientId)) {
        sent++;
      }
    });
    return sent;
  }

  function requestInitiativeAll() {
    return sendRollRequest({
      title: 'Tira Iniziativa!',
      kind: 'init',
      key: 'init',
      dc: null,
      secretDc: true,
      mode: 'normal',
      to: 'all'
    });
  }

  function dismissSignal(id) {
    state.signals = state.signals.filter(s => s.id !== id);
    dispatchUpdate('signals');
  }

  function dismissEndTurn(id) {
    state.endTurnAlerts = state.endTurnAlerts.filter(a => a.id !== id);
    dispatchUpdate('endTurn');
  }

  async function advanceTurnFromLive(alertId = null) {
    if (!isMaster() || !window.GrimorioDB) return;
    if (alertId) dismissEndTurn(alertId);
    const [combat, chars] = await Promise.all([GrimorioDB.getCombatState(), GrimorioDB.getAllCharacters()]);
    if (!combat || !combat.combatants || !combat.combatants.length) return;
    combat.activeTurn = (combat.activeTurn || 0) + 1;
    if (combat.activeTurn >= combat.combatants.length) {
      combat.activeTurn = 0;
      combat.round = (combat.round || 1) + 1;
    }
    await GrimorioDB.saveCombatState(combat);
    await publishCombat(combat, chars);
    const cur = combat.combatants[combat.activeTurn];
    if (window.Grimorio && cur) Grimorio.showToast('Turno Avanzato', `Ora tocca a ${cur.name} (Round ${combat.round})`, 'skip_next', false);
    dispatchUpdate('combat', combat);
  }

  async function sendEndTurn() {
    if (isMaster() || !GrimorioRealtime.isConnected()) return false;
    const ch = window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    GrimorioRealtime.send('combat:end-turn', {
      characterId: ch ? ch.id : null,
      charName: ch ? ch.name : 'Giocatore'
    }, 'master');
    if (window.Grimorio) Grimorio.showToast('Fine Turno inviata', 'Il Dungeon Master è stato avvisato.', 'skip_next', false);
    pushToFeed({ kind: 'system', sender: ch ? ch.name : 'Giocatore', text: 'Ha concluso il proprio turno ⏭' });
    return true;
  }

  async function sendTableSignal(kind = 'reaction', note = '') {
    if (isMaster() || !GrimorioRealtime.isConnected()) {
      if (window.Grimorio) Grimorio.showToast('Tavolo offline', 'Connettiti prima a una stanza live.', 'wifi_off', false);
      return false;
    }
    const ch = window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    const label = kind === 'question' ? '❓ Domanda al DM' : '✋ Reazione!';
    GrimorioRealtime.send('table:signal', {
      kind,
      characterId: ch ? ch.id : null,
      charName: ch ? ch.name : (GrimorioIdentity ? GrimorioIdentity.getPlayerName() : 'Giocatore') || 'Giocatore',
      note
    }, 'master');
    if (window.Grimorio) Grimorio.showToast('Segnale inviato', `${label} inviato al Master`, kind === 'question' ? 'help' : 'front_hand', false);
    return true;
  }

  function requestMySheets() {
    if (isMaster() || !GrimorioRealtime.isConnected() || !window.GrimorioIdentity) return false;
    const code = GrimorioIdentity.getPlayerCode();
    if (!code) return false;
    return GrimorioRealtime.send('char:request-my-sheets', { playerCode: code }, 'master');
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
            if (window.Grimorio) {
              Grimorio.showToast(
                'Giocatore Connesso',
                `⚔️ ${p.name}${p.playerCode ? ` (${p.playerCode})` : ''} è entrato al tavolo!`,
                'person_add',
                false
              );
            }
            // Automatically recognize player by personal code and push ONLY their assigned sheet(s)!
            if (p.playerCode) {
              pushAssignedSheetsToOnlinePlayer(p.playerCode, p.clientId);
            }
          }
        });
      }
      renderSidebarChip();
      renderDrawerBody();
      dispatchUpdate('presence');
    });

    GrimorioRealtime.on('room:welcome', async () => {
      const s = GrimorioRealtime.getSession();
      if (window.Grimorio && s) {
        Grimorio.showToast(
          isMaster() ? 'Tavolo Aperto!' : 'Connesso al Tavolo!',
          `Stanza ${s.room} attiva (${s.transport === 'local' ? 'stesso browser' : 'Wi-Fi / Live'})`,
          'wifi',
          false
        );
      }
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
        requestMySheets();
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

      GrimorioRealtime.on('char:assign-sheets', async (p) => {
        if (!p || !Array.isArray(p.sheets) || !window.GrimorioDB || !window.GrimorioIdentity) return;
        const myCode = GrimorioIdentity.getPlayerCode();
        if (!myCode || p.ownerCode !== myCode) return;
        const saved = await GrimorioDB.upsertAssignedSheetsFromMaster(p.sheets, myCode);
        if (saved.length) {
          const primary = saved[0];
          GrimorioRealtime.updateIdentity({ name: primary.name, characterId: primary.id, playerCode: myCode });
          await pushMyVitals(primary);
          if (window.Grimorio) {
            Grimorio.showToast(
              'Schede Personali Caricate',
              `Riconosciuto ${myCode}: ${saved.map(s => s.name).join(', ')}`,
              'badge',
              false
            );
          }
          if (window.Grimorio && Grimorio.refreshSidebarSwitcher) Grimorio.refreshSidebarSwitcher();
          dispatchUpdate('characterChanged');
        }
      });
    }

    // ---- Master-only inbound handlers ----
    if (isMaster()) {
      GrimorioRealtime.on('char:request-my-sheets', async (p, msg) => {
        const code = (p && p.playerCode) || (msg.from && msg.from.playerCode);
        if (code && msg.from && msg.from.clientId) {
          await pushAssignedSheetsToOnlinePlayer(code, msg.from.clientId);
        }
      });

      GrimorioRealtime.on('char:vitals', async (v, msg) => {
        if (!v || !v.characterId) return;
        // Anti-spoofing: if character already has an assigned ownerCode in Master DB, require matching playerCode!
        if (window.GrimorioDB) {
          const existing = await GrimorioDB.getCharacter(v.characterId);
          if (existing && existing.ownerCode && msg.from && msg.from.playerCode && existing.ownerCode !== msg.from.playerCode) {
            return;
          }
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
        state.liveVitals[v.characterId] = Object.assign({}, v, {
          clientId: msg.from ? msg.from.clientId : null,
          playerCode: msg.from ? msg.from.playerCode : null,
          updatedAt: new Date().toISOString()
        });
        dispatchUpdate('vitals', v);
      });

      GrimorioRealtime.on('char:full', async (p, msg) => {
        if (!p || !p.character || !window.GrimorioDB) return;
        const incoming = GrimorioDB.normalizeCharacter(p.character);
        const existing = await GrimorioDB.getCharacter(incoming.id);
        if (existing && existing.ownerCode && msg.from && msg.from.playerCode && existing.ownerCode !== msg.from.playerCode) {
          return; // Anti-spoofing guard
        }
        if (existing && existing.ownerCode) {
          incoming.ownerCode = existing.ownerCode;
          incoming.ownerName = existing.ownerName || incoming.ownerName;
        } else if (msg.from && msg.from.playerCode && !incoming.ownerCode) {
          incoming.ownerCode = msg.from.playerCode;
        }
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

      GrimorioRealtime.on('roll:result', async (res) => {
        const req = state.rollRequests.find(r => r.id === res.requestId);
        let verdict = '';
        if (req) {
          if (req.dc) verdict = res.total >= req.dc ? '✅ Successo' : '❌ Fallimento';
          req.results.push(Object.assign({}, res, { verdict, ts: Date.now() }));
          // Live Initiative Auto-Sync into Master's Combat Tracker!
          if (req.kind === 'init' && window.GrimorioDB && res.characterId) {
            const [combat, chars] = await Promise.all([GrimorioDB.getCombatState(), GrimorioDB.getAllCharacters()]);
            const ch = chars.find(c => c.id === res.characterId);
            let entry = (combat.combatants || []).find(c => c.characterId === res.characterId);
            if (entry) {
              entry.init = res.total;
              entry.initiative = res.total;
            } else if (ch) {
              combat.combatants.push({
                id: GrimorioDB.uid('cb'),
                characterId: ch.id,
                name: ch.name,
                role: 'ally',
                init: res.total,
                initiative: res.total,
                hp: ch.vitals.hp,
                maxHp: ch.vitals.maxHp,
                ac: ch.vitals.ac,
                conditions: [...(ch.conditions || [])],
                hidden: false,
                hpVisibility: 'exact'
              });
            }
            combat.combatants.sort((a, b) => (b.init ?? b.initiative ?? 0) - (a.init ?? a.initiative ?? 0));
            await GrimorioDB.saveCombatState(combat);
            await publishCombat(combat, chars);
            dispatchUpdate('combat', combat);
          }
        }
        pushToFeed({ kind: 'roll', sender: res.charName || 'Giocatore', title: req ? req.title : 'Risultato tiro', text: `${res.text}${verdict ? ` — ${verdict}` : ''}` });
        if (window.Grimorio) Grimorio.showToast(`${res.charName}: ${res.total}`, `${req ? req.title : 'Tiro'} ${verdict}`, 'casino', false);
        dispatchUpdate('rollRequests');
      });

      GrimorioRealtime.on('combat:end-turn', (p, msg) => {
        const charName = (p && p.charName) || (msg.from && msg.from.name) || 'Giocatore';
        state.endTurnAlerts.unshift({ id: `et_${Date.now().toString(36)}`, charName, characterId: p ? p.characterId : null, ts: Date.now() });
        if (state.endTurnAlerts.length > 5) state.endTurnAlerts.pop();
        playCueTones([523, 659]);
        if (window.Grimorio) Grimorio.showToast('Fine Turno', `⏭ ${charName} ha concluso il proprio turno!`, 'skip_next', false);
        pushToFeed({ kind: 'system', sender: charName, text: 'Ha concluso il turno ⏭' });
        dispatchUpdate('endTurn');
      });

      GrimorioRealtime.on('table:signal', (p, msg) => {
        const kind = (p && p.kind) || 'reaction';
        const charName = (p && p.charName) || (msg.from && msg.from.name) || 'Giocatore';
        const label = kind === 'question' ? '❓ Domanda al DM' : '✋ Reazione!';
        state.signals.unshift({
          id: `sig_${Date.now().toString(36)}`,
          kind,
          label,
          charName,
          playerCode: msg.from ? msg.from.playerCode : null,
          note: (p && p.note) || '',
          ts: Date.now()
        });
        if (state.signals.length > 8) state.signals.pop();
        playCueTones(kind === 'question' ? [392, 494] : [587, 784]);
        if (window.Grimorio) Grimorio.showToast(label, `${charName}${p && p.note ? `: ${p.note}` : ''}`, kind === 'question' ? 'help' : 'front_hand', false);
        pushToFeed({ kind: 'system', sender: charName, title: label, text: (p && p.note) || 'Segnale al tavolo' });
        dispatchUpdate('signals');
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
        const k = GrimorioBattlemap.cellKey(mv.x, mv.y);
        if (bm.walls.includes(k)) return;
        if (bm.doors && bm.doors[k] && !bm.doors[k].open) return;
        tok.x = mv.x;
        tok.y = mv.y;
        await GrimorioBattlemap.saveState(bm);
        publishBattlemap(bm);
        dispatchUpdate('map', bm);
      });

      GrimorioRealtime.on('shop:buy', (p, msg) => {
        if (!p || !state.activeShop || p.shopId !== state.activeShop.id) return;
        const item = (state.activeShop.items || []).find(i => i.id === p.itemId);
        if (item && item.stock > 0) item.stock--;
        state.activeShop.sales = state.activeShop.sales || [];
        state.activeShop.sales.unshift({
          charName: p.charName || (msg.from && msg.from.name) || 'Giocatore',
          itemName: p.itemName || (item ? item.name : 'Oggetto'),
          priceGp: p.priceGp || 0,
          ts: Date.now()
        });
        playCueTones([587, 784]);
        if (window.Grimorio) Grimorio.showToast('Vendita in Bottega', `${p.charName} ha acquistato ${p.itemName} (${p.priceGp} MO)`, 'storefront', false);
        pushToFeed({ kind: 'loot', sender: p.charName || 'Giocatore', title: 'Acquisto Bottega', text: `${p.itemName} — ${p.priceGp} MO` });
        dispatchUpdate('shop', state.activeShop);
      });
    }

    // ---- Shared v6 Table Activities Inbound Handlers ----
    GrimorioRealtime.on('poll:open', (p) => {
      if (!p || !p.id) return;
      state.activePoll = {
        id: p.id,
        question: p.question || 'Votazione del Party',
        options: Array.isArray(p.options) ? p.options : [],
        votes: p.votes || {},
        closed: false,
        winnerLabel: ''
      };
      if (!isMaster()) {
        playCueTones([440, 554]);
        vibrateDevice(90);
        if (window.Grimorio) Grimorio.showToast('Sondaggio del Party', state.activePoll.question, 'poll', false);
      }
      pushToFeed({ kind: 'system', sender: 'Sondaggio', title: state.activePoll.question, text: state.activePoll.options.map(o => o.label).join(' / ') });
      dispatchUpdate('poll', state.activePoll);
    });

    GrimorioRealtime.on('poll:vote', (p, msg) => {
      if (!p || !state.activePoll || p.pollId !== state.activePoll.id || state.activePoll.closed) return;
      const voterId = (msg.from && msg.from.clientId) || p.clientId || `v_${Date.now()}`;
      state.activePoll.votes[voterId] = { optionId: p.optionId, charName: p.charName || (msg.from && msg.from.name) || 'Giocatore' };
      dispatchUpdate('poll', state.activePoll);
    });

    GrimorioRealtime.on('poll:close', (p) => {
      if (!state.activePoll || (p && p.pollId && p.pollId !== state.activePoll.id)) return;
      state.activePoll.closed = true;
      state.activePoll.winnerLabel = (p && p.winnerLabel) || '';
      if (window.Grimorio) Grimorio.showToast('Sondaggio Concluso', state.activePoll.winnerLabel ? `Scelta vincente: ${state.activePoll.winnerLabel}` : 'Votazione chiusa', 'poll', false);
      pushToFeed({ kind: 'system', sender: 'Esito Sondaggio', title: state.activePoll.question, text: state.activePoll.winnerLabel || 'Chiuso dal Master' });
      dispatchUpdate('poll', state.activePoll);
    });

    GrimorioRealtime.on('shop:open', (p) => {
      if (!p || !p.id) return;
      state.activeShop = Object.assign({ sales: [] }, p);
      if (!isMaster()) {
        playCueTones([523, 659]);
        if (window.Grimorio) Grimorio.showToast('Bottega Aperta!', `${p.name || 'Mercante'} ti accoglie al bancone!`, 'storefront', false);
      }
      pushToFeed({ kind: 'loot', sender: p.keeper || 'Mercante', title: p.name || 'Bottega Aperta', text: `${(p.items || []).length} articoli disponibili` });
      dispatchUpdate('shop', state.activeShop);
    });

    GrimorioRealtime.on('shop:close', () => {
      if (state.activeShop && !isMaster() && window.Grimorio) {
        Grimorio.showToast('Bottega Chiusa', `${state.activeShop.name || 'Il mercante'} ha chiuso i battenti.`, 'storefront', false);
      }
      state.activeShop = null;
      dispatchUpdate('shop', null);
    });

    GrimorioRealtime.on('timer:sync', (p) => {
      if (!p || p.active === false) {
        state.activeTimer = null;
        stopTimerTick();
        renderTimerBar();
        dispatchUpdate('timer', null);
        return;
      }
      state.activeTimer = {
        id: p.id || `tm_${Date.now().toString(36)}`,
        label: p.label || 'Clessidra Scena',
        durationSec: Math.max(5, parseInt(p.durationSec, 10) || 60),
        endsAt: parseInt(p.endsAt, 10) || (Date.now() + 60000),
        active: true,
        expiredNotified: false
      };
      startTimerTick();
      if (!isMaster()) {
        playCueTones([440, 523]);
        if (window.Grimorio) Grimorio.showToast('Clessidra Avviata', `${state.activeTimer.label} (${state.activeTimer.durationSec}s)`, 'hourglass_top', false);
      }
      dispatchUpdate('timer', state.activeTimer);
    });

    if (!isMaster()) {
      GrimorioRealtime.on('char:apply-effect', async (p) => {
        if (!p || !window.GrimorioDB || !window.Grimorio) return;
        const ch = (p.characterId ? await GrimorioDB.getCharacter(p.characterId) : null) || await GrimorioDB.getActiveCharacter();
        if (!ch) return;
        let concDc = null;
        let toastTitle = 'Dal Master';
        let toastMsg = p.note || 'Aggiornamento applicato alla scheda';

        if (p.action === 'inspiration') {
          ch.vitals.inspiration = !!p.value;
          toastTitle = ch.vitals.inspiration ? '✨ Ispirazione Eroica!' : 'Ispirazione Rimossa';
          toastMsg = p.note || (ch.vitals.inspiration ? 'Il Master ti ha concesso Ispirazione!' : 'Ispirazione rimossa dal Master.');
          playCueTones([523, 659, 784]);
        } else if (p.action === 'damage' && p.amount > 0) {
          const res = Grimorio.applyHpChange(ch, { kind: 'damage', amount: p.amount });
          concDc = res.concentrationDC;
          toastTitle = `Danno subito (-${res.totalDamage} PF)`;
          toastMsg = `${p.note ? p.note + ' • ' : ''}PF: ${ch.vitals.hp}/${ch.vitals.maxHp}`;
          vibrateDevice(160);
        } else if (p.action === 'heal' && p.amount > 0) {
          const res = Grimorio.applyHpChange(ch, { kind: 'heal', amount: p.amount });
          toastTitle = `Cura ricevuta (+${res.effectiveDelta} PF)`;
          toastMsg = `${p.note ? p.note + ' • ' : ''}PF: ${ch.vitals.hp}/${ch.vitals.maxHp}`;
        } else if (p.action === 'temp' && p.amount > 0) {
          Grimorio.applyHpChange(ch, { kind: 'temp', amount: p.amount });
          toastTitle = `PF Temporanei (+${p.amount})`;
          toastMsg = p.note || `PF Temp impostati a ${ch.vitals.tempHp}`;
        } else if (p.action === 'condition_add' && p.condition) {
          ch.conditions = Array.isArray(ch.conditions) ? ch.conditions : [];
          if (!ch.conditions.includes(p.condition)) ch.conditions.push(p.condition);
          toastTitle = `Condizione: ${p.condition}`;
          toastMsg = p.note || 'Applicata dal Dungeon Master';
          playCueTones([330, 260]);
        } else if (p.action === 'condition_remove' && p.condition) {
          ch.conditions = (ch.conditions || []).filter(c => c !== p.condition);
          toastTitle = `Condizione Rimossa: ${p.condition}`;
          toastMsg = p.note || 'Rimossa dal Dungeon Master';
        }

        const saved = await GrimorioDB.saveCharacter(ch);
        await pushMyVitals(saved);
        Grimorio.showToast(toastTitle, toastMsg, 'auto_awesome', false);
        pushToFeed({ kind: 'system', sender: 'Dungeon Master', title: toastTitle, text: `${saved.name}: ${toastMsg}` });
        dispatchUpdate('characterChanged');
        if (concDc) {
          Grimorio.openConcentrationPrompt(saved, concDc, async (afterConc) => {
            await pushMyVitals(afterConc);
            dispatchUpdate('characterChanged');
          });
        }
      });

      GrimorioRealtime.on('quest:sync', async (p) => {
        if (!p || !Array.isArray(p.quests) || !window.GrimorioDB) return;
        const saved = await GrimorioDB.savePublicQuests(p.quests);
        state.publicQuests = saved;
        if (window.Grimorio) Grimorio.showToast('Bacheca Missioni', `${saved.length} missioni sincronizzate dal Master`, 'assignment', false);
        dispatchUpdate('quests', saved);
      });

      GrimorioRealtime.on('handout:push', (p) => {
        if (!p || !p.title) return;
        const entry = {
          id: p.id || `ho_${Date.now().toString(36)}`,
          title: p.title,
          body: p.body || '',
          imageDataUrl: p.imageDataUrl || '',
          ts: Date.now()
        };
        state.handouts.unshift(entry);
        if (state.handouts.length > 15) state.handouts.pop();
        playCueTones([392, 523]);
        openHandoutViewerModal(entry);
        pushToFeed({ kind: 'loot', sender: 'Indizio', title: entry.title, text: entry.body.slice(0, 90) || 'Pergamena illustrata' });
        dispatchUpdate('handouts', state.handouts);
      });

      GrimorioRealtime.on('trade:offer', (p, msg) => {
        if (!p || !p.offerId) return;
        openIncomingTradeModal(p, msg.from);
      });

      GrimorioRealtime.on('trade:reply', async (p, msg) => {
        if (!p || !p.offerId) return;
        const pending = state.outgoingTrades[p.offerId];
        delete state.outgoingTrades[p.offerId];
        const peerName = (p.toName) || (msg.from && msg.from.name) || 'Compagno';
        if (!pending) return;
        if (!p.accepted) {
          if (window.Grimorio) Grimorio.showToast('Scambio Rifiutato', `${peerName} ha rifiutato la proposta.`, 'swap_calls', false);
          return;
        }
        // Finalize deduction on sender's character atomically
        const ch = (pending.characterId ? await GrimorioDB.getCharacter(pending.characterId) : null) || await GrimorioDB.getActiveCharacter();
        if (ch) {
          if (pending.coinsMo > 0) {
            ch.coins = ch.coins || { mo: 0, ma: 0, mr: 0 };
            ch.coins.mo = Math.max(0, (parseInt(ch.coins.mo, 10) || 0) - pending.coinsMo);
          }
          if (pending.item && pending.item.id) {
            const idx = (ch.inventory || []).findIndex(i => i.id === pending.item.id);
            if (idx >= 0) {
              const q = parseInt(ch.inventory[idx].qty, 10) || 1;
              if (q > 1) ch.inventory[idx].qty = q - 1;
              else ch.inventory.splice(idx, 1);
            }
          }
          const saved = await GrimorioDB.saveCharacter(ch);
          await pushMyVitals(saved);
          dispatchUpdate('characterChanged');
        }
        playCueTones([523, 659]);
        if (window.Grimorio) Grimorio.showToast('Scambio Completato!', `Consegnato a ${peerName}`, 'swap_calls', false);
        pushToFeed({ kind: 'loot', sender: 'Scambio', text: `Scambio completato con ${peerName}` });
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
          <thead><tr><th>Situazione / Servizio</th><th>Regola / Costo D&amp;D 5e</th></tr></thead>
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
        <p class="t-body-sm c-muted">Salva i dadi che tiri più spesso con <strong>${esc(character.name)}</strong> (es. <em>Attacco Furtivo 3d6</em>, <em>Punizione Divina 2d8</em>) per lanciarli con un clic.</p>
        <form id="macro-add-form" class="stack-xs">
          <div class="row-xs">
            <input id="macro-name-inp" class="input-field" placeholder="Nome tiro (es. Attacco Furtivo)" required style="flex:1;">
            <input id="macro-expr-inp" class="input-field t-mono-sm" placeholder="es. 3d6" required style="width:120px;">
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Salva Tiro Rapido</button>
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
          `).join('') : '<div class="t-body-sm c-muted">Nessun tiro rapido salvato.</div>'}
        </div>
      </div>
    `;
    openDialog('Tiri Rapidi Personalizzati', html);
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
    const atkRaw = String(act.attackBonus || act.hitBonus || '').trim();
    const isSaveDc = /^cd\b/i.test(atkRaw);
    if (isSaveDc) {
      if (act.damageFormula) {
        return Grimorio.rollDiceExpression(`${act.name} (${atkRaw})`, act.damageFormula);
      }
      Grimorio.showToast(act.name, `${atkRaw}${act.description ? ` — ${act.description}` : ''}`, 'auto_awesome', false);
      return { ok: true, dc: atkRaw };
    }
    const hitMatch = atkRaw.match(/([+-]?\d+)/);
    if (hitMatch) {
      const bonus = parseInt(hitMatch[1], 10) || 0;
      const hitRes = Grimorio.rollD20(`${act.name} (Colpire)`, bonus);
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

  // ---------------- v6 Live Table Activities (Polls, Merchant Shop, Timer, Master Effects, P2P Trade, Quests, Illustrated Handouts) ----------------
  let timerInterval = null;

  function stopTimerTick() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }

  function renderTimerBar() {
    let bar = document.getElementById('grimorio-live-timer-bar');
    if (!state.activeTimer || !state.activeTimer.active) {
      if (bar) bar.hidden = true;
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'grimorio-live-timer-bar';
      bar.className = 'live-timer-bar';
      document.body.appendChild(bar);
    }
    const remMs = Math.max(0, state.activeTimer.endsAt - Date.now());
    const remSec = Math.ceil(remMs / 1000);
    const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
    const ss = String(remSec % 60).padStart(2, '0');
    const pct = Math.max(0, Math.min(100, (remMs / (state.activeTimer.durationSec * 1000)) * 100));
    const urgent = remSec <= 10;
    bar.hidden = false;
    bar.classList.toggle('urgent', urgent);
    bar.innerHTML = `
      <div class="row-between" style="gap:10px;">
        <div class="row-xs" style="min-width:0;">
          <span class="material-symbols-outlined icon-fill ${urgent ? 'c-error' : 'c-accent'}" style="font-size:18px">hourglass_top</span>
          <span class="t-body-sm c-surface" style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(state.activeTimer.label)}</span>
        </div>
        <div class="row-xs">
          <span class="t-mono-md ${urgent ? 'c-error' : 'c-primary'}" style="font-weight:700;">${mm}:${ss}</span>
          ${isMaster() ? `<button type="button" class="btn btn-secondary btn-xs" onclick="GrimorioLive.stopSharedTimer()" title="Ferma clessidra">✕</button>` : ''}
        </div>
      </div>
      <div class="live-timer-track"><div class="live-timer-fill" style="width:${pct.toFixed(1)}%;"></div></div>
    `;
    if (remMs <= 0 && !state.activeTimer.expiredNotified) {
      state.activeTimer.expiredNotified = true;
      playCueTones([587, 440, 330]);
      vibrateDevice(220);
      if (window.Grimorio) Grimorio.showToast('Tempo Scaduto!', state.activeTimer.label, 'hourglass_top', false);
    }
  }

  function startTimerTick() {
    stopTimerTick();
    renderTimerBar();
    timerInterval = setInterval(renderTimerBar, 250);
  }

  function startSharedTimer(seconds = 60, label = 'Clessidra Scena') {
    if (!isMaster()) return false;
    const dur = Math.max(5, Math.min(3600, parseInt(seconds, 10) || 60));
    const payload = {
      id: `tm_${Date.now().toString(36)}`,
      label: String(label || 'Clessidra Scena').trim(),
      durationSec: dur,
      endsAt: Date.now() + dur * 1000,
      active: true
    };
    state.activeTimer = Object.assign({ expiredNotified: false }, payload);
    startTimerTick();
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('timer:sync', payload, 'all');
    }
    pushToFeed({ kind: 'system', sender: 'Clessidra', title: payload.label, text: `Avviati ${dur} secondi` });
    dispatchUpdate('timer', state.activeTimer);
    return true;
  }

  function stopSharedTimer() {
    state.activeTimer = null;
    stopTimerTick();
    renderTimerBar();
    if (isMaster() && GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('timer:sync', { active: false }, 'all');
    }
    dispatchUpdate('timer', null);
  }

  function openTimerModal() {
    openDialog('Clessidra / Timer Condiviso', `
      <form id="live-timer-form" class="stack-md">
        <div class="stack-xs">
          <label for="lt-label" class="t-label-sm c-muted">ETICHETTA SCENA</label>
          <input id="lt-label" class="input-field" value="Decisione del Party" placeholder="Es. Crollo della caverna, Negoziazione...">
        </div>
        <div class="row-wrap" style="gap:6px;">
          <button type="button" class="chip-filter" data-sec="30">30 sec</button>
          <button type="button" class="chip-filter" data-sec="60">1 min</button>
          <button type="button" class="chip-filter" data-sec="120">2 min</button>
          <button type="button" class="chip-filter" data-sec="300">5 min</button>
        </div>
        <div class="stack-xs">
          <label for="lt-sec" class="t-label-sm c-muted">DURATA (SECONDI)</label>
          <input id="lt-sec" type="number" min="5" max="3600" value="60" class="input-field t-mono-md">
        </div>
        <div class="row-between" style="gap:8px;">
          ${state.activeTimer ? `<button type="button" id="lt-stop-btn" class="btn btn-danger btn-sm">Ferma Attuale</button>` : '<span></span>'}
          <button type="submit" class="btn btn-primary">Avvia Clessidra Live</button>
        </div>
      </form>
    `);
    document.querySelectorAll('[data-sec]').forEach(b => {
      b.addEventListener('click', () => { document.getElementById('lt-sec').value = b.dataset.sec; });
    });
    document.getElementById('lt-stop-btn')?.addEventListener('click', () => { stopSharedTimer(); closeDialog(); });
    document.getElementById('live-timer-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      startSharedTimer(document.getElementById('lt-sec').value, document.getElementById('lt-label').value);
      closeDialog();
    });
  }

  // ---- Live Polls ----
  function startPoll(question, optionLabels) {
    if (!isMaster()) return null;
    const opts = (optionLabels || []).map(l => String(l || '').trim()).filter(Boolean).slice(0, 4);
    if (!question || opts.length < 2) return null;
    const poll = {
      id: `pl_${Date.now().toString(36)}`,
      question: String(question).trim(),
      options: opts.map((label, idx) => ({ id: `opt_${idx + 1}`, label })),
      votes: {},
      closed: false,
      winnerLabel: ''
    };
    state.activePoll = poll;
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('poll:open', { id: poll.id, question: poll.question, options: poll.options }, 'all');
    }
    pushToFeed({ kind: 'system', sender: 'Sondaggio', title: poll.question, text: opts.join(' / ') });
    dispatchUpdate('poll', poll);
    return poll;
  }

  async function votePoll(optionId) {
    if (!state.activePoll || state.activePoll.closed) return false;
    const ch = window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    const myId = (window.GrimorioRealtime && GrimorioRealtime.getClientId && GrimorioRealtime.getClientId()) || 'me';
    const charName = ch ? ch.name : 'Giocatore';
    state.activePoll.votes[myId] = { optionId, charName };
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('poll:vote', { pollId: state.activePoll.id, optionId, charName, clientId: myId }, 'all');
    }
    if (window.Grimorio) Grimorio.showToast('Voto Registrato', `Hai votato per il sondaggio del party`, 'poll', false);
    dispatchUpdate('poll', state.activePoll);
    return true;
  }

  function closePoll() {
    if (!isMaster() || !state.activePoll) return;
    const counts = {};
    Object.values(state.activePoll.votes || {}).forEach(v => { counts[v.optionId] = (counts[v.optionId] || 0) + 1; });
    let bestOpt = state.activePoll.options[0];
    let bestCnt = -1;
    state.activePoll.options.forEach(o => {
      const c = counts[o.id] || 0;
      if (c > bestCnt) { bestCnt = c; bestOpt = o; }
    });
    state.activePoll.closed = true;
    state.activePoll.winnerLabel = bestOpt ? `${bestOpt.label} (${bestCnt} voti)` : 'Nessun voto';
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('poll:close', { pollId: state.activePoll.id, winnerLabel: state.activePoll.winnerLabel }, 'all');
    }
    pushToFeed({ kind: 'system', sender: 'Esito Sondaggio', title: state.activePoll.question, text: state.activePoll.winnerLabel });
    dispatchUpdate('poll', state.activePoll);
  }

  function clearPoll() {
    state.activePoll = null;
    dispatchUpdate('poll', null);
  }

  function openPollCreatorModal() {
    openDialog('Sondaggio Live del Party', `
      <form id="live-poll-form" class="stack-md">
        <div class="row-wrap" style="gap:6px;">
          <span class="t-label-sm c-muted">PRESET:</span>
          <button type="button" class="chip-filter" data-poll-preset="rest">Accamparsi o Avanzare?</button>
          <button type="button" class="chip-filter" data-poll-preset="door">Porta a Sinistra o Destra?</button>
          <button type="button" class="chip-filter" data-poll-preset="npc">Fidarsi del PNG?</button>
        </div>
        <div class="stack-xs">
          <label for="lp-q" class="t-label-sm c-muted">DOMANDA / BIVIO *</label>
          <input id="lp-q" class="input-field" required placeholder="Es. Quale strada sceglie il party?">
        </div>
        <div class="form-grid-2">
          <input id="lp-o1" class="input-field" required placeholder="Opzione 1 *">
          <input id="lp-o2" class="input-field" required placeholder="Opzione 2 *">
          <input id="lp-o3" class="input-field" placeholder="Opzione 3 (opz.)">
          <input id="lp-o4" class="input-field" placeholder="Opzione 4 (opz.)">
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioLive.closeDialog()">Annulla</button>
          <button type="submit" class="btn btn-primary">Avvia Sondaggio Live</button>
        </div>
      </form>
    `);
    const presets = {
      rest: ['Come procede il gruppo ora?', 'Riposo Breve qui', 'Avanziamo con cautela', 'Torniamo al villaggio', ''],
      door: ['Quale corridoio esplorate?', 'Porta Nord (rune blu)', 'Tunnel Est (rumori)', 'Esaminare trappole prima', ''],
      npc: ['Come rispondete alla proposta del PNG?', 'Accettiamo l\'accordo', 'Rifiutiamo e indaghiamo', 'Chiediamo una ricompensa maggiore', '']
    };
    document.querySelectorAll('[data-poll-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.pollPreset];
        if (!p) return;
        document.getElementById('lp-q').value = p[0];
        document.getElementById('lp-o1').value = p[1];
        document.getElementById('lp-o2').value = p[2];
        document.getElementById('lp-o3').value = p[3];
        document.getElementById('lp-o4').value = p[4];
      });
    });
    document.getElementById('live-poll-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      startPoll(document.getElementById('lp-q').value, [
        document.getElementById('lp-o1').value,
        document.getElementById('lp-o2').value,
        document.getElementById('lp-o3').value,
        document.getElementById('lp-o4').value
      ]);
      closeDialog();
    });
  }

  function renderActivePollCard() {
    const p = state.activePoll;
    if (!p) return '';
    const allVotes = Object.values(p.votes || {});
    const total = allVotes.length;
    const myId = (window.GrimorioRealtime && GrimorioRealtime.getClientId && GrimorioRealtime.getClientId()) || 'me';
    const myVote = p.votes && p.votes[myId] ? p.votes[myId].optionId : null;
    return `
      <section class="card card-elevated stack-sm" data-live-poll-card>
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined icon-fill c-primary">poll</span>
            <div>
              <div class="t-label-sm c-primary">${p.closed ? 'SONDAGGIO CONCLUSO' : 'SONDAGGIO LIVE DEL PARTY'}</div>
              <h3 class="t-title-lg c-surface">${esc(p.question)}</h3>
            </div>
          </div>
          <div class="row-xs">
            <span class="tag t-mono-sm">${total} voti</span>
            ${isMaster() && !p.closed ? `<button type="button" class="btn btn-primary btn-xs" onclick="GrimorioLive.closePoll()">Chiudi Voto</button>` : ''}
            ${isMaster() && p.closed ? `<button type="button" class="btn btn-secondary btn-xs" onclick="GrimorioLive.clearPoll()">Rimuovi</button>` : ''}
          </div>
        </div>
        <div class="stack-xs">
          ${p.options.map(o => {
            const voters = allVotes.filter(v => v.optionId === o.id);
            const pct = total ? Math.round((voters.length / total) * 100) : 0;
            const chosen = myVote === o.id;
            return `
              <div class="poll-option-box${chosen ? ' chosen' : ''}">
                <div class="row-between" style="gap:8px;">
                  <strong class="t-body-md c-surface">${esc(o.label)}</strong>
                  <div class="row-xs">
                    <span class="t-mono-sm c-primary">${voters.length} (${pct}%)</span>
                    ${!isMaster() && !p.closed ? `<button type="button" class="btn ${chosen ? 'btn-primary' : 'btn-secondary'} btn-xs" onclick="GrimorioLive.votePoll('${esc(o.id)}')">${chosen ? 'Votato ✓' : 'Vota'}</button>` : ''}
                  </div>
                </div>
                <div class="poll-bar-track"><div class="poll-bar-fill" style="width:${pct}%;"></div></div>
                ${voters.length ? `<div class="t-body-sm c-muted">${esc(voters.map(v => v.charName).join(', '))}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
        ${p.closed && p.winnerLabel ? `<div class="sub-panel t-body-sm c-success"><strong>Esito:</strong> ${esc(p.winnerLabel)}</div>` : ''}
      </section>
    `;
  }

  // ---- Live Merchant Shop ----
  function openShop(shopPayload) {
    if (!isMaster() || !shopPayload) return null;
    const shop = Object.assign({ id: `sh_${Date.now().toString(36)}`, sales: [] }, shopPayload);
    state.activeShop = shop;
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('shop:open', shop, 'all');
    }
    pushToFeed({ kind: 'loot', sender: shop.keeper || 'Mercante', title: shop.name || 'Bottega Aperta', text: `${(shop.items || []).length} articoli in vendita` });
    dispatchUpdate('shop', shop);
    return shop;
  }

  function closeShop() {
    state.activeShop = null;
    if (isMaster() && GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('shop:close', {}, 'all');
    }
    dispatchUpdate('shop', null);
  }

  async function buyShopItem(itemId) {
    if (!state.activeShop || !window.GrimorioDB) return { ok: false };
    const item = (state.activeShop.items || []).find(i => i.id === itemId);
    if (!item || item.stock <= 0) {
      if (window.Grimorio) Grimorio.showToast('Esaurito', 'Questo articolo non è più disponibile.', 'storefront', false);
      return { ok: false, reason: 'out-of-stock' };
    }
    const ch = await GrimorioDB.getActiveCharacter();
    if (!ch) return { ok: false, reason: 'no-char' };
    ch.coins = ch.coins || { mo: 0, ma: 0, mr: 0 };
    const totalCopper = (parseInt(ch.coins.mo, 10) || 0) * 100 + (parseInt(ch.coins.ma, 10) || 0) * 10 + (parseInt(ch.coins.mr, 10) || 0);
    const costCopper = Math.round((parseFloat(item.priceGp) || 0) * 100);
    if (totalCopper < costCopper) {
      if (window.Grimorio) Grimorio.showToast('Monete Insufficienti', `Servono ${item.priceGp} MO (hai ${(totalCopper / 100).toFixed(1)} MO).`, 'warning', false);
      return { ok: false, reason: 'funds' };
    }
    const remCopper = totalCopper - costCopper;
    ch.coins.mo = Math.floor(remCopper / 100);
    ch.coins.ma = Math.floor((remCopper % 100) / 10);
    ch.coins.mr = remCopper % 10;

    const newItem = window.GrimorioCompendium
      ? GrimorioCompendium.toCharacterItem(item, 1)
      : { id: GrimorioDB.uid('it'), name: item.name, category: item.category || 'zaino', qty: 1, unitWeight: item.unitWeight || 0.5, value: `${item.priceGp} MO`, rarity: item.rarity || 'Comune', props: item.props || '', formula: item.formula || '', description: item.description || '', notes: `Acquistato da ${state.activeShop.name}` };
    newItem.notes = `Acquistato da ${state.activeShop.name}`;

    ch.inventory = ch.inventory || [];
    const stackable = (newItem.category === 'consumabile' || newItem.category === 'zaino')
      ? ch.inventory.find(x => x.name.toLowerCase() === newItem.name.toLowerCase())
      : null;
    if (stackable) stackable.qty = (parseInt(stackable.qty, 10) || 1) + 1;
    else ch.inventory.unshift(newItem);

    item.stock = Math.max(0, (item.stock || 1) - 1);
    const saved = await GrimorioDB.saveCharacter(ch);
    await pushMyVitals(saved);
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('shop:buy', {
        shopId: state.activeShop.id,
        itemId: item.id,
        itemName: item.name,
        priceGp: item.priceGp,
        charName: saved.name,
        characterId: saved.id
      }, 'master');
    }
    playCueTones([587, 784]);
    if (window.Grimorio) Grimorio.showToast('Acquisto Completato', `${item.name} aggiunto allo Zaino (-${item.priceGp} MO)`, 'storefront', false);
    dispatchUpdate('characterChanged');
    dispatchUpdate('shop', state.activeShop);
    return { ok: true, character: saved };
  }

  function openShopCreatorModal() {
    const presets = (window.GrimorioCompendium && GrimorioCompendium.SHOP_PRESETS) || [];
    openDialog('Apri Bottega / Mercante Live', `
      <form id="live-shop-form" class="stack-md">
        <div class="form-grid-2">
          <div class="stack-xs">
            <label for="ls-preset" class="t-label-sm c-muted">TIPO DI BOTTEGA</label>
            <select id="ls-preset" class="input-field">
              ${presets.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="stack-xs">
            <label for="ls-mult" class="t-label-sm c-muted">PREZZI DEL MERCANTE</label>
            <select id="ls-mult" class="input-field">
              <option value="0.8">Sconto Amici (−20%)</option>
              <option value="1" selected>Prezzi Standard D&amp;D</option>
              <option value="1.25">Città Costosa (+25%)</option>
              <option value="1.5">Mercato Nero / Scarso (+50%)</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs">
            <label for="ls-custom-name" class="t-label-sm c-muted">ARTICOLO EXTRA CUSTOM (OPZ.)</label>
            <input id="ls-custom-name" class="input-field" placeholder="Es. Mappa Antica delle Cripte">
          </div>
          <div class="stack-xs">
            <label for="ls-custom-price" class="t-label-sm c-muted">PREZZO ARTICOLO EXTRA (MO)</label>
            <input id="ls-custom-price" type="number" min="1" value="25" class="input-field t-mono-md">
          </div>
        </div>
        <div class="row-between" style="gap:8px;">
          ${state.activeShop ? `<button type="button" id="ls-close-btn" class="btn btn-danger btn-sm">Chiudi Bottega Attuale</button>` : '<span></span>'}
          <button type="submit" class="btn btn-primary">Apri Bottega ai Giocatori</button>
        </div>
      </form>
    `);
    document.getElementById('ls-close-btn')?.addEventListener('click', () => { closeShop(); closeDialog(); });
    document.getElementById('live-shop-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const presetId = document.getElementById('ls-preset').value;
      const mult = parseFloat(document.getElementById('ls-mult').value) || 1;
      const preset = presets.find(p => p.id === presetId) || { name: 'Emporio', keeper: 'Mercante', subtitle: '' };
      const items = window.GrimorioCompendium ? GrimorioCompendium.getShopItems(presetId, mult) : [];
      const customName = document.getElementById('ls-custom-name').value.trim();
      const customPrice = Math.max(1, parseInt(document.getElementById('ls-custom-price').value, 10) || 25);
      if (customName) {
        items.unshift({
          id: `it_custom_${Date.now().toString(36)}`,
          name: customName,
          category: 'zaino',
          rarity: 'Speciale',
          unitWeight: 0.5,
          props: 'Oggetto di campagna',
          formula: '',
          description: 'Articolo speciale messo in vendita dal Dungeon Master.',
          priceGp: customPrice,
          stock: 1
        });
      }
      openShop({ name: preset.name, keeper: preset.keeper, subtitle: preset.subtitle, items });
      closeDialog();
    });
  }

  function renderActiveShopCard(activeChar = null) {
    const sh = state.activeShop;
    if (!sh) return '';
    const myMo = activeChar && activeChar.coins ? (parseInt(activeChar.coins.mo, 10) || 0) : 0;
    return `
      <section class="card card-elevated stack-sm" data-live-shop-card>
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <div class="row-sm">
            <span class="material-symbols-outlined icon-fill c-accent">storefront</span>
            <div>
              <div class="t-label-sm c-primary">BOTTEGA LIVE · ${esc(sh.keeper || 'Mercante')}</div>
              <h3 class="t-title-lg c-surface">${esc(sh.name)}</h3>
            </div>
          </div>
          <div class="row-xs">
            ${!isMaster() && activeChar ? `<span class="tag tag-primary-soft t-mono-sm">Il tuo oro: ${myMo} MO</span>` : ''}
            ${isMaster() ? `<button type="button" class="btn btn-danger btn-xs" onclick="GrimorioLive.closeShop()">Chiudi Bottega</button>` : ''}
          </div>
        </div>
        <div class="shop-grid">
          ${(sh.items || []).map(it => `
            <div class="sub-panel stack-xs">
              <div class="row-between" style="gap:6px;">
                <strong class="t-body-md c-surface">${esc(it.name)}</strong>
                <span class="tag tag-primary-soft t-mono-sm">${it.priceGp} MO</span>
              </div>
              <div class="t-body-sm c-muted">${esc([it.props, it.formula, `Disp: ${it.stock}`].filter(Boolean).join(' • '))}</div>
              ${!isMaster() ? `
                <button type="button" class="btn btn-primary btn-xs" ${it.stock <= 0 ? 'disabled' : ''} onclick="GrimorioLive.buyShopItem('${esc(it.id)}')">
                  <span class="material-symbols-outlined" style="font-size:15px">shopping_cart</span>
                  <span>${it.stock <= 0 ? 'Esaurito' : `Acquista (${it.priceGp} MO)`}</span>
                </button>
              ` : ''}
            </div>
          `).join('')}
        </div>
        ${isMaster() && (sh.sales || []).length ? `
          <div class="sub-panel stack-xs">
            <div class="t-label-sm c-muted">VENDITE REGISTRATE (${sh.sales.length})</div>
            ${sh.sales.slice(0, 6).map(s => `<div class="t-body-sm c-surface">• <strong>${esc(s.charName)}</strong> ha acquistato <strong>${esc(s.itemName)}</strong> (${s.priceGp} MO)</div>`).join('')}
          </div>
        ` : ''}
      </section>
    `;
  }

  // ---- Master Direct Effect / Inspiration on Live PC ----
  function sendMasterEffect({ clientId, characterId, charName, action, amount = 0, value = true, condition = '', note = '' }) {
    if (!isMaster() || !GrimorioRealtime || !GrimorioRealtime.isConnected()) return false;
    const resolvedClient = clientId || (characterId && state.liveVitals[characterId] && state.liveVitals[characterId].clientId) || null;
    const target = resolvedClient || (characterId ? `char:${characterId}` : 'all');
    GrimorioRealtime.send('char:apply-effect', { characterId, action, amount: parseInt(amount, 10) || 0, value, condition, note }, target);
    const labelMap = {
      inspiration: value ? '✨ Ispirazione Eroica concessa' : 'Ispirazione rimossa',
      damage: `-${amount} PF inflitti`,
      heal: `+${amount} PF curati`,
      temp: `+${amount} PF Temporanei`,
      condition_add: `Condizione +${condition}`,
      condition_remove: `Condizione -${condition}`
    };
    const msg = labelMap[action] || 'Effetto inviato';
    if (window.Grimorio) Grimorio.showToast(`Inviato a ${charName || 'PG'}`, msg, 'auto_awesome', false);
    pushToFeed({ kind: 'system', sender: 'Regia DM', title: charName || 'PG', text: `${msg}${note ? ` (${note})` : ''}` });
    return true;
  }

  function grantInspirationToPlayer(target) {
    return sendMasterEffect(Object.assign({}, target, { action: 'inspiration', value: true, note: 'Ispirazione Eroica concessa dal Master!' }));
  }

  function openApplyEffectModal(target = {}) {
    const conds = Object.keys((window.Grimorio && Grimorio.CONDITIONS_SRD) || {});
    openDialog(`Azione Live su ${target.charName || 'PG'}`, `
      <form id="live-effect-form" class="stack-md">
        <div class="form-grid-2">
          <div class="stack-xs">
            <label for="le-action" class="t-label-sm c-muted">EFFETTO</label>
            <select id="le-action" class="input-field">
              <option value="damage">Infliggi Danno (-PF)</option>
              <option value="heal">Cura Ferite (+PF)</option>
              <option value="temp">Concedi PF Temporanei</option>
              <option value="inspiration">✨ Concedi Ispirazione Eroica</option>
              <option value="condition_add">Aggiungi Condizione 5e</option>
              <option value="condition_remove">Rimuovi Condizione 5e</option>
            </select>
          </div>
          <div class="stack-xs" id="le-amount-wrap">
            <label for="le-amount" class="t-label-sm c-muted">VALORE PF</label>
            <input id="le-amount" type="number" min="1" max="500" value="8" class="input-field t-mono-md">
          </div>
          <div class="stack-xs" id="le-cond-wrap" hidden>
            <label for="le-cond" class="t-label-sm c-muted">CONDIZIONE</label>
            <select id="le-cond" class="input-field">
              ${conds.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="stack-xs">
          <label for="le-note" class="t-label-sm c-muted">CAUSA / NOTA (OPZ.)</label>
          <input id="le-note" class="input-field" placeholder="Es. Soffio del Drago, Trappola avvelenata, Ottima interpretazione...">
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioLive.closeDialog()">Annulla</button>
          <button type="submit" class="btn btn-primary">Applica al Dispositivo del Giocatore</button>
        </div>
      </form>
    `);
    const actSel = document.getElementById('le-action');
    const syncFields = () => {
      const a = actSel.value;
      document.getElementById('le-amount-wrap').hidden = !['damage', 'heal', 'temp'].includes(a);
      document.getElementById('le-cond-wrap').hidden = !['condition_add', 'condition_remove'].includes(a);
    };
    actSel?.addEventListener('change', syncFields);
    syncFields();
    document.getElementById('live-effect-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      sendMasterEffect({
        clientId: target.clientId,
        characterId: target.characterId,
        charName: target.charName,
        action: actSel.value,
        amount: document.getElementById('le-amount').value,
        value: true,
        condition: document.getElementById('le-cond').value,
        note: document.getElementById('le-note').value.trim()
      });
      closeDialog();
    });
  }

  // ---- Player-to-Player Item & Coin Trade ----
  async function openTradeModal() {
    if (isMaster() || !window.GrimorioDB || !window.GrimorioRealtime) return;
    if (!GrimorioRealtime.isConnected()) {
      Grimorio.showToast('Stanza Offline', 'Connettiti al Tavolo Live per scambiare con i compagni.', 'wifi_off', false);
      return;
    }
    const ch = await GrimorioDB.getActiveCharacter();
    if (!ch) return;
    const myId = GrimorioRealtime.getClientId ? GrimorioRealtime.getClientId() : null;
    const mates = (GrimorioRealtime.getPeers() || []).filter(p => p.role === 'player' && p.clientId !== myId);
    if (!mates.length) {
      Grimorio.showToast('Nessun Compagno Online', 'Attendi che almeno un altro giocatore si connetta al tavolo.', 'groups', false);
      return;
    }
    const items = ch.inventory || [];
    const maxMo = parseInt(ch.coins?.mo, 10) || 0;
    openDialog('Scambia Oggetti o Monete con un Compagno', `
      <form id="live-trade-form" class="stack-md">
        <div class="stack-xs">
          <label for="tr-peer" class="t-label-sm c-muted">COMPAGNO DESTINATARIO *</label>
          <select id="tr-peer" class="input-field" required>
            ${mates.map(m => `<option value="${esc(m.clientId)}">⚔️ ${esc(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs">
            <label for="tr-item" class="t-label-sm c-muted">OGGETTO DAL TUO ZAINO (×1)</label>
            <select id="tr-item" class="input-field">
              <option value="">— Solo monete —</option>
              ${items.map(i => `<option value="${esc(i.id)}">${esc(i.name)} (×${i.qty || 1})</option>`).join('')}
            </select>
          </div>
          <div class="stack-xs">
            <label for="tr-mo" class="t-label-sm c-muted">MONETE D'ORO (DISP: ${maxMo} MO)</label>
            <input id="tr-mo" type="number" min="0" max="${maxMo}" value="0" class="input-field t-mono-md">
          </div>
        </div>
        <div class="stack-xs">
          <label for="tr-note" class="t-label-sm c-muted">MESSAGGIO (OPZ.)</label>
          <input id="tr-note" class="input-field" placeholder="Es. Tieni questa pozione per il prossimo turno!">
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioLive.closeDialog()">Annulla</button>
          <button type="submit" class="btn btn-primary">Invia Proposta di Scambio</button>
        </div>
      </form>
    `);
    document.getElementById('live-trade-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const targetClientId = document.getElementById('tr-peer').value;
      const targetName = mates.find(m => m.clientId === targetClientId)?.name || 'Compagno';
      const itemId = document.getElementById('tr-item').value;
      const coinsMo = Math.max(0, Math.min(maxMo, parseInt(document.getElementById('tr-mo').value, 10) || 0));
      const note = document.getElementById('tr-note').value.trim();
      const item = itemId ? items.find(i => i.id === itemId) : null;
      if (!item && coinsMo <= 0) {
        Grimorio.showToast('Offerta Vuota', 'Seleziona un oggetto o un importo in MO.', 'warning', false);
        return;
      }
      const offerId = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const itemPayload = item ? Object.assign({}, item, { qty: 1, equipped: false, attuned: false }) : null;
      state.outgoingTrades[offerId] = { targetClientId, targetName, item: item ? { id: item.id, name: item.name } : null, coinsMo, characterId: ch.id };
      GrimorioRealtime.send('trade:offer', { offerId, fromName: ch.name, item: itemPayload, coinsMo, note }, targetClientId);
      closeDialog();
      Grimorio.showToast('Proposta Inviata', `In attesa che ${targetName} accetti lo scambio...`, 'swap_calls', false);
    });
  }

  function openIncomingTradeModal(offer, fromPeer) {
    vibrateDevice(110);
    playCueTones([440, 554]);
    const fromName = offer.fromName || (fromPeer && fromPeer.name) || 'Compagno';
    const fromClientId = fromPeer ? fromPeer.clientId : null;
    const summary = [
      offer.item ? `<strong>${esc(offer.item.name)}</strong> (×1)` : '',
      offer.coinsMo > 0 ? `<strong>${offer.coinsMo} MO</strong>` : ''
    ].filter(Boolean).join(' + ');

    openDialog('Proposta di Scambio al Tavolo', `
      <div class="stack-md">
        <div class="sub-panel stack-xs">
          <div class="t-label-sm c-primary">DA ${esc(fromName.toUpperCase())}</div>
          <div class="t-body-lg c-surface">Ti offre: ${summary || 'Nessun oggetto'}</div>
          ${offer.note ? `<div class="t-body-sm c-muted" style="font-style:italic;">"${esc(offer.note)}"</div>` : ''}
        </div>
        <div class="row-sm" style="gap:8px;">
          <button type="button" id="tr-accept-btn" class="btn btn-primary" style="flex:1;">Accetta Scambio</button>
          <button type="button" id="tr-reject-btn" class="btn btn-secondary">Rifiuta</button>
        </div>
      </div>
    `);
    document.getElementById('tr-accept-btn')?.addEventListener('click', async () => {
      const ch = await GrimorioDB.getActiveCharacter();
      if (ch) {
        if (offer.coinsMo > 0) {
          ch.coins = ch.coins || { mo: 0, ma: 0, mr: 0 };
          ch.coins.mo = (parseInt(ch.coins.mo, 10) || 0) + (parseInt(offer.coinsMo, 10) || 0);
        }
        if (offer.item && offer.item.name) {
          ch.inventory = ch.inventory || [];
          const cloned = Object.assign({}, offer.item, { id: GrimorioDB.uid('it'), qty: 1, equipped: false, attuned: false, notes: `Ricevuto da ${fromName}` });
          ch.inventory.unshift(cloned);
        }
        const saved = await GrimorioDB.saveCharacter(ch);
        await pushMyVitals(saved);
        if (fromClientId) {
          GrimorioRealtime.send('trade:reply', { offerId: offer.offerId, accepted: true, toName: saved.name }, fromClientId);
        }
        playCueTones([523, 659]);
        Grimorio.showToast('Scambio Accettato!', `Ricevuto da ${fromName}`, 'swap_calls', false);
        dispatchUpdate('characterChanged');
      }
      closeDialog();
    });
    document.getElementById('tr-reject-btn')?.addEventListener('click', () => {
      if (fromClientId) {
        GrimorioRealtime.send('trade:reply', { offerId: offer.offerId, accepted: false }, fromClientId);
      }
      closeDialog();
    });
  }

  // ---- Shared Quest Board ----
  async function publishQuests(quests = []) {
    if (!isMaster() || !window.GrimorioDB) return [];
    // Strictly strip any secret DM fields before saving/broadcasting!
    const clean = (Array.isArray(quests) ? quests : []).map(q => ({
      id: q.id || GrimorioDB.uid('qst'),
      title: String(q.title || 'Missione').trim(),
      giver: String(q.giver || '').trim(),
      status: ['attiva', 'completata', 'fallita'].includes(q.status) ? q.status : 'attiva',
      summary: String(q.summary || '').trim(),
      objectives: Array.isArray(q.objectives) ? q.objectives.map(o => ({ text: String(o.text || ''), done: !!o.done })) : [],
      reward: String(q.reward || '').trim()
    }));
    await GrimorioDB.savePublicQuests(clean);
    state.publicQuests = clean;
    if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioRealtime.send('quest:sync', { quests: clean }, 'all');
    }
    if (window.Grimorio) Grimorio.showToast('Missioni Sincronizzate', `${clean.length} missioni inviate ai Giocatori (note DM escluse)`, 'assignment', false);
    dispatchUpdate('quests', clean);
    return clean;
  }

  function renderPublicQuestsCard(questsList = null) {
    const list = Array.isArray(questsList) ? questsList : (state.publicQuests || []);
    if (!list.length) return '';
    const badgeCls = { attiva: 'pill-primary-soft', completata: 'pill-success', fallita: 'pill-warning' };
    return `
      <section class="card stack-sm" data-public-quests-card>
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined c-primary">assignment</span>
            <span class="t-label-lg c-primary">BACHECA MISSIONI CONDIVISE (${list.length})</span>
          </div>
        </div>
        <div class="stack-xs">
          ${list.map(q => `
            <div class="sub-panel stack-xs">
              <div class="row-between" style="gap:8px;">
                <strong class="t-title-md c-surface">${esc(q.title)}</strong>
                <span class="pill pill-sm ${badgeCls[q.status] || 'pill-primary-soft'} t-label-sm">${esc((q.status || 'attiva').toUpperCase())}</span>
              </div>
              ${q.giver || q.reward ? `<div class="t-body-sm c-muted">${esc([q.giver ? `Committente: ${q.giver}` : '', q.reward ? `Ricompensa: ${q.reward}` : ''].filter(Boolean).join(' • '))}</div>` : ''}
              ${q.summary ? `<p class="t-body-sm c-surface">${esc(q.summary)}</p>` : ''}
              ${(q.objectives || []).length ? `
                <div class="stack-xs" style="margin-top:2px;">
                  ${q.objectives.map(o => `<div class="t-body-sm ${o.done ? 'c-muted' : 'c-surface'}" style="${o.done ? 'text-decoration:line-through;' : ''}">${o.done ? '☑' : '☐'} ${esc(o.text)}</div>`).join('')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  // ---- Illustrated Handouts ----
  function openIllustratedHandoutModal() {
    let pendingImg = '';
    const peers = (window.GrimorioRealtime ? GrimorioRealtime.getPeers() : []).filter(p => p.role === 'player');
    openDialog('Invia Foglio, Lettera o Immagine', `
      <form id="live-handout-form" class="stack-md">
        <div class="form-grid-2">
          <div class="stack-xs">
            <label for="lho-title" class="t-label-sm c-muted">TITOLO PERGAMENA / INDIZIO *</label>
            <input id="lho-title" class="input-field" required placeholder="Es. Lettera Sigillata del Duca">
          </div>
          <div class="stack-xs">
            <label for="lho-to" class="t-label-sm c-muted">DESTINATARIO</label>
            <select id="lho-to" class="input-field">
              <option value="all">Tutto il Gruppo</option>
              ${peers.map(p => `<option value="${esc(p.clientId)}">⚔️ ${esc(p.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="stack-xs">
          <label for="lho-body" class="t-label-sm c-muted">TESTO PER I GIOCATORI</label>
          <textarea id="lho-body" rows="3" class="textarea-field" placeholder="Scrivi il messaggio o la descrizione dell'indizio..."></textarea>
        </div>
        <div class="sub-panel stack-xs">
          <div class="row-between">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              <span class="material-symbols-outlined" style="font-size:16px">image</span>
              <span>Allega un'Immagine (mappa, ritratto...)</span>
              <input id="lho-file" type="file" accept="image/*" hidden>
            </label>
            <span id="lho-img-status" class="t-body-sm c-muted">Nessuna immagine</span>
          </div>
          <img id="lho-preview" alt="Anteprima immagine" hidden style="max-height:180px;border-radius:8px;object-fit:contain;">
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioLive.closeDialog()">Annulla</button>
          <button type="submit" class="btn btn-primary">Invia ai Giocatori</button>
        </div>
      </form>
    `);
    document.getElementById('lho-file')?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      try {
        let dataUrl = await Grimorio.compressImageFile(file, 680);
        if (dataUrl.length > 160000) dataUrl = await Grimorio.compressImageFile(file, 420);
        pendingImg = dataUrl;
        const img = document.getElementById('lho-preview');
        img.src = pendingImg;
        img.hidden = false;
        document.getElementById('lho-img-status').textContent = `Pronta (~${Math.round(pendingImg.length / 1024)} KB)`;
      } catch (err) {
        Grimorio.showToast('Immagine', err.message, 'warning', false);
      }
    });
    document.getElementById('live-handout-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const title = document.getElementById('lho-title').value.trim();
      const body = document.getElementById('lho-body').value.trim();
      const to = document.getElementById('lho-to').value || 'all';
      if (!title) return;
      const entry = { id: `ho_${Date.now().toString(36)}`, title, body, imageDataUrl: pendingImg, ts: Date.now() };
      state.handouts.unshift(entry);
      if (GrimorioRealtime && GrimorioRealtime.isConnected()) {
        GrimorioRealtime.send('handout:push', entry, to);
      }
      closeDialog();
      Grimorio.showToast('Foglio Inviato', `"${title}" recapitato ai giocatori!`, 'image', false);
      pushToFeed({ kind: 'loot', sender: 'Indizio', title, text: body.slice(0, 80) || 'Immagine inviata' });
    });
  }

  function openHandoutViewerModal(entry) {
    if (!entry) return;
    openDialog(entry.title || 'Foglio dal Master', `
      <div class="stack-md">
        ${entry.imageDataUrl ? `<img src="${entry.imageDataUrl}" alt="${esc(entry.title)}" style="width:100%;max-height:52vh;object-fit:contain;border-radius:10px;border:1px solid var(--color-gold-border);background:rgba(0,0,0,.15);">` : ''}
        ${entry.body ? `<div class="sub-panel t-body-md c-surface" style="white-space:pre-wrap;">${esc(entry.body)}</div>` : ''}
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          ${!isMaster() ? `<button type="button" id="ho-save-journal" class="btn btn-primary btn-sm">Salva nel Diario</button>` : '<span></span>'}
          <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.closeDialog()">Chiudi</button>
        </div>
      </div>
    `);
    document.getElementById('ho-save-journal')?.addEventListener('click', async () => {
      const ch = await GrimorioDB.getActiveCharacter();
      if (ch) {
        ch.journal = ch.journal || [];
        ch.journal.unshift({
          id: GrimorioDB.uid('jr'),
          category: 'missione',
          badge: 'Indizio DM',
          title: entry.title,
          dateLabel: new Date().toLocaleDateString('it-IT'),
          body: entry.body || 'Foglio illustrato ricevuto dal Master.',
          clues: [],
          note: ''
        });
        await GrimorioDB.saveCharacter(ch);
        Grimorio.showToast('Salvato nel Diario', `"${entry.title}" registrato nelle tue note`, 'history_edu', false);
      }
      closeDialog();
    });
  }

  function dropLoot({ title = 'Tesoro', coins = null, items = [], note = '' }) {
    return sendLootPush({
      to: 'all',
      coins,
      loot: items,
      handout: note ? { title, body: note } : null
    });
  }

  function renderActiveActivitiesBlock(activeChar = null) {
    return [renderActivePollCard(), renderActiveShopCard(activeChar)].filter(Boolean).join('');
  }

  // ---------------- Mount & Auto-Join from URL ----------------
  async function mount() {
    if (!state.mounted) {
      state.mounted = true;
      bindRealtimeListeners();
    }
    if (window.GrimorioDB && typeof GrimorioDB.getPublicQuests === 'function') {
      try { state.publicQuests = await GrimorioDB.getPublicQuests(); } catch { /* ignore */ }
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
      if (isMaster() && window.AndroidBridge && typeof AndroidBridge.startLanServer === 'function') {
        const saved = (() => { try { return JSON.parse(localStorage.getItem('grimorio_rt_session_v1') || 'null'); } catch { return null; } })();
        if (saved && saved.auto && saved.transport !== 'local') await ensureAndroidLanServer();
      }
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
    publishVitals: pushMyVitals,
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
    pushAssignedSheetsToOnlinePlayer,
    requestInitiativeAll,
    dismissSignal,
    dismissEndTurn,
    advanceTurnFromLive,
    sendEndTurn,
    sendTableSignal,
    requestMySheets,
    startSharedTimer,
    stopSharedTimer,
    openTimerModal,
    startPoll,
    votePoll,
    closePoll,
    clearPoll,
    openPollCreatorModal,
    renderActivePollCard,
    openShop,
    closeShop,
    buyShopItem,
    openShopCreatorModal,
    renderActiveShopCard,
    sendMasterEffect,
    grantInspirationToPlayer,
    openApplyEffectModal,
    openTradeModal,
    publishQuests,
    renderPublicQuestsCard,
    openIllustratedHandoutModal,
    openHandoutViewerModal,
    dropLoot,
    renderActiveActivitiesBlock,
    closeDialog,
    getState: () => state
  };
})();
