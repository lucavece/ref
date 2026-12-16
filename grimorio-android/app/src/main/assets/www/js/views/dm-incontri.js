/* ==========================================================================
   Grimorio Android — Costruttore Incontri 5e (Campagna, Ricerca, Paginazione)
   ========================================================================== */

(function () {
  let partyLevels = [3, 3, 3, 3];
  let draftName = 'Nuovo Incontro';
  let draft = [];
  let initializedLevels = false;
  let encSearch = '';
  let encDiff = 'tutte';
  let showAllCamps = false;
  let showAllEncs = false;

  function addMon(id) {
    const ex = draft.find(x => x.monsterId === id);
    if (ex) ex.qty++;
    else draft.push({ monsterId: id, qty: 1 });
    render(document.getElementById('view-root'));
  }
  function stepQty(id, delta) {
    const i = draft.findIndex(x => x.monsterId === id);
    if (i < 0) return;
    draft[i].qty += delta;
    if (draft[i].qty <= 0) draft.splice(i, 1);
    render(document.getElementById('view-root'));
  }
  function setLevels(val) {
    const parsed = val.split(/[,;\s]+/).map(x => parseInt(x, 10)).filter(n => !isNaN(n) && n >= 1 && n <= 20);
    if (parsed.length) partyLevels = parsed;
    render(document.getElementById('view-root'));
  }
  function setName(val) { draftName = val; }
  function setSearch(val) { encSearch = val; render(document.getElementById('view-root')); }
  function setDiff(val) { encDiff = val; render(document.getElementById('view-root')); }
  function toggleAllCamps(v) { showAllCamps = !!v; render(document.getElementById('view-root')); }
  function toggleAllEncs() { showAllEncs = !showAllEncs; render(document.getElementById('view-root')); }

  async function saveEncounter() {
    if (!draft.length) return;
    const monsters = await GrimorioDB.getDmRecordsByType('monster');
    const monMap = new Map(monsters.map(m => [m.id, m]));
    const ev = GrimorioDM.evaluateEncounterDifficulty(partyLevels, draft.map(d => ({ qty: d.qty, xp: (monMap.get(d.monsterId) || {}).xp || 0 })));
    await GrimorioDB.saveDmRecord({
      id: 'enc_' + Date.now().toString(36),
      type: 'encounter',
      campaignId: await GrimorioDB.getActiveCampaignId(),
      name: (draftName || '').trim() || 'Incontro',
      monsters: draft.map(d => {
        const m = monMap.get(d.monsterId) || {};
        return { monsterId: d.monsterId, name: m.name || 'Mostro', qty: d.qty, xp: m.xp || 0, ac: m.ac || 10, hp: m.hp || 10, cr: m.cr || '—' };
      }),
      baseXp: ev.baseXp,
      adjustedXp: ev.adjustedXp,
      difficultyLabel: ev.difficultyLabel
    });
    Grimorio.showToast('Incontro salvato', ev.difficultyLabel, 'check_circle', false);
    render(document.getElementById('view-root'));
  }

  async function deleteEncounter(id) {
    await GrimorioDB.deleteDmRecord(id);
    render(document.getElementById('view-root'));
  }

  async function launch(encId) {
    const [monsters, encounters, chars] = await Promise.all([
      GrimorioDB.getDmRecordsByType('monster'),
      GrimorioDB.getDmRecordsByType('encounter'),
      GrimorioDB.getAllCharacters()
    ]);
    const enc = encId ? encounters.find(e => e.id === encId) : null;
    const list = enc ? enc.monsters : draft.map(d => {
      const m = monsters.find(x => x.id === d.monsterId) || {};
      return { monsterId: d.monsterId, name: m.name || 'Mostro', qty: d.qty, ac: m.ac || 10, hp: m.hp || 10, stats: m.stats, legendaryMax: m.legendaryMax || 0 };
    });
    if (!list.length) return;
    const combat = await GrimorioDB.getCombatState();
    combat.encounterName = enc ? enc.name : draftName;
    combat.round = 1;
    combat.activeTurn = 0;
    const combatants = [];
    chars.forEach(c => {
      const init = 10 + Grimorio.rules.initiativeMod(c);
      combatants.push({
        id: 'cb_pg_' + c.id, name: c.name, role: 'ally', characterId: c.id,
        init, initiative: init, hp: c.vitals.hp, maxHp: c.vitals.maxHp, ac: c.vitals.ac,
        conditions: Array.isArray(c.conditions) ? c.conditions.slice() : [],
        hidden: false, hpVisibility: 'exact', conditionDurations: {}, legendaryMax: 0, legendaryUsed: 0, reactionUsed: false
      });
    });
    list.forEach(item => {
      const full = monsters.find(m => m.id === item.monsterId) || item;
      const dexMod = full.stats ? GrimorioDM.statMod(full.stats.dex) : 0;
      const groupInit = Math.floor(Math.random() * 20) + 1 + dexMod;
      for (let i = 1; i <= (item.qty || 1); i++) {
        combatants.push({
          id: 'cb_mon_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          name: (item.qty || 1) > 1 ? `${full.name} #${i}` : full.name,
          role: 'enemy', statblockId: full.id || '', init: groupInit, initiative: groupInit,
          hp: full.hp || 10, maxHp: full.hp || 10, ac: full.ac || 10, conditions: [],
          hidden: false, hpVisibility: 'descriptor', conditionDurations: {},
          legendaryMax: full.legendaryMax || 0, legendaryUsed: 0, reactionUsed: false
        });
      }
    });
    combatants.sort((a, b) => (b.init || 0) - (a.init || 0));
    combat.combatants = combatants;
    await GrimorioDB.saveCombatState(combat);
    GrimorioApp.navigate('combattimento');
  }

  async function render(root) {
    if (!root) return;
    await GrimorioDM.ensureDefaultMonsters();
    const [monsters, encounters, chars, activeCampId] = await Promise.all([
      GrimorioDB.getDmRecordsByType('monster'),
      GrimorioDB.getDmRecordsByType('encounter'),
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getActiveCampaignId()
    ]);
    if (!initializedLevels && chars.length) {
      partyLevels = chars.map(c => Math.max(1, Math.min(20, parseInt(c.level, 10) || 1)));
      initializedLevels = true;
    }
    const monMap = new Map(monsters.map(m => [m.id, m]));
    const ev = GrimorioDM.evaluateEncounterDifficulty(partyLevels, draft.map(d => ({ qty: d.qty, xp: (monMap.get(d.monsterId) || {}).xp || 0 })));

    const ql = encSearch.toLowerCase().trim();
    const filteredEnc = encounters.filter(e => {
      const campOk = showAllCamps || !e.campaignId || !activeCampId || e.campaignId === activeCampId;
      const diffOk = encDiff === 'tutte' || (e.difficultyLabel || '') === encDiff;
      const qOk = !ql || `${e.name} ${(e.monsters || []).map(x => x.name).join(' ')}`.toLowerCase().includes(ql);
      return campOk && diffOk && qOk;
    }).slice().reverse();
    const shownEnc = showAllEncs ? filteredEnc : filteredEnc.slice(0, 12);

    root.innerHTML = `
      <div class="stack-md">
        <div class="card stack-sm" style="padding:16px;">
          <div class="row-between">
            <div class="t-title-md">Calcolatore 5e</div>
            <span class="diff-badge ${ev.difficultyClass}">${Grimorio.escapeHtml(ev.difficultyLabel)}</span>
          </div>
          <input type="text" class="input-field" value="${Grimorio.escapeHtml(draftName)}" oninput="GrimorioViewDmIncontri.setName(this.value)" placeholder="Nome incontro" />
          <div>
            <label class="t-label-sm">Livelli Party (es. 3, 3, 3, 3)</label>
            <input type="text" class="input-field" value="${partyLevels.join(', ')}" onchange="GrimorioViewDmIncontri.setLevels(this.value)" />
            <div class="t-body-sm c-muted" style="margin-top:4px;">Facile ${ev.thresholds.easy} · Medio ${ev.thresholds.medium} · Difficile ${ev.thresholds.hard} · Letale ${ev.thresholds.deadly} PE</div>
          </div>
          <div class="stack-xs">
            ${draft.map(d => {
              const m = monMap.get(d.monsterId) || { name: 'Mostro', xp: 0 };
              return `
                <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
                  <span><strong>${d.qty}× ${Grimorio.escapeHtml(m.name)}</strong> (${d.qty * (m.xp || 0)} PE)</span>
                  <div class="row-xs">
                    <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmIncontri.stepQty('${Grimorio.escapeHtml(d.monsterId)}', -1)">-</button>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmIncontri.stepQty('${Grimorio.escapeHtml(d.monsterId)}', 1)">+</button>
                  </div>
                </div>
              `;
            }).join('') || '<p class="t-body-sm c-muted">Aggiungi mostri sotto.</p>'}
          </div>
          <div class="t-body-sm">PE Base: <strong>${ev.baseXp}</strong> · Adattati (×${ev.multiplier}): <strong>${ev.adjustedXp}</strong></div>
          <div class="row-sm" style="gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmIncontri.saveEncounter()">Salva</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmIncontri.launch()">⚔️ Avvia</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.printPage('dm-incontro')">Stampa</button>
          </div>
        </div>

        <div class="card stack-xs" style="padding:14px;">
          <div class="t-title-md">Incontri Salvati (${filteredEnc.length})</div>
          <div class="row-sm" style="gap:6px;flex-wrap:wrap;align-items:center;">
            <input type="text" class="input-field" style="flex:1;min-width:140px;" placeholder="Cerca incontro..." value="${Grimorio.escapeHtml(encSearch)}" oninput="GrimorioViewDmIncontri.setSearch(this.value)" />
            <select class="input-field" style="width:auto;" onchange="GrimorioViewDmIncontri.setDiff(this.value)">
              ${['tutte','Banale','Facile','Medio','Difficile','Letale'].map(d => `<option value="${d}" ${encDiff === d ? 'selected' : ''}>${d === 'tutte' ? 'Tutte' : d}</option>`).join('')}
            </select>
            <label class="row-xs t-body-sm"><input type="checkbox" ${showAllCamps ? 'checked' : ''} onchange="GrimorioViewDmIncontri.toggleAllCamps(this.checked)" /> Tutte</label>
          </div>
          ${shownEnc.map(e => `
            <div class="row-between" style="padding:8px;border-radius:8px;background:var(--color-surface-container-low);gap:6px;">
              <div style="min-width:0;"><strong>${Grimorio.escapeHtml(e.name)}</strong><div class="t-body-sm c-muted">${Grimorio.escapeHtml(e.difficultyLabel || '')} · ${e.baseXp || 0} PE</div></div>
              <div class="row-xs">
                <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmIncontri.launch('${Grimorio.escapeHtml(e.id)}')">Avvia</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmIncontri.deleteEncounter('${Grimorio.escapeHtml(e.id)}')">✕</button>
              </div>
            </div>
          `).join('') || '<p class="t-body-sm c-muted">Nessun incontro trovato.</p>'}
          ${filteredEnc.length > 12 ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmIncontri.toggleAllEncs()">${showAllEncs ? 'Mostra solo ultimi 12' : `Mostra tutti (${filteredEnc.length})`}</button>` : ''}
        </div>

        <div class="card stack-xs" style="padding:14px;">
          <div class="t-title-md">Aggiungi Mostri</div>
          ${monsters.map(m => `
            <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
              <span class="t-body-sm"><strong>${Grimorio.escapeHtml(m.name)}</strong> (GS ${Grimorio.escapeHtml(m.cr || '—')}, ${m.xp || 0} PE)</span>
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmIncontri.addMon('${Grimorio.escapeHtml(m.id)}')">+</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  window.GrimorioViewDmIncontri = {
    render, addMon, stepQty, setLevels, setName, setSearch, setDiff,
    toggleAllCamps, toggleAllEncs, saveEncounter, deleteEncounter, launch
  };
})();
