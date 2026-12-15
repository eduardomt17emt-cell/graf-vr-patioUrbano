// stats.js — estadísticas de cada partida para la pantalla final (precisión por arma, daño hecho y recibido, bajas por tipo,
// combo máximo, tiempo contra cada jefe y "dato curioso") y la mejor partida guardada en el navegador.
import { ENEMY_NAMES, BOSS_NAMES } from './waves.js';
import { MINI_TITLES } from './minis.js';
import { fmt } from './hudutil.js';

const BEST = 'patioUrbanoVR_mejorPartida';
export const WEAPON_NAMES = { pistol: 'Pistola', sword: 'Espada de energía', bow: 'Arco de energía', shotgun: 'Escopeta', rifle: 'Rifle', launcher: 'Lanzagranadas', ray: 'Arma de rayos', disc: 'Lanzadiscos', flamer: 'Lanzallamas', sniper: 'Rifle de precisión', turret: 'Torretas' };
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();
const NAMED = new Set([...Object.values(BOSS_NAMES), ...MINI_TITLES].map(cap));                    // jefes y mini jefes (con nombre propio)
// nombre legible de quien hizo daño (enemigo, jefe o el entorno)
export function srcName(src) {
  if (!src) return 'Explosiones';
  if (src.type === 'boss') return cap(src.title || 'Jefe');
  if (src.label) return src.label;
  return ENEMY_NAMES[src.type] || 'Entorno';
}
export const mmss = (t) => { t = Math.max(0, Math.round(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

export class RunStats {
  constructor(G) { this.G = G; this.best = null; try { this.best = JSON.parse(localStorage.getItem(BEST) || 'null'); } catch (e) { /* sin almacenamiento */ } this.reset(); }
  reset() { this.w = {}; this.dealt = 0; this.taken = 0; this.takenBy = {}; this.killsBy = {}; this.bosses = []; this.crits = 0; this.elites = 0; this.cars = 0; this._boss = new Map(); }
  ws(id) { return this.w[id] || (this.w[id] = { shots: 0, hits: 0, kills: 0, dmg: 0 }); }
  shot(id, n = 1) { if (id) this.ws(id).shots += n; }
  hit(id) { if (id) this.ws(id).hits++; }
  dealtDmg(id, d) { if (!(d > 0)) return; this.dealt += d; if (WEAPON_NAMES[id]) this.ws(id).dmg += d; }
  kill(e, id) { const k = e.type === 'boss' || e.mini ? cap(e.title || 'Jefe') : (ENEMY_NAMES[e.type] || e.type); this.killsBy[k] = (this.killsBy[k] || 0) + 1; if (WEAPON_NAMES[id]) this.ws(id).kills++; if (e.elite) this.elites++; }
  takenDmg(d, src) { if (!(d > 0)) return; this.taken += d; const n = srcName(src); this.takenBy[n] = (this.takenBy[n] || 0) + d; }
  bossFight(e) { if (!this._boss.has(e)) this._boss.set(e, this.G.rtime); }
  bossDown(e) { const t0 = this._boss.get(e); if (t0 === undefined) return; this._boss.delete(e); this.bosses.push({ name: cap(e.title || 'Jefe'), wave: this.G.wave, t: this.G.rtime - t0 }); }
  accuracy(id) { const s = this.w[id]; return s && s.shots ? Math.round(100 * Math.min(1, s.hits / s.shots)) : 0; }
  deadliest() { let best = null, v = 0; for (const [k, d] of Object.entries(this.takenBy)) if (d > v) { v = d; best = k; } return best ? [best, v] : null; }
  // copia para "continuar desde la oleada" (la partida vuelve al estado de ese momento)
  snapshot() { const { G, _boss, best, ...rest } = this; return JSON.parse(JSON.stringify(rest)); }
  restore(s) { if (!s) return; Object.assign(this, JSON.parse(JSON.stringify(s))); this._boss = new Map(); }

  // líneas de la pantalla de estadísticas
  lines(playTime) {
    const L = [], acc = Object.keys(WEAPON_NAMES).filter((id) => this.w[id] && this.w[id].shots).map((id) => WEAPON_NAMES[id] + ' ' + this.accuracy(id) + '%');
    L.push('Precisión: ' + (acc.length ? acc.join(' · ') : 'sin disparos'));
    L.push('Daño hecho ' + fmt(this.dealt) + ' · recibido ' + fmt(this.taken) + ' · tiempo ' + mmss(playTime));
    const kb = Object.entries(this.killsBy).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n);
    if (kb.length) L.push('Bajas: ' + kb.join(' · '));
    const wk = Object.keys(WEAPON_NAMES).filter((id) => this.w[id] && this.w[id].kills).map((id) => WEAPON_NAMES[id] + ' ' + this.w[id].kills);
    if (wk.length) L.push('Bajas por arma: ' + wk.join(' · '));
    if (this.bosses.length) L.push('Jefes: ' + this.bosses.map((b) => b.name + ' ' + mmss(b.t)).join(' · '));
    const d = this.deadliest(); if (d) L.push('Dato curioso: ' + (d[0] === 'Explosiones' || d[0] === 'Entorno' ? 'las explosiones te hicieron más daño' : (NAMED.has(d[0]) ? d[0] + ' fue quien más daño te hizo' : 'el enemigo que más daño te hizo fue: ' + d[0])) + ' (' + fmt(d[1]) + ')');
    if (this.elites) L.push('Élites eliminados: ' + this.elites + (this.cars ? ' · autos destruidos: ' + this.cars : ''));
    else if (this.cars) L.push('Autos destruidos: ' + this.cars);
    return L;
  }
  // guarda la mejor partida (por puntaje). Devuelve true si es la nueva mejor.
  commitBest(sum) {
    if (this.best && this.best.score >= sum.score) return false;
    this.best = sum; try { localStorage.setItem(BEST, JSON.stringify(sum)); } catch (e) { /* sin almacenamiento */ } return true;
  }
}
