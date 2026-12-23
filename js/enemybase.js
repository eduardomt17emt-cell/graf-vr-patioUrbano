// enemybase.js — clase base de los enemigos y utilidades para armar modelos 3D con UNA sola paleta de colores
// (todo el cuerpo de un enemigo es geometría fusionada con colores de la paleta => pocas llamadas de dibujo).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { clamp, TAU, R } from './util.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m4 = new THREE.Matrix4(), _s = new THREE.Vector3();

/* ───────────── modelado ───────────── */
// parts: [geometría, color_de_paleta, x, y, z, rx, ry, rz, sx, sy, sz]
export function merge(parts) {
  const gs = parts.map(([geo, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1]) => {
    let g = geo.clone(); _e.set(rx, ry, rz); _q.setFromEuler(_e); _m4.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); g.applyMatrix4(_m4); TX.paint(g, pal);
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g;
  });
  return mergeGeometries(gs, false);
}
// atajos de piezas (caja, cilindro, esfera, toroide, cono, octaedro, prisma de N lados)
export const bx = (w, h, d, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => [new THREE.BoxGeometry(w, h, d), pal, x, y, z, rx, ry, rz];
export const cy = (rt, rb, h, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 10) => [new THREE.CylinderGeometry(rt, rb, h, seg), pal, x, y, z, rx, ry, rz];
export const sp = (r, pal, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 12) => [new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), pal, x, y, z, 0, 0, 0, sx, sy, sz];
export const tor = (r, t, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 20) => [new THREE.TorusGeometry(r, t, 6, seg), pal, x, y, z, rx, ry, rz];
export const cn = (r, h, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8) => [new THREE.ConeGeometry(r, h, seg), pal, x, y, z, rx, ry, rz];
export const oc = (r, pal, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => [new THREE.OctahedronGeometry(r, 0), pal, x, y, z, rx, ry, rz, sx, sy, sz];
export const ico = (r, pal, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, det = 0) => [new THREE.IcosahedronGeometry(r, det), pal, x, y, z, 0, 0, 0, sx, sy, sz];
// copia espejo respecto al plano X=0 (x -> -x, giros en Y y Z invertidos)
export const mirror = (parts) => [...parts, ...parts.map(([g, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1]) => [g, p, -x, y, z, rx, -ry, -rz, sx, sy, sz])];
// anillo de N piezas alrededor del eje Y: fn(i, ángulo) devuelve la pieza
export const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, (i / n) * TAU));
export const lazy = (fn) => { let v = null; return () => v || (v = fn()); };
// aumento de vida con la oleada (1 + k por oleada, tope en la 26)
export const hpScale = (w, k = 0.1) => 1 + k * (Math.min(w, 26) - 1);
// cilindro entre dos puntos (patas, tubos, serpientes...)
const _up = new THREE.Vector3(0, 1, 0), _dv = new THREE.Vector3();
const _u = new THREE.Vector3(), _u2 = new THREE.Vector3();
export const rod = (ax, ay, az, bx, by, bz, r0, r1, pal, seg = 6) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1e-6; _q.setFromUnitVectors(_up, _dv.set(dx / L, dy / L, dz / L)); _e.setFromQuaternion(_q);
  return [new THREE.CylinderGeometry(r1, r0, L, seg), pal, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, _e.x, _e.y, _e.z];
};

/* ───────────── enemigo base ───────────── */
export class Enemy {
  constructor(M, type) {
    this.M = M; this.G = M.G; this.type = type; this.dead = false; this.state = 'spawn'; this.t = 0; this.age = 0; this.group = new THREE.Group(); this.flash = 0;
    this.seed = Math.random() * 100; this.hittable = true; this.armor = 1; this.score = 100; this.cy = 0.5; this.radius = 0.4; this.vel = new THREE.Vector3(); this.vw = new THREE.Vector3(); this.glowIdx = -1; this.sph = [];
    this.meshes = []; this.burn = 0; this.burnDps = 0; this.stun = 0; this.healBeam = 0;
  }
  addMesh(geo, parent = this.group, shadow = true) { const m = new THREE.Mesh(geo, this.M.mat); m.castShadow = shadow; parent.add(m); this.meshes.push(m); return m; }
  center(out) { return out.set(this.group.position.x, this.group.position.y + this.cy, this.group.position.z); }
  // esferas de impacto en el mundo: [{c, r, mult, zone}] (se calculan a partir de this.defs, relativas al grupo y giradas por su yaw)
  spheres() {
    const p = this.group.position, yaw = this.group.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), out = this.sph, k = this.group.scale.x;
    this.defs.forEach((d, i) => { const o = out[i] || (out[i] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.set(p.x + (d.x * c + d.z * s) * k, p.y + d.y * k, p.z + (-d.x * s + d.z * c) * k); o.r = d.r * k; o.mult = d.mult || 1; o.zone = d.zone || 'body'; o.weak = !!d.weak; o.part = d.part; });
    return out;
  }
  // esfera en coordenadas del mundo a partir de un punto local de un objeto 3D (cabezas que giran, armas, etc.)
  sphereAt(i, obj, lx, ly, lz, r, zone = 'armor', mult = 1, weak = false) {
    const o = this.sph[i] || (this.sph[i] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false });
    obj.updateWorldMatrix(true, false); o.c.set(lx, ly, lz).applyMatrix4(obj.matrixWorld); o.r = r * this.group.scale.x; o.mult = mult; o.zone = zone; o.weak = weak; o.part = undefined; return o;
  }
  hitSphereTest(pt, r) { if (!this.hittable) return false; for (const s of this.spheres()) if (s.c.distanceTo(pt) < s.r + r) return true; return false; }
  setFlash() { this.flash = 0.07; for (const m of this.meshes) m.material = this.M.flashMat; }
  tickFlash(dt) { if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) for (const m of this.meshes) m.material = m.userData.mat || this.M.mat; } }
  setGlow(x, y, z, size, c, a) { if (this.glowIdx < 0) this.glowIdx = this.M.allocGlow(); const b = this.M.glowBoost || 1; if (this.glowIdx >= 0) this.M.glow.set(this.glowIdx, x, y, z, size * (1 + (b - 1) * 0.6), c[0], c[1], c[2], Math.min(1, a * b), 0); }   // en el APAGÓN los ojos brillan más
  hideGlow() { if (this.glowIdx >= 0) { this.M.glow.set(this.glowIdx, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(this.glowIdx); this.glowIdx = -1; } }
  faceTo(target, rate, dt) { const dx = target.x - this.group.position.x, dz = target.z - this.group.position.z, want = Math.atan2(-dx, -dz); let d = ((want - this.group.rotation.y + Math.PI * 3) % TAU) - Math.PI; this.group.rotation.y += clamp(d, -rate * dt, rate * dt); }
  // movimiento por el suelo con rodeo de obstáculos: si algo lo frena (edificio, contenedor), da un paso lateral hasta pasar de largo
  slide(dt, dx, dz, sp, rad, lim = 0) {
    const P = this.group.position, G = this.G; if (sp === 0) { this._blk = 0; return 0; } if (this.chillT > 0) sp *= this.type === 'boss' ? 0.85 : 0.65;   // 5.4: BALAS CRIOGÉNICAS
    const sg = Math.sign(sp), a = Math.abs(sp); let l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    // vigilante de progreso: si en ~1.3 s casi no se ha desplazado (roza una pared o auto sin quedar "bloqueado" del todo), fuerza un rodeo largo y, si se repite, lo reubica
    if (this.age - (this._wLast === undefined ? -9 : this._wLast) > 0.4) { this._wT = 0; this._wx = P.x; this._wz = P.z; this._wf = 0; } this._wLast = this.age;
    if (this._sideT > 0) { this._sideT -= dt; const sx = -dz * this._side, sz = dx * this._side; dx = dx * 0.35 + sx * 0.94; dz = dz * 0.35 + sz * 0.94; l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    const p = { x: P.x + dx * a * sg * dt, z: P.z + dz * a * sg * dt };
    if (lim) { const rr = Math.hypot(p.x, p.z); if (rr > lim) { p.x *= lim / rr; p.z *= lim / rr; } }
    G.world.resolve(p, rad); const moved = Math.hypot(p.x - P.x, p.z - P.z); P.x = p.x; P.z = p.z;
    if (moved < a * dt * 0.45) { this._blk = (this._blk || 0) + dt; if (this._blk > 0.45 && !(this._sideT > 0)) { this._side = this._side ? -this._side : (Math.random() < 0.5 ? 1 : -1); this._sideT = 1.1 + Math.random() * 0.7; this._blk = 0; } }
    else this._blk = Math.max(0, (this._blk || 0) - dt * 2);
    // progreso hacia el jugador: si en ~4 s no se acerca ni 1.2 m (callejón estrecho entre auto y banca, oscila sin salir), lo reubica
    if (sg > 0) { const dd = Math.hypot(G.head.x - P.x, G.head.z - P.z); if (dd < 10 || this._bd === undefined || dd < this._bd - 1.2) { this._bd = dd; this._bdT = 0; } else { this._bdT += dt; if (this._bdT > 4) { this._bdT = 0; this._bd = dd; this._wf = 0; this.unstick(rad); } } }
    this._wT += dt;
    if (this._wT >= 1.3) {
      const disp = Math.hypot(P.x - this._wx, P.z - this._wz);
      if (disp < a * 1.3 * 0.4) {
        this._wf++; const px = -dz, pz = dx, okA = G.world.isFree(P.x + px * 2.6, P.z + pz * 2.6, rad), okB = G.world.isFree(P.x - px * 2.6, P.z - pz * 2.6, rad);
        this._side = okA && !okB ? 1 : okB && !okA ? -1 : (this._wf % 2 ? (this._side ? -this._side : 1) : (this._side || 1)); this._sideT = 1.8 + 0.4 * this._wf; this._blk = 0;
        if (this._wf >= 3) { this._wf = 0; this.unstick(rad); }
      } else this._wf = Math.max(0, this._wf - 1);
      this._wT = 0; this._wx = P.x; this._wz = P.z;
    }
    // atrapado en un rincón (árbol + banca, contenedores…): tras unos segundos reaparece más cerca del jugador
    if (moved < a * dt * 0.3) { this._stk = (this._stk || 0) + dt; if (this._stk > 2.4) this.unstick(rad); } else this._stk = Math.max(0, (this._stk || 0) - dt * 1.5);
    // polvo en cada paso (más grande y pesado en los robots grandes)
    this._fd = (this._fd || 0) + moved; const big = (this.radius || 0.6) > 1.1;
    if (this._fd > (big ? 2.3 : 1.7)) { this._fd = 0; const G = this.G; _u.set(P.x + R.range(-0.3, 0.3), 0.15, P.z + R.range(-0.3, 0.3)); G.fx.puff(_u, big ? 1.5 : 0.8, big ? 1.0 : 0.7, [0.42, 0.4, 0.37], 0.25); if (big && Math.random() < 0.6) G.fx.chunks && G.fx.chunks(_u, 2, 0.4, [0.4, 0.38, 0.34]); }
    return moved;
  }
  // detalles vivos de cada tipo: chisporroteo, vapor, partículas curativas...
  idleFx(dt) {
    const G = this.G, t = this.type, rnd = Math.random, c = this.center(_u2), e = G.fx.add;
    if (t === 'medusa') { if (rnd() < dt * 1.8) G.fx.arc(c, _u.set(c.x + R.range(-1.2, 1.2), c.y + R.range(-1, 0.4), c.z + R.range(-1.2, 1.2)), 0.025, [0.5, 1, 0.8], 0.8, 4, 0.18, 2); }
    else if (t === 'medic') { if (rnd() < dt * 9) e.emit(c.x + R.range(-0.5, 0.5), c.y - 0.2, c.z + R.range(-0.5, 0.5), 0, R.range(0.6, 1.2), 0, 0.9, 0.09, 0.02, 0.4, 1, 0.5, 0.8, 0, 0.3, 1); }
    else if (t === 'brute') { if (rnd() < dt * 4) { e.emit(c.x + R.range(-0.9, 0.9), c.y + R.range(0, 1), c.z + R.range(-0.9, 0.9), R.range(-1, 1), R.range(0.4, 1.4), R.range(-1, 1), 0.35, 0.05, 0.01, 1, 0.55, 0.2, 1, -4, 0.2, 1); } if (rnd() < dt * 2.5) G.fx.puff(_u.set(c.x + R.range(-0.5, 0.5), c.y + 0.9, c.z + R.range(-0.5, 0.5)), 0.7, 1.0, [0.5, 0.5, 0.52], 1.0); }
    else if (t === 'leaper') { if (rnd() < dt * 7) e.emit(c.x, c.y, c.z, R.range(-0.4, 0.4), R.range(0, 0.5), R.range(-0.4, 0.4), 0.5, 0.07, 0.01, 1, 0.4, 0.8, 0.8, 0, 0.5, 1); }
    else if (t === 'turret') { if (this.cd !== undefined && this.cd > 0 && rnd() < dt * 3) G.fx.puff(_u.set(c.x, c.y + 0.6, c.z), 0.5, 1.0, [0.35, 0.35, 0.38], 0.8); }
    else if (t === 'artillery') { if (rnd() < dt * 3) G.fx.puff(_u.set(c.x, c.y + 1.2, c.z), 0.6, 1.2, [0.3, 0.3, 0.32], 0.9); }
  }
  unstick(rad) {
    this._uc = (this._uc || 0) + 1; const G = this.G, P = this.group.position, h = G.head; this._stk = 0; this._sideT = 0; const base = Math.atan2(h.z - P.z, h.x - P.x);
    for (const dist of [4, 6, 8.5, 12]) for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, 3.14]) {
      const x = P.x + Math.cos(base + off) * dist, z = P.z + Math.sin(base + off) * dist;
      if (G.world.isFree(x, z, rad + 0.45)) { G.fx.puff(_u.set(P.x, 0.3, P.z), 1.2, 0.7, [0.45, 0.42, 0.38], 0.4); P.x = x; P.z = z; G.fx.puff(_u.set(x, 0.3, z), 1.2, 0.7, [0.45, 0.42, 0.38], 0.4); return true; }
    }
    return false;
  }
  // daño recibido: puede ser modificado o absorbido (escudos, jefes). Devuelve el daño que pasa (0 = absorbido)
  filterDamage(dmg) { return dmg; }
  pips() { return null; }                                       // jefes: lista de booleanos (true = vivo) para la barra de partes
  heal(n) { if (this.dead) return; this.hp = Math.min(this.maxHp, this.hp + n); }
  onDeath() { this.hideGlow(); }
}
