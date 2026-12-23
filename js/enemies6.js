// enemies6.js — enemigos nuevos de la versión 5.4:
//   BOMBARDERO (oleada 10) ala voladora a 6 m de altura: hace pasadas en línea recta sobre ti soltando bombas
//                          (cada una marca su círculo en el piso). Al terminar la pasada da la vuelta. Punto débil: la bodega de bombas.
//   PROTECTOR  (oleada 12) trípode con una antena de plato: proyecta una cúpula; las máquinas que están dentro reciben
//                          60 % menos daño (se ve un rayo cian hacia cada una). Derríbalo primero: el plato es su punto débil.
//   IMÁN       (oleada 13) robot pesado con un electroimán en herradura: se carga y te jala hacia él unos segundos;
//                          si terminas pegado, golpea el piso. Corre de lado o usa el impulso para zafarte.
// Mismo estilo que el resto: geometría fusionada con la paleta compartida (pocas llamadas de dibujo).
import * as THREE from 'three';
import { clamp, R, TAU } from './util.js';
import { Enemy, merge, bx, cy, sp, tor, cn, mirror, ring, lazy, hpScale, rod } from './enemybase.js';
import { CFG } from './config.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const HP = Math.PI / 2;

const geos = lazy(() => {
  const g = {};
  // BOMBARDERO: ala delta gris con franjas naranjas, dos turbinas con escape caliente, ojo rojo y bodega con bombas amarillas
  g.bomber = merge([
    bx(0.5, 0.3, 1.7, 'metalDark', 0, 0, 0), cn(0.25, 0.5, 'metalMid', 0, 0, -1.1, -HP, 0, 0, 10), sp(0.1, 'eyeRed', 0, 0.06, -1.2, 1, 0.7, 1, 8),
    ...mirror([bx(1.7, 0.08, 0.9, 'metalMid', 0.95, 0, 0.25, 0, -0.35, 0), bx(1.2, 0.085, 0.12, 'orange', 0.8, 0.005, 0.02, 0, -0.35, 0), bx(0.08, 0.32, 0.4, 'metalDark', 1.75, 0.14, 0.6),
      cy(0.17, 0.2, 0.7, 'metalLight', 0.55, -0.05, 0.4, HP, 0, 0, 12), cy(0.12, 0.12, 0.06, 'hot', 0.55, -0.05, 0.77, HP, 0, 0, 12), sp(0.05, 'eyeRed', 1.78, 0.32, 0.62, 1, 1, 1, 6)]),
    bx(0.42, 0.14, 0.8, 'black', 0, -0.2, 0.05), ...[-0.25, 0, 0.25].map((z) => sp(0.1, 'yellow', 0, -0.28, z, 1, 1, 1.5, 8)), bx(0.3, 0.05, 0.05, 'amber', 0, -0.22, -0.38),
    bx(0.06, 0.4, 0.5, 'metalDark', 0, 0.3, 0.6), bx(0.065, 0.1, 0.3, 'orange', 0, 0.42, 0.62),
  ]);
  // PROTECTOR: tres patas, cuerpo hexagonal, mástil con antena de plato (punto débil) y anillos cian
  g.warden = merge([
    ...ring(3, (i, a) => rod(Math.cos(a) * 0.25, 1.0, Math.sin(a) * 0.25, Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, 0.07, 0.05, 'metalMid', 6)),
    ...ring(3, (i, a) => sp(0.1, 'rubber', Math.cos(a) * 0.85, 0.06, Math.sin(a) * 0.85, 1, 0.6, 1, 8)),
    cy(0.5, 0.55, 0.45, 'metalDark', 0, 1.15, 0, 0, 0, 0, 6), tor(0.52, 0.04, 'eyeCyan', 0, 1.32, 0, HP, 0, 0, 24), bx(0.3, 0.12, 0.06, 'eyeCyan', 0, 1.18, -0.5),
    cy(0.05, 0.06, 0.8, 'metalLight', 0, 1.75, 0, 0, 0, 0, 8), tor(0.12, 0.03, 'metalMid', 0, 1.8, 0, HP, 0, 0, 12), ...mirror([bx(0.06, 0.3, 0.3, 'white', 0.52, 1.15, 0)]),
  ]);
  g.dish = merge([cy(0.46, 0.1, 0.2, 'metalLight', 0, 0, 0, 0, 0, 0, 18), cy(0.36, 0.36, 0.05, 'metalDark', 0, 0.1, 0, 0, 0, 0, 18), cn(0.04, 0.4, 'metalMid', 0, 0.3, 0, 0, 0, 0, 6),
    sp(0.11, 'eyeCyan', 0, 0.52, 0, 1, 1, 1, 10)]);
  // IMÁN: cuerpo de tanque rojo y gris, orugas, cabina y el electroimán en herradura (polo rojo y polo azul); núcleo amarillo entre los polos
  g.magnet = merge([
    bx(1.2, 0.7, 1.4, 'metalDark', 0, 0.6, 0), bx(1.24, 0.1, 1.44, 'red', 0, 0.98, 0), ...mirror([bx(0.26, 0.42, 1.6, 'rubber', 0.66, 0.24, 0), ...[-0.55, -0.18, 0.18, 0.55].map((z) => cy(0.16, 0.16, 0.28, 'metalMid', 0.66, 0.22, z, 0, 0, HP, 10))]),
    bx(0.8, 0.45, 0.6, 'metalMid', 0, 1.2, 0.3), bx(0.5, 0.12, 0.04, 'eyeRed', 0, 1.25, -0.02), cy(0.08, 0.08, 0.5, 'metalLight', 0.3, 1.6, 0.4, 0, 0, 0, 8),
    ...[-0.25, 0, 0.25].map((x) => bx(0.12, 0.08, 0.6, 'yellow', x, 1.46, 0.3)),
  ]);
  g.horseshoe = merge([
    [new THREE.TorusGeometry(0.55, 0.16, 8, 20, Math.PI), 'red', 0, 0, 0, 0, 0, 0], ...mirror([cy(0.16, 0.16, 0.45, 'red', 0.55, -0.22, 0, 0, 0, 0, 12), cy(0.17, 0.17, 0.12, 'metalLight', 0.55, -0.5, 0, 0, 0, 0, 12)]),
    cy(0.17, 0.17, 0.13, 'blue', -0.55, -0.5, 0, 0, 0, 0, 12), sp(0.17, 'gold', 0, -0.05, 0, 1, 1, 1, 12), bx(0.4, 0.2, 0.2, 'metalDark', 0, 0.62, 0),
  ]);
  return g;
});
export const warm6 = () => geos();
export const bomberGeo = () => geos().bomber;                                   // 5.4: también lo usan los aviones del evento BOMBARDEO

/* ───────────────────────── BOMBARDERO ───────────────────────── */
class Bomber extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'bomber'); const gm = geos(); this.gateColor = [1, 0.55, 0.2]; this.wave = wave;
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.bomber, this.body);
    this.maxHp = this.hp = Math.round(95 * hpScale(wave, 0.1)); this.score = 300; this.cy = 6; this.radius = 1.2; this.armor = 0.9;
    this.defs = [{ x: 0, y: 6, z: 0, r: 1.0, zone: 'armor' }, { x: 0.95, y: 6, z: 0.2, r: 0.6, zone: 'armor' }, { x: -0.95, y: 6, z: 0.2, r: 0.6, zone: 'armor' }, { x: 0, y: 5.75, z: 0.05, r: 0.32, mult: 2.2, zone: 'bodega', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.body.position.y = 6;
    this.hd = Math.atan2(-g.outX, -g.outZ); this.st = 'turn'; this.spd = 6.5 + Math.min(wave, 30) * 0.05; this.bombT = 0; this.passed = 0; this.roll = 0;
  }
  update(dt) {
    const G = this.G, P = this.group.position, H = G.head, play = G.state === 'playing' && G.player.alive; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.6) this.state = 'go';
    const dx = H.x - P.x, dz = H.z - P.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, dz), ARR = CFG.ARENA_R - 3;
    let turn = 0;
    if (this.st === 'turn') {                                                                       // da la vuelta hacia ti y prepara la pasada
      const df = ((want - this.hd + Math.PI * 3) % TAU) - Math.PI; turn = clamp(df, -1, 1) * 1.5; this.hd += turn * dt;
      if (Math.abs(df) < 0.12 && d > 9) { this.st = 'run'; this.passed = 0; G.audio.play('dash', { pos: P, vol: 0.7, pitch: 0.6 }); }
    } else {
      const fx = Math.sin(this.hd), fz = Math.cos(this.hd), along = dx * fx + dz * fz;                // along < 0: ya te pasó
      if (along < -12 || Math.hypot(P.x, P.z) > ARR) { this.st = 'turn'; }
      this.bombT -= dt;
      if (play && this.state !== 'spawn' && this.bombT <= 0 && Math.abs(along) < 9 && Math.abs(dx * fz - dz * fx) < 5) {           // suelta bombas cuando va encima de tu línea
        this.bombT = this.bombGap || 0.42; const T = 0.95, tx = P.x + fx * this.spd * T * 0.9, tz = P.z + fz * this.spd * T * 0.9, k = this.group.scale.y;
        this.M.shell(_v.set(P.x, P.y + this.body.position.y * k - 0.25 * k, P.z), tx, tz, T, 13 + Math.min(this.wave, 30) * 0.2, 1.6, [1, 0.55, 0.15], { r: 0.22, markColor: [1, 0.45, 0.1] }); if (this.onBomb) this.onBomb(tx, tz, fx, fz);
        G.audio.play('throw', { pos: P, vol: 0.5, pitch: 0.7 });
        if (!G._bomberTip) { G._bomberTip = 1; G.ui.hint('¡BOMBARDERO! Pasa encima de ti soltando bombas: muévete de lado, fuera de su línea. Su bodega de abajo es el punto débil', 4); }
      }
    }
    if (Math.hypot(P.x, P.z) > ARR + 2) { const toC = Math.atan2(-P.x, -P.z), df = ((toC - this.hd + Math.PI * 3) % TAU) - Math.PI; this.hd += clamp(df, -1, 1) * 2 * dt; }
    P.x += Math.sin(this.hd) * this.spd * dt; P.z += Math.cos(this.hd) * this.spd * dt;
    this.group.rotation.y = this.hd + Math.PI; this.roll += (clamp(-turn * 0.5, -0.6, 0.6) - this.roll) * Math.min(1, dt * 3);
    this.body.rotation.z = this.roll; this.body.position.y = 6 + Math.sin(this.age * 1.3 + this.seed) * 0.2;
    if (Math.random() < dt * 20) for (const s of [-1, 1]) { _v.set(s * 0.55, this.body.position.y - 0.05, 0.85).applyMatrix4(this.group.matrixWorld); G.fx.add.emit(_v.x, _v.y, _v.z, 0, 0, 0, 0.25, 0.2, 0.05, 1, 0.55, 0.2, 0.8, 0, 0, 0); }
    this.tickFlash(dt);
  }
  deathFx(p) {
    const G = this.G; G.fx.explosion(p, 1.8, { color: [1, 0.55, 0.2], shake: 0.35 }); G.fx.chunks(_w.copy(p), 10, 0.8, [0.35, 0.37, 0.42]);
    const P = this.group.position, k = this.group.scale.y; this.M.shell(_v.set(P.x, P.y + this.body.position.y * k, P.z), P.x + Math.sin(this.hd) * 3, P.z + Math.cos(this.hd) * 3, 1.0, 10, 2.2, [1, 0.45, 0.1], { r: 0.4, markColor: [1, 0.45, 0.1] });   // cae en llamas
  }
}

/* ───────────────────────── PROTECTOR ───────────────────────── */
const domeGeo = lazy(() => new THREE.SphereGeometry(1, 28, 16, 0, TAU, 0, Math.PI / 2));
class Warden extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'warden'); const gm = geos(); this.gateColor = [0.35, 0.9, 1]; this.wave = wave;
    this.addMesh(gm.warden); this.dish = new THREE.Group(); this.dish.position.y = 2.2; this.group.add(this.dish); this.addMesh(gm.dish, this.dish);
    this.maxHp = this.hp = Math.round(150 * hpScale(wave, 0.1)); this.score = 340; this.cy = 1.3; this.radius = 0.85; this.armor = 0.9; this.R = 6.5;
    this.defs = [{ x: 0, y: 1.15, z: 0, r: 0.62, zone: 'armor' }, { x: 0, y: 0.5, z: 0, r: 0.6, zone: 'armor' }, { x: 0, y: 2.3, z: 0, r: 0.42, mult: 2.4, zone: 'plato', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.spd = 2.2; this.dir = R.sign(); this.on = 0; this.prot = [];
    this.dome = new THREE.Mesh(domeGeo(), new THREE.MeshBasicMaterial({ color: 0x46e0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.dome.scale.setScalar(this.R); this.dome.renderOrder = 6; this.group.add(this.dome);
  }
  update(dt) {
    const G = this.G, P = this.group.position, H = G.head; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.6) this.state = 'go';
    // se queda detrás de sus aliados: busca el centro de las máquinas cercanas y se acomoda a 12 m de ti
    let ax = 0, az = 0, n = 0; for (const e of this.M.list) { if (e === this || e.dead || e.type === 'boss' || e.isOrb) continue; const q = e.group.position, dd = Math.hypot(q.x - P.x, q.z - P.z); if (dd < 16) { ax += q.x; az += q.z; n++; } }
    const dx = H.x - P.x, dz = H.z - P.z, d = Math.hypot(dx, dz) || 1;
    let mx = -dz / d * this.dir * 0.4, mz = dx / d * this.dir * 0.4; const k = d > 13 ? 1 : d < 10 ? -1 : 0; mx += dx / d * k; mz += dz / d * k;
    if (n) { const cx = ax / n - P.x, cz = az / n - P.z, cl = Math.hypot(cx, cz); if (cl > 2.5) { mx += cx / cl * 0.7; mz += cz / cl * 0.7; } }
    if (this.state !== 'spawn') this.slide(dt, mx, mz, this.spd, 0.85); this.faceTo(H, 2, dt);
    this.dish.rotation.y += dt * 1.6; this.dish.rotation.x = Math.sin(this.age * 1.2) * 0.15;
    // cúpula: protege a las máquinas que están dentro (60 % menos daño); se ve un rayo hacia cada una
    this.on = Math.min(1, this.on + dt * (this.state === 'spawn' ? 0 : 1.5)); this.dome.material.opacity = 0.05 + 0.03 * Math.sin(this.age * 3) * this.on; this.dome.visible = this.on > 0.05;
    const str = G.fx.streaks, ox = P.x, oy = 2.75, oz = P.z; this.prot.length = 0;
    if (this.on > 0.5) for (const e of this.M.list) {
      if (e === this || e.dead || e.isOrb || e.type === 'warden') continue; const q = e.group.position; if (Math.hypot(q.x - ox, q.z - oz) > this.R) continue;
      e.bubbleT = 0.25; this.prot.push(e); const c = e.center(_v); str.add(ox, oy, oz, c.x, c.y, c.z, 0.03, 0.3, 0.9, 1, 0.55 + 0.25 * Math.sin(this.age * 9 + e.seed), 1, 2.0);
    }
    if (this.prot.length && !G._wardenTip) { G._wardenTip = 1; G.ui.hint('¡PROTECTOR! Las máquinas dentro de su cúpula cian reciben mucho menos daño: derríbalo primero (su plato es el punto débil)', 4.2); }
    this.setGlow(ox, oy, oz, 0.8 + 0.2 * Math.sin(this.age * 5), [0.3, 0.9, 1], 0.32);
    this.tickFlash(dt);
  }
  deathFx(p) { const G = this.G, P = this.group.position; G.fx.explosion(p, 1.5, { color: [0.3, 0.9, 1], shake: 0.3 }); G.fx.ring(_v.set(P.x, 0.3, P.z), 1, this.R, [0.35, 0.9, 1], 0.5); G.fx.sparks(p, 26, { speed: 7, color: [0.5, 0.95, 1], size: 0.06, life: 0.7, grav: 5 }); }
  onDeath() { this.hideGlow(); this.dome.visible = false; for (const e of this.prot) e.bubbleT = 0; this.dome.material.dispose(); }
}

/* ───────────────────────── IMÁN ───────────────────────── */
class Magnet extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'magnet'); const gm = geos(); this.gateColor = [1, 0.3, 0.3]; this.wave = wave;
    this.addMesh(gm.magnet); this.arm = new THREE.Group(); this.arm.position.set(0, 1.85, -0.35); this.group.add(this.arm); const ai = new THREE.Group(); ai.rotation.x = HP; ai.position.z = -0.1; this.arm.add(ai); this.addMesh(gm.horseshoe, ai);   // los polos apuntan hacia ti
    this.maxHp = this.hp = Math.round(175 * hpScale(wave, 0.1)); this.score = 360; this.cy = 1.2; this.radius = 1.0; this.armor = 0.8;
    this.defs = [{ x: 0, y: 0.7, z: 0, r: 0.85, zone: 'armor' }, { x: 0, y: 1.3, z: 0.3, r: 0.5, zone: 'armor' }, { x: 0, y: 1.85, z: -0.45, r: 0.3, mult: 2.3, zone: 'nucleo', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.spd = 1.6; this.cd = R.range(3.5, 5); this.st = 'walk'; this.st_t = 0; this.slamR = 4.2; this.pullK = 1;
  }
  update(dt) {
    const G = this.G, P = this.group.position, H = G.head, pl = G.player, play = G.state === 'playing' && pl.alive; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.6) this.state = 'go';
    const dx = H.x - P.x, dz = H.z - P.z, d = Math.hypot(dx, dz) || 1; this.faceTo(H, 1.6, dt); this.st_t -= dt;
    const cxx = P.x, cyy = 1.75, czz = P.z, red = [1, 0.3, 0.25], blue = [0.3, 0.6, 1];
    if (this.st === 'walk') {
      if (this.state !== 'spawn') { const k = d > 11 ? 1 : d < 7 ? -0.6 : 0; this.slide(dt, dx / d * k, dz / d * k, this.spd, 1.0); }
      this.arm.rotation.x = Math.sin(this.age * 1.5) * 0.1; this.cd -= dt; this.setGlow(cxx, cyy, czz, 0.6, [1, 0.85, 0.3], 0.25);
      if (this.cd <= 0 && play && d < 18 && this.state !== 'spawn') { this.st = 'charge'; this.st_t = 1.0; G.audio.play('charge', { pos: P, dur: 1, vol: 0.8, pitch: 0.6 }); }
    } else if (this.st === 'charge') {                                                                  // aviso: chispas rojas y azules entre los polos
      this.arm.rotation.x = -0.35 * (1 - this.st_t); this.setGlow(cxx, cyy, czz, 0.8 + (1 - this.st_t) * 1.4, [1, 0.5, 0.5], 0.5);
      if (Math.random() < dt * 25) G.fx.arc(_v.set(cxx - 0.5, 1.85, czz).addScaledVector(this.fwd(), 0.9), _w.set(cxx + 0.5, 1.85, czz).addScaledVector(this.fwd(), 0.9), 0.03, Math.random() < 0.5 ? red : blue, 0.9, 4, 0.2, R.int(0, 99));
      if (this.st_t <= 0) { this.st = 'pull'; this.st_t = 1.7; if (!G._magnetTip) { G._magnetTip = 1; G.ui.hint('¡IMÁN! Te está jalando: corre de lado o usa el impulso para zafarte antes de que golpee el piso', 4); } }
    } else if (this.st === 'pull') {                                                                    // te jala hacia él y dibuja las líneas del campo
      const f = play && pl.dashT <= 0 && d > 3.4 && d < 22 ? (3.4 + Math.min(this.wave, 30) * 0.04) * this.pullK * (G.perks.soles ? 0.6 : 1) : 0; if (this.onPull) this.onPull(dt);
      if (f) { pl.vel.x -= dx / d * f * 14 * dt * 0.5; pl.vel.z -= dz / d * f * 14 * dt * 0.5; }
      const str = G.fx.streaks; for (let i = 0; i < 3; i++) { const u = ((this.age * 1.6 + i / 3) % 1), x = H.x - dx * u, z = H.z - dz * u; str.add(x, 1.2 + Math.sin(u * Math.PI) * 0.8, z, x - dx / d * 0.9, 1.2 + Math.sin(u * Math.PI) * 0.8, z - dz / d * 0.9, 0.04, i & 1 ? 0.35 : 1, i & 1 ? 0.6 : 0.3, i & 1 ? 1 : 0.3, 0.7, 1, 2.0); }
      this.arm.rotation.x = -0.35; this.setGlow(cxx, cyy, czz, 2 + Math.sin(this.age * 20) * 0.3, [1, 0.6, 0.5], 0.55);
      if (this.st_t <= 0) { this.st = 'slam'; this.st_t = 0.5; }
    } else if (this.st === 'slam') {
      this.arm.rotation.x = -0.35 + (1 - this.st_t / 0.5) * 0.9;
      if (this.st_t <= 0) {
        G.fx.shockwave(P.x, P.z, this.slamR, [1, 0.45, 0.3], 0.6); G.fx.puff(_v.set(P.x, 0.2, P.z - 0.8), 2.5, 2, [0.3, 0.27, 0.25], 0.6); G.audio.play('rumble', { pos: P, vol: 1 });
        if (play && d < this.slamR && pl.iframes <= 0) { G.srcE = this; pl.hurt(16 + Math.min(this.wave, 30) * 0.3, P); G.srcE = null; pl.nudge(_v.set(P.x, H.y, P.z), 6); }
        this.st = 'walk'; this.cd = R.range(6, 8) / (1 + 0.01 * this.wave);
      }
    }
    this.tickFlash(dt);
  }
  fwd() { const a = this.group.rotation.y; return _u.set(-Math.sin(a), 0, -Math.cos(a)); }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.7, { color: [1, 0.45, 0.3], shake: 0.35 }); G.fx.chunks(_w.copy(p), 10, 0.8, [0.5, 0.2, 0.2]); G.fx.sparks(p, 24, { speed: 7, color: [0.4, 0.6, 1], size: 0.06, life: 0.6, grav: 6 }); }
  onDeath() { this.hideGlow(); }
}

export const EXTRA6 = { bomber: Bomber, warden: Warden, magnet: Magnet };
