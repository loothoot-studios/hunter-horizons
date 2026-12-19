(function (global) {
  'use strict';

  var audioCtx = null;
  var masterGain = null;
  var noiseBuffer = null;
  var longNoiseBuffer = null;
  var unlockBound = false;

  function getAudioContextCtor() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function buildNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
      return noiseBuffer;
    }
    var length = Math.floor(ctx.sampleRate * 0.12);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2.0 - 1.0;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function buildLongNoiseBuffer(ctx) {
    if (longNoiseBuffer && longNoiseBuffer.sampleRate === ctx.sampleRate) {
      return longNoiseBuffer;
    }
    var length = Math.floor(ctx.sampleRate * 1.4);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2.0 - 1.0;
    }
    longNoiseBuffer = buffer;
    return buffer;
  }

  function ensureContext() {
    var Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    if (!audioCtx) {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime);

      if (typeof audioCtx.createDynamicsCompressor === 'function') {
        var compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
        compressor.knee.setValueAtTime(18, audioCtx.currentTime);
        compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
        compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
        compressor.release.setValueAtTime(0.12, audioCtx.currentTime);
        masterGain.connect(compressor);
        compressor.connect(audioCtx.destination);
      } else {
        masterGain.connect(audioCtx.destination);
      }

      buildNoiseBuffer(audioCtx);
    }

    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      var res = audioCtx.resume();
      if (res && typeof res.catch === 'function') {
        res.catch(function () {});
      }
    }

    return audioCtx;
  }

  function unbindUnlockListeners() {
    if (!unlockBound || typeof window === 'undefined') return;
    unlockBound = false;
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('touchstart', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
  }

  function onFirstGesture() {
    try {
      var ctx = ensureContext();
      if (!ctx) return;

      // Silent 1-sample unlock pulse for mobile Safari / WebKit
      var silentBuf = ctx.createBuffer(1, 1, 22050);
      var src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);

      if (ctx.state === 'running') {
        unbindUnlockListeners();
      }
    } catch (e) {
      // Ignore blocked audio context errors
    }
  }

  function bindUnlockListeners() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
  }

  bindUnlockListeners();

  // Short crisp metallic UI tap (~1100 -> 650 Hz, 45ms)
  function playClick() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      // High-passed transient click
      var nBuf = buildNoiseBuffer(ctx);
      var noise = ctx.createBufferSource();
      noise.buffer = nBuf;

      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);

      var noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.075, now + 0.0015);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

      noise.connect(hp);
      hp.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.016);

      // Crisp metallic ping
      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(650, now + 0.042);

      var oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(0.11, now + 0.002);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.048);

      // Subtle harmonic sheen
      var overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(2200, now);
      overtone.frequency.exponentialRampToValueAtTime(1300, now + 0.032);

      var overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(0.032, now + 0.0015);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

      overtone.connect(overGain);
      overGain.connect(masterGain);
      overtone.start(now);
      overtone.stop(now + 0.036);
    } catch (e) {
      // Fail silently when Web Audio is unavailable
    }
  }

  // Subtle soft mechanical detent tick when switching tour cards (~520 -> 360 Hz, 32ms)
  function playSlide() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, now);
      lp.Q.setValueAtTime(1.1, now);

      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.030);

      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.035);

      // Soft mechanical brush transient
      var nBuf = buildNoiseBuffer(ctx);
      var noise = ctx.createBufferSource();
      noise.buffer = nBuf;

      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.Q.setValueAtTime(2.2, now);

      var nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.025, now + 0.0015);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.014);
    } catch (e) {
      // Fail silently
    }
  }

  // Weighty double muffled metallic latch clank (~190 Hz & ~145 Hz through lowpass, 150ms total)
  function playLocked() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var bursts = [
        { offset: 0.0, startFreq: 190, endFreq: 122, cutoff: 480, dur: 0.068, gain: 0.15 },
        { offset: 0.068, startFreq: 145, endFreq: 94, cutoff: 400, dur: 0.082, gain: 0.17 }
      ];

      for (var i = 0; i < bursts.length; i++) {
        var b = bursts[i];
        var t = now + b.offset;

        var lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(b.cutoff, t);
        lp.Q.setValueAtTime(2.8, t);

        var tri = ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.setValueAtTime(b.startFreq, t);
        tri.frequency.exponentialRampToValueAtTime(b.endFreq, t + b.dur);

        var sq = ctx.createOscillator();
        sq.type = 'square';
        sq.frequency.setValueAtTime(b.startFreq * 1.01, t);
        sq.frequency.exponentialRampToValueAtTime(b.endFreq * 0.98, t + b.dur);

        var sqGain = ctx.createGain();
        sqGain.gain.setValueAtTime(0.42, t);

        var env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(b.gain, t + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, t + b.dur);

        tri.connect(lp);
        sq.connect(sqGain);
        sqGain.connect(lp);
        lp.connect(env);
        env.connect(masterGain);

        tri.start(t);
        sq.start(t);
        tri.stop(t + b.dur + 0.004);
        sq.stop(t + b.dur + 0.004);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Rifle-bolt metallic snap + deep resonant hunting horn/confirmation bass swell (~450ms)
  function playStartHunt() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;
      var nBuf = buildNoiseBuffer(ctx);

      // Part 1: Crisp double-action rifle-bolt metallic snap
      var snaps = [
        { offset: 0.0, bpFreq: 2600, pingFreq: 1620, dur: 0.024, gain: 0.10 },
        { offset: 0.036, bpFreq: 3350, pingFreq: 1240, dur: 0.028, gain: 0.12 }
      ];

      for (var i = 0; i < snaps.length; i++) {
        var s = snaps[i];
        var t = now + s.offset;

        var noise = ctx.createBufferSource();
        noise.buffer = nBuf;

        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(s.bpFreq, t);
        bp.Q.setValueAtTime(3.2, t);

        var nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t);
        nGain.gain.linearRampToValueAtTime(s.gain, t + 0.0015);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);

        noise.connect(bp);
        bp.connect(nGain);
        nGain.connect(masterGain);
        noise.start(t);
        noise.stop(t + s.dur + 0.003);

        var ping = ctx.createOscillator();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(s.pingFreq, t);
        ping.frequency.exponentialRampToValueAtTime(s.pingFreq * 0.52, t + s.dur);

        var pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0.0001, t);
        pGain.gain.linearRampToValueAtTime(s.gain * 0.65, t + 0.0015);
        pGain.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);

        ping.connect(pGain);
        pGain.connect(masterGain);
        ping.start(t);
        ping.stop(t + s.dur + 0.003);
      }

      // Part 2: Deep resonant hunting horn / fifth chord swell (130 / 195 / 390 Hz)
      var swellStart = now + 0.025;
      var swellEnd = now + 0.45;

      var hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.setValueAtTime(220, swellStart);
      hornFilter.frequency.exponentialRampToValueAtTime(740, swellStart + 0.095);
      hornFilter.frequency.exponentialRampToValueAtTime(240, swellEnd);
      hornFilter.Q.setValueAtTime(1.6, swellStart);

      var hornMaster = ctx.createGain();
      hornMaster.gain.setValueAtTime(0.0001, swellStart);
      hornMaster.gain.linearRampToValueAtTime(0.24, swellStart + 0.075);
      hornMaster.gain.exponentialRampToValueAtTime(0.0001, swellEnd);

      hornFilter.connect(hornMaster);
      hornMaster.connect(masterGain);

      var voices = [
        { freq: 130, type: 'sawtooth', level: 0.52 },
        { freq: 130, type: 'triangle', level: 0.45 },
        { freq: 195, type: 'sawtooth', level: 0.34 },
        { freq: 390, type: 'triangle', level: 0.18 }
      ];

      for (var v = 0; v < voices.length; v++) {
        var voice = voices[v];
        var osc = ctx.createOscillator();
        osc.type = voice.type;
        osc.frequency.setValueAtTime(voice.freq * 0.992, swellStart);
        osc.frequency.exponentialRampToValueAtTime(voice.freq, swellStart + 0.06);

        var vGain = ctx.createGain();
        vGain.gain.setValueAtTime(voice.level, swellStart);

        osc.connect(vGain);
        vGain.connect(hornFilter);
        osc.start(swellStart);
        osc.stop(swellEnd + 0.01);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // High-power bolt-action rifle shot: sub punch + supersonic crack + alpine valley echo tail
  function playRifleShot() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;
      var longBuf = buildLongNoiseBuffer(ctx);

      // 1. Low-end recoil punch
      var subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(155, now);
      subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.19);

      var subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.75, now + 0.004);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      subOsc.connect(subGain);
      subGain.connect(masterGain);
      subOsc.start(now);
      subOsc.stop(now + 0.26);

      // 2. Supersonic crack
      var crack = ctx.createBufferSource();
      crack.buffer = longBuf;

      var crackFilter = ctx.createBiquadFilter();
      crackFilter.type = 'highpass';
      crackFilter.frequency.setValueAtTime(1100, now);

      var crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.0001, now);
      crackGain.gain.linearRampToValueAtTime(0.62, now + 0.002);
      crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      crack.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(masterGain);
      crack.start(now);
      crack.stop(now + 0.13);

      // 3. Body boom
      var boom = ctx.createBufferSource();
      boom.buffer = longBuf;

      var boomLp = ctx.createBiquadFilter();
      boomLp.type = 'lowpass';
      boomLp.frequency.setValueAtTime(980, now);
      boomLp.frequency.exponentialRampToValueAtTime(210, now + 0.42);

      var boomGain = ctx.createGain();
      boomGain.gain.setValueAtTime(0.0001, now);
      boomGain.gain.linearRampToValueAtTime(0.46, now + 0.006);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

      boom.connect(boomLp);
      boomLp.connect(boomGain);
      boomGain.connect(masterGain);
      boom.start(now);
      boom.stop(now + 0.48);

      // 4. Multi-tap mountain valley echo tail
      var echoes = [
        { delay: 0.22, freq: 620, q: 0.9, dur: 0.42, gain: 0.22 },
        { delay: 0.48, freq: 470, q: 1.1, dur: 0.56, gain: 0.14 },
        { delay: 0.82, freq: 340, q: 1.3, dur: 0.62, gain: 0.085 }
      ];

      for (var i = 0; i < echoes.length; i++) {
        var e = echoes[i];
        var t = now + e.delay;

        var eSrc = ctx.createBufferSource();
        eSrc.buffer = longBuf;

        var eBp = ctx.createBiquadFilter();
        eBp.type = 'bandpass';
        eBp.frequency.setValueAtTime(e.freq, t);
        eBp.Q.setValueAtTime(e.q, t);

        var eGain = ctx.createGain();
        eGain.gain.setValueAtTime(0.0001, t);
        eGain.gain.linearRampToValueAtTime(e.gain, t + 0.035);
        eGain.gain.exponentialRampToValueAtTime(0.0001, t + e.dur);

        eSrc.connect(eBp);
        eBp.connect(eGain);
        eGain.connect(masterGain);
        eSrc.start(t);
        eSrc.stop(t + e.dur + 0.02);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Two-part metallic bolt-action lift/pull + forward chamber lock
  function playBoltCycle() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;
      var nBuf = buildNoiseBuffer(ctx);

      var parts = [
        { offset: 0.0, bp: 2150, q: 3.4, f0: 1180, f1: 720, dur: 0.055, g: 0.12 },
        { offset: 0.065, bp: 1750, q: 2.8, f0: 840, f1: 520, dur: 0.075, g: 0.11 },
        { offset: 0.16, bp: 2680, q: 3.6, f0: 1460, f1: 960, dur: 0.048, g: 0.14 },
        { offset: 0.22, bp: 1480, q: 2.6, f0: 660, f1: 420, dur: 0.062, g: 0.13 }
      ];

      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var t = now + p.offset;

        var n = ctx.createBufferSource();
        n.buffer = nBuf;
        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(p.bp, t);
        bp.Q.setValueAtTime(p.q, t);

        var ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(p.g, t + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

        n.connect(bp);
        bp.connect(ng);
        ng.connect(masterGain);
        n.start(t);
        n.stop(t + p.dur + 0.008);

        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(p.f0, t);
        osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);

        var og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, t);
        og.gain.linearRampToValueAtTime(p.g * 0.55, t + 0.003);
        og.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

        osc.connect(og);
        og.connect(masterGain);
        osc.start(t);
        osc.stop(t + p.dur + 0.008);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Subtle precision optic turret/eyepiece click
  function playScopeToggle() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1800, now);
      osc.frequency.exponentialRampToValueAtTime(950, now + 0.036);

      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.048);

      var nBuf = buildNoiseBuffer(ctx);
      var noise = ctx.createBufferSource();
      noise.buffer = nBuf;
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, now);

      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.055, now + 0.0015);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

      noise.connect(hp);
      hp.connect(ng);
      ng.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.018);
    } catch (e) {
      // Fail silently
    }
  }

  // Soft dual-pulse lub-dub heartbeat during breath-hold focus
  function playHeartbeat() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var pulses = [
        { offset: 0.0, f0: 62, f1: 40, dur: 0.11, gain: 0.24 },
        { offset: 0.13, f0: 54, f1: 36, dur: 0.13, gain: 0.18 }
      ];

      for (var i = 0; i < pulses.length; i++) {
        var p = pulses[i];
        var t = now + p.offset;

        var osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.f0, t);
        osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);

        var lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(140, t);

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(p.gain, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + p.dur + 0.01);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Visceral impact thud + crisp metallic confirmation chime (880 Hz + 1320 Hz)
  function playVitalHit() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(135, now);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.12);

      var thudGain = ctx.createGain();
      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      thud.connect(thudGain);
      thudGain.connect(masterGain);
      thud.start(now);
      thud.stop(now + 0.16);

      var tones = [
        { freq: 880, offset: 0.02, dur: 0.24, gain: 0.16 },
        { freq: 1320, offset: 0.065, dur: 0.30, gain: 0.14 }
      ];

      for (var i = 0; i < tones.length; i++) {
        var tone = tones[i];
        var t = now + tone.offset;
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(tone.freq, t);

        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(tone.gain, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + tone.dur);

        osc.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + tone.dur + 0.01);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Concise brass/horn ascending triad victory sting
  function playVictory() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var notes = [
        { freq: 261.63, offset: 0.0, dur: 0.28 },
        { freq: 329.63, offset: 0.12, dur: 0.28 },
        { freq: 392.00, offset: 0.24, dur: 0.52 },
        { freq: 523.25, offset: 0.36, dur: 0.58 }
      ];

      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, now);
      lp.Q.setValueAtTime(1.2, now);
      lp.connect(masterGain);

      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        var t = now + n.offset;

        var osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t);

        var tri = ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.setValueAtTime(n.freq, t);

        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.10, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

        osc.connect(g);
        tri.connect(g);
        g.connect(lp);

        osc.start(t);
        tri.start(t);
        osc.stop(t + n.dur + 0.02);
        tri.stop(t + n.dur + 0.02);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Muted low descending minor defeat cadence
  function playDefeat() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var notes = [
        { freq: 220.0, offset: 0.0, dur: 0.34 },
        { freq: 196.0, offset: 0.19, dur: 0.36 },
        { freq: 164.81, offset: 0.39, dur: 0.62 }
      ];

      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      lp.Q.setValueAtTime(1.1, now);
      lp.connect(masterGain);

      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        var t = now + n.offset;

        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, t);
        osc.frequency.exponentialRampToValueAtTime(n.freq * 0.96, t + n.dur);

        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

        osc.connect(g);
        g.connect(lp);

        osc.start(t);
        osc.stop(t + n.dur + 0.02);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Rapid muffled hoofbeats + brush rustle burst when prey starts fleeing
  function playDeerSpook() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;
      var nBuf = buildNoiseBuffer(ctx);

      // Brush rustle burst
      var rustle = ctx.createBufferSource();
      rustle.buffer = nBuf;
      var rBp = ctx.createBiquadFilter();
      rBp.type = 'bandpass';
      rBp.frequency.setValueAtTime(1600, now);
      rBp.Q.setValueAtTime(1.1, now);
      var rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.0001, now);
      rGain.gain.linearRampToValueAtTime(0.16, now + 0.015);
      rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);
      rustle.connect(rBp);
      rBp.connect(rGain);
      rGain.connect(masterGain);
      rustle.start(now);
      rustle.stop(now + 0.12);

      // 4 staggered hoofbeat thumps accelerating into gallop
      var offsets = [0.02, 0.11, 0.21, 0.30];
      for (var i = 0; i < offsets.length; i++) {
        var t = now + offsets[i];
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(135 - i * 8, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.065);

        var lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(280, t);

        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.20 - i * 0.025, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);

        osc.connect(lp);
        lp.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.08);
      }
    } catch (e) {
      // Fail silently
    }
  }

  // Crisp ascending metallic counter chime for X-ray score breakdown
  function playScoreTally() {
    try {
      var ctx = ensureContext();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;

      var notes = [
        { freq: 740, offset: 0.0, dur: 0.14, gain: 0.12 },
        { freq: 1110, offset: 0.065, dur: 0.18, gain: 0.13 },
        { freq: 1480, offset: 0.13, dur: 0.26, gain: 0.14 }
      ];

      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        var t = now + n.offset;
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, t);

        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(n.gain, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

        osc.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + n.dur + 0.01);
      }
    } catch (e) {
      // Fail silently
    }
  }

  global.AudioFX = {
    playClick: playClick,
    playSlide: playSlide,
    playLocked: playLocked,
    playStartHunt: playStartHunt,
    playRifleShot: playRifleShot,
    playBoltCycle: playBoltCycle,
    playScopeToggle: playScopeToggle,
    playHeartbeat: playHeartbeat,
    playVitalHit: playVitalHit,
    playVictory: playVictory,
    playDefeat: playDefeat,
    playDeerSpook: playDeerSpook,
    playScoreTally: playScoreTally
  };
})(typeof window !== 'undefined' ? window : this);
