'use strict';
// ===== Синтезированный звук: эффекты, голоса, музыка, эмбиент =====
const SFX = (() => {
  let ctx = null, master, sfxG, musG, ambG, nb, muted = false;
  let song = null, nextT = 0, step = 0, ambOn = false, hornT = 0, ambSrc = null;
  const S = {};

  S.init = function () {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    sfxG = ctx.createGain(); sfxG.gain.value = 0.85; sfxG.connect(comp);
    musG = ctx.createGain(); musG.gain.value = 0.3; musG.connect(comp);
    ambG = ctx.createGain(); ambG.gain.value = 0; ambG.connect(comp);
    nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // фоновый гул улицы
    ambSrc = ctx.createBufferSource(); ambSrc.buffer = nb; ambSrc.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    const ag = ctx.createGain(); ag.gain.value = 0.5;
    ambSrc.connect(lp); lp.connect(ag); ag.connect(ambG); ambSrc.start();
    setInterval(sched, 25);
    if (pending) { const p = pending; pending = null; S.music(p); }
  };
  S.resume = function () { S.init(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
  S.setMuted = function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; };

  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function noise(t, dur, type, freq, q, vol, dest, f2) {
    const s = ctx.createBufferSource(); s.buffer = nb;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    f.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.003, vol, dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(t, dur, type, f0, f1, vol, dest, a) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, a || 0.004, vol, dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.05);
  }
  const VOW = {
    a: [[780, 1], [1150, 0.6], [2500, 0.2]], o: [[480, 1], [850, 0.55], [2400, 0.15]],
    u: [[330, 1], [700, 0.4], [2300, 0.1]], e: [[450, 1], [1900, 0.55], [2600, 0.2]]
  };
  function voice(t, dur, f0, f1, v, vol) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 7; const lg = ctx.createGain(); lg.gain.value = f0 * 0.03;
    lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    const g = ctx.createGain(); env(g, t, 0.015, vol, dur); g.connect(sfxG);
    for (const [fr, amp] of VOW[v]) {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = 7;
      const fg = ctx.createGain(); fg.gain.value = amp * 2.2;
      o.connect(f); f.connect(fg); fg.connect(g);
    }
    o.start(t); o.stop(t + dur + 0.05);
    noise(t, dur * 0.6, 'bandpass', 1500, 1, vol * 0.15);
  }

  S.play = function (name, p) {
    if (!ctx || muted) return;
    const t = ctx.currentTime; p = p || 1;
    switch (name) {
      case 'whoosh': noise(t, 0.11, 'bandpass', 700 * p, 1.4, 0.22, null, 2400 * p); break;
      case 'hit': tone(t, 0.09, 'sine', 190, 55, 0.75); noise(t, 0.07, 'bandpass', 1500, 0.8, 0.55); noise(t, 0.035, 'highpass', 3500, 0.5, 0.3); break;
      case 'hit2': tone(t, 0.18, 'sine', 150, 38, 0.95); tone(t, 0.08, 'square', 95, 40, 0.22); noise(t, 0.14, 'lowpass', 2400, 0.7, 0.85); noise(t, 0.05, 'bandpass', 3200, 1, 0.45); break;
      case 'hit3': tone(t, 0.3, 'sine', 120, 30, 1); noise(t, 0.25, 'lowpass', 1800, 0.7, 0.9); tone(t, 0.12, 'square', 70, 35, 0.3); noise(t, 0.08, 'bandpass', 4000, 1, 0.4); break;
      case 'armor': tone(t, 0.12, 'square', 220, 180, 0.12); noise(t, 0.06, 'bandpass', 900, 2, 0.4); break;
      case 'fall': tone(t, 0.25, 'sine', 95, 32, 0.9); noise(t, 0.22, 'lowpass', 480, 0.6, 0.75); break;
      case 'land': noise(t, 0.08, 'lowpass', 700, 0.6, 0.35); break;
      case 'jump': noise(t, 0.08, 'bandpass', 1200, 1, 0.12, null, 2200); break;
      case 'dodge': noise(t, 0.16, 'bandpass', 2000, 0.8, 0.2, null, 500); break;
      case 'glass': for (let i = 0; i < 6; i++) tone(t + i * 0.018, 0.16, 'triangle', 2200 + Math.random() * 3000, 1600, 0.12); noise(t, 0.25, 'highpass', 4500, 0.5, 0.4); break;
      case 'wood': noise(t, 0.22, 'bandpass', 520, 1.4, 0.8); tone(t, 0.1, 'square', 140, 70, 0.2); break;
      case 'metal': tone(t, 0.45, 'square', 410, 395, 0.09); tone(t, 0.5, 'triangle', 633, 620, 0.14); noise(t, 0.12, 'bandpass', 2600, 2, 0.45); break;
      case 'pickup': tone(t, 0.07, 'square', 660, 0, 0.12); tone(t + 0.06, 0.12, 'square', 990, 0, 0.12); break;
      case 'eat': [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.06, 0.12, 'square', f, 0, 0.1)); break;
      case 'coin': tone(t, 0.07, 'square', 988, 0, 0.13); tone(t + 0.07, 0.25, 'square', 1319, 0, 0.13); break;
      case 'steal': [880, 740, 587, 440].forEach((f, i) => tone(t + i * 0.07, 0.1, 'square', f, 0, 0.12)); break;
      case 'select': tone(t, 0.06, 'square', 784, 0, 0.12); tone(t + 0.05, 0.15, 'square', 1175, 0, 0.12); break;
      case 'move': tone(t, 0.04, 'square', 520, 0, 0.08); break;
      case 'grab': noise(t, 0.08, 'bandpass', 800, 1, 0.4); tone(t, 0.06, 'sine', 160, 90, 0.4); break;
      case 'special': noise(t, 0.4, 'bandpass', 400, 1, 0.5, null, 3000); tone(t, 0.35, 'sawtooth', 110, 440, 0.12); break;
      case 'shock': tone(t, 0.6, 'sine', 70, 25, 1); noise(t, 0.5, 'lowpass', 900, 0.7, 0.9, null, 120); break;
      case 'go': [0, 0.14].forEach(d => { tone(t + d, 0.1, 'square', 880, 0, 0.12); tone(t + d, 0.1, 'square', 1320, 0, 0.06); }); break;
      case 'horn': tone(t, 0.35, 'square', 392, 0, 0.05, ambG); tone(t, 0.35, 'square', 466, 0, 0.05, ambG); break;
      case 'bark': noise(t, 0.12, 'bandpass', 700, 3, 0.2, ambG); tone(t, 0.1, 'sawtooth', 420, 260, 0.05, ambG); break;
      case 'ko': tone(t, 0.8, 'sawtooth', 300, 60, 0.15); noise(t, 0.6, 'lowpass', 1200, 1, 0.5, null, 100); break;
    }
  };
  S.voice = function (kind, pitch) {
    if (!ctx || muted) return;
    const t = ctx.currentTime, p = pitch || 1;
    switch (kind) {
      case 'hurt': voice(t, 0.16, 230 * p, 150 * p, pick(['a', 'u', 'e']), 0.35); break;
      case 'grunt': voice(t, 0.1, 170 * p, 130 * p, 'u', 0.22); break;
      case 'yell': voice(t, 0.38, 190 * p, 280 * p, 'a', 0.4); break;
      case 'die': voice(t, 0.65, 260 * p, 80 * p, 'a', 0.42); break;
      case 'laugh': for (let i = 0; i < 4; i++) voice(t + i * 0.11, 0.08, 330 * p, 290 * p, 'e', 0.25); break;
      case 'roar': voice(t, 1.0, 95, 70, 'o', 0.6); noise(t, 0.9, 'bandpass', 500, 0.8, 0.4); break;
      case 'hey': voice(t, 0.2, 200 * p, 240 * p, 'e', 0.3); break;
    }
  };

  // ===== музыка =====
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function bassPat(r) { return [r, 0, r + 12, 0, r, 0, r + 12, r, 0, r, r + 12, 0, r, 0, r + 10, r + 12]; }
  function mkSong(bpm, roots, lead, drums, wave, arpOn) {
    const bass = []; roots.forEach(r => bass.push(...bassPat(r)));
    return { bpm, bass, lead, drums, roots, wave, arpOn };
  }
  const L1 = [
    69, 0, 72, 0, 76, 0, 74, 72, 0, 69, 0, 67, 69, 0, 0, 0,
    65, 0, 69, 0, 72, 0, 74, 72, 69, 0, 67, 0, 65, 0, 0, 0,
    67, 0, 71, 0, 74, 0, 76, 74, 72, 0, 71, 0, 67, 0, 74, 0,
    76, 0, 0, 74, 72, 0, 71, 0, 69, 0, 71, 0, 72, 0, 71, 0];
  const LB = [
    81, 0, 81, 80, 81, 0, 76, 0, 77, 0, 76, 0, 74, 0, 72, 0,
    82, 0, 82, 81, 82, 0, 77, 0, 79, 0, 77, 0, 76, 0, 74, 0,
    81, 0, 81, 80, 81, 0, 84, 0, 83, 0, 81, 0, 80, 0, 81, 0,
    76, 0, 80, 0, 83, 0, 88, 0, 86, 0, 83, 0, 80, 0, 76, 0];
  const LT = [
    62, 0, 0, 65, 0, 0, 69, 0, 67, 0, 65, 0, 64, 0, 62, 0,
    58, 0, 0, 62, 0, 0, 65, 0, 64, 0, 62, 0, 60, 0, 58, 0,
    60, 0, 0, 64, 0, 0, 67, 0, 69, 0, 67, 0, 64, 0, 60, 0,
    61, 0, 0, 64, 0, 0, 69, 0, 67, 0, 64, 0, 61, 0, 57, 0];
  const SONGS = {
    title: mkSong(96, [38, 34, 36, 33], LT, ['k...s..kk.k.s...', 'k...s..k..k.s.h.'], 'triangle', true),
    level1: mkSong(132, [45, 41, 43, 40], L1, ['k.h.s.hkk.h.s.hh', 'k.h.s.hk.kh.s.hs'], 'square', true),
    boss: mkSong(148, [45, 46, 45, 40], LB, ['k.kks.kkk.kks.ks', 'kkk.s.kkk.k.sss.'], 'sawtooth', true),
    win: mkSong(120, [48, 53, 55, 48], [72, 0, 76, 0, 79, 0, 84, 0, 0, 0, 83, 0, 84, 0, 0, 0, 77, 0, 81, 0, 84, 0, 89, 0, 0, 0, 88, 0, 86, 0, 0, 0, 79, 0, 83, 0, 86, 0, 91, 0, 0, 0, 89, 0, 88, 0, 86, 0, 84, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ['k...s...k...s...', 'k...s...k.k.s.ss'], 'square', false)
  };
  let pending = null;
  // генератор мелодии по аккордам: свои ритм и лад у каждого уровня
  function genLead(roots, scale, rhythm, seed) {
    const R = mulberry(seed), out = [];
    roots.forEach((r, bi) => {
      let deg = 0;
      for (let s = 0; s < 16; s++) {
        if (rhythm[s] === 'x') {
          deg = clamp(deg + Math.round((R() - 0.45) * 4), -2, 7);
          if (s === 0 || (bi === roots.length - 1 && s >= 12)) deg = 0;
          const oct = Math.floor(deg / scale.length), st = scale[((deg % scale.length) + scale.length) % scale.length];
          out.push(r + 24 + oct * 12 + st);
        } else out.push(0);
      }
    });
    return out;
  }
  SONGS.underpass = mkSong(118, [40, 40, 36, 38], genLead([40, 40, 36, 38], [0, 3, 5, 7, 10], 'x..x..x.x..x.x..', 202), ['k..hs..hk.k.s..h', 'k..hs..hkk..s.hs'], 'triangle', true);
  SONGS.market = mkSong(128, [43, 41, 38, 41], genLead([43, 41, 38, 41], [0, 2, 4, 7, 9], 'x.xx.x.xx.x.xx..', 303), ['k.hks.hkk.hks.hk', 'k.hks.h.k.hks.ss'], 'square', true);
  SONGS.parking = mkSong(140, [38, 38, 41, 36], genLead([38, 38, 41, 36], [0, 3, 5, 6, 7, 10], 'x.x.x..xx.x.x...', 404), ['k.kks.hkk.kks.hk', 'kkk.s.hkk.k.s.ss'], 'sawtooth', true);
  SONGS.final = mkSong(150, [45, 41, 43, 44], genLead([45, 41, 43, 44], [0, 2, 3, 5, 7, 8, 11], 'x.xxx.x.x.xxx.x.', 505), ['k.kks.kkk.kks.ks', 'kkkks.kkk.kkssss'], 'sawtooth', true);
  S.music = function (name) {
    if (!ctx) { pending = name; return; }
    const s = name ? SONGS[name] : null;
    if (s === song) return;
    song = s; step = 0; nextT = ctx.currentTime + 0.05;
  };
  S.ambient = function (on) { ambOn = on; if (ambG) ambG.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.5); };

  function playStep(i, t, spb) {
    const n = song.bass.length, k = i % n, bar = Math.floor(k / 16), sb = k % 16;
    const loop = Math.floor(i / n);
    const b = song.bass[k];
    if (b) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(b);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(220, t + spb * 1.4);
      const g = ctx.createGain(); env(g, t, 0.004, 0.32, spb * 1.6);
      o.connect(f); f.connect(g); g.connect(musG); o.start(t); o.stop(t + spb * 1.7);
    }
    const dp = song.drums[loop % 2][sb];
    if (dp === 'k') { tone(t, 0.16, 'sine', 160, 42, 0.9, musG); }
    if (dp === 's') { noise(t, 0.13, 'bandpass', 1900, 0.7, 0.55, musG); tone(t, 0.08, 'triangle', 220, 140, 0.25, musG); }
    if (dp === 'h' || sb % 2 === 1) noise(t, 0.03, 'highpass', 7500, 0.5, 0.12, musG);
    if (song.arpOn) {
      const r = song.roots[bar] + 24, minor = [0, 3, 7, 12];
      const nn = r + minor[sb % 4];
      tone(t, spb * 0.8, 'triangle', midi(nn), 0, 0.05, musG);
    }
    const lead = song.lead[k];
    if (lead && (loop % 2 === 1 || song === SONGS.win || song === SONGS.title)) {
      const o = ctx.createOscillator(); o.type = song.wave; o.frequency.value = midi(lead);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = 4;
      lfo.connect(lg); lg.connect(o.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
      const g = ctx.createGain(); env(g, t, 0.01, song.wave === 'sawtooth' ? 0.07 : 0.1, spb * 2.6);
      o.connect(f); f.connect(g); g.connect(musG);
      o.start(t); lfo.start(t); o.stop(t + spb * 2.8); lfo.stop(t + spb * 2.8);
    }
  }
  function sched() {
    if (!ctx) return;
    if (song) {
      const spb = 60 / song.bpm / 4;
      if (nextT < ctx.currentTime - 0.3) nextT = ctx.currentTime + 0.02;
      while (nextT < ctx.currentTime + 0.12) { playStep(step, nextT, spb); nextT += spb; step++; }
    }
    if (ambOn && !muted) {
      hornT -= 0.025;
      if (hornT <= 0) { hornT = rnd(6, 16); S.play(Math.random() < 0.7 ? 'horn' : 'bark'); }
    }
  }
  return S;
})();
