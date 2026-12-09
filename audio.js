/* audio.js — весь звук синтезируется через WebAudio, без mp3 и внешних файлов.
   AudioContext создаётся только после первого жеста пользователя (tap/click/key). */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let volume = 0.7;
  let muted = false;
  let hum = null;
  let humWanted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
    if (humWanted && !muted) setHum(true);
  }

  function setVolume(v) {
    volume = Math.min(1, Math.max(0, Number(v) || 0));
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
  }

  function setMuted(m) {
    muted = !!m;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.01);
    if (muted) setHum(false);
  }

  function tone(freq, dur, opts) {
    if (!ctx || muted) return;
    const o = opts || {};
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + o.slide), t0 + dur);
    const peak = Math.max(0.0002, o.gain == null ? 0.16 : o.gain);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function setHum(on) {
    humWanted = !!on;
    if (!on || muted) {
      if (hum) {
        try {
          hum.osc.stop();
          hum.osc2.stop();
        } catch (e) {
          /* already stopped */
        }
        hum = null;
      }
      return;
    }
    if (!ctx || hum) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.012;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 82.5;
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(filter);
    filter.connect(master);
    osc.start();
    osc2.start();
    hum = { osc, osc2, gain };
  }

  function noise(dur, opts) {
    if (!ctx || muted) return;
    const o = opts || {};
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = o.freq || 1400;
    filter.Q.value = o.q || 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(o.gain == null ? 0.08 : o.gain, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  const api = {
    unlock,
    setVolume,
    setMuted,
    isMuted: () => muted,
    getVolume: () => volume,

    click() {
      tone(620, 0.045, { type: 'triangle', gain: 0.07 });
    },

    tick(pitch) {
      tone(760 + Math.min(12, pitch || 0) * 26, 0.035, { type: 'square', gain: 0.028 });
    },

    reelStop(index) {
      const i = index || 0;
      noise(0.06, { freq: 1100 + i * 120, gain: 0.05 });
      tone(150 + i * 26, 0.11, { type: 'triangle', gain: 0.09, slide: -40 });
    },

    win(total) {
      const big = (total || 0) > 0;
      const notes = big ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25];
      notes.forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.1, delay: i * 0.07 }));
    },

    bonus() {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => {
        tone(f, 0.3, { type: 'triangle', gain: 0.11, delay: i * 0.09 });
        tone(f * 2, 0.18, { type: 'sine', gain: 0.03, delay: i * 0.09 + 0.02 });
      });
    },

    fanfare(tier) {
      const epic = tier === 'epic';
      const notes = epic
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
        : [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => {
        tone(f, 0.42, { type: 'triangle', gain: 0.12, delay: i * 0.1 });
        tone(f / 2, 0.3, { type: 'sine', gain: 0.05, delay: i * 0.1 });
      });
      noise(0.5, { freq: 5200, gain: 0.03, q: 0.7, delay: 0.35 });
    },

    gambleWin() {
      [440, 660, 880].forEach((f, i) => tone(f, 0.14, { type: 'triangle', gain: 0.1, delay: i * 0.06 }));
    },

    gambleLose() {
      tone(240, 0.28, { type: 'sawtooth', gain: 0.06, slide: -90 });
      tone(170, 0.34, { type: 'triangle', gain: 0.06, delay: 0.08, slide: -50 });
    },

    daily() {
      [880, 1174.66, 1567.98].forEach((f, i) => tone(f, 0.18, { type: 'sine', gain: 0.09, delay: i * 0.07 }));
    },

    setHum,
  };

  Slots.audio = api;
})();
