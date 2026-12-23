// enemies4.js — enemigos nuevos de la versión 4.8:
//   DIVISOR    (oleada 13) gota de metal líquido: al caer se parte en dos más pequeñas (y éstas en dos más).
//   INGENIERO  (oleada 14) robot con mochila de herramientas: corre a un punto libre y arma una torreta; luego te dispara.
//   MIMO       (oleada 10) parece una caja de madera más del patio; si te acercas (o le disparas) saca patas y te muerde.
//   BLANCO     (galería de tiro) diana que se mueve; no ataca.
// Mismo estilo que el resto: geometría fusionada con la paleta compartida y pocas llamadas de dibujo.
import * as THREE from 'three';
import { clamp, damp, R, TAU } from './util.js';
import { Enemy, merge, bx, cy, sp, tor, cn, mirror, lazy, hpScale, rod } from './enemybase.js';
import { CFG } from './config.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const HP = Math.PI / 2;

const geos = lazy(() => {
  const g = {};
  g.split = merge([
    sp(0.62, 'chrome', 0, 0.62, 0, 1, 0.85, 1, 14), sp(0.36, 'toxic', 0, 0.74, -0.32, 1, 0.8, 0.7, 10), ...mirror([sp(0.08, 'eyeRed', 0.16, 0.86, -0.6, 1, 1, 0.6, 6)]),
    tor(0.5, 0.05, 'toxic', 0, 0.42, 0, HP, 0, 0, 16), ...[0, 1, 2, 3, 4].map((i) => sp(0.14, 'chrome', Math.cos(i * 1.26) * 0.5, 0.2, Math.sin(i * 1.26) * 0.5, 1, 0.6, 1, 6)),
  ]);
  g.eng = merge([
    bx(0.6, 0.7, 0.42, 'yellow', 0, 1.15, 0), bx(0.62, 0.08, 0.44, 'black', 0, 1.0, 0), sp(0.24, 'metalMid', 0, 1.7, 0, 1, 0.9, 1, 10), bx(0.34, 0.1, 0.06, 'eyeCyan', 0, 1.72, -0.21),
    cy(0.26, 0.26, 0.08, 'orange', 0, 1.9, 0, 0, 0, 0, 12), bx(0.5, 0.6, 0.3, 'metalDark', 0, 1.2, 0.34), bx(0.12, 0.5, 0.1, 'orange', 0.2, 1.62, 0.42),
    ...mirror([rod(0.36, 1.4, 0, 0.42, 0.95, -0.25, 0.07, 0.06, 'metalMid', 5), rod(0.16, 0.8, 0, 0.2, 0.05, 0, 0.09, 0.08, 'metalDark', 5), bx(0.2, 0.08, 0.32, 'rubber', 0.2, 0.04, -0.05)]),
    cy(0.04, 0.04, 0.4, 'metalLight', 0.42, 0.85, -0.45, HP, 0, 0, 6),
    // 5.3: casco con lámpara, chaleco con franjas reflejantes, cinturón de herramientas, tanques de soldar con manguera, hombreras y rodilleras
    sp(0.27, 'yellow', 0, 1.8, 0, 1, 0.62, 1, 12), cy(0.33, 0.33, 0.03, 'yellow', 0, 1.78, -0.02, 0, 0, 0, 14), sp(0.055, 'amber', 0, 1.86, -0.27, 1, 1, 0.6, 8), bx(0.1, 0.06, 0.04, 'metalDark', 0, 1.86, -0.24),
    bx(0.62, 0.05, 0.01, 'white', 0, 1.32, -0.215), bx(0.62, 0.05, 0.01, 'white', 0, 1.12, -0.215), bx(0.05, 0.62, 0.01, 'white', 0.17, 1.15, -0.216), bx(0.05, 0.62, 0.01, 'white', -0.17, 1.15, -0.216),
    bx(0.66, 0.09, 0.47, 'khaki', 0, 0.86, 0), bx(0.1, 0.14, 0.08, 'khaki', -0.26, 0.78, -0.2), bx(0.03, 0.2, 0.03, 'metalLight', 0.24, 0.76, -0.24), bx(0.09, 0.04, 0.04, 'metalLight', 0.24, 0.67, -0.24),
    ...[-0.12, 0.12].flatMap((x) => [cy(0.09, 0.09, 0.5, 'red', x, 1.22, 0.56, 0, 0, 0, 10), sp(0.09, 'red', x, 1.47, 0.56, 1, 0.6, 1, 8), cy(0.03, 0.03, 0.06, 'metalLight', x, 1.53, 0.56, 0, 0, 0, 6)]),
    rod(0.12, 1.5, 0.56, 0.4, 0.95, -0.3, 0.022, 0.022, 'rubber', 5), cy(0.012, 0.012, 0.3, 'metalLight', -0.22, 1.66, 0.42, 0, 0, 0, 4), sp(0.03, 'lime', -0.22, 1.82, 0.42, 1, 1, 1, 6),
    ...mirror([bx(0.18, 0.1, 0.24, 'orange', 0.36, 1.47, 0, 0, 0, -0.3), bx(0.12, 0.1, 0.06, 'orange', 0.2, 0.42, -0.1)]), sp(0.05, 'amber', 0.42, 0.85, -0.67, 1, 1, 1, 8),
  ]);
  // 5.3: el mimo se disfraza mejor: tablas claras como las cajas de las arenas, refuerzos en X, esquinas de metal y una etiqueta de envío
  g.crate = merge([
    bx(1.1, 0.95, 1.1, 'gold', 0, 0.55, 0), ...[-0.4, 0.4].map((x) => bx(0.12, 0.98, 1.13, 'wood', x, 0.55, 0)), bx(1.13, 0.12, 1.13, 'wood', 0, 0.98, 0), bx(1.13, 0.12, 1.13, 'wood', 0, 0.12, 0),
    ...[[0, -0.565, 0], [0, 0.565, 0], [0.565, 0, HP], [-0.565, 0, HP]].flatMap(([x, z, r]) => [bx(0.1, 1.05, 0.02, 'wood', x, 0.55, z, 0, r, 0.72), bx(0.1, 1.05, 0.02, 'wood', x, 0.55, z, 0, r, -0.72)]),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => bx(0.14, 0.98, 0.14, 'metalMid', sx * 0.52, 0.55, sz * 0.52))),
    bx(0.34, 0.2, 0.02, 'white', 0.22, 0.75, -0.575), bx(0.26, 0.03, 0.01, 'black', 0.22, 0.78, -0.586), bx(0.18, 0.03, 0.01, 'black', 0.2, 0.71, -0.586),
  ]);
  g.teeth = merge([...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => cn(0.06, 0.18, 'bone', x, 0.0, -0.55, Math.PI, 0, 0, 4)), ...mirror([sp(0.09, 'eyeRed', 0.25, 0.25, -0.57, 1, 1, 0.5, 6)])]);
  g.legs = merge([...[-1, 1].flatMap((s) => [-0.35, 0.35].map((z) => rod(s * 0.5, 0.25, z, s * 0.85, -0.25, z * 1.4, 0.06, 0.04, 'metalDark', 4)))]);
  g.target = merge([
    cy(0.55, 0.55, 0.08, 'white', 0, 1.5, 0, HP, 0, 0, 20), cy(0.42, 0.42, 0.09, 'red', 0, 1.5, 0, HP, 0, 0, 20), cy(0.28, 0.28, 0.1, 'white', 0, 1.5, 0, HP, 0, 0, 18), cy(0.14, 0.14, 0.11, 'red', 0, 1.5, 0, HP, 0, 0, 14),
    cy(0.04, 0.05, 1.0, 'metalLight', 0, 0.5, 0.05, 0, 0, 0, 6), bx(0.5, 0.06, 0.3, 'metalDark', 0, 0.03, 0.05),
  ]);
  return g;
});
export const warm4 = () => geos();

/* DIVISOR: se arrastra hacia ti dando saltitos y al morir se parte */
class Splitter extends Enemy {
  constructor(M, gate, wave, opts = {}) {
    super(M, 'splitter'); const gm = geos(); this.gen = opts.gen || 0; this.S = [1.25, 0.85, 0.55][this.gen] || 0.55; this.group.scale.setScalar(this.S); this.gateColor = [0.35, 1, 0.55];
    this.body = this.addMesh(gm.split); this.maxHp = this.hp = Math.round([70, 30, 12][this.gen] * hpScale(wave, 0.08)); this.score = [160, 80, 40][this.gen];
    this.cy = 0.6 * this.S; this.radius = 0.6 * this.S; this.hittable = true;
    this.defs = [{ x: 0, y: 0.62, z: 0, r: 0.62, zone: 'body' }, { x: 0, y: 0.74, z: -0.32, r: 0.3, mult: 1.8, zone: 'core', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.hop = R.range(0, TAU); this.bite = 0; this.speed = [3.4, 4.6, 6][this.gen] + wave * 0.05;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.t += dt; if (this.state === 'spawn' && this.t > 0.4) this.state = 'go';
    this.hop += dt * (5 + this.gen * 2); const h = Math.abs(Math.sin(this.hop)); this.body.position.y = h * 0.35; this.body.scale.set(1 + (1 - h) * 0.15, 0.85 + h * 0.25, 1 + (1 - h) * 0.15);
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz); this.slide(dt, dx, dz, d > 1.3 ? this.speed * (0.4 + h) : 0, this.radius); this.faceTo(head, 6, dt);
    this.bite -= dt; if (d < 1.6 && this.bite <= 0 && G.state === 'playing' && G.player.alive) { this.bite = 1.1; G.player.hurt([9, 6, 4][this.gen], P); G.audio.play('hit', { pos: P, vol: 0.6, pitch: 0.7 }); }
    this.setGlow(P.x, P.y + 0.75 * this.S, P.z, 0.7 * this.S, [0.35, 1, 0.55], 0.25 + 0.1 * h); this.tickFlash(dt);
  }
  deathFx(p) {
    const G = this.G, M = this.M; G.fx.sparks(p, 16, { speed: 5, color: [0.4, 1, 0.6], size: 0.07, life: 0.6, grav: 9 }); G.fx.ring(p, 0.3, 2.2, [0.35, 1, 0.55], 0.4);
    if (this.gen < 2 && M.list.length < 24 && G.state === 'playing') {
      const x = p.x, z = p.z, gen = this.gen + 1;
      M.delayed.push({ t: 0.05, fn: () => { for (let i = 0; i < 2; i++) { const a = R.range(0, TAU); M.spawn('splitter', 0, { gen, quiet: true, at: { x: x + Math.cos(a) * 0.9, z: z + Math.sin(a) * 0.9 } }); } } });
      if (!G._splitTip) { G._splitTip = 1; G.ui.hint('El DIVISOR se parte al caer: acaba también con los pedazos', 3.5); }
    }
  }
  onDeath() { this.hideGlow(); }
}

/* INGENIERO: arma una torreta en un punto libre y después te dispara clavos de plasma */
class Engineer extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'engineer'); const gm = geos(); this.gateColor = [1, 0.7, 0.2]; this.wave = wave; this.S = 1.1; this.group.scale.setScalar(this.S); this.addMesh(gm.eng);
    this.maxHp = this.hp = Math.round(95 * hpScale(wave, 0.1)); this.score = 260; this.cy = 1.1 * this.S; this.radius = 0.55; this.hittable = true;
    this.defs = [{ x: 0, y: 1.15, z: 0, r: 0.5, zone: 'body' }, { x: 0, y: 1.7, z: 0, r: 0.26, mult: 2, zone: 'head', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.st = 'go'; this.built = false; this.cd = 2;
    const a = Math.atan2(g.outZ, g.outX) + R.range(-0.6, 0.6), r = R.range(9, CFG.ARENA_R * 0.55); this.spot = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.t += dt; if (this.state === 'spawn' && this.t > 0.4) this.state = 'go';
    if (this.st === 'go') {
      const dx = this.spot.x - P.x, dz = this.spot.z - P.z, d = Math.hypot(dx, dz); this.slide(dt, dx, dz, 5.2, 0.55); this.faceTo(this.spot, 8, dt);
      if (d < 1.2 || this.t > 9) { this.st = 'build'; this.t = 0; G.audio.play('charge', { pos: P, dur: 1.6, vol: 0.6 }); }
    } else if (this.st === 'build') {                                   // 1.6 s soldando: si lo derribas antes, no hay torreta
      if (Math.random() < dt * 30) G.fx.sparks(_w.set(P.x + R.range(-0.4, 0.4), 0.3, P.z + R.range(-0.4, 0.4)), 3, { speed: 3, color: [1, 0.8, 0.4], size: 0.04, life: 0.3, grav: 9 });
      this.setGlow(P.x, 0.4, P.z, 0.9, [1, 0.75, 0.3], 0.4 + 0.3 * Math.sin(this.age * 30));
      if (this.t > 1.6) {
        this.hideGlow(); this.st = 'fight'; this.built = true;
        const n = this.M.list.filter((o) => o.type === 'turret' && !o.dead).length;
        if (n < 4) { _t.set(P.x + 1.6, 0, P.z); G.world.resolve(_t, 0.8); this.M.spawn('turret', 0, { x: _t.x, z: _t.z }); if (!G._engTip) { G._engTip = 1; G.ui.hint('Un INGENIERO armó una torreta: derríbalo antes de que termine la siguiente', 3.5); } }
      }
    } else {
      const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz); this.faceTo(head, 6, dt); this.slide(dt, -dz, dx, d < 7 ? -3 : 2.4, 0.55);
      this.cd -= dt; if (this.cd <= 0 && G.state === 'playing' && d < 30) {
        this.cd = R.range(1.6, 2.6); _w.set(P.x, P.y + 1.4 * this.S, P.z); _v.copy(head).sub(_w).normalize(); this.M.orb(_w, _v, 13 + this.wave * 0.2, 7 + this.wave * 0.35, [1, 0.7, 0.2], 0.13, { style: 'bolt' }); G.audio.play('orb', { pos: P, vol: 0.6, pitch: 1.3 });
      }
      if (this.age > 18 && !this.second) { this.second = true; this.st = 'go'; this.t = 0; const a = R.range(0, TAU), r = R.range(8, CFG.ARENA_R * 0.5); this.spot.set(Math.cos(a) * r, 0, Math.sin(a) * r); }
    }
    this.tickFlash(dt);
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 0.9, { color: [1, 0.7, 0.25], shake: 0.12 }); G.fx.sparks(p, 16, { speed: 6, color: [1, 0.8, 0.3], size: 0.06, life: 0.6, grav: 9 }); }
  onDeath() { this.hideGlow(); }
}

/* MIMO: caja de madera quieta; despierta cuando te acercas o le disparas */
class Mimic extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'mimic'); const gm = geos(); this.gateColor = [0.9, 0.6, 0.3]; this.wave = wave; this.addMesh(gm.crate);
    this.lid = new THREE.Group(); this.lid.position.set(0, 0.62, 0); this.group.add(this.lid); this.teeth = this.addMesh(gm.teeth, this.lid, false); this.teeth.visible = false;
    this.legs = this.addMesh(gm.legs, this.group, false); this.legs.visible = false;
    this.maxHp = this.hp = Math.round(110 * hpScale(wave, 0.1)); this.score = 280; this.cy = 0.55; this.radius = 0.75; this.hittable = true;
    this.defs = [{ x: 0, y: 0.55, z: 0, r: 0.72, zone: 'body' }, { x: 0, y: 0.75, z: -0.5, r: 0.28, mult: 2, zone: 'core', weak: true }];
    const a = R.range(0, TAU), r = R.range(8, CFG.ARENA_R * 0.6); const p = { x: Math.cos(a) * r, z: Math.sin(a) * r }; M.G.world.resolve(p, 0.9);
    this.group.position.set(p.x, 0, p.z); this.group.rotation.y = R.range(0, TAU); this.st = 'sleep'; this.bite = 0; this.jump = 0; this.vy = 0;
  }
  filterDamage(dmg) { if (this.st === 'sleep') this.wake(); return dmg; }
  wake() {
    if (this.st !== 'sleep') return; const G = this.G, P = this.group.position; this.st = 'hunt'; this.teeth.visible = this.legs.visible = true; P.y = 0.35;
    G.audio.play('lock', { pos: P, vol: 1, pitch: 0.6 }); G.fx.puff(_w.set(P.x, 0.4, P.z), 1.2, 1, [0.45, 0.35, 0.25], 0.6);
    if (!G._mimicTip) { G._mimicTip = 1; G.ui.hint('¡Esa caja era un MIMO! Dispárale a la boca', 3); }
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.t += dt; if (this.state === 'spawn') this.state = 'go';
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz);
    if (this.st === 'sleep') { if (d < 5.5 && G.state === 'playing') this.wake(); this.tickFlash(dt); return; }
    this.faceTo(head, 7, dt); const open = 0.35 + 0.35 * Math.max(0, Math.sin(this.age * 9)); this.lid.rotation.x = -open; this.legs.rotation.y = Math.sin(this.age * 14) * 0.2;
    this.jump -= dt; if (this.jump <= 0 && d < 9 && P.y <= 0.36) { this.jump = R.range(1.2, 1.8); this.vy = 6; G.audio.play('dash', { pos: P, vol: 0.6, pitch: 0.8 }); }
    if (this.vy || P.y > 0.35) { this.vy -= 18 * dt; P.y = Math.max(0.35, P.y + this.vy * dt); if (P.y <= 0.35) this.vy = 0; }
    this.slide(dt, dx, dz, d > 1.4 ? (P.y > 0.4 ? 8 : 4.2) : 0, 0.75);
    this.bite -= dt; if (d < 1.8 && this.bite <= 0 && G.state === 'playing' && G.player.alive) { this.bite = 0.9; G.player.hurt(11 + this.wave * 0.3, P); G.audio.play('armor', { pos: P, vol: 0.8, pitch: 0.6 }); }
    this.setGlow(P.x, P.y + 0.8, P.z, 0.6, [1, 0.25, 0.2], 0.3); this.tickFlash(dt);
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 0.8, { color: [1, 0.55, 0.25], shake: 0.12 }); G.fx.sparks(p, 20, { speed: 6, color: [0.75, 0.5, 0.3], size: 0.08, life: 0.8, grav: 12 }); }
  onDeath() { this.hideGlow(); }
}

/* BLANCO de la galería de tiro: va y viene sobre un riel; cae de un tiro (el centro vale más) */
class Target extends Enemy {
  constructor(M, gate, wave, opts = {}) {
    super(M, 'target'); const gm = geos(); this.addMesh(gm.target); this.maxHp = this.hp = 1; this.score = 0; this.cy = 1.5; this.radius = 0.5; this.hittable = true; this.armor = 1;
    this.defs = [{ x: 0, y: 1.5, z: 0, r: 0.55, zone: 'body' }, { x: 0, y: 1.5, z: 0, r: 0.16, mult: 2, zone: 'core', weak: true }];
    const at = opts.at || { x: 0, z: -10 }; this.base = new THREE.Vector3(at.x, opts.y || 0, at.z); this.span = opts.span || 0; this.spd = opts.speed || 1; this.ph = R.range(0, TAU); this.life = opts.life || 0;
    this.ax = opts.ax !== undefined ? opts.ax : 1; this.az = opts.az || 0; this.group.position.copy(this.base);
  }
  update(dt) {
    const G = this.G, P = this.group.position; this.age += dt; this.state = 'go';
    const s = Math.sin(this.ph + this.age * this.spd) * this.span; P.set(this.base.x + this.ax * s, this.base.y + (this.span ? 0 : Math.max(0, Math.sin(this.age * 2) * 0)), this.base.z + this.az * s);
    this.faceTo(G.head, 20, dt); const up = clamp(this.age * 4, 0, 1); this.group.scale.set(1, up, 1);
    if (this.life && this.age > this.life) { this.expired = true; this.M.vanish(this); if (G.gallery) G.gallery.miss(); return; }
    this.tickFlash(dt);
  }
  filterDamage(dmg, info, point, crit) { if (crit) this.crit = true; return dmg; }
  onDeath() { if (!this.expired && this.G.gallery) this.G.gallery.hit(this); }
  deathFx(p) { const G = this.G; G.fx.sparks(p, 14, { speed: 5, color: [1, 0.9, 0.6], size: 0.06, life: 0.5, grav: 9 }); G.fx.ring(p, 0.2, 1.6, [1, 0.85, 0.4], 0.3); }
}

export const EXTRA4 = { splitter: Splitter, engineer: Engineer, mimic: Mimic, target: Target };
