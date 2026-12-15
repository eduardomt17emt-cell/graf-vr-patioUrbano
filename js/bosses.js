// bosses.js — los cuatro jefes clásicos. Cada uno tiene su propio modelo, su forma de moverse, sus ataques y sus puntos débiles:
//   TITÁN     (oleada 5)  núcleo orbital que flota; 4 escudos giratorios, rayos del cielo, espirales y un láser barredor.
//   GOLIAT    (oleada 10) mecha gigante que camina; ametralladora, cañón pesado, morteros (destruibles), pisotón y embestida.
//   MATRIARCA (oleada 15) araña-reina; escupe ácido, salta sobre ti, pone crías y tiene 4 sacos de huevos.
//   LEVIATÁN  (oleada 20) serpiente mecánica voladora; picadas, ráfagas, placas con cañones y bombas rodantes.
// La base común está en bossbase.js; los jefes nuevos (Cérbero, Legión, Fénix y Kraken) en bosses2.js.
import * as THREE from 'three';
import { GATES } from './config.js';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { merge, bx, cy, sp, tor, cn, oc, ico, ring, lazy, rod } from './enemybase.js';
import { orbRing, seekers, AR, ringClamp, angDiff } from './bossmoves.js';
import { BossBase, KA, clampRing, segDist, MINIONS } from './bossbase.js';
import { BOSSES2, WARM2 } from './bosses2.js';
import { BOSSES3, WARM3 } from './bosses3.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _fz = new THREE.Vector3(0, 0, -1);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* ═══════════════════════════ 1 · TITÁN ═══════════════════════════ */
const TG = lazy(() => {
  const g = {};
  const plates = [], crown = [];
  // armadura en "pétalos": tres anillos de placas inclinadas que forman un orbe (el hueco del frente deja ver el ojo)
  const petal = (w, h, a, phi, R0, pal, strip) => {
    const gp = (geo) => geo.rotateX(-phi).rotateY(a).translate(R0 * Math.cos(phi) * Math.sin(a), R0 * Math.sin(phi), R0 * Math.cos(phi) * Math.cos(a));
    plates.push([gp(B(w, h, 0.16)), pal]);
    if (strip) plates.push([gp(B(w * 0.78, 0.07, 0.07).translate(0, h * 0.34, 0.1)), 'eyeCyan'], [gp(B(0.08, h * 0.8, 0.08).translate(w * 0.5, 0, 0.1)), 'metalDark']);
  };
  for (let k = 0; k < 8; k++) {
    const a = (k * TAU) / 8; petal(0.8, 0.95, a, 0.62, 1.2, k % 2 ? 'orange' : 'metalMid', true); petal(0.8, 0.95, a + 0.39, -0.62, 1.2, k % 2 ? 'metalMid' : 'orange', true);
    if (k !== 4) petal(0.8, 0.5, a, 0.0, 1.28, k % 2 ? 'metalMid' : 'orange', true);
  }
  for (let k = 0; k < 5; k++) { petal(0.62, 0.62, (k * TAU) / 5, 1.2, 1.0, 'metalMid', false); petal(0.62, 0.62, (k * TAU) / 5 + 0.6, -1.2, 1.0, 'metalMid', false); }
  for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6; crown.push(cn(0.12, 0.55 + 0.18 * (k % 2), 'metalLight', Math.sin(a) * 0.42, 1.05, Math.cos(a) * 0.42, 0, 0, 0, 6), cn(0.12, 0.55 + 0.18 * (k % 2), 'metalLight', Math.sin(a) * 0.42, -1.05, Math.cos(a) * 0.42, Math.PI, 0, 0, 6)); }
  g.plates = merge(plates);
  const spikes = [];
  for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8 + 0.2, y = k % 2 ? 0.4 : -0.4, rr = 1.55; spikes.push(cn(0.1, 0.95, 'metalLight', Math.sin(a) * (rr + 0.45), y, Math.cos(a) * (rr + 0.45), 0, a - Math.PI / 2, -Math.PI / 2, 6), sp(0.09, 'hot', Math.sin(a) * (rr + 1.0), y, Math.cos(a) * (rr + 1.0)), tor(0.17, 0.025, 'neon', Math.sin(a) * (rr + 0.3), y, Math.cos(a) * (rr + 0.3), 0, a, 0, 10)); }
  g.core = merge([...spikes, tor(0.55, 0.04, 'neon', 0, 1.9, 0, Math.PI / 2, 0, 0, 24), tor(0.55, 0.04, 'neon', 0, -1.9, 0, Math.PI / 2, 0, 0, 24), tor(0.38, 0.03, 'orange', 0, 2.0, 0, Math.PI / 2, 0, 0, 20), tor(0.38, 0.03, 'orange', 0, -2.0, 0, Math.PI / 2, 0, 0, 20),sp(0.8, 'metalDark', 0, 0, 0, 1, 0.96, 1, 18), ico(0.64, 'purple', 0, 0, 0, 1, 1, 1, 1), tor(0.84, 0.05, 'neon', 0, 0, 0, Math.PI / 2, 0, 0, 36), tor(0.84, 0.05, 'neon', 0, 0, 0, 0, 0, 0, 36),
    cn(0.2, 1.3, 'metalDark', 0, 1.5, 0, 0, 0, 0, 8), sp(0.09, 'neon', 0, 2.22, 0), cn(0.2, 1.3, 'metalDark', 0, -1.5, 0, Math.PI, 0, 0, 8), sp(0.09, 'neon', 0, -2.22, 0), ...crown,
    cy(0.46, 0.54, 0.28, 'metalDark', 0, 0.05, -0.72, Math.PI / 2, 0, 0, 20), tor(0.5, 0.05, 'metalLight', 0, 0.05, -0.86, 0, 0, 0, 20), sp(0.33, 'eyeRed', 0, 0.05, -0.84, 1, 1, 0.8, 14), sp(0.13, 'black', 0, 0.05, -1.11, 1, 1.3, 0.5, 8),
    bx(0.8, 0.09, 0.3, 'metalLight', 0, 0.44, -0.86, -0.35), bx(0.8, 0.09, 0.3, 'metalLight', 0, -0.34, -0.86, 0.35)]);
  g.ring1 = merge([tor(1.95, 0.07, 'neon', 0, 0, 0, Math.PI / 2, 0, 0, 56), ...[0, 1, 2, 3].map((k) => bx(0.4, 0.2, 0.4, 'orange', Math.sin((k * TAU) / 4) * 1.95, 0, Math.cos((k * TAU) / 4) * 1.95, 0, (k * TAU) / 4, 0)),
    ...[0, 1, 2, 3].map((k) => sp(0.1, 'hot', Math.sin((k * TAU) / 4 + 0.785) * 1.95, 0, Math.cos((k * TAU) / 4 + 0.785) * 1.95))]);
  g.ring3 = merge([tor(2.1, 0.06, 'metalMid', 0, 0, 0, Math.PI / 2, 0, 0, 64), ...ring(18, (i, a) => bx(0.3, 0.22, 0.46, i % 2 ? 'orange' : 'metalDark', Math.sin(a) * 2.1, 0, Math.cos(a) * 2.1, 0, a, 0)), ...ring(9, (i, a) => bx(0.46, 0.05, 0.1, 'eyeCyan', Math.sin(a) * 2.1, 0.16, Math.cos(a) * 2.1, 0, a, 0)), ...ring(6, (i, a) => cn(0.09, 0.5, 'neon', Math.sin(a) * 2.1, 0.34, Math.cos(a) * 2.1, 0, 0, 0, 5))]);
  g.ring2 = merge([tor(2.4, 0.05, 'metalLight', 0, 0, 0, 0, 0, 0, 56), ...[0, 1, 2, 3, 4, 5].map((k) => sp(0.12, 'hot', Math.cos((k * TAU) / 6) * 2.4, Math.sin((k * TAU) / 6) * 2.4, 0))]);
  // escudo holográfico: solo marco + retícula (se ve a través de él)
  g.shield = merge([
    bx(1.5, 0.08, 0.14, 'neon', 0, 0.95, 0), bx(1.5, 0.08, 0.14, 'neon', 0, -0.95, 0), bx(0.08, 1.9, 0.14, 'neon', 0.75, 0, 0), bx(0.08, 1.9, 0.14, 'neon', -0.75, 0, 0),
    bx(0.04, 1.86, 0.05, 'eyeCyan'), bx(1.46, 0.04, 0.05, 'eyeCyan'), bx(0.04, 2.1, 0.05, 'eyeCyan', 0, 0, 0, 0, 0, 0.72), bx(0.04, 2.1, 0.05, 'eyeCyan', 0, 0, 0, 0, 0, -0.72),
    oc(0.26, 'neon', 0, 0, 0, 1, 1.4, 0.45), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => bx(0.2, 0.2, 0.2, 'orange', sx * 0.75, sy * 0.95, 0)),
  ]);
  return g;
});

class Titan extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'TITÁN', subtitle: 'NÚCLEO ORBITAL', accent: '#b06bff', accent2: '#ff4fd0', rgb: [0.85, 0.6, 1], hp: 2100, score: 6000, rage: '¡EL TITÁN SE ENFURECE!', open: '¡NÚCLEO EXPUESTO!' });
    const gm = TG(), BS = (this.BS = 1.5); this.shieldLeak = 0.12; this.cy = 0; this.radius = 2.4;
    this.shell = this.addMesh(gm.core); this.plates = this.addMesh(gm.plates); this.g1 = this.addMesh(gm.ring1, this.group, false); this.g2 = this.addMesh(gm.ring2, this.group, false); this.g3 = this.addMesh(gm.ring3, this.group, false);
    for (const m of [this.shell, this.plates, this.g1, this.g2, this.g3]) m.scale.setScalar(BS);
    for (let i = 0; i < 4; i++) { const p = this.addPart(1.15, Math.round((170 + 40 * this.tier) * 1.25)); p.m = this.addMesh(gm.shield, this.group, false); p.m.scale.setScalar(1.02); p.a = (i * TAU) / 4; }
    this.defs = [{ x: 0, y: 0, z: 0, r: 1.2 * BS, zone: 'core' }, { x: 0, y: 0.1 * BS, z: -1.2 * BS, r: 0.34 * BS, mult: 2.4, zone: 'ojo', weak: true }];
    this.group.position.set(0, 22, -(AR + 2)); this.target = new THREE.Vector3(0, 7.4, -22 * KA);
    this.hover = 0; this.bursts = 0; this.burstT = 0; this.strikeQ = []; this.summonCd = 12; this.pulse = 1.2; this.open = 0; this.spiral = 0; this.spiralT = 0; this.sa = 0; this.sweep = 0; this.chg = null; this.superCd = 14; this.lastA = ''; this.sw0 = new THREE.Vector3(); this.sw1 = new THREE.Vector3(); this.swT = new THREE.Vector3();
  }
  amb(dt) {
    const G = this.G, c = this.center(_t), S = this.group.scale.x, e = G.fx.add, rnd = Math.random;
    if (rnd() < dt * 26) { const a = rnd() * TAU, b = (rnd() - 0.5) * 2.6; e.emit(c.x + Math.cos(a) * 2.6 * S, c.y + b * S, c.z + Math.sin(a) * 2.6 * S, Math.cos(a) * -0.6, R.range(0.2, 1), Math.sin(a) * -0.6, 0.9, 0.09 * S, 0.01, 0.4, 0.95, 1, 0.9, 0, 0.5, 1); }
  }
  always(dt) {
    const P = this.group.position, BS = this.BS, ph = this.phase;
    this.g1.rotation.y += dt * 0.9; this.g1.rotation.x = Math.sin(this.age * 0.5) * 0.25; this.g3.rotation.set(0.9 + Math.sin(this.age * 0.6) * 0.2, -this.age * (0.8 + 0.3 * ph), 0.4); this.g2.rotation.set(0, this.age * 0.7, 0.5 * Math.sin(this.age * 0.4)); this.shell.rotation.y += dt * 0.15;
    this.open = damp(this.open, ph === 3 ? 1 : 0, 2.2, dt); this.plates.scale.setScalar(BS * (1 + 0.24 * this.open)); this.plates.rotation.y -= dt * (0.15 + 0.5 * this.open);
    for (const p of this.parts) {
      p.a += dt * (0.7 + 0.25 * ph); const r = 2.9 * BS, lx = Math.cos(p.a) * r, lz = Math.sin(p.a) * r, ly = Math.sin(this.age * 1.1 + p.a) * 0.5;
      p.m.visible = !p.dead; p.m.position.set(lx, ly, lz); p.m.rotation.y = -p.a + Math.PI / 2; this.l2w(lx, ly, lz, p.c);
      if (!p.dead) { const k = p.hp / p.max; this.partGlow(p, 1.5, [0.2 + 0.6 * (1 - k), 0.75 - 0.35 * (1 - k), 1.0 - 0.5 * (1 - k)], 0.3 + 0.1 * Math.sin(this.age * 4 + p.a)); const al = 0.8 + 0.2 * Math.sin(this.age * 9 + p.i); this.G.fx.arc(P, p.c, 0.11, [0.7, 0.45, 1.0], al, 6, 0.6, p.i + 1); this.G.fx.arc(P, p.c, 0.035, [1, 1, 1], al * 0.9, 6, 0.6, p.i + 1); }
    }
  }
  spawnUpdate(dt) {
    const P = this.group.position; this.t += dt; const k = clamp(this.t / 3.2, 0, 1), e = k * k * (3 - 2 * k); P.lerp(this.target, 0.04 + e * 0.05); this.setGlow(P.x, P.y, P.z, 5.2, [0.7, 0.3, 1], 0.7); return this.t > 3.2;
  }
  eye(out) { return this.l2w(0, 0.1 * this.BS, -1.2 * this.BS, out); }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm;
    // movimiento: flota de lado a lado manteniendo la distancia
    this.hover += dt * (0.3 + 0.12 * ph); _t.set(Math.sin(this.hover) * 25, 7.4 + Math.sin(this.age * 0.7) * 0.8, clamp(head.z - 24 + Math.cos(this.hover * 0.7) * 6, -(AR - 6), -6)); clampRing(_t, AR - 9);
    P.lerp(_t, 1 - Math.exp(-0.9 * dt)); this.group.rotation.y = damp(this.group.rotation.y, Math.atan2(-(head.x - P.x), -(head.z - P.z)), 2.2, dt);
    const hot = this.open; this.setGlow(P.x, P.y, P.z, 5.0 + 0.4 * Math.sin(this.age * 3), [0.75 + 0.25 * hot, 0.3 - 0.1 * hot, 1 - 0.7 * hot], 0.6 + 0.2 * Math.sin(this.age * 5));
    this.pulse -= dt; if (this.pulse <= 0) { this.pulse = Math.max(0.8, 1.9 - 0.3 * ph); G.fx.ring(P, 2.2, 12 + 2 * ph, [0.8, 0.35, 1], 0.8); }
    this.atk -= dt; this.summonCd -= dt; this.superCd -= dt;
    // ráfaga dirigida
    if (this.bursts > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.2; this.bursts--; this.eye(_w); _v.copy(head); _v.y -= 0.25; _v.addScaledVector(G.player.vel, 0.3); _v.sub(_w).normalize(); this.M.orb(_w, _v, 12 + ph, 14 * dm, [0.85, 0.35, 1], 0.24, { style: 'shard' }); G.fx.flare(_w, 1.3, [0.9, 0.5, 1], 0.14, 3); G.audio.play('orb', { pos: P, vol: 1 }); } }
    // espiral de esferas
    if (this.spiral > 0) { this.spiral -= dt; this.spiralT -= dt; if (this.spiralT <= 0) { this.spiralT = 0.085; this.sa += 0.62; for (let k = 0; k < (ph === 3 ? 2 : 1); k++) { const a = this.sa + k * Math.PI; _v.set(Math.cos(a), -0.28, Math.sin(a)).normalize(); this.M.orb(P, _v, 8.5, 9 * dm, [0.9, 0.4, 1], 0.2, { style: 'shard' }); } } }
    // láser barredor
    if (this.sweep > 0) this.doSweep(dt);
    if (this.chg) this.doCharge(dt);
    if (this.atk <= 0 && G.state === 'playing' && this.sweep <= 0 && this.spiral <= 0 && !this.chg) {
      const opts = ph === 1 ? ['aim', 'rain', 'strike', 'nova', 'lances'] : ph === 2 ? ['aim', 'spiral', 'rain', 'strike', 'summon', 'nova', 'well', 'lances', 'cross'] : ['aim', 'spiral', 'sweep', 'strike', 'summon', 'nova', 'well', 'lances', 'super', 'sweep', 'cross'];
      let a = R.pick(opts); if (a === this.lastA) a = R.pick(opts); if (a === 'summon' && (this.summonCd > 0 || this.M.list.length > 12)) a = 'rain'; if (a === 'super' && this.superCd > 0) a = 'nova'; if (a === 'lances' && this.pat < 2) a = 'aim'; this.lastA = a; this.pat++; this.mode = a;
      if (a === 'aim') { this.bursts = 4 + ph; this.burstT = 0; this.atk = 3.4 - ph * 0.35; G.audio.play('charge', { pos: P, dur: 0.4, vol: 0.7 }); }
      else if (a === 'rain') { this.rain(); this.atk = 4.0 - ph * 0.4; }
      else if (a === 'strike') { this.strike(); this.atk = 4.8 - ph * 0.35; }
      else if (a === 'spiral') { this.spiral = 2.6; this.spiralT = 0; this.atk = 4.6; G.audio.play('charge', { pos: P, dur: 0.5, vol: 0.7 }); }
      else if (a === 'sweep') { this.startSweep(); this.atk = 6.2; }
      else if (a === 'nova') { this.chg = { k: 'nova', t: 0, dur: 1.2 }; this.atk = 4.6 - 0.3 * ph; G.ui.hint('¡Onda de energía! Pasa por el hueco o esquiva', 2.4); G.audio.play('charge', { pos: P, dur: 1.2, vol: 0.9 }); }
      else if (a === 'super') { this.chg = { k: 'super', t: 0, dur: 3.2 }; this.atk = 8.5; this.superCd = 16; G.ui.toast('¡SUPERNOVA!', 1.6); G.ui.hint('Busca el hueco de cada anillo o esquiva a tiempo', 3); G.audio.play('charge', { pos: P, dur: 3.2, vol: 1 }); }
      else if (a === 'lances') { this.lances(); this.atk = 5.2; }
      else if (a === 'well') { this.wellAtk(); this.atk = 5.6; }
      else if (a === 'cross') { if (this.crossCd > 0) { this.bursts = 4 + ph; this.burstT = 0; this.atk = 3.4; } else { this.crossAtk(); this.atk = 6.4; } }
      else { this.summon(); this.atk = 5.0; this.summonCd = 18; }
    }
    for (let i = this.strikeQ.length - 1; i >= 0; i--) { const q = this.strikeQ[i]; q.t -= dt; if (q.t <= 0) { this.beam(q.x, q.z, q.r); this.strikeQ.splice(i, 1); } }
    this.crossCd = (this.crossCd || 0) - dt; if (this.crossT > 0) { this.crossT -= dt; const on = this.crossT < 4.2; G.fx.streaks.add(P.x, P.y, P.z, P.x, 1.05, P.z, on ? 0.3 : 0.06, 0.85, 0.45, 1, on ? 0.8 : 0.4, 1, 1); if (on) G.fx.flare(_w.set(P.x, 1.05, P.z), 3.2, [0.9, 0.5, 1], 0.05, 3); }
  }
  // LÁSER EN CRUZ: el núcleo proyecta un rayo al piso que se abre en 4 rayos giratorios (crúzalos con el impulso)
  crossAtk() {
    const G = this.G, P = this.group.position, ph = this.phase; this.crossCd = 15; this.crossT = 5.6;
    this.hz.rays((out) => out.set(P.x, 1.05, P.z), { n: 4, ang0: R.range(0, TAU), spin: (0.42 + 0.08 * ph) * R.sign(), warn: 1.4, dur: 4.2, dmg: 15, color: [0.9, 0.45, 1], hw: 0.22, y: 1.05 });
    G.audio.play('charge', { pos: P, dur: 1.4, vol: 1, pitch: 0.6 }); if (!G._tipCross) { G._tipCross = 1; G.ui.hint('¡Láser en cruz! Cruza los rayos con el impulso (esquiva) cuando se acerquen', 3); }
  }
  // fase final: el núcleo estalla, las placas se abren de golpe y suelta una supernova
  onPhase(ph) {
    const G = this.G, P = this.group.position; if (ph !== 3) { G.fx.ring(P, 2, 16, [0.85, 0.5, 1], 0.7); return; }
    G.fx.explosion(_w.copy(P), 2.4, { color: [0.85, 0.45, 1], shake: 0.9 }); G.fx.chunks(_w, 18, 1.6, [0.85, 0.55, 1]); G.fx.shockwave(P.x, P.z, 22, [0.85, 0.45, 1], 1.0); G.audio.play('bigBoom', { pos: P, vol: 1 });
    this.open = 0.8; this.later(1.4, () => { if (!this.dead && !this.chg) { this.chg = { k: 'super', t: 0, dur: 2.6 }; this.superCd = 16; G.ui.toast('¡SUPERNOVA!', 1.4); G.audio.play('charge', { pos: this.group.position, dur: 2.6, vol: 1 }); } });
  }
  // carga de energía (se concentra luz en el núcleo) y disparo: anillos de esferas con huecos
  doCharge(dt) {
    const G = this.G, P = this.group.position, c = this.chg, head = G.head, ph = this.phase; c.t += dt; const k = clamp(c.t / c.dur, 0, 1);
    this.setGlow(P.x, P.y, P.z, 6 + 9 * k, [0.9, 0.5 + 0.4 * k, 1], 0.7 + 0.3 * k); this.open = Math.max(this.open, 0.6 * k);
    for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), e = R.range(-1, 1), rr = R.range(5, 8), ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); G.fx.add.emit(P.x + ca * rr * ce, P.y + se * rr, P.z + sa * rr * ce, -ca * ce * rr * 2.2, -se * rr * 2.2, -sa * ce * rr * 2.2, 0.45, 0.3, 0.05, 0.9, 0.5, 1, 0.9, 0, 0, 1); }
    if (c.t < c.dur) return; this.chg = null; const sup = c.k === 'super';
    G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.copy(P), 1.6, { color: [0.8, 0.4, 1], shake: 0.5 }); G.fx.shockwave(P.x, P.z, 14, [0.8, 0.4, 1], 0.9);
    const bearing = Math.atan2(head.z - P.z, head.x - P.x), rings = sup ? 4 : ph;                    // fase 1: 1 anillo · fase 2: 2 · fase 3: 3 · supernova: 4
    for (let r = 0; r < rings; r++) this.later(r * (sup ? 0.55 : 0.8), () => {
      const g = bearing + R.sign() * R.range(0.35, 0.95), w = sup ? 0.62 : 0.9 - 0.12 * ph;
      orbRing(this, this.group.position, { n: sup ? 40 : 30, sp: 8 + ph * 0.5, dmg: 11, gaps: [[g, w]], phase: r * 0.11, color: r % 2 ? [1, 0.45, 0.8] : [0.8, 0.4, 1] });
      G.fx.ring(_w.set(P.x, 1, P.z), 1, 9, [0.85, 0.4, 1], 0.6); G.audio.play('orb', { pos: P, vol: 1, pitch: 0.7 });
    });
    if (sup) for (let i = 0; i < 6; i++) { const [x, z] = ringClamp(head.x + R.range(-9, 9), head.z + R.range(-9, 9), AR - 5); this.hz.strike(x, z, 2.3, 1.4 + i * 0.22, { dmg: 28 }); }
  }
  // muro de rayos: una fila de impactos del cielo que barre de un lado a otro (se esquiva yendo hacia o lejos del Titán)
  lances() {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase; _v.set(head.x - P.x, 0, head.z - P.z).normalize(); const px = -_v.z, pz = _v.x, n = 9 + ph * 2, dir = R.sign(), rows = ph === 3 ? 2 : 1;
    for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 3.4, off = row * 7.5 * R.sign(), [x, z] = ringClamp(head.x + px * u + _v.x * off, head.z + pz * u + _v.z * off, AR - 3);
      this.hz.strike(x, z, 2.1, 1.1 + row * 0.5 + (dir > 0 ? i : n - 1 - i) * 0.1, { dmg: 28 });
    }
    G.audio.play('charge', { dur: 1.4, vol: 0.9 }); G.ui.hint('¡Muro de rayos! Avanza o retrocede para salir de la línea', 2.6);
  }
  // pozo de gravedad: te jala hacia el centro y explota; hay que alejarse a tiempo
  wellAtk() {
    const G = this.G, head = G.head, [x, z] = ringClamp(head.x + R.range(-4, 4), head.z + R.range(-4, 4), AR - 6); this.hz.well(x, z, 9.5, { dur: 3.4, pull: 9, dmg: 36 });
    G.audio.play('charge', { dur: 1.6, vol: 0.9 }); G.ui.hint('¡Pozo de gravedad! Aléjate del centro antes de que explote', 2.6);
  }
  rain() {
    const G = this.G, P = this.group.position, n = 10 + this.phase * 2, r = 3.6 + this.phase * 0.6; G.audio.play('boss', { vol: 0.5 });
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.age, tx = G.head.x + Math.cos(a) * r, tz = G.head.z + Math.sin(a) * r; _w.copy(P); _v.set(tx, 0.9, tz).sub(_w).normalize(); this.M.orb(_w, _v, 9.5 + this.phase * 0.6, 12 * this.dm, [0.8, 0.3, 1], 0.2, { style: 'bolt' }); }
  }
  strike() {
    const G = this.G, n = this.phase + 1; G.audio.play('charge', { dur: 1.3, vol: 0.9 });
    for (let i = 0; i < n; i++) { const off = i === 0 ? [0, 0] : [R.range(-5, 5), R.range(-5, 5)]; const x = clamp(G.head.x + off[0] + G.player.vel.x * 0.5, -(AR - 8), AR - 8), z = clamp(G.head.z + off[1] + G.player.vel.z * 0.5, -(AR - 8), AR - 8); G.fx.mark(x, z, 2.5, 1.35, [1, 0.25, 0.4]); this.strikeQ.push({ t: 1.4, x, z, r: 2.5 }); }
  }
  beam(x, z, r) {
    const G = this.G; _w.set(x, 0.3, z); G.fx.explosion(_w, 1.0, { color: [0.8, 0.4, 1], shake: 0.5 }); G.audio.play('strike', { pos: _w, vol: 1 });
    for (let i = 0; i < 14; i++) G.fx.add.emit(x + R.range(-0.6, 0.6), R.range(0, 9), z + R.range(-0.6, 0.6), 0, R.range(8, 20), 0, 0.5, 0.6, 0.2, 0.8, 0.5, 1, 0.9, 0, 0, 1);
    G.fx.flare(_t.set(x, 4, z), 9, [0.8, 0.5, 1], 0.2, 3); G.fx.beam(x, 0.1, z, x + R.range(-0.8, 0.8), 70, z + R.range(-0.8, 0.8), 0.62, [0.8, 0.6, 1], 0.4, 1); G.fx.beam(x, 0.1, z, x, 70, z, 0.2, [1, 1, 1], 0.26, 1);
    if (Math.hypot(G.head.x - x, G.head.z - z) < r + 0.2) G.player.hurt(36 * this.dm, _w); G.physics.shove(_w, 4.2, 9);
  }
  summon() {
    const G = this.G; G.ui.toast('¡REFUERZOS!', 1.4); G.audio.play('portal', { pos: this.group.position, vol: 1 }); const pool = MINIONS();
    for (let i = 0; i < 3; i++) this.M.spawn(i === 0 ? 'mine' : pool[R.int(0, pool.length - 1)], R.int(0, GATES.length - 1), { quiet: true });
  }
  // láser: 0.9 s de aviso (línea fina) y 2.3 s barriendo el piso de lado a lado
  startSweep() {
    const G = this.G, P = this.group.position; _v.set(G.head.x - P.x, 0, G.head.z - P.z).normalize(); _w.set(-_v.z, 0, _v.x); this.sw0.set(G.head.x - _w.x * 9, 0.2, G.head.z - _w.z * 9); this.sw1.set(G.head.x + _w.x * 9, 0.2, G.head.z + _w.z * 9);
    if (R.chance(0.5)) { _t.copy(this.sw0); this.sw0.copy(this.sw1); this.sw1.copy(_t); } this.sweep = 3.2; G.audio.play('charge', { dur: 0.9, vol: 0.9 }); G.ui.hint('¡Láser barredor! Corre en sentido contrario o esquiva', 2.4);
  }
  doSweep(dt) {
    const G = this.G; this.sweep -= dt; const el = 3.2 - this.sweep; this.eye(_w);
    if (el < 0.9) { const k = el / 0.9; G.fx.beam(_w.x, _w.y, _w.z, this.sw0.x, 0.2, this.sw0.z, 0.02 + 0.03 * k, [1, 0.3, 0.4], 0.07, 1); G.fx.mark(this.sw0.x, this.sw0.z, 1.4, 0.07, [1, 0.25, 0.4]); return; }
    const k = clamp((el - 0.9) / 2.3, 0, 1); this.swT.lerpVectors(this.sw0, this.sw1, k);
    G.fx.beam(_w.x, _w.y, _w.z, this.swT.x, 0.2, this.swT.z, 0.34, [0.85, 0.45, 1], 0.07, 1); G.fx.beam(_w.x, _w.y, _w.z, this.swT.x, 0.2, this.swT.z, 0.1, [1, 1, 1], 0.07, 1);
    G.fx.flare(this.swT, 2.2, [0.9, 0.5, 1], 0.07, 3); if (Math.random() < dt * 20) G.fx.sparks(this.swT, 4, { speed: 5, color: [1, 0.7, 1], size: 0.06, life: 0.4, grav: 6 });
    if (G.state === 'playing' && segDist(G.head, _w, this.swT) < 0.95) G.player.hurt(17 * this.dm, this.swT);
  }
}

/* ═══════════════════════════ 2 · GOLIAT ═══════════════════════════ */
const GG = lazy(() => {
  const g = {};
  g.torso = merge([
    bx(1.5, 0.5, 1.0, 'metalDark', 0, 2.45, 0), bx(1.1, 0.3, 0.8, 'metalMid', 0, 2.2, 0),                                       // pelvis
    bx(2.1, 1.35, 1.45, 'red', 0, 3.4, 0), bx(2.3, 0.2, 1.55, 'metalDark', 0, 4.1, 0), bx(1.7, 0.18, 1.3, 'metalDark', 0, 2.74, 0), bx(2.12, 0.1, 1.47, 'yellow', 0, 2.9, 0),   // pecho
    bx(1.5, 0.9, 0.12, 'metalMid', 0, 3.35, -0.78), bx(1.1, 0.1, 0.05, 'eyeAmber', 0, 3.72, -0.85), bx(1.1, 0.1, 0.05, 'eyeAmber', 0, 3.0, -0.85), cy(0.34, 0.34, 0.1, 'metalDark', 0, 3.35, -0.86, Math.PI / 2, 0, 0, 14), sp(0.2, 'hot', 0, 3.35, -0.92, 1, 1, 0.6),
    ...[-1, 1].map((s) => bx(0.12, 0.9, 0.9, 'metalMid', s * 1.1, 3.4, -0.2)),
    bx(1.0, 0.7, 0.98, 'metalMid', 0, 4.62, -0.05), bx(0.8, 0.15, 0.1, 'eyeRed', 0, 4.66, -0.55), bx(1.12, 0.12, 1.08, 'metalDark', 0, 5.02, -0.05), bx(0.3, 0.3, 0.1, 'yellow', -0.55, 4.5, -0.54), bx(0.3, 0.3, 0.1, 'yellow', 0.55, 4.5, -0.54), cy(0.03, 0.03, 0.7, 'metalLight', 0.35, 5.35, 0.2, 0, 0, 0, 5), sp(0.05, 'eyeRed', 0.35, 5.7, 0.2), cy(0.3, 0.36, 0.3, 'metalDark', 0, 4.27, 0),   // cabeza y cuello
    ...[-1, 1].map((s) => [sp(0.55, 'metalDark', s * 1.4, 3.9, 0), bx(0.55, 0.3, 1.0, 'red', s * 1.45, 4.42, 0.05)]).flat(),                    // hombros
    ...[-1, 1].flatMap((s) => [cy(0.16, 0.2, 1.1, 'metalDark', s * 0.55, 4.75, 1.0, 0.12, 0, 0, 10), cy(0.13, 0.13, 0.08, 'hot', s * 0.55, 5.32, 1.02, 0.12, 0, 0, 10), tor(0.19, 0.03, 'yellow', s * 0.55, 4.5, 0.98, Math.PI / 2, 0, 0, 10), bx(0.5, 0.85, 0.6, 'metalDark', s * 1.28, 3.0, 0.5), bx(0.54, 0.06, 0.64, 'yellow', s * 1.28, 3.45, 0.5),
      ...[0, 1, 2].flatMap((j) => [-1, 1].map((k) => cy(0.075, 0.075, 0.12, 'hot', s * 1.28 + k * 0.12, 2.75 + j * 0.25, 0.83, Math.PI / 2, 0, 0, 8))),
      cn(0.09, 0.42, 'metalLight', s * 0.42, 5.22, 0.0, 0, 0, -s * 0.35, 5), bx(0.34, 0.5, 0.08, 'red', s * 0.36, 2.0, -0.5, 0.25, 0, 0), bx(0.3, 0.55, 0.62, 'metalMid', s * 0.88, 2.2, 0)]),
    bx(0.8, 0.5, 0.08, 'red', 0, 2.05, -0.54, 0.28, 0, 0), bx(0.5, 0.06, 0.06, 'eyeAmber', 0, 4.82, -0.55), cn(0.16, 0.55, 'yellow', 0, 4.45, -0.78, -Math.PI / 2 + 0.2, 0, 0, 5),
    cy(0.55, 0.55, 0.5, 'metalDark', 0, 3.5, 0.86, Math.PI / 2, 0, 0, 16), cy(0.4, 0.4, 0.2, 'hot', 0, 3.5, 1.12, Math.PI / 2, 0, 0, 16), tor(0.52, 0.06, 'neon', 0, 3.5, 1.14, 0, 0, 0, 18),   // reactor
    ...[-1, 1].map((s) => bx(0.08, 1.1, 0.55, 'metalLight', s * 0.5, 3.5, 1.02)), cy(0.1, 0.12, 0.9, 'metalDark', -0.8, 4.7, 0.7, 0, 0, 0, 6), cy(0.1, 0.12, 0.9, 'metalDark', 0.8, 4.7, 0.7, 0, 0, 0, 6),
  ]);
  g.leg = merge([cy(0.34, 0.34, 0.8, 'metalDark', 0, 0, 0, 0, 0, Math.PI / 2, 12), bx(0.55, 1.15, 0.62, 'metalMid', 0, -0.62, 0), bx(0.65, 0.12, 0.7, 'yellow', 0, -0.3, 0), sp(0.36, 'metalDark', 0, -1.25, 0, 1, 1, 1, 10),
    bx(0.46, 1.05, 0.52, 'red', 0, -1.85, -0.08), cy(0.06, 0.06, 0.9, 'metalLight', 0.28, -1.7, 0.3, 0, 0, 0, 5), bx(0.9, 0.34, 1.35, 'metalDark', 0, -2.4, -0.18), bx(0.8, 0.12, 0.5, 'red', 0, -2.26, -0.62), bx(0.9, 0.06, 1.35, 'yellow', 0, -2.58, -0.18),
    cn(0.12, 0.5, 'metalLight', 0, -1.25, -0.44, -Math.PI / 2, 0, 0, 6), tor(0.38, 0.05, 'gold', 0, -1.25, 0, Math.PI / 2, 0, 0, 14), cy(0.08, 0.08, 0.9, 'metalLight', -0.27, -1.8, 0.3, 0, 0, 0, 6), tor(0.3, 0.04, 'hot', 0, -1.55, 0, Math.PI / 2, 0, 0, 12), bx(0.5, 0.45, 0.08, 'red', 0, -0.55, -0.34)]);
  const arm = (cannon) => merge([sp(0.5, 'metalDark', 0, 0, 0), bx(0.62, 0.95, 0.66, 'red', 0, -0.62, 0), sp(0.36, 'metalDark', 0, -1.18, 0), bx(0.55, 0.9, 0.62, 'metalMid', 0, -1.7, 0), bx(0.6, 0.1, 0.66, 'yellow', 0, -1.3, 0),
    ...(cannon ? [cy(0.34, 0.4, 1.7, 'metalDark', 0, -2.9, 0, 0, 0, 0, 12), cy(0.26, 0.26, 0.3, 'hot', 0, -3.8, 0, 0, 0, 0, 12), cy(0.2, 0.3, 0.45, 'metalLight', 0, -4.05, 0, 0, 0, 0, 12), tor(0.3, 0.05, 'red', 0, -3.55, 0, Math.PI / 2, 0, 0, 14), cy(0.12, 0.12, 1.1, 'red', 0.5, -2.7, 0.15, 0, 0, 0, 8), tor(0.38, 0.06, 'neon', 0, -3.15, 0, Math.PI / 2, 0, 0, 14), tor(0.36, 0.06, 'red', 0, -2.5, 0, Math.PI / 2, 0, 0, 14)] : [cy(0.3, 0.3, 0.5, 'metalDark', 0, -2.3, 0, 0, 0, 0, 12)])]);
  g.armG = arm(false); g.armC = arm(true);
  // ribetes de oro, cuernos en el casco y púas en los hombros
  g.trim = merge([...[-1, 1].flatMap((s) => [cn(0.12, 0.95, 'gold', s * 0.5, 5.4, 0.05, 0.15, 0, -s * 0.55, 6), ...[-0.3, 0.08, 0.45].map((z, i) => cn(0.09, 0.42 + 0.12 * (i === 1), 'gold', s * 1.48, 4.78, z, 0, 0, -s * 0.28, 5)), bx(0.06, 0.6, 0.5, 'gold', s * 0.52, 4.62, -0.1)]),
    bx(2.34, 0.05, 1.58, 'gold', 0, 4.21, 0), bx(1.74, 0.05, 1.34, 'gold', 0, 2.84, 0), bx(0.86, 0.06, 0.12, 'flame', 0, 4.82, -0.56), oc(0.16, 'flame', 0, 2.45, -0.56, 1, 1.3, 0.5)]);
  // rejilla blindada sobre el núcleo del pecho (sale volando en la fase final)
  g.grille = merge([...[0, 1, 2, 3].map((i) => bx(1.3, 0.09, 0.08, 'metalDark', 0, 3.0 + i * 0.235, -1.07)), bx(1.42, 0.07, 0.1, 'gold', 0, 2.86, -1.07), bx(1.42, 0.07, 0.1, 'gold', 0, 3.84, -1.07), bx(0.07, 1.0, 0.1, 'gold', -0.71, 3.35, -1.07), bx(0.07, 1.0, 0.1, 'gold', 0.71, 3.35, -1.07)]);
  g.gatBar = merge([...ring(6, (i, a) => cy(0.085, 0.085, 1.9, 'metalLight', Math.cos(a) * 0.24, -0.95, Math.sin(a) * 0.24, 0, 0, 0, 6)), tor(0.28, 0.05, 'metalDark', 0, -0.2, 0, Math.PI / 2, 0, 0, 12), tor(0.28, 0.05, 'red', 0, -1.2, 0, Math.PI / 2, 0, 0, 12), tor(0.28, 0.05, 'metalDark', 0, -1.9, 0, Math.PI / 2, 0, 0, 12)]);
  g.mortar = merge([cy(0.46, 0.55, 0.4, 'metalDark', 0, 0.2, 0, 0, 0, 0, 12), cy(0.3, 0.34, 1.5, 'metalMid', 0, 1.1, 0, 0, 0, 0, 12), cy(0.38, 0.34, 0.2, 'red', 0, 1.9, 0, 0, 0, 0, 12), sp(0.18, 'hot', 0, 1.95, 0)]);
  return g;
});

class Goliat extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'GOLIAT', subtitle: 'MECHA DE ASALTO PESADO', accent: '#ff8a3d', accent2: '#ff3d3d', rgb: [1, 0.55, 0.2], hp: 3800, score: 9000, rage: '¡GOLIAT SOBRECALIENTA SU REACTOR!', open: '' });
    const gm = GG(), S = (this.S = 1.75); this.group.scale.setScalar(S); this.pc = [1, 0.7, 0.3]; this.cy = 3.4 * S; this.radius = 2.4 * S;
    this.torso = this.addMesh(gm.torso); this.torso.rotation.order = 'YXZ'; this.addMesh(gm.trim, this.torso, false); this.grille = this.addMesh(gm.grille, this.torso, false); this.chestGi = -1;
    const mkLeg = (x) => { const l = new THREE.Group(); l.position.set(x, 2.3, 0); this.group.add(l); this.addMesh(gm.leg, l, false); return l; }; this.legL = mkLeg(-0.68); this.legR = mkLeg(0.68);
    const mkArm = (x, geo) => { const a = new THREE.Group(); a.position.set(x, 3.9, 0); this.group.add(a); this.addMesh(geo, a, false); return a; };
    this.armG = mkArm(-1.5, gm.armG); this.armC = mkArm(1.5, gm.armC); this.bar = this.addMesh(gm.gatBar, this.armG, false); this.bar.position.set(0, -2.3, 0);
    for (const s of [-1, 1]) { const p = this.addPart(0.75 * S, Math.round(320 * this.k), 'MORTERO'); p.m = this.addMesh(gm.mortar, this.group, false); p.m.position.set(s * 1.45, 4.5, 0.55); p.m.rotation.set(0.35, 0, -s * 0.32); p.side = s; p.cd = R.range(2, 4); }
    this.defs = [{ x: 0, y: 3.4, z: 0, r: 1.25, mult: 0.42, zone: 'armor' }, { x: 0, y: 2.4, z: 0, r: 0.85, mult: 0.42, zone: 'armor' }, { x: 0, y: 4.6, z: -0.05, r: 0.5, mult: 2.4, zone: 'head', weak: true }, { x: 0, y: 3.5, z: 1.0, r: 0.52, mult: 3.1, zone: 'core', weak: true }];
    const a = R.range(0, TAU); this.group.position.set(Math.cos(a) * 26 * KA, 46, Math.sin(a) * 26 * KA); this.land = new THREE.Vector3(Math.cos(a) * 24 * KA, 0, Math.sin(a) * 24 * KA);
    this.walk = 0; this.stepSide = 1; this.act = null; this.gat = 0; this.spin = 0; this.shockQ = []; this.summoned = 0; this.pitch = 0; this.rushDir = new THREE.Vector3(); this.struck = false; this.cur = 0; this.vuln = 1; this.hinted = false; this.rayCd = 6; this.fT = 0;
  }
  amb(dt) {
    const G = this.G, c = this.center(_t), S = this.group.scale.x, e = G.fx.add, rnd = Math.random;
    if (rnd() < dt * 22) { this.l2w(R.sign() * 0.55, 5.4, 1.0, _w); G.fx.puff(_w, 0.9 * S, 1.6, [0.14, 0.14, 0.16], 1.4); }
    if (rnd() < dt * 9) { this.l2w(R.range(-1, 1), R.range(3, 5), 1.2, _w); e.emit(_w.x, _w.y, _w.z, R.range(-0.5, 0.5), R.range(0.5, 2), R.range(-0.5, 0.5), 0.6, 0.06, 0.01, 1, 0.55, 0.15, 1, -1, 0.3, 1); }
  }
  extra(k) {                                                         // piernas y brazos (se mueven): esferas de impacto en el mundo
    this.l2w(-0.68, 1.1, 0, _w); k = this.slot(k, _w, 0.7 * this.S, 'armor', 0.45); this.l2w(0.68, 1.1, 0, _w); k = this.slot(k, _w, 0.7 * this.S, 'armor', 0.45);
    this.armG.updateWorldMatrix(true, false); this.armC.updateWorldMatrix(true, false); _w.set(0, -1.5, 0).applyMatrix4(this.armG.matrixWorld); k = this.slot(k, _w, 0.7 * this.S, 'armor', 0.5); _w.set(0, -1.5, 0).applyMatrix4(this.armC.matrixWorld); k = this.slot(k, _w, 0.7 * this.S, 'armor', 0.5);
    return k;
  }
  coreDamage(dmg) { return dmg * this.vuln; }
  always(dt) {
    for (const p of this.parts) {
      this.l2w(p.side * 1.45, 5.4, 0.7, p.c); if (p.dead) { if (Math.random() < dt * 8) this.G.fx.puff(this.l2w(p.side * 1.45, 4.7, 0.55, _w), 0.9, 1.3); continue; }
      this.partGlow(p, 1.2 * this.S, [1, 0.5, 0.15], 0.3 + 0.12 * Math.sin(this.age * 5 + p.i));
    }
    if (this.state !== 'spawn') { this.bar.rotation.y += this.spin * dt; this.spin = damp(this.spin, this.act && this.act.n === 'gat' && this.act.t > 0.7 ? 34 : 0, 5, dt); }
    this.shockUpdate(dt);
    if (this.chestGi >= 0) { this.l2w(0, 3.35, -1.05, _w); this.M.glow.set(this.chestGi, _w.x, _w.y, _w.z, (1.4 + 0.3 * Math.sin(this.age * 9)) * this.S, 1, 0.45, 0.12, 0.7, 0); if (Math.random() < dt * 14) this.G.fx.sparks(_w, 2, { speed: 3, color: [1, 0.6, 0.2], size: 0.05, life: 0.35, grav: 8 }); }
  }
  spawnUpdate(dt) {                                                  // cae del cielo con propulsores y aterriza con una onda de choque
    const G = this.G, P = this.group.position; this.t += dt; const k = clamp(this.t / 1.7, 0, 1);
    if (this.t < 1.7) { P.y = 46 * (1 - k * k); this.setGlow(P.x, P.y + 1, P.z, 7, [1, 0.6, 0.2], 0.8); G.fx.add.emit(P.x + R.range(-1.5, 1.5), P.y + 2, P.z + R.range(-1.5, 1.5), 0, -10, 0, 0.7, 1.2, 0.3, 1, 0.6, 0.2, 0.8, 0, 0, 1); this.legL.rotation.x = this.legR.rotation.x = -0.25; return false; }
    if (!this.landed) { this.landed = true; P.y = 0; this.hittable = true; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 2.2, { shake: 0.8 }); this.addShock(P.x, P.z, 18, 1.4, 0, true); G.fx.ring(_w, 1, 20, [1, 0.6, 0.2], 0.9); G.physics.shove(_w, 10.4, 9); this.setGlow(P.x, 3, P.z, 1, [1, 0.6, 0.2], 0); }
    return this.t > 2.6;
  }
  // ondas de choque que viajan por el piso: dañan si las tocas (esquiva con la carrera o el impulso)
  addShock(x, z, maxR, dur, dmg, silent) { this.shockQ.push({ x, z, r: 0, v: maxR / dur, max: maxR, dmg, hit: false }); if (!silent) this.G.fx.shockwave(x, z, maxR, [1, 0.6, 0.25], dur); else this.G.fx.shockwave(x, z, maxR, [1, 0.6, 0.25], dur); }
  shockUpdate(dt) {
    const G = this.G; for (let i = this.shockQ.length - 1; i >= 0; i--) {
      const w = this.shockQ[i]; w.r += w.v * dt; const d = Math.hypot(G.head.x - w.x, G.head.z - w.z);
      if (!w.hit && w.dmg > 0 && Math.abs(d - w.r) < 1.1 && G.state === 'playing') { w.hit = true; G.player.hurt(w.dmg, _w.set(w.x, 0.3, w.z)); G.player.vel.addScaledVector(_v.set(G.head.x - w.x, 0, G.head.z - w.z).normalize(), 6); }
      if (w.r > w.max) this.shockQ.splice(i, 1);
    }
  }
  muzzle(arm, y, out) { arm.updateWorldMatrix(true, false); return out.set(0, y, 0).applyMatrix4(arm.matrixWorld); }
  aimArm(arm, dt, rate = 6) { const G = this.G, P = this.group.position; arm.updateWorldMatrix(true, false); _t.setFromMatrixPosition(arm.matrixWorld); const dist = Math.hypot(G.head.x - _t.x, G.head.z - _t.z), elev = Math.atan2(G.head.y - _t.y, dist); arm.rotation.x = damp(arm.rotation.x, Math.PI / 2 + elev, rate, dt); arm.rotation.y = damp(arm.rotation.y, 0, rate, dt); }
  restArm(arm, dt, side, swing = 0) { arm.rotation.x = damp(arm.rotation.x, 0.15 + swing, 6, dt); arm.rotation.z = damp(arm.rotation.z, side * 0.14, 5, dt); }
  footstep(P, side) {
    const G = this.G, S = this.S; this.l2w(side * 0.68, 0, -0.2, _w); _w.y = 0.1; G.fx.puff(_w, 1.6, 1.4, [0.3, 0.3, 0.34], 0.5); G.fx.ring(_w, 0.8, 4.5, [1, 0.6, 0.3], 0.35); G.audio.play('step', { pos: _w, vol: 1.2, pitch: 0.38 });
    this.shake(0.14 * clamp(1.3 - Math.hypot(G.head.x - P.x, G.head.z - P.z) / 40, 0, 1)); G.physics.shove(_w, 4.4, 9);
  }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm, S = this.S; this.group.updateMatrixWorld(true);
    const dx = head.x - P.x, dz = head.z - P.z, dist = Math.hypot(dx, dz), over = ph === 3 ? 1 : 0, spd = (2.7 + 0.8 * over + 0.12 * (this.tier - 1)), turn = 0.55 + 0.25 * over; this.vuln = 1; this.rayCd -= dt;
    // luces del reactor: palpita más rápido cuando se enfurece
    this.l2w(0, 3.5, 1.3, _w); this.setGlow(_w.x, _w.y, _w.z, (1.6 + 0.4 * Math.sin(this.age * (4 + 6 * over))) * S, over ? [1, 0.25, 0.1] : [1, 0.55, 0.15], 0.55 + 0.25 * over);
    if (!this.hinted) { this.hinted = true; G.ui.hint('Su espalda es el punto débil: rodéalo y dispara al reactor o a la cabeza', 4.5); }
    const a = this.act; if (a) { a.t += dt; }
    const walkTo = (sp) => { if (sp > 0) { const yaw = this.group.rotation.y; P.x -= Math.sin(yaw) * sp * dt; P.z -= Math.cos(yaw) * sp * dt; clampRing(P, AR - 7); } this.walk += sp * dt * 0.62; const sw = Math.sin(this.walk), kk = clamp(sp / 2.4, 0, 1.2); this.legL.rotation.x = sw * 0.5 * kk; this.legR.rotation.x = -sw * 0.5 * kk; this.torso.rotation.z = sw * 0.03 * kk; this.torso.position.y = Math.abs(Math.cos(this.walk)) * 0.07 * kk; if (sp > 0.5 && Math.sign(sw) !== this.stepSide) { this.stepSide = Math.sign(sw) || 1; this.footstep(P, this.stepSide); } };
    if (!a) {
      this.faceTo(head, turn, dt); this.restArm(this.armG, dt, -1, -Math.sin(this.walk) * 0.35); this.restArm(this.armC, dt, 1, Math.sin(this.walk) * 0.35);
      walkTo(dist > 15 ? spd : dist < 9 ? -spd * 0.4 : spd * 0.35);
      this.atk -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(dist);
      return;
    }
    // ───── acciones ─────
    if (a.n === 'gat') {                                             // ametralladora giratoria
      this.faceTo(head, turn * 0.8, dt); this.aimArm(this.armG, dt); this.restArm(this.armC, dt, 1); walkTo(spd * 0.3);
      if (a.t > 1.3) { a.fire -= dt; if (a.fire <= 0 && a.left > 0) { a.fire = 0.075; a.left--; this.muzzle(this.armG, -2.3, _w); _v.copy(head); _v.y -= 0.3; _v.addScaledVector(G.player.vel, 0.2); _v.sub(_w).normalize(); _v.x += R.range(-0.045, 0.045); _v.y += R.range(-0.035, 0.035); _v.z += R.range(-0.045, 0.045); _v.normalize(); this.M.orb(_w, _v, 17, 7 * dm, [1, 0.55, 0.2], 0.15, { style: 'bullet' }); G.fx.flare(_w, 0.9, [1, 0.7, 0.3], 0.05, 3); G.audio.play('turret', { pos: P, vol: 0.5, pitch: 0.8 }); } }
      if (a.t > 4.2 || (a.t > 1.4 && a.left <= 0)) this.endAct(2.8);
    } else if (a.n === 'cannon') {                                   // cañón pesado: esfera lenta y grande (se puede disparar para destruirla)
      this.faceTo(head, turn * 0.8, dt); this.aimArm(this.armC, dt); this.restArm(this.armG, dt, -1); walkTo(spd * 0.2); this.muzzle(this.armC, -3.9, _w);
      if (a.t < 1.2) { const k = a.t / 1.2; G.fx.add.emit(_w.x, _w.y, _w.z, 0, 0, 0, 0.1, 0.5 + 1.3 * k, 0.5 + 1.3 * k, 1, 0.5, 0.2, 0.9, 0, 0, 1); }
      else if (!a.fired || (over && a.t > 1.8 && a.fired === 1)) { a.fired = (a.fired || 0) + 1; _v.copy(head); _v.y -= 0.35; _v.addScaledVector(G.player.vel, 0.45); _v.sub(_w).normalize(); this.M.orb(_w, _v, 13, 30 * dm, [1, 0.5, 0.15], 0.46, { style: 'rocket' }); G.fx.flare(_w, 3, [1, 0.6, 0.2], 0.12, 3); G.audio.play('shootBig', { pos: P, vol: 0.9 }); this.shake(0.2); this.armC.rotation.x -= 0.25; }
      if (a.t > (over ? 2.6 : 2.0)) this.endAct(3.0);
    } else if (a.n === 'mortar') {                                   // morteros de los hombros
      this.faceTo(head, turn * 0.7, dt); this.restArm(this.armG, dt, -1); this.restArm(this.armC, dt, 1); walkTo(0);
      for (const p of this.parts) { if (p.dead) continue; p.cd -= dt; if (a.t > 0.6 && p.cd <= 0 && p.shots > 0) { p.shots--; p.cd = 0.38; this.l2w(p.side * 1.45, 5.7, 0.7, _w); const lead = p.shots === 2 ? 0 : 1; G.fx.flare(_w, 2.4, [1, 0.6, 0.25], 0.14, 3); this.M.shell(_w, head.x + G.player.vel.x * 1.2 * (1 - lead) + R.range(-5, 5) * lead, head.z + G.player.vel.z * 1.2 * (1 - lead) + R.range(-5, 5) * lead, 1.9, 26 * dm, 3.3, [1, 0.5, 0.15], { r: 0.34 }); G.audio.play('shootBig', { pos: _w, vol: 0.7, pitch: 0.6 }); } }
      if (a.t > 3.4) this.endAct(3.2);
    } else if (a.n === 'stomp') {                                    // salto + pisotón: onda de choque radial
      this.faceTo(head, turn, dt); walkTo(0); const k = a.t / 1.15;
      if (k < 0.55) { P.y = 2.6 * Math.sin((k / 0.55) * Math.PI * 0.5); this.armG.rotation.x = this.armC.rotation.x = -1.5 * (k / 0.55); this.legL.rotation.x = this.legR.rotation.x = -0.5 * (k / 0.55); }
      else { const f = (k - 0.55) / 0.2; P.y = Math.max(0, 2.6 * (1 - f * f)); if (P.y <= 0.01 && !a.fired) { a.fired = true; P.y = 0; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.3, P.z), 1.6, { shake: 0.7 }); this.addShock(P.x, P.z, 17, 1.25, 26 * dm); G.fx.ring(_w, 1, 18, [1, 0.6, 0.2], 0.8); G.physics.shove(_w, 9.1, 9); if (dist < 4) G.player.hurt(20 * dm, _w); this.armG.rotation.x = this.armC.rotation.x = 0.3; this.legL.rotation.x = this.legR.rotation.x = 0; } }
      if (a.t > 1.7) { P.y = 0; this.endAct(2.5); }
    } else if (a.n === 'wind') {                                     // se agacha antes de embestir
      this.faceTo(head, 2.4, dt); const k = clamp(a.t / 1.0, 0, 1); this.torso.rotation.x = 0.3 * k; this.armG.rotation.x = this.armC.rotation.x = 0.8 * k; this.legL.rotation.x = -0.3 * k; this.legR.rotation.x = 0.3 * k; this.setGlow(P.x, P.y + 4 * S, P.z, 3 + 3 * k, [1, 0.45, 0.1], 0.6);
      if (a.t > 1.0) { this.act = { n: 'rush', t: 0 }; _v.set(head.x - P.x, 0, head.z - P.z).normalize(); this.rushDir.copy(_v); this.group.rotation.y = Math.atan2(-_v.x, -_v.z); this.struck = false; G.audio.play('boss', { vol: 0.6 }); }
    } else if (a.n === 'rush') {
      this.vuln = 1.35; const sp = 11.5; P.x += this.rushDir.x * sp * dt; P.z += this.rushDir.z * sp * dt; const out = Math.hypot(P.x, P.z) > AR - 7; clampRing(P, AR - 7); this.torso.rotation.x = 0.3; this.walk += sp * dt * 0.55; const sw = Math.sin(this.walk); this.legL.rotation.x = sw * 0.7; this.legR.rotation.x = -sw * 0.7; if (Math.sign(sw) !== this.stepSide) { this.stepSide = Math.sign(sw) || 1; this.footstep(P, this.stepSide); }
      if (!this.struck && Math.hypot(head.x - P.x, head.z - P.z) < 3.4 * S * 0.75 && G.state === 'playing') { this.struck = true; G.player.hurt(38 * dm, P); G.player.vel.addScaledVector(_w.set(head.x - P.x, 0, head.z - P.z).normalize(), 12); G.fx.explosion(_w.set(head.x, 0.8, head.z), 0.8, { shake: 0.6 }); }
      if (a.t > 1.7 || out) { this.act = { n: 'recover', t: 0 }; G.fx.explosion(_w.set(P.x, 0.5, P.z), 1.3, { shake: 0.6 }); G.audio.play('boom', { pos: P, vol: 1 }); G.ui.hint('¡Quedó aturdido! Dispárale a la espalda', 2.5); }
    } else if (a.n === 'recover') {                                  // aturdido: recibe más daño
      this.vuln = 1.45; this.torso.rotation.x = damp(this.torso.rotation.x, 0.15, 3, dt); this.walk += 0; this.legL.rotation.x = damp(this.legL.rotation.x, 0, 4, dt); this.legR.rotation.x = damp(this.legR.rotation.x, 0, 4, dt); this.restArm(this.armG, dt, -1); this.restArm(this.armC, dt, 1);
      G.fx.puff(_w.set(P.x + R.range(-1, 1), 5, P.z + R.range(-1, 1)), 1.4, 1.4, [0.5, 0.5, 0.55], 1.0); if (a.t > 2.3) { this.torso.rotation.x = 0; this.endAct(2.2); }
    } else if (a.n === 'flame') {                                    // lanzallamas: cono de fuego que barre de lado a lado y deja el piso ardiendo
      this.faceTo(head, turn * 0.5, dt); this.aimArm(this.armC, dt, 8); this.restArm(this.armG, dt, -1); walkTo(spd * 0.45); this.muzzle(this.armC, -4.1, _w);
      if (a.t < 0.9) { const k = a.t / 0.9; G.fx.flare(_w, 0.8 + 1.8 * k, [1, 0.5, 0.15], 0.05, 3); if (Math.random() < dt * 25) G.fx.sparks(_w, 2, { speed: 3, color: [1, 0.6, 0.2], size: 0.05, life: 0.3 }); }
      else if (a.t < 3.7) this.flame(dt, a.t - 0.9, _w);
      else this.endAct(3.2);
    } else if (a.n === 'missiles') {                                 // salva de misiles teledirigidos desde los lanzadores del pecho (se pueden derribar a tiros)
      this.faceTo(head, turn * 0.7, dt); this.restArm(this.armG, dt, -1); this.restArm(this.armC, dt, 1); walkTo(0); this.armG.rotation.z = damp(this.armG.rotation.z, -0.5, 5, dt); this.armC.rotation.z = damp(this.armC.rotation.z, 0.5, 5, dt);
      if (a.t > 0.8 && a.sh < (over ? 8 : 6)) { a.fire -= dt; if (a.fire <= 0) { a.fire = 0.22; const side = a.sh % 2 ? 1 : -1; a.sh++; this.l2w(side * 1.28, 3.3, 0.8, _w); _v.set(side * 0.45, 1, 0.25).normalize(); _v.applyAxisAngle(_s.set(0, 1, 0), this.group.rotation.y); this.M.orb(_w, _v, 9.5, 12 * dm, [1, 0.5, 0.15], 0.3, { seek: 2.1 + 0.4 * over, life: 7.5, style: 'rocket' }); G.fx.flare(_w, 1.8, [1, 0.6, 0.25], 0.12, 3); G.fx.puff(_w, 1.1, 1.0, [0.55, 0.55, 0.55], 1); G.audio.play('shootBig', { pos: _w, vol: 0.7, pitch: 1.25 }); } }
      if (a.t > 3.4) { this.armG.rotation.z = this.armC.rotation.z = 0; this.endAct(2.8); }
    } else if (a.n === 'spin') {                                     // láser giratorio del reactor (solo en la fase final): rayos que barren toda la arena
      walkTo(0); this.restArm(this.armG, dt, -1); this.restArm(this.armC, dt, 1); this.faceTo(head, 0.15, dt);
      if (!a.fired) { a.fired = 1; this.hz.rays((out) => this.l2w(0, 3.5, 1.15, out), { n: 3, ang0: R.range(0, TAU), spin: 0.72 * R.sign(), warn: 1.4, dur: 4.4, dmg: 16, color: [1, 0.45, 0.15], hw: 0.2, y: 1.1 }); G.ui.hint('¡Láser giratorio! Esquiva al cruzar un rayo (Espacio)', 3); G.audio.play('charge', { pos: P, dur: 1.4, vol: 1 }); }
      this.setGlow(_t.x, 3.5 * S, _t.z, 4 + 2 * Math.sin(this.age * 20), [1, 0.35, 0.1], 0.75); if (a.t > 6.2) this.endAct(3.0);
    } else if (a.n === 'summon') {
      this.faceTo(head, 1.0, dt); walkTo(0); this.armG.rotation.x = this.armC.rotation.x = -2.2 * Math.min(1, a.t / 0.8); this.setGlow(P.x, P.y + 4 * S, P.z, 3, [0.4, 0.9, 1], 0.5);
      if (a.t > 1.0 && !a.fired) { a.fired = true; G.ui.toast('¡REFUERZOS!', 1.4); G.audio.play('portal', { pos: P, vol: 1 }); for (let i = 0; i < 2; i++) this.M.spawn('brute', R.int(0, GATES.length - 1), { quiet: true }); this.minions(2); }
      if (a.t > 2.0) this.endAct(2.4);
    }
  }
  flame(dt, tt, w) {
    const G = this.G, head = G.head, RANGE = 17, base = Math.atan2(head.z - w.z, head.x - w.x) + Math.sin(tt * 2.1) * 0.55, fx = Math.cos(base), fz = Math.sin(base);
    G.fx.flare(w, 2.6, [1, 0.6, 0.2], 0.05, 3); G.audio.play('turret', { pos: w, vol: 0.18, pitch: 0.4 });
    for (let i = 0; i < 8; i++) { const sp = R.range(14, 22); G.fx.add.emit(w.x, w.y, w.z, fx * sp + R.range(-3, 3), R.range(-1.2, 1.2) - 1.6, fz * sp + R.range(-3, 3), R.range(0.5, 0.8), 0.35, 1.7, 1, R.range(0.35, 0.7), 0.1, 0.8, -0.2, 1.4, 1); }
    const dx = head.x - w.x, dz = head.z - w.z, d = Math.hypot(dx, dz); this.fT -= dt;
    if (G.state === 'playing' && d < RANGE && Math.abs(angDiff(Math.atan2(dz, dx), base)) < 0.3 && this.fT <= 0) { this.fT = 0.4; G.player.hurt(11 * this.dm, w); }
    if (Math.random() < dt * 3) { const L = Math.min(RANGE - 2, Math.max(4, d) * R.range(0.55, 1)); const [zx, zz] = ringClamp(w.x + fx * L, w.z + fz * L, AR - 2); this.hz.zone(zx, zz, 1.9, { warn: 0.1, dur: 2.6, dps: 8, color: [1, 0.5, 0.15], kind: 'fire' }); }
  }
  endAct(cd) { this.act = null; this.atk = cd * (this.phase === 3 ? 0.7 : 1); this.torso.rotation.x = 0; this.armC.rotation.z = 0; }
  // fase final: PURGA DE ARMADURA — la rejilla del pecho sale volando y el núcleo frontal queda expuesto (nuevo punto débil)
  onPhase(ph) {
    if (ph !== 3 || !this.grille.visible) return; const G = this.G; this.grille.visible = false; this.l2w(0, 3.35, -1.1, _w);
    G.fx.explosion(_w, 1.8, { color: [1, 0.55, 0.2], shake: 0.8 }); G.fx.chunks(_w, 16, 1.5, [0.6, 0.5, 0.4]); G.audio.play('bigBoom', { pos: _w, vol: 1 }); G.ui.toast('¡ARMADURA PURGADA!', 1.8, 'Núcleo frontal expuesto: ¡dispárale al pecho!');
    this.defs.push({ x: 0, y: 3.35, z: -0.95, r: 0.5, mult: 2.6, zone: 'core', weak: true }); this.chestGi = this.M.allocGlow();
  }
  onDeath() { super.onDeath(); if (this.chestGi >= 0) { this.M.glow.set(this.chestGi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(this.chestGi); this.chestGi = -1; } }
  pick(dist) {
    const G = this.G, ph = this.phase, opts = []; opts.push('gat', 'cannon'); if (this.alive() > 0) opts.push('mortar', 'mortar'); if (dist < 16) opts.push('stomp', 'stomp'); if (dist < 21) opts.push('flame', 'flame'); if (ph >= 2 && dist > 5) opts.push('missiles', 'missiles'); if (ph === 3 && this.rayCd <= 0) opts.push('spin', 'spin', 'spin');
    if (ph >= 2 && dist > 8) opts.push('rush'); if (ph >= 2 && this.summoned < ph - 1 && this.M.list.length < 8) opts.push('summon');
    let n = opts[R.int(0, opts.length - 1)]; if (n === this.last) n = opts[R.int(0, opts.length - 1)]; this.last = n;
    if (n === 'summon') this.summoned++; if (n === 'spin') this.rayCd = 17;
    if (n === 'flame') G.ui.hint('¡Lanzallamas! Rodéalo o sal del cono de fuego', 2.4); if (n === 'missiles') G.ui.hint('¡Misiles teledirigidos! Derríbalos a tiros o esquiva', 2.6);
    if (n === 'rush') { this.act = { n: 'wind', t: 0 }; G.ui.hint('¡Va a embestir! Esquiva hacia un lado', 2.4); G.audio.play('charge', { pos: this.group.position, dur: 1, vol: 0.9 }); return; }
    this.act = { n, t: 0, fire: 0, left: 24, fired: 0, sh: 0 }; if (n === 'mortar') for (const p of this.parts) { p.shots = 3; p.cd = 0.6 + p.i * 0.18; }
    if (n === 'gat' || n === 'cannon' || n === 'flame' || n === 'missiles' || n === 'spin') G.audio.play('charge', { pos: this.group.position, dur: 1.2, vol: 0.8 });
    if (n === 'stomp') G.audio.play('charge', { pos: this.group.position, dur: 0.8, vol: 0.8 });
  }
  onPartBreak(p) { this.hp = Math.max(1, this.hp - this.maxHp * 0.05); this.G.ui.bossBar(true, this); this.G.fx.explosion(this.l2w(p.side * 1.45, 4.7, 0.55, _w), 1.1, { shake: 0.4 }); }
  bossDeath(p) { const G = this.G; for (let i = 0; i < 6; i++) setTimeout(() => G.fx.chunks(_w.set(p.x + R.range(-2, 2), p.y + R.range(-2, 2), p.z + R.range(-1, 1)), 6, 1.4, [0.9, 0.5, 0.2]), i * 200); }
}

/* ═══════════════════════════ 3 · MATRIARCA ═══════════════════════════ */
const MG = lazy(() => {
  const g = {}, legs = [[], []];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4, grp = (k + (side > 0 ? 1 : 0)) % 2, hz = -0.7 + 0.47 * k, fz = k === 0 ? -1.3 : k === 3 ? 1.1 : 0;
    const hip = [side * 0.85, 1.75, hz], knee = [side * 2.6, 3.3, hz * 1.5 + fz * 0.4], foot = [side * 4.0, 0, hz * 2.1 + fz];
    legs[grp].push(rod(...hip, ...knee, 0.3, 0.22, 'metalMid', 7), rod(...knee, ...foot, 0.22, 0.07, 'metalDark', 6), sp(0.36, 'metalDark', ...knee), sp(0.24, 'teal', knee[0], knee[1] + 0.18, knee[2]), sp(0.3, 'metalDark', ...hip), cn(0.09, 0.5, 'lime', knee[0] + side * 0.1, knee[1] + 0.38, knee[2], 0, 0, -side * 0.35, 5), rod(knee[0] * 0.7 + foot[0] * 0.3, knee[1] * 0.7, knee[2] * 0.7 + foot[2] * 0.3, knee[0] * 0.55 + foot[0] * 0.45, knee[1] * 0.55, knee[2] * 0.55 + foot[2] * 0.45, 0.2, 0.2, 'lime', 6), cn(0.1, 0.4, 'metalLight', foot[0], 0.18, foot[2], Math.PI, 0, 0, 5));
  }
  g.legsA = merge(legs[0]); g.legsB = merge(legs[1]);
  g.body = merge([
    ...[-1, 1].flatMap((s) => [cn(0.11, 0.62, 'metalLight', s * 0.38, 2.2, -1.15, -0.55, 0, -s * 0.35, 5), cn(0.08, 0.42, 'lime', s * 0.62, 2.0, -0.95, -0.4, 0, -s * 0.7, 5), bx(0.5, 0.08, 0.5, 'metalMid', s * 0.5, 2.38, -0.5, 0, s * 0.3, 0), sp(0.1, 'eyeAmber', s * 0.62, 1.55, -1.82)]), cn(0.14, 0.7, 'metalLight', 0, 2.45, -0.95, -0.35, 0, 0, 5),
    sp(1.0, 'metalDark', 0, 1.75, -0.15, 1.15, 0.8, 1.3, 14), sp(0.52, 'teal', -0.62, 2.1, -0.2, 1, 0.5, 1.5, 10), sp(0.52, 'teal', 0.62, 2.1, -0.2, 1, 0.5, 1.5, 10), bx(0.5, 0.1, 1.6, 'metalLight', 0, 2.5, -0.2),
    ...[-0.8, -0.2, 0.4].map((z) => cn(0.13, 0.6, 'metalLight', 0, 2.55, z, 0.25 * (z < 0 ? -1 : 1), 0, 0, 5)),
    sp(0.58, 'metalMid', 0, 1.55, -1.45, 1, 0.9, 1, 12), sp(0.14, 'eyeRed', -0.2, 1.8, -1.9), sp(0.14, 'eyeRed', 0.2, 1.8, -1.9), sp(0.08, 'eyeAmber', -0.42, 1.7, -1.78), sp(0.08, 'eyeAmber', 0.42, 1.7, -1.78), sp(0.07, 'eyeAmber', -0.1, 1.98, -1.8), sp(0.07, 'eyeAmber', 0.1, 1.98, -1.8),
    cn(0.1, 0.85, 'white', -0.3, 1.1, -1.9, -2.3, 0, -0.2, 6), cn(0.1, 0.85, 'white', 0.3, 1.1, -1.9, -2.3, 0, 0.2, 6), bx(0.9, 0.2, 0.45, 'metalDark', 0, 1.32, -1.78),
    rod(-0.35, 1.4, -1.7, -0.55, 0.85, -2.4, 0.1, 0.06, 'metalMid', 5), rod(0.35, 1.4, -1.7, 0.55, 0.85, -2.4, 0.1, 0.06, 'metalMid', 5), sp(0.58, 'metalDark', 0, 1.7, 0.75, 1, 0.7, 1.1, 10),
  ]);
  g.abdomen = merge([...[-1.25, -0.4, 0.45, 1.3].map((z) => cn(0.15, 0.75, 'lime', 0, 1.35 - Math.abs(z) * 0.12, z, 0, 0, 0, 5)), ...[-1, 1].flatMap((s) => [-0.8, 0.4].map((z) => cn(0.11, 0.55, 'lime', s * 1.05, 0.8, z, 0, 0, -s * 0.9, 5))), sp(1.45, 'green', 0, 0, 0, 1, 0.95, 1.35, 16), tor(1.46, 0.07, 'lime', 0, 0, 0, 0, 0, 0, 20), tor(1.33, 0.07, 'lime', 0, 0, 0.85, 0, 0, 0, 20), tor(1.33, 0.07, 'lime', 0, 0, -0.85, 0, 0, 0, 20), tor(1.0, 0.07, 'lime', 0, 0, 1.5, 0, 0, 0, 16),
    cn(0.3, 1.3, 'metalLight', 0, -0.4, 2.45, Math.PI / 2 + 0.5, 0, 0, 6), sp(0.14, 'lime', 0, -0.8, 3.0), ...[-1, 1].map((s) => cn(0.15, 0.6, 'metalDark', s * 1.2, 0.5, 0.2, 0, 0, -s * 0.7, 5)),
    ...[-1, 1].map((s) => sp(0.34, 'metalMid', s * 1.0, -0.55, -0.4, 1, 0.6, 1.3, 8))]);
  g.crown = merge([...[-0.32, -0.16, 0, 0.16, 0.32].map((x, i) => cn(0.07, 0.38 + (i === 2 ? 0.2 : 0) - Math.abs(x) * 0.3, 'bone', x, 2.06 - Math.abs(x) * 0.3, -1.38, 0.35, 0, -x * 1.4, 5)), tor(0.36, 0.04, 'bone', 0, 1.93, -1.4, Math.PI / 2 + 0.35, 0, 0, 16), sp(0.08, 'toxic', 0, 2.0, -1.62, 1, 1, 0.6, 8)]);
  g.veins = merge([...[-0.95, -0.2, 0.55].map((z) => tor(1.3 - Math.abs(z) * 0.18, 0.035, 'toxic', 0, 0, z, 0, 0, 0, 24)), bx(0.09, 0.05, 2.9, 'toxic', 0, 1.33, 0.1), ...[-1, 1].map((s) => bx(0.06, 0.05, 2.4, 'toxic', s * 0.95, 0.9, 0.1, 0, 0, s * 0.75))]);
  g.sac = merge([sp(0.5, 'lime', 0, 0, 0, 1, 1, 1, 10), sp(0.26, 'white', 0.1, 0.12, -0.3, 1, 1, 1, 8), tor(0.5, 0.05, 'green', 0, 0, 0, Math.PI / 2, 0, 0, 14)]);
  return g;
});
const SACS = [[-0.7, 3.25, 1.0], [0.7, 3.25, 1.0], [-0.6, 3.4, 2.15], [0.6, 3.4, 2.15]];

class Matriarca extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'MATRIARCA', subtitle: 'REINA DE LA COLMENA', accent: '#8dff5a', accent2: '#2fe0a0', rgb: [0.55, 1, 0.35], hp: 3200, score: 8000, rage: '¡LA MATRIARCA ENLOQUECE!', open: '¡SACOS DESTRUIDOS! ¡ABDOMEN EXPUESTO!' });
    const gm = MG(), S = (this.S = 1.75); this.group.scale.setScalar(S); this.pc = [0.6, 1, 0.3]; this.cy = 1.9 * S; this.radius = 2.2 * S;
    this.body = this.addMesh(gm.body); this.body.rotation.order = 'YXZ'; this.addMesh(gm.crown, this.body, false); this.abd = this.addMesh(gm.abdomen, this.group, false); this.abd.position.set(0, 2.1, 1.55); this.addMesh(gm.veins, this.abd, false);
    this.legsA = this.addMesh(gm.legsA, this.group, false); this.legsB = this.addMesh(gm.legsB, this.group, false);
    SACS.forEach((s, i) => { const p = this.addPart(0.58 * S, Math.round(190 * this.k), 'HUEVOS'); p.m = this.addMesh(gm.sac, this.group, false); p.m.position.set(...s); p.local = s; p.ph = i * 1.3; });
    this.defs = [{ x: 0, y: 1.9, z: -0.15, r: 1.3, mult: 0.5, zone: 'armor' }, { x: 0, y: 1.6, z: -1.55, r: 0.62, mult: 2.1, zone: 'head', weak: true }, { x: 0, y: 2.0, z: 1.75, r: 1.45, mult: 1.0, zone: 'core', weak: true }];
    const a = R.range(0, TAU); this.group.position.set(Math.cos(a) * 36 * KA, 30, Math.sin(a) * 36 * KA); this.target = new THREE.Vector3(Math.cos(a) * 27 * KA, 0, Math.sin(a) * 27 * KA);
    this.act = null; this.walk = 0; this.orbit = R.chance(0.5) ? 1 : -1; this.orbitT = R.range(4, 7); this.ang = a; this.stuck = 0; this.exposed = false; this.vuln = 1; this.landed = false; this.swell = 0; this.hinted = false; this.pounceCd = 6; this.burrowCd = 6; this.frenzyCd = 9; this.buried = false;
  }
  amb(dt) {
    const G = this.G, c = this.center(_t), S = this.group.scale.x, e = G.fx.add, rnd = Math.random;
    if (this.buried) return;
    if (rnd() < dt * 16) e.emit(c.x + R.range(-2, 2) * S, c.y + R.range(0, 1.5) * S, c.z + R.range(-2, 2) * S, R.range(-0.3, 0.3), R.range(0.5, 1.4), R.range(-0.3, 0.3), 1.8, 0.1, 0.02, 0.5, 1, 0.25, 0.7, -0.2, 0.4, 1);
    if (rnd() < dt * 5) { this.mouth(_w); e.emit(_w.x, _w.y, _w.z, 0, -0.5, 0, 0.8, 0.08, 0.03, 0.55, 1, 0.2, 0.9, 12, 0, 0); }
  }
  coreDamage(dmg, info) { return (info.zone === 'core' && this.exposed ? 1.3 : 1) * this.vuln * dmg; }
  always(dt) {
    for (const p of this.parts) { if (p.dead) continue; const s = 1 + 0.08 * Math.sin(this.age * 3 + p.ph); p.m.scale.setScalar(s); this.l2w(p.local[0], p.local[1], p.local[2], p.c); if (this.buried) { if (p.gi >= 0) this.M.glow.set(p.gi, 0, -200, 0, 0, 0, 0, 0, 0, 0); } else this.partGlow(p, 1.6 * this.S, [0.55, 1, 0.3], 0.3 + 0.12 * Math.sin(this.age * 4 + p.ph)); }
    const sw = 1 + 0.04 * Math.sin(this.age * 2.4) + this.swell * 0.25; this.abd.scale.setScalar(sw);
  }
  spawnUpdate(dt) {                                                  // se descuelga del cielo con un chillido y aterriza
    const G = this.G, P = this.group.position; this.t += dt; const k = clamp(this.t / 1.6, 0, 1);
    if (this.t < 1.6) { P.y = 30 * (1 - k * k); P.x = lerp(P.x, this.target.x, 0.04); P.z = lerp(P.z, this.target.z, 0.04); this.legsA.rotation.z = this.legsB.rotation.z = 0; return false; }
    if (!this.landed) { this.landed = true; P.y = 0; this.hittable = true; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.8, { shake: 0.8 }); G.fx.shockwave(P.x, P.z, 12, [0.55, 1, 0.3], 1.0); G.fx.ring(_w, 1, 14, [0.55, 1, 0.3], 0.8); G.physics.shove(_w, 9.1, 9); this.shake(0.5); }
    return this.t > 2.4;
  }
  mouth(out) { return this.l2w(0, 1.5, -2.1, out); }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm, over = ph === 3 ? 1 : 0; this.vuln = 1; this.group.updateMatrixWorld(true);
    const dist = Math.hypot(head.x - P.x, head.z - P.z), a = this.act; if (a) a.t += dt;
    if (!this.hinted) { this.hinted = true; G.ui.hint('Destruye los 4 sacos de huevos del abdomen · la cabeza y el abdomen reciben más daño', 5); }
    let moved = 0;
    if (!a) {
      // rodea al jugador a distancia, de lado (como un cangrejo)
      this.orbitT -= dt; if (this.orbitT <= 0 || this.stuck > 0.7) { this.orbit *= -1; this.orbitT = R.range(4, 8); this.stuck = 0; }
      this.ang = Math.atan2(P.z - head.z, P.x - head.x) + this.orbit * (0.34 + 0.14 * over) * dt * 3.2; const D = 17 + 3 * Math.sin(this.age * 0.4) - (this.alive() === 0 ? 3 : 0);
      _t.set(head.x + Math.cos(this.ang) * D, 0, head.z + Math.sin(this.ang) * D); clampRing(_t, AR - 7); const sp = 5.2 + 2.2 * over + 0.2 * (this.tier - 1); _v.set(_t.x - P.x, 0, _t.z - P.z); const len = _v.length(), st = Math.min(len, sp * dt);
      if (len > 0.05) { const q = { x: P.x + (_v.x / len) * st, z: P.z + (_v.z / len) * st }; this.G.world.resolve(q, 1.8); moved = Math.hypot(q.x - P.x, q.z - P.z); P.x = q.x; P.z = q.z; this.stuck = moved < st * 0.3 ? this.stuck + dt : 0; }
      this.faceTo(head, 3.4, dt); this.body.rotation.x = damp(this.body.rotation.x, 0, 6, dt); this.swell = damp(this.swell, 0, 4, dt);
      this.atk -= dt; this.pounceCd -= dt; this.burrowCd -= dt; this.frenzyCd -= dt; if (this.atk <= 0 && G.state === 'playing') this.pick(dist);
    } else this.doAct(a, dt, dist, over);
    this.walk += moved * 1.5 + dt * 0.3; const sw = Math.sin(this.walk * 1.8); this.legsA.rotation.y = sw * 0.14; this.legsB.rotation.y = -sw * 0.14; this.legsA.position.y = Math.max(0, sw) * 0.13 * (moved > 0 ? 1 : 0); this.legsB.position.y = Math.max(0, -sw) * 0.13 * (moved > 0 ? 1 : 0);
    if (moved > 0 && Math.random() < dt * 5) G.fx.puff(_w.set(P.x + R.range(-2, 2), 0.1, P.z + R.range(-2, 2)), 0.9, 1.0, [0.3, 0.32, 0.3], 0.3);
    if (this.buried) this.setGlow(0, -200, 0, 0, [0, 0, 0], 0); else { this.l2w(0, 2.0, 1.75, _w); this.setGlow(_w.x, _w.y, _w.z, 2.8 * this.S, [0.55, 1, 0.3], 0.3 + 0.12 * Math.sin(this.age * 3 + 1) + 0.18 * over); }
  }
  pick(dist) {
    const G = this.G, ph = this.phase, opts = ['spit', 'web', 'webtrap']; if (!this.exposed && this.M.list.length < 9) opts.push('lay', 'lay'); if (ph >= 2 && this.pounceCd <= 0 && dist > 7) opts.push('pounce', 'pounce'); if (ph >= 2 && this.burrowCd <= 0) opts.push('burrow', 'burrow'); if (ph === 3 && this.frenzyCd <= 0) opts.push('frenzy', 'frenzy');
    let n = opts[R.int(0, opts.length - 1)]; if (n === this.last) n = opts[R.int(0, opts.length - 1)]; this.last = n; this.act = { n, t: 0, fired: 0 };
    if (n === 'pounce') { this.pounceCd = ph === 3 ? 7 : 10; G.audio.play('charge', { pos: this.group.position, dur: 0.9, vol: 0.9 }); G.ui.hint('¡Va a saltar sobre ti! Sal del círculo rojo', 2.2); }
    else G.audio.play('charge', { pos: this.group.position, dur: 0.8, vol: 0.6 });
    if (n === 'burrow') { this.burrowCd = 12; G.ui.hint('¡Se entierra! Sigue el círculo y aléjate antes de que emerja', 2.8); } if (n === 'frenzy') { this.frenzyCd = 19; this.act.dir = R.sign(); this.act.a0 = Math.atan2(this.group.position.z, this.group.position.x); G.ui.hint('¡Frenesí! Corre entre los charcos de ácido', 2.6); } if (n === 'webtrap') G.ui.hint('¡Redes pegajosas! Te frenan: evita los círculos blancos', 2.4);
  }
  endAct(cd) { this.act = null; this.atk = cd * (this.phase === 3 ? 0.65 : 1); }
  doAct(a, dt, dist, over) {
    const G = this.G, P = this.group.position, head = G.head, dm = this.dm, ph = this.phase; this.faceTo(head, a.n === 'pounce' ? 1.2 : 2.4, dt);
    if (a.n === 'spit') {                                             // se alza y lanza bolas de ácido en arco
      this.body.rotation.x = damp(this.body.rotation.x, 0.3, 8, dt); this.swell = damp(this.swell, 0.5, 6, dt);
      if (a.t > 0.9 && !a.fired) { a.fired = 1; this.mouth(_w); const n = 3 + (ph >= 2 ? 2 : 0) + over; for (let i = 0; i < n; i++) { const lead = i === 0; this.M.shell(_w, head.x + (lead ? G.player.vel.x * 1.1 : R.range(-6, 6)), head.z + (lead ? G.player.vel.z * 1.1 : R.range(-6, 6)), 1.7 + i * 0.08, 22 * dm, 2.8, [0.55, 1, 0.2], { r: 0.3, markColor: [0.5, 1, 0.2], style: 'glob', onEnd: (p) => this.hz.zone(p.x, p.z, 3.0, { warn: 0.15, dur: 7, dps: 13, kind: 'acid' }) }); } G.fx.flare(_w, 2.4, [0.6, 1, 0.3], 0.14, 3); G.audio.play('orb', { pos: P, vol: 1, pitch: 0.6 }); }
      if (a.t > 1.7) this.endAct(2.0);
    } else if (a.n === 'web') {                                        // abanico de esferas de veneno
      this.body.rotation.x = damp(this.body.rotation.x, 0.15, 8, dt);
      if (a.t > 0.7 && !a.fired) { a.fired = 1; this.mouth(_w); _v.set(head.x - _w.x, head.y - 0.3 - _w.y, head.z - _w.z).normalize(); const n = 5 + (ph >= 2 ? 2 : 0) + over * 2; for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 0.17, c = Math.cos(off), s = Math.sin(off); _s.set(_v.x * c - _v.z * s, _v.y, _v.x * s + _v.z * c).normalize(); this.M.orb(_w, _s, 10.5, 9 * dm, [0.55, 1, 0.25], 0.2, { style: 'glob' }); } G.fx.flare(_w, 2, [0.6, 1, 0.3], 0.12, 3); G.audio.play('orb', { pos: P, vol: 1 }); }
      if (a.t > 1.3) this.endAct(1.8);
    } else if (a.n === 'webtrap') {                                    // lanza redes que caen alrededor tuyo y quedan pegajosas
      this.body.rotation.x = damp(this.body.rotation.x, 0.25, 8, dt); this.swell = damp(this.swell, 0.4, 6, dt);
      if (a.t > 0.8 && !a.fired) { a.fired = 1; this.mouth(_w); const n = 4 + (ph >= 2 ? 1 : 0) + over; for (let i = 0; i < n; i++) { const lead = i === 0, [tx, tz] = ringClamp(head.x + (lead ? G.player.vel.x * 1.2 : R.range(-7, 7)), head.z + (lead ? G.player.vel.z * 1.2 : R.range(-7, 7)), AR - 3); this.M.shell(_w, tx, tz, 1.5 + i * 0.12, 6 * dm, 2.2, [0.9, 0.95, 1], { r: 0.28, markColor: [0.85, 0.95, 1], style: 'glob', onEnd: (p) => this.hz.zone(p.x, p.z, 4.4, { warn: 0.1, dur: 7.5, dps: 0, color: [0.85, 0.95, 1], kind: 'web', slow: true }) }); } G.fx.flare(_w, 2.2, [0.9, 1, 0.9], 0.14, 3); G.audio.play('orb', { pos: P, vol: 1, pitch: 0.8 }); }
      if (a.t > 1.7) this.endAct(1.9);
    } else if (a.n === 'burrow') {                                     // se entierra, avanza bajo el piso (el círculo te sigue) y emerge bajo tus pies
      if (a.t < 0.7) { const k = a.t / 0.7; P.y = -5.5 * k; this.body.rotation.x = damp(this.body.rotation.x, 0.2, 6, dt); a.px = P.x; a.pz = P.z; this.hittable = false; if (k > 0.2) this.buried = true; G.fx.puff(_w.set(P.x + R.range(-2, 2), 0.2, P.z + R.range(-2, 2)), 1.6, 1.2, [0.38, 0.32, 0.26], 1); }
      else if (a.t < 2.75) {
        this.buried = true; this.hittable = false; P.y = -6; const track = a.t < 2.2; if (track) { _v.set(head.x - a.px, 0, head.z - a.pz); const l = _v.length(), st = Math.min(l, 9.5 * dt); if (l > 0.01) { a.px += (_v.x / l) * st; a.pz += (_v.z / l) * st; } }
        [a.px, a.pz] = ringClamp(a.px, a.pz, AR - 3); P.x = a.px; P.z = a.pz; G.fx.mark(a.px, a.pz, track ? 4.4 : 4.4 + Math.sin(a.t * 40) * 0.4, 0.08, track ? [0.8, 0.6, 0.3] : [1, 0.25, 0.15]);
        G.fx.puff(_w.set(a.px + R.range(-1.5, 1.5), 0.15, a.pz + R.range(-1.5, 1.5)), 1.3, 1.0, [0.4, 0.34, 0.28], 1); if (Math.random() < dt * 14) G.fx.chunks(_w.set(a.px, 0.3, a.pz), 2, 0.5, [0.45, 0.38, 0.3]); this.shake(0.05);
      } else if (!a.fired) {
        a.fired = 1; this.buried = false; this.hittable = true; P.y = 0; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.9, { color: [0.6, 1, 0.3], shake: 0.8 }); G.fx.chunks(_w, 14, 1.4, [0.45, 0.38, 0.3]); this.shake(0.5);
        this.hz.wave(P.x, P.z, { max: 12, speed: 12, dmg: 24, color: [0.6, 0.9, 0.3] }); this.hz.zone(P.x, P.z, 3.4, { warn: 0.2, dur: 6, dps: 12, kind: 'acid' }); G.physics.shove(_w, 8, 9);
        if (Math.hypot(head.x - P.x, head.z - P.z) < 4.2 && G.state === 'playing') { G.player.hurt(30 * dm, _w); G.rig.position.x += (head.x - P.x) * 0.25; G.rig.position.z += (head.z - P.z) * 0.25; }
      } else { this.vuln = 1.5; this.body.rotation.x = damp(this.body.rotation.x, -0.15, 5, dt); if (a.t > 5.0) { this.body.rotation.x = 0; this.endAct(2.2); } }
    } else if (a.n === 'frenzy') {                                      // corre en círculo por la arena escupiendo ácido sobre ti
      const Rr = AR * 0.55; a.a0 += a.dir * dt * (0.5 + 0.1 * a.t); const tx = Math.cos(a.a0) * Rr, tz = Math.sin(a.a0) * Rr, dx = tx - P.x, dz = tz - P.z, l = Math.hypot(dx, dz) || 1, st = Math.min(l, 17 * dt);
      _t.set(P.x + (dx / l) * st, 0, P.z + (dz / l) * st); this.G.world.resolve(_t, 1.8); P.x = _t.x; P.z = _t.z; this.walk += st * 1.5; this.body.rotation.x = damp(this.body.rotation.x, 0.2, 6, dt); this.swell = damp(this.swell, 0.7, 6, dt);
      if (Math.random() < dt * 10) G.fx.puff(_w.set(P.x + R.range(-2, 2), 0.1, P.z + R.range(-2, 2)), 1.0, 1.0, [0.3, 0.32, 0.3], 0.3);
      a.fire -= dt; if (a.t > 0.8 && a.t < 5.2 && a.fire <= 0) { a.fire = 0.42; this.mouth(_w); const lead = G.player.vel, [sx, sz] = ringClamp(head.x + lead.x * 1.0 + R.range(-3.5, 3.5), head.z + lead.z * 1.0 + R.range(-3.5, 3.5), AR - 3); this.M.shell(_w, sx, sz, 1.5, 16 * dm, 2.6, [0.55, 1, 0.2], { r: 0.28, markColor: [0.5, 1, 0.2], style: 'glob', onEnd: (p) => this.hz.zone(p.x, p.z, 2.8, { warn: 0.1, dur: 6, dps: 12, kind: 'acid' }) }); G.audio.play('orb', { pos: P, vol: 0.8, pitch: 0.7 }); }
      if (a.t > 5.6) { this.body.rotation.x = 0; this.endAct(1.8); }
    } else if (a.n === 'lay') {                                        // pone crías
      this.swell = damp(this.swell, 1, 3, dt); this.body.rotation.x = damp(this.body.rotation.x, -0.1, 5, dt);
      if (a.t > 1.1 && !a.fired) { a.fired = 1; this.l2w(0, 1.8, 3.4, _w); const n = 2 + this.alive() * 0.5; G.fx.explosion(_w, 0.8, { color: [0.55, 1, 0.3], shake: 0.2 }); G.audio.play('portal', { pos: _w, vol: 1 }); G.ui.hint('¡Crías! Elimínalas rápido', 1.8); this.minions(Math.round(n), _w); }
      if (a.t > 1.9) this.endAct(2.4);
    } else if (a.n === 'pounce') {                                     // salto sobre el jugador
      if (a.t < 0.9) { const k = a.t / 0.9; this.body.position.y = -0.35 * k; this.body.rotation.x = -0.15 * k; if (a.t < 0.7) { a.tx = head.x; a.tz = head.z; } G.fx.mark(clampRing(_t.set(a.tx || head.x, 0, a.tz || head.z), AR - 6).x, _t.z, 3.6, 0.07, [0.6, 1, 0.2]); a.sx = P.x; a.sz = P.z; }
      else if (a.t < 2.05) { const u = (a.t - 0.9) / 1.15; this.body.position.y = 0; this.body.rotation.x = -0.25 * Math.sin(u * Math.PI); _t.set(a.tx, 0, a.tz); clampRing(_t, AR - 6); P.x = lerp(a.sx, _t.x, u); P.z = lerp(a.sz, _t.z, u); P.y = 10 * 4 * u * (1 - u); G.fx.mark(_t.x, _t.z, 3.6, 0.07, [0.6, 1, 0.2]); }
      else if (!a.fired) { a.fired = 1; P.y = 0; _t.set(a.tx, 0, a.tz); clampRing(_t, AR - 6); P.x = _t.x; P.z = _t.z; G.audio.play('bigBoom', { pos: P, vol: 1 }); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.6, { color: [0.55, 1, 0.3], shake: 0.8 }); G.fx.shockwave(P.x, P.z, 9, [0.55, 1, 0.3], 0.7); G.physics.shove(_w, 7.8, 9); this.shake(0.5); if (Math.hypot(head.x - P.x, head.z - P.z) < 3.8 && G.state === 'playing') { G.player.hurt(32 * dm, _w); G.player.vel.addScaledVector(_v.set(head.x - P.x, 0, head.z - P.z).normalize(), 10); } }
      else { this.vuln = 1.35; if (a.t > 3.1) { this.body.rotation.x = 0; this.endAct(2.0); } }
    } else if (a.n === 'cry') {                                        // alarido: llama a las crías (al pasar a la fase final)
      this.body.rotation.x = damp(this.body.rotation.x, 0.4, 7, dt); this.swell = damp(this.swell, 1, 5, dt);
      if (a.t > 0.5 && !a.fired) { a.fired = 1; G.fx.ring(_w.set(P.x, 2, P.z), 1, 22, [0.55, 1, 0.3], 0.9); G.audio.play('boss', { vol: 0.8 }); this.l2w(0, 1.8, 3.4, _w); this.minions(4, _w); }
      if (a.t > 1.5) this.endAct(1.2);
    }
  }
  onPhase(ph) { const G = this.G, P = this.group.position; G.audio.play('screech', { pos: P, vol: 1, pitch: 0.7 }); G.fx.shockwave(P.x, P.z, 14, [0.55, 1, 0.3], 0.8); if (ph === 3 && !this.act) this.act = { n: 'cry', t: 0, fired: 0 }; }
  onPartBreak(p) { const G = this.G; G.fx.chunks(_v.copy(p.c), 8, 1.1, [0.55, 1, 0.3]); this.minions(1, p.c); if (!this.alive()) { this.exposed = true; this.act = null; this.atk = 1.0; } }
  bossDeath(p) { const G = this.G; for (let i = 0; i < 6; i++) setTimeout(() => G.fx.chunks(_w.set(p.x + R.range(-3, 3), p.y + R.range(-1, 2), p.z + R.range(-3, 3)), 8, 1.5, [0.5, 1, 0.3]), i * 180); }
}

/* ═══════════════════════════ 4 · LEVIATÁN ═══════════════════════════ */
const NSEG = 9, SEGLEN = 4.3, PLATED = [1, 3, 5, 7], LS = 1.55, HS = 1.9;
const LG = lazy(() => {
  const g = {};
  // segmento: caparazón azul sobre el cuerpo, aletas dorsales con filo de neón, costillas laterales y luces en el vientre (antes parecía un barril con aros)
  const base = [sp(1.0, 'metalMid', 0, 0, 0, 1, 0.9, 1.5, 14), sp(1.03, 'blue', 0, 0.2, 0, 1, 0.78, 1.42, 14), sp(0.98, 'metalDark', 0, 0.34, 0.12, 0.92, 0.6, 1.2, 12),
    ...[-0.5, 0.05, 0.6].flatMap((z, i) => [bx(0.07, 0.62 + 0.14 * (i === 1), 0.55, 'metalLight', 0, 1.08 + 0.05 * (i === 1), z, 0.55, 0, 0), bx(0.04, 0.56 + 0.14 * (i === 1), 0.07, 'neon', 0, 1.1 + 0.05 * (i === 1), z - 0.3, 0.55, 0, 0)]),
    ...[-1, 1].flatMap((s) => [cn(0.12, 0.75, 'metalLight', s * 1.12, 0.05, -0.35, 0, -s * 0.9, -s * 1.35, 5), cn(0.1, 0.6, 'metalLight', s * 1.05, 0.08, 0.45, 0, -s * 0.9, -s * 1.35, 5),
      bx(0.05, 0.5, 1.05, 'blue', s * 1.15, -0.2, 0.15, 0, 0, s * 0.55), bx(0.035, 0.32, 0.85, 'neon', s * 1.3, -0.38, 0.2, 0, 0, s * 0.85), sp(0.13, 'neon', s * 0.98, 0.12, -0.95)]),
    // vientre de escamas claras con costuras de neón (es lo que más se ve desde el piso)
    ...[-0.62, -0.05, 0.52].flatMap((z) => [bx(0.95, 0.1, 0.62, 'metalLight', 0, -0.84, z, 0.14, 0, 0), bx(0.97, 0.04, 0.07, 'neon', 0, -0.88, z + 0.3, 0.14, 0, 0)]), ...[-0.35, 0.25].map((z) => sp(0.1, 'eyeCyan', 0, -0.95, z, 1, 0.6, 1, 8)), sp(0.13, 'hot', -0.48, -0.78, 0.25), sp(0.13, 'hot', 0.48, -0.78, 0.25)];
  g.bare = merge(base);
  g.plate = merge([...base, sp(0.82, 'metalMid', 0, 0.98, 0, 1, 0.6, 1.1, 12), tor(0.6, 0.06, 'neon', 0, 1.02, 0, Math.PI / 2, 0, 0, 16), cy(0.11, 0.14, 1.1, 'metalDark', 0, 1.18, -0.8, Math.PI / 2, 0, 0, 8), sp(0.17, 'eyeRed', 0, 1.42, -0.05)]);
  g.tail = merge([sp(0.8, 'metalDark', 0, 0, 0, 1, 0.9, 1.2, 12), tor(0.8, 0.09, 'blue', 0, 0, -0.4, 0, 0, 0, 14), bx(0.05, 1.3, 1.1, 'blue', 0, 0.9, 0.3, 0.5, 0, 0), bx(1.3, 0.05, 1.1, 'blue', 0, -0.2, 0.3, 0, 0, 0), cn(0.15, 0.9, 'metalLight', 0, 0.2, 3.0, Math.PI / 2, 0, 0, 6), cn(0.6, 2.4, 'metalMid', 0, 0, 1.9, Math.PI / 2, 0, 0, 8), bx(0.07, 1.8, 1.2, 'neon', 0, 0, 2.4), bx(1.8, 0.07, 1.0, 'neon', 0, 0, 2.2), sp(0.2, 'hot', 0, 0, 3.1),
    bx(0.06, 2.6, 1.3, 'blue', 0, 0, 3.0, 0.35, 0, 0), bx(0.04, 2.4, 0.1, 'neon', 0, 0.05, 3.62, 0.35, 0, 0), bx(2.4, 0.06, 1.1, 'blue', 0, 0, 2.95, 0, 0.0, 0), sp(0.6, 'blue', 0, 0.25, 0, 0.95, 0.6, 1.1, 10)]);
  g.head = merge([sp(1.15, 'metalMid', 0, 0, -0.2, 1, 0.85, 1.5, 16), bx(1.3, 0.3, 1.7, 'metalLight', 0, 0.66, -0.3), bx(1.7, 0.12, 1.2, 'blue', 0, 0.86, 0.1), cn(0.7, 1.8, 'metalLight', 0, 0.1, -1.7, -Math.PI / 2, Math.PI / 4, 0, 4),
    bx(0.9, 0.1, 1.5, 'metalDark', 0, -0.47, -1.0), ...[-0.5, -0.17, 0.17, 0.5].map((x) => cn(0.08, 0.36, 'white', x, -0.22, -1.4, Math.PI, 0, 0, 5)), ...[-0.4, 0, 0.4].map((x) => cn(0.08, 0.32, 'white', x, -0.32, -1.6, 0, 0, 0, 5)),
    sp(0.46, 'eyeRed', 0, 0.42, -1.2, 1, 1, 0.8, 12), tor(0.5, 0.07, 'metalLight', 0, 0.42, -1.33, 0, 0, 0, 16), sp(0.17, 'black', 0, 0.42, -1.58, 1, 1.3, 0.5, 8),
    rod(-0.7, 0.6, 0.2, -1.7, 1.5, 1.8, 0.2, 0.05, 'metalLight', 5), rod(0.7, 0.6, 0.2, 1.7, 1.5, 1.8, 0.2, 0.05, 'metalLight', 5), bx(0.12, 0.8, 1.0, 'blue', -1.07, 0.05, 0.4), bx(0.12, 0.8, 1.0, 'blue', 1.07, 0.05, 0.4),
    sp(0.14, 'neon', -0.6, 0.55, -0.7), sp(0.14, 'neon', 0.6, 0.55, -0.7), bx(0.16, 0.5, 0.6, 'metalLight', 0, 1.05, 0.2),
    ...[-1, 1].flatMap((s) => [cn(0.1, 0.9, 'metalLight', s * 0.75, 0.8, 0.5, Math.PI / 2 + 0.5, 0, s * 0.5, 5), sp(0.1, 'eyeRed', s * 0.8, 0.3, -0.85), bx(0.05, 0.6, 1.4, 'neon', s * 1.12, 0.35, 0.3, 0, 0, s * 0.2), cn(0.06, 0.5, 'white', s * 0.35, -0.3, -1.9, -Math.PI / 2, 0, 0, 5),
      ...[0, 1, 2].map((k) => bx(0.04, 0.42, 0.06, 'neon', s * (0.98 - k * 0.05), -0.05, 0.35 + k * 0.22, 0, 0, s * 0.25)), cn(0.14, 1.5, 'blue', s * 0.85, 1.2, 0.9, 0.95, 0, -s * 0.45, 5)]),
    ...[0, 1, 2].map((k) => bx(0.08, 0.75 - k * 0.12, 0.7, 'metalLight', 0, 1.35 - k * 0.1, 0.05 + k * 0.55, 0.6, 0, 0)), ...[0, 1, 2].map((k) => bx(0.04, 0.68 - k * 0.12, 0.08, 'neon', 0, 1.36 - k * 0.1, -0.29 + k * 0.55, 0.6, 0, 0))]);
  // mandíbula inferior (pivote en la bisagra, bajo la cabeza)
  g.jaw = merge([bx(0.95, 0.2, 1.8, 'metalDark', 0, -0.1, -0.95), bx(1.0, 0.05, 1.2, 'neon', 0, 0.02, -1.0), ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => cn(0.09, 0.4, 'white', x, 0.18, -1.7, 0, 0, 0, 5)), cn(0.1, 0.45, 'white', -0.55, 0.15, -0.9, 0, 0, 0, 5), cn(0.1, 0.45, 'white', 0.55, 0.15, -0.9, 0, 0, 0, 5), bx(0.7, 0.14, 0.5, 'hot', 0, -0.2, -1.9)]);
  return g;
});

class Leviatan extends BossBase {
  constructor(M, wave, o) {
    super(M, wave, o, { title: 'LEVIATÁN', subtitle: 'SERPIENTE DE ASALTO', accent: '#4fd6ff', accent2: '#2f7bff', rgb: [0.4, 0.8, 1], hp: 5200, score: 12000, rage: '¡EL LEVIATÁN SE DESATA!', open: '¡PLACAS DESTRUIDAS!' });
    const gm = LG(); this.pc = [0.5, 0.85, 1]; this.cy = 0; this.radius = 2.4;
    this.hm = this.addMesh(gm.head); this.hm.scale.setScalar(HS); this.jaw = this.addMesh(gm.jaw, this.hm, false); this.jaw.position.set(0, -0.45, -0.1); this.jawOpen = 0; this.segs = [];
    for (let i = 0; i < NSEG; i++) { const plated = PLATED.includes(i), sc = LS * (i === NSEG - 1 ? 0.9 : Math.max(0.55, 1 - 0.06 * i)), m = this.addMesh(i === NSEG - 1 ? gm.tail : plated ? gm.plate : gm.bare, this.group, false); m.scale.setScalar(sc); this.segs.push({ i, m, sc, c: new THREE.Vector3(), plated, part: null }); }
    this.defs = [{ x: 0, y: 0, z: 0, r: 1.3 * HS, mult: 0.7, zone: 'armor' }];
    for (const i of PLATED) { const p = this.addPart(0.95 * this.segs[i].sc, Math.round(230 * this.k), 'PLACA'); p.m = null; p.seg = this.segs[i]; p.cd = R.range(1.5, 4); this.segs[i].part = p; }
    this.vel = new THREE.Vector3(); this.hq = new THREE.Quaternion(); this.u = R.range(0, TAU); this.trail = []; this.mode = null; this.dt0 = 0; this.offset = new THREE.Vector3(); this.pathP = new THREE.Vector3(); this.pp = new THREE.Vector3(); this.diveT = new THREE.Vector3(); this.diveS = new THREE.Vector3(); this.diveDir = new THREE.Vector3();
    this.bursts = 0; this.burstT = 0; this.struck = false; this.exposed = false; this.hinted = false; this.diveCd = 4; this.strafeCd = 8; this.seekCd = 3; this.stormCd = 6; this.fT = 0;
    this.path(this.u, this.pathP); this.group.position.set(48 * KA, 60, -48 * KA); this.offset.copy(this.group.position).sub(this.pathP); this.pp.copy(this.group.position);
    _v.copy(this.pathP).sub(this.group.position).normalize(); this.vel.copy(_v).multiplyScalar(20); for (let i = 0; i < 160; i++) this.trail.push(this.group.position.clone().addScaledVector(_v, -0.4 * (i + 1)));
  }
  amb(dt) {
    const G = this.G, c = this.center(_t), S = this.group.scale.x, e = G.fx.add, rnd = Math.random;
    if (rnd() < dt * 40) e.emit(c.x + R.range(-0.6, 0.6), c.y + R.range(-0.4, 0.4), c.z + R.range(-0.6, 0.6), R.range(-1, 1), R.range(-1, 1), R.range(-1, 1), 0.6, 0.18, 0.02, 0.4, 0.8, 1, 0.8, 0, 1.5, 1);
  }
  path(u, out) { const Rr = (26 + 5 * Math.sin(u * 0.7)) * KA; return out.set(Math.cos(u) * Rr, 12.5 + 4.5 * Math.sin(u * 1.6), Math.sin(u) * Rr); }
  coreDamage(dmg) { return dmg; }
  extra(k) {
    _t.set(0, 0.42 * HS, -1.3 * HS).applyQuaternion(this.hq).add(this.group.position); k = this.slot(k, _t, 0.55 * HS, 'ojo', 2.7, true);
    for (const s of this.segs) k = this.slot(k, s.c, 1.2 * s.sc, 'armor', 0.55); return k;
  }
  pointAt(d, out) { const T = this.trail; let acc = 0, prev = this.group.position; for (let i = 0; i < T.length; i++) { const q = T[i], l = prev.distanceTo(q); if (acc + l >= d) return out.lerpVectors(prev, q, (d - acc) / (l || 1)); acc += l; prev = q; } return out.copy(prev); }
  always(dt) {
    const G = this.G, P = this.group.position, ph = this.phase; this.pp.copy(P);
    // ───── movimiento de la cabeza ─────
    const sp = this.state === 'spawn' ? 24 : (12.5 + 2.5 * ph) * (this.hp < this.maxHp * 0.12 ? 0.62 : 1);
    this.u += dt * (sp / 26); this.path(this.u, this.pathP);   // herido (<12% vida): se arrastra más lento
    const m = this.mode;
    if (!m) { this.offset.multiplyScalar(Math.exp(-1.1 * dt)); P.copy(this.pathP).add(this.offset); }
    else if (m === 'aim') { this.offset.multiplyScalar(Math.exp(-1.1 * dt)); P.copy(this.pathP).add(this.offset); this.dt0 -= dt; if (this.dt0 < 0.6 && !this.diveLocked) { this.diveLocked = true; this.diveT.set(clamp(G.head.x + G.player.vel.x * 0.6, -(AR - 8), AR - 8), 0.9, clamp(G.head.z + G.player.vel.z * 0.6, -(AR - 8), AR - 8)); G.fx.mark(this.diveT.x, this.diveT.z, 3.4, 1.4, [1, 0.25, 0.3]); } if (this.dt0 <= 0) { this.mode = 'plunge'; this.diveS.copy(P); this.diveDir.copy(this.diveT).sub(P).normalize(); this.struck = false; this.t2 = 0; G.audio.play('boss', { vol: 0.8 }); } }
    else if (m === 'plunge') { const spd = 33 + 4 * ph; P.addScaledVector(this.diveDir, spd * dt); this.t2 += dt; if (P.distanceTo(this.diveT) < 3.2 || P.y < 1.4 || this.t2 > 2.2) { this.mode = 'pull'; this.t2 = 0; this.diveDir.y = 0; this.diveDir.normalize(); G.fx.explosion(_w.set(P.x, 0.4, P.z), 1.2, { shake: 0.6 }); G.fx.shockwave(P.x, P.z, 7, [0.5, 0.85, 1], 0.5); G.audio.play('boom', { pos: P, vol: 1 }); G.physics.shove(_w, 6.5, 9); this.hz.wave(P.x, P.z, { max: 18, speed: 13, dmg: 18, color: [0.5, 0.85, 1], width: 1.0 }); } }
    else if (m === 'pull') { this.t2 += dt; P.x += this.diveDir.x * 26 * dt; P.z += this.diveDir.z * 26 * dt; P.y += (4 + 34 * this.t2) * dt; clampRing(P, AR); if (this.t2 > 1.4 || P.y > 16) { this.mode = null; this.offset.copy(P).sub(this.pathP); this.diveCd = ph === 3 ? 5 : 7.5; this.diveLocked = false; } }
    else if (m === 'strafe') {                                       // pasada rasante: deja un rastro de fuego en el piso
      this.t2 += dt; P.addScaledVector(this.diveDir, (30 + 3 * ph) * dt); P.y += (3.2 - P.y) * Math.min(1, dt * 3.5); clampRing(P, AR - 3); this.fT -= dt;
      if (this.fT <= 0 && P.y < 6) { this.fT = 0.2; this.hz.zone(P.x, P.z, 2.7, { warn: 0.25, dur: 4.5, dps: 11, color: [0.4, 0.8, 1], kind: 'fire' }); G.fx.flare(_w.set(P.x, 0.6, P.z), 1.6, [0.4, 0.85, 1], 0.1, 3); }
      if (this.t2 > 2.9 || Math.hypot(P.x, P.z) > AR - 3.2) { this.mode = 'pull'; this.t2 = 0; }
    }
    this.jawOpen = damp(this.jawOpen, (m === 'plunge' || m === 'aim' || this.bursts > 0 || this.sc > 0) ? 0.7 : 0.08, 9, dt); this.jaw.rotation.x = this.jawOpen;
    // contacto de la cabeza
    if (G.state === 'playing' && (m === 'plunge' || m === 'pull' || m === 'strafe') && !this.struck && P.distanceTo(G.head) < 3.6) { this.struck = true; G.player.hurt(38 * this.dm, P); G.player.vel.addScaledVector(_v.set(G.head.x - P.x, 0, G.head.z - P.z).normalize(), 11); }
    if (G.state === 'playing' && P.distanceTo(G.head) < 2.6) G.player.hurt(24 * this.dm, P);
    // ───── orientación y cuerpo ─────
    _v.copy(P).sub(this.pp); if (dt > 1e-5 && _v.lengthSq() > 1e-8) { this.vel.copy(_v).multiplyScalar(1 / dt); _v.normalize(); _q.setFromUnitVectors(_fz, _v); this.hq.slerp(_q, 1 - Math.exp(-8 * dt)); }
    this.hm.quaternion.copy(this.hq); this.hm.castShadow = true;
    if (P.distanceTo(this.trail[0]) >= 0.4) { this.trail.unshift(P.clone()); if (this.trail.length > 200) this.trail.pop(); }
    let prev = P;
    for (const s of this.segs) {
      this.pointAt(HS * 1.1 + (s.i + 1) * SEGLEN * 0.95 - SEGLEN * 0.5, s.c); _v.copy(prev).sub(s.c); if (_v.lengthSq() > 1e-6) { _v.normalize(); s.m.quaternion.setFromUnitVectors(_fz, _v); } s.m.position.set(s.c.x - P.x, s.c.y - P.y, s.c.z - P.z); prev = s.c;
      if (s.part) { s.part.c.set(s.c.x, s.c.y + 0.98 * s.sc, s.c.z); if (!s.part.dead) { this.partGlow(s.part, 1.4, [0.4, 0.85, 1], 0.32 + 0.1 * Math.sin(this.age * 5 + s.i)); } else if (s.m.geometry !== LG().bare) s.m.geometry = LG().bare; }
      if (G.state === 'playing' && s.c.y < 4.5 && s.c.distanceTo(G.head) < 1.2 * s.sc + 0.4) G.player.hurt(18 * this.dm, s.c);
    }
    this.setGlow(P.x, P.y, P.z, 6, [0.4, 0.8, 1], 0.4 + 0.15 * Math.sin(this.age * 6) + (ph === 3 ? 0.2 : 0));
    if (this.state === 'fight' && Math.random() < dt * 20) { const s = this.segs[R.int(0, NSEG - 1)]; G.fx.add.emit(s.c.x, s.c.y - 0.8, s.c.z, R.range(-0.3, 0.3), -0.6, R.range(-0.3, 0.3), 0.6, 0.35, 0.05, 0.4, 0.8, 1, 0.6, 0, 0, 1); }
  }
  spawnUpdate(dt) { this.t += dt; this.offset.multiplyScalar(Math.exp(-0.9 * dt)); return this.t > 3.4; }
  fight(dt) {
    const G = this.G, P = this.group.position, head = G.head, ph = this.phase, dm = this.dm;
    if (!this.hinted) { this.hinted = true; G.ui.hint('Rompe las placas con cañón del lomo · el ojo del Leviatán recibe más daño', 5); }
    // cañones de las placas
    for (const p of this.parts) { if (p.dead) continue; p.cd -= dt; const d = p.c.distanceTo(head); if (p.cd <= 0 && G.state === 'playing' && d > 7 && d < 52) { p.cd = R.range(2.6, 4.2) * (1 - 0.12 * ph); _v.copy(head); _v.y -= 0.3; _v.addScaledVector(G.player.vel, 0.35); _v.sub(p.c).normalize(); this.M.orb(p.c, _v, 11 + ph, 8 * dm, [0.4, 0.8, 1], 0.2, { style: 'rocket' }); G.fx.flare(p.c, 0.9, [0.5, 0.9, 1], 0.07, 3); } }
    if (this.bursts > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burstT = 0.14; this.bursts--; _w.set(0, 0.2 * HS, -1.9 * HS).applyQuaternion(this.hq).add(P); _v.copy(head); _v.y -= 0.25; _v.addScaledVector(G.player.vel, 0.3); _v.sub(_w).normalize(); this.M.orb(_w, _v, 14, 10 * dm, [0.4, 0.85, 1], 0.2, { style: 'bolt' }); G.fx.flare(_w, 1.2, [0.5, 0.9, 1], 0.07, 3); G.audio.play('turret', { pos: P, vol: 0.8, pitch: 0.7 }); } }
    this.diveCd -= dt; this.atk -= dt; this.strafeCd -= dt; this.seekCd -= dt; this.stormCd -= dt; this.roarCd = (this.roarCd || 0) - dt; this.sc = Math.max(0, (this.sc || 0) - dt);
    if (this.roarT > 0) {                                            // rugido: junta energía en la boca y suelta dos ondas en el piso (con hueco)
      this.roarT -= dt; _w.set(0, 0.2 * HS, -1.9 * HS).applyQuaternion(this.hq).add(P); const k = 1 - this.roarT / 1.1; this.sc = Math.max(this.sc, 0.3);
      for (let i = 0; i < 3; i++) { const a = R.range(0, TAU), b = R.range(-1, 1), r = R.range(3, 6); G.fx.add.emit(_w.x + Math.cos(a) * r, _w.y + b * r * 0.5, _w.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, -b * r * 1.2, -Math.sin(a) * r * 2.4, 0.4, 0.3, 0.05, 0.45, 0.85, 1, 0.9, 0, 0, 1); }
      G.fx.flare(_w, 1.5 + 4 * k, [0.45, 0.85, 1], 0.05, 3);
      if (this.roarT <= 0) { const g = Math.atan2(head.z - _w.z, head.x - _w.x) + R.sign() * R.range(0.5, 1.1), wx = _w.x, wz = _w.z; for (let i = 0; i < (ph === 3 ? 2 : 1); i++) this.later(i * 0.7, () => this.hz.wave(wx, wz, { speed: 13, max: 36, dmg: 18, color: [0.4, 0.85, 1], gap: [g + i * Math.PI * 0.8, 1.05], width: 1.1 }));
        G.audio.play('howl', { pos: P, vol: 1, pitch: 0.55 }); G.fx.explosion(_t.set(_w.x, 0.4, _w.z), 1.0, { color: [0.4, 0.85, 1], shake: 0.6 }); G.fx.ring(_w, 1, 12, [0.5, 0.9, 1], 0.6); this.shake(0.4); }
    }
    if (this.atk <= 0 && !this.mode && G.state === 'playing') {
      const opts = ['barrage']; if (this.diveCd <= 0) opts.push('dive', 'dive'); if (ph >= 2 && this.M.list.length < 9) opts.push('bombs'); if (ph === 3) opts.push('barrage');
      if (this.seekCd <= 0) opts.push('seekers', 'seekers'); if (ph >= 2 && this.stormCd <= 0) opts.push('storm', 'storm'); if (ph >= 2 && (this.roarCd || 0) <= 0) opts.push('roar', 'roar'); if (this.strafeCd <= 0 && (ph >= 2 || this.age > 40)) opts.push('strafe', 'strafe');
      const n = opts[R.int(0, opts.length - 1)];
      if (n === 'barrage') { this.bursts = 7 + 2 * ph; this.burstT = 0.4; this.atk = 3.2; G.audio.play('charge', { pos: P, dur: 0.4, vol: 0.7 }); }
      else if (n === 'roar') { this.roarCd = 13 - ph; this.roarT = 1.1; this.sc = 1.6; this.atk = 4.2; G.audio.play('charge', { pos: P, dur: 1.1, vol: 1, pitch: 0.5 }); if (!G._tipRoar) { G._tipRoar = 1; G.ui.hint('¡Rugido sónico! Busca el hueco de la onda o crúzala con impulso', 2.8); } }
      else if (n === 'seekers') { this.seekCd = 9 - ph; this.atk = 3.0; this.sc = 1.2; _w.set(0, 0.1 * HS, -1.9 * HS).applyQuaternion(this.hq).add(P); seekers(this, _w, 4 + 2 * ph, { sp: 9, dmg: 10, seek: 2.0 + 0.3 * ph, up: 0.7, spread: 1.2 }); G.fx.flare(_w, 2.2, [0.5, 0.9, 1], 0.14, 3); G.audio.play('shootBig', { pos: P, vol: 0.9, pitch: 1.2 }); G.ui.hint('¡Misiles buscadores! Derríbalos a tiros', 2.4); for (const sg of this.segs) if (sg.part && !sg.part.dead) { this.later(0.3 + R.range(0, 0.5), () => { seekers(this, sg.part.c, 2, { sp: 8, dmg: 9, seek: 2.0, up: 1.4, spread: 0.6 }); }); } }
      else if (n === 'storm') { this.stormCd = 14 - 2 * ph; this.atk = 5.2; G.ui.hint('¡Tormenta! Rayos desde el cielo: no te quedes quieto', 2.6); G.audio.play('charge', { pos: P, dur: 1.2, vol: 0.9 }); const cnt = 7 + 2 * (ph - 1); for (let i = 0; i < cnt; i++) this.later(i * 0.32, () => { const lead = i % 2 === 0, [x, z] = ringClamp(head.x + (lead ? G.player.vel.x * 0.9 : 0) + R.range(-8, 8), head.z + (lead ? G.player.vel.z * 0.9 : 0) + R.range(-8, 8), AR - 4); this.hz.strike(x, z, 2.4, 1.0, { dmg: 26, color: [0.4, 0.85, 1] }); }); }
      else if (n === 'strafe') { this.strafeCd = 16 - 2 * ph; this.mode = 'strafe'; this.t2 = 0; this.fT = 0; this.atk = 5; _v.set(head.x - P.x, 0, head.z - P.z); if (_v.lengthSq() < 1) _v.set(1, 0, 0); this.diveDir.copy(_v).normalize(); G.ui.hint('¡Pasada rasante! Salta o aléjate del rastro', 2.4); G.audio.play('boss', { vol: 0.8 }); }
      else if (n === 'dive') { this.mode = 'aim'; this.dt0 = 1.6; this.diveLocked = false; this.atk = 4.5; G.ui.hint('¡Picada! Sal del círculo rojo', 2.2); G.audio.play('charge', { pos: P, dur: 1.4, vol: 0.9 }); }
      else { this.atk = 4.5; G.ui.toast('¡BOMBAS!', 1.1); G.audio.play('portal', { pos: P, vol: 1 }); for (let i = 0; i < 3; i++) { const s = this.segs[R.int(1, NSEG - 2)]; _t.set(s.c.x, 0, s.c.z); clampRing(_t, AR - 6); this.M.spawn('mine', R.int(0, GATES.length - 1), { quiet: true, at: { x: _t.x, z: _t.z } }); } }
    }
  }
  onPartBreak(p) { this.hp = Math.max(1, this.hp - this.maxHp * 0.04); this.G.ui.bossBar(true, this); if (!this.alive()) this.exposed = true; }
  onPhase(ph) { const G = this.G; this.segs.forEach((s, i) => this.later(i * 0.09, () => { G.fx.ring(s.c, 0.5, 4 + ph, [0.4, 0.85, 1], 0.5); G.fx.sparks(s.c, 8, { speed: 6, color: [0.5, 0.9, 1], size: 0.08, life: 0.6, grav: 6 }); })); G.audio.play('howl', { pos: this.group.position, vol: 1, pitch: 0.7 }); if (ph === 3) { this.roarCd = 0; this.atk = Math.min(this.atk, 1.2); } }
  bossDeath(pos) { const G = this.G, pts = this.segs.map((s) => s.c.clone()); pts.forEach((c, i) => setTimeout(() => { G.fx.explosion(c, 1.7, { color: [0.4, 0.8, 1], shake: 0.4 }); G.audio.play('boom', { pos: c, vol: 0.7 }); }, 120 + i * 140)); }
}

export const BOSSES = { titan: Titan, goliat: Goliat, matriarca: Matriarca, leviatan: Leviatan, ...BOSSES2, ...BOSSES3 };
export const WARM = { titan: TG, goliat: GG, matriarca: MG, leviatan: LG, ...WARM2, ...WARM3 };            // geometría de cada jefe, para armarla antes de que aparezca
export const BOSS_ORDER = ['titan', 'goliat', 'matriarca', 'leviatan'];
