// physics.js — física (cannon-es): pelotas, cajas, barriles explosivos, conos, plataformas móviles,
// aros de básquet y el sistema de "agarrar / jalar / lanzar" con las dos manos (VR) o el ratón (PC).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { CFG } from './config.js';
import { LAYOUT } from './world.js';
import * as TX from './textures.js';
import { Billboards } from './billboards.js';
import { clamp, R, TAU, deg, seeded } from './util.js';

const BARREL_SRC = { type: 'barrel', label: 'Barriles' };
const KINDS = {
  ball:   { n: 16, mass: 0.62, r: 0.125, hit: 14, speedHit: 1.1 },
  crate:  { n: 20, mass: 6.0, r: 0.4, hit: 26, speedHit: 3.2 },
  barrel: { n: 20, mass: 14, r: 0.42, hit: 30, speedHit: 1.5 },
  cone:   { n: 14, mass: 1.3, r: 0.3, hit: 6, speedHit: 0.4 },
  // objetos que se USAN al agarrarlos (grip en VR, clic derecho / E en PC): munición, botiquín (cura 25%) y batería de escudo
  ammo:    { n: 3, mass: 3.0, r: 0.3, hit: 0, speedHit: 0, use: true, glow: [1, 0.85, 0.3], label: '+MUNICIÓN', col: '#ffd84a', y0: 0.2 },
  medkit:  { n: 3, mass: 1.5, r: 0.26, hit: 0, speedHit: 0, use: true, glow: [1, 0.3, 0.3], label: '+VIDA', col: '#6dff8d', y0: 0.12 },
  battery: { n: 3, mass: 2.0, r: 0.22, hit: 0, speedHit: 0, use: true, glow: [0.35, 0.75, 1], label: '+ESCUDO', col: '#7aa2ff', y0: 0.21 },
};

export class Physics {
  constructor(G) {
    this.G = G; const scene = G.scene, world = G.world;
    const w = this.w = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
    w.allowSleep = true; w.sleepSpeedLimit = 0.15; w.sleepTimeLimit = 0.6; w.solver.iterations = 7; w.broadphase = new CANNON.SAPBroadphase(w);
    const mg = this.mGround = new CANNON.Material('suelo'), mb = this.mBall = new CANNON.Material('pelota'), mx = this.mBox = new CANNON.Material('caja');
    w.addContactMaterial(new CANNON.ContactMaterial(mg, mb, { friction: 0.45, restitution: 0.78 }));
    w.addContactMaterial(new CANNON.ContactMaterial(mg, mx, { friction: 0.6, restitution: 0.1 }));
    w.addContactMaterial(new CANNON.ContactMaterial(mb, mx, { friction: 0.35, restitution: 0.55 }));
    w.addContactMaterial(new CANNON.ContactMaterial(mx, mx, { friction: 0.5, restitution: 0.08 }));
    w.addContactMaterial(new CANNON.ContactMaterial(mb, mb, { friction: 0.2, restitution: 0.8 }));

    /* — suelo, muro invisible alto (contiene objetos) y estáticos del escenario — */
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: mg }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(ground);
    const scenery = this.scenery = [];                                // (en realidad mixta se quitan: solo queda el piso)
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU, r = CFG.WALL_R - 0.25, b = new CANNON.Body({ mass: 0, material: mx });
      b.addShape(new CANNON.Box(new CANNON.Vec3((TAU * r) / 60 * 0.56, 6, 0.3)));
      b.position.set(Math.sin(a) * r, 6, -Math.cos(a) * r); b.quaternion.setFromEuler(0, -a, 0); w.addBody(b); scenery.push(b);
    }
    for (const c of world.colliders) {
      const b = new CANNON.Body({ mass: 0, material: mx }), h = c.h || 1.0;
      if (c.k === 'c') b.addShape(new CANNON.Cylinder(c.r, c.r, h, 12)), b.position.set(c.x, h / 2, c.z);
      else b.addShape(new CANNON.Box(new CANNON.Vec3(c.hx, h / 2, c.hz))), b.position.set(c.x, h / 2, c.z), b.quaternion.setFromEuler(0, c.rot, 0);
      if (c.dyn) b.type = CANNON.Body.KINEMATIC; c.body = b;
      w.addBody(b); scenery.push(b);
    }
    for (const h of world.hoops) {                                    // tablero y aro con esferas pequeñas
      const bb = new CANNON.Body({ mass: 0, material: mx }); bb.addShape(new CANNON.Box(new CANNON.Vec3(0.9, 0.52, 0.04))); bb.position.set(0, 3.55, h.bbZ); w.addBody(bb); scenery.push(bb);
      const rim = new CANNON.Body({ mass: 0, material: mb });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; rim.addShape(new CANNON.Sphere(0.035), new CANNON.Vec3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)); }
      rim.position.set(0, h.y, h.z); w.addBody(rim); scenery.push(rim);
    }

    /* — props dinámicos (instanciados: una llamada de dibujo por tipo) — */
    const ballTex = TX.makeBall(), crateTex = TX.makeCrate(), barrelTex = TX.makeBarrel(), stripe = TX.makeStripe(), batTex = TX.makeBattery(); batTex.repeat.set(2, 1);
    const mats = {
      ball: new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.62, metalness: 0 }),
      crate: new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.78, metalness: 0.1 }),
      barrel: new THREE.MeshStandardMaterial({ map: barrelTex, roughness: 0.45, metalness: 0.6 }),
      cone: new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6, metalness: 0 }),
      ammo: new THREE.MeshStandardMaterial({ map: TX.makeAmmoBox(), roughness: 0.7, metalness: 0.2 }),
      medkit: new THREE.MeshStandardMaterial({ map: TX.makeMedkit(), roughness: 0.5, metalness: 0.05, emissive: 0x330000 }),
      battery: new THREE.MeshStandardMaterial({ map: batTex, roughness: 0.35, metalness: 0.5, emissive: 0x08204a }),
    };
    const geos = {
      ball: new THREE.SphereGeometry(0.125, 22, 16),
      crate: new THREE.BoxGeometry(0.8, 0.8, 0.8),
      barrel: new THREE.CylinderGeometry(0.34, 0.34, 0.95, 20),
      cone: new THREE.ConeGeometry(0.2, 0.7, 14).translate(0, 0.0, 0),
      ammo: new THREE.BoxGeometry(0.56, 0.38, 0.38),
      medkit: new THREE.BoxGeometry(0.46, 0.24, 0.32),
      battery: new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16),
    };
    this.props = []; this.meshes = {};
    for (const [kind, K] of Object.entries(KINDS)) {
      const im = new THREE.InstancedMesh(geos[kind], mats[kind], K.n); im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im); this.meshes[kind] = im;
      for (let i = 0; i < K.n; i++) {
        const body = new CANNON.Body({ mass: K.mass, material: kind === 'ball' ? mb : mx, linearDamping: kind === 'ball' ? 0.02 : 0.12, angularDamping: 0.25, allowSleep: true });
        if (kind === 'ball') body.addShape(new CANNON.Sphere(0.125));
        else if (kind === 'crate') body.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.4, 0.4)));
        else if (kind === 'barrel') body.addShape(new CANNON.Cylinder(0.34, 0.34, 0.95, 12));
        else if (kind === 'ammo') body.addShape(new CANNON.Box(new CANNON.Vec3(0.28, 0.19, 0.19)));
        else if (kind === 'medkit') body.addShape(new CANNON.Box(new CANNON.Vec3(0.23, 0.12, 0.16)));
        else if (kind === 'battery') body.addShape(new CANNON.Cylinder(0.14, 0.14, 0.42, 10));
        else body.addShape(new CANNON.Cylinder(0.06, 0.2, 0.7, 10));
        const p = { kind, i, body, im, mass: K.mass, r: K.r, held: null, pulled: null, dead: false, respawnAt: 0, hp: kind === 'barrel' ? 40 : 1e9, cool: 0, fuse: 0, sndT: 0, scored: 0, prev: new THREE.Vector3() };
        body.addEventListener('collide', (e) => this._onCollide(p, e));
        w.addBody(body); this.props.push(p);
      }
    }
    // posiciones iniciales: las primeras rodean la cancha (diseño a mano); las demás se reparten por el resto de la arena (semilla fija)
    const fixedPos = LAYOUT.props || {};                                  // (cada arena trae las suyas; las que falten se reparten solas)
    const rng = seeded(31), taken = [];
    const spot = (minR, maxR, gap = 2.0) => {
      for (let k = 0; k < 160; k++) {
        const a = rng() * TAU, d = minR + rng() * (maxR - minR), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (!world.isFree(x, z, 1.0) || Math.hypot(x - CFG.START[0], z - CFG.START[1]) < 4 || (LAYOUT.movers || []).some((m) => Math.abs(z - m.z) < 1.8 && Math.abs(x - m.cx) < m.amp + 2.6) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < gap)) continue;
        if (world.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 8)) continue;
        taken.push([x, z]); return [x, z];
      }
      return [0, 14];
    };
    for (const kind of Object.keys(KINDS)) {
      const list = this.props.filter((p) => p.kind === kind); const y0 = KINDS[kind].y0 || (kind === 'ball' ? 0.5 : kind === 'crate' ? 0.4 : kind === 'barrel' ? 0.48 : 0.35);
      list.forEach((p, i) => { const f = (fixedPos[kind] || [])[i]; const q = f || (() => { const [x, z] = spot(KINDS[kind].use ? 9 : 7, CFG.ARENA_R - (KINDS[kind].use ? 8 : 3.5), KINDS[kind].use ? 6 : 2); return [x, y0, z]; })(); p.body.position.set(q[0], q[1] + (kind === 'ball' ? i * 0.01 : 0), q[2]); });
    }
    this.barrels = this.props.filter((p) => p.kind === 'barrel');
    // halos que delatan los objetos utilizables (se ven de lejos)
    this.usable = this.props.filter((p) => KINDS[p.kind].use); this.halo = new Billboards(this.usable.length * 2, { renderOrder: 12 }); scene.add(this.halo.mesh);
    this.usable.forEach((p) => { p.hi = this.halo.add(0, -200, 0, 0, 0, 0, 0, 0, 0); p.hi2 = this.halo.add(0, -200, 0, 0, 0, 0, 0, 0, 2); });

    /* — plataformas móviles (carros de carga con trayecto definido) — */
    this.movers = [];
    const ct = TX.makeContainer(); ct.repeat.set(3, 1);
    const moverGeo = new THREE.BoxGeometry(2.2, 0.85, 1.25);
    this.moverMesh = new THREE.InstancedMesh(moverGeo, new THREE.MeshStandardMaterial({ map: ct, roughness: 0.55, metalness: 0.6 }), (LAYOUT.movers || []).length); this.moverMesh.castShadow = this.moverMesh.receiveShadow = true;
    const defs = LAYOUT.movers || [], MCOL = ['#e0b020', '#e07a20', '#2a8fd0', '#c0392b', '#7a3dff', '#20b080'];
    defs.forEach((d, i) => this.moverMesh.setColorAt(i, new THREE.Color(d.c || MCOL[i % MCOL.length]))); scene.add(this.moverMesh);
    defs.forEach((d, i) => { const c = { k: 'b', x: d.cx, z: d.z, hx: 1.1, hz: 0.62, rot: 0, h: 0.85, dyn: true }; world.colliders.push(c); const b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: mx }); b.addShape(new CANNON.Box(new CANNON.Vec3(1.1, 0.425, 0.625))); b.position.set(d.cx, 0.425, d.z); w.addBody(b); this.movers.push({ ...d, c, body: b, x: d.cx, vx: 0 }); });
    this.mverts = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._qi = new THREE.Quaternion();
    this.beacons = this.movers.map((m) => world.glow.add(m.x, 1.25, m.z, 1.1, 1.0, 0.6, 0.1, 1.0, 0, 0, 1.4));

    /* — manos (agarre) — */
    const mkHand = () => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), vel: new THREE.Vector3(), want: false, prop: null, pulling: null, rel: 0, quat: new THREE.Quaternion() });
    this.hands = [mkHand(), mkHand()];
    this.score = { hoops: 0 }; this.throwBoost = 1; this.propDmg = 1; this.boomMult = 1;
    this.props.forEach((p) => { p.home = [p.body.position.x, p.body.position.y, p.body.position.z]; });
    this.sync();
  }

  // Nueva partida: objetos a su lugar inicial y mejoras en cero
  reset() {
    this.throwBoost = 1; this.propDmg = 1; this.boomMult = 1; this.score.hoops = 0;
    for (const h of this.hands) { h.prop = null; h.pulling = null; h.want = false; }
    for (const p of this.props) {
      p.held = null; p.pulled = null; p.dead = false; p.hp = p.kind === 'barrel' ? 40 : 1e9; p.fuse = 0; p.cool = 0; p.scored = 0; p.sndT = 0;
      p.body.type = CANNON.Body.DYNAMIC; p.body.updateMassProperties(); p.body.position.set(p.home[0], p.home[1], p.home[2]); p.body.velocity.setZero(); p.body.angularVelocity.setZero();
      p.body.quaternion.set(0, 0, 0, 1); p.body.wakeUp(); p.prev.set(p.home[0], p.home[1], p.home[2]); p.mrOff = false;
    }
    this.sync(); if (this.G.mr) this.setMR(true);
  }

  _onCollide(p, e) {
    const imp = Math.abs(e.contact.getImpactVelocityAlongNormal ? e.contact.getImpactVelocityAlongNormal() : 0), now = this.G.time;
    if (imp > 2.0 && now - p.sndT > 0.09 && !p.dead) {
      p.sndT = now; const bp = p.body.position;
      this.G.audio.play(p.kind === 'ball' ? 'bounce' : p.kind === 'crate' ? 'crate' : p.kind === 'barrel' ? 'barrelHit' : 'cone', { pos: bp, vol: clamp(imp / 9, 0.12, 1) });
    }
    if (p.kind === 'barrel' && imp > 11 && !p.dead) p.fuse = Math.max(p.fuse, 0.04);
  }

  /* ───── utilidades de consulta ───── */
  alive() { return this.props.filter((p) => !p.dead); }
  // Rayo contra los props (esferas): devuelve {prop, dist}
  rayProps(o, d, maxD) {
    let best = null, bd = maxD;
    for (const p of this.props) {
      if (p.dead || p.held) continue; const b = p.body.position, rx = b.x - o.x, ry = b.y - o.y, rz = b.z - o.z;
      const t = rx * d.x + ry * d.y + rz * d.z; if (t < 0 || t > bd) continue;
      const cx = rx - d.x * t, cy = ry - d.y * t, cz = rz - d.z * t, rr = p.kind === 'ball' ? 0.14 : p.r * 0.9;
      if (cx * cx + cy * cy + cz * cz < rr * rr) { bd = t; best = p; }
    }
    return best ? { prop: best, dist: bd } : null;
  }

  damageProp(p, dmg, from) {
    if (p.dead || p.kind !== 'barrel') return;
    p.hp -= dmg; if (p.hp <= 0) p.fuse = Math.max(p.fuse, 0.05);
  }

  /* ───── explosiones ───── */
  // empuje sin explosión (pisadas, aterrizajes de jefes): solo mueve los objetos cercanos
  shove(pos, radius, strength = 8) {
    for (const p of this.props) {
      if (p.dead || p.held) continue; const b = p.body.position, d = Math.hypot(b.x - pos.x, b.y - pos.y, b.z - pos.z); if (d >= radius) continue;
      const k = (1 - d / radius) * strength * Math.sqrt(p.mass), dx = (b.x - pos.x) / (d || 1), dz = (b.z - pos.z) / (d || 1); p.body.wakeUp(); p.body.applyImpulse(new CANNON.Vec3(dx * k, 0.55 * k, dz * k));
    }
  }
  explode(pos, radius, dmg, { fromBarrel = null, playerScale = 0.5, big = true, wid = undefined } = {}) {
    if (this.G.burnWebs && pos.y < 2.5) this.G.burnWebs(pos.x, pos.z, radius * 0.8);                       // 5.3: las explosiones queman telarañas
    const G = this.G, v = new THREE.Vector3();
    G.fx.explosion(pos, radius / 4.2, { shake: big ? 0.6 : 0.35 });
    G.audio.play(big ? 'bigBoom' : 'boom', { pos, vol: 1 });
    // enemigos
    for (const e of G.enemies.list) {
      if (e.dead) continue; const d = e.center(v).distanceTo(pos) - e.radius * 0.6;
      if (d < radius && dmg > 0) G.enemies.damage(e, dmg * clamp(1 - Math.max(0, d) / radius, 0.25, 1), e.center(v), { kind: 'explosion', burst: true, dir: v.clone().sub(pos).normalize(), wid });
    }
    // props
    for (const p of this.props) {
      if (p.dead || p === fromBarrel) continue; const b = p.body.position, d = Math.hypot(b.x - pos.x, b.y - pos.y, b.z - pos.z);
      if (d < radius * 1.2) {
        const k = (1 - d / (radius * 1.2)) * 9 * Math.sqrt(p.mass), dx = (b.x - pos.x) / (d || 1), dy = (b.y - pos.y) / (d || 1) + 0.6, dz = (b.z - pos.z) / (d || 1);
        p.body.wakeUp(); if (p.held) continue; p.body.applyImpulse(new CANNON.Vec3(dx * k, dy * k, dz * k));
        if (p.kind === 'barrel' && d < radius * 0.8) p.fuse = p.fuse > 0 ? p.fuse : 0.12 + Math.random() * 0.12;
      }
    }
    // escenario destructible (autos, vidrios)
    if (G.world.blast && dmg > 0) G.world.blast(pos, radius, dmg);
    // jugador
    const hd = G.head.distanceTo(pos);
    if (hd < radius && playerScale > 0) G.player.hurt(dmg * 0.55 * playerScale * clamp(1 - hd / radius, 0.2, 1), pos);
    G.player.nudge(pos, radius);
  }

  killProp(p) {
    p.dead = true; p.respawnAt = this.G.time + (p.kind === 'barrel' ? 16 : KINDS[p.kind].use ? R.range(28, 40) : 6);
    this._release(p); p.body.type = CANNON.Body.STATIC; p.body.position.set(0, -60, 0); p.body.velocity.setZero(); p.body.updateMassProperties();
  }
  // Realidad mixta: quita los obstáculos invisibles del escenario y acerca los objetos a tu alrededor (a 1.5–4.5 m)
  setMR(on) {
    const G = this.G;
    for (const b of this.scenery) { if (on) { if (this.w.bodies.includes(b)) this.w.removeBody(b); } else if (!this.w.bodies.includes(b)) this.w.addBody(b); }
    for (const c of G.world.colliders) if (c.dyn && c.body) { if (on) { if (this.w.bodies.includes(c.body)) this.w.removeBody(c.body); } else if (!this.w.bodies.includes(c.body)) this.w.addBody(c.body); }
    // en un cuarto no caben 80 objetos: se quedan 2 pelotas, 2 cajas, 3 barriles y uno de cada objeto útil
    const KEEP = { ball: 2, crate: 2, barrel: 3, cone: 0, ammo: 1, medkit: 1, battery: 1 }, cnt = {};
    for (const p of this.props) {
      if (p.held) continue;
      if (on) {
        cnt[p.kind] = (cnt[p.kind] || 0) + 1;
        if (cnt[p.kind] > KEEP[p.kind]) { this.killProp(p); p.respawnAt = Infinity; p.mrOff = true; continue; }
      } else if (p.mrOff) { p.mrOff = false; p.dead = false; p.body.type = CANNON.Body.DYNAMIC; p.body.updateMassProperties(); }
      else if (p.dead) continue;
      if (on && p.dead) { p.dead = false; p.body.type = CANNON.Body.DYNAMIC; p.body.updateMassProperties(); }
      const k = Object.values(cnt).reduce((a, v) => a + v, 0), [x, z] = on ? this.mrSpot(k, 10) : [p.home[0], p.home[2]], y = on ? 0.6 : p.home[1];
      p.body.position.set(x, y, z); p.body.velocity.setZero(); p.body.angularVelocity.setZero(); p.body.quaternion.set(0, 0, 0, 1); p.body.wakeUp(); p.prev.set(x, y, z);
    }
    this.sync();
  }
  mrSpot(i = Math.random() * 40, n = 40) {
    const [cx, cz] = CFG.START, a = (i / Math.max(1, n)) * TAU * 3.7 + R.range(-0.2, 0.2), d = 1.5 + ((i * 0.618) % 1) * 3;
    return [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
  }
  respawn(p) {
    const G = this.G, [x, z] = G.mr ? this.mrSpot() : G.world.randomSpot(3, CFG.ARENA_R - 3, 0.8, G.head, 5);
    p.dead = false; p.hp = p.kind === 'barrel' ? 40 : 1e9; p.fuse = 0; p.body.type = CANNON.Body.DYNAMIC; p.body.updateMassProperties();
    p.body.position.set(x, p.kind === 'ball' ? 3 : 2.0, z); p.body.velocity.setZero(); p.body.angularVelocity.set(R.range(-2, 2), R.range(-2, 2), R.range(-2, 2)); p.body.quaternion.setFromEuler(R.range(0, 6), R.range(0, 6), R.range(0, 6)); p.body.wakeUp();
    G.fx.ring(new THREE.Vector3(x, 0.15, z), 0.3, 2.4, [0.35, 0.9, 1], 0.5); G.fx.flare(new THREE.Vector3(x, 1.2, z), 1.4, [0.4, 0.9, 1], 0.25, 0);
  }

  /* ───── agarre ───── */
  setHand(i, pos, dir, vel, quat) { const h = this.hands[i]; h.pos.copy(pos); h.dir.copy(dir); h.vel.copy(vel); if (quat) h.quat.copy(quat); }
  _release(p) { if (p.held) { p.held.prop = null; p.held = null; } if (p.pulled) { p.pulled.pulling = null; p.pulled = null; } }
  _take(h, p, i) {
    h.pulling = null; p.pulled = null; if (p.held) return;
    if (KINDS[p.kind].use) { this.use(p, i); return; }
    h.prop = p; p.held = h; h.heldIdx = i;
    p.body.type = CANNON.Body.KINEMATIC; p.body.velocity.setZero(); p.body.angularVelocity.setZero(); p.body.wakeUp();
    this.G.audio.play('grab', { pos: p.body.position, vol: 0.8 }); this.G.input.haptic(i, 0.5, 70);
  }
  // usar un objeto interactivo al agarrarlo
  use(p, i) {
    const G = this.G, K = KINDS[p.kind], P = G.player, at = new THREE.Vector3(p.body.position.x, p.body.position.y + 0.3, p.body.position.z); let label = K.label;
    if (p.kind === 'ammo') { const got = G.weapons.ammoBox(); if (!got) { G.weapons.coolDown(); P.energy = Math.min(100, P.energy + 30); label = G.weapons.hasAmmoWeapons() ? 'MUNICIÓN LLENA' : 'REFRIGERANTE'; } G.audio.play('equip', { vol: 0.9 }); }
    else if (p.kind === 'medkit') { P.heal(P.hpMax * 0.25); G.audio.play('heal', { vol: 1 }); }
    else { P.addShield(40); G.audio.play('pickup', { vol: 1, pitch: 0.8 }); }
    G.fx.popup(label, at, K.col, 0.9); G.fx.ring(at, 0.2, 1.8, K.glow, 0.45); G.fx.sparks(at, 14, { speed: 3, color: K.glow, size: 0.05, life: 0.5, grav: 0 }); G.input.haptic(i, 0.6, 90);
    this.killProp(p);
  }
  throwFrom(i, vel) {
    const h = this.hands[i], p = h.prop; if (!p) return false;
    h.prop = null; p.held = null; p.body.type = CANNON.Body.DYNAMIC; p.body.updateMassProperties(); p.body.wakeUp();
    const gain = (p.kind === 'barrel' ? 0.8 : p.kind === 'crate' ? 0.95 : 1.25) * this.throwBoost;
    const sp = vel.length(), k = sp > 24 ? 24 / sp : 1;
    p.body.velocity.set(vel.x * gain * k, vel.y * gain * k, vel.z * gain * k); p.body.angularVelocity.set(R.range(-6, 6), R.range(-6, 6), R.range(-6, 6)); p.cool = 0.15;
    this.G.audio.play('throw', { pos: p.body.position, vol: clamp(sp / 12, 0.3, 1) }); this.G.input.haptic(i, 0.35, 50); this.throws = (this.throws || 0) + 1; return true;
  }
  grabbing(i) { return !!(this.hands[i].prop || this.hands[i].pulling); }

  _updateHand(i, dt) {
    const h = this.hands[i], G = this.G;
    if (h.want && !h.prop && !h.pulling) {
      let best = null, bd = 1e9;
      for (const p of this.props) { if (p.dead || p.held) continue; const b = p.body.position, d = Math.hypot(b.x - h.pos.x, b.y - h.pos.y, b.z - h.pos.z) - p.r; if (d < bd) { bd = d; best = p; } }
      if (best && bd < 0.32) this._take(h, best, i);
      else {
        const cosMax = Math.cos(deg(11)); let cand = null, sc = 1e9;
        for (const p of this.props) {
          if (p.dead || p.held || p.pulled) continue; const b = p.body.position, vx = b.x - h.pos.x, vy = b.y - h.pos.y, vz = b.z - h.pos.z, d = Math.hypot(vx, vy, vz);
          if (d < 0.4 || d > 11) continue; const c = (vx * h.dir.x + vy * h.dir.y + vz * h.dir.z) / d;
          if (c > cosMax) { const s = d * (1.6 - c); if (s < sc) { sc = s; cand = p; } }
        }
        if (cand) { h.pulling = cand; cand.pulled = h; cand.body.wakeUp(); G.audio.play('pull', { pos: cand.body.position, vol: 0.7 }); G.input.haptic(i, 0.25, 90); }
      }
    }
    if (h.pulling) {
      const p = h.pulling;
      if (!h.want || p.dead) { h.pulling = null; p.pulled = null; }
      else {
        const b = p.body.position, tx = h.pos.x + h.dir.x * 0.3, ty = h.pos.y + h.dir.y * 0.3, tz = h.pos.z + h.dir.z * 0.3;
        const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = Math.hypot(dx, dy, dz);
        if (d < 0.38) this._take(h, p, i);
        else { const sp = clamp(4 + d * 3.2, 0, 15) / d; p.body.velocity.set(dx * sp, dy * sp + 0.6, dz * sp); p.body.wakeUp(); p.body.angularVelocity.scale(0.9, p.body.angularVelocity); }
      }
    }
    if (h.prop) {
      const p = h.prop; if (p.dead) { h.prop = null; return; }
      const off = 0.16 + p.r * (p.kind === 'ball' ? 1 : 0.9);
      p.body.position.set(h.pos.x + h.dir.x * off, h.pos.y + h.dir.y * off, h.pos.z + h.dir.z * off);
      p.body.velocity.set(h.vel.x, h.vel.y, h.vel.z); p.body.angularVelocity.set(0, 0, 0);
      if (!h.want) G.input.releaseGrab(i);
    }
  }

  /* ───── actualización ───── */
  update(dt, gdt) {
    const G = this.G, time = G.time;
    // movimiento de las plataformas (kinematic)
    this.movers.forEach((m, k) => {
      const x = m.cx + Math.sin(time * m.spd + m.ph) * m.amp, vx = Math.cos(time * m.spd + m.ph) * m.amp * m.spd;
      m.x = x; m.c.x = x; m.body.position.set(x, 0.425, m.z); m.body.velocity.set(vx, 0, 0);
      this._p.set(x, 0.425, m.z); this._m.compose(this._p, this._qi, this._s); this.moverMesh.setMatrixAt(k, this._m);
      G.world.glow.setPos(this.beacons[k], x, 1.25, m.z);
    });
    this.moverMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) this._updateHand(i, dt);
    if (gdt > 0) this.w.step(1 / 60, gdt, 4);

    // props: respawn, explosiones, daño por impacto, canastas
    const v = new THREE.Vector3();
    for (const p of this.props) {
      const b = p.body;
      if (p.dead) { if (time > p.respawnAt) this.respawn(p); continue; }
      if (p.fuse > 0 && (p.fuse -= gdt) <= 0 && p.kind === 'barrel') { p.fuse = 0; v.set(b.position.x, b.position.y + 0.3, b.position.z); this.killProp(p); const ps = G.srcE; G.srcE = BARREL_SRC; this.explode(v, 6.0 * Math.sqrt(this.boomMult), 190 * this.boomMult, { fromBarrel: p }); G.srcE = ps; G.score.add(25, v, 'barril'); continue; }
      p.cool -= gdt;
      if (b.position.y < -2 || Math.hypot(b.position.x, b.position.z) > CFG.WALL_R + 2) this.respawn(p);
      if (p.held) continue;
      const sp = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z);
      if (sp > 3.0 && p.cool <= 0 && !KINDS[p.kind].use) {                  // daño a enemigos por golpe
        v.set(b.position.x, b.position.y, b.position.z);
        for (const e of G.enemies.list) {
          if (e.dead) continue; const k = KINDS[p.kind];
          if (e.hitSphereTest(v, p.r)) {
            if (p.kind === 'barrel' && sp > 5.5) { p.fuse = 0.02; break; }
            const dmg = (k.hit + sp * k.speedHit * (p.mass > 3 ? 2.2 : 1)) * (p.kind === 'ball' && sp < 6 ? 0.5 : 1) * this.propDmg;
            G.enemies.damage(e, dmg, v, { kind: 'prop', prop: p.kind, burst: true, dir: new THREE.Vector3(b.velocity.x, b.velocity.y, b.velocity.z).normalize() });
            if (G.perks.grenade) G.abilities.onPropHit(p, e, v);
            b.velocity.set(-b.velocity.x * 0.35, Math.abs(b.velocity.y) * 0.4 + 1.5, -b.velocity.z * 0.35); p.cool = 0.25; G.audio.play('propHit', { pos: v, vol: 0.9 });
            break;
          }
        }
      }
      if (p.kind === 'ball') {                                                // canasta
        for (const h of G.world.hoops) {
          if (p.prev.y > h.y + 0.01 && b.position.y <= h.y + 0.01 && b.velocity.y < 0 && p.scored < time - 1.5 && Math.hypot(b.position.x - h.x, b.position.z - h.z) < 0.22) {
            p.scored = time; this.score.hoops++; G.onHoop(new THREE.Vector3(h.x, h.y + 0.3, h.z));
          }
        }
        p.prev.set(b.position.x, b.position.y, b.position.z);
      }
    }
    this.sync();
  }

  sync() {
    const m = this._m, q = this._q, p = this._p, s = this._s, zero = new THREE.Vector3(0, 0, 0);
    for (const pr of this.props) {
      const b = pr.body;
      if (pr.dead) { m.compose(p.set(0, -80, 0), q.identity(), zero); }
      else { p.set(b.position.x, b.position.y, b.position.z); q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); m.compose(p, q, s); }
      pr.im.setMatrixAt(pr.i, m);
    }
    for (const k in this.meshes) this.meshes[k].instanceMatrix.needsUpdate = true;
    if (this.halo) { const t = this.G.rtime; for (const pr of this.usable) { const c = KINDS[pr.kind].glow, b = pr.body.position; if (pr.dead) { this.halo.set(pr.hi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.halo.set(pr.hi2, 0, -200, 0, 0, 0, 0, 0, 0, 2); continue; } const k = 0.75 + 0.25 * Math.sin(t * 3 + pr.i); this.halo.set(pr.hi, b.x, b.y + 0.15, b.z, 1.3 * k, c[0], c[1], c[2], 0.55, 0); this.halo.set(pr.hi2, b.x, 0.06, b.z, 1.1 + 0.3 * ((t * 0.8 + pr.i * 0.3) % 1), c[0], c[1], c[2], 0.5 * (1 - ((t * 0.8 + pr.i * 0.3) % 1)), 2); } this.halo.update(t); }
  }
}
