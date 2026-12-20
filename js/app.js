window.HH_ORIENTATION_MODE = 'portrait'; // switch back to 'landscape' when ready

(function (window, document) {
  'use strict';

  function isPortraitMode() {
    return window.HH_ORIENTATION_MODE === 'portrait';
  }

  var toastTimerId = null;
  var mmTimerId = null;
  var mmStatusIndex = 0;

  var playerState = null;
  var activeReserva = null;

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

  function formatNumber(n) {
    var val = Math.max(0, Math.floor(Number(n) || 0));
    try {
      return val.toLocaleString('en-US');
    } catch (e) {
      return String(val);
    }
  }

  function syncLobbyUI(refreshCarousel) {
    if (!playerState) return;

    var coinsEl = document.getElementById('hud-coins-val');
    var gemsEl = document.getElementById('hud-gems-val');
    var rankEl = document.getElementById('hud-rank-val');
    var rankBadgeEl = document.getElementById('hud-rank-badge');
    var weaponNameEl = document.getElementById('equip-weapon-name');
    var weaponPowerEl = document.getElementById('equip-weapon-power');
    var weaponAmmoEl = document.getElementById('equip-weapon-ammo');

    if (coinsEl) coinsEl.textContent = formatNumber(playerState.coins);
    if (gemsEl) gemsEl.textContent = formatNumber(playerState.gems);
    if (rankEl) rankEl.textContent = String(playerState.rankPoints);
    if (rankBadgeEl) rankBadgeEl.setAttribute('aria-label', 'Rango ' + playerState.rankPoints);

    var weapon = window.PlayerStorage && typeof window.PlayerStorage.getWeapon === 'function'
      ? window.PlayerStorage.getWeapon(playerState.equippedWeaponId)
      : null;

    if (weapon) {
      var wPower = (window.PlayerStorage && typeof window.PlayerStorage.getWeaponPower === 'function')
        ? window.PlayerStorage.getWeaponPower(playerState, weapon.id)
        : weapon.power;
      if (weaponNameEl) weaponNameEl.textContent = weapon.name;
      if (weaponPowerEl) weaponPowerEl.textContent = formatNumber(wPower) + ' ⚡';
    }
    if (weaponAmmoEl) {
      var ammoId = playerState.equippedAmmoId || 'basica';
      var ammo = (window.PlayerStorage && typeof window.PlayerStorage.getAmmo === 'function')
        ? window.PlayerStorage.getAmmo(ammoId)
        : null;
      var ammoName = ammo ? ammo.name : 'BÁSICA';
      var stock = (playerState.ammoStock && typeof playerState.ammoStock[ammoId] === 'number')
        ? playerState.ammoStock[ammoId]
        : (playerState.ammoBasic || 0);
      weaponAmmoEl.textContent = ammoName + ' x' + stock;
    }

    if (window.PlayerStorage && typeof window.PlayerStorage.syncTours === 'function') {
      window.PlayerStorage.syncTours(playerState);
    }

    if (refreshCarousel && window.Carousel && window.TOURS_DATA && typeof window.Carousel.init === 'function') {
      window.Carousel.init(window.TOURS_DATA, handleSlideProgress, handleStartHunt);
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

  function closeHuntResultModal() {
    var modal = document.getElementById('hunt-result-modal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  function showHuntResultModal(summary, resultInfo) {
    var modal = document.getElementById('hunt-result-modal');
    var panel = document.getElementById('hr-panel');
    var titleEl = document.getElementById('hr-title');
    var subtitleEl = document.getElementById('hr-subtitle');
    var preyEl = document.getElementById('hr-prey');
    var zoneEl = document.getElementById('hr-zone');
    var distEl = document.getElementById('hr-dist');
    var shotsEl = document.getElementById('hr-shots');
    var coinsEl = document.getElementById('hr-reward-coins');
    var rankEl = document.getElementById('hr-reward-rank');
    var unlockEl = document.getElementById('hr-unlock-banner');

    if (!modal) return;

    var didWin = Boolean(summary && summary.won);
    if (panel) panel.classList.toggle('is-defeat', !didWin);
    if (titleEl) titleEl.textContent = didWin ? '¡VICTORIA DE CAZA!' : 'DERROTA EN LA RESERVA';
    if (subtitleEl && summary) {
      var resLabel = (summary.reserva && summary.reserva.title) ? summary.reserva.title : 'RESERVA 1';
      var preyLabel = (summary.reserva && summary.reserva.preyName) ? summary.reserva.preyName : '';
      var spLabel = summary.spotName || (summary.reserva ? String(summary.reserva.biomeLabel || '').toUpperCase() : '');
      subtitleEl.textContent = resLabel + (preyLabel ? (' • ' + preyLabel) : '') + (spLabel ? (' • ' + spLabel) : '');
    }
    var pvpScoreEl = document.getElementById('hr-pvp-score');
    if (pvpScoreEl && summary) {
      var pSc = formatNumber(summary.playerScore || 0);
      var rSc = formatNumber(summary.rivalScore || 0);
      var rName = summary.rivalName || 'Rival';
      pvpScoreEl.textContent = 'Guest57107 ' + pSc + ' — ' + rSc + ' ' + rName;
    }
    if (preyEl) preyEl.textContent = (summary.preyBagged || 0) + '/' + (summary.preyTarget || 3);
    if (zoneEl) zoneEl.textContent = summary.bestZoneLabel || '—';
    if (distEl) distEl.textContent = (summary.maxDistance || 0) + ' m';
    if (shotsEl) shotsEl.textContent = (summary.roundsSpent || 0) + '/' + (summary.roundsMax || 9);

    if (coinsEl) {
      coinsEl.textContent = resultInfo.coinsDelta > 0
        ? ('+' + formatNumber(resultInfo.coinsDelta) + ' MONEDAS')
        : '0 MONEDAS';
    }
    if (rankEl) {
      var rDelta = resultInfo.rankDelta || 0;
      rankEl.textContent = (rDelta >= 0 ? '+' : '') + rDelta + ' PTS. DE RANGO';
      rankEl.classList.toggle('is-pos', rDelta >= 0);
      rankEl.classList.toggle('is-neg', rDelta < 0);
    }
    if (unlockEl) {
      if (resultInfo.newlyUnlocked && resultInfo.newlyUnlocked.length > 0) {
        unlockEl.textContent = '¡' + resultInfo.newlyUnlocked.join(', ') + ' DESBLOQUEADA!';
        unlockEl.classList.add('is-visible');
      } else {
        unlockEl.classList.remove('is-visible');
      }
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function launchExpedition(tour) {
    if (!tour) return;

    if (!tour.unlocked) {
      if (window.AudioFX && typeof window.AudioFX.playLocked === 'function') {
        window.AudioFX.playLocked();
      }
      showToast('Consigue ' + (tour.unlockRemaining || 0) + ' pts. de rango para desbloquear');
      return;
    }

    var fee = Math.max(0, Number(tour.entryFee) || 0);
    if (playerState.coins < fee) {
      if (window.AudioFX && typeof window.AudioFX.playLocked === 'function') {
        window.AudioFX.playLocked();
      }
      showToast('MONEDAS INSUFICIENTES • CUOTA ' + formatNumber(fee));
      return;
    }

    var activeAmmoId = playerState.equippedAmmoId || 'basica';
    var activeStock = (playerState.ammoStock && typeof playerState.ammoStock[activeAmmoId] === 'number')
      ? playerState.ammoStock[activeAmmoId]
      : (playerState.ammoBasic || 0);

    if (activeStock <= 0) {
      var basicStock = (playerState.ammoStock && typeof playerState.ammoStock.basica === 'number')
        ? playerState.ammoStock.basica
        : (playerState.ammoBasic || 0);
      if (basicStock > 0) {
        playerState.equippedAmmoId = 'basica';
        showToast('CAMBIADO A MUNICIÓN BÁSICA');
      } else {
        playerState.equippedAmmoId = 'basica';
        if (!playerState.ammoStock) playerState.ammoStock = {};
        playerState.ammoStock.basica = 10;
        playerState.ammoBasic = 10;
        showToast('MUNICIÓN DE EMERGENCIA: +10 BÁSICA');
      }
    }

    playerState.coins = Math.max(0, playerState.coins - fee);
    if (window.PlayerStorage && typeof window.PlayerStorage.save === 'function') {
      playerState = window.PlayerStorage.save(playerState);
    }
    activeReserva = tour;
    syncLobbyUI(false);

    if (window.AudioFX && typeof window.AudioFX.playStartHunt === 'function') {
      window.AudioFX.playStartHunt();
    }

    closeMatchmaking(false);
    closeHuntResultModal();

    if (window.Hunt3D && typeof window.Hunt3D.start === 'function') {
      window.Hunt3D.start(tour, playerState, {
        onExit: function () {
          closeHuntResultModal();
          if (window.Hunt3D && typeof window.Hunt3D.exit === 'function') {
            window.Hunt3D.exit();
          }
          syncLobbyUI(true);
        },
        onComplete: function (summary) {
          var resultInfo = { coinsDelta: 0, rankDelta: 0, newlyUnlocked: [] };
          if (window.PlayerStorage && typeof window.PlayerStorage.recordHuntResult === 'function') {
            resultInfo = window.PlayerStorage.recordHuntResult(
              playerState,
              summary.reserva || tour,
              Boolean(summary.won),
              summary.roundsSpent || 0,
              summary.ammoId || playerState.equippedAmmoId
            );
            playerState = resultInfo.state;
          }
          syncLobbyUI(false);
          showHuntResultModal(summary, resultInfo);
        }
      });
    }
  }

  function handleStartHunt(tour) {
    launchExpedition(tour);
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
      var targetOrientation = isPortraitMode() ? 'portrait' : 'landscape';
      await window.screen?.orientation?.lock?.(targetOrientation)?.catch?.(function () {});
    } catch (e) {
      // Orientation lock unsupported on this browser
    }

    syncFullscreenButton();

    if (!entered && !isFullscreenActive()) {
      showToast(isPortraitMode()
        ? 'Activa pantalla completa desde el menú del navegador'
        : 'Activa pantalla completa desde el menú o gira el celular');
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
    var active = isFullscreenActive();
    var ids = ['btn-fullscreen', 'btn-hunt-fullscreen', 'btn-armory-fullscreen'];
    for (var i = 0; i < ids.length; i++) {
      var fsBtn = document.getElementById(ids[i]);
      if (!fsBtn) continue;
      fsBtn.classList.toggle('is-fullscreen', active);
      fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      fsBtn.setAttribute('aria-label', active ? 'Salir de pantalla completa' : 'Pantalla completa');
    }
  }

  function bindFullscreenButton(id) {
    var btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', async function () {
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

  function openArmory(initialTab) {
    if (!window.Armory || typeof window.Armory.open !== 'function') {
      showToast('Armería cargando...');
      return;
    }
    var prevUnlockedCount = 0;
    if (window.TOURS_DATA) {
      for (var ti = 0; ti < window.TOURS_DATA.length; ti++) {
        if (window.TOURS_DATA[ti].unlocked) prevUnlockedCount += 1;
      }
    }
    window.Armory.open(initialTab, playerState, {
      onStateChange: function (nextState) {
        playerState = nextState;
        if (window.PlayerStorage && typeof window.PlayerStorage.syncTours === 'function') {
          window.PlayerStorage.syncTours(playerState);
        }
        var curUnlockedCount = 0;
        if (window.TOURS_DATA) {
          for (var ci = 0; ci < window.TOURS_DATA.length; ci++) {
            if (window.TOURS_DATA[ci].unlocked) curUnlockedCount += 1;
          }
        }
        var changed = curUnlockedCount !== prevUnlockedCount;
        prevUnlockedCount = curUnlockedCount;
        syncLobbyUI(changed);
      },
      onClose: function (finalState) {
        if (finalState) playerState = finalState;
        syncLobbyUI(true);
      },
      onToast: showToast
    });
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

    bindFullscreenButton('btn-fullscreen');
    bindFullscreenButton('btn-hunt-fullscreen');
    bindFullscreenButton('btn-armory-fullscreen');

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

    var resLobbyBtn = document.getElementById('btn-result-lobby');
    if (resLobbyBtn) {
      resLobbyBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        closeHuntResultModal();
        if (window.Hunt3D && typeof window.Hunt3D.exit === 'function') {
          window.Hunt3D.exit();
        }
        syncLobbyUI(true);
      });
    }

    var resRetryBtn = document.getElementById('btn-result-retry');
    if (resRetryBtn) {
      resRetryBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        var target = activeReserva || (window.TOURS_DATA && window.TOURS_DATA[0]);
        if (target) {
          closeHuntResultModal();
          launchExpedition(target);
        }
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

    var navArmasBtn = document.getElementById('btn-nav-armas');
    if (navArmasBtn) {
      navArmasBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        openArmory(null);
      });
    }

    var navMunicionBtn = document.getElementById('btn-nav-municion');
    if (navMunicionBtn) {
      navMunicionBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        openArmory('municion');
      });
    }

    var equipBtn = document.getElementById('btn-equipment');
    if (equipBtn) {
      equipBtn.addEventListener('click', function () {
        if (window.AudioFX && typeof window.AudioFX.playClick === 'function') {
          window.AudioFX.playClick();
        }
        openArmory(null);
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
    var portrait = isPortraitMode();
    if (document.documentElement) {
      document.documentElement.classList.toggle('mode-portrait', portrait);
    }
    if (document.body) {
      document.body.classList.toggle('mode-portrait', portrait);
    }

    if (window.PlayerStorage && typeof window.PlayerStorage.load === 'function') {
      playerState = window.PlayerStorage.load();
      window.PlayerStorage.syncTours(playerState);
    } else {
      playerState = { coins: 1184, gems: 31, rankPoints: 5, equippedWeaponId: 'm40_hunter', ammoBasic: 34, reservaProgress: { '1': 5 } };
    }

    var canvas = document.getElementById('bg-canvas');
    if (window.scene3D && canvas && typeof window.scene3D.init === 'function') {
      window.scene3D.init(canvas);
    }

    if (window.Carousel && window.TOURS_DATA && typeof window.Carousel.init === 'function') {
      window.Carousel.init(window.TOURS_DATA, handleSlideProgress, handleStartHunt);
    }

    syncLobbyUI(false);
    bindUiInteractions();
  }

  if (document.readyState !== 'loading') {
    initApp();
  } else {
    document.addEventListener('DOMContentLoaded', initApp);
  }
})(window, document);
