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

  // ---------------- Connect / Create Room Modal ----------------
  async function openConnectModal() {
    if (!window.GrimorioRealtime) return;
    const st = GrimorioRealtime.getStatus();
    const sess = GrimorioRealtime.getSession();
    const err = GrimorioRealtime.getError();
    const peers = GrimorioRealtime.getPeers();
    const defServer = (sess && sess.server) || GrimorioRealtime.defaultServerUrl() || '';
    const char = !isMaster() && window.GrimorioDB ? await GrimorioDB.getActiveCharacter() : null;
    const defName = (sess && sess.name) || (isMaster() ? 'Dungeon Master' : (char ? char.name : 'Giocatore'));
    const suggestedRoom = (sess && sess.room) || (isMaster() ? GrimorioRealtime.createRoomCode() : '');
    const joinUrl = st === 'online' ? GrimorioRealtime.buildJoinUrl() : '';
    const qrSvg = joinUrl && window.GrimorioQR ? GrimorioQR.toSvg(joinUrl, 180) : '';
    const lanIp = (window.AndroidBridge && typeof AndroidBridge.getLocalIpAddress === 'function') ? AndroidBridge.getLocalIpAddress() : '';

    const html = `
      <div class="stack-md">
        ${err ? `<div class="sub-panel c-error t-body-sm" role="alert">${esc(err)}</div>` : ''}
        ${st === 'online' && sess ? `
          <div class="sub-panel stack-sm">
            <div class="row-between">
              <div>
                <div class="t-label-sm c-muted">STANZA CONNESSA (${sess.transport === 'local' ? 'STESSO BROWSER' : 'WEBSOCKET'})</div>
                <div class="t-display-sm c-primary t-mono-lg">${esc(sess.room)}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.disconnectRoom()">Disconnetti</button>
            </div>
            ${isMaster() && qrSvg ? `
              <div class="qr-box" style="padding:12px;">
                ${qrSvg}
                <div class="t-body-sm c-muted" style="text-align:center;">Fai scansionare ai giocatori o condividi il link</div>
                <div class="row-sm" style="flex-wrap:wrap;justify-content:center;gap:8px;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.copyJoinLink()">Copia link invito</button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.copyRoomCode()">Copia codice</button>
                </div>
              </div>
            ` : ''}
            <div>
              <div class="t-label-sm c-muted" style="margin-bottom:6px;">PARTECIPANTI AL TAVOLO (${peers.length})</div>
              <div class="row-sm" style="flex-wrap:wrap;gap:6px;">
                ${peers.map(p => `<span class="badge">${p.role === 'master' ? '👑' : '⚔️'} ${esc(p.name)}</span>`).join('') || '<span class="t-body-sm c-muted">Nessun altro connesso</span>'}
              </div>
            </div>
          </div>
        ` : `
          <form id="live-connect-form" class="stack-sm">
            <div>
              <label class="t-label-sm c-muted" for="live-room-inp">CODICE STANZA</label>
              <div class="row-xs">
                <input id="live-room-inp" class="input-field t-mono-md" value="${esc(suggestedRoom)}" placeholder="GRM-ABCD" maxlength="12" required style="text-transform:uppercase;">
                ${isMaster() ? `<button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('live-room-inp').value=GrimorioRealtime.createRoomCode()">Nuovo</button>` : ''}
              </div>
            </div>
            <div>
              <label class="t-label-sm c-muted" for="live-name-inp">NOME AL TAVOLO</label>
              <input id="live-name-inp" class="input-field" value="${esc(defName)}" maxlength="40" required>
            </div>
            <div>
              <label class="t-label-sm c-muted" for="live-transport-sel">MODALITÀ CONNESSIONE</label>
              <select id="live-transport-sel" class="input-field">
                <option value="ws" ${defServer ? 'selected' : ''}>Server WebSocket (LAN / Wi-Fi / Internet)</option>
                <option value="local" ${!defServer ? 'selected' : ''}>Locale stesso browser (test / doppio monitor, senza server)</option>
              </select>
            </div>
            <div id="live-server-wrap" ${!defServer ? 'style="display:none;"' : ''}>
              <label class="t-label-sm c-muted" for="live-server-inp">INDIRIZZO SERVER WEBSOCKET</label>
              <input id="live-server-inp" class="input-field t-mono-sm" value="${esc(defServer || 'ws://localhost:8765/ws')}" placeholder="ws://192.168.1.20:8765/ws">
              <div class="t-body-sm c-muted" style="margin-top:4px;">Avvia <code>node grimorio-server/server.js</code> sul PC del Master.${lanIp ? ` IP dispositivo: <code>${esc(lanIp)}</code>` : ''}</div>
            </div>
            <button type="submit" class="btn btn-primary btn-full">
              ${isMaster() ? 'Apri Stanza Master' : 'Entra al Tavolo'}
            </button>
          </form>
        `}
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

    openDialog(isMaster() ? 'Stanza Live — Dungeon Master' : 'Tavolo Live — Giocatore', html);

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
        const srv = document.getElementById('live-server-inp').value;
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
    if (window.GrimorioRealtime) GrimorioRealtime.disconnect();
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

    GrimorioRealtime.onPresence(() => {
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

  // ---------------- Mount & Auto-Join from URL ----------------
  async function mount() {
    if (!state.mounted) {
      state.mounted = true;
      bindRealtimeListeners();
    }
    renderSidebarChip();

    // Check URL invite params (?room=GRM-XXXX&server=...&transport=...)
    const params = new URLSearchParams(location.search);
    const urlRoom = params.get('room');
    if (urlRoom && GrimorioRealtime.isValidRoom(urlRoom)) {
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
    disconnectRoom,
    copyJoinLink,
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
    getState: () => state
  };
})();
