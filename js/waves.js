// waves.js — director de oleadas: arma cada ronda, escalona las apariciones por las 6 puertas y detecta el final.
import * as THREE from 'three';
import { CFG } from './config.js';
import { R, cap } from './util.js';
import { words } from './voice.js';
import { WEAPONS } from './arsenal.js';
import { rollElite } from './elites.js';
import { EVENTS } from './events.js';
import { todFor } from './atmos.js';

export const FINAL_WAVE = 20;
// jefes en orden (cada 5 oleadas). En el modo infinito regresan rotando, con +25% de vida y daño acumulativo por cada regreso
export const BOSS_ORDER = ['titan', 'goliat', 'matriarca', 'leviatan'];
export const bossFor = (n) => {
  const i = Math.max(0, Math.round(n / 5) - 1), o = { kind: BOSS_ORDER[i % BOSS_ORDER.length], tier: 1 + Math.floor(i / BOSS_ORDER.length) };
  if (n > FINAL_WAVE) { const m = Math.round((n - FINAL_WAVE) / 5), b = 1 + 0.25 * m; o.hpBoost = b; o.dmgBoost = b; }
  return o;
};
// c = costo en puntos de presupuesto · from = oleada en la que aparece · w = peso al elegir · max = tope por oleada
const TYPES = {
  medusa: { c: 1, from: 1, w: 5, max: 12 }, mine: { c: 1, from: 2, w: 4, max: 10 }, turret: { c: 3, from: 3, w: 2, max: 3 }, brute: { c: 4, from: 4, w: 2.4, max: 5 },
  leaper: { c: 2, from: 6, w: 3, max: 8 }, medic: { c: 3, from: 7, w: 1.2, max: 2 }, guardian: { c: 5, from: 8, w: 1.8, max: 4 }, sniper: { c: 3, from: 9, w: 1.4, max: 2 }, artillery: { c: 5, from: 11, w: 1.4, max: 2 },
};
const STATIC = new Set(['boss', 'turret', 'sniper', 'artillery']);                    // los que tardan en desplegarse salen primero
export const ENEMY_NAMES = { medusa: 'Medusa', mine: 'Mina', turret: 'Torreta', brute: 'Coloso', leaper: 'Saltarín', medic: 'Sanador', guardian: 'Guardián', sniper: 'Francotirador', artillery: 'Mortero' };

export class Waves {
  constructor(G) { this.G = G; this.reset(); }

  reset() {
    this.queue = []; this.phase = 'idle'; this.t = 0; this.spawnT = 0; this.total = 0; this.dmg0 = 0; this.bossWave = false; this.G.wave = 0; this.weatherRain = 0;
    this.lull = 0; this.k0 = 0; this.revealed = false; this.beaconT = 0;
  }

  // Composición de cada oleada (presupuesto de puntos repartido entre los tipos ya desbloqueados)
  plan(n, ev = null) {
    const L = [], add = (type, k) => { for (let i = 0; i < k; i++) L.push(type); }, boss = n % 5 === 0;
    if (ev === 'blitz') { for (let i = 0; i < 90; i++) L.push(i % 3 === 2 ? 'mine' : 'medusa'); return L; }        // RELÁMPAGO: enjambre de enemigos débiles
    if (n <= 4) {
      add('medusa', Math.min(9, 2 + n)); if (n >= 2) add('mine', Math.min(8, n)); if (n >= 4) add('brute', Math.floor((n - 2) / 2)); if (n >= 3) add('turret', Math.min(3, Math.floor((n - 1) / 2)));
    } else if (n === 5) { add('boss', 1); add('medusa', 3); }
    else {
      let B = (3.1 * n + 2) * (boss ? 0.5 : 1); const cnt = {}, un = Object.keys(TYPES).filter((k) => TYPES[k].from <= n), mx = (k) => TYPES[k].max + (n >= 15 && ['medic', 'sniper', 'artillery', 'turret'].includes(k) ? 1 : 0);
      if (boss) add('boss', 1);
      const take = (k, m = 1) => { add(k, m); cnt[k] = (cnt[k] || 0) + m; B -= TYPES[k].c * m; };
      if (!boss) for (const k of un) if (TYPES[k].from === n) take(k, k === 'leaper' ? 2 : 1);          // presenta el enemigo nuevo
      for (let g = 0; g < 200 && B > 0.5; g++) {
        const o = un.filter((k) => TYPES[k].c <= B + 0.5 && (cnt[k] || 0) < mx(k)); if (!o.length) break;
        const w = o.map((k) => TYPES[k].w * (TYPES[k].c <= 1 ? 1 / (1 + 0.1 * n) : 1)); let r = R.f() * w.reduce((a, b) => a + b, 0), pick = o[o.length - 1];
        for (let i = 0; i < o.length; i++) { r -= w[i]; if (r <= 0) { pick = o[i]; break; } } take(pick);
      }
    }
    const first = L.filter((t) => STATIC.has(t)).sort((a, b) => (a === 'boss' ? -1 : b === 'boss' ? 1 : 0)), rest = L.filter((t) => !STATIC.has(t));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [...first, ...rest];
  }

  // empieza una partida (from = oleada inicial; sirve para "continuar desde la oleada donde moriste")
  start(from = 1) { this.reset(); this.G.wave = Math.max(0, from - 1); this.next(); }

  next() {
    const G = this.G, n = ++G.wave;
    const nw = WEAPONS.filter((W) => W.unlock === n && W.unlock > 1 && !G.weapons.unlocked.has(W.id));
    for (const W of nw) G.weapons.unlock(W.id, false, true);                                                    // armas nuevas por oleada (la voz las dice con la oleada)
    // modo infinito: cada oleada los enemigos tienen más vida y daño, y los puntos valen más
    const e = Math.max(0, n - FINAL_WAVE); G.hpMult = 1 + 0.07 * e; G.enemyDmg = 1 + 0.04 * e; G.scoreMultE = 1 + 0.1 * e;
    if (G.saveCheckpoint) G.saveCheckpoint();
    const ev = G.events.pick(n); this.queue = this.plan(n, ev); this.total = this.queue.length; this.bossWave = this.queue.includes('boss');
    G.enemies.prewarm([...new Set(this.queue)], this.bossWave ? (bossFor(n) || {}).kind || 'titan' : null);
    if (!this.bossWave && (n + 1) % 5 === 0) G.enemies.loadBosses().catch(() => {});                           // la oleada siguiente trae jefe: se descarga ya
    this.phase = 'intro'; this.t = n === 1 ? 3.6 : 2.6; this.spawnT = 0; this.dmg0 = G.player.stats.dmgTaken;
    G.audio.play('wave'); G.audio.setMusic('combat', 1.5); if (ev) G.events.begin(ev);
    // hora del día (atardecer → noche → noche cerrada → madrugada) y clima al azar (lluvia o niebla)
    const tod = todFor(n), A = G.atmos, prevTod = A.want; A.setTime(tod); let wr = 0, wf = 0;
    if (!ev && n % 5 && n >= 6 && G.settings.weather) { const r = Math.random(); if (r < 0.22) wr = 0.45; else if (r < 0.36) wf = 1; }
    this.weatherRain = wr; if (ev !== 'storm') A.setRain(wr); A.setFog(wf);
    const msg = tod !== prevTod && n > 1 ? { night: 'Cae la noche sobre la ciudad', deep: 'Noche cerrada: hay menos luz', dawn: 'Se acerca la madrugada', dusk: 'Atardece otra vez' }[tod] : '';
    if (!ev && (msg || wr || wf)) setTimeout(() => { if (G.wave === n && G.state === 'playing') G.ui.hint([msg, wr ? 'Empieza a llover' : '', wf ? 'Niebla: poca visibilidad' : ''].filter(Boolean).join(' · '), 4); }, 2700);
    G.voice.say('Oleada ' + words(n) + (ev ? '. ' + cap(EVENTS[ev].name) : n === FINAL_WAVE && !this.bossWave ? '. Última oleada' : '') + (nw.length ? '. Nueva arma: ' + nw.map((W) => W.name.toLowerCase()).join(' y ') : ''), { urgent: true });
    G.ui.toast('OLEADA ' + n, 2.2, this.bossWave ? '¡Jefe en camino!' + (n > FINAL_WAVE ? ' · más fuerte' : '') : ev ? 'Evento: ' + EVENTS[ev].name : n === FINAL_WAVE ? 'Última oleada' : n > FINAL_WAVE ? 'Modo infinito · puntos ×' + G.scoreMultE.toFixed(1) : '');
    const H = {
      1: 'Dispara a las medusas de plasma · apunta al núcleo cian · agarra objetos y lánzalos', 2: 'Las minas rodantes explotan cerca de ti · ¡esquívalas o dispárales!', 3: 'Los barriles rojos explotan · lánzalos contra los enemigos',
      4: 'Los colosos tienen armadura: apunta a la cabeza o al núcleo azul', 6: 'Los SALTARINES se agachan antes de saltar · ¡muévete cuando brillen en rosa! · Encesta una pelota en el aro para un bonus',
      7: 'Los SANADORES reparan a los demás con un rayo verde · derríbalos primero (cruz roja)', 8: 'El GUARDIÁN bloquea las balas con su escudo · dispara cuando lo abre, por la espalda, o lanza barriles',
      9: 'El FRANCOTIRADOR te apunta con un láser · cuando se detenga, ¡muévete!', 11: 'Los MORTEROS lanzan granadas desde lejos · huye de los círculos rojos',
    };
    if (H[n]) G.ui.hint(H[n], n === 6 ? 6.5 : 5.5);
  }

  remaining() { return this.queue.length + this.G.enemies.list.length + this.G.events.pending(); }
  eliteFor(type) { return this.G.events.cur === 'blitz' ? null : rollElite(this.G, type); }

  pickGate() {
    const G = this.G, gs = G.world.gates, c = [];
    gs.forEach((g, i) => { if (Math.hypot(g.outX - G.head.x, g.outZ - G.head.z) > 11) c.push(i); });
    return c.length ? R.pick(c) : R.int(0, gs.length - 1);
  }

  turretSpot() {
    const G = this.G; let best = null;
    for (let k = 0; k < 8; k++) {
      const [x, z] = G.world.randomSpot(11, Math.min(26, CFG.ARENA_R - 10), 0.9, G.head, 10); let ok = true;
      for (const e of G.enemies.list) if (e.type === 'turret' && Math.hypot(e.group.position.x - x, e.group.position.z - z) < 9) ok = false;
      if (ok) return [x, z]; best = [x, z];
    }
    return best;
  }

  // punto lejano libre para enemigos estacionarios (francotirador, mortero): separados entre sí
  farSpot(type, min, max) {
    const G = this.G; let best = null;
    for (let k = 0; k < 10; k++) {
      const [x, z] = G.world.randomSpot(min, max, 1.4, G.head, 13); let ok = true;
      for (const e of G.enemies.list) if (e.type === type && Math.hypot(e.group.position.x - x, e.group.position.z - z) < 12) ok = false;
      if (ok) return { x, z }; best = { x, z };
    }
    return best;
  }

  spawnOne(type) {
    const G = this.G;
    if (type === 'boss') return G.enemies.spawn('boss', 0, bossFor(G.wave));
    if (type === 'turret') { const [x, z] = this.turretSpot(); return G.enemies.spawn('turret', 0, { x, z }); }
    const k = CFG.ARENA_R / 52, top = CFG.ARENA_R - 5;                                                       // (distancias según el tamaño de la arena)
    if (type === 'sniper') return G.enemies.spawn('sniper', 0, { at: this.farSpot('sniper', Math.min(32 * k, top - 8), Math.min(46, top)) });
    if (type === 'artillery') return G.enemies.spawn('artillery', 0, { at: this.farSpot('artillery', Math.min(28 * k, top - 10), Math.min(44, top - 1)) });
    if (G.events.wantsPod(type)) { G.events.queuePod(type); return null; }                                    // CÁPSULAS: llegan del cielo
    if (G.events.cur === 'blitz') return G.enemies.spawn(type, this.pickGate(), { weak: true, quiet: Math.random() < 0.6 });
    return G.enemies.spawn(type, this.pickGate(), { elite: this.eliteFor(type) });
  }

  update(dt) {
    const G = this.G; if (G.state !== 'playing' || !G.player.alive) return;
    if (this.phase === 'intro') { this.t -= dt; if (this.t <= 0) { this.phase = 'fight'; this.spawnT = 0.2; } return; }
    if (this.phase === 'fight') {
      const n = G.wave, blitz = G.events.cur === 'blitz', cap = blitz ? 22 : Math.min(CFG.MAX_ENEMIES, 5 + 2 * n), interval = blitz ? 0.26 : Math.max(0.5, 1.9 - 0.1 * n);
      this.spawnT -= dt;
      if (this.queue.length && this.spawnT <= 0 && G.enemies.list.length < cap && (this.queue[0] !== 'boss' || G.enemies.bossesReady)) { this.spawnOne(this.queue.shift()); this.spawnT = this.queue[0] === 'boss' ? 0.2 : interval * R.range(0.7, 1.2); }
      if (!this.queue.length && !G.enemies.list.length && !G.events.pending()) this.clear();
      this.lastStand(dt);
    } else if (this.phase === 'clear') {
      this.t -= dt; if (this.t <= 0) { this.phase = 'idle'; if (G.wave >= FINAL_WAVE && !G.endless) G.victory(); else G.openUpgrade(); }
    }
  }

  // Fase final: si quedan pocos enemigos y pasa el tiempo sin bajas, se revelan (radar + balizas); si aun así sigue, se sobrecargan.
  lastStand(dt) {
    const G = this.G, L = G.enemies.list;
    if (this.queue.length || !L.length || L.length > 3 || L.some((e) => e.type === 'boss')) { this.lull = 0; this.revealed = false; this.k0 = G.score.kills; for (const e of L) e.marked = false; return; }
    if (G.score.kills !== this.k0) { this.k0 = G.score.kills; this.lull = 0; this.revealed = false; for (const e of L) e.marked = false; }
    this.lull += dt;
    if (this.lull > 14 && !this.revealed) { this.revealed = true; for (const e of L) e.marked = true; G.ui.toast(L.length > 1 ? 'QUEDAN ' + L.length + ' ENEMIGOS' : 'QUEDA 1 ENEMIGO', 2.0, 'Búscalos en el radar · siguen las balizas'); G.audio.play('wave', { vol: 0.5 }); }
    if (this.revealed) {
      this.beaconT -= dt; if (this.beaconT <= 0) { this.beaconT = 0.35; for (const e of L) { const p = e.group.position; G.fx.flare({ x: p.x, y: p.y + 5.5, z: p.z }, 2.6, [1, 0.85, 0.3], 0.5, 3); G.fx.flare({ x: p.x, y: p.y + 3.2, z: p.z }, 1.6, [1, 0.7, 0.2], 0.5, 3); } }
    }
    if (this.lull > 45) { this.lull = 0; for (const e of [...L]) G.enemies.kill(e, { kind: 'chain' }, e.center(new THREE.Vector3())); }
  }

  clear() {
    const G = this.G, n = G.wave; this.phase = 'clear'; this.t = 2.0; G.pickups.vacuum();
    const perfect = G.player.stats.dmgTaken === this.dmg0, base = 250 * n;
    G.score.add(base, null, '', true); if (perfect) G.score.add(500, null, '', true); G.progress.onWaveClear(n, perfect);
    G.player.heal(20); G.audio.play('clear'); G.audio.setMusic('calm', 2.0);
    G.voice.say(n >= FINAL_WAVE && !G.endless ? 'Zona asegurada' : perfect ? 'Oleada superada sin daño' : 'Oleada superada');
    G.ui.toast(n >= FINAL_WAVE && !G.endless ? '¡ZONA ASEGURADA!' : 'OLEADA ' + n + ' SUPERADA', 2.2, '+' + base + ' pts' + (perfect ? ' · SIN DAÑO +500' : ''));
    if (this.bossWave) G.player.addShield(30);
    G.events.end();
  }

  onGone() { /* el conteo se calcula en update() */ }
}
