(function (window, document) {
  'use strict';

  var VENDOR_SCRIPTS = [
    './js/vendor/three.min.js',
    './js/vendor/GLTFLoader.js',
    './js/vendor/DRACOLoader.js'
  ];
  var DRACO_DECODER_PATH = './js/vendor/draco/';

  var TIER_CARD_SPRITE = {
    base: './assets/ui/armory/card_base.webp',
    avanzado: './assets/ui/armory/card_avanzado.webp',
    legendario: './assets/ui/armory/card_legendario.webp'
  };

  var TIER_LABELS = {
    base: 'BASE',
    avanzado: 'AVANZADO',
    legendario: 'LEGENDARIO'
  };

  var STAT_LABELS = [
    { key: 'damage', label: 'DAÑO' },
    { key: 'zoom', label: 'ZOOM' },
    { key: 'velocity', label: 'VEL. CAÑÓN' },
    { key: 'slowMo', label: 'CÁM. LENTA' },
    { key: 'bonus', label: 'PUNT. EXTRA' },
    { key: 'zoomTime', label: 'T. ZOOM' }
  ];

  var screenEl = null;
  var gridEl = null;
  var coinsEl = null;
  var gemsEl = null;
  var backBtn = null;
  var testPackBtn = null;
  var tabEls = [];
  var inspectModalEl = null;
  var inspectBackdropEl = null;
  var inspectCloseBtn = null;
  var inspectCanvasHost = null;
  var inspectStatusEl = null;
  var inspectTitleEl = null;
  var inspectTierEl = null;
  var inspectPowerEl = null;
  var inspectStatsEl = null;
  var zoomInBtn = null;
  var zoomOutBtn = null;

  var currentTab = 'base';
  var currentState = null;
  var currentCallbacks = null;
  var isScreenOpen = false;
  var eventsBound = false;

  // Lazy 3D Inspector state
  var vendorPromise = null;
  var THREE = null;
  var inspectorActive = false;
  var inspectorToken = 0;
  var inspectorRafId = 0;
  var inspRenderer = null;
  var inspScene = null;
  var inspCamera = null;
  var inspPivot = null;
  var inspYaw = 0.45;
  var inspPitch = 0.14;
  var inspTargetYaw = 0.45;
  var inspTargetPitch = 0.14;
  var inspDist = 1.65;
  var inspTargetDist = 1.65;
  var inspPtrId = -1;
  var inspLastX = 0;
  var inspLastY = 0;
  var inspAutoSpin = true;
  var modelProbeCache = {};
  var inspLastMs = 0;
  var inspDt = 0.016;
  var inspDamp = 0.1;

  function formatNumber(n) {
    var val = Math.max(0, Math.floor(Number(n) || 0));
    try {
      return val.toLocaleString('en-US');
    } catch (e) {
      return String(val);
    }
  }

  function escapeHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function audioCall(name) {
    if (window.AudioFX && typeof window.AudioFX[name] === 'function') {
      window.AudioFX[name]();
    }
  }

  function notifyToast(msg) {
    if (currentCallbacks && typeof currentCallbacks.onToast === 'function') {
      currentCallbacks.onToast(msg);
    }
  }

  function notifyStateChange(nextState) {
    currentState = nextState;
    syncHeaderCurrencies();
    if (currentCallbacks && typeof currentCallbacks.onStateChange === 'function') {
      currentCallbacks.onStateChange(currentState);
    }
  }

  function buildAmmoFallbackSvg(ammoId) {
    var tipColor = '#c9883a';
    var caseColor = '#d2aa4e';
    var glowColor = '#9cb4cc';
    if (ammoId === 'punta_hueca') {
      tipColor = '#ff7b4a';
      glowColor = '#ffbd7a';
    } else if (ammoId === 'perforante') {
      tipColor = '#3ad65a';
      caseColor = '#9ea8b2';
      glowColor = '#7dff97';
    } else if (ammoId === 'magnum') {
      tipColor = '#ff4988';
      caseColor = '#f4c855';
      glowColor = '#ffe680';
    }
    return (
      '<svg viewBox="0 0 64 64" width="56" height="56" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<g transform="rotate(-24 24 34)">' +
      '<rect x="16" y="24" width="14" height="28" rx="1.8" fill="' + caseColor + '" stroke="#221908" stroke-width="1.8"/>' +
      '<path d="M17 24L20 14L23 7L26 14L29 24H17Z" fill="' + tipColor + '" stroke="#221908" stroke-width="1.6"/>' +
      '<rect x="14.5" y="50" width="17" height="4" rx="1" fill="#8b6920" stroke="#221908" stroke-width="1.4"/>' +
      '<rect x="19" y="27" width="3" height="20" fill="#ffffff" fill-opacity="0.32"/>' +
      '</g>' +
      '<g transform="rotate(-24 41 32)">' +
      '<rect x="33" y="22" width="14" height="28" rx="1.8" fill="' + caseColor + '" stroke="#221908" stroke-width="1.8"/>' +
      '<path d="M34 22L37 12L40 5L43 12L46 22H34Z" fill="' + tipColor + '" stroke="#221908" stroke-width="1.6"/>' +
      '<rect x="31.5" y="48" width="17" height="4" rx="1" fill="#8b6920" stroke="#221908" stroke-width="1.4"/>' +
      '<circle cx="40" cy="14" r="2.2" fill="' + glowColor + '" fill-opacity="0.7"/>' +
      '</g>' +
      '</svg>'
    );
  }

  function cacheDom() {
    screenEl = document.getElementById('armory-screen');
    gridEl = document.getElementById('armory-grid');
    coinsEl = document.getElementById('armory-coins-val');
    gemsEl = document.getElementById('armory-gems-val');
    backBtn = document.getElementById('btn-armory-back');
    testPackBtn = document.getElementById('btn-armory-test-pack');
    tabEls = Array.prototype.slice.call(document.querySelectorAll('[data-armory-tab]'));

    inspectModalEl = document.getElementById('armory-inspect-modal');
    inspectBackdropEl = document.getElementById('inspect-backdrop');
    inspectCloseBtn = document.getElementById('btn-inspect-close');
    inspectCanvasHost = document.getElementById('armory-3d-canvas');
    inspectStatusEl = document.getElementById('inspect-3d-status');
    inspectTitleEl = document.getElementById('inspect-title');
    inspectTierEl = document.getElementById('inspect-tier');
    inspectPowerEl = document.getElementById('inspect-power');
    inspectStatsEl = document.getElementById('inspect-stats');
    zoomInBtn = document.getElementById('btn-inspect-zoom-in');
    zoomOutBtn = document.getElementById('btn-inspect-zoom-out');
  }

  function syncHeaderCurrencies() {
    if (!currentState) return;
    if (coinsEl) coinsEl.textContent = formatNumber(currentState.coins);
    if (gemsEl) gemsEl.textContent = formatNumber(currentState.gems);
  }

  function syncActiveTabUI() {
    for (var i = 0; i < tabEls.length; i++) {
      var tab = tabEls[i].getAttribute('data-armory-tab');
      tabEls[i].classList.toggle('is-active', tab === currentTab);
    }
  }

  function buildSegmentsHtml(value, levelBonus) {
    var total = Math.max(0, Math.min(8, Math.round(value + levelBonus)));
    var html = '<div class="armory-segs" aria-hidden="true">';
    for (var s = 0; s < 8; s++) {
      html += '<span class="armory-seg' + (s < total ? ' is-on' : '') + '"></span>';
    }
    html += '</div>';
    return html;
  }

  function renderWeaponCard(weapon) {
    var ps = window.PlayerStorage;
    var owned = ps.isWeaponOwned(currentState, weapon.id);
    var equipped = currentState.equippedWeaponId === weapon.id;
    var level = ps.getWeaponLevel(currentState, weapon.id);
    var power = ps.getWeaponPower(currentState, weapon.id);
    var upgCost = ps.getWeaponUpgradeCost(currentState, weapon.id);
    var freeByReserva = weapon.unlockReservaId >= 2 && ps.isReservaUnlockedForWeapon(currentState, weapon);
    var levelBoost = Math.floor((level - 1) / 3);
    var stats = weapon.stats || {};
    var cardBg = TIER_CARD_SPRITE[weapon.tier] || TIER_CARD_SPRITE.base;

    var badgeClass = 'armory-card__badge';
    var badgeText = TIER_LABELS[weapon.tier] || 'BASE';
    if (equipped) {
      badgeClass += ' armory-card__badge--equipped';
      badgeText = 'USANDO';
    } else if (!owned) {
      badgeClass += ' armory-card__badge--locked';
      badgeText = 'BLOQUEADA';
    }

    var lockStrip = '';
    if (!owned) {
      var lockMsg = freeByReserva
        ? ('LISTA EN RESERVA ' + weapon.unlockReservaId + ' • GRATIS')
        : ('🔒 RESERVA ' + weapon.unlockReservaId + ' O 🪙 ' + formatNumber(weapon.unlockCostCoins));
      lockStrip = '<div class="armory-card__lock-strip">' + escapeHtml(lockMsg) + '</div>';
    }

    var statsHtml = '<div class="armory-stats-cols">';
    for (var i = 0; i < STAT_LABELS.length; i++) {
      var st = STAT_LABELS[i];
      statsHtml +=
        '<div class="armory-stat-row">' +
        '<span class="armory-stat-row__k">' + st.label + '</span>' +
        buildSegmentsHtml(stats[st.key] || 3, levelBoost) +
        '</div>';
    }
    statsHtml += '</div>';

    var primaryBtnHtml = '';
    if (!owned) {
      primaryBtnHtml =
        '<button type="button" class="armory-btn armory-btn--unlock" data-action="unlock" data-weapon-id="' + escapeHtml(weapon.id) + '">' +
        (freeByReserva ? 'DESBLOQUEAR' : ('COMPRAR ' + formatNumber(weapon.unlockCostCoins))) +
        '</button>';
    } else if (equipped) {
      if (level >= (weapon.maxLevel || 10)) {
        primaryBtnHtml = '<button type="button" class="armory-btn armory-btn--used" disabled>MÁXIMO</button>';
      } else {
        primaryBtnHtml =
          '<button type="button" class="armory-btn armory-btn--upgrade" data-action="upgrade" data-weapon-id="' + escapeHtml(weapon.id) + '">' +
          'MEJORAR ' + formatNumber(upgCost) +
          '</button>';
      }
    } else {
      primaryBtnHtml =
        '<button type="button" class="armory-btn armory-btn--equip" data-action="equip" data-weapon-id="' + escapeHtml(weapon.id) + '">EQUIPAR</button>';
    }

    var levelLabel = owned ? ('NV ' + level + '/' + (weapon.maxLevel || 10)) : 'SIN ADQUIRIR';
    var cardLabel = owned ? (weapon.cardsOwned + '/' + weapon.cardsRequired) : ('ZOOM ' + escapeHtml(weapon.zoomLabel));

    return (
      '<article class="armory-card armory-card--' + escapeHtml(weapon.tier) + (owned ? '' : ' is-locked') + '">' +
      '<img class="armory-card__bg" src="' + cardBg + '" alt="" aria-hidden="true" draggable="false">' +
      '<div class="armory-card__top">' +
      '<span class="' + badgeClass + '">' + badgeText + '</span>' +
      '<h3 class="armory-card__name">' + escapeHtml(weapon.name) + '</h3>' +
      '<span class="armory-card__power"><strong>' + formatNumber(power) + '</strong><span>POTENCIA</span></span>' +
      '</div>' +
      '<div class="armory-card__stage">' +
      '<img class="armory-card__rifle armory-card__rifle--' + escapeHtml(weapon.id) + '" src="' + escapeHtml(weapon.sprite || './assets/ui/ui_rifle_m40.webp') + '" alt="' + escapeHtml(weapon.name) + '" draggable="false">' +
      lockStrip +
      '</div>' +
      '<div class="armory-card__tray">' +
      statsHtml +
      '<div class="armory-card__actions">' +
      '<div class="armory-lvl-row"><strong>' + levelLabel + '</strong><span>' + cardLabel + '</span></div>' +
      '<div class="armory-btn-pair">' +
      primaryBtnHtml +
      '<button type="button" class="armory-btn armory-btn--info" data-action="inspect" data-weapon-id="' + escapeHtml(weapon.id) + '">INFORMACIÓN</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function renderAmmoCard(ammo) {
    var stock = (currentState.ammoStock && typeof currentState.ammoStock[ammo.id] === 'number')
      ? currentState.ammoStock[ammo.id]
      : 0;
    var equipped = currentState.equippedAmmoId === ammo.id;
    var cardBg = TIER_CARD_SPRITE[ammo.tier] || TIER_CARD_SPRITE.base;

    var badgeClass = 'armory-card__badge' + (equipped ? ' armory-card__badge--equipped' : '');
    var badgeText = equipped ? 'USANDO' : (TIER_LABELS[ammo.tier] || 'BASE');
    var priceText = ammo.packPriceGems > 0
      ? ('COMPRAR x10 • 💎' + ammo.packPriceGems)
      : ('COMPRAR x10 • 🪙' + formatNumber(ammo.packPriceCoins));

    var equipBtnHtml = equipped
      ? '<button type="button" class="armory-btn armory-btn--used" disabled>USANDO</button>'
      : '<button type="button" class="armory-btn armory-btn--equip" data-action="equip-ammo" data-ammo-id="' + escapeHtml(ammo.id) + '">EQUIPAR</button>';

    return (
      '<article class="armory-card armory-card--' + escapeHtml(ammo.tier) + '">' +
      '<img class="armory-card__bg" src="' + cardBg + '" alt="" aria-hidden="true" draggable="false">' +
      '<div class="armory-card__top">' +
      '<span class="' + badgeClass + '">' + badgeText + '</span>' +
      '<h3 class="armory-card__name">' + escapeHtml(ammo.name) + '</h3>' +
      '<span class="armory-card__power"><strong>x' + ammo.damageMult.toFixed(2) + '</strong><span>DAÑO</span></span>' +
      '</div>' +
      '<div class="armory-ammo-stage">' +
      '<div class="armory-ammo-icon-wrap" data-ammo-fallback="' + escapeHtml(ammo.id) + '">' +
      buildAmmoFallbackSvg(ammo.id) +
      '</div>' +
      '<div class="armory-ammo-stock">' +
      '<span class="armory-ammo-stock__k">EN INVENTARIO</span>' +
      '<strong class="armory-ammo-stock__v">x' + stock + '</strong>' +
      '</div>' +
      '</div>' +
      '<div class="armory-card__tray">' +
      '<div class="armory-ammo-bonuses">' +
      '<span>DAÑO: <strong>x' + ammo.damageMult.toFixed(2) + '</strong></span>' +
      '<span>PENETRACIÓN: <strong>x' + ammo.penetration.toFixed(2) + '</strong></span>' +
      '<span>ESTABILIDAD: <strong>+' + Math.round(ammo.stabilityBonus * 100) + '%</strong></span>' +
      '</div>' +
      '<div class="armory-card__actions">' +
      '<div class="armory-btn-pair">' +
      equipBtnHtml +
      '<button type="button" class="armory-btn armory-btn--upgrade" data-action="buy-ammo" data-ammo-id="' + escapeHtml(ammo.id) + '">' + priceText + '</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function renderGrid() {
    if (!gridEl || !currentState) return;
    var html = '';

    if (currentTab === 'municion') {
      var ammoList = window.AMMO_DATA || [];
      for (var a = 0; a < ammoList.length; a++) {
        html += renderAmmoCard(ammoList[a]);
      }
      gridEl.innerHTML = html;
      return;
    }

    var weapons = window.WEAPONS_DATA || [];
    for (var w = 0; w < weapons.length; w++) {
      if (weapons[w].tier === currentTab) {
        html += renderWeaponCard(weapons[w]);
      }
    }
    gridEl.innerHTML = html;
  }

  function onGridClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn || !currentState || !window.PlayerStorage) return;

    var action = btn.getAttribute('data-action');
    var weaponId = btn.getAttribute('data-weapon-id');
    var ammoId = btn.getAttribute('data-ammo-id');
    var ps = window.PlayerStorage;
    var res = null;

    if (action === 'equip' && weaponId) {
      res = ps.equipWeapon(currentState, weaponId);
      if (res.ok) {
        audioCall('playClick');
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('EQUIPADA: ' + ps.getWeapon(weaponId).name);
      } else {
        audioCall('playLocked');
      }
    } else if (action === 'upgrade' && weaponId) {
      res = ps.upgradeWeapon(currentState, weaponId);
      if (res.ok) {
        audioCall('playStartHunt');
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('MEJORADA A NV ' + res.level + ' • POTENCIA ' + res.power);
      } else if (res.reason === 'coins') {
        audioCall('playLocked');
        notifyToast('MONEDAS INSUFICIENTES • COSTO ' + formatNumber(res.cost));
      } else {
        audioCall('playLocked');
      }
    } else if (action === 'unlock' && weaponId) {
      res = ps.unlockWeapon(currentState, weaponId);
      if (res.ok) {
        audioCall('playVictory');
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('¡DESBLOQUEADA: ' + ps.getWeapon(weaponId).name + '!');
      } else if (res.reason === 'coins') {
        audioCall('playLocked');
        notifyToast('MONEDAS INSUFICIENTES • COSTO ' + formatNumber(res.cost));
      } else {
        audioCall('playLocked');
      }
    } else if (action === 'inspect' && weaponId) {
      audioCall('playClick');
      openInspector(ps.getWeapon(weaponId));
    } else if (action === 'equip-ammo' && ammoId) {
      res = ps.equipAmmo(currentState, ammoId);
      if (res.ok) {
        audioCall('playClick');
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('MUNICIÓN EQUIPADA: ' + ps.getAmmo(ammoId).name);
      } else {
        audioCall('playLocked');
        notifyToast('SIN STOCK • COMPRA UN PAQUETE x10');
      }
    } else if (action === 'buy-ammo' && ammoId) {
      res = ps.buyAmmoPack(currentState, ammoId);
      if (res.ok) {
        audioCall('playClick');
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('+' + res.qty + ' ' + ps.getAmmo(ammoId).name);
      } else if (res.reason === 'gems') {
        audioCall('playLocked');
        notifyToast('GEMAS INSUFICIENTES • COSTO ' + res.cost);
      } else if (res.reason === 'coins') {
        audioCall('playLocked');
        notifyToast('MONEDAS INSUFICIENTES • COSTO ' + formatNumber(res.cost));
      } else {
        audioCall('playLocked');
      }
    }
  }

  /* ==========================================================================
     Lazy 3D Weapon Inspector (Zero GPU when closed)
     ========================================================================== */

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-vendor-src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') {
          resolve();
          return;
        }
        existing.addEventListener('load', function () { resolve(); }, { once: true });
        existing.addEventListener('error', function () { reject(new Error('Load failed')); }, { once: true });
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.setAttribute('data-vendor-src', src);
      s.onload = function () { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = function () { reject(new Error('Load failed')); };
      document.head.appendChild(s);
    });
  }

  function ensureThreeVendor() {
    if (window.THREE && typeof window.THREE.GLTFLoader === 'function' && typeof window.THREE.DRACOLoader === 'function') {
      THREE = window.THREE;
      return Promise.resolve(THREE);
    }
    if (vendorPromise) return vendorPromise;
    vendorPromise = loadScriptOnce(VENDOR_SCRIPTS[0])
      .then(function () { return loadScriptOnce(VENDOR_SCRIPTS[1]); })
      .then(function () { return loadScriptOnce(VENDOR_SCRIPTS[2]); })
      .then(function () { THREE = window.THREE; return THREE; })
      .catch(function (err) { vendorPromise = null; throw err; });
    return vendorPromise;
  }

  function buildProceduralInspectorRifle(weapon) {
    var grp = new THREE.Group();
    var id = weapon ? weapon.id : 'm40_hunter';

    var stockHex = 0x5c371d;
    var metalHex = 0x2a313a;
    var scopeScale = 1.0;
    if (id === 'marlin_336') {
      stockHex = 0x733b1b;
      metalHex = 0x3b352f;
      scopeScale = 0.82;
    } else if (id === 'remington_700') {
      stockHex = 0x3a4a38;
      metalHex = 0x232930;
      scopeScale = 1.1;
    } else if (id === 'browning_xbolt') {
      stockHex = 0x2c3038;
      metalHex = 0x8f7948;
      scopeScale = 1.25;
    }

    var stockMat = new THREE.MeshStandardMaterial({ color: stockHex, roughness: 0.65, metalness: 0.08 });
    var steelMat = new THREE.MeshStandardMaterial({ color: metalHex, roughness: 0.34, metalness: 0.82 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x161b20, roughness: 0.45, metalness: 0.7 });
    var brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a640, roughness: 0.28, metalness: 0.88 });

    // Buttstock
    var butt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.068), stockMat);
    butt.position.set(-0.56, -0.055, 0);
    butt.rotation.z = 0.08;
    grp.add(butt);

    // Forend & chassis
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.088, 0.072), stockMat);
    body.position.set(-0.04, -0.015, 0);
    grp.add(body);

    // Receiver
    var receiver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.068, 0.062), steelMat);
    receiver.position.set(-0.05, 0.052, 0);
    grp.add(receiver);

    // Long fluted barrel
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.88, 12), darkMat);
    barrel.rotation.z = Math.PI * 0.5;
    barrel.position.set(0.50, 0.056, 0);
    grp.add(barrel);

    // Muzzle brake on high-tier rifles
    if (id === 'remington_700' || id === 'browning_xbolt') {
      var brake = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.09, 8), brassMat);
      brake.rotation.z = Math.PI * 0.5;
      brake.position.set(0.95, 0.056, 0);
      grp.add(brake);
    }

    // Scope tube + objective bell
    var tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * scopeScale, 0.026 * scopeScale, 0.34, 12), darkMat);
    tube.rotation.z = Math.PI * 0.5;
    tube.position.set(-0.02, 0.132, 0);
    grp.add(tube);

    var bell = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * scopeScale, 0.026 * scopeScale, 0.11, 12), darkMat);
    bell.rotation.z = Math.PI * 0.5;
    bell.position.set(0.18, 0.132, 0);
    grp.add(bell);

    // Scope mounts
    var mount1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.04), steelMat);
    mount1.position.set(-0.10, 0.098, 0);
    grp.add(mount1);
    var mount2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.04), steelMat);
    mount2.position.set(0.05, 0.098, 0);
    grp.add(mount2);

    // Bolt handle knob
    var bolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.09), brassMat);
    bolt.position.set(-0.10, 0.055, 0.045);
    grp.add(bolt);

    return grp;
  }

  function animateInspector(nowMs) {
    if (!inspectorActive || !inspRenderer || !inspScene || !inspCamera) {
      inspectorRafId = 0;
      return;
    }
    inspectorRafId = window.requestAnimationFrame(animateInspector);

    if (inspLastMs === 0) inspLastMs = nowMs;
    inspDt = (nowMs - inspLastMs) * 0.001;
    inspLastMs = nowMs;
    if (inspDt > 0.05) inspDt = 0.05;
    if (inspDt < 0) inspDt = 0;

    if (inspAutoSpin && inspPtrId === -1) {
      inspTargetYaw += inspDt * 0.42;
    }

    inspDamp = 1.0 - Math.pow(0.001, inspDt);
    inspYaw += (inspTargetYaw - inspYaw) * inspDamp;
    inspPitch += (inspTargetPitch - inspPitch) * inspDamp;
    inspDist += (inspTargetDist - inspDist) * inspDamp;

    if (inspPivot) {
      inspPivot.rotation.y = inspYaw;
      inspPivot.rotation.x = inspPitch;
    }
    inspCamera.position.set(0, 0.14, inspDist);
    inspCamera.lookAt(0, 0.03, 0);
    inspRenderer.render(inspScene, inspCamera);
  }

  function disposeInspector() {
    inspectorToken += 1;
    inspectorActive = false;
    inspPtrId = -1;
    if (inspectorRafId) {
      window.cancelAnimationFrame(inspectorRafId);
      inspectorRafId = 0;
    }
    if (inspScene) {
      inspScene.traverse(function (node) {
        if (node.geometry && typeof node.geometry.dispose === 'function') node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) {
            for (var i = 0; i < node.material.length; i++) {
              if (node.material[i] && node.material[i].dispose) node.material[i].dispose();
            }
          } else if (node.material.dispose) {
            node.material.dispose();
          }
        }
      });
    }
    if (inspRenderer) {
      if (inspRenderer.renderLists && inspRenderer.renderLists.dispose) inspRenderer.renderLists.dispose();
      inspRenderer.dispose();
      if (inspRenderer.domElement && inspRenderer.domElement.parentNode) {
        inspRenderer.domElement.parentNode.removeChild(inspRenderer.domElement);
      }
    }
    inspRenderer = null;
    inspScene = null;
    inspCamera = null;
    inspPivot = null;
  }

  async function openInspector(weapon) {
    if (!weapon || !inspectModalEl || !inspectCanvasHost) return;
    disposeInspector();

    var ps = window.PlayerStorage;
    var level = ps.getWeaponLevel(currentState, weapon.id);
    var power = ps.getWeaponPower(currentState, weapon.id);

    if (inspectTitleEl) inspectTitleEl.textContent = weapon.name;
    if (inspectTierEl) inspectTierEl.textContent = TIER_LABELS[weapon.tier] || 'BASE';
    if (inspectPowerEl) inspectPowerEl.textContent = formatNumber(power);
    if (inspectStatusEl) inspectStatusEl.textContent = 'Cargando vista 3D...';
    if (inspectStatsEl) {
      var st = weapon.stats || {};
      inspectStatsEl.innerHTML =
        '<div class="inspect-stat-box"><span>CALIBRE</span><strong>' + escapeHtml(weapon.caliber || '.308 CAL') + '</strong></div>' +
        '<div class="inspect-stat-box"><span>NIVEL</span><strong>' + level + '/' + (weapon.maxLevel || 10) + '</strong></div>' +
        '<div class="inspect-stat-box"><span>ZOOM</span><strong>' + escapeHtml(weapon.zoomLabel) + '</strong></div>' +
        '<div class="inspect-stat-box"><span>ESTABILIDAD</span><strong>' + Math.round((2 - weapon.sway) * 100) + '%</strong></div>' +
        '<div class="inspect-stat-box"><span>DAÑO</span><strong>' + (st.damage || 5) + '/8</strong></div>' +
        '<div class="inspect-stat-box"><span>VEL. CAÑÓN</span><strong>' + (st.velocity || 4) + '/8</strong></div>';
    }

    inspectModalEl.classList.add('is-open');
    inspectModalEl.setAttribute('aria-hidden', 'false');

    var token = ++inspectorToken;
    try {
      await ensureThreeVendor();
    } catch (e) {
      if (token === inspectorToken && inspectStatusEl) inspectStatusEl.textContent = 'Vista 3D no disponible';
      return;
    }
    if (token !== inspectorToken) return;

    var w = Math.max(200, inspectCanvasHost.clientWidth || 440);
    var h = Math.max(120, inspectCanvasHost.clientHeight || 190);

    inspRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    inspRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    inspRenderer.setSize(w, h, false);
    inspRenderer.outputEncoding = THREE.sRGBEncoding;
    inspRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    inspRenderer.toneMappingExposure = 1.12;
    inspectCanvasHost.innerHTML = '';
    inspectCanvasHost.appendChild(inspRenderer.domElement);

    inspScene = new THREE.Scene();
    inspCamera = new THREE.PerspectiveCamera(36, w / h, 0.05, 30);

    // Warm workshop lighting matching Armory atmosphere
    inspScene.add(new THREE.HemisphereLight(0xffeed6, 0x3a3228, 1.15));
    var key = new THREE.DirectionalLight(0xffe9c2, 1.65);
    key.position.set(2.5, 3.0, 2.8);
    inspScene.add(key);
    var rim = new THREE.DirectionalLight(0x88bfff, 0.72);
    rim.position.set(-2.8, 1.4, -2.5);
    inspScene.add(rim);

    inspPivot = new THREE.Group();
    inspScene.add(inspPivot);
    var procRifle = buildProceduralInspectorRifle(weapon);
    inspPivot.add(procRifle);

    var isPortraitInsp = (w / h) < 1.0;
    var baseInspDist = isPortraitInsp ? (1.65 * 1.35) : 1.65;
    inspYaw = 0.28;
    inspTargetYaw = 0.28;
    inspPitch = 0.1;
    inspTargetPitch = 0.1;
    inspDist = baseInspDist;
    inspTargetDist = baseInspDist;
    inspAutoSpin = true;
    inspLastMs = 0;
    inspectorActive = true;

    if (inspectStatusEl) inspectStatusEl.textContent = 'MODELO 3D INTERACTIVO';

    // Load real Crestfield GLB rifle and normalize cleanly
    if (weapon.model && modelProbeCache[weapon.model] !== 'missing') {
      var loader = new THREE.GLTFLoader();
      var draco = null;
      if (typeof THREE.DRACOLoader === 'function') {
        draco = new THREE.DRACOLoader();
        draco.setDecoderPath(DRACO_DECODER_PATH);
        loader.setDRACOLoader(draco);
      }
      loader.load(
        weapon.model,
        function (gltf) {
          if (draco && draco.dispose) draco.dispose();
          modelProbeCache[weapon.model] = 'available';
          if (token !== inspectorToken || !inspPivot || !gltf || !gltf.scene) return;
          var model = gltf.scene;
          model.traverse(function (child) {
            if (!child || !child.isMesh) return;
            if (child.geometry && !child.geometry.attributes.normal) {
              child.geometry.computeVertexNormals();
            }
            var mat = child.material;
            if (mat) {
              var mats = Array.isArray(mat) ? mat : [mat];
              for (var mi = 0; mi < mats.length; mi++) {
                var m = mats[mi];
                if (m && typeof m.roughness === 'number' && !m.roughnessMap) {
                  m.roughness = Math.max(m.roughness, 0.45);
                }
              }
            }
          });

          // Orient longest horizontal axis along X (side-profile)
          var box = new THREE.Box3().setFromObject(model);
          var size = new THREE.Vector3();
          var center = new THREE.Vector3();
          box.getSize(size);
          if (size.z > size.x) {
            model.rotation.y = Math.PI * 0.5;
            model.updateMatrixWorld(true);
            box.setFromObject(model);
            box.getSize(size);
          }

          var horizLen = Math.max(size.x, size.y, size.z);
          if (horizLen > 0.01 && isFinite(horizLen)) {
            model.scale.setScalar(1.35 / horizLen);
            model.updateMatrixWorld(true);
            box.setFromObject(model);
            box.getCenter(center);
            model.position.sub(center);
          }

          inspPivot.remove(procRifle);
          procRifle.traverse(function (n) {
            if (n.geometry && n.geometry.dispose) n.geometry.dispose();
            if (n.material && n.material.dispose) n.material.dispose();
          });
          inspPivot.add(model);
          if (inspectStatusEl) inspectStatusEl.textContent = 'GLB 3D • ' + (weapon.caliber || '');
        },
        undefined,
        function () {
          if (draco && draco.dispose) draco.dispose();
          modelProbeCache[weapon.model] = 'missing';
        }
      );
    }

    inspectorRafId = window.requestAnimationFrame(animateInspector);
  }

  function closeInspector() {
    disposeInspector();
    if (inspectModalEl) {
      inspectModalEl.classList.remove('is-open');
      inspectModalEl.setAttribute('aria-hidden', 'true');
    }
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    if (backBtn) {
      backBtn.addEventListener('click', function () {
        audioCall('playClick');
        close();
      });
    }

    if (testPackBtn) {
      testPackBtn.addEventListener('click', function () {
        if (!window.PlayerStorage || typeof window.PlayerStorage.grantTestPack !== 'function') return;
        var res = window.PlayerStorage.grantTestPack(currentState);
        if (window.AudioFX && typeof window.AudioFX.playScoreTally === 'function') {
          window.AudioFX.playScoreTally();
        } else {
          audioCall('playClick');
        }
        notifyStateChange(res.state);
        renderGrid();
        notifyToast('PACK TEST: +5,000 MONEDAS • RIFLES CRESTFIELD • RESERVA 2 • MUNICIÓN x50');
      });
    }

    for (var i = 0; i < tabEls.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var next = btn.getAttribute('data-armory-tab');
          if (!next || next === currentTab) return;
          audioCall('playClick');
          currentTab = next;
          syncActiveTabUI();
          renderGrid();
        });
      })(tabEls[i]);
    }

    if (gridEl) {
      gridEl.addEventListener('click', onGridClick);
    }

    if (inspectCloseBtn) {
      inspectCloseBtn.addEventListener('click', function () {
        audioCall('playClick');
        closeInspector();
      });
    }
    if (inspectBackdropEl) {
      inspectBackdropEl.addEventListener('click', function () {
        audioCall('playClick');
        closeInspector();
      });
    }
    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', function () {
        audioCall('playClick');
        inspTargetDist = Math.max(0.95, inspTargetDist - 0.25);
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', function () {
        audioCall('playClick');
        var cw = inspectCanvasHost ? (inspectCanvasHost.clientWidth || 1) : 1;
        var ch = inspectCanvasHost ? (inspectCanvasHost.clientHeight || 1) : 1;
        var maxDist = (cw / ch) < 1.0 ? 3.8 : 3.2;
        inspTargetDist = Math.min(maxDist, inspTargetDist + 0.25);
      });
    }

    if (inspectCanvasHost) {
      inspectCanvasHost.addEventListener('pointerdown', function (e) {
        if (!inspectorActive) return;
        inspPtrId = e.pointerId;
        inspLastX = e.clientX;
        inspLastY = e.clientY;
        inspAutoSpin = false;
        if (inspectCanvasHost.setPointerCapture) {
          try { inspectCanvasHost.setPointerCapture(inspPtrId); } catch (err) {}
        }
      });
      inspectCanvasHost.addEventListener('pointermove', function (e) {
        if (!inspectorActive || inspPtrId !== e.pointerId) return;
        var dx = e.clientX - inspLastX;
        var dy = e.clientY - inspLastY;
        inspLastX = e.clientX;
        inspLastY = e.clientY;
        inspTargetYaw += dx * 0.011;
        inspTargetPitch = Math.max(-0.55, Math.min(0.65, inspTargetPitch + dy * 0.008));
      });
      var endDrag = function (e) {
        if (inspPtrId !== e.pointerId) return;
        inspPtrId = -1;
      };
      inspectCanvasHost.addEventListener('pointerup', endDrag);
      inspectCanvasHost.addEventListener('pointercancel', endDrag);
    }
  }

  function open(initialTab, playerState, callbacks) {
    cacheDom();
    if (!screenEl) return;
    bindEvents();

    currentState = playerState || (window.PlayerStorage ? window.PlayerStorage.load() : null);
    currentCallbacks = callbacks || {};

    if (initialTab === 'municion' || initialTab === 'base' || initialTab === 'avanzado' || initialTab === 'legendario') {
      currentTab = initialTab;
    } else {
      var eqW = window.PlayerStorage && currentState ? window.PlayerStorage.getWeapon(currentState.equippedWeaponId) : null;
      currentTab = (eqW && eqW.tier) ? eqW.tier : 'base';
    }

    isScreenOpen = true;
    screenEl.classList.add('is-open');
    screenEl.setAttribute('aria-hidden', 'false');
    syncHeaderCurrencies();
    syncActiveTabUI();
    renderGrid();
  }

  function close() {
    closeInspector();
    isScreenOpen = false;
    if (screenEl) {
      screenEl.classList.remove('is-open');
      screenEl.setAttribute('aria-hidden', 'true');
    }
    if (currentCallbacks && typeof currentCallbacks.onClose === 'function') {
      currentCallbacks.onClose(currentState);
    }
  }

  function refresh(playerState) {
    if (playerState) currentState = playerState;
    if (!isScreenOpen) return;
    syncHeaderCurrencies();
    renderGrid();
  }

  function isOpen() {
    return isScreenOpen;
  }

  window.Armory = {
    open: open,
    close: close,
    refresh: refresh,
    isOpen: isOpen
  };
})(window, document);
