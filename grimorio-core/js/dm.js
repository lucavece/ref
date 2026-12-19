/* ==========================================================================
   IL GRIMORIO DEL AVVENTURIERO - Motore Dungeon Master (dm.js)
   Regole 5e calcolo difficoltà incontri, bestiario SRD italiano, generatore
   nomi e tabelle casuali. 100% offline, condiviso tra Web e Android.
   ========================================================================== */

(function (global) {
  'use strict';

  const XP_THRESHOLDS = {
    1:  { easy: 25,   medium: 50,   hard: 75,   deadly: 100 },
    2:  { easy: 50,   medium: 100,  hard: 150,  deadly: 200 },
    3:  { easy: 75,   medium: 150,  hard: 225,  deadly: 400 },
    4:  { easy: 125,  medium: 250,  hard: 375,  deadly: 500 },
    5:  { easy: 250,  medium: 500,  hard: 750,  deadly: 1100 },
    6:  { easy: 300,  medium: 600,  hard: 900,  deadly: 1400 },
    7:  { easy: 350,  medium: 750,  hard: 1100, deadly: 1700 },
    8:  { easy: 450,  medium: 900,  hard: 1400, deadly: 2100 },
    9:  { easy: 550,  medium: 1100, hard: 1600, deadly: 2400 },
    10: { easy: 600,  medium: 1200, hard: 1900, deadly: 2800 },
    11: { easy: 800,  medium: 1600, hard: 2400, deadly: 3600 },
    12: { easy: 1000, medium: 2000, hard: 3000, deadly: 4500 },
    13: { easy: 1100, medium: 2200, hard: 3400, deadly: 5100 },
    14: { easy: 1250, medium: 2500, hard: 3800, deadly: 5700 },
    15: { easy: 1400, medium: 2800, hard: 4300, deadly: 6400 },
    16: { easy: 1600, medium: 3200, hard: 4800, deadly: 7200 },
    17: { easy: 2000, medium: 3900, hard: 5900, deadly: 8800 },
    18: { easy: 2100, medium: 4200, hard: 6300, deadly: 9500 },
    19: { easy: 2400, medium: 4900, hard: 7300, deadly: 10900 },
    20: { easy: 2800, medium: 5700, hard: 8500, deadly: 12700 }
  };

  function getMonsterMultiplier(count) {
    const n = Math.max(0, Number(count) || 0);
    if (n <= 0) return 0;
    if (n === 1) return 1;
    if (n === 2) return 1.5;
    if (n <= 6) return 2;
    if (n <= 10) return 2.5;
    if (n <= 14) return 3;
    return 4;
  }

  function evaluateEncounterDifficulty(partyLevels, monsters) {
    const levels = (Array.isArray(partyLevels) ? partyLevels : [])
      .map(l => Math.max(1, Math.min(20, parseInt(l, 10) || 1)));
    const thresholds = { easy: 0, medium: 0, hard: 0, deadly: 0 };
    levels.forEach(lvl => {
      const t = XP_THRESHOLDS[lvl] || XP_THRESHOLDS[1];
      thresholds.easy += t.easy;
      thresholds.medium += t.medium;
      thresholds.hard += t.hard;
      thresholds.deadly += t.deadly;
    });

    let monsterCount = 0;
    let baseXp = 0;
    (Array.isArray(monsters) ? monsters : []).forEach(m => {
      const qty = Math.max(0, parseInt(m.qty != null ? m.qty : 1, 10) || 0);
      const xp = Math.max(0, parseInt(m.xp, 10) || 0);
      monsterCount += qty;
      baseXp += xp * qty;
    });

    const multiplier = getMonsterMultiplier(monsterCount);
    const adjustedXp = Math.round(baseXp * multiplier);

    let difficulty = 'trivial';
    let difficultyLabel = 'Banale';
    let difficultyClass = 'diff-trivial';

    if (monsterCount === 0 || levels.length === 0) {
      difficulty = 'none';
      difficultyLabel = '—';
      difficultyClass = 'diff-none';
    } else if (adjustedXp >= thresholds.deadly) {
      difficulty = 'deadly';
      difficultyLabel = 'Letale';
      difficultyClass = 'diff-deadly';
    } else if (adjustedXp >= thresholds.hard) {
      difficulty = 'hard';
      difficultyLabel = 'Difficile';
      difficultyClass = 'diff-hard';
    } else if (adjustedXp >= thresholds.medium) {
      difficulty = 'medium';
      difficultyLabel = 'Medio';
      difficultyClass = 'diff-medium';
    } else if (adjustedXp >= thresholds.easy) {
      difficulty = 'easy';
      difficultyLabel = 'Facile';
      difficultyClass = 'diff-easy';
    }

    return {
      partyCount: levels.length,
      thresholds,
      monsterCount,
      baseXp,
      multiplier,
      adjustedXp,
      difficulty,
      difficultyLabel,
      difficultyClass
    };
  }

  function splitXp(totalXp, characterCount) {
    const total = Math.max(0, parseInt(totalXp, 10) || 0);
    const count = Math.max(1, parseInt(characterCount, 10) || 1);
    const perCharacter = Math.floor(total / count);
    const remainder = total - (perCharacter * count);
    return { total, count, perCharacter, remainder };
  }

  const SRD_MONSTERS = [
    {
      id: 'srd_goblin',
      type: 'monster',
      preset: true,
      name: 'Goblin',
      size: 'Piccola',
      creatureType: 'Umanoide (goblinoide)',
      alignment: 'Neutrale Malvagio',
      ac: 15,
      acNote: 'Armatura di cuoio, scudo',
      hp: 7,
      hpDice: '2d6',
      speed: '9 m',
      stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      saves: '',
      skills: 'Furtività +6',
      senses: 'Scurovisione 18 m, Percezione passiva 9',
      languages: 'Comune, Goblin',
      cr: '1/4',
      xp: 50,
      traits: [{ name: 'Fuga Agile', desc: 'Il goblin può usare Disimpegno o Nascondersi come azione bonus in ogni suo turno.' }],
      actions: [
        { name: 'Scimitarra', attackBonus: 4, damageDice: '1d6+2', damageType: 'taglienti', desc: 'Attacco con arma da mischia: +4 a colpire, portata 1,5 m.' },
        { name: 'Arco Corto', attackBonus: 4, damageDice: '1d6+2', damageType: 'perforanti', desc: 'Attacco con arma a distanza: +4 a colpire, gittata 24/96 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_coboldo',
      type: 'monster',
      preset: true,
      name: 'Coboldo',
      size: 'Piccola',
      creatureType: 'Umanoide (coboldo)',
      alignment: 'Legale Malvagio',
      ac: 12,
      acNote: '',
      hp: 5,
      hpDice: '2d6-2',
      speed: '9 m',
      stats: { str: 7, dex: 15, con: 9, int: 8, wis: 7, cha: 8 },
      saves: '',
      skills: '',
      senses: 'Scurovisione 18 m, Percezione passiva 8',
      languages: 'Comune, Draconico',
      cr: '1/8',
      xp: 25,
      traits: [
        { name: 'Sensibilità alla Luce Solare', desc: 'Svantaggio ai tiri per colpire e alle prove di Percezione (vista) sotto la luce solare diretta.' },
        { name: 'Tattica del Branco', desc: 'Vantaggio ai tiri per colpire contro una creatura se almeno un alleato non incapacitato è entro 1,5 m dal bersaglio.' }
      ],
      actions: [
        { name: 'Pugnale', attackBonus: 4, damageDice: '1d4+2', damageType: 'perforanti', desc: 'Attacco con arma da mischia: +4 a colpire, portata 1,5 m.' },
        { name: 'Fionda', attackBonus: 4, damageDice: '1d4+2', damageType: 'contundenti', desc: 'Attacco con arma a distanza: +4 a colpire, gittata 9/36 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_scheletro',
      type: 'monster',
      preset: true,
      name: 'Scheletro',
      size: 'Media',
      creatureType: 'Non Morto',
      alignment: 'Legale Malvagio',
      ac: 13,
      acNote: 'Resti di armatura',
      hp: 13,
      hpDice: '2d8+4',
      speed: '9 m',
      stats: { str: 10, dex: 14, con: 15, int: 6, wis: 8, cha: 5 },
      saves: '',
      skills: 'Vulnerabile: contundenti · Immune: veleno, sfinimento',
      senses: 'Scurovisione 18 m, Percezione passiva 9',
      languages: 'Capisce le lingue conosciute in vita ma non può parlare',
      cr: '1/4',
      xp: 50,
      traits: [],
      actions: [
        { name: 'Spada Corta', attackBonus: 4, damageDice: '1d6+2', damageType: 'perforanti', desc: 'Attacco con arma da mischia: +4 a colpire, portata 1,5 m.' },
        { name: 'Arco Corto', attackBonus: 4, damageDice: '1d6+2', damageType: 'perforanti', desc: 'Attacco con arma a distanza: +4 a colpire, gittata 24/96 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_zombi',
      type: 'monster',
      preset: true,
      name: 'Zombi',
      size: 'Media',
      creatureType: 'Non Morto',
      alignment: 'Neutrale Malvagio',
      ac: 8,
      acNote: '',
      hp: 22,
      hpDice: '3d8+9',
      speed: '6 m',
      stats: { str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5 },
      saves: 'Sag +0',
      skills: 'Immune: veleno',
      senses: 'Scurovisione 18 m, Percezione passiva 8',
      languages: 'Capisce le lingue conosciute in vita ma non può parlare',
      cr: '1/4',
      xp: 50,
      traits: [{ name: 'Tempra Non Morta', desc: 'Se un danno lo riduce a 0 PF, effettua un TS Costituzione (CD 5 + danno subito), a meno che il danno non sia radioso o critico. Se riesce, resta a 1 PF.' }],
      actions: [
        { name: 'Schianto', attackBonus: 3, damageDice: '1d6+1', damageType: 'contundenti', desc: 'Attacco con arma da mischia: +3 a colpire, portata 1,5 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_lupo',
      type: 'monster',
      preset: true,
      name: 'Lupo',
      size: 'Media',
      creatureType: 'Bestia',
      alignment: 'Senza allineamento',
      ac: 13,
      acNote: 'Armatura naturale',
      hp: 11,
      hpDice: '2d8+2',
      speed: '12 m',
      stats: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
      saves: '',
      skills: 'Furtività +4, Percezione +3',
      senses: 'Percezione passiva 13',
      languages: '—',
      cr: '1/4',
      xp: 50,
      traits: [
        { name: 'Udito e Olfatto Acuti', desc: 'Vantaggio alle prove di Percezione basate su udito o olfatto.' },
        { name: 'Tattica del Branco', desc: 'Vantaggio ai tiri per colpire contro una creatura se almeno un alleato non incapacitato è entro 1,5 m.' }
      ],
      actions: [
        { name: 'Morso', attackBonus: 4, damageDice: '2d4+2', damageType: 'perforanti', desc: 'Se il bersaglio è una creatura, TS Forza CD 11 o cade Prono.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_bandito',
      type: 'monster',
      preset: true,
      name: 'Bandito',
      size: 'Media',
      creatureType: 'Umanoide (qualsiasi razza)',
      alignment: 'Qualsiasi non legale',
      ac: 12,
      acNote: 'Armatura di cuoio',
      hp: 11,
      hpDice: '2d8+2',
      speed: '9 m',
      stats: { str: 11, dex: 12, con: 12, int: 10, wis: 10, cha: 10 },
      saves: '',
      skills: '',
      senses: 'Percezione passiva 10',
      languages: 'Comune',
      cr: '1/8',
      xp: 25,
      traits: [],
      actions: [
        { name: 'Scimitarra', attackBonus: 3, damageDice: '1d6+1', damageType: 'taglienti', desc: 'Attacco con arma da mischia: +3 a colpire, portata 1,5 m.' },
        { name: 'Balestra Leggera', attackBonus: 3, damageDice: '1d8+1', damageType: 'perforanti', desc: 'Attacco con arma a distanza: +3 a colpire, gittata 24/96 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_orco',
      type: 'monster',
      preset: true,
      name: 'Orco',
      size: 'Media',
      creatureType: 'Umanoide (orco)',
      alignment: 'Caotico Malvagio',
      ac: 13,
      acNote: 'Armatura di pelle',
      hp: 15,
      hpDice: '2d8+6',
      speed: '9 m',
      stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 },
      saves: '',
      skills: 'Intimidire +2',
      senses: 'Scurovisione 18 m, Percezione passiva 10',
      languages: 'Comune, Orchesco',
      cr: '1/2',
      xp: 100,
      traits: [{ name: 'Aggressivo', desc: 'Come azione bonus, può muoversi fino alla sua velocità verso una creatura ostile che può vedere.' }],
      actions: [
        { name: 'Ascia Bipenne', attackBonus: 5, damageDice: '1d12+3', damageType: 'taglienti', desc: 'Attacco con arma da mischia: +5 a colpire, portata 1,5 m.' },
        { name: 'Giavellotto', attackBonus: 5, damageDice: '1d6+3', damageType: 'perforanti', desc: 'Mischia o distanza (9/36 m): +5 a colpire.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_gnoll',
      type: 'monster',
      preset: true,
      name: 'Gnoll',
      size: 'Media',
      creatureType: 'Umanoide (gnoll)',
      alignment: 'Caotico Malvagio',
      ac: 15,
      acNote: 'Armatura di pelle, scudo',
      hp: 22,
      hpDice: '5d8',
      speed: '9 m',
      stats: { str: 14, dex: 12, con: 11, int: 6, wis: 10, cha: 7 },
      saves: '',
      skills: '',
      senses: 'Scurovisione 18 m, Percezione passiva 10',
      languages: 'Gnoll',
      cr: '1/2',
      xp: 100,
      traits: [{ name: 'Furia Sanguinaria', desc: 'Quando riduce una creatura a 0 PF in mischia, può muoversi di metà velocità e compiere un attacco di Morso come azione bonus.' }],
      actions: [
        { name: 'Morso', attackBonus: 4, damageDice: '1d4+2', damageType: 'perforanti', desc: 'Attacco con arma da mischia: +4 a colpire.' },
        { name: 'Lancia', attackBonus: 4, damageDice: '1d6+2', damageType: 'perforanti', desc: 'Mischia o lancio (6/18 m), 1d8+2 a due mani.' },
        { name: 'Arco Lungo', attackBonus: 3, damageDice: '1d8+1', damageType: 'perforanti', desc: 'Distanza 45/180 m.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_ogre',
      type: 'monster',
      preset: true,
      name: 'Ogre',
      size: 'Grande',
      creatureType: 'Gigante',
      alignment: 'Caotico Malvagio',
      ac: 11,
      acNote: 'Armatura di pelle',
      hp: 59,
      hpDice: '7d10+21',
      speed: '12 m',
      stats: { str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 },
      saves: '',
      skills: '',
      senses: 'Scurovisione 18 m, Percezione passiva 8',
      languages: 'Comune, Gigante',
      cr: '2',
      xp: 450,
      traits: [],
      actions: [
        { name: 'Randello Pesante', attackBonus: 6, damageDice: '2d8+4', damageType: 'contundenti', desc: 'Attacco con arma da mischia: +6 a colpire, portata 1,5 m.' },
        { name: 'Giavellotto', attackBonus: 6, damageDice: '2d6+4', damageType: 'perforanti', desc: 'Mischia o distanza (9/36 m): +6 a colpire.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_giovane_drago_rosso',
      type: 'monster',
      preset: true,
      name: 'Giovane Drago Rosso',
      size: 'Grande',
      creatureType: 'Drago',
      alignment: 'Caotico Malvagio',
      ac: 18,
      acNote: 'Armatura naturale',
      hp: 178,
      hpDice: '17d10+85',
      speed: '12 m, scalare 12 m, volare 24 m',
      stats: { str: 23, dex: 10, con: 21, int: 14, wis: 11, cha: 19 },
      saves: 'Des +4, Cos +9, Sag +4, Car +8',
      skills: 'Furtività +4, Percezione +8 · Immune: fuoco',
      senses: 'Vista cieca 9 m, Scurovisione 36 m, Percezione passiva 18',
      languages: 'Comune, Draconico',
      cr: '10',
      xp: 5900,
      traits: [{ name: 'Multiattacco', desc: 'Il drago compie tre attacchi: uno di Morso e due di Artiglio.' }],
      actions: [
        { name: 'Morso', attackBonus: 10, damageDice: '2d10+6', damageType: 'perforanti (+1d6 fuoco)', desc: 'Portata 3 m.' },
        { name: 'Artiglio', attackBonus: 10, damageDice: '2d6+6', damageType: 'taglienti', desc: 'Portata 1,5 m.' },
        { name: 'Soffio di Fuoco (Ricarica 5-6)', attackBonus: 0, damageDice: '16d6', damageType: 'fuoco', desc: 'Cono di 9 m, TS Destrezza CD 17 (metà danno se riuscito).' }
      ],
      reactions: [],
      legendaryActions: [
        { name: 'Individuare', desc: 'Effettua una prova di Saggezza (Percezione).' },
        { name: 'Attacco di Coda', desc: 'Effettua un attacco di coda (2d8+6 contundenti).' }
      ],
      legendaryMax: 3
    },
    {
      id: 'srd_lupo_crudele',
      type: 'monster',
      preset: true,
      name: 'Lupo Crudele',
      size: 'Grande',
      creatureType: 'Bestia',
      alignment: 'Senza allineamento',
      ac: 14,
      acNote: 'Armatura naturale',
      hp: 37,
      hpDice: '5d10+10',
      speed: '15 m',
      stats: { str: 17, dex: 15, con: 15, int: 3, wis: 12, cha: 7 },
      saves: '',
      skills: 'Furtività +4, Percezione +3',
      senses: 'Percezione passiva 13',
      languages: '—',
      cr: '1',
      xp: 200,
      traits: [{ name: 'Tattica del Branco', desc: 'Vantaggio agli attacchi se un alleato è entro 1,5 m dal bersaglio.' }],
      actions: [
        { name: 'Morso', attackBonus: 5, damageDice: '2d6+3', damageType: 'perforanti', desc: 'TS Forza CD 13 o bersaglio prono.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_cultista_fanatico',
      type: 'monster',
      preset: true,
      name: 'Cultista Fanatico',
      size: 'Media',
      creatureType: 'Umanoide',
      alignment: 'Qualsiasi non buono',
      ac: 13,
      acNote: 'Armatura di cuoio',
      hp: 33,
      hpDice: '6d8+6',
      speed: '9 m',
      stats: { str: 11, dex: 14, con: 12, int: 10, wis: 13, cha: 14 },
      saves: '',
      skills: 'Inganno +4, Persuasione +4, Religione +2',
      senses: 'Percezione passiva 11',
      languages: 'Comune',
      cr: '2',
      xp: 450,
      traits: [{ name: 'Devozione Oscura', desc: 'Vantaggio ai TS contro essere affascinato o spaventato.' }],
      actions: [
        { name: 'Pugnale Rituale', attackBonus: 4, damageDice: '1d4+2', damageType: 'perforanti', desc: 'Multiattacco: 2 attacchi.' },
        { name: 'Ferire (Incantesimo)', attackBonus: 4, damageDice: '3d10', damageType: 'necrotici', desc: 'Contatto, 1° livello.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_mummia',
      type: 'monster',
      preset: true,
      name: 'Mummia',
      size: 'Media',
      creatureType: 'Non Morto',
      alignment: 'Legale Malvagio',
      ac: 11,
      acNote: 'Armatura naturale',
      hp: 58,
      hpDice: '9d8+18',
      speed: '6 m',
      stats: { str: 16, dex: 8, con: 15, int: 6, wis: 10, cha: 12 },
      saves: 'Sag +2',
      skills: 'Vulnerabile: fuoco · Immune: necrotici, veleno',
      senses: 'Scurovisione 18 m, Percezione passiva 10',
      languages: 'Lingue conosciute in vita',
      cr: '3',
      xp: 700,
      traits: [],
      actions: [
        { name: 'Pugno Putrescente', attackBonus: 5, damageDice: '2d6+3+3d6', damageType: 'contundenti + necrotici', desc: 'TS Cos CD 12 o maledizione putrefazione.' },
        { name: 'Sguardo Terrificante', attackBonus: 0, damageDice: '', damageType: '', desc: 'TS Sag CD 11 entro 18 m o spaventato.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_spettro_vuoto',
      type: 'monster',
      preset: true,
      name: 'Eco del Vuoto',
      size: 'Media',
      creatureType: 'Aberrazione / Non Morto',
      alignment: 'Neutrale Malvagio',
      ac: 14,
      acNote: 'Incorporeo',
      hp: 52,
      hpDice: '8d8+16',
      speed: 'volare 12 m',
      stats: { str: 6, dex: 16, con: 14, int: 12, wis: 12, cha: 14 },
      saves: '',
      skills: 'Resistente: freddo, fulmine, tuono',
      senses: 'Scurovisione 18 m, Percezione passiva 11',
      languages: 'Telepatia 18 m',
      cr: '3',
      xp: 700,
      traits: [{ name: 'Movimento Incorporeo', desc: 'Attraversa creature e oggetti come terreno difficile.' }],
      actions: [
        { name: 'Tocco dell\'Abisso', attackBonus: 5, damageDice: '3d6+3', damageType: 'necrotici', desc: 'TS Cos CD 13 o riduce PF massimi.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_elementale_fuoco',
      type: 'monster',
      preset: true,
      name: 'Elementale del Fuoco',
      size: 'Grande',
      creatureType: 'Elementale',
      alignment: 'Neutrale',
      ac: 13,
      acNote: '',
      hp: 102,
      hpDice: '12d10+36',
      speed: '15 m',
      stats: { str: 10, dex: 17, con: 16, int: 6, wis: 10, cha: 7 },
      saves: '',
      skills: 'Immune: fuoco, veleno',
      senses: 'Scurovisione 18 m, Percezione passiva 10',
      languages: 'Ignan',
      cr: '5',
      xp: 1800,
      traits: [{ name: 'Forma di Fuoco', desc: 'Chi tocca l\'elementale o lo colpisce in mischia subisce 1d10 danni da fuoco.' }],
      actions: [
        { name: 'Tocco Infuocato', attackBonus: 6, damageDice: '2d6+3', damageType: 'fuoco', desc: 'Multiattacco: 2 attacchi. Incendia il bersaglio (1d10/turno).' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_progenie_vampirica',
      type: 'monster',
      preset: true,
      name: 'Progenie Vampirica',
      size: 'Media',
      creatureType: 'Non Morto',
      alignment: 'Neutrale Malvagio',
      ac: 15,
      acNote: 'Armatura naturale',
      hp: 82,
      hpDice: '11d8+33',
      speed: '9 m',
      stats: { str: 16, dex: 16, con: 16, int: 11, wis: 10, cha: 12 },
      saves: 'Des +6, Sag +3',
      skills: 'Furtività +6, Percezione +3 · Rigenerazione 10 PF/turno',
      senses: 'Scurovisione 18 m, Percezione passiva 13',
      languages: 'Comune',
      cr: '5',
      xp: 1800,
      traits: [{ name: 'Rigenerazione', desc: 'Recupera 10 PF all\'inizio del turno se non esposto a luce solare o acqua corrente.' }],
      actions: [
        { name: 'Artigli', attackBonus: 6, damageDice: '2d4+3', damageType: 'taglienti', desc: 'Può afferrare (CD 13) al posto del danno.' },
        { name: 'Morso', attackBonus: 6, damageDice: '1d6+3+2d6', damageType: 'perforanti + necrotici', desc: 'Cura se stessa pari ai danni necrotici.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_cavaliere_gith',
      type: 'monster',
      preset: true,
      name: 'Predone Astrale Gith',
      size: 'Media',
      creatureType: 'Umanoide (Gith)',
      alignment: 'Legale Malvagio',
      ac: 17,
      acNote: 'Mezza armatura',
      hp: 91,
      hpDice: '14d8+28',
      speed: '9 m',
      stats: { str: 16, dex: 14, con: 15, int: 14, wis: 13, cha: 12 },
      saves: 'Cos +5, Int +5, Sag +4',
      skills: 'Percezione +4',
      senses: 'Percezione passiva 14',
      languages: 'Gith, Comune',
      cr: '5',
      xp: 1800,
      traits: [{ name: 'Psionica Innata', desc: 'Passo Velato, Salto e Mano Magica invisibile a volontà.' }],
      actions: [
        { name: 'Spadone Argentato', attackBonus: 6, damageDice: '2d6+3+2d6', damageType: 'taglienti + psichici', desc: 'Multiattacco: 2 attacchi.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    },
    {
      id: 'srd_golem_argilla',
      type: 'monster',
      preset: true,
      name: 'Guardiano d\'Ossidiana',
      size: 'Grande',
      creatureType: 'Costrutto',
      alignment: 'Senza allineamento',
      ac: 16,
      acNote: 'Armatura naturale',
      hp: 120,
      hpDice: '14d10+42',
      speed: '9 m',
      stats: { str: 20, dex: 9, con: 18, int: 3, wis: 8, cha: 1 },
      saves: '',
      skills: 'Immune: veleno, psichici, armi non magiche',
      senses: 'Scurovisione 18 m, Percezione passiva 9',
      languages: 'Capisce il creatore',
      cr: '7',
      xp: 2900,
      traits: [{ name: 'Resistenza alla Magia', desc: 'Vantaggio ai TS contro incantesimi ed effetti magici.' }],
      actions: [
        { name: 'Schianto d\'Ossidiana', attackBonus: 8, damageDice: '2d10+5', damageType: 'contundenti', desc: 'Multiattacco: 2 attacchi.' }
      ],
      reactions: [],
      legendaryActions: [],
      legendaryMax: 0
    }
  ];

  const DEFAULT_RANDOM_TABLES = [
    {
      id: 'tbl_incontri_strada',
      type: 'randomTable',
      name: 'Incontri su Strada (d8)',
      die: '1d8',
      entries: [
        'Un mercante ambulante con una ruota del carro spezzata.',
        'Una pattuglia di guardie in cerca di un fuggitivo.',
        'Un branco di lupi affamati nascosti tra i cespugli.',
        'Un pellegrino solitario che conosce voci su antiche rovine.',
        'Un bivacco ancora caldo abbandonato di recente.',
        'Due banditi travestiti da boscaioli chiedono un pedaggio.',
        'Un corvo parla con voce umana e lascia cadere un anello.',
        'Un temporale improvviso costringe a cercare riparo in una grotta.'
      ]
    },
    {
      id: 'tbl_taverne',
      type: 'randomTable',
      name: 'Nomi di Taverne (d8)',
      die: '1d8',
      entries: [
        'Il Drago Assonnato',
        'La Lanterna Incrinata',
        'Il Cinghiale d\'Oro',
        'L\'Ancora e il Corvo',
        'La Botte del Nano',
        'Il Calice d\'Argento',
        'La Stella del Viandante',
        'Il Grifone Ubriaco'
      ]
    },
    {
      id: 'tbl_complicazioni',
      type: 'randomTable',
      name: 'Complicazioni in Sessione (d6)',
      die: '1d6',
      entries: [
        'Un alleato PNG rivela un secondo fine inatteso.',
        'Una porta o un ponte si blocca alle spalle del party.',
        'Arrivano rinforzi nemici dopo 2 round.',
        'Un oggetto chiave si rivela maledetto o falso.',
        'Il tempo atmosferico peggiora riducendo la visibilità.',
        'Una fazione rivale arriva sullo stesso obiettivo.'
      ]
    }
  ];

  const NAME_PARTS = {
    human: {
      first: ['Alden', 'Bram', 'Caelum', 'Daria', 'Elena', 'Fiora', 'Garrick', 'Helena', 'Ivor', 'Lavinia', 'Marcus', 'Nora', 'Orson', 'Serena', 'Tiberio', 'Valeria'],
      last: ['Vance', 'Blackwood', 'Ferroforte', 'Vallembra', 'Corvino', 'Montefiore', 'Riva', 'Stellari', 'D\'Este', 'Serravalle']
    },
    elf: {
      first: ['Aelar', 'Caelia', 'Elowen', 'Faelar', 'Galen', 'Lia', 'Naivara', 'Sariel', 'Theren', 'Sylvar'],
      last: ['Foglia d\'Argento', 'Sussurroluna', 'Albaeterna', 'Ventoalto', 'Raggioluce', 'Ombraverde']
    },
    dwarf: {
      first: ['Baern', 'Dain', 'Eberk', 'Falkrunn', 'Gimli', 'Helja', 'Kildrak', 'Orsik', 'Torgga', 'Vistra'],
      last: ['Martellodipietra', 'Barbaferro', 'Scudoduro', 'Forgiarossa', 'Piccoprofond', 'Cuoregranito']
    },
    orc: {
      first: ['Dench', 'Feng', 'Gell', 'Henk', 'Krusk', 'Mhurren', 'Ront', 'Shautha', 'Thokk', 'Vola'],
      last: ['Zannarotta', 'Pugnocrudele', 'Spaccascudi', 'Sanguenero', 'Faucirosse']
    },
    tavern: {
      first: ['Il', 'La', 'L\'Antico', 'Il Vecchio', 'La Locanda del'],
      last: ['Cervo Bianco', 'Boccale Spezzato', 'Gufo d\'Oro', 'Ponte di Pietra', 'Falco Nero', 'Spada Arrugginita', 'Teschio Ridente', 'Giglio d\'Argento']
    },
    place: {
      first: ['Rocca', 'Valle', 'Ponte', 'Torre', 'Bosco', 'Passo', 'Borgo', 'Cripta'],
      last: ['delle Nebbie', 'del Corvo', 'di Cenere', 'delle Spine', 'd\'Ossidiana', 'del Tramonto', 'dei Sussurri', 'del Lupo']
    }
  };

  function generateName(kind) {
    const k = NAME_PARTS[kind] ? kind : 'human';
    const f = NAME_PARTS[k].first[Math.floor(Math.random() * NAME_PARTS[k].first.length)];
    const l = NAME_PARTS[k].last[Math.floor(Math.random() * NAME_PARTS[k].last.length)];
    return `${f} ${l}`;
  }

  async function ensureDefaultMonsters() {
    if (!global.GrimorioDB) return [];
    const existing = await global.GrimorioDB.getDmRecordsByType('monster');
    const existingIds = new Set(existing.map(m => m.id));
    let seeded = false;
    try { seeded = localStorage.getItem('grimorio_srd_monsters_v2') === '1'; } catch { /* ignore */ }
    if (existing.length === 0 || !seeded) {
      for (const m of SRD_MONSTERS) {
        if (!existingIds.has(m.id)) {
          await global.GrimorioDB.saveDmRecord(JSON.parse(JSON.stringify(m)));
        }
      }
      try { localStorage.setItem('grimorio_srd_monsters_v2', '1'); } catch { /* ignore */ }
      return await global.GrimorioDB.getDmRecordsByType('monster');
    }
    return existing;
  }

  async function ensureDefaultRandomTables() {
    if (!global.GrimorioDB) return [];
    const existing = await global.GrimorioDB.getDmRecordsByType('randomTable');
    if (existing.length > 0) return existing;
    for (const t of DEFAULT_RANDOM_TABLES) {
      await global.GrimorioDB.saveDmRecord(JSON.parse(JSON.stringify(t)));
    }
    return await global.GrimorioDB.getDmRecordsByType('randomTable');
  }

  async function ensureDefaultCampaign() {
    if (!global.GrimorioDB) return null;
    const campaigns = await global.GrimorioDB.getDmRecordsByType('campaign');
    if (campaigns.length > 0) {
      let activeId = await global.GrimorioDB.getActiveCampaignId();
      if (!activeId || !campaigns.some(c => c.id === activeId)) {
        activeId = campaigns[0].id;
        await global.GrimorioDB.setActiveCampaignId(activeId);
      }
      return campaigns.find(c => c.id === activeId) || campaigns[0];
    }
    const camp = {
      id: 'camp_' + Date.now().toString(36),
      type: 'campaign',
      name: 'La mia Campagna',
      dmName: 'Dungeon Master',
      description: 'Cronache della compagnia di avventurieri.',
      memberIds: [],
      sessions: [],
      createdAt: new Date().toISOString()
    };
    await global.GrimorioDB.saveDmRecord(camp);
    await global.GrimorioDB.setActiveCampaignId(camp.id);
    return camp;
  }

  function statMod(score) {
    return Math.floor(((parseInt(score, 10) || 10) - 10) / 2);
  }

  function formatMod(m) {
    return m >= 0 ? `+${m}` : `${m}`;
  }

  global.GrimorioDM = {
    XP_THRESHOLDS,
    SRD_MONSTERS,
    DEFAULT_RANDOM_TABLES,
    getMonsterMultiplier,
    evaluateEncounterDifficulty,
    splitXp,
    generateName,
    ensureDefaultMonsters,
    ensureDefaultRandomTables,
    ensureDefaultCampaign,
    statMod,
    formatMod
  };
})(window);
