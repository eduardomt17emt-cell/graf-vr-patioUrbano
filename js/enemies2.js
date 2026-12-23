// enemies2.js — enemigos que aparecen al avanzar las oleadas: SALTARÍN, GUARDIÁN (escudo), FRANCOTIRADOR, SANADOR y MORTERO.
// Mismo estilo que enemies.js: un solo material con paleta, geometría fusionada y pocas llamadas de dibujo.
import * as THREE from 'three';
import { clamp, damp, lerp, R, TAU } from './util.js';
import { CFG } from './config.js';
import { Enemy, merge, bx, cy, sp, tor, cn, oc, ico, mirror, lazy, hpScale, rod } from './enemybase.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const HP = Math.PI / 2;

export const warm = () => geos();
const geos = lazy(() => {
  const g = {};
  /* ── SALTARÍN: depredador de cuatro patas con guadañas, cola con aguijón y patas traseras de salto ── */
  const legs = [];
  for (const s of [-1, 1]) {
    legs.push(rod(0.2 * s, 0.62, -0.28, 0.6 * s, 0.88, -0.42, 0.09, 0.075, 'metalMid'), rod(0.6 * s, 0.88, -0.42, 0.74 * s, 0.02, -0.72, 0.075, 0.045, 'metalDark'), cn(0.05, 0.14, 'metalLight', 0.74 * s, 0.05, -0.72, Math.PI, 0, 0, 5));
    legs.push(rod(0.24 * s, 0.64, 0.3, 0.72 * s, 0.92, 0.52, 0.14, 0.1, 'metalMid'), rod(0.72 * s, 0.92, 0.52, 0.86 * s, 0.02, 0.9, 0.1, 0.05, 'metalDark'), bx(0.14, 0.05, 0.3, 'metalLight', 0.86 * s, 0.03, 0.82), sp(0.09, 'purple', 0.72 * s, 0.92, 0.52, 1, 1, 1, 8));
  }
  g.leaper = merge([
    bx(0.56, 0.3, 0.9, 'metalDark', 0, 0.66, 0.02), sp(0.36, 'metalDark', 0, 0.74, 0.62, 0.9, 0.85, 1.25, 10), sp(0.3, 'teal', 0, 0.86, 0.6, 0.85, 0.6, 1.2, 10), ...[0, 1, 2, 3].map((i) => bx(0.5, 0.025, 0.05, 'pink', 0, 0.84 + 0.0, 0.34 + i * 0.16, 0, 0, 0)), bx(0.46, 0.12, 0.74, 'teal', 0, 0.8, 0.04), bx(0.07, 0.035, 0.64, 'neon', 0, 0.875, 0.04),
    ...mirror([bx(0.1, 0.2, 0.56, 'teal', 0.28, 0.7, 0.02, 0, 0, 0.2), bx(0.06, 0.04, 0.5, 'pink', 0.3, 0.8, 0.02)]),
    bx(0.32, 0.22, 0.34, 'metalMid', 0, 0.68, -0.56), bx(0.3, 0.08, 0.3, 'teal', 0, 0.8, -0.58, 0.18, 0, 0), ...mirror([sp(0.065, 'pink', 0.1, 0.7, -0.74, 1, 1, 0.7, 8), cn(0.03, 0.16, 'metalLight', 0.14, 0.58, -0.72, -HP, 0, 0.3, 5)]),
    // guadañas delanteras
    ...mirror([rod(0.2, 0.66, -0.62, 0.34, 0.84, -1.0, 0.05, 0.035, 'metalMid'), rod(0.34, 0.84, -1.0, 0.3, 0.3, -1.38, 0.035, 0.01, 'metalLight', 5)]),
    ...legs,
    // cola con aguijón
    rod(0, 0.72, 0.42, 0, 1.0, 0.94, 0.07, 0.04, 'metalMid'), rod(0, 1.0, 0.94, 0, 1.38, 1.1, 0.04, 0.03, 'metalMid'), cn(0.06, 0.3, 'orange', 0, 1.5, 1.1, -0.9, 0, 0, 6),
    ...[0, 1, 2].map((i) => cn(0.04, 0.14, 'pink', 0, 0.9 + i * 0.01, -0.12 + i * 0.22, 0, 0, 0, 5)),
  ]);

  /* ── GUARDIÁN: gigante con escudo-torre en el brazo y cañón de hombro ── */
  g.guardBody = merge([
    bx(0.72, 0.26, 0.5, 'metalDark', 0, 1.12, 0), bx(1.04, 0.86, 0.68, 'metalMid', 0, 1.55, 0), bx(0.96, 0.1, 0.72, 'metalDark', 0, 1.26, 0), bx(0.96, 0.1, 0.72, 'metalDark', 0, 2.06, 0),
    bx(0.5, 0.34, 0.06, 'metalDark', 0, 1.7, -0.37), bx(0.34, 0.06, 0.07, 'blue', 0, 1.7, -0.4), bx(0.06, 0.26, 0.07, 'blue', 0, 1.7, -0.4),
    ...mirror([sp(0.3, 'metalDark', 0.68, 2.0, 0), bx(0.5, 0.14, 0.62, 'metalMid', 0.7, 2.26, 0, 0, 0, 0.14), bx(0.4, 0.04, 0.5, 'yellow', 0.7, 2.34, 0, 0, 0, 0.14)]),
    cy(0.13, 0.17, 0.16, 'metalDark', 0, 2.2, 0, 0, 0, 0, 10), bx(0.38, 0.32, 0.4, 'metalDark', 0, 2.42, -0.02), bx(0.3, 0.07, 0.07, 'eyeCyan', 0, 2.44, -0.23), bx(0.12, 0.2, 0.34, 'metalMid', 0, 2.64, -0.02),
    // mochila / reactor trasero (punto débil)
    bx(0.7, 0.8, 0.34, 'metalDark', 0, 1.7, 0.5), bx(0.5, 0.06, 0.36, 'yellow', 0, 2.12, 0.5), sp(0.2, 'eyeCyan', 0, 1.7, 0.72, 1, 1, 0.7), tor(0.24, 0.03, 'metalLight', 0, 1.7, 0.7, 0, 0, 0, 16),
    ...mirror([cy(0.07, 0.07, 0.6, 'metalLight', 0.26, 2.3, 0.56, 0, 0, 0, 8), cy(0.05, 0.05, 0.05, 'hot', 0.26, 2.62, 0.56, 0, 0, 0, 8)]),
    // brazo derecho + cañón de hombro
    cy(0.13, 0.12, 0.6, 'metalMid', 0.7, 1.7, 0, 0, 0, 0, 8), bx(0.3, 0.3, 0.36, 'metalDark', 0.7, 1.28, -0.05), cy(0.1, 0.1, 0.3, 'metalLight', 0.7, 1.2, -0.28, HP, 0, 0, 8),
    bx(0.3, 0.3, 0.5, 'metalDark', 0.62, 2.62, 0.14), cy(0.1, 0.12, 1.1, 'metalMid', 0.62, 2.64, -0.5, HP, 0, 0, 10), cy(0.14, 0.14, 0.12, 'metalLight', 0.62, 2.64, -1.04, HP, 0, 0, 10), cy(0.1, 0.1, 0.04, 'hot', 0.62, 2.64, -1.11, HP, 0, 0, 10),
    // brazo izquierdo (sostiene el escudo)
    cy(0.13, 0.12, 0.6, 'metalMid', -0.7, 1.7, -0.1, 0.3, 0, 0, 8), bx(0.28, 0.3, 0.3, 'metalDark', -0.7, 1.3, -0.3),
    // — rediseño: coraza, púas, rayas de peligro, casco con cresta y respiraderos —
    bx(1.12, 0.12, 0.76, 'yellow', 0, 1.4, 0), bx(1.12, 0.12, 0.76, 'metalDark', 0, 1.34, 0), bx(0.8, 0.5, 0.1, 'metalLight', 0, 1.62, -0.38, 0.12, 0, 0), bx(0.5, 0.07, 0.1, 'orange', 0, 1.85, -0.44, 0.12, 0, 0),
    ...mirror([cn(0.07, 0.38, 'metalLight', 0.78, 2.32, 0, 0, 0, -0.5, 5), cn(0.07, 0.3, 'metalLight', 0.9, 2.18, 0, 0, 0, -0.9, 5), cn(0.07, 0.3, 'metalLight', 0.62, 2.4, 0.12, 0, 0, -0.2, 5), bx(0.08, 0.5, 0.06, 'blue', 0.52, 1.6, -0.36), bx(0.1, 0.34, 0.1, 'teal', 0.4, 2.46, -0.2), sp(0.05, 'eyeCyan', 0.1, 2.46, -0.22)]),
    bx(0.44, 0.1, 0.46, 'metalLight', 0, 2.6, -0.04), cn(0.1, 0.5, 'orange', 0, 2.9, 0.05, 0.2, 0, 0, 4), bx(0.24, 0.05, 0.05, 'eyeCyan', 0, 2.5, -0.23), bx(0.5, 0.05, 0.4, 'yellow', 0, 2.2, -0.02),
    ...[-0.2, 0, 0.2].map((x) => bx(0.07, 0.3, 0.05, 'hot', x, 1.7, 0.69)), cy(0.09, 0.09, 0.3, 'metalDark', -0.3, 1.2, 0.5, 0, 0, 0, 8), cy(0.09, 0.09, 0.3, 'metalDark', 0.3, 1.2, 0.5, 0, 0, 0, 8), cy(0.1, 0.1, 0.05, 'neon', 0.62, 2.64, -1.12, HP, 0, 0, 10), cy(0.17, 0.17, 0.06, 'yellow', 0.62, 2.64, -0.8, HP, 0, 0, 10),
  ]);
  g.guardLeg = merge([
    bx(0.32, 0.54, 0.36, 'metalMid', 0, -0.27, 0), bx(0.34, 0.12, 0.38, 'yellow', 0, -0.06, 0), sp(0.18, 'metalDark', 0, -0.54, 0), bx(0.28, 0.44, 0.3, 'metalDark', 0, -0.76, 0.02), bx(0.34, 0.14, 0.62, 'metalMid', 0, -0.93, -0.1), bx(0.3, 0.05, 0.2, 'metalLight', 0, -0.88, -0.36), cn(0.06, 0.26, 'metalLight', 0, -0.52, -0.2, -Math.PI / 2, 0, 0, 5), bx(0.36, 0.05, 0.4, 'orange', 0, -0.2, 0), cy(0.05, 0.05, 0.38, 'metalLight', 0.16, -0.7, 0.14, 0, 0, 0, 6),
  ]);
  g.guardShield = merge([
    cy(1.0, 1.0, 0.08, 'metalDark', 0, 0, 0, HP, 0, 0, 14), cy(0.9, 0.9, 0.1, 'teal', 0, 0, -0.005, HP, 0, 0, 14), tor(0.99, 0.055, 'metalLight', 0, 0, 0, 0, 0, 0, 24), tor(0.55, 0.025, 'eyeCyan', 0, 0, -0.06, 0, 0, 0, 20),
    ...[0, 1, 2, 3, 4, 5].map((i) => bx(0.06, 0.5, 0.05, 'eyeCyan', Math.cos(i * TAU / 6) * 0.55, Math.sin(i * TAU / 6) * 0.55, -0.07, 0, 0, i * TAU / 6 + HP)),
    sp(0.16, 'metalLight', 0, 0, -0.08, 1, 1, 0.5, 10), bx(0.16, 0.5, 0.12, 'metalDark', 0, 0, 0.12),
    tor(0.78, 0.03, 'yellow', 0, 0, -0.07, 0, 0, 0, 24), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => sp(0.05, 'metalLight', Math.cos(i * TAU / 8) * 0.94, Math.sin(i * TAU / 8) * 0.94, -0.09, 1, 1, 0.8, 6)),
    ...[0, 1, 2, 3].map((i) => bx(0.09, 0.26, 0.04, 'orange', Math.cos(i * HP + 0.78) * 0.78, Math.sin(i * HP + 0.78) * 0.78, -0.1, 0, 0, i * HP + 0.78 + HP)), tor(0.28, 0.02, 'eyeCyan', 0, 0, -0.1, 0, 0, 0, 14),
  ]);

  /* ── FRANCOTIRADOR: trípode con cabeza giratoria, cañón largo y mira roja ── */
  const tri = [0, 1, 2].flatMap((i) => { const a = i * TAU / 3 + 0.4, x = Math.cos(a) * 0.95, z = Math.sin(a) * 0.95; return [rod(0, 1.15, 0, x, 0.05, z, 0.05, 0.075, 'metalMid'), cy(0.15, 0.17, 0.06, 'metalDark', x, 0.03, z, 0, 0, 0, 8)]; });
  g.sniperBase = merge([...tri, cy(0.2, 0.26, 0.5, 'metalDark', 0, 1.2, 0, 0, 0, 0, 10), tor(0.24, 0.025, 'eyeRed', 0, 1.42, 0, HP, 0, 0, 18), cy(0.3, 0.3, 0.08, 'metalMid', 0, 1.46, 0, 0, 0, 0, 12), bx(0.3, 0.12, 0.3, 'red', 0, 0.9, 0.2), bx(0.18, 0.1, 0.18, 'yellow', 0, 0.9, -0.2), cy(0.34, 0.34, 0.1, 'metalDark', 0, 1.52, 0, 0, 0, 0, 14), tor(0.34, 0.02, 'hot', 0, 1.56, 0, HP, 0, 0, 18), cy(0.025, 0.025, 1.1, 'metalLight', 0.2, 1.95, 0.3, 0, 0, 0, 5), sp(0.05, 'eyeRed', 0.2, 2.5, 0.3, 1, 1, 1, 6), ...[0, 1, 2].map((i) => { const a = i * TAU / 3 + 0.4; return bx(0.22, 0.05, 0.3, 'yellow', Math.cos(a) * 0.95, 0.07, Math.sin(a) * 0.95, 0, -a, 0); }), cy(0.07, 0.07, 0.5, 'metalLight', 0, 0.55, 0, 0, 0, 0, 6)]);
  g.sniperHead = merge([
    bx(0.42, 0.34, 0.74, 'metalMid', 0, 0, 0.1), bx(0.3, 0.1, 0.6, 'metalDark', 0, 0.2, 0.12), ...mirror([bx(0.05, 0.3, 0.6, 'red', 0.23, 0, 0.1)]), bx(0.36, 0.2, 0.2, 'metalDark', 0, -0.02, 0.5),
    cy(0.085, 0.085, 0.8, 'metalMid', 0, 0, -0.7, HP, 0, 0, 10), cy(0.045, 0.045, 1.6, 'metalDark', 0, 0, -1.5, HP, 0, 0, 8), cy(0.08, 0.08, 0.18, 'metalLight', 0, 0, -2.3, HP, 0, 0, 8), cy(0.06, 0.06, 0.04, 'eyeRed', 0, 0, -2.4, HP, 0, 0, 8),
    cy(0.075, 0.075, 0.56, 'metalDark', 0, 0.28, -0.12, HP, 0, 0, 10), sp(0.085, 'eyeRed', 0, 0.28, -0.42, 1, 1, 0.6, 10), tor(0.09, 0.014, 'metalLight', 0, 0.28, -0.4, 0, 0, 0, 12), cy(0.02, 0.02, 0.5, 'metalLight', 0.2, 0.3, 0.3, 0, 0, 0, 5), sp(0.03, 'eyeRed', 0.2, 0.56, 0.3, 1, 1, 1, 6),
    ...[0, 1, 2].map((i) => bx(0.5, 0.025, 0.05, 'metalLight', 0, 0.2 - i * 0.05, 0.4 + i * 0.06)),
    // rediseño: freno de boca, anillos del silenciador, lente grande, tambor de munición, bípode y cinta de peligro
    cy(0.11, 0.09, 0.3, 'metalDark', 0, 0, -2.2, HP, 0, 0, 10), ...[0, 1, 2, 3].map((i) => tor(0.1, 0.014, 'red', 0, 0, -1.2 - i * 0.28, 0, 0, 0, 12)), tor(0.1, 0.02, 'hot', 0, 0, -2.36, 0, 0, 0, 12),
    cy(0.11, 0.11, 0.14, 'metalLight', 0, 0.28, -0.7, HP, 0, 0, 12), cy(0.08, 0.08, 0.02, 'eyeRed', 0, 0.28, -0.78, HP, 0, 0, 12), tor(0.12, 0.012, 'eyeRed', 0, 0.28, -0.72, 0, 0, 0, 12),
    cy(0.17, 0.17, 0.3, 'metalDark', 0, -0.22, 0.2, 0, 0, HP, 12), tor(0.17, 0.02, 'yellow', 0, -0.22, 0.2, 0, HP, 0, 12),
    ...mirror([rod(0.08, -0.05, -0.9, 0.2, -0.45, -1.15, 0.025, 0.02, 'metalLight', 5), bx(0.04, 0.3, 0.5, 'orange', 0.26, 0, 0.1), bx(0.16, 0.02, 0.4, 'neon', 0.2, 0.19, 0.1)]), bx(0.4, 0.04, 0.12, 'yellow', 0, 0.1, 0.55), sp(0.07, 'eyeRed', 0, 0.12, 0.62),
  ]);

  /* ── SANADOR: dron blanco con cruz roja, anillo y pinzas curativas ── */
  const pods = [0, 1, 2, 3].flatMap((i) => { const a = i * HP + Math.PI / 4, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; return [rod(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26, x, 0.0, z, 0.045, 0.04, 'metalLight'), sp(0.1, 'lime', x, 0, z, 1, 1, 1, 8), cy(0.05, 0.05, 0.14, 'metalMid', x, 0.14, z, 0, 0, 0, 6)]; });
  g.medic = merge([
    sp(0.36, 'white', 0, 0, 0, 1, 0.9, 1, 14), tor(0.4, 0.045, 'teal', 0, -0.02, 0, HP, 0, 0, 22), ...pods,
    bx(0.4, 0.11, 0.09, 'red', 0, 0.0, -0.33), bx(0.11, 0.4, 0.09, 'red', 0, 0.0, -0.33), bx(0.4, 0.11, 0.09, 'red', 0, 0.0, 0.33), bx(0.11, 0.4, 0.09, 'red', 0, 0.0, 0.33),
    sp(0.13, 'lime', 0, -0.33, 0, 1, 0.8, 1, 8), cy(0.03, 0.03, 0.28, 'metalLight', 0, 0.45, 0, 0, 0, 0, 5), sp(0.04, 'eyeCyan', 0, 0.6, 0, 1, 1, 1, 6),
    // 5.3: cruces a los lados, visor de escaneo, cúpula de cristal, jeringas de nanobots en los brazos y anillos del emisor de abajo
    bx(0.09, 0.11, 0.4, 'red', 0.33, 0, 0), bx(0.09, 0.4, 0.11, 'red', 0.33, 0, 0), bx(0.09, 0.11, 0.4, 'red', -0.33, 0, 0), bx(0.09, 0.4, 0.11, 'red', -0.33, 0, 0),
    tor(0.3, 0.03, 'eyeCyan', 0, 0.16, 0, HP, 0, 0, 22), sp(0.2, 'glass', 0, 0.26, 0, 1, 0.6, 1, 12), tor(0.2, 0.02, 'metalLight', 0, 0.26, 0, HP, 0, 0, 16),
    ...[0, 1, 2, 3].flatMap((i) => { const a = i * HP + Math.PI / 4, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; return [cy(0.035, 0.035, 0.16, 'glass', x, -0.15, z, 0, 0, 0, 6), cy(0.028, 0.028, 0.09, 'toxic', x, -0.17, z, 0, 0, 0, 6), cn(0.012, 0.07, 'metalLight', x, -0.265, z, Math.PI, 0, 0, 4)]; }),
    tor(0.11, 0.02, 'toxic', 0, -0.42, 0, HP, 0, 0, 14), tor(0.07, 0.015, 'toxic', 0, -0.48, 0, HP, 0, 0, 12),
  ]);
  g.medicRotor = merge([tor(0.5, 0.022, 'neon', 0, 0, 0, HP, 0, 0, 22), ...[0, 1, 2].map((i) => bx(0.5, 0.012, 0.09, 'metalLight', Math.cos(i * TAU / 3) * 0.25, 0, Math.sin(i * TAU / 3) * 0.25, 0, -i * TAU / 3, 0))]);

  /* ── MORTERO: vehículo oruga con tubo de artillería y tambores de munición ── */
  const wheels = [-0.9, -0.3, 0.3, 0.9].flatMap((z) => [-1, 1].map((s) => cy(0.26, 0.26, 0.5, 'metalMid', 0.86 * s, 0.34, z, 0, 0, HP, 10)));
  g.artBody = merge([
    ...mirror([bx(0.5, 0.62, 2.3, 'metalDark', 0.86, 0.34, 0), bx(0.52, 0.06, 2.3, 'yellow', 0.86, 0.66, 0)]), ...wheels,
    bx(1.5, 0.5, 2.0, 'metalMid', 0, 0.72, 0), bx(1.52, 0.1, 1.2, 'red', 0, 0.98, 0.2), bx(1.2, 0.34, 0.7, 'metalDark', 0, 0.8, -1.08, -0.3, 0, 0), bx(0.5, 0.1, 0.08, 'eyeRed', 0, 0.84, -1.42),
    cy(0.62, 0.7, 0.22, 'metalDark', 0, 1.1, 0.1, 0, 0, 0, 14), tor(0.62, 0.03, 'eyeRed', 0, 1.22, 0.1, HP, 0, 0, 22),
    // cabina del conductor
    bx(0.7, 0.34, 0.6, 'metalDark', -0.4, 1.12, -0.7), bx(0.5, 0.14, 0.06, 'glass', -0.4, 1.16, -1.01), sp(0.05, 'eyeAmber', 0.4, 1.18, -0.9, 1, 1, 1, 6),
    // tambores de munición (punto débil)
    bx(1.1, 0.8, 0.5, 'metalDark', 0, 1.36, 0.95), ...mirror([cy(0.27, 0.27, 0.62, 'orange', 0.3, 1.5, 1.0, 0, 0, 0, 12), cy(0.2, 0.2, 0.05, 'red', 0.3, 1.5, 1.34, HP, 0, 0, 10)]), bx(0.9, 0.06, 0.52, 'yellow', 0, 1.78, 0.95),
    cy(0.02, 0.02, 0.6, 'metalLight', -0.62, 1.5, 0.3, 0, 0, 0, 5), sp(0.04, 'eyeRed', -0.62, 1.82, 0.3, 1, 1, 1, 6),
  ]);
  g.artTube = merge([
    cy(0.3, 0.34, 0.5, 'metalDark', 0, 0, 0.1, HP, 0, 0, 14), cy(0.22, 0.26, 1.7, 'metalMid', 0, 0, -0.9, HP, 0, 0, 14), cy(0.27, 0.27, 0.14, 'metalLight', 0, 0, -1.65, HP, 0, 0, 14), cy(0.2, 0.2, 0.04, 'hot', 0, 0, -1.74, HP, 0, 0, 14),
    tor(0.25, 0.03, 'yellow', 0, 0, -0.5, 0, 0, 0, 14), tor(0.24, 0.03, 'yellow', 0, 0, -1.2, 0, 0, 0, 14), ...mirror([cy(0.04, 0.04, 0.9, 'metalLight', 0.3, 0, -0.5, HP, 0, 0, 6)]),
  ]);
  return g;
});

/* ───────────── SALTARÍN ─────────────
   Corre hacia ti, se agacha (brillo rosa) y da un salto enorme para caer a tu lado con una onda de choque. De cerca desgarra con las guadañas. Punto débil: la cabeza. */
class Leaper extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'leaper'); const gm = geos(); this.S = 1.3; this.group.scale.setScalar(this.S); this.gateColor = [0.85, 0.35, 1];
    this.body = new THREE.Group(); this.group.add(this.body); this.addMesh(gm.leaper, this.body);
    this.maxHp = this.hp = Math.round(62 * hpScale(wave, 0.1)); this.score = 170; this.cy = 0.85; this.radius = 0.7; this.wave = wave;
    this.defs = [{ x: 0, y: 0.68, z: 0.05, r: 0.5, zone: 'body' }, { x: 0, y: 0.68, z: -0.58, r: 0.23, mult: 2, zone: 'head', weak: true }, { x: 0, y: 0.9, z: 0.8, r: 0.3, zone: 'body' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.speed = 5.4 + wave * 0.12; this.cd = R.range(1.2, 2.4); this.clawCd = 0; this.struck = false;
    this.start = new THREE.Vector3(); this.target = new THREE.Vector3(); this.T = 0.7; this.hmax = 3; this.hs = 0; this.prev = new THREE.Vector3();
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, B = this.body; this.age += dt;
    if (this.state === 'spawn') { this.t += dt; const k = clamp(this.t / 0.7, 0, 1); B.scale.setScalar(0.3 + 0.7 * k); this.hittable = k > 0.7; this.run(dt, 0.5, head); if (this.t > 0.7) this.state = 'run'; this.tickFlash(dt); return; }
    const dist = Math.hypot(head.x - P.x, head.z - P.z), playing = G.state === 'playing';
    if (this.state === 'run') {
      this.cd -= dt; this.clawCd -= dt; this.run(dt, 1, head);
      this.setGlow(P.x, P.y + 1.0, P.z, 0.7, [0.85, 0.35, 1], 0.2 + 0.1 * Math.sin(this.age * 8 + this.seed));
      if (this.cd <= 0 && dist > 5.5 && dist < 24 && playing) { this.state = 'crouch'; this.t = 0; G.audio.play('charge', { pos: P, dur: 0.5, vol: 0.55, pitch: 1.3 }); }
      else if (dist < 2.8 && this.clawCd <= 0 && playing) { this.state = 'claw'; this.t = 0; this.struck = false; this.clawCd = 1.0; }
    } else if (this.state === 'crouch') {
      this.t += dt; const k = clamp(this.t / 0.5, 0, 1); this.faceTo(head, 7, dt); B.scale.set(1 + 0.12 * k, 1 - 0.28 * k, 1 + 0.12 * k); B.position.y = 0; B.rotation.x = -0.12 * k;
      this.setGlow(P.x, P.y + 0.9, P.z, 0.8 + 1.1 * k, [1, 0.35, 0.9], 0.35 + 0.55 * k);
      if (this.t >= 0.5) this.launch(head);
    } else if (this.state === 'leap') {
      this.t += dt; const f = clamp(this.t / this.T, 0, 1); this.prev.copy(P);
      P.x = lerp(this.start.x, this.target.x, f); P.z = lerp(this.start.z, this.target.z, f); P.y = this.hmax * 4 * f * (1 - f);
      const vy = this.hmax * 4 * (1 - 2 * f) / this.T; B.rotation.x = damp(B.rotation.x, Math.atan2(vy, this.hs) * 0.85, 12, dt); B.scale.set(0.92, 1.12, 0.92);
      G.fx.streaks.add(this.prev.x, this.prev.y + 0.9, this.prev.z, P.x, P.y + 0.9, P.z, 0.12, 1, 0.4, 1, 0.8, 0, 1.4);
      this.setGlow(P.x, P.y + 0.9, P.z, 1.1, [1, 0.4, 1], 0.5);
      if (f >= 1) this.land();
    } else if (this.state === 'land') {
      this.t += dt; const k = clamp(this.t / 0.5, 0, 1); B.scale.set(1.08, 1 - 0.16 * (1 - k), 1.08); B.rotation.x = damp(B.rotation.x, 0, 10, dt); this.setGlow(P.x, P.y + 0.7, P.z, 0.7, [0.85, 0.35, 1], 0.2);
      if (this.t >= 0.5) { this.state = 'run'; this.cd = R.range(2.2, 3.6); B.scale.setScalar(1); }
    } else if (this.state === 'claw') {                                                       // zarpazo con las dos guadañas
      this.t += dt; this.faceTo(head, 5, dt); B.rotation.x = -0.35 * Math.sin(clamp(this.t / 0.4, 0, 1) * Math.PI); B.position.y = 0;
      this.setGlow(P.x, P.y + 0.9, P.z - 0.8, 0.7 + this.t, [1, 0.3, 0.5], 0.4 + this.t);
      if (this.t > 0.34 && !this.struck) { this.struck = true; if (dist < 3.1) { G.player.hurt(9 + this.wave * 0.3, P); G.fx.sparks(_w.set(head.x, head.y - 0.4, head.z), 8, { speed: 4, color: [1, 0.4, 0.8], size: 0.06, life: 0.3, grav: 2 }); } G.audio.play('hit', { pos: P, vol: 0.6, pitch: 0.7 }); }
      if (this.t > 0.6) { this.state = 'run'; B.rotation.x = 0; }
    }
    this.tickFlash(dt);
  }
  run(dt, k, head) {
    const P = this.group.position, B = this.body; let dx = head.x - P.x, dz = head.z - P.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const w = Math.sin(this.age * 2.7 + this.seed) * 0.7 * clamp(d / 9, 0, 1); let ax = dx - dz * w, az = dz + dx * w; const l = Math.hypot(ax, az) || 1, s = d > 2.3 ? this.speed * k : 0;
    this.slide(dt, ax, az, s, 0.6); P.y = 0; this.faceTo(head, 7, dt);
    const run = clamp(s / this.speed, 0, 1); B.position.y = Math.abs(Math.sin(this.age * 15)) * 0.1 * run; B.rotation.z = Math.sin(this.age * 15) * 0.07 * run; B.rotation.x = damp(B.rotation.x, 0.06 * run, 8, dt); B.scale.setScalar(damp(B.scale.x, 1, 10, dt));
  }
  launch(head) {
    const G = this.G, P = this.group.position, pv = G.player.vel; this.start.copy(P); P.y = 0;
    const dx = head.x - P.x, dz = head.z - P.z, d = Math.hypot(dx, dz) || 1; this.T = clamp(0.5 + 0.026 * d, 0.58, 0.95);
    // cae delante de ti (no encima), un poco adelantado hacia donde vas
    this.target.set(head.x - (dx / d) * 1.9 + pv.x * this.T * 0.45, 0, head.z - (dz / d) * 1.9 + pv.z * this.T * 0.45); const p = { x: this.target.x, z: this.target.z }; G.world.resolve(p, 0.7); this.target.x = p.x; this.target.z = p.z;
    this.hs = Math.hypot(this.target.x - P.x, this.target.z - P.z) / this.T; this.hmax = 2.4 + d * 0.13; this.state = 'leap'; this.t = 0; this.body.position.y = 0;
    G.audio.play('dash', { pos: P, vol: 0.8, pitch: 0.8 }); G.fx.puff(_v.set(P.x, 0.2, P.z), 0.6, 0.9, [0.4, 0.3, 0.5], 0.4); G.fx.ring(_v.set(P.x, 0.1, P.z), 0.3, 2.2, [0.9, 0.4, 1], 0.3);
  }
  land() {
    const G = this.G, P = this.group.position; P.y = 0; this.state = 'land'; this.t = 0; this.body.rotation.x = 0.2;
    G.fx.shockwave(P.x, P.z, 3.2, [0.9, 0.4, 1], 0.4); G.fx.puff(_v.set(P.x, 0.2, P.z), 1.0, 1.0, [0.45, 0.4, 0.55], 0.5); G.fx.sparks(_v.set(P.x, 0.2, P.z), 10, { speed: 5, color: [1, 0.5, 1], size: 0.07, life: 0.4, grav: 8 }); G.audio.play('step', { pos: P, vol: 1, pitch: 0.6 });
    G.physics.shove(_v.set(P.x, 0.3, P.z), 3.4, 6);
    if (G.player.alive && Math.hypot(G.head.x - P.x, G.head.z - P.z) < 2.6 && G.head.y < 3.2) { G.player.hurt(14 + this.wave * 0.4, P); G.player.vel.addScaledVector(_w.set(G.head.x - P.x, 0, G.head.z - P.z).normalize(), 5); }
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.0, { color: [0.9, 0.4, 1], shake: 0.14 }); G.fx.sparks(p, 22, { speed: 7, color: [1, 0.45, 1], size: 0.08, life: 0.8, grav: 8 }); G.fx.ring(p, 0.6, 5, [0.9, 0.4, 1], 0.5); G.fx.chunks(_v.copy(p), 4, 0.6, [0.7, 0.3, 0.9]); }
  onDeath() { this.hideGlow(); }
}

/* ───────────── GUARDIÁN ─────────────
   Camina con un escudo-torre que absorbe todas las balas de frente. Para disparar abre el escudo (esa es tu ventana), y si te acercas te empuja con él.
   Por la espalda está el reactor (punto débil). Los barriles, las explosiones y los objetos lanzados sí atraviesan el escudo. */
class Guardian extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'guardian'); const gm = geos(); this.S = 1.05; this.group.scale.setScalar(this.S); this.gateColor = [0.35, 0.7, 1];
    this.body = this.addMesh(gm.guardBody);
    const mk = (x) => { const leg = new THREE.Group(); leg.position.set(x, 1.0, 0); this.group.add(leg); this.addMesh(gm.guardLeg, leg, false); return leg; }; this.legL = mk(-0.3); this.legR = mk(0.3);
    this.shield = new THREE.Group(); this.shield.position.set(-0.05, 1.55, -0.92); this.shield.scale.setScalar(0.95); this.group.add(this.shield); this.addMesh(gm.guardShield, this.shield, false);
    this.maxHp = this.hp = Math.round(300 * hpScale(wave, 0.12)); this.score = 380; this.armor = 0.55; this.cy = 1.6; this.radius = 1.0; this.wave = wave; this.stunImmune = true;
    this.defs = [{ x: 0, y: 1.65, z: 0, r: 0.7, zone: 'armor' }, { x: 0, y: 2.44, z: -0.02, r: 0.28, mult: 2.1, zone: 'head', weak: true }, { x: 0, y: 1.7, z: 0.72, r: 0.3, mult: 3, zone: 'core', weak: true }, { x: 0, y: 0.6, z: 0, r: 0.5, zone: 'armor' }, { x: 0, y: 1.55, z: -0.95, r: 0.96, zone: 'shield' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.speed = 1.7 + wave * 0.03; this.cd = R.range(2.4, 3.6); this.open = 0; this.openWant = 0; this.walk = 0; this.charge = 0; this.shots = 0; this.burst = 0; this.bashCd = 2; this.bash = 0; this.shFlash = 0; this.closeAt = 0; this.struck = false;
  }
  spheres() { const o = super.spheres(); if (this.open > 0.45) o[4].r = 0; return o; }
  filterDamage(dmg, info, point) {
    if (info && info.zone === 'shield') {
      if (info.kind === 'explosion' || info.kind === 'prop') return dmg * 0.6;
      this.shFlash = 0.14; const G = this.G; G.fx.sparks(point, 6, { speed: 4, color: [0.4, 0.85, 1], size: 0.05, life: 0.25, grav: 0, dir: info.dir ? _t.copy(info.dir).negate() : null, spread: 0.9 }); G.fx.flare(point, 0.9, [0.4, 0.8, 1], 0.1, 3); G.audio.play('shieldHit', { pos: point, vol: 0.7 }); return 0;
    }
    return dmg;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head, S = this.shield; this.age += dt;
    const dist = Math.hypot(head.x - P.x, head.z - P.z), playing = G.state === 'playing';
    if (this.state === 'spawn') { this.t += dt; this.hittable = this.t > 0.9; this.walkStep(dt, this.speed * 0.8, head); if (this.t > 1.5) this.state = 'walk'; this.tickFlash(dt); return; }
    // apertura del escudo (se abre hacia un lado como una puerta)
    this.open = damp(this.open, this.openWant, 9, dt); const o = this.open;
    S.position.set(-0.05 - 1.2 * o, 1.55 - 0.1 * o, -0.92 + 0.5 * o); S.rotation.y = 1.25 * o; S.rotation.z = -0.25 * o;
    if (this.bash > 0) { this.bash -= dt; const k = 1 - this.bash / 0.7; const lunge = Math.sin(clamp(k, 0, 1) * Math.PI); S.position.z += -0.7 * lunge; if (k > 0.45 && !this.struck) { this.struck = true; this.doBash(); } }
    const eyes = this.openWant ? [1, 0.5, 0.2] : [0.35, 0.8, 1];
    if (this.charge > 0) {
      this.charge -= dt; const k = 1 - this.charge / 0.75; this.muzzle(_w); this.setGlow(_w.x, _w.y, _w.z, 0.5 + 1.3 * k, [1, 0.55, 0.2], 0.4 + 0.6 * k); this.faceTo(head, 1.6, dt);
      if (this.charge <= 0) { this.shots = 3; this.burst = 0; }
    } else if (this.shots > 0) {
      this.burst -= dt; this.faceTo(head, 1.6, dt);
      if (this.burst <= 0) { this.burst = 0.28; this.shots--; this.muzzle(_w); _t.copy(head); _t.y -= 0.3; _t.addScaledVector(G.player.vel, 0.3); _t.sub(_w).normalize(); this.M.orb(_w, _t, 13 + this.wave * 0.2, 11, [0.4, 0.8, 1], 0.24, { style: 'shard' }); G.audio.play('turret', { pos: P, vol: 0.8, pitch: 0.7 }); G.fx.flare(_w, 0.8, [0.5, 0.85, 1], 0.1, 3); this.body.position.z = 0.1; }
      if (this.shots <= 0) { this.closeAt = 0.9; }
    } else {
      if (this.closeAt > 0) { this.closeAt -= dt; if (this.closeAt <= 0) { this.openWant = 0; this.cd = R.range(3.4, 4.8); } }
      else { this.cd -= dt; this.bashCd -= dt; this.setGlow(P.x, P.y + 2.45, P.z - 0.3, 0.45, eyes, 0.22); }
      if (this.cd <= 0 && this.closeAt <= 0 && dist < 26 && dist > 5 && playing && !this.openWant) { this.openWant = 1; this.charge = 0.75; G.audio.play('charge', { pos: P, dur: 0.75, vol: 0.6, pitch: 0.7 }); }
      if (dist < 3.6 && this.bashCd <= 0 && this.bash <= 0 && !this.openWant && playing) { this.bash = 0.7; this.struck = false; this.bashCd = 3.2; G.audio.play('charge', { pos: P, dur: 0.5, vol: 0.5, pitch: 0.6 }); }
    }
    this.body.position.z = damp(this.body.position.z, 0, 10, dt);
    this.shFlash = Math.max(0, this.shFlash - dt); if (this.shFlash > 0) this.setGlow(P.x - Math.sin(this.group.rotation.y) * 1.6, P.y + 1.55 * this.S, P.z - Math.cos(this.group.rotation.y) * 1.6, 2.4, [0.4, 0.8, 1], 0.7);
    const sp = dist > 8 && this.charge <= 0 && this.shots <= 0 && this.bash <= 0 ? this.speed : 0; this.walkStep(dt, sp, head); this.tickFlash(dt);
  }
  muzzle(out) { this.group.updateWorldMatrix(true, false); return out.set(0.62, 2.64, -1.16).applyMatrix4(this.group.matrixWorld); }
  walkStep(dt, sp, head) {
    const P = this.group.position; this.faceTo(head, this.openWant ? 2.6 : 2.2, dt);
    if (sp > 0) { const yaw = this.group.rotation.y; this.slide(dt, -Math.sin(yaw), -Math.cos(yaw), sp, 1.0); } else this._blk = 0;
    this.walk += sp * dt * 1.9; const a = Math.sin(this.walk) * 0.5 * clamp(sp / 1.4, 0, 1); this.legL.rotation.x = a; this.legR.rotation.x = -a; P.y = Math.abs(Math.cos(this.walk)) * 0.04 * clamp(sp, 0, 1);
  }
  doBash() {
    const G = this.G, P = this.group.position, yaw = this.group.rotation.y, fx = P.x - Math.sin(yaw) * 1.8, fz = P.z - Math.cos(yaw) * 1.8;
    G.fx.shockwave(fx, fz, 3.4, [0.4, 0.8, 1], 0.4); G.fx.explosion(_v.set(fx, 0.4, fz), 0.5, { color: [0.4, 0.8, 1], shake: 0.4 }); G.audio.play('boom', { pos: _v, vol: 0.8, pitch: 1.2 }); G.physics.shove(_v, 4.2, 8);
    if (G.player.alive && Math.hypot(G.head.x - fx, G.head.z - fz) < 2.9) { G.player.hurt(16, P); G.player.vel.addScaledVector(_w.set(G.head.x - P.x, 0, G.head.z - P.z).normalize(), 9); }
  }
  onDeath() { this.hideGlow(); }
}

/* ───────────── FRANCOTIRADOR ─────────────
   Se planta lejos, te apunta con un láser rojo y, tras un instante de bloqueo (el láser se queda fijo), dispara una bala muy rápida. ¡Muévete cuando el láser se detenga!
   Punto débil: la mira (lente roja). */
class Sniper extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'sniper'); const gm = geos(); this.S = 1.3; this.group.scale.setScalar(this.S); this.gateColor = [1, 0.25, 0.2];
    this.addMesh(gm.sniperBase); this.head = new THREE.Group(); this.head.position.set(0, 1.74, 0); this.group.add(this.head); this.addMesh(gm.sniperHead, this.head);
    this.maxHp = this.hp = Math.round(88 * hpScale(wave, 0.1)); this.score = 280; this.cy = 1.6; this.radius = 0.8; this.wave = wave; this.armor = 0.8;
    this.defs = [{ x: 0, y: 1.7, z: 0.05, r: 0.46, zone: 'body' }, { x: 0, y: 0.8, z: 0, r: 0.5, zone: 'body' }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.cd = R.range(1.4, 2.4); this.aim = 0; this.locked = false; this.lock = new THREE.Vector3(); this.recoil = 0; this.dropY = 22; this.noLos = 0;
  }
  spheres() { const o = super.spheres(); this.sphereAt(this.defs.length, this.head, 0, 0.28, -0.44, 0.17, 'lente', 2.6, true); return o; }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt;
    if (this.state === 'spawn') {                                                          // cae del cielo sobre un rayo de luz
      this.t += dt; const k = clamp(this.t / 0.8, 0, 1); P.y = this.dropY * (1 - k * k); this.hittable = k >= 1; G.fx.streaks.add(P.x, P.y + 6, P.z, P.x, P.y, P.z, 0.2, 1, 0.3, 0.2, 0.6, 1, 1);
      if (this.t >= 0.8) { this.state = 'idle'; P.y = 0; G.fx.shockwave(P.x, P.z, 4, [1, 0.3, 0.2], 0.5); G.fx.puff(_v.set(P.x, 0.2, P.z), 1.2, 1.2, [0.4, 0.4, 0.45], 0.5); G.audio.play('step', { pos: P, vol: 1, pitch: 0.7 }); }
      this.tickFlash(dt); return;
    }
    this.muzzle(_w); const dx = head.x - _w.x, dy = (head.y - 0.25) - _w.y, dz = head.z - _w.z, flat = Math.hypot(dx, dz) || 1, dist = Math.hypot(flat, dy);
    this.faceTo(head, this.aim > 0 && !this.locked ? 3 : 1.4, dt); this.head.rotation.x = damp(this.head.rotation.x, Math.atan2(dy, flat), 6, dt);
    this.recoil = Math.max(0, this.recoil - dt * 3); this.head.position.z = this.recoil * 0.25;
    const los = G.world.raycast(_w, _v.set(dx / dist, dy / dist, dz / dist), dist - 1) < 0, playing = G.state === 'playing' && G.player.alive;
    if (this.state === 'idle') {
      this.setGlow(_w.x, _w.y, _w.z, 0.4, [1, 0.2, 0.15], 0.25);
      this.cd -= dt; this.noLos = los ? 0 : this.noLos + dt;
      if (this.cd <= 0 && los && playing) { this.state = 'aim'; this.aim = 1.75; this.locked = false; G.audio.play('charge', { pos: P, dur: 1.5, vol: 0.55, pitch: 1.5 }); }
      else if (this.noLos > 5) { this.noLos = 0; this.relocate(); }
    } else if (this.state === 'aim') {
      this.aim -= dt; const k = 1 - this.aim / 1.75;
      if (!this.locked && this.aim > 0.5) this.lock.set(head.x, head.y - 0.25, head.z);        // sigue al jugador
      else this.locked = true;                                                                // y se fija en la última posición
      const col = this.locked ? [1, 0.9, 0.3] : [1, 0.15, 0.1], pulse = this.locked ? 1 : 0.7 + 0.3 * Math.sin(this.age * 30);
      _v.copy(this.lock).sub(_w); const L = _v.length(); _v.multiplyScalar(1 / L); const end = L;
      const ex = _w.x + _v.x * (end + 1.5), ey = _w.y + _v.y * (end + 1.5), ez = _w.z + _v.z * (end + 1.5), st = G.fx.streaks;
      st.add(_w.x, _w.y, _w.z, ex, ey, ez, 0.075 + 0.05 * k, col[0], col[1], col[2], 0.16 * pulse, 1, 1);               // halo exterior
      st.add(_w.x, _w.y, _w.z, ex, ey, ez, this.locked ? 0.034 : 0.02 + 0.012 * k, col[0], col[1] * 0.8 + 0.15, col[2] + 0.1, 0.55 * pulse, 1, 1);   // cuerpo
      st.add(_w.x, _w.y, _w.z, ex, ey, ez, 0.009, 1, 1, 1, 0.95, 1, 1);                                                  // núcleo blanco
      st.add(P.x, P.y + 1.8, P.z, P.x, P.y + 46, P.z, 0.07, col[0], col[1], col[2], 0.3 + 0.25 * pulse, 1, 1);          // pilar de luz: se ve desde lejos quién te apunta
      st.add(P.x, 0.02, P.z, P.x + Math.cos(this.age * 6) * 1.6, 0.02, P.z + Math.sin(this.age * 6) * 1.6, 0.03, col[0], col[1], col[2], 0.5, 1, 1);
      G.fx.flare(_t.set(ex - _v.x * 1.5, ey - _v.y * 1.5, ez - _v.z * 1.5), 0.25 + 0.55 * k + (this.locked ? 0.3 : 0), col, 0.08, 3);                      // punto de impacto del láser
      G.fx.mark(this.lock.x, this.lock.z, 0.5 + 1.1 * (1 - k), 0.08, col);
      G.fx.ring(_t.set(_w.x, _w.y, _w.z), 0.12 + 0.35 * ((this.age * 2.2) % 1), 0.1, col, 0.1);
      this.arrowT = (this.arrowT || 0) - dt; if (this.arrowT <= 0) { this.arrowT = 0.45; G.ui.damageFrom(P); }                                                  // flecha en pantalla hacia el francotirador
      if (!this.locked && Math.random() < dt * 25) G.fx.sparks(_t.set(_w.x + _v.x * R.range(1, end), _w.y + _v.y * R.range(1, end), _w.z + _v.z * R.range(1, end)), 1, { speed: 0.5, color: col, size: 0.04, life: 0.3 });
      this.setGlow(_w.x, _w.y, _w.z, 0.5 + 0.85 * k, col, 0.45 + 0.45 * k);   // 5.2: antes 2.2 m de halo (con el apagón tapaba media pantalla)
      if (!playing || !los && this.aim > 0.45) { this.state = 'idle'; this.cd = 1.2; }
      else if (this.aim <= 0) this.fire();
    }
    this.tickFlash(dt);
  }
  fire() {
    const G = this.G; this.muzzle(_w); _t.copy(this.lock).sub(_w).normalize(); this.M.orb(_w, _t, 62, 25 + this.wave * 0.3, [1, 0.35, 0.2], 0.11, { life: 2, style: 'slug' });
    G.fx.flare(_w, 1.4, [1, 0.5, 0.3], 0.12, 3); G.fx.sparks(_w, 6, { speed: 5, color: [1, 0.6, 0.3], size: 0.05, life: 0.25, grav: 1 }); G.audio.play('turret', { pos: this.group.position, vol: 1, pitch: 0.55 }); this.recoil = 1; this.state = 'idle'; this.cd = R.range(2.6, 3.8) / (1 + 0.025 * this.wave);
  }
  muzzle(out) { this.head.updateWorldMatrix(true, false); return out.set(0, 0, -2.45).applyMatrix4(this.head.matrixWorld); }
  relocate() {
    const G = this.G, top = CFG.ARENA_R - 5, [x, z] = G.world.randomSpot(Math.min(28, top - 10), Math.min(46, top), 1.2, G.head, 14), P = this.group.position; G.fx.beam(P.x, 0, P.z, P.x, 14, P.z, 0.3, [1, 0.3, 0.2], 0.5, 1); P.x = x; P.z = z; G.fx.ring(_v.set(x, 0.3, z), 0.4, 3, [1, 0.3, 0.2], 0.6);
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.5, { shake: 0.3 }); G.fx.sparks(p, 30, { speed: 8, color: [1, 0.4, 0.2], size: 0.08, life: 0.9, grav: 9 }); G.fx.ring(p, 0.6, 6, [1, 0.4, 0.2], 0.5); G.fx.chunks(_v.copy(p), 6, 0.9, [0.6, 0.3, 0.25]); }
  onDeath() { this.hideGlow(); }
}

/* ───────────── SANADOR ─────────────
   Dron que flota detrás de los demás y los repara con un rayo verde. Se mantiene lejos de ti. Prioridad: derríbalo (la cruz roja es su punto débil). */
const HEALABLE = new Set(['medusa', 'brute', 'turret', 'leaper', 'guardian', 'sniper', 'artillery', 'boss']);
class Medic extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'medic'); const gm = geos(); this.S = 1.35; this.group.scale.setScalar(this.S); this.gateColor = [0.4, 1, 0.7];
    this.body = this.addMesh(gm.medic); this.rotor = this.addMesh(gm.medicRotor, this.group, false); this.rotor.position.y = 0.46;
    this.maxHp = this.hp = Math.round(74 * hpScale(wave, 0.1)); this.score = 230; this.cy = 0; this.radius = 0.75; this.wave = wave;
    this.defs = [{ x: 0, y: 0, z: 0, r: 0.58, zone: 'body' }, { x: 0, y: 0, z: -0.34, r: 0.22, mult: 2.4, zone: 'core', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 1.8, g.outZ); this.alt = R.range(3.4, 5.4); this.cd = R.range(2, 3); this.target = null; this.beamOn = false; this.hover = R.range(0, TAU); this.tgt = new THREE.Vector3(g.outX, this.alt, g.outZ); this.heal = 0;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt; this.rotor.rotation.y += dt * 9; this.hover += dt;
    if (this.state === 'spawn') { this.t += dt; const k = clamp(this.t / 1.1, 0, 1); P.y = lerp(1.8, this.alt, k); this.hittable = k > 0.6; this.group.scale.setScalar(this.S * (0.4 + 0.6 * k)); if (this.t > 1.1) { this.state = 'fly'; this.group.scale.setScalar(this.S); } this.tickFlash(dt); return; }
    // objetivo: el aliado herido más necesitado (o el más cercano al grupo)
    this.cd -= dt; if (!this.target || this.target.dead || this.cd <= 0) { this.pickTarget(); this.cd = 0.6; }
    const t = this.target; let heal = false;
    if (t) {
      const tp = t.group.position; _v.set(head.x - tp.x, 0, head.z - tp.z); const dl = Math.hypot(_v.x, _v.z) || 1; _v.multiplyScalar(-1 / dl);            // detrás del aliado, lejos del jugador
      this.tgt.set(tp.x + _v.x * 5.5 + Math.cos(this.hover * 0.8) * 2.5, this.alt + Math.sin(this.hover * 1.3) * 0.5, tp.z + _v.z * 5.5 + Math.sin(this.hover * 0.8) * 2.5);
      const dd = Math.hypot(tp.x - P.x, tp.z - P.z); heal = dd < 24 && t.hp < t.maxHp;
    } else { const a = this.hover * 0.25 + this.seed; this.tgt.set(Math.cos(a) * 24, this.alt, Math.sin(a) * 24); }
    // mantiene distancia del jugador
    const dh = Math.hypot(P.x - head.x, P.z - head.z); if (dh < 13) { _w.set(P.x - head.x, 0, P.z - head.z).normalize().multiplyScalar(13 - dh); this.tgt.x += _w.x * 1.2; this.tgt.z += _w.z * 1.2; }
    const rr = Math.hypot(this.tgt.x, this.tgt.z), lim = 45; if (rr > lim) { this.tgt.x *= lim / rr; this.tgt.z *= lim / rr; }
    _v.copy(this.tgt).sub(P); const L = _v.length(); _v.multiplyScalar(Math.min(6.2, L * 1.2) / (L || 1));
    this.vel.x = damp(this.vel.x, _v.x, 2.6, dt); this.vel.y = damp(this.vel.y, _v.y, 2.6, dt); this.vel.z = damp(this.vel.z, _v.z, 2.6, dt); P.addScaledVector(this.vel, dt);
    this.faceTo(head, 2.5, dt); this.group.rotation.z = damp(this.group.rotation.z, clamp(-this.vel.x * 0.05, -0.25, 0.25), 3, dt); this.group.rotation.x = damp(this.group.rotation.x, clamp(this.vel.z * 0.05, -0.25, 0.25), 3, dt);
    if (heal) {
      const rate = (t.type === 'boss' ? 5 : 15 + this.wave * 0.5) * dt; t.heal(rate); this.beamOn = true; t.center(_t); _w.set(P.x, P.y - 0.1, P.z);
      G.fx.arc(_w, _t, 0.055, [0.35, 1, 0.55], 0.9, 6, 0.22, this.seed); G.fx.arc(_w, _t, 0.025, [0.9, 1, 0.9], 0.9, 6, 0.12, this.seed + 3);
      if (Math.random() < dt * 16) G.fx.add.emit(_t.x + R.range(-0.4, 0.4), _t.y + R.range(-0.4, 0.4), _t.z + R.range(-0.4, 0.4), 0, 1.6, 0, 0.6, 0.12, 0, 0.4, 1, 0.55, 0.9, -0.5, 1, 1);
      this.setGlow(P.x, P.y - 0.3, P.z, 1.2, [0.35, 1, 0.55], 0.55);
    } else { this.beamOn = false; this.setGlow(P.x, P.y - 0.3, P.z, 0.7, [0.35, 1, 0.55], 0.28 + 0.1 * Math.sin(this.age * 4)); }
    this.tickFlash(dt);
  }
  pickTarget() {
    const P = this.group.position; let best = null, bs = -1;
    for (const e of this.M.list) {
      if (e === this || e.dead || !HEALABLE.has(e.type) || (e.spawnT && e.state === 'spawn')) continue;
      const d = Math.hypot(e.group.position.x - P.x, e.group.position.z - P.z), frac = 1 - e.hp / e.maxHp, s = frac * 3 + (e.type === 'boss' ? 0.6 : 0) - d * 0.015;
      if (s > bs) { bs = s; best = e; }
    }
    this.target = best;
  }
  deathFx(p) { const G = this.G; G.fx.explosion(p, 1.0, { color: [0.4, 1, 0.6], shake: 0.16 }); G.fx.ring(p, 0.6, 6, [0.4, 1, 0.6], 0.6); G.fx.sparks(p, 24, { speed: 7, color: [0.5, 1, 0.6], size: 0.08, life: 0.9, grav: 4 }); G.fx.sparks(p, 10, { speed: 5, color: [1, 1, 1], size: 0.06, life: 0.7, grav: 3 }); }
  onDeath() { this.hideGlow(); }
}

/* ───────────── MORTERO ─────────────
   Se queda lejos y lanza granadas en arco sobre tu posición (aparece un círculo rojo donde caerán). Su munición, a la espalda, es el punto débil. */
class Artillery extends Enemy {
  constructor(M, gate, wave) {
    super(M, 'artillery'); const gm = geos(); this.S = 1.1; this.group.scale.setScalar(this.S); this.gateColor = [1, 0.7, 0.25];
    this.body = this.addMesh(gm.artBody); this.tube = new THREE.Group(); this.tube.position.set(0, 1.32, 0.1); this.group.add(this.tube); this.addMesh(gm.artTube, this.tube); this.tube.rotation.x = 1.0;
    this.maxHp = this.hp = Math.round(270 * hpScale(wave, 0.12)); this.score = 420; this.armor = 0.55; this.cy = 1.1; this.radius = 1.3; this.wave = wave; this.stunImmune = true;
    this.defs = [{ x: 0, y: 0.75, z: 0, r: 1.0, zone: 'armor' }, { x: 0, y: 1.2, z: -0.1, r: 0.5, zone: 'armor' }, { x: 0, y: 1.45, z: 1.0, r: 0.5, mult: 2.2, zone: 'mochila', weak: true }, { x: -0.4, y: 1.15, z: -0.7, r: 0.3, mult: 1.6, zone: 'cabina', weak: true }];
    const g = M.G.world.gates[gate]; this.group.position.set(g.outX, 0, g.outZ); this.speed = 2.0 + wave * 0.03; this.cd = R.range(3, 4.5); this.queue = 0; this.shotT = 0; this.recoil = 0; this.walk = 0; this.salvo = wave >= 16 ? 4 : wave >= 11 ? 3 : 2; this.drop = 0;
  }
  update(dt) {
    const G = this.G, P = this.group.position, head = G.head; this.age += dt;
    if (this.state === 'spawn') { this.t += dt; this.hittable = this.t > 0.8; this.group.scale.setScalar(this.S * (0.5 + 0.5 * clamp(this.t / 1.0, 0, 1))); if (this.t > 1.2) { this.state = 'siege'; this.group.scale.setScalar(this.S); } this.tickFlash(dt); return; }
    const dist = Math.hypot(head.x - P.x, head.z - P.z), playing = G.state === 'playing' && G.player.alive;
    this.faceTo(head, 0.9, dt);
    // apunta el tubo según la distancia (más lejos = más inclinado)
    this.tube.rotation.x = damp(this.tube.rotation.x, clamp(0.95 + dist * 0.008, 0.9, 1.25) - this.recoil * 0.06, 6, dt); this.recoil = Math.max(0, this.recoil - dt * 3); this.tube.position.z = 0.1 + this.recoil * 0.3;
    // mantiene la distancia (retrocede si te acercas, avanza si te alejas)
    let s = 0; if (this.queue <= 0) { if (dist < 17) s = -this.speed * 1.2; else if (dist > 31) s = this.speed; }
    if (s !== 0) { const yaw = this.group.rotation.y; this.slide(dt, -Math.sin(yaw), -Math.cos(yaw), s, 1.3, 39); if (Math.random() < dt * 8) G.fx.puff(_v.set(P.x + R.range(-0.8, 0.8), 0.15, P.z + R.range(-0.8, 0.8)), 0.4, 0.5, [0.35, 0.33, 0.3], 0.3); }
    this.walk += Math.abs(s) * dt * 2; this.body.position.y = Math.sin(this.walk * 3) * 0.015;
    if (this.queue > 0) {
      this.muzzle(_w); this.setGlow(_w.x, _w.y, _w.z, 0.7 + 0.6 * Math.sin(this.age * 25) ** 2, [1, 0.6, 0.2], 0.5); this.shotT -= dt;
      if (this.shotT <= 0 && playing) { this.shoot(head, dist); this.queue--; this.shotT = 0.5; if (this.queue <= 0) this.cd = R.range(4.2, 5.6) / (1 + 0.02 * this.wave); }
      else if (!playing) this.queue = 0;
    } else {
      this.setGlow(P.x, P.y + 1.8, P.z + 0.4, 0.5, [1, 0.6, 0.2], 0.22); this.cd -= dt;
      if (this.cd <= 0 && playing && dist > 9 && dist < 44) { this.queue = this.salvo; this.shotT = 0.9; G.audio.play('charge', { pos: P, dur: 0.9, vol: 0.6, pitch: 0.6 }); G.ui.hint('¡Morteros! Huye de los círculos rojos', 2.2); }
    }
    this.tickFlash(dt);
  }
  shoot(head, dist) {
    const G = this.G, i = this.salvo - this.queue; this.muzzle(_w); const T = clamp(1.5 + dist * 0.022, 1.7, 2.6), pv = G.player.vel;
    const a = R.range(0, TAU), spread = i === 0 ? 0.6 : 1.6 + i * 1.1, tx = head.x + pv.x * T * 0.6 + Math.cos(a) * spread, tz = head.z + pv.z * T * 0.6 + Math.sin(a) * spread, p = { x: tx, z: tz }, rr = Math.hypot(tx, tz); if (rr > 43) { p.x *= 43 / rr; p.z *= 43 / rr; }
    this.M.shell(_w, p.x, p.z, T, 30, 3.5, [1, 0.6, 0.2], { r: 0.34, markColor: [1, 0.35, 0.12] });
    G.fx.flare(_w, 1.6, [1, 0.7, 0.3], 0.14, 3); G.fx.puff(_w, 0.9, 1.0, [0.45, 0.42, 0.4], 0.5); G.fx.sparks(_w, 8, { speed: 5, color: [1, 0.7, 0.3], size: 0.06, life: 0.3, grav: 3 }); G.audio.play('boom', { pos: this.group.position, vol: 0.6, pitch: 1.5 }); this.recoil = 1;
  }
  muzzle(out) { this.tube.updateWorldMatrix(true, false); return out.set(0, 0, -1.8).applyMatrix4(this.tube.matrixWorld); }
  deathFx(p) {
    const G = this.G; G.fx.explosion(p, 2.0, { shake: 0.55 }); G.fx.shockwave(p.x, p.z, 7, [1, 0.6, 0.25], 0.6); G.fx.sparks(p, 40, { speed: 9, color: [1, 0.6, 0.2], size: 0.09, life: 1.0, grav: 9 }); G.fx.chunks(_v.copy(p), 10, 1.2, [0.9, 0.5, 0.2]);
    for (let i = 0; i < 3; i++) setTimeout(() => G.fx.explosion(_w.set(p.x + R.range(-1.2, 1.2), p.y + R.range(-0.4, 0.8), p.z + R.range(-1.2, 1.2)), 0.9, { shake: 0.2 }), 90 + i * 110);
  }
  onDeath() { this.hideGlow(); }
}

export const EXTRA = { leaper: Leaper, guardian: Guardian, sniper: Sniper, medic: Medic, artillery: Artillery };
