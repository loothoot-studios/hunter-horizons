'use strict';

window.WEAPONS_DATA = [
  {
    id: 'm40_hunter',
    name: 'M40 HUNTER',
    power: 420,
    zoomLevels: [4, 8],
    zoomLabel: '4x–8x',
    sway: 1.0,
    model: './assets/models/remington_700.glb'
  },
  {
    id: 'marlin_336',
    name: 'MARLIN 336',
    power: 520,
    zoomLevels: [3, 6],
    zoomLabel: '3x–6x',
    sway: 0.85,
    model: './assets/models/marlin_336.glb'
  },
  {
    id: 'remington_700',
    name: 'REMINGTON 700',
    power: 780,
    zoomLevels: [4, 10],
    zoomLabel: '4x–10x',
    sway: 0.72,
    model: './assets/models/remington_700.glb'
  },
  {
    id: 'browning_xbolt',
    name: 'BROWNING X-BOLT',
    power: 1150,
    zoomLevels: [6, 14],
    zoomLabel: '6x–14x',
    sway: 0.58,
    model: './assets/models/browning_xbolt.glb'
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

(function (global) {
  'use strict';

  var SAVE_KEY = 'hunter_horizons_save_v1';

  function createDefaultState() {
    return {
      coins: 1184,
      gems: 31,
      rankPoints: 5,
      equippedWeaponId: 'm40_hunter',
      ammoBasic: 34,
      reservaProgress: { '1': 5 }
    };
  }

  function toFiniteInt(val, fallback, minVal) {
    var num = Number(val);
    if (!isFinite(num)) return fallback;
    var floored = Math.floor(num);
    if (typeof minVal === 'number' && floored < minVal) return minVal;
    return floored;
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

    var weaponId = typeof raw.equippedWeaponId === 'string' && raw.equippedWeaponId
      ? raw.equippedWeaponId
      : def.equippedWeaponId;
    if (!getWeapon(weaponId)) {
      weaponId = def.equippedWeaponId;
    }

    return {
      coins: toFiniteInt(raw.coins, def.coins, 0),
      gems: toFiniteInt(raw.gems, def.gems, 0),
      rankPoints: toFiniteInt(raw.rankPoints, def.rankPoints, 0),
      equippedWeaponId: weaponId,
      ammoBasic: toFiniteInt(raw.ammoBasic, def.ammoBasic, 0),
      reservaProgress: progressMap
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

  function getWeapon(weaponId) {
    var list = global.WEAPONS_DATA || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === weaponId) return list[i];
    }
    return list[0] || null;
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

  function recordHuntResult(state, tour, didWin, roundsSpent) {
    var s = sanitizeState(state);
    var prevUnlockedIds = {};
    var tours = global.TOURS_DATA || [];
    for (var i = 0; i < tours.length; i++) {
      if (s.rankPoints >= (tours[i].unlockRankRequired || 0)) {
        prevUnlockedIds[tours[i].id] = true;
      }
    }

    var spent = toFiniteInt(roundsSpent, 0, 0);
    s.ammoBasic = Math.max(0, s.ammoBasic - spent);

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

    save(s);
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

  global.PlayerStorage = {
    SAVE_KEY: SAVE_KEY,
    createDefaultState: createDefaultState,
    load: load,
    save: save,
    getWeapon: getWeapon,
    syncTours: syncTours,
    recordHuntResult: recordHuntResult
  };
})(typeof window !== 'undefined' ? window : this);
