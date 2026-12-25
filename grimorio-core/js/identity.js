/* ==========================================================================
   GrimorioIdentity — Personal Player Code (PLR-XXXX), Sheet Uniqueness
   (SH-XXXX-XXXX), Strict Player Gate & Master "Tessera Giocatore" Manager.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'grimorio_player_identity_v1'; // { code: 'PLR-XXXX', name: '...' }
  const CODE_RE = /^PLR-[A-Z0-9]{4,8}$/;
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const listeners = [];

  function randomChars(len) {
    let out = '';
    const arr = new Uint8Array(len);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    arr.forEach(b => { out += ALPHABET[b % ALPHABET.length]; });
    return out;
  }

  function generatePlayerCode() {
    return `PLR-${randomChars(4)}`;
  }

  function generateSheetUid() {
    return `SH-${randomChars(4)}-${randomChars(4)}`;
  }

  function normalizePlayerCode(raw) {
    let s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!s) return '';
    if (/^[A-Z0-9]{4,8}$/.test(s)) s = `PLR-${s}`;
    return s;
  }

  function isValidPlayerCode(raw) {
    return CODE_RE.test(normalizePlayerCode(raw));
  }

  function isPlayerContext() {
    const cfg = window.GRIMORIO_APP || {};
    if (cfg.role === 'master') return false;
    if (cfg.role === 'player') return true;
    if (window.GrimorioRoles && typeof GrimorioRoles.getRole === 'function') {
      return GrimorioRoles.getRole() === 'player';
    }
    return false;
  }

  function readIdentity() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && isValidPlayerCode(obj.code)) {
        return { code: normalizePlayerCode(obj.code), name: String(obj.name || '').trim().slice(0, 40) };
      }
    } catch { /* ignore */ }
    return null;
  }

  function getPlayerCode() {
    const id = readIdentity();
    return id ? id.code : null;
  }

  function getPlayerName() {
    const id = readIdentity();
    return id ? id.name : '';
  }

  function onIdentityChange(cb) {
    if (typeof cb === 'function') listeners.push(cb);
  }

  function setPlayerIdentity(code, name = '') {
    const cleanCode = normalizePlayerCode(code);
    if (!isValidPlayerCode(cleanCode)) {
      throw new Error('Codice personale non valido (formato PLR-XXXX).');
    }
    const cleanName = String(name || '').trim().slice(0, 40);
    const id = { code: cleanCode, name: cleanName };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(id)); } catch { /* ignore */ }
    listeners.forEach(fn => { try { fn(id); } catch { /* ignore */ } });
    try { window.dispatchEvent(new CustomEvent('grimorio:identity-changed', { detail: id })); } catch { /* ignore */ }
    return id;
  }

  function clearPlayerIdentity() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    listeners.forEach(fn => { try { fn(null); } catch { /* ignore */ } });
  }

  // ---------------- Tessera Giocatore Codec (GRMPLR:) ----------------
  function encodePlayerCard(code, ownerName = '', liveInvite = '') {
    const cleanCode = normalizePlayerCode(code);
    if (!isValidPlayerCode(cleanCode)) return '';
    const safeName = String(ownerName || '').replace(/[|\r\n]/g, ' ').trim().slice(0, 32);
    const parts = [cleanCode, safeName];
    if (liveInvite) parts.push(liveInvite);
    return `GRMPLR:${parts.join('|')}`;
  }

  function parsePlayerCard(raw) {
    const txt = String(raw || '').trim();
    if (!txt) throw new Error('Inserisci il tuo Codice Personale (es. PLR-7K4M) o la Tessera del Master.');

    const cardMatch = txt.match(/GRMPLR:([^\s\r\n]+)/i);
    if (cardMatch) {
      // Allow spaces in ownerName before optional |GRMLIVE:
      const fullAfter = txt.slice(txt.toUpperCase().indexOf('GRMPLR:') + 7).split(/\r?\n/)[0].trim();
      const parts = fullAfter.split('|');
      const code = normalizePlayerCode(parts[0] || '');
      if (!isValidPlayerCode(code)) throw new Error('Codice personale nella Tessera non valido.');
      return {
        code,
        name: (parts[1] || '').trim().slice(0, 40),
        liveInvite: (parts[2] || '').trim()
      };
    }

    if (txt.includes('playerCode=')) {
      try {
        const u = new URL(txt.startsWith('http') ? txt : `http://x/?${txt.replace(/^\?/, '')}`);
        const code = normalizePlayerCode(u.searchParams.get('playerCode') || '');
        if (isValidPlayerCode(code)) {
          return {
            code,
            name: (u.searchParams.get('playerName') || '').trim().slice(0, 40),
            liveInvite: u.searchParams.get('invite') || ''
          };
        }
      } catch { /* fallback */ }
    }

    const code = normalizePlayerCode(txt);
    if (!isValidPlayerCode(code)) {
      throw new Error('Formato non valido. Usa PLR-XXXX (es. PLR-7K4M) o una Tessera GRMPLR:...');
    }
    return { code, name: '', liveInvite: '' };
  }

  function esc(s) {
    return window.Grimorio ? Grimorio.escapeHtml(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function openDialog(title, bodyHtml) {
    if (window.GrimorioApp && GrimorioApp.openSheet) GrimorioApp.openSheet(title, bodyHtml);
    else if (window.Grimorio && Grimorio.openUtilityModal) Grimorio.openUtilityModal(title, bodyHtml);
  }

  function closeDialog() {
    if (window.GrimorioApp && GrimorioApp.closeSheet) GrimorioApp.closeSheet();
    else if (window.Grimorio && Grimorio.closeUtilityModal) Grimorio.closeUtilityModal();
  }

  // ---------------- Player Gate (First-Time / Switch Player Code) ----------------
  function ensurePlayerIdentity() {
    if (!isPlayerContext()) return Promise.resolve(null);

    // Auto-recognize ?playerCode=PLR-XXXX or ?card=GRMPLR:... from URL!
    try {
      const params = new URLSearchParams(location.search);
      const urlCard = params.get('card') || params.get('playerCode');
      if (urlCard) {
        const parsed = parsePlayerCard(urlCard);
        const saved = setPlayerIdentity(parsed.code, parsed.name || params.get('playerName') || '');
        if (parsed.liveInvite && window.GrimorioLive) {
          setTimeout(() => GrimorioLive.connectFromInvite(parsed.liveInvite, saved.name), 250);
        }
        return Promise.resolve(saved);
      }
    } catch { /* ignore bad URL param */ }

    const existing = readIdentity();
    if (existing) return Promise.resolve(existing);

    return openPlayerGateOverlay();
  }

  function openPlayerGateOverlay(opts = {}) {
    return new Promise(async (resolve) => {
      const prev = document.getElementById('grimorio-player-gate');
      if (prev) prev.remove();

      const unownedCount = (window.GrimorioDB && GrimorioDB.countUnownedCharacters)
        ? await GrimorioDB.countUnownedCharacters()
        : 0;
      const curId = readIdentity();
      const suggested = generatePlayerCode();

      const backdrop = document.createElement('div');
      backdrop.id = 'grimorio-player-gate';
      backdrop.className = 'role-gate-backdrop';
      backdrop.innerHTML = `
        <div class="role-gate-panel" style="max-width:520px;" role="dialog" aria-modal="true" aria-labelledby="pg-gate-title">
          <div class="empty-hero-icon" style="margin:0 auto;">
            <span class="material-symbols-outlined icon-fill" aria-hidden="true">badge</span>
          </div>
          <h1 id="pg-gate-title" class="t-display-sm c-surface">Benvenuto al Tavolo!</h1>
          <p class="t-body-sm c-muted" style="max-width:440px;margin:0 auto;">
            Il tuo <strong>Codice Personale</strong> serve solo a mostrarti esclusivamente i tuoi personaggi, tenendo privati quelli degli altri giocatori.
          </p>

          <form id="pg-gate-form" class="stack-sm" style="text-align:left;width:100%;margin-top:8px;">
            <div>
              <label class="t-label-sm c-muted" for="pg-gate-code">HAI GIÀ UN CODICE O UNA TESSERA DEL MASTER?</label>
              <div class="row-xs" style="align-items:stretch;">
                <input id="pg-gate-code" class="input-field t-mono-md" value="${esc(curId ? curId.code : '')}" placeholder="Scrivi es. PLR-7K4M oppure incolla la Tessera" required autocomplete="off" style="flex:1;">
                <button type="button" id="pg-gate-scan" class="btn btn-secondary btn-sm" style="min-height:40px;padding:0 12px;" title="Inquadra la Tessera QR del Master">
                  <span class="material-symbols-outlined" style="font-size:18px" aria-hidden="true">qr_code_scanner</span>
                  <span>QR</span>
                </button>
              </div>
            </div>
            <div>
              <label class="t-label-sm c-muted" for="pg-gate-name">COME TI CHIAMI AL TAVOLO? (FACOLTATIVO)</label>
              <input id="pg-gate-name" class="input-field" value="${esc(curId ? curId.name : '')}" placeholder="es. Marco, Giulia..." maxlength="40">
            </div>
            ${unownedCount > 0 ? `
              <label class="sub-panel row-xs" style="cursor:pointer;">
                <input id="pg-gate-claim" type="checkbox" checked style="width:18px;height:18px;">
                <span class="t-body-sm">Collega al mio codice le <strong>${unownedCount}</strong> schede già presenti su questo dispositivo.</span>
              </label>
            ` : ''}
            <button type="submit" class="btn btn-primary btn-full" style="min-height:48px;">Entra nei Miei Personaggi</button>
          </form>

          <div class="row-sm" style="justify-content:center;flex-wrap:wrap;gap:8px;margin-top:4px;">
            <button type="button" id="pg-gate-gen" class="btn btn-secondary btn-sm">
              È la mia prima volta — Crea un codice per me (${esc(suggested)})
            </button>
            ${opts.allowCancel && curId ? `<button type="button" id="pg-gate-cancel" class="btn btn-secondary btn-sm">Annulla</button>` : ''}
          </div>
          <p class="t-body-sm c-muted" style="opacity:0.85;">Potrai cambiarlo in qualsiasi momento dal menu laterale.</p>
        </div>
      `;
      document.body.appendChild(backdrop);

      const finish = async (rawInput, nameInput, claimFlag) => {
        try {
          const parsed = parsePlayerCard(rawInput);
          const id = setPlayerIdentity(parsed.code, nameInput || parsed.name || '');
          if (claimFlag && window.GrimorioDB && GrimorioDB.claimUnownedCharacters) {
            await GrimorioDB.claimUnownedCharacters(id.code, id.name);
          }
          backdrop.remove();
          if (parsed.liveInvite && window.GrimorioLive) {
            await GrimorioLive.connectFromInvite(parsed.liveInvite, id.name || undefined);
          } else if (window.GrimorioRealtime && GrimorioRealtime.isConnected()) {
            GrimorioRealtime.updateIdentity({ playerCode: id.code, name: id.name || undefined });
            GrimorioRealtime.send('char:request-my-sheets', { playerCode: id.code }, 'master');
          }
          if (window.Grimorio) Grimorio.showToast('Identità Attiva', `Codice personale ${id.code}${id.name ? ` (${id.name})` : ''}`, 'badge', false);
          resolve(id);
        } catch (err) {
          if (window.Grimorio) Grimorio.showToast('Codice non valido', err.message, 'error', false);
        }
      };

      document.getElementById('pg-gate-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const codeVal = document.getElementById('pg-gate-code').value;
        const nameVal = document.getElementById('pg-gate-name').value;
        const claimVal = !!document.getElementById('pg-gate-claim')?.checked;
        finish(codeVal, nameVal, claimVal);
      });

      document.getElementById('pg-gate-gen')?.addEventListener('click', () => {
        const nameVal = document.getElementById('pg-gate-name')?.value || '';
        const claimVal = !!document.getElementById('pg-gate-claim')?.checked;
        finish(suggested, nameVal, claimVal);
      });

      document.getElementById('pg-gate-scan')?.addEventListener('click', () => {
        if (window.GrimorioLive && GrimorioLive.openQrScannerModal) {
          GrimorioLive.openQrScannerModal((scanned) => {
            const inp = document.getElementById('pg-gate-code');
            if (inp) inp.value = scanned;
            finish(scanned, document.getElementById('pg-gate-name')?.value || '', !!document.getElementById('pg-gate-claim')?.checked);
          });
        }
      });

      document.getElementById('pg-gate-cancel')?.addEventListener('click', () => {
        backdrop.remove();
        resolve(null);
      });
    });
  }

  async function switchPlayerIdentity(onChanged) {
    const res = await openPlayerGateOverlay({ allowCancel: true });
    if (res && typeof onChanged === 'function') onChanged(res);
    else if (res && !window.GrimorioApp) window.location.reload();
    else if (res && window.GrimorioApp) window.GrimorioApp.refreshCurrentView();
    return res;
  }

  // ---------------- Sidebar / Header Identity Pill (Player) ----------------
  function renderPlayerBadge(mountId = 'sidebar-player-id-slot') {
    const slot = document.getElementById(mountId);
    if (!slot || !isPlayerContext()) return;
    const id = readIdentity();
    if (!id) { slot.innerHTML = ''; return; }
    slot.innerHTML = `
      <button type="button" class="player-id-chip" onclick="GrimorioIdentity.switchPlayerIdentity()" title="Il tuo Codice Personale Giocatore — clicca per cambiare giocatore">
        <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">badge</span>
        <span class="player-id-chip-meta">
          <span class="t-mono-sm" style="font-weight:700;">${esc(id.code)}</span>
          ${id.name ? `<span class="player-id-chip-name">${esc(id.name)}</span>` : ''}
        </span>
        <span class="material-symbols-outlined" style="font-size:15px;opacity:0.8;" aria-hidden="true">swap_horiz</span>
      </button>
    `;
  }

  // ---------------- Master Modal: Assign Owner & Generate "Tessera Giocatore" ----------------
  async function openAssignOwnerModal(charId, onUpdated = null) {
    if (!window.GrimorioDB) return;
    const allChars = GrimorioDB.getAllCharactersUnscoped
      ? await GrimorioDB.getAllCharactersUnscoped()
      : await GrimorioDB.getAllCharacters();
    const char = allChars.find(c => c.id === charId);
    if (!char) return;

    // Collect existing player codes across the party so a Master can assign multiple sheets to the same Player!
    const existingPlayers = new Map();
    allChars.forEach(c => {
      if (c.ownerCode && isValidPlayerCode(c.ownerCode)) {
        if (!existingPlayers.has(c.ownerCode)) existingPlayers.set(c.ownerCode, c.ownerName || '');
      }
    });

    const curCode = char.ownerCode || generatePlayerCode();
    const curName = char.ownerName || '';
    const liveInvite = (window.GrimorioRealtime && GrimorioRealtime.isConnected()) ? GrimorioRealtime.encodeInviteCode() : '';
    const cardText = encodePlayerCard(curCode, curName, liveInvite);
    const qrSvg = window.GrimorioQR ? GrimorioQR.toSvg(cardText, 184) : '';

    const html = `
      <div class="stack-md">
        <div class="sub-panel row-between">
          <div>
            <div class="t-label-sm c-muted">PERSONAGGIO ASSEGNATO</div>
            <div class="t-title-md">${esc(char.name)}</div>
          </div>
          <span class="badge t-mono-sm" title="Codice identificativo univoco di questa scheda">${esc(char.sheetUid || 'SH-0000')}</span>
        </div>
        <p class="t-body-sm c-muted">Consegna questo QR o questo codice al giocatore: quando entra al tavolo riceverà <strong>solo i propri personaggi</strong>.</p>

        <form id="assign-owner-form" class="stack-sm">
          ${existingPlayers.size ? `
            <div>
              <label class="t-label-sm c-muted" for="ao-existing">RIUSA GIOCATORE ESISTENTE (OPZIONALE)</label>
              <select id="ao-existing" class="input-field">
                <option value="">— Seleziona o inserisci nuovo codice sotto —</option>
                ${[...existingPlayers.entries()].map(([code, nm]) => `<option value="${esc(code)}|${esc(nm)}" ${code === char.ownerCode ? 'selected' : ''}>${esc(code)}${nm ? ` · ${esc(nm)}` : ''}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div>
            <label class="t-label-sm c-muted" for="ao-code">CODICE PERSONALE GIOCATORE *</label>
            <div class="row-xs">
              <input id="ao-code" class="input-field t-mono-md" value="${esc(curCode)}" placeholder="PLR-XXXX" required style="flex:1;text-transform:uppercase;">
              <button type="button" id="ao-gen" class="btn btn-secondary btn-sm">Nuovo</button>
            </div>
          </div>
          <div>
            <label class="t-label-sm c-muted" for="ao-name">NOME GIOCATORE (ES. MARCO)</label>
            <input id="ao-name" class="input-field" value="${esc(curName)}" placeholder="Nome del giocatore reale" maxlength="40">
          </div>
          <div class="row-sm" style="gap:8px;">
            <button type="submit" class="btn btn-primary" style="flex:1;min-height:44px;">Salva &amp; Aggiorna Tessera</button>
            ${char.ownerCode ? `<button type="button" id="ao-clear" class="btn btn-secondary btn-sm" style="min-height:44px;">Rimuovi</button>` : ''}
          </div>
        </form>

        <div id="ao-pass-preview" class="player-pass-card">
          <div class="row-between">
            <div>
              <div class="t-label-sm c-primary">TESSERA PERSONALE GIOCATORE</div>
              <div class="t-headline-md t-mono-lg">${esc(curCode)}</div>
              <div class="t-body-sm c-muted">${esc(curName || 'Giocatore')} · Scheda: ${esc(char.name)}</div>
            </div>
          </div>
          ${qrSvg ? `<div class="qr-box" style="padding:10px;margin-top:8px;">${qrSvg}<span class="t-label-sm c-muted">${liveInvite ? 'QR combinato: Codice Personale + Stanza Live!' : 'Scansiona da Grimorio Player'}</span></div>` : ''}
          <div class="invite-code-pill" style="margin-top:8px;">
            <span class="t-label-sm c-muted">CODICE TESSERA</span>
            <code class="t-mono-sm" style="word-break:break-all;">${esc(cardText)}</code>
          </div>
          <div class="row-sm" style="flex-wrap:wrap;gap:8px;margin-top:8px;">
            <button type="button" id="ao-share" class="btn btn-primary btn-sm" style="flex:1;">Condividi Tessera</button>
            <button type="button" id="ao-copy" class="btn btn-secondary btn-sm">Copia Codice</button>
          </div>
        </div>
      </div>
    `;

    openDialog(`Tessera Giocatore — ${char.name}`, html);

    const codeInp = document.getElementById('ao-code');
    const nameInp = document.getElementById('ao-name');
    const existSel = document.getElementById('ao-existing');

    if (existSel) {
      existSel.addEventListener('change', () => {
        if (!existSel.value) return;
        const [c, n] = existSel.value.split('|');
        codeInp.value = c || '';
        if (n) nameInp.value = n;
      });
    }
    document.getElementById('ao-gen')?.addEventListener('click', () => { codeInp.value = generatePlayerCode(); });

    document.getElementById('ao-clear')?.addEventListener('click', async () => {
      await GrimorioDB.assignCharacterOwner(char.id, null, '');
      closeDialog();
      if (window.Grimorio) Grimorio.showToast('Proprietario rimosso', `${char.name} ora è non assegnata.`, 'badge', false);
      if (typeof onUpdated === 'function') onUpdated();
    });

    document.getElementById('assign-owner-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const cleanCode = normalizePlayerCode(codeInp.value);
        if (!isValidPlayerCode(cleanCode)) throw new Error('Codice non valido (usa PLR-XXXX).');
        const cleanName = (nameInp.value || '').trim();
        await GrimorioDB.assignCharacterOwner(char.id, cleanCode, cleanName);
        if (window.GrimorioLive && GrimorioLive.pushAssignedSheetsToOnlinePlayer) {
          await GrimorioLive.pushAssignedSheetsToOnlinePlayer(cleanCode);
        }
        if (window.Grimorio) Grimorio.showToast('Scheda Assegnata', `${char.name} → ${cleanCode}${cleanName ? ` (${cleanName})` : ''}`, 'check_circle', false);
        if (typeof onUpdated === 'function') onUpdated();
        openAssignOwnerModal(char.id, onUpdated);
      } catch (err) {
        if (window.Grimorio) Grimorio.showToast('Errore', err.message, 'error', false);
      }
    });

    document.getElementById('ao-copy')?.addEventListener('click', async () => {
      const txt = encodePlayerCard(codeInp.value, nameInp.value, liveInvite);
      try { await navigator.clipboard.writeText(txt); } catch { /* ignore */ }
      if (window.Grimorio) Grimorio.showToast('Copiato', txt, 'content_copy', false);
    });

    document.getElementById('ao-share')?.addEventListener('click', async () => {
      const cVal = normalizePlayerCode(codeInp.value);
      const nVal = (nameInp.value || '').trim();
      const txt = encodePlayerCard(cVal, nVal, liveInvite);
      const msg = `🔑 La tua Tessera Personale su Il Grimorio (${char.name}):\nCodice Personale: ${cVal}\nTessera completa: ${txt}`;
      if (window.AndroidBridge && typeof AndroidBridge.shareText === 'function') {
        AndroidBridge.shareText(`Tessera ${char.name}`, msg);
        return;
      }
      if (navigator.share) {
        try { await navigator.share({ title: `Tessera ${char.name}`, text: msg }); return; } catch { /* fallback */ }
      }
      try { await navigator.clipboard.writeText(msg); } catch { /* ignore */ }
      if (window.Grimorio) Grimorio.showToast('Tessera copiata', 'Incollala al giocatore su WhatsApp/Telegram!', 'share', false);
    });
  }

  window.GrimorioIdentity = {
    CODE_RE,
    generatePlayerCode,
    generateSheetUid,
    normalizePlayerCode,
    isValidPlayerCode,
    isPlayerContext,
    getPlayerCode,
    getPlayerName,
    setPlayerIdentity,
    clearPlayerIdentity,
    onIdentityChange,
    encodePlayerCard,
    parsePlayerCard,
    ensurePlayerIdentity,
    openPlayerGateOverlay,
    switchPlayerIdentity,
    openPlayerIdentityModal: switchPlayerIdentity,
    renderPlayerBadge,
    openAssignOwnerModal
  };
})();
