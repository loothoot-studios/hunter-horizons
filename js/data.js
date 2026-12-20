'use strict';

window.WEAPONS_DATA = [
  {
    id: 'm40_hunter',
    tier: 'base',
    name: 'M40 HUNTER',
    caliber: '.308 CAL',
    defaultUnlocked: true,
    unlockReservaId: 1,
    unlockCostCoins: 0,
    basePower: 420,
    power: 420,
    powerPerLevel: 35,
    upgradeCost: 250,
    upgradeCostStep: 125,
    maxLevel: 10,
    cardsOwned: 20,
    cardsRequired: 25,
    zoomLevels: [4, 8],
    zoomLabel: '4x–8x',
    sway: 1.0,
    stats: { damage: 5, velocity: 4, bonus: 3, zoom: 5, slowMo: 3, zoomTime: 5 },
    sprite: './assets/ui/ui_rifle_m40.webp',
    customSprite: './assets/ui/weapons/m40_hunter.webp',
    model: './assets/models/Crestfield_M86.glb'
  },
  {
    id: 'marlin_336',
    tier: 'base',
    name: 'CRESTFIELD L-49',
    caliber: '.30-30 PALANCA',
    defaultUnlocked: false,
    unlockReservaId: 1,
    unlockCostCoins: 600,
    basePower: 540,
    power: 540,
    powerPerLevel: 45,
    upgradeCost: 350,
    upgradeCostStep: 175,
    maxLevel: 10,
    cardsOwned: 12,
    cardsRequired: 20,
    zoomLevels: [3, 6],
    zoomLabel: '3x–6x',
    sway: 0.85,
    stats: { damage: 5, velocity: 5, bonus: 4, zoom: 4, slowMo: 4, zoomTime: 6 },
    sprite: './assets/ui/ui_rifle_m40.webp',
    customSprite: './assets/ui/weapons/marlin_336.webp',
    model: './assets/models/Crestfield_L-49.glb'
  },
  {
    id: 'remington_700',
    tier: 'avanzado',
    name: 'CRESTFIELD M86',
    caliber: '.308 CERROJO',
    defaultUnlocked: false,
    unlockReservaId: 2,
    unlockCostCoins: 1200,
    basePower: 800,
    power: 800,
    powerPerLevel: 65,
    upgradeCost: 550,
    upgradeCostStep: 250,
    maxLevel: 10,
    cardsOwned: 8,
    cardsRequired: 20,
    zoomLevels: [4, 10],
    zoomLabel: '4x–10x',
    sway: 0.72,
    stats: { damage: 6, velocity: 6, bonus: 5, zoom: 6, slowMo: 5, zoomTime: 6 },
    sprite: './assets/ui/ui_rifle_m40.webp',
    customSprite: './assets/ui/weapons/remington_700.webp',
    model: './assets/models/Crestfield_M86.glb'
  },
  {
    id: 'browning_xbolt',
    tier: 'legendario',
    name: 'CRESTFIELD LR-300',
    caliber: '.300 MAG',
    defaultUnlocked: false,
    unlockReservaId: 3,
    unlockCostCoins: 2800,
    basePower: 1150,
    power: 1150,
    powerPerLevel: 95,
    upgradeCost: 900,
    upgradeCostStep: 400,
    maxLevel: 10,
    cardsOwned: 4,
    cardsRequired: 15,
    zoomLevels: [6, 14],
    zoomLabel: '6x–14x',
    sway: 0.58,
    stats: { damage: 8, velocity: 7, bonus: 7, zoom: 8, slowMo: 6, zoomTime: 7 },
    sprite: './assets/ui/ui_rifle_m40.webp',
    customSprite: './assets/ui/weapons/browning_xbolt.webp',
    model: './assets/models/Crestfield_LR-300.glb'
  }
];

window.AMMO_DATA = [
  {
    id: 'basica',
    name: 'BÁSICA',
    tier: 'base',
    damageMult: 1.0,
    penetration: 1.0,
    stabilityBonus: 0,
    packQty: 10,
    packPriceCoins: 120,
    packPriceGems: 0,
    sprite: './assets/ui/ammo/ammo_basica.webp'
  },
  {
    id: 'punta_hueca',
    name: 'PUNTA HUECA',
    tier: 'base',
    damageMult: 1.25,
    penetration: 1.1,
    stabilityBonus: 0.05,
    packQty: 10,
    packPriceCoins: 260,
    packPriceGems: 0,
    sprite: './assets/ui/ammo/ammo_punta_hueca.webp'
  },
  {
    id: 'perforante',
    name: 'PERFORANTE',
    tier: 'avanzado',
    damageMult: 1.45,
    penetration: 1.35,
    stabilityBonus: 0.10,
    packQty: 10,
    packPriceCoins: 480,
    packPriceGems: 0,
    sprite: './assets/ui/ammo/ammo_perforante.webp'
  },
  {
    id: 'magnum',
    name: 'MAGNUM .300',
    tier: 'legendario',
    damageMult: 1.75,
    penetration: 1.6,
    stabilityBonus: 0.15,
    packQty: 10,
    packPriceCoins: 0,
    packPriceGems: 5,
    sprite: './assets/ui/ammo/ammo_magnum.webp'
  }
];

window.TOURS_DATA = [
  {
    id: 1,
    title: 'RESERVA 1',
    image: './assets/cards/tour_01.webp',
    biomeLabel: 'Valle Alpino',
    themeColors: {
      frameLight: '#6fc94b',
      frameMid: '#367d26',
      frameDark: '#1b4414',
      tabBg: '#2e6d20',
      tabDark: '#173911',
      skyTop: '#13291b',
      skyMid: '#2a5634',
      groundDark: '#0c1910'
    },
    win: '5',
    progress: 5,
    maxProgress: 25,
    lose: '-2',
    prize: '150',
    prizeCoins: 150,
    unlocked: true,
    entryFee: 75,
    unlockRankRequired: 0,
    unlockRemaining: 0
  },
  {
    id: 2,
    title: 'RESERVA 2',
    image: './assets/cards/tour_02.webp',
    biomeLabel: 'Bosque de Coníferas',
    themeColors: {
      frameLight: '#3eb3be',
      frameMid: '#1e6e7a',
      frameDark: '#0e3a42',
      tabBg: '#195f6a',
      tabDark: '#0b2f36',
      skyTop: '#0c222b',
      skyMid: '#1b4956',
      groundDark: '#07151b'
    },
    win: '8',
    progress: 0,
    maxProgress: 60,
    lose: '-4',
    prize: '350',
    prizeCoins: 350,
    unlocked: false,
    entryFee: 175,
    unlockRankRequired: 10,
    unlockRemaining: 10
  },
  {
    id: 3,
    title: 'RESERVA 3',
    image: './assets/cards/tour_03.webp',
    biomeLabel: 'Colinas Boreales',
    themeColors: {
      frameLight: '#657ae0',
      frameMid: '#34469c',
      frameDark: '#192359',
      tabBg: '#2c3d8a',
      tabDark: '#141d4a',
      skyTop: '#111636',
      skyMid: '#283573',
      groundDark: '#090c21'
    },
    win: '12',
    progress: 0,
    maxProgress: 110,
    lose: '-6',
    prize: '750',
    prizeCoins: 750,
    unlocked: false,
    entryFee: 375,
    unlockRankRequired: 40,
    unlockRemaining: 40
  },
  {
    id: 4,
    title: 'RESERVA 4',
    image: './assets/cards/tour_04.webp',
    biomeLabel: 'Llanura de Niebla',
    themeColors: {
      frameLight: '#8eb88a',
      frameMid: '#4d7a4b',
      frameDark: '#264227',
      tabBg: '#436c42',
      tabDark: '#1f3720',
      skyTop: '#18261a',
      skyMid: '#3b563c',
      groundDark: '#0e1710'
    },
    win: '16',
    progress: 0,
    maxProgress: 160,
    lose: '-9',
    prize: '2.5k',
    prizeCoins: 2500,
    unlocked: false,
    entryFee: 1200,
    unlockRankRequired: 100,
    unlockRemaining: 100
  },
  {
    id: 5,
    title: 'RESERVA 5',
    image: './assets/cards/tour_05.webp',
    biomeLabel: 'Lago Glacial',
    themeColors: {
      frameLight: '#4b95e8',
      frameMid: '#1e559e',
      frameDark: '#0d2b57',
      tabBg: '#1a4a8a',
      tabDark: '#0a2247',
      skyTop: '#0a1b36',
      skyMid: '#183e75',
      groundDark: '#061021'
    },
    win: '20',
    progress: 0,
    maxProgress: 250,
    lose: '-12',
    prize: '8k',
    prizeCoins: 8000,
    unlocked: false,
    entryFee: 4000,
    unlockRankRequired: 200,
    unlockRemaining: 200
  },
  {
    id: 6,
    title: 'RESERVA 6',
    image: './assets/cards/tour_06.webp',
    biomeLabel: 'Sabana Seca',
    themeColors: {
      frameLight: '#dfa055',
      frameMid: '#9b5d22',
      frameDark: '#542e0c',
      tabBg: '#874f1b',
      tabDark: '#452408',
      skyTop: '#2e1b0b',
      skyMid: '#6b431d',
      groundDark: '#1a0f05'
    },
    win: '24',
    progress: 0,
    maxProgress: 350,
    lose: '-16',
    prize: '25k',
    prizeCoins: 25000,
    unlocked: false,
    entryFee: 12500,
    unlockRankRequired: 380,
    unlockRemaining: 380
  },
  {
    id: 7,
    title: 'RESERVA 7',
    image: './assets/cards/tour_07.webp',
    biomeLabel: 'Cañón Rojizo',
    themeColors: {
      frameLight: '#c96a4e',
      frameMid: '#823522',
      frameDark: '#47180d',
      tabBg: '#702c1c',
      tabDark: '#381209',
      skyTop: '#2b100b',
      skyMid: '#63281d',
      groundDark: '#170805'
    },
    win: '28',
    progress: 0,
    maxProgress: 500,
    lose: '-22',
    prize: '80k',
    prizeCoins: 80000,
    unlocked: false,
    entryFee: 40000,
    unlockRankRequired: 620,
    unlockRemaining: 620
  },
  {
    id: 8,
    title: 'RESERVA 8',
    image: './assets/cards/tour_08.webp',
    biomeLabel: 'Selva Alta',
    themeColors: {
      frameLight: '#9eb84c',
      frameMid: '#5b7021',
      frameDark: '#2e3b0d',
      tabBg: '#4e611a',
      tabDark: '#253009',
      skyTop: '#1a2109',
      skyMid: '#3f4f18',
      groundDark: '#0f1405'
    },
    win: '32',
    progress: 0,
    maxProgress: 650,
    lose: '-28',
    prize: '250k',
    prizeCoins: 250000,
    unlocked: false,
    entryFee: 125000,
    unlockRankRequired: 980,
    unlockRemaining: 980
  },
  {
    id: 9,
    title: 'RESERVA 9',
    image: './assets/cards/tour_09.webp',
    biomeLabel: 'Cumbre Nevada',
    themeColors: {
      frameLight: '#7698b8',
      frameMid: '#3b5875',
      frameDark: '#1b2c3d',
      tabBg: '#314b66',
      tabDark: '#152333',
      skyTop: '#111c29',
      skyMid: '#2c445c',
      groundDark: '#091017'
    },
    win: '36',
    progress: 0,
    maxProgress: 850,
    lose: '-34',
    prize: '750k',
    prizeCoins: 750000,
    unlocked: false,
    entryFee: 375000,
    unlockRankRequired: 1450,
    unlockRemaining: 1450
  },
  {
    id: 10,
    title: 'RESERVA 10',
    image: './assets/cards/tour_10.webp',
    biomeLabel: 'Pantano Ancestral',
    themeColors: {
      frameLight: '#3eb584',
      frameMid: '#196b4b',
      frameDark: '#093826',
      tabBg: '#14593e',
      tabDark: '#072b1d',
      skyTop: '#082117',
      skyMid: '#164d37',
      groundDark: '#04120c'
    },
    win: '40',
    progress: 0,
    maxProgress: 1050,
    lose: '-40',
    prize: '2.5M',
    prizeCoins: 2500000,
    unlocked: false,
    entryFee: 1250000,
    unlockRankRequired: 2100,
    unlockRemaining: 2100
  },
  {
    id: 11,
    title: 'RESERVA 11',
    image: './assets/cards/tour_11.webp',
    biomeLabel: 'Tundra Ártica',
    themeColors: {
      frameLight: '#9cc2e3',
      frameMid: '#537da3',
      frameDark: '#26415c',
      tabBg: '#466e91',
      tabDark: '#1d354d',
      skyTop: '#192a3d',
      skyMid: '#3f6387',
      groundDark: '#0d1721'
    },
    win: '45',
    progress: 0,
    maxProgress: 1250,
    lose: '-46',
    prize: '7.5M',
    prizeCoins: 7500000,
    unlocked: false,
    entryFee: 3750000,
    unlockRankRequired: 2950,
    unlockRemaining: 2950
  },
  {
    id: 12,
    title: 'RESERVA 12',
    image: './assets/cards/tour_12.webp',
    biomeLabel: 'Reserva Legendaria',
    themeColors: {
      frameLight: '#ebbc4e',
      frameMid: '#9c6d16',
      frameDark: '#4f3406',
      tabBg: '#855c11',
      tabDark: '#402a04',
      skyTop: '#291c05',
      skyMid: '#664810',
      groundDark: '#140e02'
    },
    win: '50',
    progress: 0,
    maxProgress: 1500,
    lose: '-52',
    prize: '25M',
    prizeCoins: 25000000,
    unlocked: false,
    entryFee: 12500000,
    unlockRankRequired: 3950,
    unlockRemaining: 3950
  }
];

(function attachReservaPrey(tours) {
  var DEER_PRESET = {
    preyId: 'red_deer',
    preyName: 'CIERVO ROJO',
    preyModel: './assets/models/red_deer.glb',
    targetHeight: 1.85,
    trotSpeed: 4.2,
    gallopSpeed: 9.8,
    baseKillScore: 220
  };
  var WOLF_PRESET = {
    preyId: 'gray_wolf',
    preyName: 'LOBO GRIS',
    preyModel: './assets/models/gray_wolf.glb',
    targetHeight: 0.85,
    trotSpeed: 5.4,
    gallopSpeed: 12.2,
    baseKillScore: 280
  };

  for (var i = 0; i < tours.length; i++) {
    var t = tours[i];
    var isWolf = (t.id === 2) || (t.id > 2 && t.id % 2 === 0);
    var p = isWolf ? WOLF_PRESET : DEER_PRESET;
    var tierBonus = Math.max(0, t.id - (isWolf ? 2 : 1)) * 20;
    t.preyId = p.preyId;
    t.preyName = p.preyName;
    t.preyModel = p.preyModel;
    t.targetHeight = p.targetHeight;
    t.trotSpeed = p.trotSpeed;
    t.gallopSpeed = p.gallopSpeed;
    t.baseKillScore = p.baseKillScore + tierBonus;
  }
})(window.TOURS_DATA);

window.RESERVAS_DATA = window.TOURS_DATA;

(function (global) {
  'use strict';

  var SAVE_KEY = 'hunter_horizons_save_v1';

  function createDefaultState() {
    return {
      coins: 1184,
      gems: 31,
      rankPoints: 5,
      equippedWeaponId: 'm40_hunter',
      ownedWeapons: ['m40_hunter'],
      weaponLevels: { m40_hunter: 1 },
      equippedAmmoId: 'basica',
      ammoStock: {
        basica: 34,
        punta_hueca: 10,
        perforante: 0,
        magnum: 0
      },
      ammoBasic: 34,
      reservaProgress: { '1': 5 },
      graphicsQuality: 'original'
    };
  }

  function toFiniteInt(val, fallback, minVal) {
    var num = Number(val);
    if (!isFinite(num)) return fallback;
    var floored = Math.floor(num);
    if (typeof minVal === 'number' && floored < minVal) return minVal;
    return floored;
  }

  function getWeapon(weaponId) {
    var list = global.WEAPONS_DATA || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === weaponId) return list[i];
    }
    return list[0] || null;
  }

  function getWeaponExact(weaponId) {
    var list = global.WEAPONS_DATA || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === weaponId) return list[i];
    }
    return null;
  }

  function getAmmo(ammoId) {
    var list = global.AMMO_DATA || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ammoId) return list[i];
    }
    return list[0] || null;
  }

  function getAmmoExact(ammoId) {
    var list = global.AMMO_DATA || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ammoId) return list[i];
    }
    return null;
  }

  function sanitizeState(raw) {
    var def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;

    var progressMap = {};
    if (raw.reservaProgress && typeof raw.reservaProgress === 'object') {
      var keys = Object.keys(raw.reservaProgress);
      for (var i = 0; i < keys.length; i++) {
        var k = String(keys[i]);
        progressMap[k] = toFiniteInt(raw.reservaProgress[k], 0, 0);
      }
    }
    if (typeof progressMap['1'] !== 'number') {
      progressMap['1'] = def.reservaProgress['1'];
    }

    // Owned weapons (ensure starter m40_hunter is always owned)
    var ownedSet = { m40_hunter: true };
    if (Array.isArray(raw.ownedWeapons)) {
      for (var ow = 0; ow < raw.ownedWeapons.length; ow++) {
        var owId = String(raw.ownedWeapons[ow]);
        if (getWeaponExact(owId)) ownedSet[owId] = true;
      }
    }
    var ownedList = Object.keys(ownedSet);

    // Weapon levels
    var levelMap = {};
    var weapons = global.WEAPONS_DATA || [];
    for (var wi = 0; wi < weapons.length; wi++) {
      var w = weapons[wi];
      var maxL = w.maxLevel || 10;
      var rawLvl = raw.weaponLevels && typeof raw.weaponLevels === 'object'
        ? raw.weaponLevels[w.id]
        : 1;
      var lvl = toFiniteInt(rawLvl, 1, 1);
      levelMap[w.id] = lvl > maxL ? maxL : lvl;
    }

    // Equipped weapon must be owned
    var weaponId = typeof raw.equippedWeaponId === 'string' && ownedSet[raw.equippedWeaponId]
      ? raw.equippedWeaponId
      : def.equippedWeaponId;

    // Ammo stock migration (preserve legacy ammoBasic if ammoStock absent)
    var stockMap = {};
    var ammoList = global.AMMO_DATA || [];
    var hasAmmoStockObj = raw.ammoStock && typeof raw.ammoStock === 'object';
    for (var ai = 0; ai < ammoList.length; ai++) {
      var a = ammoList[ai];
      var fallbackQty = def.ammoStock[a.id] || 0;
      if (a.id === 'basica' && !hasAmmoStockObj && typeof raw.ammoBasic === 'number') {
        stockMap[a.id] = toFiniteInt(raw.ammoBasic, fallbackQty, 0);
      } else if (hasAmmoStockObj && typeof raw.ammoStock[a.id] !== 'undefined') {
        stockMap[a.id] = toFiniteInt(raw.ammoStock[a.id], fallbackQty, 0);
      } else {
        stockMap[a.id] = fallbackQty;
      }
    }

    var equippedAmmo = typeof raw.equippedAmmoId === 'string' && getAmmoExact(raw.equippedAmmoId)
      ? raw.equippedAmmoId
      : def.equippedAmmoId;

    var validQualities = { original: true, alta: true, fluido: true };
    var gfxQuality = (typeof raw.graphicsQuality === 'string' && validQualities[raw.graphicsQuality])
      ? raw.graphicsQuality
      : def.graphicsQuality;

    return {
      coins: toFiniteInt(raw.coins, def.coins, 0),
      gems: toFiniteInt(raw.gems, def.gems, 0),
      rankPoints: toFiniteInt(raw.rankPoints, def.rankPoints, 0),
      equippedWeaponId: weaponId,
      ownedWeapons: ownedList,
      weaponLevels: levelMap,
      equippedAmmoId: equippedAmmo,
      ammoStock: stockMap,
      ammoBasic: stockMap.basica,
      reservaProgress: progressMap,
      graphicsQuality: gfxQuality
    };
  }

  function load() {
    try {
      if (typeof global.localStorage !== 'undefined') {
        var rawStr = global.localStorage.getItem(SAVE_KEY);
        if (rawStr) {
          return sanitizeState(JSON.parse(rawStr));
        }
      }
    } catch (e) {
      // Ignore storage errors
    }
    return createDefaultState();
  }

  function save(state) {
    var clean = sanitizeState(state);
    try {
      if (typeof global.localStorage !== 'undefined') {
        global.localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
      }
    } catch (e) {
      // Ignore storage quota/privacy errors
    }
    return clean;
  }

  function getWeaponLevel(state, weaponId) {
    var s = state && state.weaponLevels ? state : load();
    var id = typeof state === 'string' ? state : weaponId;
    if (typeof state === 'string') s = load();
    var w = getWeaponExact(id);
    if (!w) return 1;
    var lvl = s.weaponLevels && s.weaponLevels[id] ? s.weaponLevels[id] : 1;
    return toFiniteInt(lvl, 1, 1);
  }

  function getWeaponPower(state, weaponId) {
    var s = state;
    var id = weaponId;
    if (typeof state === 'string') {
      id = state;
      s = load();
    }
    var w = getWeapon(id);
    if (!w) return 420;
    var lvl = getWeaponLevel(s, w.id);
    var base = typeof w.basePower === 'number' ? w.basePower : (w.power || 420);
    var perLvl = typeof w.powerPerLevel === 'number' ? w.powerPerLevel : 35;
    return base + (lvl - 1) * perLvl;
  }

  function getWeaponUpgradeCost(state, weaponId) {
    var s = state;
    var id = weaponId;
    if (typeof state === 'string') {
      id = state;
      s = load();
    }
    var w = getWeapon(id);
    if (!w) return 250;
    var lvl = getWeaponLevel(s, w.id);
    var baseCost = typeof w.upgradeCost === 'number' ? w.upgradeCost : 250;
    var step = typeof w.upgradeCostStep === 'number' ? w.upgradeCostStep : 125;
    return baseCost + (lvl - 1) * step;
  }

  function isWeaponOwned(state, weaponId) {
    var s = state;
    var id = weaponId;
    if (typeof state === 'string') {
      id = state;
      s = load();
    }
    if (!s || !Array.isArray(s.ownedWeapons)) return id === 'm40_hunter';
    return s.ownedWeapons.indexOf(id) !== -1;
  }

  function equipWeapon(state, weaponId) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var id = typeof state === 'string' ? state : weaponId;
    if (!isWeaponOwned(s, id)) {
      return { ok: false, reason: 'locked', state: s };
    }
    s.equippedWeaponId = id;
    s = save(s);
    return { ok: true, state: s };
  }

  function isReservaUnlockedForWeapon(state, weapon) {
    if (!weapon || typeof weapon.unlockReservaId !== 'number') return false;
    var tours = global.TOURS_DATA || [];
    for (var i = 0; i < tours.length; i++) {
      if (tours[i].id === weapon.unlockReservaId) {
        return state.rankPoints >= (tours[i].unlockRankRequired || 0);
      }
    }
    return false;
  }

  function unlockWeapon(state, weaponId) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var id = typeof state === 'string' ? state : weaponId;
    var w = getWeaponExact(id);
    if (!w) return { ok: false, reason: 'not_found', state: s };
    if (isWeaponOwned(s, id)) return { ok: true, alreadyOwned: true, state: s };

    var cost = toFiniteInt(w.unlockCostCoins, 0, 0);
    var freeByReserva = w.unlockReservaId >= 2 && isReservaUnlockedForWeapon(s, w);

    if (!freeByReserva) {
      if (s.coins < cost) {
        return { ok: false, reason: 'coins', cost: cost, state: s };
      }
      s.coins -= cost;
    }

    s.ownedWeapons.push(id);
    s.weaponLevels[id] = s.weaponLevels[id] || 1;
    s.equippedWeaponId = id;
    s = save(s);
    return { ok: true, freeByReserva: freeByReserva, cost: freeByReserva ? 0 : cost, state: s };
  }

  function upgradeWeapon(state, weaponId) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var id = typeof state === 'string' ? state : weaponId;
    var w = getWeaponExact(id);
    if (!w) return { ok: false, reason: 'not_found', state: s };
    if (!isWeaponOwned(s, id)) return { ok: false, reason: 'locked', state: s };

    var lvl = getWeaponLevel(s, id);
    var maxL = w.maxLevel || 10;
    if (lvl >= maxL) return { ok: false, reason: 'max_level', state: s };

    var cost = getWeaponUpgradeCost(s, id);
    if (s.coins < cost) return { ok: false, reason: 'coins', cost: cost, state: s };

    s.coins -= cost;
    s.weaponLevels[id] = lvl + 1;
    s = save(s);
    return { ok: true, level: lvl + 1, power: getWeaponPower(s, id), cost: cost, state: s };
  }

  function equipAmmo(state, ammoId) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var id = typeof state === 'string' ? state : ammoId;
    var a = getAmmoExact(id);
    if (!a) return { ok: false, reason: 'not_found', state: s };
    var stock = s.ammoStock[id] || 0;
    if (stock <= 0) return { ok: false, reason: 'empty', state: s };
    s.equippedAmmoId = id;
    s = save(s);
    return { ok: true, state: s };
  }

  function buyAmmoPack(state, ammoId) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var id = typeof state === 'string' ? state : ammoId;
    var a = getAmmoExact(id);
    if (!a) return { ok: false, reason: 'not_found', state: s };

    var qty = toFiniteInt(a.packQty, 10, 1);
    var gemPrice = toFiniteInt(a.packPriceGems, 0, 0);
    var coinPrice = toFiniteInt(a.packPriceCoins, 0, 0);

    if (gemPrice > 0) {
      if (s.gems < gemPrice) return { ok: false, reason: 'gems', cost: gemPrice, state: s };
      s.gems -= gemPrice;
    } else if (coinPrice > 0) {
      if (s.coins < coinPrice) return { ok: false, reason: 'coins', cost: coinPrice, state: s };
      s.coins -= coinPrice;
    }

    s.ammoStock[id] = (s.ammoStock[id] || 0) + qty;
    s.ammoBasic = s.ammoStock.basica;
    s = save(s);
    return { ok: true, qty: qty, stock: s.ammoStock[id], state: s };
  }

  function syncTours(state) {
    var tours = global.TOURS_DATA || [];
    var rank = state ? toFiniteInt(state.rankPoints, 5, 0) : 5;
    var prog = (state && state.reservaProgress) ? state.reservaProgress : { '1': 5 };

    for (var i = 0; i < tours.length; i++) {
      var t = tours[i];
      var req = typeof t.unlockRankRequired === 'number' ? t.unlockRankRequired : 0;
      t.unlocked = rank >= req;
      t.unlockRemaining = Math.max(0, req - rank);

      var curP = toFiniteInt(prog[String(t.id)], 0, 0);
      var maxP = typeof t.maxProgress === 'number' && t.maxProgress > 0 ? t.maxProgress : 1;
      t.progress = Math.max(0, Math.min(maxP, curP));
    }
    return tours;
  }

  function recordHuntResult(state, tour, didWin, roundsSpent, ammoIdUsed) {
    var s = sanitizeState(state);
    var prevUnlockedIds = {};
    var tours = global.TOURS_DATA || [];
    for (var i = 0; i < tours.length; i++) {
      if (s.rankPoints >= (tours[i].unlockRankRequired || 0)) {
        prevUnlockedIds[tours[i].id] = true;
      }
    }

    var spent = toFiniteInt(roundsSpent, 0, 0);
    var usedAmmo = ammoIdUsed && getAmmoExact(ammoIdUsed) ? ammoIdUsed : s.equippedAmmoId;
    if (!getAmmoExact(usedAmmo)) usedAmmo = 'basica';
    s.ammoStock[usedAmmo] = Math.max(0, (s.ammoStock[usedAmmo] || 0) - spent);
    s.ammoBasic = s.ammoStock.basica;
    if (s.ammoStock[s.equippedAmmoId] <= 0 && s.ammoStock.basica > 0) {
      s.equippedAmmoId = 'basica';
    }

    var winPts = tour ? Math.abs(parseInt(tour.win, 10) || 5) : 5;
    var losePts = tour ? Math.abs(parseInt(tour.lose, 10) || 2) : 2;
    var coinsDelta = 0;
    var rankDelta = 0;

    if (didWin) {
      coinsDelta = tour && typeof tour.prizeCoins === 'number' ? tour.prizeCoins : 150;
      rankDelta = winPts;
      s.coins += coinsDelta;
      s.rankPoints += rankDelta;
      if (tour) {
        var tid = String(tour.id);
        var cur = toFiniteInt(s.reservaProgress[tid], 0, 0);
        var maxP = tour.maxProgress || 25;
        s.reservaProgress[tid] = Math.min(maxP, cur + winPts);
      }
    } else {
      rankDelta = -losePts;
      s.rankPoints = Math.max(0, s.rankPoints - losePts);
    }

    s = save(s);
    syncTours(s);

    var newlyUnlocked = [];
    for (var j = 0; j < tours.length; j++) {
      if (!prevUnlockedIds[tours[j].id] && tours[j].unlocked) {
        newlyUnlocked.push(tours[j].title);
      }
    }

    return {
      state: s,
      coinsDelta: coinsDelta,
      rankDelta: rankDelta,
      newlyUnlocked: newlyUnlocked
    };
  }

  function setGraphicsQuality(state, quality) {
    var s = typeof state === 'string' ? load() : sanitizeState(state);
    var q = typeof state === 'string' ? state : quality;
    var valid = { original: true, alta: true, fluido: true };
    s.graphicsQuality = (typeof q === 'string' && valid[q]) ? q : 'original';
    s = save(s);
    return { ok: true, quality: s.graphicsQuality, state: s };
  }

  function grantTestPack(state) {
    var s = state ? sanitizeState(state) : load();
    s.coins += 5000;
    s.gems += 20;
    s.rankPoints = Math.max(s.rankPoints, 15);

    var allWeapons = ['m40_hunter', 'marlin_336', 'remington_700', 'browning_xbolt'];
    for (var i = 0; i < allWeapons.length; i++) {
      var wid = allWeapons[i];
      if (s.ownedWeapons.indexOf(wid) === -1) {
        s.ownedWeapons.push(wid);
      }
      if (!s.weaponLevels[wid]) {
        s.weaponLevels[wid] = 1;
      }
    }

    var allAmmo = ['basica', 'punta_hueca', 'perforante', 'magnum'];
    for (var j = 0; j < allAmmo.length; j++) {
      var aid = allAmmo[j];
      s.ammoStock[aid] = Math.max(s.ammoStock[aid] || 0, 50);
    }
    s.ammoBasic = s.ammoStock.basica;

    s = save(s);
    syncTours(s);
    return { ok: true, state: s };
  }

  global.PlayerStorage = {
    SAVE_KEY: SAVE_KEY,
    createDefaultState: createDefaultState,
    load: load,
    save: save,
    getWeapon: getWeapon,
    getAmmo: getAmmo,
    getWeaponLevel: getWeaponLevel,
    getWeaponPower: getWeaponPower,
    getWeaponUpgradeCost: getWeaponUpgradeCost,
    isWeaponOwned: isWeaponOwned,
    isReservaUnlockedForWeapon: isReservaUnlockedForWeapon,
    equipWeapon: equipWeapon,
    unlockWeapon: unlockWeapon,
    upgradeWeapon: upgradeWeapon,
    equipAmmo: equipAmmo,
    buyAmmoPack: buyAmmoPack,
    syncTours: syncTours,
    recordHuntResult: recordHuntResult,
    setGraphicsQuality: setGraphicsQuality,
    grantTestPack: grantTestPack
  };
})(typeof window !== 'undefined' ? window : this);
