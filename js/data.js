'use strict';
// ===== Данные: атаки, бойцы, враги, предметы =====
// def: keys[[частичная поза, кадры]], hits[{f:[от,до], rx:[мин,макс] вперёд, dmg, kb, stun, kd, launch, refresh}],
// move[[от,до,скорость]], whoosh, cancel (окно комбо), inv, armor, voice, onFrame(f, кадр)
function mkAtk(base, def) {
  const a = Object.assign({}, def);
  a.keys = def.keys.map(([p, d]) => [mergePose(base, p), d]);
  a.total = a.keys.reduce((s, k) => s + k[1], 0);
  a.hits = def.hits || [];
  return a;
}

const A = {};
// --- Амир ---
A.jab = { keys: [[{ hf: [17, 5], lean: 9 }, 3], [{ hf: [22, 5], lean: 11, hx: 1 }, 2], [{ hf: [11, 4], lean: 7 }, 7]], hits: [{ f: [3, 5], rx: [2, 30], dmg: 5, kb: 1.4, stun: 17 }], cancel: 5, whoosh: 1 };
A.jab2 = { keys: [[{ hb: [18, 6], hf: [7, 2], lean: 12, hx: 2 }, 3], [{ hb: [23, 6], hf: [6, 2], lean: 14, hx: 3 }, 2], [{ hb: [9, 2] }, 7]], hits: [{ f: [3, 5], rx: [2, 31], dmg: 5, kb: 1.4, stun: 17 }], cancel: 5, whoosh: 1 };
A.hook = { keys: [[{ hf: [0, 6], lean: -3, ff: [8, 0] }, 4], [{ hf: [21, 9], lean: 15, hx: 3, ff: [10, 0] }, 3], [{ hf: [14, 6], lean: 10 }, 8]], hits: [{ f: [4, 7], rx: [2, 31], dmg: 7, kb: 1.6, stun: 20 }], cancel: 7, whoosh: 3, move: [[0, 5, 1.2]] };
A.kickF = { keys: [[{ ff: [4, 10], lean: -6, hf: [4, 6], hb: [-4, 4] }, 5], [{ ff: [31, 25], lean: -22, hy: 28, fb: [-4, 0], hf: [-2, 8], hb: [-10, 2] }, 4], [{ ff: [24, 18], lean: -16, fb: [-4, 0], hf: [-2, 8], hb: [-10, 2] }, 6], [{}, 9]], hits: [{ f: [5, 9], rx: [4, 38], dmg: 10, kb: 4.5, kd: 1, launch: 4.2 }], whoosh: 4, voice: 'grunt' };
A.heavyA = { keys: [[{ hf: [-6, 2], hb: [2, 0], lean: -8, hx: -2 }, 9], [{ hf: [25, 5], lean: 22, hx: 6, ff: [13, 0], fb: [-10, 0] }, 4], [{ hf: [21, 4], lean: 18, hx: 5, ff: [13, 0], fb: [-10, 0] }, 10], [{}, 7]], hits: [{ f: [9, 13], rx: [4, 36], dmg: 13, kb: 5, kd: 1, launch: 3.6 }], move: [[8, 13, 3]], whoosh: 8, voice: 'grunt' };
A.specA = { keys: [[{ hy: 29, ff: [18, 20], fb: [-4, 0], lean: -12, hf: [-2, 8], hb: [-8, 6], sx: 1 }, 4], [{ hy: 29, ff: [25, 22], fb: [-4, 0], lean: -12, hf: [-2, 8], hb: [-8, 6], sx: -1 }, 5], [{ hy: 29, ff: [25, 22], fb: [-4, 0], lean: -12, hf: [-2, 8], hb: [-8, 6], sx: 1 }, 5], [{ hy: 29, ff: [25, 22], fb: [-4, 0], lean: -12, hf: [-2, 8], hb: [-8, 6], sx: -1 }, 5], [{ hy: 29, ff: [25, 22], fb: [-4, 0], lean: -12, hf: [-2, 8], hb: [-8, 6], sx: 1 }, 5], [{}, 8]], hits: [{ f: [4, 24], rx: [-40, 40], dmg: 7, kb: 4, kd: 1, launch: 4.4, refresh: 10 }], inv: true, whoosh: 4, voice: 'yell' };
A.jumpKick = { keys: [[{ ff: [25, 10], fb: [-8, 14], lean: -14, hf: [-4, 8], hb: [-8, 4] }, 4], [{ ff: [25, 10], fb: [-8, 14], lean: -14, hf: [-4, 8], hb: [-8, 4] }, 80]], hits: [{ f: [3, 80], rx: [2, 34], dmg: 10, kb: 4, kd: 1, launch: 3.5 }], air: true, whoosh: 1 };
A.diveKick = { keys: [[{ ff: [20, -4], fb: [-6, 12], lean: -25, hf: [-6, 10], hb: [-10, 6] }, 3], [{ ff: [20, -4], fb: [-6, 12], lean: -25, hf: [-6, 10], hb: [-10, 6] }, 80]], hits: [{ f: [2, 80], rx: [0, 30], dmg: 9, kb: 3, kd: 1, launch: 3 }], air: true, dive: true, whoosh: 1 };
A.runAtk = { keys: [[{ lean: 26, ff: [15, 15], fb: [-8, 0], hf: [10, -2], hb: [4, -4], hx: 2 }, 14], [{}, 8]], hits: [{ f: [1, 14], rx: [2, 30], dmg: 11, kb: 5, kd: 1, launch: 3.5 }], move: [[0, 14, 4.2]], voice: 'grunt' };
A.swing = { keys: [[{ hf: [-6, 22], hb: [-2, 16], lean: -6 }, 7], [{ hf: [24, 2], hb: [16, 0], lean: 16, hx: 3 }, 4], [{ hf: [20, -4], lean: 14 }, 10]], hits: [{ f: [7, 11], rx: [4, 46], dmg: 0, kb: 3, stun: 24, weapon: true }], whoosh: 7 };
A.throwItem = { keys: [[{ hf: [-10, 14], lean: -8 }, 8], [{ hf: [22, 8], lean: 14 }, 4], [{}, 8]], whoosh: 8 };
A.knee = { keys: [[{ ff: [8, 6], lean: 4, hf: [16, 4], hb: [14, 2] }, 3], [{ ff: [14, 20], lean: 10, hf: [16, 2], hb: [14, 0] }, 4], [{ ff: [8, 4], hf: [16, 4], hb: [14, 2] }, 6]] };
A.pickup = { keys: [[{ hy: 19, lean: 38, hf: [10, -18], hb: [6, -16], ff: [8, 0], fb: [-8, 0] }, 6], [{}, 6]] };
// --- Ербол ---
A.e1 = { keys: [[{ hf: [10, 7], lean: -2 }, 5], [{ hf: [24, 5], lean: 15, hx: 3 }, 4], [{ hf: [15, 5], lean: 10 }, 9]], hits: [{ f: [5, 8], rx: [2, 33], dmg: 8, kb: 1.8, stun: 22 }], cancel: 8, whoosh: 4 };
A.e2 = { keys: [[{ hb: [8, 6], lean: 0 }, 5], [{ hb: [25, 6], hf: [6, 2], lean: 16, hx: 3 }, 4], [{ hb: [12, 3] }, 9]], hits: [{ f: [5, 8], rx: [2, 34], dmg: 9, kb: 1.8, stun: 22 }], cancel: 8, whoosh: 4 };
A.eUpper = { keys: [[{ hb: [4, -6], hy: 22, lean: 22 }, 7], [{ hb: [14, 25], hy: 30, lean: -10, hx: 4 }, 4], [{ hb: [10, 21], lean: -6 }, 10], [{}, 6]], hits: [{ f: [7, 11], rx: [2, 34], dmg: 15, kb: 2.5, kd: 1, launch: 7 }], whoosh: 6, voice: 'grunt' };
A.eHeavy = { keys: [[{ lean: -6, hy: 24 }, 10], [{ lean: 30, hy: 24, hf: [9, -4], hb: [3, -6], hx: 4, ff: [12, 0], fb: [-12, 0] }, 14], [{}, 9]], hits: [{ f: [10, 24], rx: [0, 30], dmg: 16, kb: 6, kd: 1, launch: 3.5 }], move: [[10, 24, 4.8]], armor: true, voice: 'yell', runLegs: [10, 24] };
A.eSpec = { keys: [[{ hy: 20, lean: 20, hf: [4, -10], hb: [2, -10] }, 6], [{ hy: 30, lz: 34, hf: [6, 28], hb: [2, 28], lean: -6, ff: [6, 8], fb: [-6, 8] }, 10], [{ hy: 17, lz: 0, lean: 36, hf: [18, -24], hb: [14, -24] }, 4], [{ hy: 17, lean: 36, hf: [18, -24], hb: [14, -24] }, 8], [{}, 10]], inv: true, voice: 'yell', shock: { f: 20, r: 88, dmg: 17, launch: 5.5 } };
// --- Дана ---
A.d1 = { keys: [[{ hf: [20, 7], lean: 8 }, 2], [{ hf: [22, 7], lean: 10 }, 2], [{ hf: [10, 6] }, 5]], hits: [{ f: [2, 4], rx: [2, 29], dmg: 3.5, kb: 1, stun: 15 }], cancel: 4, whoosh: 1 };
A.d2 = { keys: [[{ hb: [20, 7], hf: [6, 4], lean: 10 }, 2], [{ hb: [22, 7], hf: [6, 4], lean: 12 }, 2], [{ hb: [9, 4] }, 5]], hits: [{ f: [2, 4], rx: [2, 29], dmg: 3.5, kb: 1, stun: 15 }], cancel: 4, whoosh: 1 };
A.d3 = { keys: [[{ hf: [6, 10], lean: 0 }, 3], [{ hf: [12, 8], lean: 16, hx: 4 }, 3], [{}, 6]], hits: [{ f: [3, 6], rx: [0, 26], dmg: 4, kb: 1.1, stun: 16 }], cancel: 6, move: [[0, 5, 1.5]], whoosh: 2 };
A.d4 = { keys: [[{ ff: [6, 6] }, 3], [{ ff: [14, 22], lean: 8, hf: [12, 10], hb: [10, 8] }, 3], [{}, 6]], hits: [{ f: [3, 6], rx: [0, 27], dmg: 4, kb: 1.1, stun: 16 }], cancel: 6, whoosh: 2 };
A.d5 = { keys: [[{ ff: [2, 4], lean: -4 }, 3], [{ ff: [28, 8], lean: -14, hy: 26 }, 3], [{}, 6]], hits: [{ f: [3, 6], rx: [2, 36], dmg: 4.5, kb: 1.4, stun: 18 }], cancel: 6, whoosh: 2 };
A.d6 = { keys: [[{ sx: -1, ff: [6, 8], lean: -4 }, 5], [{ sx: 1, ff: [32, 30], lean: -24, fb: [-4, 0] }, 4], [{ ff: [26, 24], lean: -18, fb: [-4, 0] }, 6], [{}, 8]], hits: [{ f: [5, 10], rx: [2, 40], dmg: 8, kb: 4.5, kd: 1, launch: 4.5 }], whoosh: 4, voice: 'grunt' };
A.dHeavy = { keys: [[{ hy: 24, lean: 10 }, 6], [{ lz: 16, ff: [16, 24], fb: [-6, 6], lean: 12, hf: [14, 14], hb: [10, 12] }, 10], [{ lz: 0 }, 6], [{}, 4]], hits: [{ f: [6, 16], rx: [0, 30], dmg: 11, kb: 4.5, kd: 1, launch: 4 }], move: [[6, 16, 4]], voice: 'grunt', whoosh: 6 };
A.dSpec = { keys: [[{ hf: [22, 7], hb: [4, 4], lean: 14 }, 4], [{ hb: [22, 6], hf: [4, 4], lean: 14 }, 4], [{ hf: [22, 8], hb: [4, 4], lean: 14 }, 4], [{ hb: [22, 5], hf: [4, 4], lean: 14 }, 4], [{ hf: [22, 7], hb: [4, 4], lean: 14 }, 4], [{ ff: [30, 26], lean: -22, hf: [-2, 8], hb: [-8, 4], fb: [-4, 0] }, 5], [{}, 8]], hits: [{ f: [1, 20], rx: [0, 30], dmg: 3.2, kb: 1.6, stun: 22, refresh: 4 }, { f: [22, 25], rx: [0, 40], dmg: 7, kb: 4.5, kd: 1, launch: 4.5 }], move: [[0, 20, 3.4]], inv: true, voice: 'yell', whoosh: 1 };

// --- враги ---
A.g_punch = { keys: [[{ hf: [-5, 6], lean: -8, hb: [2, 0] }, 16], [{ hf: [22, 5], lean: 14, hx: 2 }, 3], [{ hf: [15, 4], lean: 10 }, 14]], hits: [{ f: [16, 19], rx: [2, 30], dmg: 6, kb: 2, stun: 18 }], whoosh: 16 };
A.g_kick = { keys: [[{ ff: [2, 9], lean: -4, hf: [6, 6] }, 16], [{ ff: [26, 16], lean: -14 }, 4], [{}, 12]], hits: [{ f: [16, 20], rx: [2, 34], dmg: 7, kb: 2.5, stun: 20 }], whoosh: 16 };
function flail(W) { return { keys: [[{ hf: [2, 18], hb: [-2, 16], lean: -10 }, W], [{ hf: [21, 0], hb: [0, 14], lean: 16 }, 4], [{ hb: [21, 6], hf: [0, 16], lean: 14 }, 4], [{ hf: [21, 2], hb: [0, 14], lean: 16 }, 4], [{}, 10]], hits: [{ f: [W, W + 12], rx: [0, 30], dmg: 3, kb: 0.8, stun: 12, refresh: 4 }], whoosh: W }; }
function lunge(W) { return { keys: [[{ hy: 20, lean: 30, hf: [6, -6], hb: [2, -8] }, W], [{ hy: 28, lean: 40, hf: [22, 4], hb: [18, 6] }, 14], [{}, 14]], hits: [{ f: [W, W + 14], rx: [0, 28], dmg: 8, kb: 4, kd: 1, launch: 3 }], move: [[W, W + 14, 4.5]], voice: 'laugh', runLegs: [W, W + 14] }; }
A.b_swing = { keys: [[{ hf: [-6, 22], hb: [-4, 18], lean: -10 }, 24], [{ hf: [24, 0], hb: [20, 0], lean: 18, hx: 3 }, 4], [{ hf: [18, -6], lean: 14 }, 16]], hits: [{ f: [24, 28], rx: [4, 48], dmg: 12, kb: 3.5, kd: 1, launch: 3 }], whoosh: 24 };
A.b_jab = { keys: [[{ hf: [0, 8], lean: -4 }, 12], [{ hf: [24, 6], lean: 12 }, 3], [{}, 12]], hits: [{ f: [12, 15], rx: [2, 46], dmg: 7, kb: 2, stun: 18 }], whoosh: 12 };
A.big_smash = { keys: [[{ hf: [2, 28], hb: [0, 28], lean: -12 }, 28], [{ hf: [22, -6], hb: [18, -6], lean: 30, hy: 22 }, 4], [{ hf: [22, -6], hb: [18, -6], lean: 30, hy: 22 }, 8], [{}, 14]], hits: [{ f: [28, 32], rx: [2, 40], dmg: 14, kb: 4, kd: 1, launch: 3.5 }], whoosh: 28, voice: 'grunt' };
A.big_charge = { keys: [[{ lean: -8, hy: 24, hf: [4, 0], hb: [2, -2] }, 30], [{ lean: 30, hy: 26, hf: [18, -4], hb: [12, -2] }, 60], [{}, 14]], hits: [{ f: [30, 90], rx: [0, 30], dmg: 14, kb: 5, kd: 1, launch: 4 }], move: [[30, 90, 4.6]], runLegs: [30, 90], charge: true, voice: 'yell' };
A.boss_jab2 = { keys: [[{ hf: [-2, 6], lean: -4 }, 12], [{ hf: [24, 6], lean: 16, hx: 3 }, 3], [{ hf: [10, 4] }, 4], [{ hb: [24, 6], hf: [6, 2], lean: 18, hx: 4 }, 3], [{}, 12]], hits: [{ f: [12, 15], rx: [2, 36], dmg: 8, kb: 1.5, stun: 22 }, { f: [19, 22], rx: [2, 38], dmg: 10, kb: 4, kd: 1, launch: 3.5 }], whoosh: 12 };
A.boss_lariat = { keys: [[{ lean: -10, hy: 24, hf: [-8, 12], hb: [-10, 10] }, 26], [{ lean: 22, hy: 26, hf: [24, 8], hb: [-14, 8] }, 70], [{}, 16]], hits: [{ f: [26, 96], rx: [-4, 36], dmg: 15, kb: 5.5, kd: 1, launch: 4.5 }], move: [[26, 96, 5]], runLegs: [26, 96], charge: true, voice: 'yell' };
A.boss_stomp = { keys: [[{ hy: 20, lean: 16, hf: [6, -8], hb: [2, -8] }, 16], [{ lz: 44, hy: 30, lean: -6, hf: [8, 26], hb: [4, 26], ff: [6, 8], fb: [-6, 8] }, 14], [{ lz: 0, hy: 17, lean: 30, hf: [16, -20], hb: [12, -20] }, 5], [{ hy: 17, lean: 30, hf: [16, -20], hb: [12, -20] }, 12], [{}, 12]], move: [[16, 30, 2.6]], shock: { f: 35, r: 115, dmg: 14, launch: 5 }, voice: 'grunt' };
A.boss_throw = { keys: [[{ hf: [-12, 18], lean: -10 }, 14], [{ hf: [22, 10], lean: 14 }, 4], [{}, 10]], throwAt: 15, whoosh: 14 };

const ITEMS = {
  baursak: { name: 'БАУРСАКИ', heal: 25 }, samsa: { name: 'САМСА', heal: 35 }, kazy: { name: 'КАЗЫ', heal: 70 },
  apple: { name: 'АПОРТ', heal: 15 }, money: { name: '₸', score: 500 }, wallet: { name: 'КОШЕЛЁК', score: 0 },
  pipe: { weapon: 1, dmg: 12, uses: 9 }, bat: { weapon: 1, dmg: 15, uses: 9 }, bottle: { weapon: 1, dmg: 11, uses: 1 }, brick: { weapon: 1, dmg: 13, uses: 1, throwOnly: 1 }
};

const CHARS = [
  {
    id: 'amir', name: 'АМИР', role: 'УНИВЕРСАЛ', hp: 100, speed: 2.0, power: 1, jump: 6.6, pitch: 1,
    stats: [3, 4, 3], desc: 'Местный парень из 12-го дома. Быстрый, точный, в бомбере.',
    specName: 'ВИХРЬ — круговой удар ногой', quote: 'Пора навести порядок.',
    look: { skin: '#c98d62', hair: '#141014', hairStyle: 'short', beard: 'stubble', top: '#b8222a', topStyle: 'jacket', under: '#e9e4da', accent: '#e8b23a', pants: '#2a3550', shoes: '#f2f2f2' },
    stance: {}, combo: ['jab', 'jab2', 'hook', 'kickF'], heavy: 'heavyA', special: 'specA'
  },
  {
    id: 'erbol', name: 'ЕРБОЛ', role: 'ТЯЖЕЛОВЕС', hp: 125, speed: 1.55, power: 1.5, jump: 6.0, pitch: 0.75,
    stats: [5, 2, 2], desc: 'Бывший грузчик с Зелёного базара. Медленный, но бьёт как КамАЗ.',
    specName: 'ЖЕР-СІЛКІНІС — удар по земле', quote: 'Кто тут главный? Уже никто.',
    look: { scale: 1.17, bulk: 1.3, slim: 1.28, belly: 0.35, skin: '#b98058', hair: '#1b1311', hairStyle: 'bald', beard: 'full', top: '#55602f', topStyle: 'tshirt', sleeves: 'short', pants: '#3d3b33', shoes: '#2a2018' },
    stance: { ff: [7, 0], fb: [-9, 0], hy: 27, lean: 8, hf: [11, 6], hb: [8, 2] }, combo: ['e1', 'e2', 'eUpper'], heavy: 'eHeavy', special: 'eSpec'
  },
  {
    id: 'dana', name: 'ДАНА', role: 'СКОРОСТЬ', hp: 85, speed: 2.35, power: 0.8, jump: 7.0, pitch: 1.55,
    stats: [2, 5, 5], desc: 'Чемпионка района по кикбоксингу. Комбо из шести ударов.',
    specName: 'ШКВАЛ — серия с рывком', quote: 'Быстро и красиво.',
    look: { scale: 0.93, slim: 0.85, bulk: 0.86, female: true, skin: '#d9a27c', hair: '#120c0c', hairStyle: 'ponytail', top: '#7b3fd1', topStyle: 'tracksuit', accent: '#ff6fb5', pants: '#1a1622', pantsStripe: '#ff6fb5', shoes: '#ffffff' },
    stance: { ff: [6, 0], fb: [-6, 0], hy: 28, lean: 4, hf: [9, 7], hb: [7, 4] }, combo: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'], heavy: 'dHeavy', special: 'dSpec'
  }
];

const SKINS = ['#c98d62', '#b98058', '#d9a27c', '#a8714c', '#c4946e', '#e0b48e'];
const ETYPES = {
  gopnik: {
    names: ['Серик', 'Жека', 'Тимур', 'Ерлан', 'Санжар', 'Макс', 'Дос'], hp: 42, speed: 1.3, range: 24, cool: [55, 120], score: 300, grab: true, pitch: [0.95, 1.2],
    stance: { hy: 27, lean: 8, hf: [9, 2], hb: [5, -2], ff: [6, 0], fb: [-8, 0] }, attacks: ['g_punch', 'g_kick'],
    look: () => { const c = pick(['#1d1f26', '#1e2a4a', '#25321f', '#3a1d22']); return { skin: pick(SKINS), hair: '#1a1410', hairStyle: pick(['buzz', 'short', 'buzz']), cap: Math.random() < 0.5 ? 'flat' : null, capColor: pick(['#222', '#3b3b3b', '#1d2333']), top: c, topStyle: 'tracksuit', accent: '#e8e8e8', pants: c, pantsStripe: '#e8e8e8', shoes: pick(['#ddd', '#222', '#eee']), slim: 0.95 }; },
    lines: ['Э, братишка, есть закурить?', 'Ты с какого района?', 'Чё, самый умный?', 'Семки будешь?', 'Ты чё, не местный?', 'Сюда иди, базар есть!']
  },
  junkie: {
    names: ['Нарик Костя', 'Шприц', 'Мурат «Ширик»', 'Стасик-Глюк'], hp: 32, speed: 1.55, range: 22, cool: [35, 100], score: 350, grab: true, erratic: true, pitch: [1.3, 1.5],
    stance: { hy: 26, lean: 16, hf: [6, -4], hb: [2, -8], ff: [5, 0], fb: [-6, 0], ht: 12 }, attacks: ['flail', 'lunge'],
    look: () => ({ skin: pick(['#d7b9a0', '#cfae94', '#c9a98a']), hair: pick(['#5a4630', '#2a2420', '#7a6a50']), hairStyle: 'messy', top: pick(['#7a7a72', '#5d6b55', '#6b5a72']), topStyle: 'hoodie', pants: '#4a4438', shoes: '#5a5a5a', slim: 0.78, bulk: 0.85 }),
    lines: ['Хи-хи... дай сотку...', 'Я ВИЖУ ЗВУКИ!', 'Братан... ты кто?', 'Кто выключил горы?', 'Голуби следят за нами...']
  },
  thief: {
    names: ['Карманник Шустрый', 'Вован «Ловкач»'], hp: 26, speed: 2.7, range: 16, cool: [30, 60], score: 500, grab: true, thief: true, pitch: [1.25, 1.35],
    stance: { hy: 26, lean: 18, hf: [8, -2], hb: [4, -4], ff: [5, 0], fb: [-7, 0] }, attacks: [],
    look: () => ({ scale: 0.92, skin: pick(SKINS), hair: '#1a1410', hairStyle: 'short', cap: 'cap', capColor: '#a8232b', top: '#2b2f3a', topStyle: 'hoodie', pants: '#3a3f4a', shoes: '#c33', slim: 0.88 }),
    lines: ['Спасибо за донат!', 'Кошелёк — не роскошь!', 'Было ваше — стало наше!']
  },
  bandit: {
    names: ['Бандит Арман', 'Дамир «Труба»', 'Бек'], hp: 58, speed: 1.15, range: 36, cool: [70, 130], score: 500, grab: true, weapon: 'pipe', pitch: [0.85, 1],
    stance: { hy: 27, lean: 6, hf: [12, 6], hb: [6, 0], ff: [7, 0], fb: [-8, 0] }, attacks: ['b_swing', 'b_jab'],
    look: () => ({ skin: pick(SKINS), hair: '#16100e', hairStyle: 'short', beard: 'mustache', top: pick(['#2a1e1a', '#1e1e24']), topStyle: 'jacket', under: '#8a8a8a', accent: '#2a1e1a', pants: '#2d3442', shoes: '#1a1a1a', bulk: 1.08 }),
    lines: ['Труба зовёт!', 'Это наш двор, понял?', 'Счас настрою тебе антенну!']
  },
  big: {
    names: ['Бугай Нурлан', 'Толян «Шкаф»'], hp: 140, speed: 0.85, range: 30, cool: [70, 130], score: 1000, grab: false, armor: 22, pitch: [0.65, 0.7],
    stance: { hy: 26, lean: 10, ff: [8, 0], fb: [-9, 0], hf: [10, 0], hb: [7, -2] }, attacks: ['big_smash', 'big_charge'],
    look: () => ({ scale: 1.3, bulk: 1.45, slim: 1.4, belly: 0.9, skin: pick(SKINS), hair: '#1a1410', hairStyle: 'bald', beard: 'mustache', top: '#ddd5c5', topStyle: 'tank', sleeves: 'none', pants: '#3a3a48', pantsStripe: '#ddd', shoes: '#222' }),
    lines: ['Я на массе.', 'Мама сказала — не драться... но я забыл.', 'Шкаф не обижай.']
  },
  boss: {
    names: ['БЕРИК «ШЛАГБАУМ»'], hp: 560, speed: 1.15, range: 32, cool: [40, 80], score: 10000, grab: false, armor: 26, boss: true, pitch: [0.6, 0.6],
    stance: { hy: 26, lean: 8, ff: [8, 0], fb: [-9, 0], hf: [11, 4], hb: [8, 0] }, attacks: ['boss_jab2', 'boss_lariat', 'boss_stomp', 'boss_throw'],
    look: () => ({ scale: 1.36, bulk: 1.4, slim: 1.35, belly: 0.7, skin: '#b8835d', hair: '#2a2220', hairStyle: 'short', cap: 'flat', capColor: '#4a4038', beard: 'mustache', goldTooth: true, top: '#3a2216', topStyle: 'coat', under: '#151515', accent: '#3a2216', pants: '#1a1a1e', shoes: '#0d0d0d', chain: true }),
    lines: [], title: 'БОСС ДВОРА', proj: 'bottle',
    intro: ['Это мой двор. Шлагбаум — мой. Парковка — 500 тенге в час.', 'Ты не оплатил.'],
    phaseLines: ['Ты помял мою кепку!', 'Всё! Опускаю шлагбаум!'],
    moves: { melee: 'boss_jab2', lariat: 1, stomp: 2, throw: 3, n: 3, throwAnim: 'boss_throw' },
    summon: [['gopnik', 'gopnik'], ['gopnik', 'junkie']]
  },
  thrower: {
    names: ['Торгаш Ахмет', 'Тётя Рая', 'Продавец Санжик'], hp: 36, speed: 1.2, range: 150, cool: [60, 110], score: 400, grab: true, ranged: true, proj: 'apple', pitch: [1.05, 1.25],
    stance: { hy: 27, lean: 4, hf: [8, 4], hb: [4, 0], ff: [6, 0], fb: [-7, 0] }, attacks: ['e_throw'],
    look: () => ({ skin: pick(SKINS), hair: '#1a1410', hairStyle: 'short', cap: pick(['flat', null, 'cap']), capColor: '#3a3a2a', top: pick(['#8a6a3a', '#5a6a3a', '#7a3a3a']), topStyle: 'coat', under: '#f0ead8', pants: '#3a3a44', shoes: '#2a2a2a', belly: 0.3 }),
    lines: ['Свежие яблоки! Прямо в лицо!', 'Апорт — оружие пролетариата!', 'Подходи, не бойся, уходи — не плачь!']
  },
  biker: {
    names: ['Байкер Бек', 'Руслан «Мотор»', 'Глеб «Шлем»'], hp: 72, speed: 1.4, range: 38, cool: [60, 120], score: 700, grab: true, weapon: 'bat', pitch: [0.8, 0.95],
    stance: { hy: 27, lean: 8, hf: [12, 6], hb: [6, 0], ff: [7, 0], fb: [-8, 0] }, attacks: ['b_swing', 'big_charge'],
    look: () => ({ skin: pick(SKINS), hair: '#16100e', hairStyle: 'short', beard: pick(['full', 'mustache', 'stubble']), cap: 'helmet', capColor: pick(['#1a1a1a', '#8a1a1a', '#2a2a6a']), top: '#1a1414', topStyle: 'jacket', sleeves: 'none', under: '#3a3a3a', accent: '#1a1414', pants: '#22262e', shoes: '#111', bulk: 1.12 }),
    lines: ['Слезай с моей парковки!', 'Мой байк стоит дороже твоей жизни!', 'Вжжжж!']
  },
  boss2: {
    names: ['МАРАТ «ДИДЖЕЙ»'], hp: 600, speed: 1.3, range: 32, cool: [40, 80], score: 12000, grab: false, armor: 24, boss: true, pitch: [0.85, 0.85], proj: 'wave',
    stance: { hy: 27, lean: 6, ff: [7, 0], fb: [-8, 0], hf: [11, 5], hb: [8, 2] }, attacks: ['boss_jab2', 'boss_lariat', 'boss_stomp', 'boss_push'],
    look: () => ({ scale: 1.22, bulk: 1.1, slim: 1.05, skin: '#c8946a', hair: '#1a1410', hairStyle: 'short', cap: 'cap', capColor: '#ff3a8a', beard: 'stubble', top: '#2a1a3a', topStyle: 'hoodie', pants: '#141418', pantsStripe: '#3affc0', shoes: '#3affc0', chain: true }),
    lines: [], title: 'ЦАРЬ ПЕРЕХОДА',
    intro: ['Тут играю я. Вход — 200 тенге.', 'Сейчас поставлю тебе басы!'], phaseLines: ['Громче!', 'БАС-ДРОП!'],
    moves: { melee: 'boss_jab2', lariat: 2, stomp: 3, throw: 1, n: 1, throwAnim: 'boss_push' },
    summon: [['junkie', 'junkie'], ['gopnik', 'thief']]
  },
  boss3: {
    names: ['АСКАР «АРБУЗ»'], hp: 680, speed: 1.0, range: 34, cool: [50, 90], score: 14000, grab: false, armor: 30, boss: true, pitch: [0.55, 0.55], proj: 'melon',
    stance: { hy: 26, lean: 10, ff: [8, 0], fb: [-9, 0], hf: [10, 0], hb: [7, -2] }, attacks: ['big_smash', 'boss_lariat', 'boss_stomp', 'boss_throw'],
    look: () => ({ scale: 1.45, bulk: 1.55, slim: 1.45, belly: 1, skin: '#b47a52', hair: '#1a1410', hairStyle: 'bald', beard: 'full', top: '#f0ead8', topStyle: 'coat', under: '#3a7a2a', accent: '#f0ead8', pants: '#2a2a34', shoes: '#1a1a1a', goldTooth: true }),
    lines: [], title: 'КОРОЛЬ БАХЧИ',
    intro: ['Арбуз будешь? Бесплатно. В голову.', 'Мой рынок — мои правила!'], phaseLines: ['Ты раздавил мои дыни!', 'Тележка, вперёд!'],
    moves: { melee: 'big_smash', lariat: 1, stomp: 2, throw: 1, n: 1, throwAnim: 'boss_throw' },
    summon: [['thrower', 'gopnik'], ['big', 'thrower']]
  },
  boss4: {
    names: ['ДАУРЕН «ЭВАКУАТОР»'], hp: 720, speed: 1.25, range: 40, cool: [40, 80], score: 16000, grab: false, armor: 28, boss: true, pitch: [0.7, 0.7], proj: 'tire', weapon: 'pipe',
    stance: { hy: 27, lean: 8, ff: [8, 0], fb: [-9, 0], hf: [12, 6], hb: [8, 0] }, attacks: ['b_swing', 'boss_lariat', 'boss_stomp', 'boss_throw'],
    look: () => ({ scale: 1.32, bulk: 1.3, slim: 1.3, belly: 0.4, skin: '#b8835d', hair: '#1a1410', hairStyle: 'short', cap: 'cap', capColor: '#e86a1a', beard: 'full', top: '#e86a1a', topStyle: 'jacket', under: '#2a2a2a', accent: '#ffd23a', pants: '#e86a1a', pantsStripe: '#ffd23a', shoes: '#1a1a1a' }),
    lines: [], title: 'ХОЗЯИН ЭВАКУАТОРА',
    intro: ['Ты встал не там. Сейчас увезу.', 'Штраф — твоё здоровье!'], phaseLines: ['Ты поцарапал мою монтировку!', 'Вызываю подмогу!'],
    moves: { melee: 'b_swing', lariat: 1, stomp: 3, throw: 2, n: 2, throwAnim: 'boss_throw' },
    summon: [['biker', 'biker'], ['biker', 'big']]
  },
  boss5: {
    names: ['«БАРОН»'], hp: 950, speed: 1.35, range: 32, cool: [30, 65], score: 25000, grab: false, armor: 30, boss: true, pitch: [0.7, 0.7], proj: 'knife',
    stance: { hy: 28, lean: 6, ff: [7, 0], fb: [-8, 0], hf: [11, 6], hb: [8, 2] }, attacks: ['boss_jab2', 'boss_lariat', 'boss_stomp', 'boss_throw'],
    look: () => ({ scale: 1.25, bulk: 1.15, slim: 1.1, skin: '#c8946a', hair: '#0e0a08', hairStyle: 'short', beard: 'mustache', goldTooth: true, top: '#e8e4dc', topStyle: 'coat', under: '#1a1a1a', accent: '#e8e4dc', pants: '#e8e4dc', shoes: '#2a1a10', chain: true }),
    lines: [], title: 'ХОЗЯИН ГОРОДА',
    intro: ['Так это ты разнёс мои дворы, рынок и парковку?', 'Город покупают, а не освобождают.'], phaseLines: ['Неплохо. Но у меня есть связи.', 'Всё! Лично займусь тобой!'],
    moves: { melee: 'boss_jab2', lariat: 1, stomp: 2, throw: 2, n: 3, throwAnim: 'boss_throw' },
    summon: [['bandit', 'biker'], ['big', 'bandit']]
  }
};
// --- новые бойцы и их приёмы ---
A.a1 = { keys: [[{ hf: [6, 14], lean: -4 }, 4], [{ hf: [22, 8], lean: 14, hx: 2 }, 3], [{ hf: [14, 4], lean: 8 }, 7]], hits: [{ f: [4, 7], rx: [2, 38], dmg: 6, kb: 1.5, stun: 18 }], cancel: 7, whoosh: 3 };
A.a2 = { keys: [[{ hf: [20, 10], lean: 10 }, 4], [{ hf: [2, 6], hb: [20, 6], lean: 14, hx: 2 }, 3], [{}, 7]], hits: [{ f: [4, 7], rx: [2, 34], dmg: 6, kb: 1.5, stun: 18 }], cancel: 7, whoosh: 3 };
A.a3 = { keys: [[{ hb: [-12, 14], lean: -14 }, 8], [{ hb: [24, 6], lean: 20, hx: 4 }, 4], [{ hb: [20, 2], lean: 16 }, 10], [{}, 6]], hits: [{ f: [8, 12], rx: [2, 40], dmg: 13, kb: 5, kd: 1, launch: 4 }], whoosh: 7, voice: 'yell' };
A.aHeavy = { keys: [[{ hf: [-10, 18], lean: -10 }, 9], [{ hf: [24, 10], lean: 16 }, 4], [{}, 9]], throwAt: 10, whoosh: 9 };
A.aSpec = { keys: [[{ hf: [10, 26], hb: [2, 26], lean: -16, ht: -24, hy: 28 }, 8], [{ hf: [10, 26], hb: [2, 26], lean: -16, ht: -24, hy: 28 }, 16], [{}, 8]], inv: true, voice: 'yell', shock: { f: 10, r: 95, dmg: 14, launch: 5 } };
A.bHeavy = { keys: [[{ lean: -6, hy: 25 }, 7], [{ lean: 28, hy: 25, hf: [10, -4], hb: [4, -6], hx: 4, ff: [12, 0], fb: [-12, 0] }, 12], [{}, 8]], hits: [{ f: [7, 19], rx: [0, 30], dmg: 12, kb: 5.5, kd: 1, launch: 3.8 }], move: [[7, 19, 5.2]], runLegs: [7, 19], voice: 'grunt' };
A.bSpec = { keys: [[{ ff: [26, 16], lean: -14 }, 4], [{ ff: [4, 4], fb: [-2, 18], lean: 6 }, 3], [{ ff: [28, 22], lean: -18 }, 4], [{ ff: [4, 4] }, 3], [{ ff: [30, 26], lean: -20 }, 4], [{ sx: -1, ff: [8, 10] }, 4], [{ sx: 1, ff: [32, 30], lean: -24, fb: [-4, 0] }, 5], [{}, 8]], hits: [{ f: [1, 22], rx: [0, 34], dmg: 3.5, kb: 1.6, stun: 22, refresh: 4 }, { f: [23, 28], rx: [0, 42], dmg: 8, kb: 5, kd: 1, launch: 5 }], move: [[0, 22, 3.2]], inv: true, voice: 'yell', whoosh: 1 };
A.e_throw = { keys: [[{ hf: [-12, 18], lean: -10 }, 16], [{ hf: [22, 10], lean: 14 }, 4], [{}, 12]], throwAt: 17, whoosh: 16 };
A.boss_push = { keys: [[{ hf: [-2, 8], hb: [-4, 8], lean: -8 }, 16], [{ hf: [24, 8], hb: [22, 8], lean: 16, hx: 3 }, 4], [{ hf: [22, 8], hb: [20, 8], lean: 14 }, 10], [{}, 8]], throwAt: 17 };
CHARS.push(
  {
    id: 'apa', name: 'АПА', role: 'ТАПОК СУДЬБЫ', hp: 110, speed: 1.65, power: 1.1, jump: 5.8, pitch: 1.7,
    stats: [4, 2, 3], desc: 'Гульнара-апа с третьего подъезда. Видела девяностые и не впечатлилась.',
    specName: 'НРАВОУЧЕНИЕ — крик, сбивающий всех вокруг', quote: 'А ну-ка, марш по домам!',
    look: { scale: 0.92, skin: '#d9a27c', cap: 'scarf', capColor: '#c8303a', top: '#4a3a6a', topStyle: 'coat', under: '#d8c0d8', pants: '#2a2a3a', shoes: '#1a1a1a', hair: '#ddd', bulk: 1.15, belly: 0.5, slim: 1.05, female: true, handItem: 'slipper' },
    stance: { hy: 27, lean: 10, ff: [6, 0], fb: [-6, 0], hf: [13, -6], hb: [4, -2] }, combo: ['a1', 'a2', 'a3'], heavy: 'aHeavy', special: 'aSpec'
  },
  {
    id: 'baha', name: 'БАХА', role: 'КУРЬЕР', hp: 95, speed: 2.5, power: 0.9, jump: 7.2, pitch: 1.2,
    stats: [3, 5, 4], desc: 'Курьер доставки. Опаздывать нельзя, поэтому бьёт быстро и на бегу.',
    specName: 'ЭКСПРЕСС — серия ударов ногами в рывке', quote: 'Заказ доставлен. Сдачи не надо.',
    look: { skin: '#c49070', hair: '#141014', hairStyle: 'short', cap: 'cap', capColor: '#f2c230', top: '#f2c230', topStyle: 'tracksuit', accent: '#1a1a1a', pants: '#2a2a34', pantsStripe: '#f2c230', shoes: '#e8e8e8', slim: 0.95, backpack: '#f2c230' },
    stance: { ff: [7, 0], fb: [-7, 0], hy: 28, lean: 6, hf: [10, 5], hb: [6, 2] }, combo: ['jab', 'd5', 'd4', 'jab2', 'kickF'], heavy: 'bHeavy', special: 'bSpec'
  }
);
const HURT_LINES = ['Ай!', 'Ой, всё!', 'Мамааа!', 'Не по лицу!', 'Э, ну ты чё!', 'Я маме скажу!'];
const GRANNY_LINES = ['Ой, балам, аккуратнее!', 'Милицию вызову!', 'В наше время так не дрались!', 'Вот это правильно!', 'Опять эти из третьего подъезда...', 'Чай будешь, сынок?'];
