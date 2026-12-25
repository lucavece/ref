/* ==========================================================================
   View: Inventario ed Equipaggiamento (Mobile Bottom-Sheet + Tablet Split)
   ========================================================================== */

(function () {
  let rootEl = null;
  let char = null;
  let selectedItemId = null;
  let currentFilter = 'tutti';
  let searchQuery = '';

  function formatKg(val) {
    const n = Math.round((parseFloat(val) || 0) * 10) / 10;
    return n % 1 === 0 ? `${n} kg` : `${n.toFixed(1).replace('.', ',')} kg`;
  }

  async function persist() { char = await GrimorioDB.saveCharacter(char); }

  async function mount(container) {
    rootEl = container;
    char = await GrimorioDB.getActiveCharacter();
    selectedItemId = char?.inventory?.[0]?.id || null;
    render();
  }

  function render() {
    if (!rootEl) return;
    if (!char) {
      document.title = 'Inventario — Grimorio';
      Grimorio.renderNoCharacterState(rootEl, () => GrimorioApp.refreshCurrentView());
      return;
    }

    document.title = `Inventario — ${char.name} | Grimorio`;
    const totalMo = char.coins.mo + char.coins.ma / 10 + char.coins.mr / 100;
    const totalKg = Math.round(char.inventory.reduce((s, it) => s + (parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1), 0) * 10) / 10;
    const maxKg = Grimorio.rules.carryCapacityKg(char);
    const wPct = maxKg > 0 ? Math.min(100, Math.round((totalKg / maxKg) * 100)) : 0;
    const attunedItems = char.inventory.filter(i => i.attuned);
    const equippedCount = char.inventory.filter(i => i.equipped).length;

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity">
          <img src="${Grimorio.characterPortraitSrc(char)}" alt="${Grimorio.escapeHtml(char.name)}" class="portrait">
          <div class="header-meta">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Equipaggiamento</h1>
              <span class="pill pill-primary-soft t-mono-sm">${Grimorio.escapeHtml(char.name)}</span>
            </div>
            <p class="t-body-sm c-muted">Armi, armature, sintonia magica e borsello</p>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" onclick="GrimorioViewInventario.openCompendium()" class="btn btn-primary">
            <span class="material-symbols-outlined">menu_book</span>
            <span>Catalogo D&amp;D</span>
          </button>
          <button type="button" onclick="GrimorioViewInventario.openItemModal()" class="btn btn-secondary">
            <span class="material-symbols-outlined">add</span>
            <span>Custom</span>
          </button>
          <button type="button" onclick="GrimorioViewInventario.openCoinsModal()" class="btn btn-secondary">
            <span class="material-symbols-outlined">monetization_on</span>
            <span>Monete</span>
          </button>
        </div>
      </header>

      <section class="grid-metrics-4">
        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">MONETE</span>
            <div class="row-xs">
              <button type="button" onclick="GrimorioViewInventario.addGold(-5)" class="t-label-sm c-muted" style="padding:2px 4px;">-5</button>
              <button type="button" onclick="GrimorioViewInventario.addGold(5)" class="t-label-sm c-primary" style="padding:2px 4px;">+5 MO</button>
            </div>
          </div>
          <div class="row-wrap" style="gap:8px;align-items:baseline;">
            <span class="t-mono-md c-tertiary">${char.coins.mo} MO</span>
            <span class="t-mono-sm c-muted">${char.coins.ma} MA</span>
            <span class="t-mono-sm c-muted">${char.coins.mr} MR</span>
          </div>
          <span class="t-body-sm c-muted">≈ ${totalMo.toFixed(1).replace('.', ',')} MO</span>
        </article>

        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">CARICO</span>
            <span class="t-label-sm ${wPct > 75 ? 'c-error' : wPct > 50 ? 'c-warning' : 'c-success'}">${wPct > 75 ? 'Alto' : wPct > 50 ? 'Medio' : 'Ok'}</span>
          </div>
          <div class="t-mono-md c-surface">${totalKg} <span class="c-muted">/ ${maxKg} kg</span></div>
          <div class="progress-track"><div class="progress-fill ${wPct > 75 ? 'danger' : wPct > 50 ? 'warning' : 'primary'}" style="width:${wPct}%;"></div></div>
        </article>

        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">SINTONIA</span>
            <span class="t-mono-md c-primary">${attunedItems.length}/3</span>
          </div>
          <div class="row-xs">${[0, 1, 2].map(i => `<span class="attune-dot${i < attunedItems.length ? ' active' : ''}"></span>`).join('')}</div>
          <span class="t-body-sm c-muted">${3 - attunedItems.length} liberi</span>
        </article>

        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">ASSETTO</span>
            <span class="material-symbols-outlined icon-fill c-primary">shield</span>
          </div>
          <div class="t-mono-lg c-surface">CA ${char.vitals.ac}</div>
          <span class="t-body-sm c-muted">${equippedCount} equipaggiati</span>
        </article>
      </section>

      <section class="card filter-bar">
        <div class="search-wrap">
          <span class="material-symbols-outlined search-icon">search</span>
          <input id="item-search" type="text" value="${Grimorio.escapeHtml(searchQuery)}" oninput="GrimorioViewInventario.onSearch(this.value)" placeholder="Cerca arma, pozione o oggetto..." class="input-field input-search">
        </div>
        <div class="chips-scroll">
          ${[
            { k: 'tutti', l: 'Tutti' },
            { k: 'equipaggiato', l: 'Equipaggiati' },
            { k: 'combattimento', l: 'Armi & Armature' },
            { k: 'consumabile', l: 'Pozioni' },
            { k: 'magico', l: 'Magici' }
          ].map(f => `<button type="button" data-item-filter="${f.k}" onclick="GrimorioViewInventario.setFilter('${f.k}')" aria-pressed="${currentFilter === f.k}" class="chip-filter">${f.l}</button>`).join('')}
        </div>
      </section>

      <div class="grid-master-detail">
        <div class="stack-sm" id="items-list"></div>
        <aside class="tablet-inspector card card-elevated stack-md" id="item-inspector"></aside>
      </div>
    `;

    renderListAndInspector();
  }

  function buildInspectorHtml(it, inSheet = false) {
    if (!it) return '<div class="empty-state t-body-md">Seleziona o crea un oggetto per gestirlo.</div>';
    const catNames = { combattimento: 'ARMI & ARMATURE', consumabile: 'CONSUMABILE', magico: 'OGGETTO MAGICO', zaino: 'EQUIPAGGIAMENTO' };
    return `
      <header class="stack-xs">
        <div class="row-between">
          <span class="t-label-sm c-primary">${catNames[it.category] || 'OGGETTO'}${it.rarity ? ` • ${Grimorio.escapeHtml(it.rarity.toUpperCase())}` : ''}</span>
          <div class="row-xs">
            <button type="button" onclick="GrimorioViewInventario.openItemModal('${it.id}')" class="icon-btn-sm" aria-label="Modifica"><span class="material-symbols-outlined">edit</span></button>
            <button type="button" onclick="GrimorioViewInventario.deleteItem('${it.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Elimina"><span class="material-symbols-outlined">delete</span></button>
            ${inSheet ? '<button type="button" onclick="GrimorioApp.closeSheet()" class="icon-btn-sm" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>' : ''}
          </div>
        </div>
        <h2 class="t-headline-lg c-surface">${Grimorio.escapeHtml(it.name)}</h2>
      </header>

      <dl class="sub-panel dl-grid-2">
        <div><dt class="t-label-sm c-muted">PESO TOT.</dt><dd class="t-mono-md c-surface">${formatKg((parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1))}</dd></div>
        <div><dt class="t-label-sm c-muted">VALORE</dt><dd class="t-mono-md c-tertiary">${Grimorio.escapeHtml(it.value || '—')}</dd></div>
        <div><dt class="t-label-sm c-muted">PROPRIETÀ</dt><dd class="t-body-md c-surface">${Grimorio.escapeHtml(it.props || '—')}</dd></div>
        <div>
          <dt class="t-label-sm c-muted">QUANTITÀ</dt>
          <dd class="row-xs" style="margin-top:4px;">
            <button type="button" onclick="GrimorioViewInventario.adjustQty('${it.id}', -1, ${inSheet})" class="btn-icon-sq btn-icon-sq-sm btn-danger-soft"><span class="material-symbols-outlined" style="font-size:16px">remove</span></button>
            <span class="t-mono-md c-surface" style="min-width:26px;text-align:center;">${it.qty}</span>
            <button type="button" onclick="GrimorioViewInventario.adjustQty('${it.id}', 1, ${inSheet})" class="btn-icon-sq btn-icon-sq-sm btn-success-soft"><span class="material-symbols-outlined" style="font-size:16px">add</span></button>
          </dd>
        </div>
      </dl>

      <div class="stack-sm">
        ${it.description ? `<p class="t-body-md c-surface">${Grimorio.escapeHtml(it.description)}</p>` : ''}
        ${it.notes ? `<div class="sub-panel"><div class="t-label-sm c-primary">NOTE</div><p class="t-body-sm c-muted">${Grimorio.escapeHtml(it.notes)}</p></div>` : ''}
      </div>

      <footer class="stack-sm">
        ${it.category === 'consumabile' ? `
          <button type="button" onclick="GrimorioViewInventario.useConsumable('${it.id}')" class="btn btn-primary btn-full">
            <span class="material-symbols-outlined">local_drink</span>
            <span>Usa ${Grimorio.escapeHtml(it.name)}${it.formula ? ` (${Grimorio.escapeHtml(it.formula)})` : ''}</span>
          </button>
        ` : `
          <button type="button" onclick="GrimorioViewInventario.toggleEquip('${it.id}', ${inSheet})" class="btn btn-primary btn-full">
            <span class="material-symbols-outlined">inventory_2</span>
            <span>${it.equipped ? 'Riponi nello Zaino' : 'Equipaggia Oggetto'}</span>
          </button>
        `}
        ${it.requiresAttunement ? `
          <button type="button" onclick="GrimorioViewInventario.toggleAttune('${it.id}', ${inSheet})" class="btn btn-secondary btn-full">
            <span class="material-symbols-outlined">auto_awesome</span>
            <span>${it.attuned ? 'Interrompi Sintonia' : 'Entra in Sintonia'}</span>
          </button>
        ` : ''}
      </footer>
    `;
  }

  function renderListAndInspector() {
    const q = (searchQuery || '').toLowerCase().trim();
    const filtered = char.inventory.filter(it => {
      const txt = `${it.name} ${it.props} ${it.description} ${it.rarity}`.toLowerCase();
      const matchQ = !q || txt.includes(q);
      let matchF = true;
      if (currentFilter === 'equipaggiato') matchF = !!it.equipped;
      else if (currentFilter === 'combattimento') matchF = it.category === 'combattimento';
      else if (currentFilter === 'consumabile') matchF = it.category === 'consumabile';
      else if (currentFilter === 'magico') matchF = !!it.magic || it.category === 'magico';
      return matchQ && matchF;
    });

    const listEl = document.getElementById('items-list');
    if (!char.inventory.length) {
      listEl.innerHTML = `<div class="card empty-state stack-sm" style="align-items:center;"><p class="t-body-md">Lo zaino è vuoto.</p><button type="button" onclick="GrimorioViewInventario.openItemModal()" class="btn btn-primary btn-sm">+ Aggiungi Oggetto</button></div>`;
    } else if (!filtered.length) {
      listEl.innerHTML = '<div class="card empty-state t-body-md">Nessun oggetto corrisponde ai filtri.</div>';
    } else {
      if (!filtered.some(i => i.id === selectedItemId)) selectedItemId = filtered[0].id;
      listEl.innerHTML = filtered.map(it => {
        const badge = it.attuned ? '<span class="pill pill-sm pill-warning t-label-sm">Sintonia</span>'
          : it.equipped ? '<span class="pill pill-sm pill-success t-label-sm">Equip.</span>'
          : it.qty > 1 ? `<span class="tag tag-primary-soft t-mono-sm">×${it.qty}</span>`
          : '<span class="tag tag-neutral t-label-sm">Zaino</span>';
        return `
          <article role="button" tabindex="0" onclick="GrimorioViewInventario.selectItem('${it.id}')" class="card card-selectable stack-xs${it.id === selectedItemId ? ' selected' : ''}">
            <header class="row-between">
              <div class="row-wrap">
                ${badge}
                <h2 class="t-title-md c-surface">${Grimorio.escapeHtml(it.name)}</h2>
                ${it.qty > 1 && (it.equipped || it.attuned) ? `<span class="tag tag-primary-soft t-mono-sm">×${it.qty}</span>` : ''}
              </div>
              <span class="t-mono-sm c-muted" style="white-space:nowrap;">${formatKg((parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1))}</span>
            </header>
            <p class="t-body-sm c-muted">${Grimorio.escapeHtml([it.props, it.description].filter(Boolean).join(' • ') || 'Oggetto')}</p>
          </article>
        `;
      }).join('');
    }

    const insp = document.getElementById('item-inspector');
    if (insp) insp.innerHTML = buildInspectorHtml(char.inventory.find(x => x.id === selectedItemId), false);
  }

  function selectItem(id) {
    selectedItemId = id;
    renderListAndInspector();
    if (GrimorioApp.isMobileViewport()) {
      const it = char.inventory.find(x => x.id === id);
      if (it) GrimorioApp.openSheet(buildInspectorHtml(it, true));
    }
  }

  function onSearch(v) { searchQuery = v; renderListAndInspector(); }
  function setFilter(f) {
    currentFilter = f;
    document.querySelectorAll('[data-item-filter]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.itemFilter === f));
    });
    renderListAndInspector();
    GrimorioApp.animateSwap(document.getElementById('items-list'));
  }
  async function addGold(delta) { char.coins.mo = Math.max(0, (parseInt(char.coins.mo, 10) || 0) + delta); Grimorio.haptic('tap'); Grimorio.sfx.coin(); await persist(); render(); }

  function openCoinsModal() {
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Borsello Monete</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-coins-form" class="stack-md">
        <div class="form-grid-3">
          <div class="stack-xs"><label class="t-label-sm c-muted">ORO (MO)</label><input id="c-mo" type="number" min="0" value="${char.coins.mo || 0}" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">ARGENTO (MA)</label><input id="c-ma" type="number" min="0" value="${char.coins.ma || 0}" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">RAME (MR)</label><input id="c-mr" type="number" min="0" value="${char.coins.mr || 0}" class="input-field t-mono-md"></div>
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Monete</button>
        </div>
      </form>
    `);
    document.getElementById('m-coins-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      char.coins = {
        mo: Math.max(0, parseInt(document.getElementById('c-mo').value, 10) || 0),
        ma: Math.max(0, parseInt(document.getElementById('c-ma').value, 10) || 0),
        mr: Math.max(0, parseInt(document.getElementById('c-mr').value, 10) || 0)
      };
      await persist();
      GrimorioApp.closeModal();
      render();
      Grimorio.sfx.coin();
      Grimorio.showToast('Borsello', `${char.coins.mo} MO • ${char.coins.ma} MA • ${char.coins.mr} MR`, 'monetization_on', false);
    });
  }

  function openItemModal(itemId = null) {
    GrimorioApp.closeSheet();
    const it = itemId ? char.inventory.find(x => x.id === itemId) : null;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">${it ? 'Modifica Oggetto' : 'Nuovo Oggetto'}</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-item-form" class="stack-md">
        <input type="hidden" id="it-id" value="${it ? it.id : ''}">
        <div class="chips-scroll">
          <button type="button" class="chip-filter" onclick="GrimorioViewInventario.applyPreset('pozione')">Pozione 2d4+2</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewInventario.applyPreset('pozione_sup')">Pozione Sup.</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewInventario.applyPreset('torcia')">Torcia</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewInventario.applyPreset('razioni')">Razioni</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewInventario.applyPreset('corda')">Corda 15m</button>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="it-name" type="text" required value="${Grimorio.escapeHtml(it?.name || '')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">CATEGORIA</label><select id="it-cat" class="input-field"><option value="combattimento" ${it?.category === 'combattimento' ? 'selected' : ''}>Armi &amp; Armature</option><option value="consumabile" ${it?.category === 'consumabile' ? 'selected' : ''}>Pozioni &amp; Consumabili</option><option value="magico" ${it?.category === 'magico' ? 'selected' : ''}>Oggetti Magici</option><option value="zaino" ${it?.category === 'zaino' ? 'selected' : ''}>Zaino &amp; Varie</option></select></div>
        </div>
        <div class="form-grid-4">
          <div class="stack-xs"><label class="t-label-sm c-muted">QTÀ</label><input id="it-qty" type="number" min="1" value="${it ? it.qty : 1}" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">PESO (kg)</label><input id="it-weight" type="number" min="0" step="0.1" value="${it ? it.unitWeight : 0.5}" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">VALORE</label><input id="it-value" type="text" value="${Grimorio.escapeHtml(it?.value || '')}" placeholder="50 MO" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">RARITÀ</label><input id="it-rarity" type="text" value="${Grimorio.escapeHtml(it?.rarity || 'Comune')}" class="input-field"></div>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">PROPRIETÀ</label><input id="it-props" type="text" value="${Grimorio.escapeHtml(it?.props || '')}" placeholder="Versatile..." class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">FORMULA (es. pozione)</label><input id="it-formula" type="text" value="${Grimorio.escapeHtml(it?.formula || '')}" placeholder="2d4 + 2 PF" class="input-field t-mono-md"></div>
        </div>
        <div class="row-wrap">
          <label class="check-row t-body-sm"><input type="checkbox" id="it-equipped" ${it?.equipped ? 'checked' : ''}><span>Equipaggiato</span></label>
          <label class="check-row t-body-sm"><input type="checkbox" id="it-magic" ${it?.magic ? 'checked' : ''}><span>Magico</span></label>
          <label class="check-row t-body-sm"><input type="checkbox" id="it-attune-req" ${it?.requiresAttunement ? 'checked' : ''}><span>Richiede Sintonia</span></label>
        </div>
        <div class="stack-xs"><label class="t-label-sm c-muted">DESCRIZIONE</label><textarea id="it-desc" class="textarea-field">${Grimorio.escapeHtml(it?.description || '')}</textarea></div>
        <div class="stack-xs"><label class="t-label-sm c-muted">NOTE</label><input id="it-notes" type="text" value="${Grimorio.escapeHtml(it?.notes || '')}" class="input-field"></div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Oggetto</button>
        </div>
      </form>
    `, true);

    document.getElementById('m-item-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('it-id').value || GrimorioDB.uid('it');
      const existing = char.inventory.find(x => x.id === id);
      const entry = {
        id,
        name: document.getElementById('it-name').value.trim(),
        category: document.getElementById('it-cat').value,
        qty: Math.max(1, parseInt(document.getElementById('it-qty').value, 10) || 1),
        unitWeight: Math.max(0, parseFloat(document.getElementById('it-weight').value) || 0),
        value: document.getElementById('it-value').value.trim(),
        rarity: document.getElementById('it-rarity').value.trim(),
        props: document.getElementById('it-props').value.trim(),
        formula: document.getElementById('it-formula').value.trim(),
        equipped: document.getElementById('it-equipped').checked,
        magic: document.getElementById('it-magic').checked || document.getElementById('it-cat').value === 'magico',
        requiresAttunement: document.getElementById('it-attune-req').checked,
        attuned: existing ? (existing.attuned && document.getElementById('it-attune-req').checked) : false,
        description: document.getElementById('it-desc').value.trim(),
        notes: document.getElementById('it-notes').value.trim()
      };
      const idx = char.inventory.findIndex(x => x.id === id);
      if (idx >= 0) char.inventory[idx] = entry; else char.inventory.push(entry);
      selectedItemId = id;
      await persist();
      GrimorioApp.closeModal();
      render();
    });
  }

  async function deleteItem(id) {
    char.inventory = char.inventory.filter(x => x.id !== id);
    if (selectedItemId === id) selectedItemId = char.inventory[0]?.id || null;
    await persist();
    GrimorioApp.closeSheet();
    render();
  }

  async function adjustQty(id, delta, reopenSheet = false) {
    const it = char.inventory.find(x => x.id === id);
    if (!it) return;
    it.qty = Math.max(0, (parseInt(it.qty, 10) || 1) + delta);
    if (it.qty === 0) {
      char.inventory = char.inventory.filter(x => x.id !== id);
      selectedItemId = char.inventory[0]?.id || null;
      GrimorioApp.closeSheet();
    }
    await persist();
    render();
    if (reopenSheet && it.qty > 0) GrimorioApp.openSheet(buildInspectorHtml(it, true));
  }

  async function toggleEquip(id, reopenSheet = false) {
    const it = char.inventory.find(x => x.id === id);
    if (!it) return;
    it.equipped = !it.equipped;
    await persist();
    render();
    Grimorio.showToast('Inventario', `${it.name}: ${it.equipped ? 'Equipaggiato' : 'Riposto'}`, 'backpack', false);
    if (reopenSheet) GrimorioApp.openSheet(buildInspectorHtml(it, true));
  }

  async function toggleAttune(id, reopenSheet = false) {
    const it = char.inventory.find(x => x.id === id);
    if (!it) return;
    if (!it.attuned && char.inventory.filter(x => x.attuned).length >= 3) {
      Grimorio.showToast('Sintonia Piena', 'Hai già 3 oggetti magici in sintonia', 'warning', false);
      return;
    }
    it.attuned = !it.attuned;
    await persist();
    render();
    Grimorio.showToast('Sintonia', `${it.name}: ${it.attuned ? 'Attiva' : 'Interrotta'}`, 'auto_awesome', false);
    if (reopenSheet) GrimorioApp.openSheet(buildInspectorHtml(it, true));
  }

  async function useConsumable(id) {
    const it = char.inventory.find(x => x.id === id);
    if (!it || it.qty <= 0) return;
    it.qty -= 1;
    if (it.formula && /\d+\s*d\s*\d+/i.test(it.formula)) {
      const res = Grimorio.rollDiceExpression(it.name, it.formula);
      if (res && /pf|guarig|cura|heal/i.test(`${it.name} ${it.formula}`)) {
        char.vitals.hp = Math.min(char.vitals.maxHp, char.vitals.hp + res.total);
      }
    } else {
      Grimorio.showToast('Oggetto Usato', `${it.name} consumato`, 'local_drink', false);
    }
    if (it.qty === 0) {
      char.inventory = char.inventory.filter(x => x.id !== id);
      selectedItemId = char.inventory[0]?.id || null;
    }
    await persist();
    GrimorioApp.closeSheet();
    render();
  }

  function applyPreset(kind) {
    const presets = {
      pozione: { name: 'Pozione di Guarigione', cat: 'consumabile', qty: 1, w: 0.2, val: '50 MO', rar: 'Comune', props: 'Azione', formula: '2d4 + 2 PF', desc: 'Recupera 2d4 + 2 Punti Ferita.' },
      pozione_sup: { name: 'Pozione Superiore', cat: 'consumabile', qty: 1, w: 0.2, val: '150 MO', rar: 'Non Comune', props: 'Azione', formula: '4d4 + 4 PF', desc: 'Recupera 4d4 + 4 Punti Ferita.' },
      torcia: { name: 'Torcia', cat: 'zaino', qty: 5, w: 0.5, val: '1 MR', rar: 'Comune', props: 'Luce 6m / 12m', formula: '', desc: 'Illumina per 1 ora.' },
      razioni: { name: 'Razioni da Viaggio', cat: 'zaino', qty: 5, w: 1, val: '5 MA', rar: 'Comune', props: '1 giorno', formula: '', desc: 'Cibo secco da viaggio.' },
      corda: { name: 'Corda di Canapa (15 m)', cat: 'zaino', qty: 1, w: 4.5, val: '1 MO', rar: 'Comune', props: '2 PF • CD 17 FOR', formula: '', desc: 'Corda robusta da avventuriero.' }
    };
    const p = presets[kind];
    if (!p) return;
    document.getElementById('it-name').value = p.name;
    document.getElementById('it-cat').value = p.cat;
    document.getElementById('it-qty').value = p.qty;
    document.getElementById('it-weight').value = p.w;
    document.getElementById('it-value').value = p.val;
    document.getElementById('it-rarity').value = p.rar;
    document.getElementById('it-props').value = p.props;
    document.getElementById('it-formula').value = p.formula;
    document.getElementById('it-desc').value = p.desc;
  }

  function openCompendium() {
    if (!char || !window.GrimorioCompendium) return;
    GrimorioCompendium.openItemPickerModal(char, async (itemObj) => {
      const stackable = (itemObj.category === 'consumabile' || itemObj.category === 'zaino')
        ? char.inventory.find(x => x.name.toLowerCase() === itemObj.name.toLowerCase())
        : null;
      if (stackable) stackable.qty = (parseInt(stackable.qty, 10) || 1) + 1;
      else char.inventory.unshift(itemObj);
      selectedItemId = stackable ? stackable.id : itemObj.id;
      await persist();
      render();
    });
  }

  window.GrimorioViewInventario = {
    mount, selectItem, onSearch, setFilter, addGold, openCoinsModal,
    openItemModal, openCompendium, applyPreset, deleteItem, adjustQty, toggleEquip, toggleAttune, useConsumable
  };
})();
