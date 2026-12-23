// waves.js — director de oleadas: arma cada ronda, escalona las apariciones por las 6 puertas y detecta el final.
import * as THREE from 'three';
import { CFG, ARENA } from './config.js';
import { R, cap } from './util.js';
import { words } from './voice.js';
import { WEAPONS } from './arsenal.js';
import { rollElite, makeElite, ELITES } from './elites.js';
import { EVENTS } from './events.js';
import { todFor } from './atmos.js';
import { MINIS, MINI_BY_WAVE, makeMini, warmMinis } from './minis.js';
import { withSeed } from './mods.js';

export const FINAL_WAVE = 20;
// jefes: cada oleada de jefe (5, 10, 15, 20) tiene un clásico y uno nuevo del mismo nivel; se alternan de una partida a la siguiente.
// En el modo infinito salen al azar entre los 8, con +25% de vida y daño por cada regreso; desde la 30, cada 10 oleadas salen DOS a la vez.
export const BOSS_ORDER = ['titan', 'goliat', 'matriarca', 'leviatan'];
export const BOSS_ALT = ['cerbero', 'legion', 'fenix', 'kraken'];
export const ALL_BOSSES = BOSS_ORDER.concat(BOSS_ALT);
// JEFES SEGUIDOS: los 8 jefes uno tras otro (por nivel), con mejoras y taller entre peleas; el récord es el tiempo de pelea
export const RUSH = [['titan', 5], ['cerbero', 5], ['goliat', 10], ['legion', 10], ['matriarca', 15], ['fenix', 15], ['leviatan', 20], ['kraken', 20]];
export const fmtT = (t) => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
export const BOSS_NAMES = { titan: 'TITÁN', goliat: 'GOLIAT', matriarca: 'MATRIARCA', leviatan: 'LEVIATÁN', cerbero: 'CÉRBERO', legion: 'LEGIÓN', fenix: 'FÉNIX', kraken: 'KRAKEN', mercader: 'MERCADER', omega: 'OMEGA' };
let PICK = [1, 1, 1, 1];                                                          // por nivel: 0 = clásico, 1 = nuevo (lo fija cada partida)
export const setBossPicks = (p) => { PICK = (p || [1, 1, 1, 1]).slice(0, 4); };
export const getBossPicks = () => PICK.slice();
let FORCE = null; export const setBossForce = (k) => { FORCE = k || null; };   // 5.4: la demostración de MERCADER y OMEGA los pide en cualquier arena
export const bossFor = (n) => {
  const i = Math.max(0, Math.round(n / 5) - 1), slot = i % 4;
  if (FORCE && n <= FINAL_WAVE) return { kind: FORCE, tier: 1 };
  if (n <= FINAL_WAVE) return { kind: slot === 1 && ARENA.id === 'tianguis' && PICK[slot] ? 'mercader' : PICK[slot] ? BOSS_ALT[slot] : BOSS_ORDER[slot], tier: 1 };   // en el TIANGUIS, el jefe nuevo de la 10 es el MERCADER
  const m = Math.round((n - FINAL_WAVE) / 5), b = 1 + 0.18 * m + 0.04 * m * m;   // 112 · jefes 25 y 30 más llevaderos, después sube
  return { kind: null, tier: 1 + Math.floor(i / 4), hpBoost: b, dmgBoost: b, endless: true, double: n >= 30 && (n - FINAL_WAVE) % 10 === 0 };
};
// c = costo en puntos de presupuesto · from = oleada en la que aparece · w = peso al elegir · max = tope por oleada
const TYPES = {
  medusa: { c: 1, from: 1, w: 5, max: 12 }, mine: { c: 1, from: 2, w: 4, max: 10 }, turret: { c: 3, from: 3, w: 2, max: 3 }, brute: { c: 4, from: 4, w: 2.4, max: 5 },
  leaper: { c: 2, from: 6, w: 3, max: 8 }, medic: { c: 3, from: 7, w: 1.2, max: 2 }, guardian: { c: 5, from: 8, w: 1.8, max: 4 }, sniper: { c: 3, from: 9, w: 1.4, max: 2 }, artillery: { c: 5, from: 11, w: 1.4, max: 2 },
  swarm: { c: 3, from: 12, w: 1.5, max: 3 }, phantom: { c: 3, from: 16, w: 1.4, max: 3 }, thief: { c: 2, from: 17, w: 1.1, max: 2 },
  mimic: { c: 2, from: 10, w: 1.0, max: 2 }, splitter: { c: 3, from: 13, w: 1.4, max: 3 }, engineer: { c: 4, from: 14, w: 1.0, max: 2 },
  mole: { c: 3, from: 7, w: 1.3, max: 2 }, weaver: { c: 3, from: 9, w: 1.3, max: 3 }, pulsar: { c: 4, from: 15, w: 1.1, max: 2 },   // 5.3
  bomber: { c: 4, from: 10, w: 1.0, max: 2 }, warden: { c: 4, from: 12, w: 0.9, max: 1 }, magnet: { c: 4, from: 13, w: 1.0, max: 2 }, espejo: { c: 3, from: 11, w: 1.0, max: 2 },   // 5.4
};
const STATIC = new Set(['boss', 'turret', 'sniper', 'artillery']);                    // los que tardan en desplegarse salen primero
export const ENEMY_NAMES = { medusa: 'Medusa', mine: 'Mina', turret: 'Torreta', brute: 'Coloso', leaper: 'Saltarín', medic: 'Sanador', guardian: 'Guardián', sniper: 'Francotirador', artillery: 'Mortero', swarm: 'Enjambre', phantom: 'Fantasma', thief: 'Ladrón', mimic: 'Mimo', splitter: 'Divisor', engineer: 'Ingeniero', target: 'Blanco', mole: 'Topo', weaver: 'Tejedora', pulsar: 'Pulsar', bomber: 'Bombardero', warden: 'Protector', magnet: 'Imán', espejo: 'Espejo' };

// rasgo de élite para un jefe del modo infinito (más moderado que en un enemigo común)
function makeEliteBoss(G, e, kind) {
  const hp = e.maxHp; makeElite(G, e, kind); e.maxHp = e.hp = Math.round(hp * 1.2); if (e.eSh) e.eSh = e.eShMax = Math.round(hp * 0.25);
  e.subtitle = 'ÉLITE ' + ELITES[kind].name + ' · ' + (e.subtitle || ''); G.ui.bossBar(true, e);
}

export class Waves {
  constructor(G) { this.G = G; this.reset(); }

  reset() {
    this.secret = false; this.queue = []; this.phase = 'idle'; this.t = 0; this.spawnT = 0; this.total = 0; this.dmg0 = 0; this.bossWave = false; this.G.wave = 0; this.weatherRain = 0;
    this.lull = 0; this.k0 = 0; this.revealed = false; this.beaconT = 0; this.bossQ = []; this.bossElite = null; this.double = false; this.lastBoss = this.lastBoss || null; this.miniId = null; this.rushI = 0; this.finished = false;
  }

  // Composición de cada oleada (presupuesto de puntos repartido entre los tipos ya desbloqueados)
  plan(n, ev = null) {
    const L = [], add = (type, k) => { for (let i = 0; i < k; i++) L.push(type); }, boss = n % 5 === 0, nb = Math.max(1, this.bossQ.length);
    if (ev === 'blitz') { for (let i = 0; i < 90; i++) L.push(i % 3 === 2 ? 'mine' : 'medusa'); return L; }        // RELÁMPAGO: enjambre de enemigos débiles
    if (n <= 4) {
      add('medusa', Math.min(9, 2 + n)); if (n >= 2) add('mine', Math.min(8, n)); if (n >= 4) add('brute', Math.floor((n - 2) / 2)); if (n >= 3) add('turret', Math.min(3, Math.floor((n - 1) / 2)));
    } else if (n === 5) { add('boss', nb); add('medusa', 3); }
    else {
      // 112 · después de la 20 el presupuesto crece más despacio
      let B = (n <= FINAL_WAVE ? 3.1 * n + 2 : 3.1 * FINAL_WAVE + 2 + 1.9 * (n - FINAL_WAVE) + 0.08 * (n - FINAL_WAVE) ** 2) * (boss ? 0.5 : 1); const cnt = {}, un = Object.keys(TYPES).filter((k) => TYPES[k].from <= n), mx = (k) => TYPES[k].max + (n >= 15 && ['medic', 'sniper', 'artillery', 'turret'].includes(k) ? 1 : 0);
      if (boss) add('boss', nb); if (this.miniId) B -= 5;                                                    // el mini jefe ocupa parte del presupuesto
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
    const out = [...first, ...rest];
    if (this.miniId) out.splice(this.G.miniFirst ? 0 : Math.round(out.length * 0.35), 0, 'mini');                  // el mini jefe llega a un tercio de la oleada (en la demostración, primero)
    return out;
  }

  // empieza una partida (from = oleada inicial; sirve para "continuar desde la oleada donde moriste")
  start(from = 1) { this.reset(); this.G.wave = Math.max(0, from - 1); this.next(); }

  next() {
    if (this.G.rush) return this.nextRush();
    const G = this.G, sd = G.weekly ? G.weekly.seed : G.runSeed;
    return sd != null ? withSeed(sd * 131 + G.wave + 1, () => this._next()) : this._next();     // reto semanal y retos con código: la misma oleada para todos (cada partida usa una semilla)
  }
  _next() {
    const G = this.G, n = ++G.wave, S = G.story && G.story.active ? G.story : null;            // S: modo historia (la misión decide jefe, evento y dificultad)
    const nw = WEAPONS.filter((W) => W.unlock === n && W.unlock > 1 && !G.weapons.unlocked.has(W.id));
    for (const W of nw) G.weapons.unlock(W.id, false, true);                                                    // armas nuevas por oleada (la voz las dice con la oleada)
    // modo infinito: cada oleada los enemigos tienen más vida y daño, y los puntos valen más
    const e = Math.max(0, n - FINAL_WAVE); G.hpMult = 1 + 0.04 * e + 0.002 * e * e; G.enemyDmg = 1 + 0.025 * e + 0.001 * e * e;   // 112 · curva suave en 21 a 30 (antes +7 % por oleada)
 G.scoreMultE = 1 + 0.1 * e;
    if (S) { G.hpMult *= S.hpK(); G.enemyDmg *= S.diffK.dmg; G.scoreMultE *= S.diffK.score; }
    if (G.saveCheckpoint) G.saveCheckpoint();
    // jefe(s) de esta oleada (en el infinito: al azar, sin repetir el anterior; a veces con rasgo de élite)
    this.bossQ = []; this.bossElite = null; this.double = false;
    if (S) { const b = S.bossFor(); if (b && n % 5 === 0) { this.bossQ.push(b); this.lastBoss = b; } }
    else if (n % 5 === 0 && G.events.cur !== 'blitz') { const bf = bossFor(n); if (bf.endless) { const pool = ALL_BOSSES.filter((k) => k !== this.lastBoss), k1 = R.pick(pool); this.bossQ.push(k1); if (bf.double) { this.double = true; this.bossQ.push(R.pick(pool.filter((k) => k !== k1))); } if (Math.random() < 0.55) this.bossElite = R.pick(['armored', 'regen', 'vamp', 'swift']); } else this.bossQ.push(bf.kind); this.lastBoss = this.bossQ[this.bossQ.length - 1]; }
    const ev = S ? S.eventFor() : G.events.pick(n);
    // mini jefe: oleadas 3, 8, 14 y 18; en el infinito, a veces (28%) en una oleada sin jefe ni RELÁMPAGO
    this.miniId = ev === 'blitz' || n % 5 === 0 || (S && n > 14) ? null : n <= FINAL_WAVE ? MINI_BY_WAVE[n] || null : Math.random() < 0.28 ? R.pick(Object.keys(MINIS)) : null;
    this.queue = this.plan(n, ev); this.total = this.queue.length; this.bossWave = this.queue.includes('boss');
    G.enemies.prewarm([...new Set(this.queue.map((t) => (t === 'mini' ? MINIS[this.miniId].base : t)))], this.bossWave ? this.bossQ[0] || 'titan' : null); if (this.bossQ[1]) G.enemies.prewarm([], this.bossQ[1]); if (this.miniId) warmMinis(G);
    if (!this.bossWave && (n + 1) % 5 === 0) G.enemies.loadBosses().catch(() => {});                           // la oleada siguiente trae jefe: se descarga ya
    this.phase = 'intro'; this.t = S ? 1.8 : n === 1 ? 3.6 : 2.6; this.spawnT = 0; this.dmg0 = G.player.stats.dmgTaken;
    G.audio.play('wave'); G.audio.setMusic('combat', 1.5); if (ev) G.events.begin(ev);
    // hora del día (atardecer → noche → noche cerrada → madrugada) y clima al azar (lluvia o niebla)
    const tod = S ? S.ch.tod : todFor(n), A = G.atmos, prevTod = A.want; A.setTime(tod); let wr = S && S.ch.rain || 0, wf = 0;
    if (!S && !ev && n % 5 && n >= 6 && G.settings.weather) { const r = Math.random(); if (r < 0.22) wr = 0.45; else if (r < 0.36) wf = 1; }
    this.weatherRain = wr; if (ev !== 'storm') A.setRain(wr); A.setFog(wf);
    const msg = tod !== prevTod && n > 1 ? { night: 'Cae la noche sobre la ciudad', deep: 'Noche cerrada: hay menos luz', dawn: 'Se acerca la madrugada', dusk: 'Atardece otra vez' }[tod] : '';
    if (S) { S.waveIntro(n, ev ? EVENTS[ev].name : ''); if (ev) setTimeout(() => { if (G.state === 'playing' && G.wave === n) G.ui.hint(EVENTS[ev].hint, 5); }, 1500); return; }
    if (!ev && (msg || wr || wf)) setTimeout(() => { if (G.wave === n && G.state === 'playing') G.ui.hint([msg, wr ? 'Empieza a llover' : '', wf ? 'Niebla: poca visibilidad' : ''].filter(Boolean).join(' · '), 4); }, 2700);
    G.voice.say('Oleada ' + words(n) + (ev ? '. ' + cap(EVENTS[ev].name) : n === FINAL_WAVE && !this.bossWave ? '. Última oleada' : '') + (nw.length ? '. Nueva arma: ' + nw.map((W) => W.name.toLowerCase()).join(' y ') : ''), { urgent: true });
    G.ui.toast('OLEADA ' + n, 2.2, this.bossWave ? '¡Jefe en camino!' + (n > FINAL_WAVE ? ' · más fuerte' : '') : ev ? 'Evento: ' + EVENTS[ev].name : n === FINAL_WAVE ? 'Última oleada' : n > FINAL_WAVE ? 'Modo infinito · puntos ×' + G.scoreMultE.toFixed(1) : '');
    const H = {
      1: 'Dispara a las medusas de plasma · apunta al núcleo cian · agarra objetos y lánzalos', 2: 'Las minas rodantes explotan cerca de ti · ¡esquívalas o dispárales!', 3: 'Los barriles rojos explotan · lánzalos contra los enemigos',
      4: 'Los colosos tienen armadura: apunta a la cabeza o al núcleo azul', 6: 'Los SALTARINES se agachan antes de saltar · ¡muévete cuando brillen en rosa! · Encesta una pelota en el aro para un bonus',
      7: 'Los SANADORES reparan a los demás con un rayo verde · derríbalos primero (cruz roja)', 8: 'El GUARDIÁN bloquea las balas con su escudo · dispara cuando lo abre, por la espalda, o lanza barriles',
      9: 'El FRANCOTIRADOR te apunta con un láser · cuando se detenga, ¡muévete!', 11: 'Los MORTEROS lanzan granadas desde lejos · huye de los círculos rojos',
      12: 'ENJAMBRE: cada dron cae de un tiro · el que brilla en rojo se lanza en picada contra ti', 16: 'FANTASMA: es invisible e inmune mientras se mueve · dispárale cuando aparece a tu lado',
      17: 'LADRÓN: te roba escudo y tiempo bala con un rayo · esquiva para cortarlo y derríbalo antes de que huya',
    };
    if (H[n]) G.ui.hint(H[n], n === 6 ? 6.5 : 5.5);
  }

  // siguiente pelea de JEFES SEGUIDOS: solo el jefe (y lo que él invoque), con la hora del día de su nivel
  nextRush() {
    const G = this.G, i = this.rushI++, [kind, n] = RUSH[i]; G.wave = n; G.hpMult = 1; G.enemyDmg = 1; G.scoreMultE = 1;
    this.bossQ = [kind]; this.bossElite = null; this.double = false; this.miniId = null; this.queue = ['boss']; this.total = 1; this.bossWave = true; this.finished = false;
    G.enemies.prewarm([], kind); this.phase = 'intro'; this.t = i === 0 ? 3.6 : 2.6; this.spawnT = 0; this.dmg0 = G.player.stats.dmgTaken;
    G.audio.play('wave'); G.audio.setMusic('combat', 1.5); G.atmos.setTime(todFor(n)); G.atmos.setRain(0); G.atmos.setFog(0); this.weatherRain = 0;
    G.voice.say('Jefe ' + words(i + 1) + ' de ocho', { urgent: true }); G.ui.toast('JEFE ' + (i + 1) + ' / ' + RUSH.length, 2.4, BOSS_NAMES[kind] + (i ? ' · tiempo ' + fmtT(G.rushT) : ' · el reloj corre durante las peleas'));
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
    if (type === 'boss') {
      const bf = bossFor(G.wave), o = { kind: this.bossQ.shift() || bf.kind || 'titan', tier: bf.tier, hpBoost: bf.hpBoost, dmgBoost: bf.dmgBoost };
      if (this.double) o.hpBoost = (o.hpBoost || 1) * 0.62;                                                         // dos a la vez: cada uno con menos vida
      const e = G.enemies.spawn('boss', 0, o); if (e && this.bossElite) makeEliteBoss(G, e, this.bossElite); return e;
    }
    if (type === 'mini') { const d = MINIS[this.miniId]; if (!d) return null; const e = G.enemies.spawn(d.base, this.pickGate(), {}); return e ? makeMini(G, e, this.miniId) : null; }
    if (type === 'turret') { const [x, z] = this.turretSpot(); return G.enemies.spawn('turret', 0, { x, z }); }
    const k = CFG.ARENA_R / 52, top = CFG.ARENA_R - 5;                                                       // (distancias según el tamaño de la arena)
    if (type === 'sniper') return G.enemies.spawn('sniper', 0, { at: this.farSpot('sniper', Math.min(32 * k, top - 8), Math.min(46, top)) });
    if (type === 'artillery') return G.enemies.spawn('artillery', 0, { at: this.farSpot('artillery', Math.min(28 * k, top - 10), Math.min(44, top - 1)) });
    if (G.events.wantsPod(type)) { G.events.queuePod(type); return null; }                                    // CÁPSULAS: llegan del cielo
    if (G.events.cur === 'blitz') { const e = G.enemies.spawn(type, this.pickGate(), { weak: true, quiet: Math.random() < 0.6 }); if (e) e.blitz = true; return e; }   // 5.4: marcadas, así al final solo se van las del enjambre
    return G.enemies.spawn(type, this.pickGate(), { elite: this.eliteFor(type) });
  }

  // rayo al azar cerca del jugador: círculo de aviso y, 1.2 s después, la descarga (daña a todos dentro, máquinas incluidas)
  stormTick(dt) {
    const G = this.G; this.stormT = (this.stormT === undefined ? 4 : this.stormT) - dt; if (this.stormT > 0) return; this.stormT = R.range(3.2, 5.5);
    const a = R.range(0, Math.PI * 2), r = R.range(0, 7), x = G.head.x + Math.cos(a) * r, z = G.head.z + Math.sin(a) * r; if (Math.hypot(x, z) > CFG.ARENA_R - 2) return;
    G.fx.mark(x, z, 1.8, 1.2, [0.55, 0.85, 1]); G.audio.play('charge', { dur: 1.1, vol: 0.45, pitch: 1.7 });
    G.enemies.delayed.push({ t: 1.2, fn: () => { if (G.state !== 'playing') return; const p = { x, y: 0.3, z }; G.fx.beam(x, 40, z, x, 0.05, z, 0.22, [0.6, 0.9, 1], 0.28, 1); G.fx.flare(p, 5, [0.7, 0.9, 1], 0.2, 3); G.audio.play('strike', { vol: 0.9 });
      const ps = G.srcE; G.srcE = { type: 'storm', label: 'Rayo de la tormenta' }; G.physics.explode(p, 1.8, 28, { big: false, playerScale: 0.45 }); G.srcE = ps; } });
  }
  update(dt) {
    const G = this.G; if (G.state !== 'playing' || !G.player.alive) return;
    if (this.phase === 'intro') { this.t -= dt; if (this.t <= 0) { this.phase = 'fight'; this.spawnT = 0.2; } return; }
    if (this.phase === 'fight' && G.mods && G.mods.has('storm')) this.stormTick(dt);                     // 5.3: modificador TORMENTA ELÉCTRICA
    if (this.phase === 'fight') {
      const n = G.wave, blitz = G.events.cur === 'blitz', cap = blitz ? 22 : Math.min(CFG.MAX_ENEMIES, 5 + 2 * n), interval = blitz ? 0.26 : Math.max(0.5, 1.9 - 0.1 * n);
      this.spawnT -= dt;
      if (this.queue.length && this.spawnT <= 0 && G.enemies.list.length < cap && (this.queue[0] !== 'boss' || G.enemies.bossesReady)) { const was = this.queue.shift(); this.spawnOne(was); this.spawnT = this.queue[0] === 'boss' ? (was === 'boss' ? 4.2 : 0.2) : interval * R.range(0.7, 1.2); }
      if (!this.queue.length && !G.enemies.list.length && !G.events.pending()) this.clear();
      this.lastStand(dt);
    } else if (this.phase === 'clear') {
      this.t -= dt; if (this.t <= 0) { this.phase = 'idle'; if (this.finished) G.victory(); else if (G.story && G.story.active) G.story.onStepClear(); else G.openUpgrade(); }
    }
  }

  // Fase final: si quedan pocos enemigos y pasa el tiempo sin bajas, se revelan (radar + balizas); si aun así sigue, se sobrecargan.
  lastStand(dt) {
    const G = this.G, L = G.enemies.list;
    if (this.queue.length || !L.length || L.length > 3 || L.some((e) => e.type === 'boss' || e.mini)) { this.lull = 0; this.revealed = false; this.k0 = G.score.kills; for (const e of L) e.marked = false; return; }
    if (G.score.kills !== this.k0) { this.k0 = G.score.kills; this.lull = 0; this.revealed = false; for (const e of L) e.marked = false; }
    this.lull += dt;
    if (this.lull > 14 && !this.revealed) { this.revealed = true; for (const e of L) e.marked = true; G.ui.toast(L.length > 1 ? 'QUEDAN ' + L.length + ' ENEMIGOS' : 'QUEDA 1 ENEMIGO', 2.0, 'Búscalos en el radar · siguen las balizas'); G.audio.play('wave', { vol: 0.5 }); }
    if (this.revealed) {
      this.beaconT -= dt; if (this.beaconT <= 0) { this.beaconT = 0.35; for (const e of L) { const p = e.group.position; G.fx.flare({ x: p.x, y: p.y + 5.5, z: p.z }, 2.6, [1, 0.85, 0.3], 0.5, 3); G.fx.flare({ x: p.x, y: p.y + 3.2, z: p.z }, 1.6, [1, 0.7, 0.2], 0.5, 3); } }
    }
    if (this.lull > 45) { this.lull = 0; for (const e of [...L]) G.enemies.kill(e, { kind: 'chain' }, e.center(new THREE.Vector3())); }
  }

  clear() {
    const G = this.G, n = G.wave; this.phase = 'clear'; this.t = 2.0; G.pickups.vacuum(); this.finished = G.story && G.story.active ? false : G.rush ? this.rushI >= RUSH.length : n >= FINAL_WAVE && !G.endless;
    const perfect = G.player.stats.dmgTaken === this.dmg0, base = 250 * n;
    G.score.add(base, null, '', true); if (perfect) G.score.add(500, null, '', true); G.progress.onWaveClear(n, perfect);
    G.player.heal(G.rush ? 45 : n > FINAL_WAVE ? 30 : 20); G.audio.play('clear'); G.audio.setMusic('calm', 2.0);   // 112 · más curación entre oleadas largas
    if (G.rush) { G.voice.say(this.finished ? 'Todos los jefes derrotados' : 'Jefe derrotado'); G.ui.toast(this.finished ? '¡LOS 8 JEFES DERROTADOS!' : 'JEFE ' + this.rushI + ' / ' + RUSH.length + ' DERROTADO', 2.4, 'Tiempo ' + fmtT(G.rushT) + (perfect ? ' · SIN DAÑO +500' : '')); }
    else if (G.story && G.story.active) { G.voice.say(this.bossWave ? 'Jefe derrotado' : 'Misión cumplida'); G.ui.toast(this.bossWave ? 'JEFE DERROTADO' : 'MISIÓN CUMPLIDA', 2.2, '+' + base + ' pts' + (perfect ? ' · SIN DAÑO +500' : '')); }
    else { G.voice.say(this.finished ? 'Zona asegurada' : perfect ? 'Oleada superada sin daño' : 'Oleada superada');
      G.ui.toast(this.finished ? '¡ZONA ASEGURADA!' : 'OLEADA ' + n + ' SUPERADA', 2.2, '+' + base + ' pts' + (perfect ? ' · SIN DAÑO +500' : '')); }
    if (this.bossWave) G.player.addShield(30);
    G.events.end(); if (G.defenses) G.defenses.waveDone();
  }

  onGone() { /* el conteo se calcula en update() */ }
}
