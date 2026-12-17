'use strict';
// ===== Уровни 1–5: процедурные фоны, свет, NPC, волны =====
// холст в логических координатах, но с внутренним разрешением ×LS — для чёткости
function mkCanvas(w, h, sc) {
  sc = sc || LS;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * sc); c.height = Math.ceil(h * sc); c.lw = w; c.lh = h;
  const x = c.getContext('2d'); x.scale(sc, sc); x.imageSmoothingQuality = 'high';
  return c;
}
const parW = (L, f) => Math.ceil((L.len - W_MIN) * f + W_MAX + 40);
const SKYW = W_MAX + 260;

// ---------- общие рисовальные помощники ----------
function rngKit(seed) {
  const R = mulberry(seed);
  return { R, r: (a, b) => a + R() * (b - a), ri: (a, b) => Math.floor(a + R() * (b - a + 1)), pk: a => a[Math.floor(R() * a.length)] };
}
function skyGrad(c, w, h, stops) { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([p, col]) => g.addColorStop(p, col)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
function stars(c, w, n, maxY, k) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(255,255,255,${k.r(0.2, 0.9)})`; c.fillRect(k.ri(0, w), k.ri(0, maxY), 1, 1); } }
function ridge(c, w, base, amp, col, snow, seed) {
  const pts = [], RR = mulberry(seed);
  let x = -10; while (x < w + 20) { pts.push([x, base - amp * (0.35 + RR() * 0.65)]); x += 18 + RR() * 34; }
  c.fillStyle = col; c.beginPath(); c.moveTo(-10, GT); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(w + 20, GT); c.fill();
  if (snow) {
    c.fillStyle = snow;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i]; if (p[1] > base - amp * 0.6) continue;
      const a = pts[i - 1], b = pts[i + 1];
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(lerp(p[0], b[0], 0.35), lerp(p[1], b[1], 0.35) + 3); c.lineTo(p[0] + 2, p[1] + 9);
      c.lineTo(lerp(p[0], a[0], 0.3), lerp(p[1], a[1], 0.3) + 4); c.closePath(); c.fill();
    }
  }
}
function moon(c, x, y, r) {
  const g = c.createRadialGradient(x, y, r * 0.5, x, y, r * 4); g.addColorStop(0, 'rgba(220,230,255,0.35)'); g.addColorStop(1, 'rgba(220,230,255,0)');
  c.fillStyle = g; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  c.fillStyle = '#f2f0e6'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.08)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.2, r * 0.25, 0, 7); c.arc(x + r * 0.35, y + r * 0.3, r * 0.18, 0, 7); c.fill();
}
function kokTobe(c, x, base, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x - 86, base); c.quadraticCurveTo(x, base - 55, x + 94, base); c.fill();
  c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6, base - 38); c.lineTo(x, base - 138); c.lineTo(x + 6, base - 38); c.stroke();
  c.lineWidth = 1; for (let y = base - 130; y < base - 40; y += 8) { const w = (y - (base - 138)) * 0.06; ln(c, x - w, y, x + w, y + 4); ln(c, x + w, y, x - w, y + 4); }
  c.fillStyle = col; c.fillRect(x - 5, base - 108, 10, 3); c.fillRect(x - 3, base - 90, 6, 2);
}
function car(c, x, y, kind, col) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(46, 2, 52, 5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 2; c.fillStyle = col; c.beginPath();
  if (kind === 'lada') { c.moveTo(0, -6); c.lineTo(0, -18); c.lineTo(18, -20); c.lineTo(28, -34); c.lineTo(66, -34); c.lineTo(76, -20); c.lineTo(94, -18); c.lineTo(94, -6); }
  else if (kind === 'jeep') { c.moveTo(0, -6); c.lineTo(0, -24); c.lineTo(14, -26); c.lineTo(22, -42); c.lineTo(80, -42); c.lineTo(86, -26); c.lineTo(98, -24); c.lineTo(98, -6); }
  else { c.moveTo(0, -6); c.lineTo(1, -18); c.quadraticCurveTo(10, -22, 22, -23); c.quadraticCurveTo(34, -38, 56, -37); c.quadraticCurveTo(72, -36, 80, -23); c.quadraticCurveTo(94, -21, 96, -12); c.lineTo(96, -6); }
  c.closePath(); c.stroke(); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(2, -12, 92, 6);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(4, kind === 'jeep' ? -24 : -18, 88, 2);
  c.fillStyle = '#2a3550';
  if (kind === 'lada') { c.beginPath(); c.moveTo(30, -31); c.lineTo(46, -31); c.lineTo(46, -21); c.lineTo(22, -21); c.closePath(); c.fill(); c.beginPath(); c.moveTo(49, -31); c.lineTo(64, -31); c.lineTo(72, -21); c.lineTo(49, -21); c.closePath(); c.fill(); }
  else if (kind === 'jeep') { c.fillRect(25, -39, 24, 12); c.fillRect(52, -39, 26, 12); }
  else { c.beginPath(); c.moveTo(30, -24); c.quadraticCurveTo(38, -34, 54, -34); c.lineTo(54, -24); c.closePath(); c.fill(); c.beginPath(); c.moveTo(57, -34); c.quadraticCurveTo(70, -33, 76, -24); c.lineTo(57, -24); c.fill(); }
  c.fillStyle = 'rgba(255,190,150,0.3)'; c.fillRect(32, kind === 'jeep' ? -37 : -30, 8, 2);
  [18, 76].forEach(wx => { c.fillStyle = '#111'; c.beginPath(); c.arc(wx, -5, kind === 'jeep' ? 8 : 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#888'; c.beginPath(); c.arc(wx, -5, 3, 0, Math.PI * 2); c.fill(); });
  c.fillStyle = '#ffe9a0'; c.fillRect(91, -17, 4, 3); c.fillStyle = '#c22'; c.fillRect(0, -17, 3, 3);
  c.fillStyle = '#eee'; c.fillRect(40, -9, 14, 4); c.fillStyle = '#123'; c.font = '4px monospace'; c.fillText('A777', 41, -6);
  c.restore();
}
function sign(c, x, y, w, h, bg, fg, txt, sz, glow) {
  c.fillStyle = bg; c.fillRect(x, y, w, h); c.strokeStyle = OUT; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
  c.font = `bold ${sz || 8}px Impact, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (glow) { c.shadowColor = fg; c.shadowBlur = 6; }
  c.fillStyle = fg; c.fillText(txt, x + w / 2, y + h / 2 + 0.5);
  c.shadowBlur = 0; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}
function asphalt(c, L, k, top, bot) {
  const ag = c.createLinearGradient(0, GT, 0, H); ag.addColorStop(0, top); ag.addColorStop(1, bot);
  c.fillStyle = ag; c.fillRect(0, GT + 3, L.len, H - GT);
  for (let i = 0; i < L.len * 1.2; i++) { c.fillStyle = k.R() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; c.fillRect(k.r(0, L.len), k.r(GT + 4, H), k.r(1, 3), 1); }
  for (let i = 0; i < L.len / 100; i++) { c.fillStyle = 'rgba(20,18,26,0.3)'; c.fillRect(k.r(0, L.len), k.r(GT + 10, H - 10), k.r(20, 60), k.r(8, 18)); }
  c.strokeStyle = 'rgba(15,12,20,0.55)'; c.lineWidth = 1;
  for (let i = 0; i < L.len / 80; i++) { let x = k.r(0, L.len), y = k.r(GT + 6, H); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 5; j++) { x += k.r(-12, 12); y += k.r(-4, 4); c.lineTo(x, y); } c.stroke(); }
}
function sidewalk(c, L, a, b, edge) {
  c.fillStyle = a; c.fillRect(0, GT - 30, L.len, 30);
  for (let x = 0; x < L.len; x += 22) { c.fillStyle = (x / 22) % 2 ? a : b; c.fillRect(x, GT - 30, 21, 13); c.fillRect(x + 11, GT - 16, 21, 13); }
  c.fillStyle = edge; c.fillRect(0, GT - 4, L.len, 5); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, GT + 1, L.len, 2);
}
function puddles(c, L, k, n, col) { for (let i = 0; i < n; i++) { const x = k.r(0, L.len), y = k.r(GT + 20, H - 12); c.fillStyle = col; c.beginPath(); c.ellipse(x, y, k.r(18, 40), k.r(3, 6), 0, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x - 6, y - 1, 14, 1); } }
function lampPost(c, x) { c.fillStyle = '#26232c'; c.fillRect(x - 2, GT - 150, 4, 148); c.fillRect(x - 2, GT - 152, 22, 3); c.fillStyle = '#ffe7a8'; c.fillRect(x + 12, GT - 149, 10, 3); }
function bench(c, bx) {
  const y = GT - 10;
  c.fillStyle = '#2a2420'; c.fillRect(bx - 28, y - 10, 3, 10); c.fillRect(bx + 25, y - 10, 3, 10);
  c.fillStyle = '#7a4a2a'; for (let i = 0; i < 2; i++) c.fillRect(bx - 32, y - 13 + i * 4, 64, 3);
  c.fillStyle = '#6a3e22'; for (let i = 0; i < 2; i++) c.fillRect(bx - 32, y - 28 + i * 5, 64, 3);
  c.fillStyle = '#2a2420'; c.fillRect(bx - 30, y - 30, 3, 20); c.fillRect(bx + 27, y - 30, 3, 20);
}
function graffiti(c, x, y, txt, col, sz, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.font = `bold ${sz}px Impact, "Arial Black", sans-serif`;
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 3; c.strokeText(txt, 0, 0); c.fillStyle = col; c.fillText(txt, 0, 0);
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.6; c.strokeText(txt, 0, 0); c.restore();
}
function towers(c, w, k, base, pal, minH, maxH, lit) {
  let x = -10;
  while (x < w) {
    const tw = k.ri(40, 90), th = k.ri(minH, maxH), col = k.pk(pal);
    c.fillStyle = col; c.fillRect(x, base - th, tw, th);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + tw - 8, base - th, 8, th);
    for (let wy = base - th + 6; wy < base - 6; wy += 7) for (let wx = x + 4; wx < x + tw - 8; wx += 6) {
      const v = k.R(); if (v < lit) { c.fillStyle = k.pk(['#ffd98a', '#9ad0ff', '#fff3c0', '#ffc46a']); c.fillRect(wx, wy, 3, 4); }
    }
    if (k.R() < 0.3) { c.fillStyle = '#ff3040'; c.fillRect(x + tw / 2, base - th - 4, 2, 2); }
    x += tw + k.ri(4, 30);
  }
}

// ---------- УРОВЕНЬ 1: Дворы ----------
function buildYards(L) {
  const k = rngKit(1987), { R, r, ri, pk } = k;
  const sky = mkCanvas(SKYW, GT);
  { const c = sky.getContext('2d');
    skyGrad(c, SKYW, GT, [[0, '#120c2e'], [0.35, '#3c2160'], [0.62, '#a3416e'], [0.8, '#f08a55'], [1, '#ffc57a']]);
    stars(c, SKYW, 90, 80, k);
    const sg = c.createRadialGradient(560, 168, 4, 560, 168, 90); sg.addColorStop(0, 'rgba(255,240,190,1)'); sg.addColorStop(0.18, 'rgba(255,200,120,0.9)'); sg.addColorStop(1, 'rgba(255,140,80,0)');
    c.fillStyle = sg; c.fillRect(440, 60, 240, 200);
    for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(${ri(200, 255)},${ri(110, 160)},${ri(120, 160)},${r(0.15, 0.35)})`; c.beginPath(); c.ellipse(r(-50, SKYW), r(60, 150), r(80, 220), r(2, 5), 0, 0, Math.PI * 2); c.fill(); }
    ridge(c, SKYW, 200, 120, '#6b4a85', 'rgba(255,220,235,0.85)', 11);
    ridge(c, SKYW, 215, 70, '#4b3368', 'rgba(250,200,220,0.5)', 23);
    kokTobe(c, 146, 230, '#2e2048');
    const hz = c.createLinearGradient(0, 190, 0, GT); hz.addColorStop(0, 'rgba(255,170,120,0)'); hz.addColorStop(1, 'rgba(255,170,120,0.45)'); c.fillStyle = hz; c.fillRect(0, 190, SKYW, GT - 190);
  }
  const bw = parW(L, 0.35), bld = mkCanvas(bw, GT);
  { const c = bld.getContext('2d'); let x = -20;
    const pal = [['#c9b9a0', '#b3a185'], ['#b8bcc2', '#9fa4ab'], ['#d6c49a', '#bfac80'], ['#c7a88e', '#ad8e74'], ['#a9b8b4', '#8fa09b']];
    while (x < bw) {
      const floors = pk([5, 5, 9, 9, 12]), fh = 13, w = ri(150, 250), h = floors * fh + 14, top = GT - 22 - h, [base, dark] = pk(pal);
      c.fillStyle = base; c.fillRect(x, top, w, h + 22); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x + w - 18, top, 18, h + 22);
      c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 1;
      for (let f = 0; f <= floors; f++) ln(c, x, top + 8 + f * fh, x + w, top + 8 + f * fh);
      for (let sI = 0; sI < Math.floor(w / 24); sI++) {
        const sx = x + 6 + sI * 24; ln(c, sx - 3, top, sx - 3, top + h);
        for (let f = 0; f < floors; f++) {
          const wy = top + 11 + f * fh, lit = R();
          if ((sI % 3 === 1) && R() < 0.8) {
            c.fillStyle = pk(['#8a6a4a', '#d8d2c0', '#6d8aa0', '#a04a3a', '#ccc39a', '#5a6a4a']); c.fillRect(sx - 2, wy - 1, 22, 10);
            c.fillStyle = lit < 0.35 ? pk(['#ffd27a', '#ffb860', '#9ad0ff']) : '#3a3448'; c.fillRect(sx, wy, 18, 5);
          } else {
            c.fillStyle = lit < 0.3 ? pk(['#ffd98a', '#ffc46a', '#fff0b0', '#8fc4ff']) : (lit < 0.6 ? '#4a4258' : '#2e2a3c');
            c.fillRect(sx + 2, wy, 7, 8); c.fillRect(sx + 11, wy, 7, 8);
            if (R() < 0.08) { c.fillStyle = '#ddd'; c.fillRect(sx + 18, wy + 2, 5, 4); }
          }
        }
      }
      c.fillStyle = dark; c.fillRect(x - 2, top - 3, w + 4, 4); c.strokeStyle = '#3a3050';
      for (let i = 0; i < 3; i++) { const ax = x + r(10, w - 10); ln(c, ax, top - 3, ax, top - r(10, 22)); ln(c, ax - 5, top - 14, ax + 5, top - 14); }
      for (let i = 0; i < 4; i++) { c.fillStyle = '#e8e8e8'; c.beginPath(); c.arc(x + r(10, w - 10), top + r(20, h - 20), 2.5, 0, Math.PI * 2); c.fill(); }
      const sg = c.createLinearGradient(0, top, 0, top + h); sg.addColorStop(0, 'rgba(255,150,100,0.25)'); sg.addColorStop(1, 'rgba(40,20,70,0.35)'); c.fillStyle = sg; c.fillRect(x, top, w, h + 22);
      x += w + ri(20, 70);
    }
  }
  const mw = parW(L, 0.65), mid = mkCanvas(mw, GT);
  { const c = mid.getContext('2d'); let x = 0;
    while (x < mw) {
      if (R() < 0.45) {
        const n = ri(3, 6);
        for (let i = 0; i < n; i++) {
          const gx = x + i * 46;
          c.fillStyle = pk(['#6a6e74', '#5a6670', '#7a6a5a', '#4e5a52']); c.fillRect(gx, GT - 52, 44, 44);
          c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(gx + 4, GT - 44, 36, 36);
          c.strokeStyle = 'rgba(255,255,255,0.08)'; for (let j = 0; j < 6; j++) ln(c, gx + 4, GT - 42 + j * 6, gx + 40, GT - 42 + j * 6);
          c.fillStyle = '#3a3a40'; c.fillRect(gx - 1, GT - 55, 46, 4);
          if (R() < 0.35) graffiti(c, gx + 5, GT - 22, pk(['727', 'АЛМАТЫ', 'ALMA', 'ЦОЙ ЖИВ', 'АКСАЙ']), pk(['#ff5a8a', '#5affc8', '#ffd23a', '#7a9aff']), 9);
        }
        x += n * 46 + ri(30, 80);
      } else x += ri(60, 140);
    }
    for (let tx = r(0, 80); tx < mw; tx += r(70, 150)) {
      const poplar = R() < 0.4, th = poplar ? r(110, 150) : r(70, 100);
      c.fillStyle = '#2e2420'; c.fillRect(tx - 2, GT - 30 - th * 0.5, 4, th * 0.5 + 22);
      const cols = ['#1f3a2a', '#2a4a30', '#36583a'];
      for (let i = 0; i < (poplar ? 14 : 18); i++) { c.fillStyle = cols[i % 3]; c.beginPath(); c.ellipse(tx + r(-1, 1) * (poplar ? 14 : 30), GT - 30 - th * r(0.4, 1), poplar ? r(8, 13) : r(12, 22), poplar ? r(16, 26) : r(10, 16), 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,150,90,0.18)'; c.beginPath(); c.ellipse(tx + 8, GT - 30 - th * 0.85, poplar ? 8 : 18, 12, 0, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = 'rgba(30,30,40,0.6)'; c.lineWidth = 1;
    for (let fx = 0; fx < mw; fx += 6) { ln(c, fx, GT - 30, fx + 6, GT - 12); ln(c, fx + 6, GT - 30, fx, GT - 12); }
  }
  const gnd = mkCanvas(L.len, H);
  { const c = gnd.getContext('2d');
    sidewalk(c, L, '#625c68', '#56505c', '#8a8590');
    asphalt(c, L, k, '#3f3a48', '#2c2834');
    for (let x = 300; x < L.len; x += r(500, 800)) { const y = r(GT + 25, H - 20); c.fillStyle = '#26222c'; c.beginPath(); c.ellipse(x, y, 14, 5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#4a4552'; c.stroke(); }
    puddles(c, L, k, 9, 'rgba(160,110,150,0.25)');
    { const x = 1540, y = GT + 40; c.strokeStyle = 'rgba(240,240,255,0.45)'; for (let i = 0; i < 6; i++) c.strokeRect(x + i * 14, y, 14, 12); c.font = '8px sans-serif'; c.fillStyle = 'rgba(240,240,255,0.5)'; for (let i = 0; i < 6; i++) c.fillText(i + 1, x + 4 + i * 14, y + 9); }
    const carCols = ['#e8e4d8', '#2a2a30', '#7a1e22', '#c0c4c8', '#2e4a6a', '#d8c070', '#3a5a3a'];
    for (let x = 140; x < L.len - 300; x += r(260, 420)) car(c, x, GT - 6, R() < 0.4 ? 'lada' : 'camry', pk(carCols));
    for (let x = 380; x < L.len; x += 430) { lampPost(c, x); L.lights.push({ x: x + 17, y: GT - 148, t: 'lamp' }); }
    for (const bx of [600, 1820, 3020]) bench(c, bx);
    const kiosk = x => { const y = GT - 8;
      c.fillStyle = '#d8d2c0'; c.fillRect(x, y - 60, 80, 60); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x, y - 60, 80, 60);
      sign(c, x - 3, y - 72, 86, 14, '#1f6a4a', '#fff', 'ПРОДУКТЫ 24', 9);
      c.fillStyle = '#ffd98a'; c.fillRect(x + 8, y - 50, 40, 28); c.fillStyle = '#a33'; c.fillRect(x + 12, y - 40, 6, 12); c.fillStyle = '#3a8'; c.fillRect(x + 22, y - 36, 6, 8); c.fillStyle = '#ec3'; c.fillRect(x + 32, y - 42, 8, 14);
      c.fillStyle = '#5a4a3a'; c.fillRect(x + 54, y - 46, 18, 46); c.fillStyle = '#fff'; c.font = '6px sans-serif'; c.fillText('КУМЫС', x + 10, y - 16); c.fillText('ЕСТЬ!', x + 12, y - 9);
    };
    kiosk(1180); kiosk(2700);
    { const x = 2260, y = GT - 8; c.strokeStyle = '#c33'; c.lineWidth = 3; ln(c, x, y, x + 14, y - 50); ln(c, x + 28, y, x + 14, y - 50); ln(c, x + 60, y, x + 74, y - 50); ln(c, x + 88, y, x + 74, y - 50); c.strokeStyle = '#d93'; ln(c, x + 14, y - 50, x + 74, y - 50); c.strokeStyle = '#666'; c.lineWidth = 1; ln(c, x + 36, y - 50, x + 36, y - 18); ln(c, x + 50, y - 50, x + 50, y - 18); c.fillStyle = '#ec3'; c.fillRect(x + 33, y - 19, 20, 3); }
    { const x = 3720, y = GT - 8;
      c.fillStyle = '#d8d2c0'; c.fillRect(x, y - 44, 36, 44); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x, y - 44, 36, 44);
      c.fillStyle = '#8fc4ff'; c.fillRect(x + 6, y - 36, 24, 14); c.fillStyle = '#c33'; c.font = 'bold 7px sans-serif'; c.fillText('ОХРАНА', x + 4, y - 4);
      c.fillStyle = '#333'; c.fillRect(x + 40, y - 22, 6, 22);
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#fff' : '#d22'; c.fillRect(x + 46 + i * 10, y - 22, 10, 5); }
      sign(c, x + 150, y - 60, 70, 22, '#ffd23a', '#111', 'ПАРКОВКА 500 ₸', 7); c.fillStyle = '#333'; c.fillRect(x + 183, y - 38, 3, 38);
    }
  }
  return { sky, bld, mid, gnd };
}

// ---------- УРОВЕНЬ 2: Подземный переход ----------
function buildUnderpass(L) {
  const k = rngKit(2024), { R, r, ri, pk } = k;
  const sky = mkCanvas(SKYW, GT);
  { const c = sky.getContext('2d'); skyGrad(c, SKYW, GT, [[0, '#08090c'], [1, '#14181c']]); }
  const mw = parW(L, 0.8), mid = mkCanvas(mw, GT);
  { const c = mid.getContext('2d'); // дальние балки потолка
    for (let x = 0; x < mw; x += 140) { c.fillStyle = '#121418'; c.fillRect(x, 0, 26, 44); c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(x, 0, 3, 44); }
  }
  const gnd = mkCanvas(L.len, H);
  { const c = gnd.getContext('2d');
    // потолок
    skyGrad(c, L.len, 44, [[0, '#0e1013'], [1, '#22252a']]);
    c.fillStyle = '#2b2f34'; c.fillRect(0, 38, L.len, 6);
    c.fillStyle = '#3a3e44'; c.fillRect(0, 26, L.len, 3); c.fillStyle = '#4a3a2a'; c.fillRect(0, 31, L.len, 2);
    // стена из старой плитки
    const wallTop = 44, wallBot = GT - 28;
    c.fillStyle = '#b5ae94'; c.fillRect(0, wallTop, L.len, wallBot - wallTop);
    for (let x = 0; x < L.len; x += 10) for (let y = wallTop; y < wallBot; y += 7) {
      const v = R(); c.fillStyle = y > wallBot - 46 ? (v < 0.1 ? '#2a4a62' : '#3a6a8a') : (v < 0.06 ? '#6a6450' : v < 0.5 ? '#bdb69c' : '#aea78c');
      c.fillRect(x + 0.5, y + 0.5, 9, 6);
    }
    c.fillStyle = '#d9c86a'; c.fillRect(0, wallBot - 50, L.len, 4);
    const grime = c.createLinearGradient(0, wallTop, 0, wallBot); grime.addColorStop(0, 'rgba(0,0,0,0.45)'); grime.addColorStop(0.4, 'rgba(0,0,0,0.1)'); grime.addColorStop(1, 'rgba(30,20,10,0.5)');
    c.fillStyle = grime; c.fillRect(0, wallTop, L.len, wallBot - wallTop);
    for (let i = 0; i < L.len / 60; i++) { c.fillStyle = 'rgba(40,30,10,0.25)'; c.fillRect(r(0, L.len), r(wallTop, wallBot - 30), r(3, 8), r(20, 70)); }
    // граффити и плакаты
    for (let x = 120; x < L.len; x += r(140, 260)) {
      if (R() < 0.55) graffiti(c, x, r(130, 190), pk(['727', 'ALMATY', 'MEOW', 'АКСАЙ', 'ВЕРХ', 'ШЫМ?', 'KZ', 'ТУТ БЫЛ ЖЕКА']), pk(['#ff4a8a', '#3affc0', '#ffd23a', '#6a8aff', '#ff8a3a']), ri(14, 26), r(-0.15, 0.1));
      else { for (let i = 0; i < ri(2, 4); i++) { const px = x + i * 24, py = r(110, 150); c.fillStyle = pk(['#eee', '#f5e6a0', '#fbd']); c.fillRect(px, py, 20, 26); c.fillStyle = 'rgba(0,0,0,0.5)'; for (let l = 0; l < 5; l++) c.fillRect(px + 3, py + 5 + l * 4, r(8, 14), 1); } }
    }
    // киоски-стекляшки
    const goods = [['ЦВЕТЫ', '#e84a7a'], ['РЕМОНТ ТЕЛЕФОНОВ', '#3a8aff'], ['ШАУРМА', '#ff9a2a'], ['СИМ-КАРТЫ', '#2ac07a'], ['ЧЕХЛЫ', '#b04aff'], ['КЛЮЧИ', '#ffd23a']];
    for (let x = 300; x < L.len - 200; x += r(420, 620)) {
      const [name, col] = pk(goods), y = wallBot, w = 90;
      c.fillStyle = '#2a2e34'; c.fillRect(x, y - 78, w, 78);
      c.fillStyle = '#ffeec0'; c.fillRect(x + 4, y - 64, w - 8, 44);
      for (let i = 0; i < 12; i++) { c.fillStyle = pk(['#e44', '#4a4', '#44e', '#ee4', '#e4e', '#4ee']); c.fillRect(x + 7 + (i % 6) * 13, y - 60 + Math.floor(i / 6) * 18, 9, 12); }
      c.fillStyle = 'rgba(160,220,255,0.25)'; c.fillRect(x + 4, y - 64, w - 8, 44);
      c.strokeStyle = '#555'; c.lineWidth = 2; c.strokeRect(x + 4, y - 64, w - 8, 44); ln(c, x + w / 2, y - 64, x + w / 2, y - 20);
      sign(c, x, y - 80, w, 14, col, '#fff', name, 7);
      L.lights.push({ x: x + w / 2, y: y - 42, t: 'neon', c: col });
    }
    // выходы на улицу
    for (const ex of [1100, 2400, L.len - 360]) {
      c.fillStyle = '#0b0c0f'; c.fillRect(ex, 60, 100, wallBot - 60);
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#3a3a40' : '#2a2a30'; c.fillRect(ex + 6 + i * 4, wallBot - 10 - i * 12, 90 - i * 8, 6); }
      const g = c.createLinearGradient(0, 60, 0, 140); g.addColorStop(0, 'rgba(120,160,220,0.5)'); g.addColorStop(1, 'rgba(120,160,220,0)'); c.fillStyle = g; c.fillRect(ex, 60, 100, 80);
      sign(c, ex + 18, 46, 64, 12, '#1a7a3a', '#fff', 'ВЫХОД ↑ ул. АБАЯ', 6);
    }
    // пол
    c.fillStyle = '#4a4640'; c.fillRect(0, wallBot, L.len, 28);
    c.fillStyle = '#6a665e'; c.fillRect(0, GT - 4, L.len, 4);
    for (let x = 0; x < L.len; x += 24) for (let y = GT; y < H; y += 12) { c.fillStyle = ((x / 24 + (y - GT) / 12) % 2) ? '#58544e' : '#4c4944'; c.fillRect(x, y, 24, 12); }
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; for (let y = GT; y < H; y += 12) ln(c, 0, y, L.len, y);
    for (let i = 0; i < L.len / 50; i++) { c.fillStyle = `rgba(20,15,10,${r(0.1, 0.3)})`; c.beginPath(); c.ellipse(r(0, L.len), r(GT + 6, H), r(6, 22), r(2, 6), 0, 0, 7); c.fill(); }
    puddles(c, L, k, 6, 'rgba(120,160,150,0.2)');
    // лампы-трубки
    for (let x = 80; x < L.len; x += 170) {
      c.fillStyle = '#ccc'; c.fillRect(x - 22, 34, 44, 4); c.fillStyle = '#f4fbff'; c.fillRect(x - 20, 37, 40, 2);
      L.lights.push({ x, y: 38, t: 'tube', broken: R() < 0.18 });
    }
  }
  return { sky, bld: null, mid, gnd };
}

// ---------- УРОВЕНЬ 3: Ночной рынок ----------
function buildMarket(L) {
  const k = rngKit(777), { R, r, ri, pk } = k;
  const sky = mkCanvas(SKYW, GT);
  { const c = sky.getContext('2d');
    skyGrad(c, SKYW, GT, [[0, '#05071a'], [0.55, '#161b45'], [1, '#3e2a5a']]);
    stars(c, SKYW, 160, 140, k); moon(c, 680, 60, 14);
    ridge(c, SKYW, 205, 110, '#1e1c40', 'rgba(220,225,255,0.35)', 31);
  }
  const bw = parW(L, 0.35), bld = mkCanvas(bw, GT);
  { const c = bld.getContext('2d');
    towers(c, bw, k, GT - 30, ['#1a1a30', '#202038', '#16162a'], 40, 120, 0.12);
    // колесо обозрения
    for (const wx of [380, 1500]) { if (wx > bw) continue;
      const cx = wx, cy = GT - 110, R0 = 70;
      c.strokeStyle = '#3a3a5a'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R0, 0, 7); c.stroke();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ln(c, cx, cy, cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); c.fillStyle = pk(['#ff4a8a', '#ffd23a', '#3affc0', '#6a8aff']); c.beginPath(); c.arc(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0, 2.2, 0, 7); c.fill(); }
      ln(c, cx, cy, cx - 40, GT - 30); ln(c, cx, cy, cx + 40, GT - 30);
    }
  }
  const mw = parW(L, 0.65), mid = mkCanvas(mw, GT);
  { const c = mid.getContext('2d');
    for (let x = -20; x < mw; x += r(70, 110)) {
      const w = r(60, 100), h = r(40, 60), col = pk(['#b8302a', '#2a5ab8', '#d8a020', '#2a8a4a', '#8a2a8a']);
      c.fillStyle = '#1a1420'; c.fillRect(x, GT - 30 - h, w, h + 10);
      c.fillStyle = col; c.beginPath(); c.moveTo(x - 6, GT - 30 - h); c.lineTo(x + w / 2, GT - 30 - h - 22); c.lineTo(x + w + 6, GT - 30 - h); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, GT - 30 - h, w, h + 10);
      c.fillStyle = 'rgba(255,210,140,0.35)'; c.fillRect(x + 6, GT - 30 - h + 8, w - 12, 14);
      for (let bx = x - 4; bx < x + w + 4; bx += 8) { c.fillStyle = pk(['#ffd98a', '#ff8a8a', '#8affc0', '#fff']); c.fillRect(bx, GT - 30 - h + 1 + Math.sin(bx * 0.3) * 1.5, 2, 2); }
    }
  }
  const gnd = mkCanvas(L.len, H);
  { const c = gnd.getContext('2d');
    sidewalk(c, L, '#4a4048', '#433a42', '#6a5e64');
    asphalt(c, L, k, '#3a3238', '#28222a');
    for (let i = 0; i < L.len / 40; i++) { c.fillStyle = pk(['rgba(190,150,90,0.35)', 'rgba(220,60,60,0.35)', 'rgba(60,160,60,0.3)']); c.save(); c.translate(r(0, L.len), r(GT + 8, H - 6)); c.rotate(r(0, 3)); c.fillRect(-4, -2, r(5, 14), r(3, 6)); c.restore(); }
    puddles(c, L, k, 10, 'rgba(255,150,120,0.18)');
    // ряды прилавков
    const stalls = [['АПОРТ 500 ₸', 'apple'], ['ДЫНИ / АРБУЗЫ', 'melon'], ['КУРТ • ИРИМШИК', 'kurt'], ['СПЕЦИИ', 'spice'], ['КОВРЫ', 'carpet'], ['ШАШЛЫК', 'bbq']];
    for (let x = 120; x < L.len - 160; x += r(230, 330)) {
      const [name, kind] = pk(stalls), y = GT - 8, w = 120;
      // навес
      const ac = pk(['#c83a32', '#3260c8', '#e0a828', '#2a9a52']);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4eee0' : ac; c.fillRect(x + i * 15, y - 96, 15, 14); }
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y - 84, w, 3);
      c.fillStyle = '#3a2a20'; c.fillRect(x, y - 96, 3, 96); c.fillRect(x + w - 3, y - 96, 3, 96);
      // стол
      c.fillStyle = '#6a4a30'; c.fillRect(x + 4, y - 30, w - 8, 6); c.fillStyle = '#4a3020'; c.fillRect(x + 8, y - 24, 4, 24); c.fillRect(x + w - 12, y - 24, 4, 24);
      c.fillStyle = '#e8e0c8'; c.fillRect(x + 4, y - 26, w - 8, 10);
      for (let i = 0; i < 26; i++) {
        const gx = x + 10 + (i % 13) * 8, gy = y - 34 - Math.floor(i / 13) * 6;
        if (kind === 'apple') { c.fillStyle = pk(['#c8202a', '#e03a2a', '#b81822']); c.beginPath(); c.arc(gx, gy, 3.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(gx - 1, gy - 2, 1, 1); }
        else if (kind === 'melon') { c.fillStyle = i % 3 ? '#3a7a2a' : '#e8c860'; c.beginPath(); c.ellipse(gx, gy, 4.5, 3.6, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.6; ln(c, gx - 3, gy, gx + 3, gy); }
        else if (kind === 'kurt') { c.fillStyle = '#f4f0e4'; c.beginPath(); c.arc(gx, gy, 2.6, 0, 7); c.fill(); }
        else if (kind === 'spice') { c.fillStyle = pk(['#d84a1a', '#e8b020', '#8a4a20', '#3a8a2a']); c.beginPath(); c.moveTo(gx - 4, gy + 3); c.lineTo(gx, gy - 4); c.lineTo(gx + 4, gy + 3); c.fill(); }
        else if (kind === 'carpet') { if (i < 4) { c.fillStyle = pk(['#8a1a2a', '#2a3a8a', '#a8601a']); c.fillRect(x + 8 + i * 27, y - 80, 24, 46); c.strokeStyle = '#e8c860'; c.lineWidth = 1; c.strokeRect(x + 11 + i * 27, y - 76, 18, 38); c.beginPath(); c.moveTo(x + 20 + i * 27, y - 70); c.lineTo(x + 26 + i * 27, y - 57); c.lineTo(x + 20 + i * 27, y - 44); c.lineTo(x + 14 + i * 27, y - 57); c.closePath(); c.stroke(); } }
        else if (kind === 'bbq') { if (i < 1) { c.fillStyle = '#2a2a2a'; c.fillRect(x + 20, y - 40, 80, 10); for (let j = 0; j < 8; j++) { c.fillStyle = '#7a3a1a'; c.fillRect(x + 24 + j * 9, y - 46, 5, 6); } } }
      }
      sign(c, x + 18, y - 116, w - 36, 16, '#f4eee0', '#2a1a10', name, 8);
      for (let bx = x; bx <= x + w; bx += 12) L.lights.push({ x: bx, y: y - 84 + Math.sin(bx) * 2, t: 'bulb', c: pk(['#ffd98a', '#ff8a6a', '#ffe0a0', '#8affc0']) });
      if (kind === 'bbq') L.lights.push({ x: x + 60, y: y - 40, t: 'fire' });
    }
  }
  return { sky, bld, mid, gnd };
}

// ---------- УРОВЕНЬ 4: Парковка ----------
function buildParking(L) {
  const k = rngKit(4040), { R, r, ri, pk } = k;
  const sky = mkCanvas(SKYW, GT);
  { const c = sky.getContext('2d');
    skyGrad(c, SKYW, GT, [[0, '#070912'], [0.6, '#1e1a30'], [1, '#5a2e2a']]);
    stars(c, SKYW, 50, 90, k);
    ridge(c, SKYW, 215, 90, '#181428', 'rgba(255,200,180,0.2)', 41);
  }
  const bw = parW(L, 0.35), bld = mkCanvas(bw, GT);
  { const c = bld.getContext('2d');
    towers(c, bw, k, GT - 30, ['#1a1824', '#22202e'], 50, 140, 0.15);
    // торговый центр
    const mx = 220, mwid = 720;
    c.fillStyle = '#2a2838'; c.fillRect(mx, GT - 150, mwid, 120);
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(120,200,255,0.25)'; c.fillRect(mx + 20 + i * 50, GT - 110, 40, 60); }
    c.font = 'bold 34px Impact, "Arial Black", sans-serif'; c.shadowColor = '#ff3a8a'; c.shadowBlur = 12; c.fillStyle = '#ffd0e8';
    c.fillText('ТРЦ «АЛМА»', mx + 230, GT - 120); c.shadowBlur = 0;
    L.bgNeon = { x: mx + 330, y: GT - 132, layer: 0.35 };
  }
  const mw = parW(L, 0.65), mid = mkCanvas(mw, GT);
  { const c = mid.getContext('2d');
    for (let x = 0; x < mw; x += r(90, 120)) { c.globalAlpha = 0.6; car(c, x, GT - 30, pk(['camry', 'jeep', 'lada']), pk(['#2a2a34', '#3a3a44', '#22222a'])); c.globalAlpha = 1; }
    c.strokeStyle = 'rgba(80,80,90,0.7)'; c.lineWidth = 1;
    for (let fx = 0; fx < mw; fx += 6) { ln(c, fx, GT - 58, fx + 6, GT - 34); ln(c, fx + 6, GT - 58, fx, GT - 34); }
    c.fillStyle = '#3a3a44'; for (let fx = 0; fx < mw; fx += 60) c.fillRect(fx, GT - 60, 2, 28); c.fillRect(0, GT - 60, mw, 2);
  }
  const gnd = mkCanvas(L.len, H);
  { const c = gnd.getContext('2d');
    sidewalk(c, L, '#5a5a62', '#50505a', '#8a8a92');
    asphalt(c, L, k, '#34343e', '#24242c');
    // разметка мест
    c.strokeStyle = 'rgba(240,240,240,0.55)'; c.lineWidth = 2;
    for (let x = 0; x < L.len; x += 60) { ln(c, x, GT + 4, x + 22, GT + 40); ln(c, x + 10, H - 2, x + 32, H - 36); }
    c.fillStyle = 'rgba(240,240,240,0.35)'; c.font = 'bold 10px sans-serif'; for (let x = 20; x < L.len; x += 60) c.fillText(String(ri(1, 99)).padStart(2, '0'), x + 6, GT + 28);
    for (let i = 0; i < L.len / 90; i++) { c.fillStyle = 'rgba(10,10,20,0.4)'; c.beginPath(); c.ellipse(r(0, L.len), r(GT + 10, H), r(8, 20), r(2, 5), 0, 0, 7); c.fill(); }
    const carCols = ['#e8e4d8', '#1a1a20', '#7a1e22', '#c0c4c8', '#2e4a6a', '#0e0e10', '#4a4a50'];
    for (let x = 60; x < L.len - 200; x += r(150, 260)) car(c, x, GT - 6, pk(['camry', 'jeep', 'camry', 'lada']), pk(carCols));
    // бетонные блоки и паркомат
    for (let x = 500; x < L.len; x += r(600, 900)) {
      c.fillStyle = '#7a7a80'; c.beginPath(); c.moveTo(x, GT - 4); c.lineTo(x + 6, GT - 22); c.lineTo(x + 34, GT - 22); c.lineTo(x + 40, GT - 4); c.fill();
      for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#ffd23a' : '#222'; c.fillRect(x + 6 + i * 7, GT - 20, 7, 4); }
    }
    for (const px of [900, 2300, 3500]) { c.fillStyle = '#2a4a8a'; c.fillRect(px, GT - 46, 20, 42); c.fillStyle = '#9ad0ff'; c.fillRect(px + 4, GT - 40, 12, 8); sign(c, px - 4, GT - 70, 28, 22, '#1a5ad8', '#fff', 'P', 16); c.fillStyle = '#333'; c.fillRect(px + 9, GT - 48, 2, 2); }
    // прожекторы
    for (let x = 250; x < L.len; x += 380) {
      c.fillStyle = '#1e1e24'; c.fillRect(x - 3, 66, 6, GT - 70); c.fillRect(x - 18, 62, 36, 6);
      c.fillStyle = '#ffd8a0'; c.fillRect(x - 15, 67, 12, 3); c.fillRect(x + 3, 67, 12, 3);
      L.lights.push({ x, y: 70, t: 'flood' });
    }
    // шлагбаум у выезда
    { const x = L.len - 520, y = GT - 8; c.fillStyle = '#333'; c.fillRect(x, y - 24, 8, 24); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#fff' : '#d22'; c.fillRect(x + 8 + i * 10, y - 24, 10, 5); } sign(c, x + 120, y - 60, 76, 24, '#ffd23a', '#111', 'ЭВАКУАТОР 24/7', 8); }
  }
  return { sky, bld, mid, gnd };
}

// ---------- УРОВЕНЬ 5: Финальная улица ----------
function buildAvenue(L) {
  const k = rngKit(5555), { R, r, ri, pk } = k;
  const sky = mkCanvas(SKYW, GT);
  { const c = sky.getContext('2d');
    skyGrad(c, SKYW, GT, [[0, '#04061a'], [0.5, '#121a48'], [1, '#2e2050']]);
    stars(c, SKYW, 140, 120, k); moon(c, 200, 54, 16);
    ridge(c, SKYW, 200, 130, '#1c2250', 'rgba(230,240,255,0.75)', 51);
    ridge(c, SKYW, 222, 70, '#141838', 'rgba(220,230,255,0.3)', 52);
    kokTobe(c, 600, 236, '#0e1230');
  }
  const bw = parW(L, 0.35), bld = mkCanvas(bw, GT);
  { const c = bld.getContext('2d');
    let x = 0;
    while (x < bw) {
      const tw = ri(50, 110), th = ri(110, 220), base = GT - 30;
      const g = c.createLinearGradient(x, 0, x + tw, 0); g.addColorStop(0, '#1e2a4a'); g.addColorStop(1, '#0e1428');
      c.fillStyle = g; c.fillRect(x, base - th, tw, th);
      for (let wy = base - th + 4; wy < base; wy += 5) for (let wx = x + 3; wx < x + tw - 3; wx += 5) if (R() < 0.35) { c.fillStyle = pk(['rgba(150,210,255,0.8)', 'rgba(255,220,150,0.7)', 'rgba(200,230,255,0.5)']); c.fillRect(wx, wy, 3, 3); }
      if (R() < 0.4) { const cc = pk(['#ff3a8a', '#3affc0', '#ffd23a', '#6a8aff']); c.fillStyle = cc; c.fillRect(x, base - th, tw, 3); }
      x += tw + ri(8, 40);
    }
    // большой экран
    c.fillStyle = '#0a0a14'; c.fillRect(700, 90, 120, 64); sign(c, 704, 94, 112, 56, '#1a2a6a', '#ffd23a', 'АЛМАТЫ — ГОРОД ЯБЛОК', 8, true);
  }
  const mw = parW(L, 0.65), mid = mkCanvas(mw, GT);
  { const c = mid.getContext('2d');
    for (let tx = 40; tx < mw; tx += r(90, 130)) {
      c.fillStyle = '#1a140e'; c.fillRect(tx - 2, GT - 90, 4, 62);
      c.fillStyle = '#0e1a14'; c.beginPath(); c.ellipse(tx, GT - 104, 26, 30, 0, 0, 7); c.fill();
      for (let i = 0; i < 40; i++) { const a = R() * 7, rr = R() * 26; c.fillStyle = pk(['#fff3c0', '#9ad0ff', '#ffd98a']); c.fillRect(tx + Math.cos(a) * rr, GT - 104 + Math.sin(a) * rr * 1.1, 1.5, 1.5); }
    }
  }
  const gnd = mkCanvas(L.len, H);
  { const c = gnd.getContext('2d');
    // витрины
    const shops = [['КОФЕ', '#c8823a'], ['АПТЕКА 24', '#2ac07a'], ['ОБМЕН ВАЛЮТ', '#ffd23a'], ['ШАУРМА №1', '#ff6a3a'], ['ЦВЕТЫ', '#ff4a8a'], ['СУВЕНИРЫ', '#6a8aff'], ['БАРБЕРШОП', '#e8e8e8']];
    let x = 0;
    while (x < L.len) {
      const w = r(150, 230), [name, col] = pk(shops), y = GT - 30;
      // невысокие павильоны: над ними видно ночной город и горы
      const top = y - ri(96, 118);
      c.fillStyle = pk(['#2a2632', '#322a2a', '#262a32']); c.fillRect(x, top, w, y - top);
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x, top, w, 3);
      for (let wx = x + 10; wx < x + w - 20; wx += 24) { c.fillStyle = R() < 0.5 ? '#ffd98a' : '#1a1a24'; c.fillRect(wx, top + 8, 14, 10); }
      c.fillStyle = '#ffeec8'; c.fillRect(x + 10, y - 62, w - 20, 54);
      c.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 5; i++) c.fillRect(x + 16 + i * (w - 30) / 5, y - 40, 14, 32);
      c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(x + 10, y - 62, w - 20, 54);
      sign(c, x + 20, y - 80, w - 40, 15, '#111', col, name, 10, true);
      L.lights.push({ x: x + w / 2, y: y - 72, t: 'neon', c: col });
      x += w + 6;
    }
    sidewalk(c, L, '#4a4a56', '#42424e', '#9a9aa6');
    asphalt(c, L, k, '#2e2e3a', '#20202a');
    c.fillStyle = 'rgba(240,240,240,0.6)'; for (let x2 = 0; x2 < L.len; x2 += 60) c.fillRect(x2, GT + 46, 30, 3);
    for (const zx of [1300, 2900, 4300]) for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(240,240,240,0.5)'; c.fillRect(zx + i * 4, GT + 6 + i * 10, 26, 6); }
    for (let x2 = 300; x2 < L.len; x2 += 520) { lampPost(c, x2); L.lights.push({ x: x2 + 17, y: GT - 148, t: 'lamp' }); }
    // остановка и полицейская машина
    { const bx = 1900, y = GT - 8; c.fillStyle = 'rgba(160,200,230,0.3)'; c.fillRect(bx, y - 56, 90, 50); c.strokeStyle = '#888'; c.lineWidth = 2; c.strokeRect(bx, y - 56, 90, 50); c.fillStyle = '#2a2a34'; c.fillRect(bx - 4, y - 60, 98, 6); sign(c, bx + 30, y - 52, 30, 24, '#ffd23a', '#111', 'БУС', 8); c.fillStyle = '#5a3a2a'; c.fillRect(bx + 8, y - 22, 74, 4); }
    { const px = L.len - 760; car(c, px, GT - 6, 'camry', '#f0f0f0'); c.fillStyle = '#1a3a8a'; c.fillRect(px + 10, GT - 22, 76, 4); c.fillStyle = '#c22'; c.fillRect(px + 44, GT - 44, 6, 4); c.fillStyle = '#22c'; c.fillRect(px + 50, GT - 44, 6, 4); c.fillStyle = '#111'; c.font = 'bold 6px sans-serif'; c.fillText('ПОЛИЦИЯ', px + 30, GT - 15); L.lights.push({ x: px + 50, y: GT - 44, t: 'siren' }); }
  }
  return { sky, bld, mid, gnd };
}

// ---------- сценарии уровней ----------
function genProps(len, kinds, seed, items) {
  const k = rngKit(seed), props = [], its = [];
  for (let x = 480; x < len - 300; x += k.r(220, 340)) props.push({ k: k.pk(kinds), x, y: k.pk([6, 10, 14, 60, 68, 74]) });
  for (const it of items) its.push(it);
  return { props, items: its };
}
const LEVELS = [
  {
    id: 1, name: 'ДВОРЫ АЛМАТЫ', sub: 'мкр. Аксай-3, вечер. Бабушки на лавочке уже всё видели.', len: 4200, music: 'level1', build: buildYards,
    tint: 'rgba(70,20,90,0.12)', vig: 0.6, card: ['#3c2160', '#f08a55'], winText: 'ДВОР ОСВОБОЖДЁН!',
    waves: [
      { cam: 220, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'R', d: 40 }] },
      { cam: 820, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 30 }, { t: 'junkie', s: 'R', d: 110 }] },
      { cam: 1450, spawns: [{ t: 'thief', s: 'R', d: 0 }, { t: 'bandit', s: 'R', d: 70 }, { t: 'gopnik', s: 'L', d: 140 }, { t: 'gopnik', s: 'B', d: 220 }] },
      { cam: 2120, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'junkie', s: 'L', d: 80 }, { t: 'junkie', s: 'R', d: 170 }] },
      { cam: 2780, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 10 }, { t: 'gopnik', s: 'B', d: 40 }, { t: 'bandit', s: 'R', d: 160 }, { t: 'thief', s: 'L', d: 260 }, { t: 'junkie', s: 'R', d: 300 }, { t: 'big', s: 'R', d: 420 }] },
      { cam: 3560, boss: true, spawns: [{ t: 'boss', s: 'R', d: 30 }] }
    ],
    props: [{ k: 'bin', x: 520, y: 8 }, { k: 'box', x: 690, y: 70 }, { k: 'crate', x: 1100, y: 20 }, { k: 'bin', x: 1260, y: 6 }, { k: 'box', x: 1680, y: 60 }, { k: 'bin', x: 1930, y: 10 }, { k: 'box', x: 2330, y: 74 }, { k: 'bin', x: 2600, y: 6 }, { k: 'crate', x: 2980, y: 30 }, { k: 'box', x: 3260, y: 66 }, { k: 'bin', x: 3420, y: 8 }, { k: 'crate', x: 3700, y: 12 }],
    items: [{ t: 'bottle', x: 420, y: 50 }, { t: 'pipe', x: 980, y: 40 }, { t: 'apple', x: 1560, y: 70 }, { t: 'bottle', x: 2050, y: 30 }, { t: 'bat', x: 3100, y: 55 }],
    npcs: [{ x: 586, kind: 'granny', sit: true, f: 1 }, { x: 614, kind: 'granny', sit: true, f: -1 }, { x: 3006, kind: 'granny', sit: true, f: 1 }, { x: 3034, kind: 'granny', sit: true, f: -1 }]
  },
  {
    id: 2, name: 'ПОДЗЕМНЫЙ ПЕРЕХОД', sub: 'Переход под Абая. Пахнет шаурмой и опасностью.', len: 4100, music: 'underpass', build: buildUnderpass,
    tint: 'rgba(10,30,30,0.22)', vig: 0.75, card: ['#14181c', '#3a6a8a'], winText: 'ПЕРЕХОД ЗАЧИЩЕН!',
    waves: [
      { cam: 200, spawns: [{ t: 'junkie', s: 'R', d: 0 }, { t: 'junkie', s: 'L', d: 50 }, { t: 'gopnik', s: 'R', d: 90 }] },
      { cam: 780, spawns: [{ t: 'thief', s: 'R', d: 0 }, { t: 'thief', s: 'L', d: 60 }, { t: 'gopnik', s: 'R', d: 100 }, { t: 'gopnik', s: 'R', d: 160 }] },
      { cam: 1400, spawns: [{ t: 'bandit', s: 'R', d: 0 }, { t: 'bandit', s: 'L', d: 40 }, { t: 'junkie', s: 'R', d: 140 }, { t: 'junkie', s: 'R', d: 200 }] },
      { cam: 2050, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 30 }, { t: 'gopnik', s: 'L', d: 60 }, { t: 'junkie', s: 'R', d: 180 }] },
      { cam: 2700, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 0 }, { t: 'bandit', s: 'R', d: 60 }, { t: 'junkie', s: 'L', d: 120 }, { t: 'big', s: 'R', d: 240 }, { t: 'thief', s: 'L', d: 300 }] },
      { cam: 3280, boss: true, spawns: [{ t: 'boss2', s: 'R', d: 30 }] }
    ],
    ...genProps(4100, ['box', 'bin', 'box'], 22, [{ t: 'bottle', x: 600, y: 40 }, { t: 'pipe', x: 1700, y: 60 }, { t: 'brick', x: 2400, y: 30 }]),
    npcs: [{ x: 930, kind: 'busker', sit: true, f: 1 }, { x: 2640, kind: 'busker', sit: true, f: -1 }]
  },
  {
    id: 3, name: 'НОЧНОЙ РЫНОК', sub: 'Барахолка ночью. Апорт по акции, кулаки — бесплатно.', len: 4500, music: 'market', build: buildMarket,
    tint: 'rgba(60,20,40,0.12)', vig: 0.6, card: ['#161b45', '#e0a828'], winText: 'РЫНОК ЗАКРЫТ НА УЧЁТ!',
    waves: [
      { cam: 220, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'thrower', s: 'R', d: 40 }, { t: 'gopnik', s: 'L', d: 80 }] },
      { cam: 860, spawns: [{ t: 'thief', s: 'R', d: 0 }, { t: 'thrower', s: 'L', d: 30 }, { t: 'bandit', s: 'R', d: 90 }, { t: 'gopnik', s: 'B', d: 150 }] },
      { cam: 1540, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'thrower', s: 'R', d: 60 }, { t: 'junkie', s: 'L', d: 120 }, { t: 'junkie', s: 'L', d: 180 }] },
      { cam: 2250, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 10 }, { t: 'gopnik', s: 'B', d: 30 }, { t: 'thrower', s: 'R', d: 120 }, { t: 'bandit', s: 'L', d: 200 }] },
      { cam: 2950, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'big', s: 'L', d: 60 }, { t: 'thrower', s: 'R', d: 150 }, { t: 'thief', s: 'L', d: 220 }, { t: 'junkie', s: 'R', d: 280 }] },
      { cam: 3640, boss: true, spawns: [{ t: 'boss3', s: 'R', d: 30 }] }
    ],
    ...genProps(4500, ['crate', 'box', 'crate'], 33, [{ t: 'bat', x: 900, y: 40 }, { t: 'bottle', x: 1800, y: 60 }, { t: 'pipe', x: 3000, y: 30 }]),
    npcs: [{ x: 700, kind: 'seller', f: 1 }, { x: 1900, kind: 'seller', f: -1 }, { x: 3300, kind: 'seller', f: 1 }]
  },
  {
    id: 4, name: 'ПАРКОВКА', sub: 'Парковка у ТРЦ. Байкеры, эвакуаторщики и одна сигнализация.', len: 4500, music: 'parking', build: buildParking,
    tint: 'rgba(80,40,10,0.14)', vig: 0.7, card: ['#1e1a30', '#ff8a3a'], winText: 'ПАРКОВКА СВОБОДНА!',
    waves: [
      { cam: 220, spawns: [{ t: 'biker', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 40 }, { t: 'gopnik', s: 'R', d: 80 }] },
      { cam: 860, spawns: [{ t: 'biker', s: 'R', d: 0 }, { t: 'biker', s: 'L', d: 60 }, { t: 'thrower', s: 'R', d: 120 }] },
      { cam: 1540, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'bandit', s: 'L', d: 50 }, { t: 'thief', s: 'R', d: 120 }, { t: 'biker', s: 'R', d: 200 }] },
      { cam: 2250, spawns: [{ t: 'biker', s: 'R', d: 0 }, { t: 'biker', s: 'L', d: 0 }, { t: 'junkie', s: 'R', d: 80 }, { t: 'junkie', s: 'L', d: 120 }, { t: 'big', s: 'R', d: 240 }] },
      { cam: 2950, spawns: [{ t: 'bandit', s: 'R', d: 0 }, { t: 'bandit', s: 'L', d: 30 }, { t: 'thrower', s: 'R', d: 90 }, { t: 'biker', s: 'L', d: 160 }, { t: 'big', s: 'R', d: 260 }, { t: 'biker', s: 'R', d: 320 }] },
      { cam: 3640, boss: true, spawns: [{ t: 'boss4', s: 'R', d: 30 }] }
    ],
    ...genProps(4500, ['tire', 'bin', 'tire', 'box'], 44, [{ t: 'pipe', x: 700, y: 40 }, { t: 'bat', x: 2000, y: 60 }, { t: 'brick', x: 2700, y: 30 }]),
    npcs: [{ x: 920, kind: 'guard', f: 1 }, { x: 3520, kind: 'guard', f: -1 }]
  },
  {
    id: 5, name: 'ФИНАЛЬНАЯ УЛИЦА', sub: 'Проспект ночью. Тот, кто держит весь город, ждёт в конце.', len: 5100, music: 'final', build: buildAvenue,
    tint: 'rgba(20,20,80,0.14)', vig: 0.65, card: ['#121a48', '#ff3a8a'], winText: 'АЛМАТЫ СВОБОДЕН!', final: true,
    waves: [
      { cam: 220, spawns: [{ t: 'gopnik', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 0 }, { t: 'bandit', s: 'R', d: 60 }, { t: 'junkie', s: 'L', d: 100 }] },
      { cam: 900, spawns: [{ t: 'biker', s: 'R', d: 0 }, { t: 'thrower', s: 'R', d: 40 }, { t: 'thief', s: 'L', d: 80 }, { t: 'big', s: 'L', d: 160 }] },
      { cam: 1600, spawns: [{ t: 'bandit', s: 'R', d: 0 }, { t: 'bandit', s: 'L', d: 0 }, { t: 'biker', s: 'R', d: 80 }, { t: 'gopnik', s: 'B', d: 120 }, { t: 'gopnik', s: 'B', d: 160 }] },
      { cam: 2300, spawns: [{ t: 'big', s: 'R', d: 0 }, { t: 'big', s: 'L', d: 40 }, { t: 'thrower', s: 'R', d: 140 }, { t: 'junkie', s: 'L', d: 200 }, { t: 'junkie', s: 'R', d: 240 }] },
      { cam: 3000, spawns: [{ t: 'biker', s: 'R', d: 0 }, { t: 'biker', s: 'L', d: 20 }, { t: 'bandit', s: 'R', d: 80 }, { t: 'thrower', s: 'L', d: 140 }, { t: 'big', s: 'R', d: 220 }, { t: 'thief', s: 'L', d: 260 }] },
      { cam: 3700, spawns: [{ t: 'boss', s: 'R', d: 0 }, { t: 'gopnik', s: 'L', d: 60 }, { t: 'gopnik', s: 'L', d: 90 }] },
      { cam: 4240, boss: true, spawns: [{ t: 'boss5', s: 'R', d: 30 }] }
    ],
    ...genProps(5100, ['bin', 'box', 'crate'], 55, [{ t: 'bat', x: 800, y: 40 }, { t: 'pipe', x: 2100, y: 60 }, { t: 'bottle', x: 3300, y: 30 }, { t: 'kazy', x: 4100, y: 50 }]),
    npcs: [{ x: 4370, kind: 'cop', f: 1 }, { x: 1950, kind: 'granny', sit: true, f: 1 }]
  }
];
LEVELS.forEach(L => { L.lights = []; });
LEVELS[0].tower = [146, 92]; LEVELS[4].tower = [600, 98];
const LEVEL1 = LEVELS[0];
const NPC_KINDS = {
  granny: { look: () => ({ scale: 0.9, skin: '#d9a27c', cap: 'scarf', capColor: pick(['#b33a5a', '#3a6ab3', '#c8a030']), top: pick(['#5a3a6a', '#3a4a5a', '#6a4a2a']), topStyle: 'coat', under: '#a08aa0', pants: '#3a2a3a', shoes: '#222', hair: '#ccc', bulk: 1.15, belly: 0.5, slim: 1.05 }),
    lines: ['Ой, балам, аккуратнее!', 'Милицию вызову!', 'В наше время так не дрались!', 'Вот это правильно!', 'Опять эти из третьего подъезда...', 'Чай будешь, сынок?'] },
  busker: { look: () => ({ skin: '#c8946a', hair: '#3a2a1a', hairStyle: 'messy', top: '#4a5a3a', topStyle: 'hoodie', pants: '#3a3a4a', shoes: '#222', beard: 'full', handItem: 'guitar' }),
    lines: ['Купи диск, братан!', 'Сыграю на заказ, только не бейте гитару!', 'Это лучше, чем на «Голосе»!', 'Звезда по имени Солнце...'] },
  seller: { look: () => ({ skin: '#d4a07a', cap: 'scarf', capColor: pick(['#e84a7a', '#ffd23a', '#3a8aff']), top: pick(['#3a8a6a', '#8a3a5a']), topStyle: 'coat', under: '#f4eee0', pants: '#2a2a3a', shoes: '#222', hair: '#222', bulk: 1.1, belly: 0.4 }),
    lines: ['Апорт! Настоящий апорт!', 'Дорогой, курт бери!', 'Скидка тем, кто дерётся!', 'Арбуз без косточек, мамой клянусь!'] },
  guard: { look: () => ({ skin: '#c49070', cap: 'cap', capColor: '#1a1a24', top: '#1a1a24', topStyle: 'jacket', under: '#3a3a3a', accent: '#ffd23a', pants: '#1a1a24', shoes: '#111', belly: 0.6, bulk: 1.1 }),
    lines: ['Я ничего не видел.', 'Оплата при выезде!', 'Мне за это не доплачивают.'] },
  cop: { look: () => ({ skin: '#c49070', cap: 'cap', capColor: '#2a3a6a', top: '#2a3a6a', topStyle: 'jacket', under: '#d8e0f0', accent: '#ffd23a', pants: '#1a2440', shoes: '#111', beard: 'mustache', belly: 0.5 }),
    lines: ['Я на обеде.', 'Разбирайтесь сами, у меня смена кончилась.', 'Протокол потом напишем.'] }
};
