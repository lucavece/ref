/* ==========================================================================
   Grimorio Android — Vista Sessione Giocatore & Modalità Al Tavolo
   ========================================================================== */

(function () {
  let turnEconomy = { action: false, bonus: false, reaction: false, movement: false };
  let lastTurnNotified = '';

  function toggleTableMode() {
    const active = document.body.classList.toggle('table-mode');
    if (window.Grimorio && Grimorio.applyKeepScreenOn) {
      Grimorio.applyKeepScreenOn(active);
    }
    Grimorio.showToast(active ? 'Modalità Al tavolo' : 'Vista Normale', active ? 'Schermo sempre attivo' : 'Barra di navigazione ripristinata', 'fullscreen', false);
    render(document.getElementById('view-root'));
  }

  function toggleEconomy(k) {
    turnEconomy[k] = !turnEconomy[k];
    render(document.getElementById('view-root'));
  }

  function resetEconomy() {
    turnEconomy = { action: false, bonus: false, reaction: false, movement: false };
    render(document.getElementById('view-root'));
  }

  async function quickDeltaHp(delta) {
    const c = await GrimorioDB.getActiveCharacter();
    if (!c) return;
    const res = Grimorio.applyHpChange(c, { kind: delta < 0 ? 'damage' : 'heal', amount: Math.abs(delta) });
    const saved = await GrimorioDB.saveCharacter(c);
    if (window.GrimorioLive) GrimorioLive.pushMyVitals(saved);
    if (res && res.concentrationDC && Grimorio.openConcentrationPrompt) {
      Grimorio.openConcentrationPrompt(saved, res.concentrationDC, async (afterConc) => {
        if (window.GrimorioLive) GrimorioLive.pushMyVitals(afterConc || saved);
        await render(document.getElementById('view-root'));
      });
    }
    await render(document.getElementById('view-root'));
  }

  async function quickSendToMaster() {
    const c = await GrimorioDB.getActiveCharacter();
    if (!c) return;
    c.syncVersion = (parseInt(c.syncVersion, 10) || 0) + 1;
    c.lastSyncedAt = new Date().toISOString();
    await GrimorioDB.saveCharacter(c);
    const pkt = await GrimorioSync.buildPlayerSyncPacket(c);
    await GrimorioSync.presentPacket(
      `Invia ${c.name} al Master`,
      pkt,
      `Pacchetto v${c.syncVersion} pronto (note private e diario privato esclusi).`
    );
  }

  async function announceRoll(label, mod) {
    const res = Grimorio.rollD20(label, mod);
    const c = await GrimorioDB.getActiveCharacter();
    const text = `🎲 ${c ? c.name : 'Giocatore'} — ${label}: ${res && res.total != null ? res.total : ''}`;
    try { if (navigator.clipboard) await navigator.clipboard.writeText(text); } catch {}
    Grimorio.showToast('Tiro dichiarato', text, 'campaign', false);
  }

  async function openLevelUp() {
    const c = await GrimorioDB.getActiveCharacter();
    if (c && window.GrimorioLive) {
      GrimorioLive.openLevelUpWizard(c, () => render(document.getElementById('view-root')));
    }
  }

  async function quickJoinInline(ev) {
    ev.preventDefault();
    const inp = document.getElementById('adr-inline-invite');
    if (!inp || !inp.value.trim() || !window.GrimorioLive) return;
    const ok = await GrimorioLive.connectFromInvite(inp.value.trim());
    if (ok) inp.value = '';
  }

  async function joinRecent(idx) {
    const recent = window.GrimorioRealtime ? GrimorioRealtime.getRecentRooms() : [];
    const rec = recent[idx];
    if (!rec) return;
    const c = await GrimorioDB.getActiveCharacter();
    GrimorioRealtime.connect({
      room: rec.room, server: rec.server, transport: rec.transport,
      name: c ? c.name : 'Giocatore', characterId: c ? c.id : null
    });
  }

  async function runAction(actionId) {
    const c = await GrimorioDB.getActiveCharacter();
    if (c && window.GrimorioLive) GrimorioLive.quickRollAction(c, actionId);
  }

  async function runSpell(spellId) {
    const c = await GrimorioDB.getActiveCharacter();
    if (c && window.GrimorioLive) {
      await GrimorioLive.quickCastSpell(c, spellId);
      await render(document.getElementById('view-root'));
    }
  }

  async function runDeathSave() {
    const c = await GrimorioDB.getActiveCharacter();
    if (c && window.GrimorioLive) {
      await GrimorioLive.rollDeathSave(c);
      await render(document.getElementById('view-root'));
    }
  }

  async function openMacros() {
    const c = await GrimorioDB.getActiveCharacter();
    if (c && window.GrimorioLive) GrimorioLive.openDiceMacrosModal(c, () => render(document.getElementById('view-root')));
  }

  async function render(root) {
    if (!root) return;
    const [char, pubEnc] = await Promise.all([
      GrimorioDB.getActiveCharacter(),
      GrimorioDB.getPublicEncounterState()
    ]);

    if (!char) {
      root.innerHTML = `<div class="card empty-state"><p>Seleziona o crea un personaggio per usare la Vista Sessione.</p></div>`;
      return;
    }

    const combatants = (pubEnc && Array.isArray(pubEnc.combatants)) ? pubEnc.combatants : [];
    const turnIdx = pubEnc ? (pubEnc.activeTurn ?? pubEnc.turnIndex ?? 0) : 0;
    const activeCombatant = combatants[turnIdx] || null;
    const isMyTurn = activeCombatant && (
      activeCombatant.characterId === char.id ||
      (activeCombatant.name && activeCombatant.name.toLowerCase() === (char.name || '').toLowerCase())
    );

    const turnSig = `${pubEnc ? pubEnc.updatedAt : ''}_${turnIdx}`;
    if (isMyTurn && lastTurnNotified !== turnSig) {
      lastTurnNotified = turnSig;
      if (window.Grimorio && Grimorio.haptic) Grimorio.haptic('crit');
    }

    const isTable = document.body.classList.contains('table-mode');
    const initMod = Grimorio.rules.initiativeMod(char);
    const inbox = Array.isArray(char.inbox) ? char.inbox : [];
    const online = window.GrimorioRealtime && GrimorioRealtime.isConnected();
    const liveSess = online ? GrimorioRealtime.getSession() : null;
    const liveMap = window.GrimorioLive ? GrimorioLive.getState().liveMap : null;
    const recentRooms = window.GrimorioRealtime ? GrimorioRealtime.getRecentRooms() : [];
    const actions = Array.isArray(char.actions) ? char.actions : [];
    const quickSpells = (Array.isArray(char.spells) ? char.spells : []).filter(s => (parseInt(s.level, 10) || 0) === 0 || s.prepared !== false).slice(0, 6);
    const macros = window.GrimorioLive ? GrimorioLive.getDiceMacros(char.id) : [];
    const ds = char.deathSaves || { successes: 0, failures: 0 };

    root.innerHTML = `
      <div class="stack-md">
        ${!online ? `
          <div class="card stack-sm" style="padding:14px;border:1px solid var(--color-gold-border, var(--color-accent));">
            <div class="t-title-sm">Unisciti subito al Tavolo del Master</div>
            <form onsubmit="GrimorioViewSessione.quickJoinInline(event)" class="row-xs">
              <input id="adr-inline-invite" class="input-field t-mono-sm" placeholder="Incolla il codice stanza (es. GRM-ABCD)" style="flex:1;" autocomplete="off">
              <button type="submit" class="btn btn-primary btn-sm" style="min-height:44px;">Entra</button>
              <button type="button" class="btn btn-secondary btn-sm" style="min-height:44px;" onclick="window.GrimorioLive && GrimorioLive.openQrScannerModal()" aria-label="Scansiona QR">📷</button>
            </form>
            ${recentRooms.length ? `
              <div class="row-xs" style="flex-wrap:wrap;">
                ${recentRooms.map((r, i) => `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.joinRecent(${i})">⚡ ${Grimorio.escapeHtml(r.room)}</button>`).join('')}
              </div>
            ` : ''}
          </div>
        ` : `
          <div class="sub-panel row-between" style="flex-wrap:wrap;gap:8px;">
            <div class="row-xs">
              <span class="live-dot online"></span>
              <span class="t-body-sm">Stanza <strong>${Grimorio.escapeHtml(liveSess.room)}</strong></span>
            </div>
            <div class="row-xs" style="flex-wrap:wrap;gap:6px;">
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.openTradeModal()">🤝 Scambia</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.sendTableSignal('reaction')">✋ Reazione</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.sendTableSignal('question')">❓ DM</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.toggleDrawer()">Chat</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.requestRest('Riposo Breve')">Riposo</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.openLevelUp()">Liv. +1</button>
            </div>
          </div>
        `}

        ${window.GrimorioLive ? GrimorioLive.renderActiveActivitiesBlock(char) : ''}

        ${char.vitals.hp <= 0 ? `
          <div class="death-saves-live-card" role="alert">
            <div class="row-between" style="flex-wrap:wrap;gap:8px;">
              <div>
                <div class="t-label-sm c-error">0 PF — TS CONTRO LA MORTE</div>
                <div class="t-title-sm">Successi ${ds.successes || 0}/3 · Fallimenti ${ds.failures || 0}/3</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" style="min-height:44px;" onclick="GrimorioViewSessione.runDeathSave()">🎲 Tira TS Morte</button>
            </div>
          </div>
        ` : ''}

        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn ${isTable ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="GrimorioViewSessione.toggleTableMode()">
            <span class="material-symbols-outlined" style="font-size:17px">${isTable ? 'fullscreen_exit' : 'fullscreen'}</span>
            <span>${isTable ? 'Esci da Al tavolo' : 'Modalità Al tavolo'}</span>
          </button>
          <div class="row-xs">
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSessione.quickSendToMaster()">Invia al Master</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioApp.navigate('sync')">Ricevi</button>
          </div>
        </div>

        ${isMyTurn ? `
          <div class="turn-yours-banner" role="status" aria-live="polite">
            <span>⚔️ È IL TUO TURNO, ${Grimorio.escapeHtml(char.name)}!</span>
            <div class="row-xs">
              ${online ? `<button type="button" class="btn btn-primary btn-sm" onclick="GrimorioLive.sendEndTurn()">Fine Turno ⏭</button>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.resetEconomy()">Reset</button>
            </div>
          </div>
        ` : ''}

        <div class="card stack-md" style="padding:16px;">
          <div class="row-between">
            <div>
              <div class="t-title-md">${Grimorio.escapeHtml(char.name)}</div>
              <div class="t-body-sm c-muted">${Grimorio.escapeHtml(char.className || '')} Liv. ${char.level} · CA ${char.vitals.ac}</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.announceRoll('Iniziativa', ${initMod})">
              Iniz. ${Grimorio.rules.formatSigned(initMod)}
            </button>
          </div>

          <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--color-surface-container-low);">
            <div>
              <div class="t-label-sm c-muted">PUNTI FERITA</div>
              <div class="t-title-lg">${char.vitals.hp} / ${char.vitals.maxHp} ${char.vitals.tempHp > 0 ? `<span class="badge">+${char.vitals.tempHp}</span>` : ''}</div>
            </div>
            <div class="row-xs">
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.quickDeltaHp(-5)">-5</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.quickDeltaHp(-1)">-1</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSessione.quickDeltaHp(1)">+1</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSessione.quickDeltaHp(5)">+5</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
            ${[['action','Azione'],['bonus','Azione Bonus'],['reaction','Reazione'],['movement','Movimento']].map(([k,l]) => `
              <button type="button" class="btn ${turnEconomy[k] ? 'btn-primary' : 'btn-secondary'} btn-sm" aria-pressed="${turnEconomy[k]}" onclick="GrimorioViewSessione.toggleEconomy('${k}')">${turnEconomy[k] ? '✓ ' : ''}${l}</button>
            `).join('')}
          </div>

          <div class="row-sm" style="flex-wrap:wrap;gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.announceRoll('Percezione', ${Grimorio.rules.skillMod(char, 'percezione')})">Percezione ${Grimorio.rules.formatSigned(Grimorio.rules.skillMod(char, 'percezione'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.announceRoll('Furtività', ${Grimorio.rules.skillMod(char, 'furtivita')})">Furtività ${Grimorio.rules.formatSigned(Grimorio.rules.skillMod(char, 'furtivita'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.announceRoll('TS Costituzione', ${Grimorio.rules.saveMod(char, 'cos')})">TS COS ${Grimorio.rules.formatSigned(Grimorio.rules.saveMod(char, 'cos'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.openMacros()">⚙️ Tiri Rapidi (${macros.length})</button>
          </div>
          ${macros.length ? `
            <div class="row-xs" style="flex-wrap:wrap;">
              ${macros.map(m => `<button type="button" class="btn btn-primary btn-sm" onclick="Grimorio.rollDiceExpression('${Grimorio.escapeHtml(m.name)}', '${Grimorio.escapeHtml(m.expr)}')">🎲 ${Grimorio.escapeHtml(m.name)}</button>`).join('')}
            </div>
          ` : ''}
        </div>

        ${(actions.length || quickSpells.length) ? `
          <div class="card stack-sm" style="padding:14px;">
            ${actions.length ? `
              <div class="t-title-sm">⚔️ Armi &amp; Azioni 1-Tap</div>
              <div class="quick-combat-grid">
                ${actions.slice(0, 6).map(a => {
                  const atk = String(a.attackBonus || a.hitBonus || '').trim();
                  const atkLabel = atk ? (/^cd\b/i.test(atk) ? atk : `Colpire ${atk}`) : '';
                  return `
                  <div class="quick-combat-item">
                    <div style="min-width:0;"><strong class="t-body-sm">${Grimorio.escapeHtml(a.name)}</strong><div class="t-label-sm c-muted">${Grimorio.escapeHtml([atkLabel, a.damageFormula || ''].filter(Boolean).join(' · ') || 'Azione')}</div></div>
                    <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewSessione.runAction('${Grimorio.escapeHtml(a.id)}')">Tira</button>
                  </div>
                `;
                }).join('')}
              </div>
            ` : ''}
            ${quickSpells.length ? `
              <div class="t-title-sm" style="margin-top:6px;">✨ Incantesimi 1-Tap</div>
              <div class="quick-combat-grid">
                ${quickSpells.map(sp => {
                  const lvl = parseInt(sp.level, 10) || 0;
                  const slots = lvl > 0 && char.spellcasting && char.spellcasting.slots ? (char.spellcasting.slots[lvl] || []) : [];
                  const avail = slots.filter(Boolean).length;
                  return `
                    <div class="quick-combat-item">
                      <div style="min-width:0;"><strong class="t-body-sm">${Grimorio.escapeHtml(sp.name)}</strong><div class="t-label-sm c-muted">${lvl === 0 ? 'Trucchetto' : `Liv.${lvl} (${avail}/${slots.length})`}</div></div>
                      <button type="button" class="btn ${lvl === 0 || avail > 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" ${lvl > 0 && avail === 0 ? 'disabled' : ''} onclick="GrimorioViewSessione.runSpell('${Grimorio.escapeHtml(sp.id)}')">Lancia</button>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="card stack-sm" style="padding:16px;">
          <div class="t-title-md">${Grimorio.escapeHtml((pubEnc && pubEnc.encounterName) || 'Ordine di Iniziativa')}</div>
          <div class="t-body-sm c-muted">${pubEnc && pubEnc.updatedAt ? `Round ${pubEnc.round || 1} · Aggiornato ${Grimorio.formatRelativeDate(pubEnc.updatedAt)}` : 'Nessuno scontro ricevuto dal Master.'}</div>
          ${combatants.map((cb, idx) => {
            const isTurn = idx === turnIdx;
            const hpLabel = cb.hp != null ? `${cb.hp}/${cb.maxHp || '?'} PF` : (cb.hpStatus || cb.hpDescriptor || '—');
            return `
              <div class="row-between" style="padding:9px 10px;border-radius:10px;border:1px solid ${isTurn ? 'var(--color-primary)' : 'var(--color-outline-variant)'};background:${isTurn ? 'color-mix(in srgb, var(--color-primary) 12%, var(--color-surface-container-low))' : 'var(--color-surface-container-low)'};">
                <div>
                  <strong>${isTurn ? '▶ ' : ''}${Grimorio.escapeHtml(cb.name)}</strong>
                  <span class="t-body-sm c-muted"> (Init ${cb.init ?? cb.initiative ?? '—'})</span>
                </div>
                <span class="badge">${Grimorio.escapeHtml(hpLabel)}</span>
              </div>
            `;
          }).join('') || '<p class="t-body-sm c-muted">Importa un pacchetto dal Master in Sync per seguire l\'incontro.</p>'}
        </div>

        ${Grimorio.renderClassResourcesCard ? Grimorio.renderClassResourcesCard(char, { compact: true }) : ''}

        ${window.GrimorioLive ? GrimorioLive.renderPublicQuestsCard() : ''}

        ${liveMap ? `
          <div class="card stack-sm" style="padding:14px;">
            <div class="row-between">
              <div class="t-title-md">Mappa Tattica Live</div>
              <span class="t-label-sm c-muted">${liveMap.playerMoveLocked ? 'Bloccata' : 'Muovi il tuo PG'}</span>
            </div>
            <div id="android-player-bmap"></div>
          </div>
        ` : ''}

        ${inbox.length ? `
          <div class="card non-table-only stack-sm" style="padding:16px;">
            <div class="t-title-md">Fogli &amp; Indizi dal Master (${inbox.length})</div>
            ${inbox.map(h => `
              <div class="card" style="padding:10px;background:var(--color-surface-container-low);">
                <strong>${Grimorio.escapeHtml(h.title || 'Foglio dal Master')}</strong>
                <div class="t-body-sm" style="white-space:pre-wrap;margin-top:4px;">${Grimorio.escapeHtml(h.body || h.text || '')}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
    if (Grimorio.bindClassResourcesCard) {
      Grimorio.bindClassResourcesCard(root, char, () => render(root));
    }
    if (liveMap && window.GrimorioBattlemap) {
      const host = document.getElementById('android-player-bmap');
      if (host) {
        GrimorioBattlemap.render(host, liveMap, {
          mode: 'player',
          tool: 'move',
          myCharacterId: char.id,
          activeCombatantId: activeCombatant ? activeCombatant.id : null,
          onPlayerMove: (tokId, x, y) => window.GrimorioLive && GrimorioLive.requestTokenMove(tokId, x, y),
          onPing: (x, y) => window.GrimorioLive && GrimorioLive.sendMapPing(x, y)
        });
      }
    }
  }

  window.GrimorioViewSessione = {
    render,
    openLevelUp,
    quickJoinInline,
    joinRecent,
    runAction,
    runSpell,
    runDeathSave,
    openMacros,
    toggleTableMode,
    toggleEconomy,
    resetEconomy,
    quickDeltaHp,
    quickSendToMaster,
    announceRoll
  };
})();
