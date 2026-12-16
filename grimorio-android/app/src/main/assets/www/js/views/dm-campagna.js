/* ==========================================================================
   Grimorio Android — Gestione Campagna Master & Distribuzione Ricompense
   ========================================================================== */

(function () {
  async function selectCampaign(id) {
    GrimorioDB.setActiveCampaignId(id);
    render(document.getElementById('view-root'));
  }

  async function saveCampMeta(e) {
    e.preventDefault();
    const camp = await GrimorioDM.ensureDefaultCampaign();
    camp.name = document.getElementById('ac-name').value.trim() || camp.name;
    camp.dmName = document.getElementById('ac-dm').value.trim();
    camp.description = document.getElementById('ac-desc').value.trim();
    await GrimorioDB.saveDmRecord(camp);
    Grimorio.showToast('Salvata', 'Campagna aggiornata', 'check_circle', false);
    render(document.getElementById('view-root'));
  }

  async function createCampaignPrompt() {
    const name = prompt('Nome nuova campagna:');
    if (!name || !name.trim()) return;
    const camp = {
      id: 'camp_' + Date.now().toString(36),
      type: 'campaign',
      name: name.trim(),
      dmName: 'Dungeon Master',
      description: '',
      memberIds: [],
      sessions: [],
      createdAt: new Date().toISOString()
    };
    await GrimorioDB.saveDmRecord(camp);
    GrimorioDB.setActiveCampaignId(camp.id);
    render(document.getElementById('view-root'));
  }

  async function invitePlayers() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const pkt = await GrimorioSync.buildCampaignInvitePacket(camp);
    const encoded = await GrimorioSync.encodePacket(pkt);
    const qrSvg = window.GrimorioQR ? GrimorioQR.toSvg(encoded, { size: 210 }) : '';
    GrimorioApp.openSheet(`Invita in "${camp.name}"`, `
      <div class="stack-md">
        ${qrSvg ? `<div class="qr-box">${qrSvg}</div>` : ''}
        <div class="sync-code-box">${Grimorio.escapeHtml(encoded)}</div>
        <button type="button" class="btn btn-primary" onclick="GrimorioSync.sharePacketText('Invito Campagna', ${JSON.stringify(encoded)})">Condividi Invito</button>
      </div>
    `);
  }

  async function distribute(e) {
    e.preventDefault();
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const totalXp = parseInt(document.getElementById('ad-xp').value, 10) || 0;
    const splitCnt = Math.max(1, parseInt(document.getElementById('ad-split').value, 10) || 1);
    const split = GrimorioDM.splitXp(totalXp, splitCnt);
    const gp = parseInt(document.getElementById('ad-gp').value, 10) || 0;
    const item = (document.getElementById('ad-item').value || '').trim();
    const hTitle = (document.getElementById('ad-ho-title').value || '').trim();
    const hText = (document.getElementById('ad-ho-text').value || '').trim();
    const payload = { targetCharacterId: document.getElementById('ad-target').value };
    if (split.perCharacter > 0) payload.xp = split.perCharacter;
    if (gp > 0 || item) payload.loot = { coins: gp > 0 ? { mo: gp } : {}, items: item ? [{ name: item, qty: 1 }] : [] };
    if (hTitle || hText) payload.handouts = [{ id: 'ho_' + Date.now().toString(36), title: hTitle || 'Handout', text: hText, createdAt: new Date().toISOString() }];
    const pkt = await GrimorioSync.buildMasterPushPacket(camp.id, payload);
    const encoded = await GrimorioSync.encodePacket(pkt);
    const qrSvg = window.GrimorioQR ? GrimorioQR.toSvg(GrimorioSync.splitForQr(encoded, 550)[0], { size: 210 }) : '';
    GrimorioApp.openSheet('Pacchetto Distribuzione', `
      <div class="stack-md">
        <p class="t-body-sm c-muted">${split.perCharacter > 0 ? `+${split.perCharacter} PE a testa (totale ${split.total} ÷ ${split.count}). ` : ''}Filtrato da sanitizeForPlayers().</p>
        ${qrSvg ? `<div class="qr-box">${qrSvg}</div>` : ''}
        <div class="sync-code-box">${Grimorio.escapeHtml(encoded)}</div>
        <button type="button" class="btn btn-primary" onclick="GrimorioSync.sharePacketText('Ricompense Master', ${JSON.stringify(encoded)})">Condividi</button>
      </div>
    `);
  }

  async function render(root) {
    if (!root) return;
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const [campaigns, chars] = await Promise.all([
      GrimorioDB.getDmRecordsByType('campaign'),
      GrimorioDB.getAllCharacters()
    ]);

    root.innerHTML = `
      <div class="stack-md">
        <div class="card stack-sm" style="padding:14px;">
          <div class="row-between" style="gap:8px;flex-wrap:wrap;">
            <select class="input-field" style="flex:1;" onchange="GrimorioViewDmCampagna.selectCampaign(this.value)">
              ${campaigns.map(c => `<option value="${Grimorio.escapeHtml(c.id)}" ${c.id === camp.id ? 'selected' : ''}>${Grimorio.escapeHtml(c.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.createCampaignPrompt()">+ Nuova</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.invitePlayers()">Invita</button>
          </div>
        </div>

        <form class="card stack-sm" style="padding:16px;" onsubmit="GrimorioViewDmCampagna.saveCampMeta(event)">
          <div class="t-title-md">Dettagli Campagna</div>
          <input id="ac-name" class="input-field" value="${Grimorio.escapeHtml(camp.name || '')}" placeholder="Nome Campagna" />
          <input id="ac-dm" class="input-field" value="${Grimorio.escapeHtml(camp.dmName || '')}" placeholder="Nome Master" />
          <textarea id="ac-desc" rows="2" class="textarea-field" placeholder="Descrizione...">${Grimorio.escapeHtml(camp.description || '')}</textarea>
          <button type="submit" class="btn btn-primary btn-sm">Salva</button>
        </form>

        <form class="card stack-sm" style="padding:16px;" onsubmit="GrimorioViewDmCampagna.distribute(event)">
          <div class="t-title-md">Distribuisci PE, Bottino &amp; Handout</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div><label class="t-label-sm">PE Totali</label><input id="ad-xp" type="number" min="0" value="0" class="input-field" /></div>
            <div><label class="t-label-sm">Dividi tra PG</label><input id="ad-split" type="number" min="1" value="${Math.max(1, chars.length)}" class="input-field" /></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <label class="t-label-sm">Destinatario</label>
              <select id="ad-target" class="input-field">
                <option value="*">Tutti i giocatori</option>
                ${chars.map(c => `<option value="${Grimorio.escapeHtml(c.id)}">${Grimorio.escapeHtml(c.name)}</option>`).join('')}
              </select>
            </div>
            <div><label class="t-label-sm">Oro (mo)</label><input id="ad-gp" type="number" min="0" value="0" class="input-field" /></div>
          </div>
          <input id="ad-item" class="input-field" placeholder="Oggetto bottino (opzionale)" />
          <input id="ad-ho-title" class="input-field" placeholder="Titolo Handout (opzionale)" />
          <textarea id="ad-ho-text" rows="2" class="textarea-field" placeholder="Testo handout per i giocatori..."></textarea>
          <button type="submit" class="btn btn-primary btn-sm">Genera Pacchetto Master → Giocatori</button>
        </form>
      </div>
    `;
  }

  window.GrimorioViewDmCampagna = {
    render,
    selectCampaign,
    saveCampMeta,
    createCampaignPrompt,
    invitePlayers,
    distribute
  };
})();
