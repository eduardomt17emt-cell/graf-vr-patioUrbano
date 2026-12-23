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
  // 5.4: ESPEJO: monociclo con cuerpo redondo, visor cian, batería amarilla en la espalda (punto débil) y brazos que sostienen el espejo hexagonal
  g.espejo = merge([
    ...mirror([bx(0.06, 0.75, 0.12, 'metalMid', 0.21, 0.85, 0.02)]),
    sp(0.45, 'metalDark', 0, 1.35, 0.05, 1, 0.85, 1, 14), tor(0.455, 0.03, 'orange', 0, 1.35, 0.05, HP, 0, 0, 24), sp(0.22, 'metalMid', 0, 1.8, 0.05, 1, 0.8, 1, 10),
    bx(0.3, 0.07, 0.05, 'eyeCyan', 0, 1.82, -0.15), cy(0.02, 0.02, 0.4, 'metalLight', 0.12, 2.1, 0.12), sp(0.035, 'eyeCyan', 0.12, 2.32, 0.12, 1, 1, 1, 6),
    cy(0.16, 0.16, 0.42, 'yellow', 0, 1.42, 0.46), cy(0.17, 0.17, 0.05, 'black', 0, 1.42, 0.46), sp(0.1, 'amber', 0, 1.66, 0.46, 1, 0.6, 1, 8),
    ...mirror([rod(0.36, 1.4, -0.05, 0.42, 1.5, -0.62, 0.06, 0.05, 'metalMid', 6), sp(0.08, 'metalLight', 0.36, 1.4, -0.05, 1, 1, 1, 8)]),
  ]);
  g.ewheel = merge([tor(0.48, 0.12, 'rubber', 0, 0, 0, 0, HP, 0, 22), cy(0.2, 0.2, 0.32, 'metalLight', 0, 0, 0, 0, 0, HP, 12), ...ring(3, (i, a) => bx(0.05, 0.8, 0.07, 'metalMid', 0, 0, 0, a, 0, 0)), tor(0.36, 0.025, 'orange', 0, 0, 0, 0, HP, 0, 18)]);
  g.mframe = merge([[new THREE.TorusGeometry(0.78, 0.055, 6, 6), 'chrome', 0, 0, 0, 0, 0, Math.PI / 6], cy(0.76, 0.76, 0.06, 'metalDark', 0, 0, 0.05, HP, 0, 0, 6),
    ...ring(6, (i, a) => sp(0.05, 'eyeCyan', Math.cos(a + Math.PI / 6) * 0.78, Math.sin(a + Math.PI / 6) * 0.78, -0.03, 1, 1, 1, 6))]);
  return g;
});
// 5.4: además de la geometría, compila de una vez los materiales propios (espejo, cúpula, sombra): sin tirón al aparecer el primero (en el Quest se nota)
export const warm6 = (G) => {
  geos(); if (!G || warm6.done) return; warm6.done = true; const box = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  for (const mat of [new THREE.MeshStandardMaterial({ color: 0xd8e8ff, metalness: 1, roughness: 0.06, envMapIntensity: 2.4, emissive: 0x6fb6ff, emissiveIntensity: 0.12 }), domeMat(), blobMat()]) {
    const m = new THREE.Mesh(box, mat); m.position.y = -50; G.scene.add(m); try { G.renderer.compile(m, G.camera); } catch (e) { /* opcional */ } G.scene.remove(m);
  }
  box.dispose();
};
export const bomberGeo = () => geos().bomber;                                   // 5.4: también lo usan los aviones del evento BOMBARDEO

/* ───────────────────────── BOMBARDERO ───────────────────────── */
// 5.4: sombra suave en el piso bajo lo que vuela alto (se lee a qué altura y dónde va)
const blobMat = lazy(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.55, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,140,50,0.55)'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(32, 32, 27, 27, 0, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); });
const blobGeo = lazy(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
class Bomber extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'bomber'); const gm = geos(); this.gateColor = [1, 0.55, 0.2]; this.wave = wave;
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.bomber, this.body);
    this.maxHp = this.hp = Math.round(95 * hpScale(wave, 0.1)); this.score = 300; this.cy = 6; this.radius = 1.2; this.armor = 0.9;
    this.defs = [{ x: 0, y: 6, z: 0, r: 1.0, zone: 'armor' }, { x: 0.95, y: 6, z: 0.2, r: 0.6, zone: 'armor' }, { x: -0.95, y: 6, z: 0.2, r: 0.6, zone: 'armor' }, { x: 0, y: 5.75, z: 0.05, r: 0.32, mult: 2.2, zone: 'bodega', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.body.position.y = 6;
    this.blob = new THREE.Mesh(blobGeo(), blobMat()); this.blob.scale.set(3.8, 1, 3.0); this.blob.position.y = 0.04; this.blob.renderOrder = 2; this.group.add(this.blob);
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
const domeGeo = lazy(() => new THREE.SphereGeometry(1, 36, 18, 0, TAU, 0, Math.PI / 2));
// 5.4: la cúpula brilla más en el borde (fresnel) y tiene una rejilla que sube despacio: se lee bien su tamaño sin tapar la vista
const domeMat = () => new THREE.ShaderMaterial({
  uniforms: { uCol: { value: new THREE.Color(0x46e0ff) }, uA: { value: 0 }, uT: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec2 vU; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vU = uv; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 uCol; uniform float uA; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec2 vU; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); float g = smoothstep(0.94, 1.0, abs(sin(vU.x * 3.14159 * 30.0))) + smoothstep(0.9, 1.0, abs(sin((vU.y - uT * 0.06) * 3.14159 * 9.0))); float base = (1.0 - smoothstep(0.0, 0.06, vU.y)) * 1.5; float a = uA * (0.22 + f * 3.2 + g * 0.9 + base); gl_FragColor = vec4(uCol * a, a); }',
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
});
class Warden extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'warden'); const gm = geos(); this.gateColor = [0.35, 0.9, 1]; this.wave = wave;
    this.addMesh(gm.warden); this.dish = new THREE.Group(); this.dish.position.y = 2.2; this.group.add(this.dish); this.addMesh(gm.dish, this.dish);
    this.maxHp = this.hp = Math.round(150 * hpScale(wave, 0.1)); this.score = 340; this.cy = 1.3; this.radius = 0.85; this.armor = 0.9; this.R = 6.5;
    this.defs = [{ x: 0, y: 1.15, z: 0, r: 0.62, zone: 'armor' }, { x: 0, y: 0.5, z: 0, r: 0.6, zone: 'armor' }, { x: 0, y: 2.3, z: 0, r: 0.42, mult: 2.4, zone: 'plato', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.spd = 2.2; this.dir = R.sign(); this.on = 0; this.prot = [];
    this.dome = new THREE.Mesh(domeGeo(), domeMat());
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
    this.on = Math.min(1, this.on + dt * (this.state === 'spawn' ? 0 : 1.5)); const U = this.dome.material.uniforms; U.uA.value = (0.1 + 0.025 * Math.sin(this.age * 3)) * this.on; U.uT.value = this.age; this.dome.visible = this.on > 0.05;
    const str = G.fx.streaks, ks = this.group.scale.x, RR = this.R * ks, ox = P.x, oy = 2.75 * ks, oz = P.z; this.prot.length = 0;   // 5.4: el radio crece con la máquina (gigante, mini jefe)
    if (this.on > 0.5) for (const e of this.M.list) {
      if (e === this || e.dead || e.isOrb || e.type === 'warden') continue; const q = e.group.position; if (Math.hypot(q.x - ox, q.z - oz) > RR) continue;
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
      if (f) { pl.vel.x -= dx / d * f * 14 * dt * 0.5; pl.vel.z -= dz / d * f * 14 * dt * 0.5; G._pullT = G.time; }   // _pullT: el HUD muestra que te están jalando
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


/* ───────────────────────── ESPEJO ───────────────────────── */
// 5.4: con el espejo arriba te devuelve las balas; baja la guardia para disparar y ahí sí le entra todo. Rodéalo o usa explosivos y la espada
const plateGeo = lazy(() => new THREE.CircleGeometry(0.74, 6));
class Espejo extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'espejo'); const gm = geos(); this.gateColor = [0.75, 0.9, 1]; this.wave = wave;
    this.addMesh(gm.espejo); this.wheel = new THREE.Group(); this.wheel.position.y = 0.5; this.group.add(this.wheel); this.addMesh(gm.ewheel, this.wheel); this.plate = new THREE.Group(); this.plate.position.set(0, 1.5, -0.72); this.group.add(this.plate); this.addMesh(gm.mframe, this.plate);
    this.mm = new THREE.MeshStandardMaterial({ color: 0xd8e8ff, metalness: 1, roughness: 0.06, envMapIntensity: 2.4, emissive: 0x6fb6ff, emissiveIntensity: 0.12 });
    this.face = new THREE.Mesh(plateGeo(), this.mm); this.face.rotation.set(0, Math.PI, Math.PI / 6); this.face.position.z = -0.025; this.plate.add(this.face);
    this.maxHp = this.hp = Math.round(120 * hpScale(wave, 0.1)); this.score = 330; this.cy = 1.35; this.radius = 0.8; this.armor = 0.9;
    this.defs = [{ x: 0, y: 1.35, z: 0.05, r: 0.5, zone: 'armor' }, { x: 0, y: 0.55, z: 0, r: 0.55, zone: 'armor' }, { x: 0, y: 1.45, z: 0.48, r: 0.24, mult: 2.5, zone: 'bateria', weak: true }, { x: 0, y: 1.5, z: -0.78, r: 0.78, zone: 'mirror' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.spd = 2.6 + Math.min(wave, 30) * 0.03; this.dir = R.sign(); this.st = 'guard'; this.st_t = R.range(3, 4.5); this.lift = 0; this.shots = 0; this.refl = 0; this.glint = 0; this.roll = 0;
  }
  spheres() { const o = super.spheres(); if (this.lift > 0.4) o[3].r = 0; return o; }
  filterDamage(dmg, info, point) {
    if (info && info.zone === 'bateria' && !(this.alarm > 0)) { this.alarm = 1.4; this.dir = -this.dir; this.G.fx.sparks(point, 10, { speed: 5, color: [1, 0.85, 0.3], size: 0.06, life: 0.4, grav: 6 }); }   // 5.4: si le das en la batería se voltea rápido y se aparta
    if (!info || info.zone !== 'mirror' || this.lift > 0.4) return dmg;
    if (info.kind === 'explosion' || info.kind === 'melee' || info.kind === 'prop' || info.kind === 'chain') return dmg;
    const G = this.G; this.glint = 0.18; this._refl = true; G.fx.flare(point, 0.8, [0.8, 0.95, 1], 0.08, 3); G.fx.sparks(point, 4, { speed: 3, color: [0.85, 0.95, 1], size: 0.04, life: 0.2, grav: 0 });
    if (this.refl <= 0 && G.state === 'playing') {                                                    // devuelve la bala (como mucho 4 por segundo: la escopeta no te borra)
      this.refl = 0.25; _w.copy(G.head).sub(point); _w.y -= 0.15; _w.normalize(); _u.set(R.range(-1, 1), R.range(-0.5, 0.5), R.range(-1, 1)).multiplyScalar(0.07); _w.add(_u).normalize();
      const ps = G.srcE; G.srcE = this; this.M.orb(point, _w, 10, 4 + Math.min(this.wave, 30) * 0.12, [0.75, 0.92, 1], 0.1, { style: 'bullet', nofx: true }); if (this.onReflect) this.onReflect(point, _w); G.srcE = ps;
      G.audio.play('shieldHit', { pos: point, vol: 0.55, pitch: 1.5 });
    }
    if (!G._espejoTip) { G._espejoTip = 1; G.ui.hint('¡ESPEJO! Te devuelve las balas: rodéalo, dispárale cuando levanta el espejo para atacar o usa explosivos y la espada', 4.5); }
    return 0;
  }
  update(dt) {
    const G = this.G, P = this.group.position, H = G.head, play = G.state === 'playing' && G.player.alive; this.age += dt; this.t += dt; this.refl -= dt; this.st_t -= dt;
    if (this.state === 'spawn' && this.t > 0.6) this.state = 'go';
    const dx = H.x - P.x, dz = H.z - P.z, d = Math.hypot(dx, dz) || 1;
    if (this.st === 'guard') {                                                                         // rueda de lado a 7-11 m, siempre de frente (gira despacio: puedes flanquearlo)
      let mx = -dz / d * this.dir * 0.8, mz = dx / d * this.dir * 0.8; const k = d > 11 ? 1 : d < 7 ? -1 : 0; mx += dx / d * k; mz += dz / d * k;
      if (this.state !== 'spawn') { const ox = P.x, oz = P.z; this.slide(dt, mx, mz, this.spd * (this.alarm > 0 ? 1.6 : 1), 0.8); this.roll += Math.hypot(P.x - ox, P.z - oz) / 0.48; if (Math.random() < dt * 0.25) this.dir = -this.dir; }
      this.alarm = Math.max(0, (this.alarm || 0) - dt); this.faceTo(H, this.alarm > 0 ? 5 : 1.5, dt); this.lift = Math.max(0, this.lift - dt * 3);
      if (this.st_t <= 0 && play && d < 20 && this.state !== 'spawn') { this.st = 'fire'; this.st_t = 1.5; this.shots = 0; G.audio.play('charge', { pos: P, dur: 0.5, vol: 0.6, pitch: 1.6 }); }
    } else {                                                                                           // levanta el espejo y dispara 3 ráfagas: ahí es vulnerable de frente
      this.faceTo(H, 3, dt); this.lift = Math.min(1, this.lift + dt * 4); const k = 1.5 - this.st_t;
      if (k > 0.45 + this.shots * 0.3 && this.shots < 3 && play) {
        this.shots++; _v.set(P.x, 1.82 * this.group.scale.y, P.z).addScaledVector(this.fwd(), 0.3 * this.group.scale.x); _w.copy(H).sub(_v); _w.y -= 0.2; _w.normalize();
        const ps = G.srcE, n = this.fan || 1; G.srcE = this; _u.copy(_w);
        for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.16, c = Math.cos(a), s = Math.sin(a); _w.set(_u.x * c - _u.z * s, _u.y, _u.x * s + _u.z * c); this.M.orb(_v, _w, 15 + Math.min(this.wave, 30) * 0.2, 6 + Math.min(this.wave, 30) * 0.15, this.boltCol || [0.4, 0.9, 1], 0.12, { style: 'bolt', nofx: i > 0 }); }
        G.srcE = ps; G.audio.play('zap', { pos: P, vol: 0.55, pitch: 1.3 });
      }
      if (this.st_t <= 0) { this.st = 'guard'; this.st_t = R.range(3.5, 5) / (1 + 0.01 * this.wave); }
    }
    this.plate.position.y = 1.5 + this.lift * 0.75; this.plate.position.z = -0.72 + this.lift * 0.45; this.plate.rotation.x = -this.lift * 1.25;
    this.face.material.emissiveIntensity = 0.12 + this.glint * 5 + (this.lift > 0.4 ? 0 : 0.05 * Math.sin(this.age * 4)); this.glint = Math.max(0, this.glint - dt);
    this.face.visible = !this.cloaked; this.wheel.rotation.x = -this.roll;
    this.setGlow(P.x, 1.82, P.z, 0.5 + this.lift * 0.6, [0.4, 0.9, 1], 0.2);
    this.tickFlash(dt);
  }
  fwd() { const a = this.group.rotation.y; return _u.set(-Math.sin(a), 0, -Math.cos(a)); }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.4, { color: [0.6, 0.85, 1], shake: 0.28 }); G.fx.chunks(_w.copy(p), 8, 0.6, [0.75, 0.82, 0.9]); G.fx.sparks(p, 30, { speed: 8, color: [0.9, 0.97, 1], size: 0.05, life: 0.7, grav: 7 }); G.fx.flare(p, 2.2, [0.85, 0.95, 1], 0.15, 3); }
  onDeath() { this.hideGlow(); this.face.visible = false; this.mm.dispose(); }
}

export const EXTRA6 = { bomber: Bomber, warden: Warden, magnet: Magnet, espejo: Espejo };
