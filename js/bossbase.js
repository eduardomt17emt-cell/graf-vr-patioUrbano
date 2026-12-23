// bossbase.js — base común de todos los jefes (BossBase) y utilidades compartidas: partes destruibles ("escudos"),
// fases según la vida (66% y 33%), barra de jefe, cola de acciones diferidas, daño visible por fase y muerte cinematográfica.
// La usan bosses.js (Titán, Goliat, Matriarca, Leviatán) y bosses2.js (Cérbero, Legión, Fénix, Kraken).
import * as THREE from 'three';
import { GATES } from './config.js';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { Enemy } from './enemybase.js';
import { EXTRA } from './enemies2.js';
import { Hazards, AR, orbRing, seekers, ringClamp } from './bossmoves.js';
export const KA = AR / 44;                                                  // la arena creció: se escalan las posiciones de aparición y recorridos

const _w = new THREE.Vector3(), _t = new THREE.Vector3();
export const clampRing = (v, r) => { const d = Math.hypot(v.x, v.z); if (d > r) { v.x *= r / d; v.z *= r / d; } return v; };
// distancia de un punto a un segmento (3D)
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3();
export const segDist = (p, a, b) => { _d1.copy(b).sub(a); const L2 = _d1.lengthSq() || 1, t = clamp(_d2.copy(p).sub(a).dot(_d1) / L2, 0, 1); return _d2.copy(a).addScaledVector(_d1, t).distanceTo(p); };
export const MINIONS = () => ['mine', 'medusa'].concat(EXTRA.leaper ? ['leaper', 'leaper'] : []);

// 5.3: frase de la FURIA FINAL de cada jefe
const FURY_TXT = { 'TITÁN': 'El núcleo orbital se sobrecarga', 'GOLIAT': 'Sus reactores están al rojo vivo', 'MATRIARCA': 'Toda la colmena despierta', 'LEVIATÁN': 'Rompe el suelo a ciegas', 'CÉRBERO': 'Las tres cabezas pierden el control',
  'LEGIÓN': 'Todos sus módulos atacan a la vez', 'FÉNIX': 'Arde como nunca', 'KRAKEN': 'Sus tentáculos azotan sin parar', 'OMEGA': 'OMEGA usa toda la energía de la ciudad', 'MERCADER': 'Vende cara su derrota' };
// 5.4: ATAQUE DE FURIA propio de cada jefe: llega 4 s después de entrar en FURIA FINAL y se repite cada ~10 s. Todos avisan antes de dañar
const near = (G, r0, r1) => { const a = R.range(0, TAU), r = R.range(r0, r1); return ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 2); };
const FURY_MOVES = {
  'TITÁN': { n: 'LLUVIA DE NÚCLEOS', f(b, G) { for (let i = 0; i < 7; i++) { const a = i * 0.9 + R.range(0, 0.3), r = i === 0 ? 0 : 1.2 + i * 0.85, [x, z] = ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 2); b.hz.strike(x, z, 1.7, 1.0 + i * 0.16, { dmg: 22, color: [1, 0.55, 0.3], mark: [1, 0.3, 0.25] }); } } },
  'GOLIAT': { n: 'TRIPLE PISOTÓN', f(b, G, P) { const pa = Math.atan2(G.head.z - P.z, G.head.x - P.x), s = R.sign(); for (let i = 0; i < 3; i++) b.later(0.15 + i * 0.75, () => { if (b.dead) return; b.hz.wave(P.x, P.z, { speed: 11, max: AR * 0.9, dmg: 14, color: [1, 0.5, 0.2], gap: [pa + s * (0.6 + i * 0.7), 0.95] }); b.shake(0.3); G.audio.play('rumble', { pos: P, vol: 0.9 }); }); } },
  'MATRIARCA': { n: 'NIDO DE ÁCIDO', f(b, G) { for (let i = 0; i < 5; i++) { const [x, z] = i === 0 ? [G.head.x, G.head.z] : near(G, 3, 6.5); b.hz.zone(x, z, 2.1, { warn: 1.1, dur: 5, dps: 12, color: [0.55, 1, 0.2], kind: 'acid' }); } } },
  'LEVIATÁN': { n: 'FARO ABISAL', f(b, G, P) { const a0 = Math.atan2(G.head.z - P.z, G.head.x - P.x) + Math.PI / 2; b.hz.rays((o) => o.set(P.x, 1.05, P.z), { n: 3, ang0: a0, spin: 0.55 * R.sign(), warn: 1.4, dur: 4, dmg: 14, color: [0.3, 0.8, 1] }); } },
  'CÉRBERO': { n: 'JAURÍA DE MISILES', f(b, G) { seekers(b, b.center(_t).clone().setY(b.center(_t).y + 1.5), 6, { sp: 7, dmg: 9, color: [1, 0.45, 0.2], seek: 1.6 }); } },
  'LEGIÓN': { n: 'REFUERZOS FINALES', f(b, G, P) { b.minions(3, P); orbRing(b, _w.set(P.x, 0, P.z), { n: 24, sp: 7, dmg: 8, color: [0.85, 0.4, 1], gaps: [[Math.atan2(G.head.z - P.z, G.head.x - P.x) + R.range(-0.4, 0.4), 1.0]] }); } },
  'FÉNIX': { n: 'ESTELA DE FUEGO', f(b, G, P) { const dx = G.head.x - P.x, dz = G.head.z - P.z; for (let i = 1; i <= 5; i++) { const k = i / 5 + 0.15, s = R.range(-1, 1), [x, z] = ringClamp(P.x + dx * k - dz * 0.12 * s, P.z + dz * k + dx * 0.12 * s, AR - 2); b.hz.zone(x, z, 1.9, { warn: 0.8 + i * 0.12, dur: 4.5, dps: 13, color: [1, 0.55, 0.15], kind: 'fire' }); } } },
  'KRAKEN': { n: 'REMOLINO', hid: true, f(b, G) { const [x, z] = near(G, 1, 3); b.hz.well(x, z, 3.6, { dur: 3, pull: 7, dmg: 26, color: [0.4, 0.7, 1] }); } },
  'MERCADER': { n: 'LLUVIA DE MONEDAS', f(b, G) { for (let i = 0; i < 9; i++) { const [x, z] = i === 0 ? [G.head.x, G.head.z] : near(G, 1.5, 7); b.hz.strike(x, z, 1.2, 0.9 + i * 0.12, { dmg: 14, color: [1, 0.85, 0.3], mark: [1, 0.75, 0.2] }); } } },
  'OMEGA': { n: 'COLAPSO', f(b, G, P) { const [x, z] = near(G, 2, 4); b.hz.well(x, z, 3.4, { dur: 3, pull: 6, dmg: 24, color: [0.75, 0.3, 1] }); b.hz.rays((o) => o.set(P.x, 1.05, P.z), { n: 2, ang0: R.range(0, TAU), spin: 0.5 * R.sign(), warn: 1.4, dur: 3.5, dmg: 13, color: [0.8, 0.35, 1] }); } },
};
/* ═══════════════════════════ BASE DE JEFES ═══════════════════════════ */
export class BossBase extends Enemy {
  constructor(M, wave, o, cfg) {
    super(M, 'boss'); this.wave = wave; this.tier = o.tier || 1; this.k = o.hpBoost || (1 + 0.6 * (this.tier - 1)); this.dm = o.dmgBoost || (1 + 0.1 * (this.tier - 1));
    // los 3 primeros jefes eran muy fáciles: más vida, más daño y ataques más seguidos
    const HARD = { 'TITÁN': [1.45, 1.35, 1.28], 'GOLIAT': [1.4, 1.3, 1.25], 'MATRIARCA': [1.45, 1.3, 1.25] }[cfg.title]; this.tempo = 1; if (HARD) { this.k *= HARD[0]; this.dm *= HARD[1]; this.tempo = HARD[2]; }
    Object.assign(this, { title: cfg.title, subtitle: cfg.subtitle, accent: cfg.accent, accent2: cfg.accent2, rgb: cfg.rgb, deathColor: cfg.rgb, rageText: cfg.rage, openText: cfg.open });
    this.maxHp = this.hp = Math.round(cfg.hp * this.k); this.score = cfg.score * this.tier; this.armor = 1; this.parts = []; this.shieldLeak = 1; this.phase = 1; this.atk = 3; this.pat = 0; this.hittable = false; this.hz = new Hazards(M.G, this); this.q = [];
    M.G.ui.bossIntro(this); M.G.audio.play('boss');
  }
  addPart(r, hp, label = 'ESCUDO') { const p = { i: this.parts.length, hp, max: hp, dead: false, c: new THREE.Vector3(), r, m: null, gi: this.M.allocGlow(), label }; this.parts.push(p); return p; }
  alive() { let n = 0; for (const p of this.parts) if (!p.dead) n++; return n; }
  shieldsUp() { return this.shieldLeak < 1 && this.alive() > 0; }
  pips() { return this.parts.length ? this.parts.map((p) => !p.dead) : null; }
  // posición local (relativa al grupo, con su giro y escala) -> mundo
  l2w(x, y, z, out) { const P = this.group.position, yaw = this.group.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), k = this.group.scale.x; return out.set(P.x + (x * c + z * s) * k, P.y + y * k, P.z + (-x * s + z * c) * k); }
  // esferas de impacto: las del cuerpo (this.defs), las que añada la subclase (extra) y las partes destruibles
  spheres() {
    super.spheres(); let k = this.defs.length; if (this.extra) k = this.extra(k);
    for (const p of this.parts) { const o = this.sph[k] || (this.sph[k] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.copy(p.c); o.r = p.dead ? 0 : p.r; o.mult = 1; o.zone = 'escudo'; o.weak = false; o.part = p.i; k++; }
    this.sph.length = k; return this.sph;
  }
  slot(k, c, r, zone, mult = 1, weak = false) { const o = this.sph[k] || (this.sph[k] = { c: new THREE.Vector3(), r: 0, mult: 1, zone: '', weak: false }); o.c.copy(c); o.r = r; o.zone = zone; o.mult = mult; o.weak = weak; o.part = undefined; return k + 1; }
  filterDamage(dmg, info, point) {
    if (info.zone === 'escudo' && info.part !== undefined) {
      const p = this.parts[info.part]; if (!p || p.dead) return 0; const G = this.G;
      p.hp -= dmg; G.audio.play('shieldHit', { pos: point, vol: 0.7 }); G.fx.sparks(point, 6, { speed: 4, color: this.pc || [0.4, 0.9, 1], size: 0.06, life: 0.3 });
      if (p.hp <= 0) this.breakPart(p); return 0;
    }
    if (info.kind === 'prop') dmg *= 0.4;                                    // los objetos lanzados hacen menos daño a un jefe
    if (this.shieldsUp()) dmg *= this.shieldLeak; return this.coreDamage ? this.coreDamage(dmg, info) : dmg;
  }
  breakPart(p) {
    const G = this.G; p.dead = true; G.fx.explosion(p.c, 0.8, { color: this.rgb, shake: 0.2 }); G.audio.play('shatter', { pos: p.c, vol: 1 }); G.score.add(300, p.c, p.label); G.abilities.addPulse(12); if (p.m) p.m.visible = false;
    if (p.gi >= 0) { this.M.glow.set(p.gi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(p.gi); p.gi = -1; }
    if (this.onPartBreak) this.onPartBreak(p); if (!this.alive() && this.openText) G.ui.toast(this.openText, 1.3);
  }
  partGlow(p, size, c, a) { if (p.gi >= 0 && !p.dead) this.M.glow.set(p.gi, p.c.x, p.c.y, p.c.z, size, c[0], c[1], c[2], a, 0); }
  // fases al 66% y 33% de vida; solo avanzan (si un sanador lo cura, no vuelve a la fase anterior)
  checkPhase() {
    const f = this.hp / this.maxHp, ph = f > 0.66 ? 1 : f > 0.33 ? 2 : 3; if (ph <= this.phase) return; this.phase = ph; const G = this.G;
    G.ui.bossPhase(ph, this); G.audio.play('boss'); G.fx.ring(this.center(_t), 1, 14, this.rgb, 0.9); if (this.onPhase) this.onPhase(ph);
  }
  later(t, fn) { this.q.push({ t, fn }); }
  runQ(dt) { for (let i = this.q.length - 1; i >= 0; i--) { const e = this.q[i]; e.t -= dt; if (e.t <= 0) { this.q.splice(i, 1); e.fn(); } } }
  update(dt) {
    this.age += dt; this.hz.update(dt); this.runQ(dt); if (this.always) this.always(dt); if (dt > 1e-5) this.ambient(dt);
    if (this.state === 'spawn') { if (this.spawnUpdate(dt)) { this.state = 'fight'; this.hittable = true; this.G.ui.bossBar(true, this); this.G.stats.bossFight(this); } this.tickFlash(dt); return; }
    this.checkPhase(); if (!this.fury && this.hp <= this.maxHp * 0.2 && !this.hidden && !this.buried && this.M.G.state === 'playing') this.goFury();
    this.fight(dt * this.tempo); this.tickFlash(dt); if (this.fury && dt > 1e-5) { this.furyFx(dt); this.furyMove(dt); }
  }
  // ambiente: detalles propios de cada jefe (amb) + daño visible según la vida: chispas en la fase 2, humo y brasas en la final
  ambient(dt) {
    if (this.amb) this.amb(dt); if (this.state !== 'fight' || this.hidden || this.buried) return;
    const G = this.G, f = this.hp / this.maxHp, k = G.fxK || 1; if (f > 0.66) return;
    const c = this.center(_t), r = (this.radius || 2) * 0.7, rnd = Math.random;
    if (rnd() < dt * (f > 0.33 ? 5 : 9) * k) G.fx.sparks(_w.set(c.x + (rnd() - 0.5) * 2 * r, c.y + (rnd() - 0.3) * r, c.z + (rnd() - 0.5) * 2 * r), 5, { speed: 4, color: [1, 0.75, 0.35], size: 0.06, life: 0.5, grav: 9 });
    if (f <= 0.33) {
      if (rnd() < dt * 6 * k) G.fx.puff(_w.set(c.x + (rnd() - 0.5) * 1.6 * r, c.y + rnd() * r * 0.6, c.z + (rnd() - 0.5) * 1.6 * r), 1.4 + r * 0.3, 1.6, [0.1, 0.1, 0.11], 1.4);
      if (rnd() < dt * 10 * k) G.fx.add.emit(c.x + (rnd() - 0.5) * 1.4 * r, c.y + (rnd() - 0.2) * r, c.z + (rnd() - 0.5) * 1.4 * r, (rnd() - 0.5) * 0.6, 1 + rnd() * 1.6, (rnd() - 0.5) * 0.6, 0.8, 0.16, 0.03, 1, 0.45 + rnd() * 0.25, 0.1, 0.9, -1, 0.5, 1);
    }
  }
  // 5.3: FURIA FINAL — al 20 % de vida, una sola vez: aviso, un ataque desesperado (anillo de esferas con dos huecos y onda en el piso
  // con su hueco verde, ambos lejos de donde estás) y desde ahí ataca un 18 % más rápido con un brillo rojo que late
  goFury() {
    const G = this.G, P = this.group.position, c = this.center(_t); this.fury = true; this.phaseLabel = 'FURIA FINAL'; if (G.ui.last) G.ui.last.bph = -1; this.tempo *= 1.18; this.furyT0 = G.stats ? G.stats.taken : 0;
    const rgb = this.rgb || [1, 0.3, 0.2], fc = [Math.min(1, 0.55 + rgb[0] * 0.45), 0.2 + rgb[1] * 0.3, 0.12 + rgb[2] * 0.3];   // el color de la furia mezcla el rojo con el del jefe
    G.ui.toast('¡FURIA FINAL!', 1.9, (FURY_TXT[this.title] || (this.title || 'EL JEFE') + ' lo da todo') + ': busca los huecos'); G.ui.flash('#ff3a2a', 0.3); this.shake(0.45); G.audio.play('boss');
    const bb = G.ui.el.bossBar; if (bb) bb.classList.add('fury'); G.fx.ring(c, 1, 16, fc, 1.1); G.fx.mark(P.x, P.z, 3.2, 0.9, fc);
    const pa = Math.atan2(G.head.z - P.z, G.head.x - P.x), s = Math.random() < 0.5 ? 1 : -1;
    this.later(0.95, () => {
      if (this.dead) return; const o = _w.set(P.x, 0, P.z);
      orbRing(this, o, { n: 30, y: 1.2, sp: 7.5, dmg: 9, color: fc, gaps: [[pa + s * 1.0, 0.75], [pa + Math.PI, 0.9]], phase: R.range(0, 0.2) });
      this.hz.wave(P.x, P.z, { speed: 8.5, max: AR * 0.95, dmg: 14, color: fc, gap: [pa - s * 1.1, 0.8] }); this.shake(0.35);
    });
  }
  furyMove(dt) {
    const mv = FURY_MOVES[this.title], G = this.G; if (!mv || this.dead || ((this.hidden || this.buried) && !mv.hid) || G.state !== 'playing' || !G.player.alive) return;
    this.fmT = (this.fmT === undefined ? 4 : this.fmT) - dt; if (this.fmT > 0) return; this.fmT = R.range(9.5, 11.5);
    G.ui.toast(mv.n, 1.2, ''); G.audio.play('charge', { pos: this.group.position, dur: 0.6, vol: 0.9, pitch: 0.7 }); mv.f(this, G, this.group.position);
  }
  furyFx(dt) {
    if (this.dead || this.hidden || this.buried) return; const G = this.G, rnd = Math.random;
    if (rnd() < dt * 7 * (G.fxK || 1)) { const c = this.center(_t), r = (this.radius || 2) * 0.8; G.fx.add.emit(c.x + (rnd() - 0.5) * 2 * r, c.y + (rnd() - 0.4) * r, c.z + (rnd() - 0.5) * 2 * r, 0, 1.4 + rnd(), 0, 0.7, 0.22, 0.04, 1, 0.22, 0.12, 0.9, 0); }
  }
  minions(n, at) {
    const M = this.M, pool = MINIONS();
    for (let i = 0; i < n && M.list.length < 22; i++) { const g = R.int(0, GATES.length - 1); M.spawn(pool[R.int(0, pool.length - 1)], g, { quiet: true, at: at ? { x: at.x + R.range(-2.5, 2.5), z: at.z + R.range(-2.5, 2.5) } : undefined }); }
  }
  shake(a) { const G = this.G; if (!G.renderer.xr.isPresenting) G.fx.shakeAmt = Math.max(G.fx.shakeAmt, a); }
  onDeath() {
    this.hz.clear(); this.q.length = 0; this.hideGlow(); const bb = this.G.ui.el.bossBar; if (bb) bb.classList.remove('fury'); for (const p of this.parts) if (p.gi >= 0) { this.M.glow.set(p.gi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(p.gi); p.gi = -1; }
    const other = this.M.list.find((o) => o !== this && o.type === 'boss' && !o.dead); this.G.ui.bossBar(!!other, other);     // si quedan dos jefes, la barra pasa al otro
  }
}

