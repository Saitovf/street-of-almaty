'use strict';
// ===== Игра: бой, волны, камера, рендер, HUD, меню, цикл =====
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const G = {
  mode: 'title', t: 0, sel: 0, charSel: 0, lvlSel: 0, camX: 0, ents: [], props: [], items: [], projs: [], parts: [], trails: [],
  hitstop: 0, shake: 0, flash: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, kills: 0, lives: 2, player: null, level: null,
  waveI: 0, wave: null, queue: [], goT: 0, introT: 0, bossBanner: 0, endT: 0, slowT: 0, lastHit: null, lastHitT: 0, hot: [], time: 0,
  menuCam: 0, layers: null, grannies: [], grannyT: 300, demo: []
};
const LEVEL_NAMES = ['ДВОРЫ АЛМАТЫ', 'ПОДЗЕМНЫЙ ПЕРЕХОД', 'НОЧНОЙ РЫНОК', 'ПАРКОВКА', 'ФИНАЛЬНАЯ УЛИЦА'];

// ---------- боевые функции ----------
const mult = () => 1 + Math.min(2, Math.floor(G.combo / 10) * 0.5);
function addShake(v) { G.shake = Math.max(G.shake, v * 0.55); } // тряска смягчена
function doHits(att, h, targets) {
  for (const t of targets) {
    if (!t || t === att || !t.hittable() || att.hitSet.has(t)) continue;
    const dx = (t.x - att.x) * att.facing;
    if (dx < h.rx[0] - t.halfW || dx > h.rx[1] + t.halfW) continue;
    if (Math.abs(t.y - att.y) > (h.depth || 11)) continue;
    if (Math.abs(t.z - att.z) > 42) continue;
    att.hitSet.add(t);
    let dmg = h.dmg * (att.power || 1);
    if (h.weapon && att.weapon) dmg = att.weapon.dmg * (att.power > 1 ? 1.25 : 1);
    landHit(att, t, { dmg, kb: h.kb, stun: h.stun || 18, kd: h.kd || (h.weapon && att.weapon && att.weapon.type !== 'bottle' && att.weapon.uses <= 1), launch: h.launch, dir: att.facing });
    if (h.weapon && att.weapon) weaponUse(att);
  }
}
function weaponUse(att) {
  const w = att.weapon; w.uses--;
  if (w.type === 'bottle') { shatter(att.x + att.facing * 24, att.y, 50, '#3fa060'); SFX.play('glass'); att.weapon = null; return; }
  if (w.uses <= 0) { shatter(att.x + att.facing * 20, att.y, 45, '#999'); SFX.play('metal'); att.weapon = null; }
}
function landHit(att, t, o) {
  const res = t.takeHit(o, att);
  if (!res) return;
  const heavy = o.kd || o.dmg >= 12;
  G.hitstop = Math.max(G.hitstop, heavy ? 7 : 4);
  t.shakeT = heavy ? 9 : 6;
  const hz = t.z + t.height * (t.isProp ? 0.5 : 0.66);
  spawnSpark(t.x - o.dir * t.halfW * 0.4, t.y, hz, heavy, res === 'armor');
  addShake(heavy ? 4 : 1.3);
  SFX.play(res === 'armor' ? 'armor' : heavy ? (o.dmg >= 14 ? 'hit3' : 'hit2') : 'hit');
  if (att && att.isPlayer && t.isEnemy) {
    G.combo++; G.comboT = 150; G.maxCombo = Math.max(G.maxCombo, G.combo);
    G.score += Math.round(o.dmg * 10 * mult());
    if (G.combo % 10 === 0) popText(G.player.x, G.player.y, 95, pick(['ОТЛИЧНО!', 'ЖЁСТКО!', 'КРАСАВЧИК!', 'ВОТ ЭТО ДА!']), '#ffb347', 1.4);
  }
}
function shockwave(att, s, targets) {
  addShake(9); SFX.play('shock'); spawnRing(att.x, att.y, s.r); spawnDust(att.x, att.y, 14);
  for (const t of targets) {
    if (!t || t === att || !t.hittable()) continue;
    if (Math.abs(t.x - att.x) < s.r && Math.abs(t.y - att.y) < 28 && t.z < 22)
      landHit(att, t, { dmg: s.dmg * (att.isPlayer ? att.power : 1), kd: 1, launch: s.launch, kb: 3.5, dir: sgn(t.x - att.x) });
  }
}
// бросок снаряда: тапок игрока, бутылки/яблоки по дуге, нож прямо, арбуз/шина/звуковая волна — по земле (можно перепрыгнуть)
function enemyThrow(e) {
  const p = G.player; if (!p) return;
  const s = e.look.scale, type = e.isPlayer ? 'slipper' : (e.cfg.proj || 'bottle');
  const x = e.x + e.facing * 12 * s;
  if (type === 'wave' || type === 'melon' || type === 'tire') {
    const pr = new Proj(type, x, e.y, 6, e.facing * (type === 'wave' ? 4.4 : 3.6), 0, e, type === 'wave' ? 10 : 12);
    pr.ground = true; pr.vy = clamp((p.y - e.y) / 90, -0.35, 0.35); G.projs.push(pr); SFX.play(type === 'wave' ? 'special' : 'whoosh', 0.6); return;
  }
  if (type === 'slipper' || type === 'knife') {
    const pr = new Proj(type, x, e.y, e.z + 46 * s, e.facing * (type === 'knife' ? 7 : 8), 0.3, e, type === 'knife' ? 10 : Math.round(11 * e.power));
    pr.flat = true; G.projs.push(pr); return;
  }
  const z = e.z + 62 * s, T = 34;
  const pr = new Proj(type, x, e.y, z, clamp((p.x - x) / T, -7, 7), (0.5 * 0.18 * T * T - z + 30) / T, e, type === 'apple' ? 7 : 9);
  pr.vy = (p.y - e.y) / T; G.projs.push(pr);
}
function thrownCollide(e) {
  for (const o of G.ents) {
    if (o === e || !o.isEnemy || !o.hittable() || (e.hitSet && e.hitSet.has(o))) continue;
    if (Math.abs(o.x - e.x) < 20 && Math.abs(o.y - e.y) < 12 && e.z < o.height) {
      e.hitSet.add(o); landHit(e.thrower || G.player, o, { dmg: 12, kd: 1, launch: 3.5, kb: 3, dir: sgn(e.vx) });
    }
  }
  for (const p of G.props) if (p.alive && Math.abs(p.x - e.x) < p.halfW + 10 && Math.abs(p.y - e.y) < 12 && e.z < p.height) { p.hp = 1; p.takeHit({ dir: sgn(e.vx) }); }
}
function spawnEnemy(type, side) {
  const e = new Enemy(type, 0, 0);
  if (side === 'B') { e.x = G.camX + rnd(140, W - 140); e.y = -26; e.enterX = e.x + rnd(-30, 30); e.enterY = rnd(10, 40); }
  else {
    const L = side === 'L';
    e.x = L ? G.camX - 40 : G.camX + W + 40; e.y = rnd(8, DEPTH - 8);
    e.enterX = L ? G.camX + rnd(40, 120) : G.camX + W - rnd(40, 120); e.enterY = e.y;
    if (ETYPES[type].boss) { e.enterX = L ? G.camX + 110 : G.camX + W - 110; e.enterY = 45; e.y = 45; }
  }
  e.setState('enter'); e.facing = e.enterX > e.x ? 1 : -1;
  G.ents.push(e);
  return e;
}
function bossDefeated(b) {
  G.endT = 1; G.slowT = 110; SFX.play('ko'); SFX.music(null); addShake(10); G.flash = 10;
  for (const e of G.ents) if (e !== b && e.isEnemy && e.alive && !e.dying) { e.hp = 0; e.dying = true; e.setState('air'); e.vz = 4; e.z = 1; e.vx = sgn(e.x - b.x) * 3; }
}
function popText(x, y, z, txt, col, sc) { G.parts.push({ type: 'text', x, y, z, txt, col, life: 60, max: 60, sc: sc || 1 }); }
function spawnSpark(x, y, z, big, armor) {
  G.parts.push({ type: 'spark', x, y, z, life: big ? 10 : 7, max: big ? 10 : 7, big, armor, rot: rnd(0, 6) });
  for (let i = 0; i < (big ? 8 : 4); i++) G.parts.push({ type: 'pix', x, y, z, vx: rnd(-4, 4), vz: rnd(-1, 5), life: rndi(10, 20), max: 20, col: armor ? '#9ad' : pick(['#fff', '#ffe14a', '#ffb347']) });
}
function spawnDust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ type: 'dust', x: x + rnd(-10, 10), y: y + rnd(-2, 2), z: rnd(0, 4), vx: rnd(-1.4, 1.4), vz: rnd(0.2, 1), life: rndi(18, 32), max: 32, size: rnd(3, 7) }); }
function spawnRing(x, y, r) { G.parts.push({ type: 'ring', x, y, z: 0, r, life: 22, max: 22 }); }
function shatter(x, y, z, col) { for (let i = 0; i < 12; i++) G.parts.push({ type: 'debris', x, y, z, vx: rnd(-3, 3), vz: rnd(1, 5), life: rndi(30, 50), max: 50, col: i % 3 ? col : '#dff', size: rnd(1.5, 3.5), rot: rnd(0, 6), vr: rnd(-0.5, 0.5) }); }
function addTrail(f, col) { G.trails.push({ x: f.x, y: f.y, z: f.z, pose: clonePose(f.pose), facing: f.facing, look: f.look, life: 12, col, flash: 0, glint: 0 }); }

// ---------- уровень ----------
// слои фонов кешируются: текущий уровень + первый (для фона меню)
G.layerCache = {};
function getLayers(li) {
  if (!G.layerCache[li]) {
    for (const k in G.layerCache) if (+k !== 0 && +k !== li) delete G.layerCache[k];
    const L = LEVELS[li]; L.lights = []; G.layerCache[li] = L.build(L);
  }
  return G.layerCache[li];
}
// li — номер уровня (0..4); carry — продолжение забега (очки и жизни переносятся)
function startLevel(ci, li, carry) {
  li = li || 0;
  const L = LEVELS[li];
  G.layers = getLayers(li);
  G.level = L; G.levelIdx = li; G.charIdx = ci; G.mode = 'play'; G.camX = 0; G.ents = []; G.items = []; G.projs = []; G.parts = []; G.trails = [];
  if (!carry) { G.score = 0; G.lives = 2; }
  G.combo = 0; G.comboT = 0; G.maxCombo = 0; G.kills = 0; G.waveI = 0; G.wave = null; G.queue = [];
  G.goT = 0; G.introT = 200; G.bossBanner = 0; G.endT = 0; G.slowT = 0; G.lastHit = null; G.time = 0; G.hitstop = 0; G.flash = 0;
  Director.clear();
  G.props = L.props.map(p => new Prop(p.k, p.x, p.y));
  for (const it of L.items) G.items.push(new Item(it.t, it.x, it.y));
  G.player = new Player(CHARS[ci], 80, 44); G.ents.push(G.player);
  G.player.speak(CHARS[ci].quote, 140);
  G.npcs = [];
  for (const n of L.npcs) {
    const K = NPC_KINDS[n.kind], f = new Fighter(K.look(), n.x, 0);
    f.state = n.sit ? 'sit' : 'idle'; f.facing = n.f || 1; f.anim = rndi(0, 100); f.lines = K.lines; f.pose = f.basicPose(); G.npcs.push(f);
  }
  G.npcT = 240;
  SFX.music(L.music); SFX.ambient(true);
}
function updateWaves() {
  const L = G.level;
  if (!G.wave) {
    const w = L.waves[G.waveI];
    if (w && G.camX >= Math.min(w.cam, L.len - W) - 0.5) {
      G.wave = w; G.queue = w.spawns.map(s => Object.assign({ at: G.time + s.d }, s));
      if (w.boss) SFX.music('boss');
    }
  } else {
    const alive = G.ents.filter(e => e.isEnemy && e.alive && !e.escaped && e.state !== 'flee').length;
    while (G.queue.length && G.queue[0].at <= G.time && alive < 5) { const s = G.queue.shift(); spawnEnemy(s.t, s.s); }
    if (G.queue.length && G.queue[0].at <= G.time && alive >= 5) G.queue[0].at = G.time + 30;
    const fighting = G.ents.some(e => e.isEnemy && e.alive && e.state !== 'flee');
    if (!G.queue.length && !fighting && !G.wave.boss) {
      G.wave = null; G.waveI++;
      if (G.waveI < L.waves.length) { G.goT = 200; SFX.play('go'); }
    }
  }
}
function updateCamera() {
  const p = G.player, L = G.level;
  let maxCam = L.len - W;
  const w = G.wave || L.waves[G.waveI];
  if (w) maxCam = Math.min(maxCam, w.cam);
  const desired = clamp(p.x - W * 0.42, G.camX, maxCam);
  G.camX += (desired - G.camX) * 0.12;
  if (Math.abs(desired - G.camX) < 0.6) G.camX = desired;
}

function updatePlay() {
  G.t++;
  const p = G.player;
  p.bufferInput();
  if (Input.hit('pause')) { G.mode = 'pause'; G.sel = 0; SFX.play('move'); return; }
  updateParticles();
  if (G.hitstop > 0) { G.hitstop--; return; }
  G.time++;
  for (const e of G.ents.slice()) if (e.alive) e.update();
  // разведение врагов
  const en = G.ents.filter(e => e.isEnemy && e.alive && (e.state === 'idle' || e.state === 'walk'));
  for (let i = 0; i < en.length; i++) for (let j = i + 1; j < en.length; j++) {
    const a = en[i], b = en[j], dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 8) { const s = sgn(dx || (i - j)) * 0.7; a.x -= s; b.x += s; const t = sgn(dy || 1) * 0.35; a.y -= t; b.y += t; }
  }
  // враги не наползают на игрока
  if (p.z === 0 && p.state !== 'grab' && p.state !== 'knee' && p.state !== 'throw') for (const e of en) {
    const dx = e.x - p.x, min = 13 * Math.max(e.look.scale, p.look.scale);
    if (Math.abs(dx) < min && Math.abs(e.y - p.y) < 6) e.x = p.x + sgn(dx || -p.facing) * min;
  }
  G.ents = G.ents.filter(e => e.alive || e.isPlayer);
  for (const it of G.items) it.update();
  for (const pr of G.projs) pr.update();
  G.projs = G.projs.filter(p => p.alive);
  G.props = G.props.filter(p => p.alive || p.shakeT > 0);
  for (const pr of G.props) if (pr.shakeT > 0) pr.shakeT--;
  updateWaves(); updateCamera();
  if (G.comboT > 0 && --G.comboT === 0) G.combo = 0;
  if (G.lastHitT > 0) G.lastHitT--;
  if (G.goT > 0) G.goT--; if (G.introT > 0) G.introT--; if (G.bossBanner > 0) G.bossBanner--;
  for (const g of G.npcs) { g.timers(); if (g.state === 'idle') { g.facing = G.player.x > g.x ? 1 : -1; g.pose = g.basicPose(); } }
  if (--G.npcT <= 0) {
    G.npcT = rndi(280, 560);
    const vis = G.npcs.filter(g => g.x > G.camX + 20 && g.x < G.camX + W - 20);
    if (vis.length) { const g = pick(vis); g.speak(pick(g.lines), 130); }
  }
  // смерть игрока
  if (p.state === 'dead') {
    if (p.st === 1) G.combo = 0;
    if (p.st > 60) {
      if (G.lives > 0) respawn(p);
      else { G.mode = 'gameover'; G.sel = 0; SFX.music(null); SFX.ambient(false); }
    }
  }
  // победа
  if (G.endT) {
    G.endT++;
    if (G.endT === 120 && p.alive && p.state !== 'dead') { p.setState('victory'); p.speak(pick(['Чисто.', 'Следующий!', 'Порядок наведён.', 'Кто ещё?']), 120); SFX.music('win'); }
    if (G.endT === 330) finishLevel();
  }
}
function respawn(p) {
  G.lives--; p.hp = p.maxHp; p.dying = false; p.setState('jump'); p.z = 160; p.vz = 0; p.vx = 0; p.invuln = 160; p.weapon = null; p.juggle = 0;
  p.x = G.camX + W * 0.4;
  for (const e of G.ents) if (e.isEnemy && e.alive && e.hittable() && !e.cfg.boss) landHit(p, e, { dmg: 0, kd: 1, launch: 3, kb: 3, dir: sgn(e.x - p.x) });
  G.combo = 0;
}
function finishLevel() {
  const idx = G.level.id - 1;
  Save.d.best[idx] = Math.max(Save.d.best[idx] || 0, G.score);
  Save.d.unlocked = Math.max(Save.d.unlocked, Math.min(5, G.level.id + 1));
  Save.save();
  G.mode = 'win'; G.sel = 0; G.winT = 0; SFX.ambient(false);
}
function updateParticles() {
  for (const q of G.parts) {
    q.life--;
    if (q.type === 'pix' || q.type === 'debris' || q.type === 'dust') {
      q.x += q.vx; q.z += q.vz;
      if (q.type !== 'dust') { q.vz -= 0.3; if (q.z < 0) { q.z = 0; q.vz = -q.vz * 0.35; q.vx *= 0.6; } if (q.rot != null) q.rot += q.vr; }
      else { q.vx *= 0.92; q.size += 0.15; }
    } else if (q.type === 'text') q.z += 0.6;
  }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const t of G.trails) t.life--;
  G.trails = G.trails.filter(t => t.life > 0);
  if (G.shake > 0) G.shake *= 0.86; if (G.shake < 0.2) G.shake = 0;
  if (G.flash > 0) G.flash--;
}

// ---------- рендер мира ----------
let VIGNETTE = null;
function makeVignette() {
  VIGNETTE = mkCanvas(W, H); VIGNETTE.forW = W; const c = VIGNETTE.getContext('2d');
  const g = c.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,0,25,1)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function drawVignette(a) {
  if (!VIGNETTE || VIGNETTE.forW !== W) makeVignette();
  ctx.globalAlpha = a; ctx.drawImage(VIGNETTE, 0, 0, W, H); ctx.globalAlpha = 1;
}
// спрайты свечения (рисуются один раз, затем просто копируются — быстро даже на телефоне)
const GLOW = {};
function glowSprite(col, r) {
  const key = col + r;
  if (!GLOW[key]) {
    const c = mkCanvas(r * 2, r * 2, 1), x = c.getContext('2d'), g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); GLOW[key] = c;
  }
  return GLOW[key];
}
function hexA(hex, a) { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; }
// рисуем только видимый кусок большого слоя
function drawLayer(img, ox) {
  const sc = img.width / img.lw, sx = Math.max(0, -ox), sw = Math.min(W + 2, img.lw - sx);
  if (sw <= 0) return;
  ctx.drawImage(img, sx * sc, 0, sw * sc, img.height, sx + ox, 0, sw, img.lh);
}
function drawBackground(camX, Ls, L) {
  Ls = Ls || G.layers; L = L || G.level;
  const skyX = -(camX * 0.06) % (Ls.sky.lw - W);
  drawLayer(Ls.sky, skyX);
  if (Ls.bld) drawLayer(Ls.bld, -camX * 0.35);
  if (Ls.mid) drawLayer(Ls.mid, -camX * (L.id === 2 ? 0.8 : 0.65));
  drawLayer(Ls.gnd, -camX);
  // огонёк телебашни — мягко пульсирует
  if (L.tower) { ctx.fillStyle = `rgba(255,48,64,${0.5 + 0.5 * Math.sin(G.t * 0.06)})`; ctx.beginPath(); ctx.arc(L.tower[0] + skyX, L.tower[1], 1.3, 0, 7); ctx.fill(); }
}
function drawLights(camX, L) {
  L = L || G.level;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const lt of L.lights) {
    const sx = lt.x - camX; if (sx < -130 || sx > W + 130) continue;
    const ph = lt.x * 0.37;
    switch (lt.t) {
      case 'lamp': {
        const fl = 0.94 + Math.sin(G.t * 0.05 + ph) * 0.03;
        ctx.globalAlpha = 0.8 * fl; ctx.drawImage(glowSprite('rgba(255,225,150,1)', 40), sx - 40, lt.y - 40);
        ctx.globalAlpha = 0.22 * fl; ctx.drawImage(glowSprite('rgba(255,190,110,1)', 110), sx - 110, GT + 30 - 35, 220, 70);
        ctx.globalAlpha = 1; ctx.fillStyle = `rgba(255,210,140,${0.05 * fl})`;
        ctx.beginPath(); ctx.moveTo(sx - 4, lt.y + 2); ctx.lineTo(sx + 4, lt.y + 2); ctx.lineTo(sx + 70, GT + 60); ctx.lineTo(sx - 70, GT + 60); ctx.fill();
        break;
      }
      case 'tube': { // мягкое мерцание без стробоскопа
        const fl = lt.broken ? 0.55 + 0.35 * Math.max(0, Math.sin(G.t * 0.07 + ph)) : 0.95;
        ctx.globalAlpha = 0.6 * fl; ctx.drawImage(glowSprite('rgba(220,245,255,1)', 50), sx - 60, lt.y - 30, 120, 60);
        ctx.globalAlpha = 0.18 * fl; ctx.drawImage(glowSprite('rgba(200,240,255,1)', 100), sx - 100, GT + 30 - 30, 200, 60);
        ctx.globalAlpha = 0.05 * fl; ctx.fillStyle = '#dff4ff'; ctx.beginPath(); ctx.moveTo(sx - 20, lt.y); ctx.lineTo(sx + 20, lt.y); ctx.lineTo(sx + 90, GT + 50); ctx.lineTo(sx - 90, GT + 50); ctx.fill();
        break;
      }
      case 'bulb': ctx.globalAlpha = 0.55 + 0.15 * Math.sin(G.t * 0.04 + ph); ctx.drawImage(glowSprite(hexA(lt.c, 1), 9), sx - 9, lt.y - 9); break;
      case 'neon': ctx.globalAlpha = 0.32 + 0.05 * Math.sin(G.t * 0.05 + ph); ctx.drawImage(glowSprite(hexA(lt.c, 1), 46), sx - 60, lt.y - 30, 120, 60); break;
      case 'fire': ctx.globalAlpha = 0.45 + 0.12 * Math.sin(G.t * 0.21 + ph) * Math.sin(G.t * 0.13); ctx.drawImage(glowSprite('rgba(255,140,50,1)', 50), sx - 50, lt.y - 40, 100, 80); break;
      case 'flood': {
        ctx.globalAlpha = 0.7; ctx.drawImage(glowSprite('rgba(255,200,130,1)', 40), sx - 40, lt.y - 30, 80, 60);
        ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffc890'; ctx.beginPath(); ctx.moveTo(sx - 16, lt.y); ctx.lineTo(sx + 16, lt.y); ctx.lineTo(sx + 120, GT + 70); ctx.lineTo(sx - 120, GT + 70); ctx.fill();
        ctx.globalAlpha = 0.25; ctx.drawImage(glowSprite('rgba(255,170,90,1)', 120), sx - 130, GT + 30 - 36, 260, 72);
        break;
      }
      case 'siren': { // плавное переливание красного и синего
        const k = (Math.sin(G.t * 0.08) + 1) / 2;
        ctx.globalAlpha = 0.5 * k; ctx.drawImage(glowSprite('rgba(255,50,60,1)', 60), sx - 70, lt.y - 50, 120, 100);
        ctx.globalAlpha = 0.5 * (1 - k); ctx.drawImage(glowSprite('rgba(60,90,255,1)', 60), sx - 50, lt.y - 50, 120, 100);
        break;
      }
    }
  }
  ctx.globalAlpha = 1; ctx.restore();
}
function drawShadow(x, y, z, w) {
  const k = clamp(1 - z / 140, 0.3, 1);
  ctx.fillStyle = `rgba(10,0,20,${0.38 * k})`;
  ctx.beginPath(); ctx.ellipse(x, GT + y, w * k, 3.6 * k, 0, 0, Math.PI * 2); ctx.fill();
}
function drawProp(p, camX) {
  const sx = Math.round(p.x - camX + (p.shakeT > 0 ? (p.shakeT % 2 ? 2 : -2) : 0)), sy = GT + p.y;
  if (!p.alive) return;
  ctx.save(); ctx.translate(sx, sy); ctx.lineWidth = 2; ctx.strokeStyle = OUT;
  if (p.k === 'bin') {
    ctx.fillStyle = '#2f6b3a'; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-12, -28); ctx.lineTo(12, -28); ctx.lineTo(11, 0); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#3d8a4b'; for (let i = -8; i < 10; i += 6) ctx.fillRect(i, -25, 2, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(4, -27, 7, 27);
    ctx.fillStyle = '#1f4a28'; ctx.fillRect(-14, -31, 28, 4); ctx.strokeRect(-14, -31, 28, 4);
    ctx.fillStyle = '#e8e0c0'; ctx.fillRect(-6, -35, 6, 4); ctx.fillStyle = '#c33'; ctx.fillRect(2, -34, 5, 3);
    ctx.fillStyle = '#fff'; ctx.font = '5px sans-serif'; ctx.fillText('ТАЗА', -6, -12);
  } else if (p.k === 'box') {
    ctx.fillStyle = '#b8915a'; ctx.fillRect(-10, -18, 20, 18); ctx.strokeRect(-10, -18, 20, 18);
    ctx.fillStyle = '#d0a870'; ctx.fillRect(-10, -18, 20, 4); ctx.fillStyle = '#e8dcb0'; ctx.fillRect(-2, -18, 4, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(4, -14, 6, 14);
  } else if (p.k === 'tire') {
    for (let i = 0; i < 3; i++) { const y = -4 - i * 7; ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(0, y, 13, 5, 0, 0, 7); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.ellipse(0, y - 1, 6, 2, 0, 0, 7); ctx.fill(); }
  } else {
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-13, -24, 26, 24); ctx.strokeRect(-13, -24, 26, 24);
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2; ln(ctx, -12, -23, 12, -1); ln(ctx, 12, -23, -12, -1);
    ctx.fillStyle = '#a8703c'; ctx.fillRect(-13, -24, 26, 3); ctx.fillRect(-13, -12, 26, 2);
  }
  ctx.restore();
}
function drawItem(it, camX) {
  const sx = Math.round(it.x - camX), sy = Math.round(GT + it.y - it.z - 3 + (it.z <= 0 ? Math.sin(it.age * 0.08) * 0.8 : 0));
  ctx.save(); ctx.translate(sx, sy); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  switch (it.t) {
    case 'baursak': for (const [x, y] of [[-5, 0], [3, 0], [-1, -4], [6, -3]]) { ctx.fillStyle = '#d9a040'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#f5d080'; ctx.fillRect(x - 1, y - 2, 2, 1); } break;
    case 'samsa': ctx.fillStyle = '#e0a850'; ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(8, 2); ctx.lineTo(0, -8); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#fff3c0'; ctx.fillRect(-2, -3, 1, 1); ctx.fillRect(2, -1, 1, 1); ctx.fillRect(-4, 0, 1, 1); break;
    case 'kazy': ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -2, 6, Math.PI * 0.1, Math.PI * 1.9); ctx.stroke(); ctx.strokeStyle = '#7a2a2a'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#f0e0d0'; ctx.fillRect(-5, -6, 2, 2); ctx.fillRect(3, 1, 2, 2); break;
    case 'apple': ctx.fillStyle = '#c8202a'; ctx.beginPath(); ctx.arc(0, -4, 5, 0, 7); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(-3, -7, 2, 2); ctx.fillStyle = '#3a8a2a'; ctx.fillRect(1, -11, 4, 2); ctx.fillStyle = '#4a2a10'; ctx.fillRect(0, -11, 1, 3); break;
    case 'money': case 'wallet':
      ctx.fillStyle = it.t === 'money' ? '#3a9a5a' : '#6a3a1e'; ctx.fillRect(-8, -6, 16, 8); ctx.strokeRect(-8, -6, 16, 8);
      ctx.fillStyle = it.t === 'money' ? '#bfe8c8' : '#ffd23a'; ctx.font = 'bold 7px sans-serif'; ctx.fillText('₸', -3, 1); break;
    default: drawWeaponShape(ctx, it.t, -12, -2, 0, 1, null);
  }
  ctx.restore();
  const p = G.player;
  if (p && it.z <= 0.1 && Math.abs(it.x - p.x) < 24 && Math.abs(it.y - p.y) < 11 && (G.t >> 4) % 2) {
    ctx.fillStyle = '#ffe14a'; ctx.font = 'bold 8px Impact, sans-serif'; ctx.textAlign = 'center'; outlineText('E', sx, sy - 14, '#ffe14a'); ctx.textAlign = 'left';
  }
}
function drawProj(pr, camX) {
  const sx = pr.x - camX, sy = GT + pr.y - pr.z;
  drawShadow(sx, pr.y, pr.z, 6);
  ctx.save(); ctx.translate(sx, sy); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  switch (pr.t) {
    case 'apple': ctx.fillStyle = '#c8202a'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#3a8a2a'; ctx.fillRect(0, -7, 3, 2); break;
    case 'melon': ctx.rotate(pr.rot); ctx.fillStyle = '#2e6a22'; ctx.beginPath(); ctx.ellipse(0, -4, 9, 8, 0, 0, 7); ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#8acb5a'; ctx.lineWidth = 1.4; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 3.5, -4, 1.5, 7.5, 0, 0, 7); ctx.stroke(); } break;
    case 'tire': ctx.rotate(pr.rot); ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(0, -4, 10, 0, 7); ctx.stroke(); ctx.fill(); ctx.fillStyle = '#5a5a5a'; ctx.beginPath(); ctx.arc(0, -4, 4, 0, 7); ctx.fill(); ctx.strokeStyle = '#333'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ln(ctx, Math.cos(a) * 7, -4 + Math.sin(a) * 7, Math.cos(a) * 10, -4 + Math.sin(a) * 10); } break;
    case 'wave': { const a = 0.9 - (pr.age % 12) / 30; ctx.strokeStyle = `rgba(58,255,192,${a})`; ctx.lineWidth = 2.5; const d = sgn(pr.vx); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-d * i * 7, -10, 8 + i * 4, d > 0 ? -1 : Math.PI - 1, d > 0 ? 1 : Math.PI + 1); ctx.stroke(); } break; }
    case 'knife': ctx.scale(sgn(pr.vx), 1); ctx.fillStyle = '#dde'; ctx.beginPath(); ctx.moveTo(-6, -1.5); ctx.lineTo(8, 0); ctx.lineTo(-6, 1.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3a2010'; ctx.fillRect(-11, -1.5, 5, 3); break;
    default: ctx.restore(); drawWeaponShape(ctx, pr.t, sx - 8 * Math.cos(pr.rot), sy - 8 * Math.sin(pr.rot), pr.rot, 1, null); return;
  }
  ctx.restore();
}
function drawEntity(e, camX) {
  if (e.state === 'dead' && e.st > 12 && (e.st >> 2) % 2) return;
  if (e.isPlayer && e.invuln > 0 && e.invuln < 150 && e.state !== 'dodge') ctx.globalAlpha = 0.65 + 0.25 * Math.sin(G.t * 0.25);
  const sx = e.x - camX + (e.shakeT > 0 ? (e.shakeT % 2 ? 1.2 : -1.2) : 0), sy = GT + e.y - e.z;
  drawFighter(ctx, e, sx, sy);
  ctx.globalAlpha = 1;
}
function drawWorld() {
  const sh = G.shake, ox = sh ? rnd(-sh, sh) : 0, oy = sh ? rnd(-sh, sh) * 0.6 : 0;
  ctx.save(); ctx.translate(ox, oy);
  const camX = G.camX;
  drawBackground(camX);
  for (const g of G.npcs) { const sx = g.x - camX; if (sx > -40 && sx < W + 40) drawFighter(ctx, g, sx, GT - 10); }
  drawLights(camX);
  // тени
  for (const p of G.props) if (p.alive) drawShadow(p.x - camX, p.y, 0, p.halfW + 3);
  for (const it of G.items) drawShadow(it.x - camX, it.y, it.z, 7);
  for (const e of G.ents) { if (e.state === 'dead' && e.st > 40) continue; const lying = e.state === 'down' || e.state === 'dead' || (e.state === 'getup' && e.st < 10); drawShadow(e.x - camX - (lying ? e.facing * 28 * e.look.scale : 0), e.y, e.state === 'lifted' ? 0 : e.z, (lying ? 30 : 13) * e.look.scale); }
  // следы-послеобразы
  for (const t of G.trails) { ctx.globalAlpha = t.life / 14; drawFighter(ctx, t, t.x - camX, GT + t.y - t.z, t.col); }
  ctx.globalAlpha = 1;
  // сортировка по глубине
  const list = [];
  for (const p of G.props) if (p.alive) list.push([p.y, 0, p]);
  for (const it of G.items) list.push([it.y - 0.2, 1, it]);
  for (const e of G.ents) list.push([e.y + (e.state === 'lifted' ? 0.6 : 0), 2, e]);
  for (const pr of G.projs) list.push([pr.y + 0.1, 3, pr]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, k, o] of list) { if (k === 0) drawProp(o, camX); else if (k === 1) drawItem(o, camX); else if (k === 2) drawEntity(o, camX); else drawProj(o, camX); }
  drawParticles(camX);
  // передний план: кусты
  for (let x = 160; x < G.level.len + 400; x += 560) {
    const sx = x - camX * 1.25 + G.level.len * 0.25 - 900; if (sx < -80 || sx > W + 80) continue;
    ctx.fillStyle = '#0d0a14'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(sx + i * 12 - 30, H - 4 + (i % 2) * 3, 14, 12, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // речевые пузыри
  for (const g of G.npcs) if (g.say) drawBubble(g.x - camX, GT - 10 - (g.state === 'sit' ? 62 : 80), g.say, '#fff3e0');
  for (const e of G.ents) if (e.say && e.alive) drawBubble(e.x - camX, GT + e.y - e.z - e.height - 10 - e.pose.lz * e.look.scale, e.say, e.isPlayer ? '#e8f4ff' : '#fff');
  ctx.restore();
  // освещение и виньетка
  ctx.fillStyle = G.level.tint; ctx.fillRect(0, 0, W, H);
  drawVignette(G.level.vig);
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${G.flash / 40})`; ctx.fillRect(0, 0, W, H); }
}
function drawParticles(camX) {
  for (const q of G.parts) {
    const sx = q.x - camX, sy = GT + q.y - q.z, a = q.life / q.max;
    if (q.type === 'spark') {
      const k = 1 - a, r = (q.big ? 18 : 11) * (0.5 + k);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(q.rot);
      ctx.strokeStyle = q.armor ? `rgba(150,200,255,${a})` : `rgba(255,230,120,${a})`; ctx.lineWidth = q.big ? 3 : 2;
      for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, rr = i % 2 ? r * 0.55 : r; ln(ctx, Math.cos(an) * r * 0.25, Math.sin(an) * r * 0.25, Math.cos(an) * rr, Math.sin(an) * rr); }
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(0, 0, r * 0.35 * a + 2, 0, 7); ctx.fill();
      if (q.big) { ctx.strokeStyle = `rgba(255,255,255,${a * 0.7})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, 7); ctx.stroke(); }
      ctx.restore();
    } else if (q.type === 'pix') { ctx.fillStyle = q.col; ctx.globalAlpha = a; ctx.fillRect(sx, sy, 2, 2); ctx.globalAlpha = 1; }
    else if (q.type === 'dust') { ctx.fillStyle = `rgba(200,180,200,${a * 0.45})`; ctx.beginPath(); ctx.arc(sx, sy, q.size, 0, 7); ctx.fill(); }
    else if (q.type === 'debris') { ctx.save(); ctx.translate(sx, sy); ctx.rotate(q.rot); ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = q.col; ctx.fillRect(-q.size / 2, -q.size / 2, q.size, q.size * 0.6); ctx.restore(); }
    else if (q.type === 'ring') { const k = 1 - a; ctx.strokeStyle = `rgba(255,220,160,${a})`; ctx.lineWidth = 3 * a + 1; ctx.beginPath(); ctx.ellipse(sx, GT + q.y, q.r * k, q.r * k * 0.25, 0, 0, 7); ctx.stroke(); }
    else if (q.type === 'text') {
      ctx.globalAlpha = Math.min(1, a * 2); ctx.font = `bold ${Math.round(10 * q.sc)}px Impact, "Arial Black", sans-serif`; ctx.textAlign = 'center';
      outlineText(q.txt, sx, sy, q.col); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }
  }
}
function drawBubble(x, y, txt, bg) {
  ctx.font = 'bold 8px "Trebuchet MS", Arial, sans-serif';
  const words = txt.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > 120 && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 10, h = lines.length * 9 + 6;
  const bx = clamp(x - w / 2, 4, W - w - 4), by = Math.max(4, y - h);
  ctx.fillStyle = bg; ctx.strokeStyle = '#120a16'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 4) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(clamp(x, bx + 6, bx + w - 6) - 3, by + h - 0.5); ctx.lineTo(clamp(x, bx + 6, bx + w - 6), by + h + 5); ctx.lineTo(clamp(x, bx + 6, bx + w - 6) + 3, by + h - 0.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a1020'; lines.forEach((l, i) => ctx.fillText(l, bx + 5, by + 10 + i * 9));
}

// ---------- HUD ----------
function outlineText(t, x, y, col, lw) { ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = lw || 3; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); }
function font(sz, f) { ctx.font = `${f || 'bold'} ${sz}px Impact, "Arial Black", sans-serif`; }
function bar(x, y, w, h, v, max, col, lag) {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d12'; ctx.fillRect(x, y, w, h);
  if (lag != null) { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x, y, w * clamp(lag / max, 0, 1), h); }
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
  ctx.fillStyle = g; ctx.fillRect(x, y, w * clamp(v / max, 0, 1), h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, y, w * clamp(v / max, 0, 1), 1);
}
function drawPortrait(ch, x, y, sz) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, sz, sz); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, '#3b1f5c'); g.addColorStop(1, '#a3416e'); ctx.fillStyle = g; ctx.fillRect(x, y, sz, sz);
  const look = prepLook(ch.look), s = look.scale;
  const dummy = { look, pose: mergePose(STANCE, ch.stance), facing: 1, flash: 0, glint: 0, anim: G.t };
  ctx.translate(x + sz / 2, y + sz * 0.5); ctx.scale(sz / 40 * 1.3 / s, sz / 40 * 1.3 / s);
  drawFighter(ctx, dummy, 0, 57 * s);
  ctx.restore();
  ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2; ctx.strokeRect(x, y, sz, sz);
}
let lagHp = 100;
function drawHUD() {
  const p = G.player; if (!p) return;
  // панель игрока
  ctx.fillStyle = 'rgba(10,4,20,0.6)'; ctx.fillRect(6, 6, 236, 46);
  drawPortrait(p.ch, 10, 9, 40);
  font(12); outlineText(p.ch.name, 56, 20, '#ffe14a');
  lagHp = lagHp > p.hp ? Math.max(p.hp, lagHp - 0.6) : p.hp;
  bar(56, 25, 150, 9, p.hp, p.maxHp, p.hp / p.maxHp < 0.3 ? ['#ffb35a', '#e0502a'] :['#fff36a', '#e8a020'], lagHp);
  font(11); outlineText('×' + G.lives, 212, 34, '#fff');
  font(10, 'normal'); outlineText(String(G.score).padStart(7, '0'), 56, 47, '#fff');
  if (p.weapon) { font(8, 'normal'); const n = { pipe: 'ТРУБА', bat: 'БИТА', bottle: 'БУТЫЛКА', brick: 'КИРПИЧ' }[p.weapon.type]; outlineText(n, 130, 47, '#9ad0ff'); for (let i = 0; i < Math.min(9, p.weapon.uses); i++) { ctx.fillStyle = '#9ad0ff'; ctx.fillRect(176 + i * 5, 41, 3, 5); } }
  // враг
  const e = G.lastHit;
  if (e && G.lastHitT > 0 && e.isEnemy && !e.cfg.boss) {
    ctx.fillStyle = 'rgba(10,4,20,0.6)'; ctx.fillRect(W - 222, 6, 216, 30);
    font(10); outlineText(e.name.toUpperCase(), W - 216, 18, '#ff8aa0');
    bar(W - 216, 23, 200, 7, e.hp, e.maxHp, ['#ff6a6a', '#b01020']);
  }
  // комбо
  if (G.combo > 1) {
    const a = Math.min(1, G.comboT / 30);
    ctx.globalAlpha = a; ctx.save(); ctx.translate(W - 20, 72); ctx.transform(1, 0, -0.18, 1, 0, 0);
    const pulse = 1 + Math.max(0, (G.comboT - 140) / 10) * 0.25;
    ctx.scale(pulse, pulse); font(26); ctx.textAlign = 'right';
    const g = ctx.createLinearGradient(0, -24, 0, 0); g.addColorStop(0, '#fff6a0'); g.addColorStop(1, '#ff7a20');
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.strokeText(G.combo, -34, 0); ctx.fillStyle = g; ctx.fillText(G.combo, -34, 0);
    font(11); outlineText('HITS', 0, -2, '#fff');
    if (mult() > 1) { font(10); outlineText('×' + mult().toFixed(1), 0, 13, '#7dffea'); }
    ctx.restore(); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  // босс
  const boss = G.ents.find(e => e.isEnemy && e.cfg.boss && e.alive && e.state !== 'enter');
  if (boss) {
    const by = isTouch ? 56 : H - 34, bx = W / 2 - 210; // на телефоне снизу кнопки — полоса босса наверху
    ctx.fillStyle = 'rgba(10,4,20,0.7)'; ctx.fillRect(bx, by, 420, 28);
    font(10); outlineText(boss.name, bx + 6, by + 12, '#ff5a7a');
    font(8, 'normal'); outlineText('Фаза ' + boss.phase, bx + 370, by + 12, '#fff');
    bar(bx + 6, by + 17, 408, 8, boss.hp, boss.maxHp, ['#ff4a6a', '#90102a']);
  }
  // GO
  if (G.goT > 0) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(G.goT * 0.12);
    font(26); ctx.textAlign = 'right'; outlineText('ВПЕРЁД ▶', W - 16 + Math.sin(G.goT * 0.12) * 4, H / 2 - 10, '#ffe14a', 5); ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // интро уровня
  if (G.introT > 0) {
    const k = Math.min(1, G.introT / 30, (200 - G.introT) / 20);
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 118, W, 82);
    ctx.fillStyle = '#ff3a5a'; ctx.fillRect(0, 118, W, 3); ctx.fillRect(0, 197, W, 3);
    ctx.textAlign = 'center'; font(14); outlineText('УРОВЕНЬ ' + G.level.id, W / 2, 142, '#ffe14a');
    font(34); outlineText(G.level.name, W / 2, 176, '#fff', 6);
    font(9, 'normal'); outlineText(G.level.sub, W / 2, 192, '#ffd0e0');
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    if (!isTouch) { font(8, 'normal'); outlineText('WASD — движение · J удар · K сильный · L спец · ПРОБЕЛ прыжок · SHIFT уклон · E подобрать · ESC пауза', 20, H - 8, '#ddd'); }
    else { font(9, 'normal'); ctx.textAlign = 'center'; outlineText('Стик до упора — бег · подойди к врагу — захват', W / 2, 108, '#ddd'); ctx.textAlign = 'left'; }
  }
  if (G.bossBanner > 0 && G.bossBanner < 190) {
    const k = Math.min(1, G.bossBanner / 20, (190 - G.bossBanner) / 15);
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(120,0,20,0.55)'; ctx.fillRect(0, 60, W, 56);
    const bb = G.ents.find(e => e.isEnemy && e.cfg.boss && e.alive) || { cfg: { title: '' }, name: '' };
    ctx.textAlign = 'center'; font(9); outlineText(bb.cfg.title, W / 2, 76, '#ffe14a');
    font(28); outlineText(bb.name, W / 2, 104, '#fff', 6); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  if (G.endT > 30 && G.endT < 300) {
    ctx.textAlign = 'center'; font(44); const s = Math.min(1, (G.endT - 30) / 15);
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(s, s); outlineText('K.O.!', 0, 0, '#ffe14a', 8); ctx.restore(); ctx.textAlign = 'left';
  }
}

// ---------- МЕНЮ ----------
function menuBg() {
  const Ls = getLayers(0);
  G.menuCam = (G.menuCam + 0.5) % (LEVEL1.len - W);
  drawBackground(G.menuCam, Ls, LEVEL1); drawLights(G.menuCam, LEVEL1);
  ctx.fillStyle = 'rgba(10,4,25,0.55)'; ctx.fillRect(0, 0, W, H);
  drawVignette(0.6);
}
function toggleFullscreen() {
  const d = document.documentElement;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const rf = d.requestFullscreen || d.webkitRequestFullscreen; if (rf) { const p = rf.call(d, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { }); } }
  } catch (e) { }
}
function logo(y, s) {
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s); ctx.transform(1, 0, -0.15, 1, 0, 0); ctx.textAlign = 'center';
  font(18); outlineText('STREET OF', 0, -38, '#fff', 4);
  font(64); const g = ctx.createLinearGradient(0, -60, 0, 4);
  g.addColorStop(0, '#fff7c0'); g.addColorStop(0.45, '#ffb030'); g.addColorStop(0.5, '#e8451e'); g.addColorStop(1, '#7a0a28');
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 10; ctx.strokeText('ALMATY', 0, 6);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeText('ALMATY', 0, 6); ctx.fillStyle = g; ctx.fillText('ALMATY', 0, 6);
  ctx.restore(); ctx.textAlign = 'left';
}
function menuList(items, x, y, gap) {
  items.forEach((it, i) => {
    const on = G.sel === i, t = it.label;
    font(on ? 17 : 14); ctx.textAlign = 'center';
    const w = ctx.measureText(t).width + 30;
    if (on) { ctx.fillStyle = 'rgba(255,58,90,0.75)'; ctx.beginPath(); ctx.moveTo(x - w / 2, y + i * gap - 15); ctx.lineTo(x + w / 2 + 6, y + i * gap - 15); ctx.lineTo(x + w / 2, y + i * gap + 5); ctx.lineTo(x - w / 2 - 6, y + i * gap + 5); ctx.fill(); }
    outlineText(t, x, y + i * gap, it.dis ? '#777' : on ? '#fff' : '#ffd8a0', 4);
    G.hot.push({ x: x - w / 2, y: y + i * gap - 16, w, h: 22, f: () => { if (G.sel === i) it.act(); else { G.sel = i; SFX.play('move'); } } });
  });
  ctx.textAlign = 'left';
}
function navList(items) {
  if (Input.hit('up')) { G.sel = (G.sel + items.length - 1) % items.length; SFX.play('move'); }
  if (Input.hit('down')) { G.sel = (G.sel + 1) % items.length; SFX.play('move'); }
  if (Input.hit('start') || Input.hit('atk')) { const it = items[G.sel]; if (it && !it.dis) { SFX.play('select'); it.act(); } }
}
function titleItems() {
  return [
    { label: 'НАЧАТЬ ИГРУ', act: () => { G.mode = 'chars'; G.charSel = Math.min(Save.d.char || 0, CHARS.length - 1); G.nextLevel = 0; initDemo(); } },
    { label: 'ВЫБОР УРОВНЯ', act: () => { G.mode = 'levels'; G.lvlSel = Math.min(4, Save.d.unlocked - 1); } },
    { label: 'УПРАВЛЕНИЕ', act: () => { G.mode = 'controls'; } },
    { label: 'ПОЛНЫЙ ЭКРАН', act: toggleFullscreen },
    { label: 'ЗВУК: ' + (Save.d.sound ? 'ВКЛ' : 'ВЫКЛ'), act: () => { Save.d.sound = !Save.d.sound; SFX.setMuted(!Save.d.sound); Save.save(); } }
  ];
}
function charGo(i) { SFX.play('select'); Save.d.char = i; Save.save(); startLevel(i, G.nextLevel || 0); }
function initDemo() { G.demo = CHARS.map((c, i) => { const p = new Player(c, 0, 0); p.demoT = 40 + i * 30; return p; }); }
function demoTick(p, active) {
  p.timers();
  if (p.state === 'attack') { if (p.tickAttack([])) { if (p.comboIdx >= 0 && p.comboIdx < p.combo.length - 1) { p.comboIdx++; p.startAttack(p.combo[p.comboIdx]); } else { p.comboIdx = -1; p.setState('idle'); p.demoT = 90; } } }
  else if (active && --p.demoT <= 0) { p.comboIdx = 0; p.startAttack(p.combo[0]); }
  p.updatePose();
}

function updateMenus() {
  G.t++;
  updateParticles();
  switch (G.mode) {
    case 'title': navList(titleItems()); break;
    case 'controls': if (Input.hit('start') || Input.hit('atk') || Input.hit('pause') || Input.hit('heavy')) { G.mode = 'title'; G.sel = 2; SFX.play('move'); } break;
    case 'levels':
      if (Input.hit('left')) { G.lvlSel = (G.lvlSel + 4) % 5; SFX.play('move'); }
      if (Input.hit('right')) { G.lvlSel = (G.lvlSel + 1) % 5; SFX.play('move'); }
      if (Input.hit('start') || Input.hit('atk')) chooseLevel(G.lvlSel);
      if (Input.hit('pause') || Input.hit('heavy')) { G.mode = 'title'; G.sel = 1; }
      break;
    case 'chars':
      if (Input.hit('left')) { G.charSel = (G.charSel + CHARS.length - 1) % CHARS.length; SFX.play('move'); }
      if (Input.hit('right')) { G.charSel = (G.charSel + 1) % CHARS.length; SFX.play('move'); }
      if (Input.hit('start') || Input.hit('atk')) charGo(G.charSel);
      if (Input.hit('pause') || Input.hit('heavy')) { G.mode = 'title'; G.sel = 0; }
      G.demo.forEach((p, i) => demoTick(p, i === G.charSel));
      break;
    case 'pause': navList(pauseItems()); if (Input.hit('pause')) G.mode = 'play'; break;
    case 'gameover': navList(goItems()); break;
    case 'win': G.winT++; navList(winItems()); break;
  }
}
function chooseLevel(i) {
  if (i < Save.d.unlocked) { SFX.play('select'); G.mode = 'chars'; G.nextLevel = i; G.charSel = Math.min(Save.d.char || 0, CHARS.length - 1); initDemo(); }
  else { SFX.play('armor'); G.lockMsgT = 90; }
}
function pauseItems() { return [{ label: 'ПРОДОЛЖИТЬ', act: () => { G.mode = 'play'; } }, { label: 'ЗАНОВО', act: () => startLevel(G.charIdx, G.levelIdx) }, { label: 'В ГЛАВНОЕ МЕНЮ', act: toTitle }]; }
function goItems() { return [{ label: 'ПОПРОБОВАТЬ СНОВА', act: () => startLevel(G.charIdx, G.levelIdx) }, { label: 'В ГЛАВНОЕ МЕНЮ', act: toTitle }]; }
function winItems() {
  const it = [];
  if (G.levelIdx < 4) it.push({ label: 'СЛЕДУЮЩИЙ УРОВЕНЬ ▶', act: () => startLevel(G.charIdx, G.levelIdx + 1, true) });
  it.push({ label: 'ЕЩЁ РАЗ', act: () => startLevel(G.charIdx, G.levelIdx) }, { label: 'В ГЛАВНОЕ МЕНЮ', act: toTitle });
  return it;
}
function toTitle() { G.mode = 'title'; G.sel = 0; SFX.music('title'); SFX.ambient(false); }

function renderMenus() {
  switch (G.mode) {
    case 'title': {
      menuBg(); logo(112, 1 + Math.sin(G.t * 0.05) * 0.015);
      font(10, 'normal'); ctx.textAlign = 'center'; outlineText('Город яблок погрузился в хаос. Пора наводить порядок.', W / 2, 140, '#ffd0e0');
      menuList(titleItems(), W / 2, 176, 27);
      font(8, 'normal'); outlineText('РЕКОРД: ' + Math.max(...Save.d.best) + '   ·   открыто уровней: ' + Save.d.unlocked + ' из 5   ·   F — полный экран', W / 2, H - 10, '#aaa');
      ctx.textAlign = 'left'; break;
    }
    case 'controls': {
      menuBg(); ctx.textAlign = 'center'; font(24); outlineText('УПРАВЛЕНИЕ', W / 2, 46, '#ffe14a', 5);
      const rows = [['A / D, W / S', 'движение (двойное нажатие — бег)'], ['J', 'удар — нажимай подряд для комбо'], ['K', 'сильный удар / добивание комбо / бросок предмета'], ['L', 'спецприём (тратит немного здоровья)'], ['ПРОБЕЛ', 'прыжок; в воздухе J — удар ногой, K — пике'], ['SHIFT', 'уклонение (неуязвимость)'], ['E', 'подобрать еду / оружие, выбросить оружие'], ['Подойти к врагу', 'захват: J — колено, K — бросок, ← → разворот'], ['ESC / P', 'пауза']];
      rows.forEach((r, i) => { font(11); ctx.textAlign = 'right'; outlineText(r[0], W / 2 - 70, 82 + i * 26, '#ffd8a0'); ctx.textAlign = 'left'; font(10, 'normal'); outlineText(r[1], W / 2 - 54, 82 + i * 26, '#fff'); });
      ctx.textAlign = 'center'; font(9, 'normal'); outlineText('ENTER — назад', W / 2, H - 12, '#aaa'); ctx.textAlign = 'left';
      G.hot.push({ x: 0, y: 0, w: W, h: H, f: () => { G.mode = 'title'; G.sel = 2; } });
      break;
    }
    case 'levels': {
      menuBg(); ctx.textAlign = 'center'; font(24); outlineText('ВЫБОР УРОВНЯ', W / 2, 46, '#ffe14a', 5);
      for (let i = 0; i < 5; i++) {
        const L = LEVELS[i], w = 110, x = W / 2 - 300 + i * 120, y = 80, h = 180, on = G.lvlSel === i, open = i < Save.d.unlocked;
        ctx.fillStyle = on ? 'rgba(255,58,90,0.5)' : 'rgba(10,4,20,0.7)'; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = on ? '#ffe14a' : '#555'; ctx.lineWidth = on ? 3 : 1.5; ctx.strokeRect(x, y, w, h);
        // карточка-заставка уровня
        const g = ctx.createLinearGradient(0, y + 6, 0, y + 86); g.addColorStop(0, L.card[0]); g.addColorStop(1, L.card[1]);
        ctx.fillStyle = g; ctx.fillRect(x + 6, y + 6, w - 12, 80);
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; for (let b = 0; b < 6; b++) { const bh = 20 + ((b * 37 + i * 13) % 40); ctx.fillRect(x + 8 + b * 16, y + 86 - bh, 13, bh); }
        if (!open) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 6, y + 6, w - 12, 80); font(12); outlineText('ЗАКРЫТО', x + w / 2, y + 50, '#aaa'); }
        font(10); outlineText('УРОВЕНЬ ' + (i + 1), x + w / 2, y + 104, '#ffe14a');
        font(L.name.length > 14 ? 8 : 9); outlineText(L.name, x + w / 2, y + 120, '#fff');
        font(8, 'normal'); outlineText(open ? 'РЕКОРД: ' + (Save.d.best[i] || 0) : 'пройди уровень ' + i, x + w / 2, y + 140, open ? '#9f9' : '#f88');
        const bossName = ETYPES[['boss', 'boss2', 'boss3', 'boss4', 'boss5'][i]].names[0];
        font(7, 'normal'); outlineText('Босс: ' + (open ? bossName : '???'), x + w / 2, y + 158, '#ffb0c0');
        G.hot.push({ x, y, w, h, f: () => { if (G.lvlSel === i) chooseLevel(i); else { G.lvlSel = i; SFX.play('move'); } } });
      }
      if (G.lockMsgT > 0) { G.lockMsgT--; font(11); outlineText('Уровень закрыт — сначала пройди предыдущий', W / 2, 290, '#ff8aa0'); }
      font(9, 'normal'); outlineText('← → выбор · ENTER старт · ESC назад', W / 2, H - 12, '#aaa'); ctx.textAlign = 'left';
      break;
    }
    case 'chars': {
      menuBg(); ctx.textAlign = 'center'; font(24); outlineText('ВЫБОР БОЙЦА', W / 2, 40, '#ffe14a', 5);
      const n = CHARS.length, sp = Math.min(160, (W - 30) / n);
      if (G.nextLevel) { font(10, 'normal'); outlineText('Старт: уровень ' + (G.nextLevel + 1) + ' — ' + LEVELS[G.nextLevel].name, W / 2, 56, '#ffd0e0'); }
      CHARS.forEach((c, i) => {
        const x = W / 2 + (i - (n - 1) / 2) * sp, on = G.charSel === i;
        if (on) { const g = ctx.createRadialGradient(x, 190, 10, x, 190, 90); g.addColorStop(0, 'rgba(255,200,120,0.45)'); g.addColorStop(1, 'rgba(255,120,80,0)'); ctx.fillStyle = g; ctx.fillRect(x - 90, 70, 180, 190); }
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x, 222, 30, 6, 0, 0, 7); ctx.fill();
        const p = G.demo[i];
        if (p) { ctx.save(); ctx.translate(x, 222); ctx.scale(1.45, 1.45); if (!on) ctx.globalAlpha = 0.55; drawFighter(ctx, p, 0, 0); ctx.restore(); ctx.globalAlpha = 1; }
        font(on ? 18 : 14); outlineText(c.name, x, 246, on ? '#fff' : '#bbb', 4);
        font(8); outlineText(c.role, x, 259, '#ffe14a');
        ['СИЛА', 'СКОР.', 'КОМБО'].forEach((nm, k) => {
          font(7, 'normal'); ctx.textAlign = 'right'; outlineText(nm, x - 20, 278 + k * 11, '#ddd'); ctx.textAlign = 'left';
          for (let j = 0; j < 5; j++) { ctx.fillStyle = j < c.stats[k] ? '#ff4a6a' : '#3a2a3a'; ctx.fillRect(x - 16 + j * 9, 272 + k * 11, 7, 6); }
          ctx.textAlign = 'center';
        });
        G.hot.push({ x: x - sp / 2, y: 60, w: sp, h: 250, f: () => { if (G.charSel === i) charGo(i); else { G.charSel = i; SFX.play('move'); } } });
      });
      const c = CHARS[G.charSel];
      ctx.fillStyle = 'rgba(10,4,20,0.75)'; ctx.fillRect(40, 318, W - 80, 34);
      font(9, 'normal'); outlineText(c.desc, W / 2, 331, '#fff'); font(9); outlineText('СПЕЦ: ' + c.specName, W / 2, 345, '#7dffea');
      ctx.textAlign = 'left'; break;
    }
  }
}
function renderOverlay() {
  ctx.textAlign = 'center';
  if (G.mode === 'pause') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    font(34); outlineText('ПАУЗА', W / 2, 110, '#ffe14a', 6);
    menuList(pauseItems(), W / 2, 170, 32);
  } else if (G.mode === 'gameover') {
    ctx.fillStyle = 'rgba(40,0,10,0.72)'; ctx.fillRect(0, 0, W, H);
    font(42); outlineText('ИГРА ОКОНЧЕНА', W / 2, 110, '#ff4a5a', 7);
    font(11, 'normal'); outlineText('Бабушки на лавочке разочарованно качают головами.', W / 2, 138, '#ffd0e0');
    font(12); outlineText('ОЧКИ: ' + G.score, W / 2, 162, '#fff');
    menuList(goItems(), W / 2, 210, 32);
  } else if (G.mode === 'win') {
    ctx.fillStyle = 'rgba(10,4,30,0.78)'; ctx.fillRect(0, 0, W, H);
    const L = G.level;
    font(36); outlineText(L.winText, W / 2, 62, '#ffe14a', 6);
    const t = G.winT, secs = Math.floor(G.time / 60);
    const rank = G.maxCombo >= 40 && G.score > 40000 * L.id ? 'S' : G.score > 30000 * L.id ? 'A' : G.score > 20000 * L.id ? 'B' : 'C';
    const rows = [['ОЧКИ', G.score], ['МАКС. КОМБО', G.maxCombo], ['ПОБЕЖДЕНО', G.kills], ['ВРЕМЯ', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['РЕКОРД', Save.d.best[L.id - 1]]];
    rows.forEach((r, i) => { if (t > 15 + i * 12) { font(13); ctx.textAlign = 'right'; outlineText(r[0], W / 2 - 10, 96 + i * 21, '#ffd8a0'); ctx.textAlign = 'left'; outlineText(String(r[1]), W / 2 + 10, 96 + i * 21, '#fff'); ctx.textAlign = 'center'; } });
    if (t > 90) { font(60); outlineText(rank, W / 2 + 190, 160, rank === 'S' ? '#ffe14a' : '#7dffea', 8); font(9); outlineText('РАНГ', W / 2 + 190, 102, '#fff'); }
    font(9, 'normal');
    if (L.final) { outlineText('Барон повержен. Бабушки по всему городу одобрительно кивают.', W / 2, 212, '#ffb0c0'); outlineText('Спасибо за игру!', W / 2, 224, '#ffe14a'); }
    else outlineText('Открыт уровень ' + (L.id + 1) + ': «' + LEVELS[L.id].name + '». Очки и жизни переносятся.', W / 2, 218, '#ffb0c0');
    menuList(winItems(), W / 2, 252, 26);
  }
  ctx.textAlign = 'left';
}

// ---------- сенсорное управление ----------
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
function setupTouch() {
  const T = document.getElementById('touch'); if (!isTouch) return; T.classList.add('on');
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let sid = null; const dirs = { left: false, right: false, up: false, down: false };
  const setDir = (d, v) => { if (dirs[d] !== v) { dirs[d] = v; v ? Input.press(d) : Input.release(d); } };
  const moveStick = e => {
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(${dx * 60}%, ${dy * 60}%)`;
    setDir('left', dx < -0.35); setDir('right', dx > 0.35); setDir('up', dy < -0.4); setDir('down', dy > 0.4);
    Input.down.run = Math.abs(dx) > 0.88; // стик до упора — бег
  };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); moveStick(e); SFX.resume(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) moveStick(e); });
  const end = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; ['left', 'right', 'up', 'down'].forEach(d => setDir(d, false)); Input.down.run = false; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  document.querySelectorAll('.btn').forEach(b => {
    const a = b.dataset.a;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('dn'); Input.press(a); SFX.resume(); });
    const up = () => { b.classList.remove('dn'); Input.release(a); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
  // полноэкранный режим и горизонтальная ориентация при первом касании
  const goFull = () => {
    const d = document.documentElement, rf = d.requestFullscreen || d.webkitRequestFullscreen;
    if (rf && !document.fullscreenElement && !document.webkitFullscreenElement) {
      try { const pr = rf.call(d, { navigationUI: 'hide' }); if (pr && pr.then) pr.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } catch (e) { }
    }
  };
  document.addEventListener('pointerup', goFull, { once: true });
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  setInterval(() => T.classList.toggle('play', G.mode === 'play'), 100);
}
cv.addEventListener('pointerdown', e => {
  SFX.resume();
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
  for (const h of G.hot) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.f(); break; }
});
function fit() {
  // экран во всё окно: высота мира фиксирована (360), ширина подстраивается под пропорции экрана
  W = clamp(Math.round(H * innerWidth / innerHeight), W_MIN, W_MAX);
  if (G.mode === 'play' && G.level) G.camX = clamp(G.camX, 0, Math.max(0, G.level.len - W));
  // рисуем в реальном разрешении экрана (с учётом devicePixelRatio)
  const s = Math.min(innerWidth / W, innerHeight / H), cw = Math.round(W * s), ch = Math.round(H * s);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  // на телефонах ограничиваем разрешение ради стабильных 60 FPS и памяти
  RS = Math.min(isTouch ? 2.5 : 4, cw * (window.devicePixelRatio || 1) / W);
  cv.width = Math.round(W * RS); cv.height = Math.round(H * RS);
  if (!G.layers) LS = clamp(Math.ceil(RS), 1, isTouch ? 2 : 3);
}
addEventListener('resize', fit);
document.addEventListener('fullscreenchange', () => setTimeout(fit, 50));

// ---------- цикл ----------
let last = performance.now(), acc = 0, musicStarted = false;
function update() {
  if (!musicStarted && SFX && G.mode === 'title') { SFX.music('title'); musicStarted = true; }
  if (Input.hit('full')) toggleFullscreen();
  if (G.mode === 'play') updatePlay(); else updateMenus();
  Input.clear();
}
function render() {
  G.hot = [];
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (G.mode === 'play' || G.mode === 'pause' || G.mode === 'gameover' || G.mode === 'win') {
    drawWorld(); if (G.mode === 'play') drawHUD(); renderOverlay();
  } else renderMenus();
}
function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  const ts = G.slowT > 0 ? 0.3 : 1;
  acc += dt * ts;
  const step = 1000 / 60; let n = 0;
  while (acc >= step && n < 4) { update(); acc -= step; n++; if (G.slowT > 0) G.slowT--; }
  if (n === 4) acc = 0;
  render();
  requestAnimationFrame(frame);
}
Save.load(); SFX.setMuted(!Save.d.sound);
setupTouch(); fit();
document.addEventListener('pointerdown', () => { SFX.resume(); if (!musicStarted && G.mode === 'title') { SFX.music('title'); musicStarted = true; } }, { once: false });
requestAnimationFrame(frame);
