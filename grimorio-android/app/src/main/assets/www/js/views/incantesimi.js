/* ==========================================================================
   View: Lista Incantesimi (Mobile Bottom-Sheet Detail + Tablet Split View)
   ========================================================================== */

(function () {
  let rootEl = null;
  let char = null;
  let selectedSpellId = null;
  let currentFilter = 'tutti';
  let searchQuery = '';

  async function persist() {
    char = await GrimorioDB.saveCharacter(char);
  }

  async function mount(container) {
    rootEl = container;
    char = await GrimorioDB.getActiveCharacter();
    selectedSpellId = char?.spells?.[0]?.id || null;
    render();
  }

  function render() {
    if (!rootEl) return;
    if (!char) {
      document.title = 'Incantesimi — Grimorio';
      Grimorio.renderNoCharacterState(rootEl, () => GrimorioApp.refreshCurrentView());
      return;
    }

    document.title = `Incantesimi — ${char.name} | Grimorio`;
    const r = Grimorio.rules;
    const spellStat = char.spellcasting?.ability || 'car';
    const statMeta = Grimorio.ABILITIES_META.find(a => a.key === spellStat) || Grimorio.ABILITIES_META[5];
    const statMod = r.abilityMod(char.abilities[spellStat]);
    const prof = r.proficiencyBonus(char.level);
    const dc = r.spellDC(char);
    const atk = r.spellAttack(char);
    const activeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(lvl => (char.spellcasting.slots[lvl] || []).length > 0);
    const preparedCount = char.spells.filter(s => s.level > 0 && s.prepared).length;

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity">
          <img src="${Grimorio.characterPortraitSrc(char)}" alt="${Grimorio.escapeHtml(char.name)}" class="portrait">
          <div class="header-meta">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Incantesimi</h1>
              <span class="pill pill-primary-soft t-mono-sm">${Grimorio.escapeHtml(char.name)} • Liv. ${char.level}</span>
            </div>
            <p class="t-body-sm c-muted">${Grimorio.escapeHtml([char.className, char.subclass].filter(Boolean).join(' • ') || 'Incantatore')} • Preparati: ${preparedCount}</p>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" onclick="GrimorioViewIncantesimi.openCompendium()" class="btn btn-primary">
            <span class="material-symbols-outlined">menu_book</span>
            <span>Catalogo D&amp;D</span>
          </button>
          <button type="button" onclick="GrimorioViewIncantesimi.openSpellModal()" class="btn btn-secondary">
            <span class="material-symbols-outlined">add</span>
            <span>Custom</span>
          </button>
          <button type="button" onclick="GrimorioViewIncantesimi.openSlotsModal()" class="btn btn-secondary">
            <span class="material-symbols-outlined">tune</span>
            <span>Slot</span>
          </button>
          <button type="button" onclick="GrimorioViewIncantesimi.handleRest()" class="btn btn-secondary">
            <span class="material-symbols-outlined">bedtime</span>
            <span>Ripristina</span>
          </button>
        </div>
      </header>

      <section class="grid-vitals-5">
        <article class="card card-between">
          <span class="t-label-sm c-muted">CARATTERISTICA</span>
          <select onchange="GrimorioViewIncantesimi.changeSpellAbility(this.value)" class="input-field t-title-md" aria-label="Caratteristica da incantatore">
            <option value="int" ${spellStat === 'int' ? 'selected' : ''}>Intelligenza</option>
            <option value="sag" ${spellStat === 'sag' ? 'selected' : ''}>Saggezza</option>
            <option value="car" ${spellStat === 'car' ? 'selected' : ''}>Carisma</option>
          </select>
          <span class="t-mono-sm c-primary">Mod. ${r.formatSigned(statMod)}</span>
        </article>

        <article class="card card-between">
          <span class="t-label-sm c-muted">CD SALVEZZA</span>
          <span class="t-mono-lg c-primary">${dc}</span>
          <span class="t-body-sm c-muted">8 +${prof} ${r.formatSigned(statMod)}</span>
        </article>

        <article role="button" tabindex="0" data-roll-label="Attacco Incantesimo" data-roll-mod="${atk}" onclick="Grimorio.rollD20('Attacco Incantesimo', ${atk})" class="card card-between card-selectable">
          <span class="t-label-sm c-muted">ATTACCO MAGICO</span>
          <span class="t-mono-lg c-primary">${r.formatSigned(atk)}</span>
          <span class="t-body-sm c-muted">Tocca = d20 ${r.formatSigned(atk)}</span>
        </article>

        <article class="card card-between span-sm-2">
          <div class="row-between">
            <span class="t-label-sm c-muted">SLOT INCANTESIMO</span>
            <button type="button" onclick="GrimorioViewIncantesimi.openSlotsModal()" class="t-label-sm c-primary">Configura</button>
          </div>
          <div class="stack-sm">
            ${activeLevels.length ? activeLevels.map(lvl => {
              const arr = char.spellcasting.slots[lvl];
              return `
                <div class="row-between" style="flex-wrap:wrap;gap:6px;">
                  <span class="t-body-md c-surface">${lvl}° Liv <span class="t-mono-sm c-muted">(${arr.filter(Boolean).length}/${arr.length})</span></span>
                  <div class="row-xs" style="flex-wrap:wrap;">
                    ${arr.map((on, idx) => `<button type="button" onclick="GrimorioViewIncantesimi.toggleSlot(${lvl}, ${idx})" aria-pressed="${on}" class="slot-pip" aria-label="Slot ${lvl}° ${idx + 1}"></button>`).join('')}
                  </div>
                </div>
              `;
            }).join('') : '<p class="t-body-sm c-muted">Nessuno slot configurato. Tocca Configura per impostarli.</p>'}
          </div>
        </article>
      </section>

      <section class="card filter-bar">
        <div class="search-wrap">
          <span class="material-symbols-outlined search-icon">search</span>
          <input id="spell-search" type="text" value="${Grimorio.escapeHtml(searchQuery)}" oninput="GrimorioViewIncantesimi.onSearch(this.value)" placeholder="Cerca incantesimo o scuola..." class="input-field input-search">
        </div>
        <div class="chips-scroll">
          ${[
            { k: 'tutti', l: 'Tutti' },
            { k: '0', l: 'Trucchetti' },
            { k: 'preparati', l: 'Preparati' },
            { k: 'conc', l: 'Concentrazione' }
          ].map(f => `<button type="button" data-spell-filter="${f.k}" onclick="GrimorioViewIncantesimi.setFilter('${f.k}')" aria-pressed="${currentFilter === f.k}" class="chip-filter">${f.l}</button>`).join('')}
        </div>
      </section>

      <div class="grid-master-detail">
        <div class="stack-sm" id="spells-list"></div>
        <aside class="tablet-inspector card card-elevated stack-md" id="spell-inspector"></aside>
      </div>
    `;

    renderListAndInspector();
  }

  function buildInspectorHtml(s, inSheet = false) {
    if (!s) return '<div class="empty-state t-body-md">Seleziona o crea un incantesimo per leggerne i dettagli e lanciarlo.</div>';
    const lvlMeta = s.level === 0 ? 'TRUCCHETTO' : `${s.level}° LIVELLO`;
    return `
      <header class="stack-xs">
        <div class="row-between">
          <span class="t-label-sm c-primary">${lvlMeta}${s.school ? ` • ${Grimorio.escapeHtml(s.school.toUpperCase())}` : ''}</span>
          <div class="row-xs">
            <button type="button" onclick="GrimorioViewIncantesimi.openSpellModal('${s.id}')" class="icon-btn-sm" aria-label="Modifica"><span class="material-symbols-outlined">edit</span></button>
            <button type="button" onclick="GrimorioViewIncantesimi.deleteSpell('${s.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Elimina"><span class="material-symbols-outlined">delete</span></button>
            ${inSheet ? '<button type="button" onclick="GrimorioApp.closeSheet()" class="icon-btn-sm" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>' : ''}
          </div>
        </div>
        <h2 class="t-headline-lg c-surface">${Grimorio.escapeHtml(s.name)}</h2>
        <div class="row-wrap">
          ${s.concentration ? '<span class="pill pill-sm pill-warning t-label-sm">Concentrazione</span>' : ''}
          ${s.specialTag ? `<span class="pill pill-sm pill-success t-label-sm">${Grimorio.escapeHtml(s.specialTag)}</span>` : ''}
          ${s.formula ? `<span class="tag tag-primary-soft t-mono-sm">${Grimorio.escapeHtml(s.formula)}</span>` : ''}
        </div>
      </header>

      <dl class="sub-panel dl-grid-2">
        <div><dt class="t-label-sm c-muted">LANCIO</dt><dd class="t-body-md c-surface">${Grimorio.escapeHtml(s.castTime || '—')}</dd></div>
        <div><dt class="t-label-sm c-muted">GITTATA</dt><dd class="t-body-md c-surface">${Grimorio.escapeHtml(s.range || '—')}</dd></div>
        <div><dt class="t-label-sm c-muted">COMPONENTI</dt><dd class="t-body-md c-surface">${Grimorio.escapeHtml(s.components || '—')}</dd></div>
        <div><dt class="t-label-sm c-muted">DURATA</dt><dd class="t-body-md c-surface">${Grimorio.escapeHtml(s.duration || '—')}</dd></div>
      </dl>

      <div class="stack-sm">
        <p class="t-body-md c-surface" style="white-space:pre-line;">${Grimorio.escapeHtml(s.description)}</p>
        ${s.higherLevels ? `<div class="sub-panel"><div class="t-label-sm c-primary">AI LIVELLI SUPERIORI</div><p class="t-body-sm c-muted">${Grimorio.escapeHtml(s.higherLevels)}</p></div>` : ''}
      </div>

      <footer>
        <button type="button" onclick="GrimorioViewIncantesimi.castSpell('${s.id}')" class="btn btn-primary btn-full">
          <span class="material-symbols-outlined icon-fill">auto_awesome</span>
          <span>Lancia ${Grimorio.escapeHtml(s.name)} ${s.level === 0 ? '(Trucchetto)' : `(Slot ${s.level}°)`}</span>
        </button>
      </footer>
    `;
  }

  function renderListAndInspector() {
    const q = (searchQuery || '').toLowerCase().trim();
    const sorted = [...char.spells].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'it'));
    const filtered = sorted.filter(s => {
      const txt = `${s.name} ${s.school} ${s.description} ${s.specialTag}`.toLowerCase();
      const matchQ = !q || txt.includes(q);
      let matchF = true;
      if (currentFilter === '0') matchF = s.level === 0;
      else if (currentFilter === 'preparati') matchF = s.level === 0 || !!s.prepared;
      else if (currentFilter === 'conc') matchF = !!s.concentration;
      return matchQ && matchF;
    });

    const listEl = document.getElementById('spells-list');
    if (!char.spells.length) {
      listEl.innerHTML = `<div class="card empty-state stack-sm" style="align-items:center;"><p class="t-body-md">Nessun incantesimo per ${Grimorio.escapeHtml(char.name)}.</p><button type="button" onclick="GrimorioViewIncantesimi.openSpellModal()" class="btn btn-primary btn-sm">+ Aggiungi Incantesimo</button></div>`;
    } else if (!filtered.length) {
      listEl.innerHTML = '<div class="card empty-state t-body-md">Nessun incantesimo corrisponde ai filtri.</div>';
    } else {
      if (!filtered.some(s => s.id === selectedSpellId)) selectedSpellId = filtered[0].id;
      listEl.innerHTML = filtered.map(s => `
        <article role="button" tabindex="0" onclick="GrimorioViewIncantesimi.selectSpell('${s.id}')" class="card card-selectable stack-xs${s.id === selectedSpellId ? ' selected' : ''}">
          <header class="row-between">
            <div class="row-wrap">
              <span class="tag tag-primary-soft t-mono-sm">${s.level === 0 ? 'Trucchetto' : `${s.level}° Liv`}</span>
              <h2 class="t-title-md c-surface">${Grimorio.escapeHtml(s.name)}</h2>
              ${s.concentration ? '<span class="pill pill-sm pill-warning t-label-sm">Conc.</span>' : ''}
            </div>
            <span class="t-body-sm c-muted" style="white-space:nowrap;">${Grimorio.escapeHtml(s.castTime || '')}</span>
          </header>
          <p class="t-body-sm c-muted">${Grimorio.escapeHtml([s.school, s.range, s.formula].filter(Boolean).join(' • ') || s.description.slice(0, 90))}</p>
        </article>
      `).join('');
    }

    const insp = document.getElementById('spell-inspector');
    if (insp) insp.innerHTML = buildInspectorHtml(char.spells.find(x => x.id === selectedSpellId), false);
  }

  function selectSpell(id) {
    selectedSpellId = id;
    renderListAndInspector();
    if (GrimorioApp.isMobileViewport()) {
      const s = char.spells.find(x => x.id === id);
      if (s) GrimorioApp.openSheet(buildInspectorHtml(s, true));
    }
  }

  function onSearch(v) { searchQuery = v; renderListAndInspector(); }
  function setFilter(f) {
    currentFilter = f;
    document.querySelectorAll('[data-spell-filter]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.spellFilter === f));
    });
    renderListAndInspector();
    GrimorioApp.animateSwap(document.getElementById('spells-list'));
  }
  async function changeSpellAbility(stat) { char.spellcasting.ability = stat; await persist(); render(); }
  async function toggleSlot(lvl, idx) { char.spellcasting.slots[lvl][idx] = !char.spellcasting.slots[lvl][idx]; Grimorio.haptic('tap'); Grimorio.sfx.slot(); await persist(); render(); }

  function openSlotsModal() {
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Configura Slot (1°–9°)</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-slots-form" class="stack-md">
        <div class="form-grid-3">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(lvl => `
            <div class="stack-xs">
              <label for="slot-max-${lvl}" class="t-label-sm c-muted">${lvl}° LIVELLO</label>
              <input id="slot-max-${lvl}" type="number" min="0" max="9" value="${(char.spellcasting.slots[lvl] || []).length}" class="input-field t-mono-md">
            </div>
          `).join('')}
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Slot</button>
        </div>
      </form>
    `);
    document.getElementById('m-slots-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(lvl => {
        const count = Math.max(0, Math.min(9, parseInt(document.getElementById(`slot-max-${lvl}`).value, 10) || 0));
        const prev = char.spellcasting.slots[lvl] || [];
        char.spellcasting.slots[lvl] = Array.from({ length: count }, (_, i) => (i < prev.length ? prev[i] : true));
      });
      await persist();
      GrimorioApp.closeModal();
      render();
      Grimorio.showToast('Slot Aggiornati', 'Configurazione salvata', 'auto_awesome', false);
    });
  }

  function openSpellModal(spellId = null) {
    GrimorioApp.closeSheet();
    const s = spellId ? char.spells.find(x => x.id === spellId) : null;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">${s ? 'Modifica Incantesimo' : 'Nuovo Incantesimo'}</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-spell-form" class="stack-md">
        <input type="hidden" id="sp-id" value="${s ? s.id : ''}">
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="sp-name" type="text" required value="${Grimorio.escapeHtml(s?.name || '')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">LIVELLO</label><select id="sp-level" class="input-field">${[0,1,2,3,4,5,6,7,8,9].map(l => `<option value="${l}" ${(s ? s.level : 1) === l ? 'selected' : ''}>${l === 0 ? 'Trucchetto (0°)' : `${l}° Livello`}</option>`).join('')}</select></div>
        </div>
        <div class="form-grid-3">
          <div class="stack-xs"><label class="t-label-sm c-muted">SCUOLA</label><input id="sp-school" type="text" value="${Grimorio.escapeHtml(s?.school || '')}" placeholder="Invocazione..." class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">TEMPO</label><input id="sp-cast" type="text" value="${Grimorio.escapeHtml(s?.castTime || '1 Azione')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">GITTATA</label><input id="sp-range" type="text" value="${Grimorio.escapeHtml(s?.range || '')}" placeholder="18 metri" class="input-field"></div>
        </div>
        <div class="form-grid-3">
          <div class="stack-xs"><label class="t-label-sm c-muted">COMPONENTI</label><input id="sp-comp" type="text" value="${Grimorio.escapeHtml(s?.components || 'V, S')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">DURATA</label><input id="sp-dur" type="text" value="${Grimorio.escapeHtml(s?.duration || 'Istantanea')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">FORMULA DADI</label><input id="sp-formula" type="text" value="${Grimorio.escapeHtml(s?.formula || '')}" placeholder="3d6 fuoco" class="input-field t-mono-md"></div>
        </div>
        <div class="row-wrap">
          <label class="check-row t-body-sm"><input type="checkbox" id="sp-conc" ${s?.concentration ? 'checked' : ''}><span>Concentrazione</span></label>
          <label class="check-row t-body-sm"><input type="checkbox" id="sp-prepared" ${s ? (s.prepared ? 'checked' : '') : 'checked'}><span>Preparato</span></label>
          <input id="sp-tag" type="text" value="${Grimorio.escapeHtml(s?.specialTag || '')}" placeholder="Tag (Rituale...)" class="input-field" style="flex:1;min-width:140px;">
        </div>
        <div class="stack-xs"><label class="t-label-sm c-muted">DESCRIZIONE *</label><textarea id="sp-desc" required class="textarea-field">${Grimorio.escapeHtml(s?.description || '')}</textarea></div>
        <div class="stack-xs"><label class="t-label-sm c-muted">AI LIVELLI SUPERIORI</label><textarea id="sp-higher" class="textarea-field" style="min-height:60px;">${Grimorio.escapeHtml(s?.higherLevels || '')}</textarea></div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Incantesimo</button>
        </div>
      </form>
    `, true);

    document.getElementById('m-spell-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('sp-id').value || GrimorioDB.uid('sp');
      const entry = {
        id,
        name: document.getElementById('sp-name').value.trim(),
        level: parseInt(document.getElementById('sp-level').value, 10) || 0,
        school: document.getElementById('sp-school').value.trim(),
        castTime: document.getElementById('sp-cast').value.trim(),
        range: document.getElementById('sp-range').value.trim(),
        components: document.getElementById('sp-comp').value.trim(),
        duration: document.getElementById('sp-dur').value.trim(),
        formula: document.getElementById('sp-formula').value.trim(),
        concentration: document.getElementById('sp-conc').checked,
        prepared: document.getElementById('sp-prepared').checked,
        specialTag: document.getElementById('sp-tag').value.trim(),
        description: document.getElementById('sp-desc').value.trim(),
        higherLevels: document.getElementById('sp-higher').value.trim()
      };
      const idx = char.spells.findIndex(x => x.id === id);
      if (idx >= 0) char.spells[idx] = entry; else char.spells.push(entry);
      selectedSpellId = id;
      await persist();
      GrimorioApp.closeModal();
      render();
    });
  }

  async function deleteSpell(id) {
    char.spells = char.spells.filter(x => x.id !== id);
    if (selectedSpellId === id) selectedSpellId = char.spells[0]?.id || null;
    await persist();
    GrimorioApp.closeSheet();
    render();
    Grimorio.sfx.slot();
  }

  async function castSpell(id) {
    const s = char.spells.find(x => x.id === id);
    if (!s) return;
    if (s.level > 0) {
      const arr = char.spellcasting.slots[s.level] || [];
      const idx = arr.lastIndexOf(true);
      if (idx === -1) {
        Grimorio.showToast('Slot Esauriti', `Nessuno slot di ${s.level}° livello disponibile`, 'warning', false);
        return;
      }
      arr[idx] = false;
    }
    if (s.concentration) {
      const label = `${s.name} (Conc.)`;
      if (!char.conditions.includes(label)) char.conditions.push(label);
    }
    await persist();
    GrimorioApp.closeSheet();
    render();
    Grimorio.sfx.slot();
    if (s.formula && /\d+\s*d\s*\d+/i.test(s.formula)) {
      Grimorio.rollDiceExpression(`${s.name}${s.level > 0 ? ` (Slot ${s.level}°)` : ''}`, s.formula);
    } else {
      Grimorio.haptic('heavy');
      Grimorio.showToast('Incantesimo Lanciato', s.level === 0 ? `${s.name} (Trucchetto)` : `${s.name} (Slot ${s.level}° consumato)`, 'auto_awesome', false);
    }
  }

  async function handleRest() {
    await Grimorio.triggerRest('Riposo Lungo', char, (u) => { char = u; render(); });
  }

  function openCompendium() {
    if (!char || !window.GrimorioCompendium) return;
    GrimorioCompendium.openSpellPickerModal(char, async (spellObj) => {
      char.spells.push(spellObj);
      selectedSpellId = spellObj.id;
      await persist();
      render();
    });
  }

  window.GrimorioViewIncantesimi = {
    mount, selectSpell, onSearch, setFilter, changeSpellAbility, toggleSlot,
    openSlotsModal, openSpellModal, openCompendium, deleteSpell, castSpell, handleRest
  };
})();
