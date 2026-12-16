/* ==========================================================================
   Grimorio Android — Bestiario & PNG (Modalità Master, Parità Completa)
   ========================================================================== */

(function () {
  let tab = 'monsters';
  let q = '';
  let showAllCamps = false;

  function setTab(next) { tab = next; render(document.getElementById('view-root')); }
  function setSearch(val) { q = val; render(document.getElementById('view-root')); }
  function toggleAllCamps(v) { showAllCamps = !!v; render(document.getElementById('view-root')); }

  function rollAtk(monName, actName, bonus, dmg) {
    Grimorio.rollD20(`${monName}: ${actName}`, parseInt(bonus, 10) || 0);
    if (dmg) setTimeout(() => Grimorio.rollDiceExpression(`${monName}: Danni`, dmg), 250);
  }

  async function openMonsterSheet(id) {
    const m = id ? await GrimorioDB.getDmRecord(id) : null;
    const act = (m && m.actions && m.actions[0]) || {};
    GrimorioApp.openSheet(m ? `Modifica ${m.name}` : 'Nuovo Mostro', `
      <form onsubmit="GrimorioViewDmBestiario.saveMonster(event)" class="stack-sm">
        <input type="hidden" id="am-id" value="${m ? Grimorio.escapeHtml(m.id) : ''}" />
        <input id="am-name" required class="input-field" value="${Grimorio.escapeHtml(m ? m.name : '')}" placeholder="Nome Mostro" />
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <input id="am-cr" class="input-field" value="${Grimorio.escapeHtml(m ? m.cr : '1')}" placeholder="GS" />
          <input id="am-xp" type="number" class="input-field" value="${m ? m.xp : 200}" placeholder="PE" />
          <input id="am-ac" type="number" class="input-field" value="${m ? m.ac : 13}" placeholder="CA" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <input id="am-hp" type="number" class="input-field" value="${m ? m.hp : 20}" placeholder="PF" />
          <input id="am-hpdice" class="input-field" value="${Grimorio.escapeHtml(m ? m.hpDice : '3d8+6')}" placeholder="Dado PF" />
          <input id="am-leg" type="number" min="0" max="5" class="input-field" value="${m ? (m.legendaryMax || 0) : 0}" placeholder="Legg." />
        </div>
        <input id="am-act" class="input-field" value="${Grimorio.escapeHtml(act.name || 'Attacco')}" placeholder="Nome azione principale" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <input id="am-atk" type="number" class="input-field" value="${act.attackBonus != null ? act.attackBonus : 4}" placeholder="Bonus colpire" />
          <input id="am-dmg" class="input-field" value="${Grimorio.escapeHtml(act.damageDice || '1d8+2')}" placeholder="Danni (es. 1d8+2)" />
        </div>
        <button type="submit" class="btn btn-primary">Salva Mostro</button>
      </form>
    `);
  }

  async function saveMonster(e) {
    e.preventDefault();
    const id = document.getElementById('am-id').value || ('mon_' + Date.now().toString(36));
    const existing = await GrimorioDB.getDmRecord(id);
    const campId = await GrimorioDB.getActiveCampaignId();
    await GrimorioDB.saveDmRecord(Object.assign({
      id, type: 'monster', preset: false, campaignId: campId,
      size: 'Media', creatureType: 'Umanoide', speed: '9 m',
      stats: { str: 12, dex: 12, con: 12, int: 10, wis: 10, cha: 10 }
    }, existing || {}, {
      name: document.getElementById('am-name').value.trim(),
      cr: document.getElementById('am-cr').value.trim(),
      xp: parseInt(document.getElementById('am-xp').value, 10) || 0,
      ac: parseInt(document.getElementById('am-ac').value, 10) || 10,
      hp: parseInt(document.getElementById('am-hp').value, 10) || 1,
      hpDice: document.getElementById('am-hpdice').value.trim(),
      legendaryMax: parseInt(document.getElementById('am-leg').value, 10) || 0,
      actions: [{
        name: document.getElementById('am-act').value.trim() || 'Attacco',
        attackBonus: parseInt(document.getElementById('am-atk').value, 10) || 0,
        damageDice: document.getElementById('am-dmg').value.trim() || '1d6',
        damageType: ''
      }]
    }));
    GrimorioApp.closeSheet();
    render(document.getElementById('view-root'));
  }

  async function openNpcSheet(id) {
    const n = id ? await GrimorioDB.getDmRecord(id) : null;
    GrimorioApp.openSheet(n ? `Modifica ${n.name}` : 'Nuovo PNG', `
      <form onsubmit="GrimorioViewDmBestiario.saveNpc(event)" class="stack-sm">
        <input type="hidden" id="an-id" value="${n ? Grimorio.escapeHtml(n.id) : ''}" />
        <input id="an-name" required class="input-field" value="${Grimorio.escapeHtml(n ? n.name : '')}" placeholder="Nome PNG" />
        <input id="an-role" class="input-field" value="${Grimorio.escapeHtml(n ? n.role : '')}" placeholder="Ruolo (es. Locandiere)" />
        <input id="an-fac" class="input-field" value="${Grimorio.escapeHtml(n ? n.faction : '')}" placeholder="Fazione" />
        <input id="an-loc" class="input-field" value="${Grimorio.escapeHtml(n ? n.location : '')}" placeholder="Luogo" />
        <textarea id="an-mot" rows="2" class="textarea-field" placeholder="Motivazioni">${Grimorio.escapeHtml(n ? n.motivations : '')}</textarea>
        <textarea id="an-sec" rows="2" class="textarea-field" placeholder="🔒 Segreti (SOLO MASTER)">${Grimorio.escapeHtml(n ? n.secrets : '')}</textarea>
        <button type="submit" class="btn btn-primary">Salva PNG</button>
      </form>
    `);
  }

  async function saveNpc(e) {
    e.preventDefault();
    const id = document.getElementById('an-id').value || ('npc_' + Date.now().toString(36));
    await GrimorioDB.saveDmRecord({
      id,
      type: 'npc',
      campaignId: await GrimorioDB.getActiveCampaignId(),
      name: document.getElementById('an-name').value.trim(),
      role: document.getElementById('an-role').value.trim(),
      faction: document.getElementById('an-fac').value.trim(),
      location: document.getElementById('an-loc').value.trim(),
      motivations: document.getElementById('an-mot').value.trim(),
      secrets: document.getElementById('an-sec').value.trim()
    });
    GrimorioApp.closeSheet();
    render(document.getElementById('view-root'));
  }

  async function deleteRecord(id) {
    await GrimorioDB.deleteDmRecord(id);
    render(document.getElementById('view-root'));
  }

  async function render(root) {
    if (!root) return;
    await GrimorioDM.ensureDefaultMonsters();
    const [monsters, npcs, activeCampId] = await Promise.all([
      GrimorioDB.getDmRecordsByType('monster'),
      GrimorioDB.getDmRecordsByType('npc'),
      GrimorioDB.getActiveCampaignId()
    ]);
    const ql = q.toLowerCase().trim();

    let listHtml = '';
    if (tab === 'monsters') {
      const list = monsters.filter(m => {
        const campOk = showAllCamps || m.preset || !m.campaignId || !activeCampId || m.campaignId === activeCampId;
        const qOk = !ql || `${m.name} ${m.creatureType} ${m.cr}`.toLowerCase().includes(ql);
        return campOk && qOk;
      });
      listHtml = `
        <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmBestiario.openMonsterSheet()">+ Nuovo Mostro</button>
        ${list.map(m => `
          <div class="card stack-xs" style="padding:14px;">
            <div class="row-between">
              <div>
                <strong>${Grimorio.escapeHtml(m.name)}</strong>
                <div class="t-body-sm c-muted">GS ${Grimorio.escapeHtml(m.cr || '—')} (${m.xp || 0} PE) · CA ${m.ac} · PF ${m.hp}</div>
              </div>
              <div class="row-xs">
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmBestiario.openMonsterSheet('${Grimorio.escapeHtml(m.id)}')">✎</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmBestiario.deleteRecord('${Grimorio.escapeHtml(m.id)}')">✕</button>
              </div>
            </div>
            ${(m.actions || []).map(a => `
              <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
                <span class="t-body-sm"><strong>${Grimorio.escapeHtml(a.name)}</strong> (${a.attackBonus ? `+${a.attackBonus}, ` : ''}${Grimorio.escapeHtml(a.damageDice || '')})</span>
                <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmBestiario.rollAtk('${Grimorio.escapeHtml(m.name)}','${Grimorio.escapeHtml(a.name)}',${a.attackBonus || 0},'${Grimorio.escapeHtml(a.damageDice || '')}')">Tira</button>
              </div>
            `).join('')}
          </div>
        `).join('') || '<p class="c-muted">Nessun mostro trovato.</p>'}
      `;
    } else {
      const list = npcs.filter(n => {
        const campOk = showAllCamps || !n.campaignId || !activeCampId || n.campaignId === activeCampId;
        const qOk = !ql || `${n.name} ${n.role} ${n.faction} ${n.location}`.toLowerCase().includes(ql);
        return campOk && qOk;
      });
      listHtml = `
        <div class="row-sm">
          <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmBestiario.openNpcSheet()">+ Nuovo PNG</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.printPage('dm-png')">Stampa PNG</button>
        </div>
        ${list.map(n => `
          <div class="card stack-xs" style="padding:14px;">
            <div class="row-between">
              <div><strong>${Grimorio.escapeHtml(n.name)}</strong> <span class="t-body-sm c-muted">${Grimorio.escapeHtml(n.role || '')}</span></div>
              <div class="row-xs">
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmBestiario.openNpcSheet('${Grimorio.escapeHtml(n.id)}')">✎</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmBestiario.deleteRecord('${Grimorio.escapeHtml(n.id)}')">✕</button>
              </div>
            </div>
            <div class="t-body-sm c-muted">${Grimorio.escapeHtml([n.faction, n.location].filter(Boolean).join(' · '))}</div>
            ${n.motivations ? `<div class="t-body-sm">${Grimorio.escapeHtml(n.motivations)}</div>` : ''}
            ${n.secrets ? `<div class="dm-secret-box t-body-sm"><strong>🔒 Segreti DM:</strong> ${Grimorio.escapeHtml(n.secrets)}</div>` : ''}
          </div>
        `).join('') || '<p class="c-muted">Nessun PNG nella campagna attiva.</p>'}
      `;
    }

    root.innerHTML = `
      <div class="stack-md">
        <div class="row-sm" style="gap:6px;">
          <button type="button" class="btn ${tab === 'monsters' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewDmBestiario.setTab('monsters')">Bestiario (${monsters.length})</button>
          <button type="button" class="btn ${tab === 'npcs' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewDmBestiario.setTab('npcs')">PNG (${npcs.length})</button>
        </div>
        <div class="row-sm" style="gap:8px;align-items:center;">
          <input type="text" class="input-field" style="flex:1;" placeholder="Cerca..." value="${Grimorio.escapeHtml(q)}" oninput="GrimorioViewDmBestiario.setSearch(this.value)" />
          <label class="row-xs t-body-sm"><input type="checkbox" ${showAllCamps ? 'checked' : ''} onchange="GrimorioViewDmBestiario.toggleAllCamps(this.checked)" /> Tutte</label>
        </div>
        <div class="stack-sm">${listHtml}</div>
      </div>
    `;
  }

  window.GrimorioViewDmBestiario = {
    render, setTab, setSearch, toggleAllCamps, rollAtk,
    openMonsterSheet, saveMonster, openNpcSheet, saveNpc, deleteRecord
  };
})();
