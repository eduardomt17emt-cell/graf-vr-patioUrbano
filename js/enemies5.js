// enemies5.js — enemigos nuevos de la versión 5.3:
//   TOPO      (oleada 7)  excavadora con taladro: se entierra, viaja bajo tierra (un montículo de tierra te sigue),
//                         marca un círculo naranja donde vas a estar y sale disparada hacia arriba. Al salir queda expuesta.
//   TEJEDORA  (oleada 9)  araña mecánica que guarda distancia y te lanza telarañas en arco: si te pegan o pisas la red,
//                         caminas a la mitad de velocidad. La red dura unos segundos en el piso.
//   PULSAR    (oleada 15) esfera flotante con dos anillos: se carga y suelta un pulso electromagnético (anillo que crece por el piso).
//                         Si te alcanza, te quita escudo y recalienta tus armas. Se cruza con impulso o alejándose.
// Mismo estilo que el resto: geometría fusionada con la paleta compartida (pocas llamadas de dibujo).
import * as THREE from 'three';
import { clamp, damp, R, TAU } from './util.js';
import { Enemy, merge, bx, cy, sp, tor, cn, oc, mirror, ring, lazy, hpScale, rod } from './enemybase.js';
import { CFG } from './config.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const HP = Math.PI / 2;
const AR = () => CFG.ARENA_R - 2;

const geos = lazy(() => {
  const g = {};
  // TOPO: cuerpo de excavadora amarillo y óxido, orugas, faros, motor de la espalda (punto débil) y taladro aparte (gira)
  g.mole = merge([
    bx(0.9, 0.62, 1.2, 'yellow', 0, 0.56, 0), bx(0.94, 0.08, 1.24, 'black', 0, 0.86, 0), bx(0.7, 0.2, 0.9, 'rust', 0, 0.97, 0.05),
    ...mirror([bx(0.2, 0.36, 1.36, 'rubber', 0.52, 0.24, 0), ...[-0.5, -0.17, 0.17, 0.5].map((z) => cy(0.15, 0.15, 0.22, 'metalMid', 0.52, 0.22, z, 0, 0, HP, 10)),
      bx(0.06, 0.1, 0.1, 'amber', 0.32, 0.74, -0.61), bx(0.04, 0.42, 0.04, 'black', 0.47, 0.56, -0.55)]),
    bx(0.6, 0.12, 0.05, 'eyeRed', 0, 0.82, -0.62), cy(0.45, 0.5, 0.18, 'metalDark', 0, 0.56, -0.62, HP, 0, 0, 14),
    bx(0.6, 0.48, 0.3, 'metalDark', 0, 0.62, 0.68), ...[-0.18, 0, 0.18].map((x) => bx(0.08, 0.34, 0.04, 'hot', x, 0.66, 0.84)), cy(0.07, 0.07, 0.4, 'metalLight', 0.2, 1.2, 0.55, 0, 0, 0, 8),
    cy(0.05, 0.05, 0.12, 'amber', 0, 1.13, -0.1, 0, 0, 0, 10), bx(0.5, 0.04, 0.5, 'yellow', 0, 1.08, 0.05),
  ]);
  g.drill = merge([cn(0.42, 0.95, 'chrome', 0, 0, -0.42, -HP, 0, 0, 12), ...ring(6, (i, a) => rod(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0, Math.cos(a + 1.6) * 0.06, Math.sin(a + 1.6) * 0.06, -0.86, 0.035, 0.01, 'metalLight', 4)),
    tor(0.4, 0.05, 'amber', 0, 0, 0.02, 0, 0, 0, 18)]);
  g.mound = merge([sp(0.9, 'dirt', 0, 0, 0, 1.2, 0.42, 1.2, 12), ...ring(7, (i, a) => sp(0.22 + (i % 3) * 0.06, 'dirt', Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95, 1, 0.6, 1, 6)), ...ring(4, (i, a) => bx(0.16, 0.1, 0.14, 'concrete', Math.cos(a + 0.4) * 0.6, 0.3, Math.sin(a + 0.4) * 0.6, a, a, 0))]);
  // TEJEDORA: abdomen con franjas, cabeza con 4 ojos, hilera (de donde sale la red) y 6 patas en dos grupos (trípodes)
  g.weaver = merge([
    sp(0.62, 'metalDark', 0, 1.05, 0.45, 1, 0.82, 1.15, 16), cn(0.13, 0.2, 'eyeRed', 0, 1.555, 0.36, 0, 0, 0, 4).map((v, i) => (i === 5 ? -HP : v)), cn(0.13, 0.2, 'eyeRed', 0, 1.555, 0.62, 0, 0, 0, 4).map((v, i) => (i === 5 ? HP : v)),
    ...[-1, 1].flatMap((sx) => [0.15, 0.45, 0.75].map((z) => bx(0.05, 0.035, 0.22, 'web', sx * (0.42 - Math.abs(z - 0.45) * 0.4), 1.42 - Math.abs(z - 0.45) * 0.3, z, 0, 0, sx * -0.75))),
    sp(0.36, 'steel', 0, 1.0, -0.32, 1, 0.85, 1, 12), ...mirror([sp(0.07, 'eyeRed', 0.11, 1.12, -0.62, 1, 1, 0.7, 8), sp(0.05, 'eyeRed', 0.2, 1.02, -0.58, 1, 1, 0.7, 6)]),
    ...mirror([cn(0.05, 0.26, 'bone', 0.1, 0.84, -0.6, 2.6, 0, -0.2, 5)]), cy(0.12, 0.18, 0.2, 'metalMid', 0, 1.0, 1.15, HP, 0, 0, 10), sp(0.1, 'web', 0, 1.0, 1.27, 1, 1, 0.7, 8),
    sp(0.13, 'violet', 0, 1.1, 1.02, 1, 0.8, 0.6, 10), cy(0.24, 0.28, 0.1, 'metalMid', 0, 0.9, 0, 0, 0, 0, 12),
  ]);
  const leg = (side, z) => [rod(side * 0.24, 0.95, z, side * 0.85, 1.42, z * 1.5, 0.06, 0.045, 'steel', 5), rod(side * 0.85, 1.42, z * 1.5, side * 1.25, 0.02, z * 1.9, 0.045, 0.02, 'metalDark', 5),
    sp(0.07, 'web', side * 0.85, 1.42, z * 1.5, 1, 1, 1, 6)];
  g.legsA = merge([...leg(1, -0.25), ...leg(-1, 0.05), ...leg(1, 0.35)]);
  g.legsB = merge([...leg(-1, -0.25), ...leg(1, 0.05), ...leg(-1, 0.35)]);
  // PULSAR: núcleo violeta facetado dentro de dos anillos (giran en ejes distintos), aletas y antena
  g.pulsar = merge([ico0(0.36, 'violet'), sp(0.2, 'white', 0, 0, 0, 1, 1, 1, 10), ...ring(4, (i, a) => bx(0.06, 0.34, 0.16, 'metalDark', Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 0, -a, 0)),
    cy(0.03, 0.03, 0.5, 'metalLight', 0, 0.5, 0, 0, 0, 0, 6), sp(0.06, 'violet', 0, 0.78, 0, 1, 1, 1, 8), cn(0.18, 0.32, 'metalDark', 0, -0.48, 0, Math.PI, 0, 0, 8)]);
  g.pRing1 = merge([tor(0.72, 0.045, 'chrome', 0, 0, 0, HP, 0, 0, 32), ...ring(6, (i, a) => bx(0.12, 0.05, 0.12, i % 2 ? 'violet' : 'metalDark', Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72, 0, -a, 0))]);
  g.pRing2 = merge([tor(0.58, 0.035, 'steel', 0, 0, 0, 0, 0, 0, 28), ...ring(4, (i, a) => sp(0.06, 'violet', Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, 1, 1, 1, 6))]);
  return g;
});
// icosaedro (núcleo facetado) con la paleta compartida
function ico0(r, pal) { return [new THREE.IcosahedronGeometry(r, 0), pal, 0, 0, 0, 0, 0, 0]; }
export const warm5 = () => geos();

/* ───────── red de la TEJEDORA en el piso: frena al jugador mientras está encima ───────── */
let WEB = null;
function webTex() {
  const N = 256, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d'), m = N / 2;
  x.strokeStyle = 'rgba(235,245,255,1)'; x.lineCap = 'round';
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + Math.sin(k * 7) * 0.08; x.lineWidth = 2.2; x.beginPath(); x.moveTo(m, m); x.lineTo(m + Math.cos(a) * m * 0.97, m + Math.sin(a) * m * 0.97); x.stroke(); }
  for (let r = 14; r < m * 0.95; r += 13 + r * 0.06) {
    x.lineWidth = 1.5; x.beginPath();
    for (let k = 0; k <= 12; k++) { const a = (k / 12) * TAU, rr = r * (0.94 + 0.06 * Math.sin(k * 3 + r)); const px = m + Math.cos(a) * rr, py = m + Math.sin(a) * rr; if (k === 0) x.moveTo(px, py); else { const a0 = ((k - 0.5) / 12) * TAU; x.quadraticCurveTo(m + Math.cos(a0) * rr * 0.9, m + Math.sin(a0) * rr * 0.9, px, py); } }
    x.stroke();
  }
  const g = x.createRadialGradient(m, m, m * 0.6, m, m, m); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function webField(G) {
  if (WEB && WEB.G === G) return WEB;
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-HP), tex = webTex(), list = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xcfe2ff, fog: true }));
    m.position.y = 0.045; m.renderOrder = 4; m.visible = false; m.name = 'telarana'; G.scene.add(m); list.push({ m, t: 0, life: 0, r: 1.5, on: false });
  }
  WEB = { G, list, tip: false };
  G.world.anim.push((t, dt) => {
    const P = G.head; let inWeb = false;
    for (const w of list) {
      if (!w.on) continue; w.t += dt || 0.016; const k = w.t / w.life, a = clamp(w.t / 0.2, 0, 1) * (1 - clamp((k - 0.8) / 0.2, 0, 1));
      w.m.material.opacity = 0.75 * a; w.m.scale.setScalar(w.r * 2 * (0.6 + 0.4 * clamp(w.t / 0.25, 0, 1)));
      if (Math.hypot(P.x - w.m.position.x, P.z - w.m.position.z) < w.r && G.state === 'playing') inWeb = true;
      if (k >= 1 || G.state === 'menu') { w.on = false; w.m.visible = false; }
    }
    if (inWeb && G.player.alive) { G.player.mire = Math.max(G.player.mire || 0, 0.3); if (!WEB.tip) { WEB.tip = true; G.ui.hint('¡Pisaste una telaraña! Caminas a la mitad de velocidad: sal de ella', 3); } }
  });
  return WEB;
}
export function dropWeb(G, x, z, r = 1.5, life = 5.5) {
  const F = webField(G); const w = F.list.find((o) => !o.on) || F.list.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
  w.on = true; w.t = 0; w.life = life; w.r = r; w.m.position.set(x, 0.045 + Math.random() * 0.01, z); w.m.rotation.y = Math.random() * TAU; w.m.visible = true;
}

/* ───────── TOPO: se entierra, te sigue bajo tierra y sale debajo de ti ───────── */
class Mole extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'mole'); const gm = geos(); this.gateColor = [1, 0.62, 0.2]; this.wave = wave;
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.mole, this.body);
    this.drill = new THREE.Group(); this.drill.position.set(0, 0.56, -0.7); this.body.add(this.drill); this.addMesh(gm.drill, this.drill);
    this.mound = this.addMesh(gm.mound, this.group, false); this.mound.visible = false;
    this.maxHp = this.hp = Math.round(130 * hpScale(wave, 0.1)); this.score = 300; this.cy = 0.56; this.radius = 0.75; this.stunImmune = false;
    this.defs = [{ x: 0, y: 0.6, z: 0, r: 0.66, zone: 'body' }, { x: 0, y: 0.64, z: 0.7, r: 0.32, mult: 2.3, zone: 'motor', weak: true }, { x: 0, y: 0.56, z: -0.85, r: 0.36, zone: 'armor' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ);
    this.st = 'surf'; this.stT = 1.4; this.tgt = new THREE.Vector3(); this.speed = 5.6 + Math.min(wave, 24) * 0.07; this.spin = 2; this.underT = 0; this.arc = 0;
  }
  setUnder(u) { this.body.visible = !u; this.mound.visible = u; this.hittable = !u; this.phased = u; }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, play = G.state === 'playing' && G.player.alive; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.5) this.state = 'go';
    this.drill.rotation.z += dt * this.spin * 8; this.stT -= dt;
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz) || 1;
    if (this.st === 'surf') {                                                         // en la superficie: expuesta, avanza despacio
      this.spin = damp(this.spin, 1.2, 4, dt); this.faceTo(head, 3, dt); if (this.state !== 'spawn') this.slide(dt, dx, dz, d > 3 ? 1.6 : 0, 0.8);
      this.body.position.y = damp(this.body.position.y, 0, 10, dt); this.body.rotation.x = damp(this.body.rotation.x, 0, 8, dt);
      this.setGlow(P.x, P.y + 1.2, P.z, 0.55, [1, 0.6, 0.15], 0.25 + 0.2 * (Math.sin(this.age * 9) > 0 ? 1 : 0));
      if (this.stT <= 0 && play) { this.st = 'down'; this.stT = 0.7; G.audio.play('rumble', { pos: P, vol: 0.7, pitch: 1.3 }); }
    } else if (this.st === 'down') {                                                  // se entierra con el taladro hacia abajo
      this.spin = damp(this.spin, 4, 6, dt); const f = 1 - clamp(this.stT / 0.7, 0, 1);
      this.body.rotation.x = -0.9 * f; this.body.position.y = -1.3 * f; if (Math.random() < dt * 22) G.fx.puff(_v.set(P.x + R.range(-0.8, 0.8), 0.15, P.z + R.range(-0.8, 0.8)), 0.7, 0.9, [0.36, 0.28, 0.2], 0.5);
      if (this.stT <= 0) { this.st = 'under'; this.underT = 0; this.setUnder(true); G.fx.chunks(_v.set(P.x, 0.3, P.z), 5, 0.6, [0.45, 0.35, 0.25]); if (!G._moleTip) { G._moleTip = 1; G.ui.hint('¡El TOPO se enterró! Sigue el montículo de tierra y sal del círculo naranja', 3.4); } }
    } else if (this.st === 'under') {                                                 // bajo tierra: el montículo te sigue
      this.underT += dt; const sp = d > 1.2 ? this.speed : 0; P.x += (dx / d) * sp * dt; P.z += (dz / d) * sp * dt;
      const r = Math.hypot(P.x, P.z); if (r > AR()) { P.x *= AR() / r; P.z *= AR() / r; }
      this.mound.position.y = 0.02 + Math.sin(this.age * 22) * 0.03; this.mound.rotation.y += dt * 2; this.setGlow(P.x, 0.2, P.z, 0.01, [1, 0.6, 0.15], 0);
      if (Math.random() < dt * 14) G.fx.puff(_v.set(P.x + R.range(-0.7, 0.7), 0.12, P.z + R.range(-0.7, 0.7)), 0.55, 0.8, [0.38, 0.3, 0.22], 0.35);
      if (Math.random() < dt * 4) G.fx.chunks(_v.set(P.x, 0.2, P.z), 1, 0.35, [0.42, 0.33, 0.24]);
      if ((d < 1.4 || this.underT > 5.5) && play) {
        this.st = 'tele'; this.stT = 0.95; const q = { x: head.x, z: head.z }; G.world.resolve(q, 0.9); this.tgt.set(q.x, 0, q.z);
        G.fx.mark(q.x, q.z, 1.9 * this.group.scale.x, 0.95, [1, 0.55, 0.12]); G.audio.play('charge', { pos: P, dur: 0.9, vol: 0.8, pitch: 0.5 });
      } else if (!play && this.underT > 1) { this.tgt.set(P.x, 0, P.z); this.burst(); }
    } else if (this.st === 'tele') {                                                  // el montículo tiembla en el círculo
      P.x = damp(P.x, this.tgt.x, 6, dt); P.z = damp(P.z, this.tgt.z, 6, dt); this.mound.position.x = Math.sin(this.age * 60) * 0.06;
      if (Math.random() < dt * 25) G.fx.puff(_v.set(this.tgt.x + R.range(-1.2, 1.2), 0.1, this.tgt.z + R.range(-1.2, 1.2)), 0.6, 0.7, [0.4, 0.31, 0.22], 0.6);
      if (this.stT <= 0) this.burst();
    } else if (this.st === 'burst') {                                                 // sale disparado hacia arriba y cae a un lado (no encima de ti)
      this.arc += dt / 0.75; const a = clamp(this.arc, 0, 1); P.x = this.tgt.x + (this.land.x - this.tgt.x) * a; P.z = this.tgt.z + (this.land.z - this.tgt.z) * a; this.body.position.y = Math.sin(a * Math.PI) * 1.8; this.body.rotation.x = -1.2 * (1 - a) + 0.15 * Math.sin(a * Math.PI);
      if (a >= 1) { this.st = 'surf'; this.stT = 3.4; this.body.position.y = 0; G.fx.puff(_v.set(P.x, 0.2, P.z), 1.2, 0.8, [0.36, 0.3, 0.24], 0.4); G.audio.play('crate', { pos: P, vol: 0.6, pitch: 0.6 }); }
    }
    this.tickFlash(dt);
  }
  burst() {
    const G = this.G, P = this.group.position; P.set(this.tgt.x, 0, this.tgt.z); this.st = 'burst'; this.arc = 0; this.setUnder(false); this.mound.position.x = 0;
    { let ax = P.x - G.head.x, az = P.z - G.head.z, l = Math.hypot(ax, az); if (l < 0.2) { const a = R.range(0, TAU); ax = Math.cos(a); az = Math.sin(a); l = 1; } const k = (0.8 * this.group.scale.x + 1.3) / l;
      const q = { x: G.head.x + ax * k, z: G.head.z + az * k }; G.world.resolve(q, 0.9 * this.group.scale.x); (this.land || (this.land = new THREE.Vector3())).set(q.x, 0, q.z); }
    this.body.position.y = 0; this.body.rotation.x = -1.2; _v.set(P.x, 0.3, P.z);
    G.fx.explosion(_v, 0.6, { color: [0.6, 0.45, 0.3], shake: 0.45 }); G.fx.chunks(_v, 10, 0.9, [0.46, 0.36, 0.26]); G.fx.shockwave(P.x, P.z, 3.4, [1, 0.6, 0.2], 0.45); G.audio.play('bigBoom', { pos: _v, vol: 0.7, pitch: 1.3 });
    for (let i = 0; i < 8; i++) G.fx.puff(_w.set(P.x + R.range(-1.4, 1.4), 0.2, P.z + R.range(-1.4, 1.4)), 1.0, 1.2, [0.38, 0.3, 0.22], 0.7);
    if (G.player.alive && G.state === 'playing' && Math.hypot(G.head.x - P.x, G.head.z - P.z) < 1.9 * this.group.scale.x) { G.srcE = this; G.player.hurt(14 + Math.min(this.wave, 24) * 0.35, _v); G.srcE = null; }
    if (G.physics && G.physics.shove) G.physics.shove(_v, 3, 6);
  }
  deathFx(p) {
    const G = this.G; this.setUnder(false); G.fx.explosion(p, 1.4, { shake: 0.4 }); G.fx.chunks(_v.copy(p), 8, 0.9, [0.9, 0.7, 0.15]); G.fx.sparks(p, 24, { speed: 7, color: [1, 0.7, 0.2], size: 0.07, life: 0.7, grav: 9 });
    G.fx.puff(p, 1.4, 1.4, [0.3, 0.28, 0.26], 0.6);
  }
  onDeath() { this.hideGlow(); const P = this.G.progress; if (P && P.unlock && !this.G.demo) P.unlock('topo'); }
  // 5.3: al caer se hunde en una nube de tierra con piedras y chispas del motor
  deathFx(p) { const G = this.G, P = this.group.position, k = this.group.scale.x; G.fx.explosion(p, 1.1 * k, { color: [1, 0.6, 0.2], shake: 0.18 }); G.fx.chunks(_v.set(P.x, 0.4, P.z), 9, 0.75 * k, [0.36, 0.27, 0.19]); G.fx.puff(_v, 2.2 * k, 1.8, [0.3, 0.24, 0.17], 0.5); G.fx.ring(_v.set(P.x, 0.08, P.z), 0.5, 3.2 * k, [0.85, 0.55, 0.25], 0.5); G.fx.sparks(p, 16, { speed: 6, color: [1, 0.7, 0.3], size: 0.06, life: 0.5 }); }
}

/* ───────── TEJEDORA: guarda distancia, rodea y lanza telarañas en arco ───────── */
class Weaver extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'weaver'); const gm = geos(); this.gateColor = [0.85, 0.92, 1]; this.wave = wave; this.S = 0.95; this.group.scale.setScalar(this.S);
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.weaver, this.body);
    this.la = new THREE.Group(); this.lb = new THREE.Group(); this.body.add(this.la, this.lb); this.addMesh(gm.legsA, this.la); this.addMesh(gm.legsB, this.lb);
    this.maxHp = this.hp = Math.round(85 * hpScale(wave, 0.1)); this.score = 260; this.cy = 1.0; this.radius = 0.9;
    this.defs = [{ x: 0, y: 1.05, z: 0.45, r: 0.62, zone: 'body' }, { x: 0, y: 1.0, z: -0.34, r: 0.34, mult: 2.2, zone: 'head', weak: true }, { x: 0, y: 1.1, z: 1.05, r: 0.2, mult: 1.6, zone: 'saco', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.cd = R.range(2.4, 3.4); this.charge = 0; this.walk = 0; this.dir = R.sign(); this.flipT = R.range(3, 6); this.spd = 3.6 + wave * 0.04;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, play = G.state === 'playing' && G.player.alive; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.5) this.state = 'go';
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz) || 1; this.faceTo(head, 5, dt);
    let mx = 0, mz = 0, s = 0;
    if (this.charge <= 0 && this.state !== 'spawn') {                                  // rodea al jugador manteniendo 8-14 m
      const tx = -dz / d * this.dir, tz = dx / d * this.dir, k = d > 14 ? 1 : d < 8 ? -1 : 0; mx = tx + (dx / d) * k * 1.4; mz = tz + (dz / d) * k * 1.4; s = this.spd;
      this.flipT -= dt; if (this.flipT <= 0) { this.flipT = R.range(3, 6); this.dir *= -1; }
    }
    if (s > 0) this.slide(dt, mx, mz, s, 0.9); this.walk += s * dt * 2.6;
    const w = Math.sin(this.walk * 2.2); this.la.rotation.x = w * 0.16; this.lb.rotation.x = -w * 0.16; this.la.position.y = Math.max(0, w) * 0.05; this.lb.position.y = Math.max(0, -w) * 0.05;
    this.body.position.y = Math.abs(w) * 0.04 + (this.charge > 0 ? -0.12 * Math.min(1, this.charge * 3) : 0);
    // carga y disparo de la red
    this.cd -= dt;
    if (this.charge > 0) {
      this.charge -= dt; this.spinneret(_w); this.setGlow(_w.x, _w.y, _w.z, 0.5 + (0.6 - this.charge) * 1.3, [0.85, 0.92, 1], 0.55);
      if (this.charge <= 0 && play) this.shoot(head, d);
    } else {
      this.setGlow(P.x, P.y + 1.56 * this.S, P.z, 0.35, [1, 0.25, 0.25], 0.16);
      if (this.cd <= 0 && play && d < 26 && this.state !== 'spawn') { this.charge = 0.6; this.cd = R.range(3.2, 4.4) / (1 + 0.015 * this.wave); G.audio.play('charge', { pos: P, dur: 0.6, vol: 0.5, pitch: 1.6 }); }
    }
    this.tickFlash(dt);
  }
  spinneret(out) { this.body.updateWorldMatrix(true, false); return out.set(0, 1.05, -0.62).applyMatrix4(this.body.matrixWorld); }
  shoot(head, d) {
    const G = this.G; this.spinneret(_w); const pv = G.player.vel, T = clamp(0.75 + d * 0.035, 0.8, 1.5);
    let tx = head.x + pv.x * T * 0.7, tz = head.z + pv.z * T * 0.7; const r = Math.hypot(tx, tz); if (r > AR()) { tx *= AR() / r; tz *= AR() / r; }
    G.srcE = this; const o = this.M.shell(_w, tx, tz, T, 6, 0, [0.85, 0.92, 1], { r: 0.24, style: 'glob', markColor: [0.8, 0.9, 1], onEnd: (p) => { dropWeb(G, p.x, p.z, 1.6); if (G.player.alive && Math.hypot(G.head.x - p.x, G.head.z - p.z) < 1.4) G.player.mire = Math.max(G.player.mire || 0, 1.6); } }); G.srcE = null;
    if (o) G.fx.mark(tx, tz, 1.6, T, [0.8, 0.9, 1]);
    G.audio.play('orbHit', { pos: _w, vol: 0.6, pitch: 1.8 }); G.fx.sparks(_w, 6, { speed: 3, color: [0.9, 0.95, 1], size: 0.05, life: 0.3, grav: 4 });
    if (!G._webTip) { G._webTip = 1; G.ui.hint('¡TEJEDORA! Su telaraña te frena: esquívala o sal de la red del piso', 3.2); }
  }
  deathFx(p) {
    const G = this.G; G.fx.explosion(p, 1.1, { color: [0.75, 0.6, 1], shake: 0.3 }); G.fx.sparks(p, 22, { speed: 6, color: [0.9, 0.95, 1], size: 0.06, life: 0.7, grav: 8 }); G.fx.chunks(_v.copy(p), 6, 0.6, [0.35, 0.38, 0.45]);
    dropWeb(G, p.x, p.z, 1.3, 3);
  }
  onDeath() { this.hideGlow(); }
  // 5.3: la tejedora deja su última red en el piso y suelta hilos brillantes
  deathFx(p) { const G = this.G, P = this.group.position; G.fx.explosion(p, 1.0 * this.group.scale.x, { color: [0.85, 0.75, 1], shake: 0.12 }); if (!this.weak) dropWeb(G, P.x, P.z, 1.3, 5); G.fx.sparks(p, 20, { speed: 5, color: [0.9, 0.95, 1], size: 0.05, life: 0.7, grav: 3 }); }
}

/* ───────── PULSAR: flota, se carga y suelta un pulso electromagnético por el piso ───────── */
class Pulsar extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'pulsar'); const gm = geos(); this.gateColor = [0.66, 0.4, 1]; this.wave = wave;
    this.core = new THREE.Group(); this.group.add(this.core); this.addMesh(gm.pulsar, this.core);
    this.r1 = new THREE.Group(); this.r2 = new THREE.Group(); this.core.add(this.r1, this.r2); this.addMesh(gm.pRing1, this.r1); this.addMesh(gm.pRing2, this.r2);
    this.maxHp = this.hp = Math.round(110 * hpScale(wave, 0.1)); this.score = 320; this.cy = 2.3; this.radius = 0.8; this.stunImmune = false;
    this.defs = [{ x: 0, y: 2.3, z: 0, r: 0.78, zone: 'armor' }, { x: 0, y: 2.3, z: 0, r: 0.38, mult: 2.4, zone: 'nucleo', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.core.position.y = 2.3;
    this.cd = R.range(3.5, 5); this.charge = 0; this.pulse = null; this.dir = R.sign(); this.spd = 2.6 + wave * 0.03; this.armor = 0.85;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, play = G.state === 'playing' && G.player.alive; this.age += dt; this.t += dt;
    if (this.state === 'spawn' && this.t > 0.6) this.state = 'go';
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz) || 1, ch = this.charge > 0;
    this.core.position.y = 2.3 + Math.sin(this.age * 2.1 + this.seed) * 0.18; const spin = ch ? 9 : 1.6;
    this.r1.rotation.y += dt * spin; this.r1.rotation.z = Math.sin(this.age * 0.7) * 0.4; this.r2.rotation.x += dt * spin * 1.3; this.r2.rotation.y += dt * 0.5;
    if (!ch && this.state !== 'spawn') { const k = d > 11 ? 1 : d < 6.5 ? -1 : 0; this.slide(dt, -dz / d * this.dir + (dx / d) * k, dx / d * this.dir + (dz / d) * k, this.spd, 0.8); }
    this.faceTo(head, 2, dt); this.cd -= dt;
    const cx = P.x, cyy = P.y + this.core.position.y, cz = P.z;
    if (ch) {
      this.charge -= dt; const f = 1 - clamp(this.charge / 1.3, 0, 1); this.setGlow(cx, cyy, cz, 1 + f * 2.6, [0.66, 0.4, 1], 0.4 + 0.45 * f);
      if (Math.random() < dt * 16) G.fx.arc(_v.set(cx, cyy, cz), _w.set(cx + R.range(-1.6, 1.6), R.range(0.1, cyy), cz + R.range(-1.6, 1.6)), 0.03, [0.75, 0.55, 1], 0.9, 4, 0.15, R.int(0, 99));
      if (this.charge <= 0) this.release();
    } else {
      this.setGlow(cx, cyy, cz, 0.9 + 0.15 * Math.sin(this.age * 6), [0.66, 0.4, 1], 0.3);
      if (this.cd <= 0 && play && d < 20 && this.state !== 'spawn') { this.charge = 1.3; this.cd = R.range(5, 6.5) / (1 + 0.012 * this.wave); G.audio.play('charge', { pos: P, dur: 1.3, vol: 0.8, pitch: 0.75 }); }
    }
    // el pulso: anillo que crece por el piso; te alcanza si estás en su borde
    const pl = this.pulse; if (pl) {
      pl.t += dt; const r = pl.t * 11;
      if (!pl.hit && play && G.player.iframes <= 0 && Math.abs(Math.hypot(head.x - pl.x, head.z - pl.z) - r) < 0.75) { pl.hit = true; this.emp(); }
      if (r > 12.5) this.pulse = null;
    }
    this.tickFlash(dt);
  }
  release() {
    const G = this.G, P = this.group.position; this.pulse = { x: P.x, z: P.z, t: 0, hit: false };
    G.fx.shockwave(P.x, P.z, 12.5, [0.66, 0.4, 1], 1.14); G.fx.ring(_v.set(P.x, 0.25, P.z), 0.6, 4, [0.8, 0.6, 1], 0.4); G.fx.flare(_v.set(P.x, P.y + this.core.position.y, P.z), 4, [0.75, 0.55, 1], 0.2, 3);
    G.audio.play('strike', { pos: P, vol: 0.8, pitch: 1.4 });
    if (!G._pulsarTip) { G._pulsarTip = 1; G.ui.hint('¡PULSO EMP! Si te alcanza el anillo violeta te quita escudo y recalienta tus armas: aléjate o crúzalo con impulso', 4); }
  }
  emp() {
    const G = this.G, p = G.player; G.srcE = this; p.hurt(5 + Math.min(this.wave, 24) * 0.15, this.group.position); G.srcE = null;
    p.shield = Math.max(0, (p.shield || 0) - 35); for (const w of G.weapons.w) G.weapons.heatUp(w, 55);
    G.ui.flash('#9b6bff', 0.22); G.ui.toast('¡EMP!', 0.9, 'armas recalentadas'); G.audio.play('overheat', { vol: 0.8 }); G.fx.sparks(_v.copy(G.head), 14, { speed: 3, color: [0.7, 0.5, 1], size: 0.04, life: 0.4, grav: 0 });
  }
  deathFx(p) {
    const G = this.G; _v.set(p.x, this.group.position.y + this.core.position.y, p.z); G.fx.explosion(_v, 1.5, { color: [0.66, 0.4, 1], shake: 0.4 }); G.fx.ring(_v, 0.5, 5, [0.75, 0.55, 1], 0.5);
    G.fx.sparks(_v, 30, { speed: 8, color: [0.75, 0.55, 1], size: 0.07, life: 0.8, grav: 6 }); G.fx.chunks(_w.copy(_v), 6, 0.7, [0.55, 0.58, 0.66]);
  }
  onDeath() { this.hideGlow(); this.pulse = null; }
  // 5.3: al morir suelta un último destello violeta inofensivo (con rayitos al piso)
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.2 * this.group.scale.x, { color: [0.7, 0.45, 1], shake: 0.15 }); G.fx.ring(p, 0.5, 4, [0.7, 0.5, 1], 0.45); for (let i = 0; i < 4; i++) G.fx.beam(p.x, p.y, p.z, p.x + R.range(-2.5, 2.5), 0.05, p.z + R.range(-2.5, 2.5), 0.04, [0.75, 0.6, 1], 0.25, 1); }
}

export const EXTRA5 = { mole: Mole, weaver: Weaver, pulsar: Pulsar };
