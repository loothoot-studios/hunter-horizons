(function (global) {
  'use strict';

  var PARTICLE_COUNT = 140;
  var DEFAULT_MODEL_URL = './assets/models/alpine_valley.glb';
  var DRACO_DECODER_PATH = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/';

  var renderer = null;
  var scene = null;
  var camera = null;
  var canvasEl = null;
  var fallbackGroup = null;
  var loadedModel = null;
  var gltfLoader = null;
  var dracoLoader = null;
  var envRenderTarget = null;

  var isInitialized = false;
  var isRunning = false;
  var isHidden = false;
  var rafId = 0;
  var loadRequestId = 0;

  // Pre-allocated animation scalars & vectors (zero allocations inside animate)
  var lastTimestamp = 0;
  var elapsed = 0;
  var dt = 0.016;
  var damp = 0.065;
  var currentParallax = 0.0;
  var targetParallax = 0.0;
  var camX = 0.0;
  var camY = 8.5;
  var camZ = 25.0;
  var lookX = 0.0;
  var lookY = 4.5;
  var lookZ = -28.0;
  var clampedProgress = 0.0;
  var lookAtTarget = null;

  var particlePositions = null;
  var particleBaseX = null;
  var particleBaseZ = null;
  var particlePhases = null;
  var particleSpeeds = null;
  var particleAttr = null;
  var pIdx = 0;
  var pIdx3 = 0;
  var pPhase = 0.0;
  var pY = 0.0;

  // Deterministic math helpers for terrain sculpting
  function clamp(v, minVal, maxVal) {
    return v < minVal ? minVal : (v > maxVal ? maxVal : v);
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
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

  function fbm(x, z, octaves) {
    var value = 0.0;
    var amp = 0.5;
    var freq = 1.0;
    var norm = 0.0;
    for (var i = 0; i < octaves; i++) {
      value += amp * noise2(x * freq, z * freq);
      norm += amp;
      // Rotate sampling slightly per octave to eliminate grid alignment
      var nx = x * 0.8 - z * 0.6;
      var nz = x * 0.6 + z * 0.8;
      x = nx;
      z = nz;
      freq *= 2.03;
      amp *= 0.5;
    }
    return value / norm;
  }

  function ridgedFbm(x, z, octaves) {
    var sum = 0.0;
    var amp = 0.55;
    var freq = 1.0;
    var weight = 1.0;
    var norm = 0.0;
    for (var i = 0; i < octaves; i++) {
      var n = noise2(x * freq, z * freq) * 2.0 - 1.0;
      var signal = 1.0 - Math.abs(n);
      signal = signal * signal * weight;
      weight = clamp(signal * 1.45, 0.2, 1.0);
      sum += signal * amp;
      norm += amp;
      var nx = x * 0.8 - z * 0.6;
      var nz = x * 0.6 + z * 0.8;
      x = nx;
      z = nz;
      freq *= 2.12;
      amp *= 0.5;
    }
    return sum / norm;
  }

  function sampleTerrainHeight(x, z) {
    // Winding glacial valley centerline
    var valleyCenterX = Math.sin(z * 0.032) * 7.2 + Math.cos(z * 0.017) * 2.8;
    var dx = Math.abs(x - valleyCenterX);

    // Valley floor widens toward the camera foreground so camera vista stays clear
    var valleyHalfWidth = 10.2 + smoothstep(-48.0, 44.0, z) * 9.5;
    var wallDist = Math.max(0.0, (dx - valleyHalfWidth * 0.56) / 27.0);
    var wallRise = Math.pow(Math.min(wallDist, 2.35), 1.62) * 19.5;

    // Dramatic alpine headwall / cirque closing the back of the valley
    var backDist = Math.max(0.0, (-38.0 - z) / 48.0);
    var backRise = Math.pow(backDist, 1.5) * 26.0;

    // Keep immediate foreground center low underneath the camera path
    var camClearMask = 1.0 - smoothstep(14.0, 48.0, z) * (1.0 - smoothstep(10.0, 30.0, dx));

    var macroEnvelope = (wallRise + backRise) * (0.45 + 0.55 * camClearMask);
    var ridge = ridgedFbm(x * 0.036 + 3.7, z * 0.036 - 2.1, 4);
    var foothills = fbm(x * 0.068 - 1.4, z * 0.068 + 5.2, 4);
    var micro = fbm(x * 0.16, z * 0.16, 2);

    var height = macroEnvelope * (0.58 + 0.88 * ridge) + (foothills - 0.35) * (2.6 + macroEnvelope * 0.28) + (micro - 0.5) * 0.85;

    // Carve lake basin cleanly below y = 0 along the central valley trough
    var lakeHalfW = valleyHalfWidth * 0.78 + (foothills - 0.5) * 3.8;
    if (z > -52.0 && z < 34.0) {
      var basinMask = (1.0 - smoothstep(lakeHalfW * 0.55, lakeHalfW * 1.18, dx)) *
        smoothstep(-54.0, -34.0, z) *
        (1.0 - smoothstep(16.0, 36.0, z));
      height = height * (1.0 - basinMask) + (-1.55 + micro * 0.45) * basinMask;
    }

    return height;
  }

  function createSkyDome(THREE, sunDirection) {
    var skyGeo = new THREE.SphereGeometry(220, 32, 20);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x5a89bd) },
        uHorizonColor: { value: new THREE.Color(0xb9cfdd) },
        uBaseColor: { value: new THREE.Color(0x88a6bc) },
        uSunGlowColor: { value: new THREE.Color(0xfff1d6) },
        uSunDir: { value: sunDirection.clone().normalize() }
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
        'uniform vec3 uHorizonColor;',
        'uniform vec3 uBaseColor;',
        'uniform vec3 uSunGlowColor;',
        'uniform vec3 uSunDir;',
        'varying vec3 vDir;',
        'void main() {',
        '  vec3 dir = normalize(vDir);',
        '  float h = clamp(dir.y, -0.35, 1.0);',
        '  float lowerBlend = smoothstep(-0.18, 0.02, h);',
        '  float upperBlend = smoothstep(0.02, 0.62, h);',
        '  vec3 col = mix(uBaseColor, uHorizonColor, lowerBlend);',
        '  col = mix(col, uTopColor, upperBlend);',
        '  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);',
        '  float halo = pow(sunDot, 10.0) * 0.16 + pow(sunDot, 64.0) * 0.24;',
        '  float disc = smoothstep(0.997, 0.9994, sunDot) * 0.35;',
        '  col += uSunGlowColor * (halo + disc);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });

    var mesh = new THREE.Mesh(skyGeo, skyMat);
    mesh.renderOrder = -10;
    return mesh;
  }

  function createAlpineTerrain(THREE) {
    var geo = new THREE.PlaneGeometry(190, 190, 96, 96);
    geo.rotateX(-Math.PI / 2);

    var pos = geo.attributes.position;
    var count = pos.count;
    var i;

    for (i = 0; i < count; i++) {
      var vx = pos.getX(i);
      var vz = pos.getZ(i);
      pos.setY(i, sampleTerrainHeight(vx, vz));
    }

    geo.computeVertexNormals();

    var norm = geo.attributes.normal;
    var colors = new Float32Array(count * 3);

    // Pre-converted linear colors so sRGBEncoding + ACESFilmicToneMapping keep rich sober tones
    var cBed = new THREE.Color(0x0f1c22).convertSRGBToLinear();
    var cPine = new THREE.Color(0x16291e).convertSRGBToLinear();
    var cMeadow = new THREE.Color(0x243829).convertSRGBToLinear();
    var cGranite = new THREE.Color(0x252f39).convertSRGBToLinear();
    var cSlate = new THREE.Color(0x3a4c5c).convertSRGBToLinear();
    var cSnow = new THREE.Color(0xbfd0de).convertSRGBToLinear();
    var workColor = new THREE.Color();

    for (i = 0; i < count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);
      var z = pos.getZ(i);
      var ny = norm.getY(i);
      var slope = 1.0 - clamp(ny, 0.0, 1.0);
      var patch = fbm(x * 0.13 + 9.2, z * 0.13 - 4.5, 3);

      // Elevation strata: valley pine -> alpine foothills -> misty slate slopes
      var meadowMix = smoothstep(0.2, 4.5, y + (patch - 0.5) * 1.8);
      var slateMix = smoothstep(5.5, 16.0, y + (patch - 0.5) * 3.0);

      workColor.copy(cPine).lerp(cMeadow, meadowMix);
      workColor.lerp(cSlate, slateMix);

      // Submerged pebble/silt bed transition
      if (y < 0.25) {
        var bedMix = smoothstep(0.25, -0.9, y);
        workColor.lerp(cBed, bedMix);
      }

      // Steep cliff faces become dark granite
      var cliffMix = smoothstep(0.16, 0.44, slope + (patch - 0.5) * 0.08);
      workColor.lerp(cGranite, cliffMix);

      // Frost/snow clings to high ridges and saddles, sheared off steep cliffs
      var snowAltitude = 14.5 + (patch - 0.5) * 5.0;
      var snowMask = smoothstep(snowAltitude, snowAltitude + 9.5, y) *
        (1.0 - smoothstep(0.28, 0.55, slope));
      workColor.lerp(cSnow, clamp(snowMask * 0.88, 0.0, 1.0));

      var idx3 = i * 3;
      colors[idx3] = workColor.r;
      colors[idx3 + 1] = workColor.g;
      colors[idx3 + 2] = workColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    var mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.04
    });

    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function createAlpineLake(THREE, skyMesh) {
    var lakeGeo = new THREE.PlaneGeometry(36, 110, 1, 1);
    lakeGeo.rotateX(-Math.PI / 2);

    var lakeMat = new THREE.MeshStandardMaterial({
      color: 0x0c1b26,
      roughness: 0.14,
      metalness: 0.62,
      emissive: 0x08131d,
      emissiveIntensity: 0.25
    });

    // Optional single-pass sky reflection map so low-roughness water catches dusk sky highlights
    if (typeof THREE.PMREMGenerator === 'function' && renderer && skyMesh) {
      try {
        var pmrem = new THREE.PMREMGenerator(renderer);
        var envScene = new THREE.Scene();
        var envSky = new THREE.Mesh(skyMesh.geometry, skyMesh.material);
        envScene.add(envSky);
        envRenderTarget = pmrem.fromScene(envScene, 0.02, 0.5, 450);
        lakeMat.envMap = envRenderTarget.texture;
        lakeMat.envMapIntensity = 0.85;
        pmrem.dispose();
      } catch (e) {
        // Fallback silently to directional specular highlights
      }
    }

    var lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    lakeMesh.position.set(0, 0.0, -10);
    lakeMesh.receiveShadow = true;
    return lakeMesh;
  }

  function createDistantRidgeRing(THREE) {
    // Sculpted distant mountain massif arc blending softly into the exponential fog
    var segX = 128;
    var segY = 10;
    var geo = new THREE.PlaneGeometry(340, 62, segX, segY);
    var pos = geo.attributes.position;

    for (var i = 0; i < pos.count; i++) {
      var u = (pos.getX(i) + 170.0) / 340.0; // 0..1 along arc
      var v = (pos.getY(i) + 31.0) / 62.0;   // 0 (base) .. 1 (crest)

      // Sweep an amphitheater arc from -140 deg to +140 deg behind the valley
      var angle = (u - 0.5) * Math.PI * 1.48;
      var radius = 114.0 + Math.sin(u * Math.PI * 3.0) * 10.0;
      var wx = Math.sin(angle) * radius;
      var wz = -Math.cos(angle) * radius + 12.0;

      // Multi-peak mountain crest profile
      var crestNoise = ridgedFbm(u * 9.5 + 1.3, 2.7, 4);
      var secondaryPeak = fbm(u * 18.0 - 3.1, 5.4, 3);
      var edgeFade = Math.sin(u * Math.PI);
      var peakHeight = (18.0 + crestNoise * 38.0 + secondaryPeak * 12.0) * (0.45 + 0.55 * edgeFade);
      var wy = -8.0 + v * (peakHeight + 8.0);

      pos.setXYZ(i, wx, wy, wz);
    }

    geo.computeVertexNormals();

    var mat = new THREE.MeshStandardMaterial({
      color: 0x1c3144,
      roughness: 0.96,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    var ridgeMesh = new THREE.Mesh(geo, mat);
    ridgeMesh.castShadow = false;
    ridgeMesh.receiveShadow = false;
    return ridgeMesh;
  }

  function createMistSpriteTexture(THREE) {
    var size = 64;
    var texCanvas = document.createElement('canvas');
    texCanvas.width = size;
    texCanvas.height = size;
    var ctx = texCanvas.getContext('2d');
    if (ctx) {
      var half = size * 0.5;
      var grad = ctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0.0, 'rgba(218, 232, 244, 0.95)');
      grad.addColorStop(0.32, 'rgba(182, 210, 232, 0.45)');
      grad.addColorStop(0.7, 'rgba(130, 170, 200, 0.12)');
      grad.addColorStop(1.0, 'rgba(130, 170, 200, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    var tex = new THREE.CanvasTexture(texCanvas);
    tex.needsUpdate = true;
    return tex;
  }

  function createAtmosphericParticles(THREE) {
    particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    particleBaseX = new Float32Array(PARTICLE_COUNT);
    particleBaseZ = new Float32Array(PARTICLE_COUNT);
    particlePhases = new Float32Array(PARTICLE_COUNT);
    particleSpeeds = new Float32Array(PARTICLE_COUNT);

    for (var i = 0; i < PARTICLE_COUNT; i++) {
      var r1 = hash2(i * 1.37, 4.19);
      var r2 = hash2(i * 2.91, 8.73);
      var r3 = hash2(i * 5.13, 2.41);
      var r4 = hash2(i * 7.77, 1.07);

      var bx = (r1 - 0.5) * 46.0;
      var by = 0.8 + r2 * 16.5;
      var bz = 26.0 - r3 * 76.0;

      particleBaseX[i] = bx;
      particleBaseZ[i] = bz;
      particlePhases[i] = r4 * Math.PI * 2.0;
      particleSpeeds[i] = 0.35 + r1 * 0.55;

      var idx3 = i * 3;
      particlePositions[idx3] = bx;
      particlePositions[idx3 + 1] = by;
      particlePositions[idx3 + 2] = bz;
    }

    var geo = new THREE.BufferGeometry();
    particleAttr = new THREE.BufferAttribute(particlePositions, 3);
    geo.setAttribute('position', particleAttr);

    var spriteTex = createMistSpriteTexture(THREE);
    var mat = new THREE.PointsMaterial({
      size: 0.95,
      map: spriteTex,
      color: 0xc2d8ea,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });

    return new THREE.Points(geo, mat);
  }

  function disposeMaterial(mat) {
    if (!mat) return;
    var textureKeys = [
      'map', 'lightMap', 'bumpMap', 'normalMap', 'specularMap',
      'envMap', 'alphaMap', 'aoMap', 'displacementMap', 'emissiveMap',
      'metalnessMap', 'roughnessMap'
    ];
    for (var i = 0; i < textureKeys.length; i++) {
      var key = textureKeys[i];
      if (mat[key] && typeof mat[key].dispose === 'function') {
        mat[key].dispose();
      }
    }
    if (typeof mat.dispose === 'function') {
      mat.dispose();
    }
  }

  function disposeObject3D(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (node.geometry && typeof node.geometry.dispose === 'function') {
        node.geometry.dispose();
      }
      if (node.material) {
        if (Array.isArray(node.material)) {
          for (var i = 0; i < node.material.length; i++) {
            disposeMaterial(node.material[i]);
          }
        } else {
          disposeMaterial(node.material);
        }
      }
    });
  }

  function resolveCanvas(canvasOrSelector) {
    if (typeof document === 'undefined') return null;
    if (canvasOrSelector) {
      if (typeof canvasOrSelector === 'string') {
        return document.getElementById(canvasOrSelector) || document.querySelector(canvasOrSelector);
      }
      if (typeof canvasOrSelector.getContext === 'function') {
        return canvasOrSelector;
      }
    }
    return document.getElementById('scene-canvas') ||
      document.getElementById('bg-canvas') ||
      document.querySelector('canvas');
  }

  function getCanvasDimensions() {
    if (!canvasEl) {
      return { width: 1, height: 1, updateStyle: false };
    }
    var cw = canvasEl.clientWidth;
    var ch = canvasEl.clientHeight;
    if (cw > 0 && ch > 0) {
      return { width: cw, height: ch, updateStyle: false };
    }
    return {
      width: (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1,
      height: (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 1,
      updateStyle: true
    };
  }

  function handleResize() {
    if (!isInitialized || !renderer || !camera) return;
    var dims = getCanvasDimensions();
    camera.aspect = dims.width / Math.max(1, dims.height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.75));
    renderer.setSize(dims.width, dims.height, dims.updateStyle);
  }

  function handleVisibilityChange() {
    if (typeof document === 'undefined') return;
    isHidden = !!document.hidden;
    if (isHidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (isInitialized && isRunning && !rafId) {
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(animate);
    }
  }

  // Zero-allocation animation loop
  function animate(timestamp) {
    if (!isRunning || isHidden) {
      rafId = 0;
      return;
    }

    rafId = window.requestAnimationFrame(animate);

    if (lastTimestamp === 0) {
      lastTimestamp = timestamp;
    }
    dt = (timestamp - lastTimestamp) * 0.001;
    lastTimestamp = timestamp;
    if (dt < 0.0) dt = 0.0;
    if (dt > 0.05) dt = 0.05;
    elapsed += dt;

    // Smoothly damp currentParallax toward targetParallax (0.065 at 60 FPS)
    damp = 1.0 - Math.pow(0.935, dt * 60.0);
    currentParallax += (targetParallax - currentParallax) * damp;

    clampedProgress = currentParallax < 0.0 ? 0.0 : (currentParallax > 1.0 ? 1.0 : currentParallax);

    // Scenic camera pan clamped to [-5.5, +5.5] with gentle breathing drift
    camX = clamp(-5.5 + 11.0 * clampedProgress + Math.sin(elapsed * 0.28) * 0.35, -5.5, 5.5);
    camY = 8.5 + Math.cos(elapsed * 0.21) * 0.25;
    camZ = 25.0 - Math.sin(clampedProgress * 3.14159265) * 1.8 + Math.sin(elapsed * 0.17) * 0.25;
    camera.position.set(camX, camY, camZ);

    lookX = clamp(-1.8 + 3.6 * clampedProgress + Math.sin(elapsed * 0.19) * 0.18, -1.8, 1.8);
    lookY = 4.5 + Math.cos(elapsed * 0.15) * 0.14;
    lookZ = -28.0;
    lookAtTarget.set(lookX, lookY, lookZ);
    camera.lookAt(lookAtTarget);

    // Update drifting mist/pollen particles with zero per-frame allocations
    if (particlePositions !== null && particleAttr !== null) {
      for (pIdx = 0; pIdx < PARTICLE_COUNT; pIdx++) {
        pIdx3 = pIdx * 3;
        pPhase = particlePhases[pIdx] + elapsed * particleSpeeds[pIdx];
        particlePositions[pIdx3] = particleBaseX[pIdx] + Math.sin(pPhase * 0.72) * 1.35;
        pY = particlePositions[pIdx3 + 1] + dt * (0.14 + particleSpeeds[pIdx] * 0.20);
        if (pY > 17.5) {
          pY = 0.6;
        }
        particlePositions[pIdx3 + 1] = pY;
        particlePositions[pIdx3 + 2] = particleBaseZ[pIdx] + Math.cos(pPhase * 0.55) * 1.15;
      }
      particleAttr.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  function ensureLoader() {
    var THREE = global.THREE;
    if (!THREE || typeof THREE.GLTFLoader !== 'function') {
      return null;
    }
    if (!gltfLoader) {
      gltfLoader = new THREE.GLTFLoader();
      if (typeof THREE.DRACOLoader === 'function') {
        dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath(DRACO_DECODER_PATH);
        gltfLoader.setDRACOLoader(dracoLoader);
      }
    }
    return gltfLoader;
  }

  function reloadModel(url) {
    var THREE = global.THREE;
    if (!isInitialized || !scene || !THREE) {
      return;
    }

    var targetUrl = (typeof url === 'string' && url.length > 0) ? url : DEFAULT_MODEL_URL;
    var loader = ensureLoader();
    if (!loader) {
      if (fallbackGroup) fallbackGroup.visible = true;
      return;
    }

    var reqId = ++loadRequestId;

    try {
      loader.load(
        targetUrl,
        function onLoad(gltf) {
          if (!isInitialized || !scene || reqId !== loadRequestId || !gltf || !gltf.scene) {
            if (gltf && gltf.scene) disposeObject3D(gltf.scene);
            return;
          }

          if (loadedModel) {
            scene.remove(loadedModel);
            disposeObject3D(loadedModel);
            loadedModel = null;
          }

          var model = gltf.scene;
          var box = new THREE.Box3().setFromObject(model);
          var size = new THREE.Vector3();
          var center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          var maxSpan = Math.max(size.x, size.y, size.z);
          if (maxSpan > 0 && isFinite(maxSpan)) {
            var scale = 92.0 / maxSpan;
            model.scale.multiplyScalar(scale);
            box.setFromObject(model);
            box.getCenter(center);
            model.position.x -= center.x;
            model.position.z -= (center.z + 10.0);
            model.position.y -= box.min.y + 1.5;
          }

          model.traverse(function (child) {
            if (child && child.isMesh) {
              child.castShadow = false;
              child.receiveShadow = false;
              var hasVertexColors = !!(child.geometry && child.geometry.attributes && child.geometry.attributes.color);
              if (hasVertexColors && child.material) {
                if (Array.isArray(child.material)) {
                  for (var m = 0; m < child.material.length; m++) {
                    if (child.material[m]) {
                      child.material[m].vertexColors = true;
                      child.material[m].needsUpdate = true;
                    }
                  }
                } else {
                  child.material.vertexColors = true;
                  child.material.needsUpdate = true;
                }
              }
            }
          });

          loadedModel = model;
          if (fallbackGroup) {
            fallbackGroup.visible = false;
          }
          scene.add(loadedModel);
        },
        undefined,
        function onError() {
          // Silently retain fallback alpine valley if GLB is absent (e.g. 404)
          if (!loadedModel && fallbackGroup) {
            fallbackGroup.visible = true;
          }
        }
      );
    } catch (e) {
      if (!loadedModel && fallbackGroup) {
        fallbackGroup.visible = true;
      }
    }
  }

  function setParallax(normalizedProgress) {
    if (typeof normalizedProgress !== 'number' || !isFinite(normalizedProgress)) {
      return;
    }
    targetParallax = clamp(normalizedProgress, -0.15, 1.15);
  }

  function init(canvasOrSelector) {
    var THREE = global.THREE;
    if (typeof THREE === 'undefined') {
      return false;
    }

    var canvas = resolveCanvas(canvasOrSelector);
    if (!canvas) {
      return false;
    }

    if (isInitialized) {
      if (canvas === canvasEl) {
        return true;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (loadedModel) {
        scene.remove(loadedModel);
        disposeObject3D(loadedModel);
        loadedModel = null;
      }
      if (fallbackGroup) {
        disposeObject3D(fallbackGroup);
        fallbackGroup = null;
      }
      if (envRenderTarget) {
        envRenderTarget.dispose();
        envRenderTarget = null;
      }
      if (renderer) {
        renderer.dispose();
      }
      isInitialized = false;
      isRunning = false;
    }

    canvasEl = canvas;
    var dims = getCanvasDimensions();

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false
      });
    } catch (e) {
      return false;
    }

    renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.75));
    renderer.setSize(dims.width, dims.height, dims.updateStyle);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x88a6bc);
    scene.fog = new THREE.FogExp2(0x88a6bc, 0.0072);

    camera = new THREE.PerspectiveCamera(44, dims.width / Math.max(1, dims.height), 0.5, 320);
    camera.position.set(0, 8.5, 25.0);
    lookAtTarget = new THREE.Vector3(0, 4.5, -28.0);
    camera.lookAt(lookAtTarget);

    // Daytime alpine lighting (no shadow maps for locked 60 FPS on mobile)
    var hemiLight = new THREE.HemisphereLight(0xd4e7f7, 0x3b4d2a, 1.15);
    scene.add(hemiLight);

    var warmSunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    warmSunLight.position.set(42, 48, 30);
    warmSunLight.castShadow = false;
    scene.add(warmSunLight);

    var coolRimLight = new THREE.DirectionalLight(0x8cb8e0, 0.45);
    coolRimLight.position.set(-38, 28, -25);
    coolRimLight.castShadow = false;
    scene.add(coolRimLight);

    // Sky dome & atmospheric drifting particles remain active for both fallback and GLB scenes
    var skyMesh = createSkyDome(THREE, warmSunLight.position);
    scene.add(skyMesh);

    var particles = createAtmosphericParticles(THREE);
    scene.add(particles);

    // Sober, high-craft alpine valley fallback group
    fallbackGroup = new THREE.Group();
    fallbackGroup.add(createAlpineTerrain(THREE));
    fallbackGroup.add(createAlpineLake(THREE, skyMesh));
    fallbackGroup.add(createDistantRidgeRing(THREE));
    scene.add(fallbackGroup);

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize, { passive: true });
    }
    if (typeof document !== 'undefined') {
      isHidden = !!document.hidden;
      document.addEventListener('visibilitychange', handleVisibilityChange, { passive: true });
    }

    isInitialized = true;
    isRunning = true;
    lastTimestamp = 0;

    if (!isHidden && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(animate);
    }

    // Attempt to load GLB asset if present; fallbackGroup remains visible on 404
    reloadModel(DEFAULT_MODEL_URL);

    return true;
  }

  global.scene3D = {
    init: init,
    setParallax: setParallax,
    reloadModel: reloadModel
  };
})(typeof window !== 'undefined' ? window : this);
