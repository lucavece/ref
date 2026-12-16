/* ==========================================================================
   Grimorio Android — Note DM (Ricerca, Filtri, Campagna), Tabelle & Timer
   ========================================================================== */

(function () {
  let genName = '';
  let timerSec = 0;
  let timerId = null;
  let searchQ = '';
  let catFilter = 'tutte';
  let showAllCamps = false;

  function setSearch(v) { searchQ = v; render(document.getElementById('view-root')); }
  function setCat(v) { catFilter = v; render(document.getElementById('view-root')); }
  function toggleAllCamps(v) { showAllCamps = !!v; render(document.getElementById('view-root')); }

  function toggleTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    else {
      timerId = setInterval(() => {
        timerSec++;
        const el = document.getElementById('android-dm-timer');
        if (el) el.textContent = '⏱ ' + formatSec(timerSec);
      }, 1000);
    }
    render(document.getElementById('view-root'));
  }

  function formatSec(s) {
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${h}:${m}:${sec}`;
  }

  async function saveNote(e) {
    e.preventDefault();
    await GrimorioDB.saveDmRecord({
      id: 'dmn_' + Date.now().toString(36),
      type: 'dmNote',
      campaignId: await GrimorioDB.getActiveCampaignId(),
      title: document.getElementById('adn-title').value.trim(),
      category: document.getElementById('adn-cat').value,
      content: document.getElementById('adn-content').value.trim(),
      status: 'open'
    });
    render(document.getElementById('view-root'));
  }

  async function toggleStatus(id) {
    const rec = await GrimorioDB.getDmRecord(id);
    if (!rec) return;
    rec.status = rec.status === 'resolved' ? 'open' : 'resolved';
    await GrimorioDB.saveDmRecord(rec);
    render(document.getElementById('view-root'));
  }

  async function deleteNote(id) {
    await GrimorioDB.deleteDmRecord(id);
    render(document.getElementById('view-root'));
  }

  async function rollTable(id) {
    const tbl = await GrimorioDB.getDmRecord(id);
    if (!tbl || !tbl.entries || !tbl.entries.length) return;
    const idx = Math.floor(Math.random() * tbl.entries.length);
    Grimorio.showToast(tbl.name, `(#${idx + 1}) ${tbl.entries[idx]}`, 'casino', true);
  }

  function makeName() {
    const k = document.getElementById('android-name-kind')?.value || 'human';
    genName = GrimorioDM.generateName(k);
    render(document.getElementById('view-root'));
  }

  async function render(root) {
    if (!root) return;
    await GrimorioDM.ensureDefaultRandomTables();
    const [notes, tables, activeCampId] = await Promise.all([
      GrimorioDB.getDmRecordsByType('dmNote'),
      GrimorioDB.getDmRecordsByType('randomTable'),
      GrimorioDB.getActiveCampaignId()
    ]);

    const ql = searchQ.toLowerCase().trim();
    const filtered = notes.filter(n => {
      const campOk = showAllCamps || !n.campaignId || !activeCampId || n.campaignId === activeCampId;
      const catOk = catFilter === 'tutte' || n.category === catFilter;
      const qOk = !ql || `${n.title} ${n.content} ${n.tags || ''}`.toLowerCase().includes(ql);
      return campOk && catOk && qOk;
    });

    root.innerHTML = `
      <div class="stack-md">
        <div class="card row-between" style="padding:12px 14px;">
          <span class="badge" id="android-dm-timer">⏱ ${formatSec(timerSec)}</span>
          <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmNote.toggleTimer()">${timerId ? 'Pausa Timer' : 'Avvia Timer'}</button>
        </div>

        <form class="card stack-sm" style="padding:14px;" onsubmit="GrimorioViewDmNote.saveNote(event)">
          <div class="t-title-md">Nuova Nota Segreta DM</div>
          <input id="adn-title" required class="input-field" placeholder="Titolo nota, gancio o checklist" />
          <select id="adn-cat" class="input-field">
            <option value="sessione">Sessione</option>
            <option value="luogo">Luogo</option>
            <option value="png">PNG</option>
            <option value="fazione">Fazione</option>
            <option value="gancio">Gancio di Trama</option>
            <option value="checklist">Checklist Prep</option>
          </select>
          <textarea id="adn-content" rows="2" required class="textarea-field" placeholder="Contenuto segreto (mai inviato ai giocatori)..."></textarea>
          <button type="submit" class="btn btn-primary btn-sm">Salva Nota</button>
        </form>

        <div class="card stack-sm" style="padding:14px;">
          <div class="t-title-md">Strumenti Rapidi</div>
          <div class="row-sm">
            <select id="android-name-kind" class="input-field" style="flex:1;">
              <option value="human">Nome Umano</option>
              <option value="elf">Nome Elfo</option>
              <option value="dwarf">Nome Nano</option>
              <option value="orc">Nome Orco</option>
              <option value="tavern">Taverna</option>
              <option value="place">Luogo</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioViewDmNote.makeName()">Genera</button>
          </div>
          ${genName ? `<div class="t-title-md">✨ ${Grimorio.escapeHtml(genName)}</div>` : ''}
          ${tables.map(t => `
            <div class="row-between" style="padding:6px 8px;border-radius:8px;background:var(--color-surface-container-low);">
              <span class="t-body-sm"><strong>${Grimorio.escapeHtml(t.name)}</strong></span>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmNote.rollTable('${Grimorio.escapeHtml(t.id)}')">Tira</button>
            </div>
          `).join('')}
        </div>

        <div class="card stack-sm" style="padding:14px;">
          <div class="t-title-md">Note DM (${filtered.length})</div>
          <div class="row-sm" style="gap:6px;flex-wrap:wrap;align-items:center;">
            <input type="text" class="input-field" style="flex:1;min-width:140px;" placeholder="Cerca nelle note..." value="${Grimorio.escapeHtml(searchQ)}" oninput="GrimorioViewDmNote.setSearch(this.value)" />
            <select class="input-field" style="width:auto;" onchange="GrimorioViewDmNote.setCat(this.value)">
              ${['tutte','sessione','luogo','png','fazione','gancio','checklist'].map(c => `<option value="${c}" ${catFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <label class="row-xs t-body-sm"><input type="checkbox" ${showAllCamps ? 'checked' : ''} onchange="GrimorioViewDmNote.toggleAllCamps(this.checked)" /> Tutte</label>
          </div>
          <div class="stack-sm">
            ${filtered.map(n => `
              <div class="dm-secret-box">
                <div class="row-between" style="gap:6px;flex-wrap:wrap;">
                  <div>
                    <span class="badge">${Grimorio.escapeHtml(n.category || 'nota')}</span>
                    <strong style="${n.status === 'resolved' ? 'text-decoration:line-through;' : ''}"> ${Grimorio.escapeHtml(n.title)}</strong>
                  </div>
                  <div class="row-xs">
                    <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmNote.toggleStatus('${Grimorio.escapeHtml(n.id)}')">${n.status === 'resolved' ? 'Riapri' : '✓'}</button>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioViewDmNote.deleteNote('${Grimorio.escapeHtml(n.id)}')">✕</button>
                  </div>
                </div>
                <div class="t-body-sm" style="margin-top:4px;white-space:pre-wrap;">${Grimorio.escapeHtml(n.content || '')}</div>
              </div>
            `).join('') || '<p class="c-muted">Nessuna nota DM trovata.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  window.GrimorioViewDmNote = {
    render, setSearch, setCat, toggleAllCamps,
    toggleTimer, saveNote, toggleStatus, deleteNote, rollTable, makeName
  };
})();
