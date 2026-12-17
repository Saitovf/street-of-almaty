'use strict';
// ===== Сущности: бойцы, игрок, враги, предметы, снаряды =====
const GRAV = 0.36;
const DOWN_P = { rot: -90, hy: 28, lean: 0, ht: 0, ff: [4, 0], fb: [-3, 0], hf: [-6, -8], hb: [-9, -6], sx: 1, lz: 0 };
const CROUCH_P = { hy: 16, lean: 32, ff: [9, 0], fb: [-8, 0], hf: [12, -12], hb: [8, -14], rot: 0 };

function legCycle(p, ph, amp) {
  const q = clonePose(p), s = Math.sin(ph), c = Math.cos(ph);
  q.ff = [1 + s * 9 * amp, Math.max(0, c) * 5 * amp];
  q.fb = [-1 - s * 9 * amp, Math.max(0, -c) * 5 * amp];
  q.hy = p.hy + Math.abs(c) * 1.2 - 0.6;
  return q;
}

class Fighter {
  constructor(look, x, y, stance) {
    this.look = prepLook(look); this.base = mergePose(STANCE, stance || {});
    this.x = x; this.y = y; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.facing = 1; this.state = 'idle'; this.st = 0; this.pose = clonePose(this.base);
    this.flash = 0; this.glint = 0; this.invuln = 0; this.hitSet = new Set(); this.hitIdx = -1;
    this.atk = null; this.af = 0; this.walkPh = 0; this.anim = 0; this.hitstun = 0;
    this.halfW = 10 * this.look.scale; this.height = 66 * this.look.scale;
    this.weapon = null; this.shakeT = 0; this.say = null; this.sayT = 0; this.alive = true; this.dying = false;
    this.bounced = false; this.hp = this.maxHp = 100; this.armor = 0; this.armorAcc = 0; this.pitch = 1; this.power = 1;
    this.juggle = 0; this.pendingDmg = 0; this.grabbed = null; this.grabbedBy = null;
  }
  setState(s) { this.state = s; this.st = 0; }
  speak(t, d) { this.say = t; this.sayT = d || 120; }
  startAttack(a) {
    this.atk = a; this.af = 0; this.setState('attack'); this.hitSet.clear(); this.hitIdx = -1;
    this.atkFrom = clonePose(this.pose);
    if (a.voice && Math.random() < 0.75) SFX.voice(a.voice, this.pitch);
  }
  tickAttack(targets) {
    const a = this.atk, f = ++this.af;
    if (a.move) for (const m of a.move) if (f >= m[0] && f < m[1]) this.vx = this.facing * m[2];
    if (a.whoosh === f) SFX.play('whoosh', this.look.scale > 1.2 ? 0.6 : 1);
    for (let i = 0; i < a.hits.length; i++) {
      const h = a.hits[i];
      if (f >= h.f[0] && f <= h.f[1]) {
        if (this.hitIdx !== i) { this.hitIdx = i; this.hitSet.clear(); }
        if (h.refresh && f > h.f[0] && (f - h.f[0]) % h.refresh === 0) this.hitSet.clear();
        doHits(this, h, targets);
      }
    }
    if (a.shock && f === a.shock.f) shockwave(this, a.shock, targets);
    if (a.throwAt === f) enemyThrow(this);
    if (a.charge && f > a.hits[0].f[0] && f < a.hits[0].f[1]) {
      const ahead = this.x + this.facing * 30;
      if (ahead < G.camX - 10 || ahead > G.camX + W + 10) this.af = a.hits[0].f[1];
    }
    if (f >= a.total) { this.atk = null; return true; }
    return false;
  }
  hittable() {
    if (!this.alive || this.invuln > 0) return false;
    if (this.state === 'down' || this.state === 'getup' || this.state === 'dead' || this.state === 'lifted' || this.state === 'thrown' || this.state === 'enter') return false;
    if (this.atk && this.atk.inv) return false;
    if (this.state === 'air' && this.juggle >= 3) return false;
    return true;
  }
  targetable() { return this.alive && !['down', 'getup', 'dead', 'air'].includes(this.state) && this.invuln <= 20; }
  takeHit(o, att) {
    if (this.grabbedBy && att !== this.grabbedBy) this.grabbedBy.releaseGrab();
    if (this.grabbed) this.releaseGrab();
    // супер-броня
    const armored = (this.atk && (this.atk.armor || this.atk.charge) && !o.kd) ||
      (this.armor > 0 && !o.kd && this.state !== 'hurt' && this.state !== 'air' && (this.armorAcc += o.dmg) < this.armor);
    if (armored) {
      this.hp -= o.dmg * (this.atk && this.atk.armor ? 0.5 : 1); this.flash = 4;
      if (this.hp > 0) return 'armor';
    }
    if (!armored) this.hp -= o.dmg;
    this.armorAcc = 0;
    this.flash = 5; this.glint = 0;
    if (att) this.facing = att.x > this.x ? 1 : -1;
    this.atk = null;
    if (this.hp <= 0) { this.hp = 0; this.dying = true; o = Object.assign({}, o, { kd: 1, launch: Math.max(o.launch || 0, 4.5), kb: Math.max(o.kb || 0, 3.5) }); }
    if (o.kd || this.z > 0 || this.state === 'air') {
      this.setState('air'); this.vx = o.dir * (o.kb || 3); this.vz = o.launch || 3.5; this.z = Math.max(this.z, 1); this.vy = 0;
      this.bounced = false; this.juggle++;
      SFX.voice(this.dying ? 'die' : 'hurt', this.pitch);
    } else {
      this.setState('hurt'); this.hitstun = o.stun || 18; this.vx = o.dir * (o.kb || 1) * 1.5; this.hurtAlt = Math.random() < 0.45;
      if (Math.random() < 0.35) SFX.voice('hurt', this.pitch);
    }
    return 'hit';
  }
  releaseGrab() {
    const e = this.grabbed;
    if (e) { e.grabbedBy = null; if (e.state === 'grabbed' || e.state === 'lifted') { e.setState('hurt'); e.hitstun = 10; e.z = 0; } }
    this.grabbed = null; this.grabCD = 30;
  }
  // общие состояния (урон, падение, подъём)
  commonState() {
    switch (this.state) {
      case 'hurt': this.vx *= 0.8; this.vy *= 0.6; if (--this.hitstun <= 0) this.setState('idle'); return true;
      case 'air': case 'thrown': case 'lifted': case 'grabbed': return true;
      case 'down':
        this.vx *= 0.75;
        if (this.st >= (this.dying ? 55 : 40)) {
          if (this.dying) { this.setState('dead'); this.onDeath && this.onDeath(); }
          else { this.setState('getup'); }
        }
        return true;
      case 'getup': this.vx = 0; if (this.st >= 22) { this.setState('idle'); this.juggle = 0; this.invuln = Math.max(this.invuln, this.isPlayer ? 50 : 6); } return true;
      case 'dead': this.vx = 0; return true;
    }
    return false;
  }
  phys() {
    this.x += this.vx; this.y += this.vy;
    if (this.state !== 'lifted' && this.state !== 'grabbed' && (this.z > 0 || this.vz > 0)) {
      const v = this.vz; this.vz -= GRAV; this.z += this.vz;
      if (this.z <= 0) { this.z = 0; this.onLand(v); }
    }
  }
  onLand(v) {
    if (this.state === 'air' || this.state === 'thrown') {
      if (this.pendingDmg) {
        this.hp -= this.pendingDmg; this.pendingDmg = 0; this.flash = 5;
        SFX.play('hit3'); addShake(5); spawnDust(this.x, this.y, 8);
        if (this.hp <= 0) { this.hp = 0; this.dying = true; SFX.voice('die', this.pitch); }
        this.setState('air');
      }
      if (!this.bounced && v < -2.2) {
        this.bounced = true; this.vz = -v * 0.4; this.z = 0.01; this.vx *= 0.55;
        spawnDust(this.x, this.y, 6); SFX.play('fall'); addShake(2.5);
        if (this.weapon && !this.isPlayer) this.dropWeapon();
      } else { this.setState('down'); this.vx *= 0.4; this.vz = 0; spawnDust(this.x, this.y, 4); if (this.weapon) this.dropWeapon(); }
    } else if (this.state === 'jump' || this.state === 'jatk') {
      this.atk = null; this.setState('land'); this.vz = 0; spawnDust(this.x, this.y, 3); SFX.play('land');
    } else this.vz = 0;
  }
  dropWeapon() {
    if (!this.weapon) return;
    const it = new Item(this.weapon.type, this.x, this.y); it.z = 20; it.vz = 3; it.vx = rnd(-1.5, 1.5); it.uses = this.weapon.uses;
    G.items.push(it); this.weapon = null;
  }
  basicPose() {
    const b = this.base;
    switch (this.state) {
      case 'idle': { const q = clonePose(b), br = Math.sin(this.anim * 0.09); q.hy += br * 0.5; q.hf[1] += br * 0.8; q.hb[1] += br * 0.6; if (this.weapon) q.hf = [12, 6]; return q; }
      case 'walk': case 'enter': {
        this.walkPh += 0.2; const q = legCycle(b, this.walkPh, 1), s = Math.sin(this.walkPh);
        q.hf = [b.hf[0] + s * 2.5, b.hf[1]]; q.hb = [b.hb[0] - s * 2.5, b.hb[1]]; if (this.weapon) q.hf = [12, 6]; return q;
      }
      case 'run': case 'flee': {
        this.walkPh += 0.34; const q = legCycle(b, this.walkPh, 1.6), s = Math.sin(this.walkPh);
        q.lean = b.lean + 14; q.hf = [4 + s * 10, -2]; q.hb = [2 - s * 10, -2]; return q;
      }
      case 'hurt': {
        const k = clamp(this.hitstun / 12, 0, 1);
        const hp = this.hurtAlt ? { lean: 28, ht: 18, hf: [6, -10], hb: [4, -10], hy: 24 } : { lean: -16, ht: -20, hf: [-3, -4], hb: [-7, -6], hx: -2 };
        return lerpPose(b, mergePose(b, hp), k);
      }
      case 'air': return mergePose(b, { rot: clamp(-this.st * 7, -80, 0), lean: -10, ht: -20, ff: [10, 12], fb: [2, 6], hf: [-10, 12], hb: [-4, 16] });
      case 'thrown': return mergePose(b, { rot: -90 - this.st * 16, ff: [8, 8], fb: [0, 4], hf: [-6, 12], hb: [-2, 14] });
      case 'lifted': return mergePose(b, { rot: -90 * clamp(this.st / 10, 0, 1), ff: [8, 8], fb: [0, 4], hf: [-6, 12], hb: [-2, 14], ht: -10 });
      case 'down': case 'dead': return mergePose(b, DOWN_P);
      case 'getup': {
        const k = this.st / 22, d = mergePose(b, DOWN_P), c = mergePose(b, CROUCH_P);
        return k < 0.5 ? lerpPose(d, c, k * 2) : lerpPose(c, b, (k - 0.5) * 2);
      }
      case 'grabbed': return mergePose(b, { lean: 22, ht: 14, hf: [6, -8], hb: [3, -10], hy: 25 });
      case 'jump': return mergePose(b, this.vz > 0 ? { ff: [7, 13], fb: [-6, 9], hf: [8, 12], hb: [2, 12], lean: 2 } : { ff: [7, 5], fb: [-6, 3], hf: [10, 8], hb: [4, 8], lean: 4 });
      case 'land': return mergePose(b, { hy: 21, lean: 14 });
      case 'dodge': return mergePose(b, { hy: 21, lean: 28, hf: [6, -4], hb: [2, -6], ff: [10, 0], fb: [-12, 0] });
      case 'grab': return mergePose(b, { hf: [16, 2], hb: [14, 0], lean: 10 });
      case 'throw': {
        const up = mergePose(b, { hf: [4, 28], hb: [0, 28], lean: -8, hy: 29 });
        if (this.st < 12) return lerpPose(mergePose(b, { hf: [14, 4], hb: [12, 4] }), up, this.st / 12);
        return lerpPose(up, mergePose(b, { hf: [22, 6], hb: [18, 4], lean: 18 }), clamp((this.st - 12) / 5, 0, 1));
      }
      case 'victory': return mergePose(b, { hf: [4, 26 + Math.sin(this.anim * 0.2) * 2], hb: [6, 0], lean: -4, ht: -10 });
      case 'taunt': return mergePose(b, { hy: 13, ff: [10, 0], fb: [-6, 0], lean: 14, hf: [13, -4], hb: [9, -6], ht: Math.sin(this.anim * 0.1) * 5 });
      case 'steal': return mergePose(b, { hf: [18, -6], hb: [10, -4], lean: 22 });
      case 'roar': return mergePose(b, { hf: [10, 26], hb: [2, 26], lean: -16, ht: -24, hy: 28 });
      case 'sit': return mergePose(b, { hy: 14, ff: [13, 0], fb: [11, 0], hf: [12, -8], hb: [9, -9], lean: -3 });
      default: return clonePose(b);
    }
  }
  updatePose() {
    if ((this.state === 'attack' || this.state === 'jatk' || this.state === 'knee') && this.atk) {
      let p = animPose(this.atk.keys, this.af, this.atkFrom);
      const rl = this.atk.runLegs;
      if (rl && this.af >= rl[0] && this.af < rl[1]) { this.walkPh += 0.45; const q = legCycle(p, this.walkPh, 1.4); q.lean = p.lean; p = q; }
      this.pose = p;
    } else this.pose = this.basicPose();
    this.mouth = this.state === 'hurt' || this.state === 'air' || this.state === 'roar' || (this.atk && this.af < 12 && this.atk.voice);
  }
  timers() {
    this.anim++; this.st++;
    if (this.invuln > 0) this.invuln--; if (this.flash > 0) this.flash--; if (this.glint > 0) this.glint--;
    if (this.shakeT > 0) this.shakeT--; if (this.sayT > 0 && --this.sayT === 0) this.say = null;
  }
}

// ===================== ИГРОК =====================
class Player extends Fighter {
  constructor(ch, x, y) {
    super(ch.look, x || 70, y == null ? 44 : y, ch.stance);
    this.ch = ch; this.hp = this.maxHp = ch.hp; this.speed = ch.speed; this.power = ch.power; this.pitch = ch.pitch; this.isPlayer = true;
    const r = n => mkAtk(this.base, A[n]);
    this.combo = ch.combo.map(r); this.heavyA = r(ch.heavy); this.specA = r(ch.special);
    this.jumpA = r('jumpKick'); this.diveA = r('diveKick'); this.runA = r('runAtk'); this.swingA = r('swing');
    this.throwA = r('throwItem'); this.kneeA = r('knee'); this.pickA = r('pickup');
    this.comboIdx = -1; this.buf = {}; this.running = false; this.tapDir = 0; this.tapT = -99; this.grabCD = 0; this.jumpAtkUsed = false;
    this.knees = 0; this.grabT = 0; this.demoT = 0;
  }
  bufferInput() {
    for (const k of ['atk', 'heavy', 'special', 'jump', 'dodge', 'pick']) {
      if (Input.hit(k)) this.buf[k] = 9; else if (this.buf[k] > 0) this.buf[k]--;
    }
    if (Input.hit('right')) { if (this.tapDir === 1 && G.t - this.tapT < 15) this.running = true; this.tapDir = 1; this.tapT = G.t; }
    if (Input.hit('left')) { if (this.tapDir === -1 && G.t - this.tapT < 15) this.running = true; this.tapDir = -1; this.tapT = G.t; }
    if (Input.down.run && (Input.down.left || Input.down.right)) this.running = true;
  }
  take(k) { if (this.buf[k] > 0) { this.buf[k] = 0; return true; } return false; }
  targets() { return G.ents.filter(e => e.isEnemy && e.alive).concat(G.props.filter(p => p.alive)); }
  takeHit(o, att) {
    const r = super.takeHit(o, att);
    if (r === 'hit') { G.combo = 0; G.comboT = 0; this.comboIdx = -1; this.running = false; addShake(o.kd ? 5 : 2); }
    return r;
  }
  update() {
    this.timers(); if (this.grabCD > 0) this.grabCD--;
    const ix = (Input.down.right ? 1 : 0) - (Input.down.left ? 1 : 0), iy = (Input.down.down ? 1 : 0) - (Input.down.up ? 1 : 0);
    if (ix === 0 || ix !== this.facing) { if (this.state !== 'run') this.running = this.running && ix === this.facing; }
    if (ix === 0) this.running = false;
    if (!this.commonState()) switch (this.state) {
      case 'idle': case 'walk': case 'run': this.ground(ix, iy); break;
      case 'attack': {
        this.vx *= 0.72; this.vy *= 0.5;
        const a = this.atk;
        if (a && !a.inv && this.buf.special > 0) { this.take('special'); this.doSpecial(); break; }
        if (a && a.cancel != null && this.af >= a.cancel && this.comboIdx >= 0) {
          if (this.buf.atk > 0 && this.comboIdx < this.combo.length - 1) { this.take('atk'); this.comboIdx++; if (ix) this.facing = ix; this.startAttack(this.combo[this.comboIdx]); break; }
          if (this.buf.heavy > 0) { this.take('heavy'); this.comboIdx = -1; this.startAttack(this.heavyA); break; }
        }
        if (a === this.throwA && this.af === 9) this.releaseThrownWeapon();
        if (this.tickAttack(this.targets())) { this.comboIdx = -1; this.setState('idle'); }
        if (this.atk && this.atk.inv && this.st % 3 === 0) addTrail(this, 'rgba(255,200,80,0.35)');
        break;
      }
      case 'jump':
        if (!this.jumpAtkUsed) {
          if (this.take('atk')) { this.jumpAtkUsed = true; this.startAttack(this.jumpA); this.state = 'jatk'; }
          else if (this.take('heavy')) { this.jumpAtkUsed = true; this.startAttack(this.diveA); this.state = 'jatk'; this.vx = this.facing * 4.2; this.vz = Math.min(this.vz, -1.5); }
        }
        break;
      case 'jatk': this.tickAttack(this.targets()); if (!this.atk) this.atk = this.jumpA, this.af = 80; break;
      case 'land': this.vx *= 0.6; this.vy = 0; if (this.st >= 6) this.setState('idle'); break;
      case 'dodge':
        this.vx *= 0.9; this.vy *= 0.9; if (this.st % 2 === 0) addTrail(this, 'rgba(120,200,255,0.4)');
        if (this.st >= 18) this.setState('idle'); break;
      case 'grab': this.grabUpdate(ix); break;
      case 'knee': {
        const e = this.grabbed; this.vx = 0; this.vy = 0;
        if (e) { e.x = this.x + this.facing * 17 * this.look.scale; e.y = this.y; }
        if (this.af === 4 && e) {
          const last = ++this.knees >= 3;
          landHit(this, e, { dmg: 6 * this.power, stun: 40, kb: last ? 3.5 : 0, kd: last, launch: last ? 4 : 0, dir: this.facing });
          if (!last && e.alive && !e.dying && e.state === 'hurt') { e.setState('grabbed'); e.grabbedBy = this; }
          else { this.grabbed = null; e.grabbedBy = null; }
        }
        if (this.tickAttack([])) this.setState(this.grabbed ? 'grab' : 'idle');
        break;
      }
      case 'throw': this.throwUpdate(); break;
      case 'pickup': this.vx = 0; this.vy = 0; if (this.st === 6) this.doPickup(); if (this.st >= 12) this.setState('idle'); break;
      case 'victory': this.vx = 0; this.vy = 0; break;
    }
    if (this.state === 'pickup') this.pose = animPose(this.pickA.keys, this.st, this.base); else this.updatePose();
    this.phys();
    // границы
    this.y = clamp(this.y, 0, DEPTH);
    this.x = clamp(this.x, Math.max(12, G.camX + 12), Math.min(G.level.len - 12, G.camX + W - 12));
    pushOutProps(this);
  }
  ground(ix, iy) {
    if (this.take('special')) return this.doSpecial();
    if (this.take('jump')) return this.doJump(ix);
    if (this.take('dodge')) return this.doDodge(ix, iy);
    if (this.take('pick')) return this.tryPick();
    if (this.take('atk')) {
      if (ix) this.facing = ix;
      if (this.weapon) { if (ITEMS[this.weapon.type].throwOnly) return this.startAttack(this.throwA); this.comboIdx = -1; return this.startAttack(this.swingA); }
      if (this.state === 'run') { this.comboIdx = -1; this.running = false; return this.startAttack(this.runA); }
      this.comboIdx = 0; return this.startAttack(this.combo[0]);
    }
    if (this.take('heavy')) {
      if (ix) this.facing = ix;
      if (this.weapon) { this.comboIdx = -1; return this.startAttack(this.throwA); }
      this.comboIdx = -1; return this.startAttack(this.heavyA);
    }
    const sp = this.speed * (this.running ? 1.75 : 1);
    this.vx = ix * sp; this.vy = iy * this.speed * 0.62;
    if (ix) this.facing = ix;
    const ns = (ix || iy) ? (this.running ? 'run' : 'walk') : 'idle';
    if (ns !== this.state) this.state = ns;
    if (ix && !this.weapon && this.grabCD <= 0 && !this.running) {
      const e = G.ents.find(e => e.isEnemy && e.alive && e.cfg.grab && !e.dying && ['idle', 'walk', 'hurt', 'taunt'].includes(e.state) && e.z === 0 &&
        Math.abs(e.y - this.y) < 7 && (e.x - this.x) * this.facing > 4 && (e.x - this.x) * this.facing < 21 * this.look.scale);
      if (e) this.startGrab(e);
    }
  }
  doSpecial() {
    if (this.hp <= 7) { SFX.play('armor'); return; }
    this.hp -= 6; SFX.play('special'); G.flash = 5; this.comboIdx = -1; this.startAttack(this.specA);
  }
  doJump(ix) { this.setState('jump'); this.vz = this.ch.jump; this.vx = ix * this.speed * (this.running ? 1.6 : 1.05); this.vy = 0; this.jumpAtkUsed = false; SFX.play('jump'); }
  doDodge(ix, iy) {
    const d = ix || (iy ? 0 : -this.facing);
    this.setState('dodge'); this.vx = d * 4.8; this.vy = iy * 3; this.invuln = 14; SFX.play('dodge');
  }
  tryPick() {
    const it = G.items.filter(i => i.z <= 0.1 && Math.abs(i.x - this.x) < 24 && Math.abs(i.y - this.y) < 11).sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
    if (it) { this.pickTarget = it; this.setState('pickup'); this.vx = 0; }
    else if (this.weapon) { this.dropWeapon(); SFX.play('land'); }
  }
  doPickup() {
    const it = this.pickTarget; this.pickTarget = null;
    if (!it || !G.items.includes(it)) return;
    const d = ITEMS[it.t];
    if (d.heal) {
      this.hp = Math.min(this.maxHp, this.hp + d.heal); SFX.play('eat'); popText(this.x, this.y, 80, '+' + d.heal + ' ' + d.name, '#7dff8a');
    } else if (d.score != null) {
      const v = it.t === 'wallet' ? it.value : d.score; G.score += v; SFX.play('coin'); popText(this.x, this.y, 80, '+' + v + ' ₸', '#ffe14a');
    } else if (d.weapon) {
      if (this.weapon) this.dropWeapon();
      this.weapon = { type: it.t, uses: it.uses != null ? it.uses : d.uses, dmg: d.dmg }; SFX.play('pickup');
    }
    G.items.splice(G.items.indexOf(it), 1);
  }
  releaseThrownWeapon() {
    if (!this.weapon) return;
    const s = this.look.scale;
    const p = new Proj(this.weapon.type, this.x + this.facing * 14 * s, this.y, this.z + 46 * s, this.facing * 7.5, 0.6, this, ITEMS[this.weapon.type].dmg + 4);
    p.uses = this.weapon.uses; G.projs.push(p); this.weapon = null;
  }
  startGrab(e) {
    this.setState('grab'); this.grabbed = e; e.grabbedBy = this; e.setState('grabbed'); e.atk = null; e.vx = 0; e.vy = 0;
    Director.rel(e); this.grabT = 0; this.knees = 0; this.vx = 0; this.vy = 0; SFX.play('grab');
  }
  grabUpdate(ix) {
    const e = this.grabbed; this.vx = 0; this.vy = 0;
    if (!e || !e.alive || e.state !== 'grabbed') { this.grabbed = null; this.setState('idle'); return; }
    if ((Input.hit('left') && this.facing === 1) || (Input.hit('right') && this.facing === -1)) { this.facing *= -1; SFX.play('whoosh', 0.6); }
    e.x = this.x + this.facing * 17 * this.look.scale; e.y = this.y; e.facing = -this.facing;
    if (++this.grabT > 120) { this.releaseGrab(); e.vx = this.facing * 3; this.vx = -this.facing * 2; this.setState('idle'); return; }
    if (this.take('atk')) { this.startAttack(this.kneeA); this.state = 'knee'; return; }
    if (this.take('heavy')) { this.setState('throw'); e.setState('lifted'); SFX.voice('grunt', this.pitch); return; }
    if (this.take('jump') || this.take('dodge')) { this.releaseGrab(); this.setState('idle'); }
  }
  throwUpdate() {
    const e = this.grabbed, s = this.look.scale; this.vx = 0; this.vy = 0;
    if (e && e.alive) {
      if (this.st < 12) {
        const k = this.st / 12;
        e.facing = -this.facing; e.x = this.x + this.facing * lerp(17 * s, -28, k); e.z = lerp(0, 44 * s, k); e.y = this.y + 0.5;
      } else if (this.st === 16) {
        e.setState('thrown'); e.vx = this.facing * 6.5; e.vz = 2.4; e.z = 40 * s; e.pendingDmg = Math.round(18 * this.power);
        e.thrower = this; e.bounced = false; e.grabbedBy = null; e.hitSet = new Set(); this.grabbed = null; this.grabCD = 30;
        SFX.play('whoosh', 0.6); SFX.voice('yell', e.pitch);
      }
    }
    if (this.st >= 26) { this.grabbed = null; this.setState('idle'); }
  }
}

// ===================== ВРАГИ =====================
const Director = {
  set: new Set(),
  max() { const n = G.ents.filter(e => e.isEnemy && e.alive && !e.dying && !e.cfg.boss).length; return n >= 4 ? 3 : 2; },
  req(e) { if (this.set.size < this.max()) { this.set.add(e); return true; } return false; },
  rel(e) { this.set.delete(e); },
  clear() { this.set.clear(); }
};

class Enemy extends Fighter {
  constructor(type, x, y) {
    const cfg = ETYPES[type];
    super(cfg.look(), x, y, cfg.stance);
    this.type = type; this.cfg = cfg; this.isEnemy = true;
    this.hp = this.maxHp = cfg.hp; this.name = pick(cfg.names); this.cool = rndi(30, 70);
    this.side = 1; this.slotT = 0; this.offY = rnd(-20, 20); this.slotD = rnd(80, 120); this.freeze = 0;
    this.armor = cfg.armor || 0; this.pitch = rnd(cfg.pitch[0], cfg.pitch[1]); this.stolen = 0; this.phase = 1; this.throwsLeft = 0; this.intro = 0;
    this.atks = {};
    for (const n of cfg.attacks) {
      if (n === 'flail') this.atks.flail = [6, 12, 20].map(w => mkAtk(this.base, flail(w)));
      else if (n === 'lunge') this.atks.lunge = [8, 16].map(w => mkAtk(this.base, lunge(w)));
      else this.atks[n] = mkAtk(this.base, A[n]);
    }
    if (cfg.weapon) this.weapon = { type: cfg.weapon, uses: 9, dmg: ITEMS[cfg.weapon].dmg };
  }
  attack(n) {
    let a = this.atks[n]; if (Array.isArray(a)) a = pick(a);
    this.startAttack(a); this.glint = 12; this.angry = true;
  }
  endAttack() { Director.rel(this); this.setState('idle'); this.angry = false; this.cool = rndi(this.cfg.cool[0], this.cfg.cool[1]); if (this.cfg.boss) this.cool = Math.round(this.cool * [1, 1, 0.7, 0.45][this.phase]); }
  takeHit(o, att) {
    const r = super.takeHit(o, att);
    if (r === 'hit') {
      Director.rel(this); this.angry = false;
      if (this.state === 'air' && this.stolen) this.dropWallet();
      if (Math.random() < 0.06 && !this.cfg.boss) this.speak(pick(HURT_LINES), 60);
    }
    G.lastHit = this; G.lastHitT = 180;
    return r;
  }
  dropWallet() {
    const it = new Item('wallet', this.x, this.y); it.value = this.stolen + 200; it.z = 20; it.vz = 3; G.items.push(it); this.stolen = 0;
  }
  onDeath() {
    Director.rel(this); G.kills++;
    const pts = Math.round(this.cfg.score * mult()); G.score += pts; popText(this.x, this.y, 70, '+' + pts, '#fff');
    if (this.stolen) this.dropWallet();
    if (!this.cfg.boss && Math.random() < 0.16) { const it = new Item(pick(['baursak', 'apple', 'samsa', 'money']), this.x, this.y); it.z = 10; it.vz = 3; G.items.push(it); }
    if (this.cfg.boss && G.wave && G.wave.boss) bossDefeated(this);
  }
  update() {
    this.timers();
    if (this.state === 'thrown' && this.z > 2) thrownCollide(this);
    if (!this.commonState()) switch (this.state) {
      case 'enter': this.enterUpdate(); break;
      case 'idle': case 'walk':
        if (this.freeze > 0) { this.freeze--; this.vx *= 0.5; this.vy *= 0.5; this.state = 'idle'; if (this.freeze % 9 === 0) this.facing *= -1; }
        else if (this.cfg.thief) this.thiefThink();
        else if (this.cfg.boss) this.bossThink();
        else this.think();
        break;
      case 'flee': this.vx = this.fleeDir * this.cfg.speed * 1.15; this.vy = 0; this.facing = this.fleeDir;
        if (this.x < G.camX - 60 || this.x > G.camX + W + 60) { this.alive = false; this.escaped = true; G.ents.splice(G.ents.indexOf(this), 1); return; }
        break;
      case 'attack': this.vx *= 0.75; this.vy *= 0.5; if (this.tickAttack([G.player])) this.endAttack(); break;
      case 'taunt': this.vx = 0; this.vy = 0; if (this.st > 100) this.setState('idle'); break;
      case 'steal': this.vx = 0; this.vy = 0;
        if (this.st === 8) {
          const p = G.player;
          if (p && Math.abs(p.x - this.x) < 26 && Math.abs(p.y - this.y) < 10 && p.targetable()) {
            const v = 300; G.score = Math.max(0, G.score - v); this.stolen += v; SFX.play('steal');
            popText(p.x, p.y, 84, '-' + v + ' ₸', '#ff5a5a'); this.speak(pick(this.cfg.lines), 90);
          }
        }
        if (this.st >= 16) { if (this.stolen) { this.state = 'flee'; this.st = 0; this.fleeDir = this.x < G.camX + W / 2 ? -1 : 1; } else this.setState('idle'); }
        break;
      case 'roar': this.vx = 0; this.vy = 0;
        if (this.st === 18) { const p = G.player; addShake(7); spawnRing(this.x, this.y, 120); if (p && Math.abs(p.x - this.x) < 120 && Math.abs(p.y - this.y) < 30 && p.hittable()) landHit(this, p, { dmg: 4, kd: 1, launch: 3, kb: 4, dir: sgn(p.x - this.x) }); }
        if (this.st === 34) { const sm = (this.cfg.summon || [['gopnik', 'gopnik'], ['gopnik', 'junkie']])[this.phase - 2] || ['gopnik', 'gopnik']; spawnEnemy(sm[0], 'L'); spawnEnemy(sm[1], 'R'); }
        if (this.st >= 75) { this.setState('idle'); this.cool = 30; }
        break;
    }
    this.updatePose();
    this.phys();
    this.clampPos();
    if (this.state === 'dead' && this.st > 45) { this.alive = false; Director.rel(this); }
  }
  clampPos() {
    if (this.state === 'enter' || this.state === 'flee') return;
    this.y = clamp(this.y, 0, DEPTH);
    const lo = G.camX + 8, hi = G.camX + W - 8;
    if (this.x < lo) { this.x = lo; if (this.state === 'air' || this.state === 'thrown') this.vx = Math.abs(this.vx) * 0.4; }
    if (this.x > hi) { this.x = hi; if (this.state === 'air' || this.state === 'thrown') this.vx = -Math.abs(this.vx) * 0.4; }
    if (this.state === 'idle' || this.state === 'walk') pushOutProps(this);
  }
  enterUpdate() {
    const mx = this.enterX - this.x, my = this.enterY - this.y, sp = Math.max(1.2, this.cfg.speed);
    this.vx = clamp(mx * 0.1, -sp, sp); this.vy = clamp(my * 0.1, -sp * 0.7, sp * 0.7);
    this.facing = Math.abs(mx) > 2 ? sgn(mx) : this.facing;
    if (Math.abs(mx) < 4 && Math.abs(my) < 3) {
      this.setState('idle'); this.vx = 0; this.vy = 0;
      this.side = G.player && this.x < G.player.x ? -1 : 1;
      if (this.cfg.boss) this.bossIntro();
      else if (Math.random() < 0.45 && this.cfg.lines.length) this.speak(pick(this.cfg.lines), 110);
    }
  }
  moveTo(tx, ty, sp) {
    const mx = tx - this.x, my = ty - this.y;
    if (Math.abs(mx) > 3 || Math.abs(my) > 2) {
      this.vx = clamp(mx * 0.15, -sp, sp); this.vy = clamp(my * 0.15, -sp * 0.6, sp * 0.6); this.state = 'walk';
    } else { this.vx = 0; this.vy = 0; this.state = 'idle'; }
  }
  think() {
    const p = G.player, cfg = this.cfg;
    if (!p || !p.alive || G.endT) { this.vx = 0; this.vy = 0; this.state = 'idle'; return; }
    const dx = p.x - this.x, dy = p.y - this.y, adx = Math.abs(dx);
    this.facing = dx >= 0 ? 1 : -1;
    if (this.cool > 0) this.cool--;
    const pOk = p.targetable();
    let has = Director.set.has(this);
    if (!has && this.cool <= 0 && pOk && Math.random() < 0.05) has = Director.req(this);
    if (has && !pOk) { Director.rel(this); has = false; }
    let tx, ty, sp = cfg.speed;
    if (has) {
      if (this.atks.big_charge && adx > 110 && adx < 330 && Math.abs(dy) < 8 && Math.random() < 0.04) return this.attack('big_charge');
      if (this.atks.lunge && adx > 36 && adx < 70 && Math.abs(dy) < 6 && Math.random() < 0.05) return this.attack('lunge');
      const side = this.x < p.x ? -1 : 1;
      if (cfg.ranged) { // метатель держит дистанцию и кидает
        if (adx > 70 && adx < 250 && Math.abs(dy) < 10) return this.attack('e_throw');
        this.moveTo(clamp(p.x + side * 150, G.camX + 24, G.camX + W - 24), p.y, sp); this.facing = dx >= 0 ? 1 : -1; return;
      }
      tx = p.x + side * cfg.range * 0.85; ty = p.y; sp *= 1.15;
      if (Math.abs(this.x - tx) < 7 && Math.abs(dy) < 4) {
        const opts = Object.keys(this.atks).filter(n => n !== 'big_charge' && n !== 'lunge');
        return this.attack(pick(opts));
      }
    } else {
      if (--this.slotT <= 0) {
        this.slotT = rndi(60, 160); this.offY = rnd(-26, 26); this.slotD = rnd(70, 130);
        const others = G.ents.filter(e => e.isEnemy && e.alive && e !== this);
        const leftN = others.filter(e => e.x < p.x).length, rightN = others.length - leftN;
        if (leftN > rightN + 1) this.side = 1; else if (rightN > leftN + 1) this.side = -1; else if (Math.random() < 0.2) this.side *= -1;
      }
      tx = clamp(p.x + this.side * this.slotD, G.camX + 24, G.camX + W - 24); ty = clamp(p.y + this.offY, 2, DEPTH - 2); sp *= 0.8;
      if (this.type === 'gopnik' && this.state === 'idle' && Math.random() < 0.004) { this.setState('taunt'); if (Math.random() < 0.6) this.speak(pick(cfg.lines), 100); return; }
    }
    this.moveTo(tx, ty, sp);
    this.facing = dx >= 0 ? 1 : -1;
    if (cfg.erratic) {
      this.vx += rnd(-1, 1) * 1.3; this.vy += rnd(-1, 1) * 0.7;
      if (Math.random() < 0.008) { this.freeze = rndi(15, 45); if (Math.random() < 0.5) SFX.voice('laugh', this.pitch); }
      if (Math.random() < 0.003) this.speak(pick(cfg.lines), 90);
    }
  }
  thiefThink() {
    const p = G.player; if (!p) return;
    const dx = p.x - this.x, dy = p.y - this.y;
    this.facing = dx >= 0 ? 1 : -1;
    if (this.cool > 0) { this.cool--; this.moveTo(clamp(p.x - sgn(dx) * 110, G.camX + 20, G.camX + W - 20), clamp(p.y + this.offY, 0, DEPTH), this.cfg.speed * 0.7); return; }
    if (!p.targetable() || p.state === 'attack') { this.moveTo(clamp(p.x - sgn(dx) * 70, G.camX + 20, G.camX + W - 20), p.y, this.cfg.speed * 0.6); return; }
    this.moveTo(p.x - sgn(dx) * 14, p.y, this.cfg.speed);
    if (Math.abs(dx) < 20 && Math.abs(dy) < 6) { this.setState('steal'); this.cool = 60; }
  }
  bossIntro() {
    this.intro = 150; G.bossBanner = 200;
    this.speak(this.cfg.intro[0], 110);
  }
  bossThink() {
    const p = G.player, hpPct = this.hp / this.maxHp;
    const ph = hpPct > 0.66 ? 1 : hpPct > 0.33 ? 2 : 3;
    if (ph > this.phase) {
      this.phase = ph; this.setState('roar'); this.invuln = 80; SFX.voice('roar'); addShake(6);
      this.speak(this.cfg.phaseLines[ph - 2], 140); return;
    }
    if (!p || !p.alive || G.endT) { this.state = 'idle'; this.vx = 0; this.vy = 0; return; }
    const dx = p.x - this.x, dy = p.y - this.y, adx = Math.abs(dx);
    this.facing = dx >= 0 ? 1 : -1;
    const sp = this.cfg.speed * (1 + 0.18 * (ph - 1));
    const M = this.cfg.moves;
    if (this.intro > 0) { this.intro--; if (this.intro === 30) { this.speak(this.cfg.intro[1], 80); SFX.voice('roar'); } this.state = 'idle'; this.vx = 0; this.vy = 0; return; }
    if (this.throwsLeft > 0 && this.cool <= 0) { this.throwsLeft--; this.cool = 6; return this.attack(M.throwAnim); }
    if (this.cool > 0 || !p.targetable()) {
      this.cool--;
      if (--this.slotT <= 0) { this.slotT = rndi(50, 120); this.offY = rnd(-20, 20); this.side = this.x < p.x ? -1 : 1; }
      this.moveTo(clamp(p.x + this.side * 100, G.camX + 30, G.camX + W - 30), clamp(p.y + this.offY, 0, DEPTH), sp * 0.7);
      this.facing = dx >= 0 ? 1 : -1; return;
    }
    if (M.lariat && ph >= M.lariat && adx > 150 && Math.abs(dy) < 10 && Math.random() < 0.035) return this.attack('boss_lariat');
    if (M.stomp && ph >= M.stomp && adx < 140 && Math.random() < 0.02) return this.attack('boss_stomp');
    if (M.throw && ph >= M.throw && adx > 100 && Math.random() < 0.025) { this.throwsLeft = M.n - 1 + (ph - M.throw); return this.attack(M.throwAnim); }
    const side = this.x < p.x ? -1 : 1, tx = p.x + side * this.cfg.range * 0.85;
    if (Math.abs(this.x - tx) < 8 && Math.abs(dy) < 5) return this.attack(M.melee);
    this.moveTo(tx, p.y, sp * 1.1); this.facing = dx >= 0 ? 1 : -1;
  }
}

// ===================== Объекты окружения =====================
const PROPDEF = {
  bin: { hp: 3, hw: 12, h: 30, snd: 'metal', loot: ['baursak', 'samsa', 'bottle', 'money', 'brick'], cols: ['#2f6b3a', '#3d8a4b', '#1f4a28', '#555'] },
  box: { hp: 1, hw: 11, h: 18, snd: 'wood', loot: ['money', 'apple', 'baursak'], cols: ['#b8915a', '#d0a870', '#8a6a40'] },
  crate: { hp: 2, hw: 13, h: 24, snd: 'wood', loot: ['kazy', 'bat', 'samsa', 'apple'], cols: ['#8a5a30', '#a8703c', '#5a3a1e'] },
  tire: { hp: 2, hw: 13, h: 20, snd: 'fall', loot: ['money', 'pipe', 'samsa', 'baursak'], cols: ['#1a1a1a', '#2a2a2a', '#444'] }
};
class Prop {
  constructor(k, x, y) { const d = PROPDEF[k]; this.k = k; this.x = x; this.y = y; this.z = 0; this.hp = d.hp; this.halfW = d.hw; this.height = d.h; this.isProp = true; this.alive = true; this.shakeT = 0; }
  hittable() { return this.alive; }
  takeHit(o) {
    this.hp--; this.shakeT = 8; const d = PROPDEF[this.k]; SFX.play(d.snd);
    if (this.hp <= 0) {
      this.alive = false; G.score += 100;
      for (let i = 0; i < 12; i++) G.parts.push({ type: 'debris', x: this.x + rnd(-8, 8), y: this.y, z: rnd(5, this.height), vx: rnd(-3, 3) + (o.dir || 0) * 1.5, vz: rnd(2, 6), life: rndi(40, 70), max: 70, col: pick(d.cols), size: rnd(2, 5), rot: rnd(0, 6), vr: rnd(-0.4, 0.4) });
      spawnDust(this.x, this.y, 6);
      const it = new Item(pick(d.loot), this.x, this.y); it.z = 12; it.vz = 3; it.vx = (o.dir || 0) * 0.6; G.items.push(it);
    }
    return 'hit';
  }
}
function pushOutProps(f) {
  for (const p of G.props) {
    if (!p.alive) continue;
    const dx = f.x - p.x, dy = f.y - p.y;
    if (Math.abs(dy) < 6 && Math.abs(dx) < p.halfW + 6 && f.z < p.height) {
      f.x = p.x + sgn(dx) * (p.halfW + 6);
      // обход препятствия по глубине
      let dir = sgn(dy || 1); if (p.y + dir * 7 < 0 || p.y + dir * 7 > DEPTH) dir = -dir;
      f.y = clamp(f.y + dir * 1.2, 0, DEPTH);
    }
  }
}

class Item {
  constructor(t, x, y) { this.t = t; this.x = x; this.y = y; this.z = 0; this.vz = 0; this.vx = 0; this.age = 0; }
  update() {
    this.age++;
    if (this.z > 0 || this.vz > 0) { this.vz -= GRAV; this.z += this.vz; this.x += this.vx; if (this.z <= 0) { this.z = 0; if (this.vz < -2) { this.vz = -this.vz * 0.3; this.z = 0.01; } else this.vz = 0; this.vx *= 0.5; } }
  }
}
class Proj {
  constructor(t, x, y, z, vx, vz, owner, dmg) { this.t = t; this.x = x; this.y = y; this.z = z; this.vx = vx; this.vz = vz; this.vy = 0; this.owner = owner; this.dmg = dmg; this.rot = 0; this.alive = true; }
  update() {
    this.age = (this.age || 0) + 1;
    this.x += this.vx; this.y = clamp(this.y + this.vy, 0, DEPTH); this.z += this.vz;
    if (this.ground) { this.vz = 0; this.rot += this.vx * 0.08; }
    else { this.vz -= this.flat ? 0.04 : 0.18; this.rot += 0.35 * sgn(this.vx); }
    const tg = this.owner && this.owner.isPlayer ? G.ents.filter(e => e.isEnemy && e.alive).concat(G.props.filter(p => p.alive)) : [G.player];
    for (const t of tg) {
      if (!t || !t.hittable()) continue;
      if (Math.abs(t.x - this.x) < t.halfW + 7 && Math.abs(t.y - this.y) < 12 && this.z > t.z && this.z < t.z + t.height) {
        landHit(this.owner || this, t, { dmg: this.dmg, kd: 1, launch: 3.2, kb: 3, dir: sgn(this.vx) });
        this.land(true); return;
      }
    }
    if (this.z <= 0 && !this.ground) this.land(false);
    if (this.x < G.camX - 80 || this.x > G.camX + W + 80) this.alive = false;
  }
  land(hit) {
    this.alive = false;
    if (['slipper', 'apple', 'knife', 'wave', 'melon', 'tire'].includes(this.t)) {
      const col = { slipper: '#e8507a', apple: '#c8202a', knife: '#ccd', wave: '#3affc0', melon: '#3a7a2a', tire: '#222' }[this.t];
      shatter(this.x, this.y, Math.max(this.z, 6), col); if (this.t === 'melon') shatter(this.x, this.y, 8, '#e84a4a');
      SFX.play(this.t === 'knife' ? 'metal' : 'wood'); return;
    }
    if (this.t === 'bottle' || this.t === 'brick') { shatter(this.x, this.y, Math.max(this.z, 4), this.t === 'brick' ? '#a3442e' : '#3fa060'); SFX.play(this.t === 'brick' ? 'wood' : 'glass'); return; }
    const it = new Item(this.t, this.x, this.y); it.z = Math.max(this.z, 2); it.vz = 2; it.vx = hit ? -this.vx * 0.2 : this.vx * 0.3; it.uses = this.uses; G.items.push(it);
    SFX.play('metal');
  }
}
