/* ==========================================================================
   GrimorioBattlemap — Tactical SVG Grid, Tokens, Fog-of-War, Walls, AoE & Ruler
   Shared between Master (full control) and Player (sanitized view + own token).
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'battlemap';
  const CELL_PX = 44;

  const TERRAINS = {
    stone:  { name: 'Pietra / Dungeon', bg: '#2c2927', line: 'rgba(255,255,255,0.12)', wall: '#57534e' },
    tavern: { name: 'Taverna / Legno',  bg: '#3f2a1d', line: 'rgba(255,236,200,0.13)', wall: '#78350f' },
    forest: { name: 'Foresta / Radura', bg: '#1e3322', line: 'rgba(210,255,215,0.12)', wall: '#365314' },
    crypt:  { name: 'Cripta / Ombra',   bg: '#1c1926', line: 'rgba(200,190,255,0.12)', wall: '#4c1d95' },
    sand:   { name: 'Deserto / Arena',  bg: '#59452a', line: 'rgba(255,244,214,0.16)', wall: '#92400e' },
    parchment: { name: 'Pergamena',     bg: '#e8d7b4', line: 'rgba(92,66,41,0.22)',    wall: '#5c4229' }
  };

  const MAP_PRESETS = {
    tavern: {
      name: 'Taverna del Drago Dorato',
      cols: 16, rows: 12, terrain: 'tavern', fogEnabled: false,
      walls: ['0,0','1,0','2,0','3,0','4,0','5,0','6,0','7,0','8,0','9,0','10,0','11,0','12,0','13,0','14,0','15,0',
              '0,11','1,11','2,11','3,11','4,11','5,11','6,11','9,11','10,11','11,11','12,11','13,11','14,11','15,11',
              '0,1','0,2','0,3','0,4','0,5','0,6','0,7','0,8','0,9','0,10',
              '15,1','15,2','15,3','15,4','15,5','15,6','15,7','15,8','15,9','15,10',
              '3,3','4,3','11,3','12,3','3,7','4,7','11,7','12,7','7,2','8,2'],
      doors: { '7,11': { open: false }, '8,11': { open: false } },
      difficult: []
    },
    clearing: {
      name: 'Radura nel Bosco',
      cols: 16, rows: 12, terrain: 'forest', fogEnabled: false,
      walls: ['1,1','2,1','1,2','13,1','14,1','14,2','1,9','1,10','2,10','13,10','14,10','14,9','6,4','9,7','4,8','11,3'],
      doors: {},
      difficult: ['5,5','6,5','5,6','10,6','10,7']
    },
    dungeon: {
      name: 'Corridoio & Cripta',
      cols: 16, rows: 12, terrain: 'crypt', fogEnabled: true,
      revealed: ['1,5','1,6','2,5','2,6','3,5','3,6','4,5','4,6','5,5','5,6'],
      walls: ['0,4','1,4','2,4','3,4','4,4','5,4','6,4','0,7','1,7','2,7','3,7','4,7','5,7','6,7',
              '6,1','6,2','6,3','6,8','6,9','6,10','10,3','10,8','13,3','13,8'],
      doors: { '6,5': { open: false }, '6,6': { open: false } },
      difficult: ['8,5','8,6','9,5']
    },
    arena: {
      name: 'Arena Gladiatoria',
      cols: 16, rows: 12, terrain: 'sand', fogEnabled: false,
      walls: ['4,3','4,8','11,3','11,8','7,5','8,6'],
      doors: {},
      difficult: ['7,4','8,4','7,7','8,7']
    }
  };

  function cellKey(x, y) { return `${x},${y}`; }

  function clampSize(s) {
    const n = parseInt(s, 10) || 1;
    return Math.max(1, Math.min(3, n));
  }

  function createDefaultState(overrides = {}) {
    const cleanDoors = {};
    if (overrides.doors && typeof overrides.doors === 'object' && !Array.isArray(overrides.doors)) {
      Object.entries(overrides.doors).forEach(([k, v]) => {
        if (v && typeof v === 'object') cleanDoors[k] = { open: !!v.open };
      });
    }
    return {
      name: overrides.name || 'Mappa Tattica',
      cols: Math.max(6, Math.min(30, parseInt(overrides.cols, 10) || 16)),
      rows: Math.max(6, Math.min(24, parseInt(overrides.rows, 10) || 12)),
      cellMeters: 1.5,
      terrain: overrides.terrain && TERRAINS[overrides.terrain] ? overrides.terrain : 'stone',
      bgImage: typeof overrides.bgImage === 'string' ? overrides.bgImage : '',
      fogEnabled: !!overrides.fogEnabled,
      revealed: Array.isArray(overrides.revealed) ? [...overrides.revealed] : [],
      walls: Array.isArray(overrides.walls) ? [...overrides.walls] : [],
      doors: cleanDoors,
      difficult: Array.isArray(overrides.difficult) ? [...overrides.difficult] : [],
      tokens: Array.isArray(overrides.tokens) ? overrides.tokens.map(t => ({ ...t, size: clampSize(t.size) })) : [],
      aoe: Array.isArray(overrides.aoe) ? overrides.aoe.map(a => ({ ...a })) : [],
      playerMoveLocked: !!overrides.playerMoveLocked,
      updatedAt: overrides.updatedAt || new Date().toISOString()
    };
  }

  function applyPreset(presetId, prevState = null) {
    const p = MAP_PRESETS[presetId];
    if (!p) return normalizeState(prevState);
    const keepTokens = prevState && Array.isArray(prevState.tokens) ? prevState.tokens.map(t => ({ ...t })) : [];
    return createDefaultState({
      name: p.name,
      cols: p.cols,
      rows: p.rows,
      terrain: p.terrain,
      bgImage: '',
      fogEnabled: !!p.fogEnabled,
      revealed: Array.isArray(p.revealed) ? [...p.revealed] : [],
      walls: Array.isArray(p.walls) ? [...p.walls] : [],
      doors: p.doors ? JSON.parse(JSON.stringify(p.doors)) : {},
      difficult: Array.isArray(p.difficult) ? [...p.difficult] : [],
      tokens: keepTokens,
      aoe: [],
      playerMoveLocked: prevState ? !!prevState.playerMoveLocked : false
    });
  }

  // Compress a custom battlemap image to a lightweight JPEG Data URL (<= ~140 KB for fast WS sync)
  function compressBgFile(file, maxDim = 768) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('Nessun file selezionato.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Impossibile leggere il file immagine.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Immagine non valida.'));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(64, Math.round(img.width * scale));
          const h = Math.max(64, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          let dataUrl = canvas.toDataURL('image/jpeg', 0.68);
          if (dataUrl.length > 180000) dataUrl = canvas.toDataURL('image/jpeg', 0.45);
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || raw.empty) return createDefaultState();
    return createDefaultState(raw);
  }

  async function loadState() {
    if (!window.GrimorioDB || !GrimorioDB.getCampaignValue) return createDefaultState();
    const rec = await GrimorioDB.getCampaignValue(STORAGE_KEY, { empty: true });
    return normalizeState(rec);
  }

  async function saveState(state) {
    const clean = normalizeState(state);
    clean.updatedAt = new Date().toISOString();
    if (window.GrimorioDB && GrimorioDB.setCampaignValue) {
      await GrimorioDB.setCampaignValue(STORAGE_KEY, clean);
    }
    return clean;
  }

  function initialsOf(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function hpDescriptor(hp, maxHp) {
    if (window.GrimorioSync && GrimorioSync.hpToDescriptor) {
      return GrimorioSync.hpToDescriptor(hp, maxHp);
    }
    const pct = (Number(hp) || 0) / Math.max(1, Number(maxHp) || 1);
    if (pct <= 0) return 'A terra';
    if (pct <= 0.3) return 'Gravemente ferito';
    if (pct < 0.85) return 'Ferito';
    return 'Illeso';
  }

  // Sync tokens automatically from the Master's combat tracker
  function syncTokensFromCombat(mapState, combat, allCharacters = []) {
    const st = normalizeState(mapState);
    const combatants = (combat && Array.isArray(combat.combatants)) ? combat.combatants : [];
    const byId = new Map((allCharacters || []).map(c => [c.id, c]));
    const existingById = new Map(st.tokens.map(t => [t.id, t]));
    const used = new Set();

    const findFreeCell = (preferRight) => {
      const startX = preferRight ? Math.max(1, st.cols - 3) : 1;
      const stepX = preferRight ? -1 : 1;
      for (let y = 1; y < st.rows; y++) {
        for (let i = 0; i < st.cols; i++) {
          const x = (startX + i * stepX + st.cols) % st.cols;
          const k = cellKey(x, y);
          if (!used.has(k) && !st.walls.includes(k)) {
            used.add(k);
            return { x, y };
          }
        }
      }
      return { x: 0, y: 0 };
    };

    const nextTokens = [];
    combatants.forEach((cb) => {
      const ch = cb.characterId ? byId.get(cb.characterId) : null;
      const prev = existingById.get(cb.id);
      let pos;
      if (prev && prev.x >= 0 && prev.x < st.cols && prev.y >= 0 && prev.y < st.rows) {
        pos = { x: prev.x, y: prev.y };
        used.add(cellKey(pos.x, pos.y));
      } else {
        pos = findFreeCell(cb.role !== 'ally');
      }
      nextTokens.push({
        id: cb.id,
        characterId: cb.characterId || null,
        name: cb.name || 'Combattente',
        label: initialsOf(cb.name),
        role: cb.role === 'ally' ? 'ally' : 'enemy',
        x: pos.x,
        y: pos.y,
        size: prev ? (prev.size || 1) : 1,
        hp: ch ? ch.vitals.hp : (cb.hp ?? 10),
        maxHp: ch ? ch.vitals.maxHp : (cb.maxHp ?? 10),
        conditions: ch ? [...(ch.conditions || [])] : [...(cb.conditions || [])],
        hidden: !!cb.hidden,
        hpVisibility: cb.hpVisibility || (cb.role === 'ally' ? 'exact' : 'descriptor')
      });
    });

    // Keep any manually placed prop/NPC tokens that are not bound to combatants
    st.tokens.forEach((t) => {
      if (t.manual && !nextTokens.some(n => n.id === t.id)) {
        nextTokens.push({ ...t });
      }
    });

    st.tokens = nextTokens;
    return st;
  }

  // ---------------- ZERO-LEAK SANITIZER (Master -> Players) ----------------
  function sanitizeForPlayers(mapState) {
    const st = normalizeState(mapState);
    const revealedSet = new Set(st.revealed || []);

    const isCellVisible = (x, y) => !st.fogEnabled || revealedSet.has(cellKey(x, y));

    const visibleWalls = st.fogEnabled
      ? st.walls.filter(k => revealedSet.has(k))
      : [...st.walls];

    const visibleDifficult = st.fogEnabled
      ? (st.difficult || []).filter(k => revealedSet.has(k))
      : [...(st.difficult || [])];

    const visibleDoors = {};
    Object.entries(st.doors || {}).forEach(([k, v]) => {
      if (!st.fogEnabled || revealedSet.has(k)) {
        visibleDoors[k] = { open: !!(v && v.open) };
      }
    });

    const isTokenVisible = (t) => {
      if (!st.fogEnabled || t.role === 'ally') return true;
      const sz = clampSize(t.size);
      for (let dy = 0; dy < sz; dy++) {
        for (let dx = 0; dx < sz; dx++) {
          if (isCellVisible(t.x + dx, t.y + dy)) return true;
        }
      }
      return false;
    };

    const visibleTokens = [];
    st.tokens.forEach((t) => {
      if (t.hidden) return; // NEVER expose hidden combatants
      if (!isTokenVisible(t)) return; // NEVER expose enemies in fog
      const vis = t.hpVisibility || (t.role === 'ally' ? 'exact' : 'descriptor');
      const clean = {
        id: t.id,
        characterId: t.characterId || null,
        name: t.name,
        label: t.label || initialsOf(t.name),
        role: t.role,
        x: t.x,
        y: t.y,
        size: clampSize(t.size),
        conditions: Array.isArray(t.conditions) ? [...t.conditions] : [],
        hpVisibility: vis
      };
      if (vis === 'exact') {
        clean.hp = t.hp;
        clean.maxHp = t.maxHp;
      } else if (vis === 'descriptor') {
        clean.hpStatus = t.hpStatus || hpDescriptor(t.hp, t.maxHp);
      }
      // When vis === 'hidden': no hp or hpStatus at all
      visibleTokens.push(clean);
    });

    const visibleAoe = (st.aoe || []).filter(a => !a.hidden);

    return {
      name: st.name,
      cols: st.cols,
      rows: st.rows,
      cellMeters: st.cellMeters,
      terrain: st.terrain,
      bgImage: st.bgImage || '',
      fogEnabled: st.fogEnabled,
      revealed: st.fogEnabled ? [...revealedSet] : [],
      walls: visibleWalls,
      doors: visibleDoors,
      difficult: visibleDifficult,
      tokens: visibleTokens,
      aoe: visibleAoe.map(a => ({ ...a })),
      playerMoveLocked: !!st.playerMoveLocked,
      updatedAt: st.updatedAt
    };
  }

  // ---------------- Interactive SVG Renderer ----------------
  const activePings = []; // { x, y, color, name, expires }

  function addPing(x, y, name = '', color = '#f59e0b') {
    activePings.push({ x, y, name, color, expires: Date.now() + 3500 });
    setTimeout(() => {
      const now = Date.now();
      for (let i = activePings.length - 1; i >= 0; i--) {
        if (activePings[i].expires <= now) activePings.splice(i, 1);
      }
    }, 3600);
  }

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /**
   * Renders an interactive tactical map inside container.
   * opts: {
   *   mode: 'master' | 'player',
   *   tool: 'move' | 'fog-reveal' | 'fog-hide' | 'wall' | 'aoe' | 'ruler' | 'ping',
   *   aoeConfig: { shape: 'sphere'|'cube'|'cone'|'line', radiusMeters: 6, color: '#ef4444' },
   *   myCharacterId: string | null,
   *   activeCombatantId: string | null,
   *   onChange(nextState),
   *   onPlayerMove(tokenId, x, y),
   *   onPing(x, y)
   * }
   */
  function render(container, rawState, opts = {}) {
    if (!container) return;
    const state = normalizeState(rawState);
    const mode = opts.mode === 'master' ? 'master' : 'player';
    const tool = opts.tool || 'move';
    const zoom = Math.max(0.5, Math.min(2, parseFloat(opts.zoom) || 1));
    const terrain = TERRAINS[state.terrain] || TERRAINS.stone;
    const width = state.cols * CELL_PX;
    const height = state.rows * CELL_PX;
    const dispW = Math.round(width * zoom);
    const dispH = Math.round(height * zoom);
    const revealedSet = new Set(state.revealed || []);
    const wallSet = new Set(state.walls || []);
    const diffSet = new Set(state.difficult || []);
    const doorsMap = state.doors || {};
    const now = Date.now();

    // Grid lines
    let gridLines = '';
    for (let c = 0; c <= state.cols; c++) {
      gridLines += `<line x1="${c * CELL_PX}" y1="0" x2="${c * CELL_PX}" y2="${height}" stroke="${terrain.line}" stroke-width="1"/>`;
    }
    for (let r = 0; r <= state.rows; r++) {
      gridLines += `<line x1="0" y1="${r * CELL_PX}" x2="${width}" y2="${r * CELL_PX}" stroke="${terrain.line}" stroke-width="1"/>`;
    }

    // Difficult Terrain (amber diagonal hatched cells)
    let difficultSvg = '';
    diffSet.forEach((k) => {
      const [dx, dy] = k.split(',').map(Number);
      if (dx >= 0 && dx < state.cols && dy >= 0 && dy < state.rows) {
        difficultSvg += `<rect x="${dx * CELL_PX + 1}" y="${dy * CELL_PX + 1}" width="${CELL_PX - 2}" height="${CELL_PX - 2}" fill="url(#bmap-diff-pat)" stroke="rgba(245,158,11,0.55)" stroke-width="1"/>`;
      }
    });

    // Walls
    let wallsSvg = '';
    wallSet.forEach((k) => {
      const [wx, wy] = k.split(',').map(Number);
      if (wx >= 0 && wx < state.cols && wy >= 0 && wy < state.rows) {
        wallsSvg += `<rect x="${wx * CELL_PX + 2}" y="${wy * CELL_PX + 2}" width="${CELL_PX - 4}" height="${CELL_PX - 4}" rx="5" fill="${terrain.wall}" stroke="rgba(0,0,0,0.45)" stroke-width="1.5"/>`;
      }
    });

    // Doors (closed = thick amber/brown barrier, open = green passable doorway)
    let doorsSvg = '';
    Object.entries(doorsMap).forEach(([k, d]) => {
      const [dx, dy] = k.split(',').map(Number);
      if (dx >= 0 && dx < state.cols && dy >= 0 && dy < state.rows) {
        const px = dx * CELL_PX;
        const py = dy * CELL_PX;
        const isOpen = !!(d && d.open);
        if (isOpen) {
          doorsSvg += `<g class="bmap-door" data-door-key="${esc(k)}" style="cursor:${mode === 'master' ? 'pointer' : 'default'};"><title>Porta Aperta${mode === 'master' ? ' (clicca per chiudere)' : ''}</title><rect x="${px + 3}" y="${py + 3}" width="${CELL_PX - 6}" height="${CELL_PX - 6}" rx="4" fill="rgba(34,197,94,0.16)" stroke="#22c55e" stroke-width="1.5" stroke-dasharray="4 3"/><rect x="${px + 5}" y="${py + 5}" width="6" height="${CELL_PX - 10}" rx="2" fill="#22c55e"/></g>`;
        } else {
          doorsSvg += `<g class="bmap-door" data-door-key="${esc(k)}" style="cursor:${mode === 'master' ? 'pointer' : 'default'};"><title>Porta Chiusa${mode === 'master' ? ' (clicca per aprire)' : ''}</title><rect x="${px + 3}" y="${py + 3}" width="${CELL_PX - 6}" height="${CELL_PX - 6}" rx="4" fill="rgba(180,83,9,0.28)" stroke="#f59e0b" stroke-width="2"/><rect x="${px + 6}" y="${py + CELL_PX / 2 - 4}" width="${CELL_PX - 12}" height="8" rx="2" fill="#b45309" stroke="#fef3c7" stroke-width="1"/><circle cx="${px + CELL_PX - 12}" cy="${py + CELL_PX / 2}" r="2.2" fill="#fef08a"/></g>`;
        }
      }
    });

    // AoE templates
    let aoeSvg = '';
    (state.aoe || []).forEach((a) => {
      const cx = (a.x + 0.5) * CELL_PX;
      const cy = (a.y + 0.5) * CELL_PX;
      const cells = Math.max(1, (Number(a.radiusMeters) || 6) / state.cellMeters);
      const rPx = cells * CELL_PX;
      const col = a.color || '#ef4444';
      if (a.shape === 'cube') {
        const half = rPx / 2;
        aoeSvg += `<rect x="${cx - half}" y="${cy - half}" width="${rPx}" height="${rPx}" fill="${col}" fill-opacity="0.26" stroke="${col}" stroke-width="2" stroke-dasharray="5 3"/>`;
      } else if (a.shape === 'line') {
        aoeSvg += `<rect x="${cx}" y="${cy - CELL_PX * 0.45}" width="${rPx}" height="${CELL_PX * 0.9}" rx="4" fill="${col}" fill-opacity="0.28" stroke="${col}" stroke-width="2"/>`;
      } else if (a.shape === 'cone') {
        const halfW = rPx * 0.52;
        aoeSvg += `<polygon points="${cx},${cy} ${cx + rPx},${cy - halfW} ${cx + rPx},${cy + halfW}" fill="${col}" fill-opacity="0.28" stroke="${col}" stroke-width="2"/>`;
      } else {
        aoeSvg += `<circle cx="${cx}" cy="${cy}" r="${rPx}" fill="${col}" fill-opacity="0.25" stroke="${col}" stroke-width="2" stroke-dasharray="6 3"/>`;
      }
      if (a.label) {
        aoeSvg += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" paint-order="stroke" stroke="rgba(0,0,0,0.8)" stroke-width="3">${esc(a.label)}</text>`;
      }
    });

    // Fog of war overlay (Master sees translucent dark veil; Player sees opaque fog)
    let fogSvg = '';
    if (state.fogEnabled) {
      const fogFill = mode === 'master' ? 'rgba(8,10,16,0.52)' : '#090b10';
      for (let y = 0; y < state.rows; y++) {
        for (let x = 0; x < state.cols; x++) {
          if (!revealedSet.has(cellKey(x, y))) {
            fogSvg += `<rect x="${x * CELL_PX}" y="${y * CELL_PX}" width="${CELL_PX}" height="${CELL_PX}" fill="${fogFill}"/>`;
          }
        }
      }
    }

    // Tokens (supports size 1=Medium 1x1, 2=Large 2x2, 3=Huge 3x3)
    let tokensSvg = '';
    state.tokens.forEach((t) => {
      const sz = clampSize(t.size);
      const cx = (t.x + sz * 0.5) * CELL_PX;
      const cy = (t.y + sz * 0.5) * CELL_PX;
      const radius = CELL_PX * (sz === 1 ? 0.39 : sz * 0.44);
      const isMine = opts.myCharacterId && t.characterId === opts.myCharacterId;
      const isActive = opts.activeCombatantId && t.id === opts.activeCombatantId;
      const fill = t.role === 'ally' ? (isMine ? '#2563eb' : '#15803d') : '#991b1b';
      const stroke = isActive ? '#facc15' : (isMine ? '#93c5fd' : '#f8fafc');
      const opacity = t.hidden ? 0.55 : 1;
      const hpPct = (t.hp != null && t.maxHp) ? Math.max(0, Math.min(1, t.hp / Math.max(1, t.maxHp))) : null;
      const footBox = sz > 1
        ? `<rect x="${t.x * CELL_PX + 2}" y="${t.y * CELL_PX + 2}" width="${sz * CELL_PX - 4}" height="${sz * CELL_PX - 4}" rx="8" fill="${fill}" fill-opacity="0.14" stroke="${stroke}" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="4 3"/>`
        : '';
      const condRing = (t.conditions && t.conditions.length)
        ? `<circle cx="${cx}" cy="${cy}" r="${radius + 3}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 2"/>`
        : '';
      const activeHalo = isActive
        ? `<circle cx="${cx}" cy="${cy}" r="${radius + 5}" fill="none" stroke="#facc15" stroke-width="2.5" opacity="0.9"/>`
        : '';
      const barW = Math.round(30 * Math.min(2.2, sz * 0.85 + 0.15));
      const hpBar = hpPct != null
        ? `<rect x="${cx - barW / 2}" y="${cy + radius - 3}" width="${barW}" height="4" rx="2" fill="rgba(0,0,0,0.75)"/><rect x="${cx - barW / 2}" y="${cy + radius - 3}" width="${Math.round(barW * hpPct)}" height="4" rx="2" fill="${hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444'}"/>`
        : '';
      const sizeLabel = sz === 3 ? 'Enorme 3×3' : sz === 2 ? 'Grande 2×2' : 'Media 1×1';
      const titleTip = `${t.name} [${sizeLabel}]${t.hp != null ? ` (${t.hp}/${t.maxHp} PF)` : (t.hpStatus ? ` (${t.hpStatus})` : '')}${t.hidden ? ' [NASCOSTO]' : ''}`;
      const fontSize = sz === 3 ? 20 : sz === 2 ? 16 : 12;
      tokensSvg += `
        <g class="bmap-token" data-token-id="${esc(t.id)}" style="cursor:${tool === 'move' ? 'grab' : 'pointer'};opacity:${opacity};">
          <title>${esc(titleTip)}</title>
          ${footBox}
          ${activeHalo}
          ${condRing}
          <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${isActive ? 2.5 : 1.8}"/>
          <text x="${cx}" y="${cy + Math.round(fontSize * 0.35)}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="#ffffff" font-family="Red Hat Mono, monospace" pointer-events="none">${esc(t.label || initialsOf(t.name))}</text>
          ${sz > 1 ? `<text x="${cx}" y="${cy - radius + 12}" text-anchor="middle" font-size="9" font-weight="700" fill="#fef08a" pointer-events="none">${sz}×${sz}</text>` : ''}
          ${hpBar}
        </g>`;
    });

    // Active pings
    let pingsSvg = '';
    activePings.forEach((p) => {
      if (p.expires <= now) return;
      const cx = (p.x + 0.5) * CELL_PX;
      const cy = (p.y + 0.5) * CELL_PX;
      pingsSvg += `
        <g pointer-events="none">
          <circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${p.color}" stroke-width="3" opacity="0.9"/>
          <circle cx="${cx}" cy="${cy}" r="9" fill="${p.color}" opacity="0.45"/>
          ${p.name ? `<text x="${cx}" y="${cy - 20}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" paint-order="stroke" stroke="#000" stroke-width="3">${esc(p.name)}</text>` : ''}
        </g>`;
    });

    const bgImgSvg = state.bgImage
      ? `<image href="${esc(state.bgImage)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice"/>`
      : '';

    container.innerHTML = `
      <div class="bmap-stage-wrap">
        <svg class="bmap-svg" viewBox="0 0 ${width} ${height}" width="${dispW}" height="${dispH}" style="width:${dispW}px;height:${dispH}px;" role="img" aria-label="Mappa tattica ${esc(state.name)}">
          <defs>
            <pattern id="bmap-diff-pat" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="10" fill="rgba(245,158,11,0.16)"/>
              <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(245,158,11,0.48)" stroke-width="2.2"/>
            </pattern>
          </defs>
          <rect x="0" y="0" width="${width}" height="${height}" fill="${terrain.bg}"/>
          ${bgImgSvg}
          ${gridLines}
          ${difficultSvg}
          ${wallsSvg}
          ${doorsSvg}
          ${aoeSvg}
          ${fogSvg}
          ${tokensSvg}
          ${pingsSvg}
          <g class="bmap-ruler-layer" pointer-events="none"></g>
        </svg>
      </div>
    `;

    const svg = container.querySelector('svg.bmap-svg');
    if (!svg) return;

    const getCell = (ev) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * width;
      const sy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * height;
      return {
        x: Math.max(0, Math.min(state.cols - 1, Math.floor(sx / CELL_PX))),
        y: Math.max(0, Math.min(state.rows - 1, Math.floor(sy / CELL_PX)))
      };
    };

    let draggingTokenId = null;
    let painting = false;
    let rulerStart = null;

    const applyBrush = (cell) => {
      const k = cellKey(cell.x, cell.y);
      let mutated = false;
      if (tool === 'fog-reveal') {
        if (!state.revealed.includes(k)) { state.revealed.push(k); mutated = true; }
      } else if (tool === 'fog-hide') {
        const idx = state.revealed.indexOf(k);
        if (idx >= 0) { state.revealed.splice(idx, 1); mutated = true; }
      } else if (tool === 'wall') {
        const idx = state.walls.indexOf(k);
        if (idx >= 0) state.walls.splice(idx, 1);
        else { state.walls.push(k); delete state.doors[k]; }
        mutated = true;
      } else if (tool === 'difficult') {
        state.difficult = Array.isArray(state.difficult) ? state.difficult : [];
        const idx = state.difficult.indexOf(k);
        if (idx >= 0) state.difficult.splice(idx, 1);
        else state.difficult.push(k);
        mutated = true;
      } else if (tool === 'door') {
        state.doors = state.doors || {};
        if (!state.doors[k]) {
          state.doors[k] = { open: false };
          const wi = state.walls.indexOf(k);
          if (wi >= 0) state.walls.splice(wi, 1);
        } else if (!state.doors[k].open) {
          state.doors[k].open = true;
        } else {
          delete state.doors[k];
        }
        mutated = true;
      }
      if (mutated && typeof opts.onChange === 'function') {
        opts.onChange(state);
      }
    };

    const drawRuler = (a, b) => {
      const layer = svg.querySelector('.bmap-ruler-layer');
      if (!layer) return;
      if (!a || !b) { layer.innerHTML = ''; return; }
      const x1 = (a.x + 0.5) * CELL_PX, y1 = (a.y + 0.5) * CELL_PX;
      const x2 = (b.x + 0.5) * CELL_PX, y2 = (b.y + 0.5) * CELL_PX;
      const squares = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      const meters = (squares * state.cellMeters).toFixed(1).replace('.0', '');
      const feet = squares * 5;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      layer.innerHTML = `
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#facc15" stroke-width="3" stroke-dasharray="6 4"/>
        <circle cx="${x1}" cy="${y1}" r="5" fill="#facc15"/>
        <circle cx="${x2}" cy="${y2}" r="5" fill="#facc15"/>
        <rect x="${mx - 44}" y="${my - 22}" width="88" height="20" rx="6" fill="rgba(15,23,42,0.9)" stroke="#facc15" stroke-width="1"/>
        <text x="${mx}" y="${my - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="#fef08a" font-family="Red Hat Mono, monospace">${meters} m (${feet} ft)</text>
      `;
    };

    svg.addEventListener('pointerdown', (ev) => {
      const cell = getCell(ev);
      if (tool === 'ping') {
        if (typeof opts.onPing === 'function') opts.onPing(cell.x, cell.y);
        return;
      }
      if (tool === 'ruler') {
        rulerStart = cell;
        drawRuler(cell, cell);
        return;
      }
      if (mode === 'master' && (tool === 'fog-reveal' || tool === 'fog-hide' || tool === 'wall' || tool === 'difficult' || tool === 'door')) {
        painting = true;
        applyBrush(cell);
        return;
      }
      if (mode === 'master' && tool === 'size') {
        const tokEl = ev.target.closest('.bmap-token');
        const tok = tokEl ? state.tokens.find(t => t.id === tokEl.dataset.tokenId) : null;
        if (tok) {
          tok.size = (clampSize(tok.size) % 3) + 1;
          tok.x = Math.min(tok.x, Math.max(0, state.cols - tok.size));
          tok.y = Math.min(tok.y, Math.max(0, state.rows - tok.size));
          if (typeof opts.onChange === 'function') opts.onChange(state);
        }
        return;
      }
      if (mode === 'master' && tool === 'aoe') {
        const cfg = opts.aoeConfig || {};
        state.aoe.push({
          id: `aoe_${Date.now().toString(36)}`,
          shape: cfg.shape || 'sphere',
          radiusMeters: Number(cfg.radiusMeters) || 6,
          color: cfg.color || '#ef4444',
          label: cfg.label || `${cfg.radiusMeters || 6}m`,
          x: cell.x,
          y: cell.y
        });
        if (typeof opts.onChange === 'function') opts.onChange(state);
        return;
      }
      if (tool === 'move') {
        // In move mode, Master clicking an existing door toggles open/closed in 1 click!
        if (mode === 'master') {
          const doorEl = ev.target.closest('.bmap-door');
          if (doorEl && state.doors && state.doors[doorEl.dataset.doorKey]) {
            state.doors[doorEl.dataset.doorKey].open = !state.doors[doorEl.dataset.doorKey].open;
            if (typeof opts.onChange === 'function') opts.onChange(state);
            return;
          }
        }
        const tokEl = ev.target.closest('.bmap-token');
        const tok = tokEl
          ? state.tokens.find(t => t.id === tokEl.dataset.tokenId)
          : state.tokens.find(t => {
              const sz = clampSize(t.size);
              return cell.x >= t.x && cell.x < t.x + sz && cell.y >= t.y && cell.y < t.y + sz;
            });
        if (!tok) return;
        if (mode === 'player') {
          if (state.playerMoveLocked) {
            if (window.Grimorio) Grimorio.showToast('Movimento bloccato', 'Il Master ha bloccato il movimento dei token.', 'lock', false);
            return;
          }
          if (!opts.myCharacterId || tok.characterId !== opts.myCharacterId) return;
        }
        draggingTokenId = tok.id;
        try { svg.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
      }
    });

    svg.addEventListener('pointermove', (ev) => {
      const cell = getCell(ev);
      if (rulerStart) { drawRuler(rulerStart, cell); return; }
      if (painting && (tool === 'fog-reveal' || tool === 'fog-hide')) {
        applyBrush(cell);
      }
    });

    svg.addEventListener('pointerup', (ev) => {
      const cell = getCell(ev);
      if (rulerStart) {
        drawRuler(rulerStart, cell);
        rulerStart = null;
        return;
      }
      if (painting) { painting = false; return; }
      if (draggingTokenId) {
        const tok = state.tokens.find(t => t.id === draggingTokenId);
        draggingTokenId = null;
        if (!tok || (tok.x === cell.x && tok.y === cell.y)) return;
        const k = cellKey(cell.x, cell.y);
        const closedDoor = !!(state.doors && state.doors[k] && !state.doors[k].open);
        if ((wallSet.has(k) || closedDoor) && mode === 'player') {
          if (closedDoor && window.Grimorio) Grimorio.showToast('Porta Chiusa', 'Chiedi al Master di aprire la porta!', 'door_front', false);
          return;
        }
        const sz = clampSize(tok.size);
        const nx = Math.min(cell.x, Math.max(0, state.cols - sz));
        const ny = Math.min(cell.y, Math.max(0, state.rows - sz));
        if (mode === 'master') {
          tok.x = nx;
          tok.y = ny;
          if (typeof opts.onChange === 'function') opts.onChange(state);
        } else if (typeof opts.onPlayerMove === 'function') {
          opts.onPlayerMove(tok.id, nx, ny);
        }
      }
    });
  }

  function setTokenSize(mapState, tokenId, size) {
    const st = normalizeState(mapState);
    const tok = st.tokens.find(t => t.id === tokenId);
    if (!tok) return st;
    tok.size = clampSize(size);
    tok.x = Math.min(tok.x, Math.max(0, st.cols - tok.size));
    tok.y = Math.min(tok.y, Math.max(0, st.rows - tok.size));
    return st;
  }

  function toggleDoor(mapState, x, y) {
    const st = normalizeState(mapState);
    const k = cellKey(x, y);
    if (!st.doors[k]) st.doors[k] = { open: false };
    else st.doors[k].open = !st.doors[k].open;
    return st;
  }

  window.GrimorioBattlemap = {
    TERRAINS,
    MAP_PRESETS,
    CELL_PX,
    cellKey,
    createDefaultState,
    normalizeState,
    applyPreset,
    compressBgFile,
    loadState,
    saveState,
    syncTokensFromCombat,
    sanitizeForPlayers,
    setTokenSize,
    toggleDoor,
    addPing,
    render
  };
})();
