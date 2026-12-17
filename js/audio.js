(function (global) {
  'use strict';

  var audioCtx = null;
  var masterGain = null;
  var noiseBuffer = null;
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

  global.AudioFX = {
    playClick: playClick,
    playSlide: playSlide,
    playLocked: playLocked,
    playStartHunt: playStartHunt
  };
})(typeof window !== 'undefined' ? window : this);
