// missions.js — misiones diarias: 3 por día, elegidas con la fecha como semilla (todos ven las mismas ese día).
// El avance se suma entre partidas del mismo día y se guarda en el navegador. Cada misión cumplida da +1000 puntos
// en la partida en curso; las 3 del día desbloquean el logro "Día redondo". En el modo demostración no cuentan.
import { ARENAS, ARENA } from './config.js';
import { seeded } from './util.js';

const KEY = 'patioUrbanoVR_misiones';
const TYPES = [['medusa', 'medusas', 25], ['brute', 'colosos', 10], ['mine', 'minas rodantes', 14], ['turret', 'torretas', 8], ['leaper', 'saltarines', 8], ['guardian', 'guardianes', 6]];
const WEAP = [['shotgun', 'la escopeta', 30], ['rifle', 'el rifle de ráfaga', 30], ['launcher', 'el lanzagranadas', 20], ['sword', 'la espada de energía', 20], ['bow', 'el arco de energía', 15], ['disc', 'el lanzadiscos', 25], ['flamer', 'el lanzallamas', 25]];
// plantillas: make(rng) -> { n, k?, text } · on[evento](datos, misión) -> cuánto suma (o el valor, si mode es 'max')
const POOL = [
  { id: 'kills', make: (r) => { const n = [60, 90, 130][Math.floor(r() * 3)]; return { n, text: 'Derrota a ' + n + ' enemigos' }; }, on: { kill: () => 1 } },
  { id: 'type', make: (r) => { const t = TYPES[Math.floor(r() * TYPES.length)]; return { n: t[2], k: t[0], text: 'Derrota a ' + t[2] + ' ' + t[1] }; }, on: { kill: (d, m) => (d.e.type === m.k ? 1 : 0) } },
  { id: 'crits', make: (r) => { const n = [25, 40][Math.floor(r() * 2)]; return { n, text: 'Haz ' + n + ' disparos críticos' }; }, on: { crit: () => 1 } },
  { id: 'wave', mode: 'max', make: (r) => { const n = [8, 10, 12][Math.floor(r() * 3)]; return { n, text: 'Supera la oleada ' + n }; }, on: { wave: (d) => d.n } },
  { id: 'arena', mode: 'max', make: (r) => { const a = ARENAS[Math.floor(r() * ARENAS.length)]; return { n: 6, k: a.id, text: 'Supera la oleada 6 en ' + ({ patio: 'el Patio', azotea: 'la Azotea', estacionamiento: 'el Estacionamiento', tianguis: 'el Tianguis', ferroviario: 'el Patio ferroviario', subestacion: 'la Subestación' }[a.id] || a.name) }; }, on: { wave: (d, m) => (ARENA.id === m.k ? d.n : 0) } },
  { id: 'cars', make: (r) => { const n = [3, 5][Math.floor(r() * 2)]; return { n, text: 'Destruye ' + n + ' autos' }; }, on: { car: () => 1 } },
  { id: 'thrown', make: () => ({ n: 5, text: 'Elimina a 5 enemigos con objetos lanzados' }), on: { kill: (d) => (d.info && d.info.kind === 'prop' ? 1 : 0) } },
  { id: 'boss', make: () => ({ n: 1, text: 'Derrota a un jefe' }), on: { kill: (d) => (d.e.type === 'boss' ? 1 : 0) } },
  { id: 'combo', mode: 'max', make: (r) => { const n = [4, 5][Math.floor(r() * 2)]; return { n, text: 'Llega a un combo ×' + n }; }, on: { combo: (d) => d.mult } },
  { id: 'weapon', make: (r) => { const w = WEAP[Math.floor(r() * WEAP.length)]; return { n: w[2], k: w[0], text: 'Derrota a ' + w[2] + ' enemigos con ' + w[1] }; }, on: { kill: (d, m) => (d.wid === m.k ? 1 : 0) } },
  { id: 'perfect', make: () => ({ n: 2, text: 'Supera 2 oleadas sin recibir daño' }), on: { wave: (d) => (d.perfect ? 1 : 0) } },
  { id: 'elites', make: () => ({ n: 3, text: 'Derrota a 3 enemigos élite' }), on: { kill: (d) => (d.e.elite ? 1 : 0) } },
  { id: 'mini', make: () => ({ n: 1, text: 'Derrota a un mini jefe' }), on: { mini: () => 1 } },
  { id: 'pulse', make: () => ({ n: 4, text: 'Usa el PULSO 4 veces' }), on: { pulse: () => 1 } },
];
const BY = Object.fromEntries(POOL.map((p) => [p.id, p]));
export const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export class Missions {
  constructor(G) { this.G = G; this.load(); }
  load() {
    const day = today(); let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* sin almacenamiento */ }
    if (s && s.day === day && Array.isArray(s.list) && s.list.length === 3 && s.list.every((m) => BY[m.id])) { this.day = day; this.list = s.list; this.allDone = !!s.allDone; return; }
    let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const r = seeded(h || 7), ids = POOL.map((p) => p.id), pick = [];
    while (pick.length < 3) { const id = ids.splice(Math.floor(r() * ids.length), 1)[0]; if (id === 'arena' && pick.includes('wave')) continue; pick.push(id); }
    this.day = day; this.allDone = false; this.list = pick.map((id) => ({ id, ...BY[id].make(r), p: 0, done: false })); this.save();
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ day: this.day, list: this.list, allDone: this.allDone })); } catch (e) { /* sin almacenamiento */ } }
  get count() { return this.list.filter((m) => m.done).length; }
  // eventos del juego: kill {e, info, wid} · crit · combo {mult} · wave {n, perfect} · car · mini · pulse
  ev(type, d = {}) {
    const G = this.G; if (G.demo) return; if (this.day !== today()) this.load();      // cambió el día a media partida
    let changed = false;
    for (const m of this.list) {
      if (m.done) continue; const T = BY[m.id], f = T.on[type]; if (!f) continue; const v = f(d, m) || 0; if (!v) continue;
      const p0 = m.p; m.p = T.mode === 'max' ? Math.max(m.p, v) : m.p + v; if (m.p === p0) continue; changed = true;
      if (m.p >= m.n) { m.p = m.n; m.done = true; this.complete(m); }
    }
    if (changed) this.save();
  }
  complete(m) {
    const G = this.G; G.ui.toast('MISIÓN CUMPLIDA', 2.4, m.text + ' · +1000 pts'); G.audio.play('pickup', { vol: 1 }); if (G.voice) G.voice.say('Misión cumplida', { key: 'mision', cool: 3 });
    if (G.state === 'playing' || G.state === 'upgrade') G.score.add(1000, null, '', true);
    if (!this.allDone && this.list.every((q) => q.done)) { this.allDone = true; G.progress.unlock('daily'); }
  }
  rows() { return this.list.map((m) => [m.done ? '✓' : '•', m.text, m.done ? 'LISTA' : Math.floor(m.p) + ' / ' + m.n]); }
}
