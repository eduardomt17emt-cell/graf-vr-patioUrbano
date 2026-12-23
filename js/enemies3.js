// enemies3.js — enemigos nuevos de la versión 4.2:
//   ENJAMBRE (oleada 12) grupo de 6–8 drones que vuelan en círculos, disparan y se lanzan en picada (cada dron cae de un tiro).
//   FANTASMA (oleada 16) casi invisible e inmune mientras se mueve; aparece a tu lado para atacar: ese es el momento de dispararle.
//   LADRÓN   (oleada 17) corre hacia ti, te roba escudo (o tiempo bala) con un rayo y huye a una puerta; si lo derribas, recuperas lo robado.
// Mismo estilo que enemies.js: geometría fusionada con la paleta y pocas llamadas de dibujo (el enjambre es UNA malla instanciada).
import * as THREE from 'three';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { Enemy, merge, bx, cy, sp, tor, cn, oc, mirror, lazy, hpScale, rod } from './enemybase.js';
import { CFG } from './config.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _fz = new THREE.Vector3(0, 0, -1);
const HP = Math.PI / 2;
// dron pequeño (lo comparten el ENJAMBRE y el jefe LEGIÓN): ala delta cromada con franja de neón y ojo rojo
export const droneGeo = lazy(() => merge([oc(0.17, 'chrome', 0, 0, 0, 1, 0.55, 1.5), bx(0.62, 0.025, 0.16, 'metalDark', 0, 0, 0.04), bx(0.6, 0.02, 0.035, 'magenta', 0, 0.016, 0.12), ...mirror([bx(0.05, 0.12, 0.1, 'eyeRed', 0.31, 0, 0.04), cn(0.03, 0.14, 'metalLight', 0.12, 0, 0.2, HP, 0, 0, 4)]), sp(0.06, 'eyeRed', 0, 0.02, -0.22, 1, 0.7, 1, 6)]));
const geos = lazy(() => {
  const g = {};
  /* FANTASMA: figura alta y delgada con capucha, brazos largos con cuchillas y cola de luz */
  g.phantom = merge([
    cy(0.22, 0.34, 1.0, 'metalDark', 0, 1.45, 0, 0, 0, 0, 8), sp(0.3, 'metalMid', 0, 1.95, 0, 1.1, 0.8, 0.9, 10), cn(0.4, 1.3, 'abyss', 0, 0.55, 0, Math.PI, 0, 0, 8),
    sp(0.22, 'metalDark', 0, 2.3, -0.05, 1, 1.1, 1.1, 10), cn(0.3, 0.62, 'abyss', 0, 2.42, 0.06, -0.25, 0, 0, 8), ...mirror([sp(0.045, 'ice', 0.08, 2.32, -0.22, 1.3, 0.7, 1, 6)]), bx(0.18, 0.03, 0.04, 'ice', 0, 2.24, -0.23),
    ...mirror([rod(0.3, 1.9, 0, 0.62, 1.35, -0.25, 0.07, 0.05, 'metalMid', 5), rod(0.62, 1.35, -0.25, 0.7, 0.75, -0.55, 0.05, 0.04, 'metalDark', 5), bx(0.05, 0.08, 1.05, 'ice', 0.72, 0.62, -0.95, -0.5, 0, 0), bx(0.12, 0.04, 0.35, 'metalLight', 0.72, 0.72, -0.58, -0.5, 0, 0)]),
    tor(0.36, 0.03, 'ice', 0, 1.55, 0, HP, 0, 0, 14), tor(0.3, 0.03, 'ice', 0, 1.2, 0, HP, 0, 0, 14), cn(0.2, 0.9, 'neon', 0, -0.1, 0, Math.PI, 0, 0, 6),
  ]);
  /* LADRÓN: robot bajo y veloz con un tanque de vidrio en la espalda (se llena de luz azul) y un brazo con garra */
  g.thief = merge([
    bx(0.7, 0.36, 0.9, 'metalDark', 0, 0.62, 0), bx(0.6, 0.1, 0.8, 'yellow', 0, 0.84, 0), sp(0.26, 'metalMid', 0, 0.7, -0.5, 1.2, 0.8, 0.9, 8), ...mirror([sp(0.07, 'eyeAmber', 0.12, 0.76, -0.72, 1, 0.8, 0.6, 6)]),
    ...mirror([tor(0.24, 0.07, 'rubber', 0.42, 0.26, -0.28, 0, HP, 0, 10), tor(0.24, 0.07, 'rubber', 0.42, 0.26, 0.32, 0, HP, 0, 10), cy(0.1, 0.1, 0.12, 'metalLight', 0.42, 0.26, -0.28, 0, 0, HP, 8), cy(0.1, 0.1, 0.12, 'metalLight', 0.42, 0.26, 0.32, 0, 0, HP, 8)]),
    cy(0.3, 0.3, 0.12, 'metalMid', 0, 0.86, 0.15, 0, 0, 0, 12), cy(0.3, 0.3, 0.12, 'metalMid', 0, 1.6, 0.15, 0, 0, 0, 12), ...[0, 1, 2, 3].map((i) => cy(0.03, 0.03, 0.7, 'metalLight', Math.cos(i * HP + 0.78) * 0.28, 1.23, 0.15 + Math.sin(i * HP + 0.78) * 0.28, 0, 0, 0, 4)),
    rod(0.25, 0.8, -0.2, 0.35, 1.35, -0.55, 0.06, 0.05, 'metalMid', 5), cn(0.1, 0.28, 'yellow', 0.36, 1.4, -0.72, -HP, 0, 0, 4), sp(0.06, 'blue', 0.36, 1.4, -0.86),
  ]);
  g.tank = merge([cy(0.26, 0.26, 0.62, 'glass', 0, 0, 0, 0, 0, 0, 12)]);
  g.core = merge([cy(0.18, 0.18, 0.6, 'blue', 0, 0, 0, 0, 0, 0, 10)]);
  return g;
});
// material fantasmal (semitransparente y aditivo): el fantasma "en fase" casi no se ve
const ghostMat = lazy(() => new THREE.MeshBasicMaterial({ color: 0x8cf4ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
export const warm3 = (G) => { geos(); droneGeo(); const m = ghostMat(); if (G && !warm3.done) { warm3.done = true; const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), m); mesh.position.y = -50; G.scene.add(mesh); try { G.renderer.compile(mesh, G.camera); } catch (e) { /* opcional */ } G.scene.remove(mesh); mesh.geometry.dispose(); } };

/* ───────────── ENJAMBRE ─────────────
   Una nube de drones da vueltas a media distancia, dispara chispas y, cada poco, un dron se marca en rojo y se lanza en picada.
   Cada dron cae de un tiro; el enjambre termina cuando no queda ninguno. */
class Swarm extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'swarm'); this.gateColor = [1, 0.35, 0.5]; this.wave = wave; this.n = wave >= 18 ? 8 : 6; this.cy = 0; this.radius = 1.8; this.score = 260;
    this.inst = new THREE.InstancedMesh(droneGeo(), M.mat, this.n); this.inst.frustumCulled = false; this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.inst); this.meshes.push(this.inst);
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 3.2, g.outZ);
    this.dp = new Float32Array(this.n * 3); this.on = new Uint8Array(this.n).fill(1); this.dhp = new Float32Array(this.n).fill(Math.round(15 * hpScale(wave, 0.06))); this.ph = Array.from({ length: this.n }, () => R.range(0, TAU));
    for (let i = 0; i < this.n; i++) { this.dp[i * 3] = g.outX; this.dp[i * 3 + 1] = 3.2; this.dp[i * 3 + 2] = g.outZ; }
    this.maxHp = this.hp = this.dhp[0] * this.n; this.ang = R.range(0, TAU); this.dir = R.sign(); this.diveT = R.range(2, 3.2); this.shotT = R.range(1, 2); this.dive = null; this.buzz = 0;
  }
  setFlash() { }
  tickFlash() { }
  alive() { let k = 0; for (let i = 0; i < this.n; i++) k += this.on[i]; return k; }
  spheres() {
    const out = this.sph; let k = 0;
    for (let i = 0; i < this.n; i++) { if (!this.on[i]) continue; const o = out[k] || (out[k] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); o.r = 0.46; o.zone = 'body'; o.mult = 1; o.weak = false; o.part = i; k++; }
    out.length = k; return out;
  }
  // cada dron cae de un tiro; las explosiones dañan a todos los cercanos y las habilidades (cadena, pulso) al más próximo.
  // Devuelve el daño que de verdad se aplicó: así la vida total (this.hp) siempre es la suma de los drones vivos.
  filterDamage(dmg, info, point) {
    this.fixHp(); let tot = 0; const hit = (i, d) => { const a = Math.min(d, this.dhp[i]); this.dhp[i] -= d; tot += a; if (this.dhp[i] <= 0.01) this.pop(i, true); };
    if (info.part !== undefined && this.on[info.part]) hit(info.part, dmg);
    else if (point) {
      const area = info.kind === 'explosion', R2 = area ? 3.4 : 99; let best = -1, bd = R2;
      for (let i = 0; i < this.n; i++) { if (!this.on[i]) continue; const d = Math.hypot(this.dp[i * 3] - point.x, this.dp[i * 3 + 1] - point.y, this.dp[i * 3 + 2] - point.z); if (area && d < R2) hit(i, dmg * clamp(1.3 - d / R2, 0.4, 1)); else if (!area && d < bd) { bd = d; best = i; } }
      if (best >= 0) hit(best, dmg);
    }
    if (!this.alive()) tot = Math.max(tot, this.hp + 1);
    return tot;
  }
  // la vida de cada dron sigue a la vida total (modo infinito, RELÁMPAGO): se ajusta la primera vez
  fixHp() { if (this._hpOk) return; this._hpOk = true; const f = this.maxHp / Math.max(1, this.dhp[0] * this.n); if (Math.abs(f - 1) > 0.01) for (let i = 0; i < this.n; i++) this.dhp[i] *= f; }
  pop(i, shot) {
    const G = this.G; this.on[i] = 0; _w.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); G.fx.sparks(_w, 10, { speed: 5, color: [1, 0.45, 0.5], size: 0.05, life: 0.5, grav: 9 }); G.fx.flare(_w, 1.0, [1, 0.4, 0.45], 0.1, 3);
    if (shot) { G.audio.play('orbHit', { pos: _w, vol: 0.7, pitch: 1.5 }); G.score.add(30, _w, ''); } if (this.dive && this.dive.i === i) this.dive = null;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.t += dt; if (this.dead) return; this.fixHp();
    if (this.state === 'spawn') { this.hittable = this.t > 0.4; if (this.t > 0.8) this.state = 'fly'; }
    // el centro de la nube da vueltas alrededor del jugador a 8–11 m
    this.ang += this.dir * dt * (0.4 + 0.02 * this.wave); const D = 8.5 + 2.2 * Math.sin(this.age * 0.6 + this.seed);
    _t.set(head.x + Math.cos(this.ang) * D, 2.8 + Math.sin(this.age * 1.3) * 0.7, head.z + Math.sin(this.ang) * D); const rr = Math.hypot(_t.x, _t.z), lim = CFG.ARENA_R - 3; if (rr > lim) { _t.x *= lim / rr; _t.z *= lim / rr; this.dir = -this.dir; }
    P.lerp(_t, 1 - Math.exp(-(this.state === 'spawn' ? 0.8 : 1.4) * dt));
    // picada: un dron se marca en rojo y se lanza hacia donde estabas
    if (this.state !== 'spawn' && G.state === 'playing') {
      this.diveT -= dt; if (!this.dive && this.diveT <= 0) { this.diveT = R.range(2.4, 3.6) - Math.min(1, this.wave * 0.03); const c = []; for (let i = 0; i < this.n; i++) if (this.on[i]) c.push(i); if (c.length) { this.dive = { i: R.pick(c), t: 0, tgt: new THREE.Vector3(head.x, head.y - 0.25, head.z) }; G.audio.play('lock', { pos: P, vol: 0.8 }); } }
      this.shotT -= dt; if (this.shotT <= 0) { this.shotT = R.range(1.1, 1.8); const i = R.int(0, this.n - 1); if (this.on[i] && !(this.dive && this.dive.i === i)) { _w.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); _v.copy(head); _v.y -= 0.3; _v.addScaledVector(G.player.vel, 0.25); _v.sub(_w).normalize(); this.M.orb(_w, _v, 13, 5 + this.wave * 0.15, [1, 0.35, 0.45], 0.14, { style: 'bolt' }); } }
    }
    this.buzz -= dt; if (this.buzz <= 0) { this.buzz = 1.4; G.audio.play('swarm', { pos: P, vol: 0.45, pitch: 1.4 }); }
    const k = 1 - Math.exp(-5 * dt);
    for (let i = 0; i < this.n; i++) {
      const b = i * 3; if (!this.on[i]) { _m.makeScale(0, 0, 0); this.inst.setMatrixAt(i, _m); continue; }
      let x = this.dp[b], y = this.dp[b + 1], z = this.dp[b + 2];
      if (this.dive && this.dive.i === i) {
        const d = this.dive; d.t += dt;
        if (d.t < 0.6) { _t.set(P.x + Math.cos(i) * 2, P.y + 1.2, P.z + Math.sin(i) * 2); x += (_t.x - x) * k; y += (_t.y - y) * k; z += (_t.z - z) * k; this.setGlow(x, y, z, 0.9 + d.t, [1, 0.2, 0.2], 0.5 + 0.4 * Math.sin(d.t * 40)); }
        else { _v.set(d.tgt.x - x, d.tgt.y - y, d.tgt.z - z); const L = _v.length(); _v.normalize(); const st = Math.min(L, 15 * dt); x += _v.x * st; y += _v.y * st; z += _v.z * st; this.setGlow(x, y, z, 1.0, [1, 0.25, 0.2], 0.8); G.fx.streaks.add(this.dp[b], this.dp[b + 1], this.dp[b + 2], x, y, z, 0.05, 1, 0.3, 0.3, 0.8, 0, 1.4);
          const near = Math.hypot(head.x - x, head.y - y, head.z - z) < 0.95; if (near || L < 0.3) { this.dp[b] = x; this.dp[b + 1] = y; this.dp[b + 2] = z; this.boom(i, near); continue; } }
      } else {
        const a = this.age * (1.8 + (i % 3) * 0.3) + this.ph[i], r = 1.3 + 0.5 * Math.sin(this.age * 1.1 + i); _t.set(P.x + Math.cos(a) * r, P.y + Math.sin(a * 1.7 + i) * 0.6, P.z + Math.sin(a) * r);
        x += (_t.x - x) * k; y += (_t.y - y) * k; z += (_t.z - z) * k;
      }
      _v.set(x - this.dp[b], y - this.dp[b + 1], z - this.dp[b + 2]); if (_v.lengthSq() < 1e-6) _v.set(head.x - x, 0, head.z - z); _v.normalize(); _q.setFromUnitVectors(_fz, _v);
      this.dp[b] = x; this.dp[b + 1] = y; this.dp[b + 2] = z; _m.compose(_s.set(x - P.x, y - P.y, z - P.z), _q, _w.set(1.2, 1.2, 1.2)); this.inst.setMatrixAt(i, _m);
    }
    this.inst.instanceMatrix.needsUpdate = true; if (!this.dive) this.hideGlow();
    if (!this.alive() && !this.dead) { this.hp = 0; this.M.vanish(this); }
  }
  // el dron en picada explota (si te alcanza, te hace daño)
  boom(i, hit) {
    const G = this.G; _w.set(this.dp[i * 3], this.dp[i * 3 + 1], this.dp[i * 3 + 2]); this.on[i] = 0; this.hp = Math.max(0, this.hp - this.dhp[i]); this.dive = null; this.hideGlow();
    G.fx.explosion(_w, 0.45, { color: [1, 0.35, 0.4], shake: 0.12 }); G.audio.play('boom', { pos: _w, vol: 0.6, pitch: 1.4 });
    const d = G.head.distanceTo(_w); if (G.state === 'playing' && (hit || d < 1.7)) { const ps = G.srcE; G.srcE = { type: 'swarm', label: 'Enjambre' }; G.player.hurt(9 + this.wave * 0.25, _w); G.srcE = ps; }
  }
  center(out) { return out.copy(this.group.position); }
  deathFx(p) { const G = this.G; G.fx.sparks(p, 16, { speed: 6, color: [1, 0.45, 0.5], size: 0.06, life: 0.6, grav: 8 }); G.fx.flare(p, 1.6, [1, 0.4, 0.5], 0.12, 3); }
  onDeath() { this.hideGlow(); this.inst.dispose(); }
}

/* ───────────── FANTASMA ─────────────
   En fase es casi invisible y las balas lo atraviesan. Aparece a tu lado (sonido de desgarro y destello), levanta las cuchillas
   y ataca: mientras es sólido recibe daño (la cabeza más). Luego se desvanece y vuelve a cazar. */
class Phantom extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'phantom'); const gm = geos(); this.gateColor = [0.55, 0.95, 1]; this.wave = wave; this.S = 1.15; this.group.scale.setScalar(this.S);
    this.body = new THREE.Group(); this.group.add(this.body); this.mesh = this.addMesh(gm.phantom, this.body, false);
    this.maxHp = this.hp = Math.round(95 * hpScale(wave, 0.1)); this.score = 280; this.cy = 1.55 * this.S; this.radius = 0.6;
    this.defs = [{ x: 0, y: 1.45, z: 0, r: 0.45, zone: 'body' }, { x: 0, y: 0.75, z: 0, r: 0.35, zone: 'body' }, { x: 0, y: 2.3, z: -0.04, r: 0.24, mult: 2, zone: 'head', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0.4, g.outZ); this.st = 'hunt'; this.cd = R.range(1.6, 2.6); this.phase(true); this.tgt = new THREE.Vector3(); this.pickSpot();
  }
  // en fase: material fantasmal, sin daño y fuera del radar
  phase(on) { this.phased = on; this.hittable = !on; const m = on ? ghostMat() : this.M.mat; this.mesh.material = m; this.mesh.userData.mat = m; }
  setFlash() { if (!this.phased) super.setFlash(); }
  filterDamage(dmg) { return this.phased ? 0 : dmg; }                       // en fase nada le hace daño (ni explosiones ni habilidades)
  pickSpot() { const G = this.G, a = R.range(0, TAU), d = R.range(9, 14); this.tgt.set(G.head.x + Math.cos(a) * d, 0.4, G.head.z + Math.sin(a) * d); const r = Math.hypot(this.tgt.x, this.tgt.z), lim = CFG.ARENA_R - 4; if (r > lim) this.tgt.multiplyScalar(lim / r); }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, B = this.body; this.age += dt; this.t += dt; const playing = G.state === 'playing';
    B.position.y = Math.sin(this.age * 2.2 + this.seed) * 0.12; B.rotation.z = Math.sin(this.age * 1.4) * 0.05;
    const dist = Math.hypot(head.x - P.x, head.z - P.z);
    if (this.st === 'hunt') {                                          // se desliza en fase hacia un punto de emboscada
      _v.set(this.tgt.x - P.x, 0, this.tgt.z - P.z); const l = _v.length(); if (l > 0.3) { _v.normalize(); P.x += _v.x * Math.min(l, 6.5 * dt); P.z += _v.z * Math.min(l, 6.5 * dt); } else this.pickSpot();
      this.faceTo(head, 3, dt); if (Math.random() < dt * 8) G.fx.add.emit(P.x + R.range(-0.4, 0.4), P.y + R.range(0.3, 2.4), P.z + R.range(-0.4, 0.4), 0, 0.4, 0, 0.7, 0.12, 0.02, 0.55, 0.95, 1, 0.5, 0, 0.5, 1);
      this.cd -= dt; if (this.cd <= 0 && playing && dist < 26) this.blink();
    } else if (this.st === 'form') {                                   // se materializa: aviso de 0.5 s
      const k = clamp(this.t / 0.5, 0, 1); this.faceTo(head, 8, dt); this.setGlow(P.x, P.y + 1.6 * this.S, P.z, 0.6 + 1.6 * k, [0.55, 0.95, 1], 0.3 + 0.5 * k); if (this.t > 0.28 && this.phased) this.phase(false);
      if (this.t > 0.5) { this.st = 'strike'; this.t = 0; this.done = false; G.audio.play('charge', { pos: P, dur: 0.45, vol: 0.6, pitch: 1.6 }); }
    } else if (this.st === 'strike') {                                 // levanta las cuchillas y corta (o lanza 3 esquirlas si estás lejos)
      this.faceTo(head, 5, dt); const k = clamp(this.t / 0.5, 0, 1); B.rotation.x = -0.35 * k; this.setGlow(P.x, P.y + 1.5 * this.S, P.z, 1.2, [0.6, 0.95, 1], 0.5);
      if (this.t > 0.5 && !this.done) { this.done = true; B.rotation.x = 0.4;
        if (dist < 3.6) { _v.set(head.x - P.x, 0, head.z - P.z).normalize(); G.fx.arc(_w.set(P.x - _v.z * 1.2, 1.4, P.z + _v.x * 1.2), _t.set(P.x + _v.z * 1.2 + _v.x * 1.5, 1.0, P.z - _v.x * 1.2 + _v.z * 1.5), 0.06, [0.6, 0.95, 1], 1, 5, 0.25, 4); G.audio.play('dash', { pos: P, vol: 0.9, pitch: 1.4 }); if (playing && G.player.alive) { G.player.hurt(15 + this.wave * 0.35, P); G.player.vel.addScaledVector(_v, 4); } }
        else { this.center(_w); _w.y += 0.4; _v.copy(head); _v.y -= 0.3; _v.sub(_w).normalize(); for (let i = -1; i <= 1; i++) { _s.copy(_v).applyAxisAngle(_t.set(0, 1, 0), i * 0.16); this.M.orb(_w, _s, 14, 8 + this.wave * 0.2, [0.55, 0.95, 1], 0.18, { style: 'shard' }); } G.audio.play('orb', { pos: P, vol: 0.8, pitch: 1.5 }); }
      }
      if (this.t > 1.5) { this.st = 'fade'; this.t = 0; B.rotation.x = 0; }
    } else if (this.st === 'fade') {
      if (this.t > 0.35 && !this.phased) { this.phase(true); this.hideGlow(); G.fx.add.emit(P.x, P.y + 1.4, P.z, 0, 0.5, 0, 0.5, 1.4, 0.2, 0.55, 0.95, 1, 0.6, 0, 0, 3); }
      if (this.t > 0.5) { this.st = 'hunt'; this.cd = R.range(2.4, 3.8); this.pickSpot(); }
    }
    this.tickFlash(dt);
  }
  // aparece de golpe a tu costado o a tu espalda (4–5 m)
  blink() {
    const G = this.G, P = this.group.position, head = G.head; G.fx.add.emit(P.x, P.y + 1.4, P.z, 0, 0, 0, 0.4, 1.6, 0.2, 0.55, 0.95, 1, 0.8, 0, 0, 3);
    G.camera.getWorldDirection(_v); const l = Math.hypot(_v.x, _v.z) || 1, fx = _v.x / l, fz = _v.z / l;           // hacia donde miras (también en VR)
    for (const off of [2.2, -2.2, Math.PI, 1.4, -1.4]) { const a = Math.atan2(fz, fx) + off, d = R.range(3.6, 4.8), x = head.x + Math.cos(a) * d, z = head.z + Math.sin(a) * d; if (G.world.isFree(x, z, 0.7)) { P.x = x; P.z = z; break; } }
    G.fx.ring(_w.set(P.x, 0.2, P.z), 0.3, 2.6, [0.55, 0.95, 1], 0.4); G.audio.play('blink', { pos: P, vol: 1 }); this.st = 'form'; this.t = 0;
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 0.9, { color: [0.55, 0.95, 1], shake: 0.12 }); G.fx.sparks(p, 24, { speed: 6, color: [0.6, 0.95, 1], size: 0.07, life: 0.8, grav: 3 }); G.fx.ring(p, 0.5, 5, [0.55, 0.95, 1], 0.5); }
  onDeath() { this.hideGlow(); }
}

/* ───────────── LADRÓN ─────────────
   Corre en zigzag hasta ti, te conecta un rayo y te roba escudo (si no tienes, tiempo bala) mientras su tanque se llena de luz azul.
   Con el botín huye hacia una puerta: si llega, se lo lleva. Esquivar (impulso) corta el rayo. Si lo derribas, recuperas lo robado. */
class Thief extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'thief'); const gm = geos(); this.gateColor = [1, 0.85, 0.25]; this.wave = wave; this.S = 1.15; this.group.scale.setScalar(this.S);
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.thief, this.body);
    this.tank = this.addMesh(gm.tank, this.body, false); this.tank.position.set(0, 1.23, 0.15); this.coreM = this.addMesh(gm.core, this.body, false); this.coreM.position.set(0, 1.23, 0.15); this.coreM.scale.set(1, 0.05, 1);
    this.maxHp = this.hp = Math.round(80 * hpScale(wave, 0.1)); this.score = 240; this.cy = 0.8 * this.S; this.radius = 0.6;
    this.defs = [{ x: 0, y: 0.65, z: 0, r: 0.55, zone: 'body' }, { x: 0, y: 1.23, z: 0.15, r: 0.34, mult: 1.8, zone: 'core', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.st = 'run'; this.loot = { sh: 0, en: 0 }; this.zz = R.range(0, TAU); this.drainT = 0; this.wheel = 0;
  }
  get carried() { return this.loot.sh + this.loot.en; }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, playing = G.state === 'playing'; this.age += dt; this.t += dt;
    const dist = Math.hypot(head.x - P.x, head.z - P.z), fill = clamp(this.carried / 45, 0, 1); this.coreM.scale.set(1, 0.05 + 0.95 * fill, 1); this.coreM.position.y = 1.23 - 0.3 * (1 - (0.05 + 0.95 * fill));
    if (this.state === 'spawn') { this.hittable = this.t > 0.3; if (this.t > 0.5) this.state = 'go'; }
    if (this.st === 'run') {                                           // zigzag hacia ti
      this.zz += dt * 3.2; let dx = head.x - P.x, dz = head.z - P.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const w = Math.sin(this.zz) * 0.9;
      const los = dist < 7 && G.world.raycast(_w.set(P.x, 1.2, P.z), _v.set(head.x - P.x, head.y - 1.2, head.z - P.z).normalize(), dist) < 0;   // sin línea de vista sigue rodeando (no se queda parado)
      const moved = this.slide(dt, dx - dz * w, dz + dx * w, dist > 5 || !los ? 7.4 : 0, 0.6); this.faceTo(head, 8, dt); this.wheel += moved * 3;
      if (los && playing && G.player.alive) { this.st = 'drain'; this.t = 0; this.drainT = 0; G.audio.play('lock', { pos: P, vol: 0.9 }); if (!G._thiefTip) { G._thiefTip = 1; G.ui.hint('¡Un LADRÓN te roba el escudo! Esquiva (impulso) para cortar el rayo y derríbalo antes de que huya', 4.5); } }
    } else if (this.st === 'drain') {                                  // rayo que roba: primero escudo, luego tiempo bala
      this.faceTo(head, 8, dt); this.body.getWorldPosition(_w); _w.y = P.y + 1.3 * this.S; _t.set(head.x, head.y - 0.45, head.z);
      G.fx.arc(_w, _t, 0.05, [0.35, 0.7, 1], 1, 7, 0.35, 5); G.fx.arc(_w, _t, 0.02, [1, 1, 1], 0.8, 7, 0.35, 6); this.setGlow(_w.x, _w.y, _w.z, 0.8 + fill * 1.2, [0.35, 0.65, 1], 0.5);
      this.drainT -= dt; if (this.drainT <= 0) { this.drainT = 0.25; const Pl = G.player; let got = 0;
        if (Pl.shield > 0) { got = Math.min(Pl.shield, 4); Pl.shield -= got; this.loot.sh += got; } else if (Pl.energy > 0) { got = Math.min(Pl.energy, 6); Pl.energy -= got; this.loot.en += got; } else { Pl.hurt(2, P); }
        G.audio.play('drain', { pos: P, vol: 0.7 }); }
      const broken = dist > 9 || (G.player.dashT || 0) > 0 || !playing; if (broken || this.carried >= 45 || this.t > 3.4) { this.hideGlow(); if (broken && this.carried < 8) { this.st = 'run'; } else this.flee(); }
    } else if (this.st === 'flee') {                                   // huye a la puerta más lejana; si llega, se lleva el botín
      const g = this.gate, dx = g.outX - P.x, dz = g.outZ - P.z, l = Math.hypot(dx, dz); const moved = this.slide(dt, dx, dz, 8.6, 0.6, CFG.ARENA_R + 6); this.wheel += moved * 3;
      _v.set(dx, 0, dz); this.group.rotation.y = damp(this.group.rotation.y, Math.atan2(-dx, -dz), 8, dt); this.setGlow(P.x, P.y + 1.4 * this.S, P.z, 1.4, this.glowCol || [0.35, 0.65, 1], 0.45 + 0.2 * Math.sin(this.age * 10));
      if (l < 2.2) this.escape();
    }
    this.body.position.y = Math.abs(Math.sin(this.wheel)) * 0.04; this.tickFlash(dt);
  }
  flee() {
    const G = this.G, P = this.group.position; let best = null, bd = -1; for (const g of G.world.gates) { const d = Math.hypot(g.outX - G.head.x, g.outZ - G.head.z) - Math.hypot(g.outX - P.x, g.outZ - P.z) * 0.6; if (d > bd) { bd = d; best = g; } }
    this.gate = best; this.st = 'flee'; this.t = 0; G.audio.play('dash', { pos: P, vol: 0.8, pitch: 1.2 }); if (this.carried >= 8) G.ui.toast('¡EL LADRÓN HUYE!', 1.4, 'Derríbalo para recuperar tu botín');
  }
  escape() {
    const G = this.G, P = this.group.position; G.fx.beam(P.x, 0.2, P.z, P.x, 12, P.z, 0.3, [1, 0.85, 0.3], 0.6, 1); G.audio.play('portal', { pos: P, vol: 0.9 });
    if (this.carried >= 4) G.ui.toast('EL LADRÓN ESCAPÓ', 1.6, 'Se llevó ' + Math.round(this.loot.sh) + ' de escudo' + (this.loot.en >= 1 ? ' y ' + Math.round(this.loot.en) + ' de tiempo bala' : ''));
    this.M.vanish(this);
  }
  deathFx(p) {
    const G = this.G; if (this.onGold) this.onGold(p); G.fx.explosion(p, 0.9, { color: [0.4, 0.7, 1], shake: 0.15 }); G.fx.sparks(p, 18, { speed: 6, color: [0.5, 0.8, 1], size: 0.07, life: 0.7, grav: 8 });
    if (this.carried >= 2) {                                             // devuelve lo robado
      const P = G.player; if (this.loot.sh) P.addShield(this.loot.sh); if (this.loot.en) P.energy = Math.min(100, P.energy + this.loot.en);
      G.fx.ring(p, 0.4, 3.5, [0.4, 0.75, 1], 0.5); G.fx.popup('+' + Math.round(this.carried) + ' RECUPERADO', _w.copy(p).add(_t.set(0, 0.8, 0)), '#7ab8ff', 1); G.audio.play('pickup', { vol: 0.9, pitch: 1.2 }); if (this.st === 'flee') G.score.add(200, null, '¡BOTÍN RECUPERADO!');
    }
  }
  onDeath() { this.hideGlow(); }
}

export const EXTRA3 = { swarm: Swarm, phantom: Phantom, thief: Thief };
