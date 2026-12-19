/* ==========================================================================
   View: Diario di Sessione (Mobile Bottom-Sheet Detail + Tablet Split View)
   ========================================================================== */

(function () {
  let rootEl = null;
  let char = null;
  let selectedEntryId = null;
  let currentFilter = 'tutti';
  let searchQuery = '';

  async function persist() { char = await GrimorioDB.saveCharacter(char); }

  let syncedQuests = [];
  async function mount(container) {
    rootEl = container;
    [char, syncedQuests] = await Promise.all([
      GrimorioDB.getActiveCharacter(),
      GrimorioDB.getPublicQuests ? GrimorioDB.getPublicQuests() : Promise.resolve([])
    ]);
    selectedEntryId = char?.journal?.[0]?.id || null;
    render();
  }

  function badgeStyleFor(cat) {
    if (cat === 'missione') return 'pill pill-sm pill-warning t-label-sm';
    if (cat === 'png') return 'pill pill-sm pill-success t-label-sm';
    return 'tag tag-primary-soft t-mono-sm';
  }

  function render() {
    if (!rootEl) return;
    if (!char) {
      document.title = 'Diario di Sessione — Grimorio';
      Grimorio.renderNoCharacterState(rootEl, () => GrimorioApp.refreshCurrentView());
      return;
    }

    document.title = `Diario — ${char.name} | Grimorio`;
    const entries = char.journal || [];
    const sessions = entries.filter(e => e.category === 'sessione').length;
    const quests = entries.filter(e => e.category === 'missione').length;
    const npcs = entries.filter(e => e.category === 'png').length;

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity">
          <img src="${Grimorio.characterPortraitSrc(char)}" alt="${Grimorio.escapeHtml(char.name)}" class="portrait">
          <div class="header-meta">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Diario di Sessione</h1>
              <span class="pill pill-primary-soft t-mono-sm">${Grimorio.escapeHtml(char.name)}</span>
            </div>
            <p class="t-body-sm c-muted">Cronaca, missioni, indizi e PNG annotati</p>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" onclick="Grimorio.printPage('diario')" class="btn btn-secondary">
            <span class="material-symbols-outlined">print</span>
            <span>Stampa</span>
          </button>
          <button type="button" onclick="GrimorioViewDiario.openNoteModal()" class="btn btn-primary">
            <span class="material-symbols-outlined">edit_note</span>
            <span>Nuova Nota</span>
          </button>
        </div>
      </header>

      <section class="grid-metrics-4">
        <article class="card card-between"><span class="t-label-sm c-muted">SESSIONI</span><span class="t-mono-lg c-primary">${sessions}</span></article>
        <article class="card card-between"><span class="t-label-sm c-muted">MISSIONI</span><span class="t-mono-lg c-surface">${quests}</span></article>
        <article class="card card-between"><span class="t-label-sm c-muted">PNG &amp; FAZ.</span><span class="t-mono-lg c-surface">${npcs}</span></article>
        <article class="card card-between"><span class="t-label-sm c-muted">TOTALE VOCI</span><span class="t-mono-lg c-primary">${entries.length}</span></article>
      </section>

      ${window.GrimorioLive ? GrimorioLive.renderPublicQuestsCard(syncedQuests) : ''}

      <section class="card filter-bar">
        <div class="search-wrap">
          <span class="material-symbols-outlined search-icon">search</span>
          <input type="text" value="${Grimorio.escapeHtml(searchQuery)}" oninput="GrimorioViewDiario.onSearch(this.value)" placeholder="Cerca negli appunti, missioni o PNG..." class="input-field input-search">
        </div>
        <div class="chips-scroll">
          ${[
            { k: 'tutti', l: 'Tutti' },
            { k: 'sessione', l: 'Sessioni' },
            { k: 'missione', l: 'Missioni' },
            { k: 'png', l: 'PNG & Fazioni' }
          ].map(f => `<button type="button" data-entry-filter="${f.k}" onclick="GrimorioViewDiario.setFilter('${f.k}')" aria-pressed="${currentFilter === f.k}" class="chip-filter">${f.l}</button>`).join('')}
        </div>
      </section>

      <div class="grid-master-detail">
        <div class="stack-sm" id="entries-list"></div>
        <aside class="tablet-inspector card card-elevated stack-md" id="entry-inspector"></aside>
      </div>
    `;

    renderListAndInspector();
  }

  function buildInspectorHtml(e, inSheet = false) {
    if (!e) return '<div class="empty-state t-body-md">Seleziona o crea una voce di diario.</div>';
    const clues = e.clues || [];
    const done = clues.filter(c => c.done).length;
    const catMeta = { sessione: 'CRONACA DI SESSIONE', missione: 'MISSIONE', png: 'PNG & FAZIONI' }[e.category] || 'DIARIO';
    const noteInputId = inSheet ? 'quick-note-sheet' : 'quick-note-tablet';
    const clueInputId = inSheet ? 'new-clue-sheet' : 'new-clue-tablet';

    return `
      <header class="stack-xs">
        <div class="row-between">
          <span class="t-label-sm c-primary">${catMeta}${e.dateLabel ? ` • ${Grimorio.escapeHtml(e.dateLabel.toUpperCase())}` : ''}</span>
          <div class="row-xs">
            <button type="button" onclick="GrimorioViewDiario.openNoteModal('${e.id}')" class="icon-btn-sm" aria-label="Modifica"><span class="material-symbols-outlined">edit</span></button>
            <button type="button" onclick="GrimorioViewDiario.deleteEntry('${e.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Elimina"><span class="material-symbols-outlined">delete</span></button>
            ${inSheet ? '<button type="button" onclick="GrimorioApp.closeSheet()" class="icon-btn-sm" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>' : ''}
          </div>
        </div>
        <h2 class="t-headline-lg c-surface">${Grimorio.escapeHtml(e.title)}</h2>
      </header>

      <div class="stack-md">
        <p class="t-body-md c-surface" style="white-space:pre-line;">${Grimorio.escapeHtml(e.body)}</p>

        <div class="sub-panel stack-sm">
          <div class="row-between">
            <span class="t-label-sm c-primary">INDIZI E OBIETTIVI</span>
            <span class="t-mono-sm c-muted">${clues.length ? `${done}/${clues.length}` : '0'}</span>
          </div>
          <div class="stack-xs">
            ${clues.map((c, idx) => `
              <div class="row-between">
                <label class="check-row t-body-sm c-surface" style="flex:1;">
                  <input type="checkbox" ${c.done ? 'checked' : ''} onchange="GrimorioViewDiario.toggleClue(${idx}, ${inSheet})">
                  <span style="${c.done ? 'text-decoration:line-through;opacity:0.65;' : ''}">${Grimorio.escapeHtml(c.text)}</span>
                </label>
                <button type="button" onclick="GrimorioViewDiario.removeClue(${idx}, ${inSheet})" class="icon-btn-sm icon-btn-danger" aria-label="Rimuovi"><span class="material-symbols-outlined" style="font-size:16px">close</span></button>
              </div>
            `).join('')}
          </div>
          <div class="row-xs">
            <input id="${clueInputId}" type="text" placeholder="Nuovo indizio o obiettivo..." class="input-field" onkeydown="if(event.key==='Enter'){event.preventDefault();GrimorioViewDiario.addClue('${clueInputId}', ${inSheet});}">
            <button type="button" onclick="GrimorioViewDiario.addClue('${clueInputId}', ${inSheet})" class="btn btn-secondary btn-sm">Aggiungi</button>
          </div>
        </div>

        <div class="stack-xs">
          <label for="${noteInputId}" class="t-label-sm c-muted">APPUNTO PERSONALE</label>
          <textarea id="${noteInputId}" class="textarea-field" placeholder="Annotazioni personali...">${Grimorio.escapeHtml(e.note || '')}</textarea>
        </div>
      </div>

      <footer>
        <button type="button" onclick="GrimorioViewDiario.saveNote('${noteInputId}')" class="btn btn-primary btn-full">
          <span class="material-symbols-outlined">save</span>
          <span>Salva Appunto</span>
        </button>
      </footer>
    `;
  }

  function renderListAndInspector() {
    const q = (searchQuery || '').toLowerCase().trim();
    const entries = char.journal || [];
    const filtered = entries.filter(e => {
      const txt = `${e.title} ${e.body} ${e.note} ${e.badge} ${e.dateLabel}`.toLowerCase();
      return (!q || txt.includes(q)) && (currentFilter === 'tutti' || e.category === currentFilter);
    });

    const listEl = document.getElementById('entries-list');
    if (!entries.length) {
      listEl.innerHTML = `<div class="card empty-state stack-sm" style="align-items:center;"><p class="t-body-md">Il diario di ${Grimorio.escapeHtml(char.name)} è vuoto.</p><button type="button" onclick="GrimorioViewDiario.openNoteModal()" class="btn btn-primary btn-sm">+ Scrivi la prima Nota</button></div>`;
    } else if (!filtered.length) {
      listEl.innerHTML = '<div class="card empty-state t-body-md">Nessuna voce corrisponde ai filtri.</div>';
    } else {
      if (!filtered.some(e => e.id === selectedEntryId)) selectedEntryId = filtered[0].id;
      listEl.innerHTML = filtered.map(e => {
        const clues = e.clues || [];
        const done = clues.filter(c => c.done).length;
        const rightMeta = clues.length
          ? `<span class="t-mono-sm c-primary" style="white-space:nowrap;">${done}/${clues.length}</span>`
          : `<span class="t-body-sm c-muted" style="white-space:nowrap;">${Grimorio.escapeHtml(e.dateLabel || '')}</span>`;
        const excerpt = e.body.length > 120 ? e.body.slice(0, 117) + '...' : e.body;
        return `
          <article role="button" tabindex="0" onclick="GrimorioViewDiario.selectEntry('${e.id}')" class="card card-selectable stack-xs${e.id === selectedEntryId ? ' selected' : ''}">
            <header class="row-between">
              <div class="row-wrap">
                <span class="${badgeStyleFor(e.category)}">${Grimorio.escapeHtml(e.badge || e.category)}</span>
                <h2 class="t-title-md c-surface">${Grimorio.escapeHtml(e.title)}</h2>
              </div>
              ${rightMeta}
            </header>
            <p class="t-body-sm c-muted">${Grimorio.escapeHtml(excerpt)}</p>
          </article>
        `;
      }).join('');
    }

    const insp = document.getElementById('entry-inspector');
    if (insp) insp.innerHTML = buildInspectorHtml(entries.find(x => x.id === selectedEntryId), false);
  }

  function selectEntry(id) {
    selectedEntryId = id;
    renderListAndInspector();
    if (GrimorioApp.isMobileViewport()) {
      const e = char.journal.find(x => x.id === id);
      if (e) GrimorioApp.openSheet(buildInspectorHtml(e, true));
    }
  }

  function onSearch(v) { searchQuery = v; renderListAndInspector(); }
  function setFilter(f) {
    currentFilter = f;
    document.querySelectorAll('[data-entry-filter]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.entryFilter === f));
    });
    renderListAndInspector();
    GrimorioApp.animateSwap(document.getElementById('entries-list'));
  }

  function openNoteModal(entryId = null) {
    GrimorioApp.closeSheet();
    const e = entryId ? char.journal.find(x => x.id === entryId) : null;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">${e ? 'Modifica Voce' : 'Nuova Voce di Diario'}</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-note-form" class="stack-md">
        <input type="hidden" id="nt-id" value="${e ? e.id : ''}">
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">CATEGORIA</label><select id="nt-cat" class="input-field"><option value="sessione" ${e?.category === 'sessione' ? 'selected' : ''}>Cronaca Sessione</option><option value="missione" ${e?.category === 'missione' ? 'selected' : ''}>Missione</option><option value="png" ${e?.category === 'png' ? 'selected' : ''}>PNG &amp; Fazioni</option></select></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">ETICHETTA</label><input id="nt-badge" type="text" value="${Grimorio.escapeHtml(e?.badge || '')}" placeholder="Sessione 1..." class="input-field"></div>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">TITOLO *</label><input id="nt-title" type="text" required value="${Grimorio.escapeHtml(e?.title || '')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">DATA / LUOGO</label><input id="nt-date" type="text" value="${Grimorio.escapeHtml(e?.dateLabel || '')}" placeholder="Giorno 1 • Taverna" class="input-field"></div>
        </div>
        <div class="stack-xs"><label class="t-label-sm c-muted">RACCONTO *</label><textarea id="nt-body" required class="textarea-field">${Grimorio.escapeHtml(e?.body || '')}</textarea></div>
        <label class="row-xs" style="align-items:center;"><input id="nt-private" type="checkbox" ${e && e.isPrivate ? 'checked' : ''} /><span class="t-body-sm">🔒 Nota privata (non inviata al Master)</span></label>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva nel Diario</button>
        </div>
      </form>
    `);
    document.getElementById('m-note-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const id = document.getElementById('nt-id').value || GrimorioDB.uid('nt');
      const cat = document.getElementById('nt-cat').value;
      const defaultBadges = { sessione: 'Sessione', missione: 'Missione', png: 'PNG' };
      const existing = char.journal.find(x => x.id === id);
      const entry = {
        id, category: cat,
        badge: document.getElementById('nt-badge').value.trim() || defaultBadges[cat],
        dateLabel: document.getElementById('nt-date').value.trim(),
        title: document.getElementById('nt-title').value.trim(),
        body: document.getElementById('nt-body').value.trim(),
        isPrivate: !!(document.getElementById('nt-private') && document.getElementById('nt-private').checked),
        note: existing ? existing.note : '',
        clues: existing ? existing.clues : []
      };
      const idx = char.journal.findIndex(x => x.id === id);
      if (idx >= 0) char.journal[idx] = entry; else char.journal.unshift(entry);
      selectedEntryId = id;
      await persist();
      GrimorioApp.closeModal();
      render();
    });
  }

  async function deleteEntry(id) {
    char.journal = char.journal.filter(x => x.id !== id);
    if (selectedEntryId === id) selectedEntryId = char.journal[0]?.id || null;
    await persist();
    GrimorioApp.closeSheet();
    render();
  }

  async function toggleClue(idx, reopenSheet = false) {
    const e = char.journal.find(x => x.id === selectedEntryId);
    if (!e || !e.clues?.[idx]) return;
    e.clues[idx].done = !e.clues[idx].done;
    await persist();
    renderListAndInspector();
    if (reopenSheet) GrimorioApp.openSheet(buildInspectorHtml(e, true));
  }

  async function addClue(inputId, reopenSheet = false) {
    const inp = document.getElementById(inputId);
    const text = (inp?.value || '').trim();
    const e = char.journal.find(x => x.id === selectedEntryId);
    if (!e || !text) return;
    e.clues = e.clues || [];
    e.clues.push({ text, done: false });
    await persist();
    renderListAndInspector();
    if (reopenSheet) GrimorioApp.openSheet(buildInspectorHtml(e, true));
  }

  async function removeClue(idx, reopenSheet = false) {
    const e = char.journal.find(x => x.id === selectedEntryId);
    if (!e || !e.clues) return;
    e.clues.splice(idx, 1);
    await persist();
    renderListAndInspector();
    if (reopenSheet) GrimorioApp.openSheet(buildInspectorHtml(e, true));
  }

  async function saveNote(textareaId) {
    const e = char.journal.find(x => x.id === selectedEntryId);
    if (!e) return;
    e.note = document.getElementById(textareaId)?.value || '';
    await persist();
    Grimorio.showToast('Diario', 'Appunto personale salvato', 'history_edu', false);
  }

  window.GrimorioViewDiario = {
    mount, selectEntry, onSearch, setFilter, openNoteModal, deleteEntry,
    toggleClue, addClue, removeClue, saveNote
  };
})();
