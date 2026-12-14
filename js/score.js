// score.js — puntaje, combo (multiplicador por racha), récord guardado en el navegador y rango final.
import * as THREE from 'three';
import { clamp } from './util.js';

const KEY = 'patioUrbanoVR_record';
const _p = new THREE.Vector3();

export class Score {
  constructor(G) {
    this.G = G; this.best = 0; this.bestWave = 0; this.bestInf = 0;
    try { const r = JSON.parse(localStorage.getItem(KEY) || '{}'); this.best = r.best | 0; this.bestWave = r.wave | 0; this.bestInf = r.inf | 0; } catch (e) { /* sin almacenamiento */ }
    this.reset();
  }
  reset() { this.value = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.kills = 0; this.headshots = 0; this.thrown = 0; this.bonus = 0; }

  get mult() { return Math.min(5, 1 + Math.floor(this.combo / 3) * 0.5); }
  get comboFrac() { return clamp(this.comboT / (4.2 * this.G.perks.comboT), 0, 1); }

  // Suma puntos (con el multiplicador actual) y muestra el texto flotante en 3D
  add(n, pos, label = '', plain = false) {
    const pts = Math.round((plain ? n : n * this.mult) * (this.G.scoreMultE || 1) * (this.G.modMult || 1)); this.value += pts;          // en el modo infinito los puntos valen más cada oleada
    if (pos) this.G.fx.popup((label ? label + ' ' : '') + '+' + pts, _p.copy(pos).add({ x: 0, y: 0.4, z: 0 }), '#ffe36a', 0.8);
    return pts;
  }

  kill(e, pos, info = {}, head = false) {
    const G = this.G; this.kills++; this.combo++; this.comboT = 4.2 * G.perks.comboT; this.maxCombo = Math.max(this.maxCombo, this.combo);
    let base = e.score * G.perks.scoreMult, label = '';
    if (head) { base *= 1.3; label = 'PRECISO'; this.headshots++; }
    if (info.kind === 'prop') { base *= 1.5; label = 'LANZADO'; this.thrown++; G.player.stats.thrownKills++; }
    else if (info.kind === 'explosion') { base *= 1.25; label = 'BOOM'; }
    else if (info.kind === 'chain') { label = 'CADENA'; }
    if (e.type === 'boss') label = '¡' + (e.title || 'JEFE') + ' ABATIDO!';
    this.add(base, pos, label); G.progress.onCombo(this);
    if (this.combo > 0 && this.combo % 3 === 0) G.audio.play('ui', { vol: 0.6, pitch: 1 + Math.min(this.combo, 15) * 0.05 });
  }

  update(dt) { if (this.combo > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.comboT = 0; } } }

  rank(victory = false) {
    const v = this.value * (victory ? 1.15 : 1);
    return v >= 70000 ? 'S' : v >= 45000 ? 'A' : v >= 24000 ? 'B' : v >= 10000 ? 'C' : 'D';
  }

  // Guarda el récord (solo si lo supera). Devuelve true si es nuevo récord.
  commit(wave) {
    const rec = this.value > this.best; if (rec) this.best = this.value; if (wave > this.bestWave) this.bestWave = wave; if (this.G.endless && wave > this.bestInf) this.bestInf = wave;     // mejor oleada del modo infinito, aparte
    try { localStorage.setItem(KEY, JSON.stringify({ best: this.best, wave: this.bestWave, inf: this.bestInf })); } catch (e) { /* sin almacenamiento */ }
    return rec;
  }
}
