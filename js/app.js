(function (window, document) {
  'use strict';

  var toastTimerId = null;
  var mmTimerId = null;
  var mmStatusIndex = 0;

  function showToast(message) {
    var toast = document.getElementById('locked-toast');
    var toastText = document.getElementById('locked-toast-text');
    if (!toast || !toastText) return;

    toastText.textContent = message;
    toast.classList.add('is-visible');
    toast.setAttribute('aria-hidden', 'false');

    if (toastTimerId !== null) {
      clearTimeout(toastTimerId);
    }
    toastTimerId = setTimeout(hideToast, 2400);
  }

  function hideToast() {
    var toast = document.getElementById('locked-toast');
    if (toast) {
      toast.classList.remove('is-visible');
      toast.setAttribute('aria-hidden', 'true');
    }
    if (toastTimerId !== null) {
      clearTimeout(toastTimerId);
      toastTimerId = null;
    }
  }

  function handleSlideProgress(progress) {
    if (window.scene3D && typeof window.scene3D.setParallax === 'function') {
      window.scene3D.setParallax(progress);
    }
  }

  function clearMatchmakingTimer() {
    if (mmTimerId !== null) {
      clearInterval(mmTimerId);
      mmTimerId = null;
    }
  }

  function closeMatchmaking(playSound) {
    var modal = document.getElementById('matchmaking-modal');
    if (!modal || !modal.classList.contains('is-open')) return;

    clearMatchmakingTimer();
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');

    if (playSound && window.AudioFX && typeof window.AudioFX.playClick === 'function') {
      window.AudioFX.playClick();
    }
  }

  function handleStartHunt(tour) {
    if (!tour) return;

    if (window.AudioFX && typeof window.AudioFX.playStartHunt === 'function') {
      window.AudioFX.playStartHunt();
    }

    var tourLabelEl = document.getElementById('mm-tour-label');
    var biomeLabelEl = document.getElementById('mm-biome-label');
    var entryFeeEl = document.getElementById('mm-entry-fee');
    var prizeEl = document.getElementById('mm-prize');
    var statusTextEl = document.getElementById('mm-status-text');
    var modalEl = document.getElementById('matchmaking-modal');

    if (tourLabelEl) tourLabelEl.textContent = tour.title || '';
    if (biomeLabelEl) biomeLabelEl.textContent = String(tour.biomeLabel || '').toUpperCase();
    if (entryFeeEl) entryFeeEl.textContent = String(tour.entryFee || 50);
    if (prizeEl) prizeEl.textContent = String(tour.prize || '');
    if (statusTextEl) statusTextEl.textContent = 'Buscando oponente...';

    if (modalEl) {
      modalEl.classList.add('is-open');
      modalEl.setAttribute('aria-hidden', 'false');
    }

    clearMatchmakingTimer();
    mmStatusIndex = 0;

    var statuses = [
      'Calibrando zona de caza...',
      'Buscando cazador de rango similar...',
      'Conectando con servidor de duelo...',
      'Preparando terreno: ' + (tour.biomeLabel || ''),
      'Buscando oponente...'
    ];

    mmTimerId = setInterval(function () {
      if (!modalEl || !modalEl.classList.contains('is-open')) {
        clearMatchmakingTimer();
        return;
      }
      if (statusTextEl) {
        statusTextEl.textContent = statuses[mmStatusIndex % statuses.length];
      }
      mmStatusIndex += 1;
    }, 1400);
  }

  function bindUiInteractions() {
    var modal = document.getElementById('matchmaking-modal');
    var cancelBtn = document.getElementById('mm-cancel-btn');
    var backdrop = modal ? modal.querySelector('.mm-backdrop') : null;

    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        closeMatchmaking(true);
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', function () {
        closeMatchmaking(true);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
        closeMatchmaking(true);
      }
    });

    var lockedTabs = document.querySelectorAll('[data-locked="true"]');
    for (var i = 0; i < lockedTabs.length; i++) {
      (function (tab) {
        tab.addEventListener('animationend', function () {
          tab.classList.remove('is-shaking');
        });
        tab.addEventListener('click', function () {
          tab.classList.remove('is-shaking');
          void tab.offsetWidth;
          tab.classList.add('is-shaking');

          if (window.AudioFX && typeof window.AudioFX.playLocked === 'function') {
            window.AudioFX.playLocked();
          }
          showToast('Sección bloqueada por el momento');
        });
      })(lockedTabs[i]);
    }

    var hudMessages = {
      coins: 'Tienda de monedas próximamente',
      rubies: 'Tienda de rubíes próximamente',
      mail: 'Buzón sin mensajes nuevos'
    };

    var hudButtons = document.querySelectorAll('[data-hud-action]');
    for (var j = 0; j < hudButtons.length; j++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var action = btn.getAttribute('data-hud-action');
          if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
            window.AudioFX.playClick();
          }
          if (action && hudMessages[action]) {
            showToast(hudMessages[action]);
          }
        });
      })(hudButtons[j]);
    }

    var chestSlots = document.querySelectorAll('.chest-slot');
    for (var k = 0; k < chestSlots.length; k++) {
      chestSlots[k].addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        showToast('Ranura vacía — gana una caza para obtener cofres');
      });
    }

    var homeTab = document.querySelector('.nav-tab--home');
    if (homeTab) {
      homeTab.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
      });
    }

    var toast = document.getElementById('locked-toast');
    if (toast) {
      toast.addEventListener('click', hideToast);
    }
  }

  function initApp() {
    var canvas = document.getElementById('bg-canvas');
    if (window.scene3D && canvas && typeof window.scene3D.init === 'function') {
      window.scene3D.init(canvas);
    }

    if (window.Carousel && window.TOURS_DATA && typeof window.Carousel.init === 'function') {
      window.Carousel.init(window.TOURS_DATA, handleSlideProgress, handleStartHunt);
    }

    bindUiInteractions();
  }

  if (document.readyState !== 'loading') {
    initApp();
  } else {
    document.addEventListener('DOMContentLoaded', initApp);
  }
})(window, document);
