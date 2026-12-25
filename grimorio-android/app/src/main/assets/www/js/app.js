/* ==========================================================================
   GrimorioApp — Android SPA Router, Adaptive Shell & Global Bottom Sheets
   ========================================================================== */

(function () {
  const PLAYER_ROUTES = [
    { id: 'scheda', label: 'Il mio Eroe', shortLabel: 'Eroe', icon: 'person' },
    { id: 'incantesimi', label: 'Incantesimi', shortLabel: 'Magia', icon: 'auto_awesome' },
    { id: 'inventario', label: 'Zaino & Monete', shortLabel: 'Zaino', icon: 'backpack' },
    { id: 'sessione', label: 'Tavolo Live', shortLabel: 'Tavolo', icon: 'shield' },
    { id: 'diario', label: 'Diario & Indizi', shortLabel: 'Diario', icon: 'history_edu' },
    { id: 'sync', label: 'Scambio Offline', shortLabel: 'Offline', icon: 'sync' },
    { id: 'archivio', label: 'I miei Eroi', shortLabel: 'Archivio', icon: 'folder_managed' },
    { id: 'guida', label: 'Guida Semplice', shortLabel: 'Guida', icon: 'help' }
  ];

  const MASTER_ROUTES = [
    { id: 'dm-regia', label: 'Regia del Tavolo', shortLabel: 'Regia', icon: 'podcasts' },
    { id: 'party', label: 'Gruppo (Party)', shortLabel: 'Party', icon: 'groups' },
    { id: 'combattimento', label: 'Battaglia & Mappa', shortLabel: 'Battaglia', icon: 'swords' },
    { id: 'dm-note', label: 'Note Segrete DM', shortLabel: 'Note', icon: 'edit_note' },
    { id: 'dm-incontri', label: 'Prepara Scontri', shortLabel: 'Scontri', icon: 'calculate' },
    { id: 'dm-campagna', label: 'Campagna', shortLabel: 'Campagna', icon: 'castle' },
    { id: 'dm-bestiario', label: 'Mostri & PNG', shortLabel: 'Mostri', icon: 'skull' },
    { id: 'sync', label: 'Scambio Offline', shortLabel: 'Offline', icon: 'sync' },
    { id: 'archivio', label: 'Archivio & Backup', shortLabel: 'Backup', icon: 'folder_managed' },
    { id: 'guida', label: 'Guida Semplice', shortLabel: 'Guida', icon: 'help' },
    { id: 'scheda', label: 'Scheda Eroe', shortLabel: 'Scheda', icon: 'person' }
  ];

  const ALL_ROUTES = [
    ...PLAYER_ROUTES,
    ...MASTER_ROUTES.filter(m => !PLAYER_ROUTES.some(p => p.id === m.id))
  ];

  function getRoutesForRole(role) {
    return role === 'master' ? MASTER_ROUTES : PLAYER_ROUTES;
  }

  function getPrimaryTabsForRole(role) {
    return role === 'master'
      ? ['dm-regia', 'party', 'combattimento', 'dm-note']
      : ['scheda', 'incantesimi', 'inventario', 'sessione'];
  }

  function getSecondaryRoutesForRole(role) {
    return role === 'master'
      ? new Set(['dm-incontri', 'dm-campagna', 'dm-bestiario', 'sync', 'archivio', 'guida', 'scheda'])
      : new Set(['diario', 'sync', 'archivio', 'guida']);
  }

  const ROUTES = ALL_ROUTES;

  let currentRoute = 'scheda';
  const navStack = [];
  let diceMod = 0;
  let diceMode = 'normal'; // 'normal' | 'adv' | 'dis'
  let pendingPortraitDataUrl = '';
  let createCharCallback = null;
  let lastBackPressTs = 0;
  let longPressTimer = null;
  let suppressNextClick = false;
  let shellMounted = false;

  function isMobileViewport() {
    return window.innerWidth < 720;
  }

  function getActiveRole() {
    return (window.GrimorioRoles && GrimorioRoles.getRole()) || 'player';
  }

  function getRouteMeta(id) {
    const list = getRoutesForRole(getActiveRole());
    return list.find(r => r.id === id) || ALL_ROUTES.find(r => r.id === id) || list[0];
  }

  function getViewModule(routeId) {
    const map = {
      scheda: window.GrimorioViewScheda,
      incantesimi: window.GrimorioViewIncantesimi,
      inventario: window.GrimorioViewInventario,
      sessione: window.GrimorioViewSessione,
      combattimento: window.GrimorioViewCombattimento,
      diario: window.GrimorioViewDiario,
      party: window.GrimorioViewParty,
      archivio: window.GrimorioViewArchivio,
      sync: window.GrimorioViewSync,
      guida: window.GrimorioViewGuida,
      'dm-regia': window.GrimorioViewDmRegia,
      'dm-campagna': window.GrimorioViewDmCampagna,
      'dm-bestiario': window.GrimorioViewDmBestiario,
      'dm-incontri': window.GrimorioViewDmIncontri,
      'dm-note': window.GrimorioViewDmNote
    };
    return map[routeId] || map.scheda;
  }

  // ---------------- Shell Rendering (TopBar + BottomNav + NavRail/Sidebar) ----------------
  async function renderShell() {
    const [characters, activeId] = await Promise.all([
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getActiveCharacterId()
    ]);
    let activeChar = characters.find(c => c.id === activeId) || characters[0] || null;
    if (activeChar && activeChar.id !== activeId) {
      await GrimorioDB.setActiveCharacterId(activeChar.id);
    }

    const meta = getRouteMeta(currentRoute);
    const currentTheme = Grimorio.THEMES.find(t => t.id === Grimorio.getTheme()) || Grimorio.THEMES[0];

    // 1. Mobile & Tablet Compact Top App Bar
    const topbar = document.getElementById('topbar-mount');
    if (topbar) {
      topbar.innerHTML = `
        <button type="button" class="topbar-brand-btn" onclick="GrimorioApp.openCharacterSwitcherSheet()" aria-label="Cambia personaggio attivo">
          <div class="topbar-seal">
            ${activeChar
              ? `<img src="${Grimorio.characterPortraitSrc(activeChar)}" alt="" style="width:100%;height:100%;border-radius:9999px;object-fit:cover;">`
              : '<span class="material-symbols-outlined icon-fill" style="font-size:18px">menu_book</span>'}
          </div>
          <div class="topbar-meta">
            <div id="topbar-route-title" class="topbar-title">${Grimorio.escapeHtml(meta.label)}</div>
            <div class="topbar-char-pill">
              <span>${activeChar ? `${Grimorio.escapeHtml(activeChar.name)} • Liv. ${activeChar.level}` : 'Tocca per creare o importare'}</span>
              <span class="material-symbols-outlined" style="font-size:15px">expand_more</span>
            </div>
          </div>
        </button>

        <div class="topbar-actions">
          <button type="button" class="topbar-icon-btn accent" onclick="GrimorioApp.openDiceSheet()" aria-label="Apri Vassoio Dadi" title="Lancia Dadi">
            <span class="material-symbols-outlined icon-fill">casino</span>
          </button>
          <button type="button" class="topbar-icon-btn" onclick="window.GrimorioLive && GrimorioLive.openConnectModal()" aria-label="Stanza Live" title="Stanza Live Master / Giocatore">
            <span class="material-symbols-outlined">wifi</span>
          </button>
          <button type="button" class="topbar-icon-btn" onclick="window.GrimorioLive && GrimorioLive.toggleDrawer()" aria-label="Feed e Chat" title="Feed Dadi e Chat">
            <span class="material-symbols-outlined">forum</span>
          </button>
          <button type="button" data-topbar-guide="1" class="topbar-icon-btn guide-btn${currentRoute === 'guida' ? ' accent' : ''}" onclick="GrimorioApp.navigate('guida')" aria-label="Guida Interattiva" title="Guida Interattiva del Grimorio">
            <span class="material-symbols-outlined${currentRoute === 'guida' ? ' icon-fill' : ''}">help</span>
          </button>
          <button type="button" class="topbar-icon-btn" onclick="GrimorioApp.openMoreSheet()" aria-label="Menu e Temi" title="Menu, Temi e Stampa">
            <span class="material-symbols-outlined">tune</span>
          </button>
        </div>
      `;
    }

    // 2. Smartphone Fixed Bottom Navigation Bar
    const role = getActiveRole();
    const isMaster = role === 'master';
    const roleRoutes = getRoutesForRole(role);
    const bnav = document.getElementById('bottom-nav-mount');
    if (bnav) {
      const primaryTabs = getPrimaryTabsForRole(role);
      const isMoreActive = getSecondaryRoutesForRole(role).has(currentRoute);
      bnav.innerHTML = primaryTabs.map(id => {
        const r = getRouteMeta(id);
        const active = currentRoute === id;
        return `
          <button type="button" data-nav-route="${id}" class="bottom-nav-item${active ? ' active' : ''}" onclick="GrimorioApp.navigate('${id}')" aria-current="${active ? 'page' : 'false'}">
            <span class="nav-pill"><span class="material-symbols-outlined${active ? ' icon-fill' : ''}">${r.icon}</span></span>
            <span class="nav-lbl">${r.shortLabel}</span>
          </button>
        `;
      }).join('') + `
        <button type="button" data-nav-more="1" class="bottom-nav-item${isMoreActive ? ' active' : ''}" onclick="GrimorioApp.openMoreSheet()" aria-label="Altre sezioni e impostazioni">
          <span class="nav-pill"><span class="material-symbols-outlined${isMoreActive ? ' icon-fill' : ''}">apps</span></span>
          <span class="nav-lbl">Altro</span>
        </button>
      `;
    }

    // 3. Tablet Navigation Rail / Landscape Leather Sidebar
    const rail = document.getElementById('nav-rail-mount');
    if (rail) {
      rail.innerHTML = `
        <div class="stack-md">
          <!-- Compact brand for 720-1023px Rail -->
          <div class="rail-compact-only rail-brand-compact">
            <button type="button" class="brand-mark" onclick="window.GrimorioRoles && GrimorioRoles.openRoleSettingsModal()" title="${isMaster ? 'Modalità Master' : 'Modalità Giocatore'}">
              <span class="material-symbols-outlined icon-fill">${isMaster ? 'castle' : 'menu_book'}</span>
            </button>
          </div>

          <!-- Full brand + Role + Theme + Switcher for >=1024px Leather Sidebar -->
          <div class="rail-full-only stack-sm" style="flex-direction:column;">
            <div class="row-between" style="gap:6px;">
              <button type="button" class="brand-row" onclick="GrimorioApp.navigate('${isMaster ? 'dm-campagna' : 'archivio'}')" style="text-align:left;margin-bottom:0;flex:1;min-width:0;">
                <div class="brand-mark"><span class="material-symbols-outlined icon-fill">${isMaster ? 'castle' : 'menu_book'}</span></div>
                <div style="min-width:0;">
                  <div class="brand-title">Grimorio</div>
                  <div class="brand-subtitle">${isMaster ? 'Console Master' : 'Scheda Giocatore'}</div>
                </div>
              </button>
              <button type="button" data-rail-guide-pill="1" class="guide-quick-btn${currentRoute === 'guida' ? ' active' : ''}" onclick="GrimorioApp.navigate('guida')" title="Apri Guida Interattiva" aria-label="Apri Guida Interattiva">
                <span class="material-symbols-outlined" style="font-size:15px">help</span>
                <span>Guida</span>
              </button>
            </div>

            <button type="button" class="role-pill ${isMaster ? 'role-master' : 'role-player'}" style="width:100%;justify-content:space-between;" onclick="window.GrimorioRoles && GrimorioRoles.openRoleSettingsModal()">
              <span>${isMaster ? '👑 Master' : '⚔️ Giocatore'}</span>
              <span class="material-symbols-outlined" style="font-size:15px">swap_horiz</span>
            </button>

            <div id="sidebar-player-id-slot"></div>
            <div id="sidebar-live-slot"></div>

            <button type="button" class="sidebar-btn-leather" style="justify-content:space-between;width:100%;" onclick="GrimorioApp.openThemeSheet()">
              <span class="row-xs">
                <span class="material-symbols-outlined" style="font-size:16px">${currentTheme.icon}</span>
                <span>Stile: ${currentTheme.name}</span>
              </span>
              <span class="material-symbols-outlined" style="font-size:17px">palette</span>
            </button>

            <div class="sidebar-box">
              <label for="rail-char-select" class="t-label-sm" style="color:var(--leather-muted);">PERSONAGGIO ATTIVO</label>
              ${characters.length ? `
                <select id="rail-char-select" class="sidebar-select" aria-label="Personaggio attivo">
                  ${characters.map(c => `<option value="${Grimorio.escapeHtml(c.id)}" ${activeChar && c.id === activeChar.id ? 'selected' : ''}>${Grimorio.escapeHtml(c.name)} (Liv. ${c.level})</option>`).join('')}
                </select>
              ` : '<span class="t-body-sm" style="color:var(--leather-muted);">Nessuna scheda</span>'}
            </div>
          </div>

          <!-- Role-driven Navigation Routes -->
          <nav class="rail-nav-list">
            ${roleRoutes.filter(r => !(isMaster && r.id === 'scheda')).map(r => {
              const active = currentRoute === r.id;
              return `
                <button type="button" data-rail-route="${r.id}" class="rail-item${active ? ' active' : ''}" onclick="GrimorioApp.navigate('${r.id}')" aria-current="${active ? 'page' : 'false'}" title="${r.label}">
                  <span class="material-symbols-outlined${active ? ' icon-fill' : ''}">${r.icon}</span>
                  <span class="rail-lbl">${r.label}</span>
                </button>
              `;
            }).join('')}
          </nav>
        </div>

        <!-- Bottom Actions in Rail / Sidebar -->
        <div class="stack-sm" style="margin-top:14px;">
          <div class="rail-compact-only stack-sm" style="flex-direction:column;align-items:center;">
            <button type="button" class="topbar-icon-btn accent" onclick="GrimorioApp.openDiceSheet()" title="Vassoio Dadi"><span class="material-symbols-outlined icon-fill">casino</span></button>
            <button type="button" class="topbar-icon-btn guide-btn" onclick="GrimorioApp.navigate('guida')" title="Guida Interattiva"><span class="material-symbols-outlined">help</span></button>
            <button type="button" class="topbar-icon-btn" onclick="GrimorioApp.openThemeSheet()" title="Cambia Stile"><span class="material-symbols-outlined">palette</span></button>
            <button type="button" class="topbar-icon-btn" onclick="GrimorioApp.openCreateCharacterModal()" title="Nuova Scheda"><span class="material-symbols-outlined">person_add</span></button>
          </div>

          <div class="rail-full-only stack-sm" style="flex-direction:column;">
            <div class="sidebar-action-row">
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioApp.openCreateCharacterModal()">
                <span class="material-symbols-outlined" style="font-size:16px">person_add</span>
                <span>Nuova</span>
              </button>
              <button type="button" id="rail-print-btn" class="sidebar-btn-leather" onclick="Grimorio.printPage(GrimorioApp.getCurrentRoute())">
                <span class="material-symbols-outlined" style="font-size:16px">print</span>
                <span>Stampa</span>
              </button>
            </div>
            <div class="sidebar-action-row">
              <button type="button" class="sidebar-btn-leather" onclick="Grimorio.toggleSfx()">
                <span class="material-symbols-outlined" style="font-size:15px">${Grimorio.isSfxEnabled() ? 'volume_up' : 'volume_off'}</span>
                <span>${Grimorio.isSfxEnabled() ? 'Audio On' : 'Muto'}</span>
              </button>
              <button type="button" class="sidebar-btn-leather" onclick="Grimorio.toggleKeepScreenOn()">
                <span class="material-symbols-outlined" style="font-size:15px">${Grimorio.isKeepScreenOn() ? 'light_mode' : 'bedtime'}</span>
                <span>${Grimorio.isKeepScreenOn() ? 'Schermo On' : 'Auto Off'}</span>
              </button>
            </div>
            <div class="sidebar-box">
              <div class="row-between">
                <span class="t-label-sm" style="color:var(--leather-muted);">LANCIO RAPIDO</span>
                <button type="button" class="t-label-sm" style="color:var(--toast-accent);" onclick="GrimorioApp.openDiceSheet()">Vassoio →</button>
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
        </div>
      `;

      const sel = document.getElementById('rail-char-select');
      if (sel) {
        sel.addEventListener('change', async (e) => {
          await GrimorioDB.setActiveCharacterId(e.target.value);
          await refreshCurrentView();
        });
      }
    }
    shellMounted = true;
  }

  function getCurrentRoute() {
    return currentRoute;
  }

  // Zero-flicker in-place shell active state update on tab/route switch
  function updateNavActiveState() {
    const meta = getRouteMeta(currentRoute);
    const titleEl = document.getElementById('topbar-route-title');
    if (titleEl) titleEl.textContent = meta.label;

    const isMoreActive = getSecondaryRoutesForRole(getActiveRole()).has(currentRoute);
    document.querySelectorAll('#bottom-nav-mount [data-nav-route]').forEach(btn => {
      const on = btn.dataset.navRoute === currentRoute;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-current', on ? 'page' : 'false');
      const ic = btn.querySelector('.material-symbols-outlined');
      if (ic) ic.classList.toggle('icon-fill', on);
    });
    const moreBtn = document.querySelector('#bottom-nav-mount [data-nav-more]');
    if (moreBtn) {
      moreBtn.classList.toggle('active', isMoreActive);
      const ic = moreBtn.querySelector('.material-symbols-outlined');
      if (ic) ic.classList.toggle('icon-fill', isMoreActive);
    }

    document.querySelectorAll('#nav-rail-mount [data-rail-route]').forEach(btn => {
      const on = btn.dataset.railRoute === currentRoute;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-current', on ? 'page' : 'false');
      const ic = btn.querySelector('.material-symbols-outlined');
      if (ic) ic.classList.toggle('icon-fill', on);
    });
    const topGuide = document.querySelector('#topbar-mount [data-topbar-guide]');
    if (topGuide) {
      const on = currentRoute === 'guida';
      topGuide.classList.toggle('accent', on);
      const ic = topGuide.querySelector('.material-symbols-outlined');
      if (ic) ic.classList.toggle('icon-fill', on);
    }
    const railGuide = document.querySelector('#nav-rail-mount [data-rail-guide-pill]');
    if (railGuide) {
      railGuide.classList.toggle('active', currentRoute === 'guida');
    }
  }

  function animateSwap(el) {
    if (!el) return;
    el.classList.remove('tabpanel-fade');
    requestAnimationFrame(() => el.classList.add('tabpanel-fade'));
  }

  // ---------------- Navigation ----------------
  async function navigate(routeId, opts = {}) {
    const role = getActiveRole();
    const allowed = getRoutesForRole(role);
    const defaultRoute = role === 'master' ? 'party' : 'scheda';
    const valid = allowed.some(r => r.id === routeId) ? routeId : defaultRoute;
    closeAllOverlays();
    if (!opts.skipStack && valid !== currentRoute) {
      navStack.push(currentRoute);
      if (navStack.length > 20) navStack.shift();
    }
    currentRoute = valid;
    if (window.location.hash !== `#${valid}`) {
      history.replaceState(null, '', `#${valid}`);
    }

    // Update shell synchronously in-place when already mounted (0ms flicker-free feedback)
    if (shellMounted) {
      updateNavActiveState();
    } else {
      await renderShell();
    }

    const scroller = document.getElementById('main-scroll');
    if (scroller) scroller.scrollTop = 0;

    await renderActiveView();
  }

  async function renderActiveView() {
    const root = document.getElementById('view-root');
    const mod = getViewModule(currentRoute);
    if (mod && (typeof mod.mount === 'function' || typeof mod.render === 'function')) {
      root.classList.remove('view-enter');
      if (typeof mod.mount === 'function') await mod.mount(root);
      else await mod.render(root);
      if (window.GrimorioHelp && typeof GrimorioHelp.mountPageTip === 'function') {
        try { GrimorioHelp.mountPageTip(currentRoute, root); } catch { /* ignore */ }
      }
      requestAnimationFrame(() => root.classList.add('view-enter'));
    }
  }

  function applyRoleSystemBars(role) {
    if (window.AndroidBridge && typeof AndroidBridge.setSystemBars === 'function') {
      const dark = ['dark', 'arcano'].includes(Grimorio.getTheme());
      if (role === 'master') {
        AndroidBridge.setSystemBars(dark ? '#1F1522' : '#2C1B18', !dark);
      } else {
        AndroidBridge.setSystemBars(dark ? '#141920' : '#2A1910', !dark);
      }
    }
  }

  async function onRoleSwitched(role) {
    shellMounted = false;
    document.body.classList.remove('table-mode');
    applyRoleSystemBars(role);
    const defaultRoute = role === 'master' ? 'party' : 'scheda';
    await renderShell();
    await navigate(defaultRoute, { skipStack: true });
  }

  async function refreshCurrentView() {
    await renderShell();
    await renderActiveView();
  }

  function onThemeChanged() {
    renderShell();
  }

  // ---------------- Bottom Sheets (with Real Touch Swipe-to-Dismiss) & Modals ----------------
  function attachSwipeDismiss(backdropEl, sheetEl) {
    if (!sheetEl) return;
    let startY = 0;
    let deltaY = 0;
    let dragging = false;

    sheetEl.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      if (sheetEl.scrollTop > 2) return;
      startY = e.touches[0].clientY;
      deltaY = 0;
      dragging = true;
    }, { passive: true });

    sheetEl.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        deltaY = dy;
        sheetEl.classList.add('dragging');
        sheetEl.style.transform = `translateY(${dy}px)`;
        const opacity = Math.max(0.15, 0.64 - dy / 520);
        backdropEl.style.background = `rgba(10, 6, 3, ${opacity.toFixed(2)})`;
      } else {
        dragging = false;
        sheetEl.classList.remove('dragging');
        sheetEl.style.transform = '';
      }
    }, { passive: true });

    sheetEl.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      sheetEl.classList.remove('dragging');
      if (deltaY > 88) {
        sheetEl.style.transition = 'transform 160ms ease-out';
        sheetEl.style.transform = 'translateY(100%)';
        setTimeout(() => closeSheet(), 155);
      } else {
        sheetEl.style.transition = 'transform 160ms cubic-bezier(0.2, 0, 0, 1)';
        sheetEl.style.transform = '';
        backdropEl.style.background = '';
        setTimeout(() => { sheetEl.style.transition = ''; }, 170);
      }
    });
  }

  function openSheet(innerHtmlOrTitle, maybeBodyHtml) {
    let innerHtml = innerHtmlOrTitle;
    let sheetId = 'active-sheet';
    if (typeof maybeBodyHtml === 'string' && maybeBodyHtml.indexOf('<') !== -1) {
      innerHtml = `
        <div class="row-between" style="margin-bottom:10px;">
          <h2 class="t-headline-md c-surface">${Grimorio.escapeHtml(innerHtmlOrTitle)}</h2>
          <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>
        ${maybeBodyHtml}
      `;
    } else if (typeof maybeBodyHtml === 'string') {
      sheetId = maybeBodyHtml;
    }
    const layer = document.getElementById('sheet-layer');
    layer.innerHTML = `
      <div id="${sheetId}" class="sheet-backdrop" onclick="if(event.target===this) GrimorioApp.closeSheet()">
        <div class="bottom-sheet" role="dialog" aria-modal="true">
          <div class="sheet-handle" aria-hidden="true"></div>
          ${innerHtml}
        </div>
      </div>
    `;
    const bd = layer.querySelector('.sheet-backdrop');
    const sh = layer.querySelector('.bottom-sheet');
    attachSwipeDismiss(bd, sh);
  }

  function closeSheet() {
    const layer = document.getElementById('sheet-layer');
    if (layer) layer.innerHTML = '';
  }

  function openModal(innerHtml, large = false) {
    const layer = document.getElementById('modal-layer');
    layer.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) GrimorioApp.closeModal()">
        <div class="modal-panel${large ? ' modal-panel-lg' : ''}" role="dialog" aria-modal="true">
          <div class="sheet-handle" aria-hidden="true"></div>
          ${innerHtml}
        </div>
      </div>
    `;
  }

  function closeModal() {
    const layer = document.getElementById('modal-layer');
    if (layer) layer.innerHTML = '';
  }

  function closeAllOverlays() {
    closeModal();
    closeSheet();
  }

  // Native Android Back Button Handler with Double-Back Exit Confirmation
  function handleAndroidBack() {
    const modalLayer = document.getElementById('modal-layer');
    if (modalLayer && modalLayer.innerHTML.trim() !== '') {
      closeModal();
      return 'handled';
    }
    const sheetLayer = document.getElementById('sheet-layer');
    if (sheetLayer && sheetLayer.innerHTML.trim() !== '') {
      closeSheet();
      return 'handled';
    }
    if (navStack.length > 0) {
      const prev = navStack.pop();
      navigate(prev, { skipStack: true });
      return 'handled';
    }
    if (currentRoute !== 'scheda') {
      navigate('scheda', { skipStack: true });
      return 'handled';
    }
    const now = Date.now();
    if (now - lastBackPressTs > 2000) {
      lastBackPressTs = now;
      Grimorio.showToast('Uscita', 'Premi ancora Indietro per chiudere Grimorio', 'exit_to_app', false);
      return 'handled';
    }
    return 'exit';
  }

  // Contextual Advantage / Disadvantage Sheet (Long-Press or Right-Click)
  function openRollModeSheet(label, mod = 0) {
    const m = parseInt(mod, 10) || 0;
    const safeLbl = Grimorio.escapeHtml(label).replace(/'/g, "\\'");
    Grimorio.haptic('heavy');
    openSheet(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">${Grimorio.escapeHtml(label)}</h2>
          <p class="t-body-sm c-muted">Modificatore: <strong class="t-mono-sm c-primary">${Grimorio.rules.formatSigned(m)}</strong> • Scegli modalità tiro</p>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="stack-sm">
        <button type="button" class="btn btn-primary btn-full" onclick="GrimorioApp.closeSheet(); Grimorio.rollD20('${safeLbl}', ${m}, 'adv')">
          <span class="material-symbols-outlined">trending_up</span>
          <span>Tira con Vantaggio (2d20 ↑)</span>
        </button>
        <button type="button" class="btn btn-secondary btn-full" onclick="GrimorioApp.closeSheet(); Grimorio.rollD20('${safeLbl}', ${m}, 'normal')">
          <span class="material-symbols-outlined">casino</span>
          <span>Tiro Normale (1d20 ${Grimorio.rules.formatSigned(m)})</span>
        </button>
        <button type="button" class="btn btn-danger btn-full" onclick="GrimorioApp.closeSheet(); Grimorio.rollD20('${safeLbl}', ${m}, 'dis')">
          <span class="material-symbols-outlined">trending_down</span>
          <span>Tira con Svantaggio (2d20 ↓)</span>
        </button>
      </div>
    `);
  }

  function bindGlobalLongPressAndKeys() {
    document.addEventListener('touchstart', (e) => {
      const target = e.target.closest('[data-roll-label]');
      if (!target) return;
      clearTimeout(longPressTimer);
      suppressNextClick = false;
      longPressTimer = setTimeout(() => {
        suppressNextClick = true;
        openRollModeSheet(target.dataset.rollLabel, parseInt(target.dataset.rollMod, 10) || 0);
      }, 420);
    }, { passive: true });

    const cancelLongPress = () => clearTimeout(longPressTimer);
    document.addEventListener('touchmove', cancelLongPress, { passive: true });
    document.addEventListener('touchend', cancelLongPress, { passive: true });
    document.addEventListener('touchcancel', cancelLongPress, { passive: true });

    document.addEventListener('click', (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    document.addEventListener('contextmenu', (e) => {
      const target = e.target.closest('[data-roll-label]');
      if (!target) return;
      e.preventDefault();
      openRollModeSheet(target.dataset.rollLabel, parseInt(target.dataset.rollMod, 10) || 0);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllOverlays();
    });
  }

  // ---------------- Global Sheets: More, Themes, Character Switcher, Dice ----------------
  function openMoreSheet() {
    const curTheme = Grimorio.getTheme();
    openSheet(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">Menu del Grimorio</h2>
          <p class="t-body-sm c-muted">Sezioni secondarie, azioni rapide e temi fantasy</p>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div style="margin-bottom:10px;">
        <button type="button" class="role-pill ${getActiveRole() === 'master' ? 'role-master' : 'role-player'}" style="width:100%;justify-content:space-between;" onclick="GrimorioApp.closeSheet(); window.GrimorioRoles && GrimorioRoles.openRoleSettingsModal()">
          <span>${getActiveRole() === 'master' ? '👑 Modalità Master attiva' : '⚔️ Modalità Giocatore attiva'}</span>
          <span>Cambia / PIN</span>
        </button>
      </div>

      <div class="more-grid">
        ${getActiveRole() === 'master' ? `
          <button type="button" class="more-tile${currentRoute === 'dm-campagna' ? ' active' : ''}" onclick="GrimorioApp.navigate('dm-campagna')">
            <span class="material-symbols-outlined icon-fill">castle</span>
            <span class="t-label-sm">Campagna</span>
          </button>
          <button type="button" class="more-tile${currentRoute === 'dm-bestiario' ? ' active' : ''}" onclick="GrimorioApp.navigate('dm-bestiario')">
            <span class="material-symbols-outlined icon-fill">skull</span>
            <span class="t-label-sm">Bestiario</span>
          </button>
          <button type="button" class="more-tile${currentRoute === 'sync' ? ' active' : ''}" onclick="GrimorioApp.navigate('sync')">
            <span class="material-symbols-outlined icon-fill">sync</span>
            <span class="t-label-sm">Sync</span>
          </button>
          <button type="button" class="more-tile${currentRoute === 'archivio' ? ' active' : ''}" onclick="GrimorioApp.navigate('archivio')">
            <span class="material-symbols-outlined icon-fill">folder_managed</span>
            <span class="t-label-sm">Backup</span>
          </button>
        ` : `
          <button type="button" class="more-tile${currentRoute === 'diario' ? ' active' : ''}" onclick="GrimorioApp.navigate('diario')">
            <span class="material-symbols-outlined icon-fill">history_edu</span>
            <span class="t-label-sm">Diario</span>
          </button>
          <button type="button" class="more-tile${currentRoute === 'sync' ? ' active' : ''}" onclick="GrimorioApp.navigate('sync')">
            <span class="material-symbols-outlined icon-fill">sync</span>
            <span class="t-label-sm">Sync</span>
          </button>
          <button type="button" class="more-tile${currentRoute === 'archivio' ? ' active' : ''}" onclick="GrimorioApp.navigate('archivio')">
            <span class="material-symbols-outlined icon-fill">folder_managed</span>
            <span class="t-label-sm">Archivio</span>
          </button>
        `}
        <button type="button" class="more-tile${currentRoute === 'guida' ? ' active' : ''}" onclick="GrimorioApp.navigate('guida')">
          <span class="material-symbols-outlined icon-fill c-accent">help</span>
          <span class="t-label-sm">Guida Semplice</span>
        </button>
        <button type="button" class="more-tile" onclick="GrimorioApp.closeSheet(); window.GrimorioHelp && GrimorioHelp.openGlossaryModal()">
          <span class="material-symbols-outlined c-primary">menu_book</span>
          <span class="t-label-sm">Dizionario D&amp;D</span>
        </button>
        <button type="button" class="more-tile" onclick="GrimorioApp.closeSheet(); GrimorioApp.openCreateCharacterModal()">
          <span class="material-symbols-outlined c-primary">person_add</span>
          <span class="t-label-sm">Nuovo Eroe</span>
        </button>
        <button type="button" class="more-tile" onclick="GrimorioApp.closeSheet(); Grimorio.triggerJsonImport(() => GrimorioApp.refreshCurrentView())">
          <span class="material-symbols-outlined c-primary">upload_file</span>
          <span class="t-label-sm">Carica Backup</span>
        </button>
        <button type="button" class="more-tile" onclick="GrimorioApp.closeSheet(); Grimorio.printPage('${currentRoute}')">
          <span class="material-symbols-outlined c-primary">print</span>
          <span class="t-label-sm">Stampa / PDF</span>
        </button>
      </div>

      <div class="stack-xs">
        <div class="t-label-sm c-primary">IMPOSTAZIONI AL TAVOLO</div>
        <button type="button" class="setting-toggle-row" onclick="Grimorio.toggleKeepScreenOn(); GrimorioApp.openMoreSheet()">
          <span class="row-sm">
            <span class="material-symbols-outlined c-primary">${Grimorio.isKeepScreenOn() ? 'light_mode' : 'bedtime'}</span>
            <span><strong class="t-title-md c-surface" style="display:block;">Mantieni schermo acceso</strong><span class="t-body-sm c-muted">Impedisce lo standby durante le sessioni</span></span>
          </span>
          <span class="setting-pill ${Grimorio.isKeepScreenOn() ? 'on' : 'off'}">${Grimorio.isKeepScreenOn() ? 'ATTIVO' : 'OFF'}</span>
        </button>
        <button type="button" class="setting-toggle-row" onclick="Grimorio.toggleSfx(); GrimorioApp.openMoreSheet()">
          <span class="row-sm">
            <span class="material-symbols-outlined c-primary">${Grimorio.isSfxEnabled() ? 'volume_up' : 'volume_off'}</span>
            <span><strong class="t-title-md c-surface" style="display:block;">Audio procedurale</strong><span class="t-body-sm c-muted">Suoni sintetizzati per dadi, slot e round</span></span>
          </span>
          <span class="setting-pill ${Grimorio.isSfxEnabled() ? 'on' : 'off'}">${Grimorio.isSfxEnabled() ? 'ON' : 'MUTO'}</span>
        </button>
      </div>

      <div class="stack-sm">
        <div class="t-label-sm c-primary">STILE FANTASY (6 TEMI)</div>
        <div class="theme-grid">
          ${Grimorio.THEMES.map(t => `
            <button type="button" class="theme-card" role="menuitemradio" aria-checked="${t.id === curTheme}" onclick="Grimorio.setTheme('${t.id}'); GrimorioApp.openMoreSheet()">
              <div class="row-between">
                <span class="row-xs">
                  <span class="material-symbols-outlined c-primary" style="font-size:18px">${t.icon}</span>
                  <strong class="t-title-md c-surface">${t.name}</strong>
                </span>
                <span class="style-swatches">
                  ${t.swatches.map(hex => `<span class="style-swatch" style="background:${hex};"></span>`).join('')}
                </span>
              </div>
              <span class="t-body-sm c-muted">${t.subtitle}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `);
  }

  function openThemeSheet() {
    const curTheme = Grimorio.getTheme();
    openSheet(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Scegli Stile Fantasy</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <div class="theme-grid">
        ${Grimorio.THEMES.map(t => `
          <button type="button" class="theme-card" role="menuitemradio" aria-checked="${t.id === curTheme}" onclick="Grimorio.setTheme('${t.id}'); GrimorioApp.closeSheet()">
            <div class="row-between">
              <span class="row-xs">
                <span class="material-symbols-outlined c-primary" style="font-size:18px">${t.icon}</span>
                <strong class="t-title-md c-surface">${t.name}</strong>
              </span>
              <span class="style-swatches">
                ${t.swatches.map(hex => `<span class="style-swatch" style="background:${hex};"></span>`).join('')}
              </span>
            </div>
            <span class="t-body-sm c-muted">${t.subtitle}</span>
          </button>
        `).join('')}
      </div>
    `);
  }

  async function openCharacterSwitcherSheet() {
    const [chars, activeId] = await Promise.all([
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getActiveCharacterId()
    ]);

    openSheet(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">Personaggio Attivo</h2>
          <p class="t-body-sm c-muted">${chars.length} ${chars.length === 1 ? 'personaggio salvato' : 'personaggi salvati'} su questo dispositivo</p>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      ${chars.length ? `
        <div class="stack-sm">
          ${chars.map(c => `
            <button type="button" class="card card-selectable row-between${c.id === activeId ? ' selected' : ''}" style="width:100%;text-align:left;" onclick="GrimorioApp.selectActiveCharacter('${c.id}')">
              <div class="row-sm" style="min-width:0;">
                <img src="${Grimorio.characterPortraitSrc(c)}" alt="" class="portrait portrait-sm">
                <div style="min-width:0;">
                  <div class="row-xs">
                    <strong class="t-title-md c-surface">${Grimorio.escapeHtml(c.name)}</strong>
                    ${c.id === activeId ? '<span class="pill pill-sm pill-primary t-label-sm">Attivo</span>' : ''}
                  </div>
                  <div class="t-body-sm c-muted">${Grimorio.escapeHtml([c.race, c.className, `Liv. ${c.level}`].filter(Boolean).join(' • '))}</div>
                </div>
              </div>
              <span class="t-mono-sm ${Grimorio.hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp}/${c.vitals.maxHp}</span>
            </button>
          `).join('')}
        </div>
      ` : '<p class="t-body-md c-muted empty-state">Nessun personaggio ancora salvato.</p>'}

      <div class="row-sm">
        <button type="button" class="btn btn-primary" style="flex:1;" onclick="GrimorioApp.closeSheet(); GrimorioApp.openCreateCharacterModal()">
          <span class="material-symbols-outlined">person_add</span>
          <span>Nuova Scheda</span>
        </button>
        <button type="button" class="btn btn-secondary" style="flex:1;" onclick="GrimorioApp.closeSheet(); Grimorio.triggerJsonImport(() => GrimorioApp.refreshCurrentView())">
          <span class="material-symbols-outlined">upload_file</span>
          <span>Carica Backup</span>
        </button>
      </div>
    `);
  }

  async function selectActiveCharacter(id) {
    await GrimorioDB.setActiveCharacterId(id);
    closeSheet();
    await refreshCurrentView();
  }

  function openDiceSheet() {
    const history = Grimorio.getRollHistory();
    openSheet(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">Vassoio Dadi</h2>
          <p class="t-body-sm c-muted">Tocca un dado per lanciare • Modificatore e Vantaggio/Svantaggio</p>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div class="sub-panel row-between" style="flex-wrap:wrap;gap:10px;">
        <div class="row-xs">
          <span class="t-label-sm c-muted">MOD.</span>
          <button type="button" class="btn-icon-sq btn-icon-sq-sm btn-danger-soft" onclick="GrimorioApp._adjustDiceMod(-1)"><span class="material-symbols-outlined" style="font-size:16px">remove</span></button>
          <span class="t-mono-md c-primary" style="min-width:36px;text-align:center;">${Grimorio.rules.formatSigned(diceMod)}</span>
          <button type="button" class="btn-icon-sq btn-icon-sq-sm btn-success-soft" onclick="GrimorioApp._adjustDiceMod(1)"><span class="material-symbols-outlined" style="font-size:16px">add</span></button>
          ${diceMod !== 0 ? `<button type="button" class="t-label-sm c-muted" onclick="GrimorioApp._setDiceMod(0)" style="margin-left:4px;">Reset</button>` : ''}
        </div>
        <div class="row-xs">
          ${[
            { k: 'normal', l: 'Normale' },
            { k: 'adv', l: 'Vantaggio' },
            { k: 'dis', l: 'Svantaggio' }
          ].map(m => `<button type="button" class="chip-filter" aria-pressed="${diceMode === m.k}" onclick="GrimorioApp._setDiceMode('${m.k}')">${m.l}</button>`).join('')}
        </div>
      </div>

      <div class="dice-sheet-grid">
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(4)">${Grimorio.getDieSvg(4)}<span>d4</span></button>
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(6)">${Grimorio.getDieSvg(6)}<span>d6</span></button>
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(8)">${Grimorio.getDieSvg(8)}<span>d8</span></button>
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(10)">${Grimorio.getDieSvg(10)}<span>d10</span></button>
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(12)">${Grimorio.getDieSvg(12)}<span>d12</span></button>
        <button type="button" class="dice-big-btn primary" style="grid-column:span 2;" onclick="GrimorioApp._rollTrayDie(20)">${Grimorio.getDieSvg(20)}<span>d20 ${diceMod !== 0 ? Grimorio.rules.formatSigned(diceMod) : ''}</span></button>
        <button type="button" class="dice-big-btn" onclick="GrimorioApp._rollTrayDie(100)">${Grimorio.getDieSvg(10)}<span>d100</span></button>
      </div>

      <div class="sub-panel stack-xs">
        <span class="t-label-sm c-muted">FORMULA RAPIDA</span>
        <div class="row-xs">
          <input id="dice-custom-expr" type="text" placeholder="Es. 2d6 + 4 o 8d6" class="input-field t-mono-md" onkeydown="if(event.key==='Enter'){event.preventDefault();GrimorioApp._rollCustomFormula();}">
          <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioApp._rollCustomFormula()">Tira</button>
        </div>
        <div class="chips-scroll">
          ${['2d6', '3d6', '4d6', '2d8', '8d6'].map(f => `<button type="button" class="chip-filter t-mono-sm" onclick="GrimorioApp._rollCustomFormula('${f}')">${f}</button>`).join('')}
        </div>
      </div>

      <div class="sub-panel stack-xs">
        <div class="row-between">
          <span class="t-label-sm c-primary">CRONOLOGIA SESSIONE (${history.length})</span>
          ${history.length ? '<button type="button" class="t-label-sm c-muted" onclick="Grimorio.clearRollHistory(); GrimorioApp.openDiceSheet()">Svuota</button>' : ''}
        </div>
        ${history.length ? `
          <div class="divide-list" style="max-height:160px;overflow-y:auto;">
            ${history.slice(0, 8).map(h => `
              <div class="row-between" style="padding:6px 0;">
                <span class="t-body-sm c-surface"><strong>${Grimorio.escapeHtml(h.label)}</strong> <span class="c-muted">(${h.time})</span></span>
                <span class="t-mono-sm c-primary">${Grimorio.escapeHtml(h.text)}</span>
              </div>
            `).join('')}
          </div>
        ` : '<p class="t-body-sm c-muted">Nessun tiro ancora effettuato in questa sessione.</p>'}
      </div>
    `);
  }

  function _adjustDiceMod(delta) { diceMod = Math.max(-20, Math.min(30, diceMod + delta)); openDiceSheet(); }
  function _setDiceMod(val) { diceMod = val; openDiceSheet(); }
  function _setDiceMode(mode) { diceMode = mode; openDiceSheet(); }
  function _rollTrayDie(sides) {
    if (sides === 20) {
      const lbl = diceMode === 'adv' ? 'd20 (Vantaggio)' : diceMode === 'dis' ? 'd20 (Svantaggio)' : 'Lancio d20';
      Grimorio.rollD20(lbl, diceMod, diceMode);
    } else {
      Grimorio.rollFormula(`Lancio d${sides}`, 1, sides, diceMod);
    }
    openDiceSheet();
  }

  function _rollCustomFormula(preset = '') {
    const expr = (preset || document.getElementById('dice-custom-expr')?.value || '').trim();
    if (!expr) return;
    Grimorio.rollDiceExpression(`Formula ${expr}`, expr);
    openDiceSheet();
  }

  // ---------------- Global Create Character Modal ----------------
  function openCreateCharacterModal(onCreated = null) {
    createCharCallback = onCreated;
    pendingPortraitDataUrl = '';
    openModal(`
      <div class="row-between">
        <div>
          <h2 class="t-headline-md c-surface">Crea il tuo Personaggio</h2>
          <p class="t-body-sm c-muted">Scegli Razza e Classe e calcoliamo noi i numeri. Potrai cambiare tutto quando vuoi.</p>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()" aria-label="Chiudi">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <form id="g-new-char-form" class="stack-md">
        <div class="row-md">
          <img id="g-new-portrait-preview" src="${Grimorio.makeMonogramSvg('PG')}" alt="Anteprima ritratto" class="portrait">
          <div class="stack-xs" style="flex:1;">
            <label for="g-new-name" class="t-label-sm c-muted">NOME PERSONAGGIO *</label>
            <input id="g-new-name" type="text" required placeholder="Es. Lyra Ventoargento" class="input-field">
            <div class="row-sm" style="margin-top:4px;">
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                <span class="material-symbols-outlined" style="font-size:16px">photo_camera</span>
                <span>Ritratto</span>
                <input id="g-new-portrait-file" type="file" accept="image/*" hidden>
              </label>
              <button type="button" id="g-new-portrait-clear" class="t-body-sm c-error" hidden>Rimuovi</button>
            </div>
          </div>
        </div>

        <div class="sub-panel stack-xs">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <span class="t-label-sm c-primary">RAZZA E CLASSE (CALCOLO AUTOMATICO)</span>
            <button type="button" id="g-wiz-apply-btn" class="chip-filter">Compila tutto per me</button>
          </div>
          <div class="form-grid-2">
            <div class="stack-xs"><label for="g-new-race" class="t-label-sm c-muted">RAZZA / SPECIE</label><input id="g-new-race" list="g-race-presets" type="text" placeholder="Es. Elfo, Umano, Nano..." class="input-field"><datalist id="g-race-presets"><option value="Umano"></option><option value="Elfo"></option><option value="Nano"></option><option value="Halfling"></option><option value="Dragonide"></option><option value="Gnomo"></option><option value="Mezzelfo"></option><option value="Mezzorco"></option><option value="Tiefling"></option></datalist></div>
            <div class="stack-xs"><label for="g-new-class" class="t-label-sm c-muted">CLASSE</label><input id="g-new-class" list="g-class-presets" type="text" placeholder="Es. Mago, Guerriero..." class="input-field"><datalist id="g-class-presets"><option value="Barbaro"></option><option value="Bardo"></option><option value="Chierico"></option><option value="Druido"></option><option value="Guerriero"></option><option value="Ladro"></option><option value="Mago"></option><option value="Monaco"></option><option value="Paladino"></option><option value="Ranger"></option><option value="Stregone"></option><option value="Warlock"></option></datalist></div>
            <div class="stack-xs"><label for="g-new-subclass" class="t-label-sm c-muted">SOTTOCLASSE</label><input id="g-new-subclass" type="text" placeholder="Opzionale" class="input-field"></div>
            <div class="stack-xs"><label for="g-new-alignment" class="t-label-sm c-muted">ALLINEAMENTO</label><input id="g-new-alignment" type="text" placeholder="Es. Neutrale Buono" class="input-field"></div>
          </div>
        </div>

        <div class="form-grid-4">
          <div class="stack-xs"><label for="g-new-level" class="t-label-sm c-muted">LIVELLO</label><input id="g-new-level" type="number" min="1" max="20" value="1" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label for="g-new-hp" class="t-label-sm c-muted">PF MAX</label><input id="g-new-hp" type="number" min="1" max="999" value="10" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label for="g-new-ac" class="t-label-sm c-muted">CA</label><input id="g-new-ac" type="number" min="1" max="40" value="10" class="input-field t-mono-md"></div>
          <div class="stack-xs">
            <label for="g-new-hd" class="t-label-sm c-muted">DADO VITA</label>
            <select id="g-new-hd" class="input-field t-mono-md"><option value="d6">d6</option><option value="d8" selected>d8</option><option value="d10">d10</option><option value="d12">d12</option></select>
          </div>
        </div>

        <div class="sub-panel stack-sm">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <span class="t-label-sm c-primary">CARATTERISTICHE INIZIALI</span>
            <div class="row-xs">
              <button type="button" onclick="GrimorioApp._applyCreateStats([15,14,13,12,10,8])" class="chip-filter">Consigliati</button>
              <button type="button" onclick="GrimorioApp._applyCreateStats([10,10,10,10,10,10])" class="chip-filter">Tutti 10</button>
              <button type="button" onclick="GrimorioApp._rollCreateStats()" class="chip-filter">Tira 4d6</button>
            </div>
          </div>
          <div class="form-grid-6">
            ${Grimorio.ABILITIES_META.map(a => `
              <div class="stack-xs" style="text-align:center;">
                <label for="g-stat-${a.key}" class="t-label-sm c-muted">${a.short}</label>
                <input id="g-stat-${a.key}" type="number" min="1" max="30" value="10" class="input-field t-mono-md" style="text-align:center;padding:6px 4px;">
              </div>
            `).join('')}
          </div>
        </div>

        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" onclick="GrimorioApp.closeModal()" class="btn btn-secondary">Annulla</button>
          <button type="submit" class="btn btn-primary">
            <span class="material-symbols-outlined">save</span>
            <span>Crea e Salva</span>
          </button>
        </div>
      </form>
    `, true);

    const nameInp = document.getElementById('g-new-name');
    const preview = document.getElementById('g-new-portrait-preview');
    const fileInp = document.getElementById('g-new-portrait-file');
    const clearBtn = document.getElementById('g-new-portrait-clear');

    nameInp.addEventListener('input', () => {
      if (!pendingPortraitDataUrl) preview.src = Grimorio.makeMonogramSvg(nameInp.value || 'PG');
    });

    fileInp.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        pendingPortraitDataUrl = await Grimorio.compressImageFile(file, 256);
        preview.src = pendingPortraitDataUrl;
        clearBtn.hidden = false;
      } catch (err) {
        Grimorio.showToast('Ritratto', err.message, 'warning', false);
      }
      fileInp.value = '';
    });

    clearBtn.addEventListener('click', () => {
      pendingPortraitDataUrl = '';
      preview.src = Grimorio.makeMonogramSvg(nameInp.value || 'PG');
      clearBtn.hidden = true;
    });

    document.getElementById('g-wiz-apply-btn')?.addEventListener('click', () => {
      if (!window.GrimorioCompendium) return;
      const clsName = document.getElementById('g-new-class').value.trim();
      const raceName = document.getElementById('g-new-race').value.trim();
      const lv = Math.max(1, Math.min(20, parseInt(document.getElementById('g-new-level').value, 10) || 1));
      const stats = GrimorioCompendium.buildOptimalStandardArray(clsName, raceName);
      Grimorio.ABILITIES_META.forEach(a => { const el = document.getElementById(`g-stat-${a.key}`); if (el) el.value = stats[a.key] ?? 10; });
      const tpl = GrimorioCompendium.CLASS_TEMPLATES[clsName];
      if (tpl) {
        document.getElementById('g-new-hd').value = tpl.hitDie;
        document.getElementById('g-new-hp').value = GrimorioCompendium.calcSuggestedHp(clsName, lv, stats.cos);
        const mods = {};
        Grimorio.ABILITIES_META.forEach(a => { mods[a.key] = Grimorio.rules.abilityMod(stats[a.key]); });
        document.getElementById('g-new-ac').value = tpl.acCalc(mods);
      }
      Grimorio.showToast('Wizard 5e', 'Template applicato!', 'auto_awesome', false);
    });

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
      Grimorio.ABILITIES_META.forEach(a => { mods[a.key] = Grimorio.rules.abilityMod(abilities[a.key]); });
      const tpl = window.GrimorioCompendium ? GrimorioCompendium.CLASS_TEMPLATES[className] : null;
      const rTpl = window.GrimorioCompendium ? GrimorioCompendium.RACE_TEMPLATES[raceName] : null;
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
        classResources: tpl ? tpl.resourcesForLevel(level, mods) : []
      });
      const saved = await GrimorioDB.saveCharacter(char);
      await GrimorioDB.setActiveCharacterId(saved.id);
      closeModal();
      Grimorio.haptic('heavy');
      Grimorio.showToast('Scheda Creata', saved.name, 'person_add', false);
      if (typeof createCharCallback === 'function') {
        createCharCallback(saved);
      } else {
        await navigate('scheda');
      }
    });
  }

  function _applyCreateStats(vals) {
    Grimorio.ABILITIES_META.forEach((a, i) => {
      const el = document.getElementById(`g-stat-${a.key}`);
      if (el) el.value = vals[i] ?? 10;
    });
  }

  function _rollCreateStats() {
    const vals = Grimorio.ABILITIES_META.map(() => {
      const rolls = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1).sort((a, b) => a - b);
      return rolls[1] + rolls[2] + rolls[3];
    });
    Grimorio.haptic('tap');
    _applyCreateStats(vals);
  }

  // ---------------- Bootstrap ----------------
  async function init() {
    bindGlobalLongPressAndKeys();
    window.addEventListener('hashchange', () => {
      const h = (window.location.hash || '').replace('#', '');
      const allowed = getRoutesForRole(getActiveRole());
      if (allowed.some(r => r.id === h) && h !== currentRoute) {
        navigate(h, { skipStack: true });
      }
    });

    // Register Service Worker for PWA offline mode (skip inside Android appassets host)
    if ('serviceWorker' in navigator && location.hostname !== 'appassets.androidplatform.net' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Handle Android App Shortcut launch role (?role=master | ?role=player)
    const params = new URLSearchParams(window.location.search || '');
    const launchRole = params.get('role');
    if (window.GrimorioRoles) {
      if (launchRole === 'player') {
        GrimorioRoles.setRole('player');
      } else if (launchRole === 'master') {
        await GrimorioRoles.switchRole('master');
      } else if (!GrimorioRoles.getRole()) {
        await GrimorioRoles.showRoleGate();
      } else if (GrimorioRoles.getRole() === 'master' && GrimorioRoles.hasPin() && !GrimorioRoles.isPinUnlocked()) {
        const ok = await GrimorioRoles.showPinModal('verify');
        if (!ok) GrimorioRoles.setRole('player');
      }
    }

    const role = getActiveRole();
    if (role === 'player' && window.GrimorioIdentity && typeof GrimorioIdentity.ensurePlayerIdentity === 'function') {
      await GrimorioIdentity.ensurePlayerIdentity();
    }
    applyRoleSystemBars(role);
    const allowed = getRoutesForRole(role);
    const initialHash = (window.location.hash || '').replace('#', '');
    currentRoute = allowed.some(r => r.id === initialHash) ? initialHash : (role === 'master' ? 'dm-regia' : 'scheda');
    await navigate(currentRoute, { skipStack: true });
    if (window.GrimorioIdentity) GrimorioIdentity.renderPlayerBadge();
    if (window.GrimorioLive && typeof GrimorioLive.mount === 'function') {
      GrimorioLive.mount();
    }
    window.addEventListener('grimorio:live-update', (ev) => {
      const t = ev.detail && ev.detail.topic;
      if (t === 'combat' || t === 'map' || t === 'mapPing' || t === 'vitals' || t === 'characterChanged' || t === 'status' || t === 'presence' || t === 'rollRequests' || t === 'restRequests' || t === 'lootLog' || t === 'signals' || t === 'endTurn' || t === 'poll' || t === 'shop' || t === 'timer' || t === 'quests' || t === 'handouts') {
        if (currentRoute === 'sessione' || currentRoute === 'party' || currentRoute === 'scheda' || currentRoute === 'dm-regia' || currentRoute === 'combattimento' || currentRoute === 'diario') {
          navigate(currentRoute, { skipStack: true });
        }
      }
    });
  }

  window.GrimorioApp = {
    ROUTES,
    getRoutesForRole,
    onRoleSwitched,
    isMobileViewport,
    getCurrentRoute,
    navigate,
    refreshCurrentView,
    renderShell,
    updateNavActiveState,
    animateSwap,
    onThemeChanged,
    openSheet,
    closeSheet,
    openModal,
    closeModal,
    closeAllOverlays,
    handleAndroidBack,
    openMoreSheet,
    openThemeSheet,
    openCharacterSwitcherSheet,
    selectActiveCharacter,
    openDiceSheet,
    openRollModeSheet,
    _adjustDiceMod,
    _setDiceMod,
    _setDiceMode,
    _rollTrayDie,
    _rollCustomFormula,
    openCreateCharacterModal,
    _applyCreateStats,
    _rollCreateStats
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
