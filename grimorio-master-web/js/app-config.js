/* ==========================================================================
   Grimorio Master Web — App Configuration (Role Locked: master)
   ========================================================================== */
window.GRIMORIO_APP = {
  role: 'master',
  appName: 'Grimorio Master',
  dbName: 'GrimorioMasterDB',
  otherAppUrl: '../grimorio-player-web/index.html',
  playerJoinPath: '../grimorio-player-web/sessione.html',
  pages: {
    regia: 'index.html',
    'dm-campagna': 'dm-campagna.html',
    party: 'party.html',
    combattimento: 'combattimento.html',
    'dm-incontri': 'dm-incontri.html',
    'dm-bestiario': 'dm-bestiario.html',
    'dm-note': 'dm-note.html',
    scheda: 'scheda.html',
    incantesimi: 'incantesimi.html',
    inventario: 'inventario.html',
    diario: 'diario.html',
    sync: 'sync.html',
    archivio: 'archivio.html',
    guida: 'guida.html'
  },
  nav: [
    { id: 'regia', href: 'index.html', icon: 'podcasts', label: 'Regia del Tavolo' },
    { id: 'dm-campagna', href: 'dm-campagna.html', icon: 'castle', label: 'Campagna' },
    { id: 'party', href: 'party.html', icon: 'groups', label: 'Gruppo (Party)' },
    { id: 'combattimento', href: 'combattimento.html', icon: 'swords', label: 'Battaglia & Mappa' },
    { id: 'dm-incontri', href: 'dm-incontri.html', icon: 'calculate', label: 'Prepara Scontri' },
    { id: 'dm-bestiario', href: 'dm-bestiario.html', icon: 'skull', label: 'Mostri & PNG' },
    { id: 'dm-note', href: 'dm-note.html', icon: 'edit_note', label: 'Note Segrete DM' },
    { id: 'scheda', href: 'scheda.html', icon: 'person', label: 'Schede Eroi' },
    { id: 'sync', href: 'sync.html', icon: 'sync', label: 'Scambio Offline' },
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Archivio & Backup' },
    { id: 'guida', href: 'guida.html', icon: 'help', label: 'Guida Semplice' }
  ]
};
