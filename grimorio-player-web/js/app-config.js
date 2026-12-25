/* ==========================================================================
   Grimorio Player Web — App Configuration (Role Locked: player, Zero DM code)
   ========================================================================== */
window.GRIMORIO_APP = {
  role: 'player',
  appName: 'Grimorio Player',
  dbName: 'GrimorioPlayerDB',
  otherAppUrl: '../grimorio-master-web/index.html',
  pages: {
    scheda: 'index.html',
    sessione: 'sessione.html',
    incantesimi: 'incantesimi.html',
    inventario: 'inventario.html',
    diario: 'diario.html',
    sync: 'sync.html',
    archivio: 'archivio.html',
    guida: 'guida.html'
  },
  nav: [
    { id: 'scheda', href: 'index.html', icon: 'person', label: 'Il mio Eroe' },
    { id: 'sessione', href: 'sessione.html', icon: 'shield', label: 'Tavolo Live' },
    { id: 'incantesimi', href: 'incantesimi.html', icon: 'auto_awesome', label: 'Incantesimi' },
    { id: 'inventario', href: 'inventario.html', icon: 'backpack', label: 'Zaino & Monete' },
    { id: 'diario', href: 'diario.html', icon: 'history_edu', label: 'Diario & Indizi' },
    { id: 'sync', href: 'sync.html', icon: 'sync', label: 'Scambio Offline' },
    { id: 'archivio', href: 'archivio.html', icon: 'folder_managed', label: 'I miei Eroi' },
    { id: 'guida', href: 'guida.html', icon: 'help', label: 'Guida Semplice' }
  ]
};
