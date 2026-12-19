/* ==========================================================================
   GrimorioIcons — Offline-Proof Inline SVG Fallback for Material Symbols
   When Google Fonts cannot load (100% offline Wi-Fi LAN), swaps text ligatures
   into crisp vector SVGs so raw tokens like "fo", "wi", "_d" never appear.
   ========================================================================== */

(function () {
  'use strict';

  const PATHS = {
    podcasts: '<circle cx="12" cy="11" r="2"/><path d="M8.5 14.5a5 5 0 1 1 7 0"/><path d="M5.5 17.5a9 9 0 1 1 13 0"/><path d="M12 13v8"/>',
    castle: '<path d="M3 21h18v-9h-3V7h-3V4h-2v3h-2V4H9v3H6v5H3z"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>',
    groups: '<circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 19a6 6 0 0 1 12 0"/><path d="M15 19a4.5 4.5 0 0 1 6 0"/>',
    group_add: '<circle cx="8" cy="8.5" r="3"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="14.5" cy="9" r="2.2"/><path d="M19 11v6m-3-3h6"/>',
    swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/><path d="M11 19l-6-6"/><path d="M8 16l-4 4"/>',
    calculate: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 11h2m4 0h2M8 15h2m4 0h2M8 19h8"/>',
    skull: '<circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><path d="M12 3a8 8 0 0 0-6 13.3V19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2.7A8 8 0 0 0 12 3z"/><path d="M10 21v-3m4 3v-3"/>',
    edit_note: '<path d="M4 6h12M4 10h12M4 14h8"/><path d="m16 14 4-4 2 2-4 4h-2z"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
    person_add: '<circle cx="9" cy="8" r="4"/><path d="M2 20a7 7 0 0 1 14 0"/><path d="M19 8v6m-3-3h6"/>',
    sync: '<path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M3 20v-4h4M21 4v4h-4"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    restart_alt: '<path d="M12 5V2L8 6l4 4V7a5 5 0 1 1-4.9 6"/><path d="M7.1 13A5 5 0 0 0 12 17"/>',
    folder_managed: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    folder_open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H3z"/><path d="M3 10h18l-1.5 8a2 2 0 0 1-2 1.7H6.5a2 2 0 0 1-2-1.7z"/>',
    menu_book: '<path d="M2 5a4 4 0 0 1 4-1h6v16H6a4 4 0 0 0-4 1z"/><path d="M22 5a4 4 0 0 0-4-1h-6v16h6a4 4 0 0 1 4 1z"/>',
    auto_stories: '<path d="M2 5a4 4 0 0 1 4-1h6v16H6a4 4 0 0 0-4 1z"/><path d="M22 5a4 4 0 0 0-4-1h-6v16h6a4 4 0 0 1 4 1z"/><path d="M16 8h3M16 12h3"/>',
    auto_awesome: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 3v3m-1.5-1.5h3M5 17v3m-1.5-1.5h3"/>',
    auto_fix_high: '<path d="m4 20 11-11"/><path d="m14 5 1 2.5L17.5 8.5 15 9.5 14 12l-1-2.5L10.5 8.5 13 7.5z"/><path d="M19 3v2m-1-1h2M6 8v2M5 9h2"/>',
    backpack: '<path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 4h6v2H9z"/><path d="M9 14h6v4H9z"/>',
    inventory_2: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    history_edu: '<path d="M5 4h11a3 3 0 0 1 3 3v13l-4-2-4 2-4-2-3 2V7a3 3 0 0 1 1-3z"/><path d="M8 9h7M8 13h5"/>',
    description: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/>',
    shield_person: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><circle cx="12" cy="10" r="2.2"/><path d="M8.5 16a4 4 0 0 1 7 0"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/>',
    wifi_off: '<path d="M2 2 22 22"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M5 12.5a10 10 0 0 1 5-2.3"/>',
    forum: '<path d="M4 5h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8l-4 3V7a2 2 0 0 1 2-2z"/><path d="M18 9h2a1 1 0 0 1 1 1v9l-3-2h-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    fullscreen_exit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    upload: '<path d="M12 16V4m0 0-5 5m5-5 5 5"/><path d="M4 20h16"/>',
    upload_file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M12 17v-6m0 0-3 3m3-3 3 3"/>',
    download: '<path d="M12 4v12m0 0-5-5m5 5 5-5"/><path d="M4 20h16"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="8" rx="1"/>',
    open_in_new: '<path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    exit_to_app: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/>',
    print: '<path d="M6 9V4h12v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M6 15h12v5H6z"/>',
    volume_up: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a9 9 0 0 1 0 12"/>',
    volume_off: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="m16 9 6 6m0-6-6 6"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h2m3 0h2m3 0h2M7 14h10"/>',
    swap_horiz: '<path d="M4 8h15m0 0-3-3m3 3-3 3"/><path d="M20 16H5m0 0 3-3m-3 3 3 3"/>',
    expand_more: '<path d="m6 9 6 6 6-6"/>',
    chevron_left: '<path d="m15 6-6 6 6 6"/>',
    chevron_right: '<path d="m9 6 6 6-6 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    backspace: '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="m12 9 5 6m0-6-5 6"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6 18.4 18.4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    remove: '<path d="M5 12h14"/>',
    delete: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    edit: '<path d="M4 20h4l11-11-4-4L4 16z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    lock_open: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.5"/>',
    casino: '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/><path d="M12 2v20M3 7l9 5 9-5"/>',
    bedtime: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    wb_sunny: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-2.9-7.1-2.1 2.1M7 17l-2.1 2.1m0-14.2L7 7m10 10 2.1 2.1"/>',
    light_mode: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-2.9-7.1-2.1 2.1M7 17l-2.1 2.1m0-14.2L7 7m10 10 2.1 2.1"/>',
    upgrade: '<path d="M12 17V5m0 0-5 5m5-5 5 5"/><path d="M5 20h14"/>',
    visibility: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    visibility_off: '<path d="M3 3 21 21"/><path d="M10.6 10.6a3 3 0 0 0 4.2 4.2"/><path d="M6.5 6.8C4 8.5 2 12 2 12s4 7 10 7c2 0 3.8-.6 5.3-1.6"/>',
    open_with: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
    grid_view: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    flare: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
    bolt: '<polygon points="13,2 4,14 11,14 10,22 20,10 13,10"/>',
    local_fire_department: '<path d="M12 2c1.5 3.2 5 5.2 5 10a5 5 0 1 1-10 0c0-2.1.8-3.8 2-5.2.1 1.6.9 2.7 2 3.2-.5-2.8-.2-5.4 1-8z"/>',
    forest: '<path d="M9 17V9l-4 5h8l-4-5zm0 0v4M16 17v-6l-3.5 4.5h7L16 11zm0 0v4M6 21h12"/>',
    hardware: '<path d="M14 4H8L5 7h4v4l4 0V8l3 2V4z"/><path d="M10 11v9h3v-9"/>',
    crown: '<path d="M3 18h18l-1-10-4.5 4L12 6l-3.5 6L4 8z"/><path d="M4 20h16"/>',
    favorite: '<path d="M12 20.5s-7.5-4.7-7.5-10A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 7.5 3.3c0 5.3-7.5 10-7.5 10z"/>',
    heart_broken: '<path d="M12 20.5s-7.5-4.7-7.5-10A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 7.5 3.3c0 5.3-7.5 10-7.5 10z"/><path d="m12 7.5-2 4 3 1.5-1.5 4"/>',
    local_drink: '<path d="M5 3h14l-2 17a2 2 0 0 1-2 1H9a2 2 0 0 1-2-1z"/><path d="M6 9h12"/>',
    monetization_on: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c0-1.1-1.1-2-2.5-2s-2.5.9-2.5 2 1 1.7 2.5 2 2.5.9 2.5 2-1.1 2-2.5 2-2.5-.9-2.5-2"/><path d="M12 6v1.5m0 9V18"/>',
    psychology_alt: '<circle cx="12" cy="10" r="6"/><path d="M10.5 8.8a1.7 1.7 0 0 1 3.2.7c0 1.2-1.7 1.5-1.7 2.5m0 2h.01"/><path d="M9 16v3a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-3"/>',
    photo_camera: '<path d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="14" r="3.5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-6 6-2.5-2.5L3 19"/>',
    map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    straighten: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v4m4-4v3m4-3v4m4-4v3"/>',
    location_searching: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
    tune: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="17" r="2" fill="currentColor"/>',
    apps: '<rect x="4" y="4" width="4" height="4" fill="currentColor"/><rect x="10" y="4" width="4" height="4" fill="currentColor"/><rect x="16" y="4" width="4" height="4" fill="currentColor"/><rect x="4" y="10" width="4" height="4" fill="currentColor"/><rect x="10" y="10" width="4" height="4" fill="currentColor"/><rect x="16" y="10" width="4" height="4" fill="currentColor"/><rect x="4" y="16" width="4" height="4" fill="currentColor"/><rect x="10" y="16" width="4" height="4" fill="currentColor"/><rect x="16" y="16" width="4" height="4" fill="currentColor"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    more_vert: '<circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9m-3 0v3m-3-3v2"/>',
    badge: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2"/><path d="M14 10h4m-4 4h4"/>',
    qr_code_2: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM19 17h2v4h-4v-2"/>',
    qr_code_scanner: '<path d="M3 8V4a1 1 0 0 1 1-1h4M16 3h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4M16 21h4a1 1 0 0 0 1-1v-4"/><rect x="7" y="7" width="4" height="4"/><rect x="13" y="7" width="4" height="4"/><rect x="7" y="13" width="4" height="4"/><path d="M13 13h4v4h-4z"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    check_circle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    warning: '<path d="M12 3 2 20h20z"/><path d="M12 10v4m0 3h.01"/>',
    error: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6"/>',
    content_copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5"/><path d="M14 11a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="14" cy="9" r="1.2" fill="currentColor"/><circle cx="16" cy="13" r="1.2" fill="currentColor"/>',
    skip_next: '<polygon points="5,5 15,12 5,19"/><path d="M18 5v14"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    play_arrow: '<polygon points="7,5 19,12 7,19"/>',
    front_hand: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4m0-5a1.5 1.5 0 0 1 3 0v5m0-4a1.5 1.5 0 0 1 3 0v5m0-2a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-12 0v-4a1.5 1.5 0 0 1 3 0"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.1-2.3 3.4m0 3.3h.01"/>',
    arrow_back: '<path d="M19 12H5m0 0 6-6m-6 6 6 6"/>',
    arrow_forward: '<path d="M5 12h14m0 0-6-6m6 6-6 6"/>',
    trending_up: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    trending_down: '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
    local_bar: '<path d="M4 4h16l-7 8v7h4v2H7v-2h4v-7z"/>',
    emoji_events: '<path d="M6 4h12v5a6 6 0 0 1-12 0z"/><path d="M12 15v5M8 20h8M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3"/>',
    star: '<polygon points="12,3 14.9,8.9 21.4,9.8 16.7,14.4 17.8,20.9 12,17.8 6.2,20.9 7.3,14.4 2.6,9.8 9.1,8.9"/>',
    stars: '<polygon points="12,3 14.9,8.9 21.4,9.8 16.7,14.4 17.8,20.9 12,17.8 6.2,20.9 7.3,14.4 2.6,9.8 9.1,8.9"/>',
    campaign: '<path d="M3 11v2h3l7 4V7L6 11z"/><path d="M16 9a4 4 0 0 1 0 6"/>',
    sort: '<path d="M4 7h16M4 12h11M4 17h6"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    card_giftcard: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 13h18"/><path d="M12 8C9 8 7 6.5 7 5a2 2 0 0 1 4 0c0 1.5 1 3 1 3zm0 0c3 0 5-1.5 5-3a2 2 0 0 0-4 0c0 1.5 1 3 1 3z"/>',
    storefront: '<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/>',
    shopping_cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 11h10.8l2-8H6.2"/>',
    poll: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 17v-5M12 17V7M16 17v-8"/>',
    hourglass_top: '<path d="M6 3h12M6 21h12"/><path d="M7 3v4l5 5 5-5V3"/><path d="M7 21v-4l5-5 5 5v4"/>',
    swap_calls: '<path d="M6 17V9a3 3 0 0 1 6 0v6a3 3 0 0 0 6 0V7"/><path d="m15 10 3-3 3 3"/><circle cx="6" cy="19" r="1.5"/>',
    door_front: '<path d="M5 21h14"/><path d="M7 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><circle cx="14" cy="12" r="1" fill="currentColor"/>',
    terrain: '<path d="m2 19 6.5-10 4.5 6 3-4 6 8z"/>',
    zoom_in: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
    zoom_out: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
    assignment: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="M9 10h6M9 14h6M9 18h4"/>',
    diamond: '<polygon points="6,4 18,4 22,10 12,21 2,10"/><path d="M2 10h20M12 21 8.5 10 12 4l3.5 6z"/>',
    redeem: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 13h18"/><path d="M12 8C9 8 7 6.5 7 5a2 2 0 0 1 4 0c0 1.5 1 3 1 3zm0 0c3 0 5-1.5 5-3a2 2 0 0 0-4 0c0 1.5 1 3 1 3z"/>',
    photo_size_select_large: '<rect x="3" y="11" width="10" height="10" rx="1.5"/><path d="M7 7V5a2 2 0 0 1 2-2h2M15 3h4a2 2 0 0 1 2 2v4M21 13v2a2 2 0 0 1-2 2h-2"/>',
    auto_fix_normal: '<path d="m4 20 11-11"/><path d="m14 5 1 2.5L17.5 8.5 15 9.5 14 12l-1-2.5L10.5 8.5 13 7.5z"/>'
  };

  const DEFAULT_PATH = '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/>';

  let fallbackActive = false;
  let observer = null;

  function makeSvg(iconName) {
    const body = PATHS[iconName] || DEFAULT_PATH;
    return `<svg class="grimorio-svg-icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function replaceElement(el) {
    if (!el || !el.classList || !el.classList.contains('material-symbols-outlined')) return;
    // If an SVG is already mounted and there is no stray text token, leave it intact.
    if (el.querySelector('svg')) {
      el.dataset.svgReady = '1';
      return;
    }
    const name = (el.textContent || '').trim();
    if (!name || !/^[a-z0-9_]+$/.test(name)) return;
    el.dataset.iconName = name;
    el.dataset.svgReady = '1';
    el.innerHTML = makeSvg(name);
    el.classList.add('icon-svg-fallback');
  }

  function sweep(root = document) {
    if (!fallbackActive || !root || !root.querySelectorAll) return;
    if (root.classList && root.classList.contains('material-symbols-outlined')) {
      replaceElement(root);
    }
    root.querySelectorAll('.material-symbols-outlined').forEach(replaceElement);
  }

  function isMaterialFontLoaded() {
    try {
      if (!document.body) return false;
      const probe = document.createElement('span');
      probe.textContent = 'forum';
      probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;font-family:"Material Symbols Outlined",monospace;font-size:24px;line-height:1;letter-spacing:normal;white-space:nowrap;';
      document.body.appendChild(probe);
      const w = probe.getBoundingClientRect().width;
      probe.remove();
      return w > 0 && w <= 32;
    } catch { return false; }
  }

  function activateFallback() {
    if (fallbackActive) { sweep(document); return; }
    fallbackActive = true;
    document.documentElement.classList.add('grimorio-offline-icons');
    sweep(document);
    if (!observer && typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver((muts) => {
        muts.forEach(m => {
          if (m.type === 'characterData') {
            const p = m.target && m.target.parentElement;
            if (p && p.classList && p.classList.contains('material-symbols-outlined')) replaceElement(p);
            return;
          }
          if (m.target && m.target.nodeType === 1 && m.target.classList && m.target.classList.contains('material-symbols-outlined')) {
            replaceElement(m.target);
          }
          m.addedNodes.forEach(node => {
            if (node.nodeType === 3) {
              const p = node.parentElement;
              if (p && p.classList && p.classList.contains('material-symbols-outlined')) replaceElement(p);
              return;
            }
            if (node.nodeType !== 1) return;
            if (node.classList && node.classList.contains('material-symbols-outlined')) replaceElement(node);
            else if (node.querySelectorAll) sweep(node);
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  function init() {
    const check = () => {
      if (!isMaterialFontLoaded()) activateFallback();
    };
    const schedule = () => {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => setTimeout(check, 60));
      }
      setTimeout(check, 220);
      setTimeout(check, 600);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', schedule, { once: true });
    } else {
      schedule();
    }
  }

  window.GrimorioIcons = {
    init,
    sweep,
    replaceElement,
    activateFallback,
    isFallbackActive: () => fallbackActive,
    makeSvg
  };
  init();
})();
