(function (window, document) {
  'use strict';

  var VENDOR_SCRIPTS = [
    './js/vendor/three.min.js',
    './js/vendor/GLTFLoader.js',
    './js/vendor/DRACOLoader.js'
  ];
  var DRACO_DECODER_PATH = './js/vendor/draco/';
  var VALLEY_GLB_URL = './assets/models/alpine_valley.glb';
  var DEER_GLB_URL = './assets/models/red_deer.glb';

  var MATCH_DURATION = 75.0;
  var MATCH_MAX_ROUNDS = 5;
  var TARGET_PREY_COUNT = 2;
  var HIP_FOV = 58.0;
  var BOLT_COOLDOWN = 1.1;
  var BREATH_DRAIN_RATE = 0.24;
  var BREATH_RECOVER_RATE = 0.16;
  var HEIGHT_GRID = 129;

  // Lazy vendor loader state
  var vendorPromise = null;
  var redDeerProbeState = 'unknown'; // 'unknown' | 'available' | 'missing'
  var weaponProbeCache = {};

  // Active session references
  var isActive = false;
  var isEnding = false;
  var sessionToken = 0;
  var rafId = 0;
  var lastTimeMs = 0;

  var screenEl = null;
  var canvasWrapEl = null;
  var aimPadEl = null;
  var loadingEl = null;
  var loadingTitleEl = null;
  var loadingSubEl = null;
  var scopeZoomBtn = null;
  var staminaFillEl = null;
  var preyCountEl = null;
  var timerEl = null;
  var rangeEl = null;
  var windEl = null;
  var ammoEl = null;
  var fireBtn = null;
  var fireCdEl = null;
  var scopeBtn = null;
  var breathBtn = null;
  var exitBtn = null;
  var hitmarkerEl = null;
  var vitalBannerEl = null;
  var vitalKickerEl = null;
  var vitalMainEl = null;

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

  var currentReserva = null;
  var currentWeapon = null;
  var currentWeaponPower = 420;
  var currentAmmo = null;
  var currentPlayerState = null;
  var currentCallbacks = null;

  // Heightfield cache for O(1) zero-allocation terrain queries
  var hfData = null;
  var hfMinX = -120;
  var hfMaxX = 120;
  var hfMinZ = -140;
  var hfMaxZ = 70;
  var hfSpanX = 240;
  var hfSpanZ = 210;
  var hfInvStepX = 1;
  var hfInvStepZ = 1;
  var waterLevelY = 0.25;

  // Player overlook & camera state
  var baseCamX = 0;
  var baseCamY = 16;
  var baseCamZ = 56;
  var yaw = 0;
  var pitch = -0.05;
  var minYaw = -0.82;
  var maxYaw = 0.82;
  var minPitch = -0.45;
  var maxPitch = 0.32;
  var currentFov = HIP_FOV;
  var targetFov = HIP_FOV;
  var isScoped = false;
  var zoomIndex = 0;
  var isHoldingBreath = false;
  var breathStamina = 1.0;
  var breathBeatTimer = 0;
  var recoilPitch = 0;
  var recoilKick = 0;
  var shakeIntensity = 0;
  var swayTime = 0;
  var muzzleFlashTimer = 0;
  var traceTimer = 0;
  var boltTimer = 0;
  var boltSoundPending = false;
  var boltSoundTimer = 0;
  var hitmarkerTimer = 0;
  var vitalBannerTimer = 0;
  var killSlowMoTimer = 0;
  var endDelayTimer = 0;
  var rangeUpdateTimer = 0;
  var timerHudAccum = 0;
  var lastTimerSec = -1;

  // Match stats & wind
  var timeRemaining = MATCH_DURATION;
  var roundsLeft = MATCH_MAX_ROUNDS;
  var roundsSpent = 0;
  var preyBagged = 0;
  var bestZoneRank = 0; // 0=none, 1=body, 2=vitals, 3=head
  var bestZoneLabel = '—';
  var maxDistanceMeters = 0;
  var windSpeed = 2.6;
  var windDir = 1; // +1 right, -1 left
  var ammoPoolSnapshot = 34;

  // Prey pool (2 stags, zero allocation during rAF)
  var deerList = [];
  var hitboxMeshes = [];
  var hitArrayScratch = [];

  // Pointer aiming state
  var activePointerId = -1;
  var lastPtrX = 0;
  var lastPtrY = 0;
  var listenersBound = false;

  // Pre-allocated math objects (STRICTLY zero allocations inside rAF)
  var scratchRaycaster = null;
  var scratchDir = null;
  var scratchOrigin = null;
  var scratchTarget = null;
  var scratchNdc = null;
  var scratchEuler = null;
  var scratchForward = null;
  var scratchMuzzleWorld = null;
  var scratchShotEnd = null;
  var scratchImpact = null;
  var dtRaw = 0.016;
  var dtSim = 0.016;
  var timeScale = 1.0;
  var swayScale = 1.0;
  var swayX = 0;
  var swayY = 0;
  var fovLerp = 0.1;
  var camFinalPitch = 0;
  var camFinalYaw = 0;
  var iIdx = 0;
  var deerRef = null;
  var moveX = 0;
  var moveZ = 0;
  var dx = 0;
  var dz = 0;
  var distSq = 0;
  var distVal = 0;
  var targetYawVal = 0;
  var yawDiff = 0;
  var legSwing = 0;
  var groundY = 0;
  var rifleBobX = 0;
  var rifleBobY = 0;
  var centerRangeHit = null;
  var bestHit = null;
  var bestHitPriority = 0;
  var curZonePriority = 0;
  var curHit = null;
  var curObj = null;
  var curZone = '';
  var curDeer = null;
  var timerSec = 0;
  var mins = 0;
  var secs = 0;
  var pctStr = '';

  function clamp(v, minVal, maxVal) {
    return v < minVal ? minVal : (v > maxVal ? maxVal : v);
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-vendor-src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') {
          resolve();
          return;
        }
        existing.addEventListener('load', function () { resolve(); }, { once: true });
        existing.addEventListener('error', function () { reject(new Error('Failed to load ' + src)); }, { once: true });
        return;
      }

      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.setAttribute('data-vendor-src', src);
      s.onload = function () {
        s.setAttribute('data-loaded', '1');
        resolve();
      };
      s.onerror = function () {
        reject(new Error('Failed to load ' + src));
      };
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
      .then(function () {
        THREE = window.THREE;
        if (!THREE) {
          throw new Error('THREE namespace unavailable');
        }
        return THREE;
      })
      .catch(function (err) {
        vendorPromise = null;
        throw err;
      });

    return vendorPromise;
  }

  function cacheDom() {
    screenEl = document.getElementById('hunt-screen');
    canvasWrapEl = document.getElementById('hunt-canvas-wrap');
    aimPadEl = document.getElementById('hunt-aim-pad');
    loadingEl = document.getElementById('hunt-loading');
    loadingTitleEl = document.getElementById('hunt-loading-title');
    loadingSubEl = document.getElementById('hunt-loading-sub');
    scopeZoomBtn = document.getElementById('btn-hunt-zoom');
    staminaFillEl = document.getElementById('hunt-stamina-fill');
    preyCountEl = document.getElementById('hunt-prey-count');
    timerEl = document.getElementById('hunt-timer');
    rangeEl = document.getElementById('hunt-range');
    windEl = document.getElementById('hunt-wind');
    ammoEl = document.getElementById('hunt-ammo');
    fireBtn = document.getElementById('btn-hunt-fire');
    fireCdEl = document.getElementById('hunt-fire-cd');
    scopeBtn = document.getElementById('btn-hunt-scope');
    breathBtn = document.getElementById('btn-hunt-breath');
    exitBtn = document.getElementById('btn-hunt-exit');
    hitmarkerEl = document.getElementById('hunt-hitmarker');
    vitalBannerEl = document.getElementById('hunt-vital-banner');
    vitalKickerEl = document.getElementById('hunt-vital-kicker');
    vitalMainEl = document.getElementById('hunt-vital-main');
  }

  function initScratchObjects() {
    if (scratchRaycaster) return;
    scratchRaycaster = new THREE.Raycaster();
    scratchRaycaster.near = 0.2;
    scratchRaycaster.far = 360;
    scratchDir = new THREE.Vector3();
    scratchOrigin = new THREE.Vector3();
    scratchTarget = new THREE.Vector3();
    scratchNdc = new THREE.Vector2(0, 0);
    scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    scratchForward = new THREE.Vector3();
    scratchMuzzleWorld = new THREE.Vector3();
    scratchShotEnd = new THREE.Vector3();
    scratchImpact = new THREE.Vector3();
  }

  function audioCall(name) {
    if (window.AudioFX && typeof window.AudioFX[name] === 'function') {
      window.AudioFX[name]();
    }
  }

  function createSkyDome() {
    var skyGeo = new THREE.SphereGeometry(310, 28, 18);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x416c9c) },
        uMidColor: { value: new THREE.Color(0xa9bfca) },
        uHorizonColor: { value: new THREE.Color(0xf2d1a0) },
        uBaseColor: { value: new THREE.Color(0x8ea0a8) },
        uSunGlow: { value: new THREE.Color(0xffe7b8) },
        uSunDir: { value: new THREE.Vector3(0.58, 0.34, -0.74).normalize() }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uTopColor;',
        'uniform vec3 uMidColor;',
        'uniform vec3 uHorizonColor;',
        'uniform vec3 uBaseColor;',
        'uniform vec3 uSunGlow;',
        'uniform vec3 uSunDir;',
        'varying vec3 vDir;',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '  float h = clamp(d.y, -0.35, 1.0);',
        '  vec3 col = mix(uBaseColor, uHorizonColor, smoothstep(-0.14, 0.04, h));',
        '  col = mix(col, uMidColor, smoothstep(0.04, 0.28, h));',
        '  col = mix(col, uTopColor, smoothstep(0.28, 0.78, h));',
        '  float sd = max(dot(d, normalize(uSunDir)), 0.0);',
        '  float halo = pow(sd, 9.0) * 0.24 + pow(sd, 64.0) * 0.32;',
        '  float disc = smoothstep(0.9965, 0.9992, sd) * 0.52;',
        '  col += uSunGlow * (halo + disc);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    var mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.renderOrder = -10;
    return mesh;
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

  function proceduralHeight(x, z) {
    var valley = Math.min(1.0, Math.abs(x) / 72.0);
    var wall = valley * valley * 28.0;
    var backRise = z < -55 ? Math.pow((-55 - z) / 65.0, 1.7) * 42.0 : 0.0;
    var southOverlook = z > 22 ? Math.min(1.0, (z - 22) / 34.0) * 11.0 : 0.0;
    var hills = (noise2(x * 0.045, z * 0.045) - 0.35) * 7.5 + (noise2(x * 0.11, z * 0.11) - 0.5) * 1.8;
    var h = 2.0 + hills + wall + backRise + southOverlook;
    if (Math.abs(x) < 18 && z > -55 && z < 12) {
      var basin = (1.0 - Math.abs(x) / 18.0) * 0.65;
      h = h * (1.0 - basin) - 0.8 * basin;
    }
    return h;
  }

  function buildProceduralValleyFallback() {
    var group = new THREE.Group();
    var geo = new THREE.PlaneGeometry(240, 220, 72, 72);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = new Float32Array(pos.count * 3);
    var cLow = new THREE.Color(0x284027).convertSRGBToLinear();
    var cMid = new THREE.Color(0x4c6038).convertSRGBToLinear();
    var cRock = new THREE.Color(0x525d66).convertSRGBToLinear();
    var cSnow = new THREE.Color(0xd2dde6).convertSRGBToLinear();
    var work = new THREE.Color();

    for (var i = 0; i < pos.count; i++) {
      var vx = pos.getX(i);
      var vz = pos.getZ(i) - 35;
      var vy = proceduralHeight(vx, vz);
      pos.setXYZ(i, vx, vy, vz);

      work.copy(cLow).lerp(cMid, clamp((vy - 1.5) / 10.0, 0, 1));
      work.lerp(cRock, clamp((vy - 14.0) / 18.0, 0, 1));
      work.lerp(cSnow, clamp((vy - 34.0) / 18.0, 0, 1));
      colors[i * 3] = work.r;
      colors[i * 3 + 1] = work.g;
      colors[i * 3 + 2] = work.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    var mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    var ground = new THREE.Mesh(geo, mat);
    ground.name = 'valley_terrain';
    group.add(ground);

    var waterGeo = new THREE.PlaneGeometry(36, 78);
    waterGeo.rotateX(-Math.PI / 2);
    var waterMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e8c,
      roughness: 0.16,
      metalness: 0.45
    });
    var water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, 0.25, -24);
    water.name = 'alpine_water';
    group.add(water);

    terrainMesh = ground;
    waterLevelY = 0.25;
    return group;
  }

  function bakeHeightfieldFromTerrain(mesh, boundsBox) {
    hfMinX = boundsBox.min.x;
    hfMaxX = boundsBox.max.x;
    hfMinZ = boundsBox.min.z;
    hfMaxZ = boundsBox.max.z;
    hfSpanX = Math.max(1, hfMaxX - hfMinX);
    hfSpanZ = Math.max(1, hfMaxZ - hfMinZ);
    hfInvStepX = (HEIGHT_GRID - 1) / hfSpanX;
    hfInvStepZ = (HEIGHT_GRID - 1) / hfSpanZ;
    hfData = new Float32Array(HEIGHT_GRID * HEIGHT_GRID);

    if (!mesh) {
      for (var gz = 0; gz < HEIGHT_GRID; gz++) {
        var z = hfMinZ + (gz / (HEIGHT_GRID - 1)) * hfSpanZ;
        for (var gx = 0; gx < HEIGHT_GRID; gx++) {
          var x = hfMinX + (gx / (HEIGHT_GRID - 1)) * hfSpanX;
          hfData[gz * HEIGHT_GRID + gx] = proceduralHeight(x, z);
        }
      }
      return;
    }

    var ray = new THREE.Raycaster();
    var origin = new THREE.Vector3();
    var down = new THREE.Vector3(0, -1, 0);
    var startY = boundsBox.max.y + 40;
    ray.near = 0.1;
    ray.far = Math.max(120, boundsBox.max.y - boundsBox.min.y + 100);

    for (var iz = 0; iz < HEIGHT_GRID; iz++) {
      var wz = hfMinZ + (iz / (HEIGHT_GRID - 1)) * hfSpanZ;
      for (var ix = 0; ix < HEIGHT_GRID; ix++) {
        var wx = hfMinX + (ix / (HEIGHT_GRID - 1)) * hfSpanX;
        origin.set(wx, startY, wz);
        ray.set(origin, down);
        var hits = ray.intersectObject(mesh, false);
        hfData[iz * HEIGHT_GRID + ix] = hits.length > 0 ? hits[0].point.y : 0;
      }
    }
  }

  // O(1) bilinear heightfield sample with zero allocations
  function getTerrainHeight(x, z) {
    if (!hfData) return 0;
    var fx = (x - hfMinX) * hfInvStepX;
    var fz = (z - hfMinZ) * hfInvStepZ;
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

    var hx0 = h00 + (h10 - h00) * tx;
    var hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz;
  }

  function loadValleyEnvironment(token) {
    return new Promise(function (resolve) {
      var loader = new THREE.GLTFLoader();
      var dracoLoader = null;
      if (typeof THREE.DRACOLoader === 'function') {
        dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath(DRACO_DECODER_PATH);
        loader.setDRACOLoader(dracoLoader);
      }

      loader.load(
        VALLEY_GLB_URL,
        function onLoad(gltf) {
          if (token !== sessionToken || !scene) {
            if (dracoLoader && dracoLoader.dispose) dracoLoader.dispose();
            resolve(null);
            return;
          }

          var model = gltf.scene;
          var rawBox = new THREE.Box3().setFromObject(model);
          var rawSize = new THREE.Vector3();
          var rawCenter = new THREE.Vector3();
          rawBox.getSize(rawSize);
          rawBox.getCenter(rawCenter);

          var horizSpan = Math.max(rawSize.x, rawSize.z);
          var scale = (horizSpan > 1 && isFinite(horizSpan)) ? (240.0 / horizSpan) : 1.4;
          model.scale.setScalar(scale);

          model.updateMatrixWorld(true);
          var scaledBox = new THREE.Box3().setFromObject(model);
          var scaledCenter = new THREE.Vector3();
          scaledBox.getCenter(scaledCenter);
          model.position.x -= scaledCenter.x;
          model.position.z -= scaledCenter.z + 36.0;
          model.position.y -= scaledBox.min.y + 1.2;
          model.updateMatrixWorld(true);

          terrainMesh = null;
          waterLevelY = -999;

          model.traverse(function (child) {
            if (!child || !child.isMesh) return;
            child.castShadow = false;
            child.receiveShadow = false;

            if (child.geometry) {
              if (!child.geometry.attributes.normal) {
                child.geometry.computeVertexNormals();
              }
              var hasColors = !!(child.geometry.attributes && child.geometry.attributes.color);
              if (hasColors && child.material) {
                child.material.vertexColors = true;
                child.material.needsUpdate = true;
              }
            }

            if (child.name && child.name.indexOf('valley_terrain') !== -1) {
              terrainMesh = child;
            } else if (child.name && child.name.indexOf('alpine_water') !== -1) {
              var wb = new THREE.Box3().setFromObject(child);
              waterLevelY = wb.max.y;
            }
          });

          if (!terrainMesh) {
            model.traverse(function (child) {
              if (!terrainMesh && child && child.isMesh) terrainMesh = child;
            });
          }

          var finalBox = new THREE.Box3().setFromObject(terrainMesh || model);
          bakeHeightfieldFromTerrain(terrainMesh, finalBox);
          if (waterLevelY < -500) {
            waterLevelY = finalBox.min.y + 0.6;
          }
          if (dracoLoader && dracoLoader.dispose) dracoLoader.dispose();
          resolve(model);
        },
        undefined,
        function onError() {
          if (dracoLoader && dracoLoader.dispose) dracoLoader.dispose();
          if (token !== sessionToken || !scene) {
            resolve(null);
            return;
          }
          var fallback = buildProceduralValleyFallback();
          fallback.updateMatrixWorld(true);
          var fbBox = new THREE.Box3().setFromObject(terrainMesh);
          bakeHeightfieldFromTerrain(terrainMesh, fbBox);
          resolve(fallback);
        }
      );
    });
  }

  function hasClearLineOfSight(ex, ey, ez, tx, ty, tz) {
    if (!terrainMesh) return true;
    var o = new THREE.Vector3(ex, ey, ez);
    var d = new THREE.Vector3(tx - ex, ty - ey, tz - ez);
    var dist = d.length();
    if (dist < 1) return true;
    d.divideScalar(dist);
    var r = new THREE.Raycaster(o, d, 1.5, dist - 2.0);
    var hits = r.intersectObject(terrainMesh, false);
    return hits.length === 0;
  }

  function chooseOverlookAndSpawns() {
    // South ridge overlook looking North across the alpine valley clearing
    var camZ = Math.min(hfMaxZ - 14, 52);
    var bestX = 0;
    var bestY = getTerrainHeight(0, camZ) + 4.4;
    for (var cx = -24; cx <= 24; cx += 6) {
      var hy = getTerrainHeight(cx, camZ);
      if (hy > waterLevelY + 6 && hy < 32) {
        bestX = cx;
        bestY = hy + 4.6;
        break;
      }
    }
    baseCamX = bestX;
    baseCamZ = camZ;
    baseCamY = Math.max(waterLevelY + 11.5, bestY);

    var spawns = [];
    // Preferred realistic clearing ranges on left and right valley benches (75m..140m)
    var candidateZones = [
      { xMin: -58, xMax: -22, zMin: -58, zMax: -14 },
      { xMin: 22, xMax: 60, zMin: -82, zMax: -28 },
      { xMin: -46, xMax: 46, zMin: -90, zMax: -46 }
    ];

    for (var zIdx = 0; zIdx < candidateZones.length && spawns.length < 2; zIdx++) {
      var cz = candidateZones[zIdx];
      var found = null;
      var bestScore = -9999;

      for (var tries = 0; tries < 80; tries++) {
        var rx = cz.xMin + Math.random() * (cz.xMax - cz.xMin);
        var rz = cz.zMin + Math.random() * (cz.zMax - cz.zMin);
        var gy = getTerrainHeight(rx, rz);
        if (gy < waterLevelY + 0.65 || gy > waterLevelY + 26) continue;

        var slopeX = Math.abs(getTerrainHeight(rx + 2, rz) - getTerrainHeight(rx - 2, rz)) * 0.25;
        var slopeZ = Math.abs(getTerrainHeight(rx, rz + 2) - getTerrainHeight(rx, rz - 2)) * 0.25;
        if (slopeX > 0.65 || slopeZ > 0.65) continue;

        var ddx = rx - baseCamX;
        var ddz = rz - baseCamZ;
        var d = Math.sqrt(ddx * ddx + ddz * ddz);
        var desiredMin = spawns.length === 0 ? 75 : 108;
        var desiredMax = spawns.length === 0 ? 108 : 142;
        if (d < desiredMin || d > desiredMax) continue;

        if (spawns.length > 0) {
          var sx = rx - spawns[0].x;
          var sz = rz - spawns[0].z;
          if (sx * sx + sz * sz < 32 * 32) continue;
        }

        if (!hasClearLineOfSight(baseCamX, baseCamY, baseCamZ, rx, gy + 1.35, rz)) continue;

        var score = -Math.abs(slopeX + slopeZ) * 10 - Math.abs(d - (desiredMin + desiredMax) * 0.5) * 0.1;
        if (score > bestScore) {
          bestScore = score;
          found = { x: rx, y: gy, z: rz, dist: d };
        }
      }

      if (found) spawns.push(found);
    }

    // Hard fallback if terrain raycheck was overly strict
    if (spawns.length < 1) {
      var sx1 = -34;
      var sz1 = -34;
      spawns.push({ x: sx1, y: Math.max(waterLevelY + 0.8, getTerrainHeight(sx1, sz1)), z: sz1 });
    }
    if (spawns.length < 2) {
      var sx2 = 34;
      var sz2 = -62;
      spawns.push({ x: sx2, y: Math.max(waterLevelY + 0.8, getTerrainHeight(sx2, sz2)), z: sz2 });
    }

    return spawns;
  }

  function buildProceduralRedDeer(isTrophy) {
    var root = new THREE.Group();
    var scale = isTrophy ? 1.18 : 1.02;
    root.scale.setScalar(scale);

    var coatMat = new THREE.MeshStandardMaterial({
      color: isTrophy ? 0x6b4628 : 0x7a5230,
      roughness: 0.9,
      metalness: 0.0
    });
    var maneMat = new THREE.MeshStandardMaterial({
      color: 0x3f2a18,
      roughness: 0.94,
      metalness: 0.0
    });
    var rumpMat = new THREE.MeshStandardMaterial({
      color: 0xdccbb0,
      roughness: 0.92,
      metalness: 0.0
    });
    var antlerMat = new THREE.MeshStandardMaterial({
      color: 0xb9a27e,
      roughness: 0.78,
      metalness: 0.05
    });
    var darkMat = new THREE.MeshStandardMaterial({
      color: 0x1d1814,
      roughness: 0.82,
      metalness: 0.05
    });

    // Body pivot at natural torso height (hooves sit at y=0)
    var bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 1.06, 0);
    root.add(bodyGroup);

    // Barrel torso + chest
    var torsoGeo = new THREE.BoxGeometry(0.62, 0.64, 1.56);
    var torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.set(0, 0.04, 0);
    bodyGroup.add(torso);

    var chestGeo = new THREE.BoxGeometry(0.66, 0.70, 0.56);
    var chest = new THREE.Mesh(chestGeo, maneMat);
    chest.position.set(0, 0.03, 0.56);
    bodyGroup.add(chest);

    // Cream rump patch & short tail
    var rumpGeo = new THREE.BoxGeometry(0.56, 0.44, 0.12);
    var rump = new THREE.Mesh(rumpGeo, rumpMat);
    rump.position.set(0, 0.08, -0.78);
    bodyGroup.add(rump);

    var tailGeo = new THREE.BoxGeometry(0.11, 0.22, 0.08);
    var tail = new THREE.Mesh(tailGeo, rumpMat);
    tail.position.set(0, 0.02, -0.84);
    tail.rotation.x = 0.25;
    bodyGroup.add(tail);

    // Articulated neck + head pivot
    var neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.26, 0.66);
    bodyGroup.add(neckPivot);

    var neckGeo = new THREE.CylinderGeometry(0.16, 0.26, 0.78, 7);
    var neck = new THREE.Mesh(neckGeo, maneMat);
    neck.position.set(0, 0.34, 0.18);
    neck.rotation.x = 0.42;
    neckPivot.add(neck);

    var headGroup = new THREE.Group();
    headGroup.position.set(0, 0.68, 0.34);
    neckPivot.add(headGroup);

    var skullGeo = new THREE.BoxGeometry(0.26, 0.26, 0.42);
    var skull = new THREE.Mesh(skullGeo, coatMat);
    skull.position.set(0, 0, 0.10);
    headGroup.add(skull);

    var snoutGeo = new THREE.BoxGeometry(0.16, 0.16, 0.32);
    var snout = new THREE.Mesh(snoutGeo, coatMat);
    snout.position.set(0, -0.06, 0.38);
    headGroup.add(snout);

    var noseGeo = new THREE.BoxGeometry(0.12, 0.09, 0.07);
    var nose = new THREE.Mesh(noseGeo, darkMat);
    nose.position.set(0, -0.05, 0.54);
    headGroup.add(nose);

    // Ears
    var earGeo = new THREE.BoxGeometry(0.06, 0.22, 0.10);
    var earL = new THREE.Mesh(earGeo, coatMat);
    earL.position.set(-0.16, 0.14, -0.02);
    earL.rotation.z = 0.55;
    headGroup.add(earL);
    var earR = new THREE.Mesh(earGeo, coatMat);
    earR.position.set(0.16, 0.14, -0.02);
    earR.rotation.z = -0.55;
    headGroup.add(earR);

    // Branched stag antlers
    var beamGeo = new THREE.CylinderGeometry(0.024, 0.036, isTrophy ? 0.88 : 0.72, 6);
    var tineGeo = new THREE.CylinderGeometry(0.014, 0.024, 0.32, 5);
    var crownGeo = new THREE.CylinderGeometry(0.012, 0.022, isTrophy ? 0.34 : 0.24, 5);

    for (var side = -1; side <= 1; side += 2) {
      var aGrp = new THREE.Group();
      aGrp.position.set(side * 0.10, 0.14, -0.04);
      aGrp.rotation.z = -side * 0.42;
      aGrp.rotation.x = -0.32;
      headGroup.add(aGrp);

      var beam = new THREE.Mesh(beamGeo, antlerMat);
      beam.position.set(0, isTrophy ? 0.40 : 0.32, 0);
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

      var crown1 = new THREE.Mesh(crownGeo, antlerMat);
      crown1.position.set(side * 0.12, isTrophy ? 0.78 : 0.62, -0.06);
      crown1.rotation.z = -side * 0.55;
      aGrp.add(crown1);

      if (isTrophy) {
        var crown2 = new THREE.Mesh(crownGeo, antlerMat);
        crown2.position.set(-side * 0.04, 0.80, 0.10);
        crown2.rotation.x = 0.62;
        aGrp.add(crown2);
      }
    }

    // Four articulated leg pivots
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

    // 3 Invisible Raycast Hitboxes parented to anatomy
    var hitMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });

    var hbBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.84, 1.88), hitMat);
    hbBody.position.set(0, 0.04, 0);
    hbBody.userData.hitZone = 'body';
    bodyGroup.add(hbBody);

    var hbVitals = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), hitMat);
    hbVitals.position.set(0, 0.02, 0.36);
    hbVitals.userData.hitZone = 'vitals';
    bodyGroup.add(hbVitals);

    var hbHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), hitMat);
    hbHead.position.set(0, 0.02, 0.14);
    hbHead.userData.hitZone = 'head';
    headGroup.add(hbHead);

    return {
      root: root,
      bodyGroup: bodyGroup,
      neckPivot: neckPivot,
      headGroup: headGroup,
      legPivots: legPivots,
      hitboxes: [hbHead, hbVitals, hbBody]
    };
  }

  function tryUpgradeDeerWithGlb(deerObj, token) {
    if (redDeerProbeState === 'missing') return;
    var loader = new THREE.GLTFLoader();
    if (typeof THREE.DRACOLoader === 'function') {
      var draco = new THREE.DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_PATH);
      loader.setDRACOLoader(draco);
    }
    loader.load(
      DEER_GLB_URL,
      function (gltf) {
        redDeerProbeState = 'available';
        if (token !== sessionToken || !deerObj || !deerObj.root || !gltf || !gltf.scene) return;
        var model = gltf.scene;
        var box = new THREE.Box3().setFromObject(model);
        var size = new THREE.Vector3();
        box.getSize(size);
        var targetH = deerObj.isTrophy ? 2.15 : 1.85;
        if (size.y > 0.05 && isFinite(size.y)) {
          model.scale.setScalar(targetH / size.y);
          model.updateMatrixWorld(true);
          box.setFromObject(model);
          model.position.y -= box.min.y;
        }
        // Hide procedural skin meshes while keeping invisible hitboxes intact
        deerObj.bodyGroup.traverse(function (c) {
          if (c.isMesh && !c.userData.hitZone) c.visible = false;
        });
        deerObj.root.add(model);
      },
      undefined,
      function () {
        redDeerProbeState = 'missing';
      }
    );
  }

  function spawnDeerPair(spawns, token) {
    deerList = [];
    hitboxMeshes = [];

    for (var s = 0; s < TARGET_PREY_COUNT; s++) {
      var sp = spawns[s];
      var isTrophy = s === 1;
      var rig = buildProceduralRedDeer(isTrophy);
      rig.root.position.set(sp.x, sp.y, sp.z);
      // Initial broadside orientation so vitals are cleanly presented
      var initialYaw = (s === 0) ? Math.PI * 0.42 : -Math.PI * 0.46;
      rig.root.rotation.y = initialYaw;
      worldRoot.add(rig.root);

      var deerObj = {
        id: s + 1,
        label: isTrophy ? 'CIERVO TROFEO' : 'CIERVO MACHO',
        isTrophy: isTrophy,
        root: rig.root,
        bodyGroup: rig.bodyGroup,
        neckPivot: rig.neckPivot,
        headGroup: rig.headGroup,
        legPivots: rig.legPivots,
        state: 'graze', // graze | walk | alert | flee | down
        stateTimer: 2.5 + s * 1.8,
        hp: 100,
        alive: true,
        homeX: sp.x,
        homeZ: sp.z,
        targetX: sp.x + (isTrophy ? -12 : 12),
        targetZ: sp.z + 4,
        yaw: initialYaw,
        phase: Math.random() * 6.28,
        collapseProgress: 0,
        fleeYaw: initialYaw
      };

      for (var h = 0; h < rig.hitboxes.length; h++) {
        rig.hitboxes[h].userData.deerRef = deerObj;
        hitboxMeshes.push(rig.hitboxes[h]);
      }

      deerList.push(deerObj);
      tryUpgradeDeerWithGlb(deerObj, token);
    }
  }

  function buildProceduralRifle() {
    var grp = new THREE.Group();
    grp.position.set(0.32, -0.28, -0.58);

    var walnutMat = new THREE.MeshStandardMaterial({
      color: 0x4b2e19,
      roughness: 0.72,
      metalness: 0.05
    });
    var steelMat = new THREE.MeshStandardMaterial({
      color: 0x262c33,
      roughness: 0.36,
      metalness: 0.78
    });
    var lensMat = new THREE.MeshStandardMaterial({
      color: 0x163c54,
      roughness: 0.12,
      metalness: 0.9
    });

    // Stock / forend
    var stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.62), walnutMat);
    stock.position.set(0, -0.02, 0.12);
    grp.add(stock);

    // Receiver
    var receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.24), steelMat);
    receiver.position.set(0, 0.04, 0.04);
    grp.add(receiver);

    // Fluted long barrel
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, 0.68, 10), steelMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.048, -0.38);
    grp.add(barrel);

    // Scope tube + objective bell
    var scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), steelMat);
    scopeTube.rotation.x = Math.PI * 0.5;
    scopeTube.position.set(0, 0.105, -0.02);
    grp.add(scopeTube);

    var objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.08, 10), steelMat);
    objBell.rotation.x = Math.PI * 0.5;
    objBell.position.set(0, 0.105, -0.18);
    grp.add(objBell);

    var lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 10), lensMat);
    lens.position.set(0, 0.105, 0.122);
    grp.add(lens);

    // Animated bolt handle
    boltHandleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.018), steelMat);
    boltHandleMesh.position.set(0.048, 0.048, 0.09);
    grp.add(boltHandleMesh);

    // Muzzle flash sprite-like cross cone
    var flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd578,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    muzzleFlashMesh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), flashMat);
    muzzleFlashMesh.rotation.x = -Math.PI * 0.5;
    muzzleFlashMesh.position.set(0, 0.048, -0.78);
    muzzleFlashMesh.visible = false;
    grp.add(muzzleFlashMesh);

    return grp;
  }

  function tryUpgradeWeaponWithGlb(weapon, token) {
    if (!weapon || !weapon.model) return;
    if (weaponProbeCache[weapon.model] === 'missing') return;

    var loader = new THREE.GLTFLoader();
    loader.load(
      weapon.model,
      function (gltf) {
        weaponProbeCache[weapon.model] = 'available';
        if (token !== sessionToken || !rifleGroup || !gltf || !gltf.scene) return;
        var model = gltf.scene;
        var box = new THREE.Box3().setFromObject(model);
        var size = new THREE.Vector3();
        box.getSize(size);
        var maxSpan = Math.max(size.x, size.y, size.z);
        if (maxSpan > 0.01 && isFinite(maxSpan)) {
          model.scale.setScalar(0.95 / maxSpan);
        }
        model.position.set(0, 0.0, -0.15);
        rifleGroup.traverse(function (c) {
          if (c.isMesh && c !== muzzleFlashMesh && c !== boltHandleMesh) c.visible = false;
        });
        rifleGroup.add(model);
      },
      undefined,
      function () {
        weaponProbeCache[weapon.model] = 'missing';
      }
    );
  }

  function buildBulletTrace() {
    bulletTracePos = new Float32Array(6);
    var geo = new THREE.BufferGeometry();
    bulletTraceAttr = new THREE.BufferAttribute(bulletTracePos, 3);
    geo.setAttribute('position', bulletTraceAttr);
    bulletTraceMat = new THREE.LineBasicMaterial({
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.0
    });
    bulletTraceLine = new THREE.Line(geo, bulletTraceMat);
    bulletTraceLine.frustumCulled = false;
    scene.add(bulletTraceLine);
  }

  function formatTimer(secTotal) {
    timerSec = Math.max(0, Math.ceil(secTotal));
    mins = Math.floor(timerSec / 60);
    secs = timerSec % 60;
    return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function syncHuntHud() {
    if (preyCountEl) {
      preyCountEl.textContent = preyBagged + '/' + TARGET_PREY_COUNT;
    }
    if (timerEl) {
      timerEl.textContent = formatTimer(timeRemaining);
    }
    if (ammoEl) {
      var aLabel = currentAmmo ? currentAmmo.name : 'BÁSICA';
      ammoEl.textContent = roundsLeft + '/' + MATCH_MAX_ROUNDS + ' • ' + aLabel + ' ' + Math.max(0, ammoPoolSnapshot - roundsSpent);
    }
    if (windEl) {
      windEl.textContent = 'VIENTO ' + windSpeed.toFixed(1) + ' m/s ' + (windDir > 0 ? '→' : '←');
    }
    if (scopeZoomBtn && currentWeapon) {
      var zl = currentWeapon.zoomLevels[zoomIndex] || 4;
      scopeZoomBtn.textContent = 'ZOOM ' + zl + 'x';
    }
  }

  function setScopedState(nextScoped) {
    if (!isActive || isEnding) return;
    if (isScoped === nextScoped) return;
    isScoped = nextScoped;
    if (screenEl) {
      screenEl.classList.toggle('is-scoped', isScoped);
    }
    if (scopeBtn) {
      scopeBtn.classList.toggle('is-active', isScoped);
    }
    if (rifleGroup) {
      rifleGroup.visible = !isScoped;
    }
    if (isScoped) {
      var zl = (currentWeapon && currentWeapon.zoomLevels[zoomIndex]) || 4;
      targetFov = clamp(56.0 / zl, 3.8, 20.0);
    } else {
      targetFov = HIP_FOV;
      isHoldingBreath = false;
      if (breathBtn) breathBtn.classList.remove('is-holding');
    }
    audioCall('playScopeToggle');
    syncHuntHud();
  }

  function cycleZoom() {
    if (!isActive || !isScoped || !currentWeapon) return;
    zoomIndex = (zoomIndex + 1) % currentWeapon.zoomLevels.length;
    var zl = currentWeapon.zoomLevels[zoomIndex] || 4;
    targetFov = clamp(56.0 / zl, 3.8, 20.0);
    audioCall('playScopeToggle');
    syncHuntHud();
  }

  function setHoldingBreath(hold) {
    if (!isActive || isEnding || !isScoped) {
      isHoldingBreath = false;
      if (breathBtn) breathBtn.classList.remove('is-holding');
      return;
    }
    if (hold && breathStamina <= 0.08) return;
    isHoldingBreath = hold;
    if (breathBtn) {
      breathBtn.classList.toggle('is-holding', isHoldingBreath);
    }
    if (isHoldingBreath) {
      breathBeatTimer = 0.05;
    }
  }

  function showVitalFeedback(zone, distanceM, isKill) {
    if (hitmarkerEl) {
      hitmarkerEl.classList.add('is-visible');
      hitmarkerEl.classList.toggle('is-vital', zone === 'head' || zone === 'vitals');
      hitmarkerTimer = 0.28;
    }
    if (vitalBannerEl && vitalKickerEl && vitalMainEl) {
      var kicker = 'IMPACTO AL CUERPO';
      var title = 'HERIDO • ' + distanceM + ' m';
      if (zone === 'head') {
        kicker = 'TIRO A LA CABEZA (2.5x)';
        title = 'CABEZA • ' + distanceM + ' m';
      } else if (zone === 'vitals') {
        kicker = 'TIRO VITAL (2.0x)';
        title = 'CORAZÓN / PULMÓN • ' + distanceM + ' m';
      } else if (isKill) {
        kicker = 'PRESA ABATIDA';
        title = 'CUERPO • ' + distanceM + ' m';
      }
      vitalKickerEl.textContent = kicker;
      vitalMainEl.textContent = title;
      vitalBannerEl.classList.toggle('is-body', zone === 'body');
      vitalBannerEl.classList.add('is-visible');
      vitalBannerTimer = isKill ? 1.55 : 1.0;
    }
  }

  function spookAllAliveDeer(exceptDeer) {
    for (var s = 0; s < deerList.length; s++) {
      var d = deerList[s];
      if (!d.alive) continue;
      if (d === exceptDeer) {
        d.state = 'flee';
        d.stateTimer = 4.5;
        d.fleeYaw = Math.atan2(d.root.position.x - baseCamX, d.root.position.z - baseCamZ) + (Math.random() - 0.5) * 0.9;
      } else if (d.state !== 'flee') {
        d.state = 'alert';
        d.stateTimer = 2.6;
      }
    }
  }

  function finishExpedition(didWin) {
    if (isEnding) return;
    isEnding = true;
    isHoldingBreath = false;
    if (breathBtn) breathBtn.classList.remove('is-holding');

    if (didWin) {
      audioCall('playVictory');
    } else {
      audioCall('playDefeat');
    }

    var summary = {
      won: didWin,
      reserva: currentReserva,
      preyBagged: preyBagged,
      preyTarget: TARGET_PREY_COUNT,
      roundsSpent: roundsSpent,
      roundsMax: MATCH_MAX_ROUNDS,
      bestZoneLabel: bestZoneLabel,
      maxDistance: Math.round(maxDistanceMeters),
      ammoId: currentAmmo ? currentAmmo.id : 'basica'
    };

    if (currentCallbacks && typeof currentCallbacks.onComplete === 'function') {
      currentCallbacks.onComplete(summary);
    }
  }

  function fireShot() {
    if (!isActive || isEnding || boltTimer > 0 || roundsLeft <= 0) return;
    if (ammoPoolSnapshot - roundsSpent <= 0) return;

    roundsLeft -= 1;
    roundsSpent += 1;
    boltTimer = BOLT_COOLDOWN;
    boltSoundPending = true;
    boltSoundTimer = 0.36;
    muzzleFlashTimer = 0.065;
    recoilPitch += isScoped ? 0.042 : 0.055;
    recoilKick = 1.0;
    shakeIntensity = isScoped ? 0.012 : 0.02;

    if (fireBtn) fireBtn.classList.add('is-cycling');
    audioCall('playRifleShot');

    // Compute aimed ray from camera center including slight bullet drop + wind drift
    camera.getWorldDirection(scratchDir);
    scratchOrigin.copy(camera.position);

    scratchRaycaster.set(scratchOrigin, scratchDir);
    hitArrayScratch.length = 0;
    scratchRaycaster.intersectObjects(hitboxMeshes, false, hitArrayScratch);

    // Resolve best vital hitbox along the bullet ray (head > vitals > body)
    bestHit = null;
    bestHitPriority = 0;
    for (iIdx = 0; iIdx < hitArrayScratch.length; iIdx++) {
      curHit = hitArrayScratch[iIdx];
      curObj = curHit.object;
      curDeer = curObj && curObj.userData ? curObj.userData.deerRef : null;
      if (!curDeer || !curDeer.alive) continue;

      curZone = curObj.userData.hitZone || 'body';
      // Apply mild wind compensation realism only when outside vital center
      curZonePriority = curZone === 'head' ? 3 : (curZone === 'vitals' ? 2 : 1);
      if (curZonePriority > bestHitPriority) {
        bestHitPriority = curZonePriority;
        bestHit = curHit;
      }
    }

    // Bullet tracer visual
    camera.getWorldDirection(scratchForward);
    scratchMuzzleWorld.copy(camera.position)
      .addScaledVector(scratchForward, 1.2);
    scratchMuzzleWorld.y -= 0.14;

    if (bestHit) {
      scratchShotEnd.copy(bestHit.point);
    } else {
      scratchShotEnd.copy(camera.position).addScaledVector(scratchForward, 165);
      // Subtle downward arc for distant miss
      scratchShotEnd.y -= 0.85;
    }

    if (bulletTracePos && bulletTraceAttr && bulletTraceMat) {
      bulletTracePos[0] = scratchMuzzleWorld.x;
      bulletTracePos[1] = scratchMuzzleWorld.y;
      bulletTracePos[2] = scratchMuzzleWorld.z;
      bulletTracePos[3] = scratchShotEnd.x;
      bulletTracePos[4] = scratchShotEnd.y;
      bulletTracePos[5] = scratchShotEnd.z;
      bulletTraceAttr.needsUpdate = true;
      bulletTraceMat.opacity = 0.85;
      traceTimer = 0.14;
    }

    if (bestHit) {
      var hitDeer = bestHit.object.userData.deerRef;
      var hitZone = bestHit.object.userData.hitZone || 'body';
      var distM = Math.round(bestHit.distance);

      if (distM > maxDistanceMeters) maxDistanceMeters = distM;
      var zRank = hitZone === 'head' ? 3 : (hitZone === 'vitals' ? 2 : 1);
      if (zRank > bestZoneRank) {
        bestZoneRank = zRank;
        bestZoneLabel = hitZone === 'head' ? 'CABEZA' : (hitZone === 'vitals' ? 'VITAL' : 'CUERPO');
      }

      var wasKill = false;
      if (hitZone === 'head' || hitZone === 'vitals') {
        hitDeer.hp = 0;
        hitDeer.alive = false;
        hitDeer.state = 'down';
        hitDeer.collapseProgress = 0;
        preyBagged += 1;
        wasKill = true;
        killSlowMoTimer = 0.9;
        audioCall('playVitalHit');
      } else {
        var ammoMult = currentAmmo && typeof currentAmmo.damageMult === 'number' ? currentAmmo.damageMult : 1.0;
        var powerRatio = currentWeaponPower / 420.0;
        hitDeer.hp -= 60 * powerRatio * ammoMult;
        if (hitDeer.hp <= 0) {
          hitDeer.alive = false;
          hitDeer.state = 'down';
          hitDeer.collapseProgress = 0;
          preyBagged += 1;
          wasKill = true;
          killSlowMoTimer = 0.6;
          audioCall('playVitalHit');
        } else {
          audioCall('playClick');
        }
      }

      showVitalFeedback(hitZone, distM, wasKill);
      spookAllAliveDeer(wasKill ? null : hitDeer);

      if (preyBagged >= TARGET_PREY_COUNT) {
        endDelayTimer = 1.15;
      } else if (roundsLeft <= 0) {
        endDelayTimer = 1.15;
      }
    } else {
      spookAllAliveDeer(null);
      if (roundsLeft <= 0) {
        endDelayTimer = 1.0;
      }
    }

    syncHuntHud();
  }

  function updateDeer(dt) {
    for (iIdx = 0; iIdx < deerList.length; iIdx++) {
      deerRef = deerList[iIdx];

      if (!deerRef.alive) {
        if (deerRef.collapseProgress < 1.0) {
          deerRef.collapseProgress = Math.min(1.0, deerRef.collapseProgress + dt * 2.1);
          deerRef.bodyGroup.rotation.z = deerRef.collapseProgress * 1.48;
          deerRef.bodyGroup.position.y = 1.06 - deerRef.collapseProgress * 0.72;
          deerRef.neckPivot.rotation.x = 0.35 + deerRef.collapseProgress * 0.55;
        }
        continue;
      }

      deerRef.phase += dt;
      deerRef.stateTimer -= dt;

      if (deerRef.state === 'graze') {
        deerRef.neckPivot.rotation.x = 0.65 + Math.sin(deerRef.phase * 1.4) * 0.14;
        for (var lg = 0; lg < 4; lg++) {
          deerRef.legPivots[lg].rotation.x = 0;
        }
        if (deerRef.stateTimer <= 0) {
          deerRef.state = 'walk';
          deerRef.stateTimer = 4.5 + Math.random() * 3.0;
          deerRef.targetX = deerRef.homeX + (Math.random() - 0.5) * 26.0;
          deerRef.targetZ = deerRef.homeZ + (Math.random() - 0.5) * 20.0;
        }
      } else if (deerRef.state === 'alert') {
        deerRef.neckPivot.rotation.x = -0.08 + Math.sin(deerRef.phase * 2.0) * 0.04;
        for (var la = 0; la < 4; la++) {
          deerRef.legPivots[la].rotation.x = 0;
        }
        if (deerRef.stateTimer <= 0) {
          deerRef.state = 'graze';
          deerRef.stateTimer = 3.2;
        }
      } else if (deerRef.state === 'walk' || deerRef.state === 'flee') {
        var speed = deerRef.state === 'flee' ? 7.6 : 1.75;
        if (deerRef.state === 'flee') {
          moveX = Math.sin(deerRef.fleeYaw);
          moveZ = Math.cos(deerRef.fleeYaw);
        } else {
          dx = deerRef.targetX - deerRef.root.position.x;
          dz = deerRef.targetZ - deerRef.root.position.z;
          distSq = dx * dx + dz * dz;
          if (distSq < 2.2 || deerRef.stateTimer <= 0) {
            deerRef.state = 'graze';
            deerRef.stateTimer = 3.0 + Math.random() * 2.5;
            continue;
          }
          distVal = Math.sqrt(distSq);
          moveX = dx / distVal;
          moveZ = dz / distVal;
        }

        var nextX = clamp(deerRef.root.position.x + moveX * speed * dt, hfMinX + 14, hfMaxX - 14);
        var nextZ = clamp(deerRef.root.position.z + moveZ * speed * dt, hfMinZ + 14, Math.min(hfMaxZ - 26, baseCamZ - 26));
        var nextY = getTerrainHeight(nextX, nextZ);

        // Keep deer off lake water
        if (nextY < waterLevelY + 0.35) {
          if (deerRef.state === 'flee') {
            deerRef.fleeYaw += 1.2;
          } else {
            deerRef.state = 'graze';
            deerRef.stateTimer = 2.0;
          }
        } else {
          deerRef.root.position.set(nextX, nextY, nextZ);
          targetYawVal = Math.atan2(moveX, moveZ);
          yawDiff = targetYawVal - deerRef.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          deerRef.yaw += yawDiff * clamp(dt * 4.5, 0, 1);
          deerRef.root.rotation.y = deerRef.yaw;

          legSwing = Math.sin(deerRef.phase * (deerRef.state === 'flee' ? 11.0 : 4.2)) * (deerRef.state === 'flee' ? 0.62 : 0.28);
          deerRef.legPivots[0].rotation.x = legSwing;
          deerRef.legPivots[1].rotation.x = -legSwing;
          deerRef.legPivots[2].rotation.x = -legSwing;
          deerRef.legPivots[3].rotation.x = legSwing;
          deerRef.neckPivot.rotation.x = deerRef.state === 'flee' ? 0.22 : 0.08;
        }
      }
    }
  }

  function updateRangefinder() {
    if (!rangeEl || !camera) return;
    scratchRaycaster.setFromCamera(scratchNdc, camera);
    hitArrayScratch.length = 0;
    scratchRaycaster.intersectObjects(hitboxMeshes, false, hitArrayScratch);
    if (hitArrayScratch.length > 0) {
      rangeEl.textContent = Math.round(hitArrayScratch[0].distance) + ' m';
      return;
    }
    if (terrainMesh) {
      hitArrayScratch.length = 0;
      scratchRaycaster.intersectObject(terrainMesh, false, hitArrayScratch);
      if (hitArrayScratch.length > 0 && hitArrayScratch[0].distance < 260) {
        rangeEl.textContent = Math.round(hitArrayScratch[0].distance) + ' m';
        return;
      }
    }
    rangeEl.textContent = '-- m';
  }

  // Zero-allocation 60 FPS hunt loop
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

    // Slow-motion focus during lethal vital confirmation or breath hold
    timeScale = 1.0;
    if (killSlowMoTimer > 0) {
      killSlowMoTimer -= dtRaw;
      timeScale = 0.35;
    } else if (isHoldingBreath && isScoped && breathStamina > 0.02) {
      timeScale = 0.45;
    }
    dtSim = dtRaw * timeScale;

    // Match timer & end delay
    if (!isEnding) {
      if (endDelayTimer > 0) {
        endDelayTimer -= dtRaw;
        if (endDelayTimer <= 0) {
          finishExpedition(preyBagged >= TARGET_PREY_COUNT);
        }
      } else {
        timeRemaining -= dtRaw;
        if (timeRemaining <= 0) {
          timeRemaining = 0;
          finishExpedition(preyBagged >= TARGET_PREY_COUNT);
        }
      }
      timerHudAccum += dtRaw;
      if (timerHudAccum >= 0.2) {
        timerHudAccum = 0;
        var curSec = Math.ceil(timeRemaining);
        if (curSec !== lastTimerSec && timerEl) {
          lastTimerSec = curSec;
          timerEl.textContent = formatTimer(timeRemaining);
        }
      }
    }

    // Breath stamina & heartbeat cue
    if (isHoldingBreath && isScoped && !isEnding) {
      breathStamina -= dtRaw * BREATH_DRAIN_RATE;
      breathBeatTimer -= dtRaw;
      if (breathBeatTimer <= 0) {
        breathBeatTimer = 0.92;
        audioCall('playHeartbeat');
      }
      if (breathStamina <= 0) {
        breathStamina = 0;
        setHoldingBreath(false);
      }
    } else {
      breathStamina = Math.min(1.0, breathStamina + dtRaw * BREATH_RECOVER_RATE);
    }
    if (staminaFillEl) {
      staminaFillEl.style.transform = 'scaleX(' + breathStamina.toFixed(3) + ')';
    }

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
      if (fireCdEl) {
        fireCdEl.textContent = boltTimer > 0 ? boltTimer.toFixed(1) + 's' : '';
      }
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

    // Organic rifle breathing sway (80%+ damped while holding breath)
    swayTime += dtRaw;
    var wSway = currentWeapon ? currentWeapon.sway : 1.0;
    var aStab = (currentAmmo && typeof currentAmmo.stabilityBonus === 'number') ? currentAmmo.stabilityBonus : 0;
    swayScale = (isScoped ? 0.0036 : 0.0018) * wSway * (1.0 - aStab) * (isHoldingBreath ? 0.18 : 1.0);
    swayX = Math.sin(swayTime * 1.15) * swayScale + Math.sin(swayTime * 0.48) * swayScale * 0.5;
    swayY = Math.cos(swayTime * 1.65) * swayScale * 1.15;

    // Recoil recovery & damped shake
    recoilPitch *= Math.pow(0.004, dtRaw);
    recoilKick *= Math.pow(0.002, dtRaw);
    shakeIntensity *= Math.pow(0.0015, dtRaw);

    camFinalYaw = yaw + swayX + (Math.random() - 0.5) * shakeIntensity;
    camFinalPitch = clamp(pitch + swayY + recoilPitch + (Math.random() - 0.5) * shakeIntensity, -0.58, 0.48);

    scratchEuler.set(camFinalPitch, camFinalYaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(scratchEuler);
    camera.position.set(baseCamX, baseCamY, baseCamZ);

    // Subtle hip-fire rifle sway + bolt cycle animation
    if (rifleGroup && rifleGroup.visible) {
      rifleBobX = Math.sin(swayTime * 1.2) * 0.006;
      rifleBobY = Math.cos(swayTime * 1.8) * 0.006 - recoilKick * 0.04;
      rifleGroup.position.set(0.32 + rifleBobX, -0.28 + rifleBobY, -0.58 + recoilKick * 0.08);
      rifleGroup.rotation.set(recoilKick * 0.14, 0, 0);
      if (boltHandleMesh) {
        var boltSlide = boltTimer > 0 ? Math.sin(Math.min(1, boltTimer / BOLT_COOLDOWN) * Math.PI) : 0;
        boltHandleMesh.position.z = 0.09 + boltSlide * 0.09;
        boltHandleMesh.rotation.z = boltSlide * 0.65;
      }
    }

    // Muzzle flash & bullet trace timers
    if (muzzleFlashMesh) {
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer -= dtRaw;
        muzzleFlashMesh.visible = true;
      } else {
        muzzleFlashMesh.visible = false;
      }
    }
    if (traceTimer > 0 && bulletTraceMat) {
      traceTimer -= dtRaw;
      bulletTraceMat.opacity = Math.max(0, traceTimer / 0.14) * 0.85;
    }

    // Hitmarker & Vital banner auto-hide
    if (hitmarkerTimer > 0 && hitmarkerEl) {
      hitmarkerTimer -= dtRaw;
      if (hitmarkerTimer <= 0) hitmarkerEl.classList.remove('is-visible');
    }
    if (vitalBannerTimer > 0 && vitalBannerEl) {
      vitalBannerTimer -= dtRaw;
      if (vitalBannerTimer <= 0) vitalBannerEl.classList.remove('is-visible');
    }

    // Update deer AI & animation
    updateDeer(dtSim);

    // Throttled live rangefinder (~6 Hz)
    rangeUpdateTimer -= dtRaw;
    if (rangeUpdateTimer <= 0) {
      rangeUpdateTimer = 0.16;
      updateRangefinder();
    }

    renderer.render(scene, camera);
  }

  function onAimDown(e) {
    if (!isActive || isEnding) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointerId = e.pointerId;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    if (aimPadEl && aimPadEl.setPointerCapture) {
      try { aimPadEl.setPointerCapture(activePointerId); } catch (err) {}
    }
  }

  function onAimMove(e) {
    if (!isActive || activePointerId !== e.pointerId) return;
    var dxMove = e.clientX - lastPtrX;
    var dyMove = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;

    // Sensitivity automatically scales down proportionally with active zoom
    var sens = 0.0036 * (currentFov / HIP_FOV);
    yaw = clamp(yaw - dxMove * sens, minYaw, maxYaw);
    pitch = clamp(pitch - dyMove * sens, minPitch, maxPitch);
  }

  function onAimUp(e) {
    if (activePointerId !== e.pointerId) return;
    if (aimPadEl && aimPadEl.hasPointerCapture && aimPadEl.hasPointerCapture(activePointerId)) {
      try { aimPadEl.releasePointerCapture(activePointerId); } catch (err) {}
    }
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

  function onScopeClick() {
    setScopedState(!isScoped);
  }

  function onZoomClick() {
    cycleZoom();
  }

  function onFireClick() {
    fireShot();
  }

  function onBreathDown(e) {
    e.preventDefault();
    setHoldingBreath(true);
  }

  function onBreathUp(e) {
    e.preventDefault();
    setHoldingBreath(false);
  }

  function onExitClick() {
    audioCall('playClick');
    if (currentCallbacks && typeof currentCallbacks.onExit === 'function') {
      currentCallbacks.onExit();
    } else {
      exit();
    }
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
    if (breathBtn) {
      breathBtn.addEventListener('pointerdown', onBreathDown);
      breathBtn.addEventListener('pointerup', onBreathUp);
      breathBtn.addEventListener('pointerleave', onBreathUp);
      breathBtn.addEventListener('pointercancel', onBreathUp);
    }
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
    if (breathBtn) {
      breathBtn.removeEventListener('pointerdown', onBreathDown);
      breathBtn.removeEventListener('pointerup', onBreathUp);
      breathBtn.removeEventListener('pointerleave', onBreathUp);
      breathBtn.removeEventListener('pointercancel', onBreathUp);
    }
    if (exitBtn) exitBtn.removeEventListener('click', onExitClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    var keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'envMap'];
    for (var k = 0; k < keys.length; k++) {
      if (mat[keys[k]] && typeof mat[keys[k]].dispose === 'function') {
        mat[keys[k]].dispose();
      }
    }
    if (typeof mat.dispose === 'function') mat.dispose();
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

    if (scene) {
      scene.traverse(function (node) {
        if (node.geometry && typeof node.geometry.dispose === 'function') {
          node.geometry.dispose();
        }
        if (node.material) {
          if (Array.isArray(node.material)) {
            for (var m = 0; m < node.material.length; m++) {
              disposeMaterial(node.material[m]);
            }
          } else {
            disposeMaterial(node.material);
          }
        }
      });
    }

    if (renderer) {
      if (renderer.renderLists && typeof renderer.renderLists.dispose === 'function') {
        renderer.renderLists.dispose();
      }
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
    deerList = [];
    hitboxMeshes = [];
    hfData = null;

    if (screenEl) {
      screenEl.classList.remove('is-active', 'is-scoped');
      screenEl.setAttribute('aria-hidden', 'true');
    }
    if (loadingEl) loadingEl.classList.remove('is-visible');
    if (hitmarkerEl) hitmarkerEl.classList.remove('is-visible');
    if (vitalBannerEl) vitalBannerEl.classList.remove('is-visible');
    if (scopeBtn) scopeBtn.classList.remove('is-active');
    if (breathBtn) breathBtn.classList.remove('is-holding');
    if (fireBtn) fireBtn.classList.remove('is-cycling');
    if (fireCdEl) fireCdEl.textContent = '';
  }

  async function start(reservaConfig, playerState, callbacks) {
    exit();
    cacheDom();
    if (!screenEl || !canvasWrapEl) return false;

    var token = ++sessionToken;
    currentReserva = reservaConfig || { id: 1, title: 'RESERVA 1', biomeLabel: 'Valle Alpino' };
    currentPlayerState = playerState || { equippedWeaponId: 'm40_hunter', ammoBasic: 34 };
    currentCallbacks = callbacks || {};
    currentWeapon = (window.PlayerStorage && typeof window.PlayerStorage.getWeapon === 'function')
      ? window.PlayerStorage.getWeapon(currentPlayerState.equippedWeaponId)
      : { id: 'm40_hunter', name: 'M40 HUNTER', power: 420, zoomLevels: [4, 8], sway: 1.0 };

    currentWeaponPower = (window.PlayerStorage && typeof window.PlayerStorage.getWeaponPower === 'function')
      ? window.PlayerStorage.getWeaponPower(currentPlayerState, currentWeapon.id)
      : (currentWeapon.power || 420);

    var eqAmmoId = currentPlayerState.equippedAmmoId || 'basica';
    currentAmmo = (window.PlayerStorage && typeof window.PlayerStorage.getAmmo === 'function')
      ? window.PlayerStorage.getAmmo(eqAmmoId)
      : { id: 'basica', name: 'BÁSICA', damageMult: 1.0, penetration: 1.0, stabilityBonus: 0 };

    var activePool = (currentPlayerState.ammoStock && typeof currentPlayerState.ammoStock[eqAmmoId] === 'number')
      ? currentPlayerState.ammoStock[eqAmmoId]
      : (Number(currentPlayerState.ammoBasic) || 0);
    ammoPoolSnapshot = Math.max(0, activePool);
    timeRemaining = MATCH_DURATION;
    roundsLeft = Math.min(MATCH_MAX_ROUNDS, Math.max(1, ammoPoolSnapshot));
    roundsSpent = 0;
    preyBagged = 0;
    bestZoneRank = 0;
    bestZoneLabel = '—';
    maxDistanceMeters = 0;
    windSpeed = 1.6 + Math.random() * 2.8;
    windDir = Math.random() > 0.5 ? 1 : -1;
    zoomIndex = 0;
    isScoped = false;
    isHoldingBreath = false;
    breathStamina = 1.0;
    currentFov = HIP_FOV;
    targetFov = HIP_FOV;
    recoilPitch = 0;
    recoilKick = 0;
    shakeIntensity = 0;
    muzzleFlashTimer = 0;
    traceTimer = 0;
    boltTimer = 0;
    boltSoundPending = false;
    hitmarkerTimer = 0;
    vitalBannerTimer = 0;
    killSlowMoTimer = 0;
    endDelayTimer = 0;
    rangeUpdateTimer = 0;
    timerHudAccum = 0;
    lastTimerSec = -1;

    screenEl.classList.add('is-active');
    screenEl.classList.remove('is-scoped');
    screenEl.setAttribute('aria-hidden', 'false');
    if (loadingTitleEl) {
      loadingTitleEl.textContent = (currentReserva.title || 'RESERVA 1') + ' • ' + String(currentReserva.biomeLabel || 'VALLE ALPINO').toUpperCase();
    }
    if (loadingSubEl) {
      loadingSubEl.textContent = 'Cargando escenario 3D y óptica...';
    }
    if (loadingEl) loadingEl.classList.add('is-visible');

    syncHuntHud();

    try {
      await ensureThreeVendor();
    } catch (err) {
      if (token === sessionToken) {
        if (loadingSubEl) loadingSubEl.textContent = 'Error cargando motor 3D local';
        setTimeout(exit, 1400);
      }
      return false;
    }

    if (token !== sessionToken) return false;

    initScratchObjects();

    var width = Math.max(1, window.innerWidth || 1);
    var height = Math.max(1, window.innerHeight || 1);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    canvasWrapEl.innerHTML = '';
    canvasWrapEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xa6b9c4);
    scene.fog = new THREE.FogExp2(0xa8bac4, 0.0040);

    camera = new THREE.PerspectiveCamera(HIP_FOV, width / height, 0.1, 400);
    scene.add(camera);

    // Golden-hour alpine lighting
    scene.add(createSkyDome());
    scene.add(new THREE.HemisphereLight(0xd4e6f8, 0x3f4e2e, 1.12));

    var sunLight = new THREE.DirectionalLight(0xffe1ad, 1.55);
    sunLight.position.set(56, 42, -38);
    sunLight.castShadow = false;
    scene.add(sunLight);

    var rimLight = new THREE.DirectionalLight(0x8ab5df, 0.42);
    rimLight.position.set(-45, 28, 40);
    rimLight.castShadow = false;
    scene.add(rimLight);

    worldRoot = new THREE.Group();
    scene.add(worldRoot);

    var valleyObj = await loadValleyEnvironment(token);
    if (token !== sessionToken || !scene) return false;
    if (valleyObj) worldRoot.add(valleyObj);

    var spawns = chooseOverlookAndSpawns();
    spawnDeerPair(spawns, token);

    // Frame first stag near center of view on spawn
    var firstSp = spawns[0];
    yaw = Math.atan2(-(firstSp.x - baseCamX), -(firstSp.z - baseCamZ));
    var dHoriz = Math.sqrt(Math.pow(firstSp.x - baseCamX, 2) + Math.pow(firstSp.z - baseCamZ, 2));
    pitch = clamp(Math.atan2((firstSp.y + 1.1) - baseCamY, Math.max(1, dHoriz)), minPitch, maxPitch);

    // Hip-fire weapon viewmodel attached to camera
    rifleGroup = buildProceduralRifle();
    camera.add(rifleGroup);
    tryUpgradeWeaponWithGlb(currentWeapon, token);

    buildBulletTrace();

    if (loadingEl) loadingEl.classList.remove('is-visible');

    isActive = true;
    isEnding = false;
    lastTimeMs = 0;
    bindHuntListeners();
    syncHuntHud();
    updateRangefinder();

    rafId = window.requestAnimationFrame(animate);
    return true;
  }

  window.Hunt3D = {
    start: start,
    exit: exit
  };
})(window, document);
