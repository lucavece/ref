/* ==========================================================================
   GrimorioGuide — Guida Semplice e Intuitiva (Web Master, Web Player & Android)
   Linguaggio chiaro, percorso "Inizia in 60 secondi", scenari pratici,
   Dizionario D&D Semplice, palestra interattiva e aiuto problemi guidato.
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

  function openPlayerIdentity() {
    if (window.GrimorioIdentity && typeof GrimorioIdentity.switchPlayerIdentity === 'function') {
      GrimorioIdentity.switchPlayerIdentity();
    } else if (window.GrimorioIdentity && typeof GrimorioIdentity.openPlayerGateOverlay === 'function') {
      GrimorioIdentity.openPlayerGateOverlay({ allowCancel: true });
    }
  }

  function openCreateWizard() {
    if (isAndroidApp() && typeof GrimorioApp.openCreateCharacterModal === 'function') {
      GrimorioApp.openCreateCharacterModal();
    } else if (window.Grimorio && typeof Grimorio.openCreateCharacterModal === 'function') {
      Grimorio.openCreateCharacterModal();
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

  // ---------------- Percorso "Inizia in 60 secondi" ----------------
  const QUICKSTART_CARDS = [
    {
      id: 'qs-player',
      role: 'player',
      icon: 'person',
      badge: 'PER I GIOCATORI',
      title: 'Inizia come Giocatore',
      steps: [
        'Inserisci il tuo Codice Personale ricevuto dal Master (oppure creane uno nuovo in 1 clic).',
        'Crea il tuo eroe con la creazione guidata, oppure attendi che il Master ti invii la scheda.',
        'Inquadra il QR del Master per vedere i turni, la mappa, il mercante e i sondaggi dal vivo!'
      ],
      btnLabel: 'Crea il mio Eroe',
      action: () => openCreateWizard()
    },
    {
      id: 'qs-master',
      role: 'master',
      icon: 'castle',
      badge: 'PER IL DUNGEON MASTER',
      title: 'Inizia come Master',
      steps: [
        'Crea una campagna (oppure carica in 1 clic le 4 Campagne di Prova con 15 personaggi pronti).',
        'Premi "Apri il Tavolo" nella Regia per ottenere subito un QR Code da mostrare al gruppo.',
        'Assegna una "Tessera" a ogni eroe: ogni giocatore riceverà solo i propri personaggi.'
      ],
      btnLabel: 'Vai alla Regia',
      action: () => getCurrentRole() === 'master' ? navigateTo('regia') : (window.GrimorioLive && GrimorioLive.openConnectModal())
    },
    {
      id: 'qs-connect',
      role: 'all',
      icon: 'wifi',
      badge: 'AL TAVOLO INSIEME',
      title: 'Collegare PC e Telefoni',
      steps: [
        'Collega il dispositivo del Master e i telefoni dei Giocatori allo stesso Wi-Fi di casa.',
        'Il Master apre il tavolo (da PC con un doppio clic sull\'icona di avvio, o su Android direttamente dall\'app).',
        'Non avete Wi-Fi? Funziona tutto anche senza rete usando "Scambio Offline" con QR o WhatsApp.'
      ],
      btnLabel: 'Apri Finestra Tavolo',
      action: () => window.GrimorioLive && GrimorioLive.openConnectModal()
    }
  ];

  // ---------------- Scenari Rapidi "Cosa vuoi fare adesso?" ----------------
  const SCENARIOS = [
    {
      id: 'sc-create',
      icon: 'person_add',
      title: 'Creare il mio primo eroe',
      short: 'Razza, classe e numeri calcolati da soli',
      answer: 'Apri la creazione guidata, scegli Razza e Classe (es. Elfo Mago o Nano Guerriero) e premi "Applica Template" o "Punteggi Consigliati". Punti Ferita, Classe Armatura, slot incantesimo e abilità vengono compilati subito per te!',
      actionLabel: 'Crea Personaggio Ora',
      action: () => openCreateWizard()
    },
    {
      id: 'sc-join',
      icon: 'qr_code_scanner',
      title: 'Entrare nella partita del Master',
      short: 'QR Code o codice stanza in 5 secondi',
      answer: 'Chiedi al Master di mostrare il QR del tavolo (o la tua Tessera personale). Apri "Stanza Live" o "Tavolo Live", premi il pulsante 📷 QR oppure incolla il codice stanza ricevuto: le tue schede e la battaglia compariranno subito.',
      actionLabel: 'Connetti al Tavolo',
      action: () => window.GrimorioLive && GrimorioLive.openConnectModal()
    },
    {
      id: 'sc-dice',
      icon: 'casino',
      title: 'Tirare i dadi senza sbagliare',
      short: '1 clic = d20 + bonus già sommato',
      answer: 'Sulla Scheda del tuo eroe basta toccare qualsiasi Caratteristica, Abilità o Tiro Salvezza: il Grimorio tira il dado e somma da solo tutti i bonus giusti! Per Vantaggio o Svantaggio fai clic destro sul numero oppure usa i tasti V↑ e S↓ nel vassoio dadi.',
      actionLabel: 'Prova nella Palestra Dadi',
      action: () => {
        uiState.labTab = 'dice';
        render();
        setTimeout(() => document.querySelector('[data-guide-lab]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
      }
    },
    {
      id: 'sc-combat',
      icon: 'swords',
      title: 'Gestire un combattimento',
      short: 'Turni, danni, mappa e attacchi rapidi',
      answer: 'Il Master prepara i mostri in "Prepara Scontri" e li lancia in "Battaglia & Mappa": i giocatori vedono l\'ordine dei turni, ricevono un avviso quando tocca a loro e possono attaccare o lanciare incantesimi con un solo clic.',
      actionLabel: getCurrentRole() === 'master' ? 'Vai a Battaglia & Mappa' : 'Vai al Tavolo Live',
      action: () => navigateTo(getCurrentRole() === 'master' ? 'combattimento' : 'sessione')
    },
    {
      id: 'sc-offline',
      icon: 'sync',
      title: 'Giocare senza Wi-Fi',
      short: 'QR offline, file o messaggi',
      answer: 'Anche senza Wi-Fi né Internet puoi usare tutte le schede, i dadi, gli incantesimi e i temi. Per inviare una scheda al Master o ricevere bottino/missioni usa "Scambio Offline": crea un QR da inquadrare oppure un codice da mandare su WhatsApp.',
      actionLabel: 'Apri Scambio Offline',
      action: () => navigateTo('sync')
    },
    {
      id: 'sc-backup',
      icon: 'download',
      title: 'Salvare o cambiare telefono',
      short: 'Backup in 1 file per non perdere nulla',
      answer: 'Vai in "Archivio" e premi "Salva Backup": verrà scaricato un piccolo file con tutti i tuoi personaggi (e, per il Master, anche campagne e note). Sul nuovo dispositivo apri "Archivio" e premi "Carica Backup" per ritrovare tutto identico.',
      actionLabel: 'Vai ad Archivio & Backup',
      action: () => navigateTo('archivio')
    }
  ];

  // ---------------- Risoluzione Problemi Interattiva ----------------
  const TROUBLESHOOTERS = [
    {
      id: 'ts-wifi',
      question: 'I telefoni sul Wi-Fi non si collegano al PC del Master',
      steps: [
        'Controlla che il PC del Master e i telefoni siano collegati allo stesso Wi-Fi (evita reti "Ospiti" che isolano i dispositivi).',
        'Sul PC del Master avvia il tavolo tramite il file "Avvia-Grimorio-Tavolo" (e consenti l\'accesso alla rete privata se Windows lo chiede).',
        'Se il Wi-Fi blocca comunque il collegamento, usate "Scambio Offline" con QR Code: funziona sempre!'
      ],
      actionLabel: 'Apri Stanza Live',
      action: () => window.GrimorioLive && GrimorioLive.openConnectModal()
    },
    {
      id: 'ts-nosheet',
      question: 'Sono entrato al tavolo ma non vedo il mio personaggio',
      steps: [
        'Controlla il tuo Codice Personale (es. PLR-MARC) nel menu laterale: deve essere uguale a quello indicato nella Tessera creata dal Master.',
        'Se il codice è diverso, cliccaci sopra per cambiarlo o inquadra la Tessera QR del Master.',
        'Una volta impostato il codice giusto, premi "Richiedi le Mie Schede al Master" nel Tavolo Live.'
      ],
      actionLabel: getCurrentRole() === 'master' ? 'Controlla Tessere in Regia' : 'Controlla il mio Codice',
      action: () => getCurrentRole() === 'master' ? navigateTo('regia') : openPlayerIdentity()
    },
    {
      id: 'ts-master-connect',
      question: 'Il Master resta in attesa su "Connessione..." dal PC',
      steps: [
        'Per collegare altri dispositivi da PC, apri prima il programma del tavolo ("Avvia-Grimorio-Tavolo") e usa la pagina che si apre automaticamente nel browser.',
        'Se invece stai solo provando l\'app da solo sullo stesso PC, apri "Opzioni avanzate" nella finestra Stanza e scegli "Stesso dispositivo (modalità prova)".'
      ],
      actionLabel: 'Apri Finestra Tavolo',
      action: () => window.GrimorioLive && GrimorioLive.openConnectModal()
    },
    {
      id: 'ts-move',
      question: 'Come sposto i miei personaggi da PC a smartphone (o viceversa)?',
      steps: [
        'Sul vecchio dispositivo vai in Archivio e premi "Salva Backup" (oppure esporta la singola scheda).',
        'Invia quel file al nuovo dispositivo (via WhatsApp, email o cavo) e lì premi "Carica Backup" in Archivio.',
        'In alternativa, collegali insieme in una Stanza Live per sincronizzare la scheda in un secondo.'
      ],
      actionLabel: 'Vai ad Archivio & Backup',
      action: () => navigateTo('archivio')
    },
    {
      id: 'ts-terms',
      question: 'Non capisco una sigla o una regola di D&D (CA, CD, TS, Slot...)',
      steps: [
        'Apri il Dizionario D&D Semplice cliccando il pulsante qui sotto (lo trovi sempre anche nel menu laterale!).',
        'Puoi cercare qualsiasi parola o sigla e leggere subito cosa significa con un esempio pratico.'
      ],
      actionLabel: 'Apri Dizionario D&D',
      action: () => window.GrimorioHelp && GrimorioHelp.openGlossaryModal()
    }
  ];

  // ---------------- Checklist Primi Passi (Semplice & Funzionante) ----------------
  const CHECKLISTS = {
    master: [
      { id: 'm_demo', title: 'Carica le 4 Campagne di Prova (o crea la tua)', hint: 'Ti offre subito 15 eroi, 5 giocatori e scontri pronti per prendere confidenza.', actionLabel: 'Vai a Campagna', action: () => navigateTo('dm-campagna') },
      { id: 'm_room', title: 'Apri una Stanza Live per il tavolo', hint: 'Un clic per generare il QR Code e il codice invito da mostrare al gruppo.', actionLabel: 'Apri il Tavolo', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() },
      { id: 'm_plr', title: 'Assegna una Tessera Personale a ciascun eroe', hint: 'Così ogni giocatore vedrà automaticamente solo i propri personaggi.', actionLabel: 'Vai alla Regia', action: () => navigateTo('regia') },
      { id: 'm_combat', title: 'Prova uno scontro e la Mappa di Battaglia', hint: 'Scegli i mostri dal Bestiario, muovi le pedine e scopri la Nebbia di Guerra.', actionLabel: 'Battaglia & Mappa', action: () => navigateTo('combattimento') },
      { id: 'm_live', title: 'Prova un Sondaggio, il Mercante o il Generatore Tesori', hint: 'Strumenti interattivi per coinvolgere subito i giocatori durante la sessione.', actionLabel: 'Genera un Tesoro', action: () => window.GrimorioCompendium && GrimorioCompendium.openTreasureGeneratorModal() },
      { id: 'm_screen', title: 'Dai un\'occhiata allo Schermo del Master', hint: 'Difficoltà delle prove, coperture, condizioni e prezzi di locanda sempre a portata di mano.', actionLabel: 'Apri Schermo Master', action: () => window.GrimorioLive && GrimorioLive.openDmScreenModal() }
    ],
    player: [
      { id: 'p_code', title: 'Imposta o verifica il tuo Codice Personale', hint: 'Ti permette di vedere solo i tuoi eroi tenendo privati quelli dei compagni.', actionLabel: 'Gestisci Codice', action: () => openPlayerIdentity() },
      { id: 'p_char', title: 'Crea il tuo personaggio (o ricevilo dal Master)', hint: 'Scegli Razza e Classe: Punti Ferita, Classe Armatura e abilità si calcolano da soli!', actionLabel: 'Crea Personaggio', action: () => openCreateWizard() },
      { id: 'p_join', title: 'Unisciti al Tavolo Live del Master', hint: 'Inquadra il QR oppure incolla il codice stanza per entrare nella partita.', actionLabel: 'Entra al Tavolo', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() },
      { id: 'p_comp', title: 'Aggiungi incantesimi e oggetti dal Catalogo D&D', hint: 'Cerca per nome o livello e aggiungi tutto con un clic, senza trascrivere a mano.', actionLabel: 'Vai a Incantesimi', action: () => navigateTo('incantesimi') },
      { id: 'p_table', title: 'Esplora il Tavolo Live (Attacchi 1-clic, Segnali e Scambi)', hint: 'Usa ✋ Reazione!, ❓ Domanda, Fine Turno e Scambia oggetti con i compagni.', actionLabel: 'Vai al Tavolo Live', action: () => navigateTo('sessione') },
      { id: 'p_diary', title: 'Scrivi nel Diario e controlla le Missioni', hint: 'Le note segnate come Private restano sempre segrete sul tuo dispositivo.', actionLabel: 'Vai al Diario', action: () => navigateTo('diario') }
    ]
  };

  // ---------------- Passi Connessione Semplificati ----------------
  const FLOW_STEPS = [
    {
      num: 1,
      icon: 'podcasts',
      title: '1. Il Master apre il tavolo',
      badge: 'Master',
      summary: 'Il Master apre una stanza con un clic (dal PC tramite il programma del tavolo, oppure su Android direttamente dall\'app!).',
      details: [
        'Sullo schermo del Master compaiono subito un grande QR Code e un codice stanza facile da copiare.',
        'Basta essere collegati allo stesso Wi-Fi di casa: nessun account, nessuna registrazione, nessun abbonamento.',
        'Vuoi solo fare una prova da solo su un unico PC? Puoi scegliere "Stesso dispositivo" e aprire Master e Giocatore in due schede.'
      ]
    },
    {
      num: 2,
      icon: 'badge',
      title: '2. Il Giocatore entra in 5 secondi',
      badge: 'Giocatore',
      summary: 'Il Giocatore inserisce il proprio Codice Personale (o inquadra la Tessera del Master) e si collega alla stanza.',
      details: [
        'Nel Tavolo Live basta premere 📷 QR per inquadrare lo schermo del Master, oppure incollare il codice ricevuto su WhatsApp.',
        'Appena il Giocatore entra, riceve automaticamente in privato i propri personaggi preparati dal Master.',
        'Nessun altro giocatore può mai vedere le tue schede, il tuo diario privato o i tuoi sussurri.'
      ]
    },
    {
      num: 3,
      icon: 'swords',
      title: '3. Si gioca insieme dal vivo!',
      badge: 'Al Tavolo',
      summary: 'Turni di combattimento, Punti Ferita, Mappa di Battaglia, sondaggi, botteghe del mercante, clessidra e scambi si aggiornano all\'istante.',
      details: [
        'I segreti del Master (note, mostri invisibili, stanze coperte dalla Nebbia, Punti Ferita esatti dei nemici) restano sempre protetti.',
        'Le note private del Giocatore restano sempre private sul suo telefono o PC.',
        'Se il Wi-Fi dovesse mancare, tutto continua a funzionare anche offline con "Scambio Offline".'
      ]
    }
  ];

  // ---------------- Capitoli Manuale in Linguaggio Semplice ----------------
  const CHAPTERS = [
    {
      id: 'panoramica',
      shortTitle: '1. Come funziona',
      cat: 'primi-passi',
      role: 'all',
      icon: 'menu_book',
      title: '1. Come funziona Il Grimorio (Master e Giocatori)',
      subtitle: 'Due spazi ben separati, tutto salvato sul dispositivo e utilizzabile anche senza Internet.',
      tags: ['Semplice', 'Senza Internet'],
      blocks: [
        {
          heading: 'Uno spazio per il Master, uno per il Giocatore',
          text: 'Il Grimorio offre due app dedicate: una pensata per il Dungeon Master (per dirigere campagne, mostri, mappe e note segrete) e una pensata per il Giocatore (scheda dell\'eroe, dadi, incantesimi, zaino e diario). I dati restano ben separati, così non rischi mai di mostrare segreti per sbaglio.'
        },
        {
          heading: 'Funziona ovunque, anche senza connessione',
          text: 'Schede, dadi animati con effetti sonori, Catalogo di incantesimi e oggetti D&D 5e, Bestiario, 6 stili grafici fantasy e Dizionario D&D funzionano sempre sul tuo dispositivo, anche in cantina o in montagna senza linea.'
        }
      ],
      cta: { label: 'Apri Archivio Schede', page: 'archivio' }
    },
    {
      id: 'identita-plr',
      shortTitle: '2. Privacy & Tessere',
      cat: 'sicurezza',
      role: 'all',
      icon: 'key',
      title: '2. Codice Personale e Tessere Giocatore (Privacy al Tavolo)',
      subtitle: 'Ogni giocatore vede solo i propri personaggi; il Master gestisce tutto il gruppo.',
      tags: ['Privacy', 'Tessera QR'],
      blocks: [
        {
          heading: 'A cosa serve il Codice Personale?',
          text: 'Ogni giocatore ha un breve codice personale (ad esempio PLR-MARC). Serve esclusivamente a riconoscere quali schede sono tue: così non vedrai per sbaglio i personaggi o i segreti degli altri giocatori, mentre il Master potrà sempre vedere e aiutare tutto il party.'
        },
        {
          heading: 'La Tessera Giocatore del Master',
          text: 'Dalla Regia o dall\'Archivio, il Master può cliccare "Tessera" su un personaggio per creare un QR Code personale. Quando il giocatore lo inquadra, imposta il proprio codice ed entra subito al tavolo in un solo gesto.'
        },
        {
          heading: 'Modifiche sempre al sicuro',
          text: 'Ogni volta che cambi Punti Ferita, incantesimi o appunti, il Grimorio salva subito sul tuo dispositivo senza dover ricordare di cliccare "Salva". Le tue note private non vengono mai condivise con nessuno.'
        }
      ],
      cta: { label: getCurrentRole() === 'master' ? 'Gestisci Tessere in Regia' : 'Gestisci il mio Codice', action: () => getCurrentRole() === 'master' ? navigateTo('regia') : openPlayerIdentity() }
    },
    {
      id: 'connessione',
      shortTitle: '3. Collegarsi al Tavolo',
      cat: 'connessione',
      role: 'all',
      icon: 'wifi',
      title: '3. Collegare i Dispositivi al Tavolo (Wi-Fi e Modalità Offline)',
      subtitle: 'Come giocare tutti insieme con PC, tablet e telefoni in pochi secondi.',
      tags: ['Wi-Fi', 'QR Code', 'Offline'],
      blocks: [
        {
          heading: 'Se il Master usa un PC',
          text: 'Fai doppio clic sull\'icona di avvio del tavolo ("Avvia-Grimorio-Tavolo"): si apre subito la Regia del Master. Premi "Apri il Tavolo" e fai inquadrare il QR Code ai telefoni dei giocatori collegati allo stesso Wi-Fi.'
        },
        {
          heading: 'Se il Master usa telefono o tablet Android',
          text: 'Non serve nessun PC! Apri Grimorio Master, vai su Regia e tocca "Apri il Tavolo": il tuo telefono o tablet crea automaticamente il tavolo sul Wi-Fi locale e mostra il QR ai giocatori.'
        },
        {
          heading: 'Se giocate senza Wi-Fi (Scambio Offline)',
          text: 'Usa la sezione "Scambio Offline": puoi creare un QR Code o un breve testo da mandare su WhatsApp per inviare la scheda al Master oppure per ricevere bottino, punti esperienza e stato dello scontro.'
        }
      ],
      cta: { label: 'Apri Finestra Tavolo', action: () => window.GrimorioLive && GrimorioLive.openConnectModal() }
    },
    {
      id: 'guida-player',
      shortTitle: '4. Guida Giocatore',
      cat: 'player',
      role: 'player',
      icon: 'person',
      title: '4. Tutto per il Giocatore: Scheda, Dadi, Magia e Zaino',
      subtitle: 'Come creare il tuo eroe e usarlo con facilità durante la partita.',
      tags: ['Creazione Guidata', 'Dadi', 'Magia', 'Zaino'],
      blocks: [
        {
          heading: 'Creazione Guidata in 30 secondi',
          text: 'Premi "Nuova" nel menu laterale: scrivi il nome, scegli Razza e Classe e premi "Applica Template" o "Punteggi Consigliati". Il Grimorio calcola per te Punti Ferita, Classe Armatura, Tiri Salvezza, Slot Incantesimo e Risorse di Classe.'
        },
        {
          heading: 'Tiri di Dado, Vantaggio e Concentrazione',
          text: 'Tocca qualsiasi abilità o caratteristica per tirare 1d20 con il bonus già sommato. Fai clic destro (o usa V↑ / S↓) per Vantaggio e Svantaggio. Se subisci danni mentre sei in Concentrazione, l\'app ti apre automaticamente la finestra per il Tiro Salvezza con la Difficoltà già calcolata!'
        },
        {
          heading: 'Risorse di Classe e Riposi Automatici',
          text: 'Ira, Punti Ki, Punti Stregoneria, Imposizione delle Mani e altre capacità si spuntano con un tocco. Con "Riposo Breve" tiri i Dadi Vita e ricarichi le abilità brevi; con "Riposo Lungo" recuperi tutti i Punti Ferita, gli slot magia e tutte le risorse.'
        },
        {
          heading: 'Catalogo Incantesimi e Oggetti già pronti',
          text: 'In "Incantesimi" e "Zaino & Monete" usa "+ Dal Catalogo D&D 5e" per aggiungere magie, armi, armature e pozioni in un clic. Quando riempi la barra esperienza, premi "Avanza di Livello" per la guida passo-passo.'
        }
      ],
      cta: { label: 'Vai alla Scheda del mio Eroe', page: 'scheda' }
    },
    {
      id: 'guida-master',
      shortTitle: '5. Guida Master',
      cat: 'master',
      role: 'master',
      icon: 'castle',
      title: '5. Tutto per il Master: Campagne, Scontri, Bestiario e Note',
      subtitle: 'Gli strumenti per preparare la storia e guidare la serata senza stress.',
      tags: ['Campagne', 'Scontri', 'Bestiario', 'Segreti DM'],
      blocks: [
        {
          heading: 'Campagne e 4 Avventure di Prova già pronte',
          text: 'In "Campagna" puoi gestire più storie, segnare i riassunti delle sessioni e condividere la Bacheca delle Missioni. Se vuoi provare tutto subito, premi "Carica 4 Campagne Prova" per avere 15 eroi pronti da esplorare.'
        },
        {
          heading: 'Prepara Scontri Bilanciati e Bestiario',
          text: 'In "Prepara Scontri" scegli i mostri dal Bestiario (o creane uno veloce): l\'app ti dice subito se lo scontro è Facile, Medio, Difficile o Letale per il tuo gruppo e lo porta in Battaglia con un clic.'
        },
        {
          heading: 'Note Segrete, Schermo Master e Tesori',
          text: 'Le "Note Segrete DM" non lasciano mai il tuo dispositivo. Dalla Regia puoi aprire lo "Schermo del Master" (con tutte le tabelle rapide di D&D) e il "Generatore di Tesori" per premiare il party al volo.'
        }
      ],
      cta: { label: 'Vai a Campagna', page: 'dm-campagna' }
    },
    {
      id: 'combattimento-mappa',
      shortTitle: '6. Battaglia & Mappa',
      cat: 'combattimento',
      role: 'all',
      icon: 'swords',
      title: '6. Combattimento dal Vivo e Mappa di Battaglia',
      subtitle: 'Turni ordinati, attacchi rapidi dei mostri, porte, nebbia di guerra e pedine.',
      tags: ['Iniziativa', 'Mappa', 'Nebbia di Guerra'],
      blocks: [
        {
          heading: 'Turni Chiari e Attacchi Mostri in 1 Clic',
          text: 'Il Master può chiedere l\'Iniziativa a tutti i giocatori: appena tirano, la lista dei turni si mette in ordine da sola! Quando tocca a un mostro del Bestiario, il Master vede subito la sua scheda e può tirare attacco e danni con un clic.'
        },
        {
          heading: 'Mappa di Battaglia Facile da Usare',
          text: 'Ogni quadretto vale 1,5 metri. Il Master può scegliere uno sfondo pronto o caricare un\'immagine, piazzare muri, porte apribili/chiudibili (un clic per aprirle o chiuderle), terreno difficile, pedine di diversa taglia (Media, Grande, Enorme), aree d\'effetto e Nebbia di Guerra.'
        },
        {
          heading: 'Cosa vedono i Giocatori sulla Mappa',
          text: 'I giocatori vedono solo le aree scoperte dalla Nebbia, mai i nemici nascosti e mai i Punti Ferita esatti dei mostri (solo descrizioni come "Ferito" o "Gravemente ferito"). Possono muovere la propria pedina, misurare le distanze col Righello e segnalare un punto con il Ping.'
        }
      ],
      cta: { label: getCurrentRole() === 'master' ? 'Apri Battaglia & Mappa' : 'Apri Tavolo Live', action: () => navigateTo(getCurrentRole() === 'master' ? 'combattimento' : 'sessione') }
    },
    {
      id: 'attivita-live',
      shortTitle: '7. Strumenti Live',
      cat: 'attivita-live',
      role: 'all',
      icon: 'storefront',
      title: '7. Sondaggi, Mercante, Clessidra, Scambi e Indizi',
      subtitle: 'Strumenti interattivi per rendere ogni sessione coinvolgente e veloce.',
      tags: ['Sondaggi', 'Mercante', 'Clessidra', 'Scambi'],
      blocks: [
        {
          heading: 'Sondaggi del Gruppo e Clessidra',
          text: 'Davanti a un bivio, il Master lancia un Sondaggio e tutti votano in un tocco vedendo i risultati in diretta. Con la Clessidra può avviare un conto alla rovescia visibile su tutti gli schermi con avviso sonoro alla fine.'
        },
        {
          heading: 'Bottega del Mercante dal Vivo',
          text: 'Il Master apre un Fabbro, un Alchimista, un Emporio o una Bottega Arcana (anche con sconti o rincari). I giocatori comprano con un tocco: le monete si scalano in automatico, l\'oggetto finisce nello Zaino e il Master riceve la ricevuta.'
        },
        {
          heading: 'Premi del Master e Scambi tra Compagni',
          text: 'Il Master può inviare in diretta ✨ Ispirazione Eroica, cure, danni o condizioni a un singolo eroe. I giocatori possono invece usare "Scambia" per passarsi pozioni, oggetti o monete d\'oro in sicurezza, senza mai sbirciare la scheda altrui.'
        },
        {
          heading: 'Missioni, Fogli Illustrati e Segnali Rapidi',
          text: 'Il Master invia lettere, mappe o immagini come Fogli/Indizi e aggiorna la Bacheca Missioni. I giocatori possono alzare la mano con ✋ Reazione!, ❓ Domanda o avvisare con Fine Turno ⏭.'
        }
      ],
      cta: { label: getCurrentRole() === 'master' ? 'Apri Regia del Tavolo' : 'Apri Tavolo Live', action: () => navigateTo(getCurrentRole() === 'master' ? 'regia' : 'sessione') }
    },
    {
      id: 'temi-backup-android',
      shortTitle: '8. Stili, Stampa & Backup',
      cat: 'primi-passi',
      role: 'all',
      icon: 'palette',
      title: '8. 6 Stili Fantasy, Stampa PDF e Salvataggio Dati',
      subtitle: 'Personalizza l\'aspetto del tuo Grimorio, stampa le schede e tieni i dati al sicuro.',
      tags: ['6 Stili', 'Stampa', 'Backup'],
      blocks: [
        {
          heading: '6 Stili Grafici e Audio dei Dadi',
          text: 'Scegli l\'atmosfera che preferisci tra Medievale, Dark Fantasy, Elfico, Arcano, Nanico e Codice Miniato. Puoi attivare o silenziare i suoni dei dadi in qualsiasi momento dal menu.'
        },
        {
          heading: 'Stampa Pulita su Carta o PDF',
          text: 'Il tasto "Stampa" prepara automaticamente una scheda ordinata e leggibile nello stile che hai scelto, pronta per essere stampata su carta o salvata in PDF.'
        },
        {
          heading: 'Backup e Uso da Smartphone / Tablet',
          text: 'Tutto funziona sia da computer sia da app Android con comandi comodi per il pollice e schermo che resta acceso al tavolo. In Archivio puoi salvare o ricaricare un backup completo quando vuoi.'
        }
      ],
      cta: { label: 'Vai ad Archivio & Backup', page: 'archivio' }
    }
  ];

  // ---------------- Interactive State ----------------
  const uiState = {
    query: '',
    cat: 'all',
    roleLens: 'all', // 'all' | 'player' | 'master'
    activeScenario: null,
    activeTrouble: 'ts-wifi',
    flowStep: 1,
    labTab: 'flow', // 'flow' | 'dice' | 'glossary' | 'themes'
    glossQuery: '',
    concDmg: 22,
    calcScore: 16,
    calcLevel: 5,
    lastDiceExplain: 'Premi uno dei pulsanti qui sopra: vedrai il dado tirare e qui ti spiego subito come viene calcolato il risultato!',
    openChapters: new Set(['panoramica', 'connessione'])
  };

  let mountEl = null;

  function renderQuickStartSection(role) {
    const ordered = role === 'master'
      ? [QUICKSTART_CARDS[1], QUICKSTART_CARDS[2], QUICKSTART_CARDS[0]]
      : [QUICKSTART_CARDS[0], QUICKSTART_CARDS[2], QUICKSTART_CARDS[1]];

    return `
      <section class="stack-sm" aria-label="Inizia in 60 secondi">
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="t-label-sm c-primary">PARTENZA RAPIDA</div>
            <h2 class="t-headline-md c-surface">Inizia in 60 secondi</h2>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-guide-open-glossary="1">
            <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">menu_book</span>
            <span>Dizionario D&amp;D Semplice</span>
          </button>
        </div>
        <div class="guide-quickstart-grid">
          ${ordered.map(c => {
            const highlight = (c.role === role);
            return `
              <article class="card${highlight ? ' card-elevated guide-card-highlight' : ''} stack-sm">
                <div class="row-sm">
                  <span class="guide-chapter-icon"><span class="material-symbols-outlined icon-fill" aria-hidden="true">${esc(c.icon)}</span></span>
                  <div>
                    <div class="t-label-sm c-primary">${esc(c.badge)}</div>
                    <h3 class="t-title-lg c-surface">${esc(c.title)}</h3>
                  </div>
                </div>
                <ol class="guide-num-list">
                  ${c.steps.map(st => `<li class="t-body-sm c-surface">${esc(st)}</li>`).join('')}
                </ol>
                <div style="margin-top:auto;padding-top:4px;">
                  <button type="button" class="btn ${highlight ? 'btn-primary' : 'btn-secondary'} btn-sm btn-full" data-guide-qs="${esc(c.id)}">
                    <span>${esc(c.btnLabel)}</span>
                    <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">arrow_forward</span>
                  </button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    `;
  }

  function renderScenariosSection() {
    const selected = SCENARIOS.find(s => s.id === uiState.activeScenario) || null;
    return `
      <section class="card stack-sm" aria-label="Cosa vuoi fare adesso">
        <div>
          <div class="t-label-sm c-primary">AIUTO IMMEDIATO</div>
          <h2 class="t-title-lg c-surface">Cosa vuoi fare adesso?</h2>
          <p class="t-body-sm c-muted">Tocca la tua situazione per avere la risposta semplice in 3 righe.</p>
        </div>
        <div class="guide-scenario-grid">
          ${SCENARIOS.map(s => `
            <button type="button" class="sub-panel guide-scenario-btn${uiState.activeScenario === s.id ? ' active' : ''}" data-guide-scenario="${esc(s.id)}">
              <span class="material-symbols-outlined icon-fill c-primary" style="font-size:20px" aria-hidden="true">${esc(s.icon)}</span>
              <div class="stack-xs" style="text-align:left;min-width:0;">
                <strong class="t-body-md c-surface">${esc(s.title)}</strong>
                <span class="t-body-sm c-muted">${esc(s.short)}</span>
              </div>
            </button>
          `).join('')}
        </div>
        ${selected ? `
          <div class="sub-panel stack-sm guide-scenario-answer" role="region" aria-live="polite">
            <div class="row-between" style="gap:8px;">
              <strong class="t-title-md c-primary">${esc(selected.title)}</strong>
              <button type="button" class="icon-btn-sm" data-guide-scenario-close="1" aria-label="Chiudi risposta">
                <span class="material-symbols-outlined" style="font-size:18px" aria-hidden="true">close</span>
              </button>
            </div>
            <p class="t-body-md c-surface">${esc(selected.answer)}</p>
            <div>
              <button type="button" class="btn btn-primary btn-sm" data-guide-scenario-act="${esc(selected.id)}">
                <span>${esc(selected.actionLabel)}</span>
                <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">arrow_forward</span>
              </button>
            </div>
          </div>
        ` : ''}
      </section>
    `;
  }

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
              <div class="t-label-sm c-primary">PERCORSO GUIDATO · ${isMaster ? 'DUNGEON MASTER' : 'GIOCATORE'}</div>
              <h2 class="t-title-lg c-surface">I tuoi primi passi (${doneCount}/${items.length})</h2>
            </div>
          </div>
          <div class="row-xs">
            <span class="pill pill-sm ${pct === 100 ? 'pill-success' : 'pill-primary-soft'} t-mono-sm">${pct}%</span>
            ${doneCount > 0 ? `<button type="button" class="btn btn-secondary btn-xs" data-guide-reset-check="1">Ricomincia</button>` : ''}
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
    const glossaryItems = window.GrimorioHelp ? GrimorioHelp.filterGlossary(uiState.glossQuery, 'all').slice(0, 12) : [];

    return `
      <section class="card card-elevated stack-md" data-guide-lab>
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="t-label-sm c-primary">PALESTRA INTERATTIVA</div>
            <h2 class="t-headline-md c-surface">Prova senza paura: Tavolo, Dadi, Dizionario &amp; Stili</h2>
          </div>
          <div class="row-xs" role="tablist" aria-label="Strumenti interattivi della guida" style="flex-wrap:wrap;">
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'flow'}" class="chip-filter" data-guide-lab-tab="flow">Collegamento Tavolo</button>
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'dice'}" class="chip-filter" data-guide-lab-tab="dice">Prova i Dadi</button>
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'glossary'}" class="chip-filter" data-guide-lab-tab="glossary">Dizionario D&amp;D</button>
            <button type="button" role="tab" aria-selected="${uiState.labTab === 'themes'}" class="chip-filter" data-guide-lab-tab="themes">6 Stili &amp; Legenda</button>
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
                <span class="pill pill-sm ${online ? 'pill-success' : 'pill-neutral'} t-label-sm">${online ? `● Connesso: ${esc(sess.room)}` : '○ Non collegato'}</span>
              </div>
              <p class="t-body-md c-surface">${esc(step.summary)}</p>
              <ul class="guide-bullet-list">
                ${step.details.map(d => `<li class="t-body-sm c-muted">${esc(d)}</li>`).join('')}
              </ul>
              <div class="row-wrap" style="margin-top:4px;gap:8px;">
                <button type="button" class="btn btn-primary btn-sm" onclick="window.GrimorioLive && GrimorioLive.openConnectModal()">
                  <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">wifi</span>
                  <span>${online ? 'Gestisci Stanza Attiva' : 'Apri o Entra al Tavolo'}</span>
                </button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-nav="sync">
                  <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">qr_code_2</span>
                  <span>Usa Scambio Offline (QR)</span>
                </button>
              </div>
            </div>
          </div>
        ` : uiState.labTab === 'dice' ? `
          <div class="responsive-grid-2">
            <div class="sub-panel stack-sm">
              <div class="t-label-sm c-primary">PROVA A TIRARE I DADI</div>
              <p class="t-body-sm c-muted">Clicca un bottone per provare: non altera la tua scheda e ti mostra come funziona il tiro.</p>
              <div class="row-wrap" style="gap:6px;">
                <button type="button" class="btn btn-primary btn-sm" data-guide-roll="normal">🎲 Tiro normale (d20 +4)</button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-roll="adv">V↑ Vantaggio (2 dadi, tieni il più alto)</button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-roll="dis">S↓ Svantaggio (2 dadi, tieni il più basso)</button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-roll="sword">⚔️ Spadone (2d6+4)</button>
                <button type="button" class="btn btn-secondary btn-sm" data-guide-roll="fireball">🔥 Palla di Fuoco (8d6)</button>
              </div>
              <div class="sub-panel t-body-sm c-surface" id="guide-dice-explain" style="background:var(--color-surface-container);">${esc(uiState.lastDiceExplain)}</div>
              <div class="t-label-sm c-muted" style="margin-top:4px;">QUANTO SERVE PER MANTENERE LA CONCENTRAZIONE?</div>
              <div class="row-between" style="gap:10px;flex-wrap:wrap;">
                <label class="row-xs t-body-sm">
                  <span>Se subisci questo danno:</span>
                  <input id="guide-conc-dmg" type="number" min="1" max="500" value="${uiState.concDmg}" class="input-field t-mono-md" style="width:82px;padding:6px 8px;">
                </label>
                <span class="pill pill-warning t-mono-md" id="guide-conc-out">Difficoltà (CD) ${concDc}</span>
              </div>
            </div>

            <div class="sub-panel stack-sm">
              <div class="t-label-sm c-primary">CAPISCI I NUMERI DELLA SCHEDA</div>
              <p class="t-body-sm c-muted">Cambia Punteggio e Livello per vedere subito come il Grimorio calcola i tuoi bonus.</p>
              <div class="form-grid-2">
                <div class="stack-xs">
                  <label for="guide-calc-score" class="t-label-sm c-muted">PUNTEGGIO (es. Forza 16)</label>
                  <input id="guide-calc-score" type="number" min="1" max="30" value="${uiState.calcScore}" class="input-field t-mono-md">
                </div>
                <div class="stack-xs">
                  <label for="guide-calc-lvl" class="t-label-sm c-muted">LIVELLO EROE (1–20)</label>
                  <input id="guide-calc-lvl" type="number" min="1" max="20" value="${uiState.calcLevel}" class="input-field t-mono-md">
                </div>
              </div>
              <div class="guide-calc-strip" id="guide-calc-out">
                <div><span class="t-label-sm c-muted">BONUS TIRO</span><strong class="t-mono-lg c-primary">${fmt(abMod)}</strong></div>
                <div><span class="t-label-sm c-muted">COMPETENZA</span><strong class="t-mono-lg c-primary">+${prof}</strong></div>
                <div><span class="t-label-sm c-muted">DIFFICOLTÀ MAGIE</span><strong class="t-mono-lg c-accent">${spellDc}</strong></div>
              </div>
              <p class="t-body-sm c-muted">Esempio: se il tuo eroe ha punteggio <strong>${uiState.calcScore}</strong> e livello <strong>${uiState.calcLevel}</strong>, aggiunge <strong>${fmt(abMod)}</strong> ai tiri normali, oppure <strong>${fmt(abMod + prof)}</strong> se è competente!</p>
            </div>
          </div>
        ` : uiState.labTab === 'glossary' ? `
          <div class="stack-sm">
            <div class="row-between" style="flex-wrap:wrap;gap:8px;">
              <div class="search-wrap" style="flex:1;min-width:200px;">
                <span class="material-symbols-outlined search-icon" aria-hidden="true">search</span>
                <input id="guide-gloss-inp" type="search" value="${esc(uiState.glossQuery)}" placeholder="Cerca una parola o sigla (es. PF, CA, CD, Vantaggio, Slot, Riposo)..." class="input-field input-search">
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-guide-open-glossary="1">Vedi tutto il Dizionario (${window.GrimorioHelp ? GrimorioHelp.GLOSSARY.length : 26})</button>
            </div>
            <div class="guide-blocks-grid">
              ${window.GrimorioHelp ? GrimorioHelp.renderGlossaryCardsHtml(glossaryItems) : '<p class="t-body-sm c-muted">Dizionario disponibile.</p>'}
            </div>
          </div>
        ` : `
          <div class="stack-md">
            <div>
              <div class="t-label-sm c-primary" style="margin-bottom:8px;">CAMBIA STILE FANTASY CON UN CLIC</div>
              <div class="guide-themes-grid">
                ${themes.map(t => `
                  <button type="button" class="sub-panel guide-theme-btn${t.id === curTheme ? ' active' : ''}" data-guide-theme="${esc(t.id)}">
                    <div class="row-between">
                      <span class="row-xs">
                        <span class="material-symbols-outlined c-primary" style="font-size:18px" aria-hidden="true">${esc(t.icon)}</span>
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
                <div class="t-label-sm c-primary">LEGENDA MAPPA DI BATTAGLIA</div>
                <div class="t-body-sm c-surface">• <strong>Dimensione pedine (1×1, 2×2, 3×3):</strong> creature Medie, Grandi ed Enormi.</div>
                <div class="t-body-sm c-surface">• <strong>Porte:</strong> barra marrone/ambra = chiusa (non si passa); varco verde = aperta.</div>
                <div class="t-body-sm c-surface">• <strong>Terreno Difficile:</strong> quadretti tratteggiati (rallentano il movimento).</div>
                <div class="t-body-sm c-surface">• <strong>Righello e Ping:</strong> misura le distanze in metri e segnala un punto ai compagni.</div>
              </div>
              <div class="sub-panel stack-xs">
                <div class="t-label-sm c-primary">TASTI RAPIDI DA COMPUTER</div>
                <div class="row-between t-body-sm"><span>Tira subito 1d20</span><kbd class="kbd-key">R</kbd></div>
                <div class="row-between t-body-sm"><span>Modifica / blocca la Scheda</span><kbd class="kbd-key">E</kbd></div>
                <div class="row-between t-body-sm"><span>Cambia stile grafico</span><kbd class="kbd-key">T</kbd></div>
                <div class="row-between t-body-sm"><span>Tiro con Vantaggio o Svantaggio</span><kbd class="kbd-key">Clic Destro</kbd></div>
                <div class="row-between t-body-sm"><span>Chiudi finestre / Mostra comandi</span><kbd class="kbd-key">Esc</kbd> / <kbd class="kbd-key">?</kbd></div>
              </div>
            </div>
          </div>
        `}
      </section>
    `;
  }

  function renderTroubleshooterSection() {
    const current = TROUBLESHOOTERS.find(t => t.id === uiState.activeTrouble) || TROUBLESHOOTERS[0];
    return `
      <section class="card stack-sm" aria-label="Risoluzione problemi rapida">
        <div class="row-sm">
          <span class="material-symbols-outlined icon-fill c-warning" aria-hidden="true">help</span>
          <div>
            <div class="t-label-sm c-primary">AIUTO RAPIDO</div>
            <h2 class="t-title-lg c-surface">Hai un problema? Dimmi cosa succede</h2>
          </div>
        </div>
        <div class="row-wrap" style="gap:6px;">
          ${TROUBLESHOOTERS.map(t => `
            <button type="button" class="chip-filter" aria-pressed="${t.id === current.id}" data-guide-trouble="${esc(t.id)}">${esc(t.question)}</button>
          `).join('')}
        </div>
        <div class="sub-panel stack-sm">
          <strong class="t-title-md c-primary">${esc(current.question)}</strong>
          <ol class="guide-num-list">
            ${current.steps.map(st => `<li class="t-body-sm c-surface">${esc(st)}</li>`).join('')}
          </ol>
          <div>
            <button type="button" class="btn btn-primary btn-sm" data-guide-trouble-act="${esc(current.id)}">
              <span>${esc(current.actionLabel)}</span>
              <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        </div>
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
      { id: 'primi-passi', label: 'Come funziona' },
      { id: 'connessione', label: 'Collegarsi' },
      { id: 'sicurezza', label: 'Privacy & Tessere' },
      { id: 'player', label: 'Giocatori' },
      { id: 'master', label: 'Master' },
      { id: 'combattimento', label: 'Battaglia & Mappa' },
      { id: 'attivita-live', label: 'Strumenti Live' }
    ];

    mountEl.innerHTML = `
      <div class="stack-md">
        <!-- Header Guida Semplice -->
        <header class="card card-elevated page-header">
          <div class="header-identity" style="min-width:0;">
            <div class="header-icon-box">
              <span class="material-symbols-outlined icon-fill" aria-hidden="true">help</span>
            </div>
            <div class="header-meta" style="min-width:0;">
              <div class="header-title-row">
                <h1 class="t-headline-lg c-surface">Guida Semplice del Grimorio</h1>
                <span class="pill pill-primary-soft t-label-sm">${isMaster ? '👑 Sei in Modalità Master' : '⚔️ Sei in Modalità Giocatore'}</span>
              </div>
              <p class="t-body-md c-muted">Spiegazioni chiare senza termini difficili, Dizionario D&amp;D e strumenti per iniziare in un minuto.</p>
            </div>
          </div>
          <div class="header-actions" style="flex-shrink:0;">
            <button type="button" class="btn ${uiState.roleLens === 'all' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="all">Tutto</button>
            <button type="button" class="btn ${uiState.roleLens === 'player' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="player">⚔️ Giocatore</button>
            <button type="button" class="btn ${uiState.roleLens === 'master' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-guide-lens="master">👑 Master</button>
          </div>
        </header>

        <!-- Barra Ricerca -->
        <section class="card stack-sm" aria-label="Cerca nella guida">
          <div class="row-between" style="flex-wrap:wrap;gap:8px;">
            <div class="search-wrap" style="flex:1;min-width:220px;">
              <span class="material-symbols-outlined search-icon" aria-hidden="true">search</span>
              <input id="guide-search-input" type="search" value="${esc(uiState.query)}" placeholder="Scrivi cosa cerchi (es. mercante, dadi, mappa, backup, concentrazione, QR)..." class="input-field input-search">
            </div>
            <div class="row-xs">
              <span class="t-body-sm c-muted" id="guide-match-count">${filtered.length} / ${CHAPTERS.length} argomenti</span>
              <button type="button" class="btn btn-secondary btn-xs" data-guide-expand-all="1">Apri tutti</button>
              <button type="button" class="btn btn-secondary btn-xs" data-guide-collapse-all="1">Chiudi tutti</button>
            </div>
          </div>
          <div class="row-wrap" role="group" aria-label="Filtra argomento" style="gap:6px;">
            ${cats.map(c => `<button type="button" class="chip-filter" aria-pressed="${uiState.cat === c.id}" data-guide-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
          </div>
        </section>

        <!-- Partenza Rapida in 60 Secondi -->
        ${!uiState.query ? renderQuickStartSection(uiState.roleLens === 'all' ? role : uiState.roleLens) : ''}

        <!-- Scenari Rapidi: Cosa vuoi fare adesso? -->
        ${!uiState.query ? renderScenariosSection() : ''}

        <!-- Checklist Primi Passi -->
        ${!uiState.query ? renderChecklistSection(uiState.roleLens === 'all' ? role : uiState.roleLens) : ''}

        <!-- Palestra Interattiva -->
        ${!uiState.query ? renderInteractiveLab() : ''}

        <!-- Capitoli Approfonditi -->
        <section class="stack-sm" aria-label="Manuale completo">
          ${filtered.length > 1 ? `
            <div class="card row-wrap" style="padding:12px 14px;gap:6px;">
              <span class="t-label-sm c-muted" style="margin-right:4px;">SALTA A:</span>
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
              <p class="t-body-lg c-surface">Nessun risultato per "<strong>${esc(uiState.query)}</strong>"</p>
              <div class="row-wrap" style="gap:8px;justify-content:center;">
                <button type="button" class="btn btn-secondary btn-sm" data-guide-clear-search="1">Mostra tutta la guida</button>
                <button type="button" class="btn btn-primary btn-sm" data-guide-open-glossary="1">Cerca nel Dizionario D&amp;D</button>
              </div>
            </div>
          `}
        </section>

        <!-- Risoluzione Problemi Guidata -->
        ${!uiState.query ? renderTroubleshooterSection() : ''}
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

    mountEl.querySelectorAll('[data-guide-open-glossary]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.GrimorioHelp) GrimorioHelp.openGlossaryModal(uiState.query || uiState.glossQuery || '');
      });
    });

    mountEl.querySelectorAll('[data-guide-qs]').forEach(btn => {
      btn.addEventListener('click', () => {
        const card = QUICKSTART_CARDS.find(c => c.id === btn.dataset.guideQs);
        if (card && typeof card.action === 'function') card.action();
      });
    });

    mountEl.querySelectorAll('[data-guide-scenario]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.guideScenario;
        uiState.activeScenario = uiState.activeScenario === id ? null : id;
        render();
      });
    });

    mountEl.querySelector('[data-guide-scenario-close]')?.addEventListener('click', () => {
      uiState.activeScenario = null;
      render();
    });

    mountEl.querySelectorAll('[data-guide-scenario-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sc = SCENARIOS.find(s => s.id === btn.dataset.guideScenarioAct);
        if (sc && typeof sc.action === 'function') sc.action();
      });
    });

    mountEl.querySelectorAll('[data-guide-trouble]').forEach(btn => {
      btn.addEventListener('click', () => {
        uiState.activeTrouble = btn.dataset.guideTrouble;
        render();
      });
    });

    mountEl.querySelectorAll('[data-guide-trouble-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = TROUBLESHOOTERS.find(x => x.id === btn.dataset.guideTroubleAct);
        if (t && typeof t.action === 'function') t.action();
      });
    });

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

    mountEl.querySelectorAll('[data-guide-roll]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.guideRoll;
        let explain = '';
        if (kind === 'normal') {
          const r = Grimorio.rollD20('Prova di esempio', 4, 'normal');
          explain = `Hai tirato ${r.d20} sul dado da 20 e abbiamo sommato il bonus +4 → Totale ${r.total}!`;
        } else if (kind === 'adv') {
          const r = Grimorio.rollD20('Prova con Vantaggio', 4, 'adv');
          explain = `Con Vantaggio tiriamo 2 dadi da 20 e teniamo il più alto (${r.d20}), poi +4 → Totale ${r.total}!`;
        } else if (kind === 'dis') {
          const r = Grimorio.rollD20('Prova con Svantaggio', 4, 'dis');
          explain = `Con Svantaggio tiriamo 2 dadi da 20 e teniamo il più basso (${r.d20}), poi +4 → Totale ${r.total}!`;
        } else if (kind === 'sword') {
          const r = Grimorio.rollDiceExpression('Spadone', '2d6+4 taglienti');
          explain = `Lo Spadone tira 2 dadi da 6 facce e aggiunge +4 di Forza → ${r ? r.total : ''} danni taglienti!`;
        } else if (kind === 'fireball') {
          const r = Grimorio.rollDiceExpression('Palla di Fuoco', '8d6 fuoco');
          explain = `La Palla di Fuoco tira 8 dadi da 6 facce insieme → ${r ? r.total : ''} danni da fuoco (metà se il bersaglio supera il Tiro Salvezza)!`;
        }
        uiState.lastDiceExplain = explain;
        const box = document.getElementById('guide-dice-explain');
        if (box) box.textContent = explain;
      });
    });

    const glossInp = document.getElementById('guide-gloss-inp');
    if (glossInp) {
      glossInp.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        uiState.glossQuery = e.target.value;
        render();
        const nextInp = document.getElementById('guide-gloss-inp');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      });
    }

    mountEl.querySelectorAll('[data-guide-nav]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.guideNav));
    });

    const concInp = document.getElementById('guide-conc-dmg');
    if (concInp) {
      concInp.addEventListener('input', () => {
        uiState.concDmg = parseInt(concInp.value, 10) || 1;
        const dc = Math.max(10, Math.floor(uiState.concDmg / 2));
        const out = document.getElementById('guide-conc-out');
        if (out) out.textContent = `Difficoltà (CD) ${dc}`;
      });
    }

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
          <div><span class="t-label-sm c-muted">BONUS TIRO</span><strong class="t-mono-lg c-primary">${fmt(mod)}</strong></div>
          <div><span class="t-label-sm c-muted">COMPETENZA</span><strong class="t-mono-lg c-primary">+${prof}</strong></div>
          <div><span class="t-label-sm c-muted">DIFFICOLTÀ MAGIE</span><strong class="t-mono-lg c-accent">${dc}</strong></div>
        `;
      }
    };
    document.getElementById('guide-calc-score')?.addEventListener('input', updateCalc);
    document.getElementById('guide-calc-lvl')?.addEventListener('input', updateCalc);

    mountEl.querySelectorAll('[data-guide-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.Grimorio && typeof Grimorio.setTheme === 'function') {
          Grimorio.setTheme(btn.dataset.guideTheme);
          render();
        }
      });
    });
  }

  function mount(containerEl) {
    mountEl = containerEl;
    render();
  }

  window.GrimorioGuide = {
    CHAPTERS,
    CHECKLISTS,
    FLOW_STEPS,
    QUICKSTART_CARDS,
    SCENARIOS,
    TROUBLESHOOTERS,
    mount,
    render
  };
})();
