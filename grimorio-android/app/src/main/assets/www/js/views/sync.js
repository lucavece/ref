/* ==========================================================================
   Grimorio Android — Centro Sincronizzazione (Invia / Ricevi / In arrivo)
   ========================================================================== */

(function () {
  let tab = 'send';
  let lastGen = null;

  function setTab(next) {
    tab = next;
    render(document.getElementById('view-root'));
  }

  async function setGenerated(packet) {
    const encoded = await GrimorioSync.encodePacket(packet);
    const chunks = GrimorioSync.splitForQr(encoded, 550);
    lastGen = { packet, encoded, chunks, idx: 0 };
    render(document.getElementById('view-root'));
    Grimorio.showToast('Pacchetto pronto', 'Mostra il QR, condividi il codice o esporta il file', 'qr_code_2', false);
  }

  async function genPlayerSync(mode = 'compact') {
    const c = await GrimorioDB.getActiveCharacter();
    if (!c) return;
    c.syncVersion = (parseInt(c.syncVersion, 10) || 0) + 1;
    c.lastSyncedAt = new Date().toISOString();
    await GrimorioDB.saveCharacter(c);
    await setGenerated(await GrimorioSync.buildPlayerSyncPacket(c, { mode }));
  }

  async function genCampaignInvite() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    await setGenerated(await GrimorioSync.buildCampaignInvitePacket(camp));
  }

  async function genPublicEncounter() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const combat = await GrimorioDB.getCombatState();
    await setGenerated(await GrimorioSync.buildPublicEncounterPacket(camp.id, combat));
  }

  function stepChunk(delta) {
    if (!lastGen) return;
    lastGen.idx = (lastGen.idx + delta + lastGen.chunks.length) % lastGen.chunks.length;
    render(document.getElementById('view-root'));
  }

  async function shareGenerated() {
    if (!lastGen) return;
    await GrimorioSync.sharePacketText('Pacchetto Grimorio', lastGen.encoded);
  }

  function exportGenerated() {
    if (!lastGen) return;
    GrimorioSync.exportPacketFile(lastGen.packet);
  }

  async function importPasted() {
    const ta = document.getElementById('android-sync-paste');
    const raw = (ta ? ta.value : '').trim();
    if (!raw) return;
    const res = await GrimorioSync.receiveExternal(raw, 'paste');
    if (res.ok) {
      if (ta) ta.value = '';
      if (!res.partial) tab = 'inbox';
      render(document.getElementById('view-root'));
    }
  }

  async function importFile(input) {
    const f = input.files && input.files[0];
    if (!f) return;
    const text = await f.text();
    input.value = '';
    const res = await GrimorioSync.receiveExternal(text, 'file');
    if (res.ok) {
      tab = 'inbox';
      render(document.getElementById('view-root'));
    }
  }

  async function applyItem(id) {
    const res = await GrimorioSync.applyInboxPacket(id);
    if (res.ok) {
      Grimorio.showToast('Applicato', res.summary || 'Pacchetto applicato', 'check_circle', false);
      // Haptic alert for Master if a synced player is at 0 HP
      if (GrimorioRoles.getRole() === 'master' && res.character && res.character.vitals && res.character.vitals.hp <= 0) {
        Grimorio.haptic('alert');
      }
      render(document.getElementById('view-root'));
    } else {
      Grimorio.showToast('Errore', res.error || 'Impossibile applicare', 'error', false);
    }
  }

  async function removeItem(id) {
    await GrimorioDB.deleteInboxPacket(id);
    render(document.getElementById('view-root'));
  }

  async function render(root) {
    if (!root) return;
    const role = GrimorioRoles.getRole();
    const isMaster = role === 'master';
    const [activeChar, inbox, chars] = await Promise.all([
      GrimorioDB.getActiveCharacter(),
      GrimorioDB.getAllInboxPackets(),
      GrimorioDB.getAllCharacters()
    ]);
    const pendingCount = inbox.length;
    const charMap = new Map(chars.map(c => [c.id, c]));

    let bodyHtml = '';
    if (tab === 'send') {
      const qrSvg = (lastGen && window.GrimorioQR) ? GrimorioQR.toSvg(lastGen.chunks[lastGen.idx], { size: 210 }) : '';
      bodyHtml = `
        <div class="card stack-md" style="padding:16px;">
          ${!isMaster ? `
            <div class="t-title-md">Invia scheda al Master</div>
            <p class="t-body-sm c-muted">Note private e voci di diario private sono sempre escluse automaticamente.</p>
            ${activeChar ? `
              <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.genPlayerSync('compact')">Sync Rapido QR (${Grimorio.escapeHtml(activeChar.name)})</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.genPlayerSync('full')">Sync Completo</button>
              </div>
            ` : '<p class="c-muted">Nessun personaggio attivo.</p>'}
          ` : `
            <div class="t-title-md">Pacchetti Master → Giocatori</div>
            <p class="t-body-sm c-muted">Ogni pacchetto passa da <code>sanitizeForPlayers()</code> (zero segreti DM).</p>
            <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.genCampaignInvite()">Invita Giocatori</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.genPublicEncounter()">Pubblica Stato Incontro</button>
            </div>
          `}

          ${lastGen ? `
            <div class="qr-box">
              ${qrSvg || '<div class="t-body-sm">Usa codice o file per pacchetti grandi.</div>'}
              ${lastGen.chunks.length > 3 ? `<div class="t-body-sm c-muted" style="text-align:center;">Pacchetto grande (${lastGen.chunks.length} QR): consigliato <strong>Condividi Codice</strong> o <strong>Esporta File</strong>.</div>` : ''}
              ${lastGen.chunks.length > 1 ? `
                <div class="row-sm">
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.stepChunk(-1)">◀</button>
                  <span class="t-label-sm">Parte ${lastGen.idx + 1} di ${lastGen.chunks.length}</span>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.stepChunk(1)">▶</button>
                </div>
              ` : ''}
            </div>
            <div class="sync-code-box">${Grimorio.escapeHtml(lastGen.encoded)}</div>
            <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.shareGenerated()">Condividi Codice</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.exportGenerated()">Esporta File</button>
            </div>
          ` : ''}
        </div>
      `;
    } else if (tab === 'receive') {
      bodyHtml = `
        <div class="card stack-md" style="padding:16px;">
          <div class="t-title-md">Ricevi Pacchetto</div>
          <p class="t-body-sm c-muted">Incolla un codice <code>GRM1:</code> / <code>GRM0:</code> o importa un file <code>.grimorio-pkt.json</code>.</p>
          <textarea id="android-sync-paste" rows="4" class="textarea-field" placeholder="Incolla codice GRM1:..."></textarea>
          <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.importPasted()">Decodifica Codice</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Importa File
              <input type="file" accept=".json,.grimorio-pkt.json,application/json" style="display:none;" onchange="GrimorioViewSync.importFile(this)" />
            </label>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="stack-sm">
          ${inbox.map(pkt => {
            let info = '';
            if (pkt.type === 'player-sync' && pkt.payload && pkt.payload.character) {
              const inc = pkt.payload.character;
              const ex = charMap.get(inc.id);
              const diffs = GrimorioSync.computeCharacterDiff(ex, inc);
              info = `
                <div class="t-body-sm"><strong>${Grimorio.escapeHtml(inc.name)}</strong> (v${inc.syncVersion || 1})</div>
                ${diffs.length ? `
                  <table class="diff-table" style="margin-top:6px;">
                    <thead><tr><th>Campo</th><th>Prima</th><th>Dopo</th></tr></thead>
                    <tbody>${diffs.map(d => `<tr><td>${Grimorio.escapeHtml(d.field || d.label || '')}</td><td class="diff-old">${Grimorio.escapeHtml(d.before)}</td><td class="diff-new">${Grimorio.escapeHtml(d.after)}</td></tr>`).join('')}</tbody>
                  </table>
                ` : '<div class="t-body-sm c-muted">Nessuna differenza.</div>'}
              `;
            } else if (pkt.type === 'campaign-invite') {
              const cname = (pkt.payload && pkt.payload.campaign && pkt.payload.campaign.name) || (pkt.payload && pkt.payload.campaignName) || '';
              info = `<div class="t-body-sm">Invito campagna: <strong>${Grimorio.escapeHtml(cname)}</strong></div>`;
            } else if (pkt.type === 'master-push') {
              info = `<div class="t-body-sm">Aggiornamento Master (PE / Bottino / Handout / Incontro)</div>`;
            }
            return `
              <div class="card stack-xs" style="padding:14px;">
                <div class="row-between">
                  <span class="badge">${Grimorio.escapeHtml(pkt.type || 'packet')}</span>
                </div>
                ${info}
                <div class="row-sm" style="margin-top:6px;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.applyItem('${Grimorio.escapeHtml(pkt.id)}')">Conferma e Applica</button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSync.removeItem('${Grimorio.escapeHtml(pkt.id)}')">Elimina</button>
                </div>
              </div>
            `;
          }).join('') || '<div class="card" style="padding:16px;"><p class="c-muted">Nessun pacchetto in arrivo.</p></div>'}
        </div>
      `;
    }

    root.innerHTML = `
      <div class="stack-md">
        <div class="row-sm" style="gap:6px;">
          <button type="button" class="btn ${tab === 'send' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewSync.setTab('send')">Invia</button>
          <button type="button" class="btn ${tab === 'receive' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewSync.setTab('receive')">Ricevi</button>
          <button type="button" class="btn ${tab === 'inbox' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewSync.setTab('inbox')">In arrivo (${pendingCount})</button>
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  window.GrimorioViewSync = {
    render,
    setTab,
    genPlayerSync,
    genCampaignInvite,
    genPublicEncounter,
    stepChunk,
    shareGenerated,
    exportGenerated,
    importPasted,
    importFile,
    applyItem,
    removeItem
  };
})();
