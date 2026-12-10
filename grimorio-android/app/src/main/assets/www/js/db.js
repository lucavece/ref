/* ==========================================================================
   GrimorioDB — IndexedDB Persistence + Native Android / Browser JSON I/O
   100% Compatible with Grimorio Web JSON schema (grimorio-database / character)
   ========================================================================== */

(function () {
  const DB_NAME = 'GrimorioDB';
  const DB_VERSION = 1;
  const STORE_CHARS = 'characters';
  const STORE_CAMPAIGN = 'campaign';
  const FALLBACK_KEY = 'grimorio_idb_fallback_v1';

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

  function clampScore(v) {
    const n = parseInt(v, 10);
    if (Number.isNaN(n)) return 10;
    return Math.max(1, Math.min(30, n));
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
      deathSaves: {
        successes: Math.max(0, Math.min(3, parseInt(overrides.deathSaves?.successes, 10) || 0)),
        failures: Math.max(0, Math.min(3, parseInt(overrides.deathSaves?.failures, 10) || 0))
      },
      portrait: overrides.portrait || '',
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
      inventory: Array.isArray(overrides.inventory) ? overrides.inventory : [],
      features: Array.isArray(overrides.features) ? overrides.features : [],
      journal: Array.isArray(overrides.journal) ? overrides.journal : [],
      createdAt: overrides.createdAt || now,
      updatedAt: now
    };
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
      acDesc: raw.vitals?.acDesc,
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
      journal: raw.journal,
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

  function readFallback() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return { characters: {}, campaign: {} };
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
        };
        req.onsuccess = (e) => resolve(e.target.result);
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

  async function txStore(storeName, mode, operation) {
    const db = await openDb();
    if (!db || useFallback) {
      const fb = readFallback();
      const bucket = fb[storeName] || {};
      return operation(null, bucket, () => {
        fb[storeName] = bucket;
        writeFallback(fb);
      });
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

  // ---------------- Character CRUD ----------------
  async function getAllCharacters() {
    const list = await txStore(STORE_CHARS, 'readonly', (store, fb) => {
      if (!store) return Object.values(fb).map(deepClone);
      return store.getAll();
    });
    return (list || [])
      .map(normalizeCharacter)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }

  async function getCharacter(id) {
    if (!id) return null;
    const rec = await txStore(STORE_CHARS, 'readonly', (store, fb) => {
      if (!store) return fb[id] ? deepClone(fb[id]) : null;
      return store.get(id);
    });
    return rec ? normalizeCharacter(rec) : null;
  }

  async function saveCharacter(character) {
    const clean = normalizeCharacter(character);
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
    await txStore(STORE_CHARS, 'readwrite', (store, fb, persist) => {
      if (!store) {
        delete fb[id];
        persist();
        return true;
      }
      return store.delete(id);
    });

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
    clone.name = `${orig.name} (Copia)`;
    clone.createdAt = new Date().toISOString();
    return saveCharacter(clone);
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
    return getCampaignValue('combat', {
      encounterName: 'Nuovo Scontro',
      round: 1,
      activeTurn: 0,
      economy: { azione: true, bonus: true, reazione: true, movimento: false },
      combatants: [],
      log: []
    });
  }

  async function saveCombatState(combat) {
    return setCampaignValue('combat', combat);
  }

  // ---------------- JSON Export / Share / Import ----------------
  function slugify(str) {
    return (str || 'scheda')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'scheda';
  }

  function deliverJson(filename, data, preferShare = false) {
    const jsonText = JSON.stringify(data, null, 2);

    // Native Android WebView bridge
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

    // Standard browser / PWA download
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

  function exportCharacterJson(character, preferShare = false) {
    const payload = {
      format: 'grimorio-character',
      version: 1,
      exportedAt: new Date().toISOString(),
      character: normalizeCharacter(character)
    };
    deliverJson(`${slugify(character.name)}.grimorio.json`, payload, preferShare);
  }

  async function exportDatabaseJson(preferShare = false) {
    const [characters, party, combat, activeId] = await Promise.all([
      getAllCharacters(),
      getPartyConfig(),
      getCombatState(),
      getActiveCharacterId()
    ]);
    const payload = {
      format: 'grimorio-database',
      version: 1,
      exportedAt: new Date().toISOString(),
      activeCharacterId: activeId,
      characters,
      party,
      combat
    };
    deliverJson(`grimorio-backup-${new Date().toISOString().slice(0, 10)}.json`, payload, preferShare);
  }

  async function importJsonPayload(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('File JSON non valido.');
    }

    if (parsed.format === 'grimorio-database' && Array.isArray(parsed.characters)) {
      let count = 0;
      let lastId = null;
      for (const c of parsed.characters) {
        const saved = await saveCharacter(c);
        lastId = saved.id;
        count++;
      }
      if (parsed.party) await savePartyConfig(parsed.party);
      if (parsed.combat) await saveCombatState(parsed.combat);
      if (parsed.activeCharacterId) {
        await setActiveCharacterId(parsed.activeCharacterId);
      } else if (lastId) {
        await setActiveCharacterId(lastId);
      }
      return { type: 'database', count };
    }

    const rawChar = parsed.format === 'grimorio-character' ? parsed.character : (parsed.name ? parsed : null);
    if (!rawChar) {
      throw new Error('Il file non contiene una scheda Grimorio riconosciuta.');
    }

    const existing = rawChar.id ? await getCharacter(rawChar.id) : null;
    const toSave = normalizeCharacter(rawChar);
    if (existing) {
      toSave.id = uid('pg');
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
    getCharacter,
    saveCharacter,
    deleteCharacter,
    duplicateCharacter,
    getActiveCharacterId,
    setActiveCharacterId,
    getActiveCharacter,
    getPartyConfig,
    savePartyConfig,
    getCombatState,
    saveCombatState,
    exportCharacterJson,
    exportDatabaseJson,
    importJsonPayload
  };
})();
