/* ==========================================================================
   GrimorioSync — Offline Packet Protocol (GRM1:), Sanitizer & Sync Engine
   ========================================================================== */

(function () {
  const DEVICE_KEY = 'grimorio_device_id';
  const APPLIED_KEY = 'grimorio_applied_packets_v1';
  const ANNOUNCED_ROLLS_KEY = 'grimorio_announced_rolls_v1';

  // Pending multi-part QR buffer
  const partBuffer = {};

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = GrimorioDB.uid('dev');
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  }

  function getAppliedHashes() {
    try {
      const arr = JSON.parse(localStorage.getItem(APPLIED_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function markPacketApplied(checksum) {
    if (!checksum) return;
    const set = new Set(getAppliedHashes());
    set.add(checksum);
    const arr = [...set].slice(-200);
    try { localStorage.setItem(APPLIED_KEY, JSON.stringify(arr)); } catch { /* ignore */ }
  }

  function isPacketApplied(checksum) {
    return !!checksum && getAppliedHashes().includes(checksum);
  }

  // ---------------- Announced Rolls (Player optional transparency) ----------------
  function getAnnouncedRolls() {
    try {
      const arr = JSON.parse(sessionStorage.getItem(ANNOUNCED_ROLLS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function addAnnouncedRoll(label, result) {
    const arr = getAnnouncedRolls();
    arr.unshift({
      label: String(label || 'Tiro'),
      result: String(result || ''),
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    });
    if (arr.length > 12) arr.pop();
    try { sessionStorage.setItem(ANNOUNCED_ROLLS_KEY, JSON.stringify(arr)); } catch { /* ignore */ }
  }

  function clearAnnouncedRolls() {
    try { sessionStorage.removeItem(ANNOUNCED_ROLLS_KEY); } catch { /* ignore */ }
  }

  // ---------------- Descriptive HP for Players ----------------
  function hpToDescriptor(cur, max) {
    const c = parseInt(cur, 10) || 0;
    const m = Math.max(1, parseInt(max, 10) || 1);
    if (c <= 0) return 'A terra';
    const pct = (c / m) * 100;
    if (pct <= 30) return 'Gravemente ferito';
    if (pct < 85) return 'Ferito';
    return 'Illeso';
  }

  // ---------------- CENTRALIZED SANITIZER (Zero-Leak Boundary) ----------------
  function sanitizeForPlayers(packet) {
    const clean = JSON.parse(JSON.stringify(packet));
    const p = clean.payload || {};

    // Always strip any DM-only keys if accidentally attached
    delete p.dmNotes;
    delete p.dm;
    delete p.secrets;
    delete p.hiddenRolls;
    delete p.statblocks;
    delete p.monsters;

    if (p.publicEncounter && Array.isArray(p.publicEncounter.combatants)) {
      const visible = [];
      p.publicEncounter.combatants.forEach((c) => {
        if (c.hidden) return; // NEVER expose hidden combatants
        const vis = c.hpVisibility || (c.role === 'ally' ? 'exact' : 'descriptor');
        const out = {
          id: c.id,
          characterId: c.characterId || null,
          name: c.name,
          role: c.role,
          init: c.init,
          conditions: Array.isArray(c.conditions) ? [...c.conditions] : [],
          hpVisibility: vis
        };
        if (vis === 'exact') {
          out.hp = c.hp;
          out.maxHp = c.maxHp;
        } else if (vis === 'descriptor') {
          out.hpStatus = c.hpStatus || hpToDescriptor(c.hp, c.maxHp);
        }
        // When vis === 'hidden': neither exact hp nor descriptor is included!
        visible.push(out);
      });
      p.publicEncounter.combatants = visible;
    }

    clean.payload = p;
    return clean;
  }

  function sanitizeCharacterForMaster(char, opts = {}) {
    const mode = (opts && opts.mode) || 'compact';
    const copy = JSON.parse(JSON.stringify(GrimorioDB.normalizeCharacter(char)));
    // Strip player private notes and private journal entries
    copy.privateNotes = '';
    const pubJournal = (copy.journal || []).filter(e => !e.isPrivate);
    copy.journal = mode === 'full' ? pubJournal : pubJournal.slice(0, 3);
    copy.inbox = []; // No need to echo back received handouts
    if (mode !== 'full' && copy.portrait && copy.portrait.length > 800) {
      copy.portrait = ''; // Keep QR compact; full portrait synced via JSON file
    }
    return copy;
  }

  // ---------------- Checksum & Compression ----------------
  async function sha256Hex(str) {
    if (window.crypto && crypto.subtle) {
      const buf = new TextEncoder().encode(str);
      const hash = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function compressBytes(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return new Uint8Array(buf);
    } catch { return null; }
  }

  async function decompressBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Decompressione non supportata da questo browser.');
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  // ---------------- Packet Creation, Encoding & Validation ----------------
  async function createPacket(type, payload, opts = {}) {
    const role = opts.senderRole || (window.GrimorioRoles ? GrimorioRoles.getRole() : 'player') || 'player';
    let pkt = {
      format: 'grimorio-packet',
      version: 1,
      type,
      campaignId: opts.campaignId || (await GrimorioDB.getActiveCampaignId()) || null,
      sender: {
        role,
        name: opts.senderName || (role === 'master' ? 'Dungeon Master' : 'Giocatore'),
        deviceId: getDeviceId()
      },
      recipient: opts.recipient || 'all',
      createdAt: new Date().toISOString(),
      payload: payload || {}
    };

    if (type === 'master-push' || type === 'campaign-invite') {
      pkt = sanitizeForPlayers(pkt);
    }

    pkt.checksum = await sha256Hex(JSON.stringify(pkt.payload));
    return pkt;
  }

  async function encodeText(packet) {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(packet));
    const compressed = await compressBytes(jsonBytes);
    if (compressed && compressed.length < jsonBytes.length) {
      return 'GRM1:' + bytesToBase64Url(compressed);
    }
    return 'GRM0:' + bytesToBase64Url(jsonBytes);
  }

  async function decodeText(rawText) {
    const txt = String(rawText || '').trim();
    if (!txt) throw new Error('Codice vuoto.');

    // Multi-part QR chunk: GRM1:<idx>/<tot>:<id>:<chunk>
    const multi = txt.match(/^(GRM[01]):(\d+)\/(\d+):([^:]+):([\s\S]+)$/);
    if (multi) {
      const [, prefix, idxStr, totStr, batchId, chunk] = multi;
      const idx = parseInt(idxStr, 10);
      const tot = parseInt(totStr, 10);
      partBuffer[batchId] = partBuffer[batchId] || { prefix, tot, parts: {} };
      partBuffer[batchId].parts[idx] = chunk;
      const got = Object.keys(partBuffer[batchId].parts).length;
      if (got < tot) {
        return { partial: true, received: got, total: tot, batchId };
      }
      let joined = '';
      for (let i = 1; i <= tot; i++) joined += partBuffer[batchId].parts[i] || '';
      delete partBuffer[batchId];
      return decodeText(`${prefix}:${joined}`);
    }

    if (txt.startsWith('{')) {
      return JSON.parse(txt);
    }
    if (txt.startsWith('GRM1:')) {
      const bytes = base64UrlToBytes(txt.slice(5).replace(/\s+/g, ''));
      const plain = await decompressBytes(bytes);
      return JSON.parse(new TextDecoder().decode(plain));
    }
    if (txt.startsWith('GRM0:')) {
      const bytes = base64UrlToBytes(txt.slice(5).replace(/\s+/g, ''));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    throw new Error('Formato codice non riconosciuto (atteso GRM1:, GRM0: o JSON).');
  }

  async function validatePacket(packet, opts = {}) {
    if (!packet || typeof packet !== 'object' || packet.format !== 'grimorio-packet') {
      throw new Error('Non è un pacchetto Grimorio valido.');
    }
    if (packet.version !== 1) {
      throw new Error(`Versione pacchetto non supportata (v${packet.version}).`);
    }
    const allowed = ['campaign-invite', 'player-sync', 'master-push'];
    if (!allowed.includes(packet.type)) {
      throw new Error(`Tipo pacchetto sconosciuto: ${packet.type}`);
    }
    const expected = await sha256Hex(JSON.stringify(packet.payload || {}));
    if (packet.checksum && packet.checksum !== expected) {
      throw new Error('Checksum non valido: il pacchetto potrebbe essere corrotto o incompleto.');
    }
    if (!opts.skipIdempotency && isPacketApplied(packet.checksum)) {
      throw new Error('Questo pacchetto è già stato applicato.');
    }
    const activeCmp = await GrimorioDB.getActiveCampaignId();
    if (packet.type !== 'campaign-invite' && activeCmp && packet.campaignId && packet.campaignId !== activeCmp && !opts.ignoreCampaignMismatch) {
      throw new Error('Questo pacchetto appartiene a una campagna diversa da quella attiva.');
    }
    return true;
  }

  // ---------------- Builders ----------------
  async function buildCampaignInvitePacket(campaign, masterName = 'Dungeon Master') {
    const chars = await GrimorioDB.getAllCharacters();
    const members = chars.filter(c => c.campaignId === campaign.id).map(c => ({ id: c.id, name: c.name, className: c.className, level: c.level }));
    return createPacket('campaign-invite', {
      campaign: { id: campaign.id, name: campaign.name, description: campaign.description || '' },
      masterName,
      members
    }, { campaignId: campaign.id, senderRole: 'master', senderName: masterName, recipient: 'all' });
  }

  async function buildPlayerSyncPacket(character, optsOrBool = {}) {
    const opts = (typeof optsOrBool === 'boolean')
      ? { includeAnnouncedRolls: optsOrBool, mode: 'compact' }
      : Object.assign({ includeAnnouncedRolls: true, mode: 'compact' }, optsOrBool || {});
    const cleanChar = sanitizeCharacterForMaster(character, { mode: opts.mode });
    const rolls = opts.includeAnnouncedRolls ? getAnnouncedRolls() : [];
    const pkt = await createPacket('player-sync', {
      mode: opts.mode,
      character: cleanChar,
      announcedRolls: rolls
    }, {
      campaignId: character.campaignId || null,
      senderRole: 'player',
      senderName: character.name,
      recipient: 'master'
    });
    return pkt;
  }

  async function buildPublicEncounterPacket(arg1, arg2, arg3) {
    // Support both (combat, allCharacters, campaignId) and (campaignId, combat)
    let combat, allCharacters, campaignId;
    if (typeof arg1 === 'string' || arg1 == null) {
      campaignId = arg1 || (await GrimorioDB.getActiveCampaignId());
      combat = arg2 || (await GrimorioDB.getCombatState());
      allCharacters = Array.isArray(arg3) ? arg3 : (await GrimorioDB.getAllCharacters());
    } else {
      combat = arg1;
      allCharacters = Array.isArray(arg2) ? arg2 : (await GrimorioDB.getAllCharacters());
      campaignId = arg3 || (await GrimorioDB.getActiveCampaignId());
    }
    const byId = new Map((allCharacters || []).map(c => [c.id, c]));
    const rawCombatants = (combat.combatants || []).map(c => {
      const ch = c.characterId ? byId.get(c.characterId) : null;
      return {
        id: c.id,
        characterId: c.characterId || null,
        name: c.name,
        role: c.role,
        init: c.init ?? c.initiative ?? 0,
        hp: ch ? ch.vitals.hp : c.hp,
        maxHp: ch ? ch.vitals.maxHp : c.maxHp,
        conditions: ch ? (ch.conditions || []) : (c.conditions || []),
        hidden: !!c.hidden,
        hpVisibility: c.hpVisibility || (c.role === 'ally' ? 'exact' : 'descriptor')
      };
    });

    // Recompute activeTurn index after hidden combatants are removed inside sanitizeForPlayers
    const activeCombId = combat.combatants?.[combat.activeTurn]?.id || null;
    const pkt = await createPacket('master-push', {
      publicEncounter: {
        encounterName: combat.encounterName || 'Scontro',
        round: combat.round || 1,
        activeCombatantId: activeCombId,
        combatants: rawCombatants,
        updatedAt: new Date().toISOString()
      }
    }, { campaignId, senderRole: 'master', recipient: 'all' });

    const visList = pkt.payload.publicEncounter.combatants;
    const visIdx = activeCombId ? visList.findIndex(x => x.id === activeCombId) : 0;
    pkt.payload.publicEncounter.activeTurn = visIdx >= 0 ? visIdx : 0;
    pkt.checksum = await sha256Hex(JSON.stringify(pkt.payload));
    return pkt;
  }

  async function buildMasterPushPacket(arg1, arg2) {
    // Support both ({ campaignId, recipient, xp, coins, loot, handout, ... }) and (campaignId, payloadObj)
    let opts = arg1 || {};
    if (typeof arg1 === 'string' || arg1 == null) {
      const p = arg2 || {};
      const lootItems = Array.isArray(p.loot) ? p.loot : (p.loot && Array.isArray(p.loot.items) ? p.loot.items : []);
      const coins = p.coins || (p.loot && p.loot.coins ? p.loot.coins : null);
      const handout = p.handout || (Array.isArray(p.handouts) && p.handouts[0] ? { title: p.handouts[0].title, body: p.handouts[0].body || p.handouts[0].text || '' } : null);
      opts = {
        campaignId: arg1 || (await GrimorioDB.getActiveCampaignId()),
        recipient: p.recipient || (p.targetCharacterId === '*' || !p.targetCharacterId ? 'all' : p.targetCharacterId),
        xp: p.xp || 0,
        coins,
        loot: lootItems,
        handout,
        condition: p.condition || null,
        damage: p.damage || 0
      };
    }
    const { campaignId, recipient = 'all', xp = 0, coins = null, loot = [], handout = null, condition = null, damage = 0 } = opts;
    const payload = {};
    if (xp > 0) payload.xp = parseInt(xp, 10);
    if (coins && (coins.mo || coins.ma || coins.mr)) payload.coins = coins;
    if (Array.isArray(loot) && loot.length) payload.loot = loot;
    if (handout && (handout.title || handout.body || handout.text)) {
      payload.handout = { title: handout.title || 'Handout', body: handout.body || handout.text || '' };
    }
    if (condition) payload.condition = condition;
    if (damage > 0) payload.damage = parseInt(damage, 10);
    return createPacket('master-push', payload, { campaignId, senderRole: 'master', recipient });
  }

  // ---------------- Character Diff (Master Confirmation UI) ----------------
  function computeCharacterDiff(localChar, incomingChar) {
    if (!localChar) return [{ field: 'Nuovo Personaggio', before: '—', after: `${incomingChar.name} (Liv. ${incomingChar.level})` }];
    const diffs = [];
    if (localChar.level !== incomingChar.level) diffs.push({ field: 'Livello', before: localChar.level, after: incomingChar.level });
    if (localChar.xp !== incomingChar.xp) diffs.push({ field: 'PE', before: localChar.xp, after: incomingChar.xp });
    if (localChar.vitals.hp !== incomingChar.vitals.hp || localChar.vitals.maxHp !== incomingChar.vitals.maxHp) {
      diffs.push({ field: 'Punti Ferita', before: `${localChar.vitals.hp}/${localChar.vitals.maxHp}`, after: `${incomingChar.vitals.hp}/${incomingChar.vitals.maxHp}` });
    }
    if (localChar.vitals.ac !== incomingChar.vitals.ac) diffs.push({ field: 'CA', before: localChar.vitals.ac, after: incomingChar.vitals.ac });
    if ((localChar.inventory || []).length !== (incomingChar.inventory || []).length) {
      diffs.push({ field: 'Oggetti Inventario', before: (localChar.inventory || []).length, after: (incomingChar.inventory || []).length });
    }
    if ((localChar.spells || []).length !== (incomingChar.spells || []).length) {
      diffs.push({ field: 'Incantesimi', before: (localChar.spells || []).length, after: (incomingChar.spells || []).length });
    }
    const c1 = (localChar.conditions || []).join(', ') || 'Nessuno';
    const c2 = (incomingChar.conditions || []).join(', ') || 'Nessuno';
    if (c1 !== c2) diffs.push({ field: 'Condizioni', before: c1, after: c2 });
    if (localChar.coins.mo !== incomingChar.coins.mo) diffs.push({ field: 'Oro (MO)', before: localChar.coins.mo, after: incomingChar.coins.mo });
    if (!diffs.length) diffs.push({ field: 'Aggiornamento minore', before: `v${localChar.syncVersion || 0}`, after: `v${incomingChar.syncVersion || 0}` });
    return diffs;
  }

  // ---------------- Receive & Apply Inbox ----------------
  async function receivePacketObject(packet, opts = {}) {
    await validatePacket(packet, opts);
    const saved = await GrimorioDB.saveInboxPacket(packet);
    if (window.Grimorio) {
      const niceType = packet.type === 'player-sync' ? 'Scheda del Giocatore' : packet.type === 'campaign-invite' ? 'Invito Campagna' : 'Aggiornamento dal Master';
      window.Grimorio.showToast('Contenuto Ricevuto', `Nuovo pacchetto "${niceType}" in Scambio Offline → In arrivo`, 'sync', false);
    }
    return { type: 'packet', packet: saved };
  }

  async function receiveExternal(rawText) {
    try {
      const decoded = await decodeText(rawText);
      if (decoded && decoded.partial) {
        if (window.Grimorio) {
          window.Grimorio.showToast('QR Multi-parte', `Scansionata parte ${decoded.received}/${decoded.total}. Inquadra la prossima.`, 'qr_code_scanner', false);
        }
        return Object.assign({ ok: true }, decoded);
      }
      const res = await receivePacketObject(decoded, { ignoreCampaignMismatch: true });
      if (window.GrimorioApp) window.GrimorioApp.navigate('sync');
      return Object.assign({ ok: true }, res);
    } catch (err) {
      if (window.Grimorio) window.Grimorio.showToast('Errore Pacchetto', err.message, 'error', false);
      return { ok: false, error: err.message };
    }
  }

  async function applyInboxPacket(pktId, opts = {}) {
    const all = await GrimorioDB.getAllInboxPackets();
    const pkt = all.find(x => x.id === pktId);
    if (!pkt) throw new Error('Pacchetto non trovato.');

    const p = pkt.payload || {};
    let summary = 'Pacchetto applicato';

    if (pkt.type === 'campaign-invite' && p.campaign) {
      await GrimorioDB.saveDmRecord({
        id: p.campaign.id,
        type: 'campaign',
        name: p.campaign.name,
        description: p.campaign.description || '',
        masterName: p.masterName || 'Dungeon Master'
      });
      await GrimorioDB.setActiveCampaignId(p.campaign.id);
      const targetCharId = opts.characterId || (await GrimorioDB.getActiveCharacterId());
      if (targetCharId) {
        const ch = await GrimorioDB.getCharacter(targetCharId);
        if (ch) {
          ch.campaignId = p.campaign.id;
          await GrimorioDB.saveCharacter(ch, { preserveSyncVersion: true });
        }
      }
      summary = `Unito alla campagna "${p.campaign.name}"`;
    } else if (pkt.type === 'player-sync' && p.character) {
      const incoming = GrimorioDB.normalizeCharacter(p.character);
      const existing = await GrimorioDB.getCharacter(incoming.id);
      if (existing) {
        // Preserve any local DM-only notes if needed, update character fields
        incoming.privateNotes = existing.privateNotes || '';
      }
      incoming.lastSyncedAt = new Date().toISOString();
      if (!incoming.campaignId) incoming.campaignId = await GrimorioDB.getActiveCampaignId();
      await GrimorioDB.saveCharacter(incoming, { preserveSyncVersion: true });
      const party = await GrimorioDB.getPartyConfig();
      if (!party.memberIds.includes(incoming.id)) {
        party.memberIds.push(incoming.id);
        await GrimorioDB.savePartyConfig(party);
      }
      summary = `Scheda "${incoming.name}" aggiornata nel Party`;
    } else if (pkt.type === 'master-push') {
      if (p.publicEncounter) {
        await GrimorioDB.savePublicEncounterState(p.publicEncounter);
        summary = `Stato incontro "${p.publicEncounter.encounterName}" aggiornato`;
      }
      const ch = await GrimorioDB.getActiveCharacter();
      if (ch && (pkt.recipient === 'all' || pkt.recipient === ch.id)) {
        const res = await applyMasterPayload(ch, p);
        if (res.changed) summary = `Aggiornamenti del Master applicati a ${ch.name}`;
      }
    }

    markPacketApplied(pkt.checksum);
    await GrimorioDB.deleteInboxPacket(pkt.id);
    return { ok: true, summary, packet: pkt };
  }

  // Shared by offline master-push packets and live `loot:push` events
  async function applyMasterPayload(ch, p) {
    p = p || {};
    let changed = false;
        if (p.xp > 0) { ch.xp = (parseInt(ch.xp, 10) || 0) + p.xp; changed = true; }
        if (p.coins) {
          ch.coins.mo = (ch.coins.mo || 0) + (parseInt(p.coins.mo, 10) || 0);
          ch.coins.ma = (ch.coins.ma || 0) + (parseInt(p.coins.ma, 10) || 0);
          ch.coins.mr = (ch.coins.mr || 0) + (parseInt(p.coins.mr, 10) || 0);
          changed = true;
        }
        if (Array.isArray(p.loot) && p.loot.length) {
          p.loot.forEach(item => {
            const existing = ch.inventory.find(i => i.name.toLowerCase() === String(item.name || '').toLowerCase());
            if (existing) existing.qty = (parseInt(existing.qty, 10) || 1) + (parseInt(item.qty, 10) || 1);
            else ch.inventory.push({
              id: GrimorioDB.uid('it'),
              name: item.name,
              category: item.category || 'zaino',
              qty: parseInt(item.qty, 10) || 1,
              unitWeight: parseFloat(item.unitWeight) || 0.2,
              value: item.value || '',
              rarity: item.rarity || 'Comune',
              props: item.props || '',
              formula: item.formula || '',
              equipped: false,
              magic: !!item.magic,
              requiresAttunement: !!item.requiresAttunement,
              attuned: false,
              description: item.description || '',
              notes: item.notes || 'Ricevuto dal Master'
            });
          });
          changed = true;
        }
        if (p.handout) {
          ch.inbox = ch.inbox || [];
          ch.inbox.unshift({
            id: GrimorioDB.uid('ho'),
            title: p.handout.title || 'Messaggio dal Master',
            body: p.handout.body || '',
            image: p.handout.image || '',
            receivedAt: new Date().toISOString()
          });
          changed = true;
        }
        if (p.condition && !ch.conditions.includes(p.condition)) {
          ch.conditions.push(p.condition);
          changed = true;
        }
        let concDC = null;
        if (p.damage > 0 && window.Grimorio && window.Grimorio.applyHpChange) {
          const res = window.Grimorio.applyHpChange(ch, { kind: 'damage', amount: p.damage });
          concDC = res.concentrationDC;
          changed = true;
        }
        if (changed) {
          await GrimorioDB.saveCharacter(ch);
          if (concDC && window.Grimorio.openConcentrationPrompt) {
            setTimeout(() => window.Grimorio.openConcentrationPrompt(ch, concDC), 200);
          }
        }
    return { changed, character: ch };
  }

  // ---------------- QR Chunking & Delivery Helpers ----------------
  function splitForQr(codeText) {
    const maxLen = (window.GrimorioQR && GrimorioQR.MAX_BYTES_PER_QR) || 200;
    if (codeText.length <= maxLen) return [codeText];
    const prefix = codeText.slice(0, 4); // GRM1 or GRM0
    const body = codeText.slice(5);
    const batchId = Math.random().toString(36).slice(2, 6);
    const chunkSize = maxLen - 18;
    const chunks = [];
    for (let i = 0; i < body.length; i += chunkSize) {
      chunks.push(body.slice(i, i + chunkSize));
    }
    return chunks.map((ch, idx) => `${prefix}:${idx + 1}/${chunks.length}:${batchId}:${ch}`);
  }

  function exportPacketFile(packet, preferShare = false) {
    const fname = `grimorio-${packet.type}-${new Date().toISOString().slice(0, 10)}.grimorio-pkt.json`;
    const jsonText = JSON.stringify(packet, null, 2);
    if (window.AndroidBridge) {
      if (preferShare && typeof window.AndroidBridge.shareJson === 'function') {
        window.AndroidBridge.shareJson(fname, jsonText);
        return;
      }
      if (typeof window.AndroidBridge.exportJson === 'function') {
        window.AndroidBridge.exportJson(fname, jsonText);
        return;
      }
    }
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function sharePacketText(packetOrTitle, maybeCode) {
    let title = 'Pacchetto Grimorio';
    let code = '';
    if (typeof packetOrTitle === 'string') {
      title = packetOrTitle || title;
      code = String(maybeCode || '');
    } else if (packetOrTitle) {
      title = `Pacchetto Grimorio (${packetOrTitle.type || 'sync'})`;
      code = await encodeText(packetOrTitle);
    }
    if (!code) return '';
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(title, code);
      return code;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title, text: code });
        return code;
      } catch {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        if (window.Grimorio) window.Grimorio.showToast('Copiato', 'Codice offline copiato: puoi incollarlo su WhatsApp o nell\'altro dispositivo!', 'content_copy', false);
      } catch {}
    }
    return code;
  }

  // Safe, quote-free packet presenter modal/sheet (avoids JSON.stringify inside onclick)
  let _presented = null;
  function _renderPresentedModal() {
    if (!_presented) return;
    const { title, subtitle, encoded, chunks, idx } = _presented;
    const qrSvg = window.GrimorioQR ? GrimorioQR.toSvg(chunks[idx], 210) : '';
    const esc = window.Grimorio ? window.Grimorio.escapeHtml : (s => String(s ?? ''));
    const body = `
      <div class="stack-md">
        ${subtitle ? `<p class="t-body-sm c-muted">${subtitle}</p>` : ''}
        <div class="qr-box">
          ${qrSvg || '<div class="t-body-sm">Contenuto grande: usa "Copia codice" o "Esporta file" per inviarlo facilmente.</div>'}
          ${chunks.length > 3 ? `<div class="t-body-sm c-muted" style="text-align:center;">Contenuto lungo (${chunks.length} QR): è più veloce usare <strong>Copia codice</strong> (su WhatsApp/Telegram) o <strong>Esporta file</strong>.</div>` : ''}
          ${chunks.length > 1 ? `
            <div class="row-sm">
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioSync._stepPresented(-1)">◀</button>
              <span class="t-label-sm">Parte ${idx + 1} di ${chunks.length}</span>
              <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioSync._stepPresented(1)">▶</button>
            </div>
          ` : `<div class="t-label-sm">Mostra questo QR all'altro dispositivo</div>`}
        </div>
        <div class="sync-code-box">${esc(encoded)}</div>
        <div class="row-sm" style="flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioSync._copyPresented()">Copia codice</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioSync._sharePresented()">Condividi</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioSync._exportPresented()">Esporta file</button>
        </div>
      </div>
    `;
    if (window.GrimorioApp && window.GrimorioApp.openSheet) {
      window.GrimorioApp.openSheet(title, body);
    } else if (window.Grimorio && window.Grimorio.openUtilityModal) {
      window.Grimorio.openUtilityModal(title, body);
    }
  }

  async function presentPacket(title, packet, subtitle = '') {
    const encoded = await encodeText(packet);
    const chunks = splitForQr(encoded);
    _presented = { title, subtitle, packet, encoded, chunks, idx: 0 };
    _renderPresentedModal();
    return _presented;
  }

  function _stepPresented(delta) {
    if (!_presented) return;
    const len = _presented.chunks.length;
    _presented.idx = (_presented.idx + delta + len) % len;
    _renderPresentedModal();
  }

  async function _copyPresented() {
    if (!_presented) return;
    try {
      await navigator.clipboard.writeText(_presented.encoded);
      if (window.Grimorio) window.Grimorio.showToast('Copiato', 'Codice offline copiato: puoi incollarlo su WhatsApp o nell\'altro dispositivo!', 'content_copy', false);
    } catch {
      if (window.Grimorio) window.Grimorio.showToast('Copia manuale', 'Seleziona il codice dal riquadro', 'info', false);
    }
  }

  async function _sharePresented() {
    if (!_presented) return;
    await sharePacketText(_presented.title, _presented.encoded);
  }

  function _exportPresented() {
    if (!_presented) return;
    exportPacketFile(_presented.packet);
  }

  // Optional QR Scan hook (Web BarcodeDetector or AndroidBridge.scanQr)
  let pendingScanCallback = null;
  function canScanQr() {
    return (typeof window.BarcodeDetector !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ||
      (window.AndroidBridge && typeof window.AndroidBridge.scanQr === 'function');
  }

  function onQrScanned(text) {
    if (typeof pendingScanCallback === 'function') {
      const cb = pendingScanCallback;
      pendingScanCallback = null;
      cb(text);
    } else if (text) {
      receiveExternal(text);
    }
  }

  function startQrScan(onText) {
    pendingScanCallback = onText;
    if (window.AndroidBridge && typeof window.AndroidBridge.scanQr === 'function') {
      window.AndroidBridge.scanQr();
      return true;
    }
    return false;
  }

  window.GrimorioSync = {
    getDeviceId,
    hpToDescriptor,
    getAnnouncedRolls,
    addAnnouncedRoll,
    clearAnnouncedRolls,
    sanitizeForPlayers,
    sanitizeCharacterForMaster,
    createPacket,
    encodeText,
    encodePacket: encodeText,
    decodeText,
    validatePacket,
    buildCampaignInvitePacket,
    buildPlayerSyncPacket,
    buildPublicEncounterPacket,
    buildMasterPushPacket,
    computeCharacterDiff,
    receivePacketObject,
    receiveExternal,
    applyInboxPacket,
    applyMasterPayload,
    splitForQr,
    exportPacketFile,
    sharePacketText,
    presentPacket,
    _stepPresented,
    _copyPresented,
    _sharePresented,
    _exportPresented,
    canScanQr,
    isQrScanAvailable: canScanQr,
    startQrScan,
    onQrScanned
  };
})();
