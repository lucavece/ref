/* ==========================================================================
   Grimorio — D&D 5e Rules Engine, Dice Roller, Themes, Haptics & Print Engine
   ========================================================================== */

(function () {
  const THEME_KEY = 'grimorio_theme';
  const SFX_KEY = 'grimorio_sfx_enabled';
  const KEEP_SCREEN_KEY = 'grimorio_keep_screen_on';
  const ROLL_HISTORY_KEY = 'grimorio_roll_history_v1';

  const CONDITIONS_SRD = {
    'Accecato': 'Fallisce automaticamente qualsiasi prova che richieda la vista. I tiri per colpire contro la creatura hanno vantaggio; i suoi attacchi hanno svantaggio.',
    'Affascinato': 'Non può attaccare l’incantatore né bersagliarlo con effetti nocivi. L’incantatore ha vantaggio alle prove sociali di Carisma.',
    'Afferrato': 'Velocità 0, nessun bonus alla velocità. Termina se chi afferra è incapacitato o la creatura viene allontanata dalla portata.',
    'Assordato': 'Non può sentire e fallisce automaticamente qualsiasi prova che richieda l’udito.',
    'Avvelenato': 'Svantaggio ai tiri per colpire e alle prove di caratteristica.',
    'Concentrazione': 'Richiede concentrazione attiva. Se subisci danni effettua un TS Costituzione con CD = max(10, metà del danno).',
    'Incapacitato': 'Non può effettuare azioni né reazioni.',
    'Invisibile': 'Impossibile da vedere senza magia o sensi speciali. Ha vantaggio agli attacchi; gli attacchi contro di essa hanno svantaggio.',
    'Paralizzato': 'Incapacitato, immobile. Fallisce automaticamente TS FOR/DES. Gli attacchi entro 1,5 m che colpiscono sono critici.',
    'Pietrificato': 'Trasformato in pietra (peso ×10), incapacitato, resistenza a tutti i danni, immune a veleni e malattie.',
    'Privo di Sensi': 'Incapacitato, cade prono e lascia ciò che tiene. Fallisce TS FOR/DES; i colpi entro 1,5 m sono critici.',
    'Prono': 'Può solo strisciare. Ha svantaggio agli attacchi; attacchi contro di esso entro 1,5 m hanno vantaggio, a distanza svantaggio.',
    'Spaventato': 'Svantaggio a prove e attacchi finché la fonte della paura è visibile; non può avvicinarsi volontariamente ad essa.',
    'Stordito': 'Incapacitato, immobile, parla a fatica. Fallisce TS FOR/DES; gli attacchi contro di esso hanno vantaggio.',
    'Trattenuto': 'Velocità 0. Attacchi contro di esso hanno vantaggio; i suoi attacchi e TS Destrezza hanno svantaggio.'
  };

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

  // ---------------- Haptics, Keep Screen On, Audio SFX & SVG ----------------
  function haptic(kind = 'tap') {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
        window.AndroidBridge.haptic(kind);
      } else if (navigator.vibrate) {
        if (kind === 'crit') navigator.vibrate([18, 40, 26]);
        else if (kind === 'alert') navigator.vibrate([32, 35, 32]);
        else navigator.vibrate(kind === 'heavy' ? 28 : 12);
      }
    } catch { /* ignore */ }
  }

  function isKeepScreenOn() {
    return localStorage.getItem(KEEP_SCREEN_KEY) === '1';
  }

  function applyKeepScreenOn(enabled) {
    localStorage.setItem(KEEP_SCREEN_KEY, enabled ? '1' : '0');
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === 'function') {
        window.AndroidBridge.setKeepScreenOn(!!enabled);
      }
    } catch { /* ignore */ }
  }

  function toggleKeepScreenOn() {
    const next = !isKeepScreenOn();
    applyKeepScreenOn(next);
    haptic('tap');
    showToast('Schermo al Tavolo', next ? 'Schermo sempre acceso attivato' : 'Spegnimento automatico ripristinato', next ? 'light_mode' : 'bedtime', false);
    if (window.GrimorioApp) window.GrimorioApp.renderShell();
    return next;
  }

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
    return `<svg class="die-svg" viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">${shapes[s] || shapes[20]}</svg>`;
  }

  function acShieldSvg(acVal) {
    return `
      <div class="ac-shield-wrap" aria-label="Classe Armatura ${acVal}">
        <svg class="ac-shield-svg" viewBox="0 0 64 72" width="52" height="58" aria-hidden="true">
          <path d="M32 3 L58 13 V34 C58 51 46 62 32 69 C18 62 6 51 6 34 V13 Z" fill="var(--color-surface-container-low)" stroke="var(--color-gold-border)" stroke-width="2.5"/>
          <path d="M32 8 L53 16 V33 C53 47 43 57 32 63 C21 57 11 47 11 33 V16 Z" fill="none" stroke="var(--color-primary)" stroke-width="1.3" opacity="0.55"/>
        </svg>
        <span class="ac-shield-val t-mono-lg c-surface">${acVal}</span>
      </div>
    `;
  }

  let audioCtx = null;
  function isSfxEnabled() {
    const raw = localStorage.getItem(SFX_KEY);
    return raw === null ? true : raw === '1';
  }
  function toggleSfx() {
    const next = !isSfxEnabled();
    localStorage.setItem(SFX_KEY, next ? '1' : '0');
    if (next) sfx.slot();
    showToast('Audio Procedurale', next ? 'Effetti sonori attivati' : 'Audio silenziato', next ? 'volume_up' : 'volume_off', false);
    if (window.GrimorioApp) window.GrimorioApp.renderShell();
    return next;
  }
  function getAudioCtx() {
    if (!isSfxEnabled()) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function playTone(freq, duration = 0.09, type = 'triangle', gainPeak = 0.055, delay = 0) {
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
    } catch { /* ignore */ }
  }
  const sfx = {
    dice() { playTone(210, 0.045, 'triangle', 0.05, 0); playTone(310, 0.04, 'triangle', 0.045, 0.05); playTone(260, 0.055, 'sine', 0.05, 0.1); },
    crit() { playTone(523.25, 0.12, 'triangle', 0.06, 0.04); playTone(659.25, 0.14, 'triangle', 0.06, 0.12); playTone(783.99, 0.22, 'sine', 0.07, 0.2); },
    fumble() { playTone(196, 0.14, 'sawtooth', 0.04, 0.04); playTone(146.8, 0.24, 'triangle', 0.05, 0.14); },
    slot() { playTone(587.3, 0.09, 'sine', 0.045, 0); playTone(880, 0.14, 'sine', 0.04, 0.05); },
    coin() { playTone(1318, 0.06, 'sine', 0.04, 0); playTone(1760, 0.1, 'sine', 0.04, 0.05); },
    round() { playTone(220, 0.22, 'triangle', 0.055, 0); playTone(330, 0.2, 'sine', 0.04, 0.05); },
    heal() { playTone(440, 0.1, 'sine', 0.045, 0); playTone(554.37, 0.15, 'sine', 0.045, 0.07); },
    damage() { playTone(135, 0.12, 'sawtooth', 0.045, 0); }
  };

  function resolveConditionRule(rawName) {
    const clean = String(rawName || '').trim();
    if (!clean) return null;
    if (/conc\.?|concentrazione/i.test(clean)) return { name: 'Concentrazione', desc: CONDITIONS_SRD['Concentrazione'] };
    const key = Object.keys(CONDITIONS_SRD).find(k => clean.toLowerCase().includes(k.toLowerCase()));
    if (key) return { name: key, desc: CONDITIONS_SRD[key] };
    return { name: clean, desc: 'Condizione personalizzata attiva sul personaggio.' };
  }

  function openConditionInfo(name) {
    const info = resolveConditionRule(name);
    if (!info || !window.GrimorioApp) return;
    GrimorioApp.openSheet(`
      <div class="row-between">
        <div class="row-sm">
          <span class="material-symbols-outlined c-warning">info</span>
          <h2 class="t-headline-md c-surface">${escapeHtml(info.name)}</h2>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="sub-panel">
        <div class="t-label-sm c-primary" style="margin-bottom:6px;">EFFETTI NEL GIOCO (D&amp;D 5E)</div>
        <p class="t-body-md c-surface" style="line-height:1.55;">${escapeHtml(info.desc)}</p>
      </div>
      <button type="button" class="btn btn-primary btn-full" onclick="GrimorioApp.closeSheet()">Ho capito</button>
    `);
  }

  function spawnFloatDelta(anchorEl, delta) {
    const n = parseInt(delta, 10);
    if (!anchorEl || !n) return;
    const rect = anchorEl.getBoundingClientRect();
    const badge = document.createElement('div');
    badge.className = `hp-float-delta ${n > 0 ? 'heal' : 'dmg'} t-mono-md`;
    badge.textContent = n > 0 ? `+${n} PF` : `${n} PF`;
    badge.style.left = `${rect.left + rect.width / 2}px`;
    badge.style.top = `${Math.max(48, rect.top + 8)}px`;
    document.body.appendChild(badge);
    setTimeout(() => badge.remove(), 950);
  }

  function hasConcentration(character) {
    return (character?.conditions || []).some(c => /conc\.?|concentrazione/i.test(c));
  }

  function applyHpChange(character, { kind = 'damage', amount = 0, half = false }) {
    const raw = Math.max(0, parseInt(amount, 10) || 0);
    if (!character || raw === 0) return { effectiveDelta: 0, concentrationDC: null };
    if (kind === 'temp') {
      character.vitals.tempHp = raw;
      sfx.slot();
      haptic('tap');
      return { effectiveDelta: 0, tempSet: raw, concentrationDC: null };
    }
    if (kind === 'heal') {
      const before = character.vitals.hp;
      character.vitals.hp = Math.min(character.vitals.maxHp, before + raw);
      if (character.vitals.hp > 0) character.deathSaves = { successes: 0, failures: 0 };
      sfx.heal();
      haptic('tap');
      return { effectiveDelta: character.vitals.hp - before, concentrationDC: null };
    }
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
    haptic(character.vitals.hp === 0 ? 'alert' : 'tap');
    const concDC = (dmg > 0 && hasConcentration(character)) ? Math.max(10, Math.floor(dmg / 2)) : null;
    return { effectiveDelta: character.vitals.hp - before, totalDamage: dmg, tempAbsorbed, concentrationDC: concDC };
  }

  function openConcentrationPrompt(character, dc, onUpdated) {
    if (!window.GrimorioApp) return;
    const conSave = saveMod(character, 'cos');
    GrimorioApp.openSheet(`
      <div class="row-between">
        <div class="row-sm">
          <span class="material-symbols-outlined icon-fill c-warning">psychology_alt</span>
          <h2 class="t-headline-md c-surface">Controllo Concentrazione!</h2>
        </div>
        <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <p class="t-body-md c-surface">
        <strong>${escapeHtml(character.name)}</strong> ha subito danni in concentrazione. Tira un TS su Costituzione con <strong class="t-mono-md c-primary">CD ${dc}</strong>.
      </p>
      <div id="conc-roll-res" class="sub-panel t-body-sm c-muted">Bonus TS Costituzione: <strong class="t-mono-sm c-primary">${formatSigned(conSave)}</strong></div>
      <div class="stack-sm">
        <button type="button" id="conc-roll-btn" class="btn btn-primary btn-full">
          <span class="material-symbols-outlined">casino</span>
          <span>Tira TS Costituzione (${formatSigned(conSave)})</span>
        </button>
        <button type="button" id="conc-drop-btn" class="btn btn-danger btn-full">Perdi Concentrazione</button>
      </div>
    `);
    document.getElementById('conc-roll-btn').addEventListener('click', () => {
      const res = rollD20(`TS Concentrazione (CD ${dc})`, conSave);
      const ok = res.total >= dc;
      document.getElementById('conc-roll-res').innerHTML = ok
        ? `<strong class="c-success">Concentrazione mantenuta!</strong> (${res.total} vs CD ${dc})`
        : `<strong class="c-error">Concentrazione interrotta!</strong> (${res.total} vs CD ${dc}) — Tocca "Perdi Concentrazione".`;
    });
    document.getElementById('conc-drop-btn').addEventListener('click', async () => {
      character.conditions = (character.conditions || []).filter(c => !/conc\.?|concentrazione/i.test(c));
      const saved = await GrimorioDB.saveCharacter(character);
      GrimorioApp.closeSheet();
      showToast('Concentrazione Persa', 'Stato rimosso dalla scheda', 'psychology_alt', false);
      if (typeof onUpdated === 'function') onUpdated(saved);
    });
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

  // ---------------- Toast & Polyhedral Dice Engine (Persistent History) ----------------
  let toastTimer = null;
  let diceAnimTimer = null;

  function getRollHistory() {
    try {
      const raw = sessionStorage.getItem(ROLL_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function pushRollHistory(label, text) {
    const list = getRollHistory();
    list.unshift({
      label,
      text,
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    });
    if (list.length > 30) list.pop();
    try { sessionStorage.setItem(ROLL_HISTORY_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    try { window.dispatchEvent(new CustomEvent('grimorio:roll', { detail: { label, text } })); } catch { /* ignore */ }
  }

  function clearRollHistory() {
    try { sessionStorage.removeItem(ROLL_HISTORY_KEY); } catch { /* ignore */ }
  }

  function showToast(label, result, icon = 'casino', mono = true, opts = {}) {
    const el = document.getElementById('grimorio-toast');
    if (!el) return;
    el.classList.remove('toast-crit', 'toast-fumble', 'toast-rolling');
    const vis = document.getElementById('toast-visual');
    if (vis) {
      vis.innerHTML = opts.dieSides
        ? getDieSvg(opts.dieSides)
        : `<span id="toast-icon" class="material-symbols-outlined icon-fill" style="font-size:24px">${escapeHtml(icon)}</span>`;
    }
    document.getElementById('toast-label').textContent = String(label || '').toUpperCase();
    const resEl = document.getElementById('toast-result');
    resEl.className = mono ? 't-mono-lg' : 't-body-md';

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
    toastTimer = setTimeout(() => { el.hidden = true; }, 5600);
  }

  function hideToast() {
    clearInterval(diceAnimTimer);
    const el = document.getElementById('grimorio-toast');
    if (el) el.hidden = true;
  }

  function rollD20(label, mod = 0, mode = 'normal') {
    const m = parseInt(mod, 10) || 0;
    const r1 = Math.floor(Math.random() * 20) + 1;
    let d20 = r1;
    let modeText = `${r1}`;
    let modeHtml = `${r1}`;
    if (mode === 'adv' || mode === 'dis') {
      const r2 = Math.floor(Math.random() * 20) + 1;
      d20 = mode === 'adv' ? Math.max(r1, r2) : Math.min(r1, r2);
      const dropped = d20 === r1 ? r2 : r1;
      modeText = `[${d20},${dropped}]`;
      modeHtml = `<span>${d20}</span> <span class="die-dropped">${dropped}</span>`;
    }
    const total = d20 + m;
    const sign = m >= 0 ? '+' : '-';
    let outcome = '';
    let suffix = '';
    if (d20 === 20) { outcome = 'crit'; suffix = ' • Critico!'; haptic('crit'); sfx.crit(); }
    else if (d20 === 1) { outcome = 'fumble'; suffix = ' • Fallimento!'; haptic('alert'); sfx.fumble(); }
    else { haptic('roll'); sfx.dice(); }

    const text = m === 0 ? `${modeText}${suffix}` : `${modeText} ${sign} ${Math.abs(m)} = ${total}${suffix}`;
    const html = m === 0
      ? `${modeHtml}${suffix ? `<span class="toast-suffix">${suffix}</span>` : ''}`
      : `${modeHtml} ${sign} ${Math.abs(m)} = <strong>${total}</strong>${suffix ? `<span class="toast-suffix">${suffix}</span>` : ''}`;

    pushRollHistory(label, text);
    showToast(label, text, 'casino', true, { dieSides: 20, outcome, html });
    return { d20, total, text, outcome };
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
    haptic('roll');
    sfx.dice();
    pushRollHistory(label, detail);
    showToast(label, detail, 'casino', true, { dieSides: sides });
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
              ${!compact ? `<button type="button" class="btn btn-secondary btn-xs" data-res-del="${escapeHtml(r.id)}" aria-label="Rimuovi"><span class="material-symbols-outlined" style="font-size:15px">delete</span></button>` : ''}
            </div>
          `;
        }).join('')
      : `<div class="t-body-sm c-muted">Nessuna risorsa di classe attiva (es. Ira, Punti Ki, Punti Stregoneria).</div>`;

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
            <button type="button" class="btn btn-secondary btn-xs" data-res-add="1">+ Risorsa</button>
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
      if (window.GrimorioLive && typeof GrimorioLive.pushMyVitals === 'function') GrimorioLive.pushMyVitals(saved);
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
      if (!suggested.length) return;
      character.classResources = suggested;
      await saveAndNotify();
    });
    card.querySelector('[data-res-add]')?.addEventListener('click', () => {
      if (!window.GrimorioApp) return;
      GrimorioApp.openSheet('Nuova Risorsa di Classe', `
        <form id="add-class-res-form" class="stack-md">
          <div class="stack-xs">
            <label for="cr-name" class="t-label-sm c-muted">NOME RISORSA *</label>
            <input id="cr-name" type="text" required placeholder="Es. Punti Ki, Ira, Stregoneria..." class="input-field">
          </div>
          <div class="form-grid-2">
            <div class="stack-xs"><label for="cr-max" class="t-label-sm c-muted">USI MAX</label><input id="cr-max" type="number" min="1" max="200" value="3" class="input-field t-mono-md"></div>
            <div class="stack-xs"><label for="cr-reset" class="t-label-sm c-muted">RIPRISTINO</label><select id="cr-reset" class="input-field"><option value="short">Riposo Breve</option><option value="long">Riposo Lungo</option></select></div>
          </div>
          <button type="submit" class="btn btn-primary btn-full">Salva Risorsa</button>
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
        GrimorioApp.closeSheet();
        await saveAndNotify();
      });
    });
  }

  // ---------------- Shared Rest Logic (Hit Dice Interactive Sheet + Long Rest) ----------------
  async function triggerRest(kind, character, onAfter = null) {
    if (!character) return;
    if (kind === 'Riposo Lungo') {
      character.vitals.hp = character.vitals.maxHp;
      character.deathSaves = { successes: 0, failures: 0 };
      const maxHd = Math.max(1, parseInt(character.level, 10) || 1);
      const curHd = character.hitDiceRemaining != null ? character.hitDiceRemaining : maxHd;
      character.hitDiceRemaining = Math.min(maxHd, curHd + Math.max(1, Math.floor(maxHd / 2)));
      Object.keys(character.spellcasting.slots).forEach(lvl => {
        character.spellcasting.slots[lvl] = character.spellcasting.slots[lvl].map(() => true);
      });
      const resCount = restoreResourcesForRest(character, 'long');
      const saved = await GrimorioDB.saveCharacter(character);
      haptic('crit');
      sfx.heal();
      showToast('Riposo Lungo', `PF max, slot${resCount ? `, ${resCount} risorse` : ''} e Dadi Vita (${saved.hitDiceRemaining}/${maxHd}) ripristinati`, 'bedtime', false);
      if (typeof onAfter === 'function') onAfter(saved);
    } else {
      const resCount = restoreResourcesForRest(character, 'short');
      let updated = character;
      if (resCount > 0) {
        updated = await GrimorioDB.saveCharacter(character);
        if (typeof onAfter === 'function') onAfter(updated);
      }
      openShortRestSheet(updated, onAfter);
    }
  }

  function openShortRestSheet(character, onAfter = null) {
    if (!window.GrimorioApp) return;
    const maxHd = Math.max(1, parseInt(character.level, 10) || 1);
    const dieMatch = String(character.hitDice || `${maxHd}d8`).match(/d(\d+)/i);
    const dieSides = dieMatch ? parseInt(dieMatch[1], 10) : 8;
    const conMod = abilityMod(character.abilities?.cos);

    const draw = (c, lastMsg = '') => {
      const rem = c.hitDiceRemaining != null ? c.hitDiceRemaining : maxHd;
      GrimorioApp.openSheet(`
        <div class="row-between">
          <div class="row-sm">
            <span class="material-symbols-outlined c-accent">wb_sunny</span>
            <h2 class="t-headline-md c-surface">Riposo Breve — Dadi Vita</h2>
          </div>
          <button type="button" class="icon-btn-sm" onclick="GrimorioApp.closeSheet()" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
        </div>
        <div class="sub-panel row-between">
          <div>
            <div class="t-label-sm c-muted">PUNTI FERITA</div>
            <div class="t-mono-lg ${hpColorClass(c.vitals.hp, c.vitals.maxHp)}">${c.vitals.hp}/${c.vitals.maxHp}</div>
          </div>
          <div style="text-align:right;">
            <div class="t-label-sm c-muted">DADI VITA</div>
            <div class="t-mono-lg c-primary">${rem}/${maxHd} <span class="t-mono-sm c-muted">d${dieSides}</span></div>
          </div>
        </div>
        ${lastMsg ? `<div class="sub-panel t-body-sm c-success">${lastMsg}</div>` : ''}
        <div class="stack-sm">
          <button type="button" id="a-spend-hd-btn" class="btn btn-primary btn-full" ${rem <= 0 || c.vitals.hp >= c.vitals.maxHp ? 'disabled' : ''}>
            <span class="material-symbols-outlined">casino</span>
            <span>Spendi 1 Dado Vita (1d${dieSides}${formatSigned(conMod)})</span>
          </button>
          <button type="button" class="btn btn-secondary btn-full" onclick="GrimorioApp.closeSheet()">Fine Riposo</button>
        </div>
      `);
      const btn = document.getElementById('a-spend-hd-btn');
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
          haptic('tap');
          sfx.heal();
          pushRollHistory(`Riposo Breve (d${dieSides})`, `${roll}${formatSigned(conMod)} = +${heal} PF`);
          if (typeof onAfter === 'function') onAfter(saved);
          draw(saved, `Tirato <strong>${roll}</strong>${formatSigned(conMod)} → <strong>+${heal} PF</strong>!`);
        });
      }
    };
    draw(character);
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
        <h1 class="t-display-lg c-surface">Il tuo Grimorio è pronto!</h1>
        <p class="t-body-md c-muted" style="max-width:480px;">
          Non hai ancora nessun personaggio su questo dispositivo. Creiamo il tuo primo eroe D&amp;D 5e in 30 secondi oppure carica un backup salvato.
        </p>
        <div class="row-wrap" style="justify-content:center; margin-top:6px;">
          <button type="button" id="empty-create-btn" class="btn btn-primary">
            <span class="material-symbols-outlined" aria-hidden="true">person_add</span>
            <span>Crea il tuo primo Eroe</span>
          </button>
          <button type="button" id="empty-import-btn" class="btn btn-secondary">
            <span class="material-symbols-outlined" aria-hidden="true">upload_file</span>
            <span>Carica Backup</span>
          </button>
          <button type="button" id="empty-guide-btn" class="btn btn-secondary" onclick="GrimorioApp.navigate('guida')">
            <span class="material-symbols-outlined" aria-hidden="true">help</span>
            <span>Apri la Guida</span>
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
    } else if (pageId === 'dm-incontro' || pageId === 'dm-incontri') {
      const [encounters, monsters, combat, activeCampId] = await Promise.all([
        GrimorioDB.getDmRecordsByType('encounter'),
        GrimorioDB.getDmRecordsByType('monster'),
        GrimorioDB.getCombatState(),
        GrimorioDB.getActiveCampaignId()
      ]);
      const monMap = new Map(monsters.map(m => [m.id, m]));
      const filteredEnc = encounters.filter(e => !e.campaignId || !activeCampId || e.campaignId === activeCampId);
      html = `
        <div class="print-sheet">
          <h1>Scheda Incontri Master</h1>
          <p class="print-meta">Scontro attivo: ${escapeHtml(combat.encounterName || 'Nessuno')} · Round ${combat.round || 1}</p>
          ${filteredEnc.map(enc => `
            <div class="print-box print-card-block" style="margin-bottom:10px;padding:10px;border:1px solid #999;">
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
      const [campaigns, notes, activeId] = await Promise.all([
        GrimorioDB.getDmRecordsByType('campaign'),
        GrimorioDB.getDmRecordsByType('dmNote'),
        GrimorioDB.getActiveCampaignId()
      ]);
      const camp = campaigns.find(c => c.id === activeId) || campaigns[0];
      const campNotes = notes.filter(n => !n.campaignId || !camp || n.campaignId === camp.id);
      html = `
        <div class="print-sheet">
          <h1>Riepilogo Campagna: ${escapeHtml(camp ? camp.name : 'Campagna')}</h1>
          <p>${escapeHtml(camp ? camp.description : '')}</p>
          <h2>Sessioni (${((camp && camp.sessions) || []).length})</h2>
          ${((camp && camp.sessions) || []).map(s => `<div class="print-card-block" style="margin-bottom:8px;"><strong>${escapeHtml(s.title || 'Sessione')}</strong> (${escapeHtml(s.date || '')})<br>${escapeHtml(s.summary || '')}</div>`).join('') || '<p>Nessuna sessione registrata.</p>'}
          <h2>Note DM (${campNotes.length})</h2>
          ${campNotes.map(n => `<div class="print-card-block" style="margin-bottom:8px;border-bottom:1px solid #ccc;padding-bottom:6px;"><strong>${escapeHtml(n.title || 'Nota')}</strong> [${escapeHtml(n.category || 'sessione')}]<br>${escapeHtml(n.content || '')}</div>`).join('') || '<p>Nessuna nota.</p>'}
        </div>`;
      docTitle = 'Riepilogo Sessione DM — Grimorio';
    } else if (pageId === 'dm-png' || pageId === 'dm-bestiario') {
      const [npcs, activeId] = await Promise.all([
        GrimorioDB.getDmRecordsByType('npc'),
        GrimorioDB.getActiveCampaignId()
      ]);
      const campNpcs = npcs.filter(n => !n.campaignId || !activeId || n.campaignId === activeId);
      html = `
        <div class="print-sheet">
          <h1>Schede PNG (Uso Esclusivo Master)</h1>
          ${campNpcs.map(n => `
            <div class="print-card-block" style="margin-bottom:10px;padding:10px;border:1px solid #999;">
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
  applyKeepScreenOn(isKeepScreenOn());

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
    hpColorClass,
    hpBarClass,
    haptic,
    isKeepScreenOn,
    applyKeepScreenOn,
    toggleKeepScreenOn,
    getDieSvg,
    acShieldSvg,
    isSfxEnabled,
    toggleSfx,
    openConditionInfo,
    spawnFloatDelta,
    hasConcentration,
    applyHpChange,
    openConcentrationPrompt,
    openShortRestSheet,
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
    restoreResourcesForRest,
    renderClassResourcesCard,
    bindClassResourcesCard,
    triggerJsonImport,
    renderNoCharacterState,
    printPage
  };
})();
