'use strict';
// ===== Скелетная анимация персонажей (IK для рук и ног) =====
const OUT = '#120a16';
const RIG = { thigh: 15, shin: 15, torso: 22, upper: 11.5, fore: 11.5, head: 7.2 };
// поза: hx/hy — положение таза (hy — высота над землёй), lean — наклон корпуса,
// ff/fb — передняя/задняя ступня [x, высота], hf/hb — кисти относительно плеча [x, вверх]
const STANCE = { hx: 0, hy: 27.5, lean: 5, ht: 0, ff: [6, 0], fb: [-7, 0], hf: [10, 4], hb: [6, 0], rot: 0, sx: 1, lz: 0 };

function clonePose(p) {
  return {
    hx: p.hx, hy: p.hy, lean: p.lean, ht: p.ht || 0,
    ff: [p.ff[0], p.ff[1]], fb: [p.fb[0], p.fb[1]], hf: [p.hf[0], p.hf[1]], hb: [p.hb[0], p.hb[1]],
    rot: p.rot || 0, sx: p.sx == null ? 1 : p.sx, lz: p.lz || 0
  };
}
function mergePose(base, part) {
  const p = clonePose(base);
  for (const k in part) { const v = part[k]; p[k] = Array.isArray(v) ? [v[0], v[1]] : v; }
  return p;
}
function lerpPose(a, b, t) {
  const l2 = (u, v) => [lerp(u[0], v[0], t), lerp(u[1], v[1], t)];
  return {
    hx: lerp(a.hx, b.hx, t), hy: lerp(a.hy, b.hy, t), lean: lerp(a.lean, b.lean, t), ht: lerp(a.ht, b.ht, t),
    ff: l2(a.ff, b.ff), fb: l2(a.fb, b.fb), hf: l2(a.hf, b.hf), hb: l2(a.hb, b.hb),
    rot: lerp(a.rot, b.rot, t), sx: lerp(a.sx, b.sx, t), lz: lerp(a.lz, b.lz, t)
  };
}
// проигрывание ключевых кадров: keys = [[pose, frames], ...]
function animPose(keys, t, from) {
  let acc = 0, prev = from;
  for (const [p, d] of keys) {
    if (t < acc + d) return lerpPose(prev, p, easeOut((t - acc) / d));
    acc += d; prev = p;
  }
  return prev;
}

function prepLook(L) {
  const o = Object.assign({
    scale: 1, slim: 1, bulk: 1, belly: 0, skin: '#c8946a', hair: '#1a1210', hairStyle: 'short', beard: null,
    cap: null, capColor: '#2a2a2a', top: '#c33', topStyle: 'tshirt', accent: null, under: '#e8e4dc',
    pants: '#334', pantsStripe: null, shoes: '#eee', sleeves: 'long', chain: false, female: false
  }, L);
  o.c = {
    skin: o.skin, skinD: shade(o.skin, -0.2), top: o.top, topD: shade(o.top, -0.28), topL: shade(o.top, 0.18),
    pants: o.pants, pantsD: shade(o.pants, -0.3), shoes: o.shoes, shoesD: shade(o.shoes, -0.3),
    hair: o.hair, under: o.under, accent: o.accent || '#fff', cap: o.capColor, pStripe: o.pantsStripe || '#fff'
  };
  return o;
}

function ik(ax, ay, tx, ty, l1, l2, bend) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy);
  const mx = l1 + l2 - 0.05;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
  if (d < 0.5) d = 0.5;
  const a = Math.atan2(dy, dx);
  const b = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = a + bend * b;
  return [ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1, ax + dx, ay + dy];
}
function ln(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

// f: {look, pose, facing, flash, glint, weapon}
function drawFighter(c, f, sx, sy, ov) {
  const L = f.look, P = f.pose, s = L.scale, fc = f.facing;
  const plain = !!ov || f.flash > 0;
  const col = k => ov || (f.flash > 0 ? '#ffffff' : L.c[k]);
  c.save();
  c.translate(sx, sy - (P.lz || 0) * s);
  c.scale(fc * (P.sx == null ? 1 : (Math.abs(P.sx) < 0.15 ? 0.15 * sgn(P.sx) : P.sx)), 1);
  if (P.rot) { c.translate(0, -5 * s); c.rotate(P.rot * D2R); c.translate(0, 5 * s); }
  c.lineCap = 'round'; c.lineJoin = 'round';

  const T = RIG.thigh * s, S = RIG.shin * s, TO = RIG.torso * s, U = RIG.upper * s, F = RIG.fore * s, HR = RIG.head * s;
  const la = P.lean * D2R, dX = Math.sin(la), dY = -Math.cos(la), pX = Math.cos(la), pY = Math.sin(la);
  const hipX = P.hx * s, hipY = -P.hy * s;
  const neckX = hipX + dX * TO, neckY = hipY + dY * TO;
  const shX = neckX - dX * 3 * s, shY = neckY - dY * 3 * s;
  const shF = [shX + pX * 1.5 * s, shY + pY * 1.5 * s], shB = [shX - pX * 1.8 * s, shY - pY * 1.8 * s];
  const footY = -2.4 * s;

  const drawLeg = (fx, fy, back) => {
    const hx = hipX + (back ? -1.5 : 1.5) * s * pX, hy = hipY;
    const k = ik(hx, hy, fx * s, -fy * s + footY, T, S, -1);
    let vx = k[2] - k[0], vy = k[3] - k[1]; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    const dx = vy, dy = -vx;
    const tw = 7 * s * L.slim, sw = 6 * s * L.slim, fw = 4.6 * s;
    const ax = k[2], ay = k[3];
    if (!ov) {
      c.strokeStyle = OUT;
      c.lineWidth = tw + 2.4; ln(c, hx, hy, k[0], k[1]);
      c.lineWidth = sw + 2.4; ln(c, k[0], k[1], ax, ay);
      c.lineWidth = fw + 2.4; ln(c, ax - dx * 1.5 * s, ay - dy * 1.5 * s, ax + dx * 5.5 * s, ay + dy * 5.5 * s);
    }
    c.strokeStyle = col(back ? 'pantsD' : 'pants');
    c.lineWidth = tw; ln(c, hx, hy, k[0], k[1]);
    c.lineWidth = sw; ln(c, k[0], k[1], ax, ay);
    c.strokeStyle = col(back ? 'shoesD' : 'shoes');
    c.lineWidth = fw; ln(c, ax - dx * 1.5 * s, ay - dy * 1.5 * s, ax + dx * 5.5 * s, ay + dy * 5.5 * s);
    if (!plain) {
      if (L.pantsStripe) { c.strokeStyle = L.c.pStripe; c.lineWidth = 1.2 * s; ln(c, hx, hy, k[0], k[1]); ln(c, k[0], k[1], ax - vx * 2, ay - vy * 2); }
      // подошва
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.2 * s;
      ln(c, ax - dx * 1.5 * s + vx * 2 * s, ay - dy * 1.5 * s + vy * 2 * s, ax + dx * 5.5 * s + vx * 2 * s, ay + dy * 5.5 * s + vy * 2 * s);
    }
  };
  const drawArm = (sh, h, back) => {
    const tx = sh[0] + h[0] * s, ty = sh[1] - h[1] * s;
    const k = ik(sh[0], sh[1], tx, ty, U, F, 1);
    const uw = 5.8 * s * L.slim, fw = 5 * s * L.slim;
    const upC = L.sleeves === 'none' ? (back ? 'skinD' : 'skin') : (back ? 'topD' : 'top');
    const foC = L.sleeves === 'long' ? (back ? 'topD' : 'top') : (back ? 'skinD' : 'skin');
    if (!ov) {
      c.strokeStyle = OUT; c.lineWidth = uw + 2.4; ln(c, sh[0], sh[1], k[0], k[1]);
      c.lineWidth = fw + 2.4; ln(c, k[0], k[1], k[2], k[3]);
    }
    c.strokeStyle = col(upC); c.lineWidth = uw; ln(c, sh[0], sh[1], k[0], k[1]);
    c.strokeStyle = col(foC); c.lineWidth = fw; ln(c, k[0], k[1], k[2], k[3]);
    if (!plain && L.topStyle === 'tracksuit') { c.strokeStyle = L.c.accent; c.lineWidth = 1.1 * s; ln(c, sh[0], sh[1] + 1, k[0], k[1]); ln(c, k[0], k[1], lerp(k[0], k[2], 0.75), lerp(k[1], k[3], 0.75)); }
    if (!plain && L.sleeves === 'long') { // манжета
      c.strokeStyle = L.topStyle === 'jacket' ? L.c.accent : L.c.topD; c.lineWidth = fw * 0.9;
      ln(c, lerp(k[0], k[2], 0.82), lerp(k[1], k[3], 0.82), lerp(k[0], k[2], 0.9), lerp(k[1], k[3], 0.9));
    }
    // weapon
    if (!back && f.weapon) drawWeaponInHand(c, f.weapon, k, s, plain ? col('top') : null);
    else if (!back && L.handItem && !ov) drawWeaponInHand(c, { type: L.handItem }, k, s, f.flash > 0 ? '#fff' : null);
    // кулак
    c.fillStyle = col(back ? 'skinD' : 'skin');
    c.beginPath(); c.arc(k[2], k[3], 3.2 * s, 0, Math.PI * 2);
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke(); }
    c.fill();
  };

  // --- порядок отрисовки ---
  drawArm(shB, P.hb, true);
  if (L.backpack) { // короб курьера за спиной
    c.save(); c.translate(lerp(hipX, neckX, 0.55) - pX * 9 * s, lerp(hipY, neckY, 0.55) - pY * 9 * s); c.rotate(la);
    c.fillStyle = ov || (f.flash > 0 ? '#fff' : L.backpack); c.fillRect(-6 * s, -10 * s, 12 * s, 20 * s);
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(-6 * s, -10 * s, 12 * s, 20 * s); }
    if (!plain) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-6 * s, -10 * s, 4 * s, 20 * s); c.fillStyle = '#222'; c.font = `bold ${5 * s}px sans-serif`; c.save(); c.rotate(-Math.PI / 2); c.fillText('ЕДА', -5 * s, 1 * s); c.restore(); }
    c.restore();
  }
  drawLeg(P.fb[0], P.fb[1], true);
  // таз
  c.fillStyle = col('pants'); c.beginPath(); c.arc(hipX, hipY, 5.2 * s * L.bulk, 0, Math.PI * 2);
  if (!ov) { c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke(); } c.fill();
  drawLeg(P.ff[0], P.ff[1], false);
  // шея
  if (!ov) { c.strokeStyle = OUT; c.lineWidth = 5.5 * s; ln(c, shX, shY, neckX + dX * 2 * s, neckY + dY * 2 * s); }
  c.strokeStyle = col('skin'); c.lineWidth = 3.6 * s; ln(c, shX, shY, neckX + dX * 2 * s, neckY + dY * 2 * s);
  // торс
  const bw = L.bulk, ww = (L.female ? 4.6 : 5.4) * s * bw, sw = 6.8 * s * bw;
  const tTop = [neckX - dX * 1 * s, neckY - dY * 1 * s];
  c.beginPath();
  c.moveTo(hipX + pX * ww, hipY + pY * ww);
  c.quadraticCurveTo(hipX + pX * (ww + 1.5 * s) + dX * TO * 0.5, hipY + pY * (ww + 1.5 * s) + dY * TO * 0.5, tTop[0] + pX * sw, tTop[1] + pY * sw);
  c.quadraticCurveTo(tTop[0] + dX * 3 * s, tTop[1] + dY * 3 * s, tTop[0] - pX * sw, tTop[1] - pY * sw);
  c.quadraticCurveTo(hipX - pX * (ww + 1 * s) + dX * TO * 0.5, hipY - pY * (ww + 1 * s) + dY * TO * 0.5, hipX - pX * ww, hipY - pY * ww);
  c.closePath();
  if (!ov) { c.strokeStyle = OUT; c.lineWidth = 2.4; c.stroke(); }
  c.fillStyle = col('top'); c.fill();
  if (!plain) {
    // светотень корпуса
    c.save(); c.clip();
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.moveTo(hipX - pX * ww * 1.6, hipY - pY * ww * 1.6); c.lineTo(tTop[0] - pX * sw * 1.6, tTop[1] - pY * sw * 1.6);
    c.lineTo(tTop[0] - pX * sw * 0.2, tTop[1] - pY * sw * 0.2); c.lineTo(hipX - pX * ww * 0.3, hipY - pY * ww * 0.3); c.fill();
    if (L.topStyle === 'jacket' || L.topStyle === 'coat') {
      c.fillStyle = L.c.under;
      c.beginPath(); c.moveTo(hipX + pX * ww * 0.9, hipY + pY * ww * 0.9); c.lineTo(tTop[0] + pX * sw * 0.95, tTop[1] + pY * sw * 0.95);
      c.lineTo(tTop[0] + pX * sw * 0.45, tTop[1] + pY * sw * 0.45); c.lineTo(hipX + pX * ww * 0.55, hipY + pY * ww * 0.55); c.fill();
      c.strokeStyle = L.c.topL; c.lineWidth = 1.2; ln(c, hipX + pX * ww * 0.5, hipY + pY * ww * 0.5, tTop[0] + pX * sw * 0.4, tTop[1] + pY * sw * 0.4);
    }
    if (L.topStyle === 'tracksuit') {
      c.strokeStyle = L.c.accent; c.lineWidth = 1.1;
      ln(c, hipX + pX * ww * 0.85, hipY + pY * ww * 0.85, tTop[0] + pX * sw * 0.85, tTop[1] + pY * sw * 0.85);
      c.strokeStyle = 'rgba(255,255,255,0.35)'; ln(c, tTop[0] + pX * sw * 0.6, tTop[1] + pY * sw * 0.6, tTop[0] + pX * sw * 0.2 + dX * -6 * s, tTop[1] + pY * sw * 0.2 + dY * -6 * s);
    }
    if (L.topStyle === 'tank') {
      c.fillStyle = L.c.skin; c.beginPath(); c.arc(tTop[0] + pX * sw * 0.5, tTop[1] + pY * sw * 0.5, 3.5 * s, 0, Math.PI * 2); c.fill();
    }
    if (L.topStyle === 'hoodie') {
      c.strokeStyle = L.c.topD; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(hipX + pX * ww * 0.9 + dX * 4 * s, hipY + pY * ww * 0.9 + dY * 4 * s); c.lineTo(hipX + pX * ww * 0.1 + dX * 9 * s, hipY + pY * ww * 0.1 + dY * 9 * s); c.stroke();
    }
    c.restore();
    // ремень
    c.strokeStyle = '#1a1414'; c.lineWidth = 2 * s;
    ln(c, hipX - pX * ww, hipY - pY * ww + 1, hipX + pX * ww, hipY + pY * ww + 1);
  }
  // живот
  if (L.belly > 0) {
    const bx = hipX + dX * TO * 0.38 + pX * ww * 0.75, by = hipY + dY * TO * 0.38 + pY * ww * 0.75;
    c.beginPath(); c.ellipse(bx, by, (3 + 4 * L.belly) * s, 6.5 * s, la, 0, Math.PI * 2);
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = 2.2; c.stroke(); }
    c.fillStyle = col(L.topStyle === 'coat' ? 'under' : 'top'); c.fill();
  }
  if (L.chain && !plain) {
    c.strokeStyle = '#f1c232'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(tTop[0] + pX * 2 * s, tTop[1] + pY * 2 * s + 3 * s, 4 * s, 0.2, 2.6); c.stroke();
  }
  // голова
  drawHead(c, f, neckX + dX * (HR * 0.95), neckY + dY * (HR * 0.95), HR, (P.ht + P.lean * 0.3) * D2R, plain, col, ov);
  drawArm(shF, P.hf, false);
  c.restore();
}

function drawWeaponInHand(c, w, k, s, plainCol) {
  let vx = k[2] - k[0], vy = k[3] - k[1]; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
  const a = -55 * D2R, wx = vx * Math.cos(a) - vy * Math.sin(a), wy = vx * Math.sin(a) + vy * Math.cos(a);
  const hx = k[2], hy = k[3];
  drawWeaponShape(c, w.type, hx - wx * 4 * s, hy - wy * 4 * s, Math.atan2(wy, wx), s, plainCol);
}
// оружие нарисовано вдоль оси x от точки хвата
function drawWeaponShape(c, type, x, y, ang, s, plainCol) {
  c.save(); c.translate(x, y); c.rotate(ang); c.lineCap = 'round';
  const o = (w, col, x1, x2) => { c.strokeStyle = OUT; c.lineWidth = w + 2.2; ln(c, x1, 0, x2, 0); c.strokeStyle = plainCol || col; c.lineWidth = w; ln(c, x1, 0, x2, 0); };
  if (type === 'pipe') { o(3 * s, '#8a9099', 0, 28 * s); if (!plainCol) { c.strokeStyle = '#c9d0d8'; c.lineWidth = 1; ln(c, 2, -0.8, 26 * s, -0.8); } }
  else if (type === 'bat') {
    c.strokeStyle = OUT; c.lineWidth = 2.2; c.fillStyle = plainCol || '#b07a3e';
    c.beginPath(); c.moveTo(0, -1.6 * s); c.lineTo(30 * s, -3.4 * s); c.quadraticCurveTo(33 * s, 0, 30 * s, 3.4 * s); c.lineTo(0, 1.6 * s); c.closePath(); c.stroke(); c.fill();
    if (!plainCol) { c.fillStyle = '#222'; c.fillRect(-1, -2 * s, 5 * s, 4 * s); }
  } else if (type === 'bottle') {
    c.strokeStyle = OUT; c.lineWidth = 2; c.fillStyle = plainCol || '#2e8b4a';
    c.beginPath(); c.moveTo(2 * s, -1.2 * s); c.lineTo(7 * s, -1.2 * s); c.lineTo(9 * s, -3 * s); c.lineTo(17 * s, -3 * s); c.lineTo(17 * s, 3 * s); c.lineTo(9 * s, 3 * s); c.lineTo(7 * s, 1.2 * s); c.lineTo(2 * s, 1.2 * s); c.closePath(); c.stroke(); c.fill();
    if (!plainCol) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(10 * s, -2.2 * s, 6 * s, 1); c.fillStyle = '#e9d38a'; c.fillRect(11 * s, -1 * s, 4 * s, 3 * s); }
  } else if (type === 'slipper') {
    c.fillStyle = plainCol || '#e8507a'; c.strokeStyle = OUT; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(9 * s, 0, 9 * s, 3.6 * s, 0, 0, 7); c.stroke(); c.fill();
    if (!plainCol) { c.fillStyle = '#ffd23a'; c.fillRect(5 * s, -3.6 * s, 6 * s, 2 * s); }
  } else if (type === 'guitar') {
    c.fillStyle = plainCol || '#b8702a'; c.strokeStyle = OUT; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(-4 * s, 4 * s, 9 * s, 7 * s, 0.5, 0, 7); c.stroke(); c.fill();
    c.strokeStyle = '#3a2010'; c.lineWidth = 2.4; ln(c, -2 * s, 2 * s, 22 * s, -10 * s);
    if (!plainCol) { c.fillStyle = '#1a0e06'; c.beginPath(); c.arc(-3 * s, 3 * s, 2.2 * s, 0, 7); c.fill(); }
  } else if (type === 'brick') {
    c.fillStyle = plainCol || '#a3442e'; c.strokeStyle = OUT; c.lineWidth = 2; c.fillRect(-5 * s, -3 * s, 10 * s, 6 * s); c.strokeRect(-5 * s, -3 * s, 10 * s, 6 * s);
  }
  c.restore();
}

function drawHead(c, f, x, y, R, tilt, plain, col, ov) {
  const L = f.look;
  c.save(); c.translate(x, y); c.rotate(tilt);
  const lw = 2.2;
  // хвост / капюшон сзади
  if (L.hairStyle === 'ponytail') {
    const sw = Math.sin((f.anim || 0) * 0.15) * 2;
    c.beginPath(); c.moveTo(-R * 0.6, -R * 0.7);
    c.quadraticCurveTo(-R * 2.2, -R * 0.6 + sw, -R * 1.9 + sw, R * 1.4);
    c.quadraticCurveTo(-R * 1.3, R * 0.2, -R * 0.7, -R * 0.1); c.closePath();
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = col('hair'); c.fill();
  }
  if (L.cap === 'hood' || L.cap === 'scarf') {
    c.beginPath(); c.arc(-R * 0.15, -R * 0.1, R * 1.32, Math.PI * 0.45, Math.PI * 1.9);
    c.lineTo(R * 0.9, R * 0.5); c.closePath();
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = col(L.cap === 'scarf' ? 'cap' : 'topD'); c.fill();
    if (L.cap === 'scarf' && !plain) { c.fillStyle = 'rgba(255,230,120,0.7)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-R * 0.9 + i * R * 0.4, -R * 0.6 + (i % 2) * R * 0.5, 1.2, 0, 7); c.fill(); } }
  }
  // голова
  c.beginPath(); c.ellipse(0, 0, R * 0.95, R, 0, 0, Math.PI * 2);
  if (!ov) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
  c.fillStyle = col('skin'); c.fill();
  // челюсть/нос
  c.beginPath(); c.moveTo(R * 0.75, -R * 0.15); c.lineTo(R * 1.18, R * 0.15); c.lineTo(R * 0.8, R * 0.32); c.closePath();
  if (!ov) { c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke(); } c.fill();
  if (!plain) {
    // тень на затылке
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.arc(0, 0, R * 0.95, Math.PI * 0.55, Math.PI * 1.35); c.fill();
    // ухо
    c.fillStyle = L.c.skinD; c.beginPath(); c.ellipse(-R * 0.15, R * 0.1, R * 0.22, R * 0.3, 0, 0, Math.PI * 2); c.fill();
    // борода
    if (L.beard === 'full' || L.beard === 'stubble') {
      c.fillStyle = L.beard === 'full' ? L.c.hair : 'rgba(30,20,20,0.35)';
      c.beginPath(); c.moveTo(-R * 0.2, R * 0.2); c.quadraticCurveTo(0, R * 1.15, R * 0.75, R * 0.75); c.lineTo(R * 1.0, R * 0.3); c.lineTo(R * 0.55, R * 0.45); c.lineTo(R * 0.1, R * 0.15); c.closePath(); c.fill();
    }
    if (L.beard === 'mustache' || L.beard === 'full') {
      c.fillStyle = L.c.hair; c.fillRect(R * 0.45, R * 0.32, R * 0.6, R * 0.18);
    }
    // глаз и бровь
    const ey = -R * 0.12;
    c.fillStyle = '#fff'; c.fillRect(R * 0.38, ey - 1, R * 0.32, 2.2);
    c.fillStyle = L.eyes || '#140c0c'; c.fillRect(R * 0.52, ey - 1, 1.6, 2.2);
    c.strokeStyle = L.c.hair === '#e8e2d8' ? '#777' : '#1a1010'; c.lineWidth = 1.3;
    ln(c, R * 0.3, ey - 2.6, R * 0.85, ey - (f.angry ? 1.5 : 3));
    if (L.female) { c.strokeStyle = '#111'; c.lineWidth = 1; ln(c, R * 0.7, ey - 1.2, R * 0.86, ey - 2); }
    // рот
    c.strokeStyle = '#5a2a22'; c.lineWidth = 1;
    ln(c, R * 0.55, R * 0.58, R * 0.85, R * (f.mouth ? 0.66 : 0.55));
    if (L.goldTooth) { c.fillStyle = '#ffd23a'; c.fillRect(R * 0.62, R * 0.55, 1.5, 1.5); }
    if (f.glint > 0) { // вспышка в глазу перед атакой
      c.fillStyle = '#fff'; const g = 2 + (f.glint % 4);
      c.fillRect(R * 0.55 - g, ey - 0.5, g * 2, 1); c.fillRect(R * 0.55 - 0.5, ey - g, 1, g * 2);
    }
  }
  // волосы
  const hs = L.hairStyle;
  if (hs !== 'bald' && L.cap !== 'hood' && L.cap !== 'scarf' && L.cap !== 'helmet') {
    c.beginPath();
    if (hs === 'messy') {
      c.moveTo(-R * 0.95, R * 0.4);
      for (let i = 0; i <= 7; i++) { const a = Math.PI * (0.95 + i * 0.14); const rr = R * (i % 2 ? 1.35 : 1.05); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.lineTo(R * 0.4, -R * 0.45); c.lineTo(-R * 0.4, R * 0.5);
    } else {
      c.arc(0, 0, R + (hs === 'buzz' ? 0.3 : 1), Math.PI * 0.88, Math.PI * 1.97);
      c.lineTo(R * 0.4, -R * 0.42); c.quadraticCurveTo(-R * 0.1, -R * 0.2, -R * 0.45, R * 0.6);
    }
    c.closePath();
    if (!ov && hs !== 'buzz') { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = plain ? col('hair') : (hs === 'buzz' ? 'rgba(20,16,16,0.55)' : L.c.hair); c.fill();
    if (!plain && hs !== 'buzz') { c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, R * 0.7, Math.PI * 1.25, Math.PI * 1.6); c.stroke(); }
  }
  if (hs === 'bald' && !plain) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(-R * 0.1, -R * 0.6, R * 0.35, R * 0.18, -0.3, 0, Math.PI * 2); c.fill(); }
  if (L.cap === 'helmet') {
    c.beginPath(); c.arc(0, -R * 0.05, R * 1.2, Math.PI * 0.92, Math.PI * 2.08); c.closePath();
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = col('cap'); c.fill();
    if (!plain) { c.fillStyle = 'rgba(160,200,255,0.55)'; c.fillRect(R * 0.2, -R * 0.45, R * 1.0, R * 0.35); c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.arc(-R * 0.3, -R * 0.7, R * 0.25, 0, 7); c.fill(); }
  }
  // кепки
  if (L.cap === 'flat' || L.cap === 'cap') {
    c.beginPath();
    c.moveTo(-R * 1.05, -R * 0.05); c.quadraticCurveTo(-R * 0.9, -R * 1.25, R * 0.3, -R * 1.1);
    if (L.cap === 'flat') { c.quadraticCurveTo(R * 1.1, -R * 0.95, R * 1.45, -R * 0.45); c.lineTo(R * 0.6, -R * 0.4); }
    else { c.quadraticCurveTo(R * 0.9, -R * 0.9, R * 0.95, -R * 0.5); c.lineTo(R * 1.75, -R * 0.42); c.lineTo(R * 1.7, -R * 0.28); c.lineTo(R * 0.6, -R * 0.3); }
    c.lineTo(-R * 1.05, -R * 0.05); c.closePath();
    if (!ov) { c.strokeStyle = OUT; c.lineWidth = lw; c.stroke(); }
    c.fillStyle = col('cap'); c.fill();
    if (!plain) { c.strokeStyle = 'rgba(255,255,255,0.15)'; c.lineWidth = 1; ln(c, -R * 0.6, -R * 0.75, R * 0.3, -R * 0.95); }
  }
  c.restore();
}
