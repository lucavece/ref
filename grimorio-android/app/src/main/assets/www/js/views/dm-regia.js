/* ==========================================================================
   Grimorio Android — Vista Master: Regia Live del Tavolo (dm-regia.js)
   Parità completa con grimorio-master-web/index.html + server Wi-Fi integrato.
   ========================================================================== */

(function () {
  'use strict';

  function esc(s) {
    return window.Grimorio ? Grimorio.escapeHtml(s) : String(s ?? '');
  }

  function onRollKindChange() {
    const kind = document.getElementById('adr-rr-kind')?.value || 'save';
    const keySel = document.getElementById('adr-rr-key');
    if (!keySel) return;
    if (kind === 'save' || kind === 'ability') {
      keySel.innerHTML = Grimorio.ABILITIES_META.map(a => `<option value="${a.key}">${a.name} (${a.short})</option>`).join('');
      keySel.disabled = false;
    } else if (kind === 'skill') {
      keySel.innerHTML = Grimorio.SKILLS_META.map(s => `<option value="${s.key}">${s.name} (${s.statShort})</option>`).join('');
      keySel.disabled = false;
    } else {
      keySel.innerHTML = '<option value="flat">Tiro libero</option>';
      keySel.disabled = true;
    }
  }

  function submitRollRequest(ev) {
    ev.preventDefault();
    const kind = document.getElementById('adr-rr-kind').value;
    const key = document.getElementById('adr-rr-key').value;
    const dc = document.getElementById('adr-rr-dc').value;
    const secretDc = document.getElementById('adr-rr-secret').checked;
    const mode = document.getElementById('adr-rr-mode').value;
    const to = document.getElementById('adr-rr-to').value;
    const customTitle = (document.getElementById('adr-rr-title').value || '').trim();
    const keyText = document.getElementById('adr-rr-key').selectedOptions[0]?.textContent || '';
    const autoTitle = kind === 'save' ? `Tiro Salvezza su ${keyText}`
      : kind === 'skill' ? `Prova di ${keyText}`
      : kind === 'ability' ? `Prova di ${keyText}`
      : kind === 'init' ? 'Tira Iniziativa!' : 'Tiro d20';
    GrimorioLive.sendRollRequest({ title: customTitle || autoTitle, kind, key, dc: dc || null, secretDc, mode, to });
    render(document.getElementById('view-root'));
  }

  function submitLootPush(ev) {
    ev.preventDefault();
    const to = document.getElementById('adr-lp-to').value;
    const xp = parseInt(document.getElementById('adr-lp-xp').value, 10) || 0;
    const mo = parseInt(document.getElementById('adr-lp-mo').value, 10) || 0;
    const item = (document.getElementById('adr-lp-item').value || '').trim();
    const hoTitle = (document.getElementById('adr-lp-ho-title').value || '').trim();
    const hoBody = (document.getElementById('adr-lp-ho-body').value || '').trim();
    const dmg = parseInt(document.getElementById('adr-lp-dmg').value, 10) || 0;
    const sent = GrimorioLive.sendLootPush({
      to,
      xp,
      coins: mo > 0 ? { mo, ma: 0, mr: 0 } : null,
      loot: item ? [{ name: item, qty: 1 }] : [],
      handout: (hoTitle || hoBody) ? { title: hoTitle || 'Foglio dal Master', body: hoBody } : null,
      damage: dmg
    });
    if (sent) {
      ev.target.reset();
      Grimorio.showToast('Inviato Live', sent.summary, 'card_giftcard', false);
      render(document.getElementById('view-root'));
    }
  }

  function quickWhisper(clientId, name) {
    const msg = prompt(`Sussurro privato a ${name}:`);
    if (msg && msg.trim()) GrimorioLive.sendChatMessage(msg.trim(), clientId);
  }

  async function render(root) {
    if (!root) return;
    document.title = 'Regia Live — Grimorio Master';
    const st = window.GrimorioRealtime ? GrimorioRealtime.getStatus() : 'offline';
    const online = st === 'online';
    const connecting = st === 'connecting' || st === 'reconnecting';
    const rtErr = window.GrimorioRealtime ? GrimorioRealtime.getError() : '';
    const sess = window.GrimorioRealtime ? GrimorioRealtime.getSession() : null;
    const peers = window.GrimorioRealtime ? GrimorioRealtime.getPeers() : [];
    const playerPeers = peers.filter(p => p.role === 'player');
    const liveSt = window.GrimorioLive ? GrimorioLive.getState() : { liveVitals: {}, rollRequests: [], restRequests: [], lootLog: [] };
    const vitalsList = Object.values(liveSt.liveVitals || {});
    const pendingRests = (liveSt.restRequests || []).filter(r => r.status === 'pending');
    const signals = liveSt.signals || [];
    const endTurns = liveSt.endTurnAlerts || [];
    const allChars = window.GrimorioDB ? await GrimorioDB.getAllCharacters() : [];
    const inviteCode = online ? GrimorioRealtime.encodeInviteCode() : '';
    const joinUrl = online ? GrimorioRealtime.buildJoinUrl() : '';
    const qrPayload = joinUrl || inviteCode;
    const qrSvg = qrPayload && window.GrimorioQR ? GrimorioQR.toSvg(qrPayload, 180) : '';
    const hasLan = !!(window.AndroidBridge && typeof AndroidBridge.startLanServer === 'function');
    const targetOptions = `<option value="all">Tutti al tavolo (${playerPeers.length})</option>` +
      playerPeers.map(p => `<option value="${esc(p.characterId ? 'char:' + p.characterId : p.clientId)}">${esc(p.name)}</option>`).join('');

    root.innerHTML = `
      <div class="stack-md">
        <header class="card card-elevated page-header">
          <div class="header-identity">
            <div class="header-icon-box"><span class="material-symbols-outlined icon-fill">podcasts</span></div>
            <div class="header-meta">
              <h1 class="t-headline-lg c-surface">Regia Live</h1>
              <p class="t-body-sm c-muted">Tavolo condiviso Wi-Fi, richieste di tiro, bottino e atmosfera</p>
            </div>
          </div>
          <div class="header-actions">
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.openDmScreenModal()">Schermo DM 5e</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.openConnectModal()">Stanza</button>
          </div>
        </header>

        <!-- Stanza Wi-Fi / Live -->
        <section class="card stack-sm" style="padding:16px;">
          ${rtErr ? `<div class="sub-panel c-error t-body-sm" role="alert" style="border:1px solid var(--color-error);">${esc(rtErr)}</div>` : ''}
          ${connecting && sess ? `
            <div class="row-between">
              <div>
                <div class="t-label-sm c-muted">CONNESSIONE IN CORSO...</div>
                <div class="t-title-md t-mono-md">${esc(sess.room)}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.disconnectRoom()">Annulla</button>
            </div>
          ` : online && sess ? `
            <div class="row-between">
              <div>
                <div class="t-label-sm c-muted">TAVOLO ATTIVO · ${sess.transport === 'local' ? 'LOCALE' : 'WI-FI LIVE'}</div>
                <div class="t-headline-lg c-primary t-mono-lg">${esc(sess.room)}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.disconnectRoom()">Chiudi</button>
            </div>
            ${qrSvg ? `<div class="qr-box" style="padding:10px;">${qrSvg}<span class="t-label-sm c-muted">Fai inquadrare ai giocatori</span></div>` : ''}
            <div class="invite-code-pill">
              <span class="t-label-sm c-muted">CODICE INVITO RAPIDO</span>
              <code class="t-mono-sm" style="word-break:break-all;">${esc(inviteCode)}</code>
            </div>
            <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="GrimorioLive.shareInvite()">Condividi Invito</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.copyInviteCode()">Copia Codice</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.toggleDrawer()">Chat</button>
            </div>
          ` : `
            <div class="t-title-md">Apri il Tavolo Live in 1 tap</div>
            <p class="t-body-sm c-muted">${hasLan ? 'Questo dispositivo avvierà automaticamente il server Wi-Fi locale: nessun PC richiesto!' : 'Genera subito un codice stanza e QR per far entrare i giocatori.'}</p>
            <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-primary" style="flex:1;min-height:46px;" onclick="GrimorioLive.quickHostRoom()">🎲 Apri Tavolo Wi-Fi</button>
              <button type="button" class="btn btn-secondary" style="min-height:46px;" onclick="GrimorioLive.openConnectModal()">Opzioni</button>
            </div>
          `}
        </section>

        <!-- Strumenti della Sessione -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">Strumenti della Sessione</div>
          <div class="row-wrap" style="gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.openPollCreatorModal()">Sondaggio</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.openShopCreatorModal()">Mercante</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.openTimerModal()">Clessidra</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioCompendium.openTreasureGeneratorModal()">Tesoro</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.openIllustratedHandoutModal()">Foglio / Immagine</button>
          </div>
        </section>

        ${window.GrimorioLive ? GrimorioLive.renderActiveActivitiesBlock() : ''}

        ${(endTurns.length || signals.length) ? `
          <section class="stack-xs">
            ${endTurns.map(et => `
              <div class="signal-alert-card" role="status">
                <div><strong>⏭ ${esc(et.charName)}</strong> ha finito il turno</div>
                <div class="row-xs">
                  <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.advanceTurnFromLive('${esc(et.id)}')">Avanza</button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.dismissEndTurn('${esc(et.id)}')">OK</button>
                </div>
              </div>
            `).join('')}
            ${signals.map(sg => `
              <div class="signal-alert-card" role="status">
                <div><strong>${esc(sg.label)}</strong> · ${esc(sg.charName)}</div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.dismissSignal('${esc(sg.id)}')">OK</button>
              </div>
            `).join('')}
          </section>
        ` : ''}

        ${pendingRests.length ? `
          <section class="card stack-sm" style="padding:16px;border:1px solid var(--color-accent);">
            <div class="t-title-md">Richieste di Riposo (${pendingRests.length})</div>
            ${pendingRests.map(r => `
              <div class="sub-panel row-between" style="flex-wrap:wrap;gap:8px;">
                <div><strong>${esc(r.charName)}</strong> chiede <strong>${esc(r.kind)}</strong></div>
                <div class="row-xs">
                  <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.replyRest('${esc(r.id)}', true)">Approva</button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.replyRest('${esc(r.id)}', false)">Rifiuta</button>
                </div>
              </div>
            `).join('')}
          </section>
        ` : ''}

        <!-- Giocatori Connessi -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <div class="t-title-md">Giocatori Connessi (${playerPeers.length})</div>
            <div class="row-xs">
              <button type="button" class="btn btn-primary btn-sm" ${online ? '' : 'disabled'} onclick="GrimorioLive.requestInitiativeAll()">🎲 Iniziativa</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioApp.navigate('combattimento')">Mappa</button>
            </div>
          </div>
          ${(vitalsList.length || playerPeers.length) ? (vitalsList.length ? vitalsList : playerPeers.map(p => ({ name: p.name, clientId: p.clientId, characterId: p.characterId }))).map(v => `
            <div class="sub-panel stack-xs">
              <div class="row-between">
                <strong>${esc(v.name)}</strong>
                ${v.hp != null ? `<span class="badge t-mono-sm">PF ${v.hp}/${v.maxHp} · CA ${v.ac}</span>` : '<span class="badge">Connesso</span>'}
              </div>
              <div class="row-xs" style="flex-wrap:wrap;">
                ${v.clientId ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmRegia.quickWhisper('${esc(v.clientId)}','${esc(v.name)}')">Sussurra</button>` : ''}
                ${(v.clientId || v.characterId) ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.grantInspirationToPlayer({clientId:'${esc(v.clientId || '')}',characterId:'${esc(v.characterId || '')}',charName:'${esc(v.name)}'})">✨ Ispirazione</button>` : ''}
                ${(v.clientId || v.characterId) ? `<button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.openApplyEffectModal({clientId:'${esc(v.clientId || '')}',characterId:'${esc(v.characterId || '')}',charName:'${esc(v.name)}'})">⚡ Effetto</button>` : ''}
                ${v.characterId ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.requestFullSheet('${esc(v.characterId)}')">Sync Scheda</button>` : ''}
              </div>
            </div>
          `).join('') : '<p class="t-body-sm c-muted">Nessun giocatore ancora collegato.</p>'}
        </section>

        <!-- Tessere Giocatore & Codici Personali (PLR-XXXX) -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">🔑 Schede &amp; Codici Personali (${allChars.length})</div>
          ${allChars.length ? allChars.map(c => `
            <div class="sub-panel row-between" style="gap:8px;">
              <div style="min-width:0;">
                <strong>${esc(c.name)}</strong>
                <div class="row-xs" style="margin-top:3px;flex-wrap:wrap;">
                  <span class="sheet-owner-pill${c.ownerCode ? '' : ' unassigned'}">${c.ownerCode ? `🔑 ${esc(c.ownerCode)}` : 'Non assegnata'}</span>
                  <span class="t-label-sm c-muted t-mono-sm">${esc(c.sheetUid || '')}</span>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioIdentity.openAssignOwnerModal('${esc(c.id)}', () => GrimorioViewDmRegia.render(document.getElementById('view-root')))">Tessera</button>
            </div>
          `).join('') : '<p class="t-body-sm c-muted">Nessuna scheda in archivio.</p>'}
        </section>

        <!-- Richiedi Tiro -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">Richiedi Tiro al Tavolo</div>
          <form onsubmit="GrimorioViewDmRegia.submitRollRequest(event)" class="stack-sm">
            <div class="row-xs">
              <select id="adr-rr-kind" class="input-field" onchange="GrimorioViewDmRegia.onRollKindChange()" style="flex:1;">
                <option value="save">Tiro Salvezza</option>
                <option value="skill">Abilità</option>
                <option value="ability">Caratteristica</option>
                <option value="init">Iniziativa</option>
                <option value="flat">d20 libero</option>
              </select>
              <select id="adr-rr-key" class="input-field" style="flex:1;">
                ${Grimorio.ABILITIES_META.map(a => `<option value="${a.key}">${a.name}</option>`).join('')}
              </select>
            </div>
            <div class="row-xs">
              <input id="adr-rr-dc" type="number" min="1" max="35" placeholder="CD" class="input-field t-mono-sm" style="width:76px;">
              <select id="adr-rr-mode" class="input-field" style="flex:1;">
                <option value="normal">Normale</option>
                <option value="adv">Vantaggio</option>
                <option value="dis">Svantaggio</option>
              </select>
              <label class="row-xs" style="white-space:nowrap;"><input id="adr-rr-secret" type="checkbox" checked> CD 🔒</label>
            </div>
            <select id="adr-rr-to" class="input-field">${targetOptions}</select>
            <input id="adr-rr-title" class="input-field" placeholder="Etichetta opzionale (es. Trappola di fuoco)">
            <button type="submit" class="btn btn-primary btn-full" ${online ? '' : 'disabled'}>Invia Richiesta Tiro</button>
          </form>
          ${(liveSt.rollRequests || []).slice(0, 3).map(req => `
            <div class="sub-panel stack-xs">
              <strong>${esc(req.title)}</strong>
              ${req.results.map(r => `<div class="row-between t-body-sm"><span>${esc(r.charName)}</span><span class="t-mono-sm"><strong>${r.total}</strong> ${esc(r.verdict || '')}</span></div>`).join('') || '<span class="t-body-sm c-muted">In attesa...</span>'}
            </div>
          `).join('')}
        </section>

        <!-- Invia Bottino / PE / Fogli Live -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">Invia Bottino, PE &amp; Fogli</div>
          <form onsubmit="GrimorioViewDmRegia.submitLootPush(event)" class="stack-sm">
            <select id="adr-lp-to" class="input-field">${targetOptions}</select>
            <div class="row-xs">
              <input id="adr-lp-xp" type="number" min="0" placeholder="PE" class="input-field t-mono-sm" style="flex:1;">
              <input id="adr-lp-mo" type="number" min="0" placeholder="MO" class="input-field t-mono-sm" style="flex:1;">
              <input id="adr-lp-dmg" type="number" min="0" placeholder="Danno" class="input-field t-mono-sm" style="flex:1;">
            </div>
            <input id="adr-lp-item" class="input-field" placeholder="Oggetto (es. Pozione di Guarigione)">
            <input id="adr-lp-ho-title" class="input-field" placeholder="Titolo Foglio / Indizio (facoltativo)">
            <textarea id="adr-lp-ho-body" rows="2" class="input-field" placeholder="Testo per i giocatori..."></textarea>
            <button type="submit" class="btn btn-primary btn-full" ${online ? '' : 'disabled'}>Invia Live</button>
          </form>
        </section>

        <!-- Atmosfera -->
        <section class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">Atmosfera &amp; Segnali</div>
          <div class="row-sm" style="flex-wrap:wrap;gap:6px;">
            ${GrimorioLive.AMBIENCE_CUES.map(c => `
              <button type="button" class="btn btn-secondary btn-sm" ${online ? '' : 'disabled'} onclick="GrimorioLive.sendAmbience('${esc(c.id)}')">${esc(c.label)}</button>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  }

  window.GrimorioViewDmRegia = {
    mount: render,
    render,
    onRollKindChange,
    submitRollRequest,
    submitLootPush,
    quickWhisper
  };
})();
