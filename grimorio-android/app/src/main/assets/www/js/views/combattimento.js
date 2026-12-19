/* ==========================================================================
   View: Tracker di Combattimento (Touch-Optimized Turn & HP Manager)
   ========================================================================== */

(function () {
  let rootEl = null;
  let allCharacters = [];
  let allMonsters = [];
  let party = null;
  let combat = null;
  let activeCharId = null;
  let turnSeconds = 0;
  let turnTimerId = null;
  let dmHiddenRoll = false;
  let bmapState = null;
  let bmapTool = 'move';
  let bmapZoom = 1;

  function formatTimer(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }
  function toggleTurnTimer() {
    if (turnTimerId) { clearInterval(turnTimerId); turnTimerId = null; }
    else {
      turnTimerId = setInterval(() => {
        turnSeconds++;
        const el = document.getElementById('a-turn-timer');
        if (el) el.textContent = formatTimer(turnSeconds);
      }, 1000);
    }
    render();
  }
  function resetTurnTimer() {
    turnSeconds = 0;
    const el = document.getElementById('a-turn-timer');
    if (el) el.textContent = '00:00';
  }

  function getCharById(id) { return allCharacters.find(c => c.id === id) || null; }

  function getCombatantHp(c) {
    if (c.characterId) {
      const ch = getCharById(c.characterId);
      if (ch) return { cur: ch.vitals.hp, max: ch.vitals.maxHp, ac: ch.vitals.ac };
    }
    return { cur: c.hp, max: c.maxHp, ac: c.ac };
  }

  async function saveCombat() {
    combat = await GrimorioDB.saveCombatState(combat);
    if (window.GrimorioLive && window.GrimorioRealtime && GrimorioRealtime.isConnected()) {
      GrimorioLive.publishCombat(combat, allCharacters);
    }
    if (bmapState && window.GrimorioBattlemap) {
      bmapState = GrimorioBattlemap.syncTokensFromCombat(bmapState, combat, allCharacters);
      await GrimorioBattlemap.saveState(bmapState);
      if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
    }
  }

  async function mount(container) {
    rootEl = container;
    if (window.GrimorioDM && GrimorioDM.ensureDefaultMonsters) {
      await GrimorioDM.ensureDefaultMonsters();
    }
    [allCharacters, allMonsters, party, combat, activeCharId] = await Promise.all([
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getDmRecordsByType('monster'),
      GrimorioDB.getPartyConfig(),
      GrimorioDB.getCombatState(),
      GrimorioDB.getActiveCharacterId()
    ]);
    allMonsters = (allMonsters || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'it'));
    if (window.GrimorioBattlemap) {
      bmapState = await GrimorioBattlemap.loadState();
      if (combat && combat.combatants && combat.combatants.length) {
        bmapState = GrimorioBattlemap.syncTokensFromCombat(bmapState, combat, allCharacters);
        await GrimorioBattlemap.saveState(bmapState);
      }
    }
    render();
  }

  function render() {
    if (!rootEl) return;
    document.title = 'Combattimento — Grimorio';
    const list = combat.combatants || [];
    if (combat.activeTurn >= list.length) combat.activeTurn = 0;

    const activeComb = list[combat.activeTurn] || null;
    const alliesAlive = list.filter(c => c.role === 'ally' && getCombatantHp(c).cur > 0).length;
    const enemiesAlive = list.filter(c => c.role === 'enemy' && getCombatantHp(c).cur > 0).length;
    const focusChar = (activeComb && activeComb.characterId && getCharById(activeComb.characterId)) || getCharById(activeCharId) || allCharacters[0] || null;
    const activeMonster = (activeComb && !activeComb.characterId)
      ? (allMonsters.find(m => m.id === activeComb.statblockId)
         || allMonsters.find(m => activeComb.name && m.name && activeComb.name.toLowerCase().startsWith(m.name.toLowerCase())))
      : null;

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity" style="flex:1;min-width:0;">
          <div class="header-icon-box"><span class="material-symbols-outlined icon-fill">swords</span></div>
          <div class="header-meta" style="flex:1;min-width:0;">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Combattimento</h1>
              <span class="pill ${list.length ? 'pill-warning' : 'pill-neutral'} t-label-sm">Round ${combat.round || 1}</span>
            </div>
            <input type="text" value="${Grimorio.escapeHtml(combat.encounterName || 'Nuovo Scontro')}" onchange="GrimorioViewCombattimento.updateEncounterName(this.value)" placeholder="Nome scontro..." class="inline-text-input t-body-sm" style="margin-top:4px;max-width:280px;width:100%;">
          </div>
        </div>
        <div class="header-actions">
          <button type="button" onclick="GrimorioViewCombattimento.prevTurn()" class="btn btn-secondary" ${list.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined">arrow_back</span>
            <span>Prec.</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.nextTurn()" class="btn btn-primary" ${list.length ? '' : 'disabled'}>
            <span>Prossimo Turno</span>
            <span class="material-symbols-outlined">arrow_forward</span>
          </button>
        </div>
      </header>

      <section class="card row-between" style="flex-wrap:wrap;gap:8px;">
        <div class="row-wrap">
          <button type="button" onclick="GrimorioViewCombattimento.openCombatantModal('monster')" class="btn btn-primary btn-sm">
            <span class="material-symbols-outlined" style="font-size:17px">skull</span>
            <span>Mostro</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.openCombatantModal('enemy')" class="btn btn-secondary btn-sm">
            <span class="material-symbols-outlined" style="font-size:17px">add</span>
            <span>Custom</span>
          </button>
          ${allCharacters.length ? `
            <button type="button" onclick="GrimorioViewCombattimento.importParty()" class="btn btn-secondary btn-sm">
              <span class="material-symbols-outlined" style="font-size:17px">group_add</span>
              <span>Importa Party</span>
            </button>
          ` : ''}
          <button type="button" onclick="GrimorioViewCombattimento.sortByInitiative()" class="btn btn-secondary btn-sm" ${list.length > 1 ? '' : 'disabled'}>
            <span class="material-symbols-outlined" style="font-size:17px">sort</span>
            <span>Ordina</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.rollMonstersInitiative()" class="btn btn-secondary btn-sm" ${list.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined" style="font-size:17px">casino</span>
            <span>Iniz. Mostri</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.openAoeSheet()" class="btn btn-secondary btn-sm" ${list.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined" style="font-size:17px">local_fire_department</span>
            <span>AoE</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.toggleHiddenDmRoll()" class="btn ${dmHiddenRoll ? 'btn-primary' : 'btn-secondary'} btn-sm">
            <span>${dmHiddenRoll ? '🔒 Nascosti ON' : '🔓 Pubblici'}</span>
          </button>
          <button type="button" onclick="GrimorioViewCombattimento.publishPublic()" class="btn btn-primary btn-sm" ${list.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined" style="font-size:17px">share</span>
            <span>Pubblica</span>
          </button>
        </div>
        ${list.length ? `<button type="button" onclick="GrimorioViewCombattimento.clearEncounter()" class="btn btn-ghost btn-sm c-error"><span class="material-symbols-outlined" style="font-size:17px">restart_alt</span><span>Reset</span></button>` : ''}
      </section>

      <section class="grid-vitals-5">
        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">TURNO ATTUALE</span>
            <button type="button" onclick="GrimorioViewCombattimento.toggleTurnTimer()" class="turn-timer-pill t-mono-sm">
              <span class="material-symbols-outlined" style="font-size:15px">${turnTimerId ? 'pause' : 'timer'}</span>
              <span id="a-turn-timer">${formatTimer(turnSeconds)}</span>
            </button>
          </div>
          <span class="t-title-lg c-primary">${activeComb ? Grimorio.escapeHtml(activeComb.name) : '—'}</span>
          <span class="t-body-sm c-muted">Round ${combat.round || 1}</span>
        </article>
        <article class="card card-between">
          <span class="t-label-sm c-muted">PARTECIPANTI</span>
          <span class="t-mono-lg c-surface">${list.length}</span>
          <span class="t-body-sm c-muted">${alliesAlive} Alleati • ${enemiesAlive} Nemici</span>
        </article>
        <article class="card card-between span-sm-2" style="grid-column:span 2;">
          <div class="row-between">
            <span class="t-label-sm c-muted">ECONOMIA TURNO</span>
            <span class="t-mono-sm c-muted">${focusChar ? `Vel. ${Grimorio.escapeHtml(focusChar.vitals.speed || '9 m')}` : ''}</span>
          </div>
          <div class="row-wrap">
            ${[
              { k: 'azione', l: 'Azione' },
              { k: 'bonus', l: 'Bonus' },
              { k: 'reazione', l: 'Reazione' },
              { k: 'movimento', l: 'Movimento' }
            ].map(e => `<button type="button" onclick="GrimorioViewCombattimento.toggleEconomy('${e.k}')" aria-pressed="${!!combat.economy?.[e.k]}" class="chip-filter">${e.l}</button>`).join('')}
          </div>
        </article>
      </section>

      <div class="grid-master-detail">
        <section class="stack-sm">
          ${list.length ? list.map((c, idx) => {
            const st = getCombatantHp(c);
            const isAct = idx === combat.activeTurn;
            const down = st.cur === 0;
            const dbChar = c.characterId ? getCharById(c.characterId) : null;
            const avatar = dbChar
              ? `<img src="${Grimorio.characterPortraitSrc(dbChar)}" alt="" class="portrait portrait-sm">`
              : `<div class="enemy-avatar" style="${c.role === 'ally' ? 'background:var(--color-success-container);color:var(--color-on-success-container);' : ''}"><span class="material-symbols-outlined">${c.role === 'ally' ? 'shield_person' : 'skull'}</span></div>`;
            const roleBadge = isAct ? '<span class="pill pill-sm pill-primary t-label-sm">Turno</span>'
              : c.role === 'ally' ? '<span class="pill pill-sm pill-success t-label-sm">Alleato</span>'
              : '<span class="pill pill-sm pill-error t-label-sm">Nemico</span>';
            const conds = dbChar ? dbChar.conditions : (c.conditions || []);

            return `
              <article id="a-cb-card-${c.id}" class="card stack-sm${isAct ? ' card-active-turn' : ''}" style="${down ? 'opacity:0.58;' : ''}">
                <div class="row-between">
                  <div class="row-sm" style="min-width:0;flex:1;">
                    <button type="button" onclick="GrimorioViewCombattimento.editInit('${c.id}')" class="init-box t-mono-md" title="Modifica iniziativa">${c.init}</button>
                    ${avatar}
                    <div style="min-width:0;">
                      <div class="row-wrap">
                        <strong class="t-title-md c-surface">${Grimorio.escapeHtml(c.name)}</strong>
                        ${roleBadge}
                        ${down ? '<span class="pill pill-sm pill-error t-label-sm">KO</span>' : ''}
                      </div>
                      <div class="t-body-sm c-muted">CA <strong class="t-mono-sm c-surface">${st.ac}</strong>${c.note ? ` • ${Grimorio.escapeHtml(c.note)}` : ''}</div>
                      <div class="row-wrap" style="margin-top:4px;">
                        ${conds.map((tag, ci) => `<span class="pill pill-sm pill-warning t-label-sm${/conc\.?|concentrazione/i.test(tag) ? ' pill-conc-pulse' : ''}"><button type="button" onclick="Grimorio.openConditionInfo('${Grimorio.escapeHtml(tag).replace(/'/g, "\\'")}')">${Grimorio.escapeHtml(tag)}</button><button type="button" onclick="GrimorioViewCombattimento.removeCond('${c.id}', ${ci})" aria-label="Rimuovi" style="display:inline-flex;"><span class="material-symbols-outlined" style="font-size:13px">close</span></button></span>`).join('')}
                        <button type="button" onclick="GrimorioViewCombattimento.openCondSheet('${c.id}')" class="t-label-sm c-primary">+ Stato</button>
                      </div>
                    </div>
                  </div>
                  <button type="button" onclick="GrimorioViewCombattimento.removeCombatant('${c.id}')" class="icon-btn-sm icon-btn-danger" aria-label="Rimuovi"><span class="material-symbols-outlined">close</span></button>
                </div>
                <div class="row-between sub-panel" style="padding:8px 10px;">
                  <span class="t-label-sm c-muted">PF</span>
                  <div class="row-xs">
                    <button type="button" onclick="GrimorioViewCombattimento.adjustHp('${c.id}', -5)" class="btn-icon-sq btn-icon-sq-sm btn-danger-soft t-mono-sm">-5</button>
                    <button type="button" onclick="GrimorioViewCombattimento.adjustHp('${c.id}', -1)" class="btn-icon-sq btn-icon-sq-sm btn-danger-soft"><span class="material-symbols-outlined" style="font-size:16px">remove</span></button>
                    <span class="t-mono-md ${Grimorio.hpColorClass(st.cur, st.max)}" style="min-width:56px;text-align:center;">${st.cur}/${st.max}</span>
                    <button type="button" onclick="GrimorioViewCombattimento.adjustHp('${c.id}', 1)" class="btn-icon-sq btn-icon-sq-sm btn-success-soft"><span class="material-symbols-outlined" style="font-size:16px">add</span></button>
                    <button type="button" onclick="GrimorioViewCombattimento.adjustHp('${c.id}', 5)" class="btn-icon-sq btn-icon-sq-sm btn-success-soft t-mono-sm">+5</button>
                  </div>
                </div>
                <div class="row-sm" style="margin-top:6px;flex-wrap:wrap;gap:6px;">
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewCombattimento.toggleHidden('${c.id}')">${c.hidden ? '🙈 Nascosto' : '👁️ Visibile'}</button>
                  <select class="input-field" style="width:auto;padding:3px 6px;font-size:12px;" onchange="GrimorioViewCombattimento.setHpVis('${c.id}', this.value)">
                    <option value="exact" ${c.hpVisibility === 'exact' ? 'selected' : ''}>PF Esatti</option>
                    <option value="descriptor" ${(!c.hpVisibility || c.hpVisibility === 'descriptor') ? 'selected' : ''}>PF Descrittivi</option>
                    <option value="hidden" ${c.hpVisibility === 'hidden' ? 'selected' : ''}>PF Nascosti</option>
                  </select>
                  <button type="button" class="btn ${c.reactionUsed ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="GrimorioViewCombattimento.toggleReaction('${c.id}')">${c.reactionUsed ? '✓ Reaz.' : 'Reaz.'}</button>
                  ${(c.legendaryMax || 0) > 0 ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewCombattimento.cycleLegendary('${c.id}')">⭐ ${c.legendaryUsed || 0}/${c.legendaryMax}</button>` : ''}
                  <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewCombattimento.promptTimedCondition('${c.id}')">+ Cond. (r)</button>
                  ${Object.entries(c.conditionDurations || {}).map(([k, v]) => `<span class="badge">${Grimorio.escapeHtml(k)} (${v}r)</span>`).join('')}
                </div>
              </article>
            `;
          }).join('') : `
            <div class="card empty-state stack-md" style="align-items:center;">
              <p class="t-body-lg c-surface">Nessun combattente nello scontro</p>
              <div class="row-wrap" style="justify-content:center;">
                ${allCharacters.length ? '<button type="button" onclick="GrimorioViewCombattimento.importParty()" class="btn btn-primary btn-sm">Importa Party</button>' : ''}
                <button type="button" onclick="GrimorioViewCombattimento.openCombatantModal()" class="btn btn-secondary btn-sm">+ Combattente</button>
              </div>
            </div>
          `}
        </section>

        <aside class="stack-md">
          ${activeMonster ? `
            <section class="card card-elevated monster-statblock-card">
              <header class="row-between">
                <div>
                  <div class="t-label-sm c-error">STATBLOCK MOSTRO DI TURNO</div>
                  <h2 class="t-headline-md c-surface">${Grimorio.escapeHtml(activeComb.name)}</h2>
                  <div class="t-body-sm c-muted">${Grimorio.escapeHtml([activeMonster.size, activeMonster.creatureType, `GS ${activeMonster.cr || '—'}`].filter(Boolean).join(' • '))}</div>
                </div>
                <span class="pill pill-sm pill-error t-mono-sm">CA ${activeMonster.ac}</span>
              </header>
              ${(activeMonster.actions || []).length ? `
                <div class="stack-xs">
                  <div class="t-label-sm c-primary">ATTACCHI 1-TAP ${dmHiddenRoll ? '(🔒)' : ''}</div>
                  ${activeMonster.actions.map((a, ai) => `
                    <button type="button" onclick="GrimorioViewCombattimento.runMonsterAction('${Grimorio.escapeHtml(activeComb.id)}', '${Grimorio.escapeHtml(activeMonster.id)}', ${ai})" class="quick-action-btn">
                      <div style="text-align:left;min-width:0;">
                        <div class="t-title-md c-surface">${Grimorio.escapeHtml(a.name)}</div>
                        <div class="t-body-sm c-muted">${Grimorio.escapeHtml(a.damageDice ? `${a.damageDice} ${a.damageType || ''}`.trim() : (a.desc || ''))}</div>
                      </div>
                      <span class="t-mono-md c-error">${a.attackBonus != null ? `+${a.attackBonus}` : 'Usa'}</span>
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </section>
          ` : ''}

          <section class="card card-elevated stack-sm">
            <header class="row-between">
              <h2 class="t-headline-md c-surface">${focusChar ? `Azioni: ${Grimorio.escapeHtml(focusChar.name)}` : 'Azioni Rapide'}</h2>
              ${focusChar ? `<span class="t-mono-sm c-primary">Liv. ${focusChar.level}</span>` : ''}
            </header>
            <div class="stack-sm">
              ${focusChar && focusChar.actions.length ? focusChar.actions.map(a => `
                <button type="button" onclick="GrimorioViewCombattimento.runQuickAction('${focusChar.id}', '${a.id}')" class="quick-action-btn">
                  <div>
                    <div class="t-title-md c-surface">${Grimorio.escapeHtml(a.name)}</div>
                    <div class="t-body-sm c-muted">${Grimorio.escapeHtml([a.damageFormula, a.range].filter(Boolean).join(' • ') || 'Tocca per tirare')}</div>
                  </div>
                  <span class="t-mono-md c-primary">${Grimorio.escapeHtml(a.attackBonus || 'Tira')}</span>
                </button>
              `).join('') : '<p class="t-body-sm c-muted">Aggiungi armi o azioni nella Scheda per usarle rapidamente qui.</p>'}
            </div>
          </section>

          <section class="card stack-sm">
            <header class="row-between">
              <h2 class="t-headline-md c-surface">Registro Scontro</h2>
              <span class="t-label-sm c-muted">ROUND ${combat.round || 1}</span>
            </header>
            ${(combat.log || []).length ? `<ul class="divide-list">${combat.log.slice(0, 12).map(line => `<li class="t-body-sm c-muted" style="padding:7px 0;">${line}</li>`).join('')}</ul>` : '<p class="t-body-sm c-muted">I tiri e le azioni dello scontro appariranno qui.</p>'}
          </section>
        </aside>
      </div>

      ${bmapState && window.GrimorioBattlemap ? `
        <section class="card stack-sm" style="margin-top:16px;padding:14px;">
          <div class="row-between" style="flex-wrap:wrap;gap:6px;">
            <div>
              <div class="t-label-sm c-muted">MAPPA TATTICA CONDIVISA</div>
              <div class="t-title-md">${Grimorio.escapeHtml(bmapState.name || 'Campo di Battaglia')}</div>
            </div>
            <div class="row-xs" style="flex-wrap:wrap;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.openDmScreenModal()">Schermo DM</button>
              <select class="input-field" style="width:auto;min-height:36px;" onchange="GrimorioViewCombattimento.applyMapPreset(this.value);this.value='';">
                <option value="">Preset...</option>
                ${Object.entries(GrimorioBattlemap.MAP_PRESETS || {}).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}
              </select>
              <button type="button" class="btn ${bmapState.fogEnabled ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="GrimorioViewCombattimento.toggleMapFog()">${bmapState.fogEnabled ? 'Nebbia ON' : 'Nebbia'}</button>
              <button type="button" class="btn ${bmapState.playerMoveLocked ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="GrimorioViewCombattimento.toggleMapLock()">${bmapState.playerMoveLocked ? '🔒 PG' : '🔓 PG'}</button>
            </div>
          </div>
          <div class="row-xs" style="flex-wrap:wrap;gap:6px;">
            ${[['move','Sposta'],['size','Taglia'],['door','Porta'],['difficult','Terr.Diff.'],['wall','Muro'],['fog-reveal','Rivela'],['fog-hide','Copri'],['aoe','AoE'],['ruler','Righello'],['ping','Ping']].map(([id,lbl]) => `
              <button type="button" class="btn ${bmapTool===id?'btn-primary':'btn-secondary'} btn-sm" onclick="GrimorioViewCombattimento.setMapTool('${id}')">${lbl}</button>
            `).join('')}
            <div class="bmap-zoom-group">
              <button type="button" class="btn btn-secondary btn-xs" onclick="GrimorioViewCombattimento.setMapZoom(${Math.max(0.75, bmapZoom - 0.25)})">−</button>
              <button type="button" class="btn btn-secondary btn-xs t-mono-sm" onclick="GrimorioViewCombattimento.setMapZoom(1)">${Math.round(bmapZoom * 100)}%</button>
              <button type="button" class="btn btn-secondary btn-xs" onclick="GrimorioViewCombattimento.setMapZoom(${Math.min(1.5, bmapZoom + 0.25)})">+</button>
            </div>
            ${bmapState.aoe && bmapState.aoe.length ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewCombattimento.clearMapAoe()">Pulisci AoE</button>` : ''}
          </div>
          <div id="android-master-bmap"></div>
        </section>
      ` : ''}
    `;
    if (bmapState && window.GrimorioBattlemap) {
      const host = document.getElementById('android-master-bmap');
      const activeId = (combat && combat.combatants && combat.combatants[combat.activeTurn]) ? combat.combatants[combat.activeTurn].id : null;
      if (host) {
        GrimorioBattlemap.render(host, bmapState, {
          mode: 'master',
          tool: bmapTool,
          zoom: bmapZoom,
          activeCombatantId: activeId,
          onChange: async (next) => {
            bmapState = await GrimorioBattlemap.saveState(next);
            if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
            render();
          },
          onPing: (x, y) => window.GrimorioLive && GrimorioLive.sendMapPing(x, y)
        });
      }
    }
  }

  async function updateEncounterName(v) { combat.encounterName = v.trim() || 'Nuovo Scontro'; await saveCombat(); }

  function _filterMonsterOptions() {
    const sel = document.getElementById('cb-monster-select');
    if (!sel) return;
    const q = (document.getElementById('cb-monster-search')?.value || '').toLowerCase().trim();
    const list = (allMonsters || []).filter(m => !q || `${m.name} ${m.cr || ''} ${m.creatureType || ''}`.toLowerCase().includes(q));
    sel.innerHTML = list.length
      ? list.map(m => `<option value="${Grimorio.escapeHtml(m.id)}">${Grimorio.escapeHtml(m.name)} (GS ${Grimorio.escapeHtml(m.cr || '—')} • CA ${m.ac} • PF ${m.hp})</option>`).join('')
      : '<option value="">Nessun mostro trovato</option>';
  }

  async function openCombatantModal(defaultSource = 'monster') {
    if ((!allMonsters || !allMonsters.length) && window.GrimorioDM) {
      allMonsters = (await GrimorioDM.ensureDefaultMonsters()) || [];
      allMonsters.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'it'));
    }
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Aggiungi Combattente</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <form id="m-cb-form" class="stack-md">
        <div class="stack-xs">
          <label class="t-label-sm c-muted">ORIGINE</label>
          <select id="cb-source" onchange="GrimorioViewCombattimento._onSourceChange()" class="input-field">
            <option value="monster" ${defaultSource === 'monster' ? 'selected' : ''}>Mostro dal Bestiario</option>
            <option value="enemy" ${defaultSource === 'enemy' ? 'selected' : ''}>Nemico / PNG personalizzato</option>
            <option value="ally" ${defaultSource === 'ally' ? 'selected' : ''}>Alleato personalizzato</option>
            <option value="db" ${defaultSource === 'db' ? 'selected' : ''}>Personaggio dal Database</option>
          </select>
        </div>
        <div id="cb-monster-wrap" class="stack-sm" ${defaultSource === 'monster' ? '' : 'hidden'}>
          <input id="cb-monster-search" type="text" placeholder="Cerca mostro o GS..." class="input-field" oninput="GrimorioViewCombattimento._filterMonsterOptions()">
          <div style="display:grid;grid-template-columns:1fr 82px;gap:8px;align-items:end;">
            <div class="stack-xs">
              <label class="t-label-sm c-muted">MOSTRO *</label>
              <select id="cb-monster-select" class="input-field"></select>
            </div>
            <div class="stack-xs">
              <label class="t-label-sm c-muted">QTÀ</label>
              <input id="cb-monster-qty" type="number" min="1" max="12" value="1" class="input-field t-mono-md">
            </div>
          </div>
        </div>
        <div id="cb-db-wrap" class="stack-xs" ${defaultSource === 'db' ? '' : 'hidden'}>
          <label class="t-label-sm c-muted">SCHEDA DAL DB</label>
          <select id="cb-db-select" class="input-field">
            ${allCharacters.length ? allCharacters.map(c => `<option value="${c.id}">${Grimorio.escapeHtml(c.name)} (Liv. ${c.level} • CA ${c.vitals.ac})</option>`).join('') : '<option value="">Nessuna scheda</option>'}
          </select>
        </div>
        <div id="cb-custom-wrap" class="stack-sm" ${(defaultSource === 'enemy' || defaultSource === 'ally') ? '' : 'hidden'}>
          <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="cb-name" type="text" placeholder="Goblin Arciere #1..." class="input-field"></div>
          <div class="form-grid-3">
            <div class="stack-xs"><label class="t-label-sm c-muted">CA</label><input id="cb-ac" type="number" min="1" max="40" value="13" class="input-field t-mono-md"></div>
            <div class="stack-xs"><label class="t-label-sm c-muted">PF MAX</label><input id="cb-hp" type="number" min="1" max="999" value="20" class="input-field t-mono-md"></div>
            <div class="stack-xs"><label class="t-label-sm c-muted">NOTE</label><input id="cb-note" type="text" placeholder="Distanza" class="input-field"></div>
          </div>
        </div>
        <div class="row-between" style="align-items:flex-end;">
          <div class="stack-xs" style="flex:1;"><label class="t-label-sm c-muted">INIZIATIVA (vuoto = auto d20)</label><input id="cb-init" type="number" min="-5" max="40" placeholder="Auto d20" class="input-field t-mono-md"></div>
          <button type="button" onclick="GrimorioViewCombattimento._rollInit()" class="btn btn-secondary btn-sm"><span class="material-symbols-outlined">casino</span><span>Tira</span></button>
        </div>
        <div class="row-between" style="justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
          <button type="submit" class="btn btn-primary">Aggiungi</button>
        </div>
      </form>
    `);

    _filterMonsterOptions();
    _onSourceChange();

    document.getElementById('m-cb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const src = document.getElementById('cb-source').value;
      const rawInit = document.getElementById('cb-init').value;
      const entries = [];
      if (src === 'monster') {
        const mon = (allMonsters || []).find(m => m.id === document.getElementById('cb-monster-select').value);
        if (!mon) { Grimorio.showToast('Nessun mostro', 'Seleziona un mostro dal bestiario', 'warning', false); return; }
        const qty = Math.max(1, Math.min(12, parseInt(document.getElementById('cb-monster-qty')?.value, 10) || 1));
        const dexMod = (mon.stats && window.GrimorioDM) ? GrimorioDM.statMod(mon.stats.dex) : 0;
        const init = rawInit !== '' ? parseInt(rawInit, 10) : (Math.floor(Math.random() * 20) + 1 + dexMod);
        const existingSame = combat.combatants.filter(c => c.statblockId === mon.id || c.name.startsWith(mon.name)).length;
        for (let i = 1; i <= qty; i++) {
          const num = existingSame + i;
          entries.push({
            id: GrimorioDB.uid('cb'), characterId: null, statblockId: mon.id, kind: 'mostro',
            name: (qty > 1 || existingSame > 0) ? `${mon.name} #${num}` : mon.name,
            role: 'enemy', init, initiative: init,
            ac: Math.max(1, parseInt(mon.ac, 10) || 10),
            hp: Math.max(1, parseInt(mon.hp, 10) || 10),
            maxHp: Math.max(1, parseInt(mon.hp, 10) || 10),
            note: `GS ${mon.cr || '—'}`, conditions: [], hidden: false,
            hpVisibility: 'descriptor', conditionDurations: {},
            legendaryMax: mon.legendaryMax || 0, legendaryUsed: 0, reactionUsed: false
          });
        }
      } else if (src === 'db') {
        const ch = getCharById(document.getElementById('cb-db-select').value);
        if (!ch) { Grimorio.showToast('Database Vuoto', 'Crea prima una scheda', 'warning', false); return; }
        const init = rawInit !== '' ? parseInt(rawInit, 10) : (Math.floor(Math.random() * 20) + 1 + Grimorio.rules.initiativeMod(ch));
        entries.push({ id: GrimorioDB.uid('cb'), characterId: ch.id, name: ch.name, role: 'ally', init, ac: ch.vitals.ac, hp: ch.vitals.hp, maxHp: ch.vitals.maxHp, note: [ch.className, `Liv. ${ch.level}`].filter(Boolean).join(' ') });
      } else {
        const nameVal = (document.getElementById('cb-name').value || '').trim();
        if (!nameVal) { Grimorio.showToast('Nome richiesto', 'Inserisci il nome del combattente', 'warning', false); return; }
        const init = rawInit !== '' ? parseInt(rawInit, 10) : (Math.floor(Math.random() * 20) + 1);
        const maxHp = Math.max(1, parseInt(document.getElementById('cb-hp').value, 10) || 10);
        entries.push({ id: GrimorioDB.uid('cb'), characterId: null, name: nameVal, role: src === 'ally' ? 'ally' : 'enemy', init, ac: Math.max(1, parseInt(document.getElementById('cb-ac').value, 10) || 10), hp: maxHp, maxHp, note: document.getElementById('cb-note').value.trim(), conditions: [] });
      }
      entries.forEach(en => combat.combatants.push(en));
      combat.combatants.sort((a, b) => b.init - a.init);
      await saveCombat();
      GrimorioApp.closeModal();
      render();
      Grimorio.showToast('Aggiunto', entries.length > 1 ? `${entries.length}× ${entries[0].name.replace(/ #\d+$/, '')}` : entries[0].name, 'swords', false);
    });
  }

  function _onSourceChange() {
    const src = document.getElementById('cb-source').value;
    const isMon = src === 'monster';
    const isDb = src === 'db';
    const isCustom = !isMon && !isDb;
    document.getElementById('cb-monster-wrap').hidden = !isMon;
    document.getElementById('cb-db-wrap').hidden = !isDb;
    document.getElementById('cb-custom-wrap').hidden = !isCustom;
    document.getElementById('cb-name').required = isCustom;
  }

  function _rollInit() {
    const src = document.getElementById('cb-source').value;
    let mod = 0;
    if (src === 'db') {
      const ch = getCharById(document.getElementById('cb-db-select').value);
      if (ch) mod = Grimorio.rules.initiativeMod(ch);
    } else if (src === 'monster') {
      const mon = (allMonsters || []).find(m => m.id === document.getElementById('cb-monster-select').value);
      if (mon && mon.stats && window.GrimorioDM) mod = GrimorioDM.statMod(mon.stats.dex);
    }
    document.getElementById('cb-init').value = Math.floor(Math.random() * 20) + 1 + mod;
    Grimorio.haptic('tap');
  }

  async function importParty() {
    const partyChars = (party.memberIds || []).map(getCharById).filter(Boolean);
    const source = partyChars.length ? partyChars : allCharacters;
    const existingIds = new Set(combat.combatants.map(c => c.characterId).filter(Boolean));
    let added = 0;
    source.forEach(ch => {
      if (existingIds.has(ch.id)) return;
      const init = Math.floor(Math.random() * 20) + 1 + Grimorio.rules.initiativeMod(ch);
      combat.combatants.push({ id: GrimorioDB.uid('cb'), characterId: ch.id, name: ch.name, role: 'ally', init, ac: ch.vitals.ac, hp: ch.vitals.hp, maxHp: ch.vitals.maxHp, note: [ch.className, `Liv. ${ch.level}`].filter(Boolean).join(' ') });
      added++;
    });
    combat.combatants.sort((a, b) => b.init - a.init);
    await saveCombat();
    render();
    Grimorio.showToast('Combattimento', added ? `${added} personaggi importati` : 'Tutti i PG sono già nello scontro', 'swords', false);
  }

  async function sortByInitiative() { combat.combatants.sort((a, b) => b.init - a.init); combat.activeTurn = 0; await saveCombat(); render(); }
  async function clearEncounter() { combat.round = 1; combat.activeTurn = 0; combat.combatants = []; combat.log = []; combat.economy = { azione: true, bonus: true, reazione: true, movimento: false }; await saveCombat(); render(); }
  async function nextTurn() {
    if (!combat.combatants.length) return;
    combat.activeTurn++;
    if (combat.activeTurn >= combat.combatants.length) { combat.activeTurn = 0; combat.round = (combat.round || 1) + 1; }
    const act = combat.combatants[combat.activeTurn];
    if (act) {
      act.reactionUsed = false;
      if (act.legendaryMax > 0) act.legendaryUsed = 0;
      if (act.conditionDurations && typeof act.conditionDurations === 'object') {
        const expired = [];
        Object.keys(act.conditionDurations).forEach(k => {
          act.conditionDurations[k] = (parseInt(act.conditionDurations[k], 10) || 1) - 1;
          if (act.conditionDurations[k] <= 0) {
            delete act.conditionDurations[k];
            if (Array.isArray(act.conditions)) act.conditions = act.conditions.filter(x => x !== k);
            expired.push(k);
          }
        });
        if (expired.length) {
          Grimorio.haptic('alert');
          Grimorio.showToast('Condizione scaduta', `${act.name}: ${expired.join(', ')}`, 'alarm', false);
        }
      }
    }
    combat.economy = { azione: true, bonus: true, reazione: true, movimento: false };
    resetTurnTimer();
    Grimorio.haptic('tap');
    Grimorio.sfx.round();
    await saveCombat();
    render();
  }
  async function prevTurn() {
    if (!combat.combatants.length) return;
    combat.activeTurn--;
    if (combat.activeTurn < 0) { combat.activeTurn = combat.combatants.length - 1; combat.round = Math.max(1, (combat.round || 1) - 1); }
    resetTurnTimer();
    Grimorio.haptic('tap');
    Grimorio.sfx.round();
    await saveCombat();
    render();
  }
  async function toggleEconomy(k) { combat.economy = combat.economy || {}; combat.economy[k] = !combat.economy[k]; Grimorio.haptic('tap'); await saveCombat(); render(); }
  async function adjustHp(combId, delta) {
    const c = combat.combatants.find(x => x.id === combId);
    if (!c) return;
    const cardEl = document.getElementById(`a-cb-card-${combId}`);
    let conds = c.conditions || [];
    if (c.characterId) {
      const ch = getCharById(c.characterId);
      if (ch) {
        conds = ch.conditions || [];
        ch.vitals.hp = Math.max(0, Math.min(ch.vitals.maxHp, ch.vitals.hp + delta));
        if (ch.vitals.hp > 0) ch.deathSaves = { successes: 0, failures: 0 };
        await GrimorioDB.saveCharacter(ch);
      }
    } else {
      c.hp = Math.max(0, Math.min(c.maxHp, c.hp + delta));
      await saveCombat();
    }
    Grimorio.haptic(delta < 0 ? 'tap' : 'tap');
    if (delta < 0) Grimorio.sfx.damage(); else Grimorio.sfx.heal();

    if (delta < 0 && conds.some(t => /conc\.?|concentrazione/i.test(t))) {
      const dc = Math.max(10, Math.floor(Math.abs(delta) / 2));
      Grimorio.haptic('alert');
      Grimorio.showToast('Controllo Concentrazione', `${c.name}: TS Costituzione CD ${dc}`, 'psychology_alt', false);
      combat.log = combat.log || [];
      combat.log.unshift(`<strong>${Grimorio.escapeHtml(c.name)}</strong> deve superare TS Concentrazione (<strong class="t-mono-sm c-warning">CD ${dc}</strong>).`);
      if (combat.log.length > 20) combat.log.pop();
      await saveCombat();
    }
    render();
    Grimorio.spawnFloatDelta(document.getElementById(`a-cb-card-${combId}`) || cardEl, delta);
  }

  function editInit(combId) {
    const c = combat.combatants.find(x => x.id === combId);
    if (!c) return;
    GrimorioApp.openSheet(`
      <div class="row-between"><h2 class="t-headline-md c-surface">Iniziativa: ${Grimorio.escapeHtml(c.name)}</h2><button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()"><span class="material-symbols-outlined">close</span></button></div>
      <div class="stack-xs"><label class="t-label-sm c-muted">PUNTEGGIO INIZIATIVA</label><input id="a-cb-init" type="number" min="-5" max="40" value="${c.init}" class="input-field t-mono-lg" style="text-align:center;"></div>
      <button type="button" class="btn btn-primary btn-full" onclick="GrimorioViewCombattimento.saveInit('${c.id}')">Aggiorna e Ordina</button>
    `);
  }
  async function saveInit(combId) {
    const c = combat.combatants.find(x => x.id === combId);
    const val = parseInt(document.getElementById('a-cb-init')?.value, 10);
    if (c && !Number.isNaN(val)) {
      c.init = val;
      combat.combatants.sort((a, b) => b.init - a.init);
      await saveCombat();
    }
    GrimorioApp.closeSheet();
    render();
  }

  function openCondSheet(combId) {
    const c = combat.combatants.find(x => x.id === combId);
    if (!c) return;
    const presets = ['Concentrazione', 'Prono', 'Avvelenato', 'Spaventato', 'Paralizzato', 'Stordito', 'Accecato', 'Afferrato', 'Trattenuto', 'Invisibile'];
    GrimorioApp.openSheet(`
      <div class="row-between"><h2 class="t-headline-md c-surface">Stato: ${Grimorio.escapeHtml(c.name)}</h2><button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()"><span class="material-symbols-outlined">close</span></button></div>
      <div class="row-xs">
        <input id="a-cb-cond-inp" type="text" placeholder="Stato personalizzato..." class="input-field">
        <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewCombattimento.addCond('${c.id}')">Aggiungi</button>
      </div>
      <div class="row-wrap">${presets.map(p => `<button type="button" class="chip-filter" onclick="GrimorioViewCombattimento.addCond('${c.id}', '${p}')">${p}</button>`).join('')}</div>
    `);
  }
  async function addCond(combId, preset = '') {
    const c = combat.combatants.find(x => x.id === combId);
    const val = (preset || document.getElementById('a-cb-cond-inp')?.value || '').trim();
    if (!c || !val) return;
    if (c.characterId) {
      const ch = getCharById(c.characterId);
      if (ch) { ch.conditions = ch.conditions || []; if (!ch.conditions.includes(val)) ch.conditions.push(val); await GrimorioDB.saveCharacter(ch); }
    } else {
      c.conditions = c.conditions || [];
      if (!c.conditions.includes(val)) c.conditions.push(val);
      await saveCombat();
    }
    GrimorioApp.closeSheet();
    render();
  }
  async function removeCond(combId, idx) {
    const c = combat.combatants.find(x => x.id === combId);
    if (!c) return;
    if (c.characterId) {
      const ch = getCharById(c.characterId);
      if (ch && ch.conditions) { ch.conditions.splice(idx, 1); await GrimorioDB.saveCharacter(ch); }
    } else if (c.conditions) {
      c.conditions.splice(idx, 1);
      await saveCombat();
    }
    render();
  }
  async function removeCombatant(combId) {
    combat.combatants = combat.combatants.filter(x => x.id !== combId);
    if (combat.activeTurn >= combat.combatants.length) combat.activeTurn = Math.max(0, combat.combatants.length - 1);
    await saveCombat();
    render();
  }
  async function runQuickAction(charId, actionId) {
    const ch = getCharById(charId);
    const a = ch?.actions?.find(x => x.id === actionId);
    if (!ch || !a) return;
    const atkMatch = String(a.attackBonus || '').match(/([+-]?\d+)/);
    const isDC = /cd/i.test(a.attackBonus || '');
    const hasDmg = /\d+\s*d\s*\d+/i.test(a.damageFormula || '');
    let logHtml = '';
    if (atkMatch && !isDC) {
      const mod = parseInt(atkMatch[1], 10);
      const d20 = Math.floor(Math.random() * 20) + 1;
      const tot = d20 + mod;
      const crit = d20 === 20;
      let dmgStr = '';
      if (hasDmg) {
        const dmgM = a.damageFormula.match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
        const cnt = parseInt(dmgM[1], 10) * (crit ? 2 : 1);
        const sides = parseInt(dmgM[2], 10);
        const dMod = dmgM[3] ? parseInt(dmgM[3].replace(/\s+/g, ''), 10) : 0;
        let sum = dMod;
        for (let i = 0; i < cnt; i++) sum += Math.floor(Math.random() * sides) + 1;
        dmgStr = ` • ${sum} danni`;
      }
      Grimorio.haptic(crit ? 'heavy' : 'tap');
      Grimorio.showToast(a.name, `${crit ? 'CRITICO! ' : ''}Tiro ${tot}${dmgStr}`, 'swords', true);
      logHtml = `<strong>${Grimorio.escapeHtml(ch.name)}</strong> usa <strong>${Grimorio.escapeHtml(a.name)}</strong>: <strong class="t-mono-sm c-primary">${tot}${crit ? ' (Critico!)' : ''}</strong>${dmgStr}.`;
    } else if (hasDmg) {
      const res = Grimorio.rollDiceExpression(a.name, a.damageFormula);
      logHtml = `<strong>${Grimorio.escapeHtml(ch.name)}</strong> usa <strong>${Grimorio.escapeHtml(a.name)}</strong>: <strong class="t-mono-sm c-tertiary">${res ? res.total : a.damageFormula}</strong>.`;
    } else {
      Grimorio.showToast(a.name, a.description || 'Azione eseguita', 'auto_awesome', false);
      logHtml = `<strong>${Grimorio.escapeHtml(ch.name)}</strong> esegue <strong>${Grimorio.escapeHtml(a.name)}</strong>.`;
    }
    if (!dmHiddenRoll) {
      combat.log = combat.log || [];
      combat.log.unshift(logHtml);
      if (combat.log.length > 20) combat.log.pop();
      await saveCombat();
      render();
    } else {
      Grimorio.showToast(`🔒 Tiro Nascosto — ${a.name}`, a.damageFormula || 'Azione eseguita', 'visibility_off', true);
    }
  }

  async function toggleHidden(id) {
    const c = combat.combatants.find(x => x.id === id);
    if (!c) return;
    c.hidden = !c.hidden;
    await saveCombat();
    render();
  }
  async function setHpVis(id, vis) {
    const c = combat.combatants.find(x => x.id === id);
    if (!c) return;
    c.hpVisibility = vis;
    await saveCombat();
    render();
  }
  async function toggleReaction(id) {
    const c = combat.combatants.find(x => x.id === id);
    if (!c) return;
    c.reactionUsed = !c.reactionUsed;
    await saveCombat();
    render();
  }
  async function cycleLegendary(id) {
    const c = combat.combatants.find(x => x.id === id);
    if (!c) return;
    c.legendaryUsed = ((c.legendaryUsed || 0) + 1) % ((c.legendaryMax || 3) + 1);
    await saveCombat();
    render();
  }
  function openAoeSheet() {
    GrimorioApp.openSheet('Danno Multiplo (AoE)', `
      <form onsubmit="GrimorioViewCombattimento.applyAoe(event)" class="stack-sm">
        <input id="a-aoe-dmg" type="number" min="1" value="14" required class="input-field" placeholder="Danno totale" />
        ${(combat.combatants || []).map(c => `
          <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
            <label class="row-xs"><input type="checkbox" class="a-aoe-t" value="${Grimorio.escapeHtml(c.id)}" /><strong>${Grimorio.escapeHtml(c.name)}</strong></label>
            <label class="row-xs t-body-sm"><input type="checkbox" class="a-aoe-h" data-for="${Grimorio.escapeHtml(c.id)}" /> ½</label>
          </div>
        `).join('')}
        <button type="submit" class="btn btn-primary">Applica Danni</button>
      </form>
    `);
  }
  async function applyAoe(e) {
    e.preventDefault();
    const dmg = Math.max(1, parseInt(document.getElementById('a-aoe-dmg').value, 10) || 0);
    const checked = Array.from(document.querySelectorAll('.a-aoe-t:checked'));
    for (const cb of checked) {
      const id = cb.value;
      const half = document.querySelector(`.a-aoe-h[data-for="${id}"]`)?.checked;
      await adjustHp(id, -(half ? Math.floor(dmg / 2) : dmg));
    }
    GrimorioApp.closeSheet();
  }
  async function publishPublic() {
    const camp = await GrimorioDM.ensureDefaultCampaign();
    const pkt = await GrimorioSync.buildPublicEncounterPacket(combat, allCharacters, camp.id);
    await GrimorioSync.presentPacket(
      'Stato Incontro Pubblico',
      pkt,
      'Filtrato da sanitizeForPlayers(): combattenti nascosti esclusi.'
    );
  }

  function toggleHiddenDmRoll() {
    dmHiddenRoll = !dmHiddenRoll;
    Grimorio.showToast(dmHiddenRoll ? '🔒 Tiri Nascosti ON' : '🔓 Tiri Pubblici', dmHiddenRoll ? 'I tiri DM non entrano nel log.' : 'I tiri tornano nel log.', 'visibility_off', false);
    render();
  }
  async function rollMonstersInitiative() {
    const groupRolls = {};
    (combat.combatants || []).forEach(c => {
      if (c.characterId || c.role === 'ally') return;
      const baseName = (c.name || 'Mostro').replace(/\s*#\d+$/, '');
      if (groupRolls[baseName] == null) groupRolls[baseName] = Math.floor(Math.random() * 20) + 1;
      c.init = groupRolls[baseName];
      c.initiative = groupRolls[baseName];
    });
    combat.combatants.sort((a, b) => (b.init ?? b.initiative ?? 0) - (a.init ?? a.initiative ?? 0));
    await saveCombat();
    render();
    Grimorio.showToast('Iniziativa Mostri', 'Iniziativa di gruppo tirata', 'casino', true);
  }
  async function promptTimedCondition(id) {
    const c = combat.combatants.find(x => x.id === id);
    if (!c) return;
    const name = prompt('Condizione (es. Stordito, Accecato):');
    if (!name || !name.trim()) return;
    const rounds = Math.max(1, parseInt(prompt('Durata in round:', '2'), 10) || 1);
    c.conditionDurations = c.conditionDurations || {};
    c.conditionDurations[name.trim()] = rounds;
    c.conditions = c.conditions || [];
    if (!c.conditions.includes(name.trim())) c.conditions.push(name.trim());
    await saveCombat();
    render();
  }

  async function runMonsterAction(combId, monsterId, actionIdx) {
    const comb = combat.combatants.find(x => x.id === combId);
    const mon = (allMonsters || []).find(m => m.id === monsterId);
    const a = mon && Array.isArray(mon.actions) ? mon.actions[actionIdx] : null;
    if (!comb || !a) return;
    const hasAtk = a.attackBonus != null && !Number.isNaN(parseInt(a.attackBonus, 10));
    const dmgFormula = String(a.damageDice || '').trim();
    const hasDmg = /\d+\s*d\s*\d+/i.test(dmgFormula);
    let toastText = '';
    let logHtml = '';
    if (hasAtk) {
      const mod = parseInt(a.attackBonus, 10) || 0;
      const d20 = Math.floor(Math.random() * 20) + 1;
      const tot = d20 + mod;
      const crit = d20 === 20;
      let dmgStr = '';
      if (hasDmg) {
        const m = dmgFormula.match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
        const cnt = parseInt(m[1], 10) * (crit ? 2 : 1), sides = parseInt(m[2], 10);
        const dMod = m[3] ? parseInt(m[3].replace(/\s+/g, ''), 10) : 0;
        let sum = dMod;
        for (let i = 0; i < cnt; i++) sum += Math.floor(Math.random() * sides) + 1;
        dmgStr = ` • ${sum}${a.damageType ? ` ${a.damageType}` : ' danni'}`;
      }
      toastText = `${crit ? 'CRITICO! ' : ''}TxC ${tot}${dmgStr}`;
      logHtml = `<strong>${Grimorio.escapeHtml(comb.name)}</strong> usa <strong>${Grimorio.escapeHtml(a.name)}</strong>: <strong class="t-mono-sm c-error">${tot}${crit ? ' (Critico!)' : ''}</strong>${dmgStr}.`;
    } else if (hasDmg) {
      const m = dmgFormula.match(/(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i);
      const cnt = parseInt(m[1], 10), sides = parseInt(m[2], 10);
      const dMod = m[3] ? parseInt(m[3].replace(/\s+/g, ''), 10) : 0;
      let sum = dMod;
      for (let i = 0; i < cnt; i++) sum += Math.floor(Math.random() * sides) + 1;
      toastText = `${sum}${a.damageType ? ` ${a.damageType}` : ' danni'}`;
      logHtml = `<strong>${Grimorio.escapeHtml(comb.name)}</strong> usa <strong>${Grimorio.escapeHtml(a.name)}</strong>: <strong class="t-mono-sm c-error">${toastText}</strong>.`;
    } else {
      toastText = a.desc || 'Azione eseguita';
      logHtml = `<strong>${Grimorio.escapeHtml(comb.name)}</strong> usa <strong>${Grimorio.escapeHtml(a.name)}</strong>.`;
    }
    Grimorio.sfx.dice();
    if (dmHiddenRoll) {
      Grimorio.showToast(`🔒 ${comb.name} — ${a.name}`, toastText, 'visibility_off', true);
    } else {
      Grimorio.showToast(`${comb.name} — ${a.name}`, toastText, 'skull', true);
      combat.log = combat.log || [];
      combat.log.unshift(logHtml);
      if (combat.log.length > 20) combat.log.pop();
      await saveCombat();
      render();
    }
  }

  async function setMapTool(t) { bmapTool = t; render(); }
  function setMapZoom(z) { bmapZoom = Math.max(0.75, Math.min(1.5, Math.round(z * 4) / 4)); render(); }
  async function applyMapPreset(id) {
    if (!id || !window.GrimorioBattlemap) return;
    bmapState = await GrimorioBattlemap.saveState(GrimorioBattlemap.applyPreset(id, bmapState));
    if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
    render();
  }
  async function toggleMapFog() {
    if (!bmapState) return;
    bmapState.fogEnabled = !bmapState.fogEnabled;
    bmapState = await GrimorioBattlemap.saveState(bmapState);
    if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
    render();
  }
  async function toggleMapLock() {
    if (!bmapState) return;
    bmapState.playerMoveLocked = !bmapState.playerMoveLocked;
    bmapState = await GrimorioBattlemap.saveState(bmapState);
    if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
    render();
  }
  async function clearMapAoe() {
    if (!bmapState) return;
    bmapState.aoe = [];
    bmapState = await GrimorioBattlemap.saveState(bmapState);
    if (window.GrimorioLive) GrimorioLive.publishBattlemap(bmapState);
    render();
  }

  window.GrimorioViewCombattimento = {
    mount, updateEncounterName, openCombatantModal, _onSourceChange, _filterMonsterOptions, _rollInit,
    importParty, sortByInitiative, clearEncounter, nextTurn, prevTurn, toggleEconomy,
    adjustHp, removeCombatant, runQuickAction, runMonsterAction, toggleTurnTimer, editInit, saveInit,
    openCondSheet, addCond, removeCond,
    toggleHidden, setHpVis, toggleReaction, cycleLegendary, openAoeSheet, applyAoe, publishPublic,
    toggleHiddenDmRoll, rollMonstersInitiative, promptTimedCondition,
    setMapTool, setMapZoom, applyMapPreset, toggleMapFog, toggleMapLock, clearMapAoe
  };
})();
