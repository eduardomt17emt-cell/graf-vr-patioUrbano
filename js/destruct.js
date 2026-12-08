// destruct.js — escenario destructible: los AUTOS tienen vida (a la mitad se rompen sus vidrios y sueltan humo; a cero
// explotan con daño en área y quedan como un casco bajo que sigue dando cobertura) y los VIDRIOS de las paradas se rompen
// en fragmentos. Al cambiar un obstáculo se actualiza su colisión (enemigos, jugador y física) para que nadie se atore.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { R, TAU, clamp } from './util.js';

const CAR_HP = 260, PANE_HP = 26, CAR_SRC = { type: 'car', label: 'Autos' };
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function huskGeometry() {
  const P = [], add = (geo, pal, x, y, z, rx = 0, rz = 0) => { let g = geo.clone(); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); TX.paint(g, pal); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); P.push(g); };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(B(1.8, 0.42, 4.1), 'black', 0, 0.36, 0, 0.02, 0.03); add(B(1.5, 0.32, 2.0), 'metalDark', 0.05, 0.74, 0.3, -0.06, -0.08); add(B(1.3, 0.05, 1.4), 'black', 0.1, 0.92, 0.35, 0.1, 0.12);
  add(B(1.9, 0.16, 0.12), 'metalDark', 0, 0.3, -2.12, 0.2); add(B(0.5, 0.1, 0.08), 'hot', -0.5, 0.5, -2.1);
  for (const [sx, sz] of [[-0.9, -1.36], [0.92, -1.3], [-0.92, 1.36], [0.9, 1.34]]) add(new THREE.CylinderGeometry(0.28, 0.3, 0.2, 10).rotateZ(Math.PI / 2), 'rubber', sx, 0.2, sz);
  return mergeGeometries(P, false);
}

export class Destruct {
  constructor(G) {
    this.G = G; const W = G.world; this.cars = W.cars || []; this.panes = W.panes || [];
    this.husk = new THREE.InstancedMesh(huskGeometry(), W.palMat, Math.max(1, this.cars.length)); this.husk.castShadow = this.husk.receiveShadow = true; this.husk.frustumCulled = false; G.scene.add(this.husk);
    for (const car of this.cars) { car.col.onHit = (d, p) => this.hitCar(car, d, p); car.col0 = { hx: car.col.hx, hz: car.col.hz, h: car.col.h }; }
    for (const pn of this.panes) pn.col.onHit = (d, p) => this.hitPane(pn, d, p);
    W.blast = (p, r, d) => this.blast(p, r, d);
    this.reset();
  }
  reset() {
    const W = this.G.world, ph = this.G.physics;
    for (const car of this.cars) {
      car.hp = CAR_HP; car.state = 'ok'; car.smokeT = 0; car.fire = 0; car.mesh.visible = true; W.carGlass.setMatrixAt(car.i, car.glassM); this.husk.setMatrixAt(car.i, ZERO);
      if (car.lights) for (const gi of car.lights) W.glow.setAlpha(gi, 0.6);                              // faros encendidos otra vez
      Object.assign(car.col, car.col0); this.reshape(car.col);
    }
    if (W.carGlass) W.carGlass.instanceMatrix.needsUpdate = true; this.husk.instanceMatrix.needsUpdate = true;
    for (const pn of this.panes) {
      pn.hp = PANE_HP; if (pn.broken) { pn.broken = false; W.colliders.push(pn.col); if (pn.col.body && ph) ph.w.addBody(pn.col.body); }
      W.paneMesh.setMatrixAt(pn.i, pn.m);
    }
    if (W.paneMesh) W.paneMesh.instanceMatrix.needsUpdate = true;
  }
  // ajusta el cuerpo de física (cannon) a la nueva caja de colisión
  reshape(c) { const b = c.body; if (!b || !b.shapes[0] || !b.shapes[0].halfExtents) return; b.shapes[0].halfExtents.set(c.hx, c.h / 2, c.hz); b.shapes[0].updateConvexPolyhedronRepresentation(); b.shapes[0].updateBoundingSphereRadius(); b.updateBoundingRadius(); b.position.y = c.h / 2; b.aabbNeedsUpdate = true; }

  /* ───── autos ───── */
  hitCar(car, dmg, p) {
    if (car.state === 'dead' || !(dmg > 0)) return; const G = this.G; car.hp -= dmg;
    if (p) G.fx.sparks(p, 4, { speed: 3, color: [1, 0.8, 0.5], size: 0.04, life: 0.25, grav: 6 });
    if (car.state === 'ok' && car.hp <= CAR_HP * 0.5) this.crackCar(car);
    if (car.hp <= 0) this.explodeCar(car);
  }
  crackCar(car) {
    const G = this.G, W = G.world; car.state = 'damaged'; W.carGlass.setMatrixAt(car.i, ZERO); W.carGlass.instanceMatrix.needsUpdate = true; _v.set(car.x, 1.2, car.z);
    this.shards(_v, 22, 1.6); G.audio.play('shatter', { pos: _v, vol: 0.9 }); G.fx.puff(_v, 1.2, 1.4, [0.25, 0.25, 0.28], 0.8);
  }
  explodeCar(car) {
    const G = this.G, W = G.world, c = car.col; if (car.state === 'dead') return; if (car.state === 'ok') this.crackCar(car); car.state = 'dead'; car.fire = 10;
    car.mesh.visible = false; _m.makeRotationY(car.rot).setPosition(car.x, 0, car.z); this.husk.setMatrixAt(car.i, _m); this.husk.instanceMatrix.needsUpdate = true;
    if (car.lights) for (const gi of car.lights) W.glow.setAlpha(gi, 0);                                // un casco quemado no tiene faros
    c.hx = 0.9; c.hz = 2.02; c.h = 0.95; this.reshape(c);                                               // queda un casco bajo: sigue siendo cobertura
    _v.set(car.x, 0.9, car.z); const ps = G.srcE; G.srcE = CAR_SRC; G.physics.explode(_v, 6.5, 150, { big: true, playerScale: 0.8 }); G.srcE = ps;
    G.fx.explosion(_v.set(car.x, 1.4, car.z), 1.4, { shake: 0.6 }); G.fx.shockwave(car.x, car.z, 8, [1, 0.55, 0.2], 0.6); G.fx.chunks(_v, 14, 1.4, [1, 0.5, 0.2]);
    G.score.add(150, _v.set(car.x, 2, car.z), 'AUTO'); G.stats.cars++; G.progress.onCar();
  }
  /* ───── vidrios ───── */
  hitPane(pn, dmg, p) { if (pn.broken) return; pn.hp -= dmg; if (pn.hp <= 0) this.breakPane(pn); }
  breakPane(pn) {
    const G = this.G, W = G.world; if (pn.broken) return; pn.broken = true; W.paneMesh.setMatrixAt(pn.i, ZERO); W.paneMesh.instanceMatrix.needsUpdate = true;
    const k = W.colliders.indexOf(pn.col); if (k >= 0) W.colliders.splice(k, 1); if (pn.col.body) G.physics.w.removeBody(pn.col.body);        // ya no estorba a nadie
    _v.set(pn.x, 1.1, pn.z); this.shards(_v, 26, pn.w * 0.5); G.audio.play('shatter', { pos: _v, vol: 1 }); G.score.add(20, _v, '');
  }
  shards(p, n, spread) {
    const D = this.G.fx.debris;
    for (let i = 0; i < n; i++) { const a = R.range(0, TAU), sp = R.range(1.5, 5); D.emit(p.x + R.range(-spread, spread), p.y + R.range(-0.6, 0.8), p.z + R.range(-spread * 0.4, spread * 0.4), Math.cos(a) * sp, R.range(1, 4), Math.sin(a) * sp, R.range(0.04, 0.1), [0.75, 0.9, 1], [0.45, 0.6, 0.75], R.range(0.8, 1.4), 0.3); }
  }
  // explosiones (barriles, granadas, autos…) dañan autos y rompen vidrios cercanos
  blast(p, r, dmg) {
    for (const car of this.cars) { if (car.state === 'dead') continue; const d = Math.hypot(car.x - p.x, car.z - p.z) - 1.2; if (d < r) this.hitCar(car, dmg * 0.6 * clamp(1 - Math.max(0, d) / r, 0.3, 1), null); }
    for (const pn of this.panes) { if (pn.broken) continue; if (Math.hypot(pn.x - p.x, pn.z - p.z) < r + 0.6) this.breakPane(pn); }
  }

  update(dt) {
    const G = this.G;
    for (const car of this.cars) {
      if (car.state === 'damaged') { car.smokeT -= dt; if (car.smokeT <= 0) { car.smokeT = 0.18; _v.set(car.x - Math.sin(car.rot) * 1.4, 1.2, car.z - Math.cos(car.rot) * 1.4); G.fx.puff(_v, 0.9, 1.8, [0.2, 0.2, 0.22], 1.0); } }
      else if (car.state === 'dead' && car.fire > 0) { car.fire -= dt; if (Math.random() < dt * 26) G.fx.add.emit(car.x + R.range(-0.8, 0.8), 0.9, car.z + R.range(-1.6, 1.6), R.range(-0.2, 0.2), R.range(1.5, 3), R.range(-0.2, 0.2), R.range(0.4, 0.8), 0.45, 0.05, 1, R.range(0.35, 0.6), 0.1, 0.85, -0.5, 1, 1); if (Math.random() < dt * 4) G.fx.puff(_v.set(car.x, 1.4, car.z), 1.3, 2.2, [0.16, 0.15, 0.15], 1.2); }
    }
  }
}
