/* ==========================================================================
   Grimorio Android — Gestione Campagna Master, Sessioni & Distribuzione
   ========================================================================== */

(function () {
  let sessSearch = '';
  let showAllSess = false;

  function setSessSearch(v) { sessSearch = v; render(document.getElementById('view-root')); }
  function toggleAllSess() { showAllSess = !showAllSess; render(document.getElementById('view-root')); }

  async function selectCampaign(id) {
    await GrimorioDB.setActiveCampaignId(id);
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
    await GrimorioDB.setActiveCampaignId(camp.id);
    render(document.getElementById('view-root'));
  }

  async function addSession(e) {
    e.preventDefault();
    const camp = await GrimorioDM.ensureDefaultCampaign();
    camp.sessions = camp.sessions || [];
    camp.sessions.push({
      id: 'sess_' + Date.now().toString(36),
      title: document.getElementById('as-title').value.trim() || `Sessione ${camp.sessions.length + 1}`,
      date: document.getElementById('as-date').value || new Date().toISOString().slice(0, 10),
      summary: document.getElementById('as-summary').value.trim()
    });
    await GrimorioDB.saveDmRecord(camp);
    Grimorio.showToast('Sessione aggiunta', camp.name, 'check_circle', false);
    render(document.getElementById('view-root'));
  }

  async function deleteSession(sessId) {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    camp.sessions = (camp.sessions || []).filter(s => s.id !== sessId);
    await GrimorioDB.saveDmRecord(camp);
    render(document.getElementById('view-root'));
  }

  async function invitePlayers() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const pkt = await GrimorioSync.buildCampaignInvitePacket(camp, camp.dmName || 'Dungeon Master');
    await GrimorioSync.presentPacket(`Invita in "${camp.name}"`, pkt, 'Fai scansionare il QR o condividi il codice con i giocatori.');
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
    const target = document.getElementById('ad-target').value;
    const pkt = await GrimorioSync.buildMasterPushPacket({
      campaignId: camp.id,
      recipient: target === '*' ? 'all' : target,
      xp: split.perCharacter,
      coins: gp > 0 ? { mo: gp } : null,
      loot: item ? [{ name: item, qty: 1 }] : [],
      handout: (hTitle || hText) ? { title: hTitle || 'Handout', body: hText } : null
    });
    await GrimorioSync.presentPacket(
      'Pacchetto Distribuzione',
      pkt,
      `${split.perCharacter > 0 ? `+${split.perCharacter} PE a testa (totale ${split.total} ÷ ${split.count}). ` : ''}Filtrato da sanitizeForPlayers().`
    );
  }

  async function render(root) {
    if (!root) return;
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const [campaigns, chars, npcs, encs, notes] = await Promise.all([
      GrimorioDB.getDmRecordsByType('campaign'),
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getDmRecordsByType('npc'),
      GrimorioDB.getDmRecordsByType('encounter'),
      GrimorioDB.getDmRecordsByType('dmNote')
    ]);
    const cid = camp.id;
    const cntNpc = npcs.filter(x => !x.campaignId || x.campaignId === cid).length;
    const cntEnc = encs.filter(x => !x.campaignId || x.campaignId === cid).length;
    const cntNote = notes.filter(x => !x.campaignId || x.campaignId === cid).length;

    const sq = sessSearch.toLowerCase().trim();
    const allSess = (camp.sessions || []).slice().reverse();
    const filteredSess = allSess.filter(s => !sq || `${s.title} ${s.date} ${s.summary}`.toLowerCase().includes(sq));
    const shownSess = showAllSess ? filteredSess : filteredSess.slice(0, 12);

    root.innerHTML = `
      <div class="stack-md">
        <div class="card stack-xs" style="padding:14px;">
          <div class="row-between" style="gap:8px;flex-wrap:wrap;">
            <select class="input-field" style="flex:1;" onchange="GrimorioViewDmCampagna.selectCampaign(this.value)">
              ${campaigns.map(c => `<option value="${Grimorio.escapeHtml(c.id)}" ${c.id === camp.id ? 'selected' : ''}>${Grimorio.escapeHtml(c.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.createCampaignPrompt()">+ Nuova</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.invitePlayers()">Invita</button>
          </div>
          <div class="t-body-sm c-muted">PNG: <strong>${cntNpc}</strong> · Incontri: <strong>${cntEnc}</strong> · Note DM: <strong>${cntNote}</strong> · Sessioni: <strong>${allSess.length}</strong></div>
        </div>

        <form class="card stack-sm" style="padding:16px;" onsubmit="GrimorioViewDmCampagna.saveCampMeta(event)">
          <div class="t-title-md">Dettagli Campagna</div>
          <input id="ac-name" class="input-field" value="${Grimorio.escapeHtml(camp.name || '')}" placeholder="Nome Campagna" />
          <input id="ac-dm" class="input-field" value="${Grimorio.escapeHtml(camp.dmName || '')}" placeholder="Nome Master" />
          <textarea id="ac-desc" rows="2" class="textarea-field" placeholder="Descrizione...">${Grimorio.escapeHtml(camp.description || '')}</textarea>
          <div class="row-sm">
            <button type="submit" class="btn btn-primary btn-sm">Salva</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.printPage('dm-sessione')">Stampa Riepilogo</button>
          </div>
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

        <div class="card stack-sm" style="padding:16px;">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <div class="t-title-md">Registro Sessioni (${filteredSess.length})</div>
            <input type="text" class="input-field" style="max-width:190px;" placeholder="Cerca sessione..." value="${Grimorio.escapeHtml(sessSearch)}" oninput="GrimorioViewDmCampagna.setSessSearch(this.value)" />
          </div>
          <form class="stack-xs" onsubmit="GrimorioViewDmCampagna.addSession(event)">
            <div style="display:grid;grid-template-columns:1fr 130px;gap:6px;">
              <input id="as-title" required class="input-field" placeholder="Titolo nuova sessione" />
              <input id="as-date" type="date" class="input-field" value="${new Date().toISOString().slice(0, 10)}" />
            </div>
            <textarea id="as-summary" rows="2" class="textarea-field" placeholder="Riepilogo sessione..."></textarea>
            <button type="submit" class="btn btn-primary btn-sm">+ Aggiungi Sessione</button>
          </form>
          <div class="stack-xs">
            ${shownSess.map(s => `
              <div class="card stack-xs" style="padding:10px;background:var(--color-surface-container-low);">
                <div class="row-between">
                  <strong>${Grimorio.escapeHtml(s.title)}</strong>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.deleteSession('${Grimorio.escapeHtml(s.id)}')">✕</button>
                </div>
                <div class="t-body-sm c-muted">${Grimorio.escapeHtml(s.date || '')}</div>
                ${s.summary ? `<div class="t-body-sm" style="white-space:pre-wrap;">${Grimorio.escapeHtml(s.summary)}</div>` : ''}
              </div>
            `).join('') || '<p class="t-body-sm c-muted">Nessuna sessione registrata.</p>'}
          </div>
          ${filteredSess.length > 12 ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.toggleAllSess()">${showAllSess ? 'Mostra solo ultime 12' : `Mostra tutte (${filteredSess.length})`}</button>` : ''}
        </div>
      </div>
    `;
  }

  window.GrimorioViewDmCampagna = {
    render, selectCampaign, saveCampMeta, createCampaignPrompt,
    addSession, deleteSession, setSessSearch, toggleAllSess,
    invitePlayers, distribute
  };
})();
