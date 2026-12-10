/* ==========================================================================
   Grimorio — D&D 5e Rules Engine, Dice Roller, Themes, Haptics & Print Engine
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

  const THEMES = [
    { id: 'medievale', name: 'Medievale', subtitle: 'Pergamena & ceralacca', icon: 'history_edu', barColor: '#2A1910', swatches: ['#F4E6C8', '#8B1E1E', '#C28822'] },
    { id: 'dark', name: 'Dark Fantasy', subtitle: 'Notte gotica & candela', icon: 'local_fire_department', barColor: '#170D08', swatches: ['#251B14', '#D99E44', '#7A1A1A'] },
    { id: 'elfico', name: 'Elfico', subtitle: 'Bosco argentato & smeraldo', icon: 'forest', barColor: '#14261C', swatches: ['#EDF2E8', '#1F6344', '#85AD93'] },
    { id: 'arcano', name: 'Arcano', subtitle: 'Grimorio stellare & indaco', icon: 'auto_awesome', barColor: '#10152B', swatches: ['#181D36', '#A58BFF', '#E6BC65'] },
    { id: 'nanico', name: 'Nanico', subtitle: 'Forgia, pietra & rame', icon: 'hardware', barColor: '#24201E', swatches: ['#E9E1D6', '#9E4214', '#C78C56'] },
    { id: 'miniato', name: 'Codice Miniato', subtitle: 'Avorio reale, blu & oro', icon: 'crown', barColor: '#18294D', swatches: ['#FAF5E8', '#1B3F8B', '#C99628'] }
  ];

  const AVATAR_PALETTE = ['#8B1E1E', '#2B6139', '#8A5412', '#2B446E', '#5B2C4A', '#6B4226', '#4A3B28'];

  // ---------------- Rules Engine ----------------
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
    const profLevel = parseInt(char.skills?.[skillKey], 10) || 0;
    return base + profLevel * proficiencyBonus(char.level);
  }
  function passivePerception(char) { return 10 + skillMod(char, 'percezione'); }
  function initiativeMod(char) { return abilityMod(char.abilities?.des) + (parseInt(char.vitals?.initBonus, 10) || 0); }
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

  // ---------------- Helpers ----------------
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
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error("Impossibile leggere l'immagine."));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Errore nella lettura del file.'));
      reader.readAsDataURL(file);
    });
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
      return new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  // ---------------- Haptics & Theme Sync ----------------
  function haptic(kind = 'tap') {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
        window.AndroidBridge.haptic(kind);
      } else if (navigator.vibrate) {
        navigator.vibrate(kind === 'heavy' ? 28 : 12);
      }
    } catch { /* ignore */ }
  }

  function getTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (!saved || saved === 'light') return 'medievale';
    return THEMES.some(t => t.id === saved) ? saved : 'medievale';
  }

  function applyTheme(themeId) {
    const meta = THEMES.find(t => t.id === themeId) || THEMES[0];
    document.documentElement.setAttribute('data-theme', meta.id);
    localStorage.setItem(THEME_KEY, meta.id);

    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', meta.barColor);
    if (window.AndroidBridge && typeof window.AndroidBridge.setSystemBars === 'function') {
      window.AndroidBridge.setSystemBars(meta.barColor, false);
    }
    return meta;
  }

  function setTheme(themeId) {
    const meta = applyTheme(themeId);
    haptic('tap');
    showToast('Stile Applicato', `${meta.name} — ${meta.subtitle}`, meta.icon, false);
    if (window.GrimorioApp) window.GrimorioApp.onThemeChanged();
  }

  // ---------------- Toast & Dice Engine (with Session History) ----------------
  let toastTimer = null;
  const rollHistory = [];

  function pushRollHistory(label, text) {
    rollHistory.unshift({
      label,
      text,
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    });
    if (rollHistory.length > 25) rollHistory.pop();
  }

  function getRollHistory() { return [...rollHistory]; }
  function clearRollHistory() { rollHistory.length = 0; }

  function showToast(label, result, icon = 'casino', mono = true) {
    const el = document.getElementById('grimorio-toast');
    if (!el) return;
    document.getElementById('toast-icon').textContent = icon;
    document.getElementById('toast-label').textContent = String(label || '').toUpperCase();
    const resEl = document.getElementById('toast-result');
    resEl.className = mono ? 't-mono-lg' : 't-body-md';
    resEl.textContent = result;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5200);
  }

  function hideToast() {
    const el = document.getElementById('grimorio-toast');
    if (el) el.hidden = true;
  }

  function rollD20(label, mod = 0, mode = 'normal') {
    const m = parseInt(mod, 10) || 0;
    const r1 = Math.floor(Math.random() * 20) + 1;
    let d20 = r1;
    let modeNote = '';
    if (mode === 'adv' || mode === 'dis') {
      const r2 = Math.floor(Math.random() * 20) + 1;
      d20 = mode === 'adv' ? Math.max(r1, r2) : Math.min(r1, r2);
      modeNote = ` [${r1},${r2}]`;
    }
    const total = d20 + m;
    const sign = m >= 0 ? '+' : '-';
    let suffix = '';
    if (d20 === 20) suffix = ' • Critico!';
    else if (d20 === 1) suffix = ' • Fallimento!';
    const text = m === 0
      ? `${d20}${modeNote}${suffix}`
      : `${d20}${modeNote} ${sign} ${Math.abs(m)} = ${total}${suffix}`;
    haptic(d20 === 20 || d20 === 1 ? 'heavy' : 'tap');
    pushRollHistory(label, text);
    showToast(label, text, 'casino', true);
    return { d20, total, text };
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
    haptic('tap');
    pushRollHistory(label, detail);
    showToast(label, detail, 'casino', true);
    return { rolls, total: sum, detail };
  }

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

  // ---------------- Shared Rest Logic ----------------
  async function triggerRest(kind, character, onAfter = null) {
    if (!character) return;
    if (kind === 'Riposo Lungo') {
      character.vitals.hp = character.vitals.maxHp;
      Object.keys(character.spellcasting.slots).forEach(lvl => {
        character.spellcasting.slots[lvl] = character.spellcasting.slots[lvl].map(() => true);
      });
      const saved = await GrimorioDB.saveCharacter(character);
      haptic('heavy');
      showToast('Riposo Lungo', 'PF e tutti gli slot incantesimo ripristinati', 'bedtime', false);
      if (typeof onAfter === 'function') onAfter(saved);
    } else {
      const dieMatch = String(character.hitDice || '1d8').match(/d(\d+)/i);
      const dieSides = dieMatch ? parseInt(dieMatch[1], 10) : 8;
      const conMod = abilityMod(character.abilities?.cos);
      if (character.vitals.hp < character.vitals.maxHp) {
        const roll = Math.floor(Math.random() * dieSides) + 1;
        const heal = Math.max(1, roll + conMod);
        character.vitals.hp = Math.min(character.vitals.maxHp, character.vitals.hp + heal);
        const saved = await GrimorioDB.saveCharacter(character);
        haptic('tap');
        showToast('Riposo Breve', `1d${dieSides}${formatSigned(conMod)}: +${heal} PF (${saved.vitals.hp}/${saved.vitals.maxHp})`, 'wb_sunny', false);
        if (typeof onAfter === 'function') onAfter(saved);
      } else {
        showToast('Riposo Breve', 'Riposo breve completato • PF già al massimo', 'wb_sunny', false);
        if (typeof onAfter === 'function') onAfter(character);
      }
    }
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
        haptic('heavy');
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
        <p class="t-body-md c-muted" style="max-width:480px;">
          Non ci sono ancora schede salvate nel database locale. Crea il tuo primo personaggio D&amp;D 5e oppure importa un backup JSON da Grimorio Web.
        </p>
        <div class="row-wrap" style="justify-content:center; margin-top:6px;">
          <button type="button" id="empty-create-btn" class="btn btn-primary">
            <span class="material-symbols-outlined" aria-hidden="true">person_add</span>
            <span>Crea la prima Scheda</span>
          </button>
          <button type="button" id="empty-import-btn" class="btn btn-secondary">
            <span class="material-symbols-outlined" aria-hidden="true">upload_file</span>
            <span>Importa JSON</span>
          </button>
        </div>
      </section>
    `;
    document.getElementById('empty-create-btn').addEventListener('click', () => {
      GrimorioApp.openCreateCharacterModal(onCreated);
    });
    document.getElementById('empty-import-btn').addEventListener('click', () => {
      triggerJsonImport(() => {
        if (typeof onCreated === 'function') onCreated();
        else GrimorioApp.refreshCurrentView();
      });
    });
  }

  // ---------------- Per-Page A4 Print / PDF Engine ----------------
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
    const subParts = [c.race || 'Razza —', c.className ? (c.subclass ? `${c.className} (${c.subclass})` : c.className) : 'Classe —', c.alignment ? `Allineamento: ${c.alignment}` : ''].filter(Boolean);
    const typeLabels = { azione: 'Azione', bonus: 'Azione Bonus', reazione: 'Reazione' };

    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, c.name, subParts.join(' • '), themeMeta)}
        <div class="print-grid-vitals">
          <div class="print-card stack-xs"><span class="t-label-sm c-muted">PUNTI FERITA</span><span class="t-mono-lg ${hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp} / ${c.vitals.maxHp}</span></div>
          <div class="print-card stack-xs"><span class="t-label-sm c-muted">CLASSE ARMATURA</span><span class="t-mono-lg c-surface">${c.vitals.ac}</span><span class="t-body-sm c-muted">${escapeHtml(c.vitals.acDesc || 'Base')}</span></div>
          <div class="print-card stack-xs"><span class="t-label-sm c-muted">INIZIATIVA</span><span class="t-mono-lg c-primary">${formatSigned(initMod)}</span><span class="t-body-sm c-muted">Vel. ${escapeHtml(c.vitals.speed || '9 m')}</span></div>
          <div class="print-card stack-xs"><span class="t-label-sm c-muted">COMPETENZA</span><span class="t-mono-lg c-primary">+${prof}</span><span class="t-body-sm c-muted">${c.vitals.inspiration ? '★ Ispirazione' : 'Ispirazione: No'}</span></div>
          <div class="print-card stack-xs"><span class="t-label-sm c-muted">PERCEZ. PASSIVA</span><span class="t-mono-lg c-surface">${pp}</span></div>
        </div>
        <div class="print-grid-main">
          <div class="stack-md">
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">CARATTERISTICHE</div>
              <div class="abilities-grid">
                ${ABILITIES_META.map(a => `<div class="ability-tile" style="min-height:66px;padding:6px 4px;"><span class="t-label-sm c-muted">${a.short}</span><span class="t-mono-md c-primary">${formatSigned(abilityMod(c.abilities[a.key]))}</span><span class="ability-score-badge t-mono-sm">${c.abilities[a.key]}</span></div>`).join('')}
              </div>
            </div>
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">TIRI SALVEZZA</div>
              <table class="print-table">${ABILITIES_META.map(a => `<tr><td class="t-body-sm">${c.saveProfs[a.key] ? `<strong>● ${a.name}</strong>` : `○ ${a.name}`}</td><td class="t-mono-sm c-primary" style="text-align:right;">${formatSigned(saveMod(c, a.key))}</td></tr>`).join('')}</table>
            </div>
          </div>
          <div class="print-card stack-sm">
            <div class="t-label-lg c-primary">ABILITÀ (18)</div>
            <table class="print-table">${SKILLS_META.map(s => { const l = parseInt(c.skills[s.key], 10) || 0; return `<tr><td class="t-body-sm">${l === 2 ? '★ ' : l === 1 ? '● ' : '○ '}${l > 0 ? `<strong>${s.name}</strong>` : s.name} <span class="t-label-sm c-muted">${s.statShort}</span></td><td class="t-mono-sm" style="text-align:right;">${formatSigned(skillMod(c, s.key))}</td></tr>`; }).join('')}</table>
          </div>
          <div class="stack-md">
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">AZIONI (${(c.actions || []).length})</div>
              ${(c.actions || []).length ? `<table class="print-table">${c.actions.map(a => `<tr><td><strong>${escapeHtml(a.name)}</strong> (${escapeHtml(a.attackBonus || typeLabels[a.type] || '')})<div class="t-body-sm c-muted">${escapeHtml([a.damageFormula, a.range, a.description].filter(Boolean).join(' • '))}</div></td></tr>`).join('')}</table>` : '<p class="t-body-sm c-muted">Nessuna azione.</p>'}
            </div>
            <div class="print-card stack-sm">
              <div class="t-label-lg c-primary">PRIVILEGI (${(c.features || []).length})</div>
              ${(c.features || []).length ? `<table class="print-table">${c.features.map(f => `<tr><td><strong>${escapeHtml(f.name)}</strong>${f.source ? ` (${escapeHtml(f.source)})` : ''}<div class="t-body-sm c-muted">${escapeHtml(f.description)}</div></td></tr>`).join('')}</table>` : '<p class="t-body-sm c-muted">Nessun privilegio.</p>'}
            </div>
          </div>
        </div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — SCHEDA PERSONAGGIO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintIncantesimi(c, themeMeta) {
    const sorted = [...(c.spells || [])].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'it'));
    const activeLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(l => (c.spellcasting?.slots?.[l] || []).length > 0);
    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Lista Incantesimi', `CD ${spellDC(c)} • Attacco ${formatSigned(spellAttack(c))}`, themeMeta)}
        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">SLOT INCANTESIMO</div>
          <div class="row-wrap">${activeLevels.length ? activeLevels.map(lvl => { const arr = c.spellcasting.slots[lvl]; return `<span class="tag tag-primary-soft t-mono-sm">${lvl}° Liv (${arr.filter(Boolean).length}/${arr.length}): ${arr.map(x => x ? '■' : '□').join(' ')}</span>`; }).join('') : '<span class="t-body-sm c-muted">Nessuno slot configurato.</span>'}</div>
        </div>
        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">ELENCO INCANTESIMI (${sorted.length})</div>
          ${sorted.length ? `<table class="print-table"><tbody>${sorted.map(s => `<tr><td class="t-mono-sm c-primary" style="width:76px;">${s.level === 0 ? 'Trucchetto' : `${s.level}° Liv`}</td><td><strong>${escapeHtml(s.name)}</strong><div class="t-body-sm c-muted">${escapeHtml([s.school, s.castTime, s.range, s.components, s.duration].filter(Boolean).join(' • '))}</div><div class="t-body-sm">${escapeHtml(s.description)}</div></td></tr>`).join('')}</tbody></table>` : '<p class="t-body-sm c-muted">Nessun incantesimo.</p>'}
        </div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — INCANTESIMI • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintInventario(c, themeMeta) {
    const items = c.inventory || [];
    const totalKg = Math.round(items.reduce((s, it) => s + (parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1), 0) * 10) / 10;
    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Inventario ed Equipaggiamento', `${c.coins.mo} MO • ${c.coins.ma} MA • ${c.coins.mr} MR • Carico ${totalKg}/${carryCapacityKg(c)} kg`, themeMeta)}
        <div class="print-card stack-sm">
          <div class="t-label-lg c-primary">OGGETTI (${items.length})</div>
          ${items.length ? `<table class="print-table"><tbody>${items.map(it => `<tr><td><strong>${escapeHtml(it.name)}</strong> ${it.equipped ? '(Equip.)' : ''} ${it.attuned ? '(Sintonia)' : ''}<div class="t-body-sm c-muted">${escapeHtml([it.props, it.description].filter(Boolean).join(' • '))}</div></td><td class="t-mono-sm" style="width:55px;text-align:center;">×${it.qty || 1}</td><td class="t-mono-sm" style="width:70px;text-align:right;">${Math.round((parseFloat(it.unitWeight) || 0) * (parseInt(it.qty, 10) || 1) * 10) / 10} kg</td></tr>`).join('')}</tbody></table>` : '<p class="t-body-sm c-muted">Inventario vuoto.</p>'}
        </div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — INVENTARIO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintDiario(c, themeMeta) {
    const entries = c.journal || [];
    return `
      <section class="print-page-sheet">
        ${printCharHeader(c, 'Diario di Sessione', `${entries.length} voci annotate`, themeMeta)}
        ${entries.length ? entries.map(e => `<article class="print-card stack-xs"><div class="row-between"><strong>${escapeHtml(e.title)}</strong><span class="t-body-sm c-muted">${escapeHtml(e.dateLabel || '')}</span></div><p class="t-body-sm" style="white-space:pre-line;">${escapeHtml(e.body)}</p>${(e.clues || []).map(cl => `<div class="t-body-sm">${cl.done ? '☑' : '☐'} ${escapeHtml(cl.text)}</div>`).join('')}${e.note ? `<div class="t-body-sm c-muted"><em>Nota: ${escapeHtml(e.note)}</em></div>` : ''}</article>`).join('') : '<div class="print-card"><p class="t-body-sm c-muted">Nessuna voce nel diario.</p></div>'}
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — DIARIO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintParty(party, chars, themeMeta) {
    const byId = new Map(chars.map(c => [c.id, c]));
    const members = (party.memberIds || []).map(id => byId.get(id)).filter(Boolean);
    return `
      <section class="print-page-sheet">
        <header class="print-card row-between"><div><h1 class="t-headline-lg">Panoramica del Party</h1><p class="t-body-sm c-muted">${members.length} Avventurieri • Cassa Comune: ${party.commonGold || 0} MO • Marcia: ${escapeHtml(party.marchOrder || '—')}</p></div><div class="t-label-sm c-primary">GRIMORIO 5E</div></header>
        <div class="print-grid-2">${members.map(m => `<article class="print-card stack-xs"><div class="row-between"><strong>${escapeHtml(m.name)}</strong><span class="t-mono-sm">${m.vitals.hp}/${m.vitals.maxHp} PF</span></div><div class="t-body-sm c-muted">CA ${m.vitals.ac} • Perc. ${passivePerception(m)} • Iniz. ${formatSigned(initiativeMod(m))} • CD ${spellDC(m)}</div></article>`).join('')}</div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — PARTY • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintCombattimento(combat, chars, themeMeta) {
    const byId = new Map(chars.map(c => [c.id, c]));
    const list = combat.combatants || [];
    return `
      <section class="print-page-sheet">
        <header class="print-card row-between"><div><h1 class="t-headline-lg">${escapeHtml(combat.encounterName || 'Scontro')}</h1><p class="t-body-sm c-muted">Round ${combat.round || 1} • ${list.length} combattenti</p></div><div class="t-label-sm c-primary">GRIMORIO 5E</div></header>
        <div class="print-card"><table class="print-table"><tbody>${list.map((c, idx) => { const ch = c.characterId ? byId.get(c.characterId) : null; const hp = ch ? `${ch.vitals.hp}/${ch.vitals.maxHp}` : `${c.hp}/${c.maxHp}`; const ac = ch ? ch.vitals.ac : c.ac; return `<tr><td class="t-mono-sm c-primary" style="width:44px;">${c.init}</td><td>${idx === combat.activeTurn ? '▶ ' : ''}<strong>${escapeHtml(c.name)}</strong></td><td class="t-mono-sm" style="width:60px;">CA ${ac}</td><td class="t-mono-sm" style="width:80px;text-align:right;">${hp} PF</td></tr>`; }).join('')}</tbody></table></div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — COMBATTIMENTO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  function buildPrintArchivio(chars, themeMeta) {
    return `
      <section class="print-page-sheet">
        <header class="print-card row-between"><div><h1 class="t-headline-lg">Archivio Schede</h1><p class="t-body-sm c-muted">${chars.length} schede salvate</p></div><div class="t-label-sm c-primary">GRIMORIO 5E</div></header>
        <div class="print-card"><table class="print-table"><tbody>${chars.map(c => `<tr><td><strong>${escapeHtml(c.name)}</strong><div class="t-body-sm c-muted">${escapeHtml([c.race, c.className].filter(Boolean).join(' • '))}</div></td><td class="t-mono-sm">Liv. ${c.level}</td><td class="t-mono-sm">${c.vitals.hp}/${c.vitals.maxHp} PF</td><td class="t-mono-sm">CA ${c.vitals.ac}</td></tr>`).join('')}</tbody></table></div>
        <footer class="print-footer-note">GRIMORIO 5E ANDROID — ARCHIVIO • STILE ${escapeHtml(themeMeta.name.toUpperCase())}</footer>
      </section>
    `;
  }

  async function printPage(pageId = 'scheda') {
    const themeMeta = THEMES.find(t => t.id === getTheme()) || THEMES[0];
    let html = '';
    let docTitle = 'Grimorio — Stampa';

    if (pageId === 'archivio') {
      const chars = await GrimorioDB.getAllCharacters();
      if (!chars.length) { showToast('Archivio Vuoto', 'Crea almeno una scheda prima di stampare', 'print', false); return; }
      html = buildPrintArchivio(chars, themeMeta);
      docTitle = 'Archivio Schede — Grimorio';
    } else if (pageId === 'party') {
      const [chars, party] = await Promise.all([GrimorioDB.getAllCharacters(), GrimorioDB.getPartyConfig()]);
      if (!(party.memberIds || []).length) { showToast('Party Vuoto', 'Aggiungi membri al party prima di stampare', 'print', false); return; }
      html = buildPrintParty(party, chars, themeMeta);
      docTitle = 'Panoramica del Party — Grimorio';
    } else if (pageId === 'combattimento') {
      const [chars, combat] = await Promise.all([GrimorioDB.getAllCharacters(), GrimorioDB.getCombatState()]);
      if (!(combat.combatants || []).length) { showToast('Scontro Vuoto', 'Aggiungi almeno un combattente prima di stampare', 'print', false); return; }
      html = buildPrintCombattimento(combat, chars, themeMeta);
      docTitle = `${combat.encounterName || 'Combattimento'} — Grimorio`;
    } else {
      const c = await GrimorioDB.getActiveCharacter();
      if (!c) { showToast('Nessuna Scheda', 'Crea o seleziona una scheda prima di stampare', 'print', false); return; }
      if (pageId === 'incantesimi') { html = buildPrintIncantesimi(c, themeMeta); docTitle = `${c.name} — Incantesimi`; }
      else if (pageId === 'inventario') { html = buildPrintInventario(c, themeMeta); docTitle = `${c.name} — Inventario`; }
      else if (pageId === 'diario') { html = buildPrintDiario(c, themeMeta); docTitle = `${c.name} — Diario`; }
      else { html = buildPrintScheda(c, themeMeta); docTitle = `${c.name} — Scheda`; }
    }

    const container = document.getElementById('grimorio-print-doc');
    container.innerHTML = html;

    if (window.AndroidBridge && typeof window.AndroidBridge.printDocument === 'function') {
      setTimeout(() => window.AndroidBridge.printDocument(docTitle), 60);
    } else {
      const prevTitle = document.title;
      document.title = docTitle;
      const cleanup = () => { document.title = prevTitle; window.removeEventListener('afterprint', cleanup); };
      window.addEventListener('afterprint', cleanup);
      setTimeout(() => window.print(), 60);
    }
  }

  applyTheme(getTheme());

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
    hpColorClass,
    hpBarClass,
    haptic,
    getTheme,
    setTheme,
    showToast,
    hideToast,
    rollD20,
    rollFormula,
    rollDiceExpression,
    getRollHistory,
    clearRollHistory,
    triggerRest,
    triggerJsonImport,
    renderNoCharacterState,
    printPage
  };
})();
