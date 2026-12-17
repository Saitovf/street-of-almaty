'use strict';
// ===== базовые константы и утилиты =====
// W — логическая ширина, подстраивается под пропорции окна (экран без чёрных полос)
let W = 640; const H = 360, GT = 262, DEPTH = 86, W_MIN = 600, W_MAX = 900; // GT — верх игровой плоскости, DEPTH — глубина
const D2R = Math.PI / 180;
let RS = 1, LS = 2; // RS — масштаб рендера экрана, LS — масштаб заранее нарисованных фонов
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sgn = v => v < 0 ? -1 : 1;
const easeOut = t => 1 - (1 - t) * (1 - t);

function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hex2rgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(h, f) {
  const [r, g, b] = hex2rgb(h);
  const m = v => clamp(Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), 0, 255);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

// ===== сохранение =====
const Save = {
  d: { unlocked: 1, best: [0, 0, 0, 0, 0], char: 0, sound: true, seenHelp: false },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem('soa_save') || '{}')); } catch (e) { } },
  save() { try { localStorage.setItem('soa_save', JSON.stringify(this.d)); } catch (e) { } }
};

// ===== ввод =====
const Input = {
  down: {}, pressed: {},
  map: {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyJ: 'atk', KeyK: 'heavy', KeyL: 'special', Space: 'jump',
    ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'pick',
    Escape: 'pause', KeyP: 'pause', Enter: 'start', NumpadEnter: 'start', KeyF: 'full'
  },
  press(a) { if (!this.down[a]) this.pressed[a] = true; this.down[a] = true; },
  release(a) { this.down[a] = false; },
  hit(a) { return !!this.pressed[a]; },
  clear() { this.pressed = {}; }
};
addEventListener('keydown', e => {
  const a = Input.map[e.code];
  if (a) { e.preventDefault(); if (!e.repeat) Input.press(a); }
  SFX.resume();
});
addEventListener('keyup', e => { const a = Input.map[e.code]; if (a) Input.release(a); });
addEventListener('blur', () => { Input.down = {}; });
