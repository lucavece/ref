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
    { id: 'regia', href: 'index.html', icon: 'podcasts', label: 'Regia Live' },
    { id: 'dm-campagna', href: 'dm-campagna.html', icon: 'castle', label: 'Campagna' },
    { id: 'party', href: 'party.html', icon: 'groups', label: 'Party Live' },
    { id: 'combattimento', href: 'combattimento.html', icon: 'swords', label: 'Battaglia & Mappa' },
    { id: 'dm-incontri', href: 'dm-incontri.html', icon: 'calculate', label: 'Incontri 5e' },
    { id: 'dm-bestiario', href: 'dm-bestiario.html', icon: 'skull', label: 'Bestiario & PNG' },
    { id: 'dm-note', href: 'dm-note.html', icon: 'edit_note', label: 'Note DM' },
    { id: 'scheda', href: 'scheda.html', icon: 'person', label: 'Schede PG' },
    { id: 'sync', href: 'sync.html', icon: 'sync', label: 'Sync Offline' },
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'Backup & Schede' },
    { id: 'guida', href: 'guida.html', icon: 'help', label: 'Guida Interattiva' }
  ]
};
