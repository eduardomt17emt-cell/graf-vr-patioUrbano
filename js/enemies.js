// enemies.js — enemigos básicos (medusa de plasma, mina rodante, coloso y torreta), proyectiles de energía y el administrador
// de enemigos (aparición, daño, muertes). Los tipos nuevos están en enemies2.js y los jefes en bosses.js.
// Todos son modelos geométricos 3D propios (un solo material con paleta => pocas llamadas de dibujo).
import * as THREE from 'three';
import * as TX from './textures.js';
import { CFG, GATES } from './config.js';
import { Billboards } from './billboards.js';
import { clamp, damp, lerp, R, TAU, deg, GRAV } from './util.js';
import { Enemy, merge, bx, cy, sp, tor, cn, oc, mirror, lazy, hpScale } from './enemybase.js';
export { hpScale };
import { EXTRA as EXTRA2, warm as warmExtra } from './enemies2.js';
import { addRim } from './rim.js';
import { EXTRA3, warm3 } from './enemies3.js';
import { EXTRA4, warm4 } from './enemies4.js';
import { EXTRA5, warm5 } from './enemies5.js';
import { EXTRA6, warm6 } from './enemies6.js';
const EXTRA = { ...EXTRA2, ...EXTRA3, ...EXTRA4, ...EXTRA5, ...EXTRA6 };
// los jefes (≈100 KB de código) se descargan aparte: después de que el juego ya cargó y siempre antes de su oleada
let BOSSES = null, WARM_B = null, bossP = null;
export const loadBosses = () => bossP || (bossP = import('./bosses.js').then((m) => { BOSSES = m.BOSSES; WARM_B = m.WARM; return BOSSES; }).catch((e) => { bossP = null; throw e; }));
import { EliteFX, makeElite, ELITES, eliteTick, growEnemy } from './elites.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3();
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const T = (r, t, a = 8, b = 20) => new THREE.TorusGeometry(r, t, a, b);

const geos = lazy(() => {
  const g = {};
  // medusa de plasma: campana en "jaula" luminosa (anillos + meridianos) con el núcleo a la vista; los tentáculos son cintas animadas (fx.streaks)
  const cage = [], arc = Math.PI * 0.56, ribs = [[35, 1], [60, 1], [82, 1]];
  for (let k = 0; k < 8; k++) cage.push([new THREE.TorusGeometry(0.5, 0.015, 5, 10, arc).rotateZ(-0.188), k % 2 ? 'neon' : 'lime', 0, 0.02, 0, 0, k * Math.PI / 4, 0, 1, 0.82, 1]);
  for (const [dg] of ribs) { const th = deg(dg); cage.push([T(0.5 * Math.sin(th) * 1.012, 0.013, 5, 22).rotateX(Math.PI / 2), 'eyeCyan', 0, 0.02 + 0.5 * Math.cos(th) * 0.82, 0]); }
  const bulbs = []; for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + Math.PI / 8; bulbs.push([S(0.045, 8, 6), 'white', Math.cos(a) * 0.49, -0.05, Math.sin(a) * 0.49]); }
  const arms = []; for (let k = 0; k < 4; k++) { const a = k * TAU / 4; arms.push([C(0.06, 0.012, 0.42, 6), 'green', Math.cos(a) * 0.13, -0.27, Math.sin(a) * 0.13]); }
  g.medusa = merge([
    ...cage, [T(0.49, 0.05, 6, 26).rotateX(Math.PI / 2), 'lime', 0, -0.055, 0], ...bulbs, ...arms,
    [S(0.24, 14, 10), 'eyeCyan', 0, 0.1, 0], [T(0.31, 0.05, 6, 20).rotateX(Math.PI / 2), 'purple', 0, 0.1, 0], [new THREE.ConeGeometry(0.2, 0.2, 10), 'purple', 0, 0.37, 0],
    [C(0.07, 0.11, 0.1, 8), 'metalDark', 0, 0.46, 0], [S(0.05, 8, 6), 'lime', 0, 0.54, 0],
  ]);
  const spikes = []; const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position; const seen = [];
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(); if (seen.some((s) => s.distanceTo(v) < 0.01)) continue; seen.push(v); }
  for (const v of seen) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); const e = new THREE.Euler().setFromQuaternion(q); spikes.push([C(0.0, 0.07, 0.24, 6), 'orange', v.x * 0.36, v.y * 0.36, v.z * 0.36, e.x, e.y, e.z]); }
  g.mine = merge([[new THREE.IcosahedronGeometry(0.32, 1), 'metalDark'], [T(0.325, 0.04, 6, 24).rotateX(Math.PI / 2), 'eyeRed'], [T(0.325, 0.04, 6, 24), 'eyeRed'], [S(0.2, 10, 8), 'hot'], ...spikes]);
  /* ── COLOSO: robot de combate bípedo (cuerpo, 2 brazos, 2 piernas de 2 piezas) ── */
  g.bruteBody = merge([
    bx(0.86, 0.26, 0.54, 'metalDark', 0, 1.24, 0), bx(0.4, 0.16, 0.08, 'orange', 0, 1.22, -0.3), ...mirror([cy(0.17, 0.17, 0.22, 'metalMid', 0.31, 1.16, 0, 0, 0, Math.PI / 2, 12)]),
    cy(0.26, 0.3, 0.18, 'metalDark', 0, 1.46, 0, 0, 0, 0, 12), tor(0.29, 0.022, 'eyeCyan', 0, 1.46, 0, Math.PI / 2, 0, 0, 20),
    bx(0.94, 0.44, 0.58, 'orange', 0, 1.78, 0), bx(0.98, 0.05, 0.62, 'metalDark', 0, 1.6, 0), bx(0.98, 0.05, 0.62, 'metalDark', 0, 1.96, 0), bx(0.5, 0.28, 0.06, 'metalMid', 0, 1.78, -0.31),
    bx(1.26, 0.74, 0.8, 'orange', 0, 2.38, 0), bx(1.0, 0.46, 0.1, 'metalMid', 0, 2.38, -0.44), ...mirror([bx(0.14, 0.5, 0.08, 'metalDark', 0.52, 2.38, -0.42)]),
    sp(0.17, 'eyeCyan', 0, 2.4, -0.5, 1, 1, 0.8), tor(0.21, 0.035, 'metalLight', 0, 2.4, -0.5, 0, 0, 0, 16),
    ...mirror([bx(0.13, 0.22, 0.04, 'black', 0.34, 2.56, -0.5), bx(0.1, 0.03, 0.045, 'hot', 0.34, 2.56, -0.52), bx(0.13, 0.22, 0.04, 'black', 0.34, 2.22, -0.5), bx(0.1, 0.03, 0.045, 'hot', 0.34, 2.22, -0.52)]),
    bx(1.32, 0.08, 0.86, 'metalDark', 0, 2.78, 0),
    ...mirror([sp(0.3, 'metalDark', 0.76, 2.5, 0), bx(0.54, 0.16, 0.66, 'orange', 0.8, 2.78, 0, 0, 0, 0.18), cn(0.07, 0.22, 'yellow', 0.92, 2.94, -0.12, 0, 0, 0.3), cn(0.07, 0.22, 'yellow', 0.78, 3.0, 0.12, 0, 0, 0.1)]),
    cy(0.12, 0.15, 0.16, 'metalDark', 0, 2.88, 0), bx(0.36, 0.3, 0.4, 'metalMid', 0, 3.08, -0.02), bx(0.3, 0.07, 0.08, 'eyeRed', 0, 3.1, -0.22), bx(0.2, 0.1, 0.14, 'metalDark', 0, 2.93, -0.16),
    ...mirror([bx(0.05, 0.22, 0.32, 'orange', 0.2, 3.08, -0.02)]), bx(0.06, 0.14, 0.36, 'orange', 0, 3.3, -0.02), cy(0.012, 0.012, 0.4, 'metalLight', 0.15, 3.42, 0.06, 0, 0, 0, 5), sp(0.03, 'eyeRed', 0.15, 3.64, 0.06, 1, 1, 1, 6),
    bx(0.78, 0.74, 0.36, 'metalDark', 0, 2.38, 0.58), bx(0.6, 0.06, 0.38, 'orange', 0, 2.0, 0.58), bx(0.5, 0.05, 0.38, 'eyeCyan', 0, 2.36, 0.77),
    ...mirror([cy(0.075, 0.075, 0.6, 'metalLight', 0.24, 2.9, 0.62, 0, 0, 0, 8), cy(0.05, 0.05, 0.05, 'hot', 0.24, 3.21, 0.62, 0, 0, 0, 8)]),
  ]);
  g.bruteArm = merge([
    cy(0.14, 0.13, 0.52, 'metalMid', 0, -0.3, 0), sp(0.17, 'metalDark', 0, -0.6, 0), bx(0.34, 0.54, 0.38, 'orange', 0, -0.92, -0.04), bx(0.36, 0.07, 0.4, 'yellow', 0, -0.76, -0.04), bx(0.36, 0.07, 0.4, 'yellow', 0, -1.02, -0.04),
    bx(0.3, 0.3, 0.34, 'metalDark', 0, -1.3, -0.1), ...[-0.1, 0, 0.1].map((x) => cn(0.04, 0.13, 'metalLight', x, -1.4, -0.3, -Math.PI / 2, 0, 0, 6)),
  ]);
  g.bruteThigh = merge([
    bx(0.32, 0.56, 0.36, 'metalMid', 0, -0.28, 0), bx(0.34, 0.14, 0.38, 'orange', 0, -0.06, 0), cy(0.035, 0.035, 0.5, 'metalLight', 0, -0.28, -0.23, 0, 0, 0, 6), sp(0.19, 'metalDark', 0, -0.56, 0), bx(0.26, 0.18, 0.14, 'orange', 0, -0.55, -0.2, 0.3, 0, 0),
  ]);
  g.bruteShin = merge([
    bx(0.28, 0.5, 0.32, 'orange', 0, -0.28, 0), bx(0.3, 0.09, 0.34, 'yellow', 0, -0.18, 0), bx(0.22, 0.4, 0.14, 'metalDark', 0, -0.3, 0.2), bx(0.34, 0.12, 0.62, 'metalDark', 0, -0.58, -0.12), bx(0.3, 0.06, 0.2, 'metalLight', 0, -0.52, -0.34),
  ]);
  /* ── TORRETA: base con trípode, cabeza giratoria, cañones dobles que retroceden y antena de radar ── */
  const legs = [0, 1, 2].flatMap((i) => { const a = i * TAU / 3 + 0.52; return [[new THREE.BoxGeometry(0.11, 0.11, 0.66).translate(0, 0, -0.33).rotateX(-0.5).rotateY(a).translate(0, 0.4, 0), 'metalMid'], [new THREE.BoxGeometry(0.22, 0.05, 0.22).translate(-Math.sin(a) * 0.62, 0.03, -Math.cos(a) * 0.62), 'metalDark']]; });
  g.turretBase = merge([
    cy(0.64, 0.7, 0.12, 'metalDark', 0, 0.06, 0, 0, Math.PI / 6, 0, 6), cy(0.5, 0.58, 0.1, 'metalMid', 0, 0.17, 0, 0, Math.PI / 6, 0, 6), ...legs,
    cy(0.27, 0.31, 0.5, 'metalMid', 0, 0.48, 0, 0, 0, 0, 12), tor(0.31, 0.026, 'neon', 0, 0.74, 0, Math.PI / 2, 0, 0, 20), cy(0.36, 0.36, 0.06, 'metalDark', 0, 0.8, 0, 0, 0, 0, 14),
    ...mirror([bx(0.26, 0.22, 0.34, 'orange', 0.44, 0.34, 0.14), bx(0.28, 0.04, 0.36, 'yellow', 0.44, 0.46, 0.14)]), bx(0.3, 0.1, 0.1, 'eyeCyan', 0, 0.36, -0.34),
  ]);
  g.turretHead = merge([
    bx(0.62, 0.38, 0.62, 'metalMid', 0, 0, 0.02), bx(0.5, 0.12, 0.5, 'metalDark', 0, 0.24, 0.04, -0.08, 0, 0), ...mirror([bx(0.08, 0.4, 0.6, 'orange', 0.35, 0, 0), bx(0.1, 0.1, 0.64, 'yellow', 0.36, 0.2, 0), bx(0.05, 0.05, 0.4, 'yellow', 0.19, 0.1, 0.28)]),
    bx(0.5, 0.3, 0.12, 'metalDark', 0, -0.02, -0.34), sp(0.12, 'eyeRed', 0, 0.02, -0.41, 1, 1, 0.7), tor(0.15, 0.03, 'metalLight', 0, 0.02, -0.4, 0, 0, 0, 14),
    cy(0.2, 0.2, 0.34, 'metalDark', 0, -0.02, 0.44, 0, 0, Math.PI / 2, 14), tor(0.2, 0.022, 'hot', -0.1, -0.02, 0.44, 0, Math.PI / 2, 0, 14), tor(0.2, 0.022, 'hot', 0.1, -0.02, 0.44, 0, Math.PI / 2, 0, 14),
    cy(0.02, 0.02, 0.5, 'metalLight', -0.22, 0.45, 0.12, 0, 0, 0, 5), sp(0.035, 'eyeRed', -0.22, 0.72, 0.12, 1, 1, 1, 6),
    ...[0, 1, 2].map((i) => bx(0.5, 0.025, 0.06, 'metalLight', 0, 0.32 - i * 0.02, 0.2 + i * 0.1)),
  ]);
  g.turretGuns = merge([
    ...mirror([cy(0.05, 0.05, 0.9, 'metalDark', 0.17, -0.01, -0.82, Math.PI / 2, 0, 0, 10), cy(0.078, 0.078, 0.16, 'metalLight', 0.17, -0.01, -1.26, Math.PI / 2, 0, 0, 10), cy(0.056, 0.056, 0.04, 'hot', 0.17, -0.01, -1.35, Math.PI / 2, 0, 0, 10), tor(0.062, 0.012, 'hot', 0.17, -0.01, -0.95, 0, Math.PI / 2, 0, 12)]),
    bx(0.46, 0.18, 0.3, 'metalDark', 0, 0, -0.5), bx(0.5, 0.05, 0.32, 'orange', 0, 0.11, -0.5),
  ]);
  g.turretDish = merge([cy(0.02, 0.02, 0.16, 'metalLight', 0, 0.08, 0, 0, 0, 0, 5), bx(0.46, 0.035, 0.1, 'metalLight', 0, 0.18, 0), bx(0.05, 0.1, 0.12, 'eyeCyan', 0.21, 0.18, 0), bx(0.05, 0.1, 0.12, 'eyeCyan', -0.21, 0.18, 0)]);
  return g;
});

/* ───────────── enemigo base (en enemybase.js) ───────────── */
/* ───────────── MEDUSA DE PLASMA ─────────────
   Flota nadando a impulsos (se contrae y avanza), con 8 tentáculos de cinta que se arrastran detrás de ella.
   Carga un disparo (todo se enciende) y lanza un abanico de 3 esferas verdes. Su núcleo cian es el punto débil. */
const TN = 8, NN = 6, LIME = [0.5, 1, 0.22];
class Medusa extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'medusa'); const gm = geos(); this.body = this.addMesh(gm.medusa);
    this.maxHp = this.hp = Math.round(36 * (1 + 0.08 * (wave - 1))); this.score = 130; this.cy = 0; this.radius = 0.9; const S = 1.7; this.S = S; this.group.scale.setScalar(S);
    this.defs = [{ x: 0, y: 0.05, z: 0, r: 0.9, zone: 'body' }, { x: 0, y: 0.17, z: 0, r: 0.4, mult: 2.2, zone: 'core', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 1.6, g.outZ); this.start = new THREE.Vector3(g.x, 3.8, g.z);
    this.alt = R.range(3.6, 6.8); this.phi = Math.atan2(g.z, g.x); this.orbitR = R.range(9, 18); this.dir = R.sign(); this.speed = 5.0 + wave * 0.18;
    this.cd = R.range(1.6, 3.2) / (1 + 0.05 * wave); this.charge = 0; this.shotDmg = 8 + wave * 0.45; this.orbSpeed = 9.0 + wave * 0.3; this.base0 = this.group.position.clone();
    this.phase = R.range(0, TAU); this.tph = R.range(0, 100); this.flare = 0; this.nodes = new Float32Array(TN * (NN + 1) * 3);
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.phase += dt * (3.4 + 0.08 * G.wave);
    const c = Math.max(0, Math.sin(this.phase)), sw = c * c;                                   // contracción de la campana y empuje
    this.body.scale.set(1 + 0.1 * sw, 1 - 0.16 * sw, 1 + 0.1 * sw); this.body.rotation.y += dt * 0.7;
    if (this.state === 'spawn') {
      this.t += dt; const k = clamp(this.t / 1.4, 0, 1), e = k * k * (3 - 2 * k); P.lerpVectors(this.base0, this.start, e);
      if (this.t > 1.4) { this.state = 'fly'; this.vel.set(0, 0, 0); }
      this.setGlow(P.x, P.y, P.z, 0.8 + 0.9 * k, LIME, 0.2 + 0.2 * k); this.tentacles(); this.tickFlash(dt); return;
    }
    const swim = 0.3 + 1.1 * sw;
    this.phi += this.dir * dt * (this.speed * swim / this.orbitR) * 0.62; const hx = head.x, hz = head.z;
    _t.set(hx + Math.cos(this.phi) * this.orbitR, this.alt + Math.sin(this.age * 0.9 + this.seed) * 0.6, hz + Math.sin(this.phi) * this.orbitR);
    for (const o of this.M.list) { if (o === this || o.type !== 'medusa' || o.dead) continue; const dx = P.x - o.group.position.x, dy = P.y - o.group.position.y, dz = P.z - o.group.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 4.5 && d2 > 1e-4) { const d = Math.sqrt(d2); _t.x += (dx / d) * 2.6; _t.y += (dy / d) * 1.4; _t.z += (dz / d) * 2.6; } }
    _v.copy(_t).sub(P); const dist = _v.length(); _v.normalize().multiplyScalar(Math.min(this.speed * (0.45 + swim), dist * 1.4));
    this.vel.x = damp(this.vel.x, _v.x, 2.4, dt); this.vel.y = damp(this.vel.y, _v.y, 2.4, dt); this.vel.z = damp(this.vel.z, _v.z, 2.4, dt);
    P.addScaledVector(this.vel, dt);
    this.group.rotation.x = damp(this.group.rotation.x, clamp(this.vel.z * 0.05, -0.3, 0.3), 3, dt); this.group.rotation.z = damp(this.group.rotation.z, clamp(-this.vel.x * 0.05, -0.3, 0.3), 3, dt);
    // ataque: carga → abanico de 3 esferas
    if (this.charge > 0) {
      this.charge -= dt; const k = 1 - this.charge / 0.8; this.flare = k; this.setGlow(P.x, P.y, P.z, 1.0 + k * 1.5, [0.6, 1, 0.25], 0.45 + k * 0.5);
      if (k > 0.15 && (this.age * 20 | 0) % 3 === 0) G.fx.add.emit(P.x + R.range(-0.5, 0.5), P.y + R.range(-0.4, 0.2), P.z + R.range(-0.5, 0.5), 0, 0.4, 0, 0.35, 0.1, 0.0, LIME[0], LIME[1], LIME[2], 0.8, 0, 2, 1);
      if (this.charge <= 0) { this.fire(); this.flare = 0; this.cd = R.range(2.2, 3.8) / (1 + 0.05 * G.wave); }
    } else {
      this.flare = Math.max(0, this.flare - dt * 4); this.setGlow(P.x, P.y, P.z, 1.1, LIME, 0.26 + 0.12 * Math.sin(this.age * 5 + this.seed));
      this.cd -= dt; if (this.cd <= 0 && P.distanceTo(head) < 34 && G.state === 'playing') { this.charge = 0.8; G.audio.play('charge', { pos: P, dur: 0.8, vol: 0.5 }); }
    }
    this.tentacles(); this.tickFlash(dt);
  }
  // tentáculos: cintas que cuelgan del borde de la campana, se arrastran contra la velocidad y ondulan
  tentacles() {
    const P = this.group.position, S = this.S, st = this.G.fx.streaks, n = this.nodes, v = this.vel, t = this.age * 2.5 + this.tph, fl = this.flare;
    const lag = 0.2 * (1 + 0.5 * Math.max(0, Math.sin(this.phase)));
    for (let i = 0; i < TN; i++) {
      const a = i * TAU / TN + this.body.rotation.y * 0.5, ca = Math.cos(a), sa = Math.sin(a), bx = P.x + ca * 0.46 * S, by = P.y - 0.08 * S, bz = P.z + sa * 0.46 * S, L = (1.15 + 0.35 * Math.sin(i * 2.3 + 1)) * S;
      let px = bx, py = by, pz = bz; const o = i * (NN + 1) * 3; n[o] = px; n[o + 1] = py; n[o + 2] = pz;
      for (let j = 1; j <= NN; j++) {
        const f = j / NN, w1 = Math.sin(t + i * 1.7 + j * 0.9) * 0.16 * f * S, w2 = Math.cos(t * 0.8 + i * 2.1 + j * 0.8) * 0.16 * f * S, bulge = Math.sin(f * 2.4) * 0.14 * S;
        const x = bx + ca * bulge - sa * w1 - v.x * lag * f * f * 1.6 + ca * w2 * 0.5, y = by - L * f - Math.abs(v.y) * 0.0 + Math.sin(t * 1.3 + i + j) * 0.03 * S - v.y * lag * f * f, z = bz + sa * bulge + ca * w1 - v.z * lag * f * f * 1.6 + sa * w2 * 0.5;
        const q = o + j * 3; n[q] = x; n[q + 1] = y; n[q + 2] = z;
        const mix = f, al = (0.4 + 0.6 * f) * (0.8 + 0.2 * Math.sin(t * 1.6 + i * 0.9 + j)) * (1 + fl * 0.9), hw = (0.044 * (1 - f * 0.62)) * (1 + fl * 0.7) * S / 1.7;
        st.add(px, py, pz, x, y, z, hw, 0.5 - 0.3 * mix, 1.0 - 0.1 * mix, 0.22 + 0.78 * mix, al, 2, 1);
        px = x; py = y; pz = z;
      }
    }
  }
  fire() {
    const G = this.G, P = this.group.position; _w.set(P.x, P.y - 0.2, P.z);
    const tgt = _v.copy(G.head); tgt.y -= 0.25; tgt.addScaledVector(G.player.vel, 0.28); tgt.sub(_w).normalize();
    for (let i = -1; i <= 1; i++) { const a = i * 0.13, ca = Math.cos(a), sa = Math.sin(a); _t.set(tgt.x * ca - tgt.z * sa, tgt.y, tgt.x * sa + tgt.z * ca); this.M.orb(_w, _t, this.orbSpeed, this.shotDmg, [0.55, 1, 0.25], 0.17, { style: 'bolt' }); }
    G.audio.play('orb', { pos: P, vol: 0.85 }); G.fx.flare(_w, 0.9, [0.6, 1, 0.3], 0.1, 3);
  }
  // se deshace en una nube de chispas de plasma que sube
  deathFx(p) {
    const G = this.G, n = this.nodes;
    G.fx.explosion(p, 0.8, { color: [0.45, 1, 0.25], shake: 0.14 }); G.fx.ring(p, 0.8, 7, [0.5, 1, 0.4], 0.6);
    G.fx.sparks(p, 22, { speed: 7, color: [0.55, 1, 0.3], size: 0.09, life: 0.9, grav: 5 }); G.fx.sparks(p, 10, { speed: 5, color: [0.3, 0.95, 1], size: 0.08, life: 0.8, grav: 3 });
    for (let i = 0; i < TN; i++) for (let j = 1; j <= NN; j += 1) { const q = (i * (NN + 1) + j) * 3, c = j % 2 ? [0.5, 1, 0.25] : [0.3, 0.95, 1]; G.fx.add.emit(n[q], n[q + 1], n[q + 2], R.range(-0.8, 0.8), R.range(0.6, 2.2), R.range(-0.8, 0.8), R.range(0.9, 1.6), 0.13, 0, c[0], c[1], c[2], 0.9, -0.7, 1.4, 1); }
  }
  onDeath() { this.hideGlow(); }
}

/* ───────────── MINA RODANTE (kamikaze) ───────────── */
class Mine extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'mine'); const gm = geos(); this.body = new THREE.Group(); this.group.add(this.body); const m = this.addMesh(gm.mine, this.body);
    this.maxHp = this.hp = Math.round(46 * (1 + 0.1 * (wave - 1))); this.score = 120; this.cy = 0.34; this.radius = 0.4;
    this.defs = [{ x: 0, y: 0.34, z: 0, r: 0.4, zone: 'body' }]; const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0.32, g.outZ);
    this.speed = 4.9 + wave * 0.16 + R.range(0, 0.9); this.fuse = 0; this.wave = wave; this.stuck = 0; this.detour = 0; this.detourDir = 1; this.last = new THREE.Vector3();
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt;
    if (this.state === 'spawn') { this.t += dt; const k = clamp(this.t / 0.6, 0, 1); this.body.scale.setScalar(0.3 + 0.7 * k); this.hittable = k > 0.7; this.moveTo(dt, 0.4, head); if (this.t > 0.6) this.state = 'chase'; this.tickFlash(dt); return; }
    const dx = head.x - P.x, dz = head.z - P.z, dist = Math.hypot(dx, dz);
    if (this.state === 'chase') {
      this.moveTo(dt, 1, head); if (dist < 2.1) { this.state = 'fuse'; this.fuse = 0.55; G.audio.play('charge', { pos: P, dur: 0.55, vol: 0.7 }); }
    } else if (this.state === 'fuse') {
      this.fuse -= dt; this.body.scale.setScalar(1 + 0.12 * Math.sin(this.age * 50)); const k = 1 - this.fuse / 0.55;
      this.setGlow(P.x, P.y + 0.3, P.z, 0.9 + k * 1.6, [1, 0.2, 0.1], 0.6 + 0.4 * Math.sin(this.age * 40));
      if (this.fuse <= 0) { this.M.detonate(this); return; }
    }
    if (this.state !== 'fuse') this.setGlow(P.x, P.y + 0.3, P.z, 0.6, [1, 0.15, 0.1], 0.3 + 0.2 * Math.sin(this.age * 9 + this.seed));
    this.tickFlash(dt);
  }
  moveTo(dt, k, head) {
    const P = this.group.position; let dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const w = Math.sin(this.age * 3.2 + this.seed) * 0.55 * clamp(d / 8, 0, 1);               // zigzag
    let ax = dx - dz * w, az = dz + dx * w;
    if (this.detour > 0) { this.detour -= dt; ax = -dz * this.detourDir; az = dx * this.detourDir; }
    const l = Math.hypot(ax, az) || 1, sp = this.speed * k, px = P.x, pz = P.z;
    const p = { x: px + (ax / l) * sp * dt, z: pz + (az / l) * sp * dt }; this.G.world.resolve(p, 0.36);
    const moved = Math.hypot(p.x - px, p.z - pz); this.stuck = moved < sp * dt * 0.3 ? this.stuck + dt : Math.max(0, this.stuck - dt);
    if (this.stuck > 0.35) { this.detour = 1.1; this.detourDir = R.sign(); this.stuck = 0; }
    P.x = p.x; P.z = p.z; P.y = 0.32 + Math.abs(Math.sin(this.age * 7 + this.seed)) * 0.04;
    this.group.rotation.y = Math.atan2(-ax, -az); this.body.rotation.x -= (moved / Math.max(dt, 1e-4)) / 0.32 * dt;
  }
  onDeath() { this.hideGlow(); }
}

/* ───────────── COLOSO (robot de combate) ─────────────
   Camina con pasos pesados, dispara un abanico de 3 esferas desde el reactor del pecho, aplasta con los dos puños
   si te le acercas y, con poca vida, se enfurece y embiste. Armadura: apunta a la cabeza, al reactor o a la mochila. */
class Brute extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'brute'); const gm = geos(); this.S = 0.92; this.group.scale.setScalar(this.S);
    this.body = this.addMesh(gm.bruteBody);
    this.armL = this.addMesh(gm.bruteArm, this.group, false); this.armR = this.addMesh(gm.bruteArm, this.group, false);
    this.armL.position.set(-0.76, 2.5, 0); this.armR.position.set(0.76, 2.5, 0); this.body.rotation.order = 'YXZ';
    const mkLeg = (x) => { const leg = new THREE.Group(); leg.position.set(x, 1.16, 0); this.group.add(leg); this.addMesh(gm.bruteThigh, leg, false); const knee = new THREE.Group(); knee.position.set(0, -0.56, 0); leg.add(knee); this.addMesh(gm.bruteShin, knee, false); return { leg, knee }; };
    const L = mkLeg(-0.3), Rg = mkLeg(0.3); this.legL = L.leg; this.shinL = L.knee; this.legR = Rg.leg; this.shinR = Rg.knee;
    this.maxHp = this.hp = Math.round(380 * hpScale(wave, 0.12)); this.score = 450; this.armor = 0.42; this.cy = 1.5; this.radius = 0.95; this.wave = wave;
    this.defs = [{ x: 0, y: 2.35, z: 0, r: 0.78, zone: 'armor' }, { x: 0, y: 3.08, z: -0.03, r: 0.3, mult: 2.1, zone: 'head', weak: true }, { x: 0, y: 2.4, z: -0.5, r: 0.2, mult: 3.2, zone: 'core', weak: true },
      { x: 0, y: 1.62, z: 0, r: 0.52, zone: 'armor' }, { x: 0, y: 2.45, z: 0.66, r: 0.34, mult: 1.7, zone: 'mochila', weak: true }, { x: -0.3, y: 0.7, z: 0, r: 0.4, zone: 'armor' }, { x: 0.3, y: 0.7, z: 0, r: 0.4, zone: 'armor' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.speed = 1.95 + wave * 0.05; this.cd = 2.5; this.charge = 0; this.smash = 0; this.smashCd = 0; this.walk = 0; this.stun = 0;
    this.rushCd = 6; this.rushT = 0; this.wind = 0; this.rushDir = new THREE.Vector3(); this.struck = false;
  }
  get rage() { return this.hp < this.maxHp * 0.35; }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.body.position.y = 0;
    if (this.state === 'spawn') { this.t += dt; this.hittable = this.t > 0.8; this.step(dt, this.speed * 0.8, head); if (this.t > 1.6) this.state = 'walk'; this.tickFlash(dt); return; }
    const dist = Math.hypot(head.x - P.x, head.z - P.z); this.smashCd -= dt; this.rushCd -= dt;
    const eyes = this.rage ? [1, 0.3, 0.1] : [0.3, 0.9, 1];
    if (this.stun > 0) { this.stun -= dt; this.animate(dt, 0); this.setGlow(P.x, P.y + 2.2, P.z, 0.6, [1, 0.8, 0.3], 0.3 + 0.2 * Math.sin(this.age * 30)); this.tickFlash(dt); return; }
    if (this.state === 'wind') {                                                       // se agacha y ruge antes de embestir
      this.wind -= dt; this.faceTo(head, 3.2, dt); const k = 1 - this.wind / 0.75; this.body.rotation.x = 0.28 * k; this.armL.rotation.x = this.armR.rotation.x = -0.9 * k; this.animate(dt, 0, true);
      this.setGlow(P.x, P.y + 2.4, P.z, 1.4 + k * 1.6, [1, 0.45, 0.1], 0.5 + k * 0.5); if ((this.age * 24 | 0) % 2 === 0) G.fx.add.emit(P.x + R.range(-0.5, 0.5), 0.2, P.z + R.range(-0.5, 0.5), R.range(-1, 1), R.range(0.5, 1.6), R.range(-1, 1), 0.5, 0.18, 0, 1, 0.5, 0.15, 0.7, -0.5, 1, 1);
      if (this.wind <= 0) { this.state = 'rush'; this.rushT = 1.3; const d = Math.hypot(head.x - P.x, head.z - P.z) || 1; this.rushDir.set((head.x - P.x) / d, 0, (head.z - P.z) / d); this.group.rotation.y = Math.atan2(-this.rushDir.x, -this.rushDir.z); this.body.rotation.x = 0.3; this.struck = false; G.audio.play('boom', { pos: P, vol: 0.5 }); }
      this.tickFlash(dt); return;
    }
    if (this.state === 'rush') {
      this.rushT -= dt; const sp = 8.2, p = { x: P.x + this.rushDir.x * sp * dt, z: P.z + this.rushDir.z * sp * dt }; const hit = G.world.resolve(p, 0.9); const moved = Math.hypot(p.x - P.x, p.z - P.z); P.x = p.x; P.z = p.z;
      this.animate(dt, 5.2, true); this.body.rotation.x = 0.3; this.armL.rotation.x = this.armR.rotation.x = -0.5; G.fx.puff(_v.set(P.x, 0.15, P.z), 0.5, 0.7, [0.3, 0.32, 0.38], 0.4);
      this.setGlow(P.x, P.y + 2.2, P.z, 1.6, [1, 0.45, 0.1], 0.6);
      if (!this.struck && Math.hypot(head.x - P.x, head.z - P.z) < 1.7) { this.struck = true; G.player.hurt(28, P); G.player.vel.addScaledVector(_w.set(head.x - P.x, 0, head.z - P.z).normalize(), 9); G.fx.explosion(_v.set(head.x, 0.6, head.z).lerp(P, 0.5), 0.55, { shake: 0.5 }); }
      if (this.rushT <= 0 || moved < sp * dt * 0.35 || hit) { this.state = 'walk'; this.stun = 1.3; this.rushCd = R.range(7, 10); this.body.rotation.x = 0; G.fx.explosion(_v.set(P.x - this.rushDir.x * 0.8, 0.3, P.z - this.rushDir.z * 0.8), 0.45, { shake: 0.35 }); }
      this.tickFlash(dt); return;
    }
    if (this.state === 'smash') {
      this.smash += dt; const k = this.smash / 1.0, up = Math.min(1, k * 1.5); this.armL.rotation.x = this.armR.rotation.x = Math.PI * 0.93 * up * (k > 0.72 ? Math.max(0, 1 - (k - 0.72) * 3.2) : 1); this.body.rotation.x = -0.1 * up + (k > 0.72 ? 0.25 : 0);
      this.setGlow(P.x, P.y + 1.5, P.z, 1.3 + k, [1, 0.5, 0.15], 0.5 + k * 0.4);
      if (this.smash > 0.74 && !this.struck) { this.struck = true; const fx = P.x - Math.sin(this.group.rotation.y) * 1.9, fz = P.z - Math.cos(this.group.rotation.y) * 1.9; G.fx.explosion(_v.set(fx, 0.2, fz), 0.7, { shake: 0.6 }); G.fx.shockwave(fx, fz, 4.2, [1, 0.6, 0.25], 0.5); G.audio.play('boom', { pos: P, vol: 0.9 }); if (Math.hypot(head.x - fx, head.z - fz) < 3.2) { G.player.hurt(30, P); G.player.vel.addScaledVector(_w.set(head.x - P.x, 0, head.z - P.z).normalize(), 8); } }
      if (this.smash > 1.2) { this.state = 'walk'; this.smashCd = 3.5; this.stun = 0.5; this.struck = false; this.armL.rotation.x = this.armR.rotation.x = 0; this.body.rotation.x = 0; }
      this.legL.rotation.x = this.legR.rotation.x = 0; this.faceTo(head, 1.2, dt); this.tickFlash(dt); return;
    }
    if (this.charge > 0) {
      this.charge -= dt; const k = 1 - this.charge / 0.8; this.setGlow(P.x, P.y + 2.4, P.z - 0.4, 0.8 + k * 1.3, eyes, 0.5 + k * 0.5);
      if (this.charge <= 0) { const n = this.rage ? 2 : 1; for (let i = -n; i <= n; i++) { _w.set(P.x, P.y + 2.3, P.z); _v.copy(head); _v.y -= 0.2; _v.sub(_w).normalize(); const a = i * 0.12, c = Math.cos(a), s = Math.sin(a); _v.set(_v.x * c - _v.z * s, _v.y, _v.x * s + _v.z * c); this.M.orb(_w, _v, 10.5, 14, this.rage ? [1, 0.4, 0.15] : [0.35, 0.9, 1], 0.22, { style: 'rocket', life: 6 }); } G.audio.play('orb', { pos: P, vol: 1 }); G.fx.flare(_w, 1.0, eyes, 0.12, 3); this.cd = R.range(3.2, 4.6) * (this.rage ? 0.7 : 1); }
    } else { this.setGlow(P.x, P.y + 2.4, P.z - 0.4, 0.7, eyes, 0.35 + 0.2 * Math.sin(this.age * 4)); this.cd -= dt; if (this.cd <= 0 && dist < 26 && dist > 4 && G.state === 'playing') { this.charge = 0.8; G.audio.play('charge', { pos: P, dur: 0.8, vol: 0.6 }); } }
    if (dist < 3.2 && this.smashCd <= 0 && G.state === 'playing') { this.state = 'smash'; this.smash = 0; this.struck = false; G.audio.play('charge', { pos: P, dur: 0.7, vol: 0.7 }); return; }
    if (this.rage && this.rushCd <= 0 && dist > 6 && dist < 22 && G.state === 'playing') { this.state = 'wind'; this.wind = 0.75; G.ui.hint('¡El coloso va a embestir! Esquiva hacia un lado', 2.5); G.audio.play('charge', { pos: P, dur: 0.75, vol: 0.9 }); return; }
    const sp = dist > 3.2 ? this.speed * (this.rage ? 1.25 : 1) : 0; this.step(dt, sp, head); this.tickFlash(dt);
  }
  step(dt, sp, head) {
    const P = this.group.position; this.faceTo(head, 3.0, dt);
    if (sp > 0) { const yaw = this.group.rotation.y; this.slide(dt, -Math.sin(yaw), -Math.cos(yaw), sp, 0.9); }
    this.animate(dt, sp);
  }
  // ciclo de caminata: muslos, rodillas, brazos y torso
  animate(dt, sp, hold = false) {
    this.walk += sp * dt * 2.1; const k = clamp(sp / 1.4, 0, 1), a = Math.sin(this.walk) * 0.62 * clamp(sp / 1.6, 0, 1.4), c = Math.cos(this.walk);
    this.legL.rotation.x = a; this.legR.rotation.x = -a; this.shinL.rotation.x = -Math.max(0, c) * 0.95 * k; this.shinR.rotation.x = -Math.max(0, -c) * 0.95 * k;
    if (!hold && this.state !== 'smash') { this.armL.rotation.x = -a * 0.85; this.armR.rotation.x = a * 0.85; this.body.rotation.x = 0.04 * k; }
    this.body.rotation.y = Math.sin(this.walk) * 0.08 * k; this.group.position.y = Math.abs(c) * 0.05 * k * this.S;
    if (this.armL.rotation.x < 0.05 && !hold && this.state !== 'smash') { this.armL.rotation.z = 0.08; this.armR.rotation.z = -0.08; }
  }
  deathFx(p) {
    const G = this.G; G.fx.explosion(p, 1.7, { shake: 0.45 }); G.fx.ring(p, 0.8, 8, [1, 0.6, 0.25], 0.6); G.fx.sparks(p, 40, { speed: 8, color: [1, 0.6, 0.25], size: 0.09, life: 1.0, grav: 9 });
    G.fx.chunks(_v.copy(p), 10, 1.2, [0.9, 0.5, 0.2]);
  }
}

/* ───────────── TORRETA ─────────────
   Sale del suelo, gira su cabeza hacia ti, "pinta" un láser rojo antes de disparar y suelta ráfagas con sus cañones dobles.
   Puntos débiles: el lente rojo (frente) y el tambor de munición (atrás). */
class Turret extends Enemy {
  constructor(M, x, z, wave) {
    super(M, 'turret'); const gm = geos(); this.base = this.addMesh(gm.turretBase); this.head = new THREE.Group(); this.head.position.y = 1.05; this.head.rotation.order = 'YXZ'; this.group.add(this.head);
    this.hm = this.addMesh(gm.turretHead, this.head); this.guns = this.addMesh(gm.turretGuns, this.head, false); this.dish = this.addMesh(gm.turretDish, this.head, false); this.dish.position.set(0.1, 0.22, 0.12);
    this.maxHp = this.hp = Math.round(140 * hpScale(wave)); this.score = 250; this.cy = 1.05; this.radius = 0.7; this.armor = 0.7; this.wave = wave;
    this.defs = [{ x: 0, y: 1.05, z: 0, r: 0.5, zone: 'armor' }];                       // (las esferas reales se calculan en spheres())
    this.group.position.set(x, -1.5, z); this.hittable = false; this.cd = 2.2; this.burst = 0; this.charge = 0; this.shots = 0; this.recoil = 0; this.side = 1; this.aimA = 0;
    this.group.rotation.y = Math.atan2(-(0 - x), -(0 - z));
  }
  spheres() {                                                              // la cabeza gira: sus esferas se calculan con su matriz de mundo
    const P = this.group.position;
    this.sphereAt(0, this.head, 0, 0, 0.02, 0.45, 'armor'); this.sphereAt(1, this.head, 0, 0.02, -0.42, 0.15, 'lente', 2.8, true); this.sphereAt(2, this.head, 0, -0.02, 0.46, 0.22, 'tambor', 1.7, true);
    const o = this.sph[3] || (this.sph[3] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.set(P.x, P.y + 0.5, P.z); o.r = 0.36; o.mult = 1; o.zone = 'armor'; o.weak = false;
    return this.sph;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt;
    if (this.state === 'spawn') { this.t += dt; const k = clamp(this.t / 1.5, 0, 1); P.y = -1.5 * (1 - k * k * (3 - 2 * k)); if (this.t > 0.9) this.hittable = true; if (this.t > 1.5) { this.state = 'idle'; P.y = 0; G.audio.play('deploy', { pos: P, vol: 0.8 }); G.fx.shockwave(P.x, P.z, 2.6, [0.6, 0.8, 1], 0.4); } this.tickFlash(dt); return; }
    this.dish.rotation.y += dt * 4.2; this.recoil = Math.max(0, this.recoil - dt * 6); this.guns.position.z = this.recoil * 0.14;
    // gira la cabeza hacia el jugador
    const dx = head.x - P.x, dz = head.z - P.z, want = Math.atan2(-dx, -dz); let d = ((want - this.head.rotation.y - this.group.rotation.y + Math.PI * 3) % TAU) - Math.PI; this.head.rotation.y += clamp(d, -2.4 * dt, 2.4 * dt);
    const pitch = Math.atan2(head.y - (P.y + 1.05), Math.hypot(dx, dz)); this.head.rotation.x = damp(this.head.rotation.x, clamp(pitch, -0.5, 0.6), 4, dt);
    const L = this.G.world.raycast(_w.set(P.x, P.y + 1.1, P.z), _v.set(dx, head.y - P.y - 1.1, dz).normalize(), Math.hypot(dx, dz) - 0.5), los = L < 0;
    const mz = this.muzzle(_t, 0);
    if (this.charge > 0) {                                                  // láser de puntería: se ve hacia dónde va a disparar
      this.charge -= dt; const k = 1 - this.charge / 0.55; this.setGlow(P.x, P.y + 1.2, P.z, 0.7 + k * 1.0, [1, 0.2, 0.15], 0.9);
      this.head.getWorldDirection(_v); _v.negate(); const len = 28; const hitL = G.world.raycast(mz, _v, len, this._lo || (this._lo = {})); const dd = hitL >= 0 ? hitL : len;
      G.fx.streaks.add(mz.x, mz.y, mz.z, mz.x + _v.x * dd, mz.y + _v.y * dd, mz.z + _v.z * dd, 0.012 + 0.01 * k, 1, 0.15, 0.1, 0.25 + 0.6 * k, 1, 1);
      if (this.charge <= 0) { this.shots = this.wave >= 9 ? 6 : 4; this.burst = 0; this.cd = R.range(2.2, 3.2) * (this.wave >= 12 ? 0.8 : 1); }
    } else {
      this.setGlow(P.x, P.y + 1.2, P.z, 0.5, [1, 0.2, 0.15], 0.25);
      if (this.shots <= 0) { this.cd -= dt; if (this.cd <= 0 && los && G.state === 'playing') { this.charge = 0.55; G.audio.play('charge', { pos: P, dur: 0.55, vol: 0.5 }); } }
    }
    if (this.shots > 0) {
      this.burst -= dt; if (this.burst <= 0) {
        this.burst = 0.13; this.shots--; this.side = -this.side; this.muzzle(_w, this.side); this.recoil = 1;
        _t.copy(head); _t.y -= 0.25; _t.addScaledVector(G.player.vel, 0.2); _t.sub(_w).normalize(); _t.x += R.range(-0.025, 0.025); _t.y += R.range(-0.02, 0.02); _t.z += R.range(-0.025, 0.025); _t.normalize();
        this.M.orb(_w, _t, 16 + this.wave * 0.3, 8, [1, 0.35, 0.15], 0.13, { style: 'bullet' }); G.audio.play('turret', { pos: P, vol: 0.7 }); G.fx.flare(_w, 0.45, [1, 0.5, 0.2], 0.06, 3); G.fx.sparks(_w, 3, { speed: 3, color: [1, 0.7, 0.3], size: 0.04, life: 0.2, grav: 2 });
      }
    }
    this.tickFlash(dt);
  }
  muzzle(out, side) { this.head.updateWorldMatrix(true, false); return out.set(side * 0.17, -0.01, -1.4).applyMatrix4(this.head.matrixWorld); }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.4, { shake: 0.35 }); G.fx.ring(p, 0.6, 6, [1, 0.55, 0.2], 0.5); G.fx.sparks(p, 36, { speed: 8, color: [1, 0.6, 0.25], size: 0.08, life: 0.9, grav: 9 }); G.fx.chunks(_v.copy(p), 8, 1.0, [0.9, 0.5, 0.2]); }
}

/* ───────────── Esfera de energía (proyectil enemigo; se puede disparar) ─────────────
   Puede llevar gravedad (granadas / ácido) y explotar al llegar al piso (boom = radio de la explosión). */
class Orb {
  constructor() { this.isOrb = true; this.dead = true; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.defs = [{ x: 0, y: 0, z: 0, r: 0.2 }]; this.sph = [{ c: new THREE.Vector3(), r: 0.2, mult: 1, zone: 'orb', weak: false }]; this.hittable = true; this.type = 'orb'; this.radius = 0.2; this.hp = 1; this.vw = this.vel; this.group = { position: this.pos }; }
  spheres() { const s = this.sph[0]; s.c.copy(this.pos); s.r = this.r + 0.07; return this.sph; }
  center(o) { return o.copy(this.pos); }
  hitSphereTest(p, r) { return this.pos.distanceTo(p) < this.r + r + 0.05; }
}

/* ───────────── Administrador ───────────── */
const BIG = new Set(['brute', 'turret', 'guardian', 'artillery', 'boss']);
// IMPACTO: color de las piezas que salen volando al morir (m = metal, h = brillo de los bordes; p = plasma en vez de metal)
const GIB = {
  medusa: { m: [0.55, 1, 0.3], p: 1 }, phantom: { m: [0.55, 0.95, 1], p: 1 },
  mine: { m: [0.26, 0.25, 0.28], h: [1, 0.35, 0.15] }, turret: { m: [0.36, 0.37, 0.4], h: [1, 0.6, 0.25] }, brute: { m: [0.3, 0.33, 0.38], h: [0.4, 0.7, 1] },
  leaper: { m: [0.3, 0.28, 0.35], h: [0.85, 0.35, 1] }, medic: { m: [0.78, 0.8, 0.84], h: [0.4, 1, 0.7] }, guardian: { m: [0.3, 0.35, 0.45], h: [0.35, 0.7, 1] },
  sniper: { m: [0.28, 0.28, 0.3], h: [1, 0.25, 0.2] }, artillery: { m: [0.35, 0.33, 0.28], h: [1, 0.7, 0.25] }, swarm: { m: [0.3, 0.3, 0.35], h: [1, 0.35, 0.5] },
  thief: { m: [0.3, 0.3, 0.32], h: [1, 0.85, 0.25] },
};
const NOKB = new Set(['turret', 'artillery', 'boss', 'swarm']);                 // no se mueven de su sitio: solo se tambalean
export class Enemies {
  constructor(G) {
    this.G = G; this.list = []; this.orbs = [];
    // 5.2: material propio de los enemigos con luz de contorno (fresnel) fría: la silueta se lee contra el fondo oscuro
    // sin subir el brillo de toda la pieza (antes se compensaba con más emisión y se perdía el detalle)
    this.rim = { value: new THREE.Color(0.13, 0.2, 0.36) }; this.mat = addRim(G.world.palMat.clone(), this.rim, 'enemigos', 1.1); this.mat.name = 'enemigos';
    // 5.3: el destello del golpe ya no pinta la pieza de blanco puro (al disparar seguido la máquina se veía como una silueta brillante):
    // ahora la pieza brilla con sus propios colores (la paleta como brillo), así se siguen viendo sus detalles
    this.flashW = this.mat.clone(); this.flashW.emissiveMap = this.mat.map; this.flashW.emissive = new THREE.Color(0.5, 0.52, 0.56); this.flashW.emissiveIntensity = 1; this.flashW.name = 'golpe'; addRim(this.flashW, this.rim, 'golpe', 1.1); this.flashC = new THREE.MeshBasicMaterial({ color: 0x4a5566, toneMapped: false });   // destello al recibir un golpe (gris tenue con REDUCIR DESTELLOS)
    this.glow = new Billboards(150, { renderOrder: 15 }); this.glow.mat.uniforms.uK.value = 0.72; G.scene.add(this.glow.mesh); this.glowFree = [];
    for (let i = 0; i < 150; i++) { this.glow.add(0, -200, 0, 0, 0, 0, 0, 0, 0); this.glowFree.push(149 - i); }
    this.NORB = 130; this.orbBB = new Billboards(this.NORB * 2 + 8, { renderOrder: 16 }); G.scene.add(this.orbBB.mesh);
    for (let i = 0; i < this.NORB; i++) { const o = new Orb(); o.hi = this.orbBB.add(0, -200, 0, 0, 0, 0, 0, 0, 0); o.ci = this.orbBB.add(0, -200, 0, 0, 0, 0, 0, 0, 1); this.orbs.push(o); }
    this.kills = 0; this.killsByType = {}; this.delayed = []; this.eliteFx = new EliteFX(G);
  }
  resetCounters() { this.kills = 0; this.killsByType = {}; }
  get bossesReady() { return !!BOSSES; }
  hasBoss(k) { return !!(BOSSES && BOSSES[k]); }
  loadBosses() { return loadBosses(); }
  // arma de antemano la geometría de lo que trae la oleada (durante la cuenta regresiva, no a media pelea)
  prewarm(types, bossKind) {
    geos(); if (types.some((t) => EXTRA2[t])) warmExtra(); if (types.some((t) => EXTRA3[t])) warm3(this.G); if (types.some((t) => EXTRA4[t])) warm4(); if (types.some((t) => EXTRA5[t])) warm5(); if (types.some((t) => EXTRA6[t])) warm6(this.G);
    if (bossKind) loadBosses().then(() => { if (WARM_B[bossKind]) WARM_B[bossKind](); }).catch((e) => console.warn('jefes:', e));
    if (!this.flashWarm) { this.flashWarm = true; const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), this.flashMat); m.position.y = -50; this.G.scene.add(m); try { this.G.renderer.compile(m, this.G.camera); } catch (e) { /* opcional */ } this.G.scene.remove(m); m.geometry.dispose(); }
  }
  get flashMat() { return this.G.settings.calm ? this.flashC : this.flashW; }
  get count() { return this.list.length; }
  allocGlow() { return this.glowFree.length ? this.glowFree.pop() : -1; }

  // modificador CABEZONES: el punto débil más alto (la cabeza) crece y se ve un casco grande y brillante
  bigHead(e) {
    if (!e.defs || !e.defs.length) return; e.defs = e.defs.map((d) => ({ ...d }));
    let h = null; for (const d of e.defs) if (d.zone === 'head' && (!h || d.y > h.y)) h = d;
    if (!h) return; h.r *= 1.8;
    if (!this._bhGeo) { this._bhGeo = new THREE.SphereGeometry(1, 16, 12); this._bhMat = new THREE.MeshStandardMaterial({ color: 0xffd35a, emissive: 0xff9a20, emissiveIntensity: 0.55, roughness: 0.4, transparent: true, opacity: 0.55 }); }
    const m = new THREE.Mesh(this._bhGeo, this._bhMat); m.position.set(h.x, h.y, h.z); m.scale.setScalar(h.r * 0.95); m.name = 'bighead'; e.group.add(m);
  }
  // arma un enemigo (sin meterlo a la escena ni a la lista)
  make(type, gate = 0, opts = {}, w = 1) {
    let e;
    if (type === 'medusa') e = new Medusa(this, gate, w); else if (type === 'mine') e = new Mine(this, gate, w); else if (type === 'brute') e = new Brute(this, gate, w);
    else if (type === 'turret') e = new Turret(this, opts.x || 0, opts.z || 0, w);
    else if (type === 'boss') { if (!BOSSES) { loadBosses(); return null; } e = new BOSSES[opts.kind || 'titan'](this, w, opts); e.kind = opts.kind || 'titan'; }
    else if (EXTRA[type]) e = new EXTRA[type](this, gate, w, opts);
    else throw new Error('enemigo desconocido: ' + type);
    return e;
  }
  spawn(type, gate = 0, opts = {}) {
    const G = this.G; const e = this.make(type, gate, opts, G.wave); if (!e) return null;
    if (G.bestiary) G.bestiary.mark(type === 'boss' ? opts.kind || 'titan' : type);                       // bestiario: se desbloquea al encontrarlo
    if (opts.weak) { e.maxHp = e.hp = Math.max(8, Math.round(e.maxHp * 0.35)); e.weak = true; }                        // enjambre del evento RELÁMPAGO
    if (type !== 'boss' && G.hpMult && G.hpMult !== 1) e.maxHp = e.hp = Math.round(e.maxHp * G.hpMult);                // modo infinito: más vida con cada oleada
    if (opts.elite) makeElite(G, e, opts.elite);
    const md = G.mods;
    if (md && md.has('armored')) e.maxHp = e.hp = Math.round(e.maxHp * (type === 'boss' ? 1.3 : 1.6));        // modificador BLINDADOS
    if (md && md.has('bighead') && type !== 'boss') this.bigHead(e);                                         // modificador CABEZONES
    if (md && md.has('giants') && type !== 'boss' && type !== 'swarm' && !e.mini) { growEnemy(e, 1.25); e.maxHp = e.hp = Math.round(e.maxHp * 1.3); }   // 5.4: modificador GIGANTES
    if (type !== 'boss' && type !== 'swarm') {                                                         // IMPACTO: el cuerpo cuelga de un pivote que se inclina al recibir golpes
      const L = new THREE.Group(); L.name = 'lean'; while (e.group.children.length) L.add(e.group.children[0]); e.group.add(L); e.lean = L; e._lv = { x: 0, z: 0 }; e._kb = { x: 0, z: 0 }; e._stag = 0;
    }
    e.group.traverse((o) => { if (o.isMesh) o.userData.mat = o.material === this.mat ? this.mat : o.material; });
    G.scene.add(e.group); this.list.push(e);
    if (opts.at) {                                                                                    // aparece en un punto (cápsulas, crías de jefes): su recorrido de entrada también
      const x = opts.at.x, z = opts.at.z; e.group.position.x = x; e.group.position.z = z; if (e.base0) e.base0.set(x, e.base0.y, z); if (e.start) e.start.set(x, e.start.y, z); if (e.tgt) e.tgt.set(x, e.tgt.y, z);
      G.fx.ring(_v.set(x, 0.4, z), 0.4, 3.0, e.gateColor || [0.6, 1, 0.4], 0.6);
    }
    else if (type !== 'turret' && type !== 'boss' && type !== 'mimic' && type !== 'target') {
      const gg = G.world.gates[gate], sc = e.gateColor || (type === 'medusa' ? [0.55, 1, 0.3] : type === 'mine' ? [1, 0.4, 0.2] : [1, 0.62, 0.2]);
      G.fx.beam(gg.outX, 0.2, gg.outZ, gg.outX, 15, gg.outZ, 0.24, sc.map((v) => v * 0.55), 0.9, 1); G.fx.ring(_v.set(gg.outX, 0.4, gg.outZ), 0.4, 3.4, sc, 0.7); G.world.flashGate(gate, 1);
      if (!opts.quiet) G.audio.play('portal', { pos: _v.set(gg.outX, 1.5, gg.outZ), vol: 0.9 });
    }
    return e;
  }

  // esfera enemiga: dir normalizada, speed m/s; opts = { grav, boom, life, onEnd }
  orb(origin, dir, speed, dmg, color, r = 0.2, opts = null) {
    const o = this.orbs.find((x) => x.dead); if (!o) return null;
    o.dead = false; o.reflected = false; o.pos.copy(origin); o.vel.copy(dir).multiplyScalar(speed); o.dmg = dmg; o.r = r; o.color = color; o.life = (opts && opts.life) || 7; o.hp = 1;
    o.style = (opts && opts.style) || 'plasma'; o.ph = Math.random() * 6.28; o.srcE = this.G.srcE || null; if (!(opts && opts.nofx)) this.muzzle(o, origin, dir); o.seek = (opts && opts.seek) || 0; o.grav = (opts && opts.grav) || 0; o.boom = (opts && opts.boom) || 0; o.onEnd = (opts && opts.onEnd) || null; return o;
  }
  // fogonazo de salida según el tipo de proyectil (cada arma se ve y se siente distinta)
  muzzle(o, p, d) {
    const G = this.G, st = o.style, c = o.color; if (st === 'plasma') return;
    if (st === 'bullet') { G.fx.flare(p, 0.7, [1, 0.75, 0.3], 0.06, 3); G.fx.sparks(p, 4, { speed: 5, color: [1, 0.8, 0.4], size: 0.035, life: 0.2, grav: 5, dir: d, spread: 0.35 }); }
    else if (st === 'slug') { G.fx.flare(p, 2.2, c, 0.14, 3); G.fx.ring(p, 0.2, 2.2, c, 0.25); G.fx.sparks(p, 10, { speed: 7, color: [1, 1, 1], size: 0.04, life: 0.3, grav: 0, dir: d, spread: 0.5 }); G.fx.puff(p, 0.6, 0.9, [0.4, 0.4, 0.45], 0.2); }
    else if (st === 'rocket') { G.fx.flare(p, 1.4, [1, 0.6, 0.2], 0.12, 3); G.fx.puff(p, 1.3, 1.5, [0.45, 0.45, 0.48], 0.6); G.fx.puff(p, 1.0, 1.2, [0.35, 0.35, 0.38], 0.4); G.fx.sparks(p, 6, { speed: 4, color: [1, 0.6, 0.2], size: 0.05, life: 0.4, grav: 3 }); }
    else if (st === 'grenade') { G.fx.flare(p, 1.2, [1, 0.6, 0.25], 0.12, 3); G.fx.puff(p, 1.6, 1.8, [0.3, 0.3, 0.32], 0.7); G.fx.sparks(p, 8, { speed: 5, color: [1, 0.55, 0.15], size: 0.06, life: 0.5, grav: 4, dir: d, spread: 0.6 }); }
    else if (st === 'bolt') { G.fx.arc(p, _s.set(p.x + d.x * 1.4 + R.range(-0.4, 0.4), p.y + d.y * 1.4 + R.range(-0.4, 0.4), p.z + d.z * 1.4 + R.range(-0.4, 0.4)), 0.05, c, 1, 5, 0.25, 7); G.fx.flare(p, 0.9, c, 0.1, 3); }
    else if (st === 'shard') { G.fx.ring(p, 0.1, 1.1, c, 0.2); G.fx.sparks(p, 7, { speed: 4, color: [0.9, 1, 1], size: 0.04, life: 0.3, grav: 0, dir: d, spread: 0.5 }); }
    else if (st === 'glob') { G.fx.puff(p, 0.9, 0.8, [c[0] * 0.5, c[1] * 0.7, c[2] * 0.4], 0.3); G.fx.sparks(p, 8, { speed: 3.5, color: c, size: 0.07, life: 0.6, grav: 9, dir: d, spread: 0.7 }); }
  }
  // granada con trayectoria en arco: cae en (tx, tz) tras T segundos. Marca el piso con el radio de la explosión.
  shell(origin, tx, tz, T, dmg, boom, color, opts = {}) {
    const g = 15, vx = (tx - origin.x) / T, vz = (tz - origin.z) / T, vy = (0.2 - origin.y + 0.5 * g * T * T) / T; _s.set(vx, vy, vz); const sp = _s.length();
    const o = this.orb(origin, _s.normalize(), sp, dmg, color, opts.r || 0.3, { grav: g, boom, life: T + 1.5, onEnd: opts.onEnd, style: opts.style || 'grenade' }); if (o) this.G.fx.mark(tx, tz, boom, T, opts.markColor || [1, 0.3, 0.15]); return o;
  }
  // la espada desvía una esfera: cambia de bando, vuela recta hacia dir y daña a los enemigos (no al jugador)
  reflect(o, dir, speed, dmg, hand) {
    if (o.dead || o.reflected) return; o.reflected = true; o.seek = 0; o.grav = 0; o.life = 4; o.dmgE = dmg; o.rHand = hand; o.vel.copy(dir).multiplyScalar(speed);
    o.color = [Math.min(1, o.color[0] * 0.5 + 0.6), Math.min(1, o.color[1] * 0.5 + 0.5), Math.min(1, o.color[2] * 0.5 + 0.6)];
  }
  destroyOrb(o, fx = true) {
    if (o.dead) return; o.dead = true; this.orbBB.set(o.hi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.orbBB.set(o.ci, 0, -200, 0, 0, 0, 0, 0, 0, 1);
    if (!fx) return; const G = this.G;
    if (o.boom) {                                                                // explota: daño por distancia al jugador
      G.fx.explosion(o.pos, o.boom / 3.6, { color: o.color, shake: 0.3 }); G.audio.play('boom', { pos: o.pos, vol: 0.9 }); G.fx.shockwave(o.pos.x, o.pos.z, o.boom, o.color, 0.45);
      const d = G.head.distanceTo(o.pos), ps = G.srcE; G.srcE = o.srcE; if (G.player.alive && d < o.boom + 0.3 && !o.reflected) G.player.hurt(o.dmg * clamp(1.2 - d / o.boom, 0.35, 1), o.pos); G.srcE = ps;
      G.physics.explode(o.pos, o.boom, o.reflected ? o.dmgE : 0, { big: false, playerScale: 0, wid: o.reflected ? 'sword' : undefined });
    } else if (o.style === 'bullet') { G.fx.sparks(o.pos, 6, { speed: 6, color: [1, 0.85, 0.4], size: 0.035, life: 0.3, grav: 9 }); G.fx.flare(o.pos, 0.45, [1, 0.8, 0.4], 0.07, 3); G.audio.play('orbHit', { pos: o.pos, vol: 0.5, pitch: 1.5 });
    } else if (o.style === 'slug') { G.fx.sparks(o.pos, 14, { speed: 8, color: o.color, size: 0.05, life: 0.45, grav: 3 }); G.fx.flare(o.pos, 1.5, o.color, 0.16, 3); G.fx.ring(o.pos, 0.2, 1.8, o.color, 0.3); G.audio.play('orbHit', { pos: o.pos, vol: 0.9, pitch: 0.7 });
    } else if (o.style === 'shard') { G.fx.sparks(o.pos, 12, { speed: 5, color: [0.9, 1, 1], size: 0.04, life: 0.5, grav: 6 }); G.fx.sparks(o.pos, 6, { speed: 4, color: o.color, size: 0.07, life: 0.5, grav: 5 }); G.audio.play('orbHit', { pos: o.pos, vol: 0.7, pitch: 1.3 });
    } else if (o.style === 'bolt') { G.fx.arc(o.pos, _v.set(o.pos.x + R.range(-1, 1), o.pos.y + R.range(-0.5, 1), o.pos.z + R.range(-1, 1)), 0.05, o.color, 0.9, 5, 0.2, 3); G.fx.sparks(o.pos, 9, { speed: 4, color: o.color, size: 0.05, life: 0.35, grav: 0 }); G.fx.flare(o.pos, 0.9, o.color, 0.1, 3); G.audio.play('orbHit', { pos: o.pos, vol: 0.7 });
    } else if (o.style === 'glob') { G.fx.puff(o.pos, 1.0, 0.8, [o.color[0] * 0.5, o.color[1] * 0.6, o.color[2] * 0.4], 0.2); G.fx.sparks(o.pos, 14, { speed: 4, color: o.color, size: 0.08, life: 0.7, grav: 10 }); G.audio.play('orbHit', { pos: o.pos, vol: 0.7, pitch: 0.6 });
    } else { G.fx.sparks(o.pos, 8, { speed: 3.5, color: o.color, size: 0.06, life: 0.4, grav: 0 }); G.fx.flare(o.pos, 0.7, o.color, 0.12, 0); G.audio.play('orbHit', { pos: o.pos, vol: 0.7 }); }
    if (o.onEnd) o.onEnd(o.pos);
  }

  // mina: explota cerca del jugador
  detonate(m) {
    const G = this.G; m.dead = true; this.remove(m); _v.set(m.group.position.x, 0.5, m.group.position.z);
    G.physics.explode(_v, 3.6, 40, { big: false, playerScale: 0 }); if (G.player.alive && G.head.distanceTo(_v) < 3.6) G.player.hurt(24 * clamp(1.3 - G.head.distanceTo(_v) / 3.6, 0.4, 1), _v);
    G.waves.onGone(m);
  }

  remove(e) {
    if (e.onDeath) e.onDeath(); if (e.auraIdx >= 0) { this.glow.set(e.auraIdx, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.glowFree.push(e.auraIdx); e.auraIdx = -1; }
    this.G.scene.remove(e.group); const i = this.list.indexOf(e); if (i >= 0) this.list.splice(i, 1);
  }
  clearAll() { for (const e of [...this.list]) this.remove(e); for (const o of this.orbs) this.destroyOrb(o, false); this.delayed.length = 0; this.eliteFx.update([], 0); }
  // un enemigo del enjambre (o cualquiera) desaparece sin dar puntos
  vanish(e) { if (e.dead) return; e.dead = true; const p = e.center(new THREE.Vector3()); this.G.fx.sparks(p, 12, { speed: 4, color: [0.6, 0.8, 1], size: 0.06, life: 0.5, grav: 2 }); this.G.fx.flare(p, 1.2, [0.6, 0.8, 1], 0.15, 3); this.remove(e); }

  // daño visible: con poca vida echan chispas; muy dañados, humo y brasas; al cruzar el 50% y el 25% sueltan piezas
  wearFx(e, dt) {
    const f = e.hp / e.maxHp; if (f >= 0.6 || !e.hittable || e.type === 'swarm') return;
    const G = this.G, k = G.fxK || 1, r = e.radius || 0.6, c = e.center(_t), plasma = e.type === 'medusa' || e.type === 'phantom', col = e.type === 'medusa' ? [0.55, 1, 0.35] : e.type === 'phantom' ? [0.6, 0.95, 1] : [1, 0.7, 0.3];
    const at = () => _s.set(c.x + R.range(-0.6, 0.6) * r, c.y + R.range(-0.3, 0.7) * r, c.z + R.range(-0.6, 0.6) * r);
    if (Math.random() < dt * (f < 0.3 ? 9 : 4) * k) G.fx.sparks(at(), f < 0.3 ? 4 : 2, { speed: 3.5, color: col, size: 0.045, life: 0.35, grav: plasma ? 2 : 9 });
    if (f < 0.3 && !plasma && Math.random() < dt * 3.2 * k) G.fx.puff(_s.set(c.x + R.range(-0.3, 0.3) * r, c.y + r * 0.8, c.z + R.range(-0.3, 0.3) * r), 0.5 + 0.5 * r, 1.2, [0.16, 0.16, 0.18], 1.0);
    if (f < 0.3 && Math.random() < dt * 5 * k) { const p = at(); G.fx.add.emit(p.x, p.y, p.z, R.range(-0.4, 0.4), R.range(0.8, 1.6), R.range(-0.4, 0.4), 0.6, 0.06, 0.01, col[0], col[1] * 0.8, col[2] * 0.5, 0.9, -0.5, 0.6, 1); }
    for (const [key, th, n] of [['wear1', 0.5, 3], ['wear2', 0.25, 5]]) if (!e[key] && f < th) {
      e[key] = 1; const p = at(); G.fx.sparks(p, 10, { speed: 6, color: col, size: 0.06, life: 0.5, grav: 8 });
      if (!plasma) { G.fx.chunks(p, n, 0.45 + 0.25 * r, [0.55, 0.5, 0.45]); G.audio.play('armor', { pos: p, vol: 0.45, pitch: 0.8 }); } else G.fx.ring(p, 0.2, 1.4 * r, col, 0.3);
    }
  }

  // IMPACTO: cada golpe inclina al robot hacia atrás (y de lado) con un resorte que lo hace tambalearse, lo empuja y, si es fuerte, lo frena un instante
  impact(e, dmg, point, info, crit) {
    if (!e.lean) return; const G = this.G, kd = info.kind;
    if (kd === 'flame' || kd === 'burn' || kd === 'acid' || kd === 'chain' || kd === 'web') return;          // el daño continuo no empuja
    const heavy = !!(info.melee || kd === 'prop' || kd === 'explosion' || info.burst || info.pulse);
    let s = clamp(dmg / Math.max(1, e.maxHp) * 3.5, 0.12, 1); if (heavy) s = Math.max(s, 0.6) * 1.4; if (crit) s *= 1.25;
    s *= (BIG.has(e.type) ? 0.35 : e.mini ? 0.5 : 1) * (G.settings.impact === 'suave' ? 0.5 : 1);
    let dx, dz; if (info.dir) { dx = info.dir.x; dz = info.dir.z; } else { const c = e.center(_t); dx = c.x - G.head.x; dz = c.z - G.head.z; }
    const l = Math.hypot(dx, dz); if (l < 1e-4) return; dx /= l; dz /= l;
    const ry = e.group.rotation.y, cr = Math.cos(ry), sr = Math.sin(ry), lx = dx * cr - dz * sr, lz = dx * sr + dz * cr;    // dirección del golpe vista desde el robot
    e._lv.x += lz * s * 7; e._lv.z -= lx * s * 7;
    if (!NOKB.has(e.type) && !e.stunImmune) { const k = s * (heavy ? 7 : 3.2), kb = e._kb; kb.x += dx * k; kb.z += dz * k; const m = Math.hypot(kb.x, kb.z); if (m > 7) { kb.x *= 7 / m; kb.z *= 7 / m; } }
    if (s > 0.45 && !e.mini) e._stag = Math.max(e._stag, 0.12 + 0.2 * s);
  }
  impactStep(e, dt) {
    if (dt <= 0) return; const L = e.lean, v = e._lv, kb = e._kb;
    v.x += (-95 * L.rotation.x - 10 * v.x) * dt; v.z += (-95 * L.rotation.z - 10 * v.z) * dt;                 // resorte amortiguado: oscila un poco y vuelve
    L.rotation.x = clamp(L.rotation.x + v.x * dt, -0.5, 0.5); L.rotation.z = clamp(L.rotation.z + v.z * dt, -0.5, 0.5);
    if (kb.x || kb.z) {
      const P = e.group.position, p = { x: P.x + kb.x * dt, z: P.z + kb.z * dt }; this.G.world.resolve(p, Math.min(e.radius || 0.5, 1.2)); P.x = p.x; P.z = p.z;
      const f = Math.exp(-7 * dt); kb.x *= f; kb.z *= f; if (Math.abs(kb.x) + Math.abs(kb.z) < 0.03) kb.x = kb.z = 0;
    }
  }
  // piezas que salen volando al morir, del color de cada máquina y hacia donde iba el golpe; un remate a la cabeza la lanza por los aires
  gibs(e, p, info) {
    const G = this.G, D = G.fx.debris, g = GIB[e.type] || {}, plasma = !!g.p, sc = Math.min(2.4, (e.group.scale.x || 1) * (e.mini ? 1.25 : 1)), big = BIG.has(e.type);
    const n = Math.max(2, Math.round((e.type === 'swarm' ? 3 : big ? 11 : 7) * (G.fxK || 1) * (G.settings.impact === 'suave' ? 0.6 : 1)));
    const m = g.m || [0.32, 0.33, 0.36], h = g.h || e.gateColor || [1, 0.6, 0.25], hot = [Math.min(2.2, h[0] * 1.7), Math.min(2.2, h[1] * 1.7), Math.min(2.2, h[2] * 1.7)];
    let dx = 0, dz = 0, push = 0; const d = info.dir;
    if (d) { const l = Math.hypot(d.x, d.z) || 1; dx = d.x / l; dz = d.z / l; push = info.melee || info.kind === 'prop' || info.burst ? 6 : 3.5; }
    for (let i = 0; i < n; i++) {
      const a = R.range(0, TAU), sp = R.range(1.5, 4.5), up = R.range(2.5, 6.5), sz = R.range(0.08, 0.2) * (0.75 + sc * 0.35) * (i === 0 ? 1.6 : 1), q = R.range(0.6, 1.3);
      const x = p.x + R.range(-0.3, 0.3) * sc, y = Math.max(0.2, p.y + R.range(-0.2, 0.4) * sc), z = p.z + R.range(-0.3, 0.3) * sc, vx = Math.cos(a) * sp + dx * push * q, vz = Math.sin(a) * sp + dz * push * q;
      if (plasma) D.emit(x, y, z, vx * 0.8, up * 0.8, vz * 0.8, sz * 0.7, [m[0] * 2, m[1] * 2, m[2] * 2], [m[0] * 0.25, m[1] * 0.25, m[2] * 0.25], R.range(0.7, 1.2), 1.0);
      else D.emit(x, y, z, vx, up, vz, sz, hot, m, R.range(1.6, 2.6), 0.35);
    }
    const head = info.weak || info.zone === 'head' || info.zone === 'core' || info.zone === 'lente' || info.zone === 'ojo';
    if (head && !plasma && e.type !== 'swarm') {
      let hs = null; for (const s of e.sph) if (s.zone === 'head' && (!hs || s.c.y > hs.c.y)) hs = s; const c = hs ? hs.c : _t.set(p.x, p.y + 0.4 * sc, p.z), r = hs ? Math.max(0.12, Math.min(0.45, hs.r * 0.8)) : 0.22 * sc;
      D.emit(c.x, c.y, c.z, dx * 4.5 + R.range(-1, 1), R.range(7, 9.5), dz * 4.5 + R.range(-1, 1), r, hot, [m[0] * 1.1, m[1] * 1.1, m[2] * 1.1], 2.8, 0.6);
      G.fx.sparks(c, 10, { speed: 5, color: h, size: 0.06, life: 0.5, grav: 6 });
    }
  }

  // enemigo vivo más cercano a un punto (para rayos en cadena, pulsos, compañero...)
  nearest(p, maxD = 20, filter = null, los = false) {
    let best = null, bd = maxD; const c = _t;
    for (const e of this.list) { if (e.dead || (e.spawnT && e.state === 'spawn') || (filter && !filter(e))) continue; e.center(c); const d = c.distanceTo(p); if (d < bd && (!los || this.G.world.raycast(p, _s.copy(c).sub(p).normalize(), d - 0.5) < 0)) { bd = d; best = e; } }
    return best;
  }

  // Rayo contra todas las esferas de impacto (enemigos y esferas de energía)
  // pad: radio extra de tolerancia (por defecto la ayuda de puntería normal); devuelve también c = centro de la esfera golpeada
  raycast(o, d, maxD, ignore, pad) {
    let best = null; const assist = pad !== undefined ? pad : this.G.renderer.xr.isPresenting ? 0.10 : 0.05;
    const test = (e, isOrb) => {
      if (e.dead || !e.hittable || (ignore && ignore.has(e)) || (isOrb && e.reflected)) return;
      for (const s of e.spheres()) {
        if (s.r <= 0) continue; const rx = s.c.x - o.x, ry = s.c.y - o.y, rz = s.c.z - o.z, t = rx * d.x + ry * d.y + rz * d.z; if (t < 0 || t > (best ? best.t : maxD)) continue;
        const cx = rx - d.x * t, cy = ry - d.y * t, cz = rz - d.z * t, rr = s.r + (isOrb ? 0.1 : assist);
        if (cx * cx + cy * cy + cz * cz < rr * rr) best = { e, t, zone: s.zone, mult: s.mult, weak: s.weak, part: s.part, c: s.c };
      }
    };
    for (const e of this.list) test(e, false); for (const q of this.orbs) test(q, true);
    return best;
  }

  /* daño */
  damage(e, amount, point, info = {}) {
    const G = this.G; if (e.dead) return;
    if (e.isOrb) { this.destroyOrb(e); G.score.add(10, point, ''); return; }
    let dmg = amount * (info.mult || 1);
    const crit = !!info.weak || info.zone === 'head' || info.zone === 'core' || info.zone === 'lente' || info.zone === 'ojo';
    if (crit && info.kind === 'bullet') dmg *= G.perks.crit;
    if (info.kind === 'bullet') dmg *= G.abilities.bulletMult(e);
    if (G.perks.hunter && (e.elite || e.mini)) dmg *= 1 + 0.35 * G.perks.hunter;             // 5.3: CAZADOR DE ÉLITES
    if (G.player.overT > 0 && (info.kind === 'bullet' || info.kind === 'melee')) dmg *= 1.3;          // 5.4: NÚCLEO DE SOBRECARGA
    if (G.perks.counter && G.player.counterT > 0 && info.kind === 'bullet') dmg *= 1.5;              // 5.4: CONTRAATAQUE
    if (G.perks.crio && info.kind === 'bullet') e.chillT = 2;                                        // 5.4: BALAS CRIOGÉNICAS
    if (info.kind === 'bullet' && !crit && G.mods && G.mods.has('precise')) dmg *= 0.45;             // 5.4: modificador PUNTERÍA
    if (G.player.adrOn && (info.kind === 'bullet' || info.kind === 'melee')) dmg *= 1.35;            // 5.4: ADRENALINA
    if (e.bubbleT > 0 && e.type !== 'boss') { dmg *= 0.4; if (Math.random() < 0.5) G.fx.sparks(point, 3, { speed: 3, color: [0.4, 0.9, 1], size: 0.05, life: 0.25, grav: 0 }); }   // 5.4: dentro de la cúpula del PROTECTOR
    dmg = e.filterDamage(dmg, info, point, crit);                           // escudos / partes de jefes
    if (dmg <= 0) { if (info.kind === 'bullet') G.ui.hitMarker(false, false, !!e._refl); e._refl = false; return; }   // 5.4: marca cian si rebotó en el ESPEJO
    if (!crit) dmg *= e.armor;
    e.lastHit = e.age;
    if (e.eSh > 0) {                                                                                  // élite BLINDADO: el escudo absorbe primero
      const a = Math.min(e.eSh, dmg); e.eSh -= a; dmg -= a; G.fx.sparks(point, 5, { speed: 4, color: [0.4, 0.75, 1], size: 0.05, life: 0.3, grav: 0 }); G.audio.play('shieldHit', { pos: point, vol: 0.6 });
      if (e.eSh <= 0) { G.fx.popup('¡ESCUDO ROTO!', _t.copy(point).add(_s.set(0, 0.4, 0)), '#7aa2ff', 0.9); G.fx.ring(point, 0.3, 2.2, [0.4, 0.75, 1], 0.4); }
      if (dmg <= 0) { if (info.kind === 'bullet') G.ui.hitMarker(false); e.setFlash(); return; }
    }
    if (G.stats) G.stats.dealtDmg(info.wid || info.kind, Math.min(dmg, Math.max(0, e.hp)));
    e.hp -= dmg; e.setFlash();
    if (info.kind === 'bullet') {
      if (e.hp > 0) G.abilities.afterHit(e);
      G.audio.play(crit ? 'headshot' : (e.armor < 0.6 && !crit ? 'armor' : 'hit'), { pos: point, vol: 0.8 }); G.fx.sparks(point, crit ? 9 : 5, { speed: 4, color: crit ? [1, 0.95, 0.5] : [1, 0.6, 0.3], dir: info.dir ? _v.copy(info.dir).negate() : null, spread: 0.8, life: 0.3, size: 0.05 });
      G.input.haptic(info.hand === undefined ? 1 : info.hand, 0.2, 20); if (crit) { G.player.stats.headshots++; G.progress.onCrit(); G.fx.popup(Math.round(dmg) + '', _t.copy(point).add(_s.set(0, 0.25, 0)), '#ffe36a', 0.8); }
      G.ui.hitMarker(false, crit);
    } else if (info.kind === 'prop') { G.fx.sparks(point, 12, { speed: 5, color: [1, 0.7, 0.3], life: 0.4, size: 0.06 }); G.fx.popup(Math.round(dmg) + '', _t.copy(point).add(_s.set(0, 0.3, 0)), '#ffb86a', 0.9); G.ui.hitMarker(false); }
    else if (info.kind === 'ability') { G.fx.popup(Math.round(dmg) + '', _t.copy(point).add(_s.set(0, 0.3, 0)), info.color || '#8fe9ff', 0.7); }
    if (crit && info.kind === 'bullet') { G.input.haptic(info.hand === undefined ? 1 : info.hand, 0.55, 45); if (G.hitStop) G.hitStop(e.hp <= 0 ? 0.075 : info.melee || dmg >= e.maxHp * 0.2 ? 0.055 : 0.04); }   // micro pausa en golpes críticos
    else if (info.melee && G.hitStop) G.hitStop(0.035);
    if (e.hp > 0) this.impact(e, dmg, point, info, crit);
    if (e.hp <= 0) { if (e.preDeath && e.preDeath()) e.hp = Math.max(1, e.hp); else this.kill(e, info, point); }          // preDeath: el Fénix se vuelve huevo en vez de morir
    else if (e.type === 'boss') G.ui.bossBar(true, e);
  }
  // daño continuo (fuego): sin chispas ni sonidos; los jefes con escudo no lo reciben
  damageDot(e, dmg) {
    if (e.dead || !e.hittable) return; if (e.type === 'boss') { if (e.shieldsUp && e.shieldsUp()) return; dmg *= 0.3; }
    if (this.G.stats) this.G.stats.dealtDmg('burn', Math.min(dmg, Math.max(0, e.hp))); e.hp -= dmg; if (e.hp <= 0) { if (e.preDeath && e.preDeath()) e.hp = Math.max(1, e.hp); else this.kill(e, { kind: 'burn' }, e.center(_t)); } else if (e.type === 'boss') this.G.ui.bossBar(true, e);
  }

  kill(e, info, point) {
    const G = this.G; if (e.dead) return; e.dead = true; const p = e.center(new THREE.Vector3());
    const big = BIG.has(e.type);
    if (e.type === 'boss') { const bc = e.deathColor || [0.85, 0.6, 1]; G.cine = 1.7; G.timeScale = 0.25; G.fx.beam(p.x, p.y, p.z, p.x, p.y + 90, p.z, 1.4, bc, 1.3, 1); G.fx.shockwave(p.x, p.z, 18, bc, 1.0); for (let i = 0; i < 7; i++) setTimeout(() => G.fx.explosion(_w.set(p.x + R.range(-2, 2), p.y + R.range(-1.5, 1.5), p.z + R.range(-2, 2)), 1.25, { shake: 0.6 }), i * 170); G.fx.explosion(p, 2.4, { shake: 1 });   /* 5.3: menos fogonazo (antes la pantalla quedaba en blanco) */ G.audio.play('bigBoom', { vol: 1 }); if (e.bossDeath) e.bossDeath(p); }
    else if (e.deathFx) e.deathFx(p);
    else G.fx.explosion(p, e.type === 'mine' ? 0.9 : 1.5, { shake: big ? 0.35 : 0.12 });
    // 5.2: la última baja de la oleada en cámara lenta breve (como en las películas); se salta con impacto SUAVE o en la demo rápida
    if (e.type !== 'boss' && G.waves.phase === 'fight' && G.state === 'playing' && !(G.cine > 0) && !G.demoFast && G.settings.impact !== 'suave' && !G.tutorial.on && G.waves.queue.length === 0 && !G.events.pending() && !this.list.some((o) => !o.dead && o.type !== 'turret')) {
      G.cine = G.renderer.xr.isPresenting ? 0.55 : 0.8; G.timeScale = G.renderer.xr.isPresenting ? 0.5 : 0.3; G.fx.shockwave(p.x, p.z, 6, [0.5, 0.9, 1], 0.5); G.audio.play('charge', { dur: 0.5, vol: 0.45, pitch: 0.6 });
    }
    G.audio.play(big ? 'boom' : 'kill', { pos: p, vol: 1 }); if (e.deathFx && !big) G.audio.play('shatter', { pos: p, vol: 0.6 });
    if (!e.deathFx && e.type !== 'boss') G.fx.sparks(p, big ? 36 : 20, { speed: 7, color: [1, 0.6, 0.25], size: 0.08, life: 0.9, grav: 9 });
    if (e.type !== 'boss') this.gibs(e, p, info || {});
    this.kills++; this.killsByType[e.type] = (this.killsByType[e.type] || 0) + 1;
    const head = !!(info && (info.weak || info.zone === 'head' || info.zone === 'core' || info.zone === 'lente' || info.zone === 'ojo'));
    if (info && info.kind !== 'chain') { G.stats.kill(e, info.wid); G.progress.onKill(e, info, info.wid); } if (e.type === 'boss') { const t0 = G.stats._boss.get(e); G.stats.bossDown(e); if (G.ui.bossOutro && !e.noOutro) G.ui.bossOutro(e, t0 !== undefined ? G.rtime - t0 : null); }
    G.score.kill(e, p, info || {}, head);
    G.pickups.drop(e, p); if ((e.elite && (G.perks.loot || Math.random() < 0.3)) || e.mini) G.pickups.spawn('core', p); if (e.elite && G.perks.loot) G.pickups.spawn('health', p); G.player.energy = Math.min(100, G.player.energy + (e.type === 'boss' ? 40 : 4));   // 5.4: núcleo de sobrecarga de los élites
    if (e.weak && G.events && G.events.cur === 'blitz') G.score.add(50, null, '', true);                    // RELÁMPAGO: bono por baja
    if (e.elite === 'twin' && G.state === 'playing') for (const sd of [-1, 1]) {                      // 5.4: élite DUPLICADOR: se parte en dos copias más chicas
      const c = this.spawn(e.type, 0, { at: { x: p.x + sd * 0.9, z: p.z + sd * 0.4 }, weak: true, quiet: true }); if (!c) continue;
      c.group.scale.multiplyScalar(0.72); if (c.S) c.S *= 0.72; c.cy *= 0.72; c.radius *= 0.72; c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * 0.45)); c.score = Math.round(c.score * 0.4); c.state = 'go'; c.t = 1;
      G.fx.sparks(p, 12, { speed: 4, color: [1, 0.55, 0.85], size: 0.06, life: 0.5, grav: 3 });
    }
    if (G.srcE && G.srcE.label === 'Reacción en cadena' && e.type !== 'boss') {                        // 5.4: bajas en cadena seguidas: aviso y bono
      this.chainN = G.time - (this.chainLast || -9) < 1.6 ? (this.chainN || 1) + 1 : 2; this.chainLast = G.time;
      G.fx.popup('¡CADENA ×' + this.chainN + '!', _t.copy(p).add(_s.set(0, 0.9, 0)), '#ffb43a', 0.8 + Math.min(this.chainN, 6) * 0.08); G.score.add(40 * this.chainN, null, '', true);
    }
    if (e.elite === 'volatile') {                                                                     // élite EXPLOSIVO: estalla un instante después
      const q = new THREE.Vector3(p.x, 0.5, p.z); G.fx.mark(q.x, q.z, 4.4, 0.75, [1, 0.45, 0.12]); G.audio.play('charge', { pos: q, dur: 0.7, vol: 0.8, pitch: 1.4 });
      this.delayed.push({ t: 0.75, fn: () => { const ps = G.srcE; G.srcE = { type: e.type, label: 'Élite explosivo' }; G.physics.explode(q, 4.4, 60, { big: true, playerScale: 1.0 }); G.srcE = ps; } });
    } else if (G.mods && G.mods.has('chain') && e.type !== 'boss' && !e.isOrb && e.type !== 'mine' && G.time - (this.chainT || -9) > 0.15) {   // 5.4: REACCIÓN EN CADENA (como mucho ~6 por segundo)
      this.chainT = G.time; const q = new THREE.Vector3(p.x, 0.5, p.z), r = e.mini ? 4.8 : 3.6; G.fx.mark(q.x, q.z, r, 0.5, [1, 0.6, 0.15]);
      this.delayed.push({ t: 0.5, fn: () => { const ps = G.srcE; G.srcE = { type: e.type, label: 'Reacción en cadena' }; G.physics.explode(q, r, e.mini ? 80 : 65, { big: !!e.mini, playerScale: 0.4 }); G.srcE = ps; } });
    }
    G.abilities.onKill(e, p, info || {});
    this.remove(e); G.waves.onGone(e);
    if (e.type === 'boss' && !this.list.some((o) => o.type === 'boss' && !o.dead)) {     // al caer el (último) jefe, las máquinas restantes se destruyen en cadena
      for (const o of this.orbs) this.destroyOrb(o, false);
      for (const o of [...this.list]) if (!o.dead) this.kill(o, { kind: 'chain' }, o.center(new THREE.Vector3()));
    }
  }


  // aspecto de cada proyectil enemigo: cada familia de enemigos dispara algo distinto (no solo esferas de luz)
  drawOrb(o, dt) {
    const G = this.G, st = G.fx.streaks, c = o.color, spd = o.vel.length() || 1, nx = o.vel.x / spd, ny = o.vel.y / spd, nz = o.vel.z / spd, P = o.pos, r = o.r, T = G.time;
    const bb = (hs, hr, hg, hb, ha, cs) => { this.orbBB.set(o.hi, P.x, P.y, P.z, hs, hr, hg, hb, ha, 0, 0, 0); this.orbBB.set(o.ci, P.x, P.y, P.z, cs, 1, 1, 1, 1, 1, 0, 0); };
    switch (o.style) {
      case 'bullet': {                                                         // bala trazadora: estela fina muy larga, punta blanca, chispa de color
        const tl = Math.min(3.6, 0.1 * spd);
        st.add(P.x - nx * tl, P.y - ny * tl, P.z - nz * tl, P.x, P.y, P.z, r * 0.32, c[0], c[1] * 0.85, c[2] * 0.5, 0.85, 0, 2.2);
        st.add(P.x - nx * 0.7, P.y - ny * 0.7, P.z - nz * 0.7, P.x, P.y, P.z, r * 0.16, 1, 1, 0.9, 1, 1);
        bb(r * 2.8, c[0], c[1], c[2], 0.55, r * 0.9); break;
      }
      case 'slug': {                                                           // proyectil hipersónico del francotirador: rayo largo blanco-azulado y onda de choque
        const tl = Math.min(7, 0.14 * spd);
        st.add(P.x - nx * tl, P.y - ny * tl, P.z - nz * tl, P.x, P.y, P.z, 0.05, c[0], c[1], c[2], 0.7, 0, 3);
        st.add(P.x - nx * tl * 0.5, P.y - ny * tl * 0.5, P.z - nz * tl * 0.5, P.x, P.y, P.z, 0.018, 1, 1, 1, 1, 1);
        if (Math.random() < dt * 40) G.fx.ring(P, 0.15, 0.9, c, 0.18);
        bb(r * 4.2, c[0], c[1], c[2], 0.8, r * 1.4); break;
      }
      case 'rocket': {                                                         // cohete: cuerpo claro, chorro de fuego y estela de humo
        st.add(P.x - nx * 0.55, P.y - ny * 0.55, P.z - nz * 0.55, P.x + nx * 0.15, P.y + ny * 0.15, P.z + nz * 0.15, r * 0.5, 0.95, 0.95, 1, 1, 1);
        const fl = 1.5 + 0.7 * Math.random(); st.add(P.x - nx * (0.5 + fl), P.y - ny * (0.5 + fl), P.z - nz * (0.5 + fl), P.x - nx * 0.45, P.y - ny * 0.45, P.z - nz * 0.45, r * 0.8, 1, 0.5, 0.12, 0.95, 0, 1.4);
        if (Math.random() < dt * 55) G.fx.smoke.emit(P.x - nx * 0.6, P.y - ny * 0.6, P.z - nz * 0.6, R.range(-0.3, 0.3), R.range(0.1, 0.5), R.range(-0.3, 0.3), 1.1, 0.18, 0.7, 0.5, 0.5, 0.52, 0.5, 0, 1.0, 0);
        if (Math.random() < dt * 30) G.fx.add.emit(P.x - nx * 0.7, P.y - ny * 0.7, P.z - nz * 0.7, -nx * 3 + R.range(-1, 1), -ny * 3 + R.range(-1, 1), -nz * 3 + R.range(-1, 1), 0.3, 0.1, 0.02, 1, 0.6, 0.2, 1, 0, 1.5, 1);
        bb(r * 4.6, 1, 0.5, 0.15, 0.7, r * 1.1); break;
      }
      case 'grenade': {                                                        // granada de mortero: bola oscura que gira, luz roja parpadeante y humo
        if (Math.random() < dt * 40) G.fx.puff(P, 0.7, 1.4, [0.2, 0.2, 0.22], 0.3);
        st.add(P.x - nx * 0.9, P.y - ny * 0.9, P.z - nz * 0.9, P.x, P.y, P.z, r * 0.35, 1, 0.45, 0.1, 0.55, 0, 1.6);
        const bl = Math.sin(T * 14 + o.ph) > 0 ? 1 : 0.25; bb(r * 3.4 * bl + r, c[0], c[1] * 0.7, c[2] * 0.7, 0.8 * bl, r * 0.55); break;
      }
      case 'bolt': {                                                           // descarga eléctrica: cadena de arcos que cambia cada cuadro
        const L = 2.4; let ax = P.x, ay = P.y, az = P.z;
        for (let i = 1; i <= 4; i++) { const t = i * L / 4, j = 0.22 * (i < 4 ? 1 : 0.4), bx = P.x - nx * t + R.range(-j, j), by = P.y - ny * t + R.range(-j, j), bz = P.z - nz * t + R.range(-j, j); st.add(ax, ay, az, bx, by, bz, r * 0.32, c[0], c[1], c[2], 0.95, 1); st.add(ax, ay, az, bx, by, bz, r * 0.11, 1, 1, 1, 1, 1); ax = bx; ay = by; az = bz; }
        if (Math.random() < dt * 16) G.fx.sparks(P, 1, { speed: 2, color: c, size: 0.04, life: 0.2, grav: 0 });
        bb(r * 5.2, c[0], c[1], c[2], 0.75, r * 1.2); break;
      }
      case 'shard': {                                                          // esquirla de cristal: punta que gira sobre su eje y destellos
        const ux = -nz, uz = nx, ul = Math.hypot(ux, uz) || 1, u1x = ux / ul, u1z = uz / ul, u2x = ny * u1z, u2y = nz * u1x - nx * u1z, u2z = -ny * u1x, a = T * 16 + o.ph, ca = Math.cos(a), sa = Math.sin(a), sx = u1x * ca + u2x * sa, sy = u2y * sa, sz = u1z * ca + u2z * sa, h = r * 2.4;
        st.add(P.x - nx * h, P.y - ny * h, P.z - nz * h, P.x + nx * h * 1.4, P.y + ny * h * 1.4, P.z + nz * h * 1.4, r * 0.55, c[0], c[1], c[2], 1, 1);
        st.add(P.x - sx * h * 0.6, P.y - sy * h * 0.6, P.z - sz * h * 0.6, P.x + sx * h * 0.6, P.y + sy * h * 0.6, P.z + sz * h * 0.6, r * 0.3, 1, 1, 1, 0.9, 1);
        st.add(P.x - nx * 1.6, P.y - ny * 1.6, P.z - nz * 1.6, P.x, P.y, P.z, r * 0.3, c[0], c[1], c[2], 0.5, 0, 1.8);
        bb(r * 3.2, c[0], c[1], c[2], 0.5, r * 0.9); break;
      }
      case 'glob': {                                                           // baba ácida: masa que ondula y suelta gotas
        const w = 1 + 0.18 * Math.sin(T * 22 + o.ph);
        if (Math.random() < dt * 30) G.fx.add.emit(P.x + R.range(-0.1, 0.1), P.y, P.z + R.range(-0.1, 0.1), R.range(-0.4, 0.4), R.range(0, 0.6), R.range(-0.4, 0.4), 0.55, r * 0.5, r * 0.15, c[0], c[1], c[2], 0.9, 9, 0.6, 0);
        st.add(P.x - nx * 0.9, P.y - ny * 0.9, P.z - nz * 0.9, P.x, P.y, P.z, r * 0.7, c[0] * 0.7, c[1], c[2] * 0.5, 0.6, 2, 1.4);
        bb(r * 4.0 * w, c[0], c[1], c[2], 0.7, r * 1.1 * w); break;
      }
      default: {                                                               // plasma (esfera de energía)
        const k = 0.85 + 0.15 * Math.sin(T * 18 + o.hi), tl = Math.min(2.4, 0.13 * spd);
        st.add(P.x - nx * tl, P.y - ny * tl, P.z - nz * tl, P.x, P.y, P.z, r * 0.7, c[0], c[1], c[2], 0.9, 0, 1.6);
        bb(r * 5.2 * k, c[0], c[1], c[2], 0.9, r * 2.0);
      }
    }
  }

  update(dt, gdt) {
    const G = this.G;
    for (const e of [...this.list]) {
      if (e.dead) continue;
      try {                                                                                                // un enemigo con un error se retira; la partida sigue
      const P = e.group.position, px = P.x, py = P.y, pz = P.z; G.srcE = e;
      if (e.burn > 0) { e.burn -= gdt; this.damageDot(e, e.burnDps * gdt); if (e.dead) continue; if (Math.random() < gdt * 14) { const c = e.center(_t); G.fx.add.emit(c.x + R.range(-0.4, 0.4) * e.radius, c.y + R.range(-0.2, 0.5) * e.radius, c.z + R.range(-0.4, 0.4) * e.radius, 0, 1.4, 0, 0.5, 0.14, 0.02, 1, 0.45, 0.1, 0.8, -0.4, 1, 1); } }
      const k = (e.elite === 'swift' ? 1.4 : 1) * (G.mods && G.mods.has('fast') ? 1.35 : 1);                                                          // élite VELOZ: todo más rápido
      const sk = e._stag > 0 ? 0.3 : 1; if (e._stag > 0) e._stag -= gdt;                                    // tambaleo: un golpe fuerte lo frena un instante
      if (e.stun > 0 && e.type !== 'brute' && !e.stunImmune) { e.stun -= gdt; e.update(0); } else e.update(gdt * k * sk);
      if (e.lean && !e.dead) this.impactStep(e, gdt);
      if (e.bubbleT > 0) e.bubbleT -= gdt;
      if (!e.isOrb && e.type !== 'boss' && !e.dead && G.state === 'playing' && G.settings.backWarn !== false && (e.backT = (e.backT || 0) - gdt) <= 0) {   // 5.4: aviso ámbar si una máquina se te acerca por la espalda (a menos de 4.5 m)
        const dx = P.x - G.head.x, dz = P.z - G.head.z, d = Math.hypot(dx, dz); e.backT = 0.35;
        if (d < 4.5 && d > 0.3 && !e.cloaked) { G.camera.getWorldDirection(_t); if ((dx * _t.x + dz * _t.z) / (d * (Math.hypot(_t.x, _t.z) || 1)) < -0.25) { G.ui.damageFrom(P, true, 4); e.backT = 1.3; } }
      }
      if (e.chillT > 0) { e.chillT -= gdt; if (Math.random() < gdt * 6) { const c = e.center(_t); G.fx.sparks(c.set(c.x + R.range(-0.4, 0.4) * e.radius, c.y + R.range(-0.4, 0.4), c.z + R.range(-0.4, 0.4) * e.radius), 1, { speed: 0.5, color: [0.7, 0.95, 1], size: 0.05, life: 0.6, grav: -0.3 }); } }
      if (e.elite === 'shock' || e.elite === 'frost' || e.elite === 'giant' || e.elite === 'stealth') eliteTick(G, e, gdt);
      if (e.elite === 'regen' && !e.dead && e.hp < e.maxHp && e.age - (e.lastHit || -9) > (e.type === 'boss' ? 3 : 1.6)) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.type === 'boss' ? 0.008 : 0.04) * gdt); /* un jefe élite regenera más lento: se esconde, vuela o se entierra */ if (Math.random() < gdt * 10) { const c = e.center(_t); G.fx.add.emit(c.x + R.range(-0.5, 0.5), c.y, c.z + R.range(-0.5, 0.5), 0, 1.2, 0, 0.6, 0.12, 0.02, 0.3, 1, 0.5, 0.9, -0.3, 1, 1); } }
      if (e.dead) continue;
      if (gdt > 1e-5 && e.type !== 'boss') { e.idleFx(gdt); this.wearFx(e, gdt); }
      if (gdt > 1e-5) { e.vw.x += ((P.x - px) / gdt - e.vw.x) * 0.35; e.vw.y += ((P.y - py) / gdt - e.vw.y) * 0.35; e.vw.z += ((P.z - pz) / gdt - e.vw.z) * 0.35; }   // velocidad real: sirve para que las balas "lleven ventaja"
      } catch (err) { this.fail(e, err); }
    }
    // esferas de energía
    for (const o of this.orbs) {
      if (o.dead) continue; try { this.orbStep(o, gdt); } catch (err) { if (G.report) G.report('proyectil', err); try { this.destroyOrb(o, false); } catch (e2) { o.dead = true; } }
    }
    G.srcE = null;
    for (let i = this.delayed.length - 1; i >= 0; i--) { const d = this.delayed[i]; d.t -= gdt; if (d.t <= 0) { this.delayed.splice(i, 1); try { d.fn(); } catch (err) { if (G.report) G.report('ataque retrasado', err); } } }
    this.eliteFx.update(this.list, G.time); this.glow.update(G.time); this.orbBB.update(G.time);
  }
  // un enemigo que lanzó un error: se avisa en la consola y se quita (sin puntos) para que no vuelva a fallar cada cuadro
  fail(e, err) {
    const G = this.G; if (G.report) G.report('enemigo ' + (e.type || '?'), err); else console.warn(err);
    try { if (e.type === 'boss' || e.mini) { e.hp = 0; this.kill(e, {}, e.center(new THREE.Vector3())); } else this.vanish(e); } catch (e2) { try { e.dead = true; this.remove(e); } catch (e3) { e.dead = true; const k = this.list.indexOf(e); if (k >= 0) this.list.splice(k, 1); } }
  }
  reflectHit(o) {
    for (const e of this.list) {
      if (e.dead || !e.hittable) continue;
      for (const sph of e.spheres()) {
        if (sph.r <= 0) continue; const rr = sph.r + o.r + 0.08; if (sph.c.distanceToSquared(o.pos) > rr * rr) continue;
        const G = this.G, p = o.pos.clone();
        if (o.boom) { this.destroyOrb(o); return true; }
        G.stats.hit('sword'); this.damage(e, o.dmgE, p, { kind: 'bullet', zone: sph.zone, mult: sph.mult, weak: sph.weak, part: sph.part, dir: o.vel.clone().normalize(), hand: o.rHand, wid: 'sword' });
        G.fx.sparks(p, 10, { speed: 5, color: o.color, size: 0.06, life: 0.4, grav: 4 }); G.fx.flare(p, 1.1, o.color, 0.12, 3); this.destroyOrb(o, false); return true;
      }
    }
    return false;
  }
  orbStep(o, gdt) {
    const G = this.G; {
      const step = gdt;
      if (o.grav) o.vel.y -= o.grav * GRAV.k * step;
      if (o.seek > 0 && G.player.alive) { const sp0 = o.vel.length() || 1; _t.copy(G.head); _t.y -= 0.45; _t.sub(o.pos).normalize(); o.vel.addScaledVector(_t, o.seek * sp0 * step).setLength(sp0); }     // teledirigida: gira hacia el jugador
      _v.copy(o.vel).multiplyScalar(step); const len = _v.length();
      if (len > 1e-5) { _w.copy(_v).normalize(); const hit = G.world.raycast(o.pos, _w, len + o.r, this._ro || (this._ro = {})); if (hit >= 0) { o.pos.addScaledVector(_w, Math.max(0, hit - o.r)); this.destroyOrb(o); return; } }
      o.pos.add(_v); o.life -= gdt; if (o.life <= 0 || o.pos.y < 0.05) { this.destroyOrb(o, o.pos.y < 0.05 || !!o.boom); return; }
      // esfera desviada por la espada: ahora golpea enemigos
      if (o.reflected) { if (this.reflectHit(o)) return; this.drawOrb(o, gdt); return; }
      // golpe al jugador
      if (G.state === 'playing' && G.player.alive) {                    // cápsula vertical: cabeza + torso
        G.srcE = o.srcE;
        const hy = clamp(o.pos.y, G.head.y - 0.75, G.head.y), dx = o.pos.x - G.head.x, dy = o.pos.y - hy, dz = o.pos.z - G.head.z, rr = 0.28 + o.r;
        if (dx * dx + dy * dy + dz * dz < rr * rr) { if (o.boom) { this.destroyOrb(o); return; } G.player.hurt(o.dmg, o.pos); this.destroyOrb(o); return; }
      }
      this.drawOrb(o, gdt);
    }
  }
}
