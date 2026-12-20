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
  var BOLT_COOLDOWN = 0.95;
  var CALM_ALERT_TIME = 14.0;
  var FOCUS_DRAIN_RATE = 0.16;
  var FOCUS_RECOVER_RATE = 0.28;
  var ORANGE_SEG_LEN = 256.0;
  var HEIGHT_GRID = 97;
  var WORLD_SIZE = 180.0;
  var HALF_WORLD = WORLD_SIZE * 0.5;

  var RIVAL_NAMES = ['Guest24568', 'Cazador841', 'RangerMX', 'LoboSur92', 'SombraV7'];

  // 4 Fixed Woodland Vantage Spots (varied camera height/angle, lighting & prey corridors 36m–72m)
  var SPOTS = [
    {
      id: 0,
      name: 'LADERA DEL PINAR',
      camX: 0,
      camZ: 46,
      eyeHeight: 2.35,
      yawOffset: 0.0,
      yawRange: 0.72,
      pitchMin: -0.28,
      pitchMax: 0.34,
      sunPos: [52, 46, -34],
      fogColor: 0x9eb4bb,
      fogDensity: 0.0054,
      entry: [-28, -8],
      mid: [0, -14],
      escape: [34, -18],
      trailAxis: 'ridge',
      heroBoulder: null,
      heroLog: [12, 16]
    },
    {
      id: 1,
      name: 'CLARO DE LA ROCA',
      camX: -18,
      camZ: 34,
      eyeHeight: 2.15,
      yawOffset: -0.28,
      yawRange: 0.74,
      pitchMin: -0.32,
      pitchMax: 0.28,
      sunPos: [-48, 42, -26],
      fogColor: 0xaab9ae,
      fogDensity: 0.0050,
      entry: [24, 4],
      mid: [-2, -10],
      escape: [-28, -24],
      trailAxis: 'meadow',
      heroBoulder: [2, -12],
      heroLog: [-10, -2]
    },
    {
      id: 2,
      name: 'SENDERO DEL BOSQUE',
      camX: 16,
      camZ: 52,
      eyeHeight: 3.1,
      yawOffset: 0.22,
      yawRange: 0.68,
      pitchMin: -0.36,
      pitchMax: 0.26,
      sunPos: [38, 52, 22],
      fogColor: 0x8ea6a2,
      fogDensity: 0.0062,
      entry: [-22, -4],
      mid: [4, -12],
      escape: [32, -20],
      trailAxis: 'corridor',
      heroBoulder: null,
      heroLog: [-4, 14]
    },
    {
      id: 3,
      name: 'PRADERA ALTA',
      camX: 6,
      camZ: 42,
      eyeHeight: 2.6,
      yawOffset: 0.08,
      yawRange: 0.76,
      pitchMin: -0.30,
      pitchMax: 0.30,
      sunPos: [-60, 38, -42],
      fogColor: 0xb1bec7,
      fogDensity: 0.0044,
      entry: [30, -12],
      mid: [2, -14],
      escape: [-34, -16],
      trailAxis: 'high',
      heroBoulder: [-14, -6],
      heroLog: [18, 2]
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
  var hitmarkerEl = null;

  // Three.js scene objects
  var THREE = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var worldRoot = null;
  var terrainMesh = null;
  var rifleGroup = null;
  var boltHandleMesh = null;
  var muzzleFlashMesh = null;
  var bulletTraceLine = null;
  var bulletTracePos = null;
  var bulletTraceAttr = null;
  var bulletTraceMat = null;
  var texturesToDispose = [];

  // Single active deer rig per round
  var deer = null;
  var hitboxMeshes = [];
  var hitArrayScratch = [];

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
  function createWoodlandGrassTexture() {
    var size = 512;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#5c6b3e';
    ctx.fillRect(0, 0, size, size);

    // Mottled meadow/moss patches
    for (var i = 0; i < 420; i++) {
      var px = Math.random() * size;
      var py = Math.random() * size;
      var r = 8 + Math.random() * 26;
      var shade = i % 3 === 0 ? 'rgba(72, 86, 46, 0.24)' : (i % 3 === 1 ? 'rgba(108, 118, 66, 0.2)' : 'rgba(98, 84, 54, 0.16)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass blade strokes
    for (var b = 0; b < 3200; b++) {
      var bx = Math.random() * size;
      var by = Math.random() * size;
      ctx.strokeStyle = b % 4 === 0 ? 'rgba(130, 142, 76, 0.34)' : 'rgba(54, 68, 32, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (Math.random() - 0.5) * 3, by - 4 - Math.random() * 6);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.encoding = THREE.sRGBEncoding;
    texturesToDispose.push(tex);
    return tex;
  }

  function createPineBarkTexture() {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 160; i++) {
      var x = Math.random() * size;
      var w = 3 + Math.random() * 7;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 28, 18, 0.45)' : 'rgba(98, 72, 49, 0.32)';
      ctx.fillRect(x, 0, w, size);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.encoding = THREE.sRGBEncoding;
    texturesToDispose.push(tex);
    return tex;
  }

  function createMossyRockTexture() {
    var size = 256;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#6c706a';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 320; i++) {
      var x = Math.random() * size;
      var y = Math.random() * size;
      var r = 4 + Math.random() * 18;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(92, 108, 66, 0.28)' : (i % 2 === 0 ? 'rgba(84, 86, 82, 0.35)' : 'rgba(136, 138, 130, 0.24)');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    texturesToDispose.push(tex);
    return tex;
  }

  function createSkyDome(sunPos) {
    var skyGeo = new THREE.SphereGeometry(260, 24, 16);
    var sunDir = new THREE.Vector3(sunPos[0], sunPos[1], sunPos[2]).normalize();
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x4b7ba8) },
        uMid: { value: new THREE.Color(0xa6bec8) },
        uHorizon: { value: new THREE.Color(0xeed7b0) },
        uBase: { value: new THREE.Color(0x95a89f) },
        uSunGlow: { value: new THREE.Color(0xffeec6) },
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
        '  vec3 col = mix(uBase, uHorizon, smoothstep(-0.15, 0.04, h));',
        '  col = mix(col, uMid, smoothstep(0.04, 0.28, h));',
        '  col = mix(col, uTop, smoothstep(0.28, 0.8, h));',
        '  float sd = max(dot(d, normalize(uSunDir)), 0.0);',
        '  col += uSunGlow * (pow(sd, 10.0) * 0.2 + pow(sd, 64.0) * 0.28);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    var mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.renderOrder = -10;
    return mesh;
  }

  function buildWoodlandWorld(spot) {
    worldRoot = new THREE.Group();
    scene.add(worldRoot);

    var grassTex = createWoodlandGrassTexture();
    var barkTex = createPineBarkTexture();
    var rockTex = createMossyRockTexture();

    // 1. Undulating 180x180m Terrain + baked heightfield
    hfData = new Float32Array(HEIGHT_GRID * HEIGHT_GRID);
    var geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, HEIGHT_GRID - 1, HEIGHT_GRID - 1);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = new Float32Array(pos.count * 3);

    var cGrass = new THREE.Color(0xffffff).convertSRGBToLinear();
    var cTrail = new THREE.Color(0xc2a57c).convertSRGBToLinear();
    var cMoss = new THREE.Color(0x9fb082).convertSRGBToLinear();
    var workCol = new THREE.Color();

    for (var i = 0; i < pos.count; i++) {
      var vx = pos.getX(i);
      var vz = pos.getZ(i);
      var vy = sampleAnalyticalHeight(vx, vz, spot);
      pos.setY(i, vy);

      var ix = i % HEIGHT_GRID;
      var iz = Math.floor(i / HEIGHT_GRID);
      hfData[iz * HEIGHT_GRID + ix] = vy;

      // Subtle dirt game trail along prey corridor
      var dTrail = Math.min(
        pointToSegDist(vx, vz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(vx, vz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      var trailMix = clamp(1.0 - dTrail / 5.2, 0, 1);
      var patch = noise2(vx * 0.08 + 7.1, vz * 0.08 - 2.3);
      workCol.copy(cGrass).lerp(cMoss, patch * 0.38).lerp(cTrail, trailMix * 0.72);
      colors[i * 3] = workCol.r;
      colors[i * 3 + 1] = workCol.g;
      colors[i * 3 + 2] = workCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0
    }));
    worldRoot.add(terrainMesh);

    // 2. Distant misty mountain ring (1 draw call)
    var ridgeGeo = new THREE.CylinderGeometry(128, 138, 42, 48, 1, true);
    var rPos = ridgeGeo.attributes.position;
    for (var ri = 0; ri < rPos.count; ri++) {
      if (rPos.getY(ri) > 0) {
        var ang = Math.atan2(rPos.getZ(ri), rPos.getX(ri));
        var crest = 14 + Math.sin(ang * 5.0 + spot.id) * 9 + Math.cos(ang * 11.0) * 6;
        rPos.setY(ri, crest);
      }
    }
    ridgeGeo.computeVertexNormals();
    var ridgeMesh = new THREE.Mesh(ridgeGeo, new THREE.MeshStandardMaterial({
      color: 0x5c727a,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.BackSide
    }));
    ridgeMesh.position.y = 8;
    worldRoot.add(ridgeMesh);

    // 3. Instanced Woodland Props (Open sightline corridor carved from camera to deer path!)
    var dummy = new THREE.Object3D();
    var maxTrees = 96;
    var treePositions = [];

    for (var ti = 0; ti < 420 && treePositions.length < maxTrees; ti++) {
      var tx = (hash2(ti * 1.7 + spot.id * 11, 3.1) - 0.5) * 142;
      var tz = (hash2(ti * 2.3 + spot.id * 7, 8.9) - 0.5) * 136 - 10;

      // Keep camera perimeter & clearing corridor strictly open
      var dCam = Math.sqrt((tx - spot.camX) * (tx - spot.camX) + (tz - spot.camZ) * (tz - spot.camZ));
      if (dCam < 11) continue;

      var dCorridorA = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.entry[0], spot.entry[1]);
      var dCorridorB = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.mid[0], spot.mid[1]);
      var dCorridorC = pointToSegDist(tx, tz, spot.camX, spot.camZ, spot.escape[0], spot.escape[1]);
      var dPath = Math.min(
        pointToSegDist(tx, tz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(tx, tz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      if (Math.min(dCorridorA, dCorridorB, dCorridorC) < 10.5 || dPath < 9.5) continue;

      treePositions.push({
        x: tx,
        y: getTerrainHeight(tx, tz),
        z: tz,
        sc: 0.78 + hash2(ti, 5.5) * 0.78,
        rot: hash2(ti, 9.2) * Math.PI * 2
      });
    }

    var tCount = treePositions.length;
    var trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.42, 6.2, 6),
      new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94 }),
      tCount
    );
    var folLow = new THREE.InstancedMesh(
      new THREE.ConeGeometry(3.2, 6.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x2c4a2b, roughness: 0.92 }),
      tCount
    );
    var folMid = new THREE.InstancedMesh(
      new THREE.ConeGeometry(2.5, 5.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x355832, roughness: 0.92 }),
      tCount
    );
    var folTop = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.6, 4.0, 7),
      new THREE.MeshStandardMaterial({ color: 0x3d6338, roughness: 0.9 }),
      tCount
    );

    for (var k = 0; k < tCount; k++) {
      var tp = treePositions[k];
      dummy.position.set(tp.x, tp.y + 3.0 * tp.sc, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.setScalar(tp.sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(k, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 6.4 * tp.sc, tp.z);
      dummy.updateMatrix();
      folLow.setMatrixAt(k, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 9.4 * tp.sc, tp.z);
      dummy.updateMatrix();
      folMid.setMatrixAt(k, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 12.1 * tp.sc, tp.z);
      dummy.updateMatrix();
      folTop.setMatrixAt(k, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    folLow.instanceMatrix.needsUpdate = true;
    folMid.instanceMatrix.needsUpdate = true;
    folTop.instanceMatrix.needsUpdate = true;
    worldRoot.add(trunkInst, folLow, folMid, folTop);

    // 4. Instanced mossy granite boulders (keeping prey path clear)
    var rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.92, metalness: 0.04 });
    var rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    var rockCoords = [];
    for (var bi = 0; bi < 120 && rockCoords.length < 34; bi++) {
      var rx = (hash2(bi * 3.1 + spot.id * 5, 1.7) - 0.5) * 110;
      var rz = (hash2(bi * 2.7 + spot.id * 9, 4.3) - 0.5) * 96 - 6;
      var dRPath = Math.min(
        pointToSegDist(rx, rz, spot.entry[0], spot.entry[1], spot.mid[0], spot.mid[1]),
        pointToSegDist(rx, rz, spot.mid[0], spot.mid[1], spot.escape[0], spot.escape[1])
      );
      if (dRPath < 4.5) continue;
      if ((rx - spot.camX) * (rx - spot.camX) + (rz - spot.camZ) * (rz - spot.camZ) < 64) continue;
      rockCoords.push({
        x: rx,
        z: rz,
        sx: 1.0 + hash2(bi, 2.2) * 2.2,
        sy: 0.65 + hash2(bi, 6.1) * 1.15,
        sz: 1.0 + hash2(bi, 8.3) * 1.9,
        rot: hash2(bi, 1.1) * 6.28
      });
    }
    var rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
    for (var rIdx = 0; rIdx < rockCoords.length; rIdx++) {
      var rc = rockCoords[rIdx];
      dummy.position.set(rc.x, getTerrainHeight(rc.x, rc.z) + rc.sy * 0.35, rc.z);
      dummy.rotation.set(0.15, rc.rot, 0.1);
      dummy.scale.set(rc.sx, rc.sy, rc.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rIdx, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    worldRoot.add(rockInst);

    // Optional prominent hero boulder & fallen log per spot
    if (spot.heroBoulder) {
      var hb = new THREE.Mesh(rockGeo, rockMat);
      var hbx = spot.heroBoulder[0];
      var hbz = spot.heroBoulder[1];
      hb.position.set(hbx, getTerrainHeight(hbx, hbz) + 0.9, hbz);
      hb.scale.set(2.8, 1.6, 2.2);
      hb.rotation.set(0.12, 0.7, -0.06);
      worldRoot.add(hb);
    }
    if (spot.heroLog) {
      var logMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 6.5, 7),
        new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95 })
      );
      var lx = spot.heroLog[0];
      var lz = spot.heroLog[1];
      logMesh.position.set(lx, getTerrainHeight(lx, lz) + 0.25, lz);
      logMesh.rotation.set(0.08, 0.55, Math.PI * 0.5);
      worldRoot.add(logMesh);
    }

    // 5. Instanced grass clumps for lush mid-range foreground depth
    var gCount = 220;
    var grassGeo = new THREE.ConeGeometry(0.45, 0.9, 4);
    var grassInst = new THREE.InstancedMesh(
      grassGeo,
      new THREE.MeshStandardMaterial({ color: 0x4f6430, roughness: 0.94 }),
      gCount
    );
    for (var gi = 0; gi < gCount; gi++) {
      var gx = (hash2(gi * 4.3 + spot.id, 12.1) - 0.5) * 96;
      var gz = (hash2(gi * 3.7 + spot.id, 19.7) - 0.5) * 86 - 2;
      var gy = getTerrainHeight(gx, gz);
      dummy.position.set(gx, gy + 0.25, gz);
      dummy.rotation.set((hash2(gi, 3.2) - 0.5) * 0.25, hash2(gi, 7.7) * 6.28, (hash2(gi, 4.9) - 0.5) * 0.25);
      var gSc = 0.65 + hash2(gi, 8.8) * 1.15;
      dummy.scale.set(gSc, gSc * 0.85, gSc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    worldRoot.add(grassInst);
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

    // 3 parented raycast hitboxes (head, vitals heart/lungs, body)
    var hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, opacity: 0, depthWrite: false });
    var hbBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.84, 1.88), hitMat);
    hbBody.position.set(0, 0.04, 0);
    hbBody.userData.hitZone = 'body';
    bodyGroup.add(hbBody);

    var hbVitals = new THREE.Mesh(new THREE.SphereGeometry(0.37, 8, 6), hitMat);
    hbVitals.position.set(0, 0.02, 0.36);
    hbVitals.userData.hitZone = 'vitals';
    bodyGroup.add(hbVitals);

    var hbHead = new THREE.Mesh(new THREE.SphereGeometry(0.33, 8, 6), hitMat);
    hbHead.position.set(0, 0.02, 0.14);
    hbHead.userData.hitZone = 'head';
    headGroup.add(hbHead);

    return { root: root, bodyGroup: bodyGroup, neckPivot: neckPivot, headGroup: headGroup, legPivots: legPivots, hitboxes: [hbHead, hbVitals, hbBody] };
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

  function autoFitPreyHitboxes(deerObj, modelBox, preyId) {
    var size = new THREE.Vector3();
    var center = new THREE.Vector3();
    modelBox.getSize(size);
    modelBox.getCenter(center);

    var W = Math.max(0.35, size.x);
    var H = Math.max(0.45, size.y);
    var L = Math.max(0.65, size.z);
    var minY = modelBox.min.y;
    var minZ = modelBox.min.z;

    if (!deerObj.glbHitGroup) {
      deerObj.glbHitGroup = new THREE.Group();
      deerObj.root.add(deerObj.glbHitGroup);
    }
    while (deerObj.glbHitGroup.children.length > 0) {
      var old = deerObj.glbHitGroup.children[0];
      deerObj.glbHitGroup.remove(old);
      if (old.geometry && old.geometry.dispose) old.geometry.dispose();
    }

    var hitMat = deerObj.hitMat || new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, opacity: 0, depthWrite: false });
    deerObj.hitMat = hitMat;

    var isWolf = preyId === 'gray_wolf';
    // Proportional hitbox bands from spec
    var bodyY0 = (isWolf ? 0.32 : 0.35) * H;
    var bodyY1 = (isWolf ? 0.78 : 0.72) * H;
    var vitY0 = (isWolf ? 0.42 : 0.44) * H;
    var vitY1 = (isWolf ? 0.68 : 0.64) * H;
    var vitZ0 = (isWolf ? 0.06 : 0.08) * L;
    var vitZ1 = (isWolf ? 0.28 : 0.28) * L;
    var headY0 = (isWolf ? 0.56 : 0.58) * H;
    var headY1 = (isWolf ? 0.92 : 0.80) * H;
    var headZ0 = (isWolf ? 0.28 : 0.26) * L;
    var headZ1 = (isWolf ? 0.50 : 0.48) * L;

    var hbBody = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.86, Math.max(0.22, bodyY1 - bodyY0), L * 0.68),
      hitMat
    );
    hbBody.position.set(center.x, minY + (bodyY0 + bodyY1) * 0.5, center.z);
    hbBody.userData.hitZone = 'body';
    deerObj.glbHitGroup.add(hbBody);

    var vitH = Math.max(0.18, vitY1 - vitY0);
    var vitL = Math.max(0.18, vitZ1 - vitZ0);
    var hbVitals = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.92, vitH, vitL),
      hitMat
    );
    hbVitals.position.set(center.x, minY + (vitY0 + vitY1) * 0.5, center.z + (vitZ0 + vitZ1) * 0.5);
    hbVitals.userData.hitZone = 'vitals';
    deerObj.glbHitGroup.add(hbVitals);

    var headH = Math.max(0.18, headY1 - headY0);
    var headL = Math.max(0.18, headZ1 - headZ0);
    var hbHead = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.62, headH, headL),
      hitMat
    );
    hbHead.position.set(center.x, minY + (headY0 + headY1) * 0.5, center.z + (headZ0 + headZ1) * 0.5);
    hbHead.userData.hitZone = 'head';
    deerObj.glbHitGroup.add(hbHead);

    hitboxMeshes = [hbHead, hbVitals, hbBody];
    // Preserve normalized local shader bounds for Mode B
    if (deerObj.rawLocalBounds) {
      gaitUniforms.uMinY.value = deerObj.rawLocalBounds.minY;
      gaitUniforms.uModelHeight.value = Math.max(0.1, deerObj.rawLocalBounds.sizeY);
      gaitUniforms.uMinZ.value = deerObj.rawLocalBounds.minZ;
      gaitUniforms.uModelLength.value = Math.max(0.1, deerObj.rawLocalBounds.sizeZ);
    } else {
      gaitUniforms.uMinY.value = minY;
      gaitUniforms.uModelHeight.value = H;
      gaitUniforms.uMinZ.value = minZ;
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

        // Re-seat hooves/paws strictly at Y = 0 and center X/Z
        var scaledBox = new THREE.Box3().setFromObject(model);
        var scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        model.position.x -= scaledCenter.x;
        model.position.z -= scaledCenter.z;
        model.position.y -= scaledBox.min.y;
        model.updateMatrixWorld(true);

        model.traverse(function (child) {
          if (!child || !child.isMesh) return;
          child.castShadow = false;
          child.receiveShadow = false;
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
        deerObj.useShaderGait = !hasRigAnims;

        if (hasRigAnims) {
          deerObj.mixer = new THREE.AnimationMixer(model);
          deerObj.actions = setupMixerClips(deerObj.mixer, gltf.animations);
          deerObj.activeAction = deerObj.state === 'flee' ? deerObj.actions.gallop : deerObj.actions.trot;
          if (deerObj.activeAction) deerObj.activeAction.play();
        } else {
          gaitUniforms.uGaitAmp.value = deerObj.state === 'flee' ? 1.25 : 0.65;
        }

        deerObj.root.add(model);
        var finalBox = new THREE.Box3().setFromObject(model);
        autoFitPreyHitboxes(deerObj, finalBox, currentReserva ? currentReserva.preyId : 'red_deer');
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
    grp.position.set(0.32, -0.28, -0.58);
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

  function setScopedState(nextScoped) {
    if (!isActive || isEnding || phase !== 'active') return;
    if (isScoped === nextScoped) return;
    isScoped = nextScoped;
    if (screenEl) screenEl.classList.toggle('is-scoped', isScoped);
    if (scopeBtn) scopeBtn.classList.toggle('is-active', isScoped);
    if (rifleGroup) rifleGroup.visible = !isScoped;
    if (isScoped) {
      var zl = (currentWeapon && currentWeapon.zoomLevels[zoomIndex]) || 4;
      targetFov = clamp(54.0 / zl, 3.8, 22.0);
    } else {
      targetFov = HIP_FOV;
    }
    audioCall('playScopeToggle');
    syncHud();
  }

  function cycleZoom() {
    if (!isActive || !isScoped || !currentWeapon) return;
    zoomIndex = (zoomIndex + 1) % currentWeapon.zoomLevels.length;
    var zl = currentWeapon.zoomLevels[zoomIndex] || 4;
    targetFov = clamp(54.0 / zl, 3.8, 22.0);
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
      targetFov = HIP_FOV;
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

    camera.getWorldDirection(scratchDir);
    scratchOrigin.copy(camera.position);
    scratchRaycaster.set(scratchOrigin, scratchDir);
    hitArrayScratch.length = 0;
    scratchRaycaster.intersectObjects(hitboxMeshes, false, hitArrayScratch);

    bestHit = null;
    bestHitPriority = 0;
    for (iIdx = 0; iIdx < hitArrayScratch.length; iIdx++) {
      curHit = hitArrayScratch[iIdx];
      curObj = curHit.object;
      curZone = (curObj && curObj.userData && curObj.userData.hitZone) ? curObj.userData.hitZone : 'body';
      curZonePriority = curZone === 'head' ? 3 : (curZone === 'vitals' ? 2 : 1);
      if (curZonePriority > bestHitPriority) {
        bestHitPriority = curZonePriority;
        bestHit = curHit;
      }
    }

    camera.getWorldDirection(scratchForward);
    scratchMuzzleWorld.copy(camera.position).addScaledVector(scratchForward, 1.1);
    scratchMuzzleWorld.y -= 0.14;
    if (bestHit) scratchShotEnd.copy(bestHit.point);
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

    if (bestHit && deer && deer.alive) {
      var hitZone = bestHit.object.userData.hitZone || 'body';
      var distM = Math.round(bestHit.distance);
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
        deer.hp = 0;
        isLethal = true;
      } else {
        var ammoMult = currentAmmo && typeof currentAmmo.damageMult === 'number' ? currentAmmo.damageMult : 1.0;
        var powerRatio = currentWeaponPower / 420.0;
        deer.hp -= 60 * powerRatio * ammoMult;
        if (deer.hp <= 0) isLethal = true;
      }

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
      rifleGroup.position.set(0.32 + rifleBobX, -0.28 + rifleBobY, -0.58 + recoilKick * 0.08);
      rifleGroup.rotation.set(recoilKick * 0.14, 0, 0);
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
    var sens = 0.0038 * (currentFov / HIP_FOV);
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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
  }

  function onScopeClick() { setScopedState(!isScoped); }
  function onZoomClick() { cycleZoom(); }
  function onFireClick() { fireShot(); }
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
    if (xrayModalEl) xrayModalEl.removeEventListener('click', onXrayClick);
    if (exitBtn) exitBtn.removeEventListener('click', onExitClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    if (mat.map && mat.map.dispose) mat.map.dispose();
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
    worldRoot = null;
    terrainMesh = null;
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
    currentPlayerState = playerState || { equippedWeaponId: 'm40_hunter', equippedAmmoId: 'basica', ammoBasic: 34 };
    currentCallbacks = callbacks || {};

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

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = false;
    canvasWrapEl.innerHTML = '';
    canvasWrapEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(currentSpot.fogColor);
    scene.fog = new THREE.FogExp2(currentSpot.fogColor, currentSpot.fogDensity);

    camera = new THREE.PerspectiveCamera(HIP_FOV, w / h, 0.1, 320);
    scene.add(camera);

    scene.add(createSkyDome(currentSpot.sunPos));
    scene.add(new THREE.HemisphereLight(0xdcebff, 0x3b4d2b, 1.15));
    var sun = new THREE.DirectionalLight(0xffe7ba, 1.55);
    sun.position.set(currentSpot.sunPos[0], currentSpot.sunPos[1], currentSpot.sunPos[2]);
    scene.add(sun);
    var rim = new THREE.DirectionalLight(0x88b4dc, 0.38);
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
    getDrawCalls: function () { return drawCallCount; }
  };
})(window, document);
