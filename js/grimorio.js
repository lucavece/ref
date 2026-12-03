/* ==========================================================================
   Grimorio — Shared Campaign State, Navigation Shell & Dice Engine
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'grimorio_state_v1';
  const THEME_KEY = 'grimorio_theme';

  const PORTRAITS = {
    kaelen: 'https://lh3.googleusercontent.com/aida/ALJJyrCcMvrxgC4-tx-I3oWhoFV8lK6LYdltiJNxB4DU4hqpmueJpzjmCbHz3qsdLtj_hilDkd-kK7YiJFQBHo-vK5VwEZxqR3FVwRO5aZGE2GQac9K_N1CeGXep2Yhsj7azYq-2YaksHjgZ7BXSQX4lQv88EIXIgRvj9KXrbgXodpDT-LB5ONczUjmXniZM8_XVwsu9Fbx5rPiV5IELY3juVrPo2jiEhMAwSLkRE_tAUZi7bYmVIPQrHRpHVw',
    elara: 'https://lh3.googleusercontent.com/aida/ALJJyrAOd8r2QzR67tTZ4Tr7wS51wqT1AImXxzzEJVGX6LwRg6GuNOId2R4RCVeKfjUMoMyVBsQxSPIZpq8yHFAllJJFxH80uiHtBLYctBVc5Ib5vbHpzYZn8bGmuNnJqzkFHIvGnwat6B6riuDYOg4a3r18n17VW2bY2JW-RZdc0Rg5IznzJVk1L-xiIg7XHxo8RUIATxuEHL3tyZYxIAS28CTQlX6HU4MLD7_x1VeawsCKd1_meKPdkRMY_g',
    torin: 'https://lh3.googleusercontent.com/aida/ALJJyrBqDR4HWtW7M4wUGMRNV_h6uwpVcJ64gOrGIwkJyoM7zWBE7vie6X4rNaNLS2qQFKE69Bj-Fvnk3503KKn39mepfc-RyrTynO4AXno-Nk8WdvmxF3_aaZdbPIjbo2zQ3FGYKxPUgFuZVLYzJ6hmm6kUD1riDAo3EbSl9G1t4APPNOGWfI28uSlKlO2kMSx-OSoKcHOVT4z6N9Te9l-UwZjzTZBIX_zUjzW8A5ppklfGdJucItQlFeTl',
    vespera: 'https://lh3.googleusercontent.com/aida/ALJJyrC17DQG5kjsZDkQwsa9JvUOCGDV5AbTH1dlPxH5AWtY835hocqdfuzR3DMgb9u-vS4vmij8FesbtBB8jiy-cWCIYKFlXGyjn7eYjZPp0oKJ1PH2W3_Mn_1IJ3A8mXWU4FtPJvgEqGupetD9YQne0xeFU5YjcvPdEy4wDETQooZDagj7penv4lbuXSw4fXdLf0Cml2n73RwhjzADPRL-v0zdofF0qQJg49R7PjFjIkGEACkRsrmQN1OA0TQ'
  };

  function makeFallbackSvg(initials, bgHex) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="12" fill="${bgHex}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="Georgia,serif" font-weight="700" font-size="28">${initials}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const FALLBACKS = {
    kaelen: makeFallbackSvg('KA', '#0037B0'),
    elara: makeFallbackSvg('EV', '#15803D'),
    torin: makeFallbackSvg('TF', '#6B3700'),
    vespera: makeFallbackSvg('VN', '#4D5B94')
  };

  const DEFAULT_STATE = {
    kaelen: {
      hp: 46,
      maxHp: 58,
      tempHp: 5,
      inspiration: true,
      layOnHands: 35,
      maxLayOnHands: 35,
      conditions: ['Benedizione (Conc.)'],
      slots: {
        1: [true, true, true, false],
        2: [true, true, true]
      },
      coins: { mo: 142, ma: 38, mr: 15 },
      items: {
        'spada-alba': { equipped: true, attuned: true, qty: 1 },
        'armatura-piastre': { equipped: true, attuned: false, qty: 1 },
        'scudo-antichi': { equipped: true, attuned: false, qty: 1 },
        'amuleto-salute': { equipped: true, attuned: true, qty: 1 },
        'pozione-maggiore': { equipped: false, attuned: false, qty: 2 },
        'giavellotto': { equipped: false, attuned: false, qty: 3 },
        'zaino-esploratore': { equipped: false, attuned: false, qty: 1, rations: 5 }
      }
    },
    party: {
      elara: { hp: 42, maxHp: 52 },
      torin: { hp: 48, maxHp: 56 },
      vespera: { hp: 28, maxHp: 40 }
    },
    combat: {
      round: 3,
      activeTurn: 1,
      economy: { azione: true, bonus: true, reazione: true, movimento: false },
      enemies: {
        c2: { cur: 34, max: 45 },
        c4: { cur: 52, max: 52 }
      },
      log: [
        '<strong>Elara</strong> ha inflitto <strong class="t-mono-sm c-primary">14 danni</strong> a Guerriero del Gelo #1.',
        '<strong>Kaelen</strong> ha attivato <strong>Ira della Natura</strong> (Intralciato).',
        '<strong>Torin</strong> mantiene concentrazione su <strong>Spirito Guardiano</strong>.'
      ]
    },
    journal: {
      entries: [
        {
          id: 'sessione-14',
          category: 'sessione',
          meta: 'CRONACA DI SESSIONE • GIORNO 23',
          badge: 'Sessione 14',
          badgeStyle: 'tag-primary-soft t-mono-sm',
          dateLabel: 'Giorno 23',
          title: 'Le Porte della Valle di Ghiaccio',
          summary: 'Superato il passo settentrionale durante la tormenta. Individuato il sigillo runico sulla soglia della fortezza sepolta.',
          body: 'Dopo tre giorni di marcia nella bufera, il gruppo ha raggiunto i pilastri spezzati della Valle di Ghiaccio. Kaelen ha percepito una forte aura di non morte provenire dal cancello inferiore, mentre le rune sul portale reagiscono solo alla luce della spada "Luce d\'Alba".',
          note: 'Tenere preparato Ristorare Inferiore prima di scendere nelle cripte. Ricordare di chiedere a Lyra il significato della terza runa.',
          clues: [
            { text: 'Attraversare il Passo Settentrionale', done: true },
            { text: 'Decifrare il terzo sigillo runico', done: false },
            { text: 'Esplorare l\'atrio della fortezza sepolta', done: false }
          ]
        },
        {
          id: 'missione-corona',
          category: 'missione',
          meta: 'MISSIONE PRINCIPALE • IN CORSO',
          badge: 'Missione Principale',
          badgeStyle: 'pill pill-sm pill-warning t-label-sm',
          dateLabel: '2 / 4 obiettivi',
          title: 'Spezzare la Corona d\'Inverno',
          summary: 'Recuperare i tre frammenti della chiave di giada e raggiungere la Cripta del Re Pallido prima del solstizio.',
          body: 'Il Re Pallido sta radunando le legioni di ghiaccio sotto la montagna. Per sigillare nuovamente il varco occorrono i tre frammenti della chiave di giada: due sono già nello zaino del gruppo, l\'ultimo è custodito nell\'ala est della fortezza.',
          note: 'Consegnare i frammenti al santuario solo dopo aver purificato l\'altare.',
          clues: [
            { text: 'Recuperare il 1° Frammento (Santuario Sommerso)', done: true },
            { text: 'Recuperare il 2° Frammento (Ponte di Pietrafonda)', done: true },
            { text: 'Trovare il 3° Frammento nell\'Ala Est', done: false },
            { text: 'Sigillare la Cripta del Re Pallido', done: false }
          ]
        },
        {
          id: 'sessione-13',
          category: 'sessione',
          meta: 'CRONACA DI SESSIONE • GIORNO 20',
          badge: 'Sessione 13',
          badgeStyle: 'tag-primary-soft t-mono-sm',
          dateLabel: 'Giorno 20',
          title: 'Il Concilio di Pietrafonda',
          summary: 'Difeso il ponte orientale dall\'imboscata dei cultisti. Il Concilio ha affidato a Kaelen l\'Amuleto della Salute.',
          body: 'Durante la notte i cultisti hanno tentato di sabotare il ponte orientale. Grazie all\'Aura di Protezione e a un colpo critico con Punizione Divina, il capitano Ser Aldric è riuscito a mantenere la posizione fino all\'alba.',
          note: 'Il Concilio ci ha promesso 200 MO aggiuntive al ritorno.',
          clues: [
            { text: 'Respingere l\'assalto al Ponte Orientale', done: true },
            { text: 'Riscuotere la ricompensa di 200 MO al ritorno', done: false }
          ]
        },
        {
          id: 'png-aldric',
          category: 'png',
          meta: 'PNG & FAZIONI • GUARDIA CITTADINA',
          badge: 'Alleato',
          badgeStyle: 'pill pill-sm pill-success t-label-sm',
          dateLabel: 'Guardia Cittadina',
          title: 'Ser Aldric di Pietrafonda',
          summary: 'Capitano delle mura nord. Ha promesso rifornimenti e cavalli freschi al nostro ritorno dalla Valle.',
          body: 'Veterano delle guerre del nord e comandante della guarnigione di Pietrafonda. Nutre grande rispetto per l\'ordine del Giuramento degli Antichi e ci ha fornito mappe dettagliate dei sentieri montani.',
          note: 'Incontrabile alla caserma della porta nord.',
          clues: [
            { text: 'Richiedere cavalli freschi al rientro', done: false }
          ]
        },
        {
          id: 'png-lyra',
          category: 'png',
          meta: 'PNG & FAZIONI • CERCHIO DEGLI ANTICHI',
          badge: 'Contatto',
          badgeStyle: 'pill pill-sm pill-primary-soft t-label-sm',
          dateLabel: 'Cerchio degli Antichi',
          title: 'Lyra Ombrafoglia',
          summary: 'Custode del boschetto sacro. Conosce la traduzione delle rune incise sul Santuario Sommerso.',
          body: 'Elfa dei boschi e druida custode del boschetto sacro ai margini della valle. Ha identificato le iscrizioni del Santuario Sommerso e ci ha donato due pozioni di guarigione prima della partenza.',
          note: 'Può comunicare tramite Messaggero Animale.',
          clues: [
            { text: 'Inviare copia della terza runa via Messaggero Animale', done: false }
          ]
        }
      ]
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      // Merge defensively with defaults
      return {
        kaelen: { ...deepClone(DEFAULT_STATE.kaelen), ...(parsed.kaelen || {}) },
        party: { ...deepClone(DEFAULT_STATE.party), ...(parsed.party || {}) },
        combat: { ...deepClone(DEFAULT_STATE.combat), ...(parsed.combat || {}) },
        journal: { ...deepClone(DEFAULT_STATE.journal), ...(parsed.journal || {}) }
      };
    } catch {
      return deepClone(DEFAULT_STATE);
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Theme initialization (apply immediately before paint)
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem(THEME_KEY, 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem(THEME_KEY, 'dark');
    }
    updateThemeIcon();
  }

  function updateThemeIcon() {
    const icon = document.getElementById('theme-toggle-icon');
    const btn = document.getElementById('theme-toggle-btn');
    if (!icon || !btn) return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    icon.textContent = isDark ? 'light_mode' : 'dark_mode';
    btn.setAttribute('title', isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    btn.setAttribute('aria-label', isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro');
  }

  // Sidebar Renderer
  const NAV_PAGES = [
    { id: 'scheda', href: 'index.html', icon: 'person', label: 'Scheda' },
    { id: 'incantesimi', href: 'incantesimi.html', icon: 'auto_awesome', label: 'Incantesimi' },
    { id: 'inventario', href: 'inventario.html', icon: 'backpack', label: 'Equipaggiamento' },
    { id: 'diario', href: 'diario.html', icon: 'history_edu', label: 'Diario Sessione' },
    { id: 'party', href: 'party.html', icon: 'groups', label: 'Party' },
    { id: 'combattimento', href: 'combattimento.html', icon: 'swords', label: 'Combattimento' }
  ];

  function renderSidebar(activePageId) {
    const mount = document.getElementById('sidebar-mount');
    if (!mount) return;
    const navHtml = NAV_PAGES.map(p => {
      const isActive = p.id === activePageId;
      return `
        <a href="${p.href}" class="nav-item${isActive ? ' active' : ''}" ${isActive ? 'aria-current="page"' : ''}>
          <span class="material-symbols-outlined${isActive ? ' icon-fill' : ''}" aria-hidden="true">${p.icon}</span>
          <span>${p.label}</span>
        </a>`;
    }).join('');

    mount.innerHTML = `
      <aside class="sidebar">
        <div class="sidebar-top">
          <div class="brand-row">
            <a href="index.html" class="brand-link">
              <div class="brand-mark">
                <span class="material-symbols-outlined icon-fill" aria-hidden="true">menu_book</span>
              </div>
              <div>
                <div class="brand-title">Grimorio</div>
                <div class="brand-subtitle">Campagna 5e</div>
              </div>
            </a>
            <button id="theme-toggle-btn" type="button" class="theme-toggle-btn" onclick="Grimorio.toggleTheme()" title="Cambia tema" aria-label="Cambia tema">
              <span id="theme-toggle-icon" class="material-symbols-outlined" aria-hidden="true">dark_mode</span>
            </button>
          </div>

          <nav aria-label="Navigazione principale" class="sidebar-nav">
            ${navHtml}
          </nav>
        </div>

        <div class="sidebar-footer">
          <div class="campaign-box">
            <div class="t-label-sm c-muted">CAMPAGNA ATTIVA</div>
            <div class="t-title-md c-surface">La Corona d'Inverno</div>
            <div class="t-body-sm c-muted">Sessione 14 • Valle di Ghiaccio</div>
          </div>
          <button type="button" onclick="Grimorio.rollD20('d20 Generico', 0)" class="btn btn-secondary btn-full">
            <span class="material-symbols-outlined" aria-hidden="true">casino</span>
            <span>Lancia d20</span>
          </button>
        </div>
      </aside>
    `;
    updateThemeIcon();
  }

  // Toast Manager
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
    document.getElementById('toast-label').textContent = label.toUpperCase();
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

  // Dice Rollers
  function rollD20(label, mod = 0) {
    const d20 = Math.floor(Math.random() * 20) + 1;
    const total = d20 + mod;
    const sign = mod >= 0 ? '+' : '-';
    let suffix = '';
    if (d20 === 20) suffix = ' • Critico!';
    else if (d20 === 1) suffix = ' • Fallimento!';
    const text = mod === 0
      ? `${d20}${suffix}`
      : `${d20} ${sign} ${Math.abs(mod)} = ${total}${suffix}`;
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

  // Shared Rest Logic
  function triggerRest(kind, scope = 'kaelen', onAfter = null) {
    const state = loadState();
    if (kind === 'Riposo Lungo') {
      state.kaelen.hp = state.kaelen.maxHp;
      state.kaelen.layOnHands = state.kaelen.maxLayOnHands;
      state.kaelen.slots[1] = [true, true, true, true];
      state.kaelen.slots[2] = [true, true, true];
      if (scope === 'party') {
        Object.keys(state.party).forEach(k => {
          state.party[k].hp = state.party[k].maxHp;
        });
      }
      saveState(state);
      showToast(
        'Riposo Lungo',
        scope === 'party' ? 'Tutto il party e gli slot ripristinati' : 'PF, Slot e Risorse ripristinati',
        'bedtime',
        false
      );
    } else {
      // Riposo Breve: heal 1d10 + 3 for Kaelen if below max
      if (state.kaelen.hp < state.kaelen.maxHp) {
        const heal = Math.floor(Math.random() * 10) + 1 + 3;
        state.kaelen.hp = Math.min(state.kaelen.maxHp, state.kaelen.hp + heal);
        saveState(state);
        showToast('Riposo Breve', `Dado Vita (1d10+3): +${heal} PF (${state.kaelen.hp}/${state.kaelen.maxHp})`, 'wb_sunny', false);
      } else {
        showToast('Riposo Breve', 'Riposo breve completato • PF al massimo', 'wb_sunny', false);
      }
    }
    if (typeof onAfter === 'function') onAfter(state);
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

  function portraitAttrs(characterKey, alt, cls = 'portrait') {
    const src = PORTRAITS[characterKey] || '';
    const fb = FALLBACKS[characterKey] || FALLBACKS.kaelen;
    return `src="${src}" alt="${alt}" class="${cls}" onerror="this.onerror=null;this.src='${fb}'"`;
  }

  function bindPortraitFallbacks() {
    document.querySelectorAll('img[data-portrait]').forEach(img => {
      const key = img.dataset.portrait;
      const fb = FALLBACKS[key] || FALLBACKS.kaelen;
      img.onerror = function () {
        this.onerror = null;
        this.src = fb;
      };
      if (!img.getAttribute('src')) {
        img.src = PORTRAITS[key] || fb;
      }
    });
  }

  initTheme();

  window.Grimorio = {
    PORTRAITS,
    FALLBACKS,
    loadState,
    saveState,
    toggleTheme,
    renderSidebar,
    showToast,
    hideToast,
    rollD20,
    rollFormula,
    triggerRest,
    hpColorClass,
    hpBarClass,
    portraitAttrs,
    bindPortraitFallbacks
  };
})();
