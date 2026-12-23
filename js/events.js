// events.js — eventos de oleada (cada uno con su banner):
//   APAGÓN    poca luz, los ojos de los enemigos brillan y el arma lleva linterna
//   TORMENTA  lluvia, relámpagos y rayos que caen en zonas marcadas con un anillo de aviso
//   CÁPSULAS  caen del cielo con un círculo de advertencia y sueltan enemigos
//   RELÁMPAGO 30 segundos de enjambre de enemigos débiles con bono de puntos
//   NIEBLA TÓXICA  nubes verdes que se arrastran hacia ti: adentro pierdes vida poco a poco
//   GRAVEDAD BAJA  todo flota: objetos, granadas, chispas, escombros y botín caen despacio
//   METEORITOS     caen rocas encendidas donde aparece un círculo naranja; dañan a todos, enemigos incluidos
//   5.4: RONDA DE ÉLITES  casi todas las máquinas de la oleada salen como élite (valen el doble)
//        BOMBARDEO        aviones cruzan el cielo soltando una fila de bombas sobre tu zona
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { CFG } from './config.js';
import { clamp, R, TAU, GRAV } from './util.js';
import { bomberGeo } from './enemies6.js';

export const EVENTS = {
  blackout: { name: 'APAGÓN', hint: 'Se fue la luz: los ojos de las máquinas brillan más · tu arma lleva linterna' },
  storm: { name: 'TORMENTA', hint: 'Caen rayos donde aparecen anillos blancos en el piso: ¡aléjate de ellos!' },
  pods: { name: 'CÁPSULAS', hint: 'Caen cápsulas del cielo con enemigos dentro: sal del círculo rojo' },
  blitz: { name: 'RELÁMPAGO', hint: '¡30 segundos de enjambre! Cada baja vale +50 extra' },
  toxic: { name: 'NIEBLA TÓXICA', hint: 'Nubes verdes se arrastran hacia ti: dentro pierdes vida, muévete para salir' },
  lowgrav: { name: 'GRAVEDAD BAJA', hint: 'Todo flota: los objetos y las granadas vuelan más lejos y el botín cae despacio' },
  meteors: { name: 'LLUVIA DE METEORITOS', hint: 'Caen meteoritos donde ves un círculo naranja: también aplastan a las máquinas' },
  elitewave: { name: 'RONDA DE ÉLITES', hint: 'Casi todas las máquinas de esta oleada salen como élite: valen el doble' },
  golden: { name: 'CAZA DORADA', hint: '¡Una máquina DORADA corre por la arena! Derríbala antes de que escape: suelta un gran premio' },
  raid: { name: 'BOMBARDEO', hint: 'Pasan aviones soltando una fila de bombas: sal de la línea de círculos naranjas' },
};
const LOWG = 0.3, TOXIC_SRC = { type: 'toxic', label: 'Niebla tóxica' }, METEOR_SRC = { type: 'meteor', label: 'Meteoritos' };
const SCHEDULE = { 4: 'lowgrav', 6: 'toxic', 11: 'meteors', 7: 'pods', 9: 'blackout', 12: 'storm', 13: 'blitz', 14: 'elitewave', 8: 'golden', 16: 'pods', 22: 'golden', 17: 'blackout', 18: 'storm', 19: 'blitz', 21: 'raid' };
const POD_TYPES = new Set(['medusa', 'mine', 'brute', 'leaper', 'guardian', 'medic']);
const STRIKE_SRC = { type: 'storm', label: 'Rayos' }, POD_SRC = { type: 'pod', label: 'Cápsulas' };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

function podGeometry() {
  const P = [], add = (geo, pal, x = 0, y = 0, z = 0) => { let g = geo.clone(); g.translate(x, y, z); TX.paint(g, pal); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); P.push(g); };
  add(new THREE.CylinderGeometry(0.75, 0.85, 2.2, 14), 'metalMid', 0, 1.6, 0); add(new THREE.ConeGeometry(0.85, 0.9, 14).rotateX(Math.PI), 'metalDark', 0, 0.45, 0); add(new THREE.ConeGeometry(0.55, 0.7, 14), 'metalDark', 0, 3.05, 0);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; add(new THREE.BoxGeometry(0.08, 1.2, 0.6).rotateY(a), 'orange', Math.sin(a) * 0.85, 1.2, Math.cos(a) * 0.85); }
  add(new THREE.TorusGeometry(0.8, 0.05, 6, 24).rotateX(Math.PI / 2), 'hot', 0, 2.1, 0); add(new THREE.TorusGeometry(0.86, 0.04, 6, 24).rotateX(Math.PI / 2), 'neon', 0, 1.0, 0);
  return mergeGeometries(P, false);
}

export class WaveEvents {
  constructor(G) {
    this.G = G; this.cur = null; this.list = []; this.arcs = []; this.podQ = []; this.podT = 0; this.strikeT = 0; this.ambT = 0; this.blitzT = 0; this.clouds = []; this.meteors = []; this.meteorT = 0; this.toxT = 0; this.moteT = 0;
    const geo = podGeometry(); this.pods = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(geo, G.world.palMat); m.visible = false; m.castShadow = true; G.scene.add(m); return { m, state: 'off', t: 0, x: 0, z: 0, types: [] }; });
  }
  pick(n) { if (n % 5 === 0) return null; if (n > 20) return Math.random() < 0.4 ? R.pick(Object.keys(EVENTS)) : null; return SCHEDULE[n] || null; }
  name() { return this.cur ? EVENTS[this.cur].name : ''; }
  begin(id) {
    const G = this.G; this.cur = id; this.strikeT = 2.5; this.ambT = 1; this.podT = 0; this.podQ.length = 0;
    if (id === 'blackout') { G.atmos.setBlackout(true); G.audio.play('lose', { vol: 0.35, pitch: 0.6 }); }
    if (id === 'storm') { G.atmos.setRain(1); G.atmos.lightning(120, false); }
    if (id === 'blitz') this.blitzT = 30;
    if (id === 'toxic') { G.atmos.setToxic(1); this.spawnClouds(); G.audio.play('lose', { vol: 0.3, pitch: 0.45 }); }
    if (id === 'lowgrav') { this.setGravity(LOWG); G.audio.play('wave', { vol: 0.5, pitch: 0.6 }); for (const p of G.physics.props) if (!p.dead && !p.held) { p.body.wakeUp(); p.body.velocity.y += R.range(1.5, 3.5); } }
    if (id === 'meteors') { this.meteorT = 2; G.atmos.lightning(200, false); }
    if (id === 'raid') { this.raidT = 2; this.planes = this.planes || []; }
    if (id === 'golden') { this.goldT = 2.5; this.gold = null; const gm = this.goldMat(); if (!this.goldWarm) { this.goldWarm = 1; const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), gm); m.position.y = -50; G.scene.add(m); try { G.renderer.compile(m, G.camera); } catch (e) { /* opcional */ } G.scene.remove(m); m.geometry.dispose(); } }   // se compila antes de que salga
    G.ui.flash(id === 'blackout' ? '#000000' : id === 'storm' ? '#a7b4ff' : id === 'toxic' ? '#5cff3a' : id === 'lowgrav' ? '#b28cff' : '#ffb23a', 0.25);
    setTimeout(() => { if (this.cur === id) G.ui.hint(EVENTS[id].hint, 5); }, 2600);
  }
  end() {
    const G = this.G; if (!this.cur) return; const id = this.cur; this.cur = null; this.list.length = 0; this.arcs.length = 0;
    for (const t of this.podQ) G.waves.queue.push(t); this.podQ.length = 0;
    if (id === 'blackout') G.atmos.setBlackout(false); if (id === 'storm') G.atmos.setRain(G.waves.weatherRain || 0);
    if (id === 'toxic') { G.atmos.setToxic(0); for (const c of this.clouds) c.fade = true; }
    if (id === 'lowgrav') this.setGravity(1);
    if (id === 'raid') this.raidT = 0;
    if (id === 'golden' && this.gold && !this.gold.dead) { this.gold.goldLeft = 0; this.gold.escape(); this.gold = null; }
  }
  reset() { this.gold = null; if (this.planes) { for (const p of this.planes) this.G.scene.remove(p.m); this.planes.length = 0; } this.cur = null; this.list.length = 0; this.arcs.length = 0; this.podQ.length = 0; this.clouds.length = 0; this.meteors.length = 0; this.setGravity(1); if (this.G.atmos) this.G.atmos.setToxic(0); for (const p of this.pods) { p.state = 'off'; p.m.visible = false; } }
  pending() { return this.podQ.length + this.pods.reduce((s, p) => s + (p.state === 'fall' ? p.types.length : 0), 0); }

  /* ───── cápsulas ───── */
  // BOMBARDEO: cada 5–7 s un avión cruza alto sobre tu zona y suelta una fila de 6 bombas (círculos naranjas)
  updateRaid(dt, playing) {
    const G = this.G; this.planes = this.planes || [];
    if (this.cur === 'raid' && playing && (this.raidT -= dt) <= 0) {
      this.raidT = R.range(5, 7); const a = R.range(0, TAU), fx = Math.cos(a), fz = Math.sin(a), off = R.range(-2.5, 2.5), cx = G.head.x - fz * off, cz = G.head.z + fx * off;
      const m = new THREE.Mesh(bomberGeo(), G.world.palMat); m.scale.setScalar(1.6); m.rotation.y = Math.atan2(fx, fz) + Math.PI; G.scene.add(m);
      const drops = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((d) => ({ d, done: false }));
      this.planes.push({ m, fx, fz, cx, cz, s: -34, drops }); G.audio.play('dash', { vol: 0.9, pitch: 0.4 });
    }
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const p = this.planes[i]; p.s += dt * 20; const x = p.cx + p.fx * p.s, z = p.cz + p.fz * p.s; p.m.position.set(x, 15, z);
      if (Math.random() < dt * 30) G.fx.add.emit(x - p.fx * 1.5, 14.9, z - p.fz * 1.5, 0, 0, 0, 0.5, 0.5, 0.1, 1, 0.55, 0.2, 0.7, 0, 0, 0);
      for (const q of p.drops) if (!q.done && p.s >= q.d - 10) { q.done = true; const tx = p.cx + p.fx * q.d, tz = p.cz + p.fz * q.d;
        if (playing && Math.hypot(tx, tz) < CFG.ARENA_R - 1.5) G.enemies.shell(_v.set(x, 14.6, z), tx, tz, 1.2, 14, 1.9, [1, 0.5, 0.15], { r: 0.3, markColor: [1, 0.45, 0.1] }); }
      if (p.s > 40) { G.scene.remove(p.m); this.planes.splice(i, 1); }
    }
  }
  wantsPod(type) { return this.cur === 'pods' && POD_TYPES.has(type) && Math.random() < 0.75; }
  queuePod(type) { this.podQ.push(type); if (this.podQ.length >= 3) this.dropPod(); }
  dropPod() {
    const G = this.G, p = this.pods.find((q) => q.state === 'off'); if (!p || !this.podQ.length) return false;
    let x = 0, z = 0; for (let k = 0; k < 20; k++) { const a = R.range(0, TAU), d = R.range(9, 19); x = G.head.x + Math.cos(a) * d; z = G.head.z + Math.sin(a) * d; const rr = Math.hypot(x, z); if (rr > CFG.ARENA_R - 4) { x *= (CFG.ARENA_R - 4) / rr; z *= (CFG.ARENA_R - 4) / rr; } if (G.world.isFree(x, z, 1.6)) break; }
    p.types = this.podQ.splice(0, 3); p.state = 'fall'; p.t = 0; p.x = x; p.z = z; p.m.visible = true; p.m.position.set(x, 80, z); p.m.rotation.set(0, R.range(0, TAU), 0); p.m.scale.setScalar(1);
    G.fx.mark(x, z, 3.4, 2.2, [1, 0.3, 0.15]); G.audio.play('pod', { pos: _v.set(x, 20, z), vol: 1 }); this.podT = 0; return true;
  }
  podImpact(p) {
    const G = this.G; _v.set(p.x, 0.6, p.z); const ps = G.srcE; G.srcE = POD_SRC; G.physics.explode(_v, 3.4, 30, { big: true, playerScale: 1.2 }); G.srcE = ps;
    G.fx.shockwave(p.x, p.z, 7, [1, 0.55, 0.2], 0.55); G.fx.puff(_v, 2.4, 2.0, [0.3, 0.3, 0.33], 0.7); G.audio.play('bigBoom', { pos: _v, vol: 1 });
    p.types.forEach((t, k) => { const a = k * TAU / p.types.length + 0.4; G.enemies.spawn(t, 0, { at: { x: p.x + Math.cos(a) * 2.2, z: p.z + Math.sin(a) * 2.2 }, quiet: true, elite: G.waves.eliteFor(t) }); });
    p.types = []; p.state = 'land'; p.t = 0; p.m.position.y = -0.3;
  }

  /* ───── gravedad baja ───── */
  setGravity(k) { if (this.G.mods && this.G.mods.has('lowgrav')) k = Math.min(k, LOWG); GRAV.k = k; const w = this.G.physics && this.G.physics.w; if (w) w.gravity.set(0, -9.81 * k, 0); }

  /* ───── niebla tóxica: nubes que se arrastran hacia el jugador ───── */
  spawnClouds() {
    const G = this.G, n = G.wave >= 15 ? 4 : 3; this.clouds.length = 0;
    for (let k = 0; k < n; k++) {
      const a = R.range(0, TAU), d = R.range(11, 22); let x = G.head.x + Math.cos(a) * d, z = G.head.z + Math.sin(a) * d; const rr = Math.hypot(x, z), lim = CFG.ARENA_R - 4; if (rr > lim) { x *= lim / rr; z *= lim / rr; }
      this.clouds.push({ x, z, r: R.range(4.2, 5.8), sp: R.range(0.45, 0.8), ph: R.range(0, TAU), grow: 0, fade: false, ring: R.range(0, 1.5) });
    }
  }
  updateClouds(dt, playing) {
    const G = this.G, fk = G.fxK || 1; let inside = false;
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]; c.grow = clamp(c.grow + (c.fade ? -dt * 0.6 : dt * 0.5), 0, 1); if (c.fade && c.grow <= 0) { this.clouds.splice(i, 1); continue; }
      c.ph += dt; const dx = G.head.x - c.x, dz = G.head.z - c.z, d = Math.hypot(dx, dz) || 1;          // se arrastra hacia ti, ondulando
      if (!c.fade && d > 1.5) { const w = Math.sin(c.ph * 0.7) * 0.6; c.x += (dx / d + (-dz / d) * w) * c.sp * dt; c.z += (dz / d + (dx / d) * w) * c.sp * dt; }
      const rr = Math.hypot(c.x, c.z), lim = CFG.ARENA_R - 3; if (rr > lim) { c.x *= lim / rr; c.z *= lim / rr; }
      const r = c.r * c.grow;
      if (Math.random() < dt * 16 * fk) { const a = R.range(0, TAU), q = Math.sqrt(Math.random()) * r; G.fx.puff(_w.set(c.x + Math.cos(a) * q, R.range(0.2, 1.6), c.z + Math.sin(a) * q), R.range(1.4, 2.4), R.range(1.8, 2.8), [0.3, 0.62, 0.14], 0.25); }
      if (Math.random() < dt * 5 * fk) { const a = R.range(0, TAU), q = Math.sqrt(Math.random()) * r; G.fx.add.emit(c.x + Math.cos(a) * q, R.range(0.1, 1.8), c.z + Math.sin(a) * q, 0, R.range(0.2, 0.6), 0, 1.4, 0.05, 0.18, 0.5, 1, 0.25, 0.6, -0.2, 0.5, 1); }
      c.ring -= dt; if (c.ring <= 0 && !c.fade) { c.ring = 1.6; G.fx.mark(c.x, c.z, r, 1.6, [0.4, 1, 0.2]); }
      if (playing && c.grow > 0.5 && d < r) inside = true;
    }
    if (inside) {
      this.toxT -= dt; if (this.toxT <= 0) { this.toxT = 0.5; const ps = G.srcE; G.srcE = TOXIC_SRC; G.player.hurt(3, null); G.srcE = ps; G.ui.flash('#4dff2a', 0.12); }
      if (!this.toldTox) { this.toldTox = true; G.ui.hint('Estás en la niebla tóxica: sal del círculo verde', 2.5); }
    } else this.toxT = Math.min(this.toxT, 0.15);
  }

  /* ───── meteoritos: caen en diagonal con aviso en el piso ───── */
  meteor(x, z, delay) {
    const a = R.range(0, TAU), lim = CFG.ARENA_R - 2.5, rr = Math.hypot(x, z); if (rr > lim) { x *= lim / rr; z *= lim / rr; }
    this.meteors.push({ x, z, t: delay, T: delay, sx: Math.cos(a) * 28, sz: Math.sin(a) * 28, size: R.range(0.55, 0.9), seed: Math.random() * 40 });
    this.G.fx.mark(x, z, 3.2, delay, [1, 0.5, 0.12]); this.G.audio.play('pod', { pos: _v.set(x, 20, z), vol: 0.55, pitch: 1.35 });
  }
  updateMeteors(dt, playing) {
    const G = this.G;
    if (this.cur === 'meteors' && playing) {
      this.meteorT -= dt; if (this.meteorT <= 0) {
        this.meteorT = R.range(1.6, 2.8); const hd = G.head, pv = G.player.vel; this.aimed = !this.aimed; if (this.aimed) this.meteor(hd.x + pv.x * 1.6 + R.range(-3, 3), hd.z + pv.z * 1.6 + R.range(-3, 3), R.range(2, 2.4));   // uno sí y uno no te busca a ti
        for (let k = 0; k < R.int(1, 3); k++) { const e = R.pick(G.enemies.list); if (e && !e.dead && Math.random() < 0.6) this.meteor(e.group.position.x + R.range(-1.5, 1.5), e.group.position.z + R.range(-1.5, 1.5), R.range(1.8, 2.6)); else { const a = R.range(0, TAU), d = R.range(7, 18); this.meteor(hd.x + Math.cos(a) * d, hd.z + Math.sin(a) * d, R.range(1.8, 2.6)); } }
      }
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i]; m.t -= dt; const k = clamp(1 - m.t / m.T, 0, 1), e = k * k, h = 70 * (1 - e);
      const x = m.x + m.sx * (1 - e), y = h + m.size * 0.5, z = m.z + m.sz * (1 - e), ux = m.sx / 70, uz = m.sz / 70;   // la estela apunta hacia donde viene
      if (m.t > 0) {
        G.fx.streaks.add(x, y, z, x + ux * 9, y + 9, z + uz * 9, 0.55 * m.size, 1, 0.45, 0.12, 0.85, 0, 1.6); G.fx.streaks.add(x, y, z, x + ux * 4, y + 4, z + uz * 4, 0.2 * m.size, 1, 0.9, 0.6, 0.9, 0, 1.4);
        G.fx.flare(_v.set(x, y, z), 2.2 * m.size, [1, 0.55, 0.2], 0.05);
        if (Math.random() < dt * 18) G.fx.puff(_w.set(x + ux, y + 1, z + uz), 0.9 * m.size, 1.2, [0.3, 0.25, 0.22], 0.1);
        continue;
      }
      this.meteors.splice(i, 1); _v.set(m.x, 0.35, m.z);
      G.fx.explosion(_v, 1.1 * m.size + 0.4, { color: [1, 0.5, 0.15], shake: 0.35 }); G.fx.shockwave(m.x, m.z, 5, [1, 0.55, 0.2], 0.5); G.fx.puff(_v, 2, 2.2, [0.25, 0.22, 0.2], 0.6);
      G.audio.play('bigBoom', { pos: _v, vol: 0.8 }); G.atmos.lightning(60, false);
      const ps = G.srcE; G.srcE = METEOR_SRC; G.physics.explode(_v, 3.4, 70, { big: false, playerScale: 0 });
      const d = Math.hypot(G.head.x - m.x, G.head.z - m.z); if (playing && d < 3.2) G.player.hurt(16, _v); G.srcE = ps;
      for (let q = 0; q < 6; q++) { const a = R.range(0, TAU), r = R.range(0.3, 1.6); G.fx.add.emit(m.x + Math.cos(a) * r, 0.1, m.z + Math.sin(a) * r, 0, R.range(0.4, 1.2), 0, R.range(1.2, 2.4), 0.25, 0.05, 1, 0.45, 0.1, 0.9, -0.3, 0.6, 1); }   // brasas
    }
  }

  /* ───── tormenta: rayos con aviso ───── */
  strike(x, z, delay) { this.list.push({ x, z, t: delay, r: 2.4 }); this.G.fx.mark(x, z, 2.4, delay, [0.75, 0.85, 1]); }

  update(dt) {
    const G = this.G, playing = G.state === 'playing' && G.player.alive;
    // cápsulas en caída / aterrizadas
    for (const p of this.pods) {
      if (p.state === 'fall') { p.t += dt; const k = clamp(p.t / 2.2, 0, 1); p.m.position.y = 80 * (1 - k * k) - 0.3 * k; p.m.rotation.y += dt * 3; G.fx.streaks.add(p.x, p.m.position.y + 3.5, p.z, p.x, p.m.position.y + 16, p.z, 0.5, 1, 0.5, 0.15, 0.8, 0, 1.5); if (Math.random() < dt * 20) G.fx.puff(_w.set(p.x, p.m.position.y + 3, p.z), 1.4, 1.6, [0.35, 0.33, 0.33], 0.2); if (k >= 1) this.podImpact(p); }
      else if (p.state === 'land') { p.t += dt; if (Math.random() < dt * 3) G.fx.puff(_w.set(p.x, 2.4, p.z), 0.8, 1.4, [0.3, 0.3, 0.32], 0.8); if (p.t > 7) { p.m.position.y = -0.3 - (p.t - 7) * 3; if (p.t > 8.2) { p.state = 'off'; p.m.visible = false; } } }
    }
    if (this.clouds.length) this.updateClouds(dt, playing);
    if (this.meteors.length || this.cur === 'meteors') this.updateMeteors(dt, playing);
    if (this.cur === 'lowgrav' && Math.random() < dt * 14 * (G.fxK || 1)) { const a = R.range(0, TAU), d = R.range(1, 10); G.fx.add.emit(G.head.x + Math.cos(a) * d, R.range(0, 0.4), G.head.z + Math.sin(a) * d, 0, R.range(0.3, 0.8), 0, R.range(2.5, 4), 0.04, 0.08, 0.75, 0.6, 1, 0.55, -0.05, 0.2, 1); }   // motas que suben
    if (!this.cur || !playing) return;
    if (this.cur === 'pods') { this.podT += dt; if (this.podQ.length && this.podT > 1.4) this.dropPod(); }
    if (this.cur === 'storm') {
      this.strikeT -= dt; if (this.strikeT <= 0) {
        this.strikeT = R.range(2.2, 3.8); const hd = G.head, pv = G.player.vel; this.strike(hd.x + pv.x * 1.3 + R.range(-3, 3), hd.z + pv.z * 1.3 + R.range(-3, 3), 1.5);
        for (let k = 0; k < R.int(1, 2); k++) { const a = R.range(0, TAU), d = R.range(6, 16); this.strike(hd.x + Math.cos(a) * d, hd.z + Math.sin(a) * d, R.range(1.4, 2.2)); }
      }
      this.ambT -= dt; if (this.ambT <= 0) { this.ambT = R.range(4, 8); G.atmos.lightning(R.range(150, 400), false); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]; s.t -= dt; if (s.t > 0) continue; this.list.splice(i, 1);
      const d = Math.hypot(G.head.x - s.x, G.head.z - s.z); G.atmos.lightning(d); this.arcs.push({ x: s.x, z: s.z, t: 0.28, seed: Math.random() * 40 });
      _v.set(s.x, 0.3, s.z); G.fx.explosion(_v, 0.6, { color: [0.6, 0.75, 1], shake: 0.3 }); G.fx.shockwave(s.x, s.z, 4, [0.6, 0.8, 1], 0.4);
      G.physics.explode(_v, 3, 90, { big: false, playerScale: 0 });
      if (playing && d < s.r + 0.2) { const ps = G.srcE; G.srcE = STRIKE_SRC; G.player.hurt(24, _v); G.srcE = ps; }
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) { const a = this.arcs[i]; a.t -= dt; if (a.t <= 0) { this.arcs.splice(i, 1); continue; } const top = _w.set(a.x + 3, 60, a.z - 2), bot = _v.set(a.x, 0.1, a.z); G.fx.arc(top, bot, 0.28, [0.65, 0.75, 1], a.t * 3.5, 12, 3.2, a.seed); G.fx.arc(top, bot, 0.09, [1, 1, 1], a.t * 3.5, 12, 3.2, a.seed); }
    if (this.cur === 'blitz') { this.blitzT -= dt; if (this.blitzT <= 0) this.finishBlitz(); }
    if (this.cur === 'raid' || (this.planes && this.planes.length)) this.updateRaid(dt, playing);
    if (this.cur === 'golden' || this.gold) this.updateGold(dt, playing);
  }
  // 5.4: CAZA DORADA: un LADRÓN dorado corre de compuerta en compuerta durante 25 s; si lo derribas suelta un núcleo de sobrecarga, vida, chatarra y puntos
  goldMat() { const G = this.G; return G._goldMat || (G._goldMat = new THREE.MeshStandardMaterial({ color: 0xffc443, emissive: 0x4a2c00, emissiveIntensity: 1, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.6 })); }
  updateGold(dt, playing) {
    const G = this.G;
    if (this.cur === 'golden' && !this.gold && this.goldT > 0) {
      this.goldT -= dt; if (this.goldT > 0 || !playing) return;
      const gi = R.int(0, G.world.gates.length - 1), e = G.enemies.spawn('thief', gi, { quiet: true }); if (!e) { this.goldT = 0.5; return; }
      this.gold = e; e.golden = true; e.goldLeft = 25; e.maxHp = e.hp = Math.round(e.maxHp * 2.6); e.score = 1500; e.glowCol = [1, 0.8, 0.25]; e.flee();
      const gm = this.goldMat();
      for (const m of e.meshes) { m.userData.mat = gm; m.material = gm; }
      const esc = e.escape.bind(e); e.escape = () => {                                                  // mientras le quede tiempo, en vez de irse busca otra compuerta
        if (e.goldLeft > 0) { const gs = G.world.gates.filter((g) => g !== e.gate); e.gate = R.pick(gs); return; }
        G.ui.toast('EL DORADO ESCAPÓ', 1.6, 'Se fue con su premio'); esc();
      };
      e.onGold = (p) => {
        G.score.add(1500, null, '¡DORADO!'); G.fx.popup('¡DORADO!', _v.copy(p).add(_w.set(0, 1, 0)), '#ffd23a', 1.4); G.fx.ring(p, 0.5, 5, [1, 0.8, 0.25], 0.6); G.fx.sparks(p, 40, { speed: 8, color: [1, 0.85, 0.3], size: 0.07, life: 0.9, grav: 7 });
        G.pickups.spawn('core', _v.copy(p)); G.pickups.spawn('health', _w.set(p.x + 0.8, p.y, p.z)); for (let k = 0; k < 5; k++) G.pickups.spawn('scrap', _v.copy(p), 8); G.audio.play('pickup', { vol: 1, pitch: 0.8 });
        if (G.progress) G.progress.unlock('dorado');
      };
      G.audio.play('portal', { pos: e.group.position, vol: 0.9, pitch: 1.3 }); G.ui.toast('¡CAZA DORADA!', 1.8, 'Derríbala antes de que escape');
    }
    const e = this.gold; if (!e) return; if (e.dead) { this.gold = null; return; }
    e.goldLeft -= dt; if (e.goldLeft <= 0 && e.st === 'flee' && !e._last) { e._last = 1; const P = e.group.position; let best = null, bd = 1e9; for (const g of G.world.gates) { const d = Math.hypot(g.outX - P.x, g.outZ - P.z); if (d < bd) { bd = d; best = g; } } e.gate = best; }
    if (e.st !== 'flee') e.flee();                                                                     // nunca se detiene a robar: solo corre
    const step = Math.floor((1 - e.hp / e.maxHp) * 4); if (step > (e.goldStep || 0)) { e.goldStep = step; const P = e.group.position; G.pickups.spawn('scrap', _v.set(P.x, 0.8, P.z), 6); G.fx.sparks(_v, 14, { speed: 5, color: [1, 0.85, 0.3], size: 0.07, life: 0.6, grav: 8 }); G.audio.play('pickup', { pos: P, vol: 0.6, pitch: 1.3 }); }   // cada 25 % de vida que le quitas suelta monedas
    if (Math.random() < dt * 30) { const P = e.group.position; G.fx.sparks(_v.set(P.x, 0.9, P.z), 1, { speed: 1.5, color: [1, 0.85, 0.3], size: 0.06, life: 0.6, grav: -1 }); }
    if ((e.jingle = (e.jingle || 0) - dt) <= 0) { e.jingle = 0.85; G.audio.play('pickup', { pos: e.group.position, vol: 0.32, pitch: 1.7 }); }   // tintineo con sonido 3D: lo ubicas aunque no lo veas
  }
  // fin del RELÁMPAGO: el enjambre restante se disuelve y la oleada termina
  finishBlitz() {
    const G = this.G; this.blitzT = 0; G.waves.queue.length = 0; for (const e of [...G.enemies.list]) if (e.weak && e.blitz) G.enemies.vanish(e);   // 5.4: los refuerzos de mini jefes y los gemelos se quedan
    G.ui.toast('¡TIEMPO!', 1.6, 'Se acabó el enjambre'); G.audio.play('clear', { vol: 0.6 });
  }
}
