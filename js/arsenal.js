// arsenal.js — las 5 armas (se desbloquean por oleada), sus modelos 3D y el TALLER: mejoras por arma pagadas con chatarra.
//   Pistola de plasma (base, sin munición) · Escopeta (oleada 3) · Rifle de ráfaga (6) · Lanzagranadas (10) · Arma de rayos (14)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

export const WEAPONS = [
  { id: 'pistol', name: 'PISTOLA DE PLASMA', short: 'PISTOLA', unlock: 1, rate: 0.13, heat: 7.5, dmg: 18, speed: 95, range: 90, spread: 0.0025, muzzle: [0, 0.034, -0.26],
    desc: 'Disparos de plasma rápidos y precisos. Munición infinita: solo se calienta.' },
  { id: 'shotgun', name: 'ESCOPETA', short: 'ESCOPETA', unlock: 3, rate: 0.62, heat: 20, dmg: 11, pellets: 8, spread: 0.065, speed: 115, range: 32, falloff: [8, 30, 0.3], ammoMax: 40, ammoStart: 24, ammoBox: 16, color: [1, 0.62, 0.22], muzzle: [0, 0.036, -0.4],
    desc: '8 perdigones en abanico: devastadora de cerca, débil de lejos.' },
  { id: 'rifle', name: 'RIFLE DE RÁFAGA', short: 'RIFLE', unlock: 6, rate: 0.42, burst: 3, burstGap: 0.065, heat: 3.6, dmg: 15, speed: 150, range: 110, spread: 0.0012, ammoMax: 180, ammoStart: 90, ammoBox: 60, color: [0.45, 1, 0.55], muzzle: [0, 0.036, -0.44],
    desc: '3 balas seguidas por disparo, muy precisas y veloces.' },
  { id: 'launcher', name: 'LANZAGRANADAS', short: 'GRANADAS', unlock: 10, rate: 0.85, heat: 26, dmg: 95, radius: 3.8, speed: 26, grav: 11, range: 80, spread: 0.004, ammoMax: 16, ammoStart: 8, ammoBox: 6, color: [1, 0.45, 0.15], muzzle: [0, 0.03, -0.36],
    desc: 'Granadas con arco que explotan al tocar algo: daño en área.' },
  { id: 'ray', name: 'ARMA DE RAYOS', short: 'RAYOS', unlock: 14, rate: 0.09, heat: 4.2, dmg: 10, chain: 3, chainR: 7, chainK: 0.6, range: 40, ammoMax: 300, ammoStart: 150, ammoBox: 100, color: [0.55, 0.85, 1], muzzle: [0, 0.034, -0.32],
    desc: 'Rayo instantáneo continuo que salta a 3 enemigos cercanos.' },
];
export const WBY = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const WIDS = WEAPONS.map((w) => w.id);

/* ───── TALLER: 5 mejoras por arma, hasta nivel 5 ───── */
export const COSTS = [30, 55, 90, 140, 200];
export const WORKSHOP = ['dmg', 'rate', 'speed', 'pierce', 'special'];
// nombre y descripción de cada mejora según el arma (algunas cambian: en las granadas la penetración es el radio, en el rayo la velocidad es el alcance)
export function shopInfo(id, k) {
  const T = {
    dmg: ['Daño', '+15% de daño por nivel.'], rate: ['Cadencia', '+10% de velocidad de disparo por nivel.'], speed: ['Velocidad', '+15% de velocidad del proyectil por nivel.'], pierce: ['Penetración', 'Atraviesa a un enemigo más por nivel.'],
  };
  if (id === 'launcher' && k === 'pierce') return ['Radio', '+10% de radio de explosión por nivel.'];
  if (id === 'launcher' && k === 'speed') return ['Velocidad', '+15% de velocidad de la granada (arco más plano).'];
  if (id === 'ray' && k === 'speed') return ['Alcance', '+15% de alcance del rayo por nivel.'];
  if (id === 'ray' && k === 'pierce') return ['Cadena', 'El rayo salta a un enemigo más por nivel.'];
  if (k === 'special') return {
    pistol: ['Disparo cargado', 'Cada pocos tiros, uno cargado (×2.5 y explosión). Más seguido por nivel.'],
    shotgun: ['Perdigones incendiarios', 'Cada perdigón puede prender fuego (20% por nivel).'],
    rifle: ['Ráfaga extendida', '+1 bala por ráfaga en los niveles 1, 3 y 5.'],
    launcher: ['Racimo', 'Cada explosión suelta mini bombas (1 por nivel).'],
    ray: ['Sobrecarga', 'Probabilidad de aturdir al enemigo (15% por nivel).'],
  }[id];
  return T[k];
}

/* ───── modelos (geometría fusionada con la paleta: 1 material para todo) ───── */
function build(parts) {
  const P = parts.map(([geo, pal, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => { let g = geo.clone(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); TX.paint(g, pal); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
  return mergeGeometries(P, false);
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s), Tz = (r, t) => new THREE.TorusGeometry(r, t, 6, 14), HP = Math.PI / 2;
const GRIP = [[B(0.04, 0.115, 0.056), 'rubber', 0, -0.048, 0.035, 0.2]];
export function weaponGeometries() {
  return {
    pistol: build([[B(0.046, 0.066, 0.21), 'metalMid', 0, 0.03, -0.05], [B(0.05, 0.02, 0.2), 'metalDark', 0, 0.066, -0.05], [B(0.02, 0.014, 0.13), 'metalLight', 0, 0.081, -0.05], [C(0.0175, 0.0175, 0.1), 'metalDark', 0, 0.034, -0.2, HP],
      [Tz(0.021, 0.0045), 'neon', 0, 0.034, -0.215], ...GRIP, [B(0.005, 0.045, 0.11), 'orange', 0.0255, 0.03, -0.05], [B(0.005, 0.045, 0.11), 'orange', -0.0255, 0.03, -0.05], [B(0.012, 0.012, 0.012), 'metalLight', 0, 0.093, -0.14]]),
    shotgun: build([[B(0.056, 0.07, 0.2), 'metalDark', 0, 0.03, -0.04], [C(0.0165, 0.0165, 0.34), 'metalMid', 0.0175, 0.036, -0.23, HP], [C(0.0165, 0.0165, 0.34), 'metalMid', -0.0175, 0.036, -0.23, HP],
      [B(0.05, 0.034, 0.14), 'wood', 0, 0.002, -0.24], [B(0.066, 0.012, 0.03), 'orange', 0, 0.06, -0.38], [B(0.06, 0.02, 0.06), 'orange', 0, 0.072, -0.02], ...GRIP, [Tz(0.019, 0.004), 'hot', 0.0175, 0.036, -0.4], [Tz(0.019, 0.004), 'hot', -0.0175, 0.036, -0.4]]),
    rifle: build([[B(0.042, 0.062, 0.32), 'metalMid', 0, 0.03, -0.1], [C(0.012, 0.012, 0.18), 'metalDark', 0, 0.036, -0.34, HP], [C(0.017, 0.017, 0.04), 'metalLight', 0, 0.036, -0.43, HP],
      [C(0.016, 0.016, 0.12), 'metalDark', 0, 0.09, -0.1, HP], [C(0.017, 0.017, 0.012), 'lime', 0, 0.09, -0.165, HP], [B(0.03, 0.07, 0.04), 'metalDark', 0, -0.03, -0.14], [B(0.046, 0.012, 0.24), 'green', 0, 0.063, -0.12], ...GRIP]),
    launcher: build([[B(0.05, 0.06, 0.18), 'metalDark', 0, 0.02, -0.03], [C(0.05, 0.05, 0.11, 10), 'metalMid', 0, 0.03, -0.1, HP], ...[0, 1, 2, 3, 4, 5].map((k) => [C(0.012, 0.012, 0.112, 6), 'orange', Math.cos(k * 1.047) * 0.035, 0.03 + Math.sin(k * 1.047) * 0.035, -0.1, HP]),
      [C(0.032, 0.034, 0.24), 'metalMid', 0, 0.03, -0.24, HP], [Tz(0.036, 0.007), 'hot', 0, 0.03, -0.36], [B(0.07, 0.016, 0.05), 'yellow', 0, 0.072, -0.2], ...GRIP]),
    ray: build([[B(0.044, 0.064, 0.18), 'metalDark', 0, 0.03, -0.03], [C(0.014, 0.014, 0.22), 'metalLight', 0, 0.034, -0.2, HP], ...[0, 1, 2].map((k) => [Tz(0.028 - k * 0.003, 0.006), 'neon', 0, 0.034, -0.14 - k * 0.055]),
      [new THREE.SphereGeometry(0.022, 10, 8), 'eyeCyan', 0, 0.034, -0.31], [B(0.03, 0.04, 0.06), 'blue', 0, 0.075, -0.02], [C(0.006, 0.006, 0.05, 5), 'neon', 0.02, 0.09, -0.02], ...GRIP]),
  };
}
// granada en vuelo
export function grenadeGeometry() { return build([[new THREE.SphereGeometry(0.06, 10, 8), 'metalDark'], [Tz(0.062, 0.012), 'hot', 0, 0, 0, HP], [C(0.016, 0.016, 0.05, 6), 'yellow', 0, 0.06, 0]]); }
