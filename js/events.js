// events.js — eventos de oleada (cada uno con su banner):
//   APAGÓN    poca luz, los ojos de los enemigos brillan y el arma lleva linterna
//   TORMENTA  lluvia, relámpagos y rayos que caen en zonas marcadas con un anillo de aviso
//   CÁPSULAS  caen del cielo con un círculo de advertencia y sueltan enemigos
//   RELÁMPAGO 30 segundos de enjambre de enemigos débiles con bono de puntos
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { CFG } from './config.js';
import { clamp, R, TAU } from './util.js';

export const EVENTS = {
  blackout: { name: 'APAGÓN', hint: 'Se fue la luz: los ojos de las máquinas brillan más · tu arma lleva linterna' },
  storm: { name: 'TORMENTA', hint: 'Caen rayos donde aparecen anillos blancos en el piso: ¡aléjate de ellos!' },
  pods: { name: 'CÁPSULAS', hint: 'Caen cápsulas del cielo con enemigos dentro: sal del círculo rojo' },
  blitz: { name: 'RELÁMPAGO', hint: '¡30 segundos de enjambre! Cada baja vale +50 extra' },
};
const SCHEDULE = { 7: 'pods', 9: 'blackout', 12: 'storm', 13: 'blitz', 16: 'pods', 17: 'blackout', 18: 'storm', 19: 'blitz' };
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
    this.G = G; this.cur = null; this.list = []; this.arcs = []; this.podQ = []; this.podT = 0; this.strikeT = 0; this.ambT = 0; this.blitzT = 0;
    const geo = podGeometry(); this.pods = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(geo, G.world.palMat); m.visible = false; m.castShadow = true; G.scene.add(m); return { m, state: 'off', t: 0, x: 0, z: 0, types: [] }; });
  }
  pick(n) { if (n % 5 === 0) return null; if (n > 20) return Math.random() < 0.4 ? R.pick(Object.keys(EVENTS)) : null; return SCHEDULE[n] || null; }
  name() { return this.cur ? EVENTS[this.cur].name : ''; }
  begin(id) {
    const G = this.G; this.cur = id; this.strikeT = 2.5; this.ambT = 1; this.podT = 0; this.podQ.length = 0;
    if (id === 'blackout') { G.atmos.setBlackout(true); G.audio.play('lose', { vol: 0.35, pitch: 0.6 }); }
    if (id === 'storm') { G.atmos.setRain(1); G.atmos.lightning(120, false); }
    if (id === 'blitz') this.blitzT = 30;
    G.ui.flash(id === 'blackout' ? '#000000' : id === 'storm' ? '#a7b4ff' : '#ffb23a', 0.25);
    setTimeout(() => { if (this.cur === id) G.ui.hint(EVENTS[id].hint, 5); }, 2600);
  }
  end() {
    const G = this.G; if (!this.cur) return; const id = this.cur; this.cur = null; this.list.length = 0; this.arcs.length = 0;
    for (const t of this.podQ) G.waves.queue.push(t); this.podQ.length = 0;
    if (id === 'blackout') G.atmos.setBlackout(false); if (id === 'storm') G.atmos.setRain(G.waves.weatherRain || 0);
  }
  reset() { this.cur = null; this.list.length = 0; this.arcs.length = 0; this.podQ.length = 0; for (const p of this.pods) { p.state = 'off'; p.m.visible = false; } }
  pending() { return this.podQ.length + this.pods.reduce((s, p) => s + (p.state === 'fall' ? p.types.length : 0), 0); }

  /* ───── cápsulas ───── */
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

  /* ───── tormenta: rayos con aviso ───── */
  strike(x, z, delay) { this.list.push({ x, z, t: delay, r: 2.4 }); this.G.fx.mark(x, z, 2.4, delay, [0.75, 0.85, 1]); }

  update(dt) {
    const G = this.G, playing = G.state === 'playing' && G.player.alive;
    // cápsulas en caída / aterrizadas
    for (const p of this.pods) {
      if (p.state === 'fall') { p.t += dt; const k = clamp(p.t / 2.2, 0, 1); p.m.position.y = 80 * (1 - k * k) - 0.3 * k; p.m.rotation.y += dt * 3; G.fx.streaks.add(p.x, p.m.position.y + 3.5, p.z, p.x, p.m.position.y + 16, p.z, 0.5, 1, 0.5, 0.15, 0.8, 0, 1.5); if (Math.random() < dt * 20) G.fx.puff(_w.set(p.x, p.m.position.y + 3, p.z), 1.4, 1.6, [0.35, 0.33, 0.33], 0.2); if (k >= 1) this.podImpact(p); }
      else if (p.state === 'land') { p.t += dt; if (Math.random() < dt * 3) G.fx.puff(_w.set(p.x, 2.4, p.z), 0.8, 1.4, [0.3, 0.3, 0.32], 0.8); if (p.t > 7) { p.m.position.y = -0.3 - (p.t - 7) * 3; if (p.t > 8.2) { p.state = 'off'; p.m.visible = false; } } }
    }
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
  }
  // fin del RELÁMPAGO: el enjambre restante se disuelve y la oleada termina
  finishBlitz() {
    const G = this.G; this.blitzT = 0; G.waves.queue.length = 0; for (const e of [...G.enemies.list]) if (e.weak) G.enemies.vanish(e);
    G.ui.toast('¡TIEMPO!', 1.6, 'Se acabó el enjambre'); G.audio.play('clear', { vol: 0.6 });
  }
}
