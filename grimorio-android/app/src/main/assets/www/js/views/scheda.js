/* ==========================================================================
   View: Scheda Personaggio (Smartphone Sub-Tabs + Tablet 2/3-Column Grid)
   ========================================================================== */

(function () {
  let rootEl = null;
  let char = null;
  let editMode = false;
  let mobileSection = 'stats'; // 'stats' | 'skills' | 'actions'
  let activeTab = 'azioni';    // 'azioni' | 'incantesimi' | 'zaino' | 'privilegi'
  let currentActionFilter = 'tutte';
  let actionSearchQuery = '';
  let saveTimer = null;
  let keypadDigits = '';
  let scrollListenerBound = false;

  const MOBILE_SECTIONS = ['stats', 'skills', 'actions'];

  function bindStickyAndSwipe() {
    const scroller = document.getElementById('main-scroll');
    if (scroller && !scrollListenerBound) {
      scrollListenerBound = true;
      scroller.addEventListener('scroll', () => {
        const bar = document.getElementById('sticky-vitals-bar');
        if (bar) bar.hidden = scroller.scrollTop < 210;
      }, { passive: true });
    }
    const grid = document.getElementById('sheet-swipe-area');
    if (!grid || grid.dataset.swipeBound) return;
    grid.dataset.swipeBound = '1';
    let sx = 0; let sy = 0;
    grid.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    grid.addEventListener('touchend', (e) => {
      if (window.innerWidth >= 900 || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        const idx = MOBILE_SECTIONS.indexOf(mobileSection);
        const nextIdx = dx < 0 ? Math.min(MOBILE_SECTIONS.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) {
          Grimorio.haptic('tap');
          setMobileSection(MOBILE_SECTIONS[nextIdx]);
        }
      }
    }, { passive: true });
  }

  function setSaveStatus(saving) {
    const badge = document.getElementById('save-status-badge');
    if (!badge) return;
    badge.className = saving ? 'save-badge saving' : 'save-badge';
    badge.innerHTML = saving
      ? '<span class="material-symbols-outlined" style="font-size:13px">sync</span><span>Salvataggio...</span>'
      : '<span class="material-symbols-outlined" style="font-size:13px">check_circle</span><span>Salvato</span>';
  }

  async function persistNow(refreshShell = false) {
    if (!char) return;
    setSaveStatus(true);
    char = await GrimorioDB.saveCharacter(char);
    setSaveStatus(false);
    if (refreshShell) await GrimorioApp.renderShell();
  }

  function schedulePersist(refreshShell = false) {
    setSaveStatus(true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persistNow(refreshShell), 260);
  }

  async function mount(container) {
    rootEl = container;
    char = await GrimorioDB.getActiveCharacter();
    editMode = false;
    render();
  }

  function render() {
    if (!rootEl) return;
    if (!char) {
      document.title = 'Scheda Personaggio — Grimorio';
      Grimorio.renderNoCharacterState(rootEl, () => GrimorioApp.refreshCurrentView());
      return;
    }

    document.title = `${char.name} — Scheda | Grimorio`;
    const r = Grimorio.rules;
    const prof = r.proficiencyBonus(char.level);
    const initMod = r.initiativeMod(char);
    const pp = r.passivePerception(char);
    const hpPct = char.vitals.maxHp > 0 ? Math.round((char.vitals.hp / char.vitals.maxHp) * 100) : 0;
    const subParts = [
      char.race || 'Razza non impostata',
      char.className ? (char.subclass ? `${char.className} (${char.subclass})` : char.className) : 'Classe non impostata',
      char.alignment ? `Allin.: ${char.alignment}` : ''
    ].filter(Boolean);

    const xpPct = Math.min(100, Math.round(((char.xp || 0) / Math.max(1, char.xpNext || 300)) * 100));
    const hdRem = char.hitDiceRemaining != null ? char.hitDiceRemaining : char.level;
    const hdDie = String(char.hitDice || `${char.level}d8`).replace(/^\d+/, '') || 'd8';

    rootEl.innerHTML = `
      <!-- Smartphone Sticky Compact Vitals Bar (appears on scroll) -->
      <div id="sticky-vitals-bar" class="sticky-vitals-bar" hidden>
        <div class="row-sm">
          <span class="t-mono-md ${Grimorio.hpColorClass(char.vitals.hp, char.vitals.maxHp)}">PF ${char.vitals.hp}/${char.vitals.maxHp}</span>
          ${char.vitals.tempHp > 0 ? `<span class="t-mono-sm" style="color:var(--toast-accent);">+${char.vitals.tempHp}T</span>` : ''}
          <span class="t-mono-sm" style="color:var(--leather-muted);">• CA ${char.vitals.ac}</span>
        </div>
        <button type="button" onclick="GrimorioViewScheda.openHpKeypadSheet()" class="btn btn-primary btn-sm" style="min-height:32px;padding:4px 10px;">PF ±</button>
      </div>

      <!-- Identity Header -->
      <header class="card card-elevated page-header">
        <div class="header-identity" style="flex:1;min-width:0;">
          <div class="portrait-wrap">
            <img src="${Grimorio.characterPortraitSrc(char)}" alt="${Grimorio.escapeHtml(char.name)}" class="portrait portrait-lg">
            ${editMode ? `
              <label class="portrait-edit-btn" title="Cambia ritratto" aria-label="Carica ritratto">
                <span class="material-symbols-outlined" style="font-size:16px">photo_camera</span>
                <input type="file" accept="image/*" hidden onchange="GrimorioViewScheda.handlePortraitUpload(event)">
              </label>
            ` : ''}
          </div>

          ${editMode ? renderHeaderEdit() : `
            <div class="header-meta" style="flex:1;min-width:0;">
              <div class="header-title-row">
                <h1 class="t-display-lg c-surface">${Grimorio.escapeHtml(char.name)}</h1>
                <span class="pill pill-primary-soft t-mono-sm">Liv. ${char.level}</span>
                <span id="save-status-badge" class="save-badge">
                  <span class="material-symbols-outlined" style="font-size:13px">check_circle</span>
                  <span>Salvato</span>
                </span>
              </div>
              <p class="t-body-md c-muted">${Grimorio.escapeHtml(subParts.join(' • '))}</p>
              <div class="header-substats">
                <span class="t-body-sm c-muted">PE: <strong class="t-mono-sm c-surface">${Number(char.xp || 0).toLocaleString('it-IT')} / ${Number(char.xpNext || 300).toLocaleString('it-IT')}</strong></span>
                <button type="button" onclick="GrimorioViewScheda.openXpSheet()" class="t-label-sm c-primary">+ PE</button>
                ${char.level < 20 && (char.xp || 0) >= (char.xpNext || 300) ? `<button type="button" onclick="GrimorioViewScheda.levelUpNow()" class="pill pill-sm pill-accent t-label-sm">★ Liv. ${char.level + 1}!</button>` : ''}
                <span class="c-muted">•</span>
                <span class="t-body-sm c-muted">DV: <strong class="t-mono-sm c-surface">${hdRem}/${char.level} ${Grimorio.escapeHtml(hdDie)}</strong></span>
              </div>
              <div class="xp-bar-wrap">
                <div class="xp-track"><div class="xp-fill" style="width:${xpPct}%;"></div></div>
                <span class="t-mono-sm c-muted">${xpPct}%</span>
              </div>
            </div>
          `}
        </div>

        <div class="header-actions">
          <button type="button" onclick="GrimorioViewScheda.toggleEditMode()" aria-pressed="${editMode}" class="mode-toggle-btn">
            <span class="material-symbols-outlined">${editMode ? 'check' : 'edit'}</span>
            <span>${editMode ? 'Fine Modifica' : 'Modifica'}</span>
          </button>
          <button type="button" onclick="GrimorioViewScheda.handleRest('Riposo Breve')" class="btn btn-secondary">
            <span class="material-symbols-outlined">wb_sunny</span>
            <span>Riposo Breve</span>
          </button>
          <button type="button" onclick="GrimorioViewScheda.handleRest('Riposo Lungo')" class="btn btn-primary">
            <span class="material-symbols-outlined">bedtime</span>
            <span>Riposo Lungo</span>
          </button>
        </div>
      </header>

      <!-- Combat Vitals Strip -->
      <section aria-label="Parametri di combattimento" class="grid-vitals-5">
        <article id="android-hp-card" class="card card-between span-sm-2">
          <div class="row-start-between" style="flex-wrap:wrap;gap:8px;">
            <div>
              <div class="row-xs">
                <span class="t-label-sm c-muted">PUNTI FERITA</span>
                ${!editMode ? '<button type="button" onclick="GrimorioViewScheda.openHpKeypadSheet()" class="t-label-sm c-primary">Tastierino ▸</button>' : ''}
              </div>
              ${editMode ? `
                <div class="row-wrap" style="margin-top:6px;">
                  <label class="t-body-sm c-muted">Att. <input type="number" min="0" max="999" value="${char.vitals.hp}" oninput="GrimorioViewScheda.updateVital('hp', this.value)" class="inline-num-input"></label>
                  <label class="t-body-sm c-muted">Max <input type="number" min="1" max="999" value="${char.vitals.maxHp}" oninput="GrimorioViewScheda.updateVital('maxHp', this.value)" class="inline-num-input"></label>
                  <label class="t-body-sm c-muted">Temp <input type="number" min="0" max="999" value="${char.vitals.tempHp}" oninput="GrimorioViewScheda.updateVital('tempHp', this.value)" class="inline-num-input"></label>
                </div>
              ` : `
                <button type="button" onclick="GrimorioViewScheda.openHpKeypadSheet()" class="row-sm" style="margin-top:4px;align-items:baseline;text-align:left;">
                  <span class="t-mono-lg ${Grimorio.hpColorClass(char.vitals.hp, char.vitals.maxHp)}">${char.vitals.hp}</span>
                  <span class="t-mono-md c-muted">/ ${char.vitals.maxHp}</span>
                  ${char.vitals.tempHp > 0 ? `<span class="tag tag-primary-soft t-mono-sm">+${char.vitals.tempHp} Temp</span>` : ''}
                </button>
              `}
            </div>
            <div class="row-xs">
              <button type="button" onclick="GrimorioViewScheda.adjustHp(-5)" class="btn-icon-sq btn-danger-soft t-mono-sm" aria-label="-5 PF">-5</button>
              <button type="button" onclick="GrimorioViewScheda.adjustHp(-1)" class="btn-icon-sq btn-danger-soft" aria-label="-1 PF"><span class="material-symbols-outlined">remove</span></button>
              <button type="button" onclick="GrimorioViewScheda.adjustHp(1)" class="btn-icon-sq btn-success-soft" aria-label="+1 PF"><span class="material-symbols-outlined">add</span></button>
              <button type="button" onclick="GrimorioViewScheda.adjustHp(5)" class="btn-icon-sq btn-success-soft t-mono-sm" aria-label="+5 PF">+5</button>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${Grimorio.hpBarClass(char.vitals.hp, char.vitals.maxHp)}" style="width:${hpPct}%;"></div>
          </div>
        </article>

        <article class="card card-between" style="align-items:center;text-align:center;">
          <span class="t-label-sm c-muted">CA</span>
          ${editMode ? `
            <input type="number" min="1" max="40" value="${char.vitals.ac}" oninput="GrimorioViewScheda.updateVital('ac', this.value)" class="inline-num-input" aria-label="Classe Armatura">
            <input type="text" value="${Grimorio.escapeHtml(char.vitals.acDesc)}" oninput="GrimorioViewScheda.updateVitalText('acDesc', this.value)" placeholder="Armatura" class="inline-text-input t-body-sm">
          ` : `
            ${Grimorio.acShieldSvg(char.vitals.ac)}
            <div class="t-body-sm c-muted">${Grimorio.escapeHtml(char.vitals.acDesc || 'Base')}</div>
          `}
        </article>

        <article ${editMode ? '' : `role="button" tabindex="0" data-roll-label="Iniziativa" data-roll-mod="${initMod}" onclick="Grimorio.rollD20('Iniziativa', ${initMod})"`} class="card card-between${editMode ? '' : ' card-selectable'}">
          <div class="row-between">
            <span class="t-label-sm c-muted">INIZ. &amp; VEL.</span>
            <span class="material-symbols-outlined c-primary">bolt</span>
          </div>
          ${editMode ? `
            <label class="t-body-sm c-muted">Bonus <input type="number" min="-10" max="20" value="${char.vitals.initBonus}" oninput="GrimorioViewScheda.updateVital('initBonus', this.value)" class="inline-num-input" style="width:52px;"></label>
            <input type="text" value="${Grimorio.escapeHtml(char.vitals.speed)}" oninput="GrimorioViewScheda.updateVitalText('speed', this.value)" placeholder="9 m" class="inline-text-input t-body-sm">
          ` : `
            <div class="row-sm" style="align-items:baseline;">
              <span class="t-mono-lg c-primary">${r.formatSigned(initMod)}</span>
              <span class="t-mono-sm c-muted">${Grimorio.escapeHtml(char.vitals.speed || '9 m')}</span>
            </div>
            <div class="t-body-sm c-muted">Tocca per tirare</div>
          `}
        </article>

        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">COMPETENZA</span>
            <span class="t-mono-md c-primary">+${prof}</span>
          </div>
          <button type="button" onclick="GrimorioViewScheda.toggleInspiration()" class="pill ${char.vitals.inspiration ? 'pill-accent' : 'pill-neutral'} t-label-sm" style="width:fit-content;">
            <span class="material-symbols-outlined icon-fill" style="font-size:15px">auto_awesome</span>
            <span>${char.vitals.inspiration ? 'Ispirazione' : 'No Ispiraz.'}</span>
          </button>
          <div class="t-body-sm c-muted">Perc. Passiva: <strong class="t-mono-sm c-surface">${pp}</strong></div>
        </article>
      </section>

      ${char.vitals.hp === 0 ? renderDeathSavesBanner() : ''}

      <!-- Mobile-Only Quick Sub-Section Switcher (< 900px) -->
      <div class="sheet-subnav-mobile" role="tablist" aria-label="Sezioni scheda mobile">
        <button type="button" data-mobile-sec="stats" class="chip-filter" aria-pressed="${mobileSection === 'stats'}" onclick="GrimorioViewScheda.setMobileSection('stats')">Caratteristiche &amp; TS</button>
        <button type="button" data-mobile-sec="skills" class="chip-filter" aria-pressed="${mobileSection === 'skills'}" onclick="GrimorioViewScheda.setMobileSection('skills')">Abilità (18)</button>
        <button type="button" data-mobile-sec="actions" class="chip-filter" aria-pressed="${mobileSection === 'actions'}" onclick="GrimorioViewScheda.setMobileSection('actions')">Azioni, Magia &amp; Tratti</button>
      </div>

      <!-- Adaptive 3-Column Sheet Grid -->
      <div id="sheet-swipe-area" class="grid-sheet-3col">
        <!-- Column 1: Abilities, Saves, Conditions -->
        <div id="sheet-col-stats" class="stack-md${mobileSection !== 'stats' ? ' sheet-col-hidden-mobile' : ''}">
          <section class="card stack-md">
            <header class="row-between">
              <h2 class="t-headline-md c-surface">Caratteristiche</h2>
              <span class="t-body-sm c-muted">${editMode ? '1–30' : 'Tocca = d20'}</span>
            </header>
            <div class="abilities-grid">
              ${Grimorio.ABILITIES_META.map(a => {
                const score = char.abilities[a.key];
                const mod = r.abilityMod(score);
                if (editMode) {
                  return `
                    <div class="ability-tile">
                      <label for="ab-${a.key}" class="t-label-sm c-muted">${a.short}</label>
                      <span class="t-mono-lg ${mod >= 0 ? 'c-primary' : 'c-error'}">${r.formatSigned(mod)}</span>
                      <input id="ab-${a.key}" type="number" min="1" max="30" value="${score}" oninput="GrimorioViewScheda.updateAbility('${a.key}', this.value)" class="inline-num-input">
                    </div>
                  `;
                }
                return `
                  <button type="button" data-roll-label="Prova di ${a.name}" data-roll-mod="${mod}" onclick="Grimorio.rollD20('Prova di ${a.name}', ${mod})" class="ability-tile">
                    <span class="t-label-sm c-muted">${a.short}</span>
                    <span class="t-mono-lg ${mod > 0 ? 'c-primary' : mod < 0 ? 'c-error' : 'c-surface'}">${r.formatSigned(mod)}</span>
                    <span class="ability-score-badge t-mono-sm">${score}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </section>

          <section class="card stack-sm">
            <header class="row-between">
              <h3 class="t-title-md c-surface">Tiri Salvezza</h3>
              ${editMode ? `
                <label class="row-xs t-body-sm c-muted">Extra <input type="number" min="-5" max="15" value="${char.saveExtraBonus || 0}" oninput="GrimorioViewScheda.updateSaveExtra(this.value)" class="inline-num-input" style="width:52px;"></label>
              ` : (char.saveExtraBonus ? `<span class="t-body-sm c-primary">Extra ${r.formatSigned(char.saveExtraBonus)}</span>` : '<span class="t-body-sm c-muted">Pallino = comp.</span>')}
            </header>
            <div class="divide-list">
              ${Grimorio.ABILITIES_META.map(a => {
                const isProf = !!char.saveProfs[a.key];
                const mod = r.saveMod(char, a.key);
                return `
                  <div class="roll-row">
                    <span class="row-xs" style="flex:1;">
                      <button type="button" onclick="GrimorioViewScheda.toggleSaveProf('${a.key}')" class="prof-dot-btn" aria-label="Competenza TS ${a.name}">
                        <span class="prof-dot${isProf ? ' filled' : ''}"></span>
                      </button>
                      <button type="button" data-roll-label="TS ${a.name}" data-roll-mod="${mod}" onclick="Grimorio.rollD20('TS ${a.name}', ${mod})" class="t-body-md c-surface" style="text-align:left;flex:1;min-height:36px;">
                        ${isProf ? `<strong>${a.name}</strong>` : a.name}
                      </button>
                    </span>
                    <button type="button" data-roll-label="TS ${a.name}" data-roll-mod="${mod}" onclick="Grimorio.rollD20('TS ${a.name}', ${mod})" class="t-mono-md ${isProf ? 'c-primary' : 'c-surface'}" style="min-width:44px;min-height:36px;text-align:right;">${r.formatSigned(mod)}</button>
                  </div>
                `;
              }).join('')}
            </div>
          </section>

          <section class="card stack-sm">
            <header class="row-between">
              <h3 class="t-title-md c-surface">Stati Attivi</h3>
              <button type="button" onclick="GrimorioViewScheda.openConditionModal()" class="t-label-sm c-primary" style="min-height:36px;padding:0 6px;">+ Aggiungi</button>
            </header>
            <div class="row-wrap">
              ${char.conditions.length ? char.conditions.map((c, i) => `
                <span class="pill pill-warning t-label-sm${/conc\.?|concentrazione/i.test(c) ? ' pill-conc-pulse' : ''}">
                  <button type="button" onclick="Grimorio.openConditionInfo('${Grimorio.escapeHtml(c).replace(/'/g, "\\'")}')">${Grimorio.escapeHtml(c)}</button>
                  <button type="button" onclick="GrimorioViewScheda.removeCondition(${i})" aria-label="Rimuovi ${Grimorio.escapeHtml(c)}" style="display:inline-flex;padding:2px;">
                    <span class="material-symbols-outlined" style="font-size:15px">close</span>
                  </button>
                </span>
              `).join('') : '<span class="t-body-sm c-muted">Nessuno stato attivo</span>'}
            </div>
          </section>
        </div>

        <!-- Column 2: 18 Skills -->
        <section id="sheet-col-skills" class="card stack-sm${mobileSection !== 'skills' ? ' sheet-col-hidden-mobile' : ''}">
          <header class="row-between">
            <h2 class="t-headline-md c-surface">Abilità</h2>
            <span class="t-body-sm c-muted">Comp. / Maestria</span>
          </header>
          <div class="divide-list">
            ${Grimorio.SKILLS_META.map(s => {
              const lvl = parseInt(char.skills[s.key], 10) || 0;
              const mod = r.skillMod(char, s.key);
              const dotCls = lvl === 2 ? 'prof-dot expertise' : lvl === 1 ? 'prof-dot filled' : 'prof-dot';
              const safeName = s.name.replace(/'/g, "\\'");
              return `
                <div class="roll-row">
                  <span class="row-xs" style="flex:1;min-width:0;">
                    <button type="button" onclick="GrimorioViewScheda.cycleSkillProf('${s.key}')" class="prof-dot-btn" aria-label="Competenza ${s.name}">
                      <span class="${dotCls}"></span>
                    </button>
                    <button type="button" data-roll-label="${Grimorio.escapeHtml(s.name)}" data-roll-mod="${mod}" onclick="Grimorio.rollD20('${safeName}', ${mod})" class="row-xs" style="flex:1;min-width:0;text-align:left;min-height:36px;">
                      <span class="t-body-md c-surface" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${lvl > 0 ? `<strong>${s.name}</strong>` : s.name}</span>
                      <span class="t-label-sm c-muted">${s.statShort}</span>
                    </button>
                  </span>
                  <button type="button" data-roll-label="${Grimorio.escapeHtml(s.name)}" data-roll-mod="${mod}" onclick="Grimorio.rollD20('${safeName}', ${mod})" class="t-mono-md ${lvl === 2 ? 'c-accent' : lvl === 1 ? 'c-primary' : 'c-surface'}" style="min-width:44px;min-height:36px;text-align:right;">${r.formatSigned(mod)}</button>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Column 3: Tabbed Actions, Spells, Equipment, Features -->
        <div id="sheet-col-actions" class="sheet-col-wide stack-md${mobileSection !== 'actions' ? ' sheet-col-hidden-mobile' : ''}">
          <div>
            <div role="tablist" class="tablist">
              <button role="tab" data-tab-id="azioni" onclick="GrimorioViewScheda.switchTab('azioni')" aria-selected="${activeTab === 'azioni'}" class="tab-btn">Azioni (${char.actions.length})</button>
              <button role="tab" data-tab-id="incantesimi" onclick="GrimorioViewScheda.switchTab('incantesimi')" aria-selected="${activeTab === 'incantesimi'}" class="tab-btn">Magia (${char.spells.length})</button>
              <button role="tab" data-tab-id="zaino" onclick="GrimorioViewScheda.switchTab('zaino')" aria-selected="${activeTab === 'zaino'}" class="tab-btn">Zaino (${char.inventory.length})</button>
              <button role="tab" data-tab-id="privilegi" onclick="GrimorioViewScheda.switchTab('privilegi')" aria-selected="${activeTab === 'privilegi'}" class="tab-btn">Privilegi (${char.features.length})</button>
            </div>
            <div id="android-tab-panel-host">${renderActiveTab()}</div>
          </div>
          ${Grimorio.renderClassResourcesCard ? Grimorio.renderClassResourcesCard(char) : ''}
        </div>
      </div>

      ${(window.GrimorioRoles && GrimorioRoles.getRole() === 'master') ? `
        <section class="card row-between" style="margin-top:12px;padding:12px 14px;flex-wrap:wrap;gap:8px;">
          <div class="t-body-sm">Consultazione Master: <strong>${Grimorio.escapeHtml(char.name)}</strong> (v${char.syncVersion || 1})</div>
          <div class="row-xs">
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioApp.navigate('party')">Party</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewScheda.toggleEditMode()">Modifica come Master</button>
          </div>
        </section>
      ` : `
        <section class="card stack-sm" style="margin-top:12px;padding:14px;">
          <div class="row-between" style="flex-wrap:wrap;gap:8px;">
            <div>
              <div class="t-label-sm c-muted">SYNC &amp; CAMPAGNA</div>
              <div class="t-body-sm">v${char.syncVersion || 1}${char.lastSyncedAt ? ` · ${Grimorio.formatRelativeDate(char.lastSyncedAt)}` : ''}</div>
            </div>
            <div class="row-xs">
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSessione.quickSendToMaster()">Invia al Master</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioApp.navigate('sync')">Sync</button>
            </div>
          </div>
          <div>
            <label class="t-label-sm c-muted">🔒 NOTE PRIVATE (MAI INVIATE AL MASTER)</label>
            <textarea rows="2" class="textarea-field" placeholder="Note private del tuo PG..." oninput="GrimorioViewScheda.updatePrivateNotes(this.value)">${Grimorio.escapeHtml(char.privateNotes || '')}</textarea>
          </div>
        </section>
      `}
    `;
    if (Grimorio.bindClassResourcesCard) {
      Grimorio.bindClassResourcesCard(rootEl, char, (updated) => { char = updated; render(); });
    }
    bindStickyAndSwipe();
  }

  function renderHeaderEdit() {
    return `
      <div class="stack-sm" style="flex:1;min-width:0;">
        <div class="row-wrap">
          <input type="text" value="${Grimorio.escapeHtml(char.name)}" oninput="GrimorioViewScheda.updateIdentity('name', this.value)" placeholder="Nome" class="input-field t-title-lg" style="flex:1;min-width:160px;">
          <label class="row-xs t-label-sm c-muted">LIV. <input type="number" min="1" max="20" value="${char.level}" onchange="GrimorioViewScheda.updateLevel(this.value)" class="inline-num-input"></label>
          <span id="save-status-badge" class="save-badge"><span>Salvato</span></span>
        </div>
        <div class="form-grid-4">
          <input type="text" value="${Grimorio.escapeHtml(char.race)}" oninput="GrimorioViewScheda.updateIdentity('race', this.value)" placeholder="Razza" class="input-field t-body-sm">
          <input type="text" value="${Grimorio.escapeHtml(char.className)}" oninput="GrimorioViewScheda.updateIdentity('className', this.value)" placeholder="Classe" class="input-field t-body-sm">
          <input type="text" value="${Grimorio.escapeHtml(char.subclass)}" oninput="GrimorioViewScheda.updateIdentity('subclass', this.value)" placeholder="Sottoclasse" class="input-field t-body-sm">
          <input type="text" value="${Grimorio.escapeHtml(char.alignment)}" oninput="GrimorioViewScheda.updateIdentity('alignment', this.value)" placeholder="Allineamento" class="input-field t-body-sm">
        </div>
        <div class="row-wrap">
          <label class="row-xs t-body-sm c-muted">PE <input type="number" min="0" value="${char.xp || 0}" oninput="GrimorioViewScheda.updateIdentity('xp', parseInt(this.value,10)||0)" class="inline-num-input" style="width:82px;"></label>
          <label class="row-xs t-body-sm c-muted">Dadi Vita <input type="text" value="${Grimorio.escapeHtml(char.hitDice || `${char.level}d8`)}" oninput="GrimorioViewScheda.updateIdentity('hitDice', this.value)" class="inline-text-input t-mono-sm" style="width:76px;"></label>
          ${char.portrait ? '<button type="button" onclick="GrimorioViewScheda.removePortrait()" class="t-body-sm c-error">Rimuovi foto</button>' : ''}
        </div>
      </div>
    `;
  }

  function renderActiveTab() {
    const r = Grimorio.rules;

    if (activeTab === 'azioni') {
      return `
        <div class="stack-md">
          <div class="card stack-sm">
            <div class="row-between" style="flex-wrap:wrap;gap:8px;">
              <div class="search-wrap" style="min-width:180px;">
                <span class="material-symbols-outlined search-icon">search</span>
                <input type="text" value="${Grimorio.escapeHtml(actionSearchQuery)}" oninput="GrimorioViewScheda.onActionSearch(this.value)" placeholder="Cerca azione o arma..." class="input-field input-search">
              </div>
              <button type="button" onclick="GrimorioViewScheda.openActionModal()" class="btn btn-primary btn-sm">
                <span class="material-symbols-outlined" style="font-size:17px">add</span>
                <span>Nuova Azione</span>
              </button>
            </div>
            <div class="chips-scroll">
              ${['tutte', 'azione', 'bonus', 'reazione'].map(t => {
                const lbl = t === 'tutte' ? 'Tutte' : t === 'azione' ? 'Azione' : t === 'bonus' ? 'Bonus' : 'Reazione';
                return `<button type="button" data-action-filter="${t}" onclick="GrimorioViewScheda.setActionFilter('${t}')" aria-pressed="${currentActionFilter === t}" class="chip-filter">${lbl}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="stack-sm" id="actions-cards-box">${buildActionsHtml()}</div>
        </div>
      `;
    }

    if (activeTab === 'incantesimi') {
      const statMeta = Grimorio.ABILITIES_META.find(a => a.key === (char.spellcasting?.ability || 'car')) || Grimorio.ABILITIES_META[5];
      const activeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(lvl => (char.spellcasting.slots[lvl] || []).length > 0);
      return `
        <div class="stack-md">
          <div class="card row-between" style="flex-wrap:wrap;">
            <div>
              <div class="t-label-sm c-muted">INCANTATORE</div>
              <div class="t-title-lg c-surface">${statMeta.name}</div>
            </div>
            <div class="row-lg">
              <div><div class="t-label-sm c-muted">CD</div><div class="t-mono-lg c-primary">${r.spellDC(char)}</div></div>
              <div><div class="t-label-sm c-muted">ATTACCO</div><div class="t-mono-lg c-primary">${r.formatSigned(r.spellAttack(char))}</div></div>
            </div>
          </div>
          <div class="card stack-sm">
            <div class="row-between">
              <h3 class="t-title-md c-surface">Slot Incantesimo</h3>
              <button type="button" onclick="GrimorioApp.navigate('incantesimi')" class="t-label-sm c-primary">Gestisci →</button>
            </div>
            ${activeLevels.length ? activeLevels.map(lvl => {
              const arr = char.spellcasting.slots[lvl];
              return `
                <div class="row-between" style="flex-wrap:wrap;gap:6px;">
                  <span class="t-body-md c-surface">${lvl}° Liv <span class="t-mono-sm c-muted">(${arr.filter(Boolean).length}/${arr.length})</span></span>
                  <div class="row-xs" style="flex-wrap:wrap;">
                    ${arr.map((on, idx) => `<button type="button" onclick="GrimorioViewScheda.toggleSheetSlot(${lvl}, ${idx})" aria-pressed="${on}" class="slot-pip" aria-label="Slot ${lvl}° ${idx + 1}"></button>`).join('')}
                  </div>
                </div>
              `;
            }).join('') : '<p class="t-body-sm c-muted">Nessuno slot configurato.</p>'}
          </div>
          <div class="card divide-list">
            ${char.spells.length ? char.spells.slice(0, 6).map(sp => `
              <div class="row-between" style="padding:8px 0;">
                <div>
                  <div class="t-title-md c-surface">${Grimorio.escapeHtml(sp.name)} <span class="t-label-sm c-primary">${sp.level === 0 ? 'Trucchetto' : `${sp.level}° Liv`}</span></div>
                  <div class="t-body-sm c-muted">${Grimorio.escapeHtml([sp.castTime, sp.range, sp.school].filter(Boolean).join(' • '))}</div>
                </div>
                ${sp.concentration ? '<span class="pill pill-sm pill-warning t-label-sm">Conc.</span>' : ''}
              </div>
            `).join('') : '<p class="t-body-sm c-muted">Nessun incantesimo ancora aggiunto.</p>'}
          </div>
        </div>
      `;
    }

    if (activeTab === 'zaino') {
      const totalKg = Math.round(char.inventory.reduce((s, it) => s + (parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1), 0) * 10) / 10;
      return `
        <div class="stack-md">
          <div class="card row-between" style="flex-wrap:wrap;">
            <div class="row-md">
              <span class="t-mono-md c-tertiary">${char.coins.mo} MO</span>
              <span class="t-mono-md c-muted">${char.coins.ma} MA</span>
              <span class="t-mono-md c-muted">${char.coins.mr} MR</span>
            </div>
            <div class="row-md">
              <span class="t-body-sm c-muted"><strong class="t-mono-sm c-surface">${totalKg}/${r.carryCapacityKg(char)} kg</strong></span>
              <button type="button" onclick="GrimorioApp.navigate('inventario')" class="t-label-sm c-primary">Apri Zaino →</button>
            </div>
          </div>
          <div class="card divide-list">
            ${char.inventory.length ? char.inventory.slice(0, 8).map(it => `
              <div class="row-between" style="padding:8px 0;">
                <div>
                  <div class="t-title-md c-surface">${Grimorio.escapeHtml(it.name)} ${it.qty > 1 ? `<span class="t-mono-sm c-primary">(×${it.qty})</span>` : ''}</div>
                  <div class="t-body-sm c-muted">${Grimorio.escapeHtml([it.equipped ? 'Equipaggiato' : 'Zaino', it.props].filter(Boolean).join(' • '))}</div>
                </div>
                <span class="t-mono-sm c-muted">${Math.round((parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1) * 10) / 10} kg</span>
              </div>
            `).join('') : '<p class="t-body-sm c-muted">Inventario vuoto.</p>'}
          </div>
        </div>
      `;
    }

    // Privilegi
    return `
      <div class="stack-md">
        <div class="card row-between">
          <span class="t-body-sm c-muted">Tratti razziali, classe e talenti</span>
          <button type="button" onclick="GrimorioViewScheda.openFeatureModal()" class="btn btn-primary btn-sm">
            <span class="material-symbols-outlined" style="font-size:16px">add</span>
            <span>Nuovo</span>
          </button>
        </div>
        ${char.features.length ? `
          <div class="card divide-list">
            ${char.features.map(f => `
              <div class="stack-xs" style="padding:10px 0;">
                <div class="row-between">
                  <div class="row-wrap">
                    <h3 class="t-title-md c-surface">${Grimorio.escapeHtml(f.name)}</h3>
                    ${f.source ? `<span class="tag tag-primary-soft t-label-sm">${Grimorio.escapeHtml(f.source)}</span>` : ''}
                  </div>
                  <div class="row-xs">
                    <button type="button" onclick="GrimorioViewScheda.openFeatureModal('${f.id}')" class="icon-btn-sm" aria-label="Modifica"><span class="material-symbols-outlined" style="font-size:18px">edit</span></button>
                    <button type="button" onclick="GrimorioViewScheda.deleteFeature('${f.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Elimina"><span class="material-symbols-outlined" style="font-size:18px">delete</span></button>
                  </div>
                </div>
                <p class="t-body-md c-muted">${Grimorio.escapeHtml(f.description)}</p>
              </div>
            `).join('')}
          </div>
        ` : '<div class="card empty-state"><p class="t-body-md">Nessun privilegio ancora inserito.</p></div>'}
      </div>
    `;
  }

  function buildActionsHtml() {
    const typeLabels = {
      azione: { text: 'Azione', cls: 'tag tag-primary-soft t-label-sm' },
      bonus: { text: 'Bonus', cls: 'tag pill-warning t-label-sm' },
      reazione: { text: 'Reazione', cls: 'tag tag-high t-label-sm' }
    };
    const q = (actionSearchQuery || '').toLowerCase().trim();
    const filtered = char.actions.filter(a => (currentActionFilter === 'tutte' || a.type === currentActionFilter) && `${a.name} ${a.damageFormula} ${a.description}`.toLowerCase().includes(q));
    if (!filtered.length) {
      return `<div class="card empty-state stack-sm" style="align-items:center;"><p class="t-body-md">${char.actions.length ? 'Nessuna azione corrisponde.' : 'Nessuna azione configurata.'}</p><button type="button" onclick="GrimorioViewScheda.openActionModal()" class="btn btn-secondary btn-sm">+ Aggiungi Azione</button></div>`;
    }
    return filtered.map(a => {
      const badge = typeLabels[a.type] || typeLabels.azione;
      return `
        <article class="card card-interactive stack-xs" onclick="GrimorioViewScheda.executeAction('${a.id}')">
          <header class="row-between">
            <div class="row-wrap">
              <span class="${badge.cls}">${badge.text}</span>
              <h3 class="t-title-md c-surface">${Grimorio.escapeHtml(a.name)}</h3>
            </div>
            <div class="row-xs">
              ${a.attackBonus ? `<span class="t-mono-md c-primary">${Grimorio.escapeHtml(a.attackBonus)}</span>` : ''}
              <button type="button" onclick="event.stopPropagation(); GrimorioViewScheda.openActionModal('${a.id}')" class="icon-btn-sm" aria-label="Modifica"><span class="material-symbols-outlined" style="font-size:18px">edit</span></button>
              <button type="button" onclick="event.stopPropagation(); GrimorioViewScheda.deleteAction('${a.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Elimina"><span class="material-symbols-outlined" style="font-size:18px">delete</span></button>
            </div>
          </header>
          <div class="row-between">
            <p class="t-body-sm c-muted">${Grimorio.escapeHtml([a.damageFormula, a.description].filter(Boolean).join(' • ') || 'Tocca per tirare')}</p>
            ${a.range ? `<span class="t-mono-sm c-surface" style="white-space:nowrap;">${Grimorio.escapeHtml(a.range)}</span>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  // ---------------- Mutators & Modals ----------------
  async function toggleEditMode() {
    editMode = !editMode;
    if (!editMode) await persistNow(true);
    render();
  }
  function setMobileSection(sec) {
    if (mobileSection === sec) return;
    mobileSection = sec;
    document.querySelectorAll('[data-mobile-sec]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mobileSec === sec));
    });
    MOBILE_SECTIONS.forEach(s => {
      const col = document.getElementById(`sheet-col-${s}`);
      if (!col) return;
      const hidden = s !== sec;
      col.classList.toggle('sheet-col-hidden-mobile', hidden);
      if (!hidden) GrimorioApp.animateSwap(col);
    });
  }
  function switchTab(t) {
    if (activeTab === t) return;
    activeTab = t;
    document.querySelectorAll('#sheet-col-actions [role="tab"][data-tab-id]').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.tabId === t));
    });
    const host = document.getElementById('android-tab-panel-host');
    if (host) {
      host.innerHTML = renderActiveTab();
      GrimorioApp.animateSwap(host);
    } else {
      render();
    }
  }
  function updateIdentity(f, v) { char[f] = v; schedulePersist(f === 'name'); }
  function updateLevel(v) {
    const lv = Math.max(1, Math.min(20, parseInt(v, 10) || 1));
    char.level = lv;
    char.xpNext = GrimorioDB.XP_THRESHOLDS[Math.min(lv, 19)] || 355000;
    persistNow(true).then(() => render());
  }
  async function handlePortraitUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      char.portrait = await Grimorio.compressImageFile(file, 256);
      await persistNow(true);
      render();
      Grimorio.showToast('Ritratto Aggiornato', 'Immagine salvata sulla scheda', 'photo_camera', false);
    } catch (err) { Grimorio.showToast('Ritratto', err.message, 'warning', false); }
  }
  async function removePortrait() { char.portrait = ''; await persistNow(true); render(); }
  function updateVital(field, val) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return;
    if (field === 'maxHp') { char.vitals.maxHp = Math.max(1, n); char.vitals.hp = Math.min(char.vitals.hp, char.vitals.maxHp); }
    else if (field === 'hp') { char.vitals.hp = Math.max(0, Math.min(char.vitals.maxHp, n)); }
    else { char.vitals[field] = n; }
    schedulePersist(false);
  }
  function updateVitalText(field, val) { char.vitals[field] = val; schedulePersist(false); }
  async function adjustHp(delta) {
    const card = document.getElementById('android-hp-card');
    const res = Grimorio.applyHpChange(char, { kind: delta < 0 ? 'damage' : 'heal', amount: Math.abs(delta) });
    await persistNow(false);
    render();
    Grimorio.spawnFloatDelta(document.getElementById('android-hp-card') || card, delta < 0 ? -(res.totalDamage || Math.abs(delta)) : res.effectiveDelta);
    if (res.concentrationDC) {
      Grimorio.openConcentrationPrompt(char, res.concentrationDC, (u) => { char = u; render(); });
    }
  }

  function openHpKeypadSheet() {
    keypadDigits = '';
    const draw = () => {
      GrimorioApp.openSheet(`
        <div class="row-between">
          <div>
            <h2 class="t-headline-md c-surface">Calcolatore PF</h2>
            <p class="t-body-sm c-muted">PF ${char.vitals.hp}/${char.vitals.maxHp} • Temp ${char.vitals.tempHp || 0}</p>
          </div>
          <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div id="hp-kp-val" class="hp-keypad-display c-surface">${keypadDigits || '0'}</div>
        <div class="hp-keypad-grid">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="hp-key-btn" onclick="GrimorioViewScheda._kpTap('${n}')">${n}</button>`).join('')}
          <button type="button" class="hp-key-btn c-muted" onclick="GrimorioViewScheda._kpTap('C')">C</button>
          <button type="button" class="hp-key-btn" onclick="GrimorioViewScheda._kpTap('0')">0</button>
          <button type="button" class="hp-key-btn c-error" onclick="GrimorioViewScheda._kpTap('B')"><span class="material-symbols-outlined">backspace</span></button>
        </div>
        <div class="form-grid-2">
          <button type="button" class="btn btn-danger" onclick="GrimorioViewScheda._kpApply('damage', false)">Danno</button>
          <button type="button" class="btn btn-secondary" onclick="GrimorioViewScheda._kpApply('damage', true)">÷2 Dimezza</button>
          <button type="button" class="btn btn-primary" onclick="GrimorioViewScheda._kpApply('heal', false)">Cura PF</button>
          <button type="button" class="btn btn-secondary" onclick="GrimorioViewScheda._kpApply('temp', false)">PF Temp</button>
        </div>
      `);
    };
    draw();
  }

  function _kpTap(k) {
    Grimorio.haptic('tap');
    if (k === 'C') keypadDigits = '';
    else if (k === 'B') keypadDigits = keypadDigits.slice(0, -1);
    else if (keypadDigits.length < 3) keypadDigits += k;
    const el = document.getElementById('hp-kp-val');
    if (el) el.textContent = keypadDigits || '0';
  }

  async function _kpApply(kind, half) {
    const val = parseInt(keypadDigits, 10) || 0;
    if (val <= 0 && kind !== 'temp') return;
    const res = Grimorio.applyHpChange(char, { kind, amount: val, half });
    GrimorioApp.closeSheet();
    await persistNow(false);
    render();
    const card = document.getElementById('android-hp-card');
    if (kind === 'damage' && res.totalDamage) {
      Grimorio.spawnFloatDelta(card, -res.totalDamage);
      Grimorio.showToast('Danno Subito', `${res.totalDamage} danni${res.tempAbsorbed ? ` (${res.tempAbsorbed} da Temp)` : ''}`, 'heart_broken', false);
    } else if (kind === 'heal' && res.effectiveDelta > 0) {
      Grimorio.spawnFloatDelta(card, res.effectiveDelta);
      Grimorio.showToast('Guarigione', `+${res.effectiveDelta} PF`, 'favorite', false);
    } else if (kind === 'temp') {
      Grimorio.showToast('PF Temporanei', `Impostati a ${val}`, 'shield', false);
    }
    if (res.concentrationDC) {
      Grimorio.openConcentrationPrompt(char, res.concentrationDC, (u) => { char = u; render(); });
    }
  }

  function renderDeathSavesBanner() {
    const ds = char.deathSaves || { successes: 0, failures: 0 };
    const status = ds.failures >= 3 ? 'Caduto' : ds.successes >= 3 ? 'Stabilizzato' : 'A Terra (0 PF)';
    return `
      <section class="card death-saves-banner stack-sm">
        <div class="row-between">
          <div class="row-xs"><span class="material-symbols-outlined icon-fill c-error">skull</span><strong class="t-title-md c-error">${status}</strong></div>
          <button type="button" onclick="GrimorioViewScheda.resetDeathSaves()" class="t-label-sm c-muted">Reset</button>
        </div>
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <div class="row-xs"><span class="t-label-sm c-success">SUCC.</span>${[1,2,3].map(n => `<button type="button" onclick="GrimorioViewScheda.toggleDeathPip('successes', ${n})" class="death-pip succ${ds.successes >= n ? ' on' : ''}" aria-label="Successo ${n}"></button>`).join('')}</div>
          <div class="row-xs"><span class="t-label-sm c-error">FALL.</span>${[1,2,3].map(n => `<button type="button" onclick="GrimorioViewScheda.toggleDeathPip('failures', ${n})" class="death-pip fail${ds.failures >= n ? ' on' : ''}" aria-label="Fallimento ${n}"></button>`).join('')}</div>
        </div>
        <button type="button" onclick="GrimorioViewScheda.rollDeathSave()" class="btn btn-danger btn-full">
          <span class="material-symbols-outlined">casino</span>
          <span>Tira TS contro la Morte (d20)</span>
        </button>
      </section>
    `;
  }

  async function toggleDeathPip(kind, n) {
    char.deathSaves = char.deathSaves || { successes: 0, failures: 0 };
    char.deathSaves[kind] = char.deathSaves[kind] === n ? n - 1 : n;
    Grimorio.haptic('tap');
    await persistNow(false);
    render();
  }
  async function resetDeathSaves() { char.deathSaves = { successes: 0, failures: 0 }; await persistNow(false); render(); }
  async function rollDeathSave() {
    char.deathSaves = char.deathSaves || { successes: 0, failures: 0 };
    const res = Grimorio.rollD20('TS contro la Morte', 0, 'normal');
    if (res.d20 === 20) {
      char.vitals.hp = 1;
      char.deathSaves = { successes: 0, failures: 0 };
      Grimorio.showToast('20 Naturale!', `${char.name} torna cosciente con 1 PF!`, 'auto_awesome', false);
    } else if (res.d20 === 1) {
      char.deathSaves.failures = Math.min(3, char.deathSaves.failures + 2);
    } else if (res.d20 >= 10) {
      char.deathSaves.successes = Math.min(3, char.deathSaves.successes + 1);
    } else {
      char.deathSaves.failures = Math.min(3, char.deathSaves.failures + 1);
    }
    await persistNow(false);
    render();
  }

  function openXpSheet() {
    GrimorioApp.openSheet(`
      <div class="row-between"><h2 class="t-headline-md c-surface">Aggiungi PE</h2><button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()"><span class="material-symbols-outlined">close</span></button></div>
      <div class="stack-xs"><label class="t-label-sm c-muted">PE DA AGGIUNGERE</label><input id="a-xp-inp" type="number" min="1" placeholder="Es. 350" class="input-field t-mono-lg" style="text-align:center;"></div>
      <div class="chips-scroll">${[100,250,500,1000].map(v => `<button type="button" class="chip-filter" onclick="document.getElementById('a-xp-inp').value=${v}">+${v}</button>`).join('')}</div>
      <button type="button" class="btn btn-primary btn-full" onclick="GrimorioViewScheda.confirmAddXp()">Aggiungi PE</button>
    `);
  }
  async function confirmAddXp() {
    const add = Math.max(0, parseInt(document.getElementById('a-xp-inp')?.value, 10) || 0);
    if (!add) return;
    char.xp = (parseInt(char.xp, 10) || 0) + add;
    GrimorioApp.closeSheet();
    await persistNow(false);
    render();
    Grimorio.sfx.coin();
    Grimorio.showToast('PE Aggiunti', `+${add} PE (${char.xp.toLocaleString('it-IT')} totali)`, 'auto_awesome', false);
  }
  async function levelUpNow() {
    if (char.level >= 20) return;
    char.level += 1;
    char.xpNext = GrimorioDB.XP_THRESHOLDS[Math.min(char.level, 19)] || 355000;
    const diePart = String(char.hitDice || '1d8').replace(/^\d+/, '') || 'd8';
    char.hitDice = `${char.level}${diePart}`;
    char.hitDiceRemaining = Math.min(char.level, (char.hitDiceRemaining != null ? char.hitDiceRemaining : char.level - 1) + 1);
    await persistNow(true);
    render();
    Grimorio.haptic('crit');
    Grimorio.sfx.crit();
    Grimorio.showToast('Level Up!', `${char.name} è ora di Livello ${char.level}!`, 'auto_awesome', false);
  }
  async function toggleInspiration() { char.vitals.inspiration = !char.vitals.inspiration; Grimorio.haptic('tap'); await persistNow(false); render(); }
  function updateAbility(key, val) {
    const n = Math.max(1, Math.min(30, parseInt(val, 10) || 10));
    char.abilities[key] = n;
    schedulePersist(false);
    const el = document.getElementById(`ab-${key}`);
    if (el && el.previousElementSibling) {
      const m = Grimorio.rules.abilityMod(n);
      el.previousElementSibling.textContent = Grimorio.rules.formatSigned(m);
      el.previousElementSibling.className = `t-mono-lg ${m >= 0 ? 'c-primary' : 'c-error'}`;
    }
  }
  function updateSaveExtra(val) { char.saveExtraBonus = parseInt(val, 10) || 0; schedulePersist(false); }
  async function toggleSaveProf(key) { char.saveProfs[key] = !char.saveProfs[key]; Grimorio.haptic('tap'); await persistNow(false); render(); }
  async function cycleSkillProf(key) { char.skills[key] = ((parseInt(char.skills[key], 10) || 0) + 1) % 3; Grimorio.haptic('tap'); await persistNow(false); render(); }

  function openConditionModal() {
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Aggiungi Stato</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="stack-xs">
        <label for="cond-inp" class="t-label-sm c-muted">NOME DELLO STATO</label>
        <input id="cond-inp" type="text" placeholder="Es. Concentrazione, Prono..." class="input-field" onkeydown="if(event.key==='Enter'){event.preventDefault();GrimorioViewScheda.addCondition();}">
      </div>
      <div class="row-wrap">
        ${['Concentrazione', 'Prono', 'Avvelenato', 'Spaventato', 'Afferrato', 'Invisibile', 'Accecato', 'Paralizzato', 'Stordito', 'Trattenuto', 'Affascinato', 'Incapacitato'].map(n => `<button type="button" class="chip-filter" onclick="GrimorioViewScheda.quickCondition('${n}')">${n}</button>`).join('')}
      </div>
      <div class="row-between" style="justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
        <button type="button" class="btn btn-primary" onclick="GrimorioViewScheda.addCondition()">Aggiungi</button>
      </div>
    `);
  }
  function quickCondition(name) { const inp = document.getElementById('cond-inp'); if (inp) inp.value = name; addCondition(); }
  async function addCondition() {
    const val = (document.getElementById('cond-inp')?.value || '').trim();
    if (!val) return;
    char.conditions.push(val);
    await persistNow(false);
    GrimorioApp.closeModal();
    render();
  }
  async function removeCondition(idx) { char.conditions.splice(idx, 1); await persistNow(false); render(); }

  function onActionSearch(val) {
    actionSearchQuery = val;
    const box = document.getElementById('actions-cards-box');
    if (box) box.innerHTML = buildActionsHtml();
  }
  function setActionFilter(t) {
    currentActionFilter = t;
    document.querySelectorAll('[data-action-filter]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.actionFilter === t));
    });
    const box = document.getElementById('actions-cards-box');
    if (box) {
      box.innerHTML = buildActionsHtml();
      GrimorioApp.animateSwap(box);
    } else {
      render();
    }
  }

  function openActionModal(actionId = null) {
    const a = actionId ? char.actions.find(x => x.id === actionId) : null;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">${a ? 'Modifica Azione' : 'Nuova Azione'}</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-action-form" class="stack-md">
        <input type="hidden" id="act-id" value="${a ? a.id : ''}">
        <div class="chips-scroll">
          <button type="button" class="chip-filter" onclick="GrimorioViewScheda.applyActionPreset('arma')">Preset: Arma</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewScheda.applyActionPreset('ts')">Preset: Incantesimo TS</button>
          <button type="button" class="chip-filter" onclick="GrimorioViewScheda.applyActionPreset('bonus')">Preset: Bonus</button>
        </div>
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="act-name" type="text" required value="${Grimorio.escapeHtml(a?.name || '')}" placeholder="Spada Lunga..." class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">TIPO</label><select id="act-type" class="input-field"><option value="azione" ${a?.type === 'azione' ? 'selected' : ''}>Azione</option><option value="bonus" ${a?.type === 'bonus' ? 'selected' : ''}>Azione Bonus</option><option value="reazione" ${a?.type === 'reazione' ? 'selected' : ''}>Reazione</option></select></div>
        </div>
        <div class="form-grid-3">
          <div class="stack-xs"><label class="t-label-sm c-muted">COLPIRE</label><input id="act-atk" type="text" value="${Grimorio.escapeHtml(a?.attackBonus || '')}" placeholder="+5 o CD 14" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">DANNI</label><input id="act-dmg" type="text" value="${Grimorio.escapeHtml(a?.damageFormula || '')}" placeholder="1d8 + 3" class="input-field t-mono-md"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">PORTATA</label><input id="act-range" type="text" value="${Grimorio.escapeHtml(a?.range || '')}" placeholder="1,5 m" class="input-field"></div>
        </div>
        <div class="stack-xs"><label class="t-label-sm c-muted">NOTE</label><textarea id="act-desc" class="textarea-field">${Grimorio.escapeHtml(a?.description || '')}</textarea></div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Azione</button>
        </div>
      </form>
    `);
    document.getElementById('m-action-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('act-id').value || GrimorioDB.uid('act');
      const entry = {
        id,
        name: document.getElementById('act-name').value.trim(),
        type: document.getElementById('act-type').value,
        attackBonus: document.getElementById('act-atk').value.trim(),
        damageFormula: document.getElementById('act-dmg').value.trim(),
        range: document.getElementById('act-range').value.trim(),
        description: document.getElementById('act-desc').value.trim()
      };
      const idx = char.actions.findIndex(x => x.id === id);
      if (idx >= 0) char.actions[idx] = entry; else char.actions.push(entry);
      await persistNow(false);
      GrimorioApp.closeModal();
      render();
    });
  }

  async function deleteAction(id) { char.actions = char.actions.filter(a => a.id !== id); await persistNow(false); render(); }

  function executeAction(id) {
    const a = char.actions.find(x => x.id === id);
    if (!a) return;
    const atkMatch = String(a.attackBonus || '').match(/([+-]?\d+)/);
    const isDC = /cd/i.test(a.attackBonus || '');
    const hasDmg = /\d+\s*d\s*\d+/i.test(a.damageFormula || '');
    if (atkMatch && !isDC) {
      const mod = parseInt(atkMatch[1], 10);
      const d20 = Math.floor(Math.random() * 20) + 1;
      const tot = d20 + mod;
      let msg = `Colpire: ${d20} ${mod >= 0 ? '+' : '-'} ${Math.abs(mod)} = ${tot}`;
      if (d20 === 20) msg += ' (Critico!)';
      if (hasDmg) {
        const dmgM = a.damageFormula.match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
        const cnt = parseInt(dmgM[1], 10) * (d20 === 20 ? 2 : 1);
        const sides = parseInt(dmgM[2], 10);
        const dMod = dmgM[3] ? parseInt(dmgM[3].replace(/\s+/g, ''), 10) : 0;
        let sum = dMod;
        for (let i = 0; i < cnt; i++) sum += Math.floor(Math.random() * sides) + 1;
        msg += ` • Danni: ${sum}`;
      }
      Grimorio.haptic(d20 === 20 ? 'heavy' : 'tap');
      Grimorio.showToast(a.name, msg, 'swords', true);
    } else if (hasDmg) {
      Grimorio.rollDiceExpression(a.name, a.damageFormula);
    } else {
      Grimorio.showToast(a.name, a.attackBonus || a.description || 'Azione eseguita', 'auto_awesome', false);
    }
  }

  function applyActionPreset(kind) {
    if (kind === 'arma') {
      document.getElementById('act-name').value = 'Spada Lunga';
      document.getElementById('act-type').value = 'azione';
      document.getElementById('act-atk').value = Grimorio.rules.formatSigned(Grimorio.rules.abilityMod(char.abilities.for) + Grimorio.rules.proficiencyBonus(char.level));
      document.getElementById('act-dmg').value = `1d8 ${Grimorio.rules.formatSigned(Grimorio.rules.abilityMod(char.abilities.for))} taglienti`;
      document.getElementById('act-range').value = '1,5 m';
    } else if (kind === 'ts') {
      document.getElementById('act-name').value = 'Incantesimo ad Area';
      document.getElementById('act-type').value = 'azione';
      document.getElementById('act-atk').value = `CD ${Grimorio.rules.spellDC(char)}`;
      document.getElementById('act-dmg').value = '3d6 fuoco';
      document.getElementById('act-range').value = '18 m';
    } else {
      document.getElementById('act-name').value = 'Recuperare Energie';
      document.getElementById('act-type').value = 'bonus';
      document.getElementById('act-atk').value = '';
      document.getElementById('act-dmg').value = `1d10 + ${char.level} PF`;
      document.getElementById('act-range').value = 'Incantatore';
    }
  }

  async function toggleSheetSlot(lvl, idx) { char.spellcasting.slots[lvl][idx] = !char.spellcasting.slots[lvl][idx]; Grimorio.haptic('tap'); Grimorio.sfx.slot(); await persistNow(false); render(); }

  function openFeatureModal(featId = null) {
    const f = featId ? char.features.find(x => x.id === featId) : null;
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">${f ? 'Modifica Privilegio' : 'Nuovo Privilegio'}</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-feat-form" class="stack-md">
        <input type="hidden" id="feat-id" value="${f ? f.id : ''}">
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="feat-name" type="text" required value="${Grimorio.escapeHtml(f?.name || '')}" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">ORIGINE</label><input id="feat-source" type="text" value="${Grimorio.escapeHtml(f?.source || '')}" placeholder="Classe, Razza..." class="input-field"></div>
        </div>
        <div class="stack-xs"><label class="t-label-sm c-muted">DESCRIZIONE *</label><textarea id="feat-desc" required class="textarea-field">${Grimorio.escapeHtml(f?.description || '')}</textarea></div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Salva Privilegio</button>
        </div>
      </form>
    `);
    document.getElementById('m-feat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('feat-id').value || GrimorioDB.uid('feat');
      const entry = {
        id,
        name: document.getElementById('feat-name').value.trim(),
        source: document.getElementById('feat-source').value.trim(),
        description: document.getElementById('feat-desc').value.trim()
      };
      const idx = char.features.findIndex(x => x.id === id);
      if (idx >= 0) char.features[idx] = entry; else char.features.push(entry);
      await persistNow(false);
      GrimorioApp.closeModal();
      render();
    });
  }
  async function deleteFeature(id) { char.features = char.features.filter(f => f.id !== id); await persistNow(false); render(); }
  async function handleRest(kind) { await Grimorio.triggerRest(kind, char, (u) => { char = u; render(); }); }

  function updatePrivateNotes(val) { char.privateNotes = val; schedulePersist(false); }

  window.GrimorioViewScheda = {
    mount, toggleEditMode, setMobileSection, switchTab, updateIdentity, updateLevel,
    handlePortraitUpload, removePortrait, updateVital, updateVitalText, adjustHp,
    openHpKeypadSheet, _kpTap, _kpApply, toggleDeathPip, resetDeathSaves, rollDeathSave,
    openXpSheet, confirmAddXp, levelUpNow, applyActionPreset, toggleInspiration,
    updateAbility, updateSaveExtra, toggleSaveProf, cycleSkillProf, openConditionModal,
    quickCondition, addCondition, removeCondition, onActionSearch, setActionFilter,
    openActionModal, deleteAction, executeAction, toggleSheetSlot, openFeatureModal, deleteFeature, handleRest,
    updatePrivateNotes
  };
})();
