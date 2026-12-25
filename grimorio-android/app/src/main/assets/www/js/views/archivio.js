/* ==========================================================================
   View: Archivio Schede (IndexedDB Manager + JSON Import / Export / Share)
   ========================================================================== */

(function () {
  let rootEl = null;
  let characters = [];
  let activeId = null;
  let searchQuery = '';
  let classFilter = '';
  let sortMode = 'updated';

  async function mount(container) {
    rootEl = container;
    await reload();
  }

  async function reload() {
    [characters, activeId] = await Promise.all([
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getActiveCharacterId()
    ]);
    await GrimorioApp.renderShell();
    render();
  }

  function render() {
    if (!rootEl) return;
    document.title = 'Archivio Schede — Grimorio';
    const isAndroid = !!(window.AndroidBridge && typeof window.AndroidBridge.shareJson === 'function');
    const isMaster = !(window.GrimorioIdentity && GrimorioIdentity.isPlayerContext());
    const classes = [...new Set(characters.map(c => c.className).filter(Boolean))].sort();

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity">
          <div class="header-icon-box"><span class="material-symbols-outlined icon-fill">folder_managed</span></div>
          <div class="header-meta">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Archivio Schede</h1>
              <span class="pill pill-primary-soft t-mono-sm">${characters.length} ${characters.length === 1 ? 'scheda' : 'schede'}</span>
            </div>
            <p class="t-body-sm c-muted">Schede salvate su questo dispositivo • Compatibile con i backup di Grimorio Web</p>
          </div>
        </div>

        <div class="header-actions">
          ${isMaster && window.GrimorioDemoCampaigns ? `
            <button type="button" onclick="GrimorioViewArchivio.handleLoadDemoPack()" class="btn btn-secondary">
              <span class="material-symbols-outlined">auto_stories</span>
              <span>4 Campagne Prova</span>
            </button>
          ` : ''}
          <button type="button" onclick="GrimorioViewArchivio.handleImport()" class="btn btn-secondary">
            <span class="material-symbols-outlined">upload_file</span>
            <span>Carica Backup</span>
          </button>
          <button type="button" onclick="GrimorioViewArchivio.handleBackupDb(false)" class="btn btn-secondary" ${characters.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined">download</span>
            <span>Salva Backup</span>
          </button>
          ${isAndroid ? `
            <button type="button" onclick="GrimorioViewArchivio.handleBackupDb(true)" class="btn btn-secondary" ${characters.length ? '' : 'disabled'}>
              <span class="material-symbols-outlined">share</span>
              <span>Condividi</span>
            </button>
          ` : ''}
          <button type="button" onclick="GrimorioViewArchivio.handleCreateNew()" class="btn btn-primary">
            <span class="material-symbols-outlined">person_add</span>
            <span>Nuova Scheda</span>
          </button>
        </div>
      </header>

      ${characters.length ? `
        <section class="card filter-bar">
          <div class="search-wrap">
            <span class="material-symbols-outlined search-icon">search</span>
            <input type="text" value="${Grimorio.escapeHtml(searchQuery)}" oninput="GrimorioViewArchivio.onSearch(this.value)" placeholder="Cerca per nome, razza o classe..." class="input-field input-search">
          </div>
          <div class="row-wrap">
            <select onchange="GrimorioViewArchivio.onClassChange(this.value)" class="input-field" style="width:auto;min-width:145px;" aria-label="Filtra classe">
              <option value="">Tutte le classi</option>
              ${classes.map(cls => `<option value="${Grimorio.escapeHtml(cls)}" ${classFilter === cls ? 'selected' : ''}>${Grimorio.escapeHtml(cls)}</option>`).join('')}
            </select>
            <select onchange="GrimorioViewArchivio.onSortChange(this.value)" class="input-field" style="width:auto;min-width:145px;" aria-label="Ordina schede">
              <option value="updated" ${sortMode === 'updated' ? 'selected' : ''}>Ultima modifica</option>
              <option value="name" ${sortMode === 'name' ? 'selected' : ''}>Nome (A–Z)</option>
              <option value="level" ${sortMode === 'level' ? 'selected' : ''}>Livello</option>
            </select>
          </div>
        </section>
      ` : ''}

      <div id="archive-grid-wrap"></div>
    `;

    renderGrid();
  }

  function renderGrid() {
    const container = document.getElementById('archive-grid-wrap');
    if (!container) return;
    if (!characters.length) {
      Grimorio.renderNoCharacterState(container, () => reload());
      return;
    }

    const q = (searchQuery || '').toLowerCase().trim();
    let list = characters.filter(c => {
      const hay = `${c.name} ${c.race} ${c.className} ${c.subclass}`.toLowerCase();
      return (!q || hay.includes(q)) && (!classFilter || c.className === classFilter);
    });

    if (sortMode === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
    else if (sortMode === 'level') list.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, 'it'));
    else list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    if (!list.length) {
      container.innerHTML = '<div class="card empty-state t-body-md">Nessuna scheda corrisponde ai filtri.</div>';
      return;
    }

    container.innerHTML = `<section class="grid-archive">` + list.map(c => {
      const isAct = c.id === activeId;
      const pct = c.vitals.maxHp > 0 ? Math.round((c.vitals.hp / c.vitals.maxHp) * 100) : 0;
      const prof = Grimorio.rules.proficiencyBonus(c.level);
      const pp = Grimorio.rules.passivePerception(c);
      const sub = [c.race, c.className + (c.subclass ? ` (${c.subclass})` : '')].filter(Boolean).join(' • ') || 'Scheda personalizzabile';

      return `
        <article class="card card-elevated card-between${isAct ? ' card-active-turn' : ''}" style="gap:12px;">
          <div class="stack-sm">
            <header class="row-start-between">
              <div class="row-sm" style="min-width:0;">
                <img src="${Grimorio.characterPortraitSrc(c)}" alt="" class="portrait">
                <div style="min-width:0;">
                  <div class="row-wrap">
                    <h2 class="t-headline-md c-surface">${Grimorio.escapeHtml(c.name)}</h2>
                    ${isAct ? '<span class="pill pill-sm pill-primary t-label-sm">Attivo</span>' : ''}
                  </div>
                  <p class="t-body-sm c-muted">${Grimorio.escapeHtml(sub)}</p>
                </div>
              </div>
              <span class="pill pill-sm pill-primary-soft t-mono-sm">Liv. ${c.level}</span>
            </header>

            <div class="sub-panel stack-xs">
              <div class="row-between">
                <span class="t-label-sm c-muted">PUNTI FERITA</span>
                <span class="t-mono-sm ${Grimorio.hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp}/${c.vitals.maxHp}</span>
              </div>
              <div class="progress-track"><div class="progress-fill ${Grimorio.hpBarClass(c.vitals.hp, c.vitals.maxHp)}" style="width:${pct}%;"></div></div>
            </div>

            <div class="party-stats-4">
              <div class="stat-mini"><div class="t-label-sm c-muted">CA</div><div class="t-mono-sm">${c.vitals.ac}</div></div>
              <div class="stat-mini"><div class="t-label-sm c-muted">COMP.</div><div class="t-mono-sm c-primary">+${prof}</div></div>
              <div class="stat-mini"><div class="t-label-sm c-muted">PERC.</div><div class="t-mono-sm">${pp}</div></div>
              <div class="stat-mini"><div class="t-label-sm c-muted">INC.</div><div class="t-mono-sm">${(c.spells || []).length}</div></div>
            </div>
          </div>

          <footer class="stack-xs card-footer-line">
            ${!(window.GrimorioIdentity && GrimorioIdentity.isPlayerContext()) ? `
              <div class="row-between" style="flex-wrap:wrap;gap:6px;">
                <span class="sheet-owner-pill${c.ownerCode ? '' : ' unassigned'}">${c.ownerCode ? `🔑 ${Grimorio.escapeHtml(c.ownerCode)}${c.ownerName ? ` · ${Grimorio.escapeHtml(c.ownerName)}` : ''}` : 'Non assegnata'}</span>
                <span class="t-label-sm c-muted t-mono-sm">${Grimorio.escapeHtml(c.sheetUid || '')}</span>
              </div>
            ` : `
              <div class="t-label-sm c-muted t-mono-sm">ID Scheda: ${Grimorio.escapeHtml(c.sheetUid || '')}</div>
            `}
            <div class="t-body-sm c-muted">Aggiornata: ${Grimorio.formatRelativeDate(c.updatedAt)}</div>
            <div class="row-between">
              <div class="row-xs">
                <button type="button" onclick="GrimorioViewArchivio.openCharacter('${c.id}')" class="btn btn-primary btn-sm">
                  <span class="material-symbols-outlined" style="font-size:16px">open_in_new</span>
                  <span>Apri</span>
                </button>
                ${!(window.GrimorioIdentity && GrimorioIdentity.isPlayerContext()) ? `<button type="button" onclick="GrimorioIdentity.openAssignOwnerModal('${c.id}', () => GrimorioViewArchivio.reload())" class="btn btn-secondary btn-sm">🔑 Tessera</button>` : ''}
              </div>
              <div class="row-xs">
                <button type="button" onclick="GrimorioViewArchivio.duplicateCharacter('${c.id}')" class="icon-btn-sm" title="Duplica" aria-label="Duplica"><span class="material-symbols-outlined">content_copy</span></button>
                <button type="button" onclick="GrimorioViewArchivio.exportCharacter('${c.id}')" class="icon-btn-sm" title="Esporta JSON" aria-label="Esporta"><span class="material-symbols-outlined">download</span></button>
                <button type="button" onclick="GrimorioViewArchivio.askDelete('${c.id}')" class="icon-btn-sm icon-btn-danger" title="Elimina" aria-label="Elimina"><span class="material-symbols-outlined">delete</span></button>
              </div>
            </div>
          </footer>
        </article>
      `;
    }).join('') + `</section>`;
  }

  function onSearch(v) { searchQuery = v; renderGrid(); }
  function onClassChange(v) { classFilter = v; renderGrid(); }
  function onSortChange(v) { sortMode = v; renderGrid(); }

  async function openCharacter(id) {
    await GrimorioDB.setActiveCharacterId(id);
    await GrimorioApp.navigate('scheda');
  }

  function handleCreateNew() {
    GrimorioApp.openCreateCharacterModal(async (created) => {
      if (created) await GrimorioApp.navigate('scheda');
      else await reload();
    });
  }

  async function duplicateCharacter(id) {
    const copy = await GrimorioDB.duplicateCharacter(id);
    if (copy) {
      Grimorio.showToast('Scheda Duplicata', copy.name, 'content_copy', false);
      await reload();
    }
  }

  function exportCharacter(id) {
    const c = characters.find(x => x.id === id);
    if (c) {
      GrimorioDB.exportCharacterJson(c, false);
      Grimorio.showToast('Esportazione JSON', `Scheda "${c.name}" pronta`, 'download', false);
    }
  }

  async function handleBackupDb(preferShare = false) {
    if (!characters.length) return;
    await GrimorioDB.exportDatabaseJson(preferShare);
    Grimorio.showToast('Backup Database', `${characters.length} schede esportate`, preferShare ? 'share' : 'download', false);
  }

  function handleImport() {
    Grimorio.triggerJsonImport(() => reload());
  }

  function askDelete(id) {
    const c = characters.find(x => x.id === id);
    if (!c) return;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Elimina Scheda</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <p class="t-body-md c-muted">Vuoi eliminare definitivamente <strong>${Grimorio.escapeHtml(c.name)}</strong> da questo dispositivo? Puoi prima salvare un backup.</p>
      <div class="row-between" style="justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
        <button type="button" class="btn btn-danger" onclick="GrimorioViewArchivio.confirmDelete('${c.id}')">
          <span class="material-symbols-outlined">delete</span>
          <span>Elimina</span>
        </button>
      </div>
    `);
  }

  async function confirmDelete(id) {
    const c = characters.find(x => x.id === id);
    await GrimorioDB.deleteCharacter(id);
    GrimorioApp.closeModal();
    Grimorio.showToast('Scheda Eliminata', c ? c.name : 'Rimossa', 'delete', false);
    await reload();
  }

  async function handleLoadDemoPack() {
    if (!window.GrimorioDemoCampaigns) return;
    const res = await GrimorioDemoCampaigns.loadAllIntoMasterDb();
    Grimorio.showToast('Campagne di Prova', `${res.campaigns} campagne · ${res.players} giocatori · ${res.characters} PG`, 'auto_stories', false);
    await reload();
  }

  window.GrimorioViewArchivio = {
    mount, reload, onSearch, onClassChange, onSortChange, openCharacter, handleCreateNew, handleLoadDemoPack,
    duplicateCharacter, exportCharacter, handleBackupDb, handleImport, askDelete, confirmDelete
  };
})();
