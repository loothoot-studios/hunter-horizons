(function (window, document) {
  'use strict';

  var TROPHY_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="#FFD147" stroke="#9B6300" stroke-width="1.4"/>' +
    '<path d="M7 6H4.5A1.5 1.5 0 0 0 3 7.5v1A3.5 3.5 0 0 0 6.5 12H7M17 6h2.5A1.5 1.5 0 0 1 21 7.5v1A3.5 3.5 0 0 1 17.5 12H17" stroke="#F6B922" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M12 14v4M8.5 20h7l-.8-2H9.3l-.8 2Z" fill="#FFD147" stroke="#9B6300" stroke-width="1.4" stroke-linejoin="round"/>' +
    '</svg>';

  var PADLOCK_SVG =
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M8 10V7.5a4 4 0 1 1 8 0V10" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>' +
    '<rect x="5" y="10" width="14" height="10" rx="2.5" fill="#FFFFFF"/>' +
    '<circle cx="12" cy="14.5" r="1.4" fill="#3A3F4B"/>' +
    '<path d="M12 15.5v2" stroke="#3A3F4B" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  var COIN_SVG =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="12" cy="12" r="10" fill="#FFC82C" stroke="#9A5B00" stroke-width="1.6"/>' +
    '<circle cx="12" cy="12" r="7.2" fill="#FFE169" stroke="#D98A00" stroke-width="1.1"/>' +
    '<path d="M12 7.5v9M14.2 9.4c0-.9-.95-1.5-2.2-1.5s-2.1.6-2.1 1.45c0 .9.85 1.35 2.15 1.65 1.3.3 2.25.75 2.25 1.7 0 .95-.95 1.6-2.3 1.6s-2.25-.65-2.35-1.6" stroke="#9A5B00" stroke-width="1.5" stroke-linecap="round"/>' +
    '</svg>';

  var MINI_COIN_SVG =
    '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="10" cy="10" r="8.5" fill="#FFC82C" stroke="#9A5B00" stroke-width="1.5"/>' +
    '<circle cx="10" cy="10" r="5.8" fill="#FFE169" stroke="#D98A00" stroke-width="1"/>' +
    '<path d="M10 6.5v7" stroke="#9A5B00" stroke-width="1.4" stroke-linecap="round"/>' +
    '</svg>';

  var MINI_TROPHY_SVG =
    '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M6 3.5h8v4a4 4 0 0 1-8 0v-4Z" fill="#FFD147" stroke="#9B6300" stroke-width="1.3"/>' +
    '<path d="M6 5H4.2A1.2 1.2 0 0 0 3 6.2v.6A2.7 2.7 0 0 0 5.7 9.5H6M14 5h1.8A1.2 1.2 0 0 1 17 6.2v.6a2.7 2.7 0 0 1-2.7 2.7H14" stroke="#F6B922" stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M10 11.5v3.2M7 16.8h6l-.6-1.8H7.6L7 16.8Z" fill="#FFD147" stroke="#9B6300" stroke-width="1.2" stroke-linejoin="round"/>' +
    '</svg>';

  var SPRING_STIFFNESS = 0.16;
  var SPRING_DAMPING = 0.68;

  var viewportEl = null;
  var trackEl = null;
  var dotsEl = null;
  var toursData = [];
  var count = 0;
  var maxIndex = 0;
  var maxDiv = 1;
  var onSlideCb = null;
  var onStartHuntCb = null;

  // Pre-allocated element and state arrays outside rAF
  var cardEls = [];
  var dimEls = [];
  var dotEls = [];
  var dotCount = 0;
  var activeDot = 0;
  var cardVisibility = [];
  var cardStep = 300;

  // Numeric motion state
  var currentPos = 0;
  var targetPos = 0;
  var velocity = 0;
  var activeIndex = 0;
  var hasInitialized = false;
  var rafId = 0;
  var lastFrameTime = 0;

  // Pointer & wheel interaction state
  var eventsBound = false;
  var isPointerDown = false;
  var isDragging = false;
  var hasDragged = false;
  var activePointerId = -1;
  var startX = 0;
  var startY = 0;
  var startPos = 0;
  var lastClientX = 0;
  var lastMoveTime = 0;
  var dragVelocity = 0;
  var suppressClickUntil = 0;
  var wheelAccum = 0;
  var lastWheelTime = 0;
  var lastWheelStepTime = 0;

  // Pre-allocated scalar scratch variables for zero-allocation rAF loop
  var dt = 1;
  var force = 0;
  var dist = 0;
  var absDist = 0;
  var x = 0;
  var scale = 1;
  var opacity = 1;
  var dimOp = 0;
  var zIdx = 20;
  var nearestIdx = 0;
  var cardStyle = null;
  var dimEl = null;
  var i = 0;
  var settled = false;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var CARD_FRAME_SPRITE = './assets/ui/ui_card_frame.webp';

  function buildDots() {
    dotEls.length = 0;
    dotCount = 0;
    activeDot = 0;

    if (!dotsEl) return;
    dotsEl.innerHTML = '';

    var totalDots = Math.min(4, Math.max(1, Math.ceil(count / 3)));
    var fragment = document.createDocumentFragment();

    for (var d = 0; d < totalDots; d++) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot' + (d === 0 ? ' is-active' : '');
      dot.setAttribute('data-dot-index', String(d));
      dot.setAttribute('aria-label', 'Grupo ' + (d + 1));
      (function (dotIdx) {
        dot.addEventListener('click', function () {
          goToIndex(dotIdx * 3);
        });
      })(d);
      dotEls[d] = dot;
      fragment.appendChild(dot);
    }

    dotCount = totalDots;
    dotsEl.appendChild(fragment);
  }

  function syncActiveDot(slideIdx) {
    if (dotCount <= 0) return;
    var nextDot = Math.floor(slideIdx / 3);
    if (nextDot < 0) nextDot = 0;
    if (nextDot >= dotCount) nextDot = dotCount - 1;
    if (nextDot !== activeDot) {
      if (dotEls[activeDot]) dotEls[activeDot].classList.remove('is-active');
      if (dotEls[nextDot]) dotEls[nextDot].classList.add('is-active');
      activeDot = nextDot;
    }
  }

  function buildCards() {
    trackEl.innerHTML = '';
    cardEls.length = count;
    dimEls.length = count;
    cardVisibility.length = count;

    var fragment = document.createDocumentFragment();

    for (var idx = 0; idx < count; idx++) {
      var tour = toursData[idx];
      var c = tour.themeColors || {};
      var maxP = tour.maxProgress > 0 ? tour.maxProgress : 1;
      var pct = Math.max(0, Math.min(100, (tour.progress / maxP) * 100)).toFixed(2);

      var winDisplay = String(tour.win == null ? '' : tour.win);
      if (winDisplay && winDisplay.charAt(0) !== '+' && winDisplay.charAt(0) !== '-') {
        winDisplay = '+' + winDisplay;
      }

      var article = document.createElement('article');
      article.className =
        'tour-card ' +
        (tour.unlocked ? 'tour-card--unlocked tour-card--sprite' : 'tour-card--locked') +
        (idx === 0 ? ' is-active' : '');
      article.setAttribute('data-tour-id', String(tour.id));
      article.setAttribute('data-index', String(idx));
      article.style.cssText =
        '--theme-light:' + (c.frameLight || '#7d8597') + ';' +
        '--theme-mid:' + (c.frameMid || '#4f5666') + ';' +
        '--theme-dark:' + (c.frameDark || '#2b303a') + ';' +
        '--tab-bg:' + (c.tabBg || '#3a4150') + ';' +
        '--tab-dark:' + (c.tabDark || '#1e222b') + ';' +
        '--sky-top:' + (c.skyTop || '#253247') + ';' +
        '--sky-mid:' + (c.skyMid || '#49617d') + ';' +
        '--ground-dark:' + (c.groundDark || '#1c2026') + ';';

      if (tour.unlocked) {
        article.innerHTML =
          '<div class="tour-card__sprite-shell">' +
          '<div class="tour-card__media tour-card__window is-loading">' +
          '<div class="tour-card__placeholder" aria-hidden="true"><div class="tour-card__atmo-glow"></div><div class="tour-card__atmo-horizon"></div><div class="tour-card__biome-badge"><span class="tour-card__biome-kicker">BIOMA</span><span class="tour-card__biome-name">' + escapeHtml(tour.biomeLabel) + '</span></div></div>' +
          '<img class="tour-card__img" alt="' + escapeHtml(tour.title) + ' — ' + escapeHtml(tour.biomeLabel) + '" draggable="false" loading="eager" />' +
          '<div class="tour-card__vignette"></div>' +
          '<div class="tour-card__prize"><span class="tour-card__prize-label">PREMIO</span><span class="tour-card__prize-row"><span class="tour-card__prize-coin" aria-hidden="true">' + COIN_SVG + '</span><span class="tour-card__prize-amount">' + escapeHtml(tour.prize) + '</span></span></div>' +
          '</div>' +
          '<img class="tour-card__frame-sprite" src="' + CARD_FRAME_SPRITE + '" alt="" aria-hidden="true" draggable="false" />' +
          '<div class="tour-card__sprite-tab"><span>' + escapeHtml(tour.title) + '</span></div>' +
          '<div class="tour-card__sprite-stats">' +
          '<div class="tour-stat tour-stat--win"><span class="tour-stat__label">GANAR</span><span class="tour-stat__value">' + escapeHtml(winDisplay) + '</span></div>' +
          '<div class="tour-progress"><span class="tour-progress__trophy" aria-hidden="true">' + TROPHY_SVG + '</span><div class="tour-progress__bar"><div class="tour-progress__fill" style="width:' + pct + '%"></div><span class="tour-progress__text">' + escapeHtml(tour.progress) + '/' + escapeHtml(tour.maxProgress) + '</span></div></div>' +
          '<div class="tour-stat tour-stat--lose"><span class="tour-stat__label">PERDER</span><span class="tour-stat__value">' + escapeHtml(tour.lose) + '</span></div>' +
          '</div>' +
          '<div class="tour-card__sprite-fee">' +
          '<span class="tour-card__entry-label">CUOTA</span>' +
          '<span class="fee-coin-icon" aria-hidden="true">' + MINI_COIN_SVG + '</span>' +
          '<strong>' + escapeHtml(tour.entryFee) + '</strong>' +
          '</div>' +
          '<button type="button" class="btn-expedition btn-start-hunt" data-start-hunt="' + escapeHtml(tour.id) + '">' +
          '<span class="btn-expedition__label">EXPEDICIÓN</span>' +
          '</button>' +
          '<div class="tour-card__dim-overlay" aria-hidden="true"></div>' +
          '</div>';
      } else {
        article.innerHTML =
          '<div class="tour-card__locked-shell">' +
          '<div class="tour-card__tab"><span class="tour-card__tab-text">' + escapeHtml(tour.title) + '</span></div>' +
          '<div class="tour-card__body">' +
          '<div class="tour-card__dim-overlay" aria-hidden="true"></div>' +
          '<div class="tour-card__stats">' +
          '<div class="tour-stat tour-stat--win"><span class="tour-stat__label">GANAR</span><span class="tour-stat__value">' + escapeHtml(winDisplay) + '</span></div>' +
          '<div class="tour-progress"><span class="tour-progress__trophy" aria-hidden="true">' + TROPHY_SVG + '</span><div class="tour-progress__bar"><div class="tour-progress__fill" style="width:' + pct + '%"></div><span class="tour-progress__text">' + escapeHtml(tour.progress) + '/' + escapeHtml(tour.maxProgress) + '</span></div></div>' +
          '<div class="tour-stat tour-stat--lose"><span class="tour-stat__label">PERDER</span><span class="tour-stat__value">' + escapeHtml(tour.lose) + '</span></div>' +
          '</div>' +
          '<div class="tour-card__media is-loading">' +
          '<div class="tour-card__placeholder" aria-hidden="true"><div class="tour-card__atmo-glow"></div><div class="tour-card__atmo-horizon"></div><div class="tour-card__biome-badge"><span class="tour-card__biome-kicker">BIOMA</span><span class="tour-card__biome-name">' + escapeHtml(tour.biomeLabel) + '</span></div></div>' +
          '<img class="tour-card__img" alt="' + escapeHtml(tour.title) + ' — ' + escapeHtml(tour.biomeLabel) + '" draggable="false" loading="' + (idx < 3 ? 'eager' : 'lazy') + '" />' +
          '<div class="tour-card__vignette"></div>' +
          '<div class="tour-card__lock-emblem" aria-hidden="true"><div class="tour-card__lock-oct-outer"><div class="tour-card__lock-oct-inner">' + PADLOCK_SVG + '</div></div></div>' +
          '<div class="tour-card__prize"><span class="tour-card__prize-label">PREMIO</span><span class="tour-card__prize-row"><span class="tour-card__prize-coin" aria-hidden="true">' + COIN_SVG + '</span><span class="tour-card__prize-amount">' + escapeHtml(tour.prize) + '</span></span></div>' +
          '</div>' +
          '<div class="tour-card__footer tour-card__footer--locked">' +
          '<div class="tour-card__unlock-req">' +
          '<span>CONSIGUE</span>' +
          '<strong class="tour-card__unlock-num">' + escapeHtml(tour.unlockRemaining) + '</strong>' +
          '<span class="tour-card__unlock-trophy" aria-hidden="true">' + MINI_TROPHY_SVG + '</span>' +
          '<span>PTS. DE RANGO</span>' +
          '</div>' +
          '</div>' +
          '</div>' +
          '</div>';
      }

      var mediaEl = article.querySelector('.tour-card__media');
      var imgEl = article.querySelector('.tour-card__img');
      bindImageLoadState(mediaEl, imgEl, tour.image);

      cardEls[idx] = article;
      dimEls[idx] = article.querySelector('.tour-card__dim-overlay');
      cardVisibility[idx] = -1;

      fragment.appendChild(article);
    }

    trackEl.appendChild(fragment);
  }

  function bindImageLoadState(mediaEl, imgEl, imageSrc) {
    if (!mediaEl || !imgEl) return;

    imgEl.onload = function () {
      mediaEl.classList.remove('is-loading', 'is-fallback');
      mediaEl.classList.add('is-loaded');
    };
    imgEl.onerror = function () {
      mediaEl.classList.remove('is-loading', 'is-loaded');
      mediaEl.classList.add('is-fallback');
    };

    if (imageSrc) {
      imgEl.src = imageSrc;
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        mediaEl.classList.remove('is-loading', 'is-fallback');
        mediaEl.classList.add('is-loaded');
      }
    } else {
      mediaEl.classList.remove('is-loading');
      mediaEl.classList.add('is-fallback');
    }
  }

  function measureCardStep() {
    if (count > 0 && cardEls[0]) {
      var w = cardEls[0].offsetWidth;
      cardStep = w > 0 ? w * 0.94 : 300;
    } else {
      cardStep = 300;
    }
  }

  // Strictly zero allocations (no new, [], or {}) inside applyTransforms / tick
  function applyTransforms() {
    for (i = 0; i < count; i++) {
      dist = i - currentPos;
      absDist = dist < 0 ? -dist : dist;
      cardStyle = cardEls[i].style;

      if (absDist > 2.35) {
        if (cardVisibility[i] !== 0) {
          cardStyle.visibility = 'hidden';
          cardStyle.pointerEvents = 'none';
          cardVisibility[i] = 0;
        }
        continue;
      }

      if (cardVisibility[i] !== 1) {
        cardStyle.visibility = 'visible';
        cardStyle.pointerEvents = 'auto';
        cardVisibility[i] = 1;
      }

      x = dist * cardStep;
      scale = 1 - absDist * 0.14;
      if (scale < 0.84) scale = 0.84;

      opacity = 1 - absDist * 0.24;
      if (opacity < 0.55) opacity = 0.55;

      dimOp = absDist * 0.34;
      if (dimOp > 0.36) dimOp = 0.36;

      zIdx = 20 - Math.round(absDist * 5);

      cardStyle.transform = 'translate3d(calc(-50% + ' + x.toFixed(2) + 'px), -50%, 0) scale(' + scale.toFixed(4) + ')';
      cardStyle.opacity = opacity.toFixed(3);
      cardStyle.zIndex = String(zIdx);

      dimEl = dimEls[i];
      if (dimEl) {
        dimEl.style.opacity = dimOp.toFixed(3);
      }
    }

    nearestIdx = Math.round(currentPos);
    if (nearestIdx < 0) nearestIdx = 0;
    if (nearestIdx > maxIndex) nearestIdx = maxIndex;

    if (nearestIdx !== activeIndex) {
      if (activeIndex >= 0 && activeIndex < count) {
        cardEls[activeIndex].classList.remove('is-active');
      }
      cardEls[nearestIdx].classList.add('is-active');
      activeIndex = nearestIdx;
      syncActiveDot(nearestIdx);
      if (hasInitialized && window.AudioFX && typeof window.AudioFX.playSlide === 'function') {
        window.AudioFX.playSlide();
      }
    }
  }

  function tick(now) {
    rafId = 0;
    if (count === 0) return;

    if (lastFrameTime === 0) {
      lastFrameTime = now;
    }
    dt = (now - lastFrameTime) * 0.06;
    lastFrameTime = now;
    if (dt > 2.5) dt = 2.5;
    if (dt < 0.1) dt = 0.1;

    if (!isDragging) {
      force = (targetPos - currentPos) * SPRING_STIFFNESS;
      velocity = (velocity + force * dt) * Math.pow(SPRING_DAMPING, dt);
      currentPos = currentPos + velocity * dt;

      settled = Math.abs(targetPos - currentPos) < 0.0005 && Math.abs(velocity) < 0.0005;
      if (settled) {
        currentPos = targetPos;
        velocity = 0;
      }
    } else {
      settled = false;
    }

    applyTransforms();

    if (onSlideCb) {
      onSlideCb(currentPos / maxDiv);
    }

    if (!isDragging && settled) {
      lastFrameTime = 0;
      rafId = 0;
    } else {
      rafId = requestAnimationFrame(tick);
    }
  }

  function startLoop() {
    if (!rafId) {
      lastFrameTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  function goToIndex(idx) {
    if (count === 0) return;
    var clamped = Math.max(0, Math.min(maxIndex, Math.round(idx)));
    targetPos = clamped;
    startLoop();
  }

  function onPointerDown(e) {
    if (count === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    isPointerDown = true;
    isDragging = true;
    hasDragged = false;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startPos = currentPos;
    lastClientX = e.clientX;
    lastMoveTime = performance.now();
    dragVelocity = 0;
    velocity = 0;
  }

  function onPointerMove(e) {
    if (!isPointerDown || e.pointerId !== activePointerId) return;

    var dx = e.clientX - startX;
    var dy = e.clientY - startY;

    if (!hasDragged) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.8 && Math.abs(dx) < 8) return;
      if (Math.abs(dx) >= 8) {
        hasDragged = true;
        if (viewportEl && viewportEl.setPointerCapture) {
          try {
            viewportEl.setPointerCapture(activePointerId);
          } catch (err) {
            // Ignore capture errors if pointer already lifted
          }
        }
      } else {
        return;
      }
    }

    var now = performance.now();
    var moveDt = now - lastMoveTime;
    if (moveDt > 0 && moveDt < 120) {
      var frameScale = moveDt / 16.6667;
      var instVel = -((e.clientX - lastClientX) / cardStep) / frameScale;
      if (instVel > 1.8) instVel = 1.8;
      if (instVel < -1.8) instVel = -1.8;
      dragVelocity = dragVelocity * 0.35 + instVel * 0.65;
    }
    lastClientX = e.clientX;
    lastMoveTime = now;

    var rawPos = startPos - (dx / cardStep);
    if (rawPos < 0) {
      var overLeft = -rawPos;
      currentPos = -(overLeft / (1 + overLeft * 1.1)) * 0.65;
    } else if (rawPos > maxIndex) {
      var overRight = rawPos - maxIndex;
      currentPos = maxIndex + (overRight / (1 + overRight * 1.1)) * 0.65;
    } else {
      currentPos = rawPos;
    }

    startLoop();
  }

  function finishDrag(e) {
    if (!isPointerDown || e.pointerId !== activePointerId) return;

    isPointerDown = false;
    isDragging = false;

    if (viewportEl && viewportEl.hasPointerCapture && viewportEl.hasPointerCapture(activePointerId)) {
      try {
        viewportEl.releasePointerCapture(activePointerId);
      } catch (err) {
        // Ignore release errors
      }
    }
    activePointerId = -1;

    if (hasDragged) {
      suppressClickUntil = performance.now() + 90;
      if (performance.now() - lastMoveTime > 90) {
        dragVelocity = 0;
      }

      if (currentPos < 0) {
        targetPos = 0;
        velocity = 0;
      } else if (currentPos > maxIndex) {
        targetPos = maxIndex;
        velocity = 0;
      } else {
        var projected = currentPos + dragVelocity * 7.0;
        targetPos = Math.max(0, Math.min(maxIndex, Math.round(projected)));
        velocity = dragVelocity * 0.85;
      }

      startLoop();
    } else if (currentPos < 0 || currentPos > maxIndex) {
      targetPos = Math.max(0, Math.min(maxIndex, Math.round(currentPos)));
      startLoop();
    }
  }

  function onViewportClick(e) {
    if (performance.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    var cardEl = e.target.closest('.tour-card');
    if (!cardEl) return;

    var clickedIdx = parseInt(cardEl.getAttribute('data-index'), 10);
    if (isNaN(clickedIdx) || clickedIdx < 0 || clickedIdx >= count) return;

    // Tap on a visible neighbor card snaps smoothly to that card
    if (clickedIdx !== activeIndex) {
      e.preventDefault();
      e.stopPropagation();
      goToIndex(clickedIdx);
      return;
    }

    var startBtn = e.target.closest('.btn-expedition, .btn-start-hunt');
    if (startBtn) {
      e.stopPropagation();
      if (onStartHuntCb) {
        onStartHuntCb(toursData[clickedIdx]);
      }
      return;
    }

    // Tapping the active locked card body plays locked SFX
    if (!toursData[clickedIdx].unlocked && e.target.closest('.tour-card__body')) {
      if (window.AudioFX && typeof window.AudioFX.playLocked === 'function') {
        window.AudioFX.playLocked();
      }
    }
  }

  function onWheel(e) {
    if (count === 0) return;

    var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;

    e.preventDefault();

    var now = performance.now();
    if (now - lastWheelTime > 140) {
      wheelAccum = 0;
    }
    lastWheelTime = now;
    wheelAccum += delta;

    if (Math.abs(wheelAccum) >= 40 && now - lastWheelStepTime > 150) {
      var stepDir = wheelAccum > 0 ? 1 : -1;
      wheelAccum = 0;
      lastWheelStepTime = now;
      goToIndex(targetPos + stepDir);
    }
  }

  function onKeyDown(e) {
    if (count === 0) return;

    var modal = document.getElementById('matchmaking-modal');
    if (modal && modal.classList.contains('is-open')) return;

    var activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToIndex(targetPos - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToIndex(targetPos + 1);
    }
  }

  var resizeTimerId = null;

  function onResize() {
    measureCardStep();
    if (count > 0) {
      applyTransforms();
    }
  }

  function onViewportTransition() {
    onResize();
    if (resizeTimerId !== null) {
      clearTimeout(resizeTimerId);
    }
    resizeTimerId = setTimeout(function () {
      resizeTimerId = null;
      onResize();
    }, 120);
  }

  function onDragStart(e) {
    e.preventDefault();
  }

  var resizeObserver = null;

  function bindEvents() {
    if (eventsBound || !viewportEl) return;
    eventsBound = true;

    viewportEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    viewportEl.addEventListener('click', onViewportClick);
    viewportEl.addEventListener('wheel', onWheel, { passive: false });
    viewportEl.addEventListener('dragstart', onDragStart);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportTransition, { passive: true });
    window.addEventListener('orientationchange', onViewportTransition, { passive: true });
    document.addEventListener('fullscreenchange', onViewportTransition, { passive: true });
    document.addEventListener('webkitfullscreenchange', onViewportTransition, { passive: true });

    if (typeof window.ResizeObserver === 'function' && !resizeObserver) {
      resizeObserver = new window.ResizeObserver(function () {
        onResize();
      });
      resizeObserver.observe(viewportEl);
    }
  }

  function init(tours, onSlideProgress, onStartHunt) {
    viewportEl = document.getElementById('carousel-viewport');
    trackEl = document.getElementById('carousel-track');
    dotsEl = document.getElementById('carousel-dots');
    if (!viewportEl || !trackEl) return;

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    toursData = Array.isArray(tours) ? tours : [];
    count = toursData.length;
    maxIndex = Math.max(0, count - 1);
    maxDiv = Math.max(1, count - 1);
    onSlideCb = typeof onSlideProgress === 'function' ? onSlideProgress : null;
    onStartHuntCb = typeof onStartHunt === 'function' ? onStartHunt : null;

    currentPos = 0;
    targetPos = 0;
    velocity = 0;
    activeIndex = 0;
    hasInitialized = false;
    lastFrameTime = 0;
    isPointerDown = false;
    isDragging = false;
    hasDragged = false;

    buildCards();
    buildDots();
    measureCardStep();
    if (count > 0) {
      applyTransforms();
    }
    hasInitialized = true;

    if (onSlideCb) {
      onSlideCb(0);
    }

    bindEvents();
  }

  window.Carousel = {
    init: init
  };
})(window, document);
