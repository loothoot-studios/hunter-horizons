(function (global) {
  'use strict';

  var PRIMARY_BG_URL = './assets/bg/lobby_bg.webp';
  var FALLBACK_BG_URL = './assets/cards/tour_01.webp';

  var canvasEl = null;
  var ctx = null;
  var scratchCanvas = null;
  var scratchCtx = null;
  var loadedImage = null;
  var isInitialized = false;
  var listenersBound = false;
  var resizeTimerId = null;

  function clamp(val, minVal, maxVal) {
    return val < minVal ? minVal : (val > maxVal ? maxVal : val);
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
    return document.getElementById('bg-canvas') || document.querySelector('canvas');
  }

  function getViewportSize() {
    var vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 844;
    var vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 390;
    if (canvasEl && canvasEl.clientWidth > 0 && canvasEl.clientHeight > 0) {
      vw = canvasEl.clientWidth;
      vh = canvasEl.clientHeight;
    }
    return {
      width: Math.max(1, vw),
      height: Math.max(1, vh)
    };
  }

  function computeLowResDimensions(vw, vh) {
    var aspect = vw / vh;
    var w;
    var h;

    if (aspect >= 1) {
      h = 90;
      w = clamp(Math.round(90 * aspect), 110, 220);
    } else {
      w = 90;
      h = clamp(Math.round(90 / Math.max(0.25, aspect)), 110, 220);
    }

    return { width: w, height: h };
  }

  function paintVignette(targetCtx, w, h) {
    var minDim = Math.min(w, h);
    var maxDim = Math.max(w, h);
    var grad = targetCtx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      minDim * 0.12,
      w * 0.5,
      h * 0.5,
      maxDim * 0.72
    );
    grad.addColorStop(0.0, 'rgba(8, 14, 18, 0.22)');
    grad.addColorStop(1.0, 'rgba(6, 10, 14, 0.72)');
    targetCtx.fillStyle = grad;
    targetCtx.fillRect(0, 0, w, h);
  }

  function drawImmediateFallback() {
    if (!canvasEl || !ctx) return;

    var vp = getViewportSize();
    var dims = computeLowResDimensions(vp.width, vp.height);
    var w = dims.width;
    var h = dims.height;

    if (canvasEl.width !== w) canvasEl.width = w;
    if (canvasEl.height !== h) canvasEl.height = h;

    var skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0.0, '#132636');
    skyGrad.addColorStop(0.5, '#254252');
    skyGrad.addColorStop(1.0, '#0c151c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    paintVignette(ctx, w, h);
  }

  function drawStaticBackground() {
    if (!canvasEl || !ctx) return;
    if (!loadedImage || !loadedImage.naturalWidth || !loadedImage.naturalHeight) {
      drawImmediateFallback();
      return;
    }

    var vp = getViewportSize();
    var dims = computeLowResDimensions(vp.width, vp.height);
    var w = dims.width;
    var h = dims.height;

    if (canvasEl.width !== w) canvasEl.width = w;
    if (canvasEl.height !== h) canvasEl.height = h;

    var iw = loadedImage.naturalWidth;
    var ih = loadedImage.naturalHeight;
    var imgAspect = iw / ih;
    var targetAspect = w / h;

    var sx = 0;
    var sy = 0;
    var sw = iw;
    var sh = ih;

    if (imgAspect > targetAspect) {
      sw = Math.round(ih * targetAspect);
      sx = Math.round((iw - sw) * 0.5);
    } else if (imgAspect < targetAspect) {
      sh = Math.round(iw / targetAspect);
      sy = Math.round((ih - sh) * 0.5);
    }

    // 2-pass smooth downscale onto tiny reusable offscreen canvas for Gaussian-like diffusion
    if (!scratchCanvas && typeof document !== 'undefined') {
      scratchCanvas = document.createElement('canvas');
      scratchCtx = scratchCanvas.getContext('2d', { alpha: false });
    }

    if (scratchCanvas && scratchCtx) {
      var passW = Math.max(36, Math.round(w * 0.42));
      var passH = Math.max(24, Math.round(h * 0.42));
      if (scratchCanvas.width !== passW) scratchCanvas.width = passW;
      if (scratchCanvas.height !== passH) scratchCanvas.height = passH;

      scratchCtx.imageSmoothingEnabled = true;
      scratchCtx.imageSmoothingQuality = 'high';
      scratchCtx.drawImage(loadedImage, sx, sy, sw, sh, 0, 0, passW, passH);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(scratchCanvas, 0, 0, passW, passH, 0, 0, w, h);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loadedImage, sx, sy, sw, sh, 0, 0, w, h);
    }

    paintVignette(ctx, w, h);
  }

  function scheduleRedraw() {
    if (!isInitialized) return;
    if (resizeTimerId !== null) {
      clearTimeout(resizeTimerId);
    }
    resizeTimerId = setTimeout(function () {
      resizeTimerId = null;
      drawStaticBackground();
    }, 100);
  }

  function bindEvents() {
    if (listenersBound) return;
    listenersBound = true;

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', scheduleRedraw, { passive: true });
      window.addEventListener('orientationchange', scheduleRedraw, { passive: true });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', scheduleRedraw, { passive: true });
      document.addEventListener('webkitfullscreenchange', scheduleRedraw, { passive: true });
    }
  }

  function loadBackgroundImage() {
    if (typeof Image === 'undefined') return;

    var triedFallback = false;
    var img = new Image();
    img.decoding = 'async';

    img.onload = function () {
      loadedImage = img;
      drawStaticBackground();
    };

    img.onerror = function () {
      if (!triedFallback) {
        triedFallback = true;
        img.src = FALLBACK_BG_URL;
      } else {
        loadedImage = null;
        drawImmediateFallback();
      }
    };

    img.src = PRIMARY_BG_URL;
  }

  function init(canvasOrSelector) {
    var canvas = resolveCanvas(canvasOrSelector);
    if (!canvas) return false;

    canvasEl = canvas;
    ctx = canvasEl.getContext('2d', { alpha: false });
    if (!ctx) return false;

    isInitialized = true;
    drawImmediateFallback();
    bindEvents();
    loadBackgroundImage();

    return true;
  }

  function setParallax() {
    // Static background mode: no parallax loop
  }

  function reloadModel() {
    // Static background mode: GLB loading removed from lobby
  }

  global.scene3D = {
    init: init,
    setParallax: setParallax,
    reloadModel: reloadModel
  };
})(typeof window !== 'undefined' ? window : this);
