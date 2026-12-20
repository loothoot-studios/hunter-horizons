(function (window, document) {
  'use strict';

  var VENDOR_SCRIPTS = [
    './js/vendor/three.min.js',
    './js/vendor/GLTFLoader.js',
    './js/vendor/DRACOLoader.js'
  ];
  var DRACO_DECODER_PATH = './js/vendor/draco/';
  var DEER_GLB_URL = './assets/models/red_deer.glb';

  var TOTAL_ROUNDS = 3;
  var SHOTS_PER_ROUND = 3;
  var HIP_FOV = 56.0;
  var HIP_FOV_LANDSCAPE = 56.0;
  var HIP_FOV_PORTRAIT = 58.0;
  var isPortraitAspect = false;
  var activeHipFov = HIP_FOV_LANDSCAPE;
  var rifleBaseX = 0.38;
  var rifleBaseY = -0.33;
  var rifleBaseZ = -0.60;
  var rifleBaseRotY = 0.06;
  var BOLT_COOLDOWN = 0.95;
  var CALM_ALERT_TIME = 14.0;
  var FOCUS_DRAIN_RATE = 0.16;
  var FOCUS_RECOVER_RATE = 0.28;
  var ORANGE_SEG_LEN = 256.0;
  var HEIGHT_GRID = 97;
  var WORLD_SIZE = 180.0;
  var HALF_WORLD = WORLD_SIZE * 0.5;

  var RIVAL_NAMES = ['Guest24568', 'Cazador841', 'RangerMX', 'LoboSur92', 'SombraV7'];

  var QUALITY_ORDER = ['original', 'alta', 'fluido'];
  var QUALITY_PRESETS = {
    original: {
      id: 'original',
      label: 'CALIDAD: ORIGINAL',
      pixelRatio: 1.5,
      shadows: true,
      grassCount: 1800,
      shrubCount: 180,
      deciduousTrees: 58,
      distantConifers: 46
    },
    alta: {
      id: 'alta',
      label: 'CALIDAD: ALTA',
      pixelRatio: 1.25,
      shadows: true,
      grassCount: 1000,
      shrubCount: 110,
      deciduousTrees: 44,
      distantConifers: 34
    },
    fluido: {
      id: 'fluido',
      label: 'CALIDAD: FLUIDO',
      pixelRatio: 1.0,
      shadows: false,
      grassCount: 450,
      shrubCount: 55,
      deciduousTrees: 30,
      distantConifers: 24
    }
  };

  // 4 Fixed Woodland Vantage Spots (tight 34m–56m clearing corridors for crisp mobile target readability)
  var SPOTS = [
    {
      id: 0,
      name: 'LADERA DEL PINAR',
      camX: 0,
      camZ: 36,
      eyeHeight: 2.15,
      yawOffset: 0.0,
      yawRange: 0.72,
      pitchMin: -0.28,
      pitchMax: 0.34,
      sunPos: [48, 38, -28],
      fogColor: 0x9fb2a8,
      entry: [-22, -6],
      mid: [0, -11],
      escape: [25, -14],
      trailAxis: 'ridge',
      heroBoulder: [-11, -3],
      heroLog: [10, 8]
    },
    {
      id: 1,
      name: 'CLARO DE LA ROCA',
      camX: -14,
      camZ: 28,
      eyeHeight: 2.05,
      yawOffset: -0.28,
      yawRange: 0.74,
      pitchMin: -0.32,
      pitchMax: 0.28,
      sunPos: [-46, 36, -24],
      fogColor: 0x9fb2a8,
      entry: [18, 2],
      mid: [-1, -10],
      escape: [-23, -19],
      trailAxis: 'meadow',
      heroBoulder: [2, -12],
      heroLog: [-8, 1]
    },
    {
      id: 2,
      name: 'SENDERO DEL BOSQUE',
      camX: 12,
      camZ: 38,
      eyeHeight: 2.55,
      yawOffset: 0.22,
      yawRange: 0.68,
      pitchMin: -0.36,
      pitchMax: 0.26,
      sunPos: [40, 42, -18],
      fogColor: 0x9fb2a8,
      entry: [-19, -2],
      mid: [3, -10],
      escape: [26, -16],
      trailAxis: 'corridor',
      heroBoulder: [15, -4],
      heroLog: [-4, 10]
    },
    {
      id: 3,
      name: 'PRADERA ALTA',
      camX: 4,
      camZ: 33,
      eyeHeight: 2.25,
      yawOffset: 0.08,
      yawRange: 0.76,
      pitchMin: -0.30,
      pitchMax: 0.30,
      sunPos: [-52, 34, -34],
      fogColor: 0x9fb2a8,
      entry: [23, -8],
      mid: [1, -11],
      escape: [-24, -13],
      trailAxis: 'high',
      heroBoulder: [-12, -5],
      heroLog: [14, 3]
    }
  ];

  // Remember previous match spot so every new match picks a different vantage point
  var lastSpotIndex = -1;

  // Lazy vendor loader & GLB caches
  var vendorPromise = null;
  var preyProbeCache = {};
  var weaponProbeCache = {};
  var gaitUniforms = {
    uGaitPhase: { value: 0.0 },
    uGaitAmp: { value: 0.0 },
    uMinY: { value: -1.0 },
    uModelHeight: { value: 2.0 },
    uMinZ: { value: -0.8 },
    uModelLength: { value: 1.6 }
  };
  var windUniforms = {
    uWindTime: { value: 0.0 }
  };
  var currentQualityId = 'original';
  var worldStats = {
    grassInstances: 0,
    shrubInstances: 0,
    deciduousTrees: 0,
    leafCardInstances: 0,
    coniferInstances: 0
  };

  // Active match state
  var isActive = false;
  var isEnding = false;
  var sessionToken = 0;
  var rafId = 0;
  var lastTimeMs = 0;
  var phase = 'intro'; // intro | active | killcam | xray | escaped | finished
  var phaseTimer = 0;

  var currentSpot = SPOTS[0];
  var currentReserva = null;
  var currentWeapon = null;
  var currentWeaponPower = 420;
  var currentAmmo = null;
  var currentPlayerState = null;
  var currentCallbacks = null;

  var roundIndex = 1;
  var rivalName = 'Guest24568';
  var playerTotalScore = 0;
  var rivalTotalScore = 0;
  var shotsLeftRound = SHOTS_PER_ROUND;
  var totalRoundsSpent = 0;
  var ammoPoolSnapshot = 34;
  var preyBagged = 0;
  var bestZoneRank = 0;
  var bestZoneLabel = '—';
  var maxDistanceMeters = 0;
  var deerWoundedThisRound = false;
  var lastRoundShotCount = 0;
  var pendingEndMatch = false;

  // Last lethal shot data for Kill Cam & X-Ray breakdown
  var lastShotZone = 'vitals';
  var lastShotDist = 48;
  var lastShotPrec = 92;
  var lastShotOffset = 0.14;
  var lastShotKillPts = 320;
  var lastShotPrecPts = 96;
  var lastShotTotal = 416;
  var lastShotOneShot = true;

  // Camera & weapon feel
  var baseCamX = 0;
  var baseCamY = 8;
  var baseCamZ = 46;
  var yaw = 0;
  var pitch = -0.05;
  var minYaw = -0.7;
  var maxYaw = 0.7;
  var minPitch = -0.3;
  var maxPitch = 0.3;
  var currentFov = HIP_FOV;
  var targetFov = HIP_FOV;
  var isScoped = false;
  var zoomIndex = 0;
  var focusCharge = 1.0;
  var recoilPitch = 0;
  var recoilKick = 0;
  var shakeIntensity = 0;
  var swayTime = 0;
  var boltTimer = 0;
  var boltSoundPending = false;
  var boltSoundTimer = 0;
  var muzzleFlashTimer = 0;
  var traceTimer = 0;
  var hitmarkerTimer = 0;
  var rangeUpdateTimer = 0;
  var roundCalmTimer = CALM_ALERT_TIME;
  var drawCallCount = 0;

  // DOM refs
  var screenEl = null;
  var canvasWrapEl = null;
  var aimPadEl = null;
  var loadingEl = null;
  var loadingTitleEl = null;
  var loadingSubEl = null;
  var turnBannerEl = null;
  var turnKickerEl = null;
  var turnMainEl = null;
  var turnSubEl = null;
  var scopeZoomBtn = null;
  var orangeSegEls = [];
  var killcamHudEl = null;
  var killcamPrecEl = null;
  var killcamTitleEl = null;
  var xrayModalEl = null;
  var xrayBigTotalEl = null;
  var xrayBadgeEl = null;
  var xrayPreyNameEl = null;
  var xrayDeerGrpEl = null;
  var xrayWolfGrpEl = null;
  var xrayOrganEl = null;
  var xrayBulletLineEl = null;
  var xrayImpactDotEl = null;
  var xrayAccEl = null;
  var xrayOffsetEl = null;
  var xrayKillPtsEl = null;
  var xrayPrecPtsEl = null;
  var xrayTotalPtsEl = null;
  var playerScoreEl = null;
  var rivalScoreEl = null;
  var rivalNameEl = null;
  var rivalStatusEl = null;
  var roundLabelEl = null;
  var rangeEl = null;
  var spotNameEl = null;
  var ammoEl = null;
  var pipsEl = null;
  var weaponBadgeEl = null;
  var scopeBtn = null;
  var fireBtn = null;
  var fireCdEl = null;
  var exitBtn = null;
  var qualityBtn = null;
  var hitmarkerEl = null;

  // Three.js scene objects
  var THREE = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var sunLight = null;
  var worldRoot = null;
  var terrainMesh = null;
  var preyShadowMesh = null;
  var rifleGroup = null;
  var boltHandleMesh = null;
  var muzzleFlashMesh = null;
  var bulletTraceLine = null;
  var bulletTracePos = null;
  var bulletTraceAttr = null;
  var bulletTraceMat = null;
  var texturesToDispose = [];
  var worldTexturesToDispose = [];

  // Single active deer rig per round
  var deer = null;
  var hitboxMeshes = [];
  var hitArrayScratch = [];
  var hitArrayVisualScratch = [];

  // Heightfield cache
  var hfData = null;
  var hfInvStep = (HEIGHT_GRID - 1) / WORLD_SIZE;

  // Pointer aiming state
  var activePointerId = -1;
  var lastPtrX = 0;
  var lastPtrY = 0;
  var listenersBound = false;

  // Pre-allocated math objects (STRICTLY ZERO allocations inside rAF)
  var scratchRaycaster = null;
  var scratchDir = null;
  var scratchOrigin = null;
  var scratchNdc = null;
  var scratchEuler = null;
  var scratchForward = null;
  var scratchMuzzleWorld = null;
  var scratchShotEnd = null;
  var scratchCamGoal = null;
  var scratchLookAt = null;
  var scratchLocalHit = null;
  var scratchHeadWorld = null;
  var scratchVitalWorld = null;
  var scratchToPoint = null;
  var dtRaw = 0.016;
  var dtSim = 0.016;
  var timeScale = 1.0;
  var swayScale = 1.0;
  var swayX = 0;
  var swayY = 0;
  var fovLerp = 0.1;
  var camFinalYaw = 0;
  var camFinalPitch = 0;
  var rifleBobX = 0;
  var rifleBobY = 0;
  var boltSlide = 0;
  var dx = 0;
  var dz = 0;
  var distSq = 0;
  var distVal = 0;
  var targetYawVal = 0;
  var yawDiff = 0;
  var moveX = 0;
  var moveZ = 0;
  var legSwing = 0;
  var bestHit = null;
  var bestHitPriority = 0;
  var iIdx = 0;
  var curHit = null;
  var curObj = null;
  var curZone = '';
  var curZonePriority = 0;
  var segFrac = 0;
  var segIdx = 0;
  var offsetVal = 0;
  var focusActive = false;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hash2(ix, iz) {
    var n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function noise2(x, z) {
    var ix = Math.floor(x);
    var iz = Math.floor(z);
    var fx = x - ix;
    var fz = z - iz;
    var ux = fx * fx * (3.0 - 2.0 * fx);
    var uz = fz * fz * (3.0 - 2.0 * fz);
    var a = hash2(ix, iz);
    var b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1);
    var d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function pointToSegDist(px, pz, ax, az, bx, bz) {
    var abx = bx - ax;
    var abz = bz - az;
    var lenSq = abx * abx + abz * abz;
    if (lenSq < 0.001) return Math.sqrt((px - ax) * (px - ax) + (pz - az) * (pz - az));
    var t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
    var cx = ax + abx * t;
    var cz = az + abz * t;
    return Math.sqrt((px - cx) * (px - cx) + (pz - cz) * (pz - cz));
  }

  function sampleAnalyticalHeight(x, z, spot) {
    var h = 0.0;
    var n1 = (noise2(x * 0.032 + spot.id * 4.1, z * 0.032 - spot.id * 2.7) - 0.5) * 6.5;
    var n2 = (noise2(x * 0.095 - 3.3, z * 0.095 + 1.9) - 0.5) * 1.4;
    if (spot.id === 0) {
      // Ladera del Pinar: gentle uphill toward -Z
      h = Math.max(0, (46 - z) * 0.14) + n1 * 0.65 + n2;
    } else if (spot.id === 1) {
      // Claro de la Roca: sunlit bowl meadow
      h = 1.2 + Math.pow(Math.min(1, Math.sqrt(x * x + (z + 8) * (z + 8)) / 68), 2) * 8.5 + n1 * 0.55 + n2 * 0.7;
    } else if (spot.id === 2) {
      // Sendero del Bosque: slight down-slope from hunter ridge
      h = Math.max(0, (z + 32) * 0.095) + Math.abs(x) * 0.075 + n1 * 0.55 + n2;
    } else {
      // Pradera Alta: rolling elevated meadow
      h = 3.5 + Math.sin(x * 0.045) * 2.4 + Math.cos(z * 0.04) * 2.1 + n1 * 0.6 + n2;
    }
    return h;
  }

  function getTerrainHeight(x, z) {
    if (!hfData) return 0;
    var fx = (x + HALF_WORLD) * hfInvStep;
    var fz = (z + HALF_WORLD) * hfInvStep;
    if (fx < 0) fx = 0;
    else if (fx > HEIGHT_GRID - 1.001) fx = HEIGHT_GRID - 1.001;
    if (fz < 0) fz = 0;
    else if (fz > HEIGHT_GRID - 1.001) fz = HEIGHT_GRID - 1.001;
    var ix = fx | 0;
    var iz = fz | 0;
    var tx = fx - ix;
    var tz = fz - iz;
    var row0 = iz * HEIGHT_GRID + ix;
    var row1 = row0 + HEIGHT_GRID;
    var h00 = hfData[row0];
    var h10 = hfData[row0 + 1];
    var h01 = hfData[row1];
    var h11 = hfData[row1 + 1];
    return (h00 + (h10 - h00) * tx) + ((h01 + (h11 - h01) * tx) - (h00 + (h10 - h00) * tx)) * tz;
  }

  // Procedural PBR Canvas Textures (matte natural tones — zero neon)
  function getQualityPreset() {
    return QUALITY_PRESETS[currentQualityId] || QUALITY_PRESETS.original;
  }

  function registerWorldTex(tex) {
    worldTexturesToDispose.push(tex);
    return tex;
  }

  function disposeWorldRoot() {
    if (worldRoot) {
      if (scene) scene.remove(worldRoot);
      worldRoot.traverse(function (node) {
        if (node.geometry && node.geometry.dispose) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) {
            for (var i = 0; i < node.material.length; i++) disposeMaterial(node.material[i]);
          } else disposeMaterial(node.material);
        }
      });
      worldRoot = null;
      terrainMesh = null;
    }
    for (var wt = 0; wt < worldTexturesToDispose.length; wt++) {
      if (worldTexturesToDispose[wt] && worldTexturesToDispose[wt].dispose) {
        worldTexturesToDispose[wt].dispose();
      }
    }
    worldTexturesToDispose = [];
  }

  // Deterministic pseudo-random helper for repeatable organic foliage
  function seededRand(seed) {
    var x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  // 1024x1024 composite ground canvas texture mapped 1:1 over terrain + dirt trail + contact AO
  function createCompositeGroundTexture(spot, aoProps) {
    var size = 1024;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');

    // Base meadow olive
    ctx.fillStyle = '#535e2d';
    ctx.fillRect(0, 0, size, size);

    // Broad organic moss / olive / dry-straw patches
    for (var i = 0; i < 680; i++) {
      var px = seededRand(i * 1.13 + spot.id * 7) * size;
      var py = seededRand(i * 2.41 + spot.id * 11) * size;
      var r = 18 + seededRand(i * 3.77) * 68;
      var tone = i % 4;
      if (tone === 0) ctx.fillStyle = 'rgba(66, 77, 38, 0.36)';      // #424d26 dark moss
      else if (tone === 1) ctx.fillStyle = 'rgba(92, 102, 50, 0.32)'; // #5c6632 mid olive
      else if (tone === 2) ctx.fillStyle = 'rgba(128, 121, 72, 0.24)'; // #807948 dry straw
      else ctx.fillStyle = 'rgba(64, 58, 36, 0.20)';                  // earth litter
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // World-to-canvas mapping: PlaneGeometry UVs map x in [-HALF_WORLD,+HALF_WORLD] to [0,size], z in [-HALF_WORLD,+HALF_WORLD] to [0,size]
    function w2cx(wx) { return ((wx + HALF_WORLD) / WORLD_SIZE) * size; }
    function w2cz(wz) { return ((wz + HALF_WORLD) / WORLD_SIZE) * size; }

    // Winding sandy-muddy dirt trail along prey corridor + hunter approach spur
    function paintTrail(ax, az, bx, bz, cx, cz, widthWorld) {
      var steps = 90;
      for (var s = 0; s <= steps; s++) {
        var t = s / steps;
        var it = 1.0 - t;
        var wx = it * it * ax + 2 * it * t * bx + t * t * cx;
        var wz = it * it * az + 2 * it * t * bz + t * t * cz;
        var wobble = Math.sin(t * 9.0 + spot.id) * 1.4;
        var px2 = w2cx(wx + wobble);
        var py2 = w2cz(wz + Math.cos(t * 7.0) * 0.9);
        var rad = (widthWorld / WORLD_SIZE) * size * (0.85 + Math.sin(t * 15.0) * 0.18);

        var grad = ctx.createRadialGradient(px2, py2, rad * 0.15, px2, py2, rad * 1.5);
        grad.addColorStop(0.0, 'rgba(108, 93, 65, 0.88)');   // #6c5d41 sandy mud
        grad.addColorStop(0.45, 'rgba(82, 70, 50, 0.72)');   // #524632 damp rut
        grad.addColorStop(0.75, 'rgba(94, 86, 48, 0.34)');   // grass edge blend
        grad.addColorStop(1.0, 'rgba(83, 94, 45, 0.0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px2, py2, rad * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    paintTrail(spot.entry[0] - 8, spot.entry[1] + 2, spot.mid[0], spot.mid[1], spot.escape[0] + 10, spot.escape[1] - 2, 4.4);
    paintTrail(spot.camX, spot.camZ - 4, spot.mid[0] * 0.45, (spot.camZ + spot.mid[1]) * 0.45, spot.mid[0], spot.mid[1], 2.6);

    // Subtle pebbles and dry dirt flecks along trails
    for (var d = 0; d < 1400; d++) {
      var dxp = seededRand(d * 5.31 + spot.id) * size;
      var dyp = seededRand(d * 4.19 - spot.id) * size;
      ctx.fillStyle = d % 3 === 0 ? 'rgba(146, 137, 77, 0.30)' : (d % 3 === 1 ? 'rgba(54, 62, 28, 0.34)' : 'rgba(92, 78, 56, 0.28)');
      ctx.fillRect(dxp, dyp, 2 + (d % 3), 2 + ((d + 1) % 3));
    }

    // Fine directional grass-blade strokes for crisp ground texture
    ctx.lineWidth = 1.2;
    for (var g = 0; g < 6000; g++) {
      var gx = seededRand(g * 2.13 + 3.1) * size;
      var gy = seededRand(g * 6.07 + 1.9) * size;
      ctx.strokeStyle = g % 4 === 0 ? 'rgba(138, 134, 72, 0.30)' : 'rgba(42, 54, 22, 0.32)';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (seededRand(g) - 0.5) * 4, gy - 4 - seededRand(g * 1.7) * 6);
      ctx.stroke();
    }

    // Baked contact AO under trees, hero/scattered boulders, and fallen logs
    if (aoProps && aoProps.length) {
      for (var ai = 0; ai < aoProps.length; ai++) {
        var p = aoProps[ai];
        var ax2 = w2cx(p.x);
        var az2 = w2cz(p.z);
        var ar = Math.max(6, (p.r / WORLD_SIZE) * size);
        var aoGrad = ctx.createRadialGradient(ax2, az2, ar * 0.1, ax2, az2, ar);
        aoGrad.addColorStop(0.0, 'rgba(18, 22, 10, ' + (p.alpha || 0.58) + ')');
        aoGrad.addColorStop(0.55, 'rgba(22, 28, 12, ' + ((p.alpha || 0.58) * 0.45) + ')');
        aoGrad.addColorStop(1.0, 'rgba(22, 28, 12, 0.0)');
        ctx.fillStyle = aoGrad;
        ctx.beginPath();
        ctx.arc(ax2, az2, ar, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return registerWorldTex(tex);
  }

  function createGroundBumpTexture() {
    var size = 512;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 4800; i++) {
      var x = seededRand(i * 3.11) * size;
      var y = seededRand(i * 7.23) * size;
      var v = Math.floor(85 + seededRand(i * 5.17) * 95);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(x, y, 2 + (i % 4), 2 + ((i + 2) % 3));
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    return registerWorldTex(tex);
  }

  function createFurrowedBarkTexture() {
    var w = 256;
    var h = 512;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#3b3026';
    ctx.fillRect(0, 0, w, h);

    // Deep vertical oak/ash bark fissures & warm ridges
    for (var i = 0; i < 210; i++) {
      var bx = seededRand(i * 1.91) * w;
      var bw = 2 + seededRand(i * 4.23) * 8;
      var dark = i % 2 === 0;
      ctx.fillStyle = dark ? 'rgba(24, 18, 13, 0.58)' : 'rgba(92, 76, 61, 0.36)';
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      for (var y = 64; y <= h; y += 64) {
        ctx.lineTo(bx + (seededRand(i * 9.1 + y * 0.1) - 0.5) * 10, y);
      }
      ctx.lineWidth = bw;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
    }
    // Subtle pale sage lichen flecks
    for (var li = 0; li < 48; li++) {
      var lx = seededRand(li * 8.13) * w;
      var ly = seededRand(li * 3.67) * h;
      ctx.fillStyle = 'rgba(141, 150, 124, 0.28)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 4 + seededRand(li) * 9, 3 + seededRand(li + 3) * 6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.encoding = THREE.sRGBEncoding;
    return registerWorldTex(tex);
  }

  function createMossyRockTexture() {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#626660';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 360; i++) {
      var x = seededRand(i * 2.1) * size;
      var y = seededRand(i * 4.7) * size;
      var r = 4 + seededRand(i * 6.3) * 18;
      ctx.fillStyle = i % 5 === 0
        ? 'rgba(78, 94, 48, 0.38)'
        : (i % 2 === 0 ? 'rgba(66, 68, 64, 0.42)' : 'rgba(128, 130, 122, 0.28)');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return registerWorldTex(tex);
  }

  // 512x512 RGBA Broadleaf cluster cutout card (crisp alpha edges for Mali-G76 alphaTest)
  function createLeafClusterTexture() {
    var size = 512;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // Fine branching twigs from bottom center
    ctx.strokeStyle = '#33271a';
    ctx.lineCap = 'round';
    var twigs = [
      [256, 460, 256, 130, 11],
      [256, 360, 125, 225, 7],
      [256, 345, 385, 210, 7],
      [256, 260, 155, 118, 6],
      [256, 250, 362, 125, 6]
    ];
    for (var t = 0; t < twigs.length; t++) {
      ctx.lineWidth = twigs[t][4];
      ctx.beginPath();
      ctx.moveTo(twigs[t][0], twigs[t][1]);
      ctx.lineTo(twigs[t][2], twigs[t][3]);
      ctx.stroke();
    }

    // 60 serrated overlapping broadleaf shapes (dark core -> mid green -> sunlit olive-gold tips)
    for (var i = 0; i < 60; i++) {
      var angle = seededRand(i * 1.37 + 0.5) * Math.PI * 2;
      var dist = Math.sqrt(seededRand(i * 2.89 + 1.1)) * 185;
      var lx = 256 + Math.cos(angle) * dist * 1.05;
      var ly = 242 + Math.sin(angle) * dist * 0.94;
      var lr = 24 + seededRand(i * 3.41) * 32;
      var rot = angle + (seededRand(i * 5.1) - 0.5) * 1.2;

      var shade = dist / 185;
      var col = '#243519'; // deep shaded interior
      if (shade > 0.72 || ly < 165) col = '#748236';      // sunlit olive-gold outer edge
      else if (shade > 0.36) col = '#48602a';              // natural mid leaf green

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-lr * 0.95, 0);
      ctx.quadraticCurveTo(-lr * 0.3, -lr * 0.65, lr * 0.95, 0);
      ctx.quadraticCurveTo(-lr * 0.3, lr * 0.65, -lr * 0.95, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle lighter central midrib highlight on outer sunlit leaves
      if (shade > 0.45) {
        ctx.strokeStyle = 'rgba(155, 168, 86, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-lr * 0.75, 0);
        ctx.lineTo(lr * 0.75, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return registerWorldTex(tex);
  }

  // 512x256 RGBA multi-blade wild grass tuft texture (dark root AO -> olive -> dry golden tips)
  function createGrassClumpTexture() {
    var w = 512;
    var h = 256;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // 28 tapered curved blades & dry golden straw stalks
    for (var i = 0; i < 28; i++) {
      var bx = 24 + (i / 27) * (w - 48) + (seededRand(i * 3.1) - 0.5) * 20;
      var bh = 115 + seededRand(i * 5.7) * 125;
      var bend = (seededRand(i * 2.9) - 0.5) * 76;
      var bw = 8 + seededRand(i * 4.1) * 11;
      var isDry = (i % 5 === 0);

      var grad = ctx.createLinearGradient(bx, h, bx + bend, h - bh);
      grad.addColorStop(0.0, '#252c15');                           // earthy dark root AO
      grad.addColorStop(0.35, isDry ? '#5b562d' : '#435221');
      grad.addColorStop(0.75, isDry ? '#867e43' : '#5c6b2d');
      grad.addColorStop(1.0, isDry ? '#b2a666' : '#92894d');       // sunlit golden tip

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, h);
      ctx.quadraticCurveTo(bx - bw * 0.15 + bend * 0.38, h - bh * 0.55, bx + bend, h - bh);
      ctx.quadraticCurveTo(bx + bw * 0.25 + bend * 0.42, h - bh * 0.55, bx + bw * 0.5, h);
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return registerWorldTex(tex);
  }

  // 256x256 RGBA dark olive fern / shrub frond texture
  function createFernClusterTexture() {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    for (var f = 0; f < 5; f++) {
      var ang = -0.68 + f * 0.34;
      ctx.save();
      ctx.translate(128, 246);
      ctx.rotate(ang);
      var fLen = 155 + seededRand(f * 3.1) * 58;
      ctx.strokeStyle = '#2d3b1b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -fLen);
      ctx.stroke();

      for (var p = 24; p < fLen - 12; p += 15) {
        var leafLen = (1.0 - p / fLen) * 44 + 12;
        ctx.fillStyle = p > fLen * 0.55 ? '#55662d' : '#32441e';
        ctx.beginPath();
        ctx.ellipse(-leafLen * 0.55, -p, leafLen * 0.65, 6.2, -0.25, 0, Math.PI * 2);
        ctx.ellipse(leafLen * 0.55, -p, leafLen * 0.65, 6.2, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return registerWorldTex(tex);
  }

  // 256x256 RGBA distant dark conifer silhouette card (layered pine boughs — NOT solid mint cones)
  function createConiferCardTexture() {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // Tapered dark trunk
    ctx.fillStyle = '#231b15';
    ctx.fillRect(122, 42, 12, 214);

    // Layered ragged dark pine bough tiers
    for (var tier = 0; tier < 11; tier++) {
      var ty = 32 + tier * 19;
      var halfW = 14 + tier * 9.8;
      ctx.fillStyle = tier % 2 === 0 ? '#233322' : '#2e422a';
      ctx.beginPath();
      ctx.moveTo(128, ty - 18);
      for (var b = -3; b <= 3; b++) {
        var px = 128 + (b / 3) * halfW;
        var drop = (b % 2 === 0) ? 14 : 6;
        ctx.lineTo(px, ty + drop + seededRand(tier * 7 + b) * 7);
      }
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return registerWorldTex(tex);
  }

  // 128x128 radial soft contact shadow disc texture
  function createContactShadowTexture() {
    var size = 128;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    var grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0.0, 'rgba(12, 16, 8, 0.72)');
    grad.addColorStop(0.5, 'rgba(14, 18, 10, 0.36)');
    grad.addColorStop(1.0, 'rgba(14, 18, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    var tex = new THREE.CanvasTexture(c);
    return registerWorldTex(tex);
  }

  // WebGL1-safe vertex wind sway shader for grass, shrubs, and canopy cards
  function applyWindSwayShader(mat, amp, freq, yGate) {
    if (!mat || mat.userData._windPatched) return;
    mat.userData._windPatched = true;
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = windUniforms.uWindTime;
      shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'float wPhase = uWindTime * ' + freq.toFixed(2) + ';',
          'vec3 instOff = vec3(0.0);',
          '#ifdef USE_INSTANCING',
          '  instOff = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);',
          '#endif',
          'float wMask = max(0.0, position.y - ' + yGate.toFixed(2) + ');',
          'float wGust = sin(wPhase + instOff.x * 0.24 + instOff.z * 0.19) * 0.7 + sin(wPhase * 1.9 + instOff.z * 0.37) * 0.3;',
          'transformed.x += wGust * wMask * ' + amp.toFixed(3) + ';',
          'transformed.z += wGust * wMask * ' + (amp * 0.55).toFixed(3) + ';'
        ].join('\n')
      );
    };
    mat.needsUpdate = true;
  }

  // Minimal zero-dependency geometry merger (merges matching pos/normal/uv indexed or non-indexed geos)
  function mergeBufferGeos(geos) {
    var totalVerts = 0;
    var normalized = [];
    for (var i = 0; i < geos.length; i++) {
      var g = geos[i].index ? geos[i].toNonIndexed() : geos[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      normalized.push(g);
      totalVerts += g.attributes.position.count;
    }
    var posArr = new Float32Array(totalVerts * 3);
    var normArr = new Float32Array(totalVerts * 3);
    var uvArr = new Float32Array(totalVerts * 2);
    var vOff = 0;
    for (var j = 0; j < normalized.length; j++) {
      var gg = normalized[j];
      var cnt = gg.attributes.position.count;
      posArr.set(gg.attributes.position.array, vOff * 3);
      normArr.set(gg.attributes.normal.array, vOff * 3);
      if (gg.attributes.uv) {
        uvArr.set(gg.attributes.uv.array, vOff * 2);
      }
      vOff += cnt;
      gg.dispose();
    }
    var merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    return merged;
  }

  // Organic curved multi-limb deciduous trunk + spreading branches (returns geometry + canopy tip sockets)
  function buildBranchingTreeVariant(variantSeed) {
    var parts = [];
    var tips = [];

    function addLimb(x0, y0, z0, x1, y1, z1, rBot, rTop, segs) {
      var dir = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0);
      var len = dir.length();
      var cyl = new THREE.CylinderGeometry(rTop, rBot, len, segs, 1);
      var mid = new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      var quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      var m4 = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
      cyl.applyMatrix4(m4);
      parts.push(cyl);
    }

    var leanX = (seededRand(variantSeed * 3.1) - 0.5) * 0.55;
    var leanZ = (seededRand(variantSeed * 5.7) - 0.5) * 0.55;
    var forkY = 2.8 + seededRand(variantSeed * 2.3) * 0.8;
    var midY = forkY * 0.5;
    addLimb(0, -0.25, 0, leanX * 0.5, midY, leanZ * 0.5, 0.36, 0.27, 7);
    addLimb(leanX * 0.5, midY - 0.1, leanZ * 0.5, leanX, forkY, leanZ, 0.28, 0.21, 7);

    // 4 crooked upper main limbs + secondary forks
    for (var b = 0; b < 4; b++) {
      var baseAng = (b / 4) * Math.PI * 2 + seededRand(variantSeed * 11 + b) * 0.55;
      var spread = 1.65 + seededRand(variantSeed * 7 + b * 2) * 1.1;
      var endY = forkY + 2.2 + seededRand(variantSeed * 13 + b) * 1.4;
      var bx = leanX + Math.cos(baseAng) * spread;
      var bz = leanZ + Math.sin(baseAng) * spread;
      addLimb(leanX, forkY - 0.15, leanZ, bx, endY, bz, 0.16, 0.08, 5);
      tips.push({ x: bx, y: endY, z: bz });

      // Secondary fork off each main limb
      var subAng = baseAng + (b % 2 === 0 ? 0.65 : -0.65);
      var sx = bx + Math.cos(subAng) * (0.95 + seededRand(variantSeed + b * 4) * 0.65);
      var sz = bz + Math.sin(subAng) * (0.95 + seededRand(variantSeed + b * 5) * 0.65);
      var sy = endY + 0.8 + seededRand(variantSeed + b * 9) * 0.9;
      addLimb(
        (leanX + bx) * 0.5,
        (forkY + endY) * 0.5,
        (leanZ + bz) * 0.5,
        sx,
        sy,
        sz,
        0.09,
        0.04,
        4
      );
      tips.push({ x: sx, y: sy, z: sz });
    }

    // Central crown leader
    var cx = leanX + (seededRand(variantSeed * 19) - 0.5) * 0.8;
    var cz = leanZ + (seededRand(variantSeed * 23) - 0.5) * 0.8;
    var cy = forkY + 3.6 + seededRand(variantSeed * 29) * 0.8;
    addLimb(leanX, forkY - 0.1, leanZ, cx, cy, cz, 0.14, 0.06, 5);
    tips.push({ x: cx, y: cy, z: cz });

    return { geo: mergeBufferGeos(parts), tips: tips };
  }

  // 3-crossed-quad tuft geometry (12 triangles, bottom anchored strictly at Y=0)
  function buildCrossedTuftGeometry(width, height, flare) {
    var parts = [];
    for (var i = 0; i < 3; i++) {
      var p = new THREE.PlaneGeometry(width, height, 1, 1);
      p.translate(0, height * 0.5, 0);
      if (flare) p.rotateX(flare * (i % 2 === 0 ? 1 : -1));
      p.rotateY((i / 3) * Math.PI);
      parts.push(p);
    }
    return mergeBufferGeos(parts);
  }

  function createSkyDome(sunPos) {
    var skyGeo = new THREE.SphereGeometry(260, 24, 16);
    var sunDir = new THREE.Vector3(sunPos[0], sunPos[1], sunPos[2]).normalize();
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x5c8ab8) },
        uMid: { value: new THREE.Color(0x9bb8cc) },
        uHorizon: { value: new THREE.Color(0xead9b7) },
        uBase: { value: new THREE.Color(0x9fb2a8) },
        uSunGlow: { value: new THREE.Color(0xfff0d0) },
        uSunDir: { value: sunDir }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uTop;',
        'uniform vec3 uMid;',
        'uniform vec3 uHorizon;',
        'uniform vec3 uBase;',
        'uniform vec3 uSunGlow;',
        'uniform vec3 uSunDir;',
        'varying vec3 vDir;',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '  float h = clamp(d.y, -0.35, 1.0);',
        '  vec3 col = mix(uBase, uHorizon, smoothstep(-0.14, 0.05, h));',
        '  col = mix(col, uMid, smoothstep(0.05, 0.28, h));',
        '  col = mix(col, uTop, smoothstep(0.28, 0.82, h));',
        '  float sd = max(dot(d, normalize(uSunDir)), 0.0);',
        '  col += uSunGlow * (pow(sd, 10.0) * 0.22 + pow(sd, 64.0) * 0.30);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    var mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.renderOrder = -10;
    return mesh;
  }

  function buildWoodlandWorld(spot) {
    disposeWorldRoot();
    var preset = getQualityPreset();

    worldRoot = new THREE.Group();
    scene.add(worldRoot);

    var bumpTex = createGroundBumpTexture();
    var barkTex = createFurrowedBarkTexture();
    var rockTex = createMossyRockTexture();
    var leafTex = createLeafClusterTexture();
    var grassTex = createGrassClumpTexture();
    var fernTex = createFernClusterTexture();
    var coniferTex = createConiferCardTexture();
    var shadowTex = createContactShadowTexture();

    // 1. Pre-compute Terrain Heightfield
    hfData = new Float32Array(HEIGHT_GRID * HEIGHT_GRID);
    var geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, HEIGHT_GRID - 1, HEIGHT_GRID - 1);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var vx = pos.getX(i);
      var vz = pos.getZ(i);
      var vy = sampleAnalyticalHeight(vx, vz, spot);
      pos.setY(i, vy);
      var ix = i % HEIGHT_GRID;
      var iz = Math.floor(i / HEIGHT_GRID);
      hfData[iz * HEIGHT_GRID + ix] = vy;
    }
    geo.computeVertexNormals();

    // 2. Plan Deciduous Trees, Boulders, Logs, and AO discs BEFORE baking terrain AO
    var aoProps = [];
    var decPositions = [];
    for (var ti = 0; ti < 460 && decPositions.length < preset.deciduousTrees; ti++) {
      var tx = (hash2(ti * 1.7 + spot.id * 11, 3.1) - 0.5) * 136;
      var tz = (hash2(ti * 2.3 + spot.id * 7, 8.9) - 0.5) * 124 - 12;

      var dCam = Math.sqrt((tx - spot.camX) * (tx - spot.camX) + (tz - spot.camZ) * (tz - spot.camZ));
      if (dCam < 9.5) continue;

      var dCorA = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.entry[0], spot.entry[1]);
      var dCorB = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.mid[0], spot.mid[1]);
      var dCorC = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.escape[0], spot.escape[1]);
      var dPath = Math.min(
        pointToSegDist(tx, tz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(tx, tz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      if (Math.min(dCorA, dCorB, dCorC) < 8.5 || dPath < 7.8) continue;

      var tsc = 0.85 + hash2(ti, 5.5) * 0.65;
      decPositions.push({
        x: tx,
        y: getTerrainHeight(tx, tz),
        z: tz,
        sc: tsc,
        rot: hash2(ti, 9.2) * Math.PI * 2,
        variant: ti % 2
      });
      aoProps.push({ x: tx, z: tz, r: 4.5 * tsc, alpha: 0.42 });
    }

    var rockCoords = [];
    for (var bi = 0; bi < 140 && rockCoords.length < 28; bi++) {
      var rx = (hash2(bi * 3.1 + spot.id * 5, 1.7) - 0.5) * 102;
      var rz = (hash2(bi * 2.7 + spot.id * 9, 4.3) - 0.5) * 86 - 6;
      var dRPath = Math.min(
        pointToSegDist(rx, rz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(rx, rz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      if (dRPath < 4.2) continue;
      if ((rx - spot.camX) * (rx - spot.camX) + (rz - spot.camZ) * (rz - spot.camZ) < 54) continue;
      var sx = 0.9 + hash2(bi, 2.2) * 1.9;
      var sy = 0.55 + hash2(bi, 6.1) * 0.95;
      var sz = 0.9 + hash2(bi, 8.3) * 1.7;
      rockCoords.push({ x: rx, z: rz, sx: sx, sy: sy, sz: sz, rot: hash2(bi, 1.1) * 6.28 });
      aoProps.push({ x: rx, z: rz, r: Math.max(sx, sz) * 1.65, alpha: 0.52 });
    }
    if (spot.heroBoulder) {
      aoProps.push({ x: spot.heroBoulder[0], z: spot.heroBoulder[1], r: 4.6, alpha: 0.58 });
    }
    if (spot.heroLog) {
      aoProps.push({ x: spot.heroLog[0], z: spot.heroLog[1], r: 3.4, alpha: 0.52 });
    }

    // 3. Bake 1024x1024 composite world terrain texture & create ground mesh
    var groundTex = createCompositeGroundTexture(spot, aoProps);
    terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: bumpTex,
      bumpScale: 0.32,
      roughness: 0.94,
      metalness: 0.0
    }));
    terrainMesh.receiveShadow = preset.shadows;
    worldRoot.add(terrainMesh);

    // 4. Distant misty mountain ring (1 draw call)
    var ridgeGeo = new THREE.CylinderGeometry(128, 138, 44, 48, 1, true);
    var rPos = ridgeGeo.attributes.position;
    for (var ri = 0; ri < rPos.count; ri++) {
      if (rPos.getY(ri) > 0) {
        var ang = Math.atan2(rPos.getZ(ri), rPos.getX(ri));
        var crest = 15 + Math.sin(ang * 5.0 + spot.id) * 9 + Math.cos(ang * 11.0) * 6;
        rPos.setY(ri, crest);
      }
    }
    ridgeGeo.computeVertexNormals();
    var ridgeMesh = new THREE.Mesh(ridgeGeo, new THREE.MeshStandardMaterial({
      color: 0x627780,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.BackSide
    }));
    ridgeMesh.position.y = 9;
    worldRoot.add(ridgeMesh);

    var dummy = new THREE.Object3D();
    var tintCol = new THREE.Color();

    // 5. Airy Branching Deciduous Trees (2 trunk variants + 1 batched alpha-cutout broadleaf canopy InstancedMesh)
    var variantA = buildBranchingTreeVariant(spot.id * 3 + 1.0);
    var variantB = buildBranchingTreeVariant(spot.id * 3 + 2.7);
    var barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94, metalness: 0.0 });
    var countA = 0;
    var countB = 0;
    for (var vc = 0; vc < decPositions.length; vc++) {
      if (decPositions[vc].variant === 0) countA++; else countB++;
    }
    var trunkA = new THREE.InstancedMesh(variantA.geo, barkMat, Math.max(1, countA));
    var trunkB = new THREE.InstancedMesh(variantB.geo, barkMat, Math.max(1, countB));
    trunkA.castShadow = preset.shadows;
    trunkB.castShadow = preset.shadows;
    trunkA.receiveShadow = preset.shadows;
    trunkB.receiveShadow = preset.shadows;

    var leafCardGeo = new THREE.PlaneGeometry(2.75, 2.55, 1, 1);
    var leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.42,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0
    });
    applyWindSwayShader(leafMat, 0.06, 1.35, -0.5);

    var cardsPerTip = 2;
    var tipsTotal = decPositions.length * 9 * cardsPerTip;
    var leafInst = new THREE.InstancedMesh(leafCardGeo, leafMat, Math.max(1, tipsTotal));
    var idxA = 0;
    var idxB = 0;
    var leafIdx = 0;

    for (var dtIdx = 0; dtIdx < decPositions.length; dtIdx++) {
      var tp = decPositions[dtIdx];
      var vr = tp.variant === 0 ? variantA : variantB;
      dummy.position.set(tp.x, tp.y, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.setScalar(tp.sc);
      dummy.updateMatrix();
      if (tp.variant === 0) trunkA.setMatrixAt(idxA++, dummy.matrix);
      else trunkB.setMatrixAt(idxB++, dummy.matrix);

      var cosR = Math.cos(tp.rot);
      var sinR = Math.sin(tp.rot);
      for (var tpi = 0; tpi < vr.tips.length; tpi++) {
        var tip = vr.tips[tpi];
        var wxTip = tp.x + (tip.x * cosR + tip.z * sinR) * tp.sc;
        var wyTip = tp.y + tip.y * tp.sc;
        var wzTip = tp.z + (-tip.x * sinR + tip.z * cosR) * tp.sc;
        for (var ci = 0; ci < cardsPerTip; ci++) {
          if (leafIdx >= tipsTotal) break;
          var seedC = dtIdx * 31 + tpi * 7 + ci;
          var cSc = (0.85 + seededRand(seedC * 1.9) * 0.55) * tp.sc;
          dummy.position.set(
            wxTip + (seededRand(seedC * 2.3) - 0.5) * 0.9 * tp.sc,
            wyTip + (seededRand(seedC * 3.7) - 0.35) * 0.65 * tp.sc,
            wzTip + (seededRand(seedC * 4.1) - 0.5) * 0.9 * tp.sc
          );
          dummy.rotation.set(
            (seededRand(seedC * 5.3) - 0.5) * 0.9,
            seededRand(seedC * 6.7) * Math.PI * 2,
            (seededRand(seedC * 7.1) - 0.5) * 0.55
          );
          dummy.scale.setScalar(cSc);
          dummy.updateMatrix();
          leafInst.setMatrixAt(leafIdx, dummy.matrix);

          // Natural sunlit-to-shaded olive broadleaf variation
          var lv = 0.78 + seededRand(seedC * 8.3) * 0.36;
          tintCol.setRGB(lv * 0.98, lv, lv * 0.80);
          leafInst.setColorAt(leafIdx, tintCol);
          leafIdx++;
        }
      }
    }
    trunkA.count = idxA;
    trunkB.count = idxB;
    trunkA.instanceMatrix.needsUpdate = true;
    trunkB.instanceMatrix.needsUpdate = true;
    leafInst.count = leafIdx;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    worldRoot.add(trunkA, trunkB, leafInst);

    // 6. Distant Perimeter Dark Alpha-Cutout Conifers (70m–112m only — skyline depth)
    var conGeo = buildCrossedTuftGeometry(6.4, 15.0, 0.0);
    var conMat = new THREE.MeshStandardMaterial({
      map: coniferTex,
      alphaTest: 0.42,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0
    });
    var conInst = new THREE.InstancedMesh(conGeo, conMat, preset.distantConifers);
    for (var conI = 0; conI < preset.distantConifers; conI++) {
      var cAng = (conI / preset.distantConifers) * Math.PI * 2 + seededRand(conI * 4.3 + spot.id) * 0.14;
      var cRad = 70 + seededRand(conI * 9.7 + spot.id) * 38;
      var cx2 = Math.cos(cAng) * cRad;
      var cz2 = Math.sin(cAng) * cRad - 6;
      var cy2 = getTerrainHeight(cx2, cz2) - 0.5;
      var cScale = 0.85 + seededRand(conI * 3.9) * 0.72;
      dummy.position.set(cx2, cy2, cz2);
      dummy.rotation.set(0, seededRand(conI * 7.2) * Math.PI * 2, 0);
      dummy.scale.set(cScale, cScale * (0.95 + seededRand(conI) * 0.25), cScale);
      dummy.updateMatrix();
      conInst.setMatrixAt(conI, dummy.matrix);
    }
    conInst.instanceMatrix.needsUpdate = true;
    worldRoot.add(conInst);

    // 7. Mossy Granite Boulders + Hero Boulder + Fallen Log
    var rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.92, metalness: 0.03 });
    var rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    var rockInst = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rockCoords.length));
    rockInst.castShadow = preset.shadows;
    rockInst.receiveShadow = preset.shadows;
    for (var rIdx = 0; rIdx < rockCoords.length; rIdx++) {
      var rc = rockCoords[rIdx];
      dummy.position.set(rc.x, getTerrainHeight(rc.x, rc.z) + rc.sy * 0.32, rc.z);
      dummy.rotation.set(0.15, rc.rot, 0.1);
      dummy.scale.set(rc.sx, rc.sy, rc.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rIdx, dummy.matrix);
    }
    rockInst.count = rockCoords.length;
    rockInst.instanceMatrix.needsUpdate = true;
    worldRoot.add(rockInst);

    if (spot.heroBoulder) {
      var hb = new THREE.Mesh(rockGeo, rockMat);
      var hbx = spot.heroBoulder[0];
      var hbz = spot.heroBoulder[1];
      hb.position.set(hbx, getTerrainHeight(hbx, hbz) + 0.78, hbz);
      hb.scale.set(2.6, 1.45, 2.0);
      hb.rotation.set(0.12, 0.7, -0.06);
      hb.castShadow = preset.shadows;
      hb.receiveShadow = preset.shadows;
      worldRoot.add(hb);
    }
    if (spot.heroLog) {
      var logMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8),
        barkMat
      );
      var lx = spot.heroLog[0];
      var lz = spot.heroLog[1];
      logMesh.position.set(lx, getTerrainHeight(lx, lz) + 0.24, lz);
      logMesh.rotation.set(0.08, 0.55, Math.PI * 0.5);
      logMesh.castShadow = preset.shadows;
      logMesh.receiveShadow = preset.shadows;
      worldRoot.add(logMesh);
    }

    // 8. Static soft contact-shadow discs under props (1 draw call)
    var shadowGeo = new THREE.PlaneGeometry(2.0, 2.0);
    shadowGeo.rotateX(-Math.PI / 2);
    var shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    var propShadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, Math.max(1, aoProps.length));
    for (var si = 0; si < aoProps.length; si++) {
      var ap = aoProps[si];
      dummy.position.set(ap.x, getTerrainHeight(ap.x, ap.z) + 0.04, ap.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(ap.r * 0.65, 1, ap.r * 0.65);
      dummy.updateMatrix();
      propShadowInst.setMatrixAt(si, dummy.matrix);
    }
    propShadowInst.count = aoProps.length;
    propShadowInst.instanceMatrix.needsUpdate = true;
    worldRoot.add(propShadowInst);

    // Dynamic contact shadow disc following the active prey
    preyShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    preyShadowMesh.scale.set(1.25, 1, 1.55);
    preyShadowMesh.position.set(0, -100, 0);
    worldRoot.add(preyShadowMesh);

    // 9. Dense Wind-Swaying Meadow Grass Tufts (alphaTest cutout — ZERO white triangles!)
    var grassGeo = buildCrossedTuftGeometry(1.18, 0.68, 0.14);
    var grassMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      alphaTest: 0.38,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0
    });
    applyWindSwayShader(grassMat, 0.13, 1.85, 0.05);

    var grassInst = new THREE.InstancedMesh(grassGeo, grassMat, preset.grassCount);
    var midX = spot.mid[0];
    var midZ = spot.mid[1];
    var grassPalette = [0xb9bc88, 0xc8c793, 0xd4cf9d, 0xe2deb0, 0xc2c58e];
    for (var gi = 0; gi < preset.grassCount; gi++) {
      // Concentrate tufts within 5m–54m of clearing, thicker along trail edges & prop clusters
      var gr = 4.0 + Math.sqrt(seededRand(gi * 2.17 + spot.id * 5)) * 46.0;
      var ga = seededRand(gi * 3.83 + spot.id * 9) * Math.PI * 2;
      var gx = (gi % 4 === 0 ? spot.camX : midX) + Math.cos(ga) * gr * (gi % 4 === 0 ? 0.62 : 1.0);
      var gz = (gi % 4 === 0 ? spot.camZ - 14 : midZ) + Math.sin(ga) * gr * 0.82;
      var dTrail = Math.min(
        pointToSegDist(gx, gz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(gx, gz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      if (dTrail < 1.35) {
        // Keep center of muddy dirt trail slightly clearer so trail reads strongly
        gz += (gz >= midZ ? 1.8 : -1.8);
      }
      var gy = getTerrainHeight(gx, gz);
      var gSc = 0.72 + seededRand(gi * 5.19) * 0.85;
      var edgeBoost = dTrail >= 1.35 && dTrail <= 3.8 ? 1.24 : 1.0;
      dummy.position.set(gx, gy - 0.03, gz);
      dummy.rotation.set(0, seededRand(gi * 7.77) * Math.PI * 2, 0);
      dummy.scale.set(gSc * edgeBoost, gSc * (0.78 + seededRand(gi * 1.43) * 0.45), gSc * edgeBoost);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);
      tintCol.setHex(grassPalette[gi % grassPalette.length]);
      grassInst.setColorAt(gi, tintCol);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    worldRoot.add(grassInst);

    // 10. Dark Olive Fern & Low Shrub Clusters (alphaTest cutout)
    var shrubGeo = buildCrossedTuftGeometry(1.55, 1.05, 0.24);
    var shrubMat = new THREE.MeshStandardMaterial({
      map: fernTex,
      color: 0xffffff,
      alphaTest: 0.40,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      roughness: 0.90,
      metalness: 0.0
    });
    applyWindSwayShader(shrubMat, 0.08, 1.5, 0.08);
    var shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, preset.shrubCount);
    for (var shI = 0; shI < preset.shrubCount; shI++) {
      var shAnchor;
      if (shI < decPositions.length) {
        shAnchor = decPositions[shI];
      } else if (shI < decPositions.length + rockCoords.length) {
        shAnchor = rockCoords[shI - decPositions.length];
      } else {
        shAnchor = null;
      }
      var shx, shz;
      if (shAnchor) {
        var sa = seededRand(shI * 4.7) * Math.PI * 2;
        var sr = 1.6 + seededRand(shI * 2.9) * 2.8;
        shx = shAnchor.x + Math.cos(sa) * sr;
        shz = shAnchor.z + Math.sin(sa) * sr;
      } else {
        shx = midX + (seededRand(shI * 3.13 + spot.id) - 0.5) * 84;
        shz = midZ + (seededRand(shI * 5.71 + spot.id) - 0.5) * 66;
      }
      var shSc = 0.72 + seededRand(shI * 6.1) * 0.78;
      dummy.position.set(shx, getTerrainHeight(shx, shz) - 0.04, shz);
      dummy.rotation.set(0, seededRand(shI * 8.3) * Math.PI * 2, 0);
      dummy.scale.setScalar(shSc);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(shI, dummy.matrix);
      var shShade = 0.8 + seededRand(shI * 2.3) * 0.3;
      tintCol.setRGB(shShade * 0.92, shShade, shShade * 0.8);
      shrubInst.setColorAt(shI, tintCol);
    }
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    worldRoot.add(shrubInst);

    worldStats.grassInstances = preset.grassCount;
    worldStats.shrubInstances = preset.shrubCount;
    worldStats.deciduousTrees = decPositions.length;
    worldStats.leafCardInstances = leafIdx;
    worldStats.coniferInstances = preset.distantConifers;
  }

  function buildProceduralRedDeer(isTrophy) {
    var root = new THREE.Group();
    var sc = isTrophy ? 1.12 : 1.0;
    root.scale.setScalar(sc);

    var coatMat = new THREE.MeshStandardMaterial({ color: isTrophy ? 0x6b4528 : 0x7c5330, roughness: 0.9 });
    var maneMat = new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 0.94 });
    var rumpMat = new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.92 });
    var antlerMat = new THREE.MeshStandardMaterial({ color: 0xb9a27e, roughness: 0.78 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1814, roughness: 0.85 });

    var bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 1.06, 0);
    root.add(bodyGroup);

    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 1.56), coatMat);
    torso.position.set(0, 0.04, 0);
    bodyGroup.add(torso);

    var chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.70, 0.56), maneMat);
    chest.position.set(0, 0.03, 0.56);
    bodyGroup.add(chest);

    var rump = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.12), rumpMat);
    rump.position.set(0, 0.08, -0.78);
    bodyGroup.add(rump);

    var tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.08), rumpMat);
    tail.position.set(0, 0.02, -0.84);
    tail.rotation.x = 0.25;
    bodyGroup.add(tail);

    var neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.26, 0.66);
    bodyGroup.add(neckPivot);

    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.78, 7), maneMat);
    neck.position.set(0, 0.34, 0.18);
    neck.rotation.x = 0.42;
    neckPivot.add(neck);

    var headGroup = new THREE.Group();
    headGroup.position.set(0, 0.68, 0.34);
    neckPivot.add(headGroup);

    var skull = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.42), coatMat);
    skull.position.set(0, 0, 0.10);
    headGroup.add(skull);

    var snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.32), coatMat);
    snout.position.set(0, -0.06, 0.38);
    headGroup.add(snout);

    var nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.07), darkMat);
    nose.position.set(0, -0.05, 0.54);
    headGroup.add(nose);

    var earGeo = new THREE.BoxGeometry(0.06, 0.22, 0.10);
    var earL = new THREE.Mesh(earGeo, coatMat);
    earL.position.set(-0.16, 0.14, -0.02);
    earL.rotation.z = 0.55;
    headGroup.add(earL);
    var earR = new THREE.Mesh(earGeo, coatMat);
    earR.position.set(0.16, 0.14, -0.02);
    earR.rotation.z = -0.55;
    headGroup.add(earR);

    var beamGeo = new THREE.CylinderGeometry(0.024, 0.036, isTrophy ? 0.88 : 0.74, 6);
    var tineGeo = new THREE.CylinderGeometry(0.014, 0.024, 0.32, 5);
    for (var side = -1; side <= 1; side += 2) {
      var aGrp = new THREE.Group();
      aGrp.position.set(side * 0.10, 0.14, -0.04);
      aGrp.rotation.z = -side * 0.42;
      aGrp.rotation.x = -0.32;
      headGroup.add(aGrp);

      var beam = new THREE.Mesh(beamGeo, antlerMat);
      beam.position.set(0, isTrophy ? 0.40 : 0.33, 0);
      aGrp.add(beam);

      var tine1 = new THREE.Mesh(tineGeo, antlerMat);
      tine1.position.set(0, 0.18, 0.14);
      tine1.rotation.x = 0.95;
      aGrp.add(tine1);

      var tine2 = new THREE.Mesh(tineGeo, antlerMat);
      tine2.position.set(side * 0.08, 0.42, 0.11);
      tine2.rotation.x = 0.72;
      tine2.rotation.z = -side * 0.32;
      aGrp.add(tine2);
    }

    var upperGeo = new THREE.BoxGeometry(0.16, 0.56, 0.20);
    var lowerGeo = new THREE.BoxGeometry(0.11, 0.56, 0.12);
    var hoofGeo = new THREE.BoxGeometry(0.12, 0.08, 0.15);
    var legCoords = [
      { x: -0.22, z: 0.52 },
      { x: 0.22, z: 0.52 },
      { x: -0.22, z: -0.56 },
      { x: 0.22, z: -0.56 }
    ];
    var legPivots = [];
    for (var l = 0; l < 4; l++) {
      var lp = new THREE.Group();
      lp.position.set(legCoords[l].x, -0.08, legCoords[l].z);
      var up = new THREE.Mesh(upperGeo, coatMat);
      up.position.set(0, -0.26, 0);
      lp.add(up);
      var lo = new THREE.Mesh(lowerGeo, darkMat);
      lo.position.set(0, -0.72, -0.02);
      lp.add(lo);
      var hf = new THREE.Mesh(hoofGeo, darkMat);
      hf.position.set(0, -0.96, 0.02);
      lp.add(hf);
      bodyGroup.add(lp);
      legPivots.push(lp);
    }

    // 3 parented raycast hitboxes (head, vitals heart/lungs, body) — visible:true, opacity:0
    var hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    var hbBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.90, 1.92), hitMat);
    hbBody.position.set(0, 0.04, 0);
    hbBody.userData.hitZone = 'body';
    bodyGroup.add(hbBody);

    var hbVitals = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), hitMat);
    hbVitals.position.set(0, 0.02, 0.36);
    hbVitals.userData.hitZone = 'vitals';
    bodyGroup.add(hbVitals);

    var hbHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), hitMat);
    hbHead.position.set(0, 0.02, 0.14);
    hbHead.userData.hitZone = 'head';
    headGroup.add(hbHead);

    var visualMeshes = [];
    bodyGroup.traverse(function (n) {
      if (n.isMesh && n !== hbBody && n !== hbVitals && n !== hbHead) {
        visualMeshes.push(n);
      }
    });

    return {
      root: root,
      bodyGroup: bodyGroup,
      neckPivot: neckPivot,
      headGroup: headGroup,
      legPivots: legPivots,
      hitboxes: [hbHead, hbVitals, hbBody],
      visualMeshes: visualMeshes,
      hbHead: hbHead,
      hbVitals: hbVitals
    };
  }

  function applyGaitShaderToMaterial(mat) {
    if (!mat || mat.userData._gaitPatched) return;
    mat.userData._gaitPatched = true;
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uGaitPhase = gaitUniforms.uGaitPhase;
      shader.uniforms.uGaitAmp = gaitUniforms.uGaitAmp;
      shader.uniforms.uMinY = gaitUniforms.uMinY;
      shader.uniforms.uModelHeight = gaitUniforms.uModelHeight;
      shader.uniforms.uMinZ = gaitUniforms.uMinZ;
      shader.uniforms.uModelLength = gaitUniforms.uModelLength;

      shader.vertexShader =
        'uniform float uGaitPhase;\n' +
        'uniform float uGaitAmp;\n' +
        'uniform float uMinY;\n' +
        'uniform float uModelHeight;\n' +
        'uniform float uMinZ;\n' +
        'uniform float uModelLength;\n' +
        shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'float gH = max(uModelHeight, 0.01);',
          'float gL = max(uModelLength, 0.01);',
          'float yNorm = clamp((position.y - uMinY) / gH, 0.0, 1.0);',
          'float zNorm = clamp((position.z - uMinZ) / gL, 0.0, 1.0);',
          'float legMask = 1.0 - smoothstep(0.0, 0.48, yNorm);',
          'float sidePhase = position.x < 0.0 ? 0.0 : 3.1415926;',
          'float fbPhase = zNorm < 0.5 ? 0.0 : 1.5707963;',
          'float stride = sin(uGaitPhase + sidePhase + fbPhase);',
          'transformed.z += stride * legMask * uGaitAmp * gL * 0.14;',
          'transformed.y += max(0.0, cos(uGaitPhase + sidePhase + fbPhase)) * legMask * uGaitAmp * gH * 0.055;',
          'float bodyBounce = abs(sin(uGaitPhase)) * uGaitAmp * gH * 0.032;',
          'transformed.y += bodyBounce * (1.0 - legMask * 0.7);',
          'float headNod = smoothstep(0.65, 1.0, zNorm) * smoothstep(0.42, 0.85, yNorm);',
          'transformed.y += sin(uGaitPhase * 1.0 + 0.6) * headNod * uGaitAmp * gH * 0.035;'
        ].join('\n')
      );
    };
    mat.needsUpdate = true;
  }

  function classifyPreyLocalZone(yNorm, zNorm, preyId) {
    if (preyId === 'gray_wolf') {
      if (zNorm >= 0.70 && yNorm >= 0.48) return 'head';
      if (zNorm >= 0.43 && zNorm <= 0.73 && yNorm >= 0.30 && yNorm <= 0.78) return 'vitals';
      return 'body';
    }
    if (zNorm >= 0.68 && yNorm >= 0.54) return 'head';
    if (zNorm >= 0.44 && zNorm <= 0.73 && yNorm >= 0.36 && yNorm <= 0.70) return 'vitals';
    return 'body';
  }

  function autoFitPreyHitboxesLocal(deerObj, localW, localH, localL, preyId) {
    var W = Math.max(0.35, localW);
    var H = Math.max(0.45, localH);
    var L = Math.max(0.65, localL);

    deerObj.localBounds = {
      minX: -W * 0.5,
      maxX: W * 0.5,
      minY: 0,
      maxY: H,
      minZ: -L * 0.5,
      maxZ: L * 0.5,
      sizeX: W,
      sizeY: H,
      sizeZ: L
    };

    if (!deerObj.glbHitGroup) {
      deerObj.glbHitGroup = new THREE.Group();
      deerObj.root.add(deerObj.glbHitGroup);
    }
    while (deerObj.glbHitGroup.children.length > 0) {
      var old = deerObj.glbHitGroup.children[0];
      deerObj.glbHitGroup.remove(old);
      if (old.geometry && old.geometry.dispose) old.geometry.dispose();
    }

    var hitMat = deerObj.hitMat || new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    deerObj.hitMat = hitMat;

    var isWolf = preyId === 'gray_wolf';
    // Strictly LOCAL coordinates relative to deerObj.root (feet at Y=0, nose at +Z, center X=0, Z=0)
    var bodyY0 = (isWolf ? 0.24 : 0.30) * H;
    var bodyY1 = (isWolf ? 0.82 : 0.74) * H;
    var bodyZ0 = -0.48 * L;
    var bodyZ1 = 0.34 * L;

    var vitY0 = (isWolf ? 0.32 : 0.38) * H;
    var vitY1 = (isWolf ? 0.76 : 0.68) * H;
    var vitZ0 = -0.05 * L;
    var vitZ1 = 0.24 * L;

    var headY0 = (isWolf ? 0.50 : 0.56) * H;
    var headY1 = (isWolf ? 0.94 : 0.86) * H;
    var headZ0 = 0.18 * L;
    var headZ1 = 0.50 * L;

    var hbBody = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.98, Math.max(0.24, bodyY1 - bodyY0), Math.max(0.42, bodyZ1 - bodyZ0)),
      hitMat
    );
    hbBody.position.set(0, (bodyY0 + bodyY1) * 0.5, (bodyZ0 + bodyZ1) * 0.5);
    hbBody.userData.hitZone = 'body';
    hbBody.visible = true;
    deerObj.glbHitGroup.add(hbBody);

    var hbVitals = new THREE.Mesh(
      new THREE.BoxGeometry(W * 1.05, Math.max(0.20, vitY1 - vitY0), Math.max(0.22, vitZ1 - vitZ0)),
      hitMat
    );
    hbVitals.position.set(0, (vitY0 + vitY1) * 0.5, (vitZ0 + vitZ1) * 0.5);
    hbVitals.userData.hitZone = 'vitals';
    hbVitals.visible = true;
    deerObj.glbHitGroup.add(hbVitals);

    var hbHead = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.78, Math.max(0.20, headY1 - headY0), Math.max(0.20, headZ1 - headZ0)),
      hitMat
    );
    hbHead.position.set(0, (headY0 + headY1) * 0.5, (headZ0 + headZ1) * 0.5);
    hbHead.userData.hitZone = 'head';
    hbHead.visible = true;
    deerObj.glbHitGroup.add(hbHead);

    deerObj.hbHead = hbHead;
    deerObj.hbVitals = hbVitals;
    deerObj.hbBody = hbBody;
    hitboxMeshes = [hbHead, hbVitals, hbBody];

    // Preserve normalized local shader bounds for Mode B gait animation
    if (deerObj.rawLocalBounds) {
      gaitUniforms.uMinY.value = deerObj.rawLocalBounds.minY;
      gaitUniforms.uModelHeight.value = Math.max(0.1, deerObj.rawLocalBounds.sizeY);
      gaitUniforms.uMinZ.value = deerObj.rawLocalBounds.minZ;
      gaitUniforms.uModelLength.value = Math.max(0.1, deerObj.rawLocalBounds.sizeZ);
    } else {
      gaitUniforms.uMinY.value = 0;
      gaitUniforms.uModelHeight.value = H;
      gaitUniforms.uMinZ.value = -L * 0.5;
      gaitUniforms.uModelLength.value = L;
    }
  }

  function setupMixerClips(mixer, animations) {
    var actions = { idle: null, trot: null, gallop: null, death: null };
    if (!animations || !animations.length) return actions;

    for (var i = 0; i < animations.length; i++) {
      var clip = animations[i];
      var n = String(clip.name || '').toLowerCase();
      var action = mixer.clipAction(clip);
      if (!actions.gallop && (n.indexOf('run') !== -1 || n.indexOf('gallop') !== -1 || n.indexOf('flee') !== -1)) {
        actions.gallop = action;
      } else if (!actions.trot && (n.indexOf('walk') !== -1 || n.indexOf('trot') !== -1)) {
        actions.trot = action;
      } else if (!actions.idle && n.indexOf('idle') !== -1) {
        actions.idle = action;
      } else if (!actions.death && (n.indexOf('death') !== -1 || n.indexOf('die') !== -1)) {
        actions.death = action;
      }
    }
    var fallback = mixer.clipAction(animations[0]);
    if (!actions.trot) actions.trot = fallback;
    if (!actions.gallop) actions.gallop = actions.trot;
    if (!actions.idle) actions.idle = actions.trot;
    if (actions.death) {
      actions.death.setLoop(THREE.LoopOnce);
      actions.death.clampWhenFinished = true;
    }
    return actions;
  }

  function tryUpgradePreyWithGlb(deerObj, token) {
    var modelUrl = (currentReserva && currentReserva.preyModel) ? currentReserva.preyModel : DEER_GLB_URL;
    if (preyProbeCache[modelUrl] === 'missing') return;

    var loader = new THREE.GLTFLoader();
    var draco = null;
    if (typeof THREE.DRACOLoader === 'function') {
      draco = new THREE.DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_PATH);
      loader.setDRACOLoader(draco);
    }

    loader.load(
      modelUrl,
      function (gltf) {
        if (draco && draco.dispose) draco.dispose();
        preyProbeCache[modelUrl] = 'available';
        if (token !== sessionToken || !deerObj || !deerObj.root || !gltf || !gltf.scene) return;

        var preset = getQualityPreset();
        var model = gltf.scene;
        var hasRigAnims = !!(gltf.animations && gltf.animations.length > 0);
        var rawBox = new THREE.Box3().setFromObject(model);
        var rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        deerObj.rawLocalBounds = {
          minY: rawBox.min.y,
          sizeY: rawSize.y,
          minZ: rawBox.min.z,
          sizeZ: rawSize.z
        };

        var targetH = (currentReserva && typeof currentReserva.targetHeight === 'number')
          ? currentReserva.targetHeight
          : 1.85;
        if (rawSize.y > 0.05 && isFinite(rawSize.y)) {
          model.scale.setScalar(targetH / rawSize.y);
          model.updateMatrixWorld(true);
        }

        // Measure & center in LOCAL space BEFORE adding to world-positioned deerObj.root!
        var scaledBox = new THREE.Box3().setFromObject(model);
        var scaledSize = new THREE.Vector3();
        var scaledCenter = new THREE.Vector3();
        scaledBox.getSize(scaledSize);
        scaledBox.getCenter(scaledCenter);
        model.position.x -= scaledCenter.x;
        model.position.z -= scaledCenter.z;
        model.position.y -= scaledBox.min.y;
        model.updateMatrixWorld(true);

        var glbVisualMeshes = [];
        model.traverse(function (child) {
          if (!child || !child.isMesh) return;
          child.visible = true;
          child.castShadow = preset.shadows;
          child.receiveShadow = preset.shadows;
          glbVisualMeshes.push(child);
          if (child.geometry && !child.geometry.attributes.normal) {
            child.geometry.computeVertexNormals();
          }
          var mat = child.material;
          if (mat) {
            var mats = Array.isArray(mat) ? mat : [mat];
            for (var mi = 0; mi < mats.length; mi++) {
              var m = mats[mi];
              if (!m) continue;
              if (typeof m.roughness === 'number' && !m.roughnessMap) {
                m.roughness = Math.max(m.roughness, 0.45);
              }
              if (!hasRigAnims && m.isMeshStandardMaterial) {
                applyGaitShaderToMaterial(m);
              }
            }
          }
        });

        // Hide procedural fallback body/legs once real GLB is attached
        deerObj.bodyGroup.visible = false;
        deerObj.glbModel = model;
        deerObj.visualMeshes = glbVisualMeshes;
        deerObj.useShaderGait = !hasRigAnims;

        if (hasRigAnims) {
          deerObj.mixer = new THREE.AnimationMixer(model);
          deerObj.actions = setupMixerClips(deerObj.mixer, gltf.animations);
          deerObj.activeAction = deerObj.state === 'flee' ? deerObj.actions.gallop : deerObj.actions.trot;
          if (deerObj.activeAction) deerObj.activeAction.play();
        } else {
          gaitUniforms.uGaitAmp.value = deerObj.state === 'flee' ? 1.25 : 0.65;
        }

        // Fit hitboxes strictly in LOCAL space (scaledSize), THEN attach model & sync world matrix
        autoFitPreyHitboxesLocal(
          deerObj,
          scaledSize.x,
          scaledSize.y,
          scaledSize.z,
          currentReserva ? currentReserva.preyId : 'red_deer'
        );
        deerObj.root.add(model);
        deerObj.root.updateMatrixWorld(true);
      },
      undefined,
      function () {
        if (draco && draco.dispose) draco.dispose();
        preyProbeCache[modelUrl] = 'missing';
      }
    );
  }

  function tryLoadWeaponGlb(weapon, token) {
    if (!weapon || !weapon.model || !rifleGroup) return;
    if (weaponProbeCache[weapon.model] === 'missing') return;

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
        weaponProbeCache[weapon.model] = 'available';
        if (token !== sessionToken || !rifleGroup || !gltf || !gltf.scene) return;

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

        // Orient longest horizontal axis forward along -Z away from camera
        var box = new THREE.Box3().setFromObject(model);
        var size = new THREE.Vector3();
        var center = new THREE.Vector3();
        box.getSize(size);
        if (size.x >= size.z) {
          model.rotation.y = Math.PI * 0.5;
          model.updateMatrixWorld(true);
          box.setFromObject(model);
          box.getSize(size);
        }

        var len = Math.max(size.x, size.y, size.z);
        if (len > 0.01 && isFinite(len)) {
          model.scale.setScalar(0.90 / len);
          model.updateMatrixWorld(true);
          box.setFromObject(model);
          box.getCenter(center);
          model.position.sub(center);
        }
        model.position.z -= 0.05;

        // Hide procedural fallback rifle meshes (keep muzzleFlashMesh visible for shooting)
        rifleGroup.traverse(function (c) {
          if (c.isMesh && c !== muzzleFlashMesh) c.visible = false;
        });
        boltHandleMesh = null;
        rifleGroup.add(model);
      },
      undefined,
      function () {
        if (draco && draco.dispose) draco.dispose();
        weaponProbeCache[weapon.model] = 'missing';
      }
    );
  }

  function removeCurrentDeer() {
    if (deer) {
      if (deer.mixer) {
        deer.mixer.stopAllAction();
        deer.mixer = null;
      }
      if (deer.root && worldRoot) {
        worldRoot.remove(deer.root);
        deer.root.traverse(function (node) {
          if (node.geometry && node.geometry.dispose) node.geometry.dispose();
          if (node.material) {
            if (Array.isArray(node.material)) {
              for (var i = 0; i < node.material.length; i++) disposeMaterial(node.material[i]);
            } else disposeMaterial(node.material);
          }
        });
      }
    }
    gaitUniforms.uGaitAmp.value = 0.0;
    deer = null;
    hitboxMeshes = [];
  }

  function spawnRoundDeer(token) {
    removeCurrentDeer();
    var isWolf = currentReserva && currentReserva.preyId === 'gray_wolf';
    var isTrophy = roundIndex === TOTAL_ROUNDS && !isWolf;
    var rig = buildProceduralRedDeer(isTrophy);
    if (isWolf) {
      rig.root.scale.setScalar(0.62);
    }
    var ex = currentSpot.entry[0];
    var ez = currentSpot.entry[1];
    var mx = currentSpot.mid[0];
    var mz = currentSpot.mid[1];
    var ey = getTerrainHeight(ex, ez);
    var initialYaw = Math.atan2(mx - ex, mz - ez);

    rig.root.position.set(ex, ey, ez);
    rig.root.rotation.y = initialYaw;
    worldRoot.add(rig.root);

    deer = {
      isTrophy: isTrophy,
      isWolf: isWolf,
      root: rig.root,
      bodyGroup: rig.bodyGroup,
      neckPivot: rig.neckPivot,
      headGroup: rig.headGroup,
      legPivots: rig.legPivots,
      glbModel: null,
      glbHitGroup: null,
      hitMat: null,
      visualMeshes: rig.visualMeshes || [],
      hbHead: rig.hbHead || null,
      hbVitals: rig.hbVitals || null,
      hbBody: null,
      localBounds: {
        minX: -0.45,
        maxX: 0.45,
        minY: 0,
        maxY: isWolf ? 0.85 : 1.85,
        minZ: isWolf ? -0.75 : -0.95,
        maxZ: isWolf ? 0.75 : 0.95,
        sizeX: 0.90,
        sizeY: isWolf ? 0.85 : 1.85,
        sizeZ: isWolf ? 1.50 : 1.90
      },
      rawLocalBounds: null,
      mixer: null,
      actions: null,
      activeAction: null,
      useShaderGait: false,
      state: 'entering', // entering | flee | down | escaped
      hp: 100,
      alive: true,
      yaw: initialYaw,
      phase: 0,
      collapseProgress: 0,
      targetX: mx,
      targetZ: mz,
      pauseTimer: 0
    };
    hitboxMeshes = rig.hitboxes;
    if (preyShadowMesh) {
      preyShadowMesh.scale.set(isWolf ? 0.85 : 1.25, 1, isWolf ? 1.1 : 1.55);
      preyShadowMesh.position.set(ex, ey + 0.04, ez);
    }
    deerWoundedThisRound = false;
    roundCalmTimer = CALM_ALERT_TIME;
    lastRoundShotCount = 0;

    // Frame camera smoothly toward midpoint of the clearing
    var my = getTerrainHeight(mx, mz);
    yaw = Math.atan2(-(mx - baseCamX), -(mz - baseCamZ));
    minYaw = yaw - currentSpot.yawRange;
    maxYaw = yaw + currentSpot.yawRange;
    var dH = Math.sqrt((mx - baseCamX) * (mx - baseCamX) + (mz - baseCamZ) * (mz - baseCamZ));
    pitch = clamp(Math.atan2((my + (isWolf ? 0.65 : 1.2)) - baseCamY, Math.max(1, dH)), currentSpot.pitchMin, currentSpot.pitchMax);
    minPitch = currentSpot.pitchMin;
    maxPitch = currentSpot.pitchMax;

    tryUpgradePreyWithGlb(deer, token);
  }

  function buildProceduralRifle() {
    var grp = new THREE.Group();
    grp.position.set(rifleBaseX, rifleBaseY, rifleBaseZ);
    grp.rotation.set(0, rifleBaseRotY, 0);
    var walnutMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.72, metalness: 0.05 });
    var steelMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.36, metalness: 0.78 });
    var stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.62), walnutMat);
    stock.position.set(0, -0.02, 0.12);
    grp.add(stock);
    var receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.24), steelMat);
    receiver.position.set(0, 0.04, 0.04);
    grp.add(receiver);
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, 0.68, 10), steelMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.048, -0.38);
    grp.add(barrel);
    var scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), steelMat);
    scopeTube.rotation.x = Math.PI * 0.5;
    scopeTube.position.set(0, 0.105, -0.02);
    grp.add(scopeTube);
    boltHandleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.018), steelMat);
    boltHandleMesh.position.set(0.048, 0.048, 0.09);
    grp.add(boltHandleMesh);
    muzzleFlashMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.26, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd578, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    muzzleFlashMesh.rotation.x = -Math.PI * 0.5;
    muzzleFlashMesh.position.set(0, 0.048, -0.78);
    muzzleFlashMesh.visible = false;
    grp.add(muzzleFlashMesh);
    return grp;
  }

  function buildBulletTrace() {
    bulletTracePos = new Float32Array(6);
    var geo = new THREE.BufferGeometry();
    bulletTraceAttr = new THREE.BufferAttribute(bulletTracePos, 3);
    geo.setAttribute('position', bulletTraceAttr);
    bulletTraceMat = new THREE.LineBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0 });
    bulletTraceLine = new THREE.Line(geo, bulletTraceMat);
    bulletTraceLine.frustumCulled = false;
    scene.add(bulletTraceLine);
  }

  function cacheDom() {
    screenEl = document.getElementById('hunt-screen');
    canvasWrapEl = document.getElementById('hunt-canvas-wrap');
    aimPadEl = document.getElementById('hunt-aim-pad');
    loadingEl = document.getElementById('hunt-loading');
    loadingTitleEl = document.getElementById('hunt-loading-title');
    loadingSubEl = document.getElementById('hunt-loading-sub');
    turnBannerEl = document.getElementById('hunt-turn-banner');
    turnKickerEl = document.getElementById('hunt-turn-kicker');
    turnMainEl = document.getElementById('hunt-turn-main');
    turnSubEl = document.getElementById('hunt-turn-sub');
    scopeZoomBtn = document.getElementById('btn-hunt-zoom');
    orangeSegEls = [
      document.getElementById('hunt-orange-ring-1'),
      document.getElementById('hunt-orange-ring-2'),
      document.getElementById('hunt-orange-ring-3'),
      document.getElementById('hunt-orange-ring-4')
    ];
    killcamHudEl = document.getElementById('hunt-killcam-hud');
    killcamPrecEl = document.getElementById('hunt-killcam-prec');
    killcamTitleEl = document.getElementById('hunt-killcam-title');
    xrayModalEl = document.getElementById('hunt-xray-modal');
    xrayBigTotalEl = document.getElementById('xray-big-total');
    xrayBadgeEl = document.getElementById('xray-badge');
    xrayPreyNameEl = document.getElementById('xray-prey-name');
    xrayDeerGrpEl = document.getElementById('xray-svg-deer');
    xrayWolfGrpEl = document.getElementById('xray-svg-wolf');
    xrayOrganEl = document.getElementById('xray-organ');
    xrayBulletLineEl = document.getElementById('xray-bullet-line');
    xrayImpactDotEl = document.getElementById('xray-impact-dot');
    xrayAccEl = document.getElementById('xray-acc');
    xrayOffsetEl = document.getElementById('xray-offset');
    xrayKillPtsEl = document.getElementById('xray-kill-pts');
    xrayPrecPtsEl = document.getElementById('xray-prec-pts');
    xrayTotalPtsEl = document.getElementById('xray-total-pts');
    playerScoreEl = document.getElementById('hunt-player-score');
    rivalScoreEl = document.getElementById('hunt-rival-score');
    rivalNameEl = document.getElementById('hunt-rival-name');
    rivalStatusEl = document.getElementById('hunt-rival-status');
    roundLabelEl = document.getElementById('hunt-round-label');
    rangeEl = document.getElementById('hunt-range');
    spotNameEl = document.getElementById('hunt-spot-name');
    ammoEl = document.getElementById('hunt-ammo');
    pipsEl = document.getElementById('hunt-shots-pips');
    weaponBadgeEl = document.getElementById('hunt-weapon-badge');
    scopeBtn = document.getElementById('btn-hunt-scope');
    fireBtn = document.getElementById('btn-hunt-fire');
    fireCdEl = document.getElementById('hunt-fire-cd');
    exitBtn = document.getElementById('btn-hunt-exit');
    qualityBtn = document.getElementById('btn-hunt-quality');
    hitmarkerEl = document.getElementById('hunt-hitmarker');
  }

  function initScratchObjects() {
    if (scratchRaycaster) return;
    scratchRaycaster = new THREE.Raycaster();
    scratchRaycaster.near = 0.2;
    scratchRaycaster.far = 260;
    scratchDir = new THREE.Vector3();
    scratchOrigin = new THREE.Vector3();
    scratchNdc = new THREE.Vector2(0, 0);
    scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    scratchForward = new THREE.Vector3();
    scratchMuzzleWorld = new THREE.Vector3();
    scratchShotEnd = new THREE.Vector3();
    scratchCamGoal = new THREE.Vector3();
    scratchLookAt = new THREE.Vector3();
    scratchLocalHit = new THREE.Vector3();
    scratchHeadWorld = new THREE.Vector3();
    scratchVitalWorld = new THREE.Vector3();
    scratchToPoint = new THREE.Vector3();
  }

  function audioCall(name) {
    if (window.AudioFX && typeof window.AudioFX[name] === 'function') {
      window.AudioFX[name]();
    }
  }

  function syncHud() {
    if (playerScoreEl) playerScoreEl.textContent = String(playerTotalScore);
    if (rivalScoreEl) rivalScoreEl.textContent = String(rivalTotalScore);
    if (rivalNameEl) rivalNameEl.textContent = rivalName;
    if (roundLabelEl) roundLabelEl.textContent = 'RONDA ' + roundIndex + '/' + TOTAL_ROUNDS;
    if (spotNameEl) spotNameEl.textContent = currentSpot.name;
    if (ammoEl) {
      var aName = currentAmmo ? currentAmmo.name : 'BÁSICA';
      ammoEl.textContent = shotsLeftRound + '/' + SHOTS_PER_ROUND + ' • ' + aName + ' ' + Math.max(0, ammoPoolSnapshot - totalRoundsSpent);
    }
    if (pipsEl && pipsEl.children) {
      for (var p = 0; p < pipsEl.children.length; p++) {
        pipsEl.children[p].classList.toggle('is-full', p < shotsLeftRound);
      }
    }
    if (weaponBadgeEl && currentWeapon) {
      weaponBadgeEl.textContent = currentWeapon.name + ' • POTENCIA ' + currentWeaponPower;
    }
    if (scopeZoomBtn && currentWeapon) {
      var zl = currentWeapon.zoomLevels[zoomIndex] || 4;
      scopeZoomBtn.textContent = 'ZOOM ' + zl + 'X';
    }
    if (qualityBtn) {
      qualityBtn.textContent = getQualityPreset().label;
    }
  }

  function showTurnBanner(kicker, main, sub, isEscaped) {
    if (!turnBannerEl) return;
    if (turnKickerEl) turnKickerEl.textContent = kicker;
    if (turnMainEl) turnMainEl.textContent = main;
    if (turnSubEl) turnSubEl.textContent = sub;
    turnBannerEl.classList.toggle('is-escaped', Boolean(isEscaped));
    turnBannerEl.classList.add('is-visible');
  }

  function hideTurnBanner() {
    if (turnBannerEl) turnBannerEl.classList.remove('is-visible');
  }

  function updateOrangeRingUI() {
    for (segIdx = 0; segIdx < 4; segIdx++) {
      var seg = orangeSegEls[segIdx];
      if (!seg) continue;
      segFrac = clamp(focusCharge * 4.0 - segIdx, 0, 1);
      offsetVal = ORANGE_SEG_LEN * (1.0 - segFrac);
      seg.style.strokeDashoffset = offsetVal.toFixed(1);
      seg.classList.toggle('is-empty', segFrac <= 0.02);
    }
  }

  function updateAspectFraming(w, h) {
    isPortraitAspect = (w / Math.max(1, h)) < 1.0;
    activeHipFov = isPortraitAspect ? HIP_FOV_PORTRAIT : HIP_FOV_LANDSCAPE;
    if (isPortraitAspect) {
      rifleBaseX = 0.22;
      rifleBaseY = -0.42;
      rifleBaseZ = -0.64;
      rifleBaseRotY = 0.14;
    } else {
      rifleBaseX = 0.38;
      rifleBaseY = -0.33;
      rifleBaseZ = -0.60;
      rifleBaseRotY = 0.06;
    }
    if (isScoped) {
      var zl = (currentWeapon && currentWeapon.zoomLevels[zoomIndex]) || 4;
      var scopeBase = isPortraitAspect ? 62.0 : 54.0;
      targetFov = clamp(scopeBase / zl, 4.2, 24.0);
    } else {
      targetFov = activeHipFov;
    }
  }

  function setScopedState(nextScoped) {
    if (!isActive || isEnding || phase !== 'active') return;
    if (isScoped === nextScoped) return;
    isScoped = nextScoped;
    if (screenEl) screenEl.classList.toggle('is-scoped', isScoped);
    if (scopeBtn) scopeBtn.classList.toggle('is-active', isScoped);
    if (rifleGroup) rifleGroup.visible = !isScoped;
    if (isScoped) {
      var zl = (currentWeapon && currentWeapon.zoomLevels[zoomIndex]) || 4;
      var scopeBase = isPortraitAspect ? 62.0 : 54.0;
      targetFov = clamp(scopeBase / zl, 4.2, 24.0);
    } else {
      targetFov = activeHipFov;
    }
    audioCall('playScopeToggle');
    syncHud();
  }

  function cycleZoom() {
    if (!isActive || !isScoped || !currentWeapon) return;
    zoomIndex = (zoomIndex + 1) % currentWeapon.zoomLevels.length;
    var zl = currentWeapon.zoomLevels[zoomIndex] || 4;
    var scopeBase = isPortraitAspect ? 62.0 : 54.0;
    targetFov = clamp(scopeBase / zl, 4.2, 24.0);
    audioCall('playScopeToggle');
    syncHud();
  }

  function tallyRivalRound() {
    // Realistic simulated rival round score (occasionally misses a tough shot)
    var missed = Math.random() < 0.14;
    var gain = missed ? 0 : (270 + Math.floor(Math.random() * 165));
    rivalTotalScore += gain;
    if (rivalStatusEl) {
      rivalStatusEl.textContent = missed ? 'FALLÓ (0)' : ('+' + gain + ' PTS');
    }
  }

  function openXrayBreakdown() {
    phase = 'xray';
    phaseTimer = 2.6;
    if (killcamHudEl) killcamHudEl.classList.remove('is-visible');
    if (xrayModalEl) {
      if (xrayBigTotalEl) xrayBigTotalEl.textContent = '+' + lastShotTotal;
      if (xrayBadgeEl) xrayBadgeEl.textContent = lastShotOneShot ? 'ONE SHOT KILL!' : (lastShotZone === 'head' ? 'TIRO A LA CABEZA' : 'PRESA ABATIDA');

      var isWolf = currentReserva && currentReserva.preyId === 'gray_wolf';
      if (xrayPreyNameEl) {
        xrayPreyNameEl.textContent = (currentReserva && currentReserva.preyName) ? currentReserva.preyName : (isWolf ? 'LOBO GRIS' : 'CIERVO ROJO');
      }
      if (xrayDeerGrpEl) xrayDeerGrpEl.style.display = isWolf ? 'none' : '';
      if (xrayWolfGrpEl) xrayWolfGrpEl.style.display = isWolf ? '' : 'none';

      // Reposition vital organ & bullet trajectory line on active silhouette
      var ox = isWolf
        ? (lastShotZone === 'head' ? 202 : (lastShotZone === 'vitals' ? 156 : 114))
        : (lastShotZone === 'head' ? 206 : (lastShotZone === 'vitals' ? 152 : 116));
      var oy = isWolf
        ? (lastShotZone === 'head' ? 54 : (lastShotZone === 'vitals' ? 78 : 80))
        : (lastShotZone === 'head' ? 38 : (lastShotZone === 'vitals' ? 76 : 74));
      if (xrayOrganEl) {
        xrayOrganEl.setAttribute('cx', String(ox));
        xrayOrganEl.setAttribute('cy', String(oy));
      }
      if (xrayImpactDotEl) {
        xrayImpactDotEl.setAttribute('cx', String(ox));
        xrayImpactDotEl.setAttribute('cy', String(oy));
      }
      if (xrayBulletLineEl) {
        xrayBulletLineEl.setAttribute('x1', String(Math.max(12, ox - 110)));
        xrayBulletLineEl.setAttribute('y1', String(oy + 20));
        xrayBulletLineEl.setAttribute('x2', String(Math.min(248, ox + 75)));
        xrayBulletLineEl.setAttribute('y2', String(Math.max(12, oy - 14)));
      }
      if (xrayAccEl) xrayAccEl.textContent = (lastShotPrec / 10).toFixed(1);
      if (xrayOffsetEl) xrayOffsetEl.textContent = lastShotOffset.toFixed(2);
      if (xrayKillPtsEl) xrayKillPtsEl.textContent = String(lastShotKillPts);
      if (xrayPrecPtsEl) xrayPrecPtsEl.textContent = String(lastShotPrecPts);
      if (xrayTotalPtsEl) xrayTotalPtsEl.textContent = String(lastShotTotal);
      xrayModalEl.classList.add('is-open');
      xrayModalEl.setAttribute('aria-hidden', 'false');
    }
    audioCall('playScoreTally');
    playerTotalScore += lastShotTotal;
    tallyRivalRound();
    syncHud();
  }

  function advanceRoundOrFinish() {
    if (xrayModalEl) {
      xrayModalEl.classList.remove('is-open');
      xrayModalEl.setAttribute('aria-hidden', 'true');
    }
    hideTurnBanner();

    if (roundIndex >= TOTAL_ROUNDS || (ammoPoolSnapshot - totalRoundsSpent) <= 0) {
      pendingEndMatch = true;
      finishMatch();
      return;
    }

    roundIndex += 1;
    shotsLeftRound = Math.min(SHOTS_PER_ROUND, Math.max(1, ammoPoolSnapshot - totalRoundsSpent));
    focusCharge = 1.0;
    updateOrangeRingUI();
    setScopedState(false);
    spawnRoundDeer(sessionToken);
    if (rivalStatusEl) rivalStatusEl.textContent = 'EN ESPERA';
    phase = 'intro';
    phaseTimer = 1.2;
    showTurnBanner('RONDA ' + roundIndex, 'Guest57107', 'TU TURNO', false);
    syncHud();
  }

  function finishMatch() {
    if (isEnding) return;
    isEnding = true;
    phase = 'finished';
    var didWin = playerTotalScore >= rivalTotalScore;
    if (didWin) audioCall('playVictory');
    else audioCall('playDefeat');

    var summary = {
      won: didWin,
      reserva: currentReserva,
      preyBagged: preyBagged,
      preyTarget: TOTAL_ROUNDS,
      roundsSpent: totalRoundsSpent,
      roundsMax: TOTAL_ROUNDS * SHOTS_PER_ROUND,
      bestZoneLabel: bestZoneLabel,
      maxDistance: Math.round(maxDistanceMeters),
      ammoId: currentAmmo ? currentAmmo.id : 'basica',
      playerScore: playerTotalScore,
      rivalScore: rivalTotalScore,
      rivalName: rivalName,
      spotName: currentSpot.name
    };
    if (currentCallbacks && typeof currentCallbacks.onComplete === 'function') {
      currentCallbacks.onComplete(summary);
    }
  }

  function triggerDeerFlee() {
    if (!deer || !deer.alive || deer.state === 'flee') return;
    deer.state = 'flee';
    deer.targetX = currentSpot.escape[0];
    deer.targetZ = currentSpot.escape[1];
    audioCall('playDeerSpook');
  }

  function triggerEscaped() {
    phase = 'escaped';
    phaseTimer = 1.5;
    if (isScoped) {
      isScoped = false;
      if (screenEl) screenEl.classList.remove('is-scoped');
      if (scopeBtn) scopeBtn.classList.remove('is-active');
      if (rifleGroup) rifleGroup.visible = true;
      targetFov = activeHipFov;
    }
    tallyRivalRound();
    showTurnBanner('RONDA ' + roundIndex, '¡PRESA ESCAPADA!', '0 PTS', true);
    syncHud();
  }

  // Shots #1, #2, and #3 deal 100% IDENTICAL damage and carry 100% IDENTICAL scoring potential!
  function fireShot() {
    if (!isActive || isEnding || phase !== 'active' || boltTimer > 0 || shotsLeftRound <= 0) return;
    if (ammoPoolSnapshot - totalRoundsSpent <= 0) return;

    shotsLeftRound -= 1;
    totalRoundsSpent += 1;
    lastRoundShotCount += 1;
    boltTimer = BOLT_COOLDOWN;
    boltSoundPending = true;
    boltSoundTimer = 0.32;
    muzzleFlashTimer = 0.065;
    recoilPitch += isScoped ? 0.036 : 0.048;
    recoilKick = 1.0;
    shakeIntensity = isScoped ? 0.01 : 0.018;

    if (fireBtn) fireBtn.classList.add('is-cycling');
    audioCall('playRifleShot');

    camera.updateMatrixWorld(true);
    if (deer && deer.root) deer.root.updateMatrixWorld(true);

    camera.getWorldDirection(scratchDir);
    scratchOrigin.copy(camera.position);
    scratchRaycaster.set(scratchOrigin, scratchDir);

    var resolvedHit = null;
    var resolvedZone = '';
    var resolvedDist = 0;
    var resolvedPriority = 0;
    var activePreyId = currentReserva && currentReserva.preyId ? currentReserva.preyId : 'red_deer';
    var lb = deer && deer.localBounds ? deer.localBounds : null;

    // Pass 1: Direct raycast against visual .glb / procedural prey meshes
    if (deer && deer.alive && deer.visualMeshes && deer.visualMeshes.length > 0) {
      hitArrayVisualScratch.length = 0;
      scratchRaycaster.intersectObjects(deer.visualMeshes, false, hitArrayVisualScratch);
      if (hitArrayVisualScratch.length > 0) {
        var vHit = hitArrayVisualScratch[0];
        var vZone = 'body';
        if (lb && deer.root) {
          scratchLocalHit.copy(vHit.point);
          deer.root.worldToLocal(scratchLocalHit);
          var yNorm = clamp((scratchLocalHit.y - lb.minY) / Math.max(0.05, lb.sizeY), 0, 1);
          var zNorm = clamp((scratchLocalHit.z - lb.minZ) / Math.max(0.05, lb.sizeZ), 0, 1);
          vZone = classifyPreyLocalZone(yNorm, zNorm, activePreyId);
        }
        resolvedHit = vHit.point;
        resolvedZone = vZone;
        resolvedDist = vHit.distance;
        resolvedPriority = vZone === 'head' ? 3 : (vZone === 'vitals' ? 2 : 1);
      }
    }

    // Pass 2: Local-space zone hitbox raycast (catches grazing shots through antlers/legs/gait offset)
    hitArrayScratch.length = 0;
    scratchRaycaster.intersectObjects(hitboxMeshes, false, hitArrayScratch);
    for (iIdx = 0; iIdx < hitArrayScratch.length; iIdx++) {
      curHit = hitArrayScratch[iIdx];
      curObj = curHit.object;
      curZone = (curObj && curObj.userData && curObj.userData.hitZone) ? curObj.userData.hitZone : 'body';
      curZonePriority = curZone === 'head' ? 3 : (curZone === 'vitals' ? 2 : 1);
      if (curZonePriority > resolvedPriority) {
        resolvedPriority = curZonePriority;
        resolvedHit = curHit.point;
        resolvedZone = curZone;
        resolvedDist = curHit.distance;
      }
    }

    // Pass 3: Generous ~0.18m mobile touch proximity forgiveness around head/vital centers
    if (deer && deer.alive && resolvedPriority < 3) {
      if (deer.hbHead) {
        deer.hbHead.getWorldPosition(scratchHeadWorld);
        scratchToPoint.subVectors(scratchHeadWorld, scratchOrigin);
        var headProj = scratchToPoint.dot(scratchDir);
        if (headProj > 0.5 && scratchRaycaster.ray.distanceToPoint(scratchHeadWorld) <= 0.24) {
          resolvedHit = scratchHeadWorld;
          resolvedZone = 'head';
          resolvedDist = headProj;
          resolvedPriority = 3;
        }
      }
      if (resolvedPriority < 2 && deer.hbVitals) {
        deer.hbVitals.getWorldPosition(scratchVitalWorld);
        scratchToPoint.subVectors(scratchVitalWorld, scratchOrigin);
        var vitProj = scratchToPoint.dot(scratchDir);
        if (vitProj > 0.5 && scratchRaycaster.ray.distanceToPoint(scratchVitalWorld) <= 0.30) {
          resolvedHit = scratchVitalWorld;
          resolvedZone = 'vitals';
          resolvedDist = vitProj;
          resolvedPriority = 2;
        }
      }
    }

    camera.getWorldDirection(scratchForward);
    scratchMuzzleWorld.copy(camera.position).addScaledVector(scratchForward, 1.1);
    scratchMuzzleWorld.y -= 0.14;
    if (resolvedHit) scratchShotEnd.copy(resolvedHit);
    else scratchShotEnd.copy(camera.position).addScaledVector(scratchForward, 140);

    if (bulletTracePos && bulletTraceAttr && bulletTraceMat) {
      bulletTracePos[0] = scratchMuzzleWorld.x;
      bulletTracePos[1] = scratchMuzzleWorld.y;
      bulletTracePos[2] = scratchMuzzleWorld.z;
      bulletTracePos[3] = scratchShotEnd.x;
      bulletTracePos[4] = scratchShotEnd.y;
      bulletTracePos[5] = scratchShotEnd.z;
      bulletTraceAttr.needsUpdate = true;
      bulletTraceMat.opacity = 0.88;
      traceTimer = 0.15;
    }

    var dmgDealt = 0;
    if (resolvedHit && deer && deer.alive) {
      var hitZone = resolvedZone || 'body';
      var distM = Math.round(resolvedDist);
      if (distM > maxDistanceMeters) maxDistanceMeters = distM;
      var zRank = hitZone === 'head' ? 3 : (hitZone === 'vitals' ? 2 : 1);
      if (zRank > bestZoneRank) {
        bestZoneRank = zRank;
        bestZoneLabel = hitZone === 'head' ? 'CABEZA' : (hitZone === 'vitals' ? 'VITAL' : 'CUERPO');
      }

      if (hitmarkerEl) {
        hitmarkerEl.classList.add('is-visible');
        hitmarkerEl.classList.toggle('is-vital', hitZone === 'head' || hitZone === 'vitals');
        hitmarkerTimer = 0.28;
      }

      // 100% EQUAL damage across Shots #1, #2, and #3
      var isLethal = false;
      if (hitZone === 'head' || hitZone === 'vitals') {
        dmgDealt = Math.max(0, Math.round(deer.hp));
        deer.hp = 0;
        isLethal = true;
      } else {
        var ammoMult = currentAmmo && typeof currentAmmo.damageMult === 'number' ? currentAmmo.damageMult : 1.0;
        var powerRatio = currentWeaponPower / 420.0;
        dmgDealt = Math.round(70 * powerRatio * ammoMult);
        deer.hp -= dmgDealt;
        if (deer.hp <= 0) isLethal = true;
      }
      console.log('[SHOT] hit=true zone=' + hitZone + ' dist=' + distM + 'm dmg=' + dmgDealt + ' hp=' + Math.max(0, Math.round(deer.hp)));

      if (isLethal) {
        deer.alive = false;
        deer.state = 'down';
        deer.collapseProgress = 0;
        preyBagged += 1;
        gaitUniforms.uGaitAmp.value = 0.0;
        if (deer.mixer && deer.actions && deer.actions.death) {
          if (deer.activeAction && deer.activeAction !== deer.actions.death) deer.activeAction.stop();
          deer.activeAction = deer.actions.death;
          deer.activeAction.reset().play();
        }

        var wasOneShot = !deerWoundedThisRound;
        var baseKill = (currentReserva && typeof currentReserva.baseKillScore === 'number') ? currentReserva.baseKillScore : 220;
        var killBase = hitZone === 'head' ? (baseKill + 140) : (hitZone === 'vitals' ? (baseKill + 100) : baseKill);
        var precScore = clamp(Math.round(80 + (Math.random() * 18) + (hitZone === 'head' ? 2 : 0)), 72, 100);
        var precPts = Math.round(precScore * 1.12);

        lastShotZone = hitZone;
        lastShotDist = distM;
        lastShotPrec = precScore;
        lastShotOffset = Number((0.05 + (100 - precScore) * 0.015).toFixed(2));
        lastShotKillPts = killBase;
        lastShotPrecPts = precPts;
        lastShotTotal = killBase + precPts;
        lastShotOneShot = wasOneShot;

        audioCall('playVitalHit');
        if (isScoped) {
          isScoped = false;
          if (screenEl) screenEl.classList.remove('is-scoped');
          if (scopeBtn) scopeBtn.classList.remove('is-active');
          if (rifleGroup) rifleGroup.visible = true;
          targetFov = 32;
        }
        if (killcamPrecEl) killcamPrecEl.textContent = 'PRECISIÓN ' + precScore + ' • ' + distM + ' m';
        if (killcamTitleEl) killcamTitleEl.textContent = wasOneShot ? 'ONE SHOT KILL!' : (hitZone === 'head' ? 'TIRO A LA CABEZA' : 'PRESA ABATIDA');
        if (killcamHudEl) killcamHudEl.classList.add('is-visible');
        phase = 'killcam';
        phaseTimer = 1.15;
      } else {
        // Non-lethal body hit wounds & spooks prey immediately into fleeing gallop
        deerWoundedThisRound = true;
        audioCall('playClick');
        triggerDeerFlee();
        if (shotsLeftRound <= 0) {
          triggerEscaped();
        }
      }
    } else {
      console.log('[SHOT] hit=false zone=miss dist=0m dmg=0 hp=' + (deer ? Math.max(0, Math.round(deer.hp)) : 0));
      // Missed shot immediately spooks prey into fleeing gallop (next shots still deal 100% damage!)
      triggerDeerFlee();
      if (shotsLeftRound <= 0) {
        triggerEscaped();
      }
    }

    syncHud();
  }

  function updateDeer(dt) {
    if (!deer) return;

    if (!deer.alive) {
      if (deer.mixer) {
        deer.mixer.update(dt);
      }
      gaitUniforms.uGaitAmp.value = 0.0;
      if (deer.collapseProgress < 1.0) {
        deer.collapseProgress = Math.min(1.0, deer.collapseProgress + dt / 0.55);
        if (deer.glbModel) {
          deer.glbModel.rotation.z = deer.collapseProgress * 1.5;
          deer.glbModel.position.y = deer.collapseProgress * 0.22;
        } else {
          deer.bodyGroup.rotation.z = deer.collapseProgress * 1.48;
          deer.bodyGroup.position.y = 1.06 - deer.collapseProgress * 0.72;
          deer.neckPivot.rotation.x = 0.35 + deer.collapseProgress * 0.52;
        }
      }
      return;
    }

    deer.phase += dt;
    if (phase === 'active') {
      if (deer.state === 'entering') {
        roundCalmTimer -= dt;
        if (roundCalmTimer <= 0) {
          triggerDeerFlee();
        }
      }
    }

    var trotSpd = (currentReserva && typeof currentReserva.trotSpeed === 'number') ? currentReserva.trotSpeed : 4.2;
    var gallopSpd = (currentReserva && typeof currentReserva.gallopSpeed === 'number') ? currentReserva.gallopSpeed : 9.8;
    var speed = deer.state === 'flee' ? gallopSpd : trotSpd;

    if (deer.mixer && deer.actions) {
      var wantAction = deer.state === 'flee' ? deer.actions.gallop : deer.actions.trot;
      if (wantAction && deer.activeAction !== wantAction) {
        if (deer.activeAction) deer.activeAction.fadeOut(0.18);
        wantAction.reset().fadeIn(0.18).play();
        deer.activeAction = wantAction;
      }
      deer.mixer.update(dt);
    } else if (deer.useShaderGait) {
      gaitUniforms.uGaitPhase.value += dt * (deer.state === 'flee' ? 13.5 : 6.2);
      gaitUniforms.uGaitAmp.value = deer.state === 'flee' ? 1.25 : 0.65;
    }

    dx = deer.targetX - deer.root.position.x;
    dz = deer.targetZ - deer.root.position.z;
    distSq = dx * dx + dz * dz;

    if (distSq < 2.4) {
      if (deer.state === 'entering') {
        deer.targetX = currentSpot.escape[0];
        deer.targetZ = currentSpot.escape[1];
      } else if (deer.state === 'flee') {
        gaitUniforms.uGaitAmp.value = 0.0;
        if (phase === 'active') {
          triggerEscaped();
        }
        return;
      }
    } else {
      distVal = Math.sqrt(distSq);
      moveX = dx / distVal;
      moveZ = dz / distVal;
      var nx = deer.root.position.x + moveX * speed * dt;
      var nz = deer.root.position.z + moveZ * speed * dt;
      var ny = getTerrainHeight(nx, nz);
      deer.root.position.set(nx, ny, nz);
      if (preyShadowMesh) {
        preyShadowMesh.position.set(nx, ny + 0.04, nz);
      }

      targetYawVal = Math.atan2(moveX, moveZ);
      yawDiff = targetYawVal - deer.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      deer.yaw += yawDiff * clamp(dt * 5.2, 0, 1);
      deer.root.rotation.y = deer.yaw;

      if (!deer.glbModel) {
        legSwing = Math.sin(deer.phase * (deer.state === 'flee' ? 12.0 : 5.2)) * (deer.state === 'flee' ? 0.68 : 0.34);
        deer.legPivots[0].rotation.x = legSwing;
        deer.legPivots[1].rotation.x = -legSwing;
        deer.legPivots[2].rotation.x = -legSwing;
        deer.legPivots[3].rotation.x = legSwing;
        deer.neckPivot.rotation.x = deer.state === 'flee' ? 0.24 : (0.14 + Math.sin(deer.phase * 2.1) * 0.08);
      }
    }
  }

  function updateRangefinder() {
    if (!rangeEl || !camera) return;
    if (deer && deer.alive) {
      dx = deer.root.position.x - baseCamX;
      dz = deer.root.position.z - baseCamZ;
      rangeEl.textContent = Math.round(Math.sqrt(dx * dx + dz * dz)) + ' m';
      return;
    }
    rangeEl.textContent = '-- m';
  }

  // Zero-allocation 60 FPS main loop
  function animate(nowMs) {
    if (!isActive) {
      rafId = 0;
      return;
    }
    rafId = window.requestAnimationFrame(animate);

    if (lastTimeMs === 0) lastTimeMs = nowMs;
    dtRaw = (nowMs - lastTimeMs) * 0.001;
    lastTimeMs = nowMs;
    if (dtRaw < 0) dtRaw = 0;
    if (dtRaw > 0.05) dtRaw = 0.05;

    // Advance global vegetation wind uniform (zero allocations)
    windUniforms.uWindTime.value += dtRaw;

    // Phase timers
    if (phase === 'intro') {
      phaseTimer -= dtRaw;
      if (phaseTimer <= 0) {
        hideTurnBanner();
        phase = 'active';
      }
    } else if (phase === 'killcam') {
      phaseTimer -= dtRaw;
      if (phaseTimer <= 0) {
        openXrayBreakdown();
      }
    } else if (phase === 'xray') {
      phaseTimer -= dtRaw;
      if (phaseTimer <= 0) {
        advanceRoundOrFinish();
      }
    } else if (phase === 'escaped') {
      phaseTimer -= dtRaw;
      if (phaseTimer <= 0) {
        advanceRoundOrFinish();
      }
    }

    // Orange-ring focus charge & slow-motion
    focusActive = isScoped && phase === 'active' && focusCharge > 0.02;
    if (focusActive) {
      focusCharge = Math.max(0, focusCharge - dtRaw * FOCUS_DRAIN_RATE);
      timeScale = 0.55;
    } else {
      if (!isScoped) {
        focusCharge = Math.min(1, focusCharge + dtRaw * FOCUS_RECOVER_RATE);
      }
      timeScale = phase === 'killcam' ? 0.28 : 1.0;
    }
    if (isScoped) updateOrangeRingUI();
    dtSim = dtRaw * timeScale;

    // Bolt cycle cooldown
    if (boltTimer > 0) {
      boltTimer -= dtRaw;
      if (boltSoundPending && boltSoundTimer > 0) {
        boltSoundTimer -= dtRaw;
        if (boltSoundTimer <= 0) {
          boltSoundPending = false;
          audioCall('playBoltCycle');
        }
      }
      if (fireCdEl) fireCdEl.textContent = boltTimer > 0 ? boltTimer.toFixed(1) + 's' : '';
      if (boltTimer <= 0) {
        boltTimer = 0;
        if (fireBtn) fireBtn.classList.remove('is-cycling');
        if (fireCdEl) fireCdEl.textContent = '';
      }
    }

    // Smooth FOV zoom
    fovLerp = 1.0 - Math.pow(0.0004, dtRaw);
    currentFov += (targetFov - currentFov) * fovLerp;
    if (Math.abs(currentFov - camera.fov) > 0.01) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    if (phase === 'killcam' && deer) {
      // Dramatic slow-mo close-up camera positioned near struck deer
      scratchCamGoal.set(
        deer.root.position.x + Math.cos(deer.yaw + 0.9) * 6.5,
        deer.root.position.y + 2.2,
        deer.root.position.z + Math.sin(deer.yaw + 0.9) * 6.5
      );
      camera.position.lerp(scratchCamGoal, clamp(dtRaw * 6.5, 0, 1));
      scratchLookAt.set(deer.root.position.x, deer.root.position.y + 1.15, deer.root.position.z);
      camera.lookAt(scratchLookAt);
    } else {
      // Organic breathing sway scaled by equipped rifle + ammo stabilityBonus + orange-ring charge
      swayTime += dtRaw;
      var wSway = currentWeapon ? currentWeapon.sway : 1.0;
      var aStab = (currentAmmo && typeof currentAmmo.stabilityBonus === 'number') ? currentAmmo.stabilityBonus : 0;
      var ringMult = isScoped ? (focusCharge > 0.02 ? 0.28 : 1.35) : 0.45;
      swayScale = 0.0036 * wSway * (1.0 - aStab) * ringMult;
      swayX = Math.sin(swayTime * 1.15) * swayScale + Math.sin(swayTime * 0.48) * swayScale * 0.5;
      swayY = Math.cos(swayTime * 1.65) * swayScale * 1.1;

      recoilPitch *= Math.pow(0.004, dtRaw);
      recoilKick *= Math.pow(0.002, dtRaw);
      shakeIntensity *= Math.pow(0.0015, dtRaw);

      camFinalYaw = yaw + swayX + (Math.random() - 0.5) * shakeIntensity;
      camFinalPitch = clamp(pitch + swayY + recoilPitch + (Math.random() - 0.5) * shakeIntensity, minPitch - 0.14, maxPitch + 0.18);
      scratchEuler.set(camFinalPitch, camFinalYaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(scratchEuler);
      camera.position.set(baseCamX, baseCamY, baseCamZ);
    }

    if (rifleGroup && rifleGroup.visible) {
      rifleBobX = Math.sin(swayTime * 1.2) * 0.006;
      rifleBobY = Math.cos(swayTime * 1.8) * 0.006 - recoilKick * 0.04;
      rifleGroup.position.set(rifleBaseX + rifleBobX, rifleBaseY + rifleBobY, rifleBaseZ + recoilKick * 0.08);
      rifleGroup.rotation.set(recoilKick * 0.14, rifleBaseRotY, 0);
      if (boltHandleMesh) {
        boltSlide = boltTimer > 0 ? Math.sin(Math.min(1, boltTimer / BOLT_COOLDOWN) * Math.PI) : 0;
        boltHandleMesh.position.z = 0.09 + boltSlide * 0.09;
        boltHandleMesh.rotation.z = boltSlide * 0.65;
      }
    }

    if (muzzleFlashMesh) {
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer -= dtRaw;
        muzzleFlashMesh.visible = true;
      } else muzzleFlashMesh.visible = false;
    }
    if (traceTimer > 0 && bulletTraceMat) {
      traceTimer -= dtRaw;
      bulletTraceMat.opacity = Math.max(0, traceTimer / 0.15) * 0.88;
    }
    if (hitmarkerTimer > 0 && hitmarkerEl) {
      hitmarkerTimer -= dtRaw;
      if (hitmarkerTimer <= 0) hitmarkerEl.classList.remove('is-visible');
    }

    updateDeer(dtSim);

    rangeUpdateTimer -= dtRaw;
    if (rangeUpdateTimer <= 0) {
      rangeUpdateTimer = 0.18;
      updateRangefinder();
    }

    renderer.render(scene, camera);
    drawCallCount = renderer.info && renderer.info.render ? renderer.info.render.calls : drawCallCount;
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-vendor-src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') { resolve(); return; }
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

  function onAimDown(e) {
    if (!isActive || isEnding || phase !== 'active') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointerId = e.pointerId;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    if (aimPadEl && aimPadEl.setPointerCapture) {
      try { aimPadEl.setPointerCapture(activePointerId); } catch (err) {}
    }
  }

  function onAimMove(e) {
    if (!isActive || activePointerId !== e.pointerId || phase !== 'active') return;
    var dxMove = e.clientX - lastPtrX;
    var dyMove = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    var baseSens = isPortraitAspect ? 0.0046 : 0.0038;
    var sens = baseSens * (currentFov / activeHipFov);
    yaw = clamp(yaw - dxMove * sens, minYaw, maxYaw);
    pitch = clamp(pitch - dyMove * sens, minPitch, maxPitch);
  }

  function onAimUp(e) {
    if (activePointerId !== e.pointerId) return;
    activePointerId = -1;
  }

  function onResize() {
    if (!isActive || !renderer || !camera) return;
    var w = Math.max(1, window.innerWidth || 1);
    var h = Math.max(1, window.innerHeight || 1);
    var preset = getQualityPreset();
    updateAspectFraming(w, h);
    camera.aspect = w / h;
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    renderer.setSize(w, h, false);
  }

  function applyQualityMode(nextId) {
    if (!QUALITY_PRESETS[nextId]) nextId = 'original';
    currentQualityId = nextId;
    var preset = getQualityPreset();
    if (currentPlayerState && window.PlayerStorage && typeof window.PlayerStorage.setGraphicsQuality === 'function') {
      var res = window.PlayerStorage.setGraphicsQuality(currentPlayerState, currentQualityId);
      currentPlayerState = res.state;
    } else if (currentPlayerState) {
      currentPlayerState.graphicsQuality = currentQualityId;
    }

    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
      renderer.shadowMap.enabled = preset.shadows;
      if (sunLight) {
        sunLight.castShadow = preset.shadows;
        if (sunLight.shadow && sunLight.shadow.needsUpdate !== undefined) {
          sunLight.shadow.needsUpdate = true;
        }
      }
      var w = Math.max(1, window.innerWidth || 1);
      var h = Math.max(1, window.innerHeight || 1);
      renderer.setSize(w, h, false);
    }

    if (isActive && scene) {
      buildWoodlandWorld(currentSpot);
      if (deer && deer.root) {
        var nx = deer.root.position.x;
        var nz = deer.root.position.z;
        var ny = getTerrainHeight(nx, nz);
        deer.root.position.y = ny;
        if (preyShadowMesh) {
          preyShadowMesh.position.set(nx, ny + 0.04, nz);
          preyShadowMesh.scale.set(deer.isWolf ? 0.85 : 1.25, 1, deer.isWolf ? 1.1 : 1.55);
        }
        if (deer.glbModel) {
          deer.glbModel.traverse(function (child) {
            if (child && child.isMesh) {
              child.castShadow = preset.shadows;
              child.receiveShadow = preset.shadows;
            }
          });
        }
      }
    }
    syncHud();
  }

  function onScopeClick() { setScopedState(!isScoped); }
  function onZoomClick() { cycleZoom(); }
  function onFireClick() { fireShot(); }
  function onQualityClick() {
    audioCall('playClick');
    var idx = QUALITY_ORDER.indexOf(currentQualityId);
    var next = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
    applyQualityMode(next);
  }
  function onXrayClick() {
    if (phase === 'xray') advanceRoundOrFinish();
  }
  function onExitClick() {
    audioCall('playClick');
    if (currentCallbacks && typeof currentCallbacks.onExit === 'function') currentCallbacks.onExit();
    else exit();
  }

  function bindHuntListeners() {
    if (listenersBound) return;
    listenersBound = true;
    if (aimPadEl) {
      aimPadEl.addEventListener('pointerdown', onAimDown);
      aimPadEl.addEventListener('pointermove', onAimMove);
      aimPadEl.addEventListener('pointerup', onAimUp);
      aimPadEl.addEventListener('pointercancel', onAimUp);
    }
    if (scopeBtn) scopeBtn.addEventListener('click', onScopeClick);
    if (scopeZoomBtn) scopeZoomBtn.addEventListener('click', onZoomClick);
    if (fireBtn) fireBtn.addEventListener('click', onFireClick);
    if (qualityBtn) qualityBtn.addEventListener('click', onQualityClick);
    if (xrayModalEl) xrayModalEl.addEventListener('click', onXrayClick);
    if (exitBtn) exitBtn.addEventListener('click', onExitClick);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
  }

  function unbindHuntListeners() {
    if (!listenersBound) return;
    listenersBound = false;
    if (aimPadEl) {
      aimPadEl.removeEventListener('pointerdown', onAimDown);
      aimPadEl.removeEventListener('pointermove', onAimMove);
      aimPadEl.removeEventListener('pointerup', onAimUp);
      aimPadEl.removeEventListener('pointercancel', onAimUp);
    }
    if (scopeBtn) scopeBtn.removeEventListener('click', onScopeClick);
    if (scopeZoomBtn) scopeZoomBtn.removeEventListener('click', onZoomClick);
    if (fireBtn) fireBtn.removeEventListener('click', onFireClick);
    if (qualityBtn) qualityBtn.removeEventListener('click', onQualityClick);
    if (xrayModalEl) xrayModalEl.removeEventListener('click', onXrayClick);
    if (exitBtn) exitBtn.removeEventListener('click', onExitClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    if (mat.map && mat.map.dispose) mat.map.dispose();
    if (mat.bumpMap && mat.bumpMap.dispose) mat.bumpMap.dispose();
    if (mat.alphaMap && mat.alphaMap.dispose) mat.alphaMap.dispose();
    if (mat.dispose) mat.dispose();
  }

  function exit() {
    sessionToken += 1;
    isActive = false;
    isEnding = false;
    activePointerId = -1;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    unbindHuntListeners();
    removeCurrentDeer();
    disposeWorldRoot();

    if (scene) {
      scene.traverse(function (node) {
        if (node.geometry && node.geometry.dispose) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) {
            for (var i = 0; i < node.material.length; i++) disposeMaterial(node.material[i]);
          } else disposeMaterial(node.material);
        }
      });
    }
    for (var t = 0; t < texturesToDispose.length; t++) {
      if (texturesToDispose[t] && texturesToDispose[t].dispose) texturesToDispose[t].dispose();
    }
    texturesToDispose = [];

    if (renderer) {
      if (renderer.renderLists && renderer.renderLists.dispose) renderer.renderLists.dispose();
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer = null;
    }

    scene = null;
    camera = null;
    sunLight = null;
    worldRoot = null;
    terrainMesh = null;
    preyShadowMesh = null;
    rifleGroup = null;
    boltHandleMesh = null;
    muzzleFlashMesh = null;
    bulletTraceLine = null;
    bulletTracePos = null;
    bulletTraceAttr = null;
    bulletTraceMat = null;
    hfData = null;

    if (screenEl) {
      screenEl.classList.remove('is-active', 'is-scoped');
      screenEl.setAttribute('aria-hidden', 'true');
    }
    if (loadingEl) loadingEl.classList.remove('is-visible');
    if (turnBannerEl) turnBannerEl.classList.remove('is-visible');
    if (killcamHudEl) killcamHudEl.classList.remove('is-visible');
    if (xrayModalEl) xrayModalEl.classList.remove('is-open');
    if (hitmarkerEl) hitmarkerEl.classList.remove('is-visible');
    if (scopeBtn) scopeBtn.classList.remove('is-active');
    if (fireBtn) fireBtn.classList.remove('is-cycling');
    if (fireCdEl) fireCdEl.textContent = '';
  }

  function pickNextSpot() {
    var idx = Math.floor(Math.random() * SPOTS.length);
    if (idx === lastSpotIndex) {
      idx = (idx + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length;
    }
    lastSpotIndex = idx;
    return SPOTS[idx];
  }

  async function start(reservaConfig, playerState, callbacks) {
    exit();
    cacheDom();
    if (!screenEl || !canvasWrapEl) return false;

    var token = ++sessionToken;
    currentSpot = pickNextSpot();
    currentReserva = reservaConfig || { id: 1, title: 'RESERVA 1', biomeLabel: 'Bosque de Caza' };
    currentPlayerState = playerState || { equippedWeaponId: 'm40_hunter', equippedAmmoId: 'basica', ammoBasic: 34, graphicsQuality: 'original' };
    currentCallbacks = callbacks || {};

    var savedQuality = currentPlayerState.graphicsQuality || 'original';
    currentQualityId = QUALITY_PRESETS[savedQuality] ? savedQuality : 'original';
    var preset = getQualityPreset();

    currentWeapon = (window.PlayerStorage && window.PlayerStorage.getWeapon)
      ? window.PlayerStorage.getWeapon(currentPlayerState.equippedWeaponId)
      : { id: 'm40_hunter', name: 'M40 HUNTER', power: 420, zoomLevels: [4, 8], sway: 1.0 };
    currentWeaponPower = (window.PlayerStorage && window.PlayerStorage.getWeaponPower)
      ? window.PlayerStorage.getWeaponPower(currentPlayerState, currentWeapon.id)
      : (currentWeapon.power || 420);

    var eqAmmoId = currentPlayerState.equippedAmmoId || 'basica';
    currentAmmo = (window.PlayerStorage && window.PlayerStorage.getAmmo)
      ? window.PlayerStorage.getAmmo(eqAmmoId)
      : { id: 'basica', name: 'BÁSICA', damageMult: 1.0, penetration: 1.0, stabilityBonus: 0 };

    var activePool = (currentPlayerState.ammoStock && typeof currentPlayerState.ammoStock[eqAmmoId] === 'number')
      ? currentPlayerState.ammoStock[eqAmmoId]
      : (Number(currentPlayerState.ammoBasic) || 0);
    ammoPoolSnapshot = Math.max(0, activePool);

    rivalName = RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)];
    roundIndex = 1;
    playerTotalScore = 0;
    rivalTotalScore = 0;
    shotsLeftRound = Math.min(SHOTS_PER_ROUND, Math.max(1, ammoPoolSnapshot));
    totalRoundsSpent = 0;
    preyBagged = 0;
    bestZoneRank = 0;
    bestZoneLabel = '—';
    maxDistanceMeters = 0;
    pendingEndMatch = false;
    zoomIndex = 0;
    isScoped = false;
    focusCharge = 1.0;
    currentFov = HIP_FOV;
    targetFov = HIP_FOV;
    recoilPitch = 0;
    recoilKick = 0;
    shakeIntensity = 0;
    boltTimer = 0;
    boltSoundPending = false;
    muzzleFlashTimer = 0;
    traceTimer = 0;
    hitmarkerTimer = 0;
    rangeUpdateTimer = 0;

    screenEl.classList.add('is-active');
    screenEl.classList.remove('is-scoped');
    screenEl.setAttribute('aria-hidden', 'false');
    if (loadingTitleEl) loadingTitleEl.textContent = currentSpot.name;
    if (loadingSubEl) loadingSubEl.textContent = 'Preparando puesto de tiro 3D...';
    if (loadingEl) loadingEl.classList.add('is-visible');
    if (rivalStatusEl) rivalStatusEl.textContent = 'EN ESPERA';
    syncHud();
    updateOrangeRingUI();

    try {
      await ensureThreeVendor();
    } catch (e) {
      if (token === sessionToken && loadingSubEl) loadingSubEl.textContent = 'Error cargando motor 3D local';
      setTimeout(exit, 1400);
      return false;
    }
    if (token !== sessionToken) return false;

    initScratchObjects();
    var w = Math.max(1, window.innerWidth || 1);
    var h = Math.max(1, window.innerHeight || 1);
    updateAspectFraming(w, h);
    currentFov = activeHipFov;
    targetFov = activeHipFov;

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    renderer.setSize(w, h, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasWrapEl.innerHTML = '';
    canvasWrapEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(currentSpot.fogColor);
    scene.fog = new THREE.Fog(currentSpot.fogColor, 52, 165);

    camera = new THREE.PerspectiveCamera(activeHipFov, w / h, 0.1, 320);
    scene.add(camera);

    scene.add(createSkyDome(currentSpot.sunPos));
    scene.add(new THREE.HemisphereLight(0xa2c1dc, 0x3b4022, 0.85));
    sunLight = new THREE.DirectionalLight(0xfff0d0, 2.1);
    sunLight.position.set(currentSpot.sunPos[0], currentSpot.sunPos[1], currentSpot.sunPos[2]);
    sunLight.castShadow = preset.shadows;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -32;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -32;
    sunLight.shadow.bias = -0.0006;
    sunLight.target.position.set(currentSpot.mid[0], 2, currentSpot.mid[1]);
    scene.add(sunLight);
    scene.add(sunLight.target);

    var rim = new THREE.DirectionalLight(0x90b6d6, 0.34);
    rim.position.set(-40, 26, 35);
    scene.add(rim);

    buildWoodlandWorld(currentSpot);
    baseCamX = currentSpot.camX;
    baseCamZ = currentSpot.camZ;
    baseCamY = getTerrainHeight(baseCamX, baseCamZ) + currentSpot.eyeHeight;

    rifleGroup = buildProceduralRifle();
    camera.add(rifleGroup);
    tryLoadWeaponGlb(currentWeapon, token);
    buildBulletTrace();
    spawnRoundDeer(token);

    if (loadingEl) loadingEl.classList.remove('is-visible');
    isActive = true;
    isEnding = false;
    phase = 'intro';
    phaseTimer = 1.2;
    lastTimeMs = 0;

    showTurnBanner('RONDA 1', 'Guest57107', 'TU TURNO', false);
    bindHuntListeners();
    syncHud();
    updateRangefinder();

    rafId = window.requestAnimationFrame(animate);
    return true;
  }

  window.Hunt3D = {
    start: start,
    exit: exit,
    getSpots: function () { return SPOTS.slice(); },
    getDrawCalls: function () { return drawCallCount; },
    getStats: function () {
      return {
        quality: currentQualityId,
        drawCalls: drawCallCount,
        grassInstances: worldStats.grassInstances,
        shrubInstances: worldStats.shrubInstances,
        deciduousTrees: worldStats.deciduousTrees,
        leafCardInstances: worldStats.leafCardInstances,
        coniferInstances: worldStats.coniferInstances
      };
    }
  };
})(window, document);
