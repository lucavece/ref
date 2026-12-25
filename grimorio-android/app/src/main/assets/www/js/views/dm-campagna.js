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

  async function loadDemoAll() {
    if (!window.GrimorioDemoCampaigns) return;
    const res = await GrimorioDemoCampaigns.loadAllIntoMasterDb();
    Grimorio.showToast('Campagne di Prova', `${res.campaigns} campagne · ${res.players} giocatori · ${res.characters} PG`, 'auto_stories', false);
    if (window.GrimorioApp) await GrimorioApp.renderShell();
    render(document.getElementById('view-root'));
  }

  async function syncPartyToActive() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    if (!camp || !window.GrimorioDemoCampaigns) return;
    const list = await GrimorioDemoCampaigns.syncPartyToCampaign(camp.id);
    if (!list.length) { Grimorio.showToast('Nessun PG', 'Nessun PG collegato a questa campagna.', 'info', false); return; }
    Grimorio.showToast('Party Attivato', `${list.length} PG di "${camp.name}" pronti in Party!`, 'groups', false);
    if (window.GrimorioApp) await GrimorioApp.renderShell();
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
      handout: (hTitle || hText) ? { title: hTitle || 'Foglio dal Master', body: hText } : null
    });
    await GrimorioSync.presentPacket(
      'Pacchetto Distribuzione',
      pkt,
      `${split.perCharacter > 0 ? `+${split.perCharacter} PE a testa (totale ${split.total} ÷ ${split.count}). ` : ''}Le tue note segrete restano protette.`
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
    const campChars = chars.filter(c => c.campaignId === camp.id);

    root.innerHTML = `
      <div class="stack-md">
        <div class="card stack-xs" style="padding:14px;">
          <div class="row-between" style="gap:8px;flex-wrap:wrap;">
            <select class="input-field" style="flex:1;min-width:180px;" onchange="GrimorioViewDmCampagna.selectCampaign(this.value)">
              ${campaigns.map(c => `<option value="${Grimorio.escapeHtml(c.id)}" ${c.id === camp.id ? 'selected' : ''}>${Grimorio.escapeHtml(c.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.loadDemoAll()">4 Campagne Prova</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmCampagna.createCampaignPrompt()">+ Nuova</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.invitePlayers()">Invita</button>
          </div>
          <div class="t-body-sm c-muted">PG: <strong>${campChars.length}</strong> · PNG: <strong>${cntNpc}</strong> · Incontri: <strong>${cntEnc}</strong> · Note DM: <strong>${cntNote}</strong> · Sessioni: <strong>${allSess.length}</strong></div>
        </div>

        <div class="card stack-sm" style="padding:14px;">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <div class="t-title-md">Avventurieri (${campChars.length})</div>
            ${campChars.length ? `<button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.syncPartyToActive()">Attiva Party Live</button>` : `<button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.loadDemoAll()">Carica 15 PG Prova</button>`}
          </div>
          ${campChars.length ? campChars.map(c => `
            <div class="sub-panel row-between" style="gap:8px;flex-wrap:wrap;">
              <div style="min-width:0;">
                <strong>${Grimorio.escapeHtml(c.name)}</strong> <span class="t-body-sm c-muted">${Grimorio.escapeHtml(c.className)} Liv. ${c.level}</span>
                <div class="row-xs" style="margin-top:3px;flex-wrap:wrap;">
                  <span class="sheet-owner-pill${c.ownerCode ? '' : ' unassigned'}">${c.ownerCode ? `🔑 ${Grimorio.escapeHtml(c.ownerCode)}${c.ownerName ? ` · ${Grimorio.escapeHtml(c.ownerName)}` : ''}` : 'Non assegnata'}</span>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioIdentity.openAssignOwnerModal('${Grimorio.escapeHtml(c.id)}', () => GrimorioViewDmCampagna.render(document.getElementById('view-root')))">🔑 Tessera</button>
            </div>
          `).join('') : '<p class="t-body-sm c-muted">Nessun PG collegato a questa campagna.</p>'}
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
          <div class="t-title-md">Distribuisci PE, Bottino &amp; Fogli</div>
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
          <input id="ad-ho-title" class="input-field" placeholder="Titolo foglio o indizio (facoltativo)" />
          <textarea id="ad-ho-text" rows="2" class="textarea-field" placeholder="Testo per i giocatori..."></textarea>
          <button type="submit" class="btn btn-primary btn-sm">Genera Pacchetto Master → Giocatori</button>
        </form>

        <div class="card stack-sm" style="padding:16px;">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <div class="t-title-md">Bacheca Missioni (${(camp.quests || []).length})</div>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmCampagna.syncQuests()">Sincronizza ai Giocatori</button>
          </div>
          <form class="stack-xs" onsubmit="GrimorioViewDmCampagna.addQuest(event)">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <input id="aq-title" required class="input-field" placeholder="Titolo missione *" />
              <input id="aq-giver" class="input-field" placeholder="Committente" />
            </div>
            <textarea id="aq-summary" rows="2" class="textarea-field" placeholder="Descrizione pubblica..."></textarea>
            <textarea id="aq-objs" rows="2" class="textarea-field" placeholder="Obiettivi (uno per riga)..."></textarea>
            <input id="aq-secret" class="input-field" placeholder="🔒 Nota segreta DM (mai condivisa)" />
            <button type="submit" class="btn btn-secondary btn-sm">+ Aggiungi Missione</button>
          </form>
          ${(camp.quests || []).map(q => `
            <div class="sub-panel row-between" style="gap:8px;align-items:flex-start;">
              <div>
                <strong>${Grimorio.escapeHtml(q.title)}</strong>
                ${q.summary ? `<div class="t-body-sm c-muted">${Grimorio.escapeHtml(q.summary)}</div>` : ''}
                ${q.dmSecretNote ? `<div class="t-body-sm c-warning">🔒 ${Grimorio.escapeHtml(q.dmSecretNote)}</div>` : ''}
              </div>
              <button type="button" class="btn btn-secondary btn-xs" onclick="GrimorioViewDmCampagna.deleteQuest('${Grimorio.escapeHtml(q.id)}')">✕</button>
            </div>
          `).join('') || '<p class="t-body-sm c-muted">Nessuna missione registrata.</p>'}
        </div>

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

  async function addQuest(ev) {
    ev.preventDefault();
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const title = (document.getElementById('aq-title')?.value || '').trim();
    if (!title) return;
    camp.quests = camp.quests || [];
    camp.quests.unshift({
      id: GrimorioDB.uid('qst'),
      title,
      giver: (document.getElementById('aq-giver')?.value || '').trim(),
      status: 'attiva',
      summary: (document.getElementById('aq-summary')?.value || '').trim(),
      objectives: (document.getElementById('aq-objs')?.value || '').split('\n').map(l => l.trim()).filter(Boolean).map(text => ({ text, done: false })),
      dmSecretNote: (document.getElementById('aq-secret')?.value || '').trim()
    });
    await GrimorioDB.saveDmRecord(camp);
    render(document.getElementById('view-root'));
  }

  async function syncQuests() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    if (window.GrimorioLive) await GrimorioLive.publishQuests(camp.quests || []);
  }

  async function deleteQuest(qId) {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    camp.quests = (camp.quests || []).filter(q => q.id !== qId);
    await GrimorioDB.saveDmRecord(camp);
    render(document.getElementById('view-root'));
  }

  window.GrimorioViewDmCampagna = {
    render, selectCampaign, loadDemoAll, syncPartyToActive, saveCampMeta, createCampaignPrompt,
    addSession, deleteSession, setSessSearch, toggleAllSess,
    addQuest, syncQuests, deleteQuest,
    invitePlayers, distribute
  };
})();
