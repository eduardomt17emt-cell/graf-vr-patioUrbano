// bosses2.js — cuatro jefes nuevos. Se alternan con los clásicos en las oleadas 5, 10, 15 y 20 y regresan en el modo infinito:
//   CÉRBERO (nivel 1) sabueso de guerra de tres cabezas (fuego, plasma y rayo); cada cabeza se puede destruir.
//   LEGIÓN  (nivel 2) núcleo rodeado por un enjambre de drones que forman escudo, lanza, muro, mano y tornado.
//   FÉNIX   (nivel 3) ave de plasma: lluvia de plumas, picadas de fuego, tornados y RENACE de un huevo si no lo rompes a tiempo.
//   KRAKEN  (nivel 4) coloso de las profundidades: sus tentáculos salen del piso; al romperlos emerge la cabeza.
// Mismo estilo que bosses.js: geometría fusionada con la paleta (pocas llamadas de dibujo) y todos los ataques avisan antes de dañar.
import * as THREE from 'three';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { merge, bx, cy, sp, tor, cn, oc, ico, ring, lazy, rod, mirror } from './enemybase.js';
import { orbRing, seekers, AR, ringClamp, angDiff } from './bossmoves.js';
import { BossBase, KA, clampRing, segDist } from './bossbase.js';
import { droneGeo } from './enemies3.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _fz = new THREE.Vector3(0, 0, -1), _up = new THREE.Vector3(0, 1, 0);
const HP = Math.PI / 2;
// primera vez que sale un ataque: una pista corta (por jefe)
function tip(b, id, text, s = 2.4) { if (!b.tips) b.tips = {}; if (b.tips[id]) return; b.tips[id] = 1; b.G.ui.hint(text, s); }

/* ═══════════════════════════ 5 · CÉRBERO ═══════════════════════════ */
const HEADS = [
  { x: -0.64, y: 2.5, z: -1.64, col: 'hot', eye: 'flame', rgb: [1, 0.5, 0.12], name: 'CABEZA DE FUEGO' },
  { x: 0, y: 2.72, z: -1.84, col: 'magenta', eye: 'magenta', rgb: [1, 0.28, 1], name: 'CABEZA DE PLASMA' },
  { x: 0.64, y: 2.5, z: -1.64, col: 'neon', eye: 'ice', rgb: [0.45, 0.9, 1], name: 'CABEZA DE RAYO' },
];
const CG = lazy(() => {
  const g = {};
  const head = (col, eye) => merge([
    sp(0.42, 'metalDark', 0, 0, 0, 0.92, 0.8, 1.1, 12), bx(0.4, 0.26, 0.72, 'metalMid', 0, -0.04, -0.6), cn(0.2, 0.36, 'metalMid', 0, -0.06, -1.1, -HP, 0, 0, 4),
    bx(0.47, 0.07, 0.62, col, 0, 0.27, -0.22), bx(0.3, 0.05, 0.5, col, 0, 0.12, -0.8), cy(0.15, 0.19, 0.08, eye, 0, -0.04, -1.28, HP, 0, 0, 8),
    ...mirror([sp(0.075, eye, 0.17, 0.13, -0.44, 1.3, 0.8, 1, 8), cn(0.09, 0.5, 'metalLight', 0.22, 0.42, 0.06, -0.35, 0, 0.3, 4), cn(0.045, 0.16, 'bone', 0.12, -0.2, -0.98, Math.PI, 0, 0, 4), cn(0.05, 0.17, 'bone', 0.17, -0.2, -0.7, Math.PI, 0, 0, 4), bx(0.05, 0.18, 0.4, col, 0.21, -0.02, -0.62)]),
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => cn(0.07, 0.42, 'metalLight', x * 0.6, 0.26 - Math.abs(x) * 0.12, 0.38, -HP - 0.55, 0, -x * 0.5, 4)),
  ]);
  const jaw = (eye) => merge([bx(0.36, 0.09, 0.72, 'metalDark', 0, -0.05, -0.38), bx(0.22, 0.03, 0.5, eye, 0, 0.01, -0.36), ...mirror([cn(0.04, 0.14, 'bone', 0.12, 0.06, -0.64, 0, 0, 0, 4), cn(0.04, 0.12, 'bone', 0.15, 0.06, -0.36, 0, 0, 0, 4)])]);
  HEADS.forEach((h, i) => { g['head' + i] = head(h.col, h.eye); g['jaw' + i] = jaw(h.eye); });
  g.body = merge([
    sp(0.95, 'metalDark', 0, 1.78, -0.5, 1.05, 0.92, 1.12, 14), sp(0.78, 'metalMid', 0, 1.66, 0.42, 0.92, 0.82, 1.05, 12), sp(0.72, 'metalDark', 0, 1.72, 1.05, 1.05, 0.88, 0.85, 12),
    ...mirror([...[-0.95, -0.55, -0.15, 0.25].map((z, i) => bx(0.08, 0.62 - i * 0.06, 0.32, 'crimson', 0.9 - i * 0.05, 1.72, z, 0, 0, 0.14)), bx(0.1, 0.5, 0.8, 'metalMid', 0.76, 1.82, 1.05, 0, 0, 0.2), cy(0.17, 0.17, 0.1, 'hot', 0.97, 1.76, 0.05, 0, 0, HP, 8), cy(0.12, 0.12, 0.1, 'hot', 0.92, 1.95, -0.45, 0, 0, HP, 8)]),
    ...[-0.95, -0.55, -0.15, 0.25, 0.65, 1.05].map((z, i) => cn(0.11, 0.42 + (i % 2) * 0.16, 'metalLight', 0, 2.56 - Math.abs(z - 0.05) * 0.14, z, -0.28, 0, 0, 4)),
    ...[-0.75, -0.35, 0.05, 0.45, 0.85].map((z) => bx(0.44, 0.05, 0.13, 'hot', 0, 2.47 - Math.abs(z) * 0.07, z)),
    ...mirror([bx(0.04, 0.06, 1.9, 'hot', 0.97, 1.5, 0.15, 0, 0.05, 0), bx(0.05, 0.05, 1.2, 'flame', 0.86, 2.18, -0.35, 0, 0.1, -0.5), bx(0.36, 0.08, 0.7, 'crimson', 0.42, 2.38, 0.75, 0, 0, -0.35)]),
    tor(0.84, 0.12, 'metalMid', 0, 2.06, -1.08, 0, 0, 0, 22), ...Array.from({ length: 9 }, (_, i) => { const a = 0.25 + (i / 8) * (Math.PI - 0.5); return cn(0.075, 0.36, 'metalLight', Math.cos(a) * 0.98, 2.06 + Math.sin(a) * 0.98, -1.08, 0, 0, a - HP, 4); }),
    cy(0.38, 0.42, 0.22, 'metalDark', 0, 1.52, -1.36, HP, 0, 0, 14), sp(0.3, 'flame', 0, 1.52, -1.43, 1, 1, 0.7, 12), ...[-0.14, 0, 0.14].map((x) => bx(0.04, 0.5, 0.05, 'metalLight', x, 1.52, -1.6)),
    ...HEADS.map((h) => rod(h.x * 0.55, 2.16, -1.12, h.x * 0.96, h.y - 0.08, h.z + 0.14, 0.27, 0.21, 'metalMid', 8)),
    ...HEADS.map((h) => tor(0.24, 0.05, h.col, h.x * 0.85, h.y - 0.2, h.z + 0.32, HP - 0.7, 0, 0, 12)),
  ]);
  const leg = (front) => { const kz = front ? -0.12 : 0.22, fz = front ? 0.05 : -0.1; return merge([
    sp(0.32, 'metalDark', 0, 0, 0, 1, 1, 1, 10), rod(0, 0, 0, 0, -0.82, kz, 0.29, 0.21, 'metalMid', 7), ...mirror([bx(0.08, 0.5, 0.34, 'crimson', 0.21, -0.34, kz * 0.4)]),
    sp(0.21, 'metalDark', 0, -0.82, kz), tor(0.16, 0.04, 'hot', 0, -0.82, kz, 0, HP, 0, 10), rod(0, -0.82, kz, 0, -1.5, fz, 0.19, 0.13, 'metalDark', 6), bx(0.2, 0.36, 0.08, 'crimson', 0, -1.15, fz - 0.12),
    bx(0.36, 0.15, 0.5, 'metalDark', 0, -1.56, fz - 0.14), ...[-0.1, 0, 0.1].map((x) => cn(0.04, 0.2, 'bone', x, -1.58, fz - 0.42, -HP, 0, 0, 4))]); };
  g.legF = leg(true); g.legB = leg(false);
  g.tail = merge([rod(0, 0, 0, 0, 0.35, 0.7, 0.14, 0.1, 'metalMid', 6), rod(0, 0.35, 0.7, 0, 0.95, 1.15, 0.1, 0.07, 'metalMid', 6), rod(0, 0.95, 1.15, 0, 1.55, 1.3, 0.07, 0.04, 'metalDark', 5), sp(0.13, 'flame', 0, 1.62, 1.32), ...[0.35, 0.75].map((k) => cn(0.06, 0.3, 'metalLight', 0, 0.35 + k * 0.6, 0.7 + k * 0.4, -0.6, 0, 0, 4))]);
  return g;
});

class Cerbero extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'CÉRBERO', subtitle: 'SABUESO DE TRES CABEZAS', accent: '#ff7a2a', accent2: '#ff2bf2', rgb: [1, 0.45, 0.2], hp: 3400, score: 6500, rage: '¡CÉRBERO ENLOQUECE!', open: '¡SIN CABEZAS! ¡SU NÚCLEO QUEDA EXPUESTO!' });
    const gm = CG(), S = (this.S = 1.55); this.group.scale.setScalar(S); this.pc = [1, 0.6, 0.3]; this.cy = 1.7 * S; this.radius = 2.2 * S; this.tempo = 1.1;
    this.body = new THREE.Group(); this.group.add(this.body); this.torso = this.addMesh(gm.body, this.body);
    this.legs = [[-0.62, -0.72, 1, 0], [0.62, -0.72, 1, Math.PI], [-0.6, 1.05, 0, Math.PI], [0.6, 1.05, 0, 0]].map(([x, z, f, ph]) => { const l = new THREE.Group(); l.position.set(x, 1.62, z); l.ph = ph; this.body.add(l); this.addMesh(f ? gm.legF : gm.legB, l, false); return l; });
    this.tail = new THREE.Group(); this.tail.position.set(0, 1.95, 1.55); this.body.add(this.tail); this.addMesh(gm.tail, this.tail, false);
    HEADS.forEach((h, i) => {
      const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.scale.setScalar(1.35); g.rotation.order = 'YXZ'; this.body.add(g); this.addMesh(gm['head' + i], g, i === 1);
      const jaw = new THREE.Group(); jaw.position.set(0, -0.17, -0.12); g.add(jaw); this.addMesh(gm['jaw' + i], jaw, false);
      const p = this.addPart(0.72 * S, Math.round(340 * this.k), h.name); p.m = g; p.g = g; p.jaw = jaw; p.h = h; p.open = 0; p.want = 0;
    });
    this.defs = [{ x: 0, y: 1.78, z: -0.45, r: 0.98, mult: 0.45, zone: 'armor' }, { x: 0, y: 1.68, z: 0.72, r: 0.9, mult: 0.45, zone: 'armor' }, { x: 0, y: 1.52, z: -1.42, r: 0.34, mult: 2.2, zone: 'core', weak: true }];
    // entra de un salto por una de las puertas
    const gs = M.G.world.gates, g = gs[R.int(0, gs.length - 1)], L = Math.hypot(g.x, g.z) || 1;
    this.from = new THREE.Vector3(g.outX, 0, g.outZ); this.to = new THREE.Vector3(g.x - (g.x / L) * 10, 0, g.z - (g.z / L) * 10); this.group.position.copy(this.from); this.group.rotation.y = Math.atan2(-(this.to.x - g.outX), -(this.to.z - g.outZ));
    this.walk = 0; this.orbit = R.sign(); this.orbitT = R.range(4, 7); this.act = null; this.vuln = 1; this.pounceCd = 6; this.chargeCd = 3; this.fT = 0; this.last = ''; this.stuck = 0; this.dir = new THREE.Vector3(); this.landed = false;
  }
  coreDamage(dmg) { return dmg * this.vuln; }
  mouth(p, out) { p.g.updateWorldMatrix(true, false); return out.set(0, -0.08, -1.2).applyMatrix4(p.g.matrixWorld); }
  amb(dt) {
    const G = this.G, rnd = Math.random, e = G.fx.add; if (this.state === 'spawn' && !this.landed) return;
    if (rnd() < dt * 14) { this.l2w(R.range(-0.2, 0.2), 2.5, R.range(-0.8, 0.9), _w); e.emit(_w.x, _w.y, _w.z, R.range(-0.3, 0.3), R.range(0.8, 1.8), R.range(-0.3, 0.3), 0.7, 0.07, 0.01, 1, 0.5, 0.12, 1, -1, 0.3, 1); }
    for (const p of this.parts) {
      if (p.dead) continue; const r = rnd();
      if (p.i === 0 && r < dt * 4) G.fx.puff(this.mouth(p, _w), 0.45, 0.9, [0.2, 0.17, 0.16], 0.9);
      else if (p.i === 1 && r < dt * 5) { this.mouth(p, _w); e.emit(_w.x, _w.y, _w.z, 0, -0.4, 0, 0.7, 0.08, 0.02, 1, 0.3, 1, 0.9, 10, 0, 1); }
      else if (p.i === 2 && r < dt * 3) { p.g.updateWorldMatrix(true, false); _w.set(-0.22, 0.6, 0.06).applyMatrix4(p.g.matrixWorld); _t.set(0.22, 0.6, 0.06).applyMatrix4(p.g.matrixWorld); G.fx.arc(_w, _t, 0.02, [0.6, 0.9, 1], 0.9, 4, 0.2, p.i); }
    }
  }
  always(dt) {
    const G = this.G;
    for (const p of this.parts) {
      p.g.updateWorldMatrix(true, false); p.c.set(0, 0, -0.3).applyMatrix4(p.g.matrixWorld);
      p.open = damp(p.open, p.dead ? 0 : p.want || 0.06 + 0.05 * Math.sin(this.age * 3 + p.i * 2), 12, dt); p.jaw.rotation.x = -p.open; p.want = 0;
      if (p.dead) { if (Math.random() < dt * 5) G.fx.puff(p.c, 1.0, 1.3, [0.12, 0.12, 0.13], 1.2); if (Math.random() < dt * 3) G.fx.sparks(p.c, 4, { speed: 4, color: p.h.rgb, size: 0.06, life: 0.4, grav: 8 }); continue; }
      this.partGlow(p, 0.55 * this.S, p.h.rgb, 0.12 + 0.06 * Math.sin(this.age * 5 + p.i));
    }
    // colita: se mueve sola; más rápido cuando corre
    this.tail.rotation.y = Math.sin(this.age * (3 + 4 * (this.act && this.act.n === 'dash' ? 1 : 0))) * 0.35; this.tail.rotation.x = -0.1 + Math.sin(this.age * 1.7) * 0.08;
  }
  // las cabezas vivas miran al jugador (con límite de giro del cuello)
  aimHeads(dt, rate = 6, up = 0) {
    const G = this.G, yaw = this.group.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    for (const p of this.parts) {
      if (p.dead) { p.g.rotation.x = damp(p.g.rotation.x, -0.6, 3, dt); continue; }
      const dx = G.head.x - p.c.x, dz = G.head.z - p.c.z, lx = dx * c - dz * s, lz = dx * s + dz * c, want = up ? 0 : clamp(Math.atan2(-lx, -lz), -1.15, 1.15);
      const pitch = up ? up : clamp(Math.atan2(G.head.y - 0.3 - p.c.y, Math.hypot(dx, dz)), -0.55, 0.5);
      p.g.rotation.y = damp(p.g.rotation.y, want, rate, dt); p.g.rotation.x = damp(p.g.rotation.x, pitch, rate, dt);
    }
  }
  gait(moved, dt, k = 1) {
    this.walk += moved * 1.7 / this.S; const run = clamp(moved / Math.max(1e-4, dt) / 6, 0, 1.3) * k;
    for (const l of this.legs) l.rotation.x = damp(l.rotation.x, Math.sin(this.walk + l.ph) * 0.62 * run, 14, dt);
    this.body.position.y = Math.abs(Math.sin(this.walk)) * 0.07 * run; this.body.rotation.z = Math.sin(this.walk) * 0.025 * run;
  }
  moveTo(tx, tz, sp, dt, face = true) {
    const P = this.group.position, dx = tx - P.x, dz = tz - P.z, l = Math.hypot(dx, dz); if (l < 0.05) return 0;
    const st = Math.min(l, sp * dt), q = { x: P.x + (dx / l) * st, z: P.z + (dz / l) * st }; this.G.world.resolve(q, 2.6); const moved = Math.hypot(q.x - P.x, q.z - P.z); P.x = q.x; P.z = q.z;
    this.stuck = moved < st * 0.3 ? this.stuck + dt : 0; if (face) { const want = Math.atan2(-dx, -dz); this.group.rotation.y += clamp(angDiff(want, this.group.rotation.y), -3 * dt, 3 * dt); } return moved;
  }
  spawnUpdate(dt) {                                                   // salta desde afuera de la puerta y aúlla al caer
    const G = this.G, P = this.group.position; this.t += dt; const k = clamp(this.t / 1.25, 0, 1);
    if (k < 1) { P.lerpVectors(this.from, this.to, k); P.y = 9 * 4 * k * (1 - k); this.body.rotation.x = lerp(-0.4, 0.3, k); for (const l of this.legs) l.rotation.x = (l.position.z < 0 ? -0.9 : 0.9) * (1 - k); this.setGlow(P.x, P.y + 2.5, P.z, 4, [1, 0.5, 0.2], 0.6); this.aimHeads(dt, 6); return false; }
    if (!this.landed) { this.landed = true; P.copy(this.to); P.y = 0; this.body.rotation.x = 0; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.8, { shake: 0.7 }); G.fx.shockwave(P.x, P.z, 12, [1, 0.5, 0.2], 0.8); G.physics.shove(_w, 9, 9); this.act = { n: 'howl', t: 0, fired: 0, intro: 1 }; }
    if (this.act) { this.act.t += dt; this.doAct(this.act, dt, 20, 0); } return this.t > 3.0;
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, over = ph === 3 ? 1 : 0; this.vuln = 1; this.group.updateMatrixWorld(true);
    const dist = Math.hypot(head.x - P.x, head.z - P.z), a = this.act; if (a) a.t += dt; this.chargeCd -= dt; this.pounceCd -= dt;
    tip(this, 'intro', 'Rompe sus tres cabezas: cada una tiene un ataque distinto · el núcleo naranja del pecho recibe más daño', 5);
    this.l2w(0, 1.52, -1.5, _w); this.setGlow(_w.x, _w.y, _w.z, (0.6 + 0.15 * Math.sin(this.age * (5 + 6 * over))) * this.S, over ? [1, 0.25, 0.1] : [1, 0.55, 0.15], 0.3 + 0.2 * over);
    if (a) { this.doAct(a, dt, dist, over); return; }
    // ronda alrededor del jugador a media distancia (de lado, sin perderlo de vista)
    this.orbitT -= dt; if (this.orbitT <= 0 || this.stuck > 0.8) { this.orbit *= -1; this.orbitT = R.range(3.5, 6.5); this.stuck = 0; }
    const ang = Math.atan2(P.z - head.z, P.x - head.x) + this.orbit * dt * (0.5 + 0.22 * over), D = 13 + 3.5 * Math.sin(this.age * 0.45);
    _t.set(head.x + Math.cos(ang) * D, 0, head.z + Math.sin(ang) * D); clampRing(_t, AR - 6);
    const moved = this.moveTo(_t.x, _t.z, 6.2 + 2.2 * over, dt, false), want = Math.atan2(-(head.x - P.x), -(head.z - P.z)) + this.orbit * 0.55;
    this.group.rotation.y += clamp(angDiff(want, this.group.rotation.y), -2.6 * dt, 2.6 * dt); this.gait(moved, dt); this.aimHeads(dt);
    this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(dist);
  }
  pick(dist) {
    const G = this.G, ph = this.phase, al = (i) => !this.parts[i].dead, o = [];
    if (al(0) && dist < 19) o.push('flame', 'flame'); if (al(1)) o.push('plasma', 'plasma'); if (al(1) && ph >= 2) o.push('pbomb'); if (al(2)) o.push('chain', 'chain');
    if (this.chargeCd <= 0 && dist > 7) o.push('wind', 'wind'); if (ph >= 2 && this.pounceCd <= 0 && dist > 6) o.push('pounce', 'pounce'); if (ph === 3 && this.alive() >= 2) o.push('triple', 'triple');
    if (!this.alive()) o.push('stomp', 'stomp', 'wind', 'pounce');
    if (!o.length) o.push('stomp');
    let n = R.pick(o); if (n === this.last) n = R.pick(o); this.last = n; this.act = { n, t: 0, fired: 0, fire: 0, shots: 0 };
    const P = this.group.position;
    if (n === 'wind') { this.chargeCd = 7 - ph; G.audio.play('charge', { pos: P, dur: 0.9, vol: 0.9 }); tip(this, 'charge', '¡Va a embestir! Hazte a un lado de la línea roja'); }
    else if (n === 'pounce') { this.pounceCd = 9 - ph; G.audio.play('charge', { pos: P, dur: 0.8, vol: 0.9 }); tip(this, 'pounce', '¡Salto! Sal del círculo antes de que caiga'); }
    else if (n === 'flame') { G.audio.play('charge', { pos: P, dur: 0.8, vol: 0.7, pitch: 0.7 }); tip(this, 'flame', '¡Aliento de fuego! Rodéalo o aléjate del cono'); }
    else if (n === 'chain') { G.audio.play('zap', { pos: P, vol: 1 }); tip(this, 'chain', '¡Cadena de rayos! Avanza hacia ti por el piso: muévete de lado'); }
    else if (n === 'triple') { G.audio.play('howl', { pos: P, vol: 0.8, pitch: 1.2 }); tip(this, 'triple', '¡Las tres cabezas atacan a la vez! Busca el hueco entre los ataques', 2.8); }
    else G.audio.play('charge', { pos: P, dur: 0.6, vol: 0.6 });
  }
  endAct(cd) { this.act = null; this.atk = cd * (this.phase === 3 ? 0.7 : 1); this.body.rotation.x = 0; }
  // aliento de fuego: cono que barre de lado a lado y deja el piso ardiendo
  breath(p, dt, tt) {
    const G = this.G, head = G.head, w = this.mouth(p, _w), RANGE = 15, base = Math.atan2(head.z - w.z, head.x - w.x) + Math.sin(tt * 2.2) * 0.42, fx = Math.cos(base), fz = Math.sin(base);
    G.fx.flare(w, 2.0, [1, 0.55, 0.2], 0.05, 3); G.audio.play('turret', { pos: w, vol: 0.16, pitch: 0.4 }); p.want = 0.55;
    for (let i = 0; i < 7; i++) { const s = R.range(12, 19); G.fx.add.emit(w.x, w.y, w.z, fx * s + R.range(-2.5, 2.5), R.range(-1, 1) - 1.8, fz * s + R.range(-2.5, 2.5), R.range(0.45, 0.75), 0.3, 1.5, 1, R.range(0.35, 0.7), 0.1, 0.8, -0.2, 1.4, 1); }
    const dx = head.x - w.x, dz = head.z - w.z, d = Math.hypot(dx, dz); this.fT -= dt;
    if (G.state === 'playing' && d < RANGE && Math.abs(angDiff(Math.atan2(dz, dx), base)) < 0.3 && this.fT <= 0) { this.fT = 0.4; G.player.hurt(10 * this.dm, w); }
    if (Math.random() < dt * 3) { const L = Math.min(RANGE - 2, Math.max(4, d) * R.range(0.5, 1)), [zx, zz] = ringClamp(w.x + fx * L, w.z + fz * L, AR - 2); this.hz.zone(zx, zz, 1.8, { warn: 0.1, dur: 2.4, dps: 8, color: [1, 0.5, 0.15], kind: 'fire' }); }
  }
  plasmaShot(p) {
    const G = this.G, w = this.mouth(p, _w); _v.copy(G.head); _v.y -= 0.3; _v.addScaledVector(G.player.vel, 0.32); _v.sub(w).normalize(); _v.x += R.range(-0.04, 0.04); _v.normalize();
    this.M.orb(w, _v, 15 + this.phase, 9 * this.dm, [1, 0.3, 1], 0.22, { style: 'shard' }); G.fx.flare(w, 1.1, [1, 0.4, 1], 0.07, 3); G.audio.play('orb', { pos: w, vol: 0.8, pitch: 1.2 }); p.want = 0.5;
  }
  // cadena de rayos: impactos que avanzan por el piso desde Cérbero hasta ti (y uno más donde estás)
  chain(p) {
    const G = this.G, head = G.head, w = this.mouth(p, _w), n = 6 + this.phase, x0 = w.x, z0 = w.z, dx = head.x - x0, dz = head.z - z0, L = Math.hypot(dx, dz) || 1, step = Math.max(2.4, (L + 3) / n);
    for (let i = 1; i <= n; i++) { const [x, z] = ringClamp(x0 + (dx / L) * step * i, z0 + (dz / L) * step * i, AR - 2); this.hz.strike(x, z, 2.0, 0.55 + i * 0.12, { dmg: 22, color: [0.5, 0.9, 1], mark: [0.55, 0.85, 1] }); }
    const [px, pz] = ringClamp(head.x + G.player.vel.x * 0.9, head.z + G.player.vel.z * 0.9, AR - 2); this.hz.strike(px, pz, 2.3, 1.35, { dmg: 24, color: [0.5, 0.9, 1], mark: [0.55, 0.85, 1] });
    G.fx.flare(w, 2.2, [0.6, 0.9, 1], 0.15, 3); G.audio.play('zap', { pos: w, vol: 1, pitch: 0.7 }); p.want = 0.6;
  }
  doAct(a, dt, dist, over) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm, H = this.parts;
    if (a.n === 'howl') {                                              // aúlla con las tres cabezas al cielo: llama refuerzos
      const k = clamp(a.t / 0.5, 0, 1); this.body.rotation.x = -0.32 * k; this.aimHeads(dt, 5, 0.85); for (const p of H) p.want = 0.7 * k; this.gait(0, dt);
      if (a.t > 0.5 && !a.fired) { a.fired = 1; G.audio.play('howl', { pos: P, vol: 1 }); G.fx.ring(_w.set(P.x, 2.5, P.z), 1, 20, this.rgb, 0.9); G.fx.shockwave(P.x, P.z, 13, [1, 0.5, 0.2], 0.8); if (!a.intro) this.minions(1 + ph); }
      if (a.t > 1.7) { if (a.intro) { this.act = null; this.atk = 1.2; this.body.rotation.x = 0; } else this.endAct(1.4); }
      return;
    }
    if (a.n === 'stagger') { this.vuln = 1.35; this.body.rotation.x = damp(this.body.rotation.x, 0.2, 5, dt); this.gait(0, dt); if (a.t > 1.3) this.endAct(1.0); return; }
    if (a.n === 'flame' || a.n === 'plasma' || a.n === 'pbomb' || a.n === 'chain' || a.n === 'triple' || a.n === 'stomp') {
      this.faceTo(head, 2.2, dt); this.aimHeads(dt, 8); this.gait(0, dt);
    }
    if (a.n === 'flame') {
      const p = H[0]; if (p.dead) return this.endAct(0.5);
      if (a.t < 0.8) { p.want = 0.4 * a.t / 0.8; G.fx.flare(this.mouth(p, _w), 0.4 + 1.6 * a.t / 0.8, [1, 0.5, 0.15], 0.05, 3); } else if (a.t < 3.0) this.breath(p, dt, a.t - 0.8); else this.endAct(2.4);
    } else if (a.n === 'plasma') {
      const p = H[1]; if (p.dead) return this.endAct(0.5);
      if (a.t < 0.6) { p.want = 0.35; G.fx.flare(this.mouth(p, _w), 0.3 + a.t * 2, [1, 0.3, 1], 0.05, 3); }
      else { a.fire -= dt; if (a.fire <= 0 && a.shots < 5 + 2 * ph) { a.fire = 0.14; a.shots++; this.plasmaShot(p); } if (a.shots >= 5 + 2 * ph && a.fire <= -0.4) this.endAct(2.2); }
    } else if (a.n === 'pbomb') {                                      // bomba de plasma: cae en arco y deja un charco que quema
      const p = H[1]; if (p.dead) return this.endAct(0.5);
      if (a.t < 0.9) { p.want = 0.6 * a.t / 0.9; G.fx.flare(this.mouth(p, _w), 0.5 + a.t * 2.4, [1, 0.3, 1], 0.05, 3); }
      else if (!a.fired) { a.fired = 1; const w = this.mouth(p, _w); for (let i = 0; i < 1 + (ph === 3 ? 2 : 1); i++) { const lead = i === 0, [tx, tz] = ringClamp(head.x + (lead ? G.player.vel.x * 1.2 : R.range(-6, 6)), head.z + (lead ? G.player.vel.z * 1.2 : R.range(-6, 6)), AR - 3); this.M.shell(w, tx, tz, 1.35 + i * 0.15, 24 * dm, 3.4, [1, 0.3, 1], { r: 0.4, markColor: [1, 0.3, 1], style: 'glob', onEnd: (q) => this.hz.zone(q.x, q.z, 3.0, { warn: 0.1, dur: 5, dps: 11, color: [1, 0.3, 1], kind: 'plasma' }) }); } G.audio.play('shootBig', { pos: P, vol: 0.8, pitch: 0.8 }); }
      else if (a.t > 1.6) this.endAct(2.4);
    } else if (a.n === 'chain') {
      const p = H[2]; if (p.dead) return this.endAct(0.5);
      if (a.t < 0.7) { p.want = 0.5; if (Math.random() < dt * 18) { const w = this.mouth(p, _w); G.fx.arc(w, _t.set(w.x + R.range(-2, 2), 0.1, w.z + R.range(-2, 2)), 0.04, [0.6, 0.9, 1], 1, 5, 0.4, 3); } }
      else if (!a.fired) { a.fired = 1; this.chain(p); } else if (a.t > 1.6) this.endAct(2.6);
    } else if (a.n === 'triple') {                                     // las cabezas vivas atacan juntas
      if (a.t > 0.8 && a.t < 3.0 && !H[0].dead) this.breath(H[0], dt, a.t - 0.8);
      if (!H[1].dead && a.t > 0.8) { a.fire -= dt; if (a.fire <= 0 && a.shots < 8) { a.fire = 0.22; a.shots++; this.plasmaShot(H[1]); } }
      if (!H[2].dead && a.t > 0.9 && !a.fired) { a.fired = 1; this.chain(H[2]); }
      if (a.t > 3.3) this.endAct(2.8);
    } else if (a.n === 'stomp') {                                      // se alza y golpea el piso: onda que se esquiva con el impulso
      const k = clamp(a.t / 0.7, 0, 1); if (!a.fired) this.body.rotation.x = -0.4 * Math.sin(k * HP);
      if (a.t > 0.7 && !a.fired) { a.fired = 1; this.body.rotation.x = 0.15; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.3, P.z), 1.2, { shake: 0.6 }); this.hz.wave(P.x, P.z, { max: 15, speed: 13, dmg: 22, color: [1, 0.5, 0.2] }); G.physics.shove(_w, 8, 9); }
      if (a.t > 1.5) this.endAct(2.0);
    } else if (a.n === 'wind') {                                       // se agazapa y marca la línea de la embestida
      this.gait(0, dt); this.aimHeads(dt, 8); const k = clamp(a.t / 0.95, 0, 1); this.body.rotation.x = 0.18 * k; this.body.position.y = -0.18 * k;
      if (a.t < 0.65) { this.faceTo(head, 3.2, dt); _v.set(head.x - P.x, 0, head.z - P.z).normalize(); this.dir.copy(_v); a.len = Math.min(34, Math.hypot(head.x - P.x, head.z - P.z) + 9); }
      _w.set(P.x + this.dir.x * a.len, 0.08, P.z + this.dir.z * a.len); G.fx.beam(P.x, 0.08, P.z, _w.x, 0.08, _w.z, 0.18 + 0.25 * k, [1, 0.3, 0.2], 0.06, 1);
      this.setGlow(P.x, P.y + 2.6 * this.S, P.z, 2 + 3 * k, [1, 0.35, 0.1], 0.4 + 0.4 * k);
      if (a.t > 0.95) { this.act = { n: 'dash', t: 0, len: a.len, run: 0, hit: false }; G.audio.play('howl', { pos: P, vol: 0.7, pitch: 1.4 }); }
    } else if (a.n === 'dash') {
      this.vuln = 1.25; const sp = 19, st = sp * dt, q = { x: P.x + this.dir.x * st, z: P.z + this.dir.z * st }; G.world.resolve(q, 2.6); const moved = Math.hypot(q.x - P.x, q.z - P.z); P.x = q.x; P.z = q.z; a.run += moved;
      this.group.rotation.y = Math.atan2(-this.dir.x, -this.dir.z); this.body.rotation.x = 0.1; this.gait(moved, dt, 1.4);
      if (Math.random() < dt * 20) G.fx.puff(_w.set(P.x + R.range(-1, 1), 0.2, P.z + R.range(-1, 1)), 1.2, 0.8, [0.4, 0.37, 0.33], 0.3);
      if (!a.hit && G.state === 'playing' && Math.hypot(head.x - P.x, head.z - P.z) < 3.4) { a.hit = true; G.player.hurt(30 * dm, P); G.player.vel.addScaledVector(_w.set(head.x - P.x, 0, head.z - P.z).normalize(), 11); G.fx.explosion(_w.set(head.x, 0.8, head.z), 0.6, { shake: 0.5 }); }
      if (a.run >= a.len || a.t > 2.4 || moved < st * 0.35) { const crash = moved < st * 0.35; this.act = { n: 'stagger', t: crash ? -0.6 : 0 }; G.fx.explosion(_w.set(P.x - this.dir.x * 2, 0.5, P.z - this.dir.z * 2), crash ? 1.2 : 0.7, { shake: 0.5 }); G.audio.play(crash ? 'boom' : 'step', { pos: P, vol: 1, pitch: 0.5 }); if (crash) tip(this, 'crash', '¡Chocó y quedó aturdido! Aprovecha para dispararle'); }
    } else if (a.n === 'pounce') {                                     // salto sobre tu posición: círculo de aviso y onda al caer
      this.aimHeads(dt, 6);
      if (a.t < 0.8) { this.faceTo(head, 3, dt); this.gait(0, dt); const k = a.t / 0.8; this.body.position.y = -0.25 * k; this.body.rotation.x = 0.12 * k; const [tx, tz] = ringClamp(head.x + G.player.vel.x * 0.5, head.z + G.player.vel.z * 0.5, AR - 6); a.tx = tx; a.tz = tz; a.sx = P.x; a.sz = P.z; if (!a.mk) { a.mk = 1; } }
      else if (a.t < 1.75) { if (!a.marked) { a.marked = 1; G.fx.mark(a.tx, a.tz, 3.8, 0.95, [1, 0.35, 0.15]); } const u = (a.t - 0.8) / 0.95; P.x = lerp(a.sx, a.tx, u); P.z = lerp(a.sz, a.tz, u); P.y = 8 * 4 * u * (1 - u); this.body.position.y = 0; this.body.rotation.x = lerp(-0.35, 0.3, u); for (const l of this.legs) l.rotation.x = (l.position.z < 0 ? -0.8 : 0.8) * Math.sin(u * Math.PI); }
      else if (!a.fired) { a.fired = 1; P.y = 0; this.body.rotation.x = 0; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.5, { shake: 0.8 }); this.hz.wave(P.x, P.z, { max: 11, speed: 14, dmg: 20, color: [1, 0.5, 0.2] }); G.physics.shove(_w, 8, 9); if (G.state === 'playing' && Math.hypot(head.x - P.x, head.z - P.z) < 3.8) { G.player.hurt(30 * dm, _w); G.player.vel.addScaledVector(_v.set(head.x - P.x, 0, head.z - P.z).normalize(), 9); } }
      else { this.vuln = 1.3; this.gait(0, dt); if (a.t > 2.6) this.endAct(1.8); }
    }
  }
  onPhase(ph) { if (!this.act || this.act.n !== 'dash') this.act = { n: 'howl', t: 0, fired: 0 }; }
  onPartBreak(p) {
    const G = this.G; this.hp = Math.max(1, this.hp - this.maxHp * 0.09); G.ui.bossBar(true, this); G.fx.explosion(_w.copy(p.c), 1.1, { color: p.h.rgb, shake: 0.5 }); G.fx.chunks(_w, 10, 1.1, p.h.rgb); G.audio.play('howl', { pos: p.c, vol: 0.9, pitch: 0.8 });
    if (!this.act || this.act.n !== 'dash') this.act = { n: 'stagger', t: 0 };
    if (!this.alive()) { this.defs[0].mult = this.defs[1].mult = 0.85; this.defs[2].mult = 2.6; }
    else G.ui.toast('¡' + p.h.name + ' DESTRUIDA!', 1.4);
  }
  bossDeath(p) { const G = this.G; this.parts.forEach((q, i) => setTimeout(() => { G.fx.explosion(_w.copy(q.c), 1.3, { color: q.h.rgb, shake: 0.4 }); G.fx.chunks(_w, 8, 1.2, q.h.rgb); }, 150 + i * 220)); }
}


/* ═══════════════════════════ 6 · LEGIÓN ═══════════════════════════ */
// dron pequeño (lo comparten Legión y el ENJAMBRE de enemies3.js): ala delta cromada con ojo rojo
const LXG = lazy(() => {
  const g = {};
  g.core = merge([oc(1.15, 'abyss', 0, 0, 0, 1, 1.5, 1), ...ring(4, (i, a) => cn(0.16, 0.9, 'metalLight', Math.cos(a) * 0.55, 1.75, Math.sin(a) * 0.55, 0, 0, 0, 4)), ...ring(4, (i, a) => cn(0.16, 0.9, 'metalLight', Math.cos(a) * 0.55, -1.75, Math.sin(a) * 0.55, Math.PI, 0, 0, 4)),
    cy(0.42, 0.46, 0.3, 'metalDark', 0, 0.1, -0.86, HP, 0, 0, 14), sp(0.32, 'eyeRed', 0, 0.1, -0.95, 1, 1, 0.7, 12), tor(0.44, 0.05, 'metalLight', 0, 0.1, -1.02, 0, 0, 0, 16), sp(0.12, 'black', 0, 0.1, -1.18, 1, 1.4, 0.5, 8)]);
  g.inner = merge([oc(0.92, 'magenta', 0, 0, 0, 1, 1.5, 1, 0, Math.PI / 4, 0)]);
  g.ring1 = merge([tor(2.1, 0.05, 'magenta', 0, 0, 0, HP, 0, 0, 48), ...ring(8, (i, a) => bx(0.36, 0.14, 0.2, i % 2 ? 'metalMid' : 'chrome', Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1, 0, -a, 0))]);
  g.ring2 = merge([tor(2.6, 0.035, 'metalLight', 0, 0, 0, 0, 0, 0, 48), ...ring(6, (i, a) => sp(0.11, 'eyeRed', Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0, 1, 1, 1, 6))]);
  return g;
});
const NDRONE = 110, FIB = Array.from({ length: NDRONE }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / NDRONE, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

class Legion extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'LEGIÓN', subtitle: 'ENJAMBRE DE MIL DRONES', accent: '#ff3b5c', accent2: '#c21ccb', rgb: [1, 0.25, 0.4], hp: 4600, score: 9000, rage: '¡LEGIÓN SE MULTIPLICA!', open: '' });
    const gm = LXG(); this.pc = [1, 0.4, 0.5]; this.cy = 0; this.radius = 3.2; this.tempo = 1.1;
    this.coreG = new THREE.Group(); this.group.add(this.coreG); this.coreMs = [this.addMesh(gm.core, this.coreG), this.addMesh(gm.inner, this.coreG, false), this.addMesh(gm.ring1, this.coreG, false), this.addMesh(gm.ring2, this.coreG, false)];
    [, , this.r1, this.r2] = this.coreMs; this.coreG.scale.setScalar(0.01);
    this.inst = new THREE.InstancedMesh(droneGeo(), M.mat, NDRONE); this.inst.frustumCulled = false; this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.inst);
    this.dp = new Float32Array(NDRONE * 3); this.dv = new Float32Array(NDRONE * 3); this.alive = new Uint8Array(NDRONE); this.dhp = new Float32Array(NDRONE); this.role = new Int16Array(NDRONE); this.dhpMax = Math.round(22 * this.k);
    const gs = M.G.world.gates; for (let i = 0; i < NDRONE; i++) { const g = gs[i % gs.length]; this.dp[i * 3] = g.outX + R.range(-2, 2); this.dp[i * 3 + 1] = R.range(1, 5); this.dp[i * 3 + 2] = g.outZ + R.range(-2, 2); this.alive[i] = 1; this.dhp[i] = this.dhpMax; }
    this.defs = [{ x: 0, y: 0, z: 0, r: 1.35, mult: 1, zone: 'core' }];
    this.group.position.set(0, 7.5, 0); this.mode = 'orbit'; this.m = {}; this.mt = 0; this.respT = 0; this.shotT = 2; this.hover = R.range(0, TAU); this.last = ''; this.guard = 0.35; this.sw = 0;
    this.group.updateMatrixWorld(true); M.G.audio.play('swarm', { vol: 1 });
  }
  setFlash() { this.flash = 0.07; for (const m of this.coreMs) m.material = this.M.flashMat; }
  tickFlash(dt) { if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) for (const m of this.coreMs) m.material = this.M.mat; } }
  coreDamage(dmg) { return dmg * this.guard; }
  count() { let n = 0; for (let i = 0; i < NDRONE; i++) n += this.alive[i]; return n; }
  // esferas de impacto: el núcleo y cada dron vivo (se calculan una vez por cuadro)
  onDeath() { super.onDeath(); this.inst.dispose(); }                                  // libera la memoria de los 110 drones en la tarjeta de video
  spheres() {
    const out = this.sph, P = this.group.position; let k = 0; const o0 = out[0] || (out[0] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: 'core', weak: true });
    o0.c.copy(P); o0.r = this.coreG.scale.x > 0.5 ? 1.7 : 0; o0.zone = 'core'; o0.mult = 1; o0.weak = true; o0.part = undefined; k = 1;
    for (let i = 0; i < NDRONE; i++) { if (!this.alive[i]) continue; const o = out[k] || (out[k] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); o.r = 0.45; o.zone = 'dron'; o.mult = 1; o.weak = false; o.part = i; k++; }
    out.length = k; return out;
  }
  filterDamage(dmg, info, point) {
    if (info.zone === 'dron' && info.part !== undefined) { const i = info.part; if (!this.alive[i]) return 0; this.dhp[i] -= dmg; if (this.dhp[i] <= 0) this.killDrone(i, true); else this.G.fx.sparks(point, 4, { speed: 3, color: [1, 0.5, 0.5], size: 0.05, life: 0.3, grav: 6 }); return 0; }
    // explosiones y pulsos (sin esfera concreta): derriban los drones cercanos y el resto le pega al núcleo
    if (info.zone === undefined && point && info.kind !== 'bullet') { for (let i = 0; i < NDRONE; i++) if (this.alive[i] && Math.hypot(this.dp[i * 3] - point.x, this.dp[i * 3 + 1] - point.y, this.dp[i * 3 + 2] - point.z) < 3.2) this.killDrone(i, true); }
    return super.filterDamage(dmg, info, point);
  }
  killDrone(i, byPlayer) {
    const G = this.G; this.alive[i] = 0; _w.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]);
    G.fx.sparks(_w, 8, { speed: 5, color: [1, 0.45, 0.4], size: 0.05, life: 0.45, grav: 9 }); G.fx.flare(_w, 0.9, [1, 0.4, 0.4], 0.1, 3); G.audio.play('orbHit', { pos: _w, vol: 0.5, pitch: 1.6 });
    if (byPlayer) { G.score.add(15, null, ''); this.hp = Math.max(1, this.hp - this.maxHp * 0.0015); }
  }
  // posición objetivo del dron i según la formación actual
  target(i, out) {
    const P = this.group.position, m = this.m, md = this.mode, a0 = this.age;
    if (md === 'shell' || (m.sub && this.role[i] < 0)) { const f = FIB[i], c = Math.cos(a0 * 0.5), s = Math.sin(a0 * 0.5), r = 3.0 + 0.15 * Math.sin(a0 * 3 + i); return out.set(P.x + (f[0] * c - f[2] * s) * r, P.y + f[1] * r, P.z + (f[0] * s + f[2] * c) * r); }
    if (md === 'orbit' || md === 'beam' || md === 'enter') { const ri = i % 3, a = (i / NDRONE) * TAU * 3 + a0 * (0.9 - ri * 0.25) * (ri === 1 ? -1 : 1), rr = 3.1 + ri * 0.85; _u.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); if (ri === 1) _u.applyAxisAngle(_v.set(1, 0, 0), 1.05); else if (ri === 2) _u.applyAxisAngle(_v.set(0, 0, 1), -1.05); return out.copy(P).add(_u); }
    const j = this.role[i];
    if (md === 'spear') { const d = m.dir, s = 3 + j * 0.52 + (m.thrust || 0); return out.set(m.o.x + d.x * s, m.o.y + d.y * s, m.o.z + d.z * s); }
    if (md === 'wall') { const c = j % 13, r = (j / 13) | 0; return out.set(m.c.x + m.rt.x * (c - 6) * 1.25, 0.6 + r * 1.2, m.c.z + m.rt.z * (c - 6) * 1.25); }
    if (md === 'hand') { const h = HAND[j]; return out.set(m.c.x + m.fw.x * h[0] + m.rt.x * h[1], m.y + h[2], m.c.z + m.fw.z * h[0] + m.rt.z * h[1]); }
    if (md === 'vortex') { const ring = j % 8, k = (j / 8) | 0, a = m.ang + (k / 13) * TAU; return out.set(m.c.x + Math.cos(a) * m.r, 0.5 + ring * 0.5, m.c.z + Math.sin(a) * m.r); }
    if (md === 'rain') { const g = m.pts[j % m.pts.length], u = clamp((this.mt - g.t0) / 0.35, 0, 1); return out.set(g.x + Math.cos(j) * 0.6, u > 0 ? lerp(16, 0.2, u * u) : 16 + Math.sin(j) * 0.5, g.z + Math.sin(j) * 0.6); }
    return out.copy(P);
  }
  // reparte papeles: los primeros n drones vivos forman la figura; el resto se queda como escudo
  assign(n) { let j = 0; for (let i = 0; i < NDRONE; i++) this.role[i] = this.alive[i] && j < n ? j++ : -1; return j; }
  always(dt) {
    const G = this.G, P = this.group.position, ph = this.phase, fast = this.mode === 'spear' && this.m.thrust > 0 ? 30 : this.mode === 'hand' && this.m.slam ? 26 : this.mode === 'rain' ? 9 : 4.2;
    this.coreG.rotation.y += dt * (0.4 + 0.3 * ph); this.r1.rotation.z += dt * 0.8; this.r2.rotation.x += dt * 0.6; this.coreMs[1].rotation.y -= dt * 1.6;
    const kk = 1 - Math.exp(-fast * dt);
    for (let i = 0; i < NDRONE; i++) {
      const b = i * 3; if (!this.alive[i]) { _m.makeScale(0, 0, 0); this.inst.setMatrixAt(i, _m); continue; }
      this.target(i, _t); const nx = Math.sin(this.age * 2.3 + i * 1.7) * 0.25, ny = Math.cos(this.age * 2.9 + i) * 0.2;
      const x = this.dp[b] + (_t.x + nx - this.dp[b]) * kk, y = this.dp[b + 1] + (_t.y + ny - this.dp[b + 1]) * kk, z = this.dp[b + 2] + (_t.z - this.dp[b + 2]) * kk;
      this.dv[b] = (x - this.dp[b]) / Math.max(dt, 1e-4); this.dv[b + 1] = (y - this.dp[b + 1]) / Math.max(dt, 1e-4); this.dv[b + 2] = (z - this.dp[b + 2]) / Math.max(dt, 1e-4); this.dp[b] = x; this.dp[b + 1] = y; this.dp[b + 2] = z;
      _v.set(this.dv[b], this.dv[b + 1] * 0.3, this.dv[b + 2]); if (_v.lengthSq() < 0.5) _v.set(G.head.x - x, 0, G.head.z - z); _v.normalize(); _q.setFromUnitVectors(_fz, _v);
      _m.compose(_s.set(x - P.x, y - P.y, z - P.z), _q, _u.set(1.5, 1.5, 1.5)); this.inst.setMatrixAt(i, _m);
    }
    this.inst.instanceMatrix.needsUpdate = true;
    const n = this.count(); this.over = Math.max(0, (this.over || 0) - dt); this.guard = this.over > 0 ? 1.35 : this.mode === 'shell' ? (n > 40 ? 0.3 : 0.7) : (this.mode === 'beam' || this.mode === 'orbit' || this.mode === 'enter') ? 0.65 : 1.0;
    if (this.state === 'fight') { this.respT -= dt; if (this.respT <= 0 && n < NDRONE) { this.respT = 0.55 - 0.12 * ph; for (let i = 0; i < NDRONE; i++) if (!this.alive[i]) { this.alive[i] = 1; this.dhp[i] = this.dhpMax; this.dp[i * 3] = P.x; this.dp[i * 3 + 1] = P.y; this.dp[i * 3 + 2] = P.z; break; } } }
    this.sw -= dt; if (this.sw <= 0 && this.state === 'fight') { this.sw = 1.6; G.audio.play('swarm', { pos: P, vol: 0.55 }); }
  }
  amb(dt) { const G = this.G, P = this.group.position; if (this.coreG.scale.x < 0.5) return; if (Math.random() < dt * 30) { const a = Math.random() * TAU, e = R.range(-1, 1); G.fx.add.emit(P.x + Math.cos(a) * 1.3, P.y + e * 1.6, P.z + Math.sin(a) * 1.3, Math.cos(a) * 0.8, R.range(-0.3, 0.3), Math.sin(a) * 0.8, 0.6, 0.09, 0.01, 1, 0.3, 0.6, 0.9, 0, 0.5, 1); } }
  spawnUpdate(dt) {                                                   // los drones entran por las 6 puertas y arman el núcleo en el centro
    const G = this.G, P = this.group.position; this.t += dt; this.mode = 'enter'; const k = clamp((this.t - 1.6) / 1.4, 0, 1); this.coreG.scale.setScalar(Math.max(0.01, 1.3 * k * k * (3 - 2 * k)));
    this.setGlow(P.x, P.y, P.z, 2 + 5 * k, [1, 0.3, 0.45], 0.25 + 0.5 * k); if (k > 0 && k < 1 && Math.random() < dt * 12) G.fx.arc(P, _w.set(P.x + R.range(-4, 4), P.y + R.range(-3, 3), P.z + R.range(-4, 4)), 0.05, [1, 0.35, 0.6], 1, 5, 0.5, 2);
    if (this.t > 3.0 && !this.formed) { this.formed = true; G.fx.ring(P, 1, 16, [1, 0.3, 0.45], 0.8); G.fx.shockwave(P.x, P.z, 14, [1, 0.3, 0.45], 0.8); G.audio.play('bigBoom', { pos: P, vol: 0.8 }); }
    if (this.t > 3.4) { this.setMode('orbit'); this.atk = 1.5; return true; } return false;
  }
  setMode(md, m = {}) { this.mode = md; this.m = m; this.mt = 0; }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, m = this.m, dm = this.dm; this.mt += dt;
    tip(this, 'intro', 'LEGIÓN: dispara al núcleo cuando sus drones salen a atacar · los drones también se pueden derribar', 5);
    // el núcleo flota alrededor del jugador a distancia
    this.hover += dt * (0.22 + 0.06 * ph); _t.set(head.x + Math.cos(this.hover) * 19, 6.8 + Math.sin(this.age * 0.8) * 0.9, head.z + Math.sin(this.hover) * 19); clampRing(_t, AR - 8); P.lerp(_t, 1 - Math.exp(-0.6 * dt));
    this.coreG.rotation.x = damp(this.coreG.rotation.x, 0, 3, dt);
    this.setGlow(P.x, P.y, P.z, 3.2 + 0.5 * Math.sin(this.age * 4) + (this.over > 0 ? 1.5 : 0), this.over > 0 ? [1, 1, 0.85] : this.guard < 1 ? [1, 0.25, 0.45] : [1, 0.75, 0.4], this.over > 0 ? 1 : this.guard < 1 ? 0.45 : 0.75);
    const md = this.mode;
    if (md === 'orbit' || md === 'shell') {
      // disparos sueltos de los drones mientras protegen el núcleo
      this.shotT -= dt; if (this.shotT <= 0 && G.state === 'playing') { this.shotT = 0.75 - 0.15 * ph; const i = R.int(0, NDRONE - 1); if (this.alive[i]) { _w.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); _v.copy(head); _v.y -= 0.3; _v.addScaledVector(G.player.vel, 0.25); _v.sub(_w).normalize(); this.M.orb(_w, _v, 13, 7 * dm, [1, 0.3, 0.4], 0.16, { style: 'bolt' }); } }
      this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(); else if (md === 'orbit' && this.mt > 6) this.setMode('shell'); else if (md === 'shell' && this.mt > 5) this.setMode('orbit');
      return;
    }
    if (md === 'spear') {                                              // lanza: se alinean hacia ti, se fija y atraviesa la línea
      if (this.mt < 1.15) { _v.set(head.x - P.x, head.y - 0.35 - P.y, head.z - P.z).normalize(); m.dir.lerp(_v, this.mt < 0.85 ? 0.25 : 0).normalize(); m.o.copy(P); G.fx.beam(P.x, P.y, P.z, P.x + m.dir.x * 40, P.y + m.dir.y * 40, P.z + m.dir.z * 40, 0.04 + 0.05 * this.mt, [1, 0.3, 0.35], 0.06, 1); }
      else { if (!m.thrust) G.audio.play('dash', { pos: P, vol: 1, pitch: 0.6 }); m.thrust = Math.min(32, (m.thrust || 0) + 60 * dt); _w.copy(m.o).addScaledVector(m.dir, 3 + m.thrust); _t.copy(m.o).addScaledVector(m.dir, Math.max(3, m.thrust - 14));
        if (!m.hit && G.state === 'playing' && segDist(head, _t, _w) < 1.25) { m.hit = true; G.player.hurt(26 * dm, _w); G.player.vel.addScaledVector(_v.set(m.dir.x, 0, m.dir.z).normalize(), 7); } }
      if (this.mt > 2.0) this.endAttack(2.4 - 0.3 * ph);
    } else if (md === 'wall') {                                          // muro de drones con un hueco: avanza hacia ti
      m.c.addScaledVector(m.n, (6.8 + ph) * dt); const hx = m.c.x + m.rt.x * (m.hole - 6) * 1.25, hz = m.c.z + m.rt.z * (m.hole - 6) * 1.25;
      G.fx.streaks.add(hx - m.rt.x * 1.1, 0.05, hz - m.rt.z * 1.1, hx - m.rt.x * 1.1, 2.9, hz - m.rt.z * 1.1, 0.07, 0.35, 1, 0.5, 0.8, 1, 1); G.fx.streaks.add(hx + m.rt.x * 1.1, 0.05, hz + m.rt.z * 1.1, hx + m.rt.x * 1.1, 2.9, hz + m.rt.z * 1.1, 0.07, 0.35, 1, 0.5, 0.8, 1, 1);
      const sd = (head.x - m.c.x) * m.n.x + (head.z - m.c.z) * m.n.z;
      if (!m.hit && m.sd0 > 0 && sd <= 0 && G.state === 'playing') { const lat = (head.x - hx) * m.rt.x + (head.z - hz) * m.rt.z, inWall = Math.abs((head.x - m.c.x) * m.rt.x + (head.z - m.c.z) * m.rt.z) < 8.2; if (inWall && Math.abs(lat) > 1.1) { m.hit = true; G.player.hurt(24 * dm, _w.set(head.x, 1, head.z)); G.player.vel.addScaledVector(m.n, 8); } }
      m.sd0 = sd; if (this.mt > 7.5 || sd < -12) this.endAttack(2.2);
    } else if (md === 'hand') {                                          // mano gigante que te sigue y golpea el piso
      if (this.mt < 1.35) { m.c.x = lerp(m.c.x, head.x - m.fw.x * 1.8, 0.06); m.c.z = lerp(m.c.z, head.z - m.fw.z * 1.8, 0.06); m.y = 9.5; if (this.mt > 0.55 && !m.mk) { m.mk = 1; G.fx.mark(m.c.x + m.fw.x * 1.8, m.c.z + m.fw.z * 1.8, 4.4, 1.05, [1, 0.3, 0.35]); m.tx = m.c.x + m.fw.x * 1.8; m.tz = m.c.z + m.fw.z * 1.8; } if (m.mk) { m.c.x = m.tx - m.fw.x * 1.8; m.c.z = m.tz - m.fw.z * 1.8; } }
      else { m.slam = 1; m.y = Math.max(0.4, m.y - 34 * dt); if (m.y <= 0.45 && !m.hit) { m.hit = 1; _w.set(m.tx, 0.3, m.tz); G.fx.explosion(_w, 1.4, { color: [1, 0.3, 0.4], shake: 0.7 }); G.audio.play('bigBoom', { pos: _w, vol: 1 }); G.fx.shockwave(m.tx, m.tz, 9, [1, 0.3, 0.45], 0.6); G.physics.shove(_w, 6, 9); if (G.state === 'playing' && Math.hypot(head.x - m.tx, head.z - m.tz) < 4.6) G.player.hurt(30 * dm, _w); } }
      if (this.mt > 2.4) this.endAttack(2.4);
    } else if (md === 'vortex') {                                        // remolino: jaula giratoria que se cierra; hay un hueco
      const k = clamp(this.mt / 4.6, 0, 1), r0 = m.r; m.r = lerp(8.5, 2.0, k); m.ang += dt * (0.9 + 0.3 * ph); const d = Math.hypot(head.x - m.c.x, head.z - m.c.z), ga = m.ang + m.gap * (TAU / 13);
      for (const e of [-1, 1]) { const a = ga + e * 0.3, x = m.c.x + Math.cos(a) * m.r, z = m.c.z + Math.sin(a) * m.r; G.fx.streaks.add(x, 0.05, z, x, 4.2, z, 0.08, 0.35, 1, 0.5, 0.8, 1, 1); }
      const inside = d < m.r; if (m.inside === undefined) m.inside = d < r0;                      // cruzar el anillo (al salir tú o al cerrarse sobre ti) solo es seguro por el hueco
      if (m.inside && !inside && !m.hit && G.state === 'playing') { const pa = Math.atan2(head.z - m.c.z, head.x - m.c.x); if (Math.abs(angDiff(pa, ga)) > 0.42) { m.hit = true; G.player.hurt(22 * dm, _w.set(head.x, 1, head.z)); } } m.inside = inside;
      if (this.mt > 4.6 && !m.boom) { m.boom = 1; _w.set(m.c.x, 1, m.c.z); G.fx.explosion(_w, 1.3, { color: [1, 0.3, 0.45], shake: 0.6 }); G.audio.play('bigBoom', { pos: _w, vol: 0.9 }); if (G.state === 'playing' && d < m.r + 0.8) G.player.hurt(28 * dm, _w); }
      if (this.mt > 5.2) this.endAttack(2.0);
    } else if (md === 'rain') {                                          // lluvia: suben y caen en picada sobre los círculos
      for (const g of m.pts) if (!g.done && this.mt >= g.t0 + 0.35) { g.done = 1; for (let i = 0; i < NDRONE; i++) if (this.alive[i] && this.role[i] >= 0 && m.pts[this.role[i] % m.pts.length] === g && Math.random() < 0.5) this.killDrone(i, false); }
      if (this.mt > m.end) this.endAttack(2.0);
    } else if (md === 'beam') { if (this.mt > 5.4) this.endAttack(2.2); }
  }
  // al terminar un ataque con figura, el núcleo queda sobrecargado (brilla en blanco) y recibe más daño un momento
  endAttack(cd) { const fig = this.mode !== 'beam' && this.mode !== 'rain'; this.setMode('shell'); this.atk = cd * (this.phase === 3 ? 0.7 : 1); this.m = {}; if (fig) { this.over = 2.2; tip(this, 'over', '¡Núcleo sobrecargado! Dispárale ahora', 2); } }
  pick() {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, o = ['spear', 'spear', 'rain', 'beam'];
    if (ph >= 2) o.push('wall', 'wall', 'hand', 'hand'); if (ph === 3) o.push('vortex', 'vortex', 'hand');
    let n = R.pick(o); if (n === this.last) n = R.pick(o); this.last = n;
    if (n === 'spear') { const k = this.assign(34 + 6 * ph); this.setMode('spear', { dir: _v.set(head.x - P.x, head.y - P.y, head.z - P.z).normalize().clone(), o: P.clone(), thrust: 0, sub: 1, n: k }); G.audio.play('charge', { pos: P, dur: 1.1, vol: 0.9 }); tip(this, 'spear', '¡Lanza de drones! Apunta a ti: hazte a un lado de la línea roja'); }
    else if (n === 'wall') { this.assign(104); let nx = head.x - P.x, nz = head.z - P.z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const hole = R.int(3, 9); for (let i = 0; i < NDRONE; i++) if (this.role[i] >= 0 && (this.role[i] % 13 === hole || this.role[i] % 13 === hole + 1) && ((this.role[i] / 13) | 0) < 3) this.role[i] = -1;
      this.setMode('wall', { c: new THREE.Vector3(head.x - nx * 24, 0, head.z - nz * 24), n: new THREE.Vector3(nx, 0, nz), rt: new THREE.Vector3(-nz, 0, nx), hole: hole + 0.5, sd0: 24, sub: 1 }); G.audio.play('swarm', { pos: P, vol: 1, pitch: 0.8 }); tip(this, 'wall', '¡Muro de drones! Pasa por el hueco entre las luces verdes', 3); }
    else if (n === 'hand') { this.assign(HAND.length); let fx = head.x - P.x, fz = head.z - P.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; this.setMode('hand', { c: new THREE.Vector3(head.x - fx * 1.8, 0, head.z - fz * 1.8), fw: new THREE.Vector3(fx, 0, fz), rt: new THREE.Vector3(-fz, 0, fx), y: 9.5, sub: 1 }); G.audio.play('charge', { pos: P, dur: 1.3, vol: 0.9 }); tip(this, 'hand', '¡La mano! Sal del círculo antes del golpe'); }
    else if (n === 'vortex') { this.assign(104); const gap = R.int(0, 12); for (let i = 0; i < NDRONE; i++) { const j = this.role[i]; if (j >= 0) { const kk = (j / 8) | 0; if (kk === gap || kk === (gap + 1) % 13) this.role[i] = -1; } } this.setMode('vortex', { c: new THREE.Vector3(head.x, 0, head.z), r: 8.5, ang: R.range(0, TAU), gap: gap + 1, sub: 1 }); G.audio.play('swarm', { pos: P, vol: 1, pitch: 1.3 }); tip(this, 'vortex', '¡Remolino! Sal por el hueco (luces verdes) antes de que se cierre', 3); }
    else if (n === 'rain') { const k = this.assign(60), pts = []; const cnt = 8 + 2 * ph; for (let i = 0; i < cnt; i++) { const lead = i === 0, [x, z] = ringClamp(head.x + (lead ? G.player.vel.x * 1.1 : R.range(-9, 9)), head.z + (lead ? G.player.vel.z * 1.1 : R.range(-9, 9)), AR - 3), t0 = 1.0 + i * 0.16; pts.push({ x, z, t0 }); this.hz.strike(x, z, 2.2, t0 + 0.35, { dmg: 20, color: [1, 0.35, 0.4], mark: [1, 0.3, 0.35] }); } this.setMode('rain', { pts, end: 1.0 + cnt * 0.16 + 1.0, sub: 1, n: k }); G.audio.play('swarm', { pos: P, vol: 1, pitch: 1.2 }); tip(this, 'rain', '¡Lluvia de drones! Sal de los círculos'); }
    else { this.setMode('beam'); this.hz.rays((out) => out.set(this.group.position.x, 0, this.group.position.z), { n: ph === 3 ? 3 : 2, ang0: R.range(0, TAU), spin: 0.62 * R.sign(), warn: 1.3, dur: 4.0, dmg: 15, color: [1, 0.3, 0.45], hw: 0.2, y: 1.1 }); G.audio.play('charge', { pos: P, dur: 1.3, vol: 1 }); tip(this, 'beam', '¡Láser giratorio! Esquiva (impulso) al cruzar un rayo'); }
  }
  onPhase(ph) { const G = this.G, P = this.group.position; G.fx.ring(P, 1, 18, [1, 0.3, 0.45], 0.9); for (let i = 0; i < NDRONE; i++) if (!this.alive[i]) { this.alive[i] = 1; this.dhp[i] = this.dhpMax; this.dp[i * 3] = P.x; this.dp[i * 3 + 1] = P.y; this.dp[i * 3 + 2] = P.z; } }
  bossDeath(p) { const G = this.G; const pts = []; for (let i = 0; i < NDRONE; i += 6) if (this.alive[i]) pts.push(new THREE.Vector3(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2])); pts.forEach((q, i) => setTimeout(() => { G.fx.sparks(q, 10, { speed: 6, color: [1, 0.4, 0.4], size: 0.06, life: 0.7, grav: 9 }); G.fx.flare(q, 1.4, [1, 0.4, 0.4], 0.15, 3); if (i % 3 === 0) G.fx.chunks(q, 3, 0.6, [1, 0.4, 0.4]); }, 80 + i * 60)); }
}
// mano: palma 4×5, cuatro dedos de 5 drones y pulgar de 4 (x = adelante, y = lado, z = altura)
const HAND = []; for (let u = 0; u < 4; u++) for (let v = 0; v < 5; v++) HAND.push([u * 0.95 - 1.4, v * 0.95 - 1.9, 0]);
for (let f = 0; f < 4; f++) for (let k = 0; k < 5; k++) HAND.push([1.9 + k * 0.85, (f - 1.5) * 0.95, -k * k * 0.07]);
for (let k = 0; k < 4; k++) HAND.push([0.2 + k * 0.6, -2.6 - k * 0.55, -k * 0.05]);

/* ═══════════════════════════ 7 · FÉNIX ═══════════════════════════ */
// solo la copia espejo (para armar el ala izquierda a partir de la derecha)
const flipX = (parts) => parts.map(([g, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1]) => [g, p, -x, y, z, rx, -ry, -rz, sx, sy, sz]);
const FG = lazy(() => {
  const g = {};
  g.body = merge([
    sp(0.8, 'metalDark', 0, 0, 0, 0.85, 0.78, 1.55, 14), sp(0.66, 'gold', 0, -0.08, -0.55, 0.92, 0.85, 0.85, 12), tor(0.36, 0.06, 'gold', 0, -0.12, -1.08, 0, 0, 0, 16), sp(0.3, 'flame', 0, -0.12, -1.1, 1, 1, 0.6, 12),
    rod(0, 0.25, -1.0, 0, 0.95, -1.75, 0.3, 0.22, 'metalDark', 8), ...[0.3, 0.55, 0.8].map((k) => tor(0.27 - k * 0.06, 0.04, 'flame', 0, 0.25 + k * 0.7, -1.0 - k * 0.75, -0.9, 0, 0, 10)),
    sp(0.4, 'metalDark', 0, 1.05, -2.0, 0.8, 0.78, 1.15, 12), bx(0.42, 0.1, 0.5, 'gold', 0, 1.3, -1.95), cn(0.17, 0.95, 'gold', 0, 1.0, -2.65, -HP, 0, 0, 4), cn(0.11, 0.42, 'metalLight', 0, 0.86, -2.45, -HP - 0.25, 0, 0, 4),
    ...mirror([sp(0.07, 'ice', 0.19, 1.13, -2.24, 1.2, 0.8, 1, 8), bx(0.05, 0.05, 0.4, 'flame', 0.2, 1.22, -2.0, 0, 0.2, 0)]),
    ...[0, 1, 2, 3, 4].map((i) => bx(0.07, 0.07, 0.75 + i * 0.12, i % 2 ? 'flame' : 'gold', 0, 1.42 + i * 0.07, -1.72 + i * 0.16, -0.5 - i * 0.12, 0, 0)),
    ...[-2, -1, 0, 1, 2].map((i) => bx(0.22, 0.05, 2.8 - Math.abs(i) * 0.3, i % 2 ? 'flame' : 'gold', i * 0.3, 0.05, 2.25 - Math.abs(i) * 0.15, 0.08, i * 0.17, 0)), ...[-1, 1].map((i) => bx(0.1, 0.04, 3.4, 'flame', i * 0.12, 0.1, 2.6, 0.06, i * 0.05, 0)),
    ...mirror([rod(0.32, -0.5, 0.25, 0.4, -1.05, 0.0, 0.11, 0.08, 'metalDark', 6), ...[-0.12, 0, 0.12].map((x) => cn(0.04, 0.24, 'bone', 0.4 + x, -1.18, -0.12, -0.6, 0, 0, 4)), bx(0.06, 0.4, 1.2, 'gold', 0.72, 0.05, 0.1, 0, 0, 0.25)]),
  ]);
  const wing = [rod(0, 0, 0, 2.1, 0.35, 0.15, 0.22, 0.16, 'metalDark', 7), rod(2.1, 0.35, 0.15, 4.4, 0.15, 0.55, 0.16, 0.08, 'metalDark', 6), sp(0.24, 'gold', 2.1, 0.35, 0.15), sp(0.16, 'flame', 4.45, 0.15, 0.57),
    bx(2.0, 0.12, 0.5, 'gold', 1.05, 0.22, 0.2, 0, -0.07, 0.16), bx(2.3, 0.1, 0.4, 'gold', 3.25, 0.26, 0.38, 0, -0.17, -0.09), bx(4.2, 0.04, 0.06, 'flame', 2.2, 0.32, 0.0, 0, -0.1, 0.04)];
  for (let i = 0; i < 10; i++) { const u = i / 9, x = 0.45 + u * 4.0, L = 1.5 + u * 1.7 + (i > 7 ? 0.7 : 0), ry = 0.1 + u * 0.55; wing.push(bx(0.34, 0.05, L, i % 2 ? 'flame' : 'gold', x + Math.sin(ry) * L * 0.5, 0.16 - u * 0.08, 0.32 + u * 0.22 + Math.cos(ry) * L * 0.5, 0, ry, 0)); }
  g.wingR = merge(wing); g.wingL = merge(flipX(wing));
  g.egg = merge([sp(1.0, 'gold', 0, 0, 0, 0.85, 1.15, 0.85, 16), ...[-0.4, 0, 0.4].map((y) => tor(0.86 - Math.abs(y) * 0.3, 0.06, 'flame', 0, y * 1.1, 0, HP, 0, 0, 20)), ...ring(6, (i, a) => bx(0.05, 0.9, 0.05, 'flame', Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82, 0, -a, 0.3)), sp(0.35, 'flame', 0, 1.02, 0, 1, 0.5, 1, 10)]);
  return g;
});

class Fenix extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'FÉNIX', subtitle: 'AVE DE PLASMA', accent: '#ffb02e', accent2: '#ff4a1c', rgb: [1, 0.6, 0.15], hp: 4300, score: 11000, rage: '¡EL FÉNIX ARDE!', open: '' });
    const gm = FG(), S = (this.S = 1.45); this.group.scale.setScalar(S); this.pc = [1, 0.7, 0.3]; this.cy = 0; this.radius = 3.0; this.tempo = 1.05;
    this.bird = new THREE.Group(); this.bird.rotation.order = 'YXZ'; this.group.add(this.bird); this.bodyM = this.addMesh(gm.body, this.bird);
    this.wingR = new THREE.Group(); this.wingR.position.set(0.62, 0.32, -0.35); this.bird.add(this.wingR); this.addMesh(gm.wingR, this.wingR, false);
    this.wingL = new THREE.Group(); this.wingL.position.set(-0.62, 0.32, -0.35); this.bird.add(this.wingL); this.addMesh(gm.wingL, this.wingL, false);
    this.eggM = this.addMesh(gm.egg, this.group, false); this.eggM.visible = false;
    this.egg = this.addPart(1.25 * S, Math.round(4300 * this.k * 0.1), 'HUEVO'); this.egg.dead = true; this.egg.m = this.eggM;
    this.defs = [{ x: 0, y: 0, z: 0.2, r: 1.05, mult: 0.6, zone: 'armor' }, { x: 0, y: -0.12, z: -1.1, r: 0.46, mult: 2.4, zone: 'core', weak: true }, { x: 0, y: 1.05, z: -2.05, r: 0.46, mult: 2.0, zone: 'head', weak: true }];
    this.group.position.set(0, 60, -AR * 0.9); this.from = this.group.position.clone(); this.u = R.range(0, TAU); this.pp = this.group.position.clone(); this.bank = 0; this.flap = 0; this.flapK = 1;
    this.act = null; this.torn = []; this.diveCd = 5; this.tornCd = 6; this.sunCd = 9; this.eggT = 0; this.reborn = false; this.last = ''; this.trailT = 0;
  }
  // alas: puntos de impacto a lo largo de cada ala (armadura)
  extra(k) {
    if (this.eggT > 0 || !this.bird.visible) return k;
    for (const [w, sx] of [[this.wingR, 1], [this.wingL, -1]]) { w.updateWorldMatrix(true, false); for (const u of [1.2, 2.6, 4.0]) { _w.set(u * sx, 0.2, 0.9).applyMatrix4(w.matrixWorld); k = this.slot(k, _w, 0.95 * this.S, 'armor', 0.5); } }
    return k;
  }
  spheres() { if (this.eggT > 0) { const out = this.sph, o = out[0] || (out[0] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.copy(this.egg.c); o.r = this.egg.r; o.zone = 'escudo'; o.mult = 1; o.weak = false; o.part = this.egg.i; out.length = 1; return out; } return super.spheres(); }
  wingTip(right, out) { const w = right ? this.wingR : this.wingL; w.updateWorldMatrix(true, false); return out.set(right ? 4.45 : -4.45, 0.15, 0.57).applyMatrix4(w.matrixWorld); }
  heart(out) { this.bird.updateWorldMatrix(true, false); return out.set(0, -0.12, -1.15).applyMatrix4(this.bird.matrixWorld); }
  // si su vida llega a cero por primera vez, cae y se convierte en un huevo que hay que romper a tiempo
  preDeath() { if (this.reborn || this.eggT > 0 || this.dying) return false; this.startEgg(); return true; }
  startEgg() {
    const G = this.G, P = this.group.position; this.hp = 1; this.act = null; this.eggT = 14; this.hintT = 0; this.waveT = 2.2;
    const [x, z] = ringClamp(P.x, P.z, AR - 10), q = { x, z }; G.world.resolve(q, 1.6); this.eggPos = new THREE.Vector3(q.x, 0, q.z);
    G.fx.explosion(_w.copy(P), 2.0, { color: [1, 0.6, 0.15], shake: 0.6 }); G.audio.play('screech', { pos: P, vol: 1, pitch: 0.7 }); this.fall = 1;
    const e = this.egg; e.dead = false; e.hp = e.max; if (e.gi < 0) e.gi = this.M.allocGlow(); G.ui.bossBar(true, this);
    G.ui.toast('¡EL FÉNIX CAE!', 2.0, 'Rompe el huevo antes de que renazca'); G.voice && G.voice.say('Rompe el huevo', { urgent: true });
  }
  hatch() {                                                           // no lo rompiste: renace con parte de su vida
    const G = this.G, P = this.group.position; this.eggT = 0; this.reborn = true; this.egg.dead = true; this.eggM.visible = false; if (this.egg.gi >= 0) { this.M.glow.set(this.egg.gi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(this.egg.gi); this.egg.gi = -1; }
    this.hp = Math.round(this.maxHp * 0.35); this.bird.visible = true; P.set(this.eggPos.x, 2, this.eggPos.z); this.pp.copy(P); this.act = { n: 'rise', t: 0 };
    G.fx.explosion(_w.set(P.x, 1.5, P.z), 2.4, { color: [1, 0.6, 0.15], shake: 0.8 }); G.fx.shockwave(P.x, P.z, 16, [1, 0.6, 0.2], 0.9); this.hz.wave(P.x, P.z, { max: 16, speed: 12, dmg: 20, color: [1, 0.55, 0.15] }); G.audio.play('screech', { pos: P, vol: 1 }); G.audio.play('bigBoom', { pos: P, vol: 1 });
    G.ui.toast('¡EL FÉNIX RENACE!', 2.0); G.ui.bossBar(true, this);
  }
  onPartBreak(p) { if (p !== this.egg) return; const G = this.G; this.eggT = 0; this.dying = true; this.hp = 0; G.progress.onEgg(); G.fx.explosion(_w.copy(p.c), 2.2, { color: [1, 0.6, 0.15], shake: 0.8 }); this.later(0.01, () => { if (!this.dead) this.M.kill(this, { kind: 'bullet' }, _w.copy(p.c)); }); }
  amb(dt) {
    const G = this.G, rnd = Math.random, e = G.fx.add; if (!this.bird.visible) return;
    if (rnd() < dt * 26) { this.wingTip(rnd() < 0.5, _w); e.emit(_w.x, _w.y, _w.z, R.range(-0.5, 0.5), R.range(-0.2, 0.8), R.range(-0.5, 0.5), 0.9, 0.22, 0.02, 1, R.range(0.4, 0.7), 0.1, 0.9, -0.6, 0.4, 1); }
    if (rnd() < dt * 18) { this.bird.updateWorldMatrix(true, false); _w.set(R.range(-0.4, 0.4), 0.1, R.range(2.2, 3.4)).applyMatrix4(this.bird.matrixWorld); e.emit(_w.x, _w.y, _w.z, 0, R.range(-0.4, 0.4), 0, 1.0, 0.3, 0.03, 1, 0.5, 0.12, 0.85, -0.3, 0.6, 1); }
  }
  always(dt) {
    const G = this.G, P = this.group.position, att = this.act && (this.act.n === 'feathers' || this.act.n === 'sun');
    // aleteo: lento planeando, fuerte al subir o atacar; alas atrás en picada
    const glide = this.act && (this.act.n === 'dive' && this.act.t > 1.2 || this.act.n === 'talon' && this.act.t > 1.0);
    this.flap += dt * (glide ? 0 : 4.2 * this.flapK); const fa = glide ? 0.05 : 0.12 + Math.sin(this.flap) * (att ? 0.75 : 0.5);
    this.wingR.rotation.z = fa; this.wingL.rotation.z = -fa; this.wingR.rotation.y = damp(this.wingR.rotation.y, glide ? -0.75 : 0, 6, dt); this.wingL.rotation.y = -this.wingR.rotation.y;
    if (this.bird.visible) { this.heart(_w); this.setGlow(_w.x, _w.y, _w.z, (1.0 + 0.25 * Math.sin(this.age * 6)) * this.S, [1, 0.6, 0.2], 0.45 + (this.phase === 3 ? 0.2 : 0)); }
    // tornados de fuego: te persiguen despacio
    for (let i = this.torn.length - 1; i >= 0; i--) {
      const t = this.torn[i]; t.t += dt; const dx = G.head.x - t.x, dz = G.head.z - t.z, d = Math.hypot(dx, dz) || 1, sp = 3.2 + 0.4 * this.phase;
      if (t.t > 0.9) { t.x += (dx / d) * sp * dt; t.z += (dz / d) * sp * dt; const q = { x: t.x, z: t.z }; G.world.resolve(q, 0.8); t.x = q.x; t.z = q.z; }
      for (let k = 0; k < 4; k++) { const h = Math.random() * 6, a = t.t * 7 + h * 1.6 + k * 1.57, rr = 0.4 + h * 0.28; G.fx.add.emit(t.x + Math.cos(a) * rr, h, t.z + Math.sin(a) * rr, -Math.sin(a) * 3, 1.6, Math.cos(a) * 3, 0.45, 0.35 + h * 0.05, 0.08, 1, R.range(0.35, 0.65), 0.08, 0.85, -0.2, 1, 1); }
      if (t.t < 0.9) { if (!t.mk) { t.mk = 1; G.fx.mark(t.x, t.z, 1.9, 0.9, [1, 0.45, 0.1]); } }
      else if (d < 1.9 && G.state === 'playing') { t.hit -= dt; if (t.hit <= 0) { t.hit = 0.5; G.player.hurt(11 * this.dm, _w.set(t.x, 1, t.z)); G.player.vel.addScaledVector(_v.set(-dx / d, 0, -dz / d), -4); } }
      if (t.t > t.life) { G.fx.puff(_w.set(t.x, 1, t.z), 2, 1, [0.25, 0.15, 0.1], 1); this.torn.splice(i, 1); }
    }
    // huevo: late, suelta ondas de calor y cuenta hacia atrás
    if (this.eggT > 0) {
      const e = this.egg, E = this.eggPos; this.eggT -= dt; this.bird.visible = false; const k = 1 + 0.06 * Math.sin(this.age * (6 + (14 - this.eggT)));
      if (this.fall > 0) { this.fall = Math.max(0, this.fall - dt * 1.6); P.lerp(_w.set(E.x, 1.75 + this.fall * 6, E.z), 0.25); } else P.set(E.x, 1.75, E.z);
      this.eggM.visible = true; this.eggM.position.set(0, 0, 0); this.eggM.scale.setScalar(k / this.S * 1.6); e.c.set(P.x, P.y, P.z); this.partGlow(e, 3.4, [1, 0.55, 0.15], 0.35 + 0.15 * Math.sin(this.age * 8));
      if (Math.random() < dt * 30) G.fx.add.emit(P.x + R.range(-1, 1), P.y + R.range(-1, 1.4), P.z + R.range(-1, 1), 0, R.range(1, 3), 0, 0.8, 0.3, 0.04, 1, 0.55, 0.12, 0.9, -1, 0.5, 1);
      this.waveT -= dt; if (this.waveT <= 0) { this.waveT = 3.2; const ga = Math.atan2(G.head.z - P.z, G.head.x - P.x) + R.sign() * R.range(0.5, 1.4); this.hz.wave(P.x, P.z, { max: 18, speed: 10, dmg: 14, color: [1, 0.55, 0.15], gap: [ga, 1.1] }); G.audio.play('charge', { pos: P, dur: 0.4, vol: 0.6, pitch: 1.5 }); }
      this.hintT -= dt; if (this.hintT <= 0) { this.hintT = 1; G.ui.hint('¡Rompe el huevo antes de que renazca! ' + Math.max(0, Math.ceil(this.eggT)) + ' s', 1.1); }
      if (this.eggT <= 0 && !this.dying) this.hatch();
    }
  }
  spawnUpdate(dt) {                                                   // cae del cielo como un meteoro y renace de las llamas
    const G = this.G, P = this.group.position; this.t += dt;
    if (this.t < 1.1) { const k = this.t / 1.1; this.bird.visible = false; P.lerpVectors(this.from, _w.set(0, 1, -6 * KA), k * k); G.fx.flare(P, 6, [1, 0.6, 0.2], 0.05, 3); G.fx.add.emit(P.x, P.y, P.z, 0, 2, 0, 0.6, 1.6, 0.3, 1, 0.55, 0.15, 0.9, 0, 0, 1); this.setGlow(P.x, P.y, P.z, 6, [1, 0.6, 0.2], 0.9); return false; }
    if (!this.landed) { this.landed = true; G.fx.explosion(_w.set(P.x, 0.5, P.z), 2.4, { color: [1, 0.6, 0.15], shake: 0.9 }); G.fx.shockwave(P.x, P.z, 16, [1, 0.6, 0.2], 1.0); G.audio.play('bigBoom', { pos: P, vol: 1 }); this.hz.zone(P.x, P.z, 4, { warn: 0.1, dur: 3, dps: 10, color: [1, 0.5, 0.15], kind: 'fire' }); G.physics.shove(_w, 10, 9); this.bird.visible = true; this.pp.copy(P); }
    const k = clamp((this.t - 1.1) / 2.2, 0, 1); P.y = 1 + 11 * k * k; this.flapK = 1.6; this.bird.scale.setScalar(0.3 + 0.7 * Math.min(1, k * 2));
    if (this.t > 1.5 && !this.cried) { this.cried = true; G.audio.play('screech', { pos: P, vol: 1 }); }
    if (this.t > 3.3) { this.flapK = 1; this.bird.scale.setScalar(1); return true; } return false;
  }
  goto(tx, ty, tz, dt, k) { const P = this.group.position; this.pp.copy(P); P.x += (tx - P.x) * (1 - Math.exp(-k * dt)); P.y += (ty - P.y) * (1 - Math.exp(-k * dt)); P.z += (tz - P.z) * (1 - Math.exp(-k * dt)); this.face(dt); }
  face(dt) {
    const P = this.group.position; _v.copy(P).sub(this.pp); if (_v.lengthSq() < 1e-7 || dt <= 0) return;
    const yaw = Math.atan2(-_v.x, -_v.z), d = angDiff(yaw, this.group.rotation.y); this.group.rotation.y += clamp(d, -2.4 * dt, 2.4 * dt);
    this.bank = damp(this.bank, clamp(-d * 2.4, -0.65, 0.65), 4, dt); this.bird.rotation.z = this.bank; this.bird.rotation.x = damp(this.bird.rotation.x, clamp((_v.y / dt) * 0.035, -0.55, 0.55), 4, dt);
  }
  fly(dt) {
    const G = this.G, sp = 13 + 2.5 * this.phase; this.u += dt * sp / (21 * KA); const Rr = (19 + 4 * Math.sin(this.u * 0.6)) * KA;
    _t.set(Math.cos(this.u) * Rr, 11.5 + 2.2 * Math.sin(this.u * 1.7), Math.sin(this.u) * Rr); _t.x = lerp(_t.x, G.head.x, 0.3); _t.z = lerp(_t.z, G.head.z, 0.3); clampRing(_t, AR - 6); this.goto(_t.x, _t.y, _t.z, dt, 1.4);
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm; this.group.updateMatrixWorld(true);
    tip(this, 'intro', 'FÉNIX: su corazón (pecho) y su cabeza reciben más daño · si cae, rompe el huevo a tiempo o renacerá', 5.5);
    if (this.eggT > 0) return; const a = this.act; if (a) a.t += dt; this.diveCd -= dt; this.tornCd -= dt; this.sunCd -= dt;
    if (this.phase === 3) { this.trailT -= dt; if (this.trailT <= 0 && P.y < 7) { this.trailT = 0.25; this.hz.zone(P.x, P.z, 2.0, { warn: 0.2, dur: 3, dps: 9, color: [1, 0.5, 0.15], kind: 'fire' }); } }
    if (!a) { this.fly(dt); this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(); return; }
    if (a.n === 'rise') { this.goto(P.x, 12, P.z, dt, 1.2); this.flapK = 1.5; if (a.t > 1.6) { this.flapK = 1; this.endAct(1.5); } }
    else if (a.n === 'feathers') {                                       // lluvia de plumas: aletea fuerte y dispara cuchillas desde las alas
      this.goto(P.x, P.y + 0.5, P.z, dt, 1); this.flapK = 1.8;
      if (a.t > 0.7) { a.fire -= dt; const N = 12 + 4 * ph; if (a.fire <= 0 && a.shots < N) { a.fire = 0.055; a.shots++; const right = a.shots % 2 === 0; this.wingTip(right, _w); const lead = a.shots % 4 === 0; _t.set(head.x + (lead ? G.player.vel.x * 0.5 : R.range(-4.5, 4.5)), head.y - 0.4 + R.range(-0.3, 0.2), head.z + (lead ? G.player.vel.z * 0.5 : R.range(-4.5, 4.5))); _v.copy(_t).sub(_w).normalize(); this.M.orb(_w, _v, 16, 9 * dm, [1, 0.65, 0.2], 0.22, { style: 'shard' }); if (a.shots % 3 === 0) G.audio.play('orb', { pos: _w, vol: 0.6, pitch: 1.4 }); } if (a.shots >= N && a.fire < -0.5) { this.flapK = 1; this.endAct(2.2); } }
    } else if (a.n === 'dive') {                                         // picada rasante: marca la línea y deja un rastro de fuego
      if (a.t < 1.2) { this.goto(a.from.x, 12, a.from.z, dt, 2.6); G.fx.beam(a.from.x, 0.08, a.from.z, a.to.x, 0.08, a.to.z, 0.2 + 0.2 * (a.t / 1.2), [1, 0.45, 0.15], 0.06, 1); }
      else { const L = a.from.distanceTo(a.to), s = clamp((a.t - 1.2) * 27 / L, 0, 1); this.pp.copy(P); P.lerpVectors(a.from, a.to, s); P.y = s < 0.25 ? lerp(12, 2.8, s / 0.25) : s > 0.82 ? lerp(2.8, 12, (s - 0.82) / 0.18) : 2.8; this.face(dt);
        a.fz -= dt; if (P.y < 4 && a.fz <= 0) { a.fz = 0.15; this.hz.zone(P.x, P.z, 2.4, { warn: 0.15, dur: 4.5, dps: 11, color: [1, 0.5, 0.15], kind: 'fire' }); }
        if (!a.hit && G.state === 'playing' && P.distanceTo(head) < 3.4) { a.hit = true; G.player.hurt(30 * dm, P); G.player.vel.addScaledVector(_v.set(head.x - P.x, 0, head.z - P.z).normalize(), 9); }
        if (s >= 1) this.endAct(2.4); }
    } else if (a.n === 'talon') {                                        // garras: se lanza en picada sobre el círculo
      if (a.t < 1.0) { this.goto(P.x, 13, P.z, dt, 1.5); if (a.t > 0.45 && !a.lock) { a.lock = 1; const [x, z] = ringClamp(head.x + G.player.vel.x * 0.6, head.z + G.player.vel.z * 0.6, AR - 5); a.tx = x; a.tz = z; G.fx.mark(x, z, 3.6, 1.0, [1, 0.35, 0.12]); } }
      else if (!a.down) { this.pp.copy(P); _v.set(a.tx - P.x, 1.6 - P.y, a.tz - P.z); const l = _v.length(); _v.normalize(); P.addScaledVector(_v, Math.min(l, 34 * dt)); this.face(dt);
        if (!a.hit && G.state === 'playing' && P.distanceTo(head) < 3.2) { a.hit = true; G.player.hurt(28 * dm, P); G.player.vel.addScaledVector(_v.set(head.x - P.x, 0, head.z - P.z).normalize(), 10); }
        if (l < 1.2) { a.down = a.t; G.fx.explosion(_w.set(P.x, 0.5, P.z), 1.3, { color: [1, 0.55, 0.15], shake: 0.6 }); this.hz.wave(P.x, P.z, { max: 10, speed: 12, dmg: 16, color: [1, 0.55, 0.15] }); G.audio.play('boom', { pos: P, vol: 1 }); G.physics.shove(_w, 7, 9); } }
      else { this.goto(P.x, 12, P.z, dt, 1.8); this.flapK = 1.6; if (a.t - a.down > 1.2) { this.flapK = 1; this.endAct(2.0); } }
    } else if (a.n === 'storm') {                                        // convoca tornados de fuego que te persiguen
      this.goto(P.x, 13, P.z, dt, 1); this.flapK = 1.4;
      if (a.t > 1.0 && !a.fired) { a.fired = 1; const n = 2 + (ph === 3 ? 1 : 0); for (let i = 0; i < n; i++) { const an = R.range(0, TAU), d = R.range(8, 11), [x, z] = ringClamp(head.x + Math.cos(an) * d, head.z + Math.sin(an) * d, AR - 4); this.torn.push({ x, z, t: 0, life: 7.5, hit: 0 }); } G.audio.play('portal', { pos: P, vol: 1, pitch: 0.6 }); }
      if (a.t > 1.6) { this.flapK = 1; this.endAct(2.4); }
    } else if (a.n === 'sun') {                                          // onda solar: abre las alas, carga y suelta anillos de fuego
      this.goto(P.x, 9, P.z, dt, 1.2); const k = clamp(a.t / 1.4, 0, 1); this.heart(_w); this.setGlow(_w.x, _w.y, _w.z, 2 + 6 * k, [1, 0.65, 0.25], 0.5 + 0.4 * k);
      for (let i = 0; i < 3; i++) { const an = R.range(0, TAU), rr = R.range(4, 7); G.fx.add.emit(_w.x + Math.cos(an) * rr, _w.y + R.range(-2, 2), _w.z + Math.sin(an) * rr, -Math.cos(an) * rr * 2, 0, -Math.sin(an) * rr * 2, 0.45, 0.35, 0.05, 1, 0.6, 0.2, 0.9, 0, 0, 1); }
      if (a.t > 1.4 && !a.fired) { a.fired = 1; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.copy(this.heart(_t)), 1.4, { color: [1, 0.6, 0.15], shake: 0.4 }); const b = Math.atan2(head.z - P.z, head.x - P.x);
        for (let r = 0; r < (ph === 3 ? 3 : 2); r++) this.later(r * 0.75, () => { orbRing(this, this.group.position, { n: 32, sp: 8.5, dmg: 12, gaps: [[b + R.sign() * R.range(0.3, 0.9), 0.85]], phase: r * 0.1, color: [1, 0.6, 0.18] }); G.audio.play('orb', { pos: this.group.position, vol: 1, pitch: 0.7 }); });
        for (let i = 0; i < 4; i++) { const [tx, tz] = ringClamp(head.x + R.range(-7, 7), head.z + R.range(-7, 7), AR - 3); this.M.shell(_w.copy(P), tx, tz, 1.4 + i * 0.12, 18 * dm, 2.8, [1, 0.55, 0.15], { r: 0.3, markColor: [1, 0.45, 0.12], onEnd: (q) => this.hz.zone(q.x, q.z, 2.4, { warn: 0.1, dur: 4, dps: 10, color: [1, 0.5, 0.15], kind: 'fire' }) }); } }
      if (a.t > 3.0) this.endAct(2.6);
    }
  }
  pick() {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, o = ['feathers', 'feathers'];
    if (this.diveCd <= 0) o.push('dive', 'dive'); if (ph >= 2) o.push('talon', 'talon'); if (ph >= 2 && this.tornCd <= 0 && this.torn.length < 2) o.push('storm', 'storm'); if (ph >= 2 && this.sunCd <= 0) o.push('sun', 'sun');
    let n = R.pick(o); if (n === this.last) n = R.pick(o); this.last = n; this.act = { n, t: 0, fire: 0, shots: 0, fired: 0, fz: 0 };
    if (n === 'dive') { this.diveCd = 9 - ph; const an = Math.atan2(head.z - P.z, head.x - P.x) + R.range(-0.5, 0.5), [fx, fz] = ringClamp(head.x - Math.cos(an) * 22, head.z - Math.sin(an) * 22, AR - 4), [tx, tz] = ringClamp(head.x + Math.cos(an) * 22, head.z + Math.sin(an) * 22, AR - 4); this.act.from = new THREE.Vector3(fx, 12, fz); this.act.to = new THREE.Vector3(tx, 12, tz); G.audio.play('screech', { pos: P, vol: 1 }); tip(this, 'dive', '¡Picada de fuego! Sal de la línea naranja'); }
    else if (n === 'talon') { G.audio.play('screech', { pos: P, vol: 0.9, pitch: 1.2 }); tip(this, 'talon', '¡Garras! Sal del círculo antes de que baje'); }
    else if (n === 'storm') { this.tornCd = 14 - 2 * ph; tip(this, 'storm', '¡Tornados de fuego! Te persiguen: no dejes que te alcancen'); }
    else if (n === 'sun') { this.sunCd = 12 - 2 * ph; G.audio.play('charge', { pos: P, dur: 1.4, vol: 1 }); tip(this, 'sun', '¡Onda solar! Busca el hueco de cada anillo'); }
    else G.audio.play('charge', { pos: P, dur: 0.7, vol: 0.7, pitch: 1.3 });
  }
  endAct(cd) { this.act = null; this.atk = cd * (this.phase === 3 ? 0.7 : 1); }
  onDeath() { super.onDeath(); this.torn.length = 0; }
  bossDeath(p) { const G = this.G; for (let i = 0; i < 8; i++) setTimeout(() => { _w.set(p.x + R.range(-3, 3), p.y + R.range(-1, 3), p.z + R.range(-3, 3)); G.fx.chunks(_w, 6, 1.3, [1, 0.6, 0.15]); G.fx.sparks(_w, 20, { speed: 7, color: [1, 0.7, 0.2], size: 0.09, life: 1.2, grav: 5 }); }, i * 140); }
}

/* ═══════════════════════════ 8 · KRAKEN ═══════════════════════════ */
const segXZ = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); };
const KG = lazy(() => {
  const g = {};
  g.seg = merge([cy(1, 1, 1, 'abyss', 0, 0, 0, 0, 0, 0, 10), tor(1.0, 0.1, 'metalDark', 0, 0.42, 0, HP, 0, 0, 12), tor(1.0, 0.035, 'toxic', 0, -0.3, 0, HP, 0, 0, 12), sp(0.34, 'toxic', 0, 0.08, -0.86, 1, 1, 0.45, 6), sp(0.24, 'crimson', 0.62, 0.0, -0.66, 1, 1, 0.5, 6), sp(0.24, 'crimson', -0.62, 0.0, -0.66, 1, 1, 0.5, 6)]);
  g.tip = merge([cn(1, 2.2, 'abyss', 0, 0.6, 0, 0, 0, 0, 8), ...ring(3, (i, a) => cn(0.25, 1.1, 'bone', Math.cos(a) * 0.6, 0.9, Math.sin(a) * 0.6, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5, 4)), sp(0.3, 'toxic', 0, 0.3, -0.85, 1, 1, 0.5, 6)]);
  g.head = merge([
    sp(3.0, 'abyss', 0, 0, 0, 1.15, 1.0, 1.25, 20), tor(3.25, 0.16, 'metalDark', 0, 0.9, 0, HP, 0, 0, 30), tor(2.7, 0.15, 'metalDark', 0, 1.95, 0, HP, 0, 0, 26), tor(1.7, 0.14, 'metalDark', 0, 2.75, 0, HP, 0, 0, 20),
    ...ring(14, (i, a) => sp(0.13, 'toxic', Math.cos(a) * 3.3, 0.95, Math.sin(a) * 3.3 * 1.08, 1, 1, 1, 6)), ...[-1.6, -0.8, 0, 0.8, 1.6].map((z) => cn(0.34, 1.4 - Math.abs(z) * 0.25, 'metalLight', 0, 2.95 - Math.abs(z) * 0.22, z, 0, 0, 0, 5)),
    ...[-1.15, 0, 1.15].flatMap((x) => [sp(0.58, 'toxic', x, 0.95 - Math.abs(x) * 0.25, -3.3 + Math.abs(x) * 0.38, 1, 1, 0.7, 12), tor(0.62, 0.1, 'metalDark', x, 0.95 - Math.abs(x) * 0.25, -3.46 + Math.abs(x) * 0.38, 0, 0, 0, 14), sp(0.2, 'black', x, 0.95 - Math.abs(x) * 0.25, -3.72 + Math.abs(x) * 0.38, 1, 1.5, 0.4, 8)]),
    ...[-2.1, -1.5, 1.5, 2.1].map((x) => sp(0.26, 'toxic', x, 0.15, -2.85 + Math.abs(x) * 0.35, 1, 1, 0.7, 8)),
    sp(0.95, 'black', 0, -0.75, -3.05, 1, 0.8, 0.6, 10), ...ring(6, (i, a) => cn(0.17, 0.85, 'bone', Math.cos(a) * 0.78, -0.75 + Math.sin(a) * 0.55, -3.45, -HP, 0, 0, 4)),
    ...mirror([cy(0.4, 0.55, 1.6, 'crimson', 3.25, 0.25, 0.5, 0, 0, -0.9, 10), tor(0.45, 0.1, 'toxic', 3.9, 0.68, 0.5, 0, 0, -0.9 + HP, 12), bx(0.25, 1.6, 2.4, 'metalDark', 2.6, -0.2, -1.2, 0, 0.35, -0.25)]),
  ]);
  g.crater = merge([cy(1, 1, 0.06, 'black', 0, 0.03, 0, 0, 0, 0, 20), ...ring(9, (i, a) => ico(0.32 + (i % 3) * 0.12, i % 2 ? 'metalDark' : 'metalMid', Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05, 1, 0.6, 1, 0)), ...ring(5, (i, a) => sp(0.12, 'toxic', Math.cos(a + 0.3) * 0.7, 0.07, Math.sin(a + 0.3) * 0.7, 1, 0.4, 1, 5))]);
  return g;
});
const NT = 6, NS = 15, TL = 11.5;                                     // tentáculos (máx.), segmentos de cada uno y largo total

class Kraken extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'KRAKEN', subtitle: 'COLOSO DE LAS PROFUNDIDADES', accent: '#46ff86', accent2: '#8f5bff', rgb: [0.35, 1, 0.55], hp: 5000, score: 13000, rage: '¡EL KRAKEN SE ENFURECE!', open: '¡SIN TENTÁCULOS! ¡LA CABEZA EMERGE!' });
    const gm = KG(), G = M.G; this.pc = [0.4, 1, 0.6]; this.cy = 2.2; this.radius = 4.5;
    const [hx, hz] = G.world.randomSpot(6, Math.max(8, Math.min(16, AR - 20)), 4.2); this.group.position.set(hx, 0, hz);
    this.headG = new THREE.Group(); this.group.add(this.headG); this.headM = this.addMesh(gm.head, this.headG); this.headG.position.y = -9.5; this.headG.scale.setScalar(1.25);
    this.hcr = this.addMesh(gm.crater, this.group, false); this.hcr.scale.set(5.6, 1, 5.6); this.hcr.castShadow = false;
    this.segI = new THREE.InstancedMesh(gm.seg, M.mat, NT * NS); this.segI.frustumCulled = false; this.segI.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.segI);
    this.tipI = new THREE.InstancedMesh(gm.tip, M.mat, NT); this.tipI.frustumCulled = false; this.tipI.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.tipI);
    for (let i = 0; i < NT; i++) { const p = this.addPart(1, Math.round(330 * this.k), 'TENTÁCULO'); p.dead = true; p.on = false; p.j = Array.from({ length: NS + 1 }, () => new THREE.Vector3(hx, -20, hz)); p.cr = this.addMesh(gm.crater, this.group, false); p.cr.visible = false; p.cr.castShadow = false; p.e = 0; p.st = 'off'; p.tt = 0; p.cd = 2; p.bx = 0; p.bz = 0; p.tgt = new THREE.Vector3(); p.dir = new THREE.Vector3(); if (p.gi >= 0) { this.M.glowFree.push(p.gi); p.gi = -1; } }
    this.mode = 'quake'; this.mt = 0; this.cycle = 0; this.hidden = true; this.vuln = 1; this.headAtk = 2; this.last = ''; this.defs = [];
  }
  coreDamage(dmg) { return dmg * this.vuln; }
  get exposed() { return this.headG.position.y > -2.2; }
  eye(i, out) { this.headG.updateWorldMatrix(true, false); const x = (i - 1) * 1.15; return out.set(x, 0.95 - Math.abs(x) * 0.25, -3.3 + Math.abs(x) * 0.38).applyMatrix4(this.headG.matrixWorld); }
  onDeath() { super.onDeath(); this.segI.dispose(); this.tipI.dispose(); }
  spheres() {
    const out = this.sph; let k = 0; const put = (c, r, zone, mult, weak, part) => { const o = out[k] || (out[k] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.copy(c); o.r = r; o.zone = zone; o.mult = mult; o.weak = weak; o.part = part; k++; };
    for (const p of this.parts) if (p.on && !p.dead && p.e > 0.3) for (let s = 1; s <= NS; s += 2) put(p.j[s], lerp(0.95, 0.42, s / NS) + 0.15, 'escudo', 1, false, p.i);
    if (this.exposed) { this.headG.updateWorldMatrix(true, false); _w.set(0, 0.6, 0).applyMatrix4(this.headG.matrixWorld); put(_w, 3.6, 'armor', 0.6, false, undefined); for (let i = 0; i < 3; i++) put(this.eye(i, _w), 0.85, 'ojo', 2.5, true, undefined); }
    out.length = k; return out;
  }
  // sale un tentáculo en (x, z): cráter, escombros y temblor
  rise(p, x, z) {
    const G = this.G, P = this.group.position; p.on = true; p.dead = false; p.hp = p.max; p.bx = x; p.bz = z; p.st = 'emerge'; p.e = 0; p.tt = 0; p.cd = R.range(1.5, 3); if (p.gi < 0) p.gi = this.M.allocGlow();
    p.cr.visible = true; p.cr.position.set(x - P.x, 0, z - P.z); p.cr.scale.set(1.7, 1, 1.7); G.fx.chunks(_w.set(x, 0.3, z), 10, 1.2, [0.45, 0.4, 0.36]); G.fx.puff(_w, 2.4, 1.6, [0.3, 0.28, 0.26], 1.2); G.audio.play('deploy', { pos: _w, vol: 1, pitch: 0.5 });
    if (G.state === 'playing' && Math.hypot(G.head.x - x, G.head.z - z) < 2.6) { G.player.hurt(24 * this.dm, _w); G.player.vel.addScaledVector(_v.set(G.head.x - x, 0, G.head.z - z).normalize(), 7); }
  }
  tentWave(n) {                                                       // tanda de tentáculos alrededor del jugador
    const G = this.G; let made = 0;
    for (const p of this.parts) { if (made >= n) break; if (p.on) continue; for (let t = 0; t < 12; t++) { const a = R.range(0, TAU), d = R.range(7, 12), [x, z] = ringClamp(G.head.x + Math.cos(a) * d, G.head.z + Math.sin(a) * d, AR - 4); if (!G.world.isFree(x, z, 1.3) || Math.hypot(x - this.group.position.x, z - this.group.position.z) < 7) continue; if (this.parts.some((q) => q.on && Math.hypot(q.bx - x, q.bz - z) < 5)) continue; this.later(made * 0.35, () => this.rise(p, x, z)); p.on = true; p.st = 'wait'; made++; break; } }
    G.audio.play('rumble', { vol: 1 }); this.shake(0.4);
  }
  // pose del tentáculo: curva desde la base (bajo tierra al emerger) hacia la punta, con ondulación
  pose(p, dt) {
    const G = this.G, a = this.age, B = _w.set(p.bx, -0.4 - TL * 0.9 * (1 - p.e), p.bz), up = 1;
    let tx, ty, tz, cx, cyy, cz;
    const dx = G.head.x - p.bx, dz = G.head.z - p.bz, dd = Math.hypot(dx, dz) || 1, ux = dx / dd, uz = dz / dd;
    if (p.st === 'slam') {
      if (p.tt < 0.9) { tx = p.bx - p.dir.x * 2.6; ty = 10.5; tz = p.bz - p.dir.z * 2.6; cx = p.bx; cyy = 5.5; cz = p.bz; }
      else { const k = clamp((p.tt - 0.9) / 0.18, 0, 1); tx = lerp(p.bx - p.dir.x * 2.6, p.tgt.x, k); ty = lerp(10.5, 0.4, k); tz = lerp(p.bz - p.dir.z * 2.6, p.tgt.z, k); cx = p.bx + p.dir.x * 2 * k; cyy = lerp(5.5, 3.2, k); cz = p.bz + p.dir.z * 2 * k; }
    } else if (p.st === 'sweep') {
      const r = TL * 0.78, an = p.tt < 0.8 ? p.a0 : lerp(p.a0, p.a1, clamp((p.tt - 0.8) / 0.95, 0, 1)); tx = p.bx + Math.cos(an) * r; ty = 1.2; tz = p.bz + Math.sin(an) * r; cx = p.bx + Math.cos(an) * 2.5; cyy = 4.5; cz = p.bz + Math.sin(an) * 2.5;
    } else if (p.st === 'throw') {
      const k = p.tt < 0.7 ? 0 : clamp((p.tt - 0.7) / 0.4, 0, 1); tx = p.bx + ux * lerp(3.5, -1.5, k); ty = lerp(0.6, 11, k); tz = p.bz + uz * lerp(3.5, -1.5, k); cx = p.bx; cyy = 4; cz = p.bz;
    } else if (p.st === 'down') { tx = p.tgt.x; ty = 0.5; tz = p.tgt.z; cx = p.bx + p.dir.x * 2; cyy = 2.8; cz = p.bz + p.dir.z * 2; }
    else { tx = p.bx + ux * 2.6 + Math.sin(a * 0.9 + p.i) * 1.6; ty = 7.4 + Math.sin(a * 1.3 + p.i * 2) * 0.9; tz = p.bz + uz * 2.6 + Math.cos(a * 0.8 + p.i) * 1.6; cx = p.bx - ux * 2.2 + Math.cos(a * 0.7 + p.i) * 1.4; cyy = 4.6; cz = p.bz - uz * 2.2 + Math.sin(a * 0.6 + p.i) * 1.4; }
    // la punta se mueve con suavidad hacia su objetivo (más rápido al golpear)
    const fast = p.st === 'slam' && p.tt >= 0.9 || p.st === 'sweep' && p.tt >= 0.8 ? 40 : 7;
    if (!p.tip) p.tip = new THREE.Vector3(tx, ty, tz); const kk = 1 - Math.exp(-fast * dt); p.tip.x += (tx - p.tip.x) * kk; p.tip.y += (ty - p.tip.y) * kk; p.tip.z += (tz - p.tip.z) * kk;
    for (let s = 0; s <= NS; s++) {
      const t = s / NS, u = 1 - t, w = Math.sin(a * 2.2 - t * 5 + p.i) * 0.8 * t * (p.st === 'idle' || p.st === 'emerge' ? 1 : 0.3);
      const x = u * u * B.x + 2 * u * t * cx + t * t * p.tip.x, y = u * u * B.y + 2 * u * t * cyy + t * t * p.tip.y, z = u * u * B.z + 2 * u * t * cz + t * t * p.tip.z;
      p.j[s].set(x - uz * w, y, z + ux * w);
    }
  }
  draw() {
    const P = this.group.position;
    for (const p of this.parts) {
      for (let s = 0; s < NS; s++) {
        const idx = p.i * NS + s; if (!p.on || p.st === 'wait') { _m.makeScale(0, 0, 0); this.segI.setMatrixAt(idx, _m); continue; }
        const a = p.j[s], b = p.j[s + 1]; _v.copy(b).sub(a); const L = _v.length() || 1e-3; _v.divideScalar(L); _q.setFromUnitVectors(_up, _v); const r = lerp(0.62, 0.17, s / (NS - 1));
        _m.compose(_s.set((a.x + b.x) / 2 - P.x, (a.y + b.y) / 2 - P.y, (a.z + b.z) / 2 - P.z), _q, _u.set(r, L * 1.08, r)); this.segI.setMatrixAt(idx, _m);
      }
      if (!p.on || p.st === 'wait') { _m.makeScale(0, 0, 0); this.tipI.setMatrixAt(p.i, _m); continue; }
      const a = p.j[NS - 1], b = p.j[NS]; _v.copy(b).sub(a).normalize(); _q.setFromUnitVectors(_up, _v); _m.compose(_s.set(b.x - P.x, b.y - P.y, b.z - P.z), _q, _u.set(0.38, 0.5, 0.38)); this.tipI.setMatrixAt(p.i, _m);
    }
    this.segI.instanceMatrix.needsUpdate = true; this.tipI.instanceMatrix.needsUpdate = true;
  }
  always(dt) {
    const G = this.G; this.hidden = !this.exposed;
    for (const p of this.parts) {
      if (!p.on || p.st === 'wait') continue; p.tt += dt;
      if (p.st === 'emerge') { p.e = Math.min(1, p.e + dt / 0.9); if (p.e >= 1) { p.st = 'idle'; p.tt = 0; } }
      else if (p.st === 'sink') { p.e = Math.max(0, p.e - dt / 0.6); if (p.e <= 0) { if (p.move) { const m = p.move; p.move = null; this.rise(p, m.x, m.z); } else { p.on = false; p.cr.visible = false; } } }
      this.pose(p, dt); if (!p.dead) this.partGlow(p, 1.6, [0.35, 1, 0.55], 0.18 + 0.08 * Math.sin(this.age * 5 + p.i)); p.c.copy(p.j[NS - 3]);
    }
    this.draw();
  }
  amb(dt) { const G = this.G, rnd = Math.random; for (const p of this.parts) if (p.on && rnd() < dt * 3) G.fx.add.emit(p.bx + R.range(-1, 1), 0.2, p.bz + R.range(-1, 1), 0, R.range(0.8, 1.6), 0, 1.2, 0.35, 0.8, 0.3, 1, 0.5, 0.35, -0.2, 0.5, 1); if (rnd() < dt * 4) { const P = this.group.position; G.fx.add.emit(P.x + R.range(-4, 4), 0.2, P.z + R.range(-4, 4), 0, R.range(0.6, 1.4), 0, 1.4, 0.5, 1.2, 0.3, 1, 0.5, 0.3, -0.2, 0.5, 1); } }
  spawnUpdate(dt) {                                                   // terremoto: la plaza se agrieta y salen los primeros tentáculos
    const G = this.G; this.t += dt;
    if (!this.q0) { this.q0 = 1; G.audio.play('rumble', { vol: 1 }); }
    this.shake(0.25); if (Math.random() < dt * 14) { const a = R.range(0, TAU), d = R.range(3, 18); G.fx.puff(_w.set(G.head.x + Math.cos(a) * d, 0.2, G.head.z + Math.sin(a) * d), 1.6, 1.2, [0.36, 0.33, 0.3], 0.6); }
    if (this.t > 1.6 && !this.first) { this.first = 1; this.tentWave(3); this.mode = 'tent'; }
    return this.t > 3.2;
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm; this.mt += dt;
    tip(this, 'intro', 'KRAKEN: rompe sus tentáculos para que saque la cabeza · sus ojos verdes reciben mucho daño', 5.5);
    const H = this.headG;
    if (this.mode === 'tent') {
      let busy = 0; for (const p of this.parts) if (p.on && (p.st === 'slam' || p.st === 'sweep' || p.st === 'throw' || p.st === 'down' || p.st === 'sink')) busy++;
      for (const p of this.parts) { if (!p.on || p.dead || p.st === 'wait') continue; this.tent(p, dt, busy); if (p.st !== 'idle') busy++; }
      if (!this.parts.some((p) => p.on && !p.dead)) { this.mode = 'rise'; this.mt = 0; G.audio.play('rumble', { vol: 1 }); G.ui.toast(this.openText, 1.6); this.shake(0.4); }
    } else if (this.mode === 'rise') {                                   // la cabeza emerge del cráter grande
      H.position.y = lerp(-9.5, 0.2, clamp(this.mt / 1.8, 0, 1)); this.shake(0.15); if (Math.random() < dt * 20) { G.fx.chunks(_w.set(P.x + R.range(-4, 4), 0.3, P.z + R.range(-4, 4)), 2, 0.9, [0.45, 0.4, 0.36]); G.fx.puff(_w, 2, 1.3, [0.3, 0.3, 0.3], 1); }
      this.faceHead(dt); if (this.mt > 1.8) { this.mode = 'exposed'; this.mt = 0; this.headAtk = 1.0; tip(this, 'eyes', '¡La cabeza está fuera! Dispara a sus tres ojos verdes', 3); }
    } else if (this.mode === 'exposed') {
      this.faceHead(dt); H.position.y = 0.2 + Math.sin(this.age * 1.4) * 0.15; this.headAtk -= dt;
      if (this.headAtk <= 0 && G.state === 'playing') this.headAttack(); if (this.mt > 9.5 - ph * 0.5) { this.mode = 'sink'; this.mt = 0; G.audio.play('rumble', { vol: 0.8 }); }
      for (let i = 0; i < 3; i++) { this.eye(i, _w); this.M.glow && 0; }
    } else if (this.mode === 'sink') {
      H.position.y = lerp(0.2, -9.5, clamp(this.mt / 1.4, 0, 1)); if (this.mt > 1.4) { this.cycle++; this.mode = 'tent'; this.mt = 0; this.tentWave(Math.min(NT, 3 + ph)); }
    }
    this.l2w(0, 0, 0, _w); _w.y = H.position.y + 1.5; this.setGlow(_w.x, _w.y, _w.z, this.exposed ? 6 : 3, [0.35, 1, 0.55], this.exposed ? 0.4 : 0.15);
  }
  faceHead(dt) { const P = this.group.position, G = this.G, want = Math.atan2(-(G.head.x - P.x), -(G.head.z - P.z)); this.headG.rotation.y += clamp(angDiff(want, this.headG.rotation.y), -1.2 * dt, 1.2 * dt); }
  headAttack() {
    const G = this.G, head = G.head, ph = this.phase, dm = this.dm, P = this.group.position, o = ['ink', 'spit', 'beam']; let n = R.pick(o); if (n === this.last) n = R.pick(o); this.last = n;
    if (n === 'ink') { this.eye(1, _w); _w.y -= 1.2; for (let i = 0; i < 4 + ph; i++) { const lead = i === 0, [tx, tz] = ringClamp(head.x + (lead ? G.player.vel.x * 1.1 : R.range(-7, 7)), head.z + (lead ? G.player.vel.z * 1.1 : R.range(-7, 7)), AR - 3); this.M.shell(_w, tx, tz, 1.4 + i * 0.1, 18 * dm, 2.8, [0.55, 0.25, 0.9], { r: 0.4, markColor: [0.6, 0.3, 1], style: 'glob', onEnd: (q) => this.hz.zone(q.x, q.z, 3.2, { warn: 0.1, dur: 6, dps: 11, color: [0.55, 0.25, 0.9], kind: 'plasma' }) }); } G.audio.play('orb', { pos: P, vol: 1, pitch: 0.5 }); this.headAtk = 2.6; tip(this, 'ink', '¡Tinta! Sal de los charcos morados'); }
    else if (n === 'spit') { this.eye(1, _w); seekers(this, _w, 4 + 2 * ph, { sp: 9, dmg: 10, seek: 2.0 + 0.3 * ph, color: [0.4, 1, 0.55], up: 0.6, spread: 1.4 }); G.audio.play('shootBig', { pos: P, vol: 0.9, pitch: 0.8 }); this.headAtk = 2.4; tip(this, 'spit', '¡Esferas buscadoras! Derríbalas a tiros'); }
    else { this.hz.rays((out) => out.set(this.group.position.x, 0, this.group.position.z), { n: 2 + (ph === 3 ? 1 : 0), ang0: R.range(0, TAU), spin: 0.66 * R.sign(), warn: 1.2, dur: 3.6, dmg: 16, color: [0.35, 1, 0.55], hw: 0.22, y: 1.1 }); G.audio.play('charge', { pos: P, dur: 1.2, vol: 1 }); this.headAtk = 5.2; tip(this, 'beam', '¡Rayos giratorios! Esquiva al cruzar uno'); }
  }
  // un tentáculo: elige ataque según la distancia y lo ejecuta
  tent(p, dt, busy) {
    const G = this.G, head = G.head, dm = this.dm, ph = this.phase, d = Math.hypot(head.x - p.bx, head.z - p.bz);
    if (p.st === 'idle') {
      p.cd -= dt; if (p.cd > 0 || busy >= 2 || G.state !== 'playing') return;
      p.cd = R.range(4.2, 6.5) - 0.6 * ph; p.tt = 0; _v.set(head.x - p.bx, 0, head.z - p.bz).normalize(); p.dir.copy(_v);
      const n = d < TL * 0.92 ? R.pick(['slam', 'slam', 'sweep']) : R.pick(['throw', 'burst', 'throw']);
      if (n === 'slam') { p.st = 'slam'; const L = Math.min(TL * 0.95, d + 1.5), lx = head.x + G.player.vel.x * 0.4 - p.bx, lz = head.z + G.player.vel.z * 0.4 - p.bz, ll = Math.hypot(lx, lz) || 1; p.dir.set(lx / ll, 0, lz / ll); p.tgt.set(p.bx + p.dir.x * L, 0, p.bz + p.dir.z * L); G.audio.play('charge', { pos: p.tip || head, dur: 0.9, vol: 0.8, pitch: 0.6 }); tip(this, 'slam', '¡Latigazo! Hazte a un lado de la línea roja'); }
      else if (n === 'sweep') { p.st = 'sweep'; const an = Math.atan2(head.z - p.bz, head.x - p.bx), side = R.sign(); p.a0 = an - side * 1.35; p.a1 = an + side * 1.35; p.hit = false; G.fx.mark(p.bx, p.bz, TL * 0.86, 0.8, [1, 0.3, 0.3]); G.audio.play('charge', { pos: head, dur: 0.8, vol: 0.7, pitch: 0.8 }); tip(this, 'sweep', '¡Barrido! Sal del círculo rojo del tentáculo'); }
      else if (n === 'throw') { p.st = 'throw'; p.fired = false; }
      else { p.st = 'sink'; const [x, z] = ringClamp(head.x + G.player.vel.x * 0.5, head.z + G.player.vel.z * 0.5, AR - 4); p.move = { x, z }; G.fx.mark(x, z, 2.7, 1.3, [0.45, 1, 0.55]); tip(this, 'burst', '¡Va a salir bajo tus pies! Sal del círculo verde'); }
      return;
    }
    if (p.st === 'slam') {
      if (p.tt < 0.9) G.fx.beam(p.bx, 0.08, p.bz, p.tgt.x, 0.08, p.tgt.z, 0.3 + 0.4 * (p.tt / 0.9), [1, 0.3, 0.25], 0.06, 1);
      else if (p.tt >= 1.08 && !p.fired) { p.fired = true; _w.set(p.tgt.x, 0.3, p.tgt.z); G.fx.explosion(_w, 1.2, { color: [0.45, 0.4, 0.36], shake: 0.6 }); G.fx.shockwave(p.tgt.x, p.tgt.z, 6, [0.4, 1, 0.55], 0.5); G.audio.play('bigBoom', { pos: _w, vol: 0.9 }); G.physics.shove(_w, 6, 9);
        if (G.state === 'playing' && segXZ(head.x, head.z, p.bx, p.bz, p.tgt.x, p.tgt.z) < 1.7) { G.player.hurt(28 * dm, _w); G.player.vel.addScaledVector(_v.set(-p.dir.z, 0, p.dir.x).multiplyScalar(R.sign()), 7); } p.st = 'down'; p.tt = 0; }
    } else if (p.st === 'down') { if (p.tt > 1.0) { p.st = 'idle'; p.tt = 0; p.fired = false; } }
    else if (p.st === 'sweep') {
      if (p.tt >= 0.8 && !p.hit && G.state === 'playing') { const k = clamp((p.tt - 0.8) / 0.95, 0, 1), an = lerp(p.a0, p.a1, k), pa = Math.atan2(head.z - p.bz, head.x - p.bx); if (d < TL * 0.92 && d > 1.4 && Math.abs(angDiff(pa, an)) < 0.18) { p.hit = true; G.player.hurt(24 * dm, _w.set(head.x, 1, head.z)); G.player.vel.addScaledVector(_v.set(-Math.sin(an), 0, Math.cos(an)).multiplyScalar(Math.sign(p.a1 - p.a0)), 9); } }
      if (p.tt > 1.9) { p.st = 'idle'; p.tt = 0; }
    } else if (p.st === 'throw') {
      if (p.tt < 0.7 && Math.random() < dt * 10) G.fx.chunks(_w.set(p.bx + p.dir.x * 3.5, 0.3, p.bz + p.dir.z * 3.5), 2, 0.8, [0.45, 0.4, 0.36]);
      if (p.tt >= 1.1 && !p.fired) { p.fired = true; const [tx, tz] = ringClamp(head.x + G.player.vel.x * 1.1, head.z + G.player.vel.z * 1.1, AR - 3); this.M.shell(p.j[NS].clone(), tx, tz, 1.35, 26 * dm, 3.3, [0.55, 0.5, 0.45], { r: 0.6, markColor: [1, 0.35, 0.2], style: 'grenade' }); G.audio.play('throw', { pos: p.j[NS], vol: 1, pitch: 0.5 }); tip(this, 'throw', '¡Te lanza escombros! Sal del círculo'); }
      if (p.tt > 1.6) { p.st = 'idle'; p.tt = 0; p.fired = false; }
    }
  }
  onPartBreak(p) {
    const G = this.G; this.hp = Math.max(1, this.hp - this.maxHp * 0.05); G.ui.bossBar(true, this); const pts = p.j.filter((_, i) => i % 3 === 2).map((v) => v.clone());
    pts.forEach((q, i) => this.later(i * 0.09, () => { G.fx.explosion(q, 0.8, { color: [0.4, 1, 0.55], shake: 0.2 }); })); G.audio.play('howl', { pos: p.j[NS], vol: 0.6, pitch: 0.5 });
    p.st = 'sink'; p.move = null; p.e = Math.min(p.e, 0.6);
  }
  onPhase(ph) { this.G.audio.play('rumble', { vol: 1 }); this.shake(0.5); if (this.mode === 'tent') this.tentWave(1); }
  bossDeath(pos) { const G = this.G; const pts = [0, 1, 2].map((i) => this.eye(i, new THREE.Vector3())); pts.forEach((q, i) => setTimeout(() => G.fx.explosion(q, 1.6, { color: [0.4, 1, 0.55], shake: 0.5 }), 100 + i * 200)); for (const p of this.parts) if (p.on) { const q = p.j[NS].clone(); setTimeout(() => G.fx.explosion(q, 1.1, { color: [0.4, 1, 0.55], shake: 0.3 }), 300 + p.i * 120); } }
}

export const BOSSES2 = { cerbero: Cerbero, legion: Legion, fenix: Fenix, kraken: Kraken };
export const WARM2 = { cerbero: CG, legion: () => { LXG(); droneGeo(); }, fenix: FG, kraken: KG };
