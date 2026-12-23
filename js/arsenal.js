// arsenal.js — las armas (se desbloquean por oleada), sus modelos 3D y el TALLER: mejoras por arma pagadas con chatarra.
//   Pistola de plasma (base, sin munición) · Espada de energía (2) · Escopeta (3) · Lanzadiscos (5) · Rifle de ráfaga (6)
//   · Arco de energía (8) · Lanzagranadas (10) · Lanzallamas (12) · Arma de rayos (14)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

export const WEAPONS = [
  { id: 'pistol', name: 'PISTOLA DE PLASMA', short: 'PISTOLA', tag: 'PIS', unlock: 1, rate: 0.13, heat: 7.5, dmg: 18, speed: 95, range: 90, spread: 0.0025, muzzle: [0, 0.034, -0.26],
    desc: 'Disparos de plasma rápidos y precisos. Munición infinita: solo se calienta.' },
  { id: 'sword', name: 'ESPADA DE ENERGÍA', short: 'ESPADA', tag: 'ESP', melee: true, unlock: 2, rate: 0.45, heat: 0, dmg: 42, range: 2.7, color: [1, 0.3, 0.42], muzzle: [0, 0.03, -0.12],
    desc: 'Corta moviendo el brazo de verdad: más rápido, más daño. Desvía las esferas enemigas de regreso. Sin munición.' },
  { id: 'shotgun', name: 'ESCOPETA', short: 'ESCOPETA', tag: 'ESC', unlock: 3, rate: 0.62, heat: 20, dmg: 11, pellets: 8, spread: 0.065, speed: 115, range: 32, falloff: [8, 30, 0.3], ammoMax: 40, ammoStart: 24, ammoBox: 16, color: [1, 0.62, 0.22], muzzle: [0, 0.036, -0.4],
    desc: '8 perdigones en abanico: devastadora de cerca, débil de lejos.' },
  { id: 'disc', name: 'LANZADISCOS', short: 'DISCOS', tag: 'DIS', unlock: 5, rate: 0.5, heat: 11, dmg: 34, speed: 34, range: 95, bounce: 3, home: 0, ammoMax: 36, ammoStart: 18, ammoBox: 12, color: [0.3, 1, 0.82], muzzle: [0, 0.03, -0.3],
    desc: 'Discos que rebotan en paredes y piso y, al pegarle a un enemigo, saltan hacia el siguiente.' },
  { id: 'rifle', name: 'RIFLE DE RÁFAGA', short: 'RIFLE', tag: 'RIF', unlock: 6, rate: 0.42, burst: 3, burstGap: 0.065, heat: 3.6, dmg: 15, speed: 150, range: 110, spread: 0.0012, ammoMax: 180, ammoStart: 90, ammoBox: 60, color: [0.45, 1, 0.55], muzzle: [0, 0.036, -0.44],
    desc: '3 balas seguidas por disparo, muy precisas y veloces.' },
  { id: 'bow', name: 'ARCO DE ENERGÍA', short: 'ARCO', tag: 'ARC', unlock: 8, rate: 0.3, heat: 0, dmg: 70, speed: 105, grav: 7, range: 140, color: [0.75, 0.5, 1], muzzle: [0, 0, 0],
    desc: 'Tensa la cuerda con la otra mano (VR) o mantén el gatillo (PC) y suelta: más tensión, más daño. Sin munición.' },
  { id: 'launcher', name: 'LANZAGRANADAS', short: 'GRANADAS', tag: 'GRA', unlock: 10, rate: 0.85, heat: 26, dmg: 95, radius: 3.8, speed: 26, grav: 11, range: 80, spread: 0.004, ammoMax: 16, ammoStart: 8, ammoBox: 6, color: [1, 0.45, 0.15], muzzle: [0, 0.03, -0.36],
    desc: 'Granadas con arco que explotan al tocar algo: daño en área.' },
  { id: 'flamer', name: 'LANZALLAMAS', short: 'LLAMAS', tag: 'LLA', unlock: 12, rate: 0.05, heat: 1.3, dmg: 5, range: 8.5, cone: 0.3, burnDps: 10, ammoMax: 500, ammoStart: 250, ammoBox: 160, color: [1, 0.55, 0.15], muzzle: [0, 0.03, -0.36],
    desc: 'Chorro de fuego continuo de corto alcance: quema a todos los del cono y los deja ardiendo. Prende los barriles.' },
  { id: 'ray', name: 'ARMA DE RAYOS', short: 'RAYOS', tag: 'RAY', unlock: 14, rate: 0.09, heat: 4.2, dmg: 10, chain: 3, chainR: 7, chainK: 0.6, range: 40, ammoMax: 300, ammoStart: 150, ammoBox: 100, color: [0.55, 0.85, 1], muzzle: [0, 0.034, -0.32],
    desc: 'Rayo instantáneo continuo que salta a 3 enemigos cercanos.' },
  { id: 'sniper', name: 'RIFLE DE PRECISIÓN', short: 'PRECISIÓN', tag: 'PRE', unlock: 16, rate: 1.1, heat: 34, dmg: 150, speed: 420, range: 220, spread: 0, ammoMax: 24, ammoStart: 12, ammoBox: 6, color: [1, 0.25, 0.3], muzzle: [0, 0.04, -0.6],
    desc: 'Un tiro lento que atraviesa a varios enemigos. Mira con zoom: clic derecho o C en PC, la lente del arma en VR, mantén la mira en el teléfono.' },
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
  if (id === 'sword' && k === 'rate') return ['Rapidez', '+10% de rapidez entre cortes por nivel.'];
  if (id === 'sword' && k === 'speed') return ['Alcance', '+10% de largo de la hoja por nivel.'];
  if (id === 'sword' && k === 'pierce') return ['Reflejo', '+40% de daño de las esferas que desvías por nivel.'];
  if (id === 'bow' && k === 'rate') return ['Tensado', 'Tensa la cuerda un 10% más rápido por nivel (PC y teléfono).'];
  if (id === 'bow' && k === 'speed') return ['Fuerza', '+15% de velocidad de la flecha (vuela más recta).'];
  if (id === 'disc' && k === 'pierce') return ['Rebotes', 'El disco rebota una vez más por nivel.'];
  if (id === 'flamer' && k === 'speed') return ['Alcance', '+12% de largo de la llama por nivel.'];
  if (id === 'flamer' && k === 'pierce') return ['Abanico', '+12% de ancho del cono de fuego por nivel.'];
  if (k === 'special') return {
    sword: ['Onda de corte', 'Los cortes muy rápidos lanzan una onda de energía (más fuerte por nivel).'],
    disc: ['Imán', 'El disco se curva hacia el enemigo más cercano (más fuerte por nivel).'],
    flamer: ['Napalm', 'El fuego quema más fuerte y más tiempo (+40% por nivel).'],
    bow: ['Flecha triple', 'Con la cuerda al máximo salen flechas extra en abanico (1 más en los niveles 1, 3 y 5).'],
    pistol: ['Disparo cargado', 'Cada pocos tiros, uno cargado (×2.5 y explosión). Más seguido por nivel.'],
    shotgun: ['Perdigones incendiarios', 'Cada perdigón puede prender fuego (20% por nivel).'],
    rifle: ['Ráfaga extendida', '+1 bala por ráfaga en los niveles 1, 3 y 5.'],
    launcher: ['Racimo', 'Cada explosión suelta mini bombas (1 por nivel).'],
    ray: ['Sobrecarga', 'Probabilidad de aturdir al enemigo (15% por nivel).'],
    sniper: ['Punta explosiva', 'Cada impacto estalla en un área pequeña (más grande por nivel).'],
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
    // 5.2: pistola con más detalle (armazón y corredera de dos tonos, estrías, mira, compensador con ranuras, guardamonte, gatillo y módulo láser)
    pistol: build([[B(0.044, 0.04, 0.2), 'metalDark', 0, 0.017, -0.05], [B(0.05, 0.034, 0.22), 'metalMid', 0, 0.054, -0.055],
      ...[0, 1, 2, 3, 4].map((k) => [B(0.052, 0.024, 0.0028), 'metalDark', 0, 0.056, 0.042 - k * 0.0075]),
      [B(0.003, 0.012, 0.042), 'black', 0.0252, 0.062, -0.035], [B(0.014, 0.005, 0.15), 'neon', 0, 0.0725, -0.07], [B(0.022, 0.004, 0.18), 'metalDark', 0, 0.0705, -0.06],
      [B(0.006, 0.012, 0.008), 'metalLight', 0, 0.078, -0.158], [B(0.008, 0.01, 0.008), 'metalLight', 0.011, 0.076, 0.036], [B(0.008, 0.01, 0.008), 'metalLight', -0.011, 0.076, 0.036],
      [B(0.003, 0.003, 0.002), 'lime', 0.011, 0.079, 0.0405], [B(0.003, 0.003, 0.002), 'lime', -0.011, 0.079, 0.0405], [B(0.003, 0.003, 0.002), 'lime', 0, 0.081, -0.162],
      [C(0.0165, 0.0165, 0.1), 'metalDark', 0, 0.034, -0.2, HP], [C(0.02, 0.02, 0.036, 10), 'metalMid', 0, 0.034, -0.235, HP],
      ...[0, 1, 2].map((k) => [B(0.026, 0.004, 0.005), 'black', 0, 0.0545, -0.224 - k * 0.011]), [Tz(0.0205, 0.0045), 'neon', 0, 0.034, -0.254],
      [B(0.028, 0.012, 0.08), 'metalDark', 0, 0.0, -0.125], [B(0.024, 0.02, 0.04), 'metalMid', 0, -0.012, -0.135], [new THREE.SphereGeometry(0.0055, 8, 6), 'eyeCyan', 0, -0.012, -0.156],
      [new THREE.TorusGeometry(0.021, 0.004, 6, 12, Math.PI), 'metalDark', 0, -0.003, -0.012, Math.PI, HP], [B(0.006, 0.02, 0.006), 'metalLight', 0, -0.008, -0.006, -0.25],
      [B(0.004, 0.008, 0.13), 'orange', 0.0242, 0.026, -0.06], [B(0.004, 0.008, 0.13), 'orange', -0.0242, 0.026, -0.06],
      ...GRIP, [B(0.044, 0.07, 0.034), 'metalDark', 0, -0.042, 0.03, 0.2], [B(0.046, 0.012, 0.062), 'metalMid', 0, -0.106, 0.047, 0.2]]),
    // 5.3: empuñadura con pomo, vendas, botón de encendido, rejillas del emisor y gemas en la guarda
    sword: build([[C(0.019, 0.021, 0.16), 'rubber', 0, -0.012, 0.03, HP - 0.35], ...[0, 1, 2, 3].map((k) => [Tz(0.0205, 0.0035), 'metalDark', 0, -0.035 + k * 0.016, 0.092 - k * 0.042, HP - 0.35]),
      [new THREE.SphereGeometry(0.024, 10, 8), 'metalLight', 0, -0.044, 0.105], [C(0.014, 0.014, 0.012, 8), 'hot', 0, -0.05, 0.123, HP - 0.35],
      [C(0.024, 0.024, 0.05), 'metalDark', 0, 0.022, -0.06, HP], [C(0.02, 0.026, 0.06), 'metalLight', 0, 0.026, -0.1, HP], ...[0, 1, 2].map((k) => [B(0.052, 0.004, 0.006), 'black', 0, 0.026, -0.082 - k * 0.012]),
      [B(0.11, 0.022, 0.03), 'metalMid', 0, 0.026, -0.045], [B(0.07, 0.008, 0.034), 'metalDark', 0, 0.04, -0.045], [Tz(0.024, 0.005), 'hot', 0, 0.026, -0.128],
      [B(0.012, 0.03, 0.03), 'orange', 0.056, 0.026, -0.045], [B(0.012, 0.03, 0.03), 'orange', -0.056, 0.026, -0.045], [new THREE.SphereGeometry(0.008, 8, 6), 'hot', 0.064, 0.026, -0.045], [new THREE.SphereGeometry(0.008, 8, 6), 'hot', -0.064, 0.026, -0.045],
      [B(0.012, 0.008, 0.016), 'eyeRed', 0, 0.044, -0.01], [B(0.022, 0.006, 0.03), 'metalMid', 0, 0.04, -0.012]]),
    // 5.3: arco con vendas en el agarre, apoyo de flecha, visor de pines, estabilizador y poleas en las puntas
    bow: build([[B(0.032, 0.13, 0.04), 'rubber', 0, 0, 0], ...[0, 1, 2].map((k) => [B(0.036, 0.006, 0.044), 'metalDark', 0, -0.04 + k * 0.04, 0]), [B(0.04, 0.05, 0.05), 'metalDark', 0, 0.09, -0.005], [B(0.04, 0.05, 0.05), 'metalDark', 0, -0.09, -0.005],
      [B(0.03, 0.012, 0.03), 'metalLight', 0.018, 0.072, 0.004], [B(0.006, 0.07, 0.04), 'metalMid', 0.026, 0.135, -0.02], ...[0, 1, 2].map((k) => [new THREE.SphereGeometry(0.0045, 6, 5), ['lime', 'amber', 'eyeRed'][k], 0.03, 0.118 + k * 0.016, -0.022]),
      [C(0.011, 0.011, 0.2, 8), 'metalDark', 0, -0.03, -0.12, HP], [new THREE.SphereGeometry(0.02, 10, 8), 'metalMid', 0, -0.03, -0.225], [Tz(0.02, 0.004), 'neon', 0, -0.03, -0.215],
      ...[1, -1].flatMap((sg) => [[B(0.026, 0.16, 0.022), 'metalMid', 0, sg * 0.19, 0.0, sg * 0.12], [B(0.024, 0.15, 0.02), 'metalLight', 0, sg * 0.335, 0.035, sg * 0.42], [B(0.022, 0.12, 0.018), 'metalMid', 0, sg * 0.45, 0.095, sg * 0.75],
        [new THREE.SphereGeometry(0.018, 8, 6), 'eyeCyan', 0, sg * 0.515, 0.14], [Tz(0.028, 0.006), 'metalLight', 0, sg * 0.515, 0.14, 0, HP], [B(0.008, 0.2, 0.006), 'neon', 0.016, sg * 0.25, 0.012, sg * 0.2], [B(0.03, 0.03, 0.03), 'orange', 0, sg * 0.12, 0.01]])]),
    shotgun: build([[B(0.056, 0.07, 0.2), 'metalDark', 0, 0.03, -0.04], [C(0.0165, 0.0165, 0.34), 'metalMid', 0.0175, 0.036, -0.23, HP], [C(0.0165, 0.0165, 0.34), 'metalMid', -0.0175, 0.036, -0.23, HP],
      [B(0.05, 0.034, 0.14), 'wood', 0, 0.002, -0.24], [B(0.066, 0.012, 0.03), 'orange', 0, 0.06, -0.38], [B(0.06, 0.02, 0.06), 'orange', 0, 0.072, -0.02], ...GRIP, [Tz(0.019, 0.004), 'hot', 0.0175, 0.036, -0.4], [Tz(0.019, 0.004), 'hot', -0.0175, 0.036, -0.4], [B(0.008, 0.006, 0.3), 'metalLight', 0, 0.056, -0.23], [new THREE.SphereGeometry(0.0045, 8, 6), 'lime', 0, 0.062, -0.385], [B(0.0515, 0.003, 0.12), 'metalDark', 0, -0.006, -0.24], [B(0.0515, 0.003, 0.12), 'metalDark', 0, 0.01, -0.24], ...[0, 1, 2, 3].map((k) => [C(0.0068, 0.0068, 0.03, 8), 'red', 0.031, 0.03, 0.02 - k * 0.017]), ...[0, 1, 2, 3].map((k) => [C(0.0072, 0.0072, 0.006, 8), 'gold', 0.031, 0.047, 0.02 - k * 0.017])]),
    rifle: build([[B(0.042, 0.062, 0.32), 'metalMid', 0, 0.03, -0.1], [C(0.012, 0.012, 0.18), 'metalDark', 0, 0.036, -0.34, HP], [C(0.017, 0.017, 0.04), 'metalLight', 0, 0.036, -0.43, HP],
      [C(0.016, 0.016, 0.12), 'metalDark', 0, 0.09, -0.1, HP], [C(0.017, 0.017, 0.012), 'lime', 0, 0.09, -0.165, HP], [B(0.03, 0.07, 0.04), 'metalDark', 0, -0.03, -0.14], [B(0.046, 0.012, 0.24), 'green', 0, 0.063, -0.12], ...GRIP, ...[0, 1, 2].map((k) => [B(0.0435, 0.006, 0.018), 'black', 0, 0.03, -0.19 - k * 0.026]), [B(0.012, 0.022, 0.012), 'metalDark', 0, 0.071, -0.06], [B(0.012, 0.022, 0.012), 'metalDark', 0, 0.071, -0.14], [B(0.004, 0.016, 0.004), 'metalLight', 0, 0.054, -0.42], ...[0, 1, 2].map((k) => [B(0.032, 0.003, 0.042), 'metalMid', 0, -0.01 - k * 0.018, -0.14]), [B(0.005, 0.006, 0.2), 'neon', 0.0215, 0.05, -0.1], [B(0.005, 0.006, 0.2), 'neon', -0.0215, 0.05, -0.1]]),
    // 5.3: lanzagranadas de tambor con aros, eje, cubierta con ventilas, mira abatible, empuñadura delantera, culata y franjas de peligro
    launcher: build([[B(0.05, 0.06, 0.18), 'metalDark', 0, 0.02, -0.03], [C(0.05, 0.05, 0.11, 10), 'metalMid', 0, 0.03, -0.1, HP], ...[0, 1, 2, 3, 4, 5].map((k) => [C(0.012, 0.012, 0.112, 6), 'orange', Math.cos(k * 1.047) * 0.035, 0.03 + Math.sin(k * 1.047) * 0.035, -0.1, HP]),
      [Tz(0.051, 0.005), 'metalDark', 0, 0.03, -0.046], [Tz(0.051, 0.005), 'metalDark', 0, 0.03, -0.154], [C(0.009, 0.009, 0.15, 6), 'metalLight', 0, 0.03, -0.11, HP],
      [C(0.032, 0.034, 0.24), 'metalMid', 0, 0.03, -0.24, HP], [B(0.05, 0.012, 0.2), 'metalDark', 0, 0.064, -0.25], ...[0, 1, 2, 3].map((k) => [B(0.052, 0.005, 0.012), 'black', 0, 0.071, -0.18 - k * 0.04]),
      [C(0.04, 0.04, 0.03, 10), 'metalDark', 0, 0.03, -0.345, HP], [Tz(0.036, 0.007), 'hot', 0, 0.03, -0.362], [B(0.006, 0.026, 0.006), 'metalLight', 0, 0.083, -0.34], [B(0.005, 0.004, 0.004), 'lime', 0, 0.097, -0.34],
      [B(0.034, 0.03, 0.012), 'metalLight', 0, 0.065, -0.045, -0.5], [B(0.07, 0.016, 0.05), 'yellow', 0, 0.072, -0.2], ...[0, 1, 2].map((k) => [B(0.072, 0.0165, 0.008), 'black', 0, 0.0722, -0.215 + k * 0.016]),
      [B(0.03, 0.07, 0.034), 'rubber', 0, -0.03, -0.27, 0.15], [B(0.034, 0.012, 0.04), 'metalDark', 0, 0.006, -0.27],
      [B(0.004, 0.02, 0.06), 'yellow', 0.026, 0.02, -0.01], [B(0.004, 0.02, 0.06), 'yellow', -0.026, 0.02, -0.01], [B(0.0045, 0.006, 0.062), 'black', 0.026, 0.02, -0.01], [B(0.0045, 0.006, 0.062), 'black', -0.026, 0.02, -0.01],
      [B(0.036, 0.046, 0.1), 'metalMid', 0, 0.014, 0.1], [B(0.04, 0.054, 0.02), 'rubber', 0, 0.012, 0.155], [new THREE.SphereGeometry(0.005, 6, 5), 'lime', 0, 0.042, 0.062], ...GRIP]),
    // 5.3: lanzadiscos con cargador de discos apilados, canal con rieles, puntas de guía, centro del disco y aletas
    disc: build([[B(0.06, 0.07, 0.2), 'metalDark', 0, 0.02, -0.04], [C(0.07, 0.07, 0.03, 16), 'metalMid', 0, 0.03, -0.2, 0], [C(0.052, 0.052, 0.035, 16), 'teal', 0, 0.04, -0.2, 0], [C(0.018, 0.018, 0.04, 10), 'metalLight', 0, 0.044, -0.2, 0],
      ...[0, 1, 2, 3].map((k) => [B(0.1, 0.004, 0.006), 'black', 0, 0.0585, -0.2, 0, k * 0.785]), [Tz(0.06, 0.006), 'neon', 0, 0.05, -0.2, HP], [B(0.12, 0.012, 0.15), 'metalLight', 0, 0.06, -0.2],
      [B(0.012, 0.05, 0.2), 'metalMid', 0.07, 0.035, -0.2], [B(0.012, 0.05, 0.2), 'metalMid', -0.07, 0.035, -0.2], [B(0.004, 0.01, 0.18), 'neon', 0.077, 0.04, -0.2], [B(0.004, 0.01, 0.18), 'neon', -0.077, 0.04, -0.2],
      [B(0.016, 0.03, 0.03), 'orange', 0.07, 0.035, -0.31, 0, 0.3], [B(0.016, 0.03, 0.03), 'orange', -0.07, 0.035, -0.31, 0, -0.3],
      [B(0.05, 0.03, 0.07), 'metalMid', 0, 0.068, -0.05], ...[0, 1, 2].map((k) => [C(0.022, 0.022, 0.006, 12), 'teal', 0, 0.087 + k * 0.009, -0.05, 0]), [B(0.05, 0.02, 0.012), 'lime', 0, 0.07, -0.088],
      ...[0, 1, 2].flatMap((k) => [[B(0.004, 0.04, 0.01), 'black', 0.031, 0.02, -0.01 - k * 0.03], [B(0.004, 0.04, 0.01), 'black', -0.031, 0.02, -0.01 - k * 0.03]]), ...GRIP]),
    // 5.3: lanzallamas con tanque de tapas y correas, manómetro, manguera, aletas de calor en el cañón, piloto encendido y empuñadura delantera
    flamer: build([[B(0.05, 0.06, 0.2), 'metalDark', 0, 0.02, -0.04], [C(0.035, 0.035, 0.16, 12), 'red', 0, -0.03, -0.07, HP], [C(0.03, 0.035, 0.012, 12), 'metalLight', 0, -0.03, 0.016, HP], [C(0.035, 0.028, 0.014, 12), 'metalLight', 0, -0.03, -0.156, HP],
      [Tz(0.036, 0.004), 'metalDark', 0, -0.03, -0.03], [Tz(0.036, 0.004), 'metalDark', 0, -0.03, -0.11], [C(0.0362, 0.0362, 0.014, 12), 'yellow', 0, -0.03, -0.07, HP],
      [C(0.014, 0.014, 0.008, 12), 'metalLight', 0.034, -0.012, -0.07, 0, 0, HP], [C(0.011, 0.011, 0.002, 12), 'white', 0.0385, -0.012, -0.07, 0, 0, HP], [B(0.002, 0.009, 0.0015), 'red', 0.04, -0.009, -0.07, 0.6],
      [C(0.012, 0.016, 0.24), 'metalMid', 0, 0.04, -0.22, HP], ...[0, 1, 2, 3, 4].map((k) => [C(0.022, 0.022, 0.006, 10), 'metalDark', 0, 0.04, -0.15 - k * 0.03, HP]),
      [C(0.024, 0.02, 0.05, 10), 'metalLight', 0, 0.04, -0.34, HP], [Tz(0.022, 0.005), 'flame', 0, 0.04, -0.36], [C(0.004, 0.004, 0.04, 5), 'metalMid', 0, 0.01, -0.34, HP], [new THREE.SphereGeometry(0.006, 8, 6), 'flame', 0, 0.01, -0.362],
      [C(0.006, 0.006, 0.12, 5), 'metalMid', 0, 0.0, -0.18, HP], [C(0.007, 0.007, 0.08, 6), 'rubber', 0.02, 0.0, -0.18, 0.25, 0, HP - 0.3], [B(0.02, 0.03, 0.02), 'hot', 0, 0.07, -0.08], [B(0.03, 0.008, 0.04), 'metalMid', 0, 0.06, -0.08],
      [B(0.03, 0.06, 0.032), 'rubber', 0, -0.0, -0.27, 0.12], ...GRIP]),
    // 5.3: rifle de precisión con freno de boca ranurado, bípode plegado, mira con anillos, torretas y ocular, cerrojo, cargador y apoyo de mejilla
    sniper: build([[B(0.044, 0.07, 0.36), 'metalDark', 0, 0.03, -0.12], [C(0.011, 0.013, 0.34), 'metalMid', 0, 0.04, -0.46, HP], [B(0.03, 0.03, 0.06), 'metalLight', 0, 0.04, -0.62], ...[0, 1, 2].map((k) => [B(0.032, 0.022, 0.006), 'black', 0, 0.04, -0.6 - k * 0.016]),
      [C(0.022, 0.022, 0.2), 'metalDark', 0, 0.11, -0.12, HP], [C(0.026, 0.026, 0.02), 'black', 0, 0.11, -0.23, HP], [C(0.021, 0.021, 0.01, 16), 'glass', 0, 0.11, -0.235, HP], [C(0.019, 0.024, 0.03), 'rubber', 0, 0.11, -0.01, HP],
      [Tz(0.024, 0.004), 'metalMid', 0, 0.11, -0.07], [Tz(0.024, 0.004), 'metalMid', 0, 0.11, -0.17], [C(0.009, 0.009, 0.022, 8), 'metalLight', 0, 0.134, -0.12], [C(0.009, 0.009, 0.022, 8), 'metalLight', 0.024, 0.11, -0.12, 0, 0, HP],
      [B(0.03, 0.04, 0.03), 'metalMid', 0, 0.08, -0.12], [B(0.03, 0.02, 0.03), 'metalMid', 0, 0.084, -0.2],
      [C(0.005, 0.005, 0.06, 6), 'metalLight', 0.032, 0.05, -0.0, 0, 0, HP], [new THREE.SphereGeometry(0.009, 8, 6), 'metalLight', 0.062, 0.05, 0.0],
      [B(0.034, 0.06, 0.04), 'metalMid', 0, -0.02, -0.15, 0.12], [B(0.036, 0.008, 0.042), 'red', 0, -0.05, -0.155, 0.12],
      ...[1, -1].map((sg) => [C(0.0045, 0.0045, 0.17, 5), 'metalMid', sg * 0.01, 0.018, -0.42, HP]), [B(0.03, 0.012, 0.02), 'metalDark', 0, 0.022, -0.33],
      [B(0.05, 0.08, 0.14), 'wood', 0, 0.0, 0.12], [B(0.046, 0.022, 0.08), 'rubber', 0, 0.05, 0.11], [B(0.054, 0.086, 0.016), 'rubber', 0, 0.0, 0.195], [B(0.046, 0.012, 0.3), 'red', 0, 0.066, -0.12], ...GRIP]),
    // 5.3: arma de rayos con tubo de cristal, bobina, tres puntas tesla alrededor del emisor, celda de energía lateral y disipador trasero
    ray: build([[B(0.044, 0.064, 0.18), 'metalDark', 0, 0.03, -0.03], [C(0.014, 0.014, 0.22), 'metalLight', 0, 0.034, -0.2, HP], [C(0.024, 0.024, 0.15, 12), 'glass', 0, 0.034, -0.19, HP],
      ...[0, 1, 2].map((k) => [Tz(0.028 - k * 0.003, 0.006), 'neon', 0, 0.034, -0.14 - k * 0.055]), ...[0, 1, 2, 3, 4, 5].map((k) => [Tz(0.026, 0.003), 'gold', 0, 0.034, -0.15 - k * 0.018]),
      [new THREE.SphereGeometry(0.022, 10, 8), 'eyeCyan', 0, 0.034, -0.31], [Tz(0.026, 0.005), 'metalDark', 0, 0.034, -0.29],
      ...[0, 1, 2].map((k) => [B(0.006, 0.006, 0.06), 'metalMid', Math.cos(k * 2.094 + HP) * 0.03, 0.034 + Math.sin(k * 2.094 + HP) * 0.03, -0.31]), ...[0, 1, 2].map((k) => [new THREE.SphereGeometry(0.006, 6, 5), 'neon', Math.cos(k * 2.094 + HP) * 0.03, 0.034 + Math.sin(k * 2.094 + HP) * 0.03, -0.342]),
      [B(0.03, 0.04, 0.06), 'blue', 0, 0.075, -0.02], [C(0.006, 0.006, 0.05, 5), 'neon', 0.02, 0.09, -0.02], [new THREE.SphereGeometry(0.0055, 6, 5), 'neon', 0.02, 0.117, -0.02],
      [C(0.013, 0.013, 0.09, 10), 'blue', 0.03, 0.03, -0.06, HP], [C(0.0135, 0.0135, 0.012, 10), 'neon', 0.03, 0.03, -0.11, HP], [C(0.0135, 0.0135, 0.012, 10), 'metalLight', 0.03, 0.03, -0.01, HP],
      ...[0, 1, 2, 3].map((k) => [B(0.05, 0.03, 0.004), 'metalMid', 0, 0.04, 0.066 + k * 0.009]), ...GRIP]),
  };
}
// granada en vuelo
export function grenadeGeometry() { return build([[new THREE.SphereGeometry(0.06, 10, 8), 'metalDark'], [Tz(0.062, 0.012), 'hot', 0, 0, 0, HP], [C(0.016, 0.016, 0.05, 6), 'yellow', 0, 0.06, 0]]); }
