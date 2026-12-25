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

  const PLAYER_NAV_PAGES = [
    { id: 'scheda', href: 'index.html', icon: 'person', label: 'Il mio PG' },
    { id: 'incantesimi', href: 'incantesimi.html', icon: 'auto_awesome', label: 'Magia' },
    { id: 'inventario', href: 'inventario.html', icon: 'backpack', label: 'Zaino' },
    { id: 'diario', href: 'diario.html', icon: 'history_edu', label: 'Diario' },
    { id: 'sessione', href: 'sessione.html', icon: 'shield', label: 'Sessione' },
    { id: 'sync', href: 'sync.html', icon: 'sync', label: 'Sync' },
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Archivio' },
    { id: 'guida', href: 'guida.html', icon: 'help', label: 'Guida' }
  ];

  const MASTER_NAV_PAGES = [
    { id: 'dm-campagna', href: 'dm-campagna.html', icon: 'castle', label: 'Campagna' },
    { id: 'party', href: 'party.html', icon: 'groups', label: 'Party' },
    { id: 'dm-incontri', href: 'dm-incontri.html', icon: 'calculate', label: 'Incontri' },
    { id: 'dm-bestiario', href: 'dm-bestiario.html', icon: 'skull', label: 'Bestiario & PNG' },
    { id: 'combattimento', href: 'combattimento.html', icon: 'swords', label: 'Iniziativa' },
    { id: 'dm-note', href: 'dm-note.html', icon: 'edit_note', label: 'Note DM' },
    { id: 'sync', href: 'sync.html', icon: 'sync', label: 'Sync' },
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Backup & Schede' },
    { id: 'guida', href: 'guida.html', icon: 'help', label: 'Guida' }
  ];

  const APP_CFG = window.GRIMORIO_APP || {};

  // Resolve a logical page id to the file of the current app (Master / Player / legacy hub)
  function pageHref(id) {
    const map = APP_CFG.pages || {};
    if (map[id]) return map[id];
    const found = [...PLAYER_NAV_PAGES, ...MASTER_NAV_PAGES].find(p => p.id === id);
    return found ? found.href : 'index.html';
  }

  function getNavForRole(role) {
    if (Array.isArray(APP_CFG.nav) && APP_CFG.nav.length) return APP_CFG.nav;
    return role === 'master' ? MASTER_NAV_PAGES : PLAYER_NAV_PAGES;
  }

  const PAGE_ALLOWED_ROLES = {
    regia: ['master'],
    scheda: ['player', 'master'],
    incantesimi: ['player', 'master'],
    inventario: ['player', 'master'],
    diario: ['player', 'master'],
    archivio: ['player', 'master'],
    sessione: ['player'],
    sync: ['player', 'master'],
    'dm-campagna': ['master'],
    party: ['master'],
    'dm-incontri': ['master'],
    'dm-bestiario': ['master'],
    combattimento: ['master'],
    'dm-note': ['master'],
    guida: ['player', 'master']
  };

  const NAV_PAGES = PLAYER_NAV_PAGES;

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
    if (iconEl) {
      delete iconEl.dataset.svgReady;
      iconEl.textContent = meta.icon;
      if (window.GrimorioIcons && GrimorioIcons.isFallbackActive()) {
        GrimorioIcons.replaceElement(iconEl);
      }
    }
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
      const ctx = document.getElementById('grimorio-roll-ctx');
      if (ctx && !ctx.hidden && !ctx.contains(e.target)) hideRollContextMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeStyleMenu();
        hideRollContextMenu();
        document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(m => { m.hidden = true; });
        return;
      }
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.modal-backdrop:not([hidden])')) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        rollD20('Lancio Rapido d20', 0);
      } else if ((e.key === 'e' || e.key === 'E') && typeof window.toggleEditMode === 'function') {
        e.preventDefault();
        window.toggleEditMode();
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        toggleStyleMenu();
      } else if (e.key === '?') {
        e.preventDefault();
        openShortcutsModal();
      }
    });
  }

  // ---------------- Unified Sidebar (Instant Frame-0 Render + Async Char Hydrate) ----------------
  async function renderSidebar(activePageId, options = {}) {
    if (window.GrimorioRoles) {
      const allowed = options.allowedRoles || PAGE_ALLOWED_ROLES[activePageId] || ['player', 'master'];
      const curRole = window.GrimorioRoles.getRole();
      const needsAsyncGate = !curRole || (curRole === 'master' && window.GrimorioRoles.hasMasterPin() && !window.GrimorioRoles.isMasterUnlocked()) || !allowed.includes(curRole);
      if (needsAsyncGate) {
        const ok = await window.GrimorioRoles.enforceRoleOnPage(allowed);
        if (!ok) return;
      }
    }

    if (window.GrimorioIdentity && GrimorioIdentity.isPlayerContext()) {
      await GrimorioIdentity.ensurePlayerIdentity();
    }

    const mount = document.getElementById('sidebar-mount');
    if (!mount) return;

    const currentRole = window.GrimorioRoles ? window.GrimorioRoles.getRole() : 'player';
    const isMaster = currentRole === 'master';
    const navList = getNavForRole(currentRole);

    const navHtml = navList.map(p => {
      const isActive = p.id === activePageId;
      return `
        <a href="${p.href}" class="nav-item${isActive ? ' active' : ''}" ${isActive ? 'aria-current="page"' : ''}>
          <span class="material-symbols-outlined${isActive ? ' icon-fill' : ''}" aria-hidden="true">${p.icon}</span>
          <span>${p.label}</span>
        </a>`;
    }).join('');

    const currentTheme = THEMES.find(t => t.id === getTheme()) || THEMES[0];
    const brandHref = APP_CFG.role ? 'index.html' : (isMaster ? 'dm-campagna.html' : 'index.html');

    // Mount full sidebar frame synchronously if not already rendered (eliminates async FOUC/jump)
    if (!mount.querySelector('.sidebar')) {
      mount.innerHTML = `
        <aside class="sidebar">
          <div class="sidebar-top">
            <div class="brand-row" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <a href="${brandHref}" class="brand-link">
                <div class="brand-mark">
                  <span class="material-symbols-outlined icon-fill" aria-hidden="true">${isMaster ? 'castle' : 'menu_book'}</span>
                </div>
                <div>
                  <div class="brand-title">${APP_CFG.appName ? escapeHtml(APP_CFG.appName) : 'Grimorio'}</div>
                  <div class="brand-subtitle">${isMaster ? 'Console Master' : 'Scheda Giocatore'}</div>
                </div>
              </a>
              <a href="${pageHref('guida')}" class="guide-quick-btn${activePageId === 'guida' ? ' active' : ''}" title="Apri la Guida Interattiva completa" aria-label="Apri la Guida Interattiva">
                <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">help</span>
                <span>Guida</span>
              </a>
            </div>

            <button type="button" class="role-pill ${isMaster ? 'role-master' : 'role-player'}" style="width:100%;justify-content:space-between;" onclick="window.GrimorioRoles && GrimorioRoles.openRoleSettingsModal()" title="Cambia modalità Giocatore / Master o gestisci PIN">
              <span>${isMaster ? '👑 Modalità Master' : '⚔️ Modalità Giocatore'}</span>
              <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">swap_horiz</span>
            </button>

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

            <div id="sidebar-switcher-slot" class="sidebar-switcher">
              <div class="t-label-sm c-muted">PERSONAGGIO ATTIVO</div>
              <div class="t-body-sm c-muted" style="min-height:33px;display:flex;align-items:center;">Caricamento...</div>
            </div>

            <div id="sidebar-player-id-slot"></div>
            <div id="sidebar-live-slot"></div>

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

            <div class="sidebar-util-row">
              <button type="button" id="sidebar-sfx-btn" onclick="Grimorio.toggleSfx()" class="sidebar-btn-leather" title="Attiva o disattiva gli effetti sonori">
                <span id="sidebar-sfx-icon" class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">${isSfxEnabled() ? 'volume_up' : 'volume_off'}</span>
                <span id="sidebar-sfx-label">${isSfxEnabled() ? 'Audio' : 'Muto'}</span>
              </button>
              <button type="button" onclick="window.GrimorioHelp ? GrimorioHelp.openGlossaryModal() : Grimorio.openShortcutsModal()" class="sidebar-btn-leather" title="Dizionario D&D Semplice (spiega CA, PF, CD, Slot...)">
                <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">menu_book</span>
                <span>Dizionario</span>
              </button>
              <button type="button" onclick="Grimorio.openRollHistoryModal()" class="sidebar-btn-leather" style="padding:7px 6px;" title="Registro dei tiri di dado della sessione" aria-label="Registro tiri di dado">
                <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">history</span>
              </button>
            </div>

            <div class="dice-tray">
              <div class="row-between" style="margin-bottom:6px;">
                <span class="t-label-sm c-muted">LANCIO RAPIDO</span>
                <span class="dice-mode-group" role="group" aria-label="Modalità d20">
                  <button type="button" data-roll-mode="normal" onclick="Grimorio.setRollMode('normal')" class="dice-mode-btn${getRollMode() === 'normal' ? ' active' : ''}" title="Tiro Normale">N</button>
                  <button type="button" data-roll-mode="adv" onclick="Grimorio.setRollMode('adv')" class="dice-mode-btn${getRollMode() === 'adv' ? ' active' : ''}" title="Vantaggio (2d20 più alto)">V↑</button>
                  <button type="button" data-roll-mode="dis" onclick="Grimorio.setRollMode('dis')" class="dice-mode-btn${getRollMode() === 'dis' ? ' active' : ''}" title="Svantaggio (2d20 più basso)">S↓</button>
                </span>
              </div>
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
    }

    bindGlobalMenuDismiss();
    updateStyleDropdownUI();
    if (window.GrimorioIdentity && typeof window.GrimorioIdentity.renderPlayerBadge === 'function') {
      window.GrimorioIdentity.renderPlayerBadge();
    }
    if (window.GrimorioIcons && typeof window.GrimorioIcons.sweep === 'function') {
      window.GrimorioIcons.sweep(mount);
    }
    if (window.GrimorioLive && typeof window.GrimorioLive.mount === 'function') {
      try { window.GrimorioLive.mount(activePageId); } catch (err) { console.warn('GrimorioLive mount failed', err); }
    }
    if (window.GrimorioHelp && typeof window.GrimorioHelp.mountPageTip === 'function') {
      try { window.GrimorioHelp.mountPageTip(activePageId); } catch (err) { console.warn('GrimorioHelp mount failed', err); }
    }

    await refreshSidebarSwitcher(options);
  }

  async function refreshSidebarSwitcher(options = {}) {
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

    const slot = document.getElementById('sidebar-switcher-slot');
    if (slot) {
      slot.innerHTML = characters.length
        ? `
          <label for="sidebar-char-select" class="t-label-sm c-muted">PERSONAGGIO ATTIVO</label>
          <select id="sidebar-char-select" class="input-field sidebar-select" aria-label="Seleziona personaggio attivo">
            ${characters.map(c => `
              <option value="${escapeHtml(c.id)}" ${c.id === activeId ? 'selected' : ''}>
                ${escapeHtml(c.name)} (Liv. ${c.level})
              </option>
            `).join('')}
          </select>`
        : `
          <div class="t-label-sm c-muted">I TUOI PERSONAGGI</div>
          <div class="t-body-sm c-muted">Nessun eroe ancora salvato</div>`;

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
  }

  function animateTabSwap(el) {
    if (!el) return;
    el.classList.remove('tabpanel-fade');
    requestAnimationFrame(() => el.classList.add('tabpanel-fade'));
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
            <h2 id="g-new-char-title" class="t-headline-md c-surface">Crea il tuo Personaggio</h2>
            <p class="t-body-sm c-muted">3 passi veloci: scegli Razza e Classe e pensiamo noi ai calcoli. Potrai cambiare tutto quando vuoi.</p>
          </div>
          <button type="button" onclick="Grimorio.closeCreateCharacterModal()" aria-label="Chiudi">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="g-new-char-form" class="stack-md">
          <div class="row-xs">
            <span class="wizard-step-badge">1</span>
            <span class="t-label-sm c-primary">CHI È IL TUO EROE</span>
          </div>
          <div class="row-md">
            <img id="g-new-portrait-preview" alt="Anteprima ritratto" class="portrait">
            <div class="stack-xs" style="flex:1;">
              <label for="g-new-name" class="t-label-sm c-muted">NOME PERSONAGGIO *</label>
              <input id="g-new-name" type="text" required placeholder="Es. Lyra Ventoargento, Thorin..." class="input-field">
              <div class="row-sm" style="margin-top:4px;">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  <span class="material-symbols-outlined" style="font-size:15px">upload</span>
                  <span>Scegli Ritratto</span>
                  <input id="g-new-portrait-file" type="file" accept="image/*" hidden>
                </label>
                <button type="button" id="g-new-portrait-clear" class="t-body-sm c-muted" hidden>Rimuovi</button>
              </div>
            </div>
          </div>

          <div class="sub-panel stack-xs" style="border-color:var(--color-gold-border);">
            <div class="row-between" style="flex-wrap:wrap;gap:6px;">
              <span class="row-xs"><span class="wizard-step-badge">2</span><span class="t-label-sm c-primary">RAZZA E CLASSE (CALCOLO AUTOMATICO)</span></span>
              <button type="button" id="g-wiz-apply-btn" class="chip-filter">Compila tutto per me</button>
            </div>
            <div class="form-grid-2">
              <div class="stack-xs">
                <label for="g-new-race" class="t-label-sm c-muted">RAZZA / SPECIE</label>
                <input id="g-new-race" list="g-race-presets" type="text" placeholder="Es. Elfo, Umano, Nano..." class="input-field">
                <datalist id="g-race-presets">
                  <option value="Umano"></option><option value="Elfo"></option><option value="Nano"></option>
                  <option value="Halfling"></option><option value="Dragonide"></option><option value="Gnomo"></option>
                  <option value="Mezzelfo"></option><option value="Mezzorco"></option><option value="Tiefling"></option>
                </datalist>
              </div>
              <div class="stack-xs">
                <label for="g-new-class" class="t-label-sm c-muted">CLASSE</label>
                <input id="g-new-class" list="g-class-presets" type="text" placeholder="Es. Mago, Guerriero, Ladro..." class="input-field">
                <datalist id="g-class-presets">
                  <option value="Barbaro"></option><option value="Bardo"></option><option value="Chierico"></option>
                  <option value="Druido"></option><option value="Guerriero"></option><option value="Ladro"></option>
                  <option value="Mago"></option><option value="Monaco"></option><option value="Paladino"></option>
                  <option value="Ranger"></option><option value="Stregone"></option><option value="Warlock"></option>
                </datalist>
              </div>
              <div class="stack-xs">
                <label for="g-new-subclass" class="t-label-sm c-muted">SOTTOCLASSE (FACOLTATIVA)</label>
                <input id="g-new-subclass" type="text" placeholder="Es. Invocazione, Campione..." class="input-field">
              </div>
              <div class="stack-xs">
                <label for="g-new-alignment" class="t-label-sm c-muted">CARATTERE / ALLINEAMENTO</label>
                <input id="g-new-alignment" type="text" placeholder="Es. Neutrale Buono" class="input-field">
              </div>
            </div>
            <div id="g-wiz-hint" class="t-body-sm c-muted">Scegli una Classe o una Razza: calcoliamo subito Punti Ferita, Classe Armatura, Tiri Salvezza, Slot Magia e Risorse di Classe!</div>
          </div>

          <div class="form-grid-4">
            <div class="stack-xs">
              <label for="g-new-level" class="t-label-sm c-muted">LIVELLO</label>
              <input id="g-new-level" type="number" min="1" max="20" value="1" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="g-new-hp" class="t-label-sm c-muted">PUNTI FERITA MAX</label>
              <input id="g-new-hp" type="number" min="1" max="999" value="10" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="g-new-ac" class="t-label-sm c-muted">CLASSE ARMATURA</label>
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
            <div class="row-between" style="flex-wrap:wrap;gap:6px;">
              <span class="row-xs"><span class="wizard-step-badge">3</span><span class="t-label-sm c-primary">CARATTERISTICHE INIZIALI</span></span>
              <div class="row-xs" style="flex-wrap:wrap;">
                <button type="button" onclick="Grimorio._applyOptimalStandardArray()" class="chip-filter" title="Assegna automaticamente 15, 14, 13, 12, 10, 8 alle caratteristiche migliori per la tua classe">Punteggi Consigliati</button>
                <button type="button" onclick="Grimorio._applyCreateStats([10,10,10,10,10,10])" class="chip-filter">Tutti 10</button>
                <button type="button" onclick="Grimorio._rollCreateStats()" class="chip-filter" title="Tira 4 dadi da 6 per caratteristica e scarta il più basso">Tira i Dadi (4d6)</button>
              </div>
            </div>
            <div class="form-grid-6">
              ${ABILITIES_META.map(a => `
                <div class="stack-xs" style="text-align:center;">
                  <label for="g-stat-${a.key}" class="t-label-sm c-muted" title="${a.name}">${a.short}</label>
                  <input id="g-stat-${a.key}" type="number" min="1" max="30" value="10" class="input-field t-mono-md" style="text-align:center;padding:6px 4px;">
                </div>
              `).join('')}
            </div>
          </div>

          <div id="g-new-owner-wrap" class="form-grid-2" hidden>
            <div class="stack-xs">
              <label for="g-new-owner-code" class="t-label-sm c-muted">CODICE GIOCATORE (FACOLTATIVO)</label>
              <input id="g-new-owner-code" type="text" placeholder="Es. PLR-MARC" class="input-field t-mono-sm">
            </div>
            <div class="stack-xs">
              <label for="g-new-owner-name" class="t-label-sm c-muted">NOME GIOCATORE (FACOLTATIVO)</label>
              <input id="g-new-owner-name" type="text" placeholder="Es. Marco" class="input-field">
            </div>
          </div>

          <div class="row-between" style="justify-content:flex-end;">
            <button type="button" onclick="Grimorio.closeCreateCharacterModal()" class="btn btn-secondary">Annulla</button>
            <button type="submit" class="btn btn-primary">
              <span class="material-symbols-outlined" aria-hidden="true">save</span>
              <span>Crea Personaggio</span>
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

    const syncWizardPreview = (applyStatsToo = false) => {
      if (!window.GrimorioCompendium) return;
      const clsName = document.getElementById('g-new-class').value.trim();
      const raceName = document.getElementById('g-new-race').value.trim();
      const lv = Math.max(1, Math.min(20, parseInt(document.getElementById('g-new-level').value, 10) || 1));
      const tpl = GrimorioCompendium.CLASS_TEMPLATES[clsName];
      const rTpl = GrimorioCompendium.RACE_TEMPLATES[raceName];
      if (applyStatsToo) {
        const stats = GrimorioCompendium.buildOptimalStandardArray(clsName, raceName);
        ABILITIES_META.forEach(a => {
          const inp = document.getElementById(`g-stat-${a.key}`);
          if (inp) inp.value = stats[a.key] ?? 10;
        });
      }
      const mods = {};
      ABILITIES_META.forEach(a => {
        mods[a.key] = abilityMod(parseInt(document.getElementById(`g-stat-${a.key}`).value, 10) || 10);
      });
      if (tpl) {
        document.getElementById('g-new-hd').value = tpl.hitDie;
        const conScore = parseInt(document.getElementById('g-stat-cos').value, 10) || 10;
        document.getElementById('g-new-hp').value = GrimorioCompendium.calcSuggestedHp(clsName, lv, conScore);
        document.getElementById('g-new-ac').value = tpl.acCalc(mods);
      }
      const hintEl = document.getElementById('g-wiz-hint');
      if (hintEl) {
        const parts = [];
        if (tpl) {
          const res = tpl.resourcesForLevel(lv, mods).map(r => `${r.name} (${r.max})`).join(', ');
          parts.push(`<strong>${escapeHtml(tpl.name)}</strong>: ${tpl.hitDie}, ${escapeHtml(tpl.acDesc)}${res ? ` · Risorse: ${escapeHtml(res)}` : ''}`);
        }
        if (rTpl) parts.push(`<strong>${escapeHtml(rTpl.name)}</strong>: ${escapeHtml(rTpl.note)} (${rTpl.speed})`);
        hintEl.innerHTML = parts.length ? parts.join(' &nbsp;|&nbsp; ') : 'Scegli una Classe o Razza 5e per precompilare Dado Vita, PF, CA, Tiri Salvezza, Slot e Risorse di Classe!';
      }
    };

    document.getElementById('g-wiz-apply-btn').addEventListener('click', () => {
      syncWizardPreview(true);
      showToast('Wizard 5e', 'Caratteristiche, PF, CA e template applicati!', 'auto_awesome', false);
    });
    document.getElementById('g-new-class').addEventListener('change', () => syncWizardPreview(false));
    document.getElementById('g-new-race').addEventListener('change', () => syncWizardPreview(false));
    document.getElementById('g-new-level').addEventListener('change', () => syncWizardPreview(false));

    document.getElementById('g-new-char-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const level = Math.max(1, Math.min(20, parseInt(document.getElementById('g-new-level').value, 10) || 1));
      const hdDie = document.getElementById('g-new-hd').value || 'd8';
      const className = document.getElementById('g-new-class').value.trim();
      const raceName = document.getElementById('g-new-race').value.trim();
      const abilities = {
        for: parseInt(document.getElementById('g-stat-for').value, 10) || 10,
        des: parseInt(document.getElementById('g-stat-des').value, 10) || 10,
        cos: parseInt(document.getElementById('g-stat-cos').value, 10) || 10,
        int: parseInt(document.getElementById('g-stat-int').value, 10) || 10,
        sag: parseInt(document.getElementById('g-stat-sag').value, 10) || 10,
        car: parseInt(document.getElementById('g-stat-car').value, 10) || 10
      };
      const mods = {};
      ABILITIES_META.forEach(a => { mods[a.key] = abilityMod(abilities[a.key]); });
      const tpl = window.GrimorioCompendium ? GrimorioCompendium.CLASS_TEMPLATES[className] : null;
      const rTpl = window.GrimorioCompendium ? GrimorioCompendium.RACE_TEMPLATES[raceName] : null;
      const ownerCodeRaw = document.getElementById('g-new-owner-code')?.value.trim() || '';
      const ownerNameRaw = document.getElementById('g-new-owner-name')?.value.trim() || '';

      const char = GrimorioDB.createBlankCharacter({
        name: nameInp.value.trim() || 'Nuovo Personaggio',
        race: raceName,
        className,
        subclass: document.getElementById('g-new-subclass').value.trim(),
        alignment: document.getElementById('g-new-alignment').value.trim(),
        level,
        maxHp: parseInt(document.getElementById('g-new-hp').value, 10) || 10,
        ac: parseInt(document.getElementById('g-new-ac').value, 10) || 10,
        acDesc: tpl ? tpl.acDesc : 'Base',
        speed: rTpl ? rTpl.speed : '9 m',
        hitDice: `${level}${hdDie}`,
        portrait: pendingPortraitDataUrl,
        abilities,
        saveProfs: tpl ? tpl.saveProfs : undefined,
        spellAbility: tpl ? tpl.spellAbility : 'car',
        slots: tpl ? tpl.slotsForLevel(level) : undefined,
        classResources: tpl ? tpl.resourcesForLevel(level, mods) : [],
        ownerCode: ownerCodeRaw ? (window.GrimorioIdentity ? GrimorioIdentity.normalizePlayerCode(ownerCodeRaw) : ownerCodeRaw.toUpperCase()) : null,
        ownerName: ownerNameRaw
      });

      const saved = await GrimorioDB.saveCharacter(char);
      await GrimorioDB.setActiveCharacterId(saved.id);
      closeCreateCharacterModal();

      if (typeof createCallback === 'function') {
        createCallback(saved);
      } else {
        window.location.href = pageHref('scheda');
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

  function _applyOptimalStandardArray() {
    if (window.GrimorioCompendium) {
      const clsName = document.getElementById('g-new-class')?.value.trim() || '';
      const raceName = document.getElementById('g-new-race')?.value.trim() || '';
      const stats = GrimorioCompendium.buildOptimalStandardArray(clsName, raceName);
      ABILITIES_META.forEach(a => {
        const el = document.getElementById(`g-stat-${a.key}`);
        if (el) el.value = stats[a.key] ?? 10;
      });
      const lv = Math.max(1, Math.min(20, parseInt(document.getElementById('g-new-level')?.value, 10) || 1));
      const tpl = GrimorioCompendium.CLASS_TEMPLATES[clsName];
      if (tpl) {
        document.getElementById('g-new-hp').value = GrimorioCompendium.calcSuggestedHp(clsName, lv, stats.cos);
        const mods = {};
        ABILITIES_META.forEach(a => { mods[a.key] = abilityMod(stats[a.key]); });
        document.getElementById('g-new-ac').value = tpl.acCalc(mods);
      }
      return;
    }
    _applyCreateStats([15, 14, 13, 12, 10, 8]);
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
    const ownerWrap = document.getElementById('g-new-owner-wrap');
    if (ownerWrap) {
      const isMaster = (window.GRIMORIO_APP?.role === 'master') || (window.GrimorioRoles?.getRole?.() === 'master');
      ownerWrap.hidden = !isMaster;
    }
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
        <h1 class="t-display-lg c-surface">Il tuo Grimorio è pronto!</h1>
        <p class="t-body-lg c-muted" style="max-width:540px;">
          Non hai ancora nessun personaggio su questo dispositivo. Creiamo il tuo primo eroe D&amp;D 5e in 30 secondi oppure carica un backup già salvato.
        </p>
        <div class="row-wrap" style="justify-content:center; margin-top:8px;">
          <button type="button" id="empty-create-btn" class="btn btn-primary">
            <span class="material-symbols-outlined" aria-hidden="true">person_add</span>
            <span>Crea il tuo primo Eroe</span>
          </button>
          <button type="button" id="empty-import-btn" class="btn btn-secondary">
            <span class="material-symbols-outlined" aria-hidden="true">upload_file</span>
            <span>Carica Backup</span>
          </button>
          <a href="${pageHref('guida')}" class="btn btn-secondary">
            <span class="material-symbols-outlined" aria-hidden="true">help</span>
            <span>Apri la Guida</span>
          </a>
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

  // ---------------- Polyhedral SVG Dice, Heraldic Shield & Conditions SRD ----------------
  const SFX_KEY = 'grimorio_sfx_enabled';
  const ROLL_HISTORY_KEY = 'grimorio_roll_history_v1';
  const ROLL_MODE_KEY = 'grimorio_roll_mode_v1';

  const CONDITIONS_SRD = {
    'Accecato': 'Fallisce automaticamente qualsiasi prova che richieda la vista. I tiri per colpire contro la creatura hanno vantaggio; i suoi tiri per colpire hanno svantaggio.',
    'Affascinato': 'Non può attaccare l’incantatore né bersagliarlo con capacità o effetti magici nocivi. L’incantatore ha vantaggio alle prove di Carisma per interagire socialmente con la creatura.',
    'Afferrato': 'La velocità della creatura scende a 0 e non può beneficiare di bonus alla velocità. Termina se chi afferra è incapacitato o se un effetto allontana la creatura dalla portata.',
    'Assordato': 'Non può sentire e fallisce automaticamente qualsiasi prova di caratteristica che richieda l’udito.',
    'Avvelenato': 'La creatura ha svantaggio ai tiri per colpire e alle prove di caratteristica.',
    'Concentrazione': 'Richiede concentrazione attiva. Se subisci danni devi effettuare un TS su Costituzione con CD = max(10, metà del danno subito). Termina se lanci un altro incantesimo a concentrazione o sei incapacitato.',
    'Incapacitato': 'La creatura non può effettuare azioni né reazioni.',
    'Invisibile': 'Impossibile da vedere senza magia o sensi speciali (è considerata pesantemente oscurata). I suoi tiri per colpire hanno vantaggio e gli attacchi contro di essa hanno svantaggio.',
    'Paralizzato': 'Incapacitato, non può muoversi né parlare. Fallisce automaticamente TS su FOR e DES. Gli attacchi contro di esso hanno vantaggio e quelli entro 1,5 m che colpiscono sono colpi critici.',
    'Pietrificato': 'Trasformato in sostanza solida inanimata, peso ×10, incapacitato. Fallisce TS su FOR e DES, resistenza a tutti i danni, immune a veleni e malattie.',
    'Privo di Sensi': 'Incapacitato, cade prono e lascia cadere ciò che tiene. Fallisce TS su FOR e DES; gli attacchi hanno vantaggio e i colpi entro 1,5 m sono critici.',
    'Prono': 'Può solo strisciare (costo doppio movimento) finché non si alza. Ha svantaggio agli attacchi; gli attacchi contro di esso entro 1,5 m hanno vantaggio, quelli a distanza hanno svantaggio.',
    'Spaventato': 'Svantaggio a prove di caratteristica e tiri per colpire finché la fonte della paura è in linea di vista. Non può avvicinarsi volontariamente alla fonte della paura.',
    'Stordito': 'Incapacitato, non può muoversi e parla a fatica. Fallisce automaticamente TS su FOR e DES; i tiri per colpire contro di esso hanno vantaggio.',
    'Trattenuto': 'Velocità 0. I tiri per colpire contro la creatura hanno vantaggio; i suoi attacchi e i suoi TS su Destrezza hanno svantaggio.'
  };

  function getDieSvg(sides = 20) {
    const s = parseInt(sides, 10) || 20;
    const shapes = {
      4: '<polygon points="20,4 36,33 4,33" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><line x1="20" y1="4" x2="20" y2="33" stroke="currentColor" stroke-width="1" opacity="0.45"/>',
      6: '<rect x="6" y="6" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="14" cy="14" r="1.8" fill="currentColor" opacity="0.5"/><circle cx="26" cy="26" r="1.8" fill="currentColor" opacity="0.5"/>',
      8: '<polygon points="20,3 35,20 20,37 5,20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><line x1="5" y1="20" x2="35" y2="20" stroke="currentColor" stroke-width="1.1" opacity="0.45"/>',
      10: '<polygon points="20,3 35,17 20,37 5,17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><polyline points="5,17 20,23 35,17" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55"/>',
      12: '<polygon points="20,3 33,10 35,25 26,36 14,36 5,25 7,10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><polygon points="20,10 28,15 26,25 14,25 12,15" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.45"/>',
      20: '<polygon points="20,2 35,11 35,29 20,38 5,29 5,11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><polygon points="20,8 30,26 10,26" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.55"/><line x1="20" y1="2" x2="20" y2="8" stroke="currentColor" stroke-width="1" opacity="0.45"/><line x1="35" y1="29" x2="30" y2="26" stroke="currentColor" stroke-width="1" opacity="0.45"/><line x1="5" y1="29" x2="10" y2="26" stroke="currentColor" stroke-width="1" opacity="0.45"/>'
    };
    const body = shapes[s] || shapes[20];
    return `<svg class="die-svg" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">${body}</svg>`;
  }

  function acShieldSvg(acVal) {
    return `
      <div class="ac-shield-wrap" aria-label="Classe Armatura ${acVal}">
        <svg class="ac-shield-svg" viewBox="0 0 64 72" width="54" height="60" aria-hidden="true">
          <path d="M32 3 L58 13 V34 C58 51 46 62 32 69 C18 62 6 51 6 34 V13 Z" fill="var(--color-surface-container-low)" stroke="var(--color-gold-border)" stroke-width="2.5"/>
          <path d="M32 8 L53 16 V33 C53 47 43 57 32 63 C21 57 11 47 11 33 V16 Z" fill="none" stroke="var(--color-primary)" stroke-width="1.3" opacity="0.55"/>
        </svg>
        <span class="ac-shield-val t-mono-lg c-surface">${acVal}</span>
      </div>
    `;
  }

  // ---------------- Procedural Web Audio SFX (100% Offline, Optional) ----------------
  let audioCtx = null;

  function isSfxEnabled() {
    const raw = localStorage.getItem(SFX_KEY);
    return raw === null ? true : raw === '1';
  }

  function toggleSfx() {
    const next = !isSfxEnabled();
    localStorage.setItem(SFX_KEY, next ? '1' : '0');
    const ic = document.getElementById('sidebar-sfx-icon');
    const lb = document.getElementById('sidebar-sfx-label');
    if (ic) ic.textContent = next ? 'volume_up' : 'volume_off';
    if (lb) lb.textContent = next ? 'Audio' : 'Muto';
    if (next) sfx.slot();
    showToast('Effetti Sonori', next ? 'Audio procedurale attivato' : 'Audio silenziato', next ? 'volume_up' : 'volume_off', false);
  }

  function getAudioCtx() {
    if (!isSfxEnabled()) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration = 0.09, type = 'triangle', gainPeak = 0.06, delay = 0) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch { /* ignore audio errors */ }
  }

  const sfx = {
    dice() {
      playTone(210, 0.045, 'triangle', 0.055, 0);
      playTone(310, 0.04, 'triangle', 0.05, 0.05);
      playTone(260, 0.055, 'sine', 0.055, 0.1);
    },
    crit() {
      playTone(523.25, 0.12, 'triangle', 0.065, 0.04);
      playTone(659.25, 0.14, 'triangle', 0.065, 0.12);
      playTone(783.99, 0.22, 'sine', 0.075, 0.2);
    },
    fumble() {
      playTone(196, 0.14, 'sawtooth', 0.04, 0.04);
      playTone(146.8, 0.24, 'triangle', 0.055, 0.14);
    },
    slot() {
      playTone(587.3, 0.09, 'sine', 0.05, 0);
      playTone(880, 0.14, 'sine', 0.045, 0.05);
    },
    coin() {
      playTone(1318, 0.06, 'sine', 0.04, 0);
      playTone(1760, 0.1, 'sine', 0.04, 0.05);
    },
    round() {
      playTone(220, 0.24, 'triangle', 0.06, 0);
      playTone(330, 0.22, 'sine', 0.04, 0.05);
    },
    heal() {
      playTone(440, 0.1, 'sine', 0.05, 0);
      playTone(554.37, 0.15, 'sine', 0.05, 0.07);
    },
    damage() {
      playTone(135, 0.12, 'sawtooth', 0.045, 0);
    }
  };

  // ---------------- Roll History (Persistent sessionStorage) & Mode ----------------
  function getRollMode() {
    const m = sessionStorage.getItem(ROLL_MODE_KEY);
    return (m === 'adv' || m === 'dis') ? m : 'normal';
  }

  function setRollMode(mode) {
    const valid = (mode === 'adv' || mode === 'dis') ? mode : 'normal';
    sessionStorage.setItem(ROLL_MODE_KEY, valid);
    document.querySelectorAll('.dice-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.rollMode === valid);
    });
  }

  function getRollHistory() {
    try {
      const raw = sessionStorage.getItem(ROLL_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function pushRollHistory(label, text, badge = '') {
    const list = getRollHistory();
    list.unshift({
      label,
      text,
      badge,
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    });
    if (list.length > 30) list.pop();
    try { sessionStorage.setItem(ROLL_HISTORY_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    // Live table hook: GrimorioLive decides whether the roll is shared (player) or secret (master)
    try { window.dispatchEvent(new CustomEvent('grimorio:roll', { detail: { label, text, badge } })); } catch { /* ignore */ }
  }

  function clearRollHistory() {
    try { sessionStorage.removeItem(ROLL_HISTORY_KEY); } catch { /* ignore */ }
  }

  // ---------------- Context Menu (Right-click Adv/Dis) & Info Modals ----------------
  function ensureUtilityModal() {
    let el = document.getElementById('grimorio-util-modal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'grimorio-util-modal';
    el.className = 'modal-backdrop';
    el.hidden = true;
    el.addEventListener('click', (e) => { if (e.target === el) el.hidden = true; });
    el.innerHTML = `<div id="grimorio-util-panel" class="modal-panel" role="dialog" aria-modal="true"></div>`;
    document.body.appendChild(el);
    return el;
  }

  function openUtilityModal(htmlOrTitle, maybeBodyHtml) {
    const el = ensureUtilityModal();
    let htmlContent = htmlOrTitle;
    if (typeof maybeBodyHtml === 'string') {
      htmlContent = `
        <div class="row-between" style="margin-bottom:10px;">
          <h2 class="t-headline-md c-surface">${escapeHtml(htmlOrTitle)}</h2>
          <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>
        ${maybeBodyHtml}
      `;
    }
    document.getElementById('grimorio-util-panel').innerHTML = htmlContent;
    el.hidden = false;
  }

  function closeUtilityModal() {
    const el = document.getElementById('grimorio-util-modal');
    if (el) el.hidden = true;
  }

  function openRollHistoryModal() {
    const list = getRollHistory();
    openUtilityModal(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">Registro Tiri della Sessione</h2>
          <p class="t-body-sm c-muted">Persistente tra tutte le pagine del Grimorio (${list.length}/30)</p>
        </div>
        <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      ${list.length ? `
        <div class="divide-list" style="max-height:52vh;overflow-y:auto;">
          ${list.map(h => `
            <div class="row-between" style="padding:8px 2px;">
              <div>
                <div class="t-title-md c-surface">${escapeHtml(h.label)}</div>
                <div class="t-body-sm c-muted">${escapeHtml(h.time)}${h.badge ? ` • ${escapeHtml(h.badge)}` : ''}</div>
              </div>
              <span class="t-mono-md c-primary" style="text-align:right;">${escapeHtml(h.text)}</span>
            </div>
          `).join('')}
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" onclick="Grimorio.clearRollHistory(); Grimorio.openRollHistoryModal();" class="btn btn-secondary btn-sm">Svuota Registro</button>
          <button type="button" onclick="Grimorio.closeUtilityModal()" class="btn btn-primary btn-sm">Chiudi</button>
        </div>
      ` : '<div class="empty-state t-body-md">Nessun tiro ancora registrato in questa sessione.</div>'}
    `);
  }

  function openShortcutsModal() {
    openUtilityModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Scorciatoie da Tastiera</h2>
        <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="divide-list">
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Lancia un d20 rapido</span><kbd class="kbd-key">R</kbd></div>
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Attiva/Disattiva Modifica Scheda</span><kbd class="kbd-key">E</kbd></div>
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Apri selettore 6 Temi Fantasy</span><kbd class="kbd-key">T</kbd></div>
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Tiro con Vantaggio / Svantaggio</span><kbd class="kbd-key">Click Destro</kbd></div>
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Chiudi qualsiasi finestra o menu</span><kbd class="kbd-key">Esc</kbd></div>
        <div class="row-between" style="padding:8px 0;"><span class="t-body-md">Mostra questa guida</span><kbd class="kbd-key">?</kbd></div>
      </div>
    `);
  }

  function resolveConditionRule(rawName) {
    const clean = String(rawName || '').trim();
    if (!clean) return null;
    if (/conc\.?|concentrazione/i.test(clean)) return { name: 'Concentrazione', desc: CONDITIONS_SRD['Concentrazione'] };
    const foundKey = Object.keys(CONDITIONS_SRD).find(k => clean.toLowerCase().includes(k.toLowerCase()));
    if (foundKey) return { name: foundKey, desc: CONDITIONS_SRD[foundKey] };
    return { name: clean, desc: 'Condizione personalizzata attiva sul personaggio.' };
  }

  function openConditionInfo(name) {
    const info = resolveConditionRule(name);
    if (!info) return;
    openUtilityModal(`
      <div class="row-between">
        <div class="row-sm">
          <span class="material-symbols-outlined c-warning">info</span>
          <h2 class="t-headline-md c-surface">${escapeHtml(info.name)}</h2>
        </div>
        <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="sub-panel">
        <div class="t-label-sm c-primary" style="margin-bottom:6px;">EFFETTI NEL GIOCO (D&amp;D 5E)</div>
        <p class="t-body-md c-surface" style="line-height:1.55;">${escapeHtml(info.desc)}</p>
      </div>
      <div class="row-between" style="justify-content:flex-end;">
        <button type="button" onclick="Grimorio.closeUtilityModal()" class="btn btn-primary btn-sm">Chiudi</button>
      </div>
    `);
  }

  function openRollContextMenu(event, label, mod = 0) {
    if (event) { event.preventDefault(); event.stopPropagation(); }
    let ctx = document.getElementById('grimorio-roll-ctx');
    if (!ctx) {
      ctx = document.createElement('div');
      ctx.id = 'grimorio-roll-ctx';
      ctx.className = 'roll-context-menu';
      document.body.appendChild(ctx);
    }
    const safeLbl = escapeHtml(label).replace(/'/g, "\\'");
    const m = parseInt(mod, 10) || 0;
    ctx.innerHTML = `
      <div class="t-label-sm c-muted" style="padding:4px 8px 6px;border-bottom:1px solid var(--color-outline-subtle);">${escapeHtml(label)} (${formatSigned(m)})</div>
      <button type="button" onclick="Grimorio.hideRollContextMenu(); Grimorio.rollD20('${safeLbl}', ${m}, 'normal')" class="ctx-item"><span>Tiro Normale (1d20)</span></button>
      <button type="button" onclick="Grimorio.hideRollContextMenu(); Grimorio.rollD20('${safeLbl}', ${m}, 'adv')" class="ctx-item c-success"><strong>Vantaggio (2d20 ↑)</strong></button>
      <button type="button" onclick="Grimorio.hideRollContextMenu(); Grimorio.rollD20('${safeLbl}', ${m}, 'dis')" class="ctx-item c-error"><strong>Svantaggio (2d20 ↓)</strong></button>
    `;
    ctx.hidden = false;
    const x = Math.min(window.innerWidth - 210, Math.max(10, (event?.clientX || 120)));
    const y = Math.min(window.innerHeight - 160, Math.max(10, (event?.clientY || 120)));
    ctx.style.left = `${x}px`;
    ctx.style.top = `${y}px`;
  }

  function hideRollContextMenu() {
    const ctx = document.getElementById('grimorio-roll-ctx');
    if (ctx) ctx.hidden = true;
  }

  // ---------------- Floating HP Delta Helper ----------------
  function spawnFloatDelta(anchorEl, delta) {
    const n = parseInt(delta, 10);
    if (!anchorEl || !n) return;
    const rect = anchorEl.getBoundingClientRect();
    const badge = document.createElement('div');
    badge.className = `hp-float-delta ${n > 0 ? 'heal' : 'dmg'} t-mono-md`;
    badge.textContent = n > 0 ? `+${n} PF` : `${n} PF`;
    badge.style.left = `${rect.left + rect.width / 2}px`;
    badge.style.top = `${Math.max(24, rect.top + 8)}px`;
    document.body.appendChild(badge);
    setTimeout(() => badge.remove(), 950);
  }

  // ---------------- Smart HP & Concentration Check Helper ----------------
  function hasConcentration(character) {
    return (character?.conditions || []).some(c => /conc\.?|concentrazione/i.test(c));
  }

  function applyHpChange(character, { kind = 'damage', amount = 0, half = false }) {
    const raw = Math.max(0, parseInt(amount, 10) || 0);
    if (!character || raw === 0) return { effectiveDelta: 0, concentrationDC: null };

    if (kind === 'temp') {
      character.vitals.tempHp = raw;
      sfx.slot();
      return { effectiveDelta: 0, tempSet: raw, concentrationDC: null };
    }

    if (kind === 'heal') {
      const before = character.vitals.hp;
      character.vitals.hp = Math.min(character.vitals.maxHp, before + raw);
      if (character.vitals.hp > 0) {
        character.deathSaves = { successes: 0, failures: 0 };
      }
      sfx.heal();
      return { effectiveDelta: character.vitals.hp - before, concentrationDC: null };
    }

    // Damage: absorb tempHp first per D&D 5e rules
    const dmg = half ? Math.floor(raw / 2) : raw;
    let rem = dmg;
    let tempAbsorbed = 0;
    if (character.vitals.tempHp > 0) {
      tempAbsorbed = Math.min(character.vitals.tempHp, rem);
      character.vitals.tempHp -= tempAbsorbed;
      rem -= tempAbsorbed;
    }
    const before = character.vitals.hp;
    character.vitals.hp = Math.max(0, before - rem);
    sfx.damage();
    const concDC = (dmg > 0 && hasConcentration(character)) ? Math.max(10, Math.floor(dmg / 2)) : null;
    return {
      effectiveDelta: character.vitals.hp - before,
      totalDamage: dmg,
      tempAbsorbed,
      concentrationDC: concDC
    };
  }

  function openConcentrationPrompt(character, dc, onUpdated) {
    const conSave = saveMod(character, 'cos');
    openUtilityModal(`
      <div class="row-between">
        <div class="row-sm">
          <span class="material-symbols-outlined icon-fill c-warning">psychology_alt</span>
          <h2 class="t-headline-md c-surface">Controllo Concentrazione!</h2>
        </div>
        <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <p class="t-body-md c-surface">
        <strong>${escapeHtml(character.name)}</strong> ha subito danni mentre era in concentrazione. Effettua un Tiro Salvezza su Costituzione con <strong class="t-mono-md c-primary">CD ${dc}</strong>.
      </p>
      <div id="conc-roll-result" class="sub-panel t-body-sm c-muted">Bonus TS Costituzione: <strong class="t-mono-sm c-primary">${formatSigned(conSave)}</strong></div>
      <div class="row-between" style="flex-wrap:wrap;gap:8px;">
        <button type="button" id="conc-roll-btn" class="btn btn-primary">
          <span class="material-symbols-outlined">casino</span>
          <span>Tira TS Costituzione (${formatSigned(conSave)})</span>
        </button>
        <button type="button" id="conc-drop-btn" class="btn btn-danger btn-sm">Perdi Concentrazione</button>
      </div>
    `);

    document.getElementById('conc-roll-btn').addEventListener('click', () => {
      const res = rollD20(`TS Concentrazione (CD ${dc})`, conSave);
      const ok = res.total >= dc;
      const box = document.getElementById('conc-roll-result');
      box.innerHTML = ok
        ? `<strong class="c-success">Concentrazione mantenuta!</strong> (${res.total} vs CD ${dc})`
        : `<strong class="c-error">Concentrazione interrotta!</strong> (${res.total} vs CD ${dc}) — Clicca "Perdi Concentrazione" per rimuovere lo stato.`;
    });

    document.getElementById('conc-drop-btn').addEventListener('click', async () => {
      character.conditions = (character.conditions || []).filter(c => !/conc\.?|concentrazione/i.test(c));
      const saved = await GrimorioDB.saveCharacter(character);
      closeUtilityModal();
      showToast('Concentrazione Persa', 'Stato rimosso dalla scheda', 'psychology_alt', false);
      if (typeof onUpdated === 'function') onUpdated(saved);
    });
  }

  // ---------------- Upgraded Toast & Polyhedral Dice Cartouche ----------------
  let toastTimer = null;
  let diceAnimTimer = null;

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
      <span id="toast-visual" class="toast-visual c-accent" aria-hidden="true">
        <span id="toast-icon" class="material-symbols-outlined icon-fill" style="font-size:24px">casino</span>
      </span>
      <div style="flex:1;min-width:0;">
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

  function showToast(label, result, icon = 'casino', mono = true, opts = {}) {
    const el = ensureToast();
    el.classList.remove('toast-crit', 'toast-fumble', 'toast-rolling');
    const vis = document.getElementById('toast-visual');
    if (opts.dieSides) {
      vis.innerHTML = getDieSvg(opts.dieSides);
    } else {
      vis.innerHTML = `<span id="toast-icon" class="material-symbols-outlined icon-fill" style="font-size:24px">${escapeHtml(icon)}</span>`;
    }
    document.getElementById('toast-label').textContent = String(label || '').toUpperCase();
    const resEl = document.getElementById('toast-result');
    resEl.className = mono ? 't-mono-lg' : 't-body-lg';

    clearInterval(diceAnimTimer);
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (opts.dieSides && !reduced) {
      el.classList.add('toast-rolling');
      let step = 0;
      resEl.textContent = String(Math.floor(Math.random() * opts.dieSides) + 1);
      el.hidden = false;
      diceAnimTimer = setInterval(() => {
        step++;
        if (step < 5) {
          resEl.textContent = String(Math.floor(Math.random() * opts.dieSides) + 1);
        } else {
          clearInterval(diceAnimTimer);
          el.classList.remove('toast-rolling');
          if (opts.html) resEl.innerHTML = opts.html; else resEl.textContent = result;
          if (opts.outcome === 'crit') el.classList.add('toast-crit');
          else if (opts.outcome === 'fumble') el.classList.add('toast-fumble');
        }
      }, 65);
    } else {
      if (opts.html) resEl.innerHTML = opts.html; else resEl.textContent = result;
      if (opts.outcome === 'crit') el.classList.add('toast-crit');
      else if (opts.outcome === 'fumble') el.classList.add('toast-fumble');
      el.hidden = false;
    }

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 6200);
  }

  function hideToast() {
    clearInterval(diceAnimTimer);
    const el = document.getElementById('grimorio-toast');
    if (el) el.hidden = true;
  }

  function rollD20(label, mod = 0, modeOverride = null) {
    const mode = modeOverride || getRollMode();
    const m = parseInt(mod, 10) || 0;
    const r1 = Math.floor(Math.random() * 20) + 1;
    let d20 = r1;
    let modeHtml = `${r1}`;
    let modeText = `${r1}`;
    let badge = '';
    if (mode === 'adv' || mode === 'dis') {
      const r2 = Math.floor(Math.random() * 20) + 1;
      const picked = mode === 'adv' ? Math.max(r1, r2) : Math.min(r1, r2);
      const dropped = picked === r1 ? r2 : r1;
      d20 = picked;
      modeHtml = `<span>${picked}</span> <span class="die-dropped">${dropped}</span>`;
      modeText = `[${picked}, ${dropped}]`;
      badge = mode === 'adv' ? 'Vantaggio' : 'Svantaggio';
    }
    const total = d20 + m;
    const sign = m >= 0 ? '+' : '-';
    let outcome = '';
    let suffix = '';
    if (d20 === 20) { outcome = 'crit'; suffix = ' • Critico!'; sfx.crit(); }
    else if (d20 === 1) { outcome = 'fumble'; suffix = ' • Fallimento!'; sfx.fumble(); }
    else { sfx.dice(); }

    const plainText = m === 0 ? `${modeText}${suffix}` : `${modeText} ${sign} ${Math.abs(m)} = ${total}${suffix}`;
    const richHtml = m === 0
      ? `${modeHtml}${suffix ? `<span class="toast-suffix">${suffix}</span>` : ''}`
      : `${modeHtml} ${sign} ${Math.abs(m)} = <strong>${total}</strong>${suffix ? `<span class="toast-suffix">${suffix}</span>` : ''}`;

    pushRollHistory(label, plainText, badge);
    showToast(badge ? `${label} (${badge})` : label, plainText, 'casino', true, {
      dieSides: 20,
      outcome,
      html: richHtml
    });
    return { d20, total, text: plainText, outcome };
  }

  function rollFormula(label, count, sides, mod = 0, unit = '') {
    let sum = mod;
    const rolls = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(Math.random() * sides) + 1;
      rolls.push(r);
      sum += r;
    }
    sfx.dice();
    const unitStr = unit ? ` ${unit}` : '';
    const detail = count > 1 || mod !== 0
      ? `${sum}${unitStr} (${rolls.join('+')}${mod > 0 ? `+${mod}` : mod < 0 ? mod : ''})`
      : `${sum}${unitStr}`;
    pushRollHistory(label, detail, `${count}d${sides}`);
    showToast(label, detail, 'casino', true, { dieSides: sides });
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

  // ---------------- Class Resources Tracker & Automatic Rest Recovery ----------------
  function restoreResourcesForRest(character, restType = 'long') {
    if (!character || !Array.isArray(character.classResources)) return 0;
    let restored = 0;
    character.classResources.forEach(r => {
      if (restType === 'long' || r.reset === 'short') {
        if ((parseInt(r.current, 10) || 0) < (parseInt(r.max, 10) || 1)) restored++;
        r.current = Math.max(1, parseInt(r.max, 10) || 1);
      }
    });
    return restored;
  }

  function renderClassResourcesCard(character, opts = {}) {
    const list = Array.isArray(character?.classResources) ? character.classResources : [];
    const compact = !!opts.compact;
    const rows = list.length
      ? list.map(r => {
          const max = Math.max(1, parseInt(r.max, 10) || 1);
          const cur = Math.max(0, Math.min(max, parseInt(r.current, 10) || 0));
          const pips = max <= 10
            ? `<div class="res-pips">${Array.from({ length: max }, (_, idx) => {
                const filled = idx < cur;
                return `<button type="button" class="res-pip${filled ? ' filled' : ''}" data-res-set="${escapeHtml(r.id)}:${filled && idx === cur - 1 ? idx : idx + 1}" title="${escapeHtml(r.name)} (${idx + 1}/${max})" aria-label="${escapeHtml(r.name)} ${idx + 1} di ${max}"></button>`;
              }).join('')}</div>`
            : `<div class="row-xs">
                 <button type="button" class="btn btn-secondary btn-xs" data-res-delta="${escapeHtml(r.id)}:-1">−1</button>
                 <span class="t-mono-md c-primary" style="min-width:56px;text-align:center;">${cur} / ${max}</span>
                 <button type="button" class="btn btn-secondary btn-xs" data-res-delta="${escapeHtml(r.id)}:1">+1</button>
               </div>`;
          return `
            <div class="sub-panel res-row">
              <div class="stack-xs" style="min-width:0;flex:1;">
                <div class="row-wrap" style="gap:6px;">
                  <strong class="t-body-md c-surface">${escapeHtml(r.name)}</strong>
                  <span class="tag t-label-sm">${r.reset === 'short' ? 'Riposo Breve' : 'Riposo Lungo'}</span>
                  <span class="t-mono-sm c-primary">${cur}/${max}</span>
                </div>
                ${pips}
              </div>
              ${!compact ? `<button type="button" class="btn btn-secondary btn-xs" data-res-del="${escapeHtml(r.id)}" title="Rimuovi risorsa" aria-label="Rimuovi ${escapeHtml(r.name)}"><span class="material-symbols-outlined" style="font-size:15px">delete</span></button>` : ''}
            </div>
          `;
        }).join('')
      : `<div class="t-body-sm c-muted">Nessuna risorsa di classe attiva (es. Ira, Punti Ki, Punti Stregoneria, Imposizione delle Mani).</div>`;

    return `
      <div class="card stack-sm" data-class-resources-card>
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined c-accent" aria-hidden="true">bolt</span>
            <span class="t-label-lg c-primary">RISORSE DI CLASSE</span>
          </div>
          <div class="row-xs">
            ${(!list.length && window.GrimorioCompendium && character?.className && GrimorioCompendium.CLASS_TEMPLATES[character.className])
              ? `<button type="button" class="chip-filter" data-res-autofill="1">Auto (${escapeHtml(character.className)})</button>`
              : ''}
            <button type="button" class="btn btn-secondary btn-xs" data-res-add="1">
              <span class="material-symbols-outlined" style="font-size:15px">add</span>
              <span>Risorsa</span>
            </button>
          </div>
        </div>
        <div class="stack-xs">${rows}</div>
      </div>
    `;
  }

  function bindClassResourcesCard(rootEl, character, onChanged) {
    if (!rootEl || !character) return;
    const card = rootEl.querySelector('[data-class-resources-card]');
    if (!card) return;
    const saveAndNotify = async () => {
      const saved = await GrimorioDB.saveCharacter(character);
      if (window.GrimorioLive && typeof GrimorioLive.pushMyVitals === 'function') {
        GrimorioLive.pushMyVitals(saved);
      }
      if (typeof onChanged === 'function') onChanged(saved);
    };

    card.querySelectorAll('[data-res-set]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const [id, valStr] = btn.dataset.resSet.split(':');
        const res = (character.classResources || []).find(r => r.id === id);
        if (!res) return;
        res.current = Math.max(0, Math.min(res.max, parseInt(valStr, 10) || 0));
        sfx.slot();
        await saveAndNotify();
      });
    });

    card.querySelectorAll('[data-res-delta]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const [id, dStr] = btn.dataset.resDelta.split(':');
        const res = (character.classResources || []).find(r => r.id === id);
        if (!res) return;
        res.current = Math.max(0, Math.min(res.max, (parseInt(res.current, 10) || 0) + (parseInt(dStr, 10) || 0)));
        sfx.slot();
        await saveAndNotify();
      });
    });

    card.querySelectorAll('[data-res-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        character.classResources = (character.classResources || []).filter(r => r.id !== btn.dataset.resDel);
        await saveAndNotify();
      });
    });

    card.querySelector('[data-res-autofill]')?.addEventListener('click', async () => {
      if (!window.GrimorioCompendium) return;
      const tpl = GrimorioCompendium.CLASS_TEMPLATES[character.className];
      if (!tpl) return;
      const mods = {};
      ABILITIES_META.forEach(a => { mods[a.key] = abilityMod(character.abilities?.[a.key]); });
      const suggested = tpl.resourcesForLevel(character.level || 1, mods);
      if (!suggested.length) {
        showToast('Risorse di Classe', `${character.className} Liv. ${character.level} non ha risorse a usi limitati.`, 'bolt', false);
        return;
      }
      character.classResources = suggested;
      await saveAndNotify();
      showToast('Risorse Aggiunte', `Caricate risorse tipiche per ${character.className} Liv. ${character.level}`, 'bolt', false);
    });

    card.querySelector('[data-res-add]')?.addEventListener('click', () => {
      openUtilityModal(`
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined c-accent">bolt</span>
            <h2 class="t-headline-md c-surface">Nuova Risorsa di Classe</h2>
          </div>
          <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
        </div>
        <form id="add-class-res-form" class="stack-md">
          <div class="stack-xs">
            <label for="cr-name" class="t-label-sm c-muted">NOME RISORSA *</label>
            <input id="cr-name" type="text" required placeholder="Es. Punti Ki, Ira, Punti Stregoneria, Imposizione delle Mani..." class="input-field">
          </div>
          <div class="form-grid-2">
            <div class="stack-xs">
              <label for="cr-max" class="t-label-sm c-muted">USI MASSIMI</label>
              <input id="cr-max" type="number" min="1" max="200" value="3" class="input-field t-mono-md">
            </div>
            <div class="stack-xs">
              <label for="cr-reset" class="t-label-sm c-muted">RIPRISTINO AL RIPOSO</label>
              <select id="cr-reset" class="input-field">
                <option value="short">Riposo Breve (e Lungo)</option>
                <option value="long">Solo Riposo Lungo</option>
              </select>
            </div>
          </div>
          <div class="row-between" style="justify-content:flex-end;">
            <button type="button" onclick="Grimorio.closeUtilityModal()" class="btn btn-secondary">Annulla</button>
            <button type="submit" class="btn btn-primary">Aggiungi Risorsa</button>
          </div>
        </form>
      `);
      document.getElementById('add-class-res-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const name = document.getElementById('cr-name').value.trim();
        const max = Math.max(1, parseInt(document.getElementById('cr-max').value, 10) || 1);
        const reset = document.getElementById('cr-reset').value === 'short' ? 'short' : 'long';
        if (!name) return;
        character.classResources = Array.isArray(character.classResources) ? character.classResources : [];
        character.classResources.push({ id: GrimorioDB.uid('res'), name, current: max, max, reset });
        closeUtilityModal();
        await saveAndNotify();
        showToast('Risorsa Aggiunta', `${name} (${max}/${max}) salvata sulla scheda`, 'bolt', false);
      });
    });
  }

  // ---------------- Shared Rest Logic (Interactive Short Rest Hit Dice + Long Rest) ----------------
  async function triggerRest(kind, character, onAfter = null) {
    if (!character) return;
    if (kind === 'Riposo Lungo') {
      character.vitals.hp = character.vitals.maxHp;
      character.deathSaves = { successes: 0, failures: 0 };
      const maxHd = Math.max(1, parseInt(character.level, 10) || 1);
      const curHd = character.hitDiceRemaining != null ? character.hitDiceRemaining : maxHd;
      const recoveredHd = Math.max(1, Math.floor(maxHd / 2));
      character.hitDiceRemaining = Math.min(maxHd, curHd + recoveredHd);
      Object.keys(character.spellcasting.slots).forEach(lvl => {
        character.spellcasting.slots[lvl] = character.spellcasting.slots[lvl].map(() => true);
      });
      const resCount = restoreResourcesForRest(character, 'long');
      const saved = await GrimorioDB.saveCharacter(character);
      sfx.heal();
      showToast('Riposo Lungo', `PF max, slot${resCount ? `, ${resCount} risorse di classe` : ''} e Dadi Vita ${saved.hitDiceRemaining}/${maxHd}`, 'bedtime', false);
      if (typeof onAfter === 'function') onAfter(saved);
    } else {
      const resCount = restoreResourcesForRest(character, 'short');
      let updated = character;
      if (resCount > 0) {
        updated = await GrimorioDB.saveCharacter(character);
        if (typeof onAfter === 'function') onAfter(updated);
      }
      openShortRestModal(updated, onAfter, resCount);
    }
  }

  function openShortRestModal(character, onAfter = null, restoredShortRes = 0) {
    const maxHd = Math.max(1, parseInt(character.level, 10) || 1);
    const dieMatch = String(character.hitDice || `${maxHd}d8`).match(/d(\d+)/i);
    const dieSides = dieMatch ? parseInt(dieMatch[1], 10) : 8;
    const conMod = abilityMod(character.abilities?.cos);

    const renderModalBody = (c, lastMsg = '') => {
      const rem = c.hitDiceRemaining != null ? c.hitDiceRemaining : maxHd;
      openUtilityModal(`
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined c-accent">wb_sunny</span>
            <h2 class="t-headline-md c-surface">Riposo Breve — Dadi Vita</h2>
          </div>
          <button type="button" onclick="Grimorio.closeUtilityModal()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
        </div>
        ${restoredShortRes > 0 ? `<div class="sub-panel t-body-sm c-success">Ripristinate automaticamente <strong>${restoredShortRes} risorse da Riposo Breve</strong>!</div>` : ''}
        <div class="sub-panel row-between">
          <div>
            <div class="t-label-sm c-muted">PUNTI FERITA</div>
            <div class="t-mono-lg ${hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp} / ${c.vitals.maxHp}</div>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-muted">DADI VITA RIMANENTI</div>
            <div class="t-mono-lg c-primary">${rem} / ${maxHd} <span class="t-mono-sm c-muted">(d${dieSides})</span></div>
          </div>
        </div>
        ${lastMsg ? `<div class="sub-panel t-body-sm c-success">${lastMsg}</div>` : ''}
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <button type="button" id="spend-hd-btn" class="btn btn-primary" ${rem <= 0 || c.vitals.hp >= c.vitals.maxHp ? 'disabled' : ''}>
            <span class="material-symbols-outlined">casino</span>
            <span>Spendi 1 Dado Vita (1d${dieSides}${formatSigned(conMod)})</span>
          </button>
          <button type="button" onclick="Grimorio.closeUtilityModal()" class="btn btn-secondary">Fine Riposo</button>
        </div>
      `);
      const btn = document.getElementById('spend-hd-btn');
      if (btn) {
        btn.addEventListener('click', async () => {
          const curRem = c.hitDiceRemaining != null ? c.hitDiceRemaining : maxHd;
          if (curRem <= 0) return;
          const roll = Math.floor(Math.random() * dieSides) + 1;
          const heal = Math.max(1, roll + conMod);
          c.hitDiceRemaining = curRem - 1;
          c.vitals.hp = Math.min(c.vitals.maxHp, c.vitals.hp + heal);
          if (c.vitals.hp > 0) c.deathSaves = { successes: 0, failures: 0 };
          const saved = await GrimorioDB.saveCharacter(c);
          sfx.heal();
          pushRollHistory(`Riposo Breve (d${dieSides})`, `${roll}${formatSigned(conMod)} = +${heal} PF`, 'Dado Vita');
          if (typeof onAfter === 'function') onAfter(saved);
          renderModalBody(saved, `Tirato <strong>${roll}</strong> ${formatSigned(conMod)} → recuperati <strong>+${heal} PF</strong>!`);
        });
      }
    };
    renderModalBody(character);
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
    } else if (pageId === 'dm-incontro' || pageId === 'dm-incontri') {
      const [encounters, monsters, combat] = await Promise.all([
        GrimorioDB.getDmRecordsByType('encounter'),
        GrimorioDB.getDmRecordsByType('monster'),
        GrimorioDB.getCombatState()
      ]);
      const monMap = new Map(monsters.map(m => [m.id, m]));
      html = `
        <div class="print-sheet">
          <h1>Scheda Incontro Master</h1>
          <p class="print-meta">Scontro attivo: ${escapeHtml(combat.encounterName || 'Nessuno')} · Round ${combat.round || 1}</p>
          <h2>Incontri Salvati (${encounters.length})</h2>
          ${encounters.map(enc => `
            <div class="print-box" style="margin-bottom:12px;padding:10px;border:1px solid #999;">
              <strong>${escapeHtml(enc.name || 'Incontro')}</strong> — ${escapeHtml(enc.difficultyLabel || '')} (${enc.baseXp || 0} PE base)
              <ul>
                ${(enc.monsters || []).map(item => {
                  const m = monMap.get(item.monsterId) || item;
                  return `<li>${item.qty || 1}× <strong>${escapeHtml(m.name || 'Mostro')}</strong> (CA ${m.ac || 10}, PF ${m.hp || 10}, GS ${escapeHtml(m.cr || '—')})</li>`;
                }).join('')}
              </ul>
            </div>
          `).join('') || '<p>Nessun incontro salvato.</p>'}
        </div>`;
      docTitle = 'Incontri Master — Grimorio';
    } else if (pageId === 'dm-sessione' || pageId === 'dm-campagna') {
      const [campaigns, notes] = await Promise.all([
        GrimorioDB.getDmRecordsByType('campaign'),
        GrimorioDB.getDmRecordsByType('dmNote')
      ]);
      const activeId = await GrimorioDB.getActiveCampaignId();
      const camp = campaigns.find(c => c.id === activeId) || campaigns[0];
      html = `
        <div class="print-sheet">
          <h1>Riepilogo Campagna: ${escapeHtml(camp ? camp.name : 'Campagna')}</h1>
          <p>${escapeHtml(camp ? camp.description : '')}</p>
          <h2>Sessioni</h2>
          ${((camp && camp.sessions) || []).map(s => `<div style="margin-bottom:8px;"><strong>${escapeHtml(s.title || 'Sessione')}</strong> (${escapeHtml(s.date || '')})<br>${escapeHtml(s.summary || '')}</div>`).join('') || '<p>Nessuna sessione registrata.</p>'}
          <h2>Note DM (${notes.length})</h2>
          ${notes.map(n => `<div style="margin-bottom:8px;border-bottom:1px solid #ccc;padding-bottom:6px;"><strong>${escapeHtml(n.title || 'Nota')}</strong> [${escapeHtml(n.category || 'sessione')}]<br>${escapeHtml(n.content || '')}</div>`).join('') || '<p>Nessuna nota.</p>'}
        </div>`;
      docTitle = 'Riepilogo Sessione DM — Grimorio';
    } else if (pageId === 'dm-png' || pageId === 'dm-bestiario') {
      const npcs = await GrimorioDB.getDmRecordsByType('npc');
      html = `
        <div class="print-sheet">
          <h1>Schede PNG (Uso Esclusivo Master)</h1>
          ${npcs.map(n => `
            <div style="margin-bottom:12px;padding:10px;border:1px solid #999;">
              <strong>${escapeHtml(n.name || 'PNG')}</strong> — ${escapeHtml(n.role || '')} (${escapeHtml(n.faction || 'Nessuna fazione')})<br>
              <em>Luogo:</em> ${escapeHtml(n.location || '—')} · <em>Aspetto:</em> ${escapeHtml(n.appearance || '—')}<br>
              <em>Motivazioni:</em> ${escapeHtml(n.motivations || '—')}<br>
              <strong>Segreti DM:</strong> ${escapeHtml(n.secrets || 'Nessuno')}
            </div>
          `).join('') || '<p>Nessun PNG registrato.</p>'}
        </div>`;
      docTitle = 'Schede PNG Master — Grimorio';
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
    CONDITIONS_SRD,
    sfx,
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
    getDieSvg,
    acShieldSvg,
    isSfxEnabled,
    toggleSfx,
    getRollMode,
    setRollMode,
    getRollHistory,
    pushRollHistory,
    clearRollHistory,
    openRollHistoryModal,
    openShortcutsModal,
    openConditionInfo,
    openRollContextMenu,
    hideRollContextMenu,
    openUtilityModal,
    closeUtilityModal,
    spawnFloatDelta,
    hasConcentration,
    applyHpChange,
    openConcentrationPrompt,
    openShortRestModal,
    getTheme,
    setTheme,
    toggleTheme,
    toggleStyleMenu,
    closeStyleMenu,
    printPage,
    printActiveCharacter,
    getNavForRole,
    pageHref,
    renderSidebar,
    refreshSidebarSwitcher,
    animateTabSwap,
    openCreateCharacterModal,
    closeCreateCharacterModal,
    _applyCreateStats,
    _applyOptimalStandardArray,
    _rollCreateStats,
    restoreResourcesForRest,
    renderClassResourcesCard,
    bindClassResourcesCard,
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
