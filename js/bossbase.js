// bossbase.js — base común de todos los jefes (BossBase) y utilidades compartidas: partes destruibles ("escudos"),
// fases según la vida (66% y 33%), barra de jefe, cola de acciones diferidas, daño visible por fase y muerte cinematográfica.
// La usan bosses.js (Titán, Goliat, Matriarca, Leviatán) y bosses2.js (Cérbero, Legión, Fénix, Kraken).
import * as THREE from 'three';
import { GATES } from './config.js';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { Enemy } from './enemybase.js';
import { EXTRA } from './enemies2.js';
import { Hazards, AR } from './bossmoves.js';
export const KA = AR / 44;                                                  // la arena creció: se escalan las posiciones de aparición y recorridos

const _w = new THREE.Vector3(), _t = new THREE.Vector3();
export const clampRing = (v, r) => { const d = Math.hypot(v.x, v.z); if (d > r) { v.x *= r / d; v.z *= r / d; } return v; };
// distancia de un punto a un segmento (3D)
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3();
export const segDist = (p, a, b) => { _d1.copy(b).sub(a); const L2 = _d1.lengthSq() || 1, t = clamp(_d2.copy(p).sub(a).dot(_d1) / L2, 0, 1); return _d2.copy(a).addScaledVector(_d1, t).distanceTo(p); };
export const MINIONS = () => ['mine', 'medusa'].concat(EXTRA.leaper ? ['leaper', 'leaper'] : []);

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
    this.checkPhase(); this.fight(dt * this.tempo); this.tickFlash(dt);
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
  minions(n, at) {
    const M = this.M, pool = MINIONS();
    for (let i = 0; i < n && M.list.length < 22; i++) { const g = R.int(0, GATES.length - 1); M.spawn(pool[R.int(0, pool.length - 1)], g, { quiet: true, at: at ? { x: at.x + R.range(-2.5, 2.5), z: at.z + R.range(-2.5, 2.5) } : undefined }); }
  }
  shake(a) { const G = this.G; if (!G.renderer.xr.isPresenting) G.fx.shakeAmt = Math.max(G.fx.shakeAmt, a); }
  onDeath() {
    this.hz.clear(); this.q.length = 0; this.hideGlow(); for (const p of this.parts) if (p.gi >= 0) { this.M.glow.set(p.gi, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.M.glowFree.push(p.gi); p.gi = -1; }
    const other = this.M.list.find((o) => o !== this && o.type === 'boss' && !o.dead); this.G.ui.bossBar(!!other, other);     // si quedan dos jefes, la barra pasa al otro
  }
}

