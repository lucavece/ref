/* ==========================================================================
   Grimorio Android — Bestiario & PNG (Modalità Master)
   ========================================================================== */

(function () {
  let tab = 'monsters';
  let q = '';

  function setTab(next) {
    tab = next;
    render(document.getElementById('view-root'));
  }

  function setSearch(val) {
    q = val;
    render(document.getElementById('view-root'));
  }

  function rollAtk(monName, actName, bonus, dmg) {
    Grimorio.rollD20(`${monName}: ${actName}`, parseInt(bonus, 10) || 0);
    if (dmg) setTimeout(() => Grimorio.rollDiceExpression(`${monName}: Danni`, dmg), 250);
  }

  function openNewNpcSheet() {
    GrimorioApp.openSheet('Nuovo PNG', `
      <form onsubmit="GrimorioViewDmBestiario.saveNpc(event)" class="stack-sm">
        <input id="an-name" required class="input-field" placeholder="Nome PNG" />
        <input id="an-role" class="input-field" placeholder="Ruolo (es. Locandiere)" />
        <input id="an-fac" class="input-field" placeholder="Fazione" />
        <input id="an-loc" class="input-field" placeholder="Luogo" />
        <textarea id="an-mot" rows="2" class="textarea-field" placeholder="Motivazioni"></textarea>
        <textarea id="an-sec" rows="2" class="textarea-field" placeholder="🔒 Segreti (SOLO MASTER)"></textarea>
        <button type="submit" class="btn btn-primary">Salva PNG</button>
      </form>
    `);
  }

  async function saveNpc(e) {
    e.preventDefault();
    await GrimorioDB.saveDmRecord({
      id: 'npc_' + Date.now().toString(36),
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
    const [monsters, npcs] = await Promise.all([
      GrimorioDB.getDmRecordsByType('monster'),
      GrimorioDB.getDmRecordsByType('npc')
    ]);
    const ql = q.toLowerCase().trim();

    let listHtml = '';
    if (tab === 'monsters') {
      const list = monsters.filter(m => !ql || `${m.name} ${m.creatureType} ${m.cr}`.toLowerCase().includes(ql));
      listHtml = list.map(m => `
        <div class="card stack-xs" style="padding:14px;">
          <div class="row-between">
            <div>
              <strong>${Grimorio.escapeHtml(m.name)}</strong>
              <div class="t-body-sm c-muted">GS ${Grimorio.escapeHtml(m.cr || '—')} (${m.xp || 0} PE) · CA ${m.ac} · PF ${m.hp}</div>
            </div>
            <button type="button" class="badge" onclick="Grimorio.rollDiceExpression('PF ${Grimorio.escapeHtml(m.name)}', '${Grimorio.escapeHtml(m.hpDice || '1d8')}')">${Grimorio.escapeHtml(m.hpDice || 'PF')}</button>
          </div>
          ${(m.actions || []).map(a => `
            <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
              <span class="t-body-sm"><strong>${Grimorio.escapeHtml(a.name)}</strong> (${a.attackBonus ? `+${a.attackBonus}, ` : ''}${Grimorio.escapeHtml(a.damageDice || '')})</span>
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmBestiario.rollAtk('${Grimorio.escapeHtml(m.name)}','${Grimorio.escapeHtml(a.name)}',${a.attackBonus || 0},'${Grimorio.escapeHtml(a.damageDice || '')}')">Tira</button>
            </div>
          `).join('')}
        </div>
      `).join('') || '<p class="c-muted">Nessun mostro trovato.</p>';
    } else {
      const list = npcs.filter(n => !ql || `${n.name} ${n.role} ${n.faction} ${n.location}`.toLowerCase().includes(ql));
      listHtml = `
        <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmBestiario.openNewNpcSheet()">+ Nuovo PNG</button>
        ${list.map(n => `
          <div class="card stack-xs" style="padding:14px;">
            <div class="row-between">
              <div><strong>${Grimorio.escapeHtml(n.name)}</strong> <span class="t-body-sm c-muted">${Grimorio.escapeHtml(n.role || '')}</span></div>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmBestiario.deleteRecord('${Grimorio.escapeHtml(n.id)}')">✕</button>
            </div>
            <div class="t-body-sm c-muted">${Grimorio.escapeHtml([n.faction, n.location].filter(Boolean).join(' · '))}</div>
            ${n.motivations ? `<div class="t-body-sm">${Grimorio.escapeHtml(n.motivations)}</div>` : ''}
            ${n.secrets ? `<div class="dm-secret-box t-body-sm"><strong>🔒 Segreti DM:</strong> ${Grimorio.escapeHtml(n.secrets)}</div>` : ''}
          </div>
        `).join('') || '<p class="c-muted">Nessun PNG creato.</p>'}
      `;
    }

    root.innerHTML = `
      <div class="stack-md">
        <div class="row-sm" style="gap:6px;">
          <button type="button" class="btn ${tab === 'monsters' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewDmBestiario.setTab('monsters')">Bestiario (${monsters.length})</button>
          <button type="button" class="btn ${tab === 'npcs' ? 'btn-primary' : 'btn-secondary'} btn-sm" style="flex:1;" onclick="GrimorioViewDmBestiario.setTab('npcs')">PNG (${npcs.length})</button>
        </div>
        <input type="text" class="input-field" placeholder="Cerca..." value="${Grimorio.escapeHtml(q)}" oninput="GrimorioViewDmBestiario.setSearch(this.value)" />
        <div class="stack-sm">${listHtml}</div>
      </div>
    `;
  }

  window.GrimorioViewDmBestiario = { render, setTab, setSearch, rollAtk, openNewNpcSheet, saveNpc, deleteRecord };
})();
