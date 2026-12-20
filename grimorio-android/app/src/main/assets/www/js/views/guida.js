/* ==========================================================================
   GrimorioViewGuida — Android SPA Interactive Guide View
   Delegates to shared GrimorioGuide engine (100% offline).
   ========================================================================== */

(function () {
  'use strict';

  function mount(root) {
    if (!root) return;
    if (window.GrimorioGuide && typeof GrimorioGuide.mount === 'function') {
      GrimorioGuide.mount(root);
    } else {
      root.innerHTML = '<div class="card"><p class="t-body-md c-muted">Guida non disponibile.</p></div>';
    }
  }

  window.GrimorioViewGuida = {
    mount,
    render: mount
  };
})();
