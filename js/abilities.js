// abilities.js — efectos de las mejoras que no son simples multiplicadores: dron de combate, rayo orbital, campo de plasma,
// arcos voltaicos, regeneración, reacciones al recibir daño, segundo aliento, etc. Los demás módulos lo llaman en puntos concretos:
//   enemies.damage -> bulletMult / afterHit · enemies.kill -> onKill · player.hurt -> modHurt / onHurt / tryRevive · player dash -> onDash
//   weapons -> multishot / onOverheat · bolts -> onBulletHit · physics -> onPropHit · game.tick -> update
// También el PULSO: un medidor que se llena con las bajas (más con combo, críticos, élites y mini jefes) y al recibir daño;
// lleno, se suelta con F / R3 / palanca de giro hacia arriba: una onda que daña, aturde, destruye proyectiles y empuja objetos.
import * as THREE from 'three';
import { Billboards } from './billboards.js';
import { clamp, R, TAU } from './util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const BIGT = new Set(['brute', 'guardian', 'artillery', 'turret', 'sniper', 'medic', 'phantom', 'thief', 'swarm']);
export const DEFAULT_PERKS = () => ({ crit: 1, execute: 0, taken: 1, speed: 1, magnet: 1, luck: 1, comboT: 1, scoreMult: 1, lockMult: 1, multishot: 0, ghost: 0, revive: 0, vamp: 0, regen: 0, sregen: 0, focus: 0,
  burn: 0, arc: 0, nova: 0, reactive: 0, dashnova: 0, dilat: 0, grenade: 0, drone: 0, aura: 0, orbital: 0, rage: 0, chain: 0, soles: 0, insul: 0, hunter: 0, crio: 0, loot: 0, counter: 0, adren: 0 });

export class Abilities {
  constructor(G) {
    this.G = G; this.bb = new Billboards(10, { renderOrder: 17 }); G.scene.add(this.bb.mesh); for (let i = 0; i < 10; i++) this.bb.add(0, -200, 0, 0, 0, 0, 0, 0, i & 1);
    this.arcs = []; this.strikes = []; this.reset();
  }

  reset() {
    const G = this.G; G.perks = DEFAULT_PERKS();
    this.hurtT = 99; this.reactT = 0; this.droneCd = [0, 0, 0]; this.droneA = 0; this.auraT = 0; this.auraRing = 0; this.orbT = 8; this.rageStacks = 0; this.rageT = 0; this.novaT = 0; this.depth = 0;
    this.arcs.length = 0; this.strikes.length = 0; this.hideBB();
  }
  hideBB() { for (let i = 0; i < 10; i++) this.bb.set(i, 0, -200, 0, 0, 0, 0, 0, 0, i & 1); }

  /* ───── multiplicadores ───── */
  // daño extra de las balas: sed de sangre, concentración (tiempo bala), verdugo
  bulletMult(e) {
    const G = this.G, p = G.perks; let m = 1;
    if (p.rage && this.rageStacks > 0) m *= 1 + 0.04 * p.rage * this.rageStacks;
    if (p.focus && G.player.slow) m *= 1 + p.focus;
    if (p.execute && e.hp < e.maxHp * 0.3) m *= 1 + p.execute;
    return m;
  }
  // después de un impacto de bala que no mata: incendio
  afterHit(e) { const p = this.G.perks; if (p.burn && !e.dead) { e.burn = 3.0; e.burnDps = Math.max(e.burnDps || 0, 4.5 * p.burn); } }
  // arco voltaico: salta a enemigos cercanos
  onBulletHit(b, e) {
    const G = this.G, n = G.perks.arc; if (!n || e.dead) return; const hit = new Set([e]); let cur = e;
    for (let j = 0; j < n; j++) {
      const from = cur.center(_a.set(0, 0, 0)).clone(), nx = G.enemies.nearest(from, 9, (o) => !hit.has(o) && o.hittable); if (!nx) break; hit.add(nx); const to = nx.center(_b.set(0, 0, 0)).clone();
      G.enemies.damage(nx, b.dmg * 0.4, to, { kind: 'ability', color: '#ffe36a' }); this.arcs.push({ a: from, b: to, t: 0.14, seed: Math.random() * 50 }); G.audio.play('orbHit', { pos: to, vol: 0.35, pitch: 1.6 }); cur = nx; if (nx.dead) break;
    }
  }
  // cuando muere un enemigo
  onKill(e, p, info) {
    const G = this.G, k = G.perks, P = G.player; if (!P.alive) return;
    if (info.kind !== 'chain' && !info.pulse && e.type !== 'boss') this.addPulse((e.mini ? 40 : e.elite ? 12 : BIGT.has(e.type) ? 9 : 5) * (1 + 0.12 * Math.max(0, (G.score.mult || 1) - 1)) * (info.weak || info.zone === 'head' || info.zone === 'core' ? 1.3 : 1) * (e.weak ? 0.4 : 1));
    if (k.vamp) P.heal(2 * k.vamp * (info.zone === 'head' || info.zone === 'core' || info.weak ? 2 : 1));
    if (k.dilat) P.energy = Math.min(100, P.energy + 6 * k.dilat);
    if (k.rage) { this.rageStacks = Math.min(10, this.rageStacks + 1); this.rageT = 6; }
    if (k.chain && e.type !== 'boss' && this.depth < 3) {
      this.depth++; _c.set(p.x, Math.max(0.4, p.y), p.z); G.physics.explode(_c, 3.2 + 0.4 * k.chain, 22 + 22 * k.chain + e.maxHp * 0.08, { big: false, playerScale: 0 }); G.fx.ring(_c, 0.4, 3.4, [1, 0.6, 0.2], 0.4); this.depth--;
    }
  }
  /* ───── daño al jugador ───── */
  modHurt(amount) { return amount * this.G.perks.taken; }
  onHurt(amount, from) {
    const G = this.G, k = G.perks; this.hurtT = 0; this.addPulse(amount * 0.2);
    if (k.reactive && this.reactT <= 0 && amount > 1) { this.reactT = 6; this.shock(5.5 + k.reactive, 45 + 35 * k.reactive, [0.5, 0.9, 1]); G.ui.toast('ONDA REACTIVA', 0.7); }
  }
  tryRevive() {
    const G = this.G, P = G.player; if (!G.perks.revive) return false; G.perks.revive--; P.hp = P.hpMax * 0.5; P.addShield(40); P.iframes = 2.2; P.alive = true;
    this.shock(10, 260, [1, 0.8, 0.3]); G.fx.ring(_c.copy(G.head), 0.5, 12, [1, 0.85, 0.3], 0.8); G.audio.play('bigBoom', { vol: 1 }); G.ui.toast('¡SEGUNDO ALIENTO!', 2.0, 'Revives con la mitad de tu vida'); return true;
  }
  // onda de choque centrada en el jugador (daña a los enemigos y empuja objetos)
  shock(radius, dmg, color) {
    const G = this.G; _c.set(G.head.x, 0.5, G.head.z); G.physics.explode(_c, radius, dmg, { big: false, playerScale: 0 });
    G.fx.shockwave(G.head.x, G.head.z, radius, color, 0.55); G.fx.ring(_c.set(G.head.x, 0.4, G.head.z), 0.4, radius * 0.8, color, 0.45); G.audio.play('boom', { vol: 0.7, pitch: 1.3 }); G.fx.shakeAmt = Math.max(G.fx.shakeAmt, 0.15);
  }
  onDash() {
    const G = this.G, k = G.perks.dashnova; if (!k) return;
    for (const e of [...G.enemies.list]) {
      if (e.dead || !e.hittable) continue; e.center(_a); const d = _a.distanceTo(G.head); if (d > 4.8 + e.radius) continue;
      G.enemies.damage(e, 30 + 28 * k, _a, { kind: 'ability', color: '#9fdcff' }); if (!e.dead && !e.stunImmune && e.type !== 'boss' && e.type !== 'brute') e.stun = Math.max(e.stun || 0, 1.0);
      this.arcs.push({ a: G.head.clone().setY(G.head.y - 0.6), b: _a.clone(), t: 0.18, seed: Math.random() * 50 });
    }
    G.fx.ring(_c.set(G.head.x, 0.4, G.head.z), 0.3, 4.6, [0.5, 0.85, 1], 0.4);
  }
  onOverheat() {
    const G = this.G, k = G.perks.nova; if (!k || this.novaT > 0) return; this.novaT = 1.5; this.shock(5 + k, 50 + 35 * k, [1, 0.45, 0.15]);
  }
  onPropHit(prop, e, pos) {
    const G = this.G, k = G.perks.grenade; if (!k || (prop.gren || 0) > G.time) return; prop.gren = G.time + 0.6;
    _c.copy(pos); G.physics.explode(_c, 3.0 + 0.6 * k, 38 + 32 * k, { big: false, playerScale: 0 }); G.fx.explosion(_c, 0.6, { shake: 0.25 });
  }

  /* ───── PULSO ───── */
  addPulse(n) {
    const G = this.G, P = G.player; if (!P.alive || G.state !== 'playing' || !(n > 0)) return; n *= G.pulseMult || 1; const was = P.pulse >= 100; P.pulse = Math.min(100, P.pulse + n);
    if (!was && P.pulse >= 100) {
      G.audio.play('charge', { vol: 0.6, pitch: 1.6, dur: 0.35 }); G.input.hapticBoth(0.35, 70); if (G.voice) G.voice.say('Pulso listo', { key: 'pulse', cool: 40 });
      if (!this.pulseTip) { this.pulseTip = true; G.ui.hint('¡PULSO LISTO! ' + (G.renderer.xr.isPresenting ? 'Empuja hacia arriba la palanca de giro' : G.input.padActive ? 'Pulsa R3' : 'Pulsa ' + G.input.label('pulse')) + ' para aturdir y dañar a los enemigos cercanos', 4.2); }
    }
  }
  pulse() {
    const G = this.G, P = G.player; if (!P.alive || G.state !== 'playing') return false;
    if (P.pulse < 100) { G.audio.play('ui', { vol: 0.35, pitch: 0.55 }); return false; }
    P.pulse = 0; const RAD = 13, dmg = 50 + 8 * Math.min(G.wave, 26); _c.set(G.head.x, 1.0, G.head.z); let kills = 0;
    for (const e of [...G.enemies.list]) {
      if (e.dead || !e.hittable) continue; e.center(_a); const d = Math.hypot(_a.x - _c.x, _a.z - _c.z) - e.radius * 0.5; if (d > RAD) continue;
      G.enemies.damage(e, dmg * clamp(1.15 - d / RAD, 0.5, 1) * (e.type === 'boss' ? 0.6 : 1), _a.clone(), { kind: 'ability', color: '#8fe9ff', pulse: true });
      if (e.dead) kills++; else if (e.type !== 'boss' && !e.mini && !e.stunImmune) e.stun = Math.max(e.stun || 0, 2.5);           // aturdidos (el coloso se tambalea)
      if (this.arcs.length < 24) this.arcs.push({ a: G.head.clone().setY(G.head.y - 0.5), b: _a.clone(), t: 0.3, seed: Math.random() * 50 });
    }
    for (const o of G.enemies.orbs) if (!o.dead && o.pos.distanceTo(G.head) < RAD) G.enemies.destroyOrb(o);                      // borra los proyectiles cercanos
    G.physics.shove(_c, RAD * 0.7, 9);
    G.fx.shockwave(G.head.x, G.head.z, RAD, [0.5, 0.9, 1], 0.6); G.fx.ring(_c, 0.5, RAD * 0.85, [0.6, 0.95, 1], 0.55); G.fx.ring(_b.set(G.head.x, G.head.y - 0.3, G.head.z), 0.3, 4, [1, 1, 1], 0.3);
    G.audio.play('pulse', { vol: 1 }); G.input.hapticBoth(1, 220); G.ui.flash('#8fe9ff', 0.22); G.fx.shakeAmt = Math.max(G.fx.shakeAmt, 0.25);
    if (kills >= 2) G.ui.toast('PULSO ×' + kills, 1.1); G.progress.onPulse(kills); if (G.missions) G.missions.ev('pulse');
    return true;
  }

  /* ───── cada cuadro ───── */
  update(dt) {
    const G = this.G, k = G.perks, P = G.player; if (G.state !== 'playing' && G.state !== 'dying') { return; }
    this.hurtT += dt; this.reactT = Math.max(0, this.reactT - dt); this.novaT = Math.max(0, this.novaT - dt);
    if (this.rageT > 0 && (this.rageT -= dt) <= 0) this.rageStacks = 0;
    if (P.alive) {
      if (k.regen && this.hurtT > 4 && P.hp < P.hpMax) P.heal(1.5 * k.regen * dt);
      if (k.sregen && this.hurtT > 5 && P.shield < P.shieldMax) P.addShield(5 * k.sregen * dt);
    }
    this.drones(dt); this.aura(dt); this.orbital(dt);
    // arcos persistentes (se redibujan cada cuadro un instante)
    for (let i = this.arcs.length - 1; i >= 0; i--) { const A = this.arcs[i]; A.t -= dt; if (A.t <= 0) { this.arcs.splice(i, 1); continue; } G.fx.arc(A.a, A.b, 0.05, [1, 0.92, 0.45], 0.95, 6, 0.3, A.seed); G.fx.arc(A.a, A.b, 0.02, [1, 1, 1], 1, 6, 0.18, A.seed + 5); }
    this.bb.update(G.time);
  }

  // dron(es) de combate: orbitan al jugador y disparan al enemigo más cercano con línea de visión
  drones(dt) {
    const G = this.G, n = G.perks.drone; if (!n || !G.player.alive) { if (this.droneShown) { this.hideBB(); this.droneShown = false; } return; } this.droneShown = true; this.droneA += dt * 1.4;
    for (let i = 0; i < 3; i++) {
      if (i >= n) { this.bb.set(i * 2, 0, -200, 0, 0, 0, 0, 0, 0, 0); this.bb.set(i * 2 + 1, 0, -200, 0, 0, 0, 0, 0, 0, 1); continue; }
      const a = this.droneA + i * TAU / n, x = G.head.x + Math.cos(a) * 1.15, z = G.head.z + Math.sin(a) * 1.15, y = G.head.y + 0.25 + Math.sin(G.time * 2.2 + i * 2) * 0.12; this.droneCd[i] -= dt;
      const fl = clamp(this.droneCd[i] + 0.1, 0, 0.1) / 0.1;
      this.bb.set(i * 2, x, y, z, 0.42 + 0.3 * fl, 0.3, 0.9, 1, 0.8, 0); this.bb.set(i * 2 + 1, x, y, z, 0.13, 1, 1, 1, 1, 1);
      if (this.droneCd[i] <= 0 && G.state === 'playing') {
        _a.set(x, y, z); const e = G.enemies.nearest(_a, 26, (o) => o.hittable && !o.dead, true);
        if (e) {
          e.center(_b); const p = _b.clone(); p.x += R.range(-0.2, 0.2); p.y += R.range(-0.2, 0.2); G.enemies.damage(e, 9 + 4.5 * n, p, { kind: 'ability', color: '#8fe9ff' });
          G.fx.beam(x, y, z, p.x, p.y, p.z, 0.035, [0.4, 0.95, 1], 0.1, 1); G.fx.flare(_a, 0.5, [0.4, 0.95, 1], 0.06, 3); G.audio.play('shoot', { pos: _a, vol: 0.28, pitch: 1.9 }); this.droneCd[i] = 0.55 / (1 + 0.15 * n);
        } else this.droneCd[i] = 0.2;
      }
    }
  }

  // campo de plasma: daño continuo a los cercanos, con rayos que los siguen
  aura(dt) {
    const G = this.G, n = G.perks.aura; if (!n || !G.player.alive) return; const RAD = 4.0 + 0.3 * n;
    this.auraT -= dt; const tick = this.auraT <= 0; if (tick) this.auraT = 0.25; this.auraRing -= dt; if (this.auraRing <= 0) { this.auraRing = 1.1; G.fx.ring(_c.set(G.head.x, 0.12, G.head.z), RAD * 0.35, RAD, [0.4, 0.8, 1], 0.55); }
    let shown = 0;
    for (const e of G.enemies.list) {
      if (e.dead || !e.hittable) continue; e.center(_a); const d = Math.hypot(_a.x - G.head.x, _a.z - G.head.z), dy = Math.abs(_a.y - (G.head.y - 0.6)); if (d > RAD + e.radius || dy > 3 + e.radius) continue;
      if (tick) G.enemies.damageDot(e, 8 * n);
      if (shown < 3) { shown++; G.fx.arc(_b.set(G.head.x, G.head.y - 0.7, G.head.z), _a, 0.035, [0.5, 0.85, 1], 0.85, 5, 0.3, e.seed); }
    }
  }

  // rayo orbital: marca el punto con más enemigos y, un instante después, cae un rayo del cielo
  orbital(dt) {
    const G = this.G, n = G.perks.orbital; if (!n || !G.player.alive) return; this.orbT -= dt;
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const S = this.strikes[i]; S.t -= dt; if (S.t > 0) continue; this.strikes.splice(i, 1); _c.set(S.x, 0.3, S.z);
      G.fx.beam(S.x, 70, S.z, S.x, 0, S.z, 1.5, [0.6, 0.95, 1], 0.55, 1); G.fx.beam(S.x, 70, S.z, S.x, 0, S.z, 0.5, [1, 1, 1], 0.4, 1); G.fx.explosion(_c, 2.6, { color: [0.5, 0.9, 1], shake: 0.7 }); G.fx.shockwave(S.x, S.z, 6.5, [0.5, 0.9, 1], 0.6);
      G.physics.explode(_c, 6.2, 170 + 70 * n, { big: true, playerScale: 0 }); G.audio.play('strike', { vol: 1 }); G.audio.play('bigBoom', { pos: _c, vol: 0.7 });
    }
    if (this.orbT > 0) return;
    let best = null, bs = 0; const L = G.enemies.list.filter((e) => !e.dead && e.hittable);
    for (const e of L) { e.center(_a); let s = 1 + (e.type === 'boss' ? 3 : 0) + (e.type === 'brute' || e.type === 'guardian' || e.type === 'artillery' ? 1.5 : 0); for (const o of L) if (o !== e && o.center(_b).distanceTo(_a) < 6) s += 1; if (s > bs) { bs = s; best = e; } }
    if (!best) { this.orbT = 1.5; return; }
    best.center(_a); this.strikes.push({ x: _a.x, z: _a.z, t: 1.15 }); G.fx.mark(_a.x, _a.z, 6.2, 1.15, [0.4, 0.9, 1]); G.audio.play('charge', { dur: 1.1, vol: 0.5, pitch: 1.4 }); this.orbT = 14 - 3.5 * (n - 1);
  }
}
