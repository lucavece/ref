/* ==========================================================================
   GrimorioHelp — Dizionario D&D Semplice, Aiuto Contestuale & Errori Umani
   100% offline, condiviso tra Web Master, Web Player e App Android.
   ========================================================================== */

(function () {
  'use strict';

  const EXPANDED_KEY = 'grimorio_tips_expanded_v1';

  function esc(s) {
    return (window.Grimorio && Grimorio.escapeHtml)
      ? Grimorio.escapeHtml(s)
      : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function isAndroidApp() {
    return !!(window.GrimorioApp && typeof GrimorioApp.navigate === 'function');
  }

  function openDialog(title, bodyHtml) {
    if (window.GrimorioApp && GrimorioApp.openSheet) GrimorioApp.openSheet(title, bodyHtml);
    else if (window.Grimorio && Grimorio.openUtilityModal) Grimorio.openUtilityModal(title, bodyHtml);
    if (window.GrimorioIcons && typeof GrimorioIcons.sweep === 'function') {
      setTimeout(() => GrimorioIcons.sweep(document.body), 20);
    }
  }

  function navigateToGuide() {
    if (isAndroidApp()) {
      GrimorioApp.navigate('guida');
      return;
    }
    if (window.Grimorio && typeof Grimorio.pageHref === 'function') {
      window.location.href = Grimorio.pageHref('guida');
    } else {
      window.location.href = 'guida.html';
    }
  }

  // ---------------- Dizionario D&D Semplice (26 voci chiare) ----------------
  const GLOSSARY = [
    {
      id: 'pf',
      term: 'Punti Ferita',
      short: 'PF',
      cat: 'base',
      simple: 'Indicano quanta salute e resistenza ha il tuo personaggio prima di cadere privo di sensi.',
      example: 'Se hai 24 PF e subisci 6 danni, scendi a 18 PF. A 0 PF cadi a terra e inizi i Tiri contro la Morte.'
    },
    {
      id: 'ca',
      term: 'Classe Armatura',
      short: 'CA',
      cat: 'combattimento',
      simple: 'Dice quanto è difficile colpirti in battaglia grazie ad armatura, scudo e agilità.',
      example: 'Con CA 16, un nemico deve fare almeno 16 sul tiro per colpire per infliggerti danni.'
    },
    {
      id: 'cd',
      term: 'Difficoltà',
      short: 'CD',
      cat: 'base',
      simple: 'È il numero da raggiungere o superare con il dado (d20 + bonus) per riuscire in un\'azione o resistere a un effetto.',
      example: 'Scalare un muro con CD 15 significa che d20 + Atletica deve fare 15 o più.'
    },
    {
      id: 'ts',
      term: 'Tiro Salvezza',
      short: 'TS',
      cat: 'combattimento',
      simple: 'Un tiro d\'istinto per evitare o ridurre un pericolo improvviso come veleno, trappole o incantesimi.',
      example: 'Una Palla di Fuoco richiede un Tiro Salvezza su Destrezza: se lo superi prendi solo metà danni.'
    },
    {
      id: 'vantaggio',
      term: 'Vantaggio e Svantaggio',
      short: 'V↑ / S↓',
      cat: 'base',
      simple: 'Tiri due dadi da 20: con Vantaggio tieni il numero più alto; con Svantaggio tieni il più basso.',
      example: 'Fai clic destro (o usa V↑ / S↓ nel vassoio dadi) quando una situazione ti aiuta o ti ostacola.'
    },
    {
      id: 'caratteristiche',
      term: 'Caratteristiche e Modificatore',
      short: 'FOR / DES / COS / INT / SAG / CAR',
      cat: 'base',
      simple: 'I 6 punteggi base dell\'eroe. Il Modificatore (+2, +3, -1...) è il bonus che si somma davvero ai tiri di dado.',
      example: 'Con Forza 16 hai un modificatore di +3: l\'app lo calcola e lo aggiunge automaticamente per te.'
    },
    {
      id: 'competenza',
      term: 'Bonus di Competenza e Maestria',
      short: 'Comp.',
      cat: 'base',
      simple: 'Un bonus extra (che cresce salendo di livello) aggiunto alle abilità e ai tiri in cui il tuo eroe è addestrato.',
      example: 'Un pallino pieno indica Competenza (+bonus); un doppio anello indica Maestria (il doppio del bonus!).'
    },
    {
      id: 'iniziativa',
      term: 'Iniziativa',
      short: 'Init',
      cat: 'combattimento',
      simple: 'Un tiro di Destrezza all\'inizio di ogni scontro che decide chi agisce per primo e chi dopo.',
      example: 'Quando il Master chiede l\'Iniziativa, tira subito dal pulsante: la lista dei turni si ordina da sola.'
    },
    {
      id: 'economia',
      term: 'Azione, Azione Bonus e Reazione',
      short: 'Turno',
      cat: 'combattimento',
      simple: 'Nel tuo turno puoi muoverti, fare 1 Azione principale (es. attaccare o lanciare una magia) e, se ne hai una, 1 Azione Bonus. La Reazione scatta fuori dal tuo turno.',
      example: 'Nel Tavolo Live puoi spuntare i 4 bottoni del turno per ricordare cosa hai già usato.'
    },
    {
      id: 'critico',
      term: '20 Naturale e 1 Naturale',
      short: 'Critico',
      cat: 'combattimento',
      simple: 'Se sul dado da 20 esce 20 in attacco è un Colpo Critico (tiri il doppio dei dadi di danno!). Se esce 1 l\'attacco manca sempre.',
      example: 'Il Grimorio illumina in oro ogni 20 naturale e ti avvisa subito con un suono festoso.'
    },
    {
      id: 'concentrazione',
      term: 'Concentrazione',
      short: 'Conc.',
      cat: 'magia',
      simple: 'Alcuni incantesimi potenti richiedono attenzione continua: puoi tenerne attivo solo uno alla volta. Se subisci danni, devi fare un Tiro Salvezza su Costituzione per non perderlo.',
      example: 'L\'app calcola in automatico la Difficoltà (minimo 10, oppure metà del danno subito) appena perdi PF.'
    },
    {
      id: 'slot',
      term: 'Slot Incantesimo',
      short: 'Slot',
      cat: 'magia',
      simple: 'Sono la "riserva di energia magica" della giornata. Ogni volta che lanci una magia di livello 1 o superiore spendi 1 slot di quel livello (o più alto).',
      example: 'Tocca i quadratini nella pagina Incantesimi per segnare uno slot usato: tornano pieni dopo un Riposo Lungo.'
    },
    {
      id: 'trucchetto',
      term: 'Trucchetto',
      short: 'Liv. 0',
      cat: 'magia',
      simple: 'Un piccolo incantesimo imparato a memoria che puoi lanciare quante volte vuoi senza mai consumare slot.',
      example: 'Dardo di Fuoco, Luce o Mano Magica sono trucchetti sempre gratis.'
    },
    {
      id: 'riposo',
      term: 'Riposo Breve e Riposo Lungo',
      short: 'Riposo',
      cat: 'base',
      simple: 'Il Riposo Breve (~1 ora) permette di spendere Dadi Vita per curarti e ricarica alcune abilità. Il Riposo Lungo (~8 ore) ricarica tutti i PF, gli slot magia e tutte le risorse.',
      example: 'Premi Riposo Breve o Riposo Lungo in alto sulla scheda: il Grimorio aggiorna tutto in automatico.'
    },
    {
      id: 'dadivita',
      term: 'Dadi Vita',
      short: 'DV',
      cat: 'base',
      simple: 'Dadi speciali legati alla tua classe (es. d10 per il Guerriero, d6 per il Mago) usati durante un Riposo Breve per recuperare Punti Ferita.',
      example: 'Durante un Riposo Breve puoi cliccare "Spendi 1 Dado Vita" per tirare il dado e curarti subito.'
    },
    {
      id: 'risorse',
      term: 'Risorse di Classe',
      short: 'Usi',
      cat: 'base',
      simple: 'Contatori speciali della tua classe con usi limitati tra un riposo e l\'altro, come Ira del Barbaro, Punti Ki del Monaco o Punti Stregoneria.',
      example: 'Tocca i pallini sulla scheda per segnarli come usati; al riposo giusto si ricaricano da soli.'
    },
    {
      id: 'ispirazione',
      term: 'Ispirazione Eroica',
      short: '✨',
      cat: 'base',
      simple: 'Un premio che il Master assegna per una bella giocata o un\'idea brillante: puoi spenderla per tirare un dado con Vantaggio.',
      example: 'Quando il Master te la assegna dal vivo, l\'icona si accende direttamente sulla tua scheda.'
    },
    {
      id: 'percezione-passiva',
      term: 'Percezione Passiva',
      short: 'Perc. Passiva',
      cat: 'base',
      simple: 'Indica quanto il tuo personaggio nota d\'istinto trappole o nemici nascosti senza nemmeno dover tirare un dado (10 + bonus Percezione).',
      example: 'Il Master la vede subito nella propria schermata per sapere se noti un\'imboscata.'
    },
    {
      id: 'morte',
      term: 'Tiri Salvezza contro la Morte',
      short: '0 PF',
      cat: 'combattimento',
      simple: 'Quando scendi a 0 PF tiri 1d20 ogni turno: con 10 o più fai 1 successo, sotto 10 fai 1 fallimento. Con 3 successi sei stabile; con 3 fallimenti il personaggio muore.',
      example: 'Appena i tuoi PF arrivano a 0, il Grimorio apre automaticamente il pannello apposito.'
    },
    {
      id: 'pe',
      term: 'Punti Esperienza',
      short: 'PE',
      cat: 'base',
      simple: 'Punti guadagnati superando sfide, missioni e battaglie. Quando riempi la barra, il tuo eroe può salire di livello!',
      example: 'Quando raggiungi la soglia, compare il pulsante "Avanza di Livello" con la procedura guidata.'
    },
    {
      id: 'gs',
      term: 'Grado di Sfida',
      short: 'GS',
      cat: 'combattimento',
      simple: 'Numero usato dal Master per capire quanto è pericoloso un mostro: un mostro con GS 3 è una sfida equilibrata per 4 eroi di livello 3.',
      example: 'Nel Costruttore Scontri basta scegliere i mostri e l\'app ti dice subito se la battaglia è Facile, Media, Difficile o Letale.'
    },
    {
      id: 'sintonia',
      term: 'Sintonia Magica',
      short: 'Max 3',
      cat: 'magia',
      simple: 'Alcuni oggetti magici molto potenti richiedono di legarsi al tuo personaggio per funzionare: puoi averne al massimo 3 attivi contemporaneamente.',
      example: 'Nello Zaino un contatore ti avvisa quanti oggetti in sintonia hai già attivato.'
    },
    {
      id: 'codice-personale',
      term: 'Codice Personale Giocatore',
      short: 'PLR-XXXX',
      cat: 'app',
      simple: 'È il tuo biglietto d\'ingresso personale sul Grimorio: serve a farti vedere solo i tuoi personaggi, mantenendo privati quelli degli altri giocatori.',
      example: 'Il Master può dartelo con una Tessera QR, oppure puoi crearne uno tuo in 1 clic se giochi da solo.'
    },
    {
      id: 'stanza-live',
      term: 'Stanza Live (Tavolo Condiviso)',
      short: 'GRM-XXXX',
      cat: 'app',
      simple: 'Collega il dispositivo del Master con quelli dei Giocatori in tempo reale per condividere turni, mappa, tiri di dado, sondaggi, mercante e premi.',
      example: 'Il Master clicca "Apri il Tavolo", mostra il QR e i Giocatori entrano inquadrandolo.'
    },
    {
      id: 'scambio-offline',
      term: 'Scambio Offline',
      short: 'Senza Wi-Fi',
      cat: 'app',
      simple: 'Permette di passare una scheda al Master o ricevere bottino/missioni anche senza Internet né Wi-Fi, usando un QR Code o un messaggio su WhatsApp.',
      example: 'Apri "Scambio Offline", premi "Invia scheda al Master" e mostra il QR oppure copia il testo.'
    },
    {
      id: 'nebbia',
      term: 'Nebbia di Guerra',
      short: 'Mappa',
      cat: 'app',
      simple: 'Sulla Mappa di Battaglia, il Master può coprire le stanze non ancora esplorate: i Giocatori vedranno solo ciò che il Master scopre passo dopo passo.',
      example: 'I nemici nascosti e le porte chiuse dietro la nebbia restano completamente invisibili ai giocatori.'
    }
  ];

  // ---------------- Aiuto Contestuale per Pagina ----------------
  const PAGE_TIPS = {
    scheda: {
      title: 'Come usare la Scheda del tuo Eroe',
      summary: 'Qui trovi tutto sul tuo personaggio: clicca sui numeri per tirare i dadi in automatico.',
      bullets: [
        'Tocca qualsiasi Caratteristica, Tiro Salvezza o Abilità per tirare subito 1d20 (clic destro o V↑/S↓ per Vantaggio e Svantaggio).',
        'Usa "Modifica Scheda" in alto per cambiare liberamente nome, punteggi, PF massimi e armatura: ogni modifica si salva da sola.',
        'I bottoni Riposo Breve e Riposo Lungo curano il personaggio e ricaricano automaticamente slot e risorse di classe.'
      ]
    },
    sessione: {
      title: 'Come funziona il Tavolo Live (Giocatore)',
      summary: 'La tua plancia rapida durante la partita: collegati al Master, gestisci il turno e lancia attacchi in 1 tocco.',
      bullets: [
        'Inquadra il QR del Master (o incolla il codice stanza) per vedere in tempo reale i turni, la mappa, i sondaggi e il mercante.',
        'Quando è il tuo turno appare un avviso luminoso: spunta Azione, Bonus, Reazione e Movimento, poi premi "Fine Turno".',
        'Usa i pulsanti ✋ Reazione!, ❓ Domanda e Scambia per interagire al volo con il Master e i compagni.'
      ]
    },
    incantesimi: {
      title: 'Come gestire Magia e Slot',
      summary: 'Tieni traccia dei tuoi incantesimi e dell\'energia magica senza fare conti a mano.',
      bullets: [
        'Premi "+ Dal Catalogo D&D 5e" per aggiungere subito incantesimi già compilati (livelli 0–5), senza trascrivere nulla.',
        'Tocca i quadratini degli Slot per segnarli come spesi quando lanci una magia; al Riposo Lungo si riempiono tutti.',
        'Per gli incantesimi a Concentrazione puoi attivare subito lo stato: l\'app ti ricorderà di controllare se subisci danni.'
      ]
    },
    inventario: {
      title: 'Come usare Zaino e Monete',
      summary: 'Armi, armature, pozioni, monete e peso trasportato sempre sotto controllo.',
      bullets: [
        'Premi "+ Dal Catalogo D&D 5e" per aggiungere armi, armature, pozioni e oggetti magici pronti all\'uso.',
        'Usa i bottoni + / − accanto alle monete d\'oro, d\'argento e di rame: il peso dello zaino si aggiorna da solo.',
        'Segna "Equipaggiato" per ciò che indossi e "In Sintonia" per gli oggetti magici speciali (massimo 3).'
      ]
    },
    diario: {
      title: 'Come usare Diario, Indizi e Missioni',
      summary: 'Annota la storia della campagna, rileggi i fogli del Master e tieni segreti i tuoi appunti personali.',
      bullets: [
        'Premi "Nuova Voce" per salvare riassunti delle sessioni, indizi e personaggi incontrati.',
        'Se spunti "Nota privata", quella voce resterà solo sul tuo dispositivo e non verrà mai inviata al Master.',
        'In alto trovi le Missioni condivise dal Master e i Fogli/Indizi ricevuti durante le sessioni.'
      ]
    },
    archivio: {
      title: 'I tuoi Eroi e Copie di Sicurezza',
      summary: 'Qui gestisci tutte le schede salvate su questo dispositivo e puoi esportarle o spostarle altrove.',
      bullets: [
        'Premi "Nuova Scheda" per creare un personaggio guidato in 30 secondi, oppure duplica una scheda esistente.',
        'Usa "Salva Backup" per scaricare un file di sicurezza e "Carica Backup" per importarlo su un altro PC o telefono.',
        'Le tue schede restano salvate sul dispositivo anche senza connessione a Internet.'
      ]
    },
    sync: {
      title: 'Scambio Offline (Senza Wi-Fi)',
      summary: 'Passa schede, bottini o inviti tra Master e Giocatori anche quando non c\'è rete Wi-Fi.',
      bullets: [
        'Nella scheda "Invia" scegli cosa condividere: l\'app crea un QR Code da inquadrare e un codice da inviare su WhatsApp o Telegram.',
        'Nella scheda "Ricevi" incolla il codice ricevuto, importa il file oppure inquadra il QR con la fotocamera.',
        'Nella scheda "In arrivo" vedi l\'anteprima delle modifiche e decidi tu se confermarle.'
      ]
    },
    regia: {
      title: 'Come usare la Regia del Tavolo (Master)',
      summary: 'Il tuo centro di comando durante la partita: apri la stanza, osserva il party e guida la sessione dal vivo.',
      bullets: [
        'Premi "🎲 Apri il Tavolo" per ottenere subito il QR e il codice invito da mostrare ai giocatori.',
        'Premi "Tessera" su ogni eroe per assegnarlo al suo giocatore: appena entra, riceverà automaticamente solo i propri personaggi.',
        'Usa Sondaggi, Mercante, Clessidra, Tesori e Richieste di Tiro per rendere viva ogni scena!'
      ]
    },
    'dm-regia': {
      title: 'Come usare la Regia del Tavolo (Master)',
      summary: 'Il tuo centro di comando durante la partita: apri la stanza Wi-Fi direttamente da questo dispositivo.',
      bullets: [
        'Tocca "🎲 Apri il Tavolo" per creare la stanza sul Wi-Fi locale e mostrare il QR ai giocatori (nessun PC necessario!).',
        'Assegna una "Tessera" a ciascun personaggio: ogni giocatore vedrà solo i propri eroi.',
        'Lancia Sondaggi, apri una Bottega, avvia la Clessidra o richiedi un Tiro Salvezza in 1 tocco.'
      ]
    },
    'dm-campagna': {
      title: 'Come organizzare la tua Campagna',
      summary: 'Gestisci più avventure, tieni il diario delle sessioni e condividi la bacheca delle missioni.',
      bullets: [
        'Vuoi provare subito l\'app? Premi "Carica 4 Campagne Prova" per avere subito 4 storie complete con 15 personaggi pronti!',
        'Aggiungi missioni e spunta gli obiettivi completati: premi "Invia ai Giocatori" (le tue note segrete restano sempre nascoste).',
        'Ogni campagna tiene insieme i propri eroi, scontri e appunti.'
      ]
    },
    party: {
      title: 'Panoramica del Gruppo (Party)',
      summary: 'Tieni d\'occhio Punti Ferita, Classe Armatura, Percezione Passiva e risorse di tutto il gruppo.',
      bullets: [
        'Quando i giocatori sono connessi al Tavolo Live, salute e condizioni si aggiornano qui in tempo reale.',
        'Clicca su un eroe per aprire la sua scheda completa o assegnare la sua Tessera Giocatore.',
        'Qui gestisci anche l\'ordine di marcia, i turni di guardia e il tesoro comune del party.'
      ]
    },
    combattimento: {
      title: 'Come gestire Battaglie e Mappa',
      summary: 'Ordine di iniziativa, attacchi dei mostri in 1 clic e mappa tattica condivisa con Nebbia di Guerra.',
      bullets: [
        'Aggiungi mostri dal Bestiario e importa il gruppo; poi premi "Prossimo Turno" per scorrere la battaglia.',
        'Quando tocca a un mostro del Bestiario, trovi la sua scheda pronta con i bottoni per tirare subito attacco e danni.',
        'Sulla Mappa di Battaglia puoi muovere pedine, aprire/chiudere porte, disegnare muri e scoprire la Nebbia di Guerra solo quando vuoi tu.'
      ]
    },
    'dm-incontri': {
      title: 'Come preparare uno Scontro Bilanciato',
      summary: 'Scegli i mostri e scopri subito se la sfida è adatta al livello del tuo gruppo.',
      bullets: [
        'Aggiungi i mostri dalla lista in basso (o creane uno veloce con "+ Nuovo Mostro"): la difficoltà si aggiorna in automatico.',
        'Salva gli scontri preparati prima della sessione per averli sempre pronti.',
        'Premi "Avvia in Battaglia" per caricare automaticamente eroi e mostri nel Tracker di Combattimento!'
      ]
    },
    'dm-bestiario': {
      title: 'Bestiario Mostri & Personaggi Non Giocanti',
      summary: 'Catalogo pronto di mostri D&D 5e più le schede dei tuoi PNG con segreti invisibili ai giocatori.',
      bullets: [
        'Cerca tra i mostri già pronti o aggiungi le tue creature personalizzate con attacchi e caratteristiche.',
        'Nella sezione PNG puoi segnare carattere, luogo e un campo "Segreto DM" che non viene mai condiviso.',
        'Ogni mostro del Bestiario è subito disponibile nel Costruttore Scontri e in Battaglia.'
      ]
    },
    'dm-note': {
      title: 'Note Segrete del Dungeon Master',
      summary: 'Il tuo quaderno privato: trame, colpi di scena, luoghi e tabelle casuali solo per i tuoi occhi.',
      bullets: [
        'Nulla di ciò che scrivi qui viene mai inviato ai dispositivi dei giocatori.',
        'Organizza gli appunti per categoria (Trama, Luoghi, PNG, Ganci) e cerca per parola chiave.',
        'Puoi proteggere la modalità Master con un PIN dalle impostazioni del ruolo per evitare sbirciate al tavolo.'
      ]
    }
  };

  function loadExpanded() {
    try {
      const raw = localStorage.getItem(EXPANDED_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }

  function saveExpanded(map) {
    try { localStorage.setItem(EXPANDED_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  }

  function isTipExpanded(pageId) {
    return !!loadExpanded()[pageId];
  }

  function setTipExpanded(pageId, expanded) {
    const map = loadExpanded();
    if (expanded) map[pageId] = true;
    else delete map[pageId];
    saveExpanded(map);
  }

  // ---------------- Render & Mount Contextual Page Tip Banner ----------------
  function renderPageTipBanner(pageId) {
    const tip = PAGE_TIPS[pageId];
    if (!tip) return '';
    const expanded = isTipExpanded(pageId);
    if (!expanded) {
      return `
        <div class="help-tip-collapsed" data-help-tip-wrap="${esc(pageId)}">
          <button type="button" class="help-tip-pill help-tip-pill-main" data-help-tip-toggle="${esc(pageId)}" aria-expanded="false" title="Mostra 3 consigli rapidi per questa schermata">
            <span class="material-symbols-outlined icon-fill" style="font-size:16px" aria-hidden="true">info</span>
            <span>${esc(tip.title)}</span>
            <span class="material-symbols-outlined" style="font-size:16px" aria-hidden="true">expand_more</span>
          </button>
          <div class="row-xs" style="flex-wrap:wrap;">
            <button type="button" class="help-tip-pill" data-help-open-glossary="1" title="Apri il Dizionario D&D Semplice">
              <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">menu_book</span>
              <span>Dizionario D&amp;D</span>
            </button>
            <button type="button" class="help-tip-pill" data-help-open-guide="1" title="Apri la Guida Semplice del Grimorio">
              <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">help</span>
              <span>Guida</span>
            </button>
          </div>
        </div>
      `;
    }
    return `
      <aside class="help-tip-banner" data-help-tip-wrap="${esc(pageId)}" aria-label="Suggerimenti rapidi per questa pagina">
        <div class="row-between" style="gap:8px;align-items:flex-start;">
          <div class="row-sm" style="min-width:0;align-items:flex-start;">
            <span class="help-tip-icon"><span class="material-symbols-outlined icon-fill" style="font-size:18px" aria-hidden="true">info</span></span>
            <div class="stack-xs" style="min-width:0;">
              <strong class="t-title-md c-surface">${esc(tip.title)}</strong>
              <p class="t-body-sm c-muted">${esc(tip.summary)}</p>
            </div>
          </div>
          <button type="button" class="icon-btn-sm" data-help-tip-toggle="${esc(pageId)}" aria-expanded="true" title="Chiudi suggerimento" aria-label="Chiudi suggerimento">
            <span class="material-symbols-outlined" style="font-size:18px" aria-hidden="true">close</span>
          </button>
        </div>
        <ul class="help-tip-list">
          ${tip.bullets.map(b => `<li class="t-body-sm c-surface">${esc(b)}</li>`).join('')}
        </ul>
        <div class="row-wrap" style="gap:8px;">
          <button type="button" class="btn btn-secondary btn-xs" data-help-open-glossary="1">
            <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">menu_book</span>
            <span>Dizionario D&amp;D</span>
          </button>
          <button type="button" class="btn btn-secondary btn-xs" data-help-open-guide="1">
            <span class="material-symbols-outlined" style="font-size:15px" aria-hidden="true">help</span>
            <span>Apri Guida Completa</span>
          </button>
        </div>
      </aside>
    `;
  }

  function bindTipEvents(container, pageId) {
    if (!container) return;
    container.querySelector('[data-help-tip-toggle]')?.addEventListener('click', () => {
      setTipExpanded(pageId, !isTipExpanded(pageId));
      mountPageTip(pageId);
    });
    container.querySelectorAll('[data-help-open-glossary]').forEach(btn => {
      btn.addEventListener('click', () => openGlossaryModal());
    });
    container.querySelectorAll('[data-help-open-guide]').forEach(btn => {
      btn.addEventListener('click', () => navigateToGuide());
    });
    if (window.GrimorioIcons && typeof GrimorioIcons.sweep === 'function') {
      GrimorioIcons.sweep(container);
    }
  }

  function mountPageTip(pageId) {
    const mainArea = document.querySelector('main.main-area');
    if (!mainArea) return;
    mainArea.querySelectorAll('[data-help-slot]').forEach(el => {
      if (el.dataset.helpSlot !== pageId) el.remove();
    });
    if (!pageId || pageId === 'guida' || !PAGE_TIPS[pageId]) {
      mainArea.querySelectorAll('[data-help-slot]').forEach(el => el.remove());
      return;
    }
    let slot = mainArea.querySelector(`[data-help-slot="${pageId}"]`);
    if (!slot) {
      slot = document.createElement('div');
      slot.dataset.helpSlot = pageId;
      slot.className = 'help-tip-slot';
      const firstContainer = mainArea.querySelector('.page-container');
      if (firstContainer) mainArea.insertBefore(slot, firstContainer);
      else mainArea.insertBefore(slot, mainArea.firstChild);
    }
    slot.innerHTML = renderPageTipBanner(pageId);
    bindTipEvents(slot, pageId);
  }

  function openPageHelpModal(pageId) {
    const tip = PAGE_TIPS[pageId] || PAGE_TIPS.scheda;
    openDialog(tip.title, `
      <div class="stack-md">
        <p class="t-body-md c-surface">${esc(tip.summary)}</p>
        <div class="sub-panel stack-xs">
          <ul class="help-tip-list">
            ${tip.bullets.map(b => `<li class="t-body-sm c-surface">${esc(b)}</li>`).join('')}
          </ul>
        </div>
        <div class="row-wrap" style="gap:8px;justify-content:flex-end;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="GrimorioHelp.openGlossaryModal()">Dizionario D&amp;D</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="GrimorioHelp.navigateToGuide()">Guida Completa</button>
        </div>
      </div>
    `);
  }

  // ---------------- Interactive D&D Glossary Modal ----------------
  function filterGlossary(query = '', cat = 'all') {
    const q = String(query || '').toLowerCase().trim();
    return GLOSSARY.filter(item => {
      if (cat !== 'all' && item.cat !== cat) return false;
      if (!q) return true;
      const hay = `${item.term} ${item.short} ${item.simple} ${item.example}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderGlossaryCardsHtml(items) {
    const catNames = { base: 'Basi D&D', combattimento: 'Battaglia', magia: 'Magia', app: 'App Grimorio' };
    if (!items.length) {
      return '<div class="sub-panel t-body-sm c-muted" style="text-align:center;">Nessun termine trovato. Prova con un\'altra parola (es. PF, CA, d20, slot, riposo).</div>';
    }
    return items.map(it => `
      <div class="sub-panel stack-xs glossary-card">
        <div class="row-between" style="gap:6px;flex-wrap:wrap;">
          <div class="row-xs" style="flex-wrap:wrap;">
            <strong class="t-title-md c-primary">${esc(it.term)}</strong>
            ${it.short ? `<span class="tag tag-primary-soft t-mono-sm">${esc(it.short)}</span>` : ''}
          </div>
          <span class="tag t-label-sm">${esc(catNames[it.cat] || it.cat)}</span>
        </div>
        <p class="t-body-md c-surface">${esc(it.simple)}</p>
        <div class="t-body-sm c-muted"><strong>Esempio:</strong> ${esc(it.example)}</div>
      </div>
    `).join('');
  }

  function openGlossaryModal(initialQuery = '') {
    let q = String(initialQuery || '');
    let cat = 'all';

    const html = `
      <div class="stack-md">
        <p class="t-body-sm c-muted">Tutte le parole e le sigle di Dungeons &amp; Dragons e del Grimorio spiegate in modo semplice, con esempi pratici.</p>
        <div class="search-wrap">
          <span class="material-symbols-outlined search-icon" aria-hidden="true">search</span>
          <input id="ghelp-gloss-q" type="search" value="${esc(q)}" placeholder="Cerca una parola o sigla (es. CA, PF, CD, Vantaggio, Slot, QR)..." class="input-field input-search">
        </div>
        <div class="row-wrap" style="gap:6px;" id="ghelp-gloss-cats">
          <button type="button" class="chip-filter" aria-pressed="true" data-gcat="all">Tutti (${GLOSSARY.length})</button>
          <button type="button" class="chip-filter" aria-pressed="false" data-gcat="base">Basi D&amp;D</button>
          <button type="button" class="chip-filter" aria-pressed="false" data-gcat="combattimento">Battaglia</button>
          <button type="button" class="chip-filter" aria-pressed="false" data-gcat="magia">Magia</button>
          <button type="button" class="chip-filter" aria-pressed="false" data-gcat="app">App Grimorio</button>
        </div>
        <div id="ghelp-gloss-list" class="stack-xs" style="max-height:52vh;overflow-y:auto;padding-right:4px;"></div>
      </div>
    `;

    openDialog('Dizionario D&D Semplice', html);

    const refresh = () => {
      const listEl = document.getElementById('ghelp-gloss-list');
      if (!listEl) return;
      listEl.innerHTML = renderGlossaryCardsHtml(filterGlossary(q, cat));
      document.querySelectorAll('#ghelp-gloss-cats [data-gcat]').forEach(b => {
        b.setAttribute('aria-pressed', String(b.dataset.gcat === cat));
      });
    };

    document.getElementById('ghelp-gloss-q')?.addEventListener('input', (e) => {
      q = e.target.value;
      refresh();
    });
    document.querySelectorAll('#ghelp-gloss-cats [data-gcat]').forEach(b => {
      b.addEventListener('click', () => {
        cat = b.dataset.gcat;
        refresh();
      });
    });

    refresh();
  }

  // ---------------- Human-Friendly Error Translator ----------------
  function humanizeError(raw) {
    const msg = String(raw || '').trim();
    if (!msg) return 'Qualcosa non ha funzionato. Riprova tra un momento.';
    if (/file:\/\/|server.*non.*raggiungibil|connessione.*rifiutat|ECONNREFUSED|websocket|ws:\/\//i.test(msg)) {
      return 'Non riesco a raggiungere il tavolo del Master. Controlla che il programma del tavolo sia avviato e che tutti i dispositivi siano sullo stesso Wi-Fi.';
    }
    if (/JSON|Unexpected token|Sintassi/i.test(msg)) {
      return 'Il file scelto non sembra un backup valido del Grimorio. Prova a esportare di nuovo il file dall\'Archivio.';
    }
    if (/QuotaExceeded/i.test(msg)) {
      return 'Lo spazio di archiviazione del browser è pieno. Prova a rimuovere ritratti molto pesanti o vecchie schede non usate.';
    }
    return msg;
  }

  window.GrimorioHelp = {
    GLOSSARY,
    PAGE_TIPS,
    filterGlossary,
    renderGlossaryCardsHtml,
    openGlossaryModal,
    renderPageTipBanner,
    mountPageTip,
    openPageHelpModal,
    navigateToGuide,
    humanizeError,
    isTipExpanded,
    setTipExpanded
  };
})();
