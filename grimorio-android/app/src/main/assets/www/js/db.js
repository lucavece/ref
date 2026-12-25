/* ==========================================================================
   GrimorioDB — IndexedDB Persistence Layer + JSON Export / Import
   ========================================================================== */

(function () {
  // Each app of the monorepo (Master / Player) owns its own database so both can live in the same browser.
  const APP_CFG = window.GRIMORIO_APP || {};
  const LEGACY_DB_NAME = 'GrimorioDB';
  const DB_NAME = APP_CFG.dbName || LEGACY_DB_NAME;
  const DB_VERSION = 2;
  const STORE_CHARS = 'characters';
  const STORE_CAMPAIGN = 'campaign';
  const STORE_DM = 'dm';
  const STORE_INBOX = 'syncInbox';
  const FALLBACK_KEY = DB_NAME === LEGACY_DB_NAME ? 'grimorio_idb_fallback_v1' : `grimorio_idb_fallback_v1_${DB_NAME}`;
  const MIGRATION_FLAG = `grimorio_legacy_migrated_${DB_NAME}`;

  const XP_THRESHOLDS = [
    0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
    85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000
  ];

  const SKILL_KEYS = [
    'acrobazia', 'addestrare_animali', 'arcano', 'atletica',
    'furtivita', 'indagare', 'inganno', 'intimidire',
    'intrattenere', 'intuizione', 'medicina', 'natura',
    'percezione', 'persuasione', 'rapidita_di_mano', 'religione',
    'sopravvivenza', 'storia'
  ];

  let dbPromise = null;
  let useFallback = false;

  function uid(prefix = 'id') {
    if (window.crypto && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function defaultSlots() {
    return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [], 8: [], 9: [] };
  }

  function createBlankCharacter(overrides = {}) {
    const now = new Date().toISOString();
    const level = Math.max(1, Math.min(20, parseInt(overrides.level, 10) || 1));
    const maxHp = Math.max(1, parseInt(overrides.maxHp, 10) || 10);
    const ac = Math.max(1, parseInt(overrides.ac, 10) || 10);
    const skills = {};
    SKILL_KEYS.forEach(k => { skills[k] = 0; });

    const ab = overrides.abilities || {};
    const abilities = {
      for: clampScore(ab.for ?? 10),
      des: clampScore(ab.des ?? 10),
      cos: clampScore(ab.cos ?? 10),
      int: clampScore(ab.int ?? 10),
      sag: clampScore(ab.sag ?? 10),
      car: clampScore(ab.car ?? 10)
    };

    return {
      id: overrides.id || uid('pg'),
      name: (overrides.name || 'Nuovo Personaggio').trim() || 'Nuovo Personaggio',
      race: (overrides.race || '').trim(),
      className: (overrides.className || '').trim(),
      subclass: (overrides.subclass || '').trim(),
      alignment: (overrides.alignment || '').trim(),
      level,
      xp: parseInt(overrides.xp, 10) || 0,
      xpNext: XP_THRESHOLDS[Math.min(level, 19)] || 355000,
      hitDice: overrides.hitDice || `${level}d8`,
      hitDiceRemaining: overrides.hitDiceRemaining != null
        ? Math.max(0, Math.min(level, parseInt(overrides.hitDiceRemaining, 10) || 0))
        : level,
      portrait: overrides.portrait || '',
      deathSaves: {
        successes: Math.max(0, Math.min(3, parseInt(overrides.deathSaves?.successes, 10) || 0)),
        failures: Math.max(0, Math.min(3, parseInt(overrides.deathSaves?.failures, 10) || 0))
      },
      vitals: {
        hp: overrides.hp != null ? Math.max(0, Math.min(maxHp, parseInt(overrides.hp, 10))) : maxHp,
        maxHp,
        tempHp: 0,
        ac,
        acDesc: overrides.acDesc || 'Base',
        initBonus: parseInt(overrides.initBonus, 10) || 0,
        speed: overrides.speed || '9 m',
        inspiration: false
      },
      abilities,
      saveProfs: {
        for: false, des: false, cos: false, int: false, sag: false, car: false,
        ...(overrides.saveProfs || {})
      },
      saveExtraBonus: parseInt(overrides.saveExtraBonus, 10) || 0,
      skills: { ...skills, ...(overrides.skills || {}) },
      conditions: Array.isArray(overrides.conditions) ? overrides.conditions : [],
      actions: Array.isArray(overrides.actions) ? overrides.actions : [],
      spellcasting: {
        ability: overrides.spellAbility || 'car',
        slots: { ...defaultSlots(), ...(overrides.slots || {}) }
      },
      spells: Array.isArray(overrides.spells) ? overrides.spells : [],
      coins: { mo: 0, ma: 0, mr: 0, ...(overrides.coins || {}) },
      inventory: Array.isArray(overrides.inventory)
        ? overrides.inventory.map(it => {
            if (!it || typeof it !== 'object') return it;
            const catRaw = String(it.category || 'zaino').toLowerCase();
            const catMap = { arma: 'combattimento', armatura: 'combattimento', scudo: 'combattimento', pozione: 'consumabile' };
            const unitWeight = it.unitWeight != null ? parseFloat(it.unitWeight) : (it.weight != null ? parseFloat(it.weight) : 0);
            return {
              ...it,
              category: catMap[catRaw] || catRaw || 'zaino',
              unitWeight: Number.isNaN(unitWeight) ? 0 : unitWeight
            };
          })
        : [],
      features: Array.isArray(overrides.features) ? overrides.features : [],
      classResources: Array.isArray(overrides.classResources)
        ? overrides.classResources.map(r => {
            const max = Math.max(1, parseInt(r.max, 10) || 1);
            const cur = r.current != null ? Math.max(0, Math.min(max, parseInt(r.current, 10) || 0)) : max;
            return {
              id: r.id || uid('res'),
              name: String(r.name || 'Risorsa').trim() || 'Risorsa',
              current: cur,
              max,
              reset: r.reset === 'short' ? 'short' : 'long'
            };
          })
        : [],
      journal: Array.isArray(overrides.journal) ? overrides.journal : [],
      campaignId: overrides.campaignId || null,
      sheetUid: overrides.sheetUid || (window.GrimorioIdentity ? GrimorioIdentity.generateSheetUid() : uid('SH').toUpperCase()),
      ownerCode: overrides.ownerCode ? String(overrides.ownerCode).trim().toUpperCase() : null,
      ownerName: String(overrides.ownerName || '').trim(),
      syncVersion: Math.max(0, parseInt(overrides.syncVersion, 10) || 0),
      lastSyncedAt: overrides.lastSyncedAt || null,
      privateNotes: String(overrides.privateNotes || ''),
      inbox: Array.isArray(overrides.inbox) ? overrides.inbox : [],
      createdAt: overrides.createdAt || now,
      updatedAt: now
    };
  }

  function clampScore(v) {
    const n = parseInt(v, 10);
    if (Number.isNaN(n)) return 10;
    return Math.max(1, Math.min(30, n));
  }

  function normalizeCharacter(raw) {
    const base = createBlankCharacter({
      id: raw.id,
      name: raw.name,
      race: raw.race,
      className: raw.className,
      subclass: raw.subclass,
      alignment: raw.alignment,
      level: raw.level,
      xp: raw.xp,
      hitDice: raw.hitDice,
      hitDiceRemaining: raw.hitDiceRemaining,
      deathSaves: raw.deathSaves,
      portrait: raw.portrait,
      maxHp: raw.vitals?.maxHp ?? raw.maxHp ?? 10,
      hp: raw.vitals?.hp ?? raw.hp,
      ac: raw.vitals?.ac ?? raw.ac ?? 10,
      acDesc: raw.vitals?.acDesc || raw.vitals?.acNote,
      initBonus: raw.vitals?.initBonus,
      speed: raw.vitals?.speed,
      abilities: raw.abilities,
      saveProfs: raw.saveProfs,
      saveExtraBonus: raw.saveExtraBonus,
      skills: raw.skills,
      conditions: raw.conditions,
      actions: raw.actions,
      spellAbility: raw.spellcasting?.ability,
      slots: raw.spellcasting?.slots,
      spells: raw.spells,
      coins: raw.coins,
      inventory: raw.inventory,
      features: raw.features,
      classResources: raw.classResources,
      journal: raw.journal,
      campaignId: raw.campaignId,
      sheetUid: raw.sheetUid,
      ownerCode: raw.ownerCode,
      ownerName: raw.ownerName,
      syncVersion: raw.syncVersion,
      lastSyncedAt: raw.lastSyncedAt,
      privateNotes: raw.privateNotes,
      inbox: raw.inbox,
      createdAt: raw.createdAt
    });
    if (raw.vitals) {
      base.vitals.tempHp = parseInt(raw.vitals.tempHp, 10) || 0;
      base.vitals.inspiration = !!raw.vitals.inspiration;
    }
    base.xpNext = parseInt(raw.xpNext, 10) || base.xpNext;
    base.updatedAt = raw.updatedAt || base.updatedAt;
    return base;
  }

  // Fallback storage (only if IndexedDB is blocked)
  function readFallback() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          characters: parsed.characters || {},
          campaign: parsed.campaign || {},
          dm: parsed.dm || {},
          syncInbox: parsed.syncInbox || {}
        };
      }
    } catch { /* ignore */ }
    return { characters: {}, campaign: {}, dm: {}, syncInbox: {} };
  }

  function writeFallback(data) {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
    } catch { /* ignore */ }
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') {
      useFallback = true;
      dbPromise = Promise.resolve(null);
      return dbPromise;
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_CHARS)) {
            const store = db.createObjectStore(STORE_CHARS, { keyPath: 'id' });
            store.createIndex('updatedAt', 'updatedAt', { unique: false });
            store.createIndex('name', 'name', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_CAMPAIGN)) {
            db.createObjectStore(STORE_CAMPAIGN, { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains(STORE_DM)) {
            const dmStore = db.createObjectStore(STORE_DM, { keyPath: 'id' });
            dmStore.createIndex('type', 'type', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_INBOX)) {
            db.createObjectStore(STORE_INBOX, { keyPath: 'id' });
          }
        };
        req.onsuccess = async (e) => {
          const db = e.target.result;
          try { await migrateLegacyIfNeeded(db); } catch { /* migration is best-effort */ }
          resolve(db);
        };
        req.onerror = () => {
          useFallback = true;
          resolve(null);
        };
      } catch {
        useFallback = true;
        resolve(null);
      }
    });
    return dbPromise;
  }

  // ---------------- One-time migration from the legacy single-app database ----------------
  function idbRequest(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function migrateLegacyIfNeeded(db) {
    if (DB_NAME === LEGACY_DB_NAME) return;
    if (localStorage.getItem(MIGRATION_FLAG)) return;
    if (!indexedDB.databases) { localStorage.setItem(MIGRATION_FLAG, 'unsupported'); return; }
    const list = await indexedDB.databases();
    if (!list.some(d => d.name === LEGACY_DB_NAME)) { localStorage.setItem(MIGRATION_FLAG, 'no-legacy'); return; }
    const count = await idbRequest(db.transaction(STORE_CHARS, 'readonly').objectStore(STORE_CHARS).count());
    if (count > 0) { localStorage.setItem(MIGRATION_FLAG, 'skipped'); return; }

    const legacy = await new Promise((resolve, reject) => {
      const r = indexedDB.open(LEGACY_DB_NAME);
      r.onupgradeneeded = (ev) => { ev.target.transaction.abort(); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    try {
      const isMasterApp = APP_CFG.role === 'master';
      const plan = [STORE_CHARS, STORE_CAMPAIGN, STORE_DM];
      for (const storeName of plan) {
        if (!legacy.objectStoreNames.contains(storeName)) continue;
        let rows = await idbRequest(legacy.transaction(storeName, 'readonly').objectStore(storeName).getAll());
        // Players only keep the campaign headers they joined, never DM records.
        if (storeName === STORE_DM && !isMasterApp) rows = rows.filter(r => r && r.type === 'campaign');
        if (!rows.length) continue;
        await new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          const st = tx.objectStore(storeName);
          rows.forEach(r => st.put(r));
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
      localStorage.setItem(MIGRATION_FLAG, new Date().toISOString());
    } finally {
      legacy.close();
    }
  }

  async function txStore(storeName, mode, operation) {
    const db = await openDb();
    if (!db || useFallback) {
      const fb = readFallback();
      const bucket = fb[storeName] || {};
      const result = operation(null, bucket, () => {
        fb[storeName] = bucket;
        writeFallback(fb);
      });
      return result;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = operation(store);
      if (!req) {
        tx.oncomplete = () => resolve(undefined);
        tx.onerror = () => reject(tx.error);
        return;
      }
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  // ---------------- Player Ownership Isolation Scope ----------------
  function isMasterContext() {
    if (APP_CFG.role === 'master') return true;
    if (APP_CFG.role === 'player') return false;
    if (window.GrimorioRoles && typeof GrimorioRoles.getRole === 'function') {
      return GrimorioRoles.getRole() === 'master';
    }
    return false;
  }

  function getPlayerScopeCode() {
    if (isMasterContext()) return null;
    if (window.GrimorioIdentity && typeof GrimorioIdentity.getPlayerCode === 'function') {
      return GrimorioIdentity.getPlayerCode();
    }
    return null;
  }

  async function getAllCharactersRaw() {
    const list = await txStore(STORE_CHARS, 'readonly', (store, fb) => {
      if (!store) return Object.values(fb).map(deepClone);
      return store.getAll();
    });
    return (list || [])
      .map(normalizeCharacter)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }

  async function getCharacterRaw(id) {
    if (!id) return null;
    const rec = await txStore(STORE_CHARS, 'readonly', (store, fb) => {
      if (!store) return fb[id] ? deepClone(fb[id]) : null;
      return store.get(id);
    });
    return rec ? normalizeCharacter(rec) : null;
  }

  // ---------------- Character CRUD ----------------
  async function getAllCharacters() {
    const all = await getAllCharactersRaw();
    const scope = getPlayerScopeCode();
    if (!scope) return all;
    return all.filter(c => c.ownerCode === scope);
  }

  async function getAllCharactersUnscoped() {
    if (!isMasterContext()) return getAllCharacters();
    return getAllCharactersRaw();
  }

  async function getCharacter(id) {
    const rec = await getCharacterRaw(id);
    if (!rec) return null;
    const scope = getPlayerScopeCode();
    if (scope && rec.ownerCode !== scope) return null;
    return rec;
  }

  async function saveCharacter(character, opts = {}) {
    const clean = normalizeCharacter(character);
    const scope = getPlayerScopeCode();
    if (scope && !opts.bypassScope) {
      const existing = await getCharacterRaw(clean.id);
      if (existing && existing.ownerCode && existing.ownerCode !== scope) {
        throw new Error('Accesso negato: questa scheda appartiene a un altro giocatore.');
      }
      if (clean.ownerCode && clean.ownerCode !== scope) {
        throw new Error('Accesso negato: codice proprietario non corrispondente.');
      }
      clean.ownerCode = scope;
      if (!clean.ownerName && window.GrimorioIdentity) {
        clean.ownerName = GrimorioIdentity.getPlayerName() || '';
      }
    }
    if (!opts.preserveSyncVersion) {
      clean.syncVersion = (parseInt(clean.syncVersion, 10) || 0) + 1;
    }
    clean.updatedAt = new Date().toISOString();
    await txStore(STORE_CHARS, 'readwrite', (store, fb, persist) => {
      if (!store) {
        fb[clean.id] = deepClone(clean);
        persist();
        return clean;
      }
      return store.put(clean);
    });
    return clean;
  }

  async function deleteCharacter(id) {
    const scope = getPlayerScopeCode();
    if (scope) {
      const existing = await getCharacterRaw(id);
      if (existing && existing.ownerCode && existing.ownerCode !== scope) {
        throw new Error('Accesso negato: non puoi eliminare la scheda di un altro giocatore.');
      }
    }
    await txStore(STORE_CHARS, 'readwrite', (store, fb, persist) => {
      if (!store) {
        delete fb[id];
        persist();
        return true;
      }
      return store.delete(id);
    });

    // Clean references in active, party & combat
    const activeId = await getActiveCharacterId();
    if (activeId === id) {
      const remaining = await getAllCharacters();
      await setActiveCharacterId(remaining[0]?.id || null);
    }

    const party = await getPartyConfig();
    if (party.memberIds.includes(id)) {
      party.memberIds = party.memberIds.filter(m => m !== id);
      await savePartyConfig(party);
    }

    const combat = await getCombatState();
    const beforeLen = combat.combatants.length;
    combat.combatants = combat.combatants.filter(c => c.characterId !== id);
    if (combat.combatants.length !== beforeLen) {
      combat.activeTurn = Math.min(combat.activeTurn, Math.max(0, combat.combatants.length - 1));
      await saveCombatState(combat);
    }
  }

  async function duplicateCharacter(id) {
    const orig = await getCharacter(id);
    if (!orig) return null;
    const clone = deepClone(orig);
    clone.id = uid('pg');
    clone.sheetUid = window.GrimorioIdentity ? GrimorioIdentity.generateSheetUid() : uid('SH').toUpperCase();
    clone.name = `${orig.name} (Copia)`;
    clone.createdAt = new Date().toISOString();
    return saveCharacter(clone);
  }

  async function assignCharacterOwner(charId, ownerCode, ownerName = '') {
    if (!isMasterContext()) throw new Error('Solo il Master può assegnare proprietari alle schede.');
    const ch = await getCharacterRaw(charId);
    if (!ch) return null;
    const cleanCode = ownerCode ? (window.GrimorioIdentity ? GrimorioIdentity.normalizePlayerCode(ownerCode) : String(ownerCode).trim().toUpperCase()) : null;
    ch.ownerCode = cleanCode || null;
    ch.ownerName = cleanCode ? String(ownerName || '').trim() : '';
    return saveCharacter(ch, { preserveSyncVersion: true });
  }

  async function getCharactersByOwnerCode(ownerCode) {
    if (!ownerCode) return [];
    const target = window.GrimorioIdentity ? GrimorioIdentity.normalizePlayerCode(ownerCode) : String(ownerCode).trim().toUpperCase();
    const all = await getAllCharactersRaw();
    return all.filter(c => c.ownerCode === target);
  }

  async function countUnownedCharacters() {
    const all = await getAllCharactersRaw();
    return all.filter(c => !c.ownerCode).length;
  }

  async function claimUnownedCharacters(ownerCode, ownerName = '') {
    const cleanCode = window.GrimorioIdentity ? GrimorioIdentity.normalizePlayerCode(ownerCode) : String(ownerCode).trim().toUpperCase();
    if (!cleanCode) return 0;
    const all = await getAllCharactersRaw();
    let count = 0;
    for (const c of all) {
      if (!c.ownerCode) {
        c.ownerCode = cleanCode;
        if (ownerName && !c.ownerName) c.ownerName = ownerName;
        await saveCharacter(c, { preserveSyncVersion: true, bypassScope: true });
        count++;
      }
    }
    return count;
  }

  async function upsertAssignedSheetsFromMaster(sheets, expectedOwnerCode) {
    const cleanCode = window.GrimorioIdentity ? GrimorioIdentity.normalizePlayerCode(expectedOwnerCode) : String(expectedOwnerCode || '').trim().toUpperCase();
    if (!cleanCode || !Array.isArray(sheets)) return [];
    const savedList = [];
    for (const raw of sheets) {
      if (!raw || !raw.id) continue;
      const incoming = normalizeCharacter(raw);
      if (incoming.ownerCode !== cleanCode) continue; // Strict filter: NEVER store sheets belonging to another player!
      const existing = await getCharacterRaw(incoming.id);
      if (existing && existing.ownerCode === cleanCode) {
        // Never overwrite a Player's equal-or-newer local sheet when reconnecting across pages!
        const localVer = parseInt(existing.syncVersion, 10) || 0;
        const incomingVer = parseInt(incoming.syncVersion, 10) || 0;
        if (localVer >= incomingVer) {
          savedList.push(existing);
          continue;
        }
        // Preserve player's local private notes & private journal entries!
        incoming.privateNotes = existing.privateNotes || '';
        const privJournal = (existing.journal || []).filter(j => j && j.isPrivate);
        const pubJournal = (incoming.journal || []).filter(j => j && !j.isPrivate);
        incoming.journal = [...privJournal, ...pubJournal];
      }
      const saved = await saveCharacter(incoming, { preserveSyncVersion: true, bypassScope: true });
      savedList.push(saved);
    }
    if (savedList.length) {
      const curActive = await getActiveCharacterId();
      if (!curActive || !savedList.some(s => s.id === curActive)) {
        await setActiveCharacterId(savedList[0].id);
      }
    }
    return savedList;
  }

  // ---------------- Campaign Store ----------------
  async function getCampaignValue(key, defaultValue) {
    const rec = await txStore(STORE_CAMPAIGN, 'readonly', (store, fb) => {
      if (!store) return fb[key] ? deepClone(fb[key]) : null;
      return store.get(key);
    });
    return rec ? rec : { key, ...deepClone(defaultValue) };
  }

  async function setCampaignValue(key, value) {
    const record = { ...deepClone(value), key };
    await txStore(STORE_CAMPAIGN, 'readwrite', (store, fb, persist) => {
      if (!store) {
        fb[key] = record;
        persist();
        return record;
      }
      return store.put(record);
    });
    return record;
  }

  async function getActiveCharacterId() {
    const rec = await getCampaignValue('active', { characterId: null });
    return rec.characterId || null;
  }

  async function setActiveCharacterId(characterId) {
    await setCampaignValue('active', { characterId: characterId || null });
    return characterId;
  }

  async function getActiveCharacter() {
    const id = await getActiveCharacterId();
    if (id) {
      const found = await getCharacter(id);
      if (found) return found;
    }
    const all = await getAllCharacters();
    if (all.length > 0) {
      await setActiveCharacterId(all[0].id);
      return all[0];
    }
    return null;
  }

  async function getPartyConfig() {
    return getCampaignValue('party', {
      name: 'Il Mio Party',
      memberIds: [],
      marchOrder: '',
      commonGold: 0,
      watches: [],
      sharedLoot: []
    });
  }

  async function savePartyConfig(party) {
    return setCampaignValue('party', party);
  }

  async function getCombatState() {
    const st = await getCampaignValue('combat', {
      encounterName: 'Nuovo Scontro',
      round: 1,
      activeTurn: 0,
      economy: { azione: true, bonus: true, reazione: true, movimento: false },
      combatants: [],
      log: []
    });
    st.combatants = (st.combatants || []).map(c => ({
      ...c,
      hidden: !!c.hidden,
      hpVisibility: c.hpVisibility || (c.role === 'ally' ? 'exact' : 'descriptor'),
      statblockId: c.statblockId || null,
      conditionDurations: c.conditionDurations && typeof c.conditionDurations === 'object' ? c.conditionDurations : {},
      legendaryMax: parseInt(c.legendaryMax, 10) || 0,
      legendaryUsed: parseInt(c.legendaryUsed, 10) || 0,
      reactionUsed: !!c.reactionUsed
    }));
    return st;
  }

  async function saveCombatState(combat) {
    return setCampaignValue('combat', combat);
  }

  async function getPublicEncounterState() {
    return getCampaignValue('publicEncounter', {
      encounterName: '',
      round: 1,
      activeTurn: 0,
      combatants: [],
      updatedAt: null
    });
  }

  async function savePublicEncounterState(state) {
    return setCampaignValue('publicEncounter', state);
  }

  async function getPublicQuests() {
    const rec = await getCampaignValue('publicQuests', { items: [], updatedAt: null });
    return Array.isArray(rec.items) ? rec.items : [];
  }

  async function savePublicQuests(items) {
    const clean = (Array.isArray(items) ? items : []).map(q => ({
      id: q.id || uid('qst'),
      title: String(q.title || 'Missione').trim(),
      giver: String(q.giver || '').trim(),
      status: ['attiva', 'completata', 'fallita'].includes(q.status) ? q.status : 'attiva',
      summary: String(q.summary || '').trim(),
      objectives: Array.isArray(q.objectives) ? q.objectives.map(o => ({ text: String(o.text || ''), done: !!o.done })) : [],
      reward: String(q.reward || '').trim()
    }));
    await setCampaignValue('publicQuests', { items: clean, updatedAt: new Date().toISOString() });
    return clean;
  }

  // ---------------- DM Store (Campaigns, NPCs, Monsters, Encounters, Notes, Handouts, Tables) ----------------
  async function getAllDmRecords() {
    const list = await txStore(STORE_DM, 'readonly', (store, fb) => {
      if (!store) return Object.values(fb).map(deepClone);
      return store.getAll();
    });
    return (list || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }

  async function getDmRecordsByType(type, campaignId = null) {
    const all = await getAllDmRecords();
    return all.filter(r => r.type === type && (!campaignId || !r.campaignId || r.campaignId === campaignId));
  }

  async function getDmRecord(id) {
    if (!id) return null;
    return txStore(STORE_DM, 'readonly', (store, fb) => {
      if (!store) return fb[id] ? deepClone(fb[id]) : null;
      return store.get(id);
    });
  }

  async function saveDmRecord(record) {
    const now = new Date().toISOString();
    const clean = {
      ...deepClone(record),
      id: record.id || uid(record.type || 'dm'),
      type: record.type || 'dmNote',
      createdAt: record.createdAt || now,
      updatedAt: now
    };
    await txStore(STORE_DM, 'readwrite', (store, fb, persist) => {
      if (!store) {
        fb[clean.id] = deepClone(clean);
        persist();
        return clean;
      }
      return store.put(clean);
    });
    return clean;
  }

  async function deleteDmRecord(id) {
    return txStore(STORE_DM, 'readwrite', (store, fb, persist) => {
      if (!store) {
        delete fb[id];
        persist();
        return true;
      }
      return store.delete(id);
    });
  }

  async function getActiveCampaignId() {
    const rec = await getCampaignValue('activeCampaign', { campaignId: null });
    return rec.campaignId || null;
  }

  async function setActiveCampaignId(campaignId) {
    await setCampaignValue('activeCampaign', { campaignId: campaignId || null });
    return campaignId;
  }

  // ---------------- Sync Inbox Store ----------------
  async function getAllInboxPackets() {
    const list = await txStore(STORE_INBOX, 'readonly', (store, fb) => {
      if (!store) return Object.values(fb).map(deepClone);
      return store.getAll();
    });
    return (list || []).sort((a, b) => (b.receivedAt || b.createdAt || '').localeCompare(a.receivedAt || a.createdAt || ''));
  }

  async function saveInboxPacket(pkt) {
    const clean = {
      ...deepClone(pkt),
      id: pkt.id || pkt.checksum || uid('pkt'),
      receivedAt: pkt.receivedAt || new Date().toISOString()
    };
    await txStore(STORE_INBOX, 'readwrite', (store, fb, persist) => {
      if (!store) {
        fb[clean.id] = deepClone(clean);
        persist();
        return clean;
      }
      return store.put(clean);
    });
    return clean;
  }

  async function deleteInboxPacket(id) {
    return txStore(STORE_INBOX, 'readwrite', (store, fb, persist) => {
      if (!store) {
        delete fb[id];
        persist();
        return true;
      }
      return store.delete(id);
    });
  }

  // ---------------- JSON Export / Import ----------------
  function downloadJson(filename, data, preferShare = false) {
    const jsonText = JSON.stringify(data, null, 2);
    if (window.AndroidBridge) {
      if (preferShare && typeof window.AndroidBridge.shareJson === 'function') {
        window.AndroidBridge.shareJson(filename, jsonText);
        return;
      }
      if (typeof window.AndroidBridge.exportJson === 'function') {
        window.AndroidBridge.exportJson(filename, jsonText);
        return;
      }
    }
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function slugify(str) {
    return (str || 'scheda')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'scheda';
  }

  function exportCharacterJson(character) {
    const payload = {
      format: 'grimorio-character',
      version: 1,
      exportedAt: new Date().toISOString(),
      character: normalizeCharacter(character)
    };
    downloadJson(`${slugify(character.name)}.grimorio.json`, payload);
  }

  async function exportDatabaseJson() {
    const isMaster = (window.GrimorioRoles ? GrimorioRoles.getRole() : localStorage.getItem('grimorio_role')) === 'master';
    const [characters, party, combat, activeId, activeCampaignId, publicEncounter, dmRecords, battlemap] = await Promise.all([
      getAllCharacters(),
      getPartyConfig(),
      getCombatState(),
      getActiveCharacterId(),
      isMaster ? getActiveCampaignId() : Promise.resolve(null),
      getPublicEncounterState(),
      isMaster ? getAllDmRecords() : Promise.resolve([]),
      isMaster ? getCampaignValue('battlemap', { empty: true }) : Promise.resolve(null)
    ]);
    const payload = {
      format: 'grimorio-database',
      version: 2,
      exportedAt: new Date().toISOString(),
      activeCharacterId: activeId,
      characters,
      party,
      combat
    };
    if (publicEncounter) {
      payload.publicEncounter = publicEncounter;
    }
    if (isMaster) {
      if (activeCampaignId) payload.activeCampaignId = activeCampaignId;
      payload.dm = dmRecords;
      if (battlemap && !battlemap.empty) payload.battlemap = battlemap;
    }
    downloadJson(`grimorio-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
  }

  async function importJsonPayload(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('File JSON non valido.');
    }

    // Grimorio Sync Packet imported as file
    if (parsed.format === 'grimorio-packet' && window.GrimorioSync) {
      return window.GrimorioSync.receivePacketObject(parsed);
    }

    // Full database backup (v1 and v2 compatible)
    if (parsed.format === 'grimorio-database' && Array.isArray(parsed.characters)) {
      const scope = getPlayerScopeCode();
      let count = 0;
      let skippedForeign = 0;
      let lastId = null;
      for (const c of parsed.characters) {
        const norm = normalizeCharacter(c);
        // Player privacy isolation: skip any sheet belonging to another player (or unowned party sheets when another owner exists)
        if (scope) {
          if (norm.ownerCode !== scope) {
            skippedForeign++;
            continue;
          }
        }
        const saved = await saveCharacter(norm, { preserveSyncVersion: true });
        lastId = saved.id;
        count++;
      }
      if (parsed.party && !scope) await savePartyConfig(parsed.party);
      // The DM combat tracker (hidden combatants, exact enemy HP) is never imported into the Player app.
      if (parsed.combat && APP_CFG.role !== 'player') await saveCombatState(parsed.combat);
      if (parsed.publicEncounter) await savePublicEncounterState(parsed.publicEncounter);
      const importerIsPlayer = APP_CFG.role === 'player';
      if (!importerIsPlayer && parsed.battlemap && typeof parsed.battlemap === 'object') await setCampaignValue('battlemap', parsed.battlemap);
      let firstImportedCampId = null;
      if (Array.isArray(parsed.dm)) {
        // The Player app never stores DM secrets, even when importing a Master backup.
        const dmRows = importerIsPlayer ? parsed.dm.filter(r => r && r.type === 'campaign') : parsed.dm;
        for (const r of dmRows) {
          await saveDmRecord(r);
          if (!firstImportedCampId && r && r.type === 'campaign' && r.id) {
            firstImportedCampId = r.id;
          }
        }
      }
      if (parsed.activeCampaignId) {
        await setActiveCampaignId(parsed.activeCampaignId);
      } else if (firstImportedCampId) {
        await setActiveCampaignId(firstImportedCampId);
      }
      if (lastId) {
        await setActiveCharacterId(lastId);
      } else if (parsed.activeCharacterId && !scope) {
        await setActiveCharacterId(parsed.activeCharacterId);
      }
      return { type: 'database', count, skippedForeign };
    }

    // Single character export or raw character object
    const rawChar = parsed.format === 'grimorio-character' ? parsed.character : (parsed.name ? parsed : null);
    if (!rawChar) {
      throw new Error('Il file non contiene una scheda Grimorio riconosciuta.');
    }

    const scope = getPlayerScopeCode();
    const toSave = normalizeCharacter(rawChar);
    if (scope) {
      if (toSave.ownerCode && toSave.ownerCode !== scope) {
        throw new Error(`Accesso negato: questa scheda appartiene al codice ${toSave.ownerCode}, non al tuo (${scope}).`);
      }
      toSave.ownerCode = scope;
      if (!toSave.ownerName && window.GrimorioIdentity) toSave.ownerName = GrimorioIdentity.getPlayerName() || '';
    }

    // Assign fresh ID & sheetUid if an identical ID already exists so we don't overwrite silently
    const existing = rawChar.id ? await getCharacterRaw(rawChar.id) : null;
    if (existing) {
      toSave.id = uid('pg');
      toSave.sheetUid = window.GrimorioIdentity ? GrimorioIdentity.generateSheetUid() : uid('SH').toUpperCase();
      toSave.name = `${toSave.name} (Importata)`;
    }
    const saved = await saveCharacter(toSave);
    await setActiveCharacterId(saved.id);
    return { type: 'character', count: 1, character: saved };
  }

  window.GrimorioDB = {
    uid,
    XP_THRESHOLDS,
    SKILL_KEYS,
    createBlankCharacter,
    normalizeCharacter,
    getAllCharacters,
    getAllCharactersUnscoped,
    getCharacter,
    saveCharacter,
    deleteCharacter,
    duplicateCharacter,
    assignCharacterOwner,
    getCharactersByOwnerCode,
    countUnownedCharacters,
    claimUnownedCharacters,
    upsertAssignedSheetsFromMaster,
    getActiveCharacterId,
    setActiveCharacterId,
    getActiveCharacter,
    getPartyConfig,
    savePartyConfig,
    getCombatState,
    saveCombatState,
    getPublicEncounterState,
    savePublicEncounterState,
    getPublicQuests,
    savePublicQuests,
    getAllDmRecords,
    getDmRecordsByType,
    getDmRecord,
    saveDmRecord,
    deleteDmRecord,
    getActiveCampaignId,
    setActiveCampaignId,
    getCampaignValue,
    setCampaignValue,
    DB_NAME,
    getAllInboxPackets,
    saveInboxPacket,
    deleteInboxPacket,
    exportCharacterJson,
    exportDatabaseJson,
    importJsonPayload
  };
})();
