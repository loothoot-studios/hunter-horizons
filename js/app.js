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
    if (entryFeeEl) entryFeeEl.textContent = String(tour.entryFee || 75);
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

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement
    );
  }

  async function enterLandscapeFullscreen() {
    var root = document.documentElement;
    if (!root) return;

    var entered = false;

    try {
      if (typeof root.requestFullscreen === 'function') {
        try {
          await root.requestFullscreen({ navigationUI: 'hide' });
          entered = true;
        } catch (optErr) {
          await root.requestFullscreen();
          entered = true;
        }
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        var webkitRes = root.webkitRequestFullscreen();
        if (webkitRes && typeof webkitRes.then === 'function') {
          await webkitRes;
        }
        entered = true;
      }
    } catch (err) {
      entered = false;
    }

    try {
      await window.screen?.orientation?.lock?.('landscape')?.catch?.(function () {});
    } catch (e) {
      // Orientation lock unsupported on this browser
    }

    syncFullscreenButton();

    if (!entered && !isFullscreenActive()) {
      showToast('Activa pantalla completa desde el menú o gira el celular');
    }
  }

  async function exitFullscreenMode() {
    try {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      } else if (typeof document.webkitExitFullscreen === 'function') {
        var webkitRes = document.webkitExitFullscreen();
        if (webkitRes && typeof webkitRes.then === 'function') {
          await webkitRes;
        }
      }
    } catch (e) {
      // Ignore exit errors
    }
    syncFullscreenButton();
  }

  function syncFullscreenButton() {
    var fsBtn = document.getElementById('btn-fullscreen');
    if (!fsBtn) return;

    var active = isFullscreenActive();
    fsBtn.classList.toggle('is-fullscreen', active);
    fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    fsBtn.setAttribute('aria-label', active ? 'Salir de pantalla completa' : 'Pantalla completa');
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

    var fsBtn = document.getElementById('btn-fullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', async function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        if (isFullscreenActive()) {
          await exitFullscreenMode();
        } else {
          await enterLandscapeFullscreen();
        }
        syncFullscreenButton();
      });
    }

    var rotateBtn = document.getElementById('btn-rotate-fullscreen');
    if (rotateBtn) {
      rotateBtn.addEventListener('click', async function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        await enterLandscapeFullscreen();
        syncFullscreenButton();
      });
    }

    document.addEventListener('fullscreenchange', syncFullscreenButton);
    document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
    syncFullscreenButton();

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
      settings: 'Ajustes disponibles próximamente'
    };

    var standingsBtn = document.getElementById('btn-league-standings');
    if (standingsBtn) {
      standingsBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        showToast('LIGA DE CAZADORES • PRÓXIMA TEMPORADA');
      });
    }

    var equipBtn = document.getElementById('btn-equipment');
    if (equipBtn) {
      equipBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        showToast('EQUIPAMIENTO • ARMERÍA PRÓXIMAMENTE');
      });
    }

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
      (function (slot) {
        slot.addEventListener('click', function () {
          var state = slot.getAttribute('data-chest-state');
          if (state === 'active') {
            if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
              window.AudioFX.playClick();
            }
            showToast('COFRE COMÚN • DESBLOQUEÁNDOSE');
          } else {
            if (window.AudioFX && typeof window.AudioFX.playLocked === 'function') {
              window.AudioFX.playLocked();
            }
            showToast('RANURA DE COFRE VACÍA');
          }
        });
      })(chestSlots[k]);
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
