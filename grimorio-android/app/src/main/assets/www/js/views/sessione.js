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
    await Grimorio.applyHpChange(c, { kind: delta < 0 ? 'damage' : 'heal', amount: Math.abs(delta) });
    if (window.GrimorioLive) GrimorioLive.pushMyVitals(c);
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

    root.innerHTML = `
      <div class="stack-md">
        <div class="sub-panel row-between" style="flex-wrap:wrap;gap:8px;">
          <div class="row-xs">
            <span class="live-dot ${online ? 'online' : 'offline'}"></span>
            <span class="t-body-sm">${online ? `Stanza <strong>${Grimorio.escapeHtml(liveSess.room)}</strong>` : 'Tavolo Offline'}</span>
          </div>
          <div class="row-xs" style="flex-wrap:wrap;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="window.GrimorioLive && GrimorioLive.openConnectModal()">${online ? 'Stanza' : 'Entra Live'}</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.GrimorioLive && GrimorioLive.toggleDrawer()">Chat</button>
            ${online ? `<button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioLive.requestRest('Riposo Breve')">Riposo</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.openLevelUp()">Liv. +1</button>
          </div>
        </div>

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
            <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewSessione.resetEconomy()">Nuovo turno</button>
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
          </div>
        </div>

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
            <div class="t-title-md">Handout dal Master (${inbox.length})</div>
            ${inbox.map(h => `
              <div class="card" style="padding:10px;background:var(--color-surface-container-low);">
                <strong>${Grimorio.escapeHtml(h.title || 'Handout')}</strong>
                <div class="t-body-sm" style="white-space:pre-wrap;margin-top:4px;">${Grimorio.escapeHtml(h.text || '')}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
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
    toggleTableMode,
    toggleEconomy,
    resetEconomy,
    quickDeltaHp,
    quickSendToMaster,
    announceRoll
  };
})();
