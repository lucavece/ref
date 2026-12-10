/* ==========================================================================
   Grimorio — Core UI Shell, D&D 5e Rules Engine, Dice Roller & Modals
   ========================================================================== */

(function () {
  const THEME_KEY = 'grimorio_theme';

  const ABILITIES_META = [
    { key: 'for', label: 'FORZA', short: 'FOR', name: 'Forza' },
    { key: 'des', label: 'DESTREZZA', short: 'DES', name: 'Destrezza' },
    { key: 'cos', label: 'COSTITUZIONE', short: 'COS', name: 'Costituzione' },
    { key: 'int', label: 'INTELLIGENZA', short: 'INT', name: 'Intelligenza' },
    { key: 'sag', label: 'SAGGEZZA', short: 'SAG', name: 'Saggezza' },
    { key: 'car', label: 'CARISMA', short: 'CAR', name: 'Carisma' }
  ];

  const SKILLS_META = [
    { key: 'acrobazia', name: 'Acrobazia', stat: 'des', statShort: 'DES' },
    { key: 'addestrare_animali', name: 'Addestrare Animali', stat: 'sag', statShort: 'SAG' },
    { key: 'arcano', name: 'Arcano', stat: 'int', statShort: 'INT' },
    { key: 'atletica', name: 'Atletica', stat: 'for', statShort: 'FOR' },
    { key: 'furtivita', name: 'Furtività', stat: 'des', statShort: 'DES' },
    { key: 'indagare', name: 'Indagare', stat: 'int', statShort: 'INT' },
    { key: 'inganno', name: 'Inganno', stat: 'car', statShort: 'CAR' },
    { key: 'intimidire', name: 'Intimidire', stat: 'car', statShort: 'CAR' },
    { key: 'intrattenere', name: 'Intrattenere', stat: 'car', statShort: 'CAR' },
    { key: 'intuizione', name: 'Intuizione', stat: 'sag', statShort: 'SAG' },
    { key: 'medicina', name: 'Medicina', stat: 'sag', statShort: 'SAG' },
    { key: 'natura', name: 'Natura', stat: 'int', statShort: 'INT' },
    { key: 'percezione', name: 'Percezione', stat: 'sag', statShort: 'SAG' },
    { key: 'persuasione', name: 'Persuasione', stat: 'car', statShort: 'CAR' },
    { key: 'rapidita_di_mano', name: 'Rapidità di Mano', stat: 'des', statShort: 'DES' },
    { key: 'religione', name: 'Religione', stat: 'int', statShort: 'INT' },
    { key: 'sopravvivenza', name: 'Sopravvivenza', stat: 'sag', statShort: 'SAG' },
    { key: 'storia', name: 'Storia', stat: 'int', statShort: 'INT' }
  ];

  const NAV_PAGES = [
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Archivio Schede' },
    { id: 'scheda', href: 'index.html', icon: 'person', label: 'Scheda' },
    { id: 'incantesimi', href: 'incantesimi.html', icon: 'auto_awesome', label: 'Incantesimi' },
    { id: 'inventario', href: 'inventario.html', icon: 'backpack', label: 'Equipaggiamento' },
    { id: 'diario', href: 'diario.html', icon: 'history_edu', label: 'Diario Sessione' },
    { id: 'party', href: 'party.html', icon: 'groups', label: 'Party' },
    { id: 'combattimento', href: 'combattimento.html', icon: 'swords', label: 'Combattimento' }
  ];

  const AVATAR_PALETTE = ['#8B1E1E', '#2B6139', '#8A5412', '#2B446E', '#5B2C4A', '#6B4226', '#4A3B28'];

  // ---------------- Rules Engine (D&D 5e) ----------------
  function abilityMod(score) {
    const n = parseInt(score, 10);
    return Math.floor(((Number.isNaN(n) ? 10 : n) - 10) / 2);
  }

  function proficiencyBonus(level) {
    const lv = Math.max(1, Math.min(20, parseInt(level, 10) || 1));
    return Math.ceil(lv / 4) + 1;
  }

  function saveMod(char, statKey) {
    const base = abilityMod(char.abilities?.[statKey]);
    const prof = char.saveProfs?.[statKey] ? proficiencyBonus(char.level) : 0;
    const extra = parseInt(char.saveExtraBonus, 10) || 0;
    return base + prof + extra;
  }

  function skillMod(char, skillKey) {
    const meta = SKILLS_META.find(s => s.key === skillKey);
    if (!meta) return 0;
    const base = abilityMod(char.abilities?.[meta.stat]);
    const profLevel = parseInt(char.skills?.[skillKey], 10) || 0; // 0, 1, 2
    return base + profLevel * proficiencyBonus(char.level);
  }

  function passivePerception(char) {
    return 10 + skillMod(char, 'percezione');
  }

  function initiativeMod(char) {
    return abilityMod(char.abilities?.des) + (parseInt(char.vitals?.initBonus, 10) || 0);
  }

  function spellDC(char) {
    const stat = char.spellcasting?.ability || 'car';
    return 8 + proficiencyBonus(char.level) + abilityMod(char.abilities?.[stat]);
  }

  function spellAttack(char) {
    const stat = char.spellcasting?.ability || 'car';
    return proficiencyBonus(char.level) + abilityMod(char.abilities?.[stat]);
  }

  function carryCapacityKg(char) {
    const str = parseInt(char.abilities?.for, 10) || 10;
    return Math.round(str * 7.5 * 10) / 10;
  }

  function formatSigned(n) {
    const val = parseInt(n, 10) || 0;
    return val >= 0 ? `+${val}` : `${val}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    const parts = String(name || 'PG').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'PG').slice(0, 2).toUpperCase();
  }

  function hashColor(str) {
    let h = 0;
    const s = String(str || 'Grimorio');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  }

  function makeMonogramSvg(name) {
    const initials = getInitials(name);
    const bg = hashColor(name);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="8" fill="${bg}"/><rect x="5" y="5" width="70" height="70" rx="5" fill="none" stroke="#D8AE5E" stroke-width="1.5" opacity="0.8"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FCF3DF" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="27" letter-spacing="1">${initials}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function characterPortraitSrc(char) {
    if (char && char.portrait) return char.portrait;
    return makeMonogramSvg(char ? char.name : 'PG');
  }

  function compressImageFile(file, maxSize = 256) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Seleziona un file immagine valido.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('Impossibile leggere l\'immagine.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Errore nella lettura del file.'));
      reader.readAsDataURL(file);
    });
  }

  // ---------------- Multi-Theme Fantasy Selector ----------------
  const THEMES = [
    {
      id: 'medievale',
      name: 'Medievale',
      subtitle: 'Pergamena antica & ceralacca',
      icon: 'history_edu',
      swatches: ['#F4E6C8', '#8B1E1E', '#C28822']
    },
    {
      id: 'dark',
      name: 'Dark Fantasy',
      subtitle: 'Notte gotica & lume di candela',
      icon: 'local_fire_department',
      swatches: ['#251B14', '#D99E44', '#7A1A1A']
    },
    {
      id: 'elfico',
      name: 'Elfico',
      subtitle: 'Bosco argentato & smeraldo',
      icon: 'forest',
      swatches: ['#EDF2E8', '#1F6344', '#85AD93']
    },
    {
      id: 'arcano',
      name: 'Arcano',
      subtitle: 'Grimorio stellare & indaco',
      icon: 'auto_awesome',
      swatches: ['#181D36', '#A58BFF', '#E6BC65']
    },
    {
      id: 'nanico',
      name: 'Nanico',
      subtitle: 'Forgia, pietra & rame',
      icon: 'hardware',
      swatches: ['#E9E1D6', '#9E4214', '#C78C56']
    },
    {
      id: 'miniato',
      name: 'Codice Miniato',
      subtitle: 'Avorio reale, blu & oro',
      icon: 'crown',
      swatches: ['#FAF5E8', '#1B3F8B', '#C99628']
    }
  ];

  function getTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || !saved) return 'medievale';
    return THEMES.some(t => t.id === saved) ? saved : 'medievale';
  }

  function applyTheme(themeId) {
    const valid = THEMES.some(t => t.id === themeId) ? themeId : 'medievale';
    document.documentElement.setAttribute('data-theme', valid);
    localStorage.setItem(THEME_KEY, valid);
    updateStyleDropdownUI();
  }

  function initTheme() {
    const current = getTheme();
    document.documentElement.setAttribute('data-theme', current);
  }

  function setTheme(themeId) {
    applyTheme(themeId);
    closeStyleMenu();
    const meta = THEMES.find(t => t.id === themeId);
    if (meta) {
      showToast('Stile Applicato', `${meta.name} — ${meta.subtitle}`, meta.icon, false);
    }
  }

  function toggleTheme() {
    const idx = THEMES.findIndex(t => t.id === getTheme());
    const next = THEMES[(idx + 1) % THEMES.length];
    setTheme(next.id);
  }

  function updateStyleDropdownUI() {
    const currentId = getTheme();
    const meta = THEMES.find(t => t.id === currentId) || THEMES[0];
    const nameEl = document.getElementById('style-current-name');
    const iconEl = document.getElementById('style-current-icon');
    if (nameEl) nameEl.textContent = meta.name;
    if (iconEl) iconEl.textContent = meta.icon;
    document.querySelectorAll('.style-option').forEach(opt => {
      const checked = opt.dataset.themeId === currentId;
      opt.setAttribute('aria-checked', String(checked));
    });
  }

  function toggleStyleMenu(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('style-dropdown-menu');
    const btn = document.getElementById('style-dropdown-btn');
    if (!menu || !btn) return;
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  }

  function closeStyleMenu() {
    const menu = document.getElementById('style-dropdown-menu');
    const btn = document.getElementById('style-dropdown-btn');
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  let globalListenersBound = false;
  function bindGlobalMenuDismiss() {
    if (globalListenersBound) return;
    globalListenersBound = true;
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('style-dropdown-wrap');
      if (wrap && !wrap.contains(e.target)) closeStyleMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeStyleMenu();
    });
  }

  // ---------------- Unified Sidebar ----------------
  async function renderSidebar(activePageId, options = {}) {
    const mount = document.getElementById('sidebar-mount');
    if (!mount) return;

    let characters = [];
    let activeId = null;
    if (window.GrimorioDB) {
      [characters, activeId] = await Promise.all([
        GrimorioDB.getAllCharacters(),
        GrimorioDB.getActiveCharacterId()
      ]);
      if (!activeId && characters.length) {
        activeId = characters[0].id;
        await GrimorioDB.setActiveCharacterId(activeId);
      }
    }

    const navHtml = NAV_PAGES.map(p => {
      const isActive = p.id === activePageId;
      return `
        <a href="${p.href}" class="nav-item${isActive ? ' active' : ''}" ${isActive ? 'aria-current="page"' : ''}>
          <span class="material-symbols-outlined${isActive ? ' icon-fill' : ''}" aria-hidden="true">${p.icon}</span>
          <span>${p.label}</span>
        </a>`;
    }).join('');

    const switcherHtml = characters.length
      ? `
        <div class="sidebar-switcher">
          <label for="sidebar-char-select" class="t-label-sm c-muted">PERSONAGGIO ATTIVO</label>
          <select id="sidebar-char-select" class="input-field sidebar-select" aria-label="Seleziona personaggio attivo">
            ${characters.map(c => `
              <option value="${escapeHtml(c.id)}" ${c.id === activeId ? 'selected' : ''}>
                ${escapeHtml(c.name)} (Liv. ${c.level})
              </option>
            `).join('')}
          </select>
        </div>`
      : `
        <div class="sidebar-switcher">
          <div class="t-label-sm c-muted">DATABASE SCHEDE</div>
          <div class="t-body-sm c-muted">Nessuna scheda salvata</div>
        </div>`;

    const currentTheme = THEMES.find(t => t.id === getTheme()) || THEMES[0];
    const hasChars = characters.length > 0;

    mount.innerHTML = `
      <aside class="sidebar">
        <div class="sidebar-top">
          <div class="brand-row">
            <a href="archivio.html" class="brand-link">
              <div class="brand-mark">
                <span class="material-symbols-outlined icon-fill" aria-hidden="true">menu_book</span>
              </div>
              <div>
                <div class="brand-title">Grimorio</div>
                <div class="brand-subtitle">Schede D&amp;D 5e</div>
              </div>
            </a>
          </div>

          <!-- Fantasy Theme Dropdown Selector -->
          <div id="style-dropdown-wrap" class="style-dropdown">
            <button id="style-dropdown-btn" type="button" class="style-trigger-btn" onclick="Grimorio.toggleStyleMenu(event)" aria-haspopup="menu" aria-expanded="false" aria-controls="style-dropdown-menu" title="Cambia stile fantasy delle pagine">
              <span class="style-trigger-left">
                <span id="style-current-icon" class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">${currentTheme.icon}</span>
                <span class="style-trigger-name">Stile: <span id="style-current-name">${currentTheme.name}</span></span>
              </span>
              <span class="material-symbols-outlined" style="font-size:18px" aria-hidden="true">expand_more</span>
            </button>

            <div id="style-dropdown-menu" class="style-menu" role="menu" aria-label="Scegli stile fantasy" hidden>
              ${THEMES.map(t => `
                <button type="button" role="menuitemradio" data-theme-id="${t.id}" aria-checked="${t.id === currentTheme.id}" onclick="Grimorio.setTheme('${t.id}')" class="style-option">
                  <span class="row-sm" style="min-width:0;">
                    <span class="material-symbols-outlined" style="font-size:17px" aria-hidden="true">${t.icon}</span>
                    <span class="style-option-meta">
                      <span class="style-option-title">${t.name}</span>
                      <span class="style-option-sub">${t.subtitle}</span>
                    </span>
                  </span>
                  <span class="style-swatches" aria-hidden="true">
                    ${t.swatches.map(hex => `<span class="style-swatch" style="background:${hex};"></span>`).join('')}
                  </span>
                </button>
              `).join('')}
            </div>
          </div>

          ${switcherHtml}

          <nav aria-label="Navigazione principale" class="sidebar-nav">
            ${navHtml}
          </nav>
        </div>

        <div class="sidebar-footer">
          <div class="sidebar-action-row">
            <button type="button" onclick="Grimorio.openCreateCharacterModal()" class="btn btn-primary btn-sm">
              <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">person_add</span>
              <span>Nuova</span>
            </button>
            <button type="button" onclick="Grimorio.printPage('${activePageId}')" class="sidebar-btn-leather" title="Stampa questa pagina con lo stile selezionato">
              <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">print</span>
              <span>Stampa</span>
            </button>
          </div>

          <div class="dice-tray">
            <div class="t-label-sm c-muted" style="margin-bottom:6px;">LANCIO RAPIDO</div>
            <div class="dice-tray-grid">
              <button type="button" onclick="Grimorio.rollFormula('Lancio d4', 1, 4, 0)" class="dice-mini-btn t-mono-sm">d4</button>
              <button type="button" onclick="Grimorio.rollFormula('Lancio d6', 1, 6, 0)" class="dice-mini-btn t-mono-sm">d6</button>
              <button type="button" onclick="Grimorio.rollFormula('Lancio d8', 1, 8, 0)" class="dice-mini-btn t-mono-sm">d8</button>
              <button type="button" onclick="Grimorio.rollFormula('Lancio d10', 1, 10, 0)" class="dice-mini-btn t-mono-sm">d10</button>
              <button type="button" onclick="Grimorio.rollFormula('Lancio d12', 1, 12, 0)" class="dice-mini-btn t-mono-sm">d12</button>
              <button type="button" onclick="Grimorio.rollD20('Lancio d20', 0)" class="dice-mini-btn dice-mini-primary t-mono-sm">d20</button>
            </div>
          </div>
        </div>
      </aside>
    `;

    bindGlobalMenuDismiss();
    updateStyleDropdownUI();

    const selectEl = document.getElementById('sidebar-char-select');
    if (selectEl) {
      selectEl.addEventListener('change', async (e) => {
        const nextId = e.target.value;
        await GrimorioDB.setActiveCharacterId(nextId);
        if (typeof options.onCharacterChange === 'function') {
          const nextChar = await GrimorioDB.getCharacter(nextId);
          options.onCharacterChange(nextChar);
        } else {
          window.location.reload();
        }
      });
    }
  }

  // ---------------- Global Create Character Modal ----------------
  let pendingPortraitDataUrl = '';
  let createCallback = null;

  function ensureCreateModal() {
    let el = document.getElementById('grimorio-create-char-modal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'grimorio-create-char-modal';
    el.className = 'modal-backdrop';
    el.hidden = true;
    el.addEventListener('click', (e) => {
      if (e.target === el) closeCreateCharacterModal();
    });
    el.innerHTML = `
      <div class="modal-panel modal-panel-lg" role="dialog" aria-modal="true" aria-labelledby="g-new-char-title">
        <div class="row-between">
          <div>
            <h2 id="g-new-char-title" class="t-headline-md c-surface">Nuova Scheda Personaggio</h2>
            <p class="t-body-sm c-muted">Compila i dati di partenza: potrai modificare tutto in qualsiasi momento.</p>
          </div>
          <button type="button" onclick="Grimorio.closeCreateCharacterModal()" aria-label="Chiudi">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="g-new-char-form" class="stack-md">
          <div class="row-md">
            <img id="g-new-portrait-preview" alt="Anteprima ritratto" class="portrait">
            <div class="stack-xs" style="flex:1;">
              <label for="g-new-name" class="t-label-sm c-muted">NOME PERSONAGGIO *</label>
              <input id="g-new-name" type="text" required placeholder="Es. Lyra Ventoargento" class="input-field">
              <div class="row-sm" style="margin-top:4px;">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  <span class="material-symbols-outlined" style="font-size:15px">upload</span>
                  <span>Carica Ritratto</span>
                  <input id="g-new-portrait-file" type="file" accept="image/*" hidden>
                </label>
                <button type="button" id="g-new-portrait-clear" class="t-body-sm c-muted" hidden>Rimuovi</button>
              </div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="stack-xs">
              <label for="g-new-race" class="t-label-sm c-muted">RAZZA / SPECIE</label>
              <input id="g-new-race" type="text" placeholder="Es. Elfo Alto, Umano, Nano..." class="input-field">
            </div>
            <div class="stack-xs">
              <label for="g-new-class" class="t-label-sm c-muted">CLASSE</label>
              <input id="g-new-class" type="text" placeholder="Es. Mago, Guerriero, Ladro..." class="input-field">
            </div>
            <div class="stack-xs">
              <label for="g-new-subclass" class="t-label-sm c-muted">SOTTOCLASSE</label>
              <input id="g-new-subclass" type="text" placeholder="Opzionale (es. Evocazione)" class="input-field">
            </div>
            <div class="stack-xs">
              <label for="g-new-alignment" class="t-label-sm c-muted">ALLINEAMENTO</label>
              <input id="g-new-alignment" type="text" placeholder="Es. Neutrale Buono" class="input-field">
            </div>
          </div>

          <div class="form-grid-4">
            <div class="stack-xs">
              <label for="g-new-level" class="t-label-sm c-muted">LIVELLO</label>
              <input id="g-new-level" type="number" min="1" max="20" value="1" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="g-new-hp" class="t-label-sm c-muted">PF MAX</label>
              <input id="g-new-hp" type="number" min="1" max="999" value="10" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="g-new-ac" class="t-label-sm c-muted">CA</label>
              <input id="g-new-ac" type="number" min="1" max="40" value="10" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="g-new-hd" class="t-label-sm c-muted">DADO VITA</label>
              <select id="g-new-hd" class="input-field t-mono-md">
                <option value="d6">d6</option>
                <option value="d8" selected>d8</option>
                <option value="d10">d10</option>
                <option value="d12">d12</option>
              </select>
            </div>
          </div>

          <div class="sub-panel stack-sm">
            <div class="row-between">
              <span class="t-label-sm c-primary">CARATTERISTICHE INIZIALI</span>
              <div class="row-xs">
                <button type="button" onclick="Grimorio._applyCreateStats([15,14,13,12,10,8])" class="chip-filter">Standard Array</button>
                <button type="button" onclick="Grimorio._applyCreateStats([10,10,10,10,10,10])" class="chip-filter">Base 10</button>
                <button type="button" onclick="Grimorio._rollCreateStats()" class="chip-filter">Tira 4d6</button>
              </div>
            </div>
            <div class="form-grid-6">
              ${ABILITIES_META.map(a => `
                <div class="stack-xs" style="text-align:center;">
                  <label for="g-stat-${a.key}" class="t-label-sm c-muted">${a.short}</label>
                  <input id="g-stat-${a.key}" type="number" min="1" max="30" value="10" class="input-field t-mono-md" style="text-align:center;padding:6px 4px;">
                </div>
              `).join('')}
            </div>
          </div>

          <div class="row-between" style="justify-content:flex-end;">
            <button type="button" onclick="Grimorio.closeCreateCharacterModal()" class="btn btn-secondary">Annulla</button>
            <button type="submit" class="btn btn-primary">
              <span class="material-symbols-outlined" aria-hidden="true">save</span>
              <span>Crea e Salva nel Database</span>
            </button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(el);

    const nameInp = document.getElementById('g-new-name');
    const preview = document.getElementById('g-new-portrait-preview');
    const fileInp = document.getElementById('g-new-portrait-file');
    const clearBtn = document.getElementById('g-new-portrait-clear');

    nameInp.addEventListener('input', () => {
      if (!pendingPortraitDataUrl) {
        preview.src = makeMonogramSvg(nameInp.value || 'PG');
      }
    });

    fileInp.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        pendingPortraitDataUrl = await compressImageFile(file, 256);
        preview.src = pendingPortraitDataUrl;
        clearBtn.hidden = false;
      } catch (err) {
        showToast('Ritratto', err.message, 'warning', false);
      }
      fileInp.value = '';
    });

    clearBtn.addEventListener('click', () => {
      pendingPortraitDataUrl = '';
      preview.src = makeMonogramSvg(nameInp.value || 'PG');
      clearBtn.hidden = true;
    });

    document.getElementById('g-new-char-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const level = Math.max(1, Math.min(20, parseInt(document.getElementById('g-new-level').value, 10) || 1));
      const hdDie = document.getElementById('g-new-hd').value || 'd8';
      const char = GrimorioDB.createBlankCharacter({
        name: nameInp.value.trim() || 'Nuovo Personaggio',
        race: document.getElementById('g-new-race').value.trim(),
        className: document.getElementById('g-new-class').value.trim(),
        subclass: document.getElementById('g-new-subclass').value.trim(),
        alignment: document.getElementById('g-new-alignment').value.trim(),
        level,
        maxHp: parseInt(document.getElementById('g-new-hp').value, 10) || 10,
        ac: parseInt(document.getElementById('g-new-ac').value, 10) || 10,
        hitDice: `${level}${hdDie}`,
        portrait: pendingPortraitDataUrl,
        abilities: {
          for: parseInt(document.getElementById('g-stat-for').value, 10) || 10,
          des: parseInt(document.getElementById('g-stat-des').value, 10) || 10,
          cos: parseInt(document.getElementById('g-stat-cos').value, 10) || 10,
          int: parseInt(document.getElementById('g-stat-int').value, 10) || 10,
          sag: parseInt(document.getElementById('g-stat-sag').value, 10) || 10,
          car: parseInt(document.getElementById('g-stat-car').value, 10) || 10
        }
      });

      const saved = await GrimorioDB.saveCharacter(char);
      await GrimorioDB.setActiveCharacterId(saved.id);
      closeCreateCharacterModal();

      if (typeof createCallback === 'function') {
        createCallback(saved);
      } else {
        window.location.href = 'index.html';
      }
    });

    return el;
  }

  function _applyCreateStats(vals) {
    ABILITIES_META.forEach((a, i) => {
      const el = document.getElementById(`g-stat-${a.key}`);
      if (el) el.value = vals[i] ?? 10;
    });
  }

  function _rollCreateStats() {
    const vals = ABILITIES_META.map(() => {
      const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1);
      rolls.sort((a, b) => a - b);
      return rolls[1] + rolls[2] + rolls[3];
    });
    _applyCreateStats(vals);
  }

  function openCreateCharacterModal(onCreated = null) {
    createCallback = onCreated;
    pendingPortraitDataUrl = '';
    const el = ensureCreateModal();
    document.getElementById('g-new-char-form').reset();
    document.getElementById('g-new-portrait-preview').src = makeMonogramSvg('PG');
    document.getElementById('g-new-portrait-clear').hidden = true;
    el.hidden = false;
    document.getElementById('g-new-name').focus();
  }

  function closeCreateCharacterModal() {
    const el = document.getElementById('grimorio-create-char-modal');
    if (el) el.hidden = true;
  }

  // ---------------- JSON Import Trigger ----------------
  function triggerJsonImport(onImported) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      const file = inp.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const res = await GrimorioDB.importJsonPayload(parsed);
        showToast(
          'Importazione Completata',
          res.type === 'database' ? `${res.count} schede importate nel database` : `Scheda "${res.character.name}" importata`,
          'upload_file',
          false
        );
        if (typeof onImported === 'function') onImported(res);
      } catch (err) {
        showToast('Errore Importazione', err.message || 'File JSON non valido', 'error', false);
      }
    });
    inp.click();
  }

  // ---------------- Empty State Component ----------------
  function renderNoCharacterState(containerEl, onCreated) {
    if (!containerEl) return;
    containerEl.innerHTML = `
      <section class="card card-elevated empty-hero">
        <div class="empty-hero-icon">
          <span class="material-symbols-outlined icon-fill" aria-hidden="true">menu_book</span>
        </div>
        <h1 class="t-display-lg c-surface">Il tuo Grimorio è pronto</h1>
        <p class="t-body-lg c-muted" style="max-width:540px;">
          Non ci sono ancora schede salvate nel database locale. Crea il tuo primo personaggio D&amp;D 5e oppure importa una scheda in formato JSON.
        </p>
        <div class="row-wrap" style="justify-content:center; margin-top:8px;">
          <button type="button" id="empty-create-btn" class="btn btn-primary">
            <span class="material-symbols-outlined" aria-hidden="true">person_add</span>
            <span>Crea la tua prima Scheda</span>
          </button>
          <button type="button" id="empty-import-btn" class="btn btn-secondary">
            <span class="material-symbols-outlined" aria-hidden="true">upload_file</span>
            <span>Importa JSON</span>
          </button>
        </div>
      </section>
    `;
    document.getElementById('empty-create-btn').addEventListener('click', () => {
      openCreateCharacterModal(onCreated);
    });
    document.getElementById('empty-import-btn').addEventListener('click', () => {
      triggerJsonImport(() => {
        if (typeof onCreated === 'function') onCreated();
        else window.location.reload();
      });
    });
  }

  // ---------------- Toast & Dice Engine ----------------
  let toastTimer = null;

  function ensureToast() {
    let el = document.getElementById('grimorio-toast');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'grimorio-toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    el.innerHTML = `
      <span id="toast-icon" class="material-symbols-outlined icon-fill c-accent" style="font-size:24px" aria-hidden="true">casino</span>
      <div>
        <div id="toast-label" class="t-label-sm toast-label">TIRO DI DADO</div>
        <div id="toast-result" class="t-mono-lg">20</div>
      </div>
      <button type="button" class="toast-close" onclick="Grimorio.hideToast()" aria-label="Chiudi notifica">
        <span class="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    `;
    document.body.appendChild(el);
    return el;
  }

  function showToast(label, result, icon = 'casino', mono = true) {
    const el = ensureToast();
    document.getElementById('toast-icon').textContent = icon;
    document.getElementById('toast-label').textContent = String(label || '').toUpperCase();
    const resEl = document.getElementById('toast-result');
    resEl.className = mono ? 't-mono-lg' : 't-body-lg';
    resEl.textContent = result;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5500);
  }

  function hideToast() {
    const el = document.getElementById('grimorio-toast');
    if (el) el.hidden = true;
  }

  function rollD20(label, mod = 0) {
    const m = parseInt(mod, 10) || 0;
    const d20 = Math.floor(Math.random() * 20) + 1;
    const total = d20 + m;
    const sign = m >= 0 ? '+' : '-';
    let suffix = '';
    if (d20 === 20) suffix = ' • Critico!';
    else if (d20 === 1) suffix = ' • Fallimento!';
    const text = m === 0
      ? `${d20}${suffix}`
      : `${d20} ${sign} ${Math.abs(m)} = ${total}${suffix}`;
    showToast(label, text, 'casino', true);
    return { d20, total };
  }

  function rollFormula(label, count, sides, mod = 0, unit = '') {
    let sum = mod;
    const rolls = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1;
      rolls.push(r);
      sum += r;
    }
    const unitStr = unit ? ` ${unit}` : '';
    const detail = count > 1 || mod !== 0
      ? `${sum}${unitStr} (${rolls.join('+')}${mod > 0 ? `+${mod}` : mod < 0 ? mod : ''})`
      : `${sum}${unitStr}`;
    showToast(label, detail, 'casino', true);
    return { rolls, total: sum };
  }

  // Parse free dice expression like "2d6 + 4", "1d8+3 taglienti", "4d4 + 4"
  function rollDiceExpression(label, expr, unitOverride = '') {
    const m = String(expr || '').match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
    if (!m) {
      showToast(label, expr || 'Azione eseguita', 'casino', false);
      return null;
    }
    const count = Math.min(30, Math.max(1, parseInt(m[1], 10)));
    const sides = Math.min(100, Math.max(2, parseInt(m[2], 10)));
    const mod = m[3] ? parseInt(m[3].replace(/\s+/g, ''), 10) : 0;
    const trailing = unitOverride || String(expr).slice(m.index + m[0].length).trim().split(/[•,]/)[0].trim();
    return rollFormula(label, count, sides, mod, trailing);
  }

  // ---------------- Shared Rest Logic (IndexedDB) ----------------
  async function triggerRest(kind, character, onAfter = null) {
    if (!character) return;
    if (kind === 'Riposo Lungo') {
      character.vitals.hp = character.vitals.maxHp;
      Object.keys(character.spellcasting.slots).forEach(lvl => {
        character.spellcasting.slots[lvl] = character.spellcasting.slots[lvl].map(() => true);
      });
      const saved = await GrimorioDB.saveCharacter(character);
      showToast('Riposo Lungo', 'PF e tutti gli slot incantesimo ripristinati', 'bedtime', false);
      if (typeof onAfter === 'function') onAfter(saved);
    } else {
      // Short rest: roll 1 Hit Die + CON mod
      const dieMatch = String(character.hitDice || '1d8').match(/d(\d+)/i);
      const dieSides = dieMatch ? parseInt(dieMatch[1], 10) : 8;
      const conMod = abilityMod(character.abilities?.cos);
      if (character.vitals.hp < character.vitals.maxHp) {
        const roll = Math.floor(Math.random() * dieSides) + 1;
        const heal = Math.max(1, roll + conMod);
        character.vitals.hp = Math.min(character.vitals.maxHp, character.vitals.hp + heal);
        const saved = await GrimorioDB.saveCharacter(character);
        showToast('Riposo Breve', `1d${dieSides}${formatSigned(conMod)}: +${heal} PF (${saved.vitals.hp}/${saved.vitals.maxHp})`, 'wb_sunny', false);
        if (typeof onAfter === 'function') onAfter(saved);
      } else {
        showToast('Riposo Breve', 'Riposo breve completato • PF già al massimo', 'wb_sunny', false);
        if (typeof onAfter === 'function') onAfter(character);
      }
    }
  }

  function hpColorClass(cur, max) {
    const pct = max > 0 ? (cur / max) * 100 : 0;
    if (pct <= 25) return 'c-error';
    if (pct <= 55) return 'c-tertiary';
    return 'c-success';
  }

  function hpBarClass(cur, max) {
    const pct = max > 0 ? (cur / max) * 100 : 0;
    if (pct <= 25) return 'danger';
    if (pct <= 55) return 'warning';
    return '';
  }

  function formatRelativeDate(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  // ---------------- Modular Per-Page Print Engine ----------------
  function printCharHeader(c, sectionTitle, subtitle, themeMeta) {
    return `
      <header class="print-card row-between" style="gap:14px;">
        <div class="row-md">
          <img src="${characterPortraitSrc(c)}" alt="${escapeHtml(c.name)}" class="portrait">
          <div class="stack-xs">
            <div class="row-wrap">
              <h1 class="t-headline-lg c-surface">${escapeHtml(sectionTitle)}</h1>
              <span class="pill pill-sm pill-primary-soft t-mono-sm">${escapeHtml(c.name)} • Liv. ${c.level}</span>
            </div>
            <p class="t-body-sm c-muted">${escapeHtml(subtitle)}</p>
          </div>
        </div>
        <div style="text-align:right;">
          <div class="t-label-sm c-primary">GRIMORIO 5E</div>
          <div class="t-body-sm c-muted">Stile: ${escapeHtml(themeMeta.name)}</div>
        </div>
      </header>
    `;
  }

  function buildPrintScheda(c, themeMeta) {
    const prof = proficiencyBonus(c.level);
    const initMod = initiativeMod(c);
    const pp = passivePerception(c);
    const subParts = [
      c.race || 'Razza —',
      c.className ? (c.subclass ? `${c.className} (${c.subclass})` : c.className) : 'Classe —',
      c.alignment ? `Allineamento: ${c.alignment}` : ''
    ].filter(Boolean);
    const typeLabels = { azione: 'Azione', bonus: 'Azione Bonus', reazione: 'Reazione' };

    return `
      <section class="print-page-sheet">
        <header class="print-card row-between" style="gap:14px;">
          <div class="row-md">
            <img src="${characterPortraitSrc(c)}" alt="${escapeHtml(c.name)}" class="portrait">
            <div class="stack-xs">
              <div class="row-wrap">
                <h1 class="t-headline-lg c-surface">${escapeHtml(c.name)}</h1>
                <span class="pill pill-sm pill-primary-soft t-mono-sm">Livello ${c.level}</span>
              </div>
              <p class="t-body-sm c-muted">${escapeHtml(subParts.join(' • '))}</p>
              <div class="t-body-sm c-muted">
                PE: <strong class="t-mono-sm c-surface">${Number(c.xp || 0).toLocaleString('it-IT')} / ${Number(c.xpNext || 300).toLocaleString('it-IT')}</strong>
                &nbsp;•&nbsp; Dadi Vita: <strong class="t-mono-sm c-surface">${escapeHtml(c.hitDice || `${c.level}d8`)}</strong>
              </div>
            </div>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-primary">SCHEDA PERSONAGGIO</div>
            <div class="t-body-sm c-muted">Stile: ${escapeHtml(themeMeta.name)}</div>
          </div>
        </header>

        <div class="print-grid-vitals">
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">PUNTI FERITA</span>
            <span class="t-mono-lg ${hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp} / ${c.vitals.maxHp}</span>
            <span class="t-body-sm c-muted">${c.vitals.tempHp > 0 ? `+${c.vitals.tempHp} Temp` : 'PF attuali / max'}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">CLASSE ARMATURA</span>
            <span class="t-mono-lg c-surface">${c.vitals.ac}</span>
            <span class="t-body-sm c-muted">${escapeHtml(c.vitals.acDesc || 'Base')}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">INIZIATIVA &amp; VEL.</span>
            <span class="t-mono-lg c-primary">${formatSigned(initMod)}</span>
            <span class="t-body-sm c-muted">Velocità ${escapeHtml(c.vitals.speed || '9 m')}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">COMPETENZA</span>
            <span class="t-mono-lg c-primary">+${prof}</span>
            <span class="t-body-sm c-muted">${c.vitals.inspiration ? '★ Ispirazione Attiva' : 'Ispirazione: No'}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">PERCEZ. PASSIVA</span>
            <span class="t-mono-lg c-surface">${pp}</span>
            <span class="t-body-sm c-muted">10 + Percezione</span>
          </div>
        </div>

        <div class="print-grid-main">
          <div class="stack-md">
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">CARATTERISTICHE</div>
              <div class="abilities-grid">
                ${ABILITIES_META.map(a => {
                  const sc = c.abilities[a.key];
                  const m = abilityMod(sc);
                  return `
                    <div class="ability-tile" style="padding:8px 4px;">
                      <span class="t-label-sm c-muted">${a.short}</span>
                      <span class="t-mono-md c-primary">${formatSigned(m)}</span>
                      <span class="ability-score-badge t-mono-sm">${sc}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="print-card stack-sm">
              <div class="row-between">
                <span class="t-label-lg c-primary">TIRI SALVEZZA</span>
                ${c.saveExtraBonus ? `<span class="t-mono-sm c-primary">${formatSigned(c.saveExtraBonus)} extra</span>` : ''}
              </div>
              <table class="print-table">
                ${ABILITIES_META.map(a => {
                  const p = !!c.saveProfs[a.key];
                  const m = saveMod(c, a.key);
                  return `
                    <tr>
                      <td class="t-body-sm">
                        <span class="prof-dot${p ? ' filled' : ''}" style="margin-right:6px;"></span>
                        ${p ? `<strong>${a.name}</strong>` : a.name}
                      </td>
                      <td class="t-mono-sm ${p ? 'c-primary' : 'c-surface'}" style="text-align:right;font-weight:${p ? '700' : '500'};">${formatSigned(m)}</td>
                    </tr>
                  `;
                }).join('')}
              </table>
            </div>

            <div class="print-card stack-xs">
              <div class="t-label-lg c-primary">STATI ATTIVI</div>
              <div class="row-wrap">
                ${(c.conditions || []).length
                  ? c.conditions.map(st => `<span class="pill pill-sm pill-warning t-label-sm">${escapeHtml(st)}</span>`).join('')
                  : '<span class="t-body-sm c-muted">Nessuno</span>'}
              </div>
            </div>
          </div>

          <div class="print-card stack-sm">
            <div class="t-label-lg c-primary">ABILITÀ (18)</div>
            <table class="print-table">
              ${SKILLS_META.map(s => {
                const lvl = parseInt(c.skills[s.key], 10) || 0;
                const m = skillMod(c, s.key);
                const dotCls = lvl === 2 ? 'prof-dot expertise' : lvl === 1 ? 'prof-dot filled' : 'prof-dot';
                return `
                  <tr>
                    <td class="t-body-sm">
                      <span class="${dotCls}" style="margin-right:6px;"></span>
                      ${lvl > 0 ? `<strong>${s.name}</strong>` : s.name}
                      <span class="t-label-sm c-muted" style="margin-left:3px;">${s.statShort}</span>
                    </td>
                    <td class="t-mono-sm ${lvl === 2 ? 'c-accent' : lvl === 1 ? 'c-primary' : 'c-surface'}" style="text-align:right;font-weight:${lvl > 0 ? '700' : '500'};">${formatSigned(m)}</td>
                  </tr>
                `;
              }).join('')}
            </table>
          </div>

          <div class="stack-md">
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">AZIONI &amp; ATTACCHI (${(c.actions || []).length})</div>
              ${(c.actions || []).length ? `
                <table class="print-table">
                  ${c.actions.map(a => `
                    <tr>
                      <td>
                        <div class="row-between">
                          <strong class="t-body-md c-surface">${escapeHtml(a.name)}</strong>
                          <span class="t-mono-sm c-primary">${escapeHtml(a.attackBonus || typeLabels[a.type] || '')}</span>
                        </div>
                        <div class="t-body-sm c-muted">${escapeHtml([typeLabels[a.type], a.damageFormula, a.range].filter(Boolean).join(' • '))}</div>
                        ${a.description ? `<div class="t-body-sm c-surface" style="margin-top:2px;">${escapeHtml(a.description)}</div>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </table>
              ` : '<p class="t-body-sm c-muted">Nessuna azione registrata.</p>'}
            </div>

            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">PRIVILEGI &amp; TRATTI (${(c.features || []).length})</div>
              ${(c.features || []).length ? `
                <table class="print-table">
                  ${c.features.map(f => `
                    <tr>
                      <td>
                        <strong class="t-body-md c-surface">${escapeHtml(f.name)}</strong>
                        ${f.source ? ` <span class="t-label-sm c-primary">(${escapeHtml(f.source)})</span>` : ''}
                        <div class="t-body-sm c-muted">${escapeHtml(f.description)}</div>
                      </td>
                    </tr>
                  `).join('')}
                </table>
              ` : '<p class="t-body-sm c-muted">Nessun privilegio registrato.</p>'}
            </div>
          </div>
        </div>

        <footer class="print-footer-note">
          GRIMORIO 5E — SCHEDA PERSONAGGIO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintIncantesimi(c, themeMeta) {
    const spellStatKey = c.spellcasting?.ability || 'car';
    const statMeta = ABILITIES_META.find(a => a.key === spellStatKey) || ABILITIES_META[5];
    const statMod = abilityMod(c.abilities[spellStatKey]);
    const prof = proficiencyBonus(c.level);
    const activeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(l => (c.spellcasting?.slots?.[l] || []).length > 0);
    const sorted = [...(c.spells || [])].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'it'));
    const preparedCount = sorted.filter(s => s.level > 0 && s.prepared).length;

    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Lista Incantesimi', `${[c.className, c.subclass].filter(Boolean).join(' • ') || 'Incantatore'} • Trucchetti, incantesimi preparati e slot`, themeMeta)}

        <div class="print-grid-4">
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">CARATTERISTICA</span>
            <span class="t-title-lg c-surface">${statMeta.name}</span>
            <span class="t-mono-sm c-primary">Modificatore ${formatSigned(statMod)}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">CD TIRI SALVEZZA</span>
            <span class="t-mono-lg c-primary">${spellDC(c)}</span>
            <span class="t-body-sm c-muted">8 + Comp (+${prof}) + ${statMeta.short} (${formatSigned(statMod)})</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">ATTACCO INCANTESIMI</span>
            <span class="t-mono-lg c-primary">${formatSigned(spellAttack(c))}</span>
            <span class="t-body-sm c-muted">d20 ${formatSigned(spellAttack(c))}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">INCANTESIMI</span>
            <span class="t-mono-lg c-surface">${sorted.length}</span>
            <span class="t-body-sm c-muted">Preparati: ${preparedCount}</span>
          </div>
        </div>

        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">SLOT INCANTESIMO</div>
          ${activeLevels.length ? `
            <div class="row-wrap">
              ${activeLevels.map(lvl => {
                const arr = c.spellcasting.slots[lvl];
                const avail = arr.filter(Boolean).length;
                const boxes = arr.map(on => on ? '■' : '□').join(' ');
                return `<span class="tag tag-primary-soft t-mono-sm">${lvl}° Livello (${avail}/${arr.length}): ${boxes}</span>`;
              }).join('')}
            </div>
          ` : '<p class="t-body-sm c-muted">Nessuno slot configurato.</p>'}
        </div>

        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">ELENCO INCANTESIMI (${sorted.length})</div>
          ${sorted.length ? `
            <table class="print-table">
              <thead>
                <tr>
                  <th style="width:78px;">LIVELLO</th>
                  <th style="width:190px;">INCANTESIMO &amp; DETTAGLI</th>
                  <th>DESCRIZIONE &amp; EFFETTI</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map(s => `
                  <tr>
                    <td class="t-mono-sm c-primary">${s.level === 0 ? 'Trucchetto' : `${s.level}° Liv`}</td>
                    <td>
                      <strong class="t-body-md c-surface">${escapeHtml(s.name)}</strong>
                      <div class="row-wrap" style="margin-top:2px;gap:4px;">
                        ${s.concentration ? '<span class="pill pill-sm pill-warning t-label-sm">Conc.</span>' : ''}
                        ${s.specialTag ? `<span class="pill pill-sm pill-success t-label-sm">${escapeHtml(s.specialTag)}</span>` : ''}
                        ${s.formula ? `<span class="tag tag-primary-soft t-mono-sm">${escapeHtml(s.formula)}</span>` : ''}
                      </div>
                      <div class="t-body-sm c-muted" style="margin-top:2px;">${escapeHtml([s.school, s.castTime, s.range, s.components, s.duration].filter(Boolean).join(' • '))}</div>
                    </td>
                    <td class="t-body-sm c-surface">
                      <div>${escapeHtml(s.description)}</div>
                      ${s.higherLevels ? `<div class="c-muted" style="margin-top:3px;"><strong>Ai livelli superiori:</strong> ${escapeHtml(s.higherLevels)}</div>` : ''}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : '<p class="t-body-sm c-muted">Nessun incantesimo registrato nella scheda.</p>'}
        </div>

        <footer class="print-footer-note">
          GRIMORIO 5E — LISTA INCANTESIMI • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintInventario(c, themeMeta) {
    const items = c.inventory || [];
    const totalMo = (c.coins.mo || 0) + (c.coins.ma || 0) / 10 + (c.coins.mr || 0) / 100;
    const totalKg = Math.round(items.reduce((s, it) => s + (parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1), 0) * 10) / 10;
    const maxKg = carryCapacityKg(c);
    const attuned = items.filter(i => i.attuned);
    const equippedCount = items.filter(i => i.equipped).length;
    const catNames = { combattimento: 'Armi & Armature', consumabile: 'Consumabile', magico: 'Magico', zaino: 'Zaino' };

    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Inventario ed Equipaggiamento', 'Armi, armature indossate, oggetti magici in sintonia e borsello', themeMeta)}

        <div class="print-grid-4">
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">BORSELLO MONETE</span>
            <span class="t-mono-md c-tertiary">${c.coins.mo} MO • ${c.coins.ma} MA • ${c.coins.mr} MR</span>
            <span class="t-body-sm c-muted">Valore: ${totalMo.toFixed(2).replace('.', ',')} MO</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">CAPACITÀ DI CARICO</span>
            <span class="t-mono-lg c-surface">${totalKg} / ${maxKg} kg</span>
            <span class="t-body-sm c-muted">FOR ${c.abilities.for} × 7,5 kg</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">SINTONIA MAGICA</span>
            <span class="t-mono-lg c-primary">${attuned.length} / 3</span>
            <span class="t-body-sm c-muted">${attuned.length ? escapeHtml(attuned.map(i => i.name).join(', ')) : 'Nessuna'}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">ASSETTO ATTUALE</span>
            <span class="t-mono-lg c-surface">CA ${c.vitals.ac}</span>
            <span class="t-body-sm c-muted">${equippedCount} oggetti equipaggiati</span>
          </div>
        </div>

        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">ELENCO OGGETTI (${items.length})</div>
          ${items.length ? `
            <table class="print-table">
              <thead>
                <tr>
                  <th>OGGETTO &amp; STATO</th>
                  <th style="width:95px;">CATEGORIA</th>
                  <th style="width:55px;text-align:center;">QTÀ</th>
                  <th style="width:72px;text-align:right;">PESO</th>
                  <th style="width:82px;text-align:right;">VALORE</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(it => {
                  const w = Math.round((parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1) * 10) / 10;
                  return `
                    <tr>
                      <td>
                        <div class="row-wrap" style="gap:5px;">
                          <strong class="t-body-md c-surface">${escapeHtml(it.name)}</strong>
                          ${it.equipped ? '<span class="pill pill-sm pill-success t-label-sm">Equipaggiato</span>' : ''}
                          ${it.attuned ? '<span class="pill pill-sm pill-warning t-label-sm">Sintonia</span>' : ''}
                          ${it.rarity && it.rarity !== 'Comune' ? `<span class="tag tag-primary-soft t-label-sm">${escapeHtml(it.rarity)}</span>` : ''}
                        </div>
                        ${it.props || it.formula ? `<div class="t-body-sm c-primary">${escapeHtml([it.props, it.formula].filter(Boolean).join(' • '))}</div>` : ''}
                        ${it.description ? `<div class="t-body-sm c-surface">${escapeHtml(it.description)}</div>` : ''}
                        ${it.notes ? `<div class="t-body-sm c-muted" style="font-style:italic;">Nota: ${escapeHtml(it.notes)}</div>` : ''}
                      </td>
                      <td class="t-body-sm c-muted">${escapeHtml(catNames[it.category] || it.category)}</td>
                      <td class="t-mono-sm c-surface" style="text-align:center;">×${it.qty || 1}</td>
                      <td class="t-mono-sm c-muted" style="text-align:right;white-space:nowrap;">${w} kg</td>
                      <td class="t-mono-sm c-tertiary" style="text-align:right;white-space:nowrap;">${escapeHtml(it.value || '—')}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          ` : '<p class="t-body-sm c-muted">Lo zaino è attualmente vuoto.</p>'}
        </div>

        <footer class="print-footer-note">
          GRIMORIO 5E — INVENTARIO ED EQUIPAGGIAMENTO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintDiario(c, themeMeta) {
    const entries = c.journal || [];
    const sessions = entries.filter(e => e.category === 'sessione').length;
    const quests = entries.filter(e => e.category === 'missione').length;
    const npcs = entries.filter(e => e.category === 'png').length;
    const catMeta = { sessione: 'Cronaca Sessione', missione: 'Missione', png: 'PNG & Fazioni' };

    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Diario di Sessione', 'Cronaca delle sessioni, missioni attive, indizi e PNG annotati', themeMeta)}

        <div class="print-grid-3">
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">SESSIONI ANNOTATE</span>
            <span class="t-mono-lg c-primary">${sessions}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">MISSIONI</span>
            <span class="t-mono-lg c-surface">${quests}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">PNG &amp; FAZIONI</span>
            <span class="t-mono-lg c-surface">${npcs}</span>
          </div>
        </div>

        ${entries.length ? entries.map(e => {
          const clues = e.clues || [];
          return `
            <article class="print-card stack-xs">
              <div class="row-between">
                <div class="row-wrap">
                  <span class="tag tag-primary-soft t-label-sm">${escapeHtml(e.badge || catMeta[e.category] || e.category)}</span>
                  <h2 class="t-title-lg c-surface">${escapeHtml(e.title)}</h2>
                </div>
                <span class="t-body-sm c-muted">${escapeHtml(e.dateLabel || '')}</span>
              </div>
              <p class="t-body-sm c-surface" style="white-space:pre-line;">${escapeHtml(e.body)}</p>
              ${clues.length ? `
                <div class="sub-panel stack-xs" style="padding:8px 10px;margin-top:4px;">
                  <div class="t-label-sm c-primary">INDIZI E OBIETTIVI</div>
                  ${clues.map(cl => `<div class="t-body-sm ${cl.done ? 'c-muted' : 'c-surface'}">${cl.done ? '☑' : '☐'} ${escapeHtml(cl.text)}</div>`).join('')}
                </div>
              ` : ''}
              ${e.note ? `<p class="t-body-sm c-muted" style="font-style:italic;margin-top:2px;">Appunto personale: ${escapeHtml(e.note)}</p>` : ''}
            </article>
          `;
        }).join('') : '<div class="print-card"><p class="t-body-sm c-muted">Nessuna voce presente nel diario.</p></div>'}

        <footer class="print-footer-note">
          GRIMORIO 5E — DIARIO DI SESSIONE • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintParty(party, allCharacters, activeId, themeMeta) {
    const byId = new Map(allCharacters.map(c => [c.id, c]));
    const members = (party.memberIds || []).map(id => byId.get(id)).filter(Boolean);
    const totalCur = members.reduce((s, m) => s + m.vitals.hp, 0);
    const totalMax = members.reduce((s, m) => s + m.vitals.maxHp, 0);
    const groupPct = totalMax > 0 ? Math.round((totalCur / totalMax) * 100) : 0;
    let bestPerc = { score: 0, name: '—' };
    members.forEach(m => {
      const pp = passivePerception(m);
      if (pp >= bestPerc.score) bestPerc = { score: pp, name: m.name };
    });

    return `
      <section class="print-page-sheet">
        <header class="print-card row-between">
          <div class="stack-xs">
            <div class="row-wrap">
              <h1 class="t-headline-lg c-surface">Panoramica del Party</h1>
              <span class="pill pill-sm pill-primary-soft t-mono-sm">${members.length} ${members.length === 1 ? 'Avventuriero' : 'Avventurieri'}</span>
            </div>
            <p class="t-body-sm c-muted">Stato vitale del gruppo, ordine di marcia, turni di guardia e bottino condiviso</p>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-primary">GRIMORIO 5E</div>
            <div class="t-body-sm c-muted">Stile: ${escapeHtml(themeMeta.name)}</div>
          </div>
        </header>

        <div class="print-grid-4">
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">SALUTE GRUPPO</span>
            <span class="t-mono-lg ${hpColorClass(totalCur, totalMax)}">${totalCur} / ${totalMax} PF</span>
            <span class="t-body-sm c-muted">${totalMax ? `${groupPct}%` : '—'}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">PERCEZ. PASSIVA MAX</span>
            <span class="t-mono-lg c-primary">${members.length ? bestPerc.score : '—'}</span>
            <span class="t-body-sm c-muted">${escapeHtml(bestPerc.name)}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">ORDINE DI MARCIA</span>
            <span class="t-body-md c-surface">${escapeHtml(party.marchOrder || members.map(m => m.name.split(' ')[0]).join(' → ') || '—')}</span>
          </div>
          <div class="print-card stack-xs">
            <span class="t-label-sm c-muted">CASSA COMUNE</span>
            <span class="t-mono-lg c-tertiary">${party.commonGold || 0} MO</span>
            <span class="t-body-sm c-muted">${(party.sharedLoot || []).length} oggetti condivisi</span>
          </div>
        </div>

        <div class="print-grid-2">
          ${members.map(m => `
            <article class="print-card stack-sm">
              <div class="row-between">
                <div class="row-sm">
                  <img src="${characterPortraitSrc(m)}" alt="${escapeHtml(m.name)}" class="portrait portrait-sm">
                  <div>
                    <strong class="t-title-md c-surface">${escapeHtml(m.name)}</strong>${m.id === activeId ? ' <span class="pill pill-sm pill-primary t-label-sm">Attivo</span>' : ''}
                    <div class="t-body-sm c-muted">${escapeHtml([m.race, m.className, `Liv. ${m.level}`].filter(Boolean).join(' • '))}</div>
                  </div>
                </div>
                <span class="t-mono-md ${hpColorClass(m.vitals.hp, m.vitals.maxHp)}">${m.vitals.hp}/${m.vitals.maxHp} PF</span>
              </div>
              <div class="party-stats-4">
                <div class="stat-mini"><div class="t-label-sm c-muted">CA</div><div class="t-mono-sm">${m.vitals.ac}</div></div>
                <div class="stat-mini"><div class="t-label-sm c-muted">PERC.</div><div class="t-mono-sm c-primary">${passivePerception(m)}</div></div>
                <div class="stat-mini"><div class="t-label-sm c-muted">INIZ.</div><div class="t-mono-sm">${formatSigned(initiativeMod(m))}</div></div>
                <div class="stat-mini"><div class="t-label-sm c-muted">CD</div><div class="t-mono-sm c-primary">${spellDC(m)}</div></div>
              </div>
            </article>
          `).join('')}
        </div>

        <div class="print-grid-2">
          <div class="print-card stack-sm">
            <div class="t-label-lg c-primary">TURNI DI GUARDIA</div>
            ${(party.watches || []).length ? `
              <table class="print-table">
                ${party.watches.map(w => `<tr><td class="t-body-sm">${escapeHtml(w.slot)}</td><td class="t-body-sm c-primary" style="text-align:right;"><strong>${escapeHtml(w.guard)}</strong></td></tr>`).join('')}
              </table>
            ` : '<p class="t-body-sm c-muted">Nessun turno configurato.</p>'}
          </div>
          <div class="print-card stack-sm">
            <div class="t-label-lg c-primary">BOTTINO CONDIVISO</div>
            ${(party.sharedLoot || []).length ? `
              <table class="print-table">
                ${party.sharedLoot.map(l => `
                  <tr>
                    <td><strong class="t-body-sm c-surface">${escapeHtml(l.name)}</strong>${l.note ? `<div class="t-body-sm c-muted">${escapeHtml(l.note)}</div>` : ''}</td>
                    <td class="t-mono-sm c-primary" style="text-align:right;white-space:nowrap;">${escapeHtml(l.qty || '×1')}</td>
                  </tr>
                `).join('')}
              </table>
            ` : '<p class="t-body-sm c-muted">Nessun oggetto condiviso.</p>'}
          </div>
        </div>

        <footer class="print-footer-note">
          GRIMORIO 5E — PANORAMICA DEL PARTY • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintCombattimento(combat, allCharacters, themeMeta) {
    const byId = new Map(allCharacters.map(c => [c.id, c]));
    const list = combat.combatants || [];
    const activeComb = list[combat.activeTurn] || null;
    const getSt = (c) => {
      if (c.characterId && byId.has(c.characterId)) {
        const ch = byId.get(c.characterId);
        return { cur: ch.vitals.hp, max: ch.vitals.maxHp, ac: ch.vitals.ac, conds: ch.conditions || [] };
      }
      return { cur: c.hp, max: c.maxHp, ac: c.ac, conds: c.conditions || [] };
    };
    const alliesAlive = list.filter(c => c.role === 'ally' && getSt(c).cur > 0).length;
    const enemiesAlive = list.filter(c => c.role === 'enemy' && getSt(c).cur > 0).length;

    return `
      <section class="print-page-sheet">
        <header class="print-card row-between">
          <div class="stack-xs">
            <div class="row-wrap">
              <h1 class="t-headline-lg c-surface">Tracker di Combattimento</h1>
              <span class="pill pill-sm pill-warning t-mono-sm">Round ${combat.round || 1}</span>
            </div>
            <p class="t-body-sm c-muted">${escapeHtml(combat.encounterName || 'Scontro')} • ${alliesAlive} Alleati • ${enemiesAlive} Nemici attivi</p>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-primary">GRIMORIO 5E</div>
            <div class="t-body-sm c-muted">Stile: ${escapeHtml(themeMeta.name)}</div>
          </div>
        </header>

        <div class="print-card stack-sm">
          <div class="row-between">
            <span class="t-label-lg c-primary">ORDINE DI INIZIATIVA (${list.length})</span>
            ${activeComb ? `<span class="t-body-sm c-primary"><strong>Turno attuale: ${escapeHtml(activeComb.name)}</strong></span>` : ''}
          </div>
          ${list.length ? `
            <table class="print-table">
              <thead>
                <tr>
                  <th style="width:50px;">INIZ.</th>
                  <th>COMBATTENTE</th>
                  <th style="width:80px;">RUOLO</th>
                  <th style="width:55px;text-align:center;">CA</th>
                  <th style="width:85px;text-align:right;">PF</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((c, idx) => {
                  const st = getSt(c);
                  const isAct = idx === combat.activeTurn;
                  return `
                    <tr>
                      <td class="t-mono-md c-primary">${c.init}</td>
                      <td>
                        <strong class="t-body-md c-surface">${isAct ? '▶ ' : ''}${escapeHtml(c.name)}</strong>
                        ${st.conds.length ? ` <span class="pill pill-sm pill-warning t-label-sm">${escapeHtml(st.conds.join(', '))}</span>` : ''}
                        ${c.note ? `<div class="t-body-sm c-muted">${escapeHtml(c.note)}</div>` : ''}
                      </td>
                      <td class="t-body-sm ${c.role === 'ally' ? 'c-success' : 'c-error'}">${c.role === 'ally' ? 'Alleato' : 'Nemico'}</td>
                      <td class="t-mono-sm c-surface" style="text-align:center;">${st.ac}</td>
                      <td class="t-mono-sm ${hpColorClass(st.cur, st.max)}" style="text-align:right;">${st.cur} / ${st.max}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          ` : '<p class="t-body-sm c-muted">Nessun combattente inserito.</p>'}
        </div>

        ${(combat.log || []).length ? `
          <div class="print-card stack-sm">
            <div class="t-label-lg c-primary">REGISTRO DI COMBATTIMENTO</div>
            <table class="print-table">
              ${combat.log.slice(0, 14).map(line => `<tr><td class="t-body-sm c-surface">${line}</td></tr>`).join('')}
            </table>
          </div>
        ` : ''}

        <footer class="print-footer-note">
          GRIMORIO 5E — TRACKER DI COMBATTIMENTO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  function buildPrintArchivio(characters, activeId, themeMeta) {
    return `
      <section class="print-page-sheet">
        <header class="print-card row-between">
          <div class="stack-xs">
            <div class="row-wrap">
              <h1 class="t-headline-lg c-surface">Archivio Schede Personaggio</h1>
              <span class="pill pill-sm pill-primary-soft t-mono-sm">${characters.length} ${characters.length === 1 ? 'scheda' : 'schede'} in DB</span>
            </div>
            <p class="t-body-sm c-muted">Elenco completo dei personaggi salvati nel database Grimorio</p>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-primary">GRIMORIO 5E</div>
            <div class="t-body-sm c-muted">Stile: ${escapeHtml(themeMeta.name)}</div>
          </div>
        </header>

        <div class="print-card stack-sm">
          <table class="print-table">
            <thead>
              <tr>
                <th>PERSONAGGIO</th>
                <th style="width:58px;text-align:center;">LIV.</th>
                <th style="width:76px;text-align:center;">PF</th>
                <th style="width:48px;text-align:center;">CA</th>
                <th style="width:58px;text-align:center;">PERC.</th>
                <th style="width:110px;text-align:right;">CONTENUTI</th>
              </tr>
            </thead>
            <tbody>
              ${characters.map(c => `
                <tr>
                  <td>
                    <div class="row-sm">
                      <img src="${characterPortraitSrc(c)}" alt="" class="portrait portrait-sm">
                      <div>
                        <strong class="t-body-md c-surface">${escapeHtml(c.name)}</strong>${c.id === activeId ? ' <span class="pill pill-sm pill-primary t-label-sm">Attivo</span>' : ''}
                        <div class="t-body-sm c-muted">${escapeHtml([c.race, c.className, c.subclass].filter(Boolean).join(' • ') || 'Scheda personalizzabile')}</div>
                      </div>
                    </div>
                  </td>
                  <td class="t-mono-sm c-primary" style="text-align:center;">${c.level}</td>
                  <td class="t-mono-sm ${hpColorClass(c.vitals.hp, c.vitals.maxHp)}" style="text-align:center;">${c.vitals.hp}/${c.vitals.maxHp}</td>
                  <td class="t-mono-sm c-surface" style="text-align:center;">${c.vitals.ac}</td>
                  <td class="t-mono-sm c-surface" style="text-align:center;">${passivePerception(c)}</td>
                  <td class="t-body-sm c-muted" style="text-align:right;">${(c.spells || []).length} inc. • ${(c.inventory || []).length} ogg.</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <footer class="print-footer-note">
          GRIMORIO 5E — ARCHIVIO DATABASE SCHEDE • STILE ${escapeHtml(themeMeta.name.toUpperCase())}
        </footer>
      </section>
    `;
  }

  async function printPage(pageId = 'scheda') {
    if (!window.GrimorioDB) return;
    const themeMeta = THEMES.find(t => t.id === getTheme()) || THEMES[0];
    let html = '';
    let docTitle = 'Grimorio — Stampa';

    if (pageId === 'archivio') {
      const [chars, activeId] = await Promise.all([
        GrimorioDB.getAllCharacters(),
        GrimorioDB.getActiveCharacterId()
      ]);
      if (!chars.length) {
        showToast('Archivio Vuoto', 'Crea almeno una scheda prima di stampare l\'archivio', 'print', false);
        return;
      }
      html = buildPrintArchivio(chars, activeId, themeMeta);
      docTitle = 'Archivio Schede — Grimorio';
    } else if (pageId === 'party') {
      const [chars, activeId, party] = await Promise.all([
        GrimorioDB.getAllCharacters(),
        GrimorioDB.getActiveCharacterId(),
        GrimorioDB.getPartyConfig()
      ]);
      if (!(party.memberIds || []).length) {
        showToast('Party Vuoto', 'Seleziona almeno un membro del party prima di stampare', 'print', false);
        return;
      }
      html = buildPrintParty(party, chars, activeId, themeMeta);
      docTitle = 'Panoramica del Party — Grimorio';
    } else if (pageId === 'combattimento') {
      const [chars, combat] = await Promise.all([
        GrimorioDB.getAllCharacters(),
        GrimorioDB.getCombatState()
      ]);
      if (!(combat.combatants || []).length) {
        showToast('Scontro Vuoto', 'Aggiungi almeno un combattente prima di stampare', 'print', false);
        return;
      }
      html = buildPrintCombattimento(combat, chars, themeMeta);
      docTitle = `${combat.encounterName || 'Combattimento'} — Grimorio`;
    } else {
      const c = await GrimorioDB.getActiveCharacter();
      if (!c) {
        showToast('Nessuna Scheda', 'Crea o seleziona una scheda prima di stampare', 'print', false);
        return;
      }
      if (pageId === 'incantesimi') {
        html = buildPrintIncantesimi(c, themeMeta);
        docTitle = `${c.name} — Incantesimi | Grimorio`;
      } else if (pageId === 'inventario') {
        html = buildPrintInventario(c, themeMeta);
        docTitle = `${c.name} — Inventario | Grimorio`;
      } else if (pageId === 'diario') {
        html = buildPrintDiario(c, themeMeta);
        docTitle = `${c.name} — Diario | Grimorio`;
      } else {
        html = buildPrintScheda(c, themeMeta);
        docTitle = `${c.name} — Scheda | Grimorio`;
      }
    }

    let container = document.getElementById('grimorio-print-doc');
    if (!container) {
      container = document.createElement('div');
      container.id = 'grimorio-print-doc';
      document.body.appendChild(container);
    }
    container.innerHTML = html;

    const prevTitle = document.title;
    document.title = docTitle;

    const cleanup = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    setTimeout(() => {
      window.print();
    }, 60);
  }

  async function printActiveCharacter() {
    return printPage('scheda');
  }

  initTheme();

  window.Grimorio = {
    ABILITIES_META,
    SKILLS_META,
    THEMES,
    rules: {
      abilityMod,
      proficiencyBonus,
      saveMod,
      skillMod,
      passivePerception,
      initiativeMod,
      spellDC,
      spellAttack,
      carryCapacityKg,
      formatSigned
    },
    escapeHtml,
    makeMonogramSvg,
    characterPortraitSrc,
    compressImageFile,
    formatRelativeDate,
    getTheme,
    setTheme,
    toggleTheme,
    toggleStyleMenu,
    closeStyleMenu,
    printPage,
    printActiveCharacter,
    renderSidebar,
    openCreateCharacterModal,
    closeCreateCharacterModal,
    _applyCreateStats,
    _rollCreateStats,
    triggerJsonImport,
    renderNoCharacterState,
    showToast,
    hideToast,
    rollD20,
    rollFormula,
    rollDiceExpression,
    triggerRest,
    hpColorClass,
    hpBarClass
  };
})();
