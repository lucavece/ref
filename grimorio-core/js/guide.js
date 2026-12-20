/* ==========================================================================
   GrimorioGuide — Guida Interattiva Integrata (Web Master, Web Player & Android)
   100% offline, ricerca live, checklist interattiva, laboratori 5e e FAQ.
   ========================================================================== */

(function () {
  'use strict';

  const CHECKLIST_KEY = 'grimorio_guide_checklist_v1';

  function esc(s) {
    return (window.Grimorio && Grimorio.escapeHtml)
      ? Grimorio.escapeHtml(s)
      : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function isAndroidApp() {
    return !!(window.GrimorioApp && typeof GrimorioApp.navigate === 'function');
  }

  function getCurrentRole() {
    if (window.GRIMORIO_APP && window.GRIMORIO_APP.role) return window.GRIMORIO_APP.role;
    if (window.GrimorioRoles && typeof GrimorioRoles.getRole === 'function') return GrimorioRoles.getRole() || 'player';
    return 'player';
  }

  function navigateTo(pageId) {
    if (isAndroidApp()) {
      const target = (pageId === 'regia') ? 'dm-regia' : pageId;
      GrimorioApp.navigate(target);
      return;
    }
    if (window.Grimorio && typeof Grimorio.pageHref === 'function') {
      window.location.href = Grimorio.pageHref(pageId);
    } else {
      window.location.href = `${pageId}.html`;
    }
  }

  function loadChecklist() {
    try {
      const raw = localStorage.getItem(CHECKLIST_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }

  function saveChecklist(map) {
    try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  }

  // ---------------- Interactive Checklists (Role-Aware) ----------------
  const CHECKLISTS = {
    master: [
      { id: 'm_demo', title: 'Carica le 4 Campagne di Prova (15 PG & 5 Giocatori) o crea la tua', hint: 'Ideale per testare subito party, incontri e codici PLR-XXXX.', actionLabel: 'Vai a Campagna', action: () => navigateTo('dm-campagna') },
      { id: 'm_room', title: 'Apri una Stanza Live (Wi-Fi LAN o Stesso Browser)', hint: 'Genera QR e codice GRMLIVE: da condividere al tavolo.', actionLabel: 'Apri Stanza Live', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() },
      { id: 'm_plr', title: 'Assegna un Codice Personale PLR-XXXX a ogni personaggio', hint: 'Ogni giocatore riceverà automaticamente solo le proprie schede.', actionLabel: 'Vai a Regia Live', action: () => navigateTo('regia') },
      { id: 'm_combat', title: 'Prepara uno scontro e apri la Battlemap Tattica v2', hint: 'Usa mostri dal Bestiario (18+ SRD), Porte, Nebbia e Statblock 1-Tap.', actionLabel: 'Battaglia & Mappa', action: () => navigateTo('combattimento') },
      { id: 'm_live', title: 'Prova un Sondaggio Party, il Mercante Live o la Clessidra', hint: 'Coinvolgi i giocatori con attività interattive sincronizzate.', actionLabel: 'Genera Tesoro 5e', action: () => window.GrimorioCompendium && GrimorioCompendium.openTreasureGeneratorModal() },
      { id: 'm_screen', title: 'Consulta lo Schermo del Dungeon Master 5e integrato', hint: 'CD, coperture, condizioni, cadute, costi locanda sempre a portata.', actionLabel: 'Apri Schermo DM', action: () => window.GrimorioLive && GrimorioLive.openDmScreenModal() }
    ],
    player: [
      { id: 'p_code', title: 'Verifica o imposta il tuo Codice Personale Giocatore (PLR-XXXX)', hint: 'Ti riconosce in modo univoco e protegge le tue schede.', actionLabel: 'Gestisci Codice', action: () => window.GrimorioIdentity && GrimorioIdentity.openPlayerIdentityModal() },
      { id: 'p_char', title: 'Crea un PG con il Wizard 5e o ricevi le schede dal Master', hint: 'Standard Array, 4d6, calcolo automatico PF, CA, Slot e Risorse di Classe.', actionLabel: 'Nuovo PG (Wizard)', action: () => isAndroidApp() ? GrimorioApp.openCreateCharacterModal() : (window.Grimorio && Grimorio.openCreateCharacterModal()) },
      { id: 'p_join', title: 'Collegati al Tavolo Live del Master (QR o GRMLIVE:)', hint: 'Vedi iniziativa, mappa filtrata, sondaggi, mercante e clessidra.', actionLabel: 'Connetti al Tavolo', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() },
      { id: 'p_comp', title: 'Aggiungi incantesimi (60 SRD) e oggetti (37 SRD) dal Compendio', hint: 'Senza trascrivere a mano: cerca per livello, classe o categoria.', actionLabel: 'Vai a Magia', action: () => navigateTo('incantesimi') },
      { id: 'p_table', title: 'Esplora il Tavolo Live: Azioni 1-Tap, Segnali e Scambi P2P', hint: 'Usa ✋ Reazione, ❓ Domanda, Fine Turno ⏭ e Scambia con compagni.', actionLabel: 'Vai a Tavolo Live', action: () => navigateTo('sessione') },
      { id: 'p_diary', title: 'Annota la sessione nel Diario & controlla la Bacheca Missioni', hint: 'Le Note Private e il Diario Privato non vengono mai inviati al Master.', actionLabel: 'Vai a Diario', action: () => navigateTo('diario') }
    ]
  };

  // ---------------- Interactive Connection Flow Steps ----------------
  const FLOW_STEPS = [
    {
      num: 1,
      icon: 'podcasts',
      title: '1. Il Master apre il Tavolo',
      badge: 'Master',
      summary: 'Su PC avvia grimorio-server/Avvia-Grimorio-Tavolo.bat (oppure su Android tocca "Apri Tavolo Wi-Fi": il server LAN è già integrato nell\'app!).',
      details: [
        'Il server rileva automaticamente l\'IP Wi-Fi locale (es. 192.168.1.x:8765) e genera un codice stanza GRM-XXXX.',
        'La Regia Live mostra un QR Code e un codice testuale GRMLIVE:GRM-XXXX@IP:PORTA.',
        'Per prove veloci sullo stesso browser (due schede sullo stesso PC) funziona anche la modalità "Stesso Browser" via BroadcastChannel senza server.'
      ]
    },
    {
      num: 2,
      icon: 'badge',
      title: '2. Il Giocatore entra con PLR-XXXX',
      badge: 'Player',
      summary: 'All\'avvio di Grimorio Player inserisce il proprio Codice Personale (es. PLR-MARC) o scansiona la Tessera GRMPLR: del Master.',
      details: [
        'In Tavolo Live incolla GRMLIVE:... oppure scansiona il QR del Master con il pulsante 📷 QR.',
        'Appena entra nella stanza, il Master riconosce il suo PLR-XXXX e gli trasmette in privato SOLO le sue schede assegnate.',
        'Il server blocca a livello di protocollo qualsiasi invio broadcast di schede: nessun altro giocatore può mai vederle.'
      ]
    },
    {
      num: 3,
      icon: 'swords',
      title: '3. Sessione Live Zero-Leak',
      badge: 'Tavolo',
      summary: 'PF, CA, condizioni, iniziativa, Battlemap v2, sondaggi, mercante, clessidra, scambi P2P e missioni viaggiano in tempo reale.',
      details: [
        'Il Master mantiene nascosti mostri invisibili, PF esatti dei nemici, nebbia di guerra, tiri dietro lo schermo e note segrete DM.',
        'Il Giocatore mantiene private le proprie Note Private e le voci di Diario marcate come Private.',
        'Se non c\'è rete Wi-Fi, tutto funziona comunque al 100% offline con pacchetti Sync QR / GRM1: e backup JSON.'
      ]
    }
  ];

  // ---------------- Complete Detailed Guide Chapters ----------------
  const CHAPTERS = [
    {
      id: 'panoramica',
      shortTitle: '1. Panoramica',
      cat: 'primi-passi',
      role: 'all',
      icon: 'menu_book',
      title: '1. Panoramica dell\'Ecosistema & Ruoli (Master vs Giocatore)',
      subtitle: 'Due ambienti separati, database indipendenti e funzionamento 100% offline.',
      tags: ['Master', 'Player', 'Offline'],
      blocks: [
        {
          heading: 'Due App Complementari',
          text: 'Il Grimorio separa nettamente l\'esperienza del Dungeon Master (grimorio-master-web / Modalità Master su Android) da quella del Giocatore (grimorio-player-web / Modalità Giocatore su Android). Ogni ambiente usa il proprio database locale IndexedDB così puoi persino testarli contemporaneamente sullo stesso browser.'
        },
        {
          heading: '100% Offline & Zero Dipendenze',
          text: 'Tutte le regole 5e, le 129 icone SVG vettoriali, il Compendio SRD (60 incantesimi e 37 oggetti), il Bestiario (18 mostri SRD), i 6 temi fantasy, l\'audio procedurale e il generatore QR funzionano anche senza connessione Internet.'
        }
      ],
      cta: { label: 'Apri Archivio Schede', page: 'archivio' }
    },
    {
      id: 'identita-plr',
      shortTitle: '2. Codici PLR',
      cat: 'sicurezza',
      role: 'all',
      icon: 'key',
      title: '2. Codice Personale Giocatore (PLR-XXXX) & Schede Univoche',
      subtitle: 'Come funziona l\'isolamento delle schede e le Tessere QR del Master.',
      tags: ['PLR-XXXX', 'SH-XXXX', 'Privacy'],
      blocks: [
        {
          heading: 'Seriale Univoco & Proprietario',
          text: 'Ogni scheda possiede un identificativo univoco (SH-XXXX-XXXX) e un proprietario opzionale (ownerCode: PLR-XXXX). Il Giocatore vede e modifica esclusivamente le schede legate al proprio codice; il Master ha sempre piena visibilità su tutto il party e su tutte le campagne.'
        },
        {
          heading: 'Tessera Giocatore (GRMPLR:)',
          text: 'Dalla Regia Live, da Gestione Campagna o da Archivio, il Master clicca "Tessera" su un PG per assegnare/generare il codice PLR-XXXX e mostrare un QR combinato GRMPLR:PLR-XXXX|Nome|GRMLIVE:... che imposta identità e collega il giocatore al tavolo in un solo gesto.'
        },
        {
          heading: 'Protezione Anti-Sovrascrittura',
          text: 'Ogni modifica incrementa syncVersion: quando un giocatore cambia pagina o si riconnette alla stanza, il sistema protegge le sue modifiche più recenti e conserva sempre intatte le Note Private.'
        }
      ],
      cta: { label: 'Apri Gestione Identità / Regia', action: () => getCurrentRole() === 'master' ? navigateTo('regia') : (window.GrimorioIdentity && GrimorioIdentity.openPlayerIdentityModal()) }
    },
    {
      id: 'connessione',
      shortTitle: '3. Connessione Live',
      cat: 'connessione',
      role: 'all',
      icon: 'wifi',
      title: '3. Collegamento Real-Time (LAN Wi-Fi, Android & Sync Offline)',
      subtitle: 'Come connettere PC, smartphone e tablet sullo stesso tavolo in pochi secondi.',
      tags: ['WebSocket', 'LAN Wi-Fi', 'QR', 'Offline'],
      blocks: [
        {
          heading: 'Master da PC (Windows/Mac/Linux)',
          text: 'Avvia grimorio-server/Avvia-Grimorio-Tavolo.bat (o "node grimorio-server/server.js"). Apri l\'indirizzo http://localhost:8765/grimorio-master-web/ e premi "Apri Tavolo Live": il server rileva l\'IP LAN Wi-Fi e genera QR + codice GRMLIVE:.'
        },
        {
          heading: 'Master da Android (Senza PC!)',
          text: 'L\'app Android integra un server WebSocket LAN nativo (GrimorioLanServer.kt). Premendo "Apri Tavolo Wi-Fi" dalla Regia Live, il telefono/tablet del Master diventa l\'host della stanza sulla rete Wi-Fi locale!'
        },
        {
          heading: 'Sync Offline (QR / GRM1:)',
          text: 'Se giocate senza Wi-Fi o con hotspot bloccati, la sezione Sync Offline permette di scambiare schede, inviti campagna, pacchetti bottino/PE e stato incontro tramite QR Code o stringa testuale GRM1:.'
        }
      ],
      cta: { label: 'Apri Finestra Stanza Live', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() }
    },
    {
      id: 'guida-player',
      shortTitle: '4. Guida Giocatore',
      cat: 'player',
      role: 'player',
      icon: 'person',
      title: '4. Guida Completa Giocatore: Scheda, Wizard 5e, Magia & Zaino',
      subtitle: 'Tutto ciò che il Giocatore usa prima e durante la sessione.',
      tags: ['Wizard 5e', 'Compendio', 'Risorse', 'Level-Up'],
      blocks: [
        {
          heading: 'Wizard Creazione PG 5e',
          text: 'Clicca "Nuova" in sidebar: scegli Razza (9 SRD) e Classe (12 SRD), imposta il Livello e premi "Applica Template Classe/Razza" o "Standard Array 5e" / "Tira 4d6". PF max, CA stimata, Dado Vita, Tiri Salvezza, Slot incantesimo e Risorse di Classe vengono compilati automaticamente!'
        },
        {
          heading: 'Scheda Interattiva, Tiri & Concentrazione',
          text: 'Clicca su qualsiasi Caratteristica, TS o Abilità per tirare 1d20 (clic destro o pressione prolungata per Vantaggio/Svantaggio). Quando subisci danni mentre hai lo stato Concentrazione, appare automaticamente il prompt per il TS Costituzione con CD calcolata (max(10, danno/2)). A 0 PF si attiva il pannello Tiri Salvezza contro la Morte.'
        },
        {
          heading: 'Risorse di Classe & Riposo Automatico',
          text: 'Nella Scheda e nel Tavolo Live gestisci pallini e contatori per Ira, Punti Ki, Punti Stregoneria, Imposizione delle Mani, Azione Impetuosa, ecc. Il Riposo Breve ricarica le risorse "short" e fa tirare i Dadi Vita; il Riposo Lungo ripristina PF, metà Dadi Vita, slot e tutte le risorse.'
        },
        {
          heading: 'Compendio Incantesimi (60) & Oggetti (37)',
          text: 'In Magia & Slot e Zaino & Monete usa "+ Dal Compendio 5e" per cercare e aggiungere incantesimi (liv. 0–5), armi, armature, pozioni e oggetti magici con 1 clic. Gestisci sintonia magica (max 3), carico in kg e Level-Up guidato quando raggiungi la soglia PE.'
        }
      ],
      cta: { label: 'Vai alla Scheda PG', page: 'scheda' }
    },
    {
      id: 'guida-master',
      shortTitle: '5. Guida Master',
      cat: 'master',
      role: 'master',
      icon: 'castle',
      title: '5. Guida Completa Master: Regia, Campagne, Incontri & Bestiario',
      subtitle: 'Strumenti dedicati al Dungeon Master per preparare e dirigere la campagna.',
      tags: ['Regia Live', 'Campagne', 'Incontri 5e', 'Bestiario'],
      blocks: [
        {
          heading: 'Campagne & 4 Campagne di Prova (15 PG)',
          text: 'In Gestione Campagna gestisci più campagne, registro sessioni, Bacheca Missioni e party collegati. Puoi caricare in 1 clic le 4 campagne di prova (5 codici PLR-XXXX × 3 PG = 15 schede complete) e attivare il party della campagna scelta.'
        },
        {
          heading: 'Generatore Incontri 5e & Bestiario (18+ Mostri)',
          text: 'In Incontri 5e componi scontri scegliendo mostri dal Bestiario (con ricerca e "+ Nuovo Mostro" rapido): il motore calcola PE base, moltiplicatore numero nemici e difficoltà (Facile/Medio/Difficile/Letale) rispetto ai livelli del party attivo, poi lancia lo scontro nel Tracker con 1 clic.'
        },
        {
          heading: 'Note Segrete DM, Generatore Tesori & Schermo DM 5e',
          text: 'Note DM conserva trame, PNG, luoghi e segreti (mai sincronizzati ai Player). Dalla Regia puoi aprire lo Schermo DM 5e (tabelle CD, combattimento, condizioni, costi) e il Generatore Tesori 5e per fascia GS (0–4, 5–10, 11–16, 17+) distribuendo il bottino live.'
        }
      ],
      cta: { label: 'Vai a Gestione Campagna', page: 'dm-campagna' }
    },
    {
      id: 'combattimento-mappa',
      shortTitle: '6. Battaglia & Mappa',
      cat: 'combattimento',
      role: 'all',
      icon: 'swords',
      title: '6. Combattimento Live & Battlemap Tattica v2',
      subtitle: 'Iniziativa sincronizzata, Statblock Mostro 1-Tap, Porte, Taglie Token e Nebbia.',
      tags: ['Statblock 1-Tap', 'Battlemap v2', 'Porte', 'Nebbia'],
      blocks: [
        {
          heading: 'Tracker Combattimento & Statblock 1-Tap del Mostro',
          text: 'Il Master può richiedere l\'Iniziativa a tutti i Player connessi (i risultati ordinano automaticamente il tracker!), inserire mostri con quantità (1–12), gestire Danno Multiplo AoE, Reazioni, Azioni Leggendarie, Condizioni a round e Tiri Nascosti DM. Quando tocca a un Mostro del Bestiario, il pannello laterale mostra il suo Statblock completo con pulsanti 1-Tap per ogni attacco!'
        },
        {
          heading: 'Battlemap v2 (Token 1×/2×/3×, Porte, Terreno Difficile, Zoom)',
          text: 'Griglia SVG condivisa (1 quadretto = 1,5 m / 5 ft) con 4 preset + caricamento immagine sfondo. Il Master controlla Nebbia di Guerra, Muri, Porte apribili/chiudibili (clic per aprire/chiudere: se chiuse bloccano i Player!), Terreno Difficile tratteggiato, Taglie Token (Media 1×1, Grande 2×2, Enorme 3×3), template AoE (Sfera/Cono/Cubo/Linea), Righello distanze, Ping e Zoom 75%–150%.'
        },
        {
          heading: 'Vista Giocatore Anti-Leak',
          text: 'Sul Tavolo Live del Giocatore la mappa nasconde sempre combattenti invisibili, nemici/porte/terreno coperti da Nebbia e PF esatti dei nemici (mostrando solo lo stato descrittivo scelto dal Master). Il Player può muovere solo il proprio token (se sbloccato), usare il Righello e inviare Ping.'
        }
      ],
      cta: { label: 'Apri Combattimento / Tavolo', action: () => navigateTo(getCurrentRole() === 'master' ? 'combattimento' : 'sessione') }
    },
    {
      id: 'attivita-live',
      shortTitle: '7. Attività Live v6',
      cat: 'attivita-live',
      role: 'all',
      icon: 'storefront',
      title: '7. Attività Live Interattive al Tavolo (v6)',
      subtitle: 'Sondaggi, Mercante Live, Clessidra, Effetti Diretti, Scambi P2P, Missioni & Handout.',
      tags: ['Sondaggi', 'Mercante', 'Clessidra', 'Scambi P2P'],
      blocks: [
        {
          heading: 'Sondaggio Party & Clessidra Scena',
          text: 'Il Master lancia un Sondaggio con 2–4 opzioni (o preset) e vede le barre dei voti aggiornarsi in tempo reale fino alla proclamazione dell\'esito. Con la Clessidra Scena avvia un timer sincronizzato (30s–5m o custom) con barra flottante su tutti gli schermi e segnale acustico allo scadere.'
        },
        {
          heading: 'Bottega / Mercante Live',
          text: 'Il Master apre una delle 4 botteghe SRD (Fabbro, Alchimista, Emporio, Bottega Arcana) con moltiplicatore prezzi (0.8×–1.5×) e articoli extra. I Player comprano in 1 tap: il sistema verifica le MO, scala le monete, aggiunge l\'oggetto allo Zaino e invia la ricevuta al Master.'
        },
        {
          heading: 'Azione Diretta Master su PG & Scambi P2P',
          text: 'Dalla Regia o dal Tracker, il Master assegna ✨ Ispirazione Eroica, danni/cure o condizioni direttamente sul dispositivo del giocatore (con check Concentrazione automatico). I Player possono scambiarsi oggetti o MO con "🤝 Scambia": trasferimento atomico tra i due compagni senza mai esporre le schede altrui!'
        },
        {
          heading: 'Bacheca Missioni, Handout Illustrati & Segnali',
          text: 'Il Master sincronizza le missioni (senza note segrete DM) verso Diario e Tavolo Live, invia Handout con immagini compresse e cue d\'Atmosfera. I Player rispondono con ✋ Reazione!, ❓ Domanda, Fine Turno ⏭ e richieste di Riposo.'
        }
      ],
      cta: { label: 'Apri Regia / Tavolo Live', action: () => navigateTo(getCurrentRole() === 'master' ? 'regia' : 'sessione') }
    },
    {
      id: 'temi-backup-android',
      shortTitle: '8. Temi, PDF & Android',
      cat: 'primi-passi',
      role: 'all',
      icon: 'palette',
      title: '8. 6 Temi Fantasy, Stampa PDF, Backup JSON & App Android',
      subtitle: 'Personalizzazione estetica, portabilità totale dei dati e uso da smartphone/tablet.',
      tags: ['6 Temi', 'PDF', 'Backup JSON', 'Android'],
      blocks: [
        {
          heading: '6 Temi Fantasy & Audio Procedurale',
          text: 'Scegli tra Medievale, Dark Fantasy, Elfico, Arcano, Nanico e Codice Miniato. Gli effetti sonori sintetizzati (dadi, critici, cure, slot, cambio round) si attivano/disattivano in 1 clic.'
        },
        {
          heading: 'Stampa PDF & Backup JSON v2',
          text: 'Ogni vista principale (Scheda, Magia, Inventario, Diario, Party, Combattimento, Campagna, Archivio) genera una stampa pulita tematizzata. In Archivio / Backup puoi esportare e importare singole schede (.grimorio.json) o l\'intero database v2 (retrocompatibile v1).'
        },
        {
          heading: 'Parità Android & PWA',
          text: 'L\'app Android riproduce tutte le funzionalità Master e Player con interfaccia touch (Bottom Nav, Bottom Sheet, Vassoio Dadi, Mantieni Schermo Acceso, Service Worker offline v11 e Server Wi-Fi LAN integrato).'
        }
      ],
      cta: { label: 'Vai a Backup & Archivio', page: 'archivio' }
    },
    {
      id: 'faq',
      shortTitle: '9. FAQ',
      cat: 'faq',
      role: 'all',
      icon: 'help',
      title: '9. FAQ & Risoluzione Problemi Rapida',
      subtitle: 'Risposte immediate ai dubbi più frequenti durante le sessioni.',
      tags: ['FAQ', 'Troubleshooting', 'LAN'],
      blocks: [
        {
          heading: 'Il Master resta in "Connessione / Riconnessione..." aprendo il tavolo da PC?',
          text: 'Se hai aperto il file direttamente (file://), avvia prima grimorio-server/Avvia-Grimorio-Tavolo.bat e accedi da http://localhost:8765/. Se vuoi fare una prova veloce senza server sul solo PC, apri via HTTP locale e scegli "Stesso Browser".'
        },
        {
          heading: 'I telefoni sul Wi-Fi non raggiungono il PC del Master?',
          text: 'Assicurati che PC e telefoni siano sulla stessa rete Wi-Fi (non rete "Ospiti" isolata) e consenti Node.js / porta 8765 sul Firewall di Windows (profilo Rete Privata).'
        },
        {
          heading: 'Un giocatore entra ma non vede le sue schede?',
          text: 'Controlla che il suo Codice Personale (PLR-XXXX) in sidebar coincida esattamente con il codice assegnato dal Master tramite il pulsante "Tessera". Poi clicca "Richiedi le Mie Schede al Master" in Tavolo Live.'
        },
        {
          heading: 'Come trasferisco i personaggi da PC ad Android (o viceversa)?',
          text: 'Esporta il backup JSON da Archivio ("Esporta DB" o "Esporta Scheda") e importalo sull\'altro dispositivo con "Importa JSON", oppure collegali in una Stanza Live e usa "Invia al Master" / "Tessera".'
        }
      ]
    }
  ];

  // ---------------- Interactive State ----------------
  const uiState = {
    query: '',
    cat: 'all',
    roleLens: 'all', // 'all' | 'player' | 'master'
    flowStep: 1,
    labTab: 'flow', // 'flow' | 'dice' | 'themes'
    concDmg: 22,
    calcScore: 16,
    calcLevel: 5,
    openChapters: new Set(['panoramica', 'connessione', 'attivita-live'])
  };

  let mountEl = null;

  function renderChecklistSection(role) {
    const isMaster = role === 'master';
    const items = isMaster ? CHECKLISTS.master : CHECKLISTS.player;
    const saved = loadChecklist();
    const doneCount = items.filter(it => !!saved[it.id]).length;
    const pct = Math.round((doneCount / items.length) * 100);

    return `
      <section class="card stack-sm" data-guide-checklist>
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <div class="row-sm">
            <span class="material-symbols-outlined icon-fill c-accent" aria-hidden="true">check_circle</span>
            <div>
              <div class="t-label-sm c-primary">PERCORSO INTERATTIVO · ${isMaster ? 'DUNGEON MASTER' : 'GIOCATORE'}</div>
              <h2 class="t-title-lg c-surface">Checklist Primi Passi (${doneCount}/${items.length})</h2>
            </div>
          </div>
          <div class="row-xs">
            <span class="pill pill-sm ${pct === 100 ? 'pill-success' : 'pill-primary-soft'} t-mono-sm">${pct}%</span>
            ${doneCount > 0 ? `<button type="button" class="btn btn-secondary btn-xs" data-guide-reset-check="1">Azzera</button>` : ''}
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill ${pct === 100 ? '' : 'primary'}" style="width:${pct}%;"></div></div>
        <div class="guide-checklist-grid">
          ${items.map(it => {
            const done = !!saved[it.id];
            return `
              <div class="sub-panel guide-check-item${done ? ' is-done' : ''}">
                <label class="row-sm" style="align-items:flex-start;cursor:pointer;width:100%;min-width:0;">
                  <input type="checkbox" data-guide-check="${esc(it.id)}" ${done ? 'checked' : ''} style="margin-top:3px;width:18px;height:18px;flex-shrink:0;">
                  <div class="stack-xs" style="min-width:0;">
                    <strong class="t-body-md c-surface" style="${done ? 'text-decoration:line-through;opacity:0.72;' : ''}">${esc(it.title)}</strong>
                    <span class="t-body-sm c-muted">${esc(it.hint)}</span>
                  </div>
                </label>
                <div class="row-between" style="justify-content:flex-end;">
                  <button type="button" class="btn btn-secondary btn-xs" data-guide-check-act="${esc(it.id)}">${esc(it.actionLabel)}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }

  function renderInteractiveLab() {
    const online = window.GrimorioRealtime && GrimorioRealtime.isConnected();
    const sess = online ? GrimorioRealtime.getSession() : null;
    const step = FLOW_STEPS.find(s => s.num === uiState.flowStep) || FLOW_STEPS[0];
    const concDc = Math.max(10, Math.floor((parseInt(uiState.concDmg, 10) || 0) / 2));
    const abMod = Math.floor(((parseInt(uiState.calcScore, 10) || 10) - 10) / 2);
    const prof = Math.ceil(Math.max(1, Math.min(20, parseInt(uiState.calcLevel, 10) || 1)) / 4) + 1;
    const spellDc = 8 + prof + abMod;
    const fmt = (n) => (n >= 0 ? `+${n}` : `${n}`);
    const curTheme = window.Grimorio && Grimorio.getTheme ? Grimorio.getTheme() : 'medievale';
    const themes = (window.Grimorio && Grimorio.THEMES) || [];

    return `
      <section class="card card-elevated stack-md" data-guide-lab>
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="t-label-sm c-primary">PALESTRA INTERATTIVA INTEGRATA</div>
            <h2 class="t-headline-md c-surface">Prova subito Flusso Live, Dadi 5e &amp; Temi</h2>
          </div>
          <div class="row-xs" role="tablist" aria-label="Strumenti interattivi della guida" style="flex-wrap:wrap;">
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'flow'}" class="chip-filter" data-guide-lab-tab="flow">Connessione Live</button>
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'dice'}" class="chip-filter" data-guide-lab-tab="dice">Laboratorio Dadi &amp; 5e</button>
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'themes'}" class="chip-filter" data-guide-lab-tab="themes">6 Temi &amp; Legenda</button>
          </div>
        </div>

        ${uiState.labTab === 'flow' ? `
          <div class="stack-sm">
            <div class="guide-flow-steps">
              ${FLOW_STEPS.map(s => `
                <button type="button" class="guide-flow-node${s.num === uiState.flowStep ? ' active' : ''}" data-guide-flow="${s.num}">
                  <span class="material-symbols-outlined icon-fill" aria-hidden="true">${esc(s.icon)}</span>
                  <div class="stack-xs" style="text-align:left;">
                    <span class="t-label-sm c-primary">${esc(s.badge)}</span>
                    <strong class="t-body-md c-surface">${esc(s.title)}</strong>
                  </div>
                </button>
              `).join('')}
            </div>
            <div class="sub-panel stack-xs">
              <div class="row-between" style="flex-wrap:wrap;gap:8px;">
                <strong class="t-title-md c-primary">${esc(step.title)}</strong>
                <span class="pill pill-sm ${online ? 'pill-success' : 'pill-neutral'} t-label-sm">${online ? `● Online: ${esc(sess.room)}` : '○ Tavolo Offline'}</span>
              </div>
              <p class="t-body-md c-surface">${esc(step.summary)}</p>
              <ul class="guide-bullet-list">
                ${step.details.map(d => `<li class="t-body-sm c-muted">${esc(d)}</li>`).join('')}
              </ul>
              <div class="row-wrap" style="margin-top:4px;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" onclick="window.GrimorioLive && GrimorioLive.openConnectModal()">
                  <span class="material-symbols-outlined" style="font-size:16px">wifi</span>
                  <span>${online ? 'Gestisci Stanza Attiva' : 'Apri / Unisciti al Tavolo Ora'}</span>
                </button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-nav="sync">
                  <span class="material-symbols-outlined" style="font-size:16px">qr_code_2</span>
                  <span>Vai a Sync Offline (QR)</span>
                </button>
              </div>
            </div>
          </div>
        ` : uiState.labTab === 'dice' ? `
          <div class="responsive-grid-2">
            <div class="sub-panel stack-sm">
              <div class="t-label-sm c-primary">PROVA IL MOTORE DADI GRIMORIO</div>
              <p class="t-body-sm c-muted">Ogni pulsante esegue un vero tiro con animazione poliedrica, audio procedurale e salvataggio nel Registro Tiri.</p>
              <div class="row-wrap" style="gap:6px;">
                <button type="button" class="btn btn-primary btn-sm" onclick="Grimorio.rollD20('Prova Guida (Normale)', 4, 'normal')">🎲 d20 +4</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.rollD20('Prova Guida (Vantaggio)', 4, 'adv')">V↑ Vantaggio</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.rollD20('Prova Guida (Svantaggio)', 4, 'dis')">S↓ Svantaggio</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.rollDiceExpression('Spadone +4', '2d6+4 taglienti')">⚔️ 2d6+4</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="Grimorio.rollDiceExpression('Palla di Fuoco', '8d6 fuoco')">🔥 8d6 Fuoco</button>
              </div>
              <div class="t-label-sm c-muted" style="margin-top:6px;">CALCOLATORE CD CONCENTRAZIONE 5E</div>
              <div class="row-between" style="gap:10px;flex-wrap:wrap;">
                <label class="row-xs t-body-sm">
                  <span>Danno subito:</span>
                  <input id="guide-conc-dmg" type="number" min="1" max="500" value="${uiState.concDmg}" class="input-field t-mono-md" style="width:82px;padding:6px 8px;">
                </label>
                <span class="pill pill-warning t-mono-md" id="guide-conc-out">TS COS CD ${concDc}</span>
              </div>
            </div>

            <div class="sub-panel stack-sm">
              <div class="t-label-sm c-primary">CALCOLATORE REGOLE D&amp;D 5E</div>
              <div class="form-grid-2">
                <div class="stack-xs">
                  <label for="guide-calc-score" class="t-label-sm c-muted">PUNTEGGIO (1–30)</label>
                  <input id="guide-calc-score" type="number" min="1" max="30" value="${uiState.calcScore}" class="input-field t-mono-md">
                </div>
                <div class="stack-xs">
                  <label for="guide-calc-lvl" class="t-label-sm c-muted">LIVELLO PG (1–20)</label>
                  <input id="guide-calc-lvl" type="number" min="1" max="20" value="${uiState.calcLevel}" class="input-field t-mono-md">
                </div>
              </div>
              <div class="guide-calc-strip" id="guide-calc-out">
                <div><span class="t-label-sm c-muted">MODIFICATORE</span><strong class="t-mono-lg c-primary">${fmt(abMod)}</strong></div>
                <div><span class="t-label-sm c-muted">COMPETENZA</span><strong class="t-mono-lg c-primary">+${prof}</strong></div>
                <div><span class="t-label-sm c-muted">CD INCANTESIMI</span><strong class="t-mono-lg c-accent">${spellDc}</strong></div>
              </div>
            </div>
          </div>
        ` : `
          <div class="stack-md">
            <div>
              <div class="t-label-sm c-primary" style="margin-bottom:8px;">PROVA I 6 TEMI FANTASY IN TEMPO REALE</div>
              <div class="guide-themes-grid">
                ${themes.map(t => `
                  <button type="button" class="sub-panel guide-theme-btn${t.id === curTheme ? ' active' : ''}" data-guide-theme="${esc(t.id)}">
                    <div class="row-between">
                      <span class="row-xs">
                        <span class="material-symbols-outlined c-primary" style="font-size:18px">${esc(t.icon)}</span>
                        <strong class="t-body-md c-surface">${esc(t.name)}</strong>
                      </span>
                      <span class="style-swatches">${t.swatches.map(h => `<span class="style-swatch" style="background:${h};"></span>`).join('')}</span>
                    </div>
                    <span class="t-body-sm c-muted">${esc(t.subtitle)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div class="responsive-grid-2">
              <div class="sub-panel stack-xs">
                <div class="t-label-sm c-primary">LEGENDA BATTLEMAP v2</div>
                <div class="t-body-sm c-surface">• <strong>Taglia 1×1 / 2×2 / 3×3:</strong> Creature Medie, Grandi ed Enormi.</div>
                <div class="t-body-sm c-surface">• <strong>Porte:</strong> Ambra = chiusa (blocca PG), Verde = aperta (clic del Master per invertire).</div>
                <div class="t-body-sm c-surface">• <strong>Terreno Difficile:</strong> Tratteggio ambra (movimento dimezzato).</div>
                <div class="t-body-sm c-surface">• <strong>Righello &amp; Ping:</strong> Misura metri/piedi e segnala celle al party.</div>
              </div>
              <div class="sub-panel stack-xs">
                <div class="t-label-sm c-primary">SCORCIATOIE DA TASTIERA (WEB)</div>
                <div class="row-between t-body-sm"><span>Lancio rapido 1d20</span><kbd class="kbd-key">R</kbd></div>
                <div class="row-between t-body-sm"><span>Attiva/Disattiva Modifica Scheda</span><kbd class="kbd-key">E</kbd></div>
                <div class="row-between t-body-sm"><span>Menu 6 Temi Fantasy</span><kbd class="kbd-key">T</kbd></div>
                <div class="row-between t-body-sm"><span>Vantaggio / Svantaggio</span><kbd class="kbd-key">Click Destro</kbd></div>
                <div class="row-between t-body-sm"><span>Chiudi modali / Aiuto rapido</span><kbd class="kbd-key">Esc</kbd> / <kbd class="kbd-key">?</kbd></div>
              </div>
            </div>
          </div>
        `}
      </section>
    `;
  }

  function filterChapters() {
    const q = uiState.query.toLowerCase().trim();
    return CHAPTERS.filter(ch => {
      if (uiState.cat !== 'all' && ch.cat !== uiState.cat) return false;
      if (uiState.roleLens !== 'all' && ch.role !== 'all' && ch.role !== uiState.roleLens) return false;
      if (q) {
        const hay = `${ch.title} ${ch.subtitle} ${(ch.tags || []).join(' ')} ${ch.blocks.map(b => `${b.heading} ${b.text}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    if (!mountEl) return;
    const role = getCurrentRole();
    const isMaster = role === 'master';
    const filtered = filterChapters();
    const autoOpenAll = uiState.query.trim().length > 0;

    const cats = [
      { id: 'all', label: 'Tutto' },
      { id: 'primi-passi', label: 'Primi Passi' },
      { id: 'connessione', label: 'Connessione Live' },
      { id: 'sicurezza', label: 'Codici PLR' },
      { id: 'player', label: 'Guida Giocatore' },
      { id: 'master', label: 'Guida Master' },
      { id: 'combattimento', label: 'Battaglia & Mappa' },
      { id: 'attivita-live', label: 'Attività Live v6' },
      { id: 'faq', label: 'FAQ' }
    ];

    mountEl.innerHTML = `
      <div class="stack-md">
        <!-- Header Guida Interattiva -->
        <header class="card card-elevated page-header">
          <div class="header-identity" style="min-width:0;">
            <div class="header-icon-box">
              <span class="material-symbols-outlined icon-fill" aria-hidden="true">help</span>
            </div>
            <div class="header-meta" style="min-width:0;">
              <div class="header-title-row">
                <h1 class="t-headline-lg c-surface">Guida Interattiva del Grimorio</h1>
                <span class="pill pill-primary-soft t-label-sm">${isMaster ? '👑 Modalità Master' : '⚔️ Modalità Giocatore'}</span>
              </div>
              <p class="t-body-md c-muted">Manuale completo, checklist interattiva e palestra D&amp;D 5e — sempre disponibile anche offline.</p>
            </div>
          </div>
          <div class="header-actions" style="flex-shrink:0;">
            <button type="button" class="btn ${uiState.roleLens === 'all' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="all">Tutto</button>
            <button type="button" class="btn ${uiState.roleLens === 'player' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="player">⚔️ Player</button>
            <button type="button" class="btn ${uiState.roleLens === 'master' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="master">👑 Master</button>
          </div>
        </header>

        <!-- Barra Ricerca & Filtri Categoria -->
        <section class="card stack-sm" aria-label="Cerca nella guida">
          <div class="row-between" style="flex-wrap:wrap;gap:8px;">
            <div class="search-wrap" style="flex:1;min-width:220px;">
              <span class="material-symbols-outlined search-icon" aria-hidden="true">search</span>
              <input id="guide-search-input" type="search" value="${esc(uiState.query)}" placeholder="Cerca nella guida (es. mercante, PLR, battlemap, concentrazione, riposo, QR)..." class="input-field input-search">
            </div>
            <div class="row-xs">
              <span class="t-body-sm c-muted" id="guide-match-count">${filtered.length} / ${CHAPTERS.length} capitoli</span>
              <button type="button" class="btn btn-secondary btn-xs" data-guide-expand-all="1">Espandi tutti</button>
              <button type="button" class="btn btn-secondary btn-xs" data-guide-collapse-all="1">Comprimi</button>
            </div>
          </div>
          <div class="row-wrap" role="group" aria-label="Filtra argomento" style="gap:6px;">
            ${cats.map(c => `<button type="button" class="chip-filter" aria-pressed="${uiState.cat === c.id}" data-guide-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
          </div>
        </section>

        <!-- Checklist Primi Passi Interattiva -->
        ${!uiState.query ? renderChecklistSection(uiState.roleLens === 'all' ? role : uiState.roleLens) : ''}

        <!-- Palestra Interattiva (Connessione / Dadi 5e / Temi & Legenda) -->
        ${!uiState.query ? renderInteractiveLab() : ''}

        <!-- Indice Rapido & Capitoli Dettagliati -->
        <section class="stack-sm" aria-label="Capitoli del manuale">
          ${filtered.length > 1 ? `
            <div class="card row-wrap" style="padding:12px 14px;gap:6px;">
              <span class="t-label-sm c-muted" style="margin-right:4px;">INDICE RAPIDO:</span>
              ${filtered.map(ch => `<button type="button" class="chip-filter" data-guide-jump="${esc(ch.id)}">${esc(ch.shortTitle || ch.title.split(':')[0])}</button>`).join('')}
            </div>
          ` : ''}

          ${filtered.length ? filtered.map(ch => {
            const isOpen = autoOpenAll || uiState.openChapters.has(ch.id);
            return `
              <article id="guide-ch-${esc(ch.id)}" class="card guide-chapter${isOpen ? ' is-open' : ''}">
                <button type="button" class="guide-chapter-toggle" data-guide-toggle="${esc(ch.id)}" aria-expanded="${isOpen}">
                  <div class="row-sm" style="min-width:0;text-align:left;">
                    <span class="guide-chapter-icon"><span class="material-symbols-outlined icon-fill" aria-hidden="true">${esc(ch.icon)}</span></span>
                    <div class="stack-xs" style="min-width:0;">
                      <div class="row-wrap" style="gap:6px;">
                        <h2 class="t-title-lg c-surface">${esc(ch.title)}</h2>
                        ${(ch.tags || []).map(tg => `<span class="tag tag-primary-soft t-label-sm">${esc(tg)}</span>`).join('')}
                      </div>
                      <span class="t-body-sm c-muted">${esc(ch.subtitle)}</span>
                    </div>
                  </div>
                  <span class="material-symbols-outlined guide-chevron" aria-hidden="true">expand_more</span>
                </button>
                ${isOpen ? `
                  <div class="guide-chapter-body stack-sm">
                    <div class="guide-blocks-grid">
                      ${ch.blocks.map(b => `
                        <div class="sub-panel stack-xs">
                          <strong class="t-title-md c-primary">${esc(b.heading)}</strong>
                          <p class="t-body-md c-surface">${esc(b.text)}</p>
                        </div>
                      `).join('')}
                    </div>
                    ${ch.cta ? `
                      <div class="row-between" style="justify-content:flex-end;">
                        <button type="button" class="btn btn-primary btn-sm" data-guide-cta="${esc(ch.id)}">
                          <span>${esc(ch.cta.label)}</span>
                          <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">arrow_forward</span>
                        </button>
                      </div>
                    ` : ''}
                  </div>
                ` : ''}
              </article>
            `;
          }).join('') : `
            <div class="card empty-state stack-sm" style="align-items:center;text-align:center;">
              <p class="t-body-lg c-surface">Nessun capitolo corrisponde a "<strong>${esc(uiState.query)}</strong>"</p>
              <button type="button" class="btn btn-secondary btn-sm" data-guide-clear-search="1">Mostra tutta la guida</button>
            </div>
          `}
        </section>
      </div>
    `;

    bindEvents();
    if (window.GrimorioIcons && typeof GrimorioIcons.sweep === 'function') {
      GrimorioIcons.sweep(mountEl);
    }
  }

  function bindEvents() {
    if (!mountEl) return;

    const searchInp = document.getElementById('guide-search-input');
    if (searchInp) {
      searchInp.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        uiState.query = e.target.value;
        render();
        const nextInp = document.getElementById('guide-search-input');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      });
    }

    mountEl.querySelectorAll('[data-guide-cat]').forEach(btn => {
      btn.addEventListener('click', () => { uiState.cat = btn.dataset.guideCat; render(); });
    });

    mountEl.querySelectorAll('[data-guide-lens]').forEach(btn => {
      btn.addEventListener('click', () => { uiState.roleLens = btn.dataset.guideLens; render(); });
    });

    mountEl.querySelector('[data-guide-expand-all]')?.addEventListener('click', () => {
      CHAPTERS.forEach(c => uiState.openChapters.add(c.id));
      render();
    });

    mountEl.querySelector('[data-guide-collapse-all]')?.addEventListener('click', () => {
      uiState.openChapters.clear();
      render();
    });

    mountEl.querySelector('[data-guide-clear-search]')?.addEventListener('click', () => {
      uiState.query = '';
      uiState.cat = 'all';
      uiState.roleLens = 'all';
      render();
    });

    mountEl.querySelectorAll('[data-guide-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.guideToggle;
        if (uiState.openChapters.has(id)) uiState.openChapters.delete(id);
        else uiState.openChapters.add(id);
        render();
      });
    });

    mountEl.querySelectorAll('[data-guide-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.guideJump;
        uiState.openChapters.add(id);
        render();
        setTimeout(() => {
          document.getElementById(`guide-ch-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      });
    });

    mountEl.querySelectorAll('[data-guide-cta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ch = CHAPTERS.find(c => c.id === btn.dataset.guideCta);
        if (!ch || !ch.cta) return;
        if (typeof ch.cta.action === 'function') ch.cta.action();
        else if (ch.cta.page) navigateTo(ch.cta.page);
      });
    });

    // Checklist bindings
    mountEl.querySelectorAll('[data-guide-check]').forEach(cb => {
      cb.addEventListener('change', () => {
        const map = loadChecklist();
        map[cb.dataset.guideCheck] = cb.checked;
        saveChecklist(map);
        render();
      });
    });

    mountEl.querySelectorAll('[data-guide-check-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const allItems = [...CHECKLISTS.master, ...CHECKLISTS.player];
        const found = allItems.find(x => x.id === btn.dataset.guideCheckAct);
        if (found && typeof found.action === 'function') found.action();
      });
    });

    mountEl.querySelector('[data-guide-reset-check]')?.addEventListener('click', () => {
      saveChecklist({});
      render();
    });

    // Interactive Lab bindings
    mountEl.querySelectorAll('[data-guide-lab-tab]').forEach(btn => {
      btn.addEventListener('click', () => { uiState.labTab = btn.dataset.guideLabTab; render(); });
    });

    mountEl.querySelectorAll('[data-guide-flow]').forEach(btn => {
      btn.addEventListener('click', () => { uiState.flowStep = parseInt(btn.dataset.guideFlow, 10) || 1; render(); });
    });

    mountEl.querySelectorAll('[data-guide-nav]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.guideNav));
    });

    mountEl.querySelectorAll('[data-guide-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.Grimorio && Grimorio.setTheme) Grimorio.setTheme(btn.dataset.guideTheme);
        render();
      });
    });

    document.getElementById('guide-conc-dmg')?.addEventListener('input', (e) => {
      uiState.concDmg = Math.max(1, parseInt(e.target.value, 10) || 1);
      const dc = Math.max(10, Math.floor(uiState.concDmg / 2));
      const out = document.getElementById('guide-conc-out');
      if (out) out.textContent = `TS COS CD ${dc}`;
    });

    const updateCalc = () => {
      const sc = Math.max(1, Math.min(30, parseInt(document.getElementById('guide-calc-score')?.value, 10) || 10));
      const lv = Math.max(1, Math.min(20, parseInt(document.getElementById('guide-calc-lvl')?.value, 10) || 1));
      uiState.calcScore = sc;
      uiState.calcLevel = lv;
      const mod = Math.floor((sc - 10) / 2);
      const prof = Math.ceil(lv / 4) + 1;
      const dc = 8 + prof + mod;
      const fmt = (n) => (n >= 0 ? `+${n}` : `${n}`);
      const out = document.getElementById('guide-calc-out');
      if (out) {
        out.innerHTML = `
          <div><span class="t-label-sm c-muted">MODIFICATORE</span><strong class="t-mono-lg c-primary">${fmt(mod)}</strong></div>
          <div><span class="t-label-sm c-muted">COMPETENZA</span><strong class="t-mono-lg c-primary">+${prof}</strong></div>
          <div><span class="t-label-sm c-muted">CD INCANTESIMI</span><strong class="t-mono-lg c-accent">${dc}</strong></div>
        `;
      }
    };
    document.getElementById('guide-calc-score')?.addEventListener('input', updateCalc);
    document.getElementById('guide-calc-lvl')?.addEventListener('input', updateCalc);
  }

  function mount(containerEl) {
    mountEl = containerEl;
    uiState.roleLens = 'all';
    render();
  }

  window.GrimorioGuide = {
    CHAPTERS,
    CHECKLISTS,
    FLOW_STEPS,
    mount,
    render
  };
})();
