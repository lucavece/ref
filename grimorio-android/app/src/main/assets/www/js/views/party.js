/* ==========================================================================
   View: Panoramica del Party (Synced DB Health, Watches & Shared Loot)
   ========================================================================== */

(function () {
  let rootEl = null;
  let allCharacters = [];
  let activeId = null;
  let party = null;

  async function mount(container) {
    rootEl = container;
    await reload();
  }

  async function reload() {
    [allCharacters, activeId, party] = await Promise.all([
      GrimorioDB.getAllCharacters(),
      GrimorioDB.getActiveCharacterId(),
      GrimorioDB.getPartyConfig()
    ]);
    render();
  }

  function getMembers() {
    const byId = new Map(allCharacters.map(c => [c.id, c]));
    return (party.memberIds || []).map(id => byId.get(id)).filter(Boolean);
  }

  function render() {
    if (!rootEl) return;
    document.title = 'Party — Grimorio';
    if (!allCharacters.length) {
      Grimorio.renderNoCharacterState(rootEl, () => GrimorioApp.refreshCurrentView());
      return;
    }

    const members = getMembers();
    const r = Grimorio.rules;
    const totalCur = members.reduce((s, m) => s + m.vitals.hp, 0);
    const totalMax = members.reduce((s, m) => s + m.vitals.maxHp, 0);
    const groupPct = totalMax > 0 ? Math.round((totalCur / totalMax) * 100) : 0;

    let bestPerc = { score: 0, name: '—' };
    members.forEach(m => {
      const pp = r.passivePerception(m);
      if (pp >= bestPerc.score) bestPerc = { score: pp, name: m.name };
    });
    const defaultMarch = members.map(m => m.name.split(' ')[0]).join(' → ');

    rootEl.innerHTML = `
      <header class="card card-elevated page-header">
        <div class="header-identity">
          <div class="header-icon-box"><span class="material-symbols-outlined icon-fill">groups</span></div>
          <div class="header-meta">
            <div class="header-title-row">
              <h1 class="t-headline-lg c-surface">Panoramica Party</h1>
              <span class="pill pill-primary-soft t-mono-sm">${members.length} ${members.length === 1 ? 'PG' : 'PG'}</span>
            </div>
            <p class="t-body-sm c-muted">Salute del gruppo, ordine di marcia, turni di guardia e cassa comune</p>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" onclick="GrimorioViewParty.openMembersModal()" class="btn btn-secondary">
            <span class="material-symbols-outlined">group_add</span>
            <span>Membri</span>
          </button>
          <button type="button" onclick="GrimorioViewParty.partyLongRest()" class="btn btn-primary" ${members.length ? '' : 'disabled'}>
            <span class="material-symbols-outlined">bedtime</span>
            <span>Riposo Party</span>
          </button>
        </div>
      </header>

      <div id="android-party-inbox-slot"></div>

      <section class="grid-metrics-4">
        <article class="card card-between">
          <div class="row-between"><span class="t-label-sm c-muted">SALUTE GRUPPO</span><span class="t-mono-sm ${Grimorio.hpColorClass(totalCur, totalMax)}">${totalMax ? `${groupPct}%` : '—'}</span></div>
          <div class="t-mono-md ${Grimorio.hpColorClass(totalCur, totalMax)}">${totalCur} <span class="c-muted">/ ${totalMax}</span></div>
          <div class="progress-track"><div class="progress-fill ${Grimorio.hpBarClass(totalCur, totalMax)}" style="width:${groupPct}%;"></div></div>
        </article>

        <article class="card card-between">
          <span class="t-label-sm c-muted">PERC. MAX</span>
          <span class="t-mono-lg c-primary">${members.length ? bestPerc.score : '—'}</span>
          <span class="t-body-sm c-muted">${Grimorio.escapeHtml(bestPerc.name)}</span>
        </article>

        <article class="card card-between">
          <span class="t-label-sm c-muted">ORDINE MARCIA</span>
          <input type="text" value="${Grimorio.escapeHtml(party.marchOrder || defaultMarch)}" onchange="GrimorioViewParty.updateMarchOrder(this.value)" placeholder="Avanguardia → Retro" class="inline-text-input t-body-sm">
        </article>

        <article class="card card-between">
          <div class="row-between">
            <span class="t-label-sm c-muted">CASSA</span>
            <div class="row-xs">
              <button type="button" onclick="GrimorioViewParty.adjustCommonGold(-10)" class="t-label-sm c-muted">-10</button>
              <button type="button" onclick="GrimorioViewParty.adjustCommonGold(10)" class="t-label-sm c-primary">+10</button>
            </div>
          </div>
          <span class="t-mono-lg c-tertiary">${party.commonGold || 0} MO</span>
          <span class="t-body-sm c-muted">${(party.sharedLoot || []).length} oggetti</span>
        </article>
      </section>

      ${members.length ? `
        <section class="grid-2">
          ${members.map(m => {
            const pct = m.vitals.maxHp > 0 ? Math.round((m.vitals.hp / m.vitals.maxHp) * 100) : 0;
            const statusPill = m.vitals.hp === 0 ? '<span class="pill pill-sm pill-error t-label-sm">KO</span>'
              : pct <= 50 ? `<span class="pill pill-sm pill-error t-label-sm">Ferito</span>`
              : m.conditions.length ? `<span class="pill pill-sm pill-warning t-label-sm">${Grimorio.escapeHtml(m.conditions[0])}</span>`
              : '<span class="pill pill-sm pill-success t-label-sm">In forma</span>';
            return `
              <article class="card card-elevated card-between" style="gap:12px;">
                <div class="stack-sm">
                  <header class="row-start-between">
                    <div class="row-sm" style="min-width:0;">
                      <img src="${Grimorio.characterPortraitSrc(m)}" alt="" class="portrait">
                      <div style="min-width:0;">
                        <div class="row-wrap">
                          <h2 class="t-headline-md c-surface">${Grimorio.escapeHtml(m.name)}</h2>
                          ${m.id === activeId ? '<span class="pill pill-sm pill-primary t-label-sm">Attivo</span>' : ''}
                        </div>
                        <p class="t-body-sm c-muted">${Grimorio.escapeHtml([m.race, m.className, `Liv. ${m.level}`].filter(Boolean).join(' • '))}</p>
                        <div class="t-body-sm ${(!m.lastSyncedAt || (Date.now() - new Date(m.lastSyncedAt).getTime() > 12*3600*1000)) ? 'freshness-stale' : 'freshness-ok'}">
                          ${m.lastSyncedAt ? `Sync ${Grimorio.formatRelativeDate(m.lastSyncedAt)} (v${m.syncVersion || 1})` : 'Mai sincronizzato'}
                        </div>
                      </div>
                    </div>
                    ${statusPill}
                  </header>

                  <div class="sub-panel stack-xs">
                    <div class="row-between">
                      <span class="t-label-sm c-muted">PF</span>
                      <div class="row-xs">
                        <button type="button" onclick="GrimorioViewParty.adjustMemberHp('${m.id}', -2)" class="btn-icon-sq btn-icon-sq-sm btn-danger-soft"><span class="material-symbols-outlined" style="font-size:16px">remove</span></button>
                        <span class="t-mono-md ${Grimorio.hpColorClass(m.vitals.hp, m.vitals.maxHp)}" style="min-width:60px;text-align:center;">${m.vitals.hp}/${m.vitals.maxHp}</span>
                        <button type="button" onclick="GrimorioViewParty.adjustMemberHp('${m.id}', 2)" class="btn-icon-sq btn-icon-sq-sm btn-success-soft"><span class="material-symbols-outlined" style="font-size:16px">add</span></button>
                      </div>
                    </div>
                    <div class="progress-track"><div class="progress-fill ${Grimorio.hpBarClass(m.vitals.hp, m.vitals.maxHp)}" style="width:${pct}%;"></div></div>
                  </div>

                  <div class="party-stats-4">
                    <div class="stat-mini"><div class="t-label-sm c-muted">CA</div><div class="t-mono-sm">${m.vitals.ac}</div></div>
                    <div class="stat-mini"><div class="t-label-sm c-muted">PERC.</div><div class="t-mono-sm c-primary">${r.passivePerception(m)}</div></div>
                    <div class="stat-mini"><div class="t-label-sm c-muted">INIZ.</div><div class="t-mono-sm">${r.formatSigned(r.initiativeMod(m))}</div></div>
                    <div class="stat-mini"><div class="t-label-sm c-muted">CD</div><div class="t-mono-sm c-primary">${r.spellDC(m)}</div></div>
                  </div>
                </div>

                <footer class="row-between card-footer-line">
                  <span class="t-body-sm c-muted">Vel. ${Grimorio.escapeHtml(m.vitals.speed || '9 m')}</span>
                  <button type="button" onclick="GrimorioViewParty.openMemberSheet('${m.id}')" class="btn btn-primary btn-sm">Apri Scheda</button>
                </footer>
              </article>
            `;
          }).join('')}
        </section>
      ` : `
        <section class="card empty-state stack-md" style="align-items:center;">
          <p class="t-body-lg c-surface">Nessun personaggio selezionato nel Party.</p>
          <div class="row-wrap" style="justify-content:center;">
            <button type="button" onclick="GrimorioViewParty.addAllToParty()" class="btn btn-primary btn-sm">Aggiungi tutti i PG</button>
            <button type="button" onclick="GrimorioViewParty.openMembersModal()" class="btn btn-secondary btn-sm">Scegli Membri</button>
          </div>
        </section>
      `}

      <div class="grid-2">
        <section class="card stack-sm">
          <header class="row-between">
            <h2 class="t-headline-md c-surface">Turni di Guardia</h2>
            <button type="button" onclick="GrimorioViewParty.openWatchModal()" class="t-label-sm c-primary">+ Turno</button>
          </header>
          <div class="divide-list">
            ${(party.watches || []).length ? party.watches.map((w, idx) => `
              <div class="row-between" style="padding:8px 0;">
                <span class="t-body-md c-surface">${Grimorio.escapeHtml(w.slot)}</span>
                <div class="row-xs">
                  <span class="t-title-md c-primary">${Grimorio.escapeHtml(w.guard)}</span>
                  <button type="button" onclick="GrimorioViewParty.removeWatch(${idx})" class="icon-btn-sm icon-btn-danger"><span class="material-symbols-outlined" style="font-size:16px">close</span></button>
                </div>
              </div>
            `).join('') : '<p class="t-body-sm c-muted">Nessun turno pianificato.</p>'}
          </div>
        </section>

        <section class="card stack-sm">
          <header class="row-between">
            <h2 class="t-headline-md c-surface">Bottino Condiviso</h2>
            <button type="button" onclick="GrimorioViewParty.openLootModal()" class="t-label-sm c-primary">+ Oggetto</button>
          </header>
          <div class="divide-list">
            ${(party.sharedLoot || []).length ? party.sharedLoot.map((l, idx) => `
              <div class="row-between" style="padding:8px 0;">
                <div>
                  <div class="t-title-md c-surface">${Grimorio.escapeHtml(l.name)}</div>
                  ${l.note ? `<div class="t-body-sm c-muted">${Grimorio.escapeHtml(l.note)}</div>` : ''}
                </div>
                <div class="row-xs">
                  <span class="tag tag-primary-soft t-mono-sm">${Grimorio.escapeHtml(l.qty || '×1')}</span>
                  <button type="button" onclick="GrimorioViewParty.removeLoot(${idx})" class="icon-btn-sm icon-btn-danger"><span class="material-symbols-outlined" style="font-size:16px">close</span></button>
                </div>
              </div>
            `).join('') : '<p class="t-body-sm c-muted">Nessun oggetto condiviso.</p>'}
          </div>
        </section>
      </div>
    `;
    GrimorioDB.getAllInboxPackets().then(items => {
      const pending = (items || []).filter(i => i.status !== 'applied' && i.packet && i.packet.type === 'player-sync').length;
      const slot = document.getElementById('android-party-inbox-slot');
      if (slot && pending > 0) {
        slot.innerHTML = `
          <div class="turn-yours-banner" style="margin-bottom:12px;">
            <span>📥 ${pending} ${pending === 1 ? 'scheda giocatore' : 'schede giocatori'} in arrivo</span>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSync.setTab('inbox'); GrimorioApp.navigate('sync')">Verifica Diff</button>
          </div>
        `;
      }
    }).catch(() => {});
  }

  function openMembersModal() {
    const selected = new Set(party.memberIds || []);
    GrimorioApp.openModal(`
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Seleziona Membri Party</h2>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="stack-sm">
        ${allCharacters.map(c => `
          <label class="sub-panel check-row" style="justify-content:space-between;">
            <span class="row-sm">
              <input type="checkbox" class="party-member-cb" value="${c.id}" ${selected.has(c.id) ? 'checked' : ''}>
              <img src="${Grimorio.characterPortraitSrc(c)}" alt="" class="portrait portrait-sm">
              <span><strong class="t-title-md c-surface" style="display:block;">${Grimorio.escapeHtml(c.name)}</strong><span class="t-body-sm c-muted">${Grimorio.escapeHtml([c.race, c.className, `Liv. ${c.level}`].filter(Boolean).join(' • '))}</span></span>
            </span>
            <span class="t-mono-sm c-muted">${c.vitals.hp}/${c.vitals.maxHp}</span>
          </label>
        `).join('')}
      </div>
      <div class="row-between" style="justify-content:flex-end;">
        <button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button>
        <button type="button" class="btn btn-primary" onclick="GrimorioViewParty.saveMembers()">Salva</button>
      </div>
    `);
  }

  async function saveMembers() {
    party.memberIds = [...document.querySelectorAll('.party-member-cb:checked')].map(el => el.value);
    await GrimorioDB.savePartyConfig(party);
    GrimorioApp.closeModal();
    render();
  }
  async function addAllToParty() { party.memberIds = allCharacters.map(c => c.id); await GrimorioDB.savePartyConfig(party); render(); }
  async function adjustMemberHp(charId, delta) {
    const c = allCharacters.find(x => x.id === charId);
    if (!c) return;
    c.vitals.hp = Math.max(0, Math.min(c.vitals.maxHp, c.vitals.hp + delta));
    if (c.vitals.hp > 0) c.deathSaves = { successes: 0, failures: 0 };
    Grimorio.haptic('tap');
    if (delta < 0) Grimorio.sfx.damage(); else Grimorio.sfx.heal();
    await GrimorioDB.saveCharacter(c);
    render();
  }
  async function openMemberSheet(charId) { await GrimorioDB.setActiveCharacterId(charId); await GrimorioApp.navigate('scheda'); }
  async function updateMarchOrder(val) { party.marchOrder = val.trim(); await GrimorioDB.savePartyConfig(party); }
  async function adjustCommonGold(delta) { party.commonGold = Math.max(0, (parseInt(party.commonGold, 10) || 0) + delta); Grimorio.haptic('tap'); Grimorio.sfx.coin(); await GrimorioDB.savePartyConfig(party); render(); }

  function openWatchModal() {
    GrimorioApp.openModal(`
      <div class="row-between"><h2 class="t-headline-md c-surface">Nuovo Turno di Guardia</h2><button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button></div>
      <form id="m-watch-form" class="stack-md">
        <div class="stack-xs"><label class="t-label-sm c-muted">FASCIA ORARIA *</label><input id="w-slot" type="text" required placeholder="1° Turno (22:00 – 00:00)" class="input-field"></div>
        <div class="stack-xs"><label class="t-label-sm c-muted">GUARDIANO *</label><input id="w-guard" type="text" required placeholder="Nome personaggio" class="input-field"></div>
        <div class="row-between" style="justify-content:flex-end;"><button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button><button type="submit" class="btn btn-primary">Aggiungi</button></div>
      </form>
    `);
    document.getElementById('m-watch-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      party.watches = party.watches || [];
      party.watches.push({ slot: document.getElementById('w-slot').value.trim(), guard: document.getElementById('w-guard').value.trim() });
      await GrimorioDB.savePartyConfig(party);
      GrimorioApp.closeModal();
      render();
    });
  }
  async function removeWatch(idx) { party.watches.splice(idx, 1); await GrimorioDB.savePartyConfig(party); render(); }

  function openLootModal() {
    GrimorioApp.openModal(`
      <div class="row-between"><h2 class="t-headline-md c-surface">Oggetto Condiviso</h2><button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeModal()"><span class="material-symbols-outlined">close</span></button></div>
      <form id="m-loot-form" class="stack-md">
        <div class="stack-xs"><label class="t-label-sm c-muted">NOME *</label><input id="l-name" type="text" required placeholder="Pozioni, Chiave..." class="input-field"></div>
        <div class="form-grid-2">
          <div class="stack-xs"><label class="t-label-sm c-muted">CUSTODE / NOTE</label><input id="l-note" type="text" class="input-field"></div>
          <div class="stack-xs"><label class="t-label-sm c-muted">QUANTITÀ</label><input id="l-qty" type="text" value="×1" class="input-field t-mono-md"></div>
        </div>
        <div class="row-between" style="justify-content:flex-end;"><button type="button" class="btn btn-secondary" onclick="GrimorioApp.closeModal()">Annulla</button><button type="submit" class="btn btn-primary">Aggiungi</button></div>
      </form>
    `);
    document.getElementById('m-loot-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      party.sharedLoot = party.sharedLoot || [];
      party.sharedLoot.push({ name: document.getElementById('l-name').value.trim(), note: document.getElementById('l-note').value.trim(), qty: document.getElementById('l-qty').value.trim() || '×1' });
      await GrimorioDB.savePartyConfig(party);
      GrimorioApp.closeModal();
      render();
    });
  }
  async function removeLoot(idx) { party.sharedLoot.splice(idx, 1); await GrimorioDB.savePartyConfig(party); render(); }

  async function partyLongRest() {
    const members = getMembers();
    if (!members.length) return;
    for (const m of members) {
      m.vitals.hp = m.vitals.maxHp;
      Object.keys(m.spellcasting.slots).forEach(lvl => { m.spellcasting.slots[lvl] = m.spellcasting.slots[lvl].map(() => true); });
      await GrimorioDB.saveCharacter(m);
    }
    Grimorio.haptic('heavy');
    Grimorio.showToast('Riposo Lungo Party', `Ripristinati ${members.length} avventurieri`, 'bedtime', false);
    await reload();
  }

  window.GrimorioViewParty = {
    mount, openMembersModal, saveMembers, addAllToParty, adjustMemberHp, openMemberSheet,
    updateMarchOrder, adjustCommonGold, openWatchModal, removeWatch, openLootModal, removeLoot, partyLongRest
  };
})();
