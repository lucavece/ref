/* ==========================================================================
   GrimorioCompendium — Compendio SRD 5e Offline (IT), Classi, Botteghe & Tesori
   100% offline, zero dipendenze esterne.
   ========================================================================== */

(function () {
  const esc = (s) => (window.Grimorio && Grimorio.escapeHtml)
    ? Grimorio.escapeHtml(s)
    : String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function openCompDialog(title, bodyHtml) {
    if (window.GrimorioApp && typeof GrimorioApp.openSheet === 'function') {
      GrimorioApp.openSheet(title, bodyHtml);
    } else if (window.Grimorio && typeof Grimorio.openUtilityModal === 'function') {
      Grimorio.openUtilityModal(title, bodyHtml);
    }
  }

  function closeCompDialog() {
    if (window.GrimorioApp && typeof GrimorioApp.closeSheet === 'function') GrimorioApp.closeSheet();
    else if (window.Grimorio && typeof Grimorio.closeUtilityModal === 'function') Grimorio.closeUtilityModal();
  }

  // ---------------- 55 Incantesimi SRD 5e (Livelli 0-5) ----------------
  const SPELLS_SRD = [
    // Trucchetti (0°)
    { id: 'sp_dardo_fuoco', name: 'Dardo di Fuoco', level: 0, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: 'Istantanea', formula: '1d10 fuoco', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Lanci una scheggia di fuoco verso una creatura o un oggetto a gittata. Effettua un attacco magico a distanza: se colpisci infligge 1d10 danni da fuoco. Gli oggetti infiammabili non indossati prendono fuoco.', higherLevels: 'I danni aumentano di 1d10 ai livelli 5 (2d10), 11 (3d10) e 17 (4d10).' },
    { id: 'sp_luce', name: 'Luce', level: 0, school: 'Invocazione', castTime: '1 Azione', range: 'Contatto', components: 'V, M (lucciola o muschio fosforescente)', duration: '1 ora', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Mago', 'Stregone'], description: 'Tocchi un oggetto di dimensioni massime 3 metri: emette luce intensa in un raggio di 6 metri e luce fioca per altri 6 metri.' },
    { id: 'sp_mano_magica', name: 'Mano Magica', level: 0, school: 'Evocazione', castTime: '1 Azione', range: '9 m', components: 'V, S', duration: '1 minuto', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Una mano spettrale fluttuante manipola oggetti, apre porte non chiuse a chiave o trasporta fino a 4,5 kg. Non può attaccare né attivare oggetti magici.' },
    { id: 'sp_guida', name: 'Guida', level: 0, school: 'Divinazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S', duration: 'Concentrazione, fino a 1 minuto', formula: '1d4 bonus', concentration: true, ritual: false, classes: ['Chierico', 'Druido'], description: 'Tocchi una creatura consenziente. Una volta prima che l\'incantesimo termini, il bersaglio può tirare 1d4 e aggiungerlo a una prova di caratteristica a scelta.' },
    { id: 'sp_beffa_crudele', name: 'Beffa Crudele', level: 0, school: 'Ammaliamento', castTime: '1 Azione', range: '18 m', components: 'V', duration: 'Istantanea', formula: '1d4 psichici', concentration: false, ritual: false, classes: ['Bardo'], description: 'Scagli una raffica di insulti intrisi di magia. Il bersaglio deve superare un TS su Saggezza o subisce 1d4 danni psichici e ha svantaggio al prossimo tiro per colpire prima della fine del suo turno successivo.', higherLevels: 'I danni aumentano di 1d4 ai livelli 5, 11 e 17.' },
    { id: 'sp_deflagrazione_occulta', name: 'Deflagrazione Occulta', level: 0, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: 'Istantanea', formula: '1d10 forza', concentration: false, ritual: false, classes: ['Warlock'], description: 'Un raggio di energia crepitante saetta verso una creatura a gittata. Effettua un attacco magico a distanza: se colpisci infligge 1d10 danni da forza.', higherLevels: 'Crea raggi aggiuntivi: 2 al 5° livello, 3 all\'11°, 4 al 17°.' },
    { id: 'sp_fiamma_sacra', name: 'Fiamma Sacra', level: 0, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V, S', duration: 'Istantanea', formula: '1d8 radiosi', concentration: false, ritual: false, classes: ['Chierico'], description: 'Una radianza simile a fiamma discende su una creatura visibile. TS su Destrezza (senza beneficio di copertura) o subisce 1d8 danni radiosi.', higherLevels: 'I danni aumentano di 1d8 ai livelli 5, 11 e 17.' },
    { id: 'sp_raggio_gelo', name: 'Raggio di Gelo', level: 0, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V, S', duration: 'Istantanea', formula: '1d8 freddo', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Un fascio bianco-azzurro colpisce una creatura con attacco magico a distanza: 1d8 danni da freddo e velocità ridotta di 3 metri fino all\'inizio del tuo turno successivo.', higherLevels: 'I danni aumentano di 1d8 ai livelli 5, 11 e 17.' },
    { id: 'sp_prestidigitazione', name: 'Prestidigitazione', level: 0, school: 'Trasmutazione', castTime: '1 Azione', range: '3 m', components: 'V, S', duration: 'Fino a 1 ora', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Esegui piccoli trucchi magici: scintille, accendere/spegnere candele, pulire o sporcare un oggetto, scaldare o insaporire cibo, evocare un piccolo gingillo per 1 turno.' },
    { id: 'sp_taumaturgia', name: 'Taumaturgia', level: 0, school: 'Trasmutazione', castTime: '1 Azione', range: '9 m', components: 'V', duration: 'Fino a 1 minuto', formula: '', concentration: false, ritual: false, classes: ['Chierico'], description: 'Manifesti un piccolo prodigio: voce triplicata, fiamme tremolanti, tremore innocuo nel terreno, porte spalancate o occhi che cambiano aspetto.' },
    { id: 'sp_randello_incantato', name: 'Randello Incantato', level: 0, school: 'Trasmutazione', castTime: '1 Azione Bonus', range: 'Contatto', components: 'V, S, M (vischio, quadrifoglio e bastone)', duration: '1 minuto', formula: '1d8 contundenti', concentration: false, ritual: false, classes: ['Druido'], description: 'Infondi potere naturale nel tuo bastone o randello: puoi usare Saggezza per attacco e danni e il dado di danno dell\'arma diventa 1d8 (arma magica).' },
    { id: 'sp_tocco_gelido', name: 'Tocco Gelido', level: 0, school: 'Necromanzia', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: '1 round', formula: '1d8 necrotici', concentration: false, ritual: false, classes: ['Mago', 'Stregone', 'Warlock'], description: 'Una mano spettrale artiglia il bersaglio (attacco magico a distanza): 1d8 danni necrotici e il bersaglio non può recuperare PF fino all\'inizio del tuo prossimo turno.', higherLevels: 'I danni aumentano di 1d8 ai livelli 5, 11 e 17.' },

    // 1° Livello
    { id: 'sp_scudo', name: 'Scudo', level: 1, school: 'Abiurazione', castTime: '1 Reazione', range: 'Incantatore', components: 'V, S', duration: '1 round', formula: '+5 CA', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Reazione quando vieni colpito da un attacco o bersagliato da Dardo Incantato: ottieni +5 alla CA fino all\'inizio del tuo turno successivo e non subisci danni da Dardo Incantato.' },
    { id: 'sp_dardo_incantato', name: 'Dardo Incantato', level: 1, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: 'Istantanea', formula: '3d4+3 forza', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Crei tre dardi luminosi di forza magica. Ogni dardo colpisce automaticamente una creatura visibile a scelta infliggendo 1d4 + 1 danni da forza.', higherLevels: 'Crei un dardo aggiuntivo per ogni livello di slot oltre il 1°.' },
    { id: 'sp_cura_ferite', name: 'Cura Ferite', level: 1, school: 'Invocazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S', duration: 'Istantanea', formula: '1d8+3 PF', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido', 'Paladino', 'Ranger'], description: 'Una creatura che tocchi recupera PF pari a 1d8 + il tuo modificatore di caratteristica da incantatore. Nessun effetto su non morti o costrutti.', higherLevels: 'Cura 1d8 aggiuntivo per ogni livello di slot oltre il 1°.' },
    { id: 'sp_parola_guaritrice', name: 'Parola Guaritrice', level: 1, school: 'Invocazione', castTime: '1 Azione Bonus', range: '18 m', components: 'V', duration: 'Istantanea', formula: '1d4+3 PF', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido'], description: 'Una creatura visibile a scelta a gittata recupera PF pari a 1d4 + il tuo modificatore da incantatore.', higherLevels: 'Cura 1d4 aggiuntivo per ogni livello di slot oltre il 1°.' },
    { id: 'sp_benedizione', name: 'Benedizione', level: 1, school: 'Ammaliamento', castTime: '1 Azione', range: '9 m', components: 'V, S, M (spruzzo di acqua santa)', duration: 'Concentrazione, fino a 1 minuto', formula: '1d4 bonus', concentration: true, ritual: false, classes: ['Chierico', 'Paladino'], description: 'Benedici fino a tre creature a gittata: ogni volta che effettuano un tiro per colpire o un tiro salvezza, aggiungono 1d4 al risultato.', higherLevels: 'Puoi bersagliare una creatura aggiuntiva per ogni livello oltre il 1°.' },
    { id: 'sp_dardo_tracciante', name: 'Dardo Tracciante', level: 1, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: '1 round', formula: '4d6 radiosi', concentration: false, ritual: false, classes: ['Chierico'], description: 'Un lampo di luce colpisce con attacco magico a distanza infliggendo 4d6 danni radiosi. Il prossimo tiro per colpire contro il bersaglio prima della fine del tuo turno successivo ha vantaggio.', higherLevels: '+1d6 radiosi per ogni livello di slot oltre il 1°.' },
    { id: 'sp_marchio_cacciatore', name: 'Marchio del Cacciatore', level: 1, school: 'Divinazione', castTime: '1 Azione Bonus', range: '27 m', components: 'V', duration: 'Concentrazione, fino a 1 ora', formula: '1d6 extra', concentration: true, ritual: false, classes: ['Ranger'], description: 'Marchi una creatura come tua preda: infliggi 1d6 danni extra ogni volta che la colpisci con un attacco con arma e hai vantaggio alle prove di Saggezza (Percezione/Sopravvivenza) per trovarla.' },
    { id: 'sp_sortilegio', name: 'Sortilegio', level: 1, school: 'Ammaliamento', castTime: '1 Azione Bonus', range: '27 m', components: 'V, S, M (occhio pietrificato di tritone)', duration: 'Concentrazione, fino a 1 ora', formula: '1d6 necrotici', concentration: true, ritual: false, classes: ['Warlock'], description: 'Maledici una creatura: infliggi 1d6 danni necrotici extra quando la colpisci con un attacco e il bersaglio ha svantaggio alle prove di una caratteristica scelta.' },
    { id: 'sp_mani_brucianti', name: 'Mani Brucianti', level: 1, school: 'Invocazione', castTime: '1 Azione', range: 'Incantatore (cono 4,5 m)', components: 'V, S', duration: 'Istantanea', formula: '3d6 fuoco', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Una lamina di fiamme scaturisce dalle tue dita in un cono di 4,5 metri. Ogni creatura nell\'area effettua un TS su Destrezza: 3d6 danni da fuoco se fallisce, metà se riesce.', higherLevels: '+1d6 danni da fuoco per ogni livello di slot oltre il 1°.' },
    { id: 'sp_onda_tonante', name: 'Onda Tonante', level: 1, school: 'Invocazione', castTime: '1 Azione', range: 'Incantatore (cubo 4,5 m)', components: 'V, S', duration: 'Istantanea', formula: '2d8 tuono', concentration: false, ritual: false, classes: ['Bardo', 'Druido', 'Mago', 'Stregone'], description: 'Un\'onda di forza tonante esplode in un cubo di 4,5 m. TS su Costituzione o subisce 2d8 danni da tuono ed è respinto di 3 metri (metà danni e nessuna spinta se riesce).', higherLevels: '+1d8 danni da tuono per ogni livello oltre il 1°.' },
    { id: 'sp_armatura_magica', name: 'Armatura Magica', level: 1, school: 'Abiurazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S, M (pezzo di cuoio conciato)', duration: '8 ore', formula: 'CA 13+DES', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Tocchi una creatura consenziente che non indossa armatura: la sua CA base diventa 13 + modificatore di Destrezza.' },
    { id: 'sp_individuazione_magico', name: 'Individuazione del Magico', level: 1, school: 'Divinazione', castTime: '1 Azione', range: 'Incantatore (9 m)', components: 'V, S', duration: 'Concentrazione, fino a 10 minuti', formula: '', concentration: true, ritual: true, specialTag: 'Rituale', classes: ['Bardo', 'Chierico', 'Druido', 'Mago', 'Paladino', 'Ranger', 'Stregone'], description: 'Percepisci la presenza di magia entro 9 metri e puoi usare un\'azione per vedere l\'aura e la scuola di magia di oggetti o creature visibili.' },
    { id: 'sp_sonno', name: 'Sonno', level: 1, school: 'Ammaliamento', castTime: '1 Azione', range: '27 m', components: 'V, S, M (pizzico di sabbia o petali)', duration: '1 minuto', formula: '5d8 PF', concentration: false, ritual: false, classes: ['Bardo', 'Mago', 'Stregone'], description: 'Tiri 5d8: il totale indica quanti PF di creature entro 6 metri da un punto cadono addormentate in ordine crescente di PF attuali.', higherLevels: '+2d8 PF per ogni livello di slot oltre il 1°.' },
    { id: 'sp_scudo_fede', name: 'Scudo della Fede', level: 1, school: 'Abiurazione', castTime: '1 Azione Bonus', range: '18 m', components: 'V, S, M (pergamena con testo sacro)', duration: 'Concentrazione, fino a 10 minuti', formula: '+2 CA', concentration: true, ritual: false, classes: ['Chierico', 'Paladino'], description: 'Un campo scintillante circonda una creatura a scelta, conferendole un bonus di +2 alla CA per la durata.' },
    { id: 'sp_intralciare', name: 'Intralciare', level: 1, school: 'Evocazione', castTime: '1 Azione', range: '27 m', components: 'V, S', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Druido'], description: 'Erbacce e rampicanti trasformano un quadrato di 6 metri in terreno difficile. Le creature nell\'area devono superare un TS su Forza o diventano Trattenute.' },
    { id: 'sp_luminescenza', name: 'Luminescenza', level: 1, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Druido'], description: 'Oggetti e creature in un cubo di 6 m (TS su Destrezza) brillano di luce colorata: gli attacchi contro di essi hanno vantaggio e non possono beneficiare dell\'invisibilità.' },
    { id: 'sp_identificare', name: 'Identificare', level: 1, school: 'Divinazione', castTime: '1 minuto', range: 'Contatto', components: 'V, S, M (perla da 100 MO e piuma di gufo)', duration: 'Istantanea', formula: '', concentration: false, ritual: true, specialTag: 'Rituale', classes: ['Bardo', 'Mago'], description: 'Toccando un oggetto per tutto il tempo di lancio apprendi le sue proprietà magiche, come si usa, se richiede sintonia e quante cariche possiede.' },

    // 2° Livello
    { id: 'sp_passo_velato', name: 'Passo Velato', level: 2, school: 'Evocazione', castTime: '1 Azione Bonus', range: 'Incantatore', components: 'V', duration: 'Istantanea', formula: '9 m teletrasporto', concentration: false, ritual: false, classes: ['Mago', 'Stregone', 'Warlock'], description: 'Avvolto brevemente da nebbia argentea, ti teletrasporti fino a 9 metri in uno spazio libero che puoi vedere.' },
    { id: 'sp_invisibilita', name: 'Invisibilità', level: 2, school: 'Illusione', castTime: '1 Azione', range: 'Contatto', components: 'V, S, M (ciglio in gomma arabica)', duration: 'Concentrazione, fino a 1 ora', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Una creatura che tocchi diventa invisibile finché non attacca o lancia un incantesimo.', higherLevels: 'Puoi rendere invisibile 1 creatura aggiuntiva per livello oltre il 2°.' },
    { id: 'sp_arma_spirituale', name: 'Arma Spirituale', level: 2, school: 'Invocazione', castTime: '1 Azione Bonus', range: '18 m', components: 'V, S', duration: '1 minuto', formula: '1d8+3 forza', concentration: false, ritual: false, classes: ['Chierico'], description: 'Crei un\'arma spettrale fluttuante che colpisce con attacco magico in mischia infliggendo 1d8 + mod incantatore danni da forza. Con Azione Bonus puoi muoverla di 6 m e ripetere l\'attacco.', higherLevels: '+1d8 ogni due livelli di slot oltre il 2°.' },
    { id: 'sp_blocca_persone', name: 'Blocca Persone', level: 2, school: 'Ammaliamento', castTime: '1 Azione', range: '18 m', components: 'V, S, M (piccolo pezzo di ferro)', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Chierico', 'Druido', 'Mago', 'Stregone', 'Warlock'], description: 'Scegli un umanoide visibile: deve superare un TS su Saggezza o è Paralizzato. Può ripetere il TS alla fine di ogni suo turno.', higherLevels: '+1 bersaglio umanoide per ogni livello di slot oltre il 2°.' },
    { id: 'sp_raggio_rovente', name: 'Raggio Rovente', level: 2, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: 'Istantanea', formula: '2d6 fuoco', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Crei tre raggi di fuoco da scagliare contro uno o più bersagli (attacco magico separato per raggio). Ogni raggio infligge 2d6 danni da fuoco.', higherLevels: '+1 raggio per ogni livello di slot oltre il 2°.' },
    { id: 'sp_raggio_lunare', name: 'Raggio Lunare', level: 2, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S, M (semi e pezzo di feldspato)', duration: 'Concentrazione, fino a 1 minuto', formula: '2d10 radiosi', concentration: true, ritual: false, classes: ['Druido'], description: 'Un cilindro di luce argentea (raggio 1,5 m, altezza 12 m) brucia chi entra o inizia il turno dentro: TS su Costituzione, 2d10 danni radiosi (metà se riuscito). I mutaforma hanno svantaggio.', higherLevels: '+1d10 per ogni livello oltre il 2°.' },
    { id: 'sp_frantumare', name: 'Frantumare', level: 2, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V, S, M (scheggia di mica)', duration: 'Istantanea', formula: '3d8 tuono', concentration: false, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Un rumore assordante erompe in una sfera di 3 m di raggio. TS su Costituzione: 3d8 danni da tuono (metà se riuscito). Creature di pietra o metallo hanno svantaggio.', higherLevels: '+1d8 danni da tuono per ogni livello oltre il 2°.' },
    { id: 'sp_passare_senza_tracce', name: 'Passare Senza Tracce', level: 2, school: 'Abiurazione', castTime: '1 Azione', range: 'Incantatore (9 m)', components: 'V, S, M (cenere di vischio e ramoscello)', duration: 'Concentrazione, fino a 1 ora', formula: '+10 Furtività', concentration: true, ritual: false, classes: ['Druido', 'Ranger'], description: 'Un velo di ombre e silenzio avvolge te e i compagni entro 9 m: +10 alle prove di Destrezza (Furtività) e nessuna traccia lasciata.' },
    { id: 'sp_ragnatela', name: 'Ragnatela', level: 2, school: 'Evocazione', castTime: '1 Azione', range: '18 m', components: 'V, S, M (un po\' di ragnatela)', duration: 'Concentrazione, fino a 1 ora', formula: '2d4 fuoco se bruciata', concentration: true, ritual: false, classes: ['Mago', 'Stregone'], description: 'Riempie un cubo di 6 m di ragnatele appiccicose (terreno difficile). Chi inizia il turno o entra nell\'area effettua un TS su Destrezza o è Trattenuto.' },
    { id: 'sp_ristorare_inferiore', name: 'Ristorare Inferiore', level: 2, school: 'Abiurazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S', duration: 'Istantanea', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido', 'Paladino', 'Ranger'], description: 'Tocchi una creatura e poni fine a una malattia o a una condizione tra: Accecato, Assordato, Paralizzato o Avvelenato.' },
    { id: 'sp_suggestione', name: 'Suggestione', level: 2, school: 'Ammaliamento', castTime: '1 Azione', range: '9 m', components: 'V, M (lingua di serpente e favo)', duration: 'Concentrazione, fino a 8 ore', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Influenzi una creatura che può sentirti e capirti proponendo un corso d\'azione ragionevole (TS su Saggezza).' },
    { id: 'sp_immagine_speculare', name: 'Immagine Speculare', level: 2, school: 'Illusione', castTime: '1 Azione', range: 'Incantatore', components: 'V, S', duration: '1 minuto', formula: '3 duplicati', concentration: false, ritual: false, classes: ['Mago', 'Stregone', 'Warlock'], description: 'Tre duplicati illusori appaiono nel tuo spazio. Ogni volta che una creatura ti attacca, tiri 1d20 per vedere se colpisce invece un duplicato (CA 10 + mod DES).' },

    // 3° Livello
    { id: 'sp_palla_di_fuoco', name: 'Palla di Fuoco', level: 3, school: 'Invocazione', castTime: '1 Azione', range: '45 m', components: 'V, S, M (guano di pipistrello e zolfo)', duration: 'Istantanea', formula: '8d6 fuoco', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Una sfera infuocata esplode in un raggio di 6 metri. Ogni creatura nell\'area effettua un TS su Destrezza: subisce 8d6 danni da fuoco se fallisce, o la metà se riesce.', higherLevels: '+1d6 danni da fuoco per ogni livello di slot oltre il 3°.' },
    { id: 'sp_fulmine', name: 'Fulmine', level: 3, school: 'Invocazione', castTime: '1 Azione', range: 'Incantatore (linea 30 m)', components: 'V, S, M (pelliccia e bacchetta d\'ambra)', duration: 'Istantanea', formula: '8d6 fulmine', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Un fulmine largo 1,5 m e lungo 30 m squarcia il campo di battaglia. TS su Destrezza: 8d6 danni da fulmine (metà se riuscito).', higherLevels: '+1d6 danni da fulmine per ogni livello oltre il 3°.' },
    { id: 'sp_controincantesimo', name: 'Controincantesimo', level: 3, school: 'Abiurazione', castTime: '1 Reazione', range: '18 m', components: 'S', duration: 'Istantanea', formula: '', concentration: false, ritual: false, classes: ['Mago', 'Stregone', 'Warlock'], description: 'Reazione quando vedi una creatura entro 18 m lanciare un incantesimo: se è di 3° livello o inferiore fallisce automaticamente; altrimenti prova di caratteristica da incantatore con CD 10 + livello incantesimo.' },
    { id: 'sp_dissolvi_magie', name: 'Dissolvi Magie', level: 3, school: 'Abiurazione', castTime: '1 Azione', range: '36 m', components: 'V, S', duration: 'Istantanea', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido', 'Mago', 'Paladino', 'Stregone', 'Warlock'], description: 'Poni fine a qualsiasi incantesimo di 3° livello o inferiore su una creatura, oggetto o effetto magico. Per incantesimi superiori, prova di caratteristica CD 10 + livello.' },
    { id: 'sp_guardiani_spirituali', name: 'Guardiani Spirituali', level: 3, school: 'Evocazione', castTime: '1 Azione', range: 'Incantatore (raggio 4,5 m)', components: 'V, S, M (simbolo sacro)', duration: 'Concentrazione, fino a 10 minuti', formula: '3d8 radiosi', concentration: true, ritual: false, classes: ['Chierico'], description: 'Spiriti proteggono un raggio di 4,5 m intorno a te dimezzando la velocità dei nemici. Chi entra o inizia il turno nell\'area effettua un TS su Saggezza: 3d8 danni radiosi (o necrotici), metà se riesce.', higherLevels: '+1d8 per ogni livello di slot oltre il 3°.' },
    { id: 'sp_velocita', name: 'Velocità', level: 3, school: 'Trasmutazione', castTime: '1 Azione', range: '9 m', components: 'V, S, M (radice di liquirizia)', duration: 'Concentrazione, fino a 1 minuto', formula: '+2 CA, Velocità ×2', concentration: true, ritual: false, classes: ['Mago', 'Stregone'], description: 'Una creatura consenziente raddoppia velocità, ottiene +2 CA, vantaggio ai TS su Destrezza e un\'azione extra per turno (1 attacco, Scatto, Disimpegno, Nascondersi o Usare un Oggetto). Al termine è letargica per 1 turno.' },
    { id: 'sp_rinascita', name: 'Rinascita', level: 3, school: 'Necromanzia', castTime: '1 Azione', range: 'Contatto', components: 'V, S, M (diamanti da 300 MO, consumati)', duration: 'Istantanea', formula: '1 PF', concentration: false, ritual: false, classes: ['Chierico', 'Paladino'], description: 'Tocchi una creatura morta entro l\'ultimo minuto: torna in vita con 1 PF (non rigenera arti mancanti né cura la morte di vecchiaia).' },
    { id: 'sp_volare', name: 'Volare', level: 3, school: 'Trasmutazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S, M (piuma d\'ala)', duration: 'Concentrazione, fino a 10 minuti', formula: 'Volo 18 m', concentration: true, ritual: false, classes: ['Mago', 'Stregone', 'Warlock'], description: 'Tocchi una creatura consenziente che ottiene velocità di volare di 18 metri per la durata.', higherLevels: '+1 creatura bersaglio per ogni livello di slot oltre il 3°.' },
    { id: 'sp_trama_ipnotica', name: 'Trama Ipnotica', level: 3, school: 'Illusione', castTime: '1 Azione', range: '36 m', components: 'S, M (bastoncino d\'incenso o fiala)', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Un motivo cangiante riempie un cubo di 9 m: ogni creatura che lo vede effettua un TS su Saggezza o è Affascinata, Incapacitata e con velocità 0 finché non subisce danni o viene scossa.' },

    // 4° Livello
    { id: 'sp_esilio', name: 'Esilio', level: 4, school: 'Abiurazione', castTime: '1 Azione', range: '18 m', components: 'V, S, M (oggetto sgradevole al bersaglio)', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Chierico', 'Mago', 'Paladino', 'Stregone', 'Warlock'], description: 'Tenti di bandire una creatura su un altro piano (TS su Carisma). Se resta bandita per l\'intero minuto e non è originaria di questo piano, non torna.', higherLevels: '+1 creatura per ogni livello di slot oltre il 4°.' },
    { id: 'sp_porta_dimensionale', name: 'Porta Dimensionale', level: 4, school: 'Evocazione', castTime: '1 Azione', range: '150 m', components: 'V', duration: 'Istantanea', formula: '150 m teletrasporto', concentration: false, ritual: false, classes: ['Bardo', 'Mago', 'Stregone', 'Warlock'], description: 'Ti teletrasporti (con fino a una creatura consenziente adiacente) fino a 150 metri in qualsiasi luogo tu possa vedere, visualizzare o descrivere.' },
    { id: 'sp_metamorfosi', name: 'Metamorfosi', level: 4, school: 'Trasmutazione', castTime: '1 Azione', range: '18 m', components: 'V, S, M (bozzolo di bruco)', duration: 'Concentrazione, fino a 1 ora', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Druido', 'Mago', 'Stregone'], description: 'Trasformi una creatura visibile (TS su Saggezza se non consenziente) in una bestia con GS pari o inferiore al suo livello/GS.' },
    { id: 'sp_tempesta_ghiaccio', name: 'Tempesta di Ghiaccio', level: 4, school: 'Invocazione', castTime: '1 Azione', range: '90 m', components: 'V, S, M (polvere e acqua)', duration: 'Istantanea', formula: '2d8+4d6 freddo', concentration: false, ritual: false, classes: ['Druido', 'Mago', 'Stregone'], description: 'Grandine di ghiaccio in un cilindro di raggio 6 m e altezza 12 m. TS su Destrezza: 2d8 contundenti + 4d6 freddo (metà se riuscito) e terreno difficile fino al tuo turno successivo.' },
    { id: 'sp_invisibilita_superiore', name: 'Invisibilità Superiore', level: 4, school: 'Illusione', castTime: '1 Azione', range: 'Contatto', components: 'V, S', duration: 'Concentrazione, fino a 1 minuto', formula: '', concentration: true, ritual: false, classes: ['Bardo', 'Mago', 'Stregone'], description: 'Tu o una creatura che tocchi diventate invisibili per tutta la durata, anche se attaccate o lanciate incantesimi.' },

    // 5° Livello
    { id: 'sp_muro_forza', name: 'Muro di Forza', level: 5, school: 'Invocazione', castTime: '1 Azione', range: '36 m', components: 'V, S, M (polvere di gemma trasparente)', duration: 'Concentrazione, fino a 10 minuti', formula: '', concentration: true, ritual: false, classes: ['Mago'], description: 'Un muro invisibile e indistruttibile di forza magica (cupola, sfera o fino a dieci pannelli 3×3 m). Niente di fisico può attraversarlo ed è immune a Dissolvi Magie.' },
    { id: 'sp_cono_freddo', name: 'Cono di Freddo', level: 5, school: 'Invocazione', castTime: '1 Azione', range: 'Incantatore (cono 18 m)', components: 'V, S, M (piccolo cono di cristallo)', duration: 'Istantanea', formula: '8d8 freddo', concentration: false, ritual: false, classes: ['Mago', 'Stregone'], description: 'Un\'esplosione d\'aria gelida investe un cono di 18 metri. TS su Costituzione: 8d8 danni da freddo (metà se riuscito). Le creature uccise diventano statue di ghiaccio.', higherLevels: '+1d8 danni da freddo per ogni livello di slot oltre il 5°.' },
    { id: 'sp_cura_ferite_massa', name: 'Cura Ferite di Massa', level: 5, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V, S', duration: 'Istantanea', formula: '3d8+4 PF', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido'], description: 'Fino a sei creature a scelta in una sfera di 9 m recuperano PF pari a 3d8 + il tuo modificatore da incantatore.', higherLevels: '+1d8 PF per ogni livello oltre il 5°.' },
    { id: 'sp_colpo_infuocato', name: 'Colpo Infuocato', level: 5, school: 'Invocazione', castTime: '1 Azione', range: '18 m', components: 'V, S, M (pizzico di zolfo)', duration: 'Istantanea', formula: '4d6+4d6 fuoco/radiosi', concentration: false, ritual: false, classes: ['Chierico'], description: 'Una colonna di fuoco divino scende dal cielo (cilindro raggio 3 m, altezza 12 m). TS su Destrezza: 4d6 fuoco + 4d6 radiosi (metà se riuscito).', higherLevels: '+1d6 fuoco o radiosi per ogni livello oltre il 5°.' },
    { id: 'sp_ristorare_superiore', name: 'Ristorare Superiore', level: 5, school: 'Abiurazione', castTime: '1 Azione', range: 'Contatto', components: 'V, S, M (polvere di diamante da 100 MO, consumata)', duration: 'Istantanea', formula: '', concentration: false, ritual: false, classes: ['Bardo', 'Chierico', 'Druido'], description: 'Rimuove un livello di indebolimento, un effetto di affascinamento/pietrificazione, una maledizione o una riduzione di caratteristica/PF massimi.' }
  ];

  // ---------------- 36 Oggetti, Armi, Armature, Pozioni & Magici SRD 5e ----------------
  const ITEMS_SRD = [
    // Armi (combattimento)
    { id: 'it_spada_lunga', name: 'Spada Lunga', category: 'combattimento', qty: 1, unitWeight: 1.5, priceGp: 15, value: '15 MO', rarity: 'Comune', props: 'Versatile (1d10)', formula: '1d8 taglienti', description: 'Spada marziale bilanciata utilizzabile a una o due mani.', isMagic: false, attuneReq: false },
    { id: 'it_spada_corta', name: 'Spada Corta', category: 'combattimento', qty: 1, unitWeight: 1, priceGp: 10, value: '10 MO', rarity: 'Comune', props: 'Accurata, Leggera', formula: '1d6 perforanti', description: 'Lama agile ideale per combattere con due armi o in furtività.', isMagic: false, attuneReq: false },
    { id: 'it_stocco', name: 'Stocco', category: 'combattimento', qty: 1, unitWeight: 1, priceGp: 25, value: '25 MO', rarity: 'Comune', props: 'Accurata', formula: '1d8 perforanti', description: 'Lama affilata da duello che sfrutta la Destrezza.', isMagic: false, attuneReq: false },
    { id: 'it_pugnale', name: 'Pugnale', category: 'combattimento', qty: 1, unitWeight: 0.5, priceGp: 2, value: '2 MO', rarity: 'Comune', props: 'Accurata, Leggera, Lancio (6/18 m)', formula: '1d4 perforanti', description: 'Arma semplice compatta da mischia o da lancio.', isMagic: false, attuneReq: false },
    { id: 'it_ascia_bipenne', name: 'Ascia Bipenne', category: 'combattimento', qty: 1, unitWeight: 3.5, priceGp: 30, value: '30 MO', rarity: 'Comune', props: 'Pesante, Due Mani', formula: '1d12 taglienti', description: 'Possente ascia da guerra a doppia lama.', isMagic: false, attuneReq: false },
    { id: 'it_spadone', name: 'Spadone', category: 'combattimento', qty: 1, unitWeight: 3, priceGp: 50, value: '50 MO', rarity: 'Comune', props: 'Pesante, Due Mani', formula: '2d6 taglienti', description: 'Grande spada a due mani capace di colpi devastanti.', isMagic: false, attuneReq: false },
    { id: 'it_martello_guerra', name: 'Martello da Guerra', category: 'combattimento', qty: 1, unitWeight: 1, priceGp: 15, value: '15 MO', rarity: 'Comune', props: 'Versatile (1d10)', formula: '1d8 contundenti', description: 'Martello marziale prediletto da nani, paladini e chierici.', isMagic: false, attuneReq: false },
    { id: 'it_mazza', name: 'Mazza', category: 'combattimento', qty: 1, unitWeight: 2, priceGp: 5, value: '5 MO', rarity: 'Comune', props: 'Arma semplice', formula: '1d6 contundenti', description: 'Mazza ferrata affidabile contro armature e scheletri.', isMagic: false, attuneReq: false },
    { id: 'it_arco_lungo', name: 'Arco Lungo', category: 'combattimento', qty: 1, unitWeight: 1, priceGp: 50, value: '50 MO', rarity: 'Comune', props: 'Munizioni (45/180 m), Pesante, Due Mani', formula: '1d8 perforanti', description: 'Arco marziale ad alta gittata.', isMagic: false, attuneReq: false },
    { id: 'it_arco_corto', name: 'Arco Corto', category: 'combattimento', qty: 1, unitWeight: 1, priceGp: 25, value: '25 MO', rarity: 'Comune', props: 'Munizioni (24/96 m), Due Mani', formula: '1d6 perforanti', description: 'Arco agile ideale per esploratori e ladri.', isMagic: false, attuneReq: false },
    { id: 'it_balestra_leggera', name: 'Balestra Leggera', category: 'combattimento', qty: 1, unitWeight: 2.5, priceGp: 25, value: '25 MO', rarity: 'Comune', props: 'Munizioni (24/96 m), Ricarica, Due Mani', formula: '1d8 perforanti', description: 'Balestra semplice di facile impiego.', isMagic: false, attuneReq: false },
    { id: 'it_frecce_20', name: 'Faretra con 20 Frecce', category: 'combattimento', qty: 20, unitWeight: 0.05, priceGp: 1, value: '1 MO', rarity: 'Comune', props: 'Munizioni', formula: '', description: 'Venti frecce impennate in faretra di cuoio.', isMagic: false, attuneReq: false },

    // Armature & Scudi (combattimento)
    { id: 'it_arm_cuoio', name: 'Armatura di Cuoio Borchiato', category: 'combattimento', qty: 1, unitWeight: 6.5, priceGp: 45, value: '45 MO', rarity: 'Comune', props: 'CA 12 + mod DES (Leggera)', formula: '', description: 'Cuoio flessibile rinforzato con borchie metalliche.', isMagic: false, attuneReq: false },
    { id: 'it_giaco_maglia', name: 'Giaco di Maglia', category: 'combattimento', qty: 1, unitWeight: 10, priceGp: 50, value: '50 MO', rarity: 'Comune', props: 'CA 13 + mod DES max 2 (Media)', formula: '', description: 'Maglia d\'acciaio leggera indossabile anche sotto gli abiti senza svantaggio a Furtività.', isMagic: false, attuneReq: false },
    { id: 'it_mezza_armatura', name: 'Mezza Armatura', category: 'combattimento', qty: 1, unitWeight: 20, priceGp: 750, value: '750 MO', rarity: 'Comune', props: 'CA 15 + mod DES max 2, Svant. Furtività', formula: '', description: 'Piastre modellate che coprono gran parte del corpo.', isMagic: false, attuneReq: false },
    { id: 'it_cotta_maglia', name: 'Cotta di Maglia', category: 'combattimento', qty: 1, unitWeight: 27.5, priceGp: 75, value: '75 MO', rarity: 'Comune', props: 'CA 16, FOR 13, Svant. Furtività (Pesante)', formula: '', description: 'Anelli metallici intrecciati con imbottitura.', isMagic: false, attuneReq: false },
    { id: 'it_arm_piastre', name: 'Armatura a Piastre', category: 'combattimento', qty: 1, unitWeight: 32.5, priceGp: 1500, value: '1500 MO', rarity: 'Comune', props: 'CA 18, FOR 15, Svant. Furtività (Pesante)', formula: '', description: 'Il massimo della protezione metallica articolata.', isMagic: false, attuneReq: false },
    { id: 'it_scudo', name: 'Scudo', category: 'combattimento', qty: 1, unitWeight: 3, priceGp: 10, value: '10 MO', rarity: 'Comune', props: '+2 CA', formula: '', description: 'Scudo in legno o metallo imbracciabile in una mano.', isMagic: false, attuneReq: false },

    // Pozioni & Consumabili (consumabile)
    { id: 'it_pozione_guarigione', name: 'Pozione di Guarigione', category: 'consumabile', qty: 1, unitWeight: 0.25, priceGp: 50, value: '50 MO', rarity: 'Comune', props: '1 Azione', formula: '2d4+2 PF', description: 'Fluido rosso rubino che brilla se agitato. Ripristina 2d4 + 2 punti ferita.', isMagic: true, attuneReq: false },
    { id: 'it_pozione_superiore', name: 'Pozione di Guarigione Superiore', category: 'consumabile', qty: 1, unitWeight: 0.25, priceGp: 150, value: '150 MO', rarity: 'Non Comune', props: '1 Azione', formula: '4d4+4 PF', description: 'Elisir concentrato che ripristina 4d4 + 4 punti ferita.', isMagic: true, attuneReq: false },
    { id: 'it_pozione_suprema', name: 'Pozione di Guarigione Eccellente', category: 'consumabile', qty: 1, unitWeight: 0.25, priceGp: 500, value: '500 MO', rarity: 'Raro', props: '1 Azione', formula: '8d4+8 PF', description: 'Fiala alchemica rara che ripristina 8d4 + 8 punti ferita.', isMagic: true, attuneReq: false },
    { id: 'it_antitossina', name: 'Antitossina', category: 'consumabile', qty: 1, unitWeight: 0.1, priceGp: 50, value: '50 MO', rarity: 'Comune', props: '1 ora', formula: '', description: 'Conferisce vantaggio ai tiri salvezza contro il veleno per 1 ora.', isMagic: false, attuneReq: false },
    { id: 'it_fuoco_alchemico', name: 'Fuoco dell\'Alchimista', category: 'consumabile', qty: 1, unitWeight: 0.5, priceGp: 50, value: '50 MO', rarity: 'Comune', props: 'Lancio 6 m', formula: '1d4 fuoco/turno', description: 'Fiala infiammabile: all\'impatto accende il bersaglio infliggendo 1d4 fuoco all\'inizio di ogni turno (CD 10 DES per spegnere).', isMagic: false, attuneReq: false },
    { id: 'it_acqua_santa', name: 'Acqua Santa (Fiasca)', category: 'consumabile', qty: 1, unitWeight: 0.5, priceGp: 25, value: '25 MO', rarity: 'Comune', props: 'Lancio 6 m', formula: '2d6 radiosi', description: 'Infligge 2d6 danni radiosi a immondi e non morti.', isMagic: false, attuneReq: false },
    { id: 'it_kit_guaritore', name: 'Borsa da Guaritore', category: 'consumabile', qty: 1, unitWeight: 1.5, priceGp: 5, value: '5 MO', rarity: 'Comune', props: '10 usi', formula: '', description: 'Stabilizza automaticamente una creatura a 0 PF senza prova di Medicina.', isMagic: false, attuneReq: false },

    // Attrezzatura da Avventuriero (zaino)
    { id: 'it_razioni', name: 'Razioni da Viaggio (1 giorno)', category: 'zaino', qty: 5, unitWeight: 1, priceGp: 0.5, value: '5 MA', rarity: 'Comune', props: 'Cibo secco', formula: '', description: 'Carne essiccata, frutta secca, gallette e noci per un giorno di marcia.', isMagic: false, attuneReq: false },
    { id: 'it_corda_canapa', name: 'Corda di Canapa (15 m)', category: 'zaino', qty: 1, unitWeight: 5, priceGp: 1, value: '1 MO', rarity: 'Comune', props: '2 PF, CD 17 FOR', formula: '', description: 'Corda resistente indispensabile in dungeon e scalate.', isMagic: false, attuneReq: false },
    { id: 'it_corda_seta', name: 'Corda di Seta (15 m)', category: 'zaino', qty: 1, unitWeight: 2.5, priceGp: 10, value: '10 MO', rarity: 'Comune', props: 'Leggera, CD 17 FOR', formula: '', description: 'Corda leggera e compatta della metà del peso della canapa.', isMagic: false, attuneReq: false },
    { id: 'it_torce', name: 'Torcia', category: 'zaino', qty: 5, unitWeight: 0.5, priceGp: 0.1, value: '1 MR', rarity: 'Comune', props: 'Luce 6/12 m (1 ora)', formula: '1 fuoco', description: 'Illumina per 1 ora con luce intensa 6 m e fioca altri 6 m.', isMagic: false, attuneReq: false },
    { id: 'it_lanterna_schermabile', name: 'Lanterna Schermabile', category: 'zaino', qty: 1, unitWeight: 1, priceGp: 5, value: '5 MO', rarity: 'Comune', props: 'Luce 9/18 m (6 ore)', formula: '', description: 'Emette luce a 360° e può essere oscurata con un\'azione bonus.', isMagic: false, attuneReq: false },
    { id: 'it_attrezzi_scasso', name: 'Arnesi da Scasso', category: 'zaino', qty: 1, unitWeight: 0.5, priceGp: 25, value: '25 MO', rarity: 'Comune', props: 'Grimaldelli e lime', formula: '', description: 'Consente di aggiungere la competenza per scassinare serrature o disinnescare trappole.', isMagic: false, attuneReq: false },
    { id: 'it_rampino', name: 'Rampino', category: 'zaino', qty: 1, unitWeight: 2, priceGp: 2, value: '2 MO', rarity: 'Comune', props: 'Scalata', formula: '', description: 'Gancio metallico a quattro punte legabile a una corda.', isMagic: false, attuneReq: false },

    // Oggetti Magici SRD (magico)
    { id: 'it_arma_p1', name: 'Arma Magica +1', category: 'magico', qty: 1, unitWeight: 1.5, priceGp: 500, value: '500 MO', rarity: 'Non Comune', props: '+1 attacco e danni (Magica)', formula: '1d8+1', description: 'Arma finemente forgiata che concede +1 a tiri per colpire e danni e supera resistenze a danni non magici.', isMagic: true, attuneReq: false },
    { id: 'it_mantello_protezione', name: 'Mantello della Protezione', category: 'magico', qty: 1, unitWeight: 0.5, priceGp: 600, value: '600 MO', rarity: 'Non Comune', props: '+1 CA e +1 a tutti i TS', formula: '', description: 'Finché lo indossi in sintonia ottieni +1 alla CA e a tutti i tiri salvezza.', isMagic: true, attuneReq: true },
    { id: 'it_borsa_conservante', name: 'Borsa Conservante', category: 'magico', qty: 1, unitWeight: 7.5, priceGp: 500, value: '500 MO', rarity: 'Non Comune', props: 'Contiene fino a 225 kg', formula: '', description: 'Spazio extradimensionale: pesa sempre 7,5 kg indipendentemente dal contenuto.', isMagic: true, attuneReq: false },
    { id: 'it_pergamena_palla_fuoco', name: 'Pergamena: Palla di Fuoco', category: 'magico', qty: 1, unitWeight: 0.1, priceGp: 300, value: '300 MO', rarity: 'Non Comune', props: 'Consumabile (3° Liv.)', formula: '8d6 fuoco', description: 'Consente di lanciare Palla di Fuoco (CD 15) senza spendere slot.', isMagic: true, attuneReq: false },
    { id: 'it_pergamena_cura', name: 'Pergamena: Cura Ferite', category: 'magico', qty: 1, unitWeight: 0.1, priceGp: 75, value: '75 MO', rarity: 'Comune', props: 'Consumabile (1° Liv.)', formula: '1d8+3 PF', description: 'Consente di lanciare Cura Ferite senza spendere slot.', isMagic: true, attuneReq: false }
  ];

  // ---------------- 4 Preset Bottega / Mercante Live ----------------
  const SHOP_PRESETS = [
    {
      id: 'shop_fabbro',
      name: 'Fabbro & Armeria della Forgia',
      keeper: 'Mastro Durin Martelloferreo',
      subtitle: 'Armi marziali, armature, scudi e munizioni',
      itemIds: ['it_spada_lunga', 'it_spada_corta', 'it_stocco', 'it_ascia_bipenne', 'it_martello_guerra', 'it_arco_lungo', 'it_frecce_20', 'it_arm_cuoio', 'it_giaco_maglia', 'it_cotta_maglia', 'it_scudo']
    },
    {
      id: 'shop_alchimista',
      name: 'Alchimista & Erboristeria',
      keeper: 'Madama Vespera l\'Erborista',
      subtitle: 'Pozioni curative, antitossine, elisir e reagenti',
      itemIds: ['it_pozione_guarigione', 'it_pozione_superiore', 'it_pozione_suprema', 'it_antitossina', 'it_fuoco_alchemico', 'it_acqua_santa', 'it_kit_guaritore']
    },
    {
      id: 'shop_emporio',
      name: 'Emporio dell\'Avventuriero',
      keeper: 'Bram il Mercante Viaggiatore',
      subtitle: 'Attrezzatura da spedizione, razioni, corde e luci',
      itemIds: ['it_razioni', 'it_corda_canapa', 'it_corda_seta', 'it_torce', 'it_lanterna_schermabile', 'it_attrezzi_scasso', 'it_rampino', 'it_kit_guaritore', 'it_pugnale']
    },
    {
      id: 'shop_arcano',
      name: 'Bottega Arcana & Pergamene',
      keeper: 'Arcimago Orlen Stellargento',
      subtitle: 'Pergamene magiche, oggetti incantati e protezioni',
      itemIds: ['it_pergamena_cura', 'it_pergamena_palla_fuoco', 'it_pozione_superiore', 'it_arma_p1', 'it_mantello_protezione', 'it_borsa_conservante']
    }
  ];

  // ---------------- Tabelle Slot Standard D&D 5e ----------------
  const FULL_CASTER_SLOTS = {
    1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2],
    6: [4, 3, 3], 7: [4, 3, 3, 1], 8: [4, 3, 3, 2], 9: [4, 3, 3, 3, 1], 10: [4, 3, 3, 3, 2],
    11: [4, 3, 3, 3, 2, 1], 12: [4, 3, 3, 3, 2, 1], 13: [4, 3, 3, 3, 2, 1, 1], 14: [4, 3, 3, 3, 2, 1, 1],
    15: [4, 3, 3, 3, 2, 1, 1, 1], 16: [4, 3, 3, 3, 2, 1, 1, 1], 17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
    18: [4, 3, 3, 3, 3, 1, 1, 1, 1], 19: [4, 3, 3, 3, 3, 2, 1, 1, 1], 20: [4, 3, 3, 3, 3, 2, 2, 1, 1]
  };
  const HALF_CASTER_SLOTS = {
    1: [], 2: [2], 3: [3], 4: [3], 5: [4, 2], 6: [4, 2], 7: [4, 3], 8: [4, 3],
    9: [4, 3, 2], 10: [4, 3, 2], 11: [4, 3, 3], 12: [4, 3, 3], 13: [4, 3, 3, 1], 14: [4, 3, 3, 1],
    15: [4, 3, 3, 2], 16: [4, 3, 3, 2], 17: [4, 3, 3, 3, 1], 18: [4, 3, 3, 3, 1], 19: [4, 3, 3, 3, 2], 20: [4, 3, 3, 3, 2]
  };

  function buildSlotsMap(counts) {
    const slots = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [], 8: [], 9: [] };
    (counts || []).forEach((n, idx) => {
      slots[idx + 1] = Array.from({ length: n }, () => true);
    });
    return slots;
  }

  function makeRes(id, name, max, reset = 'long') {
    const m = Math.max(1, parseInt(max, 10) || 1);
    return { id, name, current: m, max: m, reset };
  }

  // ---------------- 12 Classi SRD 5e ----------------
  const CLASS_TEMPLATES = {
    Barbaro: {
      name: 'Barbaro', hitDie: 'd12', hitDieSides: 12,
      primaryStats: ['for', 'cos', 'des', 'sag', 'car', 'int'],
      saveProfs: { for: true, cos: true },
      spellAbility: 'car',
      acCalc: (m) => 10 + m.des + m.cos,
      acDesc: 'Difesa Senza Armatura (10 + DES + COS)',
      slotsForLevel: () => buildSlotsMap([]),
      resourcesForLevel: (lv) => [
        makeRes('res_ira', 'Ira', lv >= 17 ? 6 : lv >= 12 ? 5 : lv >= 6 ? 4 : lv >= 3 ? 3 : 2, 'long')
      ]
    },
    Bardo: {
      name: 'Bardo', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['car', 'des', 'cos', 'sag', 'int', 'for'],
      saveProfs: { des: true, car: true },
      spellAbility: 'car',
      acCalc: (m) => 11 + m.des,
      acDesc: 'Armatura di Cuoio (11 + DES)',
      slotsForLevel: (lv) => buildSlotsMap(FULL_CASTER_SLOTS[lv] || [2]),
      resourcesForLevel: (lv, mods = {}) => [
        makeRes('res_isp_bard', 'Ispirazione Bardica', Math.max(1, mods.car || 3), lv >= 5 ? 'short' : 'long')
      ]
    },
    Chierico: {
      name: 'Chierico', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['sag', 'cos', 'for', 'car', 'des', 'int'],
      saveProfs: { sag: true, car: true },
      spellAbility: 'sag',
      acCalc: (m) => 14 + Math.min(2, m.des) + 2,
      acDesc: 'Corazza di Scaglie + Scudo',
      slotsForLevel: (lv) => buildSlotsMap(FULL_CASTER_SLOTS[lv] || [2]),
      resourcesForLevel: (lv) => lv >= 2
        ? [makeRes('res_inc_div', 'Incanalare Divinità', lv >= 18 ? 3 : lv >= 6 ? 2 : 1, 'short')]
        : []
    },
    Druido: {
      name: 'Druido', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['sag', 'cos', 'des', 'int', 'car', 'for'],
      saveProfs: { int: true, sag: true },
      spellAbility: 'sag',
      acCalc: (m) => 11 + m.des + 2,
      acDesc: 'Armatura di Cuoio + Scudo di Legno',
      slotsForLevel: (lv) => buildSlotsMap(FULL_CASTER_SLOTS[lv] || [2]),
      resourcesForLevel: (lv) => lv >= 2 ? [makeRes('res_forma_selv', 'Forma Selvatica', 2, 'short')] : []
    },
    Guerriero: {
      name: 'Guerriero', hitDie: 'd10', hitDieSides: 10,
      primaryStats: ['for', 'cos', 'des', 'sag', 'car', 'int'],
      saveProfs: { for: true, cos: true },
      spellAbility: 'int',
      acCalc: () => 16,
      acDesc: 'Cotta di Maglia (CA 16)',
      slotsForLevel: () => buildSlotsMap([]),
      resourcesForLevel: (lv) => {
        const list = [makeRes('res_rec_en', 'Recuperare Energie', 1, 'short')];
        if (lv >= 2) list.push(makeRes('res_az_imp', 'Azione Impetuosa', lv >= 17 ? 2 : 1, 'short'));
        if (lv >= 9) list.push(makeRes('res_indomito', 'Indomito', lv >= 17 ? 3 : lv >= 13 ? 2 : 1, 'long'));
        return list;
      }
    },
    Ladro: {
      name: 'Ladro', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['des', 'cos', 'int', 'car', 'sag', 'for'],
      saveProfs: { des: true, int: true },
      spellAbility: 'int',
      acCalc: (m) => 12 + m.des,
      acDesc: 'Cuoio Borchiato (12 + DES)',
      slotsForLevel: () => buildSlotsMap([]),
      resourcesForLevel: (lv) => [
        makeRes('res_furtivo_track', `Attacco Furtivo (${Math.ceil(lv / 2)}d6 / turno)`, 1, 'short')
      ]
    },
    Mago: {
      name: 'Mago', hitDie: 'd6', hitDieSides: 6,
      primaryStats: ['int', 'cos', 'des', 'sag', 'car', 'for'],
      saveProfs: { int: true, sag: true },
      spellAbility: 'int',
      acCalc: (m) => 10 + m.des,
      acDesc: 'Senza Armatura (13 + DES con Armatura Magica)',
      slotsForLevel: (lv) => buildSlotsMap(FULL_CASTER_SLOTS[lv] || [2]),
      resourcesForLevel: () => [makeRes('res_rec_arc', 'Recupero Arcano', 1, 'long')]
    },
    Monaco: {
      name: 'Monaco', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['des', 'sag', 'cos', 'for', 'int', 'car'],
      saveProfs: { for: true, des: true },
      spellAbility: 'sag',
      acCalc: (m) => 10 + m.des + m.sag,
      acDesc: 'Difesa Senza Armatura (10 + DES + SAG)',
      slotsForLevel: () => buildSlotsMap([]),
      resourcesForLevel: (lv) => lv >= 2 ? [makeRes('res_ki', 'Punti Ki', lv, 'short')] : []
    },
    Paladino: {
      name: 'Paladino', hitDie: 'd10', hitDieSides: 10,
      primaryStats: ['for', 'car', 'cos', 'sag', 'des', 'int'],
      saveProfs: { sag: true, car: true },
      spellAbility: 'car',
      acCalc: () => 18,
      acDesc: 'Cotta di Maglia + Scudo',
      slotsForLevel: (lv) => buildSlotsMap(HALF_CASTER_SLOTS[lv] || []),
      resourcesForLevel: (lv) => {
        const list = [makeRes('res_imp_mani', 'Imposizione delle Mani (PF)', lv * 5, 'long')];
        if (lv >= 3) list.push(makeRes('res_inc_pal', 'Incanalare Divinità', 1, 'short'));
        return list;
      }
    },
    Ranger: {
      name: 'Ranger', hitDie: 'd10', hitDieSides: 10,
      primaryStats: ['des', 'sag', 'cos', 'for', 'int', 'car'],
      saveProfs: { for: true, des: true },
      spellAbility: 'sag',
      acCalc: (m) => 14 + Math.min(2, m.des),
      acDesc: 'Corazza di Scaglie (14 + DES max 2)',
      slotsForLevel: (lv) => buildSlotsMap(HALF_CASTER_SLOTS[lv] || []),
      resourcesForLevel: (lv) => [makeRes('res_fav_foe', 'Marchio / Consapevolezza', Math.max(2, Math.ceil(lv / 4) + 1), 'long')]
    },
    Stregone: {
      name: 'Stregone', hitDie: 'd6', hitDieSides: 6,
      primaryStats: ['car', 'cos', 'des', 'sag', 'int', 'for'],
      saveProfs: { cos: true, car: true },
      spellAbility: 'car',
      acCalc: (m) => 10 + m.des,
      acDesc: 'Senza Armatura (10 + DES)',
      slotsForLevel: (lv) => buildSlotsMap(FULL_CASTER_SLOTS[lv] || [2]),
      resourcesForLevel: (lv) => lv >= 2 ? [makeRes('res_streg', 'Punti Stregoneria', lv, 'long')] : []
    },
    Warlock: {
      name: 'Warlock', hitDie: 'd8', hitDieSides: 8,
      primaryStats: ['car', 'cos', 'des', 'sag', 'int', 'for'],
      saveProfs: { sag: true, car: true },
      spellAbility: 'car',
      acCalc: (m) => 11 + m.des,
      acDesc: 'Armatura di Cuoio (11 + DES)',
      slotsForLevel: (lv) => {
        const slotLvl = Math.min(5, Math.ceil(lv / 2));
        const slotCount = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 2 ? 2 : 1;
        const slots = buildSlotsMap([]);
        slots[slotLvl] = Array.from({ length: slotCount }, () => true);
        return slots;
      },
      resourcesForLevel: (lv) => [
        makeRes('res_patto', `Slot Magia del Patto (${Math.min(5, Math.ceil(lv / 2))}° Liv.)`, lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 2 ? 2 : 1, 'short')
      ]
    }
  };

  // ---------------- 9 Razze SRD 5e ----------------
  const RACE_TEMPLATES = {
    Umano: { name: 'Umano', speed: '9 m', bonuses: { for: 1, des: 1, cos: 1, int: 1, sag: 1, car: 1 }, note: '+1 a tutte le caratteristiche' },
    Elfo: { name: 'Elfo', speed: '9 m', bonuses: { des: 2, int: 1 }, note: '+2 DES, +1 INT · Scurovisione 18 m' },
    Nano: { name: 'Nano', speed: '7,5 m', bonuses: { cos: 2, for: 2 }, note: '+2 COS, +2 FOR · Resistenza Veleno' },
    Halfling: { name: 'Halfling', speed: '7,5 m', bonuses: { des: 2, car: 1 }, note: '+2 DES, +1 CAR · Fortunato' },
    Dragonide: { name: 'Dragonide', speed: '9 m', bonuses: { for: 2, car: 1 }, note: '+2 FOR, +1 CAR · Arma a Soffio' },
    Gnomo: { name: 'Gnomo', speed: '7,5 m', bonuses: { int: 2, cos: 1 }, note: '+2 INT, +1 COS · Astuzia Gnomesca' },
    Mezzelfo: { name: 'Mezzelfo', speed: '9 m', bonuses: { car: 2, des: 1, cos: 1 }, note: '+2 CAR, +1 DES, +1 COS · Versatile' },
    Mezzorco: { name: 'Mezzorco', speed: '9 m', bonuses: { for: 2, cos: 1 }, note: '+2 FOR, +1 COS · Tenacia Implacabile' },
    Tiefling: { name: 'Tiefling', speed: '9 m', bonuses: { car: 2, int: 1 }, note: '+2 CAR, +1 INT · Resistenza Fuoco' }
  };

  function calcSuggestedHp(className, level, conScore) {
    const tpl = CLASS_TEMPLATES[className];
    const sides = tpl ? tpl.hitDieSides : 8;
    const lv = Math.max(1, Math.min(20, parseInt(level, 10) || 1));
    const conMod = Math.floor(((parseInt(conScore, 10) || 10) - 10) / 2);
    const avgPerLevel = Math.floor(sides / 2) + 1;
    const first = Math.max(1, sides + conMod);
    const rest = (lv - 1) * Math.max(1, avgPerLevel + conMod);
    return first + rest;
  }

  function buildOptimalStandardArray(className, raceName) {
    const std = [15, 14, 13, 12, 10, 8];
    const tpl = CLASS_TEMPLATES[className];
    const order = tpl ? tpl.primaryStats : ['for', 'des', 'cos', 'int', 'sag', 'car'];
    const stats = { for: 10, des: 10, cos: 10, int: 10, sag: 10, car: 10 };
    order.forEach((k, idx) => { stats[k] = std[idx] ?? 10; });
    const race = RACE_TEMPLATES[raceName];
    if (race && race.bonuses) {
      Object.entries(race.bonuses).forEach(([k, b]) => {
        stats[k] = Math.min(20, (stats[k] || 10) + b);
      });
    }
    return stats;
  }

  // ---------------- Generatore Tesori 5e per Fascia GS ----------------
  function rollDice(n, d) {
    let t = 0;
    for (let i = 0; i < n; i++) t += Math.floor(Math.random() * d) + 1;
    return t;
  }

  const TREASURE_GEMS = {
    low: ['Quarzo azzurro (10 MO)', 'Ossidiana incisa (10 MO)', 'Agata striata (10 MO)', 'Turchese lucido (10 MO)'],
    mid: ['Diaspro sanguigno (50 MO)', 'Onice nera (50 MO)', 'Pietra di luna (50 MO)', 'Ametista pura (100 MO)', 'Perla d\'acqua dolce (100 MO)'],
    high: ['Granato cremisi (500 MO)', 'Perla nera (500 MO)', 'Topazio imperiale (500 MO)', 'Zaffiro stellato (1000 MO)', 'Smeraldo reale (1000 MO)'],
    epic: ['Rubino del drago (5000 MO)', 'Diamante astrale (5000 MO)', 'Corona d\'oro antico con gemme (2500 MO)', 'Calice di platino runico (2500 MO)']
  };

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function generateTreasure(tier = '0-4') {
    let mo = 0, ma = 0, mr = 0;
    const gems = [];
    const items = [];
    let label = 'GS 0–4 (Tesoro Minore)';

    if (tier === '0-4') {
      mr = rollDice(6, 6) * 10;
      ma = rollDice(3, 6) * 10;
      mo = rollDice(2, 6) * 10;
      gems.push(pickRandom(TREASURE_GEMS.low));
      if (Math.random() < 0.65) items.push(ITEMS_SRD.find(i => i.id === 'it_pozione_guarigione'));
      if (Math.random() < 0.35) items.push(ITEMS_SRD.find(i => i.id === 'it_pergamena_cura'));
    } else if (tier === '5-10') {
      label = 'GS 5–10 (Tesoro Standard)';
      ma = rollDice(2, 6) * 50;
      mo = rollDice(6, 6) * 25;
      gems.push(pickRandom(TREASURE_GEMS.mid), pickRandom(TREASURE_GEMS.mid));
      items.push(ITEMS_SRD.find(i => i.id === 'it_pozione_superiore'));
      if (Math.random() < 0.6) items.push(pickRandom(ITEMS_SRD.filter(i => i.category === 'magico')));
    } else if (tier === '11-16') {
      label = 'GS 11–16 (Tesoro Maggiore)';
      mo = rollDice(4, 6) * 250;
      gems.push(pickRandom(TREASURE_GEMS.high), pickRandom(TREASURE_GEMS.high));
      items.push(ITEMS_SRD.find(i => i.id === 'it_pozione_suprema'));
      items.push(pickRandom(ITEMS_SRD.filter(i => i.category === 'magico')));
    } else {
      label = 'GS 17+ (Tesoro Leggendario)';
      mo = rollDice(12, 6) * 500;
      gems.push(pickRandom(TREASURE_GEMS.epic), pickRandom(TREASURE_GEMS.epic), pickRandom(TREASURE_GEMS.high));
      items.push(ITEMS_SRD.find(i => i.id === 'it_pozione_suprema'));
      items.push(ITEMS_SRD.find(i => i.id === 'it_mantello_protezione'));
      items.push(ITEMS_SRD.find(i => i.id === 'it_arma_p1'));
    }

    const cleanItems = items.filter(Boolean).map(i => ({ name: i.name, qty: 1, value: i.value, rarity: i.rarity, id: i.id }));
    const summaryParts = [];
    if (mo) summaryParts.push(`${mo} MO`);
    if (ma) summaryParts.push(`${ma} MA`);
    if (mr) summaryParts.push(`${mr} MR`);
    if (gems.length) summaryParts.push(`Gemme: ${gems.join(', ')}`);
    if (cleanItems.length) summaryParts.push(`Oggetti: ${cleanItems.map(i => i.name).join(', ')}`);

    return {
      tier,
      label,
      coins: { mo, ma, mr },
      gems,
      items: cleanItems,
      summary: summaryParts.join(' • ')
    };
  }

  // ---------------- Conversion Helpers ----------------
  function toCharacterSpell(srd) {
    return {
      id: (window.GrimorioDB ? GrimorioDB.uid('sp') : `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
      name: srd.name,
      level: parseInt(srd.level, 10) || 0,
      school: srd.school || '',
      castTime: srd.castTime || '1 Azione',
      range: srd.range || '',
      components: srd.components || '',
      duration: srd.duration || 'Istantanea',
      formula: srd.formula || '',
      concentration: !!srd.concentration,
      prepared: true,
      specialTag: srd.specialTag || (srd.ritual ? 'Rituale' : ''),
      description: srd.description || '',
      higherLevels: srd.higherLevels || ''
    };
  }

  function toCharacterItem(srd, qtyOverride = null) {
    return {
      id: (window.GrimorioDB ? GrimorioDB.uid('it') : `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
      name: srd.name,
      category: srd.category || 'zaino',
      qty: qtyOverride != null ? Math.max(1, parseInt(qtyOverride, 10) || 1) : (srd.qty || 1),
      unitWeight: parseFloat(srd.unitWeight) || 0,
      value: srd.value || (srd.priceGp ? `${srd.priceGp} MO` : ''),
      rarity: srd.rarity || 'Comune',
      props: srd.props || '',
      formula: srd.formula || '',
      equipped: false,
      isMagic: !!srd.isMagic,
      attuneReq: !!srd.attuneReq,
      attuned: false,
      description: srd.description || '',
      notes: 'Compendio SRD 5e'
    };
  }

  function getShopItems(presetId, priceMultiplier = 1) {
    const preset = SHOP_PRESETS.find(p => p.id === presetId) || SHOP_PRESETS[0];
    const mult = Math.max(0.25, Math.min(5, parseFloat(priceMultiplier) || 1));
    return preset.itemIds.map(id => {
      const it = ITEMS_SRD.find(x => x.id === id);
      if (!it) return null;
      const gp = Math.max(1, Math.round((it.priceGp || 1) * mult));
      return {
        id: it.id,
        name: it.name,
        category: it.category,
        rarity: it.rarity,
        unitWeight: it.unitWeight,
        props: it.props,
        formula: it.formula,
        description: it.description,
        isMagic: !!it.isMagic,
        attuneReq: !!it.attuneReq,
        priceGp: gp,
        stock: it.rarity === 'Raro' ? 1 : (it.category === 'magico' ? 2 : 5)
      };
    }).filter(Boolean);
  }

  // ---------------- Shared Modals (Web Master, Web Player & Android) ----------------
  function openSpellPickerModal(character, onAdd) {
    const knownNames = new Set((character?.spells || []).map(s => String(s.name || '').toLowerCase()));
    const hasCharClassSpells = !!(character?.className && SPELLS_SRD.some(s => (s.classes || []).includes(character.className)));

    let q = '';
    let lvlFilter = 'all';
    let clsFilter = '';

    const renderList = () => {
      const listEl = document.getElementById('comp-spell-list');
      if (!listEl) return;
      const filtered = SPELLS_SRD.filter(s => {
        if (lvlFilter !== 'all' && String(s.level) !== String(lvlFilter)) return false;
        if (clsFilter && !(s.classes || []).includes(clsFilter)) return false;
        if (q) {
          const hay = `${s.name} ${s.school} ${s.description} ${s.formula}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      });
      const countEl = document.getElementById('comp-spell-count');
      if (countEl) countEl.textContent = `${filtered.length} / ${SPELLS_SRD.length} incantesimi`;

      if (!filtered.length) {
        listEl.innerHTML = `<div class="sub-panel t-body-sm c-muted" style="text-align:center;">Nessun incantesimo corrisponde ai filtri selezionati.</div>`;
        return;
      }
      listEl.innerHTML = filtered.map(s => {
        const added = knownNames.has(s.name.toLowerCase());
        return `
          <div class="sub-panel row-between" style="gap:10px;align-items:flex-start;">
            <div class="stack-xs" style="min-width:0;flex:1;">
              <div class="row-wrap" style="gap:6px;">
                <span class="tag tag-primary-soft t-mono-sm">${s.level === 0 ? 'Trucchetto' : `${s.level}° Liv`}</span>
                <strong class="t-title-md c-surface">${esc(s.name)}</strong>
                ${s.concentration ? '<span class="pill pill-sm pill-warning t-label-sm">Conc.</span>' : ''}
                ${s.ritual ? '<span class="pill pill-sm pill-success t-label-sm">Rituale</span>' : ''}
                ${s.formula ? `<span class="tag t-mono-sm">${esc(s.formula)}</span>` : ''}
              </div>
              <div class="t-body-sm c-muted">${esc([s.school, s.castTime, s.range, s.duration].filter(Boolean).join(' • '))}</div>
              <div class="t-body-sm c-surface">${esc(s.description)}</div>
            </div>
            <button type="button" class="btn ${added ? 'btn-secondary' : 'btn-primary'} btn-sm" data-add-spell="${esc(s.id)}" style="flex-shrink:0;">
              <span class="material-symbols-outlined" style="font-size:16px">${added ? 'check' : 'add'}</span>
              <span>${added ? 'Già noto' : 'Aggiungi'}</span>
            </button>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-add-spell]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const srd = SPELLS_SRD.find(x => x.id === btn.dataset.addSpell);
          if (!srd) return;
          const spellObj = toCharacterSpell(srd);
          knownNames.add(srd.name.toLowerCase());
          if (typeof onAdd === 'function') await onAdd(spellObj, srd);
          btn.className = 'btn btn-secondary btn-sm';
          btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:16px">check</span><span>Aggiunto</span>';
          Grimorio.showToast('Catalogo Incantesimi', `${srd.name} aggiunto al tuo libro`, 'auto_awesome', false);
        });
      });
    };

    openCompDialog('Catalogo Incantesimi D&D 5e', `
      <div class="stack-sm">
        <p id="comp-spell-count" class="t-body-sm c-muted">${SPELLS_SRD.length} incantesimi pronti all'uso anche senza Internet</p>
        <div class="form-grid-3" style="gap:8px;">
          <input id="comp-spell-q" type="search" class="input-field" placeholder="Cerca nome, danno, effetto...">
          <select id="comp-spell-lvl" class="input-field">
            <option value="all">Tutti i livelli (0–5)</option>
            <option value="0">Trucchetti (0°)</option>
            <option value="1">1° Livello</option>
            <option value="2">2° Livello</option>
            <option value="3">3° Livello</option>
            <option value="4">4° Livello</option>
            <option value="5">5° Livello</option>
          </select>
          <select id="comp-spell-cls" class="input-field">
            <option value="">Tutte le classi</option>
            ${Object.keys(CLASS_TEMPLATES).filter(c => SPELLS_SRD.some(s => s.classes.includes(c))).map(c =>
              `<option value="${esc(c)}" ${c === clsFilter ? 'selected' : ''}>${esc(c)}</option>`
            ).join('')}
          </select>
        </div>
        <div id="comp-spell-list" class="stack-xs" style="max-height:54vh;overflow-y:auto;padding-right:4px;"></div>
      </div>
    `);

    document.getElementById('comp-spell-q')?.addEventListener('input', (e) => { q = e.target.value.trim(); renderList(); });
    document.getElementById('comp-spell-lvl')?.addEventListener('change', (e) => { lvlFilter = e.target.value; renderList(); });
    document.getElementById('comp-spell-cls')?.addEventListener('change', (e) => { clsFilter = e.target.value; renderList(); });
    renderList();
  }

  function openItemPickerModal(character, onAdd) {
    let q = '';
    let catFilter = 'all';

    const catLabels = {
      combattimento: 'Armi & Armature',
      consumabile: 'Pozioni & Consumabili',
      magico: 'Oggetti Magici',
      zaino: 'Attrezzatura'
    };

    const renderList = () => {
      const listEl = document.getElementById('comp-item-list');
      if (!listEl) return;
      const filtered = ITEMS_SRD.filter(it => {
        if (catFilter !== 'all' && it.category !== catFilter) return false;
        if (q) {
          const hay = `${it.name} ${it.props} ${it.description} ${it.rarity}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      });
      const countEl = document.getElementById('comp-item-count');
      if (countEl) countEl.textContent = `${filtered.length} / ${ITEMS_SRD.length} oggetti disponibili`;

      if (!filtered.length) {
        listEl.innerHTML = `<div class="sub-panel t-body-sm c-muted" style="text-align:center;">Nessun oggetto corrisponde ai filtri.</div>`;
        return;
      }
      listEl.innerHTML = filtered.map(it => `
        <div class="sub-panel row-between" style="gap:10px;align-items:flex-start;">
          <div class="stack-xs" style="min-width:0;flex:1;">
            <div class="row-wrap" style="gap:6px;">
              <strong class="t-title-md c-surface">${esc(it.name)}</strong>
              <span class="tag tag-primary-soft t-mono-sm">${esc(it.value)}</span>
              ${it.rarity !== 'Comune' ? `<span class="pill pill-sm pill-warning t-label-sm">${esc(it.rarity)}</span>` : ''}
              ${it.formula ? `<span class="tag t-mono-sm">${esc(it.formula)}</span>` : ''}
            </div>
            <div class="t-body-sm c-muted">${esc([catLabels[it.category] || it.category, it.props, `${it.unitWeight} kg`].filter(Boolean).join(' • '))}</div>
            <div class="t-body-sm c-surface">${esc(it.description)}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-add-item="${esc(it.id)}" style="flex-shrink:0;">
            <span class="material-symbols-outlined" style="font-size:16px">add</span>
            <span>Aggiungi</span>
          </button>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-add-item]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const srd = ITEMS_SRD.find(x => x.id === btn.dataset.addItem);
          if (!srd) return;
          const itemObj = toCharacterItem(srd, 1);
          if (typeof onAdd === 'function') await onAdd(itemObj, srd);
          Grimorio.showToast('Catalogo Oggetti', `${srd.name} aggiunto allo Zaino`, 'backpack', false);
        });
      });
    };

    openCompDialog('Catalogo Armi, Armature e Oggetti D&D 5e', `
      <div class="stack-sm">
        <p id="comp-item-count" class="t-body-sm c-muted">${ITEMS_SRD.length} oggetti pronti all'uso anche senza Internet</p>
        <div class="form-grid-2" style="gap:8px;">
          <input id="comp-item-q" type="search" class="input-field" placeholder="Cerca spada, pozione, armatura, corda...">
          <select id="comp-item-cat" class="input-field">
            <option value="all">Tutte le categorie</option>
            <option value="combattimento">Armi &amp; Armature</option>
            <option value="consumabile">Pozioni &amp; Consumabili</option>
            <option value="magico">Oggetti Magici</option>
            <option value="zaino">Attrezzatura da Viaggio</option>
          </select>
        </div>
        <div id="comp-item-list" class="stack-xs" style="max-height:54vh;overflow-y:auto;padding-right:4px;"></div>
      </div>
    `);

    document.getElementById('comp-item-q')?.addEventListener('input', (e) => { q = e.target.value.trim(); renderList(); });
    document.getElementById('comp-item-cat')?.addEventListener('change', (e) => { catFilter = e.target.value; renderList(); });
    renderList();
  }

  function openTreasureGeneratorModal() {
    let current = generateTreasure('0-4');

    const renderBody = () => {
      const box = document.getElementById('treasure-gen-result');
      if (!box) return;
      box.innerHTML = `
        <div class="row-between">
          <strong class="t-title-md c-primary">${esc(current.label)}</strong>
          <span class="tag tag-primary-soft t-mono-sm">${current.coins.mo} MO${current.coins.ma ? ` · ${current.coins.ma} MA` : ''}${current.coins.mr ? ` · ${current.coins.mr} MR` : ''}</span>
        </div>
        <div class="stack-xs" style="margin-top:8px;">
          <div class="t-label-sm c-muted">GEMME &amp; OGGETTI D'ARTE</div>
          <div class="row-wrap">${current.gems.map(g => `<span class="pill pill-sm pill-warning">${esc(g)}</span>`).join('') || '<span class="t-body-sm c-muted">Nessuna</span>'}</div>
        </div>
        <div class="stack-xs" style="margin-top:8px;">
          <div class="t-label-sm c-muted">OGGETTI &amp; POZIONI TROVATE</div>
          <div class="row-wrap">${current.items.map(i => `<span class="pill pill-sm pill-primary-soft">${esc(i.name)} (${esc(i.value)})</span>`).join('') || '<span class="t-body-sm c-muted">Solo monete e gemme</span>'}</div>
        </div>
      `;
    };

    openCompDialog('Generatore di Tesori e Bottini', `
      <div class="stack-md">
        <p class="t-body-sm c-muted">Scegli il livello della sfida per generare monete, gemme e oggetti da premiare al gruppo.</p>
        <div class="row-wrap" style="gap:6px;">
          <button type="button" class="chip-filter" data-tier="0-4">Sfida 0–4</button>
          <button type="button" class="chip-filter" data-tier="5-10">Sfida 5–10</button>
          <button type="button" class="chip-filter" data-tier="11-16">Sfida 11–16</button>
          <button type="button" class="chip-filter" data-tier="17+">Sfida 17+</button>
        </div>
        <div id="treasure-gen-result" class="sub-panel stack-xs"></div>
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <button type="button" id="treasure-reroll-btn" class="btn btn-secondary">
            <span class="material-symbols-outlined">casino</span>
            <span>Genera Nuovo</span>
          </button>
          <button type="button" id="treasure-drop-btn" class="btn btn-primary">
            <span class="material-symbols-outlined">redeem</span>
            <span>Distribuisci al Party Live</span>
          </button>
        </div>
      </div>
    `);

    document.querySelectorAll('[data-tier]').forEach(btn => {
      btn.addEventListener('click', () => {
        current = generateTreasure(btn.dataset.tier);
        renderBody();
      });
    });
    document.getElementById('treasure-reroll-btn')?.addEventListener('click', () => {
      current = generateTreasure(current.tier);
      renderBody();
    });
    document.getElementById('treasure-drop-btn')?.addEventListener('click', async () => {
      const lootText = current.summary;
      if (window.GrimorioLive && typeof GrimorioLive.dropLoot === 'function') {
        await GrimorioLive.dropLoot({
          title: `Tesoro ${current.label}`,
          coins: current.coins,
          items: [
            ...current.gems.map(g => ({ name: g, qty: 1, category: 'zaino', value: '', notes: 'Gemma/Tesoro' })),
            ...current.items.map(it => {
              const full = ITEMS_SRD.find(x => x.id === it.id);
              return full ? toCharacterItem(full, 1) : { name: it.name, qty: 1, category: 'zaino', value: it.value || '' };
            })
          ],
          note: lootText
        });
        closeCompDialog();
      } else {
        Grimorio.showToast('Tesoro Generato', lootText, 'diamond', false);
      }
    });
    renderBody();
  }

  window.GrimorioCompendium = {
    SPELLS_SRD,
    ITEMS_SRD,
    SHOP_PRESETS,
    CLASS_TEMPLATES,
    RACE_TEMPLATES,
    calcSuggestedHp,
    buildOptimalStandardArray,
    generateTreasure,
    toCharacterSpell,
    toCharacterItem,
    getShopItems,
    openSpellPickerModal,
    openItemPickerModal,
    openTreasureGeneratorModal
  };
})();
