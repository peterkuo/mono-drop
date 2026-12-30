'use strict';

(function (root) {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) { try { ctx = new AudioCtx(); } catch { return null; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, duration, type = 'triangle', gainPeak = 0.045, slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  const audio = {
    isMuted: () => muted,
    setMuted(val) {
      muted = Boolean(val);
      if (muted && ctx && ctx.state === 'running') { try { ctx.suspend().catch(() => {}); } catch {} }
    },
    release() {
      if (!ctx) return;
      const target = ctx;
      ctx = null;
      try {
        if (typeof target.close === 'function') target.close().catch(() => {});
        else if (typeof target.suspend === 'function') target.suspend().catch(() => {});
      } catch {}
    },
    move() { tone(240, 0.03, 'triangle', 0.03); },
    rotate() { tone(360, 0.04, 'triangle', 0.038, 430); },
    drop() { tone(165, 0.06, 'sine', 0.05, 110); },
    clear(lines) {
      const base = 440 + Math.min(4, lines) * 60;
      tone(base, 0.08, 'square', 0.045);
      setTimeout(() => tone(base * 1.25, 0.1, 'square', 0.045), 65);
    },
    gameOver() {
      tone(280, 0.14, 'sawtooth', 0.055, 160);
      setTimeout(() => tone(150, 0.2, 'sawtooth', 0.055, 80), 120);
    }
  };

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('pagehide', () => audio.release());
  }

  root.MonoDropAudio = audio;
})(typeof globalThis !== 'undefined' ? globalThis : window);
