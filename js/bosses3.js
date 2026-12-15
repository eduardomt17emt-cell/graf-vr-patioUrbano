// bosses3.js — jefes de la versión 4.8:
//   MERCADER (Tianguis) puesto ambulante gigante con toldo giratorio: lanza fruta explosiva, ofertas que caen del cielo,
//                       saca cajas MIMO y barre con las varillas del toldo. Rompe sus 3 canastas para abrir la caja registradora.
//   OMEGA    (secreto)  núcleo oscuro con tres anillos. Sale solo si ganas sin usar CONTINUAR. Mezcla los ataques de todos.
import * as THREE from 'three';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { merge, bx, cy, sp, tor, cn, oc, ico, ring, lazy, rod, mirror } from './enemybase.js';
import { orbRing, seekers, AR } from './bossmoves.js';
import { BossBase, KA, clampRing } from './bossbase.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const HP = Math.PI / 2;

const MG = lazy(() => ({
  body: merge([
    bx(3.2, 1.6, 2.2, 'wood', 0, 1.5, 0), bx(3.3, 0.18, 2.3, 'orange', 0, 2.36, 0), bx(3.0, 0.9, 0.1, 'teal', 0, 1.5, -1.12), bx(1.0, 0.7, 0.8, 'metalDark', 0, 2.8, 0.3),
    ...ring(4, (i) => cy(0.09, 0.09, 2.6, 'metalLight', [-1.5, 1.5][i % 2], 3.6, [-1, 1][i >> 1], 0, 0, 0, 6)),
    ...mirror([tor(0.55, 0.16, 'rubber', 1.4, 0.55, -0.6, 0, HP, 0, 14), tor(0.55, 0.16, 'rubber', 1.4, 0.55, 0.6, 0, HP, 0, 14), cy(0.25, 0.25, 0.3, 'metalMid', 1.4, 0.55, -0.6, 0, 0, HP, 8), cy(0.25, 0.25, 0.3, 'metalMid', 1.4, 0.55, 0.6, 0, 0, HP, 8)]),
    sp(0.42, 'metalMid', 0, 3.3, -0.6, 1.3, 1, 1, 12), ...mirror([sp(0.12, 'eyeAmber', 0.22, 3.38, -0.98, 1, 1, 0.6, 8)]), bx(0.6, 0.08, 0.05, 'black', 0, 3.12, -1.0),
  ]),
  till: merge([bx(0.9, 0.55, 0.7, 'gold', 0, 0, 0), bx(0.7, 0.18, 0.5, 'lime', 0, 0.3, -0.05, -0.4, 0, 0), bx(0.8, 0.12, 0.1, 'eyeCyan', 0, 0.05, -0.36)]),
  awning: merge([...ring(8, (i, a) => bx(2.6, 0.05, 1.05, i % 2 ? 'red' : 'white', Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, 0, -a, 0.12)), cy(0.15, 0.15, 0.5, 'metalLight', 0, 0.1, 0, 0, 0, 0, 8), ...ring(8, (i, a) => cy(0.05, 0.05, 3.2, 'metalLight', Math.cos(a + 0.39) * 1.6, -0.05, Math.sin(a + 0.39) * 1.6, 0, -a - 0.39, HP, 5))]),
  basket: merge([cy(0.5, 0.36, 0.5, 'wood', 0, 0, 0, 0, 0, 0, 12), sp(0.18, 'orange', 0.15, 0.3, 0), sp(0.17, 'lime', -0.18, 0.3, 0.1), sp(0.16, 'red', 0, 0.33, -0.2), sp(0.15, 'yellow', 0.05, 0.38, 0.18)]),
}));
const BASKETS = [[-1.1, 2.6, 0.7], [1.1, 2.6, 0.7], [0, 2.65, 1.0]];

class Mercader extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'MERCADER', subtitle: 'EL PUESTO QUE CAMINA', accent: '#ffb347', accent2: '#ff5a6e', rgb: [1, 0.62, 0.25], hp: 3400, score: 8500, rage: '¡LIQUIDACIÓN TOTAL!', open: '¡CANASTAS ROTAS! ¡LA CAJA ESTÁ ABIERTA!' });
    const gm = MG(), S = (this.S = 1.55); this.group.scale.setScalar(S); this.pc = [1, 0.7, 0.3]; this.cy = 2 * S; this.radius = 2.1 * S;
    this.addMesh(gm.body); this.till = this.addMesh(gm.till, this.group, false); this.till.position.set(0, 2.6, -0.4); this.aw = this.addMesh(gm.awning, this.group, false); this.aw.position.y = 4.95;
    BASKETS.forEach((b, i) => { const p = this.addPart(0.6 * S, Math.round(200 * this.k), 'CANASTA'); p.m = this.addMesh(gm.basket, this.group, false); p.m.position.set(...b); p.local = b; p.ph = i; });
    this.defs = [{ x: 0, y: 1.5, z: 0, r: 1.6, mult: 0.45, zone: 'armor' }, { x: 0, y: 3.3, z: -0.6, r: 0.5, mult: 1.9, zone: 'head', weak: true }, { x: 0, y: 2.6, z: -0.4, r: 0.55, mult: 1.0, zone: 'core', weak: true }];
    const a = R.range(0, TAU); this.ang = a; this.group.position.set(Math.cos(a) * 30 * KA, 0, Math.sin(a) * 30 * KA); this.spin = 0.6; this.act = null; this.wheel = 0; this.hinted = false; this.landed = false;
  }
  always(dt) {
    this.aw.rotation.y += dt * this.spin; for (const p of this.parts) { if (p.dead) continue; this.l2w(p.local[0], p.local[1], p.local[2], p.c); p.m.position.y = p.local[1] + 0.05 * Math.sin(this.age * 3 + p.ph); this.partGlow(p, 1.1 * this.S, [1, 0.7, 0.3], 0.25); }
    const open = this.alive() === 0; this.till.rotation.x = damp(this.till.rotation.x, open ? -0.9 : 0, 4, dt);
  }
  coreDamage(dmg, info) { return info.zone === 'core' && this.alive() > 0 ? dmg * 0.15 : dmg; }
  spawnUpdate(dt) {                                                 // llega rodando desde la orilla tocando el claxon
    const G = this.G, P = this.group.position; this.t += dt; if (!this.landed) { this.landed = true; G.audio.play('portal', { pos: P, vol: 1 }); }
    _t.set(Math.cos(this.ang) * 20 * KA, 0, Math.sin(this.ang) * 20 * KA); P.x = lerp(P.x, _t.x, dt * 1.2); P.z = lerp(P.z, _t.z, dt * 1.2); this.faceTo(G.head, 3, dt); this.spin = 3;
    if (this.t > 2.2) { this.spin = 0.6; this.shieldLeak = 0.35; G.audio.play('bigBoom', { pos: P, vol: 0.8 }); G.fx.shockwave(P.x, P.z, 10, this.rgb, 0.8); return true; }
    return false;
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, over = this.phase === 3, dist = Math.hypot(head.x - P.x, head.z - P.z), a = this.act;
    if (!this.hinted) { this.hinted = true; G.ui.hint('Rompe las 3 canastas de fruta · luego dispara a la caja registradora (al frente)', 5); }
    if (!a) {
      this.ang = Math.atan2(P.z - head.z, P.x - head.x) + dt * (over ? 0.35 : 0.22); const D = 15 + 3 * Math.sin(this.age * 0.5);
      _t.set(head.x + Math.cos(this.ang) * D, 0, head.z + Math.sin(this.ang) * D); clampRing(_t, AR - 6); _v.set(_t.x - P.x, 0, _t.z - P.z); const l = _v.length(), st = Math.min(l, (4.2 + (over ? 2 : 0)) * dt);
      if (l > 0.05) { const q = { x: P.x + (_v.x / l) * st, z: P.z + (_v.z / l) * st }; G.world.resolve(q, 2); this.wheel += Math.hypot(q.x - P.x, q.z - P.z); P.x = q.x; P.z = q.z; }
      this.faceTo(head, 2.5, dt); this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(dist);
    } else { a.t += dt; this.doAct(a, dt); }
    this.l2w(0, 2.6, -0.4, _w); this.setGlow(_w.x, _w.y, _w.z, 1.6 * this.S, this.rgb, 0.25 + (this.alive() ? 0 : 0.35));
  }
  pick(dist) {
    const opts = ['fruit', 'sale', 'spin']; if (this.phase >= 2) opts.push('mimics'); if (dist < 9) opts.push('spin');
    const k = opts[(this.pat++ + R.int(0, 1)) % opts.length]; this.act = { k, t: 0, n: 0 }; this.atk = (this.phase === 3 ? 1.6 : 2.4) / this.tempo;
    if (k === 'spin') { this.G.audio.play('charge', { pos: this.group.position, dur: 0.8, vol: 0.9 }); this.G.ui.toast('¡CUIDADO CON EL TOLDO!', 1, ''); }
  }
  doAct(a, dt) {
    const G = this.G, P = this.group.position, head = G.head, dm = this.dm;
    if (a.k === 'fruit') {                                           // fruta que cae en arco y estalla en el piso
      if (a.t > a.n * 0.35 && a.n < (this.phase === 3 ? 7 : 5)) {
        a.n++; this.l2w(0, 3, 0, _w); _t.set(head.x + R.range(-2.5, 2.5), 0, head.z + R.range(-2.5, 2.5)); const fl = 1.3, dx = _t.x - _w.x, dz = _t.z - _w.z;
        _v.set(dx / fl, (0 - _w.y + 0.5 * 14 * fl * fl) / fl, dz / fl); const s = _v.length(); _v.normalize();
        this.M.orb(_w, _v, s, 9 * dm, [1, 0.55 + 0.3 * Math.random(), 0.2], 0.3, { grav: 14, boom: 2.6, style: 'shard' }); G.audio.play('orb', { pos: P, vol: 0.6, pitch: 0.8 });
      }
      if (a.t > 2.4) this.act = null;
    } else if (a.k === 'sale') {                                     // OFERTAS: golpes del cielo alrededor del jugador
      if (a.n === 0) { a.n = 1; G.voice && G.voice.say('¡Oferta!', {}); for (let i = 0; i < (this.phase === 3 ? 7 : 5); i++) { const r = i ? R.range(2, 7) : 0, an = R.range(0, TAU); this.hz.strike(head.x + Math.cos(an) * r, head.z + Math.sin(an) * r, 2.2, 1.1 + i * 0.15, { dmg: 22 * dm, color: [1, 0.6, 0.2] }); } }
      if (a.t > 2.2) this.act = null;
    } else if (a.k === 'spin') {                                     // el toldo gira rápido y suelta un anillo de chispas
      this.spin = 9; if (a.t > 0.8 && a.n === 0) { a.n = 1; orbRing(this, P, { n: 22, y: 1.2, sp: 9, dmg: 10, color: [1, 0.4, 0.4], phase: this.age, gaps: [[R.range(0, TAU), 0.8]] }); }
      if (this.phase === 3 && a.t > 1.6 && a.n === 1) { a.n = 2; orbRing(this, P, { n: 22, y: 1.6, sp: 8, dmg: 10, color: [1, 0.85, 0.3], phase: this.age + 0.15 }); }
      if (a.t > 2.2) { this.spin = 0.6; this.act = null; }
    } else if (a.k === 'mimics') {                                   // regala cajas... que muerden
      if (a.n === 0) { a.n = 1; const n = this.M.list.filter((o) => o.type === 'mimic' && !o.dead).length; for (let i = n; i < 3; i++) this.M.spawn('mimic', 0, { quiet: true }); G.ui.toast('¡CAJAS DE REGALO!', 1.2, 'Alguna muerde'); }
      if (a.t > 1) this.act = null;
    } else this.act = null;
  }
  onPhase(ph) { if (ph === 3) seekers(this, this.l2w(0, 3.4, 0, new THREE.Vector3()), 6, { color: [1, 0.6, 0.3] }); }
}

const OG = lazy(() => ({
  core: merge([ico(1.2, 'abyss', 0, 0, 0, 1, 1, 1, 1), ...ring(6, (i, a) => oc(0.45, 'magenta', Math.cos(a) * 1.05, Math.sin(a * 2) * 0.3, Math.sin(a) * 1.05, 0.6, 1.4, 0.6))]),
  eye: merge([sp(0.5, 'eyeRed', 0, 0, 0, 1, 1, 1, 14), sp(0.2, 'black', 0, 0, -0.4, 1, 1, 0.5, 8)]),
  ring1: merge([tor(2.4, 0.09, 'chrome', 0, 0, 0, 0, 0, 0, 40), ...ring(6, (i, a) => oc(0.22, 'ice', Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4))]),
  ring2: merge([tor(3.1, 0.07, 'magenta', 0, 0, 0, 0, 0, 0, 44)]),
  ring3: merge([tor(3.8, 0.06, 'neon', 0, 0, 0, 0, 0, 0, 48), ...ring(4, (i, a) => cn(0.25, 0.7, 'crimson', Math.cos(a) * 3.8, 0, Math.sin(a) * 3.8, HP, 0, -a + HP, 5))]),
  node: merge([oc(0.55, 'purple', 0, 0, 0, 1, 1.6, 1), tor(0.6, 0.05, 'magenta', 0, 0, 0, HP, 0, 0, 16)]),
}));

class Omega extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'OMEGA', subtitle: 'EL ÚLTIMO SECRETO', accent: '#ff3fd2', accent2: '#7fe9ff', rgb: [0.95, 0.3, 1], hp: 6200, score: 20000, rage: '¡OMEGA DESPIERTA!', open: '¡NODOS CAÍDOS! ¡EL OJO ESTÁ EXPUESTO!' });
    const gm = OG(); this.S = 1.6; this.group.scale.setScalar(this.S); this.pc = [0.95, 0.4, 1]; this.cy = 0; this.radius = 3.4 * this.S;
    this.core = new THREE.Group(); this.group.add(this.core); this.addMesh(gm.core, this.core); this.eye = this.addMesh(gm.eye, this.core, false); this.eye.position.z = -0.9;
    this.r1 = this.addMesh(gm.ring1, this.group, false); this.r2 = this.addMesh(gm.ring2, this.group, false); this.r3 = this.addMesh(gm.ring3, this.group, false);
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.78, l = [Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1]; const p = this.addPart(0.7 * this.S, Math.round(260 * this.k), 'NODO'); p.m = this.addMesh(gm.node, this.group, false); p.m.position.set(...l); p.local = l; p.a = a; }
    this.defs = [{ x: 0, y: 0, z: 0, r: 1.35, mult: 0.4, zone: 'armor' }, { x: 0, y: 0, z: -0.9, r: 0.55, mult: 2.2, zone: 'ojo', weak: true }];
    this.group.position.set(0, 40, 0); this.hy = 6.5; this.act = null; this.hinted = false;
  }
  always(dt) {
    this.r1.rotation.x += dt * 0.9; this.r2.rotation.y += dt * 0.7; this.r2.rotation.z += dt * 0.3; this.r3.rotation.y -= dt * 0.5; this.r3.rotation.x = 0.4 * Math.sin(this.age * 0.3);
    for (const p of this.parts) { if (p.dead) continue; const a = p.a + this.age * 0.5; p.local[0] = Math.cos(a) * 3.1; p.local[2] = Math.sin(a) * 3.1; p.local[1] = Math.sin(this.age * 1.3 + p.a) * 0.6; p.m.position.set(p.local[0], p.local[1], p.local[2]); p.m.rotation.y += dt * 2; this.l2w(p.local[0], p.local[1], p.local[2], p.c); this.partGlow(p, 1.2 * this.S, [0.95, 0.35, 1], 0.3); }
  }
  coreDamage(dmg, info) { return info.zone === 'ojo' && this.alive() === 0 ? dmg * 1.25 : dmg; }
  spawnUpdate(dt) {
    const G = this.G, P = this.group.position; this.t += dt; const k = clamp(this.t / 2.5, 0, 1); P.y = lerp(40, this.hy, 1 - (1 - k) * (1 - k));
    if (this.t > 0.2 && !this.ann) { this.ann = 1; G.ui.toast('JEFE SECRETO', 3, 'Ganaste sin continuar. Falta uno más.'); }
    if (this.t > 2.6) { this.shieldLeak = 0.25; G.fx.shockwave(P.x, P.z, 26, this.rgb, 1.2); G.audio.play('bigBoom', { vol: 1 }); return true; }
    return false;
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, over = this.phase === 3; this.core.lookAt(head.x, head.y, head.z);
    if (!this.hinted) { this.hinted = true; G.ui.hint('Destruye los 4 nodos que giran · después, el ojo rojo', 5); }
    const tx = Math.cos(this.age * 0.25) * 10 * KA, tz = Math.sin(this.age * 0.25) * 10 * KA; P.x = damp(P.x, tx, 0.6, dt); P.z = damp(P.z, tz, 0.6, dt); P.y = this.hy + Math.sin(this.age * 0.8) * 0.8;
    if (!this.act) { this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(); } else { this.act.t += dt; this.doAct(this.act, dt); }
    this.eye.getWorldPosition(_w); this.setGlow(_w.x, _w.y, _w.z, 2.4 * this.S, this.alive() ? [0.95, 0.3, 1] : [1, 0.2, 0.2], 0.3 + (over ? 0.2 : 0));
  }
  pick() {
    const list = ['ring', 'seek', 'rays', 'strike', 'well', 'minions']; const k = list[this.pat++ % list.length]; this.act = { k, t: 0, n: 0 }; this.atk = (this.phase === 3 ? 1.3 : 2.0) / this.tempo;
  }
  doAct(a, dt) {
    const G = this.G, P = this.group.position, head = G.head, dm = this.dm;
    if (a.k === 'ring') { if (a.t > a.n * 0.5 && a.n < (this.phase === 3 ? 3 : 2)) { a.n++; orbRing(this, _w.set(P.x, 0, P.z), { n: 30, y: 1.1 + a.n * 0.3, sp: 9, dmg: 11, color: [0.95, 0.35, 1], phase: a.n * 0.1, gaps: [[R.range(0, TAU), 0.75]] }); } if (a.t > 1.8) this.act = null; }
    else if (a.k === 'seek') { if (!a.n) { a.n = 1; seekers(this, _w.copy(P), this.phase === 3 ? 8 : 5, { color: [0.5, 0.9, 1] }); } if (a.t > 1) this.act = null; }
    else if (a.k === 'rays') { if (!a.n) { a.n = 1; this.hz.rays((out) => out.set(P.x, 1.05, P.z), { n: this.phase === 3 ? 4 : 3, ang0: R.range(0, TAU), spin: 0.6, dmg: 16, color: [1, 0.3, 0.9] }); } if (a.t > 5) this.act = null; }
    else if (a.k === 'strike') { if (!a.n) { a.n = 1; for (let i = 0; i < 6; i++) this.hz.strike(head.x + R.range(-6, 6), head.z + R.range(-6, 6), 2.4, 1 + i * 0.2, { dmg: 26 * dm }); } if (a.t > 2.4) this.act = null; }
    else if (a.k === 'well') { if (!a.n) { a.n = 1; this.hz.well(head.x, head.z, 4, { dmg: 30 * dm }); } if (a.t > 3.4) this.act = null; }
    else if (a.k === 'minions') { if (!a.n) { a.n = 1; this.minions(this.phase === 3 ? 4 : 3); if (this.phase >= 2) this.M.spawn('splitter', 0, { quiet: true, at: { x: P.x, z: P.z } }); } if (a.t > 1) this.act = null; }
    else this.act = null;
  }
}

export const BOSSES3 = { mercader: Mercader, omega: Omega };
export const WARM3 = { mercader: MG, omega: OG };
