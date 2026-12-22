// elites.js — enemigos ÉLITE (desde la oleada 8): un enemigo común con aura de color, anillo en el piso y una habilidad extra.
//   BLINDADO (escudo extra) · VELOZ (todo más rápido) · EXPLOSIVO (estalla al morir) · REGENERADOR (se cura) · VAMPÍRICO (se cura al herirte)
// Máximo 2 a la vez; sueltan el doble de chatarra y dan el doble de puntos.
import * as THREE from 'three';
import { R } from './util.js';

export const ELITES = {
  armored: { name: 'BLINDADO', col: [0.35, 0.65, 1], desc: 'tiene un escudo extra: rómpelo primero' },
  swift: { name: 'VELOZ', col: [1, 0.9, 0.25], desc: 'se mueve y ataca más rápido' },
  volatile: { name: 'EXPLOSIVO', col: [1, 0.42, 0.12], desc: 'estalla al morir: ¡aléjate!' },
  regen: { name: 'REGENERADOR', col: [0.3, 1, 0.5], desc: 'se cura si dejas de dispararle' },
  vamp: { name: 'VAMPÍRICO', col: [0.95, 0.15, 0.45], desc: 'se cura cuando te hace daño' },
};
const ALLOWED = { medusa: ['armored', 'swift', 'regen', 'vamp'], mine: ['armored', 'swift'], brute: ['armored', 'swift', 'volatile', 'regen', 'vamp'], leaper: ['armored', 'swift', 'volatile', 'regen', 'vamp'], guardian: ['swift', 'volatile', 'regen', 'vamp'] };
export const MAX_ELITES = 2;

// ¿sale élite este enemigo? (probabilidad que crece con las oleadas)
export function rollElite(G, type) {
  const n = G.wave, kinds = ALLOWED[type]; if (!kinds || n < 8) return null;
  if (G.enemies.list.filter((e) => e.elite && !e.dead).length >= MAX_ELITES) return null;
  return Math.random() < Math.min(0.28, 0.09 + 0.012 * (n - 8)) ? R.pick(kinds) : null;
}

export function makeElite(G, e, kind) {
  const E = ELITES[kind]; if (!E) return; e.elite = kind; e.maxHp = e.hp = Math.round(e.maxHp * 1.7); e.score = Math.round(e.score * 2);
  if (kind === 'armored') e.eSh = e.eShMax = Math.round(e.maxHp * 0.6);
  if (kind === 'vamp') e.onDealt = (d) => { if (e.dead) return; e.heal(d * 1.5); G.fx.popup('+' + Math.round(d * 1.5), e.center(new THREE.Vector3()).add({ x: 0, y: 0.6, z: 0 }), '#ff5a8a', 0.8); };
  e.auraIdx = G.enemies.allocGlow();
  G.ui.hint('¡ÉLITE ' + E.name + '! ' + E.desc.charAt(0).toUpperCase() + E.desc.slice(1), 3.2); if (G.voice) G.voice.say('Enemigo élite', { key: 'elite', cool: 20 }); G.audio.play('charge', { vol: 0.5, pitch: 0.8, dur: 0.5 });
}

/* anillos en el piso bajo cada élite (una sola llamada de dibujo) */
export class EliteFX {
  constructor(G) {
    this.G = G; this.N = 6;
    const geo = new THREE.RingGeometry(0.82, 1.0, 48).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), this.N);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.setColorAt(0, new THREE.Color()); G.scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  update(list, t) {
    let n = 0; const M = this.G.enemies;
    for (const e of list) {
      if (!e.elite || e.dead || n >= this.N) continue; const E = ELITES[e.elite], P = e.group.position, r = (e.radius || 0.6) * 1.5 + 0.3, k = 0.85 + 0.15 * Math.sin(t * 5 + e.seed), c = E.col;
      this._e.set(0, t * 1.2, 0); this._q.setFromEuler(this._e); this._m.compose(this._p.set(P.x, 0.06, P.z), this._q, this._s.set(r * k, 1, r * k)); this.mesh.setMatrixAt(n, this._m); this.mesh.setColorAt(n, this._c.setRGB(c[0], c[1], c[2])); n++;
      if (e.auraIdx >= 0) { const cc = e.center(this._p), sh = e.eSh > 0; M.glow.set(e.auraIdx, cc.x, cc.y, cc.z, (e.radius || 0.6) * (sh ? 2.6 : 2.2) * k, sh ? 0.4 : c[0], sh ? 0.7 : c[1], sh ? 1 : c[2], sh ? 0.24 : 0.16, 0); }   // 5.2: aura más chica y tenue (tapaba al enemigo)
    }
    this.mesh.count = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
