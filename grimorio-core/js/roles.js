/* ==========================================================================
   GrimorioRoles — Role Management (Master / Giocatore), "Chi sei?" Gate & PIN
   ========================================================================== */

(function () {
  const ROLE_KEY = 'grimorio_role';
  const PIN_HASH_KEY = 'grimorio_master_pin_hash';
  const PIN_SALT_KEY = 'grimorio_master_pin_salt';
  const PIN_FAILS_KEY = 'grimorio_pin_fails';
  const PIN_LOCK_KEY = 'grimorio_pin_lock_until';
  const MASTER_SESSION_KEY = 'grimorio_master_unlocked';

  const listeners = [];
  let pinInput = '';

  // Monorepo split: each app (Master / Player) locks its role via window.GRIMORIO_APP.role
  const APP_CFG = window.GRIMORIO_APP || {};
  const LOCKED_ROLE = (APP_CFG.role === 'master' || APP_CFG.role === 'player') ? APP_CFG.role : null;

  function isRoleLocked() { return !!LOCKED_ROLE; }

  function appUrlForRole(role) {
    if (!LOCKED_ROLE || role === LOCKED_ROLE) return 'index.html';
    return APP_CFG.otherAppUrl || (role === 'master' ? '../grimorio-master-web/index.html' : '../grimorio-player-web/index.html');
  }

  function goToApp(role) {
    window.location.href = appUrlForRole(role);
  }

  function getRole() {
    if (LOCKED_ROLE) return LOCKED_ROLE;
    const r = localStorage.getItem(ROLE_KEY);
    return (r === 'master' || r === 'player') ? r : null;
  }

  function isMaster() { return getRole() === 'master'; }
  function isPlayer() { return getRole() === 'player'; }

  function onRoleChange(cb) {
    if (typeof cb === 'function') listeners.push(cb);
  }

  function setRole(role) {
    if (role !== 'master' && role !== 'player') return;
    if (LOCKED_ROLE) {
      if (role !== LOCKED_ROLE) goToApp(role);
      return;
    }
    localStorage.setItem(ROLE_KEY, role);
    if (role === 'player') sessionStorage.removeItem(MASTER_SESSION_KEY);
    listeners.forEach(fn => { try { fn(role); } catch { /* ignore */ } });
  }

  function hasMasterPin() {
    return !!localStorage.getItem(PIN_HASH_KEY);
  }

  function isMasterUnlocked() {
    if (!hasMasterPin()) return true;
    return sessionStorage.getItem(MASTER_SESSION_KEY) === '1';
  }

  function getLockoutRemainingSec() {
    const until = parseInt(localStorage.getItem(PIN_LOCK_KEY), 10) || 0;
    const rem = Math.ceil((until - Date.now()) / 1000);
    return rem > 0 ? rem : 0;
  }

  async function sha256Hex(str) {
    if (window.crypto && crypto.subtle) {
      const buf = new TextEncoder().encode(str);
      const hash = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Lightweight fallback only for environments without SubtleCrypto (e.g. non-secure file://)
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
  }

  function randomSalt() {
    if (window.crypto && crypto.getRandomValues) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  }

  async function setMasterPin(pin) {
    const clean = String(pin || '').replace(/\D/g, '');
    if (clean.length < 4 || clean.length > 6) {
      throw new Error('Il PIN deve avere da 4 a 6 cifre.');
    }
    const salt = randomSalt();
    const hash = await sha256Hex(`${salt}:${clean}`);
    localStorage.setItem(PIN_SALT_KEY, salt);
    localStorage.setItem(PIN_HASH_KEY, hash);
    localStorage.removeItem(PIN_FAILS_KEY);
    localStorage.removeItem(PIN_LOCK_KEY);
    sessionStorage.setItem(MASTER_SESSION_KEY, '1');
  }

  function clearMasterPin() {
    localStorage.removeItem(PIN_HASH_KEY);
    localStorage.removeItem(PIN_SALT_KEY);
    localStorage.removeItem(PIN_FAILS_KEY);
    localStorage.removeItem(PIN_LOCK_KEY);
    sessionStorage.setItem(MASTER_SESSION_KEY, '1');
  }

  async function verifyMasterPin(pin) {
    const rem = getLockoutRemainingSec();
    if (rem > 0) return { ok: false, lockedSec: rem };
    const storedHash = localStorage.getItem(PIN_HASH_KEY);
    const salt = localStorage.getItem(PIN_SALT_KEY) || '';
    if (!storedHash) return { ok: true };
    const candidate = await sha256Hex(`${salt}:${String(pin || '').replace(/\D/g, '')}`);
    if (candidate === storedHash) {
      localStorage.removeItem(PIN_FAILS_KEY);
      localStorage.removeItem(PIN_LOCK_KEY);
      sessionStorage.setItem(MASTER_SESSION_KEY, '1');
      return { ok: true };
    }
    const fails = (parseInt(localStorage.getItem(PIN_FAILS_KEY), 10) || 0) + 1;
    localStorage.setItem(PIN_FAILS_KEY, String(fails));
    if (fails >= 5) {
      localStorage.setItem(PIN_LOCK_KEY, String(Date.now() + 60000));
      localStorage.setItem(PIN_FAILS_KEY, '0');
      return { ok: false, lockedSec: 60, attemptsLeft: 0 };
    }
    return { ok: false, lockedSec: 0, attemptsLeft: 5 - fails };
  }

  // ---------------- Fullscreen "Chi sei?" Gate ----------------
  function removeOverlay(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function showRoleGate(onChosen) {
    if (LOCKED_ROLE) {
      if (typeof onChosen === 'function') onChosen(LOCKED_ROLE);
      return Promise.resolve(LOCKED_ROLE);
    }
    return new Promise((resolve) => {
      removeOverlay('grimorio-role-gate');
      const done = (role) => {
        if (typeof onChosen === 'function') onChosen(role);
        resolve(role);
      };
      const el = document.createElement('div');
      el.id = 'grimorio-role-gate';
      el.className = 'role-gate-backdrop';
      el.innerHTML = `
        <div class="role-gate-panel" role="dialog" aria-modal="true" aria-labelledby="role-gate-title">
          <div class="empty-hero-icon" style="margin:0 auto;">
            <span class="material-symbols-outlined icon-fill" aria-hidden="true">menu_book</span>
          </div>
          <h1 id="role-gate-title" class="t-display-lg c-surface">Chi sei al tavolo?</h1>
          <p class="t-body-md c-muted" style="max-width:440px;margin:0 auto;">
            Scegli il tuo ruolo per adattare Grimorio alla tua sessione D&amp;D 5e. Potrai cambiarlo in qualsiasi momento dalle impostazioni.
          </p>
          <div class="role-cards-grid">
            <button type="button" id="choose-player-btn" class="card card-elevated card-interactive role-choice-card">
              <div class="role-choice-icon player">
                <span class="material-symbols-outlined icon-fill" style="font-size:34px">casino</span>
              </div>
              <h2 class="t-headline-md c-surface">Giocatore</h2>
              <p class="t-body-sm c-muted">Scheda personaggio, incantesimi, zaino, diario privato, vista sessione e invio al Master.</p>
            </button>
            <button type="button" id="choose-master-btn" class="card card-elevated card-interactive role-choice-card">
              <div class="role-choice-icon master">
                <span class="material-symbols-outlined icon-fill" style="font-size:34px">shield_person</span>
              </div>
              <h2 class="t-headline-md c-surface">Dungeon Master</h2>
              <p class="t-body-sm c-muted">Campagna, dashboard party, bestiario &amp; PNG segreti, costruttore incontri 5e, iniziativa e push ai giocatori.</p>
            </button>
          </div>
          <p class="t-body-sm c-muted" style="opacity:0.85;">100% offline • Scambio dati tra dispositivi tramite codice, QR o file JSON</p>
        </div>
      `;
      document.body.appendChild(el);

      document.getElementById('choose-player-btn').addEventListener('click', () => {
        setRole('player');
        removeOverlay('grimorio-role-gate');
        done('player');
      });

      document.getElementById('choose-master-btn').addEventListener('click', () => {
        if (hasMasterPin() && !isMasterUnlocked()) {
          openPinPrompt(() => {
            setRole('master');
            removeOverlay('grimorio-role-gate');
            done('master');
          });
        } else {
          setRole('master');
          removeOverlay('grimorio-role-gate');
          done('master');
        }
      });
    });
  }

  // ---------------- Numeric PIN Prompt ----------------
  function openPinPrompt(onSuccess, onCancel = null) {
    removeOverlay('grimorio-pin-overlay');
    pinInput = '';
    const el = document.createElement('div');
    el.id = 'grimorio-pin-overlay';
    el.className = 'modal-backdrop';
    el.style.zIndex = '150';

    const draw = (errMsg = '') => {
      const rem = getLockoutRemainingSec();
      const dots = Array.from({ length: 6 }, (_, i) => `<span class="pin-dot${i < pinInput.length ? ' filled' : ''}"></span>`).join('');
      el.innerHTML = `
        <div class="modal-panel" style="max-width:380px;" role="dialog" aria-modal="true" aria-labelledby="pin-title">
          <div class="row-between">
            <div class="row-sm">
              <span class="material-symbols-outlined c-primary">lock</span>
              <h2 id="pin-title" class="t-headline-md c-surface">PIN Dungeon Master</h2>
            </div>
            <button type="button" id="pin-close-btn" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
          </div>
          <p class="t-body-sm c-muted">Protezione da tavolo anti-sbirciata (4–6 cifre).</p>
          <div class="pin-dots-row" aria-label="Cifre inserite">${dots}</div>
          ${rem > 0
            ? `<div class="sub-panel t-body-sm c-error" style="text-align:center;">Troppi tentativi errati. Riprova tra <strong>${rem}s</strong>.</div>`
            : (errMsg ? `<div class="sub-panel t-body-sm c-error" style="text-align:center;">${errMsg}</div>` : '')}
          <div class="hp-keypad-grid">
            ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-pin-k="${n}" class="hp-key-btn" ${rem > 0 ? 'disabled' : ''}>${n}</button>`).join('')}
            <button type="button" data-pin-k="C" class="hp-key-btn c-muted" ${rem > 0 ? 'disabled' : ''}>C</button>
            <button type="button" data-pin-k="0" class="hp-key-btn" ${rem > 0 ? 'disabled' : ''}>0</button>
            <button type="button" data-pin-k="B" class="hp-key-btn c-error" ${rem > 0 ? 'disabled' : ''}><span class="material-symbols-outlined">backspace</span></button>
          </div>
          <button type="button" id="pin-confirm-btn" class="btn btn-primary btn-full" ${rem > 0 || pinInput.length < 4 ? 'disabled' : ''}>Sblocca Modalità Master</button>
          <div class="row-between">
            <button type="button" id="pin-forgot-btn" class="t-body-sm c-muted">PIN dimenticato?</button>
            <button type="button" id="pin-as-player-btn" class="t-body-sm c-primary">Entra come Giocatore</button>
          </div>
        </div>
      `;

      el.querySelectorAll('[data-pin-k]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.pinK;
          if (k === 'C') pinInput = '';
          else if (k === 'B') pinInput = pinInput.slice(0, -1);
          else if (pinInput.length < 6) pinInput += k;
          draw('');
        });
      });

      document.getElementById('pin-close-btn').addEventListener('click', () => {
        removeOverlay('grimorio-pin-overlay');
        if (typeof onCancel === 'function') onCancel();
      });

      document.getElementById('pin-as-player-btn').addEventListener('click', () => {
        if (LOCKED_ROLE) { goToApp('player'); return; }
        setRole('player');
        removeOverlay('grimorio-pin-overlay');
        removeOverlay('grimorio-role-gate');
        if (window.GrimorioApp) window.GrimorioApp.navigate('scheda');
        else window.location.href = 'index.html';
      });

      document.getElementById('pin-forgot-btn').addEventListener('click', () => {
        if (confirm('Vuoi rimuovere il PIN Master? I tuoi dati non verranno eliminati, verrà rimossa solo la protezione da tavolo.')) {
          clearMasterPin();
          removeOverlay('grimorio-pin-overlay');
          if (typeof onSuccess === 'function') onSuccess();
        }
      });

      document.getElementById('pin-confirm-btn').addEventListener('click', async () => {
        const res = await verifyMasterPin(pinInput);
        if (res.ok) {
          removeOverlay('grimorio-pin-overlay');
          if (typeof onSuccess === 'function') onSuccess();
        } else {
          pinInput = '';
          draw(res.lockedSec ? `Bloccato per ${res.lockedSec} secondi.` : `PIN errato. Tentativi rimasti: ${res.attemptsLeft}`);
        }
      });
    };

    document.body.appendChild(el);
    draw();
  }

  // ---------------- Role & PIN Settings Dialog ----------------
  function openRoleSettingsModal(onChanged = null) {
    const cur = getRole() || 'player';
    const hasPin = hasMasterPin();
    const html = `
      <div class="row-between">
        <h2 class="t-headline-md c-surface">Ruolo &amp; Protezione Master</h2>
        <button type="button" id="rs-close" aria-label="Chiudi"><span class="material-symbols-outlined">close</span></button>
      </div>
      <div class="sub-panel row-between">
        <div>
          <div class="t-label-sm c-muted">RUOLO ATTUALE</div>
          <div class="t-title-lg c-primary">${cur === 'master' ? 'Dungeon Master' : 'Giocatore'}</div>
        </div>
        <button type="button" id="rs-switch-btn" class="btn btn-primary btn-sm">
          ${LOCKED_ROLE ? `Apri Grimorio ${cur === 'master' ? 'Player' : 'Master'}` : `Passa a ${cur === 'master' ? 'Giocatore' : 'Master'}`}
        </button>
      </div>
      ${cur === 'master' ? `
        <div class="sub-panel stack-sm">
          <div class="row-between">
            <span class="t-label-sm c-primary">PIN MASTER (ANTI-SBIRCIATA DA TAVOLO)</span>
            <span class="pill pill-sm ${hasPin ? 'pill-success' : 'pill-neutral'} t-label-sm">${hasPin ? 'Attivo' : 'Disattivo'}</span>
          </div>
          <p class="t-body-sm c-muted">Imposta un PIN da 4 a 6 cifre per impedire l'accesso accidentale alle note segrete del DM. Nota: è una protezione da tavolo, non una cifratura dei dati locali.</p>
          <div class="row-xs">
            <input id="rs-pin-inp" type="password" inputmode="numeric" maxlength="6" placeholder="Nuovo PIN (4–6 cifre)" class="input-field t-mono-md">
            <button type="button" id="rs-pin-save" class="btn btn-secondary btn-sm">Salva PIN</button>
          </div>
          ${hasPin ? '<button type="button" id="rs-pin-clear" class="t-body-sm c-error" style="text-align:left;">Rimuovi PIN Master</button>' : ''}
        </div>
      ` : '<p class="t-body-sm c-muted">Passa a Dungeon Master per configurare campagne, incontri, bestiario e PIN di protezione.</p>'}
    `;

    const closeFn = () => {
      if (window.GrimorioApp) window.GrimorioApp.closeModal();
      else if (window.Grimorio && window.Grimorio.closeUtilityModal) window.Grimorio.closeUtilityModal();
    };

    if (window.GrimorioApp) window.GrimorioApp.openModal(html);
    else if (window.Grimorio && window.Grimorio.openUtilityModal) window.Grimorio.openUtilityModal(html);

    document.getElementById('rs-close')?.addEventListener('click', closeFn);
    document.getElementById('rs-switch-btn')?.addEventListener('click', () => {
      closeFn();
      const target = cur === 'master' ? 'player' : 'master';
      if (LOCKED_ROLE) { goToApp(target); return; }
      const applySwitch = () => {
        setRole(target);
        if (typeof onChanged === 'function') onChanged(target);
        else if (window.GrimorioApp) window.GrimorioApp.onRoleSwitched(target);
        else window.location.href = target === 'master' ? 'dm-campagna.html' : 'index.html';
      };
      if (target === 'master' && hasMasterPin() && !isMasterUnlocked()) {
        openPinPrompt(applySwitch);
      } else {
        applySwitch();
      }
    });

    document.getElementById('rs-pin-save')?.addEventListener('click', async () => {
      const val = document.getElementById('rs-pin-inp')?.value || '';
      try {
        await setMasterPin(val);
        closeFn();
        if (window.Grimorio) window.Grimorio.showToast('PIN Master', 'Protezione PIN attivata', 'lock', false);
      } catch (err) {
        if (window.Grimorio) window.Grimorio.showToast('PIN non valido', err.message, 'warning', false);
      }
    });

    document.getElementById('rs-pin-clear')?.addEventListener('click', () => {
      clearMasterPin();
      closeFn();
      if (window.Grimorio) window.Grimorio.showToast('PIN Rimosso', 'Protezione PIN disattivata', 'lock_open', false);
    });
  }

  // Promise-friendly PIN modal wrapper & role switcher
  function showPinModal() {
    return new Promise((resolve) => {
      openPinPrompt(() => resolve(true), () => resolve(false));
    });
  }

  async function switchRole(target) {
    const dest = target === 'master' ? 'master' : 'player';
    if (LOCKED_ROLE) {
      if (dest !== LOCKED_ROLE) goToApp(dest);
      return dest === LOCKED_ROLE;
    }
    if (dest === 'master' && hasMasterPin() && !isMasterUnlocked()) {
      const ok = await showPinModal();
      if (!ok) return false;
    }
    setRole(dest);
    if (window.GrimorioApp && typeof window.GrimorioApp.onRoleSwitched === 'function') {
      await window.GrimorioApp.onRoleSwitched(dest);
    } else if (!window.GrimorioApp) {
      window.location.href = dest === 'master' ? 'dm-campagna.html' : 'index.html';
    }
    return true;
  }

  // Guard helper for Web MPA pages (returns Promise<boolean>)
  async function enforceRoleOnPage(allowedRoles, onReady) {
    const allowed = Array.isArray(allowedRoles) ? allowedRoles : ['player', 'master'];
    if (LOCKED_ROLE) {
      if (LOCKED_ROLE === 'master' && hasMasterPin() && !isMasterUnlocked()) {
        const ok = await showPinModal();
        if (!ok) { goToApp('player'); return false; }
      }
      if (!allowed.includes(LOCKED_ROLE)) { window.location.href = 'index.html'; return false; }
      if (typeof onReady === 'function') onReady(LOCKED_ROLE);
      return true;
    }
    let role = getRole();
    if (!role) {
      role = await showRoleGate();
      if (!allowed.includes(role)) {
        window.location.href = role === 'master' ? 'dm-campagna.html' : 'index.html';
        return false;
      }
      if (typeof onReady === 'function') onReady(role);
      return true;
    }
    if (role === 'master' && hasMasterPin() && !isMasterUnlocked()) {
      const ok = await showPinModal();
      if (!ok) {
        setRole('player');
        if (!allowed.includes('player')) {
          window.location.href = 'index.html';
          return false;
        }
        return true;
      }
    }
    if (!allowed.includes(role)) {
      window.location.href = role === 'master' ? 'dm-campagna.html' : 'index.html';
      return false;
    }
    if (typeof onReady === 'function') onReady(role);
    return true;
  }

  window.GrimorioRoles = {
    getRole,
    setRole,
    isRoleLocked,
    appUrlForRole,
    goToApp,
    isMaster,
    isPlayer,
    onRoleChange,
    hasMasterPin,
    hasPin: hasMasterPin,
    isMasterUnlocked,
    isPinUnlocked: isMasterUnlocked,
    setMasterPin,
    clearMasterPin,
    verifyMasterPin,
    getLockoutRemainingSec,
    showRoleGate,
    openPinPrompt,
    showPinModal,
    switchRole,
    openRoleSettingsModal,
    enforceRoleOnPage
  };
})();
