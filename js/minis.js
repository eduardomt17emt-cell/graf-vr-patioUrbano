// minis.js — MINI JEFES: enemigos conocidos en versión gigante, con nombre, barra de vida, adornos propios, ataques especiales
// y premio asegurado (botiquín, escudo, tiempo bala, refrigerante y chatarra ×8). Salen en las oleadas 3, 8, 11, 14, 16 y 18 y, en el
// modo infinito, a veces en las oleadas sin jefe.
//   MEDUSA REINA (3)      corona y halo de gemas · anillos eléctricos con hueco, suelta crías y, furiosa, llama rayos
//   COLOSO DE ASEDIO (8)  lanzamorteros al hombro y cuernos de oro · bombardeo de granadas y pisotón con onda expansiva
//   CAZADOR ALFA (14)     melena y púas de oro · saltos dobles con onda al caer y llama a la manada
//   CENTINELA (18)        ojo láser y escudo con oro · láser giratorio y golpe de escudo con onda
//   EXCAVADORA (11)       topo gigante con pala y escapes · cada salida suelta una onda, lanza rocas y, furiosa, cría topos (5.3)
//   REINA TEJEDORA (16)   araña con corona y sacos de huevos · abanico de telarañas y crías al 70 % y al 35 % (5.3)
import * as THREE from 'three';
import { clamp, R, TAU } from './util.js';
import { merge, bx, cy, sp, tor, cn, oc, rod, ring, mirror, lazy } from './enemybase.js';
import { Hazards, ringClamp, AR } from './bossmoves.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const HP = Math.PI / 2;
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();

export const MINIS = {
  reina: { wave: 3, base: 'medusa', name: 'MEDUSA REINA', say: 'Medusa reina', sub: 'Reina de las medusas', f: 2.3, hp: 22, accent: '#8dff3a', accent2: '#ff4fd0', col: [0.55, 1, 0.3],
    tip: 'MEDUSA REINA: dispara a su núcleo cian · cruza sus anillos eléctricos por el hueco (columna verde) o con impulso' },
  asedio: { wave: 8, base: 'brute', name: 'COLOSO DE ASEDIO', say: 'Coloso de asedio', sub: 'Lanzamorteros blindado', f: 1.55, hp: 2.6, accent: '#ff7a1a', accent2: '#ffd23a', col: [1, 0.55, 0.15],
    tip: 'COLOSO DE ASEDIO: apunta a la cabeza o al reactor · huye de los círculos rojos y cruza su onda con impulso' },
  alfa: { wave: 14, base: 'leaper', name: 'CAZADOR ALFA', say: 'Cazador alfa', sub: 'Líder de la manada', f: 1.9, hp: 13, accent: '#d46bff', accent2: '#ff4f7a', col: [0.9, 0.4, 1],
    tip: 'CAZADOR ALFA: salta dos veces seguidas · muévete cuando se agache y dispara a su cabeza' },
  centinela: { wave: 18, base: 'guardian', name: 'CENTINELA', say: 'Centinela', sub: 'Guardián del láser', f: 1.5, hp: 2.0, accent: '#4fb6ff', accent2: '#ff4f4f', col: [0.4, 0.8, 1],
    tip: 'CENTINELA: su escudo para las balas · cruza el láser giratorio con impulso y dispárale cuando abra el escudo o por la espalda' },
  excavadora: { wave: 11, base: 'mole', name: 'EXCAVADORA', say: 'Excavadora', sub: 'Topo de demolición', f: 1.6, hp: 5.5, accent: '#ffb020', accent2: '#ff5a1a', col: [1, 0.65, 0.15],
    tip: 'EXCAVADORA: sal de su círculo naranja · al salir suelta una onda (crúzala con impulso) · dispárale al motor de la espalda' },
  tormenta: { wave: 6, base: 'pulsar', name: 'NÚCLEO TORMENTA', say: 'Núcleo tormenta', sub: 'Pulsar de la subestación', f: 1.7, hp: 5, accent: '#b48cff', accent2: '#5ad1ff', col: [0.62, 0.45, 1],
    tip: 'NÚCLEO TORMENTA: cada pulso trae rayos al piso · sal de los círculos violetas · su núcleo brillante es el punto débil' },
  grua: { wave: 9, base: 'magnet', name: 'GRÚA MAGNÉTICA', say: 'Grúa magnética', sub: 'Electroimán del patio de maniobras', f: 1.45, hp: 5.5, accent: '#ff4a4a', accent2: '#5aa0ff', col: [1, 0.35, 0.3],
    tip: 'GRÚA MAGNÉTICA: te jala más fuerte y te avienta chatarra mientras jala · corre de lado y dispárale al núcleo dorado' },
  prisma: { wave: 7, base: 'espejo', name: 'PRISMA', say: 'Prisma', sub: 'Espejo blindado de la subestación', f: 1.5, hp: 5.5, accent: '#d8ecff', accent2: '#7fd6ff', col: [0.75, 0.92, 1],
    tip: 'PRISMA: te regresa tus balas partidas en tres y dispara en abanico · dale por la espalda, cuando levanta el espejo o con explosivos' },
  baluarte: { wave: 13, base: 'warden', name: 'BALUARTE', say: 'Baluarte', sub: 'Torre de escudos de la cuadrilla', f: 1.4, hp: 6, accent: '#46e0ff', accent2: '#ffd23a', col: [0.3, 0.88, 1],
    tip: 'BALUARTE: su cúpula gigante protege a todos, lanza burbujas de plasma y te empuja con ondas · derríbale el plato de arriba' },
  escuadra: { wave: 12, base: 'bomber', name: 'ALA DE ACERO', say: 'Ala de acero', sub: 'Bombardero pesado de la escuadrilla', f: 1.35, hp: 5.5, accent: '#ff9a3c', accent2: '#ffd23a', col: [1, 0.6, 0.2],
    tip: 'ALA DE ACERO: suelta bombas en abanico y en su furia lanza misiles a tu alrededor · su bodega de abajo es el punto débil' },
  tejedora: { wave: 16, base: 'weaver', name: 'REINA TEJEDORA', say: 'Reina tejedora', sub: 'Madre de las arañas', f: 1.75, hp: 7, accent: '#e6efff', accent2: '#a066ff', col: [0.85, 0.9, 1],
    tip: 'REINA TEJEDORA: lanza abanicos de telaraña y suelta crías · dispárale a la cabeza y no pises las redes blancas' },
};
export const MINI_BY_WAVE = Object.fromEntries(Object.entries(MINIS).map(([id, d]) => [d.wave, id]));
export const MINI_TITLES = Object.values(MINIS).map((d) => d.name);
export const MINI_DEMOS = Object.entries(MINIS).map(([id, d]) => ({ label: d.name + ' · ' + d.wave, wave: d.wave, mini: id })).sort((a, b) => a.wave - b.wave);   // 5.4: por oleada

/* ───────────── adornos (coordenadas locales del modelo original; la escala del grupo los agranda) ───────────── */
const GEO = lazy(() => ({
  // corona de oro con gemas sobre la campana, faldón magenta con flecos y un halo de gemas que gira
  reina: merge([
    tor(0.2, 0.03, 'gold', 0, 0.4, 0, HP, 0, 0, 20), ...ring(8, (i, a) => cn(0.035, 0.18, 'gold', Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.2, 0, 0, 0, 6)),
    ...ring(8, (i, a) => sp(0.03, i % 2 ? 'magenta' : 'eyeCyan', Math.cos(a + 0.39) * 0.21, 0.42, Math.sin(a + 0.39) * 0.21, 1, 1, 1, 6)), oc(0.07, 'magenta', 0, 0.66, 0, 1, 1.5, 1),
    tor(0.535, 0.028, 'magenta', 0, -0.07, 0, HP, 0, 0, 28), ...ring(12, (i, a) => cn(0.035, 0.14, 'pink', Math.cos(a) * 0.53, -0.15, Math.sin(a) * 0.53, Math.PI, 0, 0, 5)),
  ]),
  reinaHalo: merge([tor(0.8, 0.014, 'gold', 0, 0.28, 0, HP, 0, 0, 40), ...ring(6, (i, a) => oc(0.07, i % 2 ? 'magenta' : 'eyeCyan', Math.cos(a) * 0.8, 0.28, Math.sin(a) * 0.8, 1, 1.6, 1))]),
  // lanzamorteros de 4 tubos en el hombro izquierdo, cuernos y cresta de oro, placas doradas y emblema en el pecho
  asedio: merge([
    bx(0.46, 0.36, 0.56, 'metalDark', -0.84, 3.04, 0.06), bx(0.5, 0.06, 0.6, 'gold', -0.84, 2.88, 0.06), bx(0.5, 0.05, 0.6, 'flame', -0.84, 3.2, 0.06),
    ...[[-0.95, -0.08], [-0.73, -0.08], [-0.95, 0.2], [-0.73, 0.2]].flatMap(([x, z]) => [cy(0.075, 0.085, 0.36, 'metalMid', x, 3.36, z, -0.3, 0, 0, 8), cy(0.062, 0.062, 0.03, 'hot', x, 3.53, z - 0.05, -0.3, 0, 0, 8)]),
    ...mirror([cn(0.07, 0.46, 'gold', 0.26, 3.32, -0.02, 0, 0, -0.75, 6), bx(0.06, 0.24, 0.3, 'gold', 0.21, 3.08, -0.02)]), bx(0.34, 0.04, 0.06, 'flame', 0, 3.17, -0.23),
    bx(1.0, 0.07, 0.64, 'gold', 0, 1.6, 0), bx(1.34, 0.05, 0.88, 'gold', 0, 2.83, 0), cn(0.07, 0.32, 'gold', 0.92, 3.02, -0.1, 0, 0, -0.35, 5), cn(0.07, 0.3, 'gold', 0.8, 3.06, 0.14, 0, 0, -0.2, 5),
    oc(0.12, 'flame', 0, 2.05, -0.36, 1, 1, 0.5), bx(0.62, 0.05, 0.05, 'gold', 0, 2.62, -0.45),
  ]),
  // púas doradas en el lomo, melena carmesí, ojos magenta, guadañas con filo de oro y aguijón dorado
  alfa: merge([
    bx(0.48, 0.05, 0.6, 'crimson', 0, 0.875, 0.06), ...ring(5, (i) => cn(0.05, 0.26 + (i === 2 ? 0.08 : 0), 'gold', 0, 0.98, -0.25 + i * 0.19, 0.55, 0, 0, 5)),
    ...mirror([cn(0.045, 0.3, 'crimson', 0.12, 0.86, -0.42, 0.9, 0, -0.35, 5), cn(0.045, 0.26, 'crimson', 0.2, 0.8, -0.36, 1.0, 0, -0.7, 5), sp(0.07, 'magenta', 0.11, 0.71, -0.76, 1, 0.8, 0.7, 8),
      rod(0.34, 0.86, -1.0, 0.3, 0.3, -1.4, 0.055, 0.012, 'gold', 5)]),
    cn(0.1, 0.42, 'gold', 0, 1.56, 1.14, -0.9, 0, 0, 6),
  ]),
  // ojo láser en la frente, cresta y hombreras de oro, emblema rojo en el pecho
  centinela: merge([
    cy(0.1, 0.12, 0.16, 'metalLight', 0, 2.58, -0.28, HP, 0, 0, 10), sp(0.085, 'eyeRed', 0, 2.58, -0.37, 1, 1, 0.8, 10), tor(0.11, 0.02, 'gold', 0, 2.58, -0.36, 0, 0, 0, 14),
    ...[-0.12, 0, 0.12].map((x, i) => cn(0.05, i === 1 ? 0.42 : 0.3, 'gold', x, 2.8 + (i === 1 ? 0.06 : 0), 0.02, 0.15, 0, -x * 1.5, 5)),
    ...mirror([bx(0.46, 0.06, 0.56, 'gold', 0.7, 2.42, 0, 0, 0, 0.14), cn(0.08, 0.42, 'gold', 0.95, 2.52, 0, 0, 0, -0.75, 5)]),
    bx(0.36, 0.06, 0.08, 'crimson', 0, 1.95, -0.42), oc(0.13, 'eyeRed', 0, 1.7, -0.45, 1, 1, 0.5),
  ]),
  centinelaShield: merge([tor(1.06, 0.045, 'gold', 0, 0, -0.02, 0, 0, 0, 28), sp(0.22, 'crimson', 0, 0, -0.08, 1, 1, 0.45, 12), sp(0.08, 'eyeRed', 0, 0, -0.17, 1, 1, 0.6, 8),
    ...ring(4, (i, a) => cn(0.07, 0.3, 'gold', Math.cos(a + 0.78) * 1.1, Math.sin(a + 0.78) * 1.1, -0.02, 0, 0, a + 0.78 - HP, 5))]),
  // pala frontal con dientes de oro, escapes dobles con humo, franjas de peligro y faro giratorio (luz ámbar)
  excavadora: merge([
    bx(1.24, 0.5, 0.1, 'metalDark', 0, 0.32, -1.02, -0.35, 0, 0), ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => cn(0.06, 0.18, 'gold', x, 0.08, -1.12, -2.0, 0, 0, 4)),
    ...mirror([rod(0.58, 0.5, -0.8, 0.5, 0.45, -0.98, 0.05, 0.04, 'metalMid', 5), cy(0.08, 0.09, 0.5, 'metalMid', 0.32, 1.3, 0.42, 0, 0, 0, 8), cy(0.1, 0.08, 0.06, 'black', 0.32, 1.56, 0.42, 0, 0, 0, 8)]),
    ...[-0.36, -0.12, 0.12, 0.36].map((x, i) => bx(0.12, 0.08, 1.25, i % 2 ? 'black' : 'yellow', x, 1.1, 0.05)), cy(0.12, 0.14, 0.12, 'metalDark', 0, 1.18, -0.25, 0, 0, 0, 10), sp(0.1, 'amber', 0, 1.29, -0.25, 1, 0.7, 1, 10),
  ]),
  // corona de púas de hueso, sacos de huevos violetas en el lomo y franjas doradas
  tejedora: merge([
    ...ring(5, (i, a) => cn(0.04, 0.26, 'bone', Math.cos(a * 0.5 - 1) * 0.22, 1.28, -0.38 + Math.sin(a * 0.5 - 1) * 0.08, -0.4, 0, (i - 2) * 0.25, 5)),
    ...[[-0.26, 0.55], [0.26, 0.55], [0, 0.85], [-0.2, 0.25], [0.2, 0.25]].map(([x, z]) => sp(0.13, 'violet', x, 1.5 - Math.abs(z - 0.5) * 0.25, z, 1, 0.8, 1, 8)),
    ...mirror([bx(0.04, 0.03, 0.7, 'gold', 0.33, 1.38, 0.45, 0, 0, -0.6)]), tor(0.26, 0.025, 'gold', 0, 1.0, -0.32, 0, 0, 0, 16),
  ]),
  // corona de pararrayos con puntas eléctricas, halo violeta y aros dorados (alrededor del núcleo)
  tormenta: merge([
    ...ring(6, (i, a) => cn(0.06, 0.55, 'gold', Math.cos(a) * 0.86, 0.1, Math.sin(a) * 0.86, 0, -a, -HP + 0.25)), ...ring(6, (i, a) => sp(0.075, 'eyeCyan', Math.cos(a) * 1.13, 0.17, Math.sin(a) * 1.13, 1, 1, 1, 8)),
    tor(1.0, 0.035, 'violet', 0, 0.02, 0, HP, 0, 0, 28), tor(0.62, 0.03, 'gold', 0, 0.62, 0, HP, 0, 0, 18), cn(0.1, 0.5, 'gold', 0, 0.95, 0), sp(0.08, 'eyeCyan', 0, 1.22, 0, 1, 1, 1, 8),
  ]),
  // GRÚA MAGNÉTICA: cabina con franjas de peligro, torreta con faros ámbar y escapes
  grua: merge([bx(0.84, 0.06, 0.64, 'yellow', 0, 1.46, 0.3), ...[-0.3, -0.1, 0.1, 0.3].map((x) => bx(0.08, 0.062, 0.66, 'black', x, 1.465, 0.3, 0, 0, 0.5)),
    ...mirror([sp(0.07, 'amber', 0.42, 1.5, -0.02, 1, 1, 1, 8), cy(0.06, 0.07, 0.45, 'metalDark', 0.45, 1.25, 0.62, 0, 0, 0, 8), cy(0.05, 0.05, 0.05, 'hot', 0.45, 1.5, 0.62, 0, 0, 0, 8)]),
    cy(0.1, 0.1, 0.08, 'amber', 0, 1.8, 0.5, 0, 0, 0, 10), bx(1.3, 0.12, 0.12, 'yellow', 0, 0.98, -0.72)]),
  // PRISMA: corona de cristales sobre la cabeza, aros dorados y aletas de cristal a los lados
  prisma: merge([...ring(5, (i, a) => cn(0.07, 0.42, 'ice', Math.cos(a) * 0.2, 2.08, 0.05 + Math.sin(a) * 0.2, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35, 6)), cn(0.09, 0.55, 'ice', 0, 2.15, 0.05, 0, 0, 0, 6),
    tor(0.47, 0.025, 'gold', 0, 1.2, 0.05, HP, 0, 0, 24), tor(0.47, 0.025, 'gold', 0, 1.5, 0.05, HP, 0, 0, 24), ...mirror([cn(0.12, 0.6, 'ice', 0.52, 1.35, 0.15, 0, 0, -HP + 0.4, 4)])]),
  // BALUARTE: cuatro emisores de escudo con punta amarilla, placas de blindaje y un segundo aro alrededor del plato
  baluarte: merge([...ring(4, (i, a) => cy(0.06, 0.09, 0.9, 'metalMid', Math.cos(a + 0.78) * 0.62, 1.55, Math.sin(a + 0.78) * 0.62, 0, 0, 0, 6)), ...ring(4, (i, a) => sp(0.08, 'yellow', Math.cos(a + 0.78) * 0.62, 2.03, Math.sin(a + 0.78) * 0.62, 1, 1, 1, 8)),
    ...ring(6, (i, a) => bx(0.36, 0.3, 0.06, 'steel', Math.cos(a) * 0.53, 1.15, Math.sin(a) * 0.53, 0, -a + HP, 0)), tor(0.75, 0.035, 'eyeCyan', 0, 1.05, 0, HP, 0, 0, 28), tor(0.3, 0.03, 'yellow', 0, 2.05, 0, HP, 0, 0, 16)]),
  // ALA DE ACERO: góndolas de misiles bajo las alas, aletas de cola extra y franja en la nariz
  escuadra: merge([...mirror([cy(0.12, 0.12, 0.9, 'metalDark', 1.15, -0.18, 0.2, HP, 0, 0, 10), ...[-0.2, 0.05, 0.3].map((z) => cn(0.05, 0.22, 'red', 1.15, -0.18, z - 0.35, -HP, 0, 0, 6)),
    bx(0.06, 0.5, 0.45, 'orange', 0.35, 0.3, 0.62, 0, 0, 0.35)]), bx(0.52, 0.06, 0.16, 'yellow', 0, 0.16, -0.85), sp(0.13, 'eyeRed', 0, 0.06, -1.2, 1, 0.7, 1, 8)]),
  floor: new THREE.RingGeometry(1.25, 1.42, 48).rotateX(-HP),
}));
const ringMat = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
// arma la geometría y compila el material del anillo antes de la oleada (sin tirones al aparecer)
export const warmMinis = (G) => { GEO(); if (warmMinis.done || !G) return; warmMinis.done = true; const m = new THREE.Mesh(GEO().floor, ringMat([1, 1, 1])); m.position.y = -50; G.scene.add(m); try { G.renderer.compile(m, G.camera); } catch (e) { /* opcional */ } G.scene.remove(m); };

const DECOR = {
  reina(e) {
    const g = GEO(); e.addMesh(g.reina, e.body, false); e.halo = new THREE.Group(); e.group.add(e.halo); e.addMesh(g.reinaHalo, e.halo, false);
    e.alt = R.range(7.6, 9); e.orbitR = R.range(12, 16); e.start.y = 8.2; e.speed *= 0.85; e.shotDmg *= 1.25; e.defs[1].r = 0.3;     // núcleo proporcionalmente más chico
  },
  asedio(e) { e.addMesh(GEO().asedio, e.body, false); e.speed *= 1.1; },
  alfa(e) { e.addMesh(GEO().alfa, e.body, false); e.speed *= 1.12; },
  centinela(e) { e.addMesh(GEO().centinela, e.body, false); e.addMesh(GEO().centinelaShield, e.shield, false); e.speed *= 1.15; },
  excavadora(e) {
    e.addMesh(GEO().excavadora, e.body, false); e.speed *= 0.9; e.mk.dig = 0; e.mk.rocks = 0;
    const b0 = e.burst.bind(e);
    e.burst = () => {                                                                          // cada salida: onda que se cruza con impulso y rocas
      b0(); const G = e.G, P = e.group.position, d = MINIS.excavadora, rage = e.mphase > 1; e.mk.dig++;
      e.hz.wave(P.x, P.z, { speed: 12, max: rage ? 13 : 10, dmg: 14, color: d.col, width: 0.9 }); tip(e, 'wave', '¡La EXCAVADORA suelta una onda al salir! Crúzala con impulso', 2.8);
      const n = rage ? 5 : 3; _w.set(P.x, 1.6, P.z);
      for (let i = 0; i < n; i++) { const a = R.range(0, TAU), r = R.range(2.6, 6), [tx, tz] = ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 3); G.enemies.shell(_w, tx, tz, 1.1 + i * 0.12, 12, 2.2, [0.7, 0.55, 0.4], { r: 0.3, markColor: [1, 0.5, 0.15] }); }
      if (rage && e.mk.dig % 2 === 0 && G.enemies.list.filter((o) => o.type === 'mole' && !o.mini && !o.dead).length < 3) {
        for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), x = P.x + Math.cos(a) * 3.2, z = P.z + Math.sin(a) * 3.2; if (G.world.isFree(x, z, 0.8)) G.enemies.spawn('mole', 0, { at: { x, z }, weak: true, quiet: true }); }
        tip(e, 'pups', '¡La EXCAVADORA trajo más topos! Son débiles: bájalos rápido', 2.6);
      }
    };
  },
  tormenta(e) {
    e.addMesh(GEO().tormenta, e.core, false); e.spd *= 0.85; e.mk.zap = 4.5;
    const r0 = e.release.bind(e);
    e.release = () => {                                                                        // cada pulso: onda con hueco y rayos que caen cerca de ti
      r0(); const G = e.G, P = e.group.position, d = MINIS.tormenta, rage = e.mphase > 1, pa = Math.atan2(G.head.z - P.z, G.head.x - P.x);
      e.hz.wave(P.x, P.z, { speed: 9, max: 15, dmg: 12, color: d.col, gap: [pa + R.range(0.7, 1.2) * R.sign(), 1.0], width: 0.9, shock: false });
      bolts(e, rage ? 4 : 3); tip(e, 'storm', '¡Rayos! Sal de los círculos violetas antes de que caigan', 2.6);
    };
  },
  grua(e) {
    e.addMesh(GEO().grua, e.group, false); e.slamR = 6.5; e.pullK = 1.35; e.mk.junk = 0;
    e.onPull = (dt) => {                                                                          // mientras jala, le avienta chatarra que vuela hacia ti
      const G = e.G, P = e.group.position; if ((e.mk.junk -= dt) > 0 || !free(G)) return; e.mk.junk = e.mphase > 1 ? 0.32 : 0.5;
      const a = R.range(0, TAU), o = _v.set(P.x + Math.cos(a) * 2.5, R.range(1.2, 2.6), P.z + Math.sin(a) * 2.5), d = _w.copy(G.head).sub(o).normalize();
      e.M.orb(o, d, 9 + e.mphase * 2, 8, [0.62, 0.6, 0.66], 0.26, { style: 'grenade' }); tip(e, 'junk', '¡Te avienta chatarra mientras te jala! Muévete de lado: los pedazos van en línea recta', 3);
    };
  },
  prisma(e) {
    e.addMesh(GEO().prisma, e.group, false); e.fan = 3; e.boltCol = [0.8, 0.95, 1]; e.spd *= 0.9;
    e.onReflect = (p, d) => {                                                                     // la bala regresa partida en tres
      const G = e.G; for (const s of [-1, 1]) { const a = s * 0.22, c = Math.cos(a), sn = Math.sin(a); _w.set(d.x * c - d.z * sn, d.y, d.x * sn + d.z * c); e.M.orb(p, _w, 10, 4 + Math.min(G.wave, 30) * 0.12, [0.75, 0.92, 1], 0.1, { style: 'bullet', nofx: true }); }
      tip(e, 'split', '¡El PRISMA parte tus balas en tres! No le dispares al espejo: rodéalo', 2.8);
    };
  },
  baluarte(e) { e.addMesh(GEO().baluarte, e.group, false); e.R = 7; e.dome.scale.setScalar(e.R); e.spd *= 0.85; e.mk.orb = 3.5; e.mk.push = 6; },
  escuadra(e) {
    e.addMesh(GEO().escuadra, e.body, false); e.bombGap = 0.36; e.spd *= 0.92;
    e.onBomb = (tx, tz, fx, fz) => {                                                              // bombas en abanico: una a cada lado de la línea
      if (e.mphase < 2 && (e.mk.fan = !e.mk.fan)) return;                                          // fuera de su furia, el abanico va una pasada sí y otra no
      const G = e.G, P = e.group.position, k = e.group.scale.y, w = e.mphase > 1 ? 3.2 : 2.4;
      for (const s of [-1, 1]) e.M.shell(_v.set(P.x, P.y + e.body.position.y * k - 0.3, P.z), tx + fz * w * s, tz - fx * w * s, 1.0, 12, 1.5, MINIS.escuadra.col, { r: 0.22, markColor: [1, 0.45, 0.1] });
    };
  },
  tejedora(e) {
    e.addMesh(GEO().tejedora, e.body, false); e.spd *= 0.9;
    const s0 = e.shoot.bind(e);
    e.shoot = (head, dist) => {                                                                // abanico de telarañas (3, furiosa 5)
      const G = e.G, n = e.mphase > 1 ? 5 : 3, pv = G.player.vel, sv = { x: pv.x, z: pv.z };
      for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 2.4, yaw = Math.atan2(head.x - e.group.position.x, head.z - e.group.position.z), ox = Math.cos(yaw) * off, oz = -Math.sin(yaw) * off; s0({ x: head.x + ox, y: head.y, z: head.z + oz }, dist); }
      pv.x = sv.x; pv.z = sv.z; tip(e, 'fan', '¡ABANICO DE TELARAÑAS! Busca el hueco entre las redes', 2.6);
    };
  },
};

// rayos del NÚCLEO TORMENTA: círculos marcados cerca de ti que caen con un relámpago (uno siempre donde estás)
function bolts(e, n) {
  const G = e.G, c = MINIS.tormenta.col;
  for (let i = 0; i < n; i++) { const a = R.range(0, TAU), r = i === 0 ? 0 : R.range(2.4, 6.5), [x, z] = ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 3); e.hz.strike(x, z, 1.5, 1.05 + i * 0.18, { dmg: 13, color: c, mark: [0.7, 0.45, 1] }); }
  G.audio.play('charge', { pos: e.group.position, dur: 0.9, vol: 0.6, pitch: 1.5 });
}
// punto del mundo a partir de un punto local de una pieza
const at = (obj, x, y, z, out) => { obj.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(obj.matrixWorld); };
const free = (G) => G.state === 'playing' && G.player.alive;
function tip(e, id, text, s = 3) { const G = e.G; if (!G._miniTips) G._miniTips = {}; if (G._miniTips[id]) return; G._miniTips[id] = 1; G.ui.hint(text, s); }

/* ───────────── ataques especiales (después de la conducta normal del enemigo) ───────────── */
const AI = {
  // MEDUSA REINA: carga (rayos al piso) → anillo eléctrico con hueco; suelta crías; furiosa: dos anillos y lluvia de rayos
  reina(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk, head = G.head, rage = e.mphase > 1, d = MINIS.reina;
    e.halo.rotation.y += dt * (rage ? 1.6 : 0.9); e.halo.position.y = Math.sin(e.age * 1.3) * 0.04;
    if (e.state === 'spawn' || !free(G)) return;
    k.ring -= dt; k.brood -= dt; k.storm -= dt;
    if (k.act === 'ring') {
      k.t += dt; const f = clamp(k.t / 1.2, 0, 1);
      if (k.t < 1.25) { e.glowRaw(P.x, P.y, P.z, 3 + 6 * f, d.col, 0.35 + 0.55 * f); if (Math.random() < dt * 18) { const a = R.range(0, TAU), r = R.range(1, 5); G.fx.arc(_w.set(P.x, P.y - 1.5, P.z), _t.set(P.x + Math.cos(a) * r, 0.1, P.z + Math.sin(a) * r), 0.06, [0.6, 1, 0.4], 1, 6, 0.4, R.int(0, 99)); } }
      if (k.t >= 1.2 && !k.fired) { k.fired = 1; k.gap = R.range(0, TAU); this.ringWave(e, k.gap); }
      if (rage && k.t >= 2.1 && k.fired === 1) { k.fired = 2; this.ringWave(e, k.gap + Math.PI + R.range(-0.7, 0.7)); }
      if (k.t > (rage ? 2.3 : 1.5)) { k.act = null; k.ring = rage ? 7 : 9.5; }
    } else if (k.ring <= 0 && Math.hypot(head.x - P.x, head.z - P.z) < 30) {
      k.act = 'ring'; k.t = 0; k.fired = 0; G.audio.play('charge', { pos: P, dur: 1.2, vol: 1, pitch: 0.6 }); tip(e, 'ring', '¡ANILLO ELÉCTRICO! Pasa por el hueco (columna verde) o cruza la onda con impulso', 3.4);
    } else if (k.brood <= 0) {
      k.brood = rage ? 8 : 11; const n = G.enemies.list.filter((o) => o.type === 'medusa' && !o.mini && !o.dead).length;
      if (n < 4) {
        for (let i = 0; i < 2; i++) {
          const a = R.range(0, TAU), x = P.x + Math.cos(a) * 3.5, z = P.z + Math.sin(a) * 3.5, c = G.enemies.spawn('medusa', 0, { at: { x, z }, weak: true, quiet: true });
          if (c) { c.base0.copy(P); c.group.position.copy(P); c.start.set(x, R.range(3.8, 5.6), z); }
        }
        G.fx.ring(P, 1, 7, d.col, 0.6); G.audio.play('screech', { pos: P, vol: 0.8, pitch: 1.4 }); tip(e, 'brood', '¡La reina suelta crías! Son débiles: bájalas rápido', 2.6);
      }
    } else if (rage && k.storm <= 0) {
      k.storm = 9;
      for (let i = 0; i < 4; i++) { const lead = i === 0, [x, z] = ringClamp(head.x + (lead ? G.player.vel.x * 1.1 : R.range(-6, 6)), head.z + (lead ? G.player.vel.z * 1.1 : R.range(-6, 6)), AR - 3); e.hz.strike(x, z, 2.2, 1.2 + i * 0.2, { dmg: 18, color: [0.6, 1, 0.35], mark: [0.55, 1, 0.3] }); }
      tip(e, 'storm', '¡Lluvia de rayos! Sal de los círculos', 2.4);
    }
  },
  // COLOSO DE ASEDIO: bombardeo con el lanzamorteros (3 o 5 granadas) y pisotón con onda expansiva (doble cuando está furioso)
  asedio(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk, head = G.head, rage = e.mphase > 1, dist = Math.hypot(head.x - P.x, head.z - P.z), idle = e.state === 'walk' && e.charge <= 0;
    if (e.state === 'spawn' || !free(G)) return;
    k.mortar -= dt; k.stomp -= dt;
    if (k.act === 'mortar') {
      k.t += dt; at(e.body, -0.84, 3.55, 0, _w); e.glowRaw(_w.x, _w.y, _w.z, 1.2 + 1.6 * clamp(k.t / 0.7, 0, 1), [1, 0.55, 0.2], 0.7); if (Math.random() < dt * 14) G.fx.puff(_w, 0.7, 0.9, [0.3, 0.3, 0.33], 0.7);
      const n = rage ? 5 : 3;
      if (k.t >= 0.7 && k.shot < n && k.t >= 0.7 + k.shot * 0.16) {
        const i = k.shot++, T = 1.25 + i * 0.09, lead = i === 0, [tx, tz] = ringClamp(head.x + (lead ? G.player.vel.x * T : R.range(-5.5, 5.5)), head.z + (lead ? G.player.vel.z * T : R.range(-5.5, 5.5)), AR - 3);
        G.enemies.shell(_w, tx, tz, T, 20, 3.2, [1, 0.5, 0.15], { r: 0.34, markColor: [1, 0.35, 0.12] }); G.audio.play('launcher', { pos: _w, vol: 0.8, pitch: 0.7 }); G.fx.flare(_w, 1.6, [1, 0.6, 0.25], 0.1, 3);
      }
      if (k.shot >= n) { k.act = null; k.mortar = rage ? 6 : 8.5; }
    } else if (k.act === 'stomp') {
      k.t += dt; const f = clamp(k.t / 0.85, 0, 1); e.glowRaw(P.x, 0.5, P.z, 2 + 4 * f, [1, 0.5, 0.15], 0.3 + 0.5 * f); if (Math.random() < dt * 10) G.fx.puff(_w.set(P.x + R.range(-1.5, 1.5), 0.2, P.z + R.range(-1.5, 1.5)), 0.9, 0.8, [0.42, 0.4, 0.37], 0.4);
      if (k.t >= 0.85 && !k.fired) { k.fired = 1; this.stomp(e); }
      if (rage && k.t >= 1.55 && k.fired === 1) { k.fired = 2; this.stomp(e); }
      if (k.t > (rage ? 1.75 : 1.1)) { k.act = null; k.stomp = rage ? 7 : 9; }
    } else if (idle && k.stomp <= 0 && dist < 11) { k.act = 'stomp'; k.t = 0; k.fired = 0; G.audio.play('rumble', { pos: P, vol: 0.9 }); tip(e, 'stomp', '¡PISOTÓN! Cruza la onda con impulso (esquiva)', 2.8); }
    else if (idle && k.mortar <= 0 && dist > 6) { k.act = 'mortar'; k.t = 0; k.shot = 0; G.audio.play('charge', { pos: P, dur: 0.7, vol: 0.8, pitch: 0.7 }); tip(e, 'mortar', '¡BOMBARDEO! Sal de los círculos rojos', 2.6); }
  },
  // CAZADOR ALFA: salto doble (encadena otro salto al caer), onda al aterrizar y llama a la manada al 60% y al 30% de vida
  alfa(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk, rage = e.mphase > 1, d = MINIS.alfa;
    if (k.prev !== e.state) {
      if (e.state === 'run' && k.prev === 'land') { e.cd *= rage ? 0.5 : 0.7; if (k.chain && free(G)) { k.chain = false; e.state = 'crouch'; e.t = 0.18; G.audio.play('charge', { pos: P, dur: 0.32, vol: 0.7, pitch: 1.1 }); } }
      k.prev = e.state;
    }
    if (e.state === 'crouch' || e.state === 'leap') e.glowRaw(P.x, P.y + 1.2 * e.group.scale.x / 1.3, P.z, 3.2, d.col, 0.55);
    if (e.state === 'spawn' || !free(G)) return;
    for (const [key, f, n] of [['s1', 0.6, 2], ['s2', 0.3, 3]]) if (!k[key] && e.hp < e.maxHp * f) { k[key] = 1; this.pack(e, n); }
  },
  // CENTINELA: láser giratorio desde el ojo (2 o 3 rayos) y golpe de escudo con onda
  centinela(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk, head = G.head, rage = e.mphase > 1, dist = Math.hypot(head.x - P.x, head.z - P.z);
    if (e.state === 'spawn' || !free(G)) return;
    k.laser -= dt; k.slam -= dt; const busy = e.charge > 0 || e.shots > 0 || e.openWant || e.bash > 0;
    if (k.act === 'laser') {
      k.t += dt; e.cd = Math.max(e.cd, 1.2); at(e.body, 0, 2.58, -0.4, _w); e.glowRaw(_w.x, _w.y, _w.z, 1.2 + (k.t < 1.3 ? k.t : 1.3), [1, 0.25, 0.2], 0.8);
      if (k.t > 1.3) G.fx.streaks.add(_w.x, _w.y, _w.z, P.x, 1.05, P.z, 0.12, 1, 0.3, 0.25, 0.75, 1, 1);
      if (k.t > 1.3 + k.dur) { k.act = null; k.laser = rage ? 8 : 10.5; }
    } else if (k.act === 'slam') {
      k.t += dt; e.cd = Math.max(e.cd, 1); const f = clamp(k.t / 0.8, 0, 1); at(e.shield, 0, 0, -0.2, _w); e.glowRaw(_w.x, _w.y, _w.z, 2 + 3 * f, [0.4, 0.8, 1], 0.3 + 0.6 * f);
      if (k.t >= 0.8 && !k.fired) {
        k.fired = 1; const yaw = e.group.rotation.y, fx = P.x - Math.sin(yaw) * 2.4, fz = P.z - Math.cos(yaw) * 2.4; _v.set(fx, 0.4, fz);
        G.fx.explosion(_v, 0.9, { color: [0.4, 0.8, 1], shake: 0.5 }); G.audio.play('bigBoom', { pos: _v, vol: 0.8 }); G.physics.shove(_v, 5, 9);
        e.hz.wave(fx, fz, { speed: 11.5, max: 22, dmg: 16, color: [0.4, 0.8, 1], gap: [R.range(0, TAU), 1.1], width: 1.0 });
      }
      if (k.t > 1.2) { k.act = null; k.slam = rage ? 8 : 11; }
    } else if (!busy && k.laser <= 0 && dist < 32) {
      k.act = 'laser'; k.t = 0; k.dur = 3.6; const a0 = Math.atan2(head.z - P.z, head.x - P.x) + HP * R.sign();
      e.hz.rays((out) => out.set(P.x, 1.05, P.z), { n: rage ? 3 : 2, ang0: a0, spin: (rage ? 0.72 : 0.58) * R.sign(), warn: 1.3, dur: k.dur, dmg: 15, color: [1, 0.25, 0.2], hw: 0.2, y: 1.05 });
      G.audio.play('charge', { pos: P, dur: 1.3, vol: 0.9, pitch: 0.5 }); tip(e, 'laser', '¡LÁSER GIRATORIO! Cruza el rayo con impulso (esquiva) o aléjate', 3.2);
    } else if (!busy && k.slam <= 0 && dist < 14) { k.act = 'slam'; k.t = 0; k.fired = 0; G.audio.play('charge', { pos: P, dur: 0.8, vol: 0.8, pitch: 0.6 }); tip(e, 'slam', '¡GOLPE DE ESCUDO! Busca el hueco de la onda o crúzala con impulso', 2.8); }
  },

  // EXCAVADORA: el piso del anillo se esconde con el topo; furiosa: se entierra más seguido
  excavadora(e, dt) { if (e.floor) e.floor.visible = !e.phased; if (e.mphase > 1 && e.st === 'surf' && e.stT > 2) e.stT = 2; },
  // GRÚA MAGNÉTICA: en su furia jala más seguido
  grua(e, dt) { if (e.mphase > 1 && e.st === 'walk' && e.cd > 3.5) e.cd = 3.5; },
  // PRISMA: en su furia dispara en abanico de 5 y refleja un rayo que gira a su alrededor
  prisma(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk; if (e.state === 'spawn' || !free(G) || e.mphase < 2) return; e.fan = 5; k.ray = (k.ray === undefined ? 2 : k.ray) - dt;
    if (k.ray <= 0 && e.st === 'guard') {
      k.ray = 9; const h = 1.05, a0 = Math.atan2(G.head.z - P.z, G.head.x - P.x) + HP * R.sign();
      e.hz.rays((out) => out.set(P.x, h, P.z), { n: 2, ang0: a0, spin: 0.62 * R.sign(), warn: 1.3, dur: 3.4, dmg: 14, color: [0.75, 0.92, 1], hw: 0.18, y: h });
      G.audio.play('charge', { pos: P, dur: 1.3, vol: 0.9, pitch: 1.4 }); tip(e, 'ray', '¡RAYO REFLEJADO! Cruza el rayo con impulso (esquiva) o aléjate', 3);
    }
  },
  // BALUARTE: burbujas de plasma que caen a tu alrededor, onda de empuje si te acercas y refuerzos al 65 % y al 30 %
  baluarte(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk, d = MINIS.baluarte, rage = e.mphase > 1; if (e.state === 'spawn' || !free(G)) return;
    const dist = Math.hypot(G.head.x - P.x, G.head.z - P.z); k.orb -= dt; k.push -= dt;
    if (k.orb <= 0) {
      k.orb = rage ? 4 : 6; _w.set(P.x, 2.9 * e.group.scale.y, P.z); const n = rage ? 5 : 3;
      for (let i = 0; i < n; i++) { const a = R.range(0, TAU), r = i === 0 ? 0.5 : R.range(2.2, 5), [tx, tz] = ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 3); e.M.shell(_w, tx, tz, 1.3 + i * 0.15, 12, 2, d.col, { r: 0.32, markColor: [0.3, 0.85, 1] }); }
      G.audio.play('launcher', { pos: P, vol: 0.7, pitch: 1.2 }); tip(e, 'orb', '¡BURBUJAS DE PLASMA! Sal de los círculos cian antes de que caigan', 2.6);
    }
    if (k.push <= 0 && dist < 13) {
      k.push = rage ? 6 : 8.5; const pa = Math.atan2(G.head.z - P.z, G.head.x - P.x);
      e.hz.wave(P.x, P.z, { speed: 10, max: 15, dmg: 12, color: d.col, gap: [pa + R.range(0.8, 1.3) * R.sign(), 1.0], width: 0.9 }); G.audio.play('charge', { pos: P, dur: 0.5, vol: 0.8, pitch: 0.7 });
      tip(e, 'push', '¡ONDA DE ESCUDO! Busca el hueco o crúzala con impulso', 2.6);
    }
    for (const [key, f, t] of [['r1', 0.65, 'brute'], ['r2', 0.3, 'leaper']]) if (!k[key] && e.hp < e.maxHp * f) {
      k[key] = 1; for (let i = 0; i < 2; i++) { const a = R.range(0, TAU); for (let j = 0; j < 6; j++) { const x = P.x + Math.cos(a + j) * 3.6, z = P.z + Math.sin(a + j) * 3.6; if (G.world.isFree(x, z, 0.9)) { G.enemies.spawn(t, 0, { at: { x, z }, weak: true, quiet: true }); break; } } }
      G.fx.shockwave(P.x, P.z, 7, d.col, 0.6); tip(e, 'help', '¡El BALUARTE llamó refuerzos! Dentro de su cúpula aguantan más: sácalos o derriba el plato', 2.8);
    }
  },
  // ALA DE ACERO: en su furia lanza misiles que caen a tu alrededor
  escuadra(e, dt) {
    const G = e.G, k = e.mk; if (e.state === 'spawn' || !free(G) || e.mphase < 2) return; k.mis = (k.mis === undefined ? 2 : k.mis) - dt;
    if (k.mis <= 0) { k.mis = 6; for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), r = i === 0 ? 0 : R.range(2.5, 6), [x, z] = ringClamp(G.head.x + Math.cos(a) * r, G.head.z + Math.sin(a) * r, AR - 3); e.hz.strike(x, z, 1.7, 1.1 + i * 0.2, { dmg: 14, color: MINIS.escuadra.col, mark: [1, 0.5, 0.15] }); }
      G.audio.play('launcher', { pos: e.group.position, vol: 0.8, pitch: 0.8 }); tip(e, 'mis', '¡Misiles! Sal de los círculos naranjas', 2.4); }
  },
  // NÚCLEO TORMENTA: entre pulsos lanza rayos; al 50 % llama a dos pulsares chicos
  tormenta(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk; if (e.state === 'spawn' || !free(G)) return;
    k.zap -= dt; if (k.zap <= 0 && e.charge <= 0) { k.zap = e.mphase > 1 ? 4.2 : 5.5; bolts(e, e.mphase > 1 ? 5 : 3); }
    if (!k.kids && e.hp < e.maxHp * 0.5) {
      k.kids = 1; for (let i = 0; i < 2; i++) { const a = R.range(0, TAU); for (let t = 0; t < 6; t++) { const x = P.x + Math.cos(a + t) * 4, z = P.z + Math.sin(a + t) * 4; if (G.world.isFree(x, z, 0.9)) { G.enemies.spawn('pulsar', 0, { at: { x, z }, weak: true, quiet: true }); break; } } }
      G.fx.shockwave(P.x, P.z, 8, MINIS.tormenta.col, 0.6); G.audio.play('charge', { pos: P, dur: 0.6, vol: 0.9, pitch: 1.3 }); tip(e, 'kids2', '¡El NÚCLEO llamó a dos pulsares! Son débiles: bájalos rápido', 2.6);
    }
  },
  // REINA TEJEDORA: crías al 70 % y al 35 % de vida
  tejedora(e, dt) {
    const G = e.G, P = e.group.position, k = e.mk; if (e.state === 'spawn' || !free(G)) return;
    for (const [key, f, n] of [['c1', 0.7, 2], ['c2', 0.35, 3]]) if (!k[key] && e.hp < e.maxHp * f) {
      k[key] = 1; for (let i = 0; i < n; i++) { const a = R.range(0, TAU); for (let t = 0; t < 6; t++) { const x = P.x + Math.cos(a + t) * 3.5, z = P.z + Math.sin(a + t) * 3.5; if (G.world.isFree(x, z, 0.8)) { const c = G.enemies.spawn('weaver', 0, { at: { x, z }, weak: true, quiet: true }); if (c) { c.S = 0.6; c.group.scale.setScalar(0.6); } break; } } }
      G.audio.play('screech', { pos: P, vol: 0.9, pitch: 1.6 }); G.fx.shockwave(P.x, P.z, 7, MINIS.tejedora.col, 0.6); tip(e, 'kids', '¡La REINA suelta crías! Son débiles: bájalas antes de que te enreden', 2.6);
    }
  },

  ringWave(e, gap) {
    const G = e.G, P = e.group.position, d = MINIS.reina; _w.set(P.x, 0.15, P.z);
    e.hz.wave(P.x, P.z, { speed: 9.5, max: 30, dmg: 14, color: d.col, gap: [gap, 1.2], width: 1.1 });
    G.fx.arc(_t.set(P.x, P.y - 1.5, P.z), _w, 0.14, [0.6, 1, 0.4], 1, 9, 0.5, R.int(0, 99)); G.fx.arc(_t, _w, 0.05, [1, 1, 1], 1, 9, 0.5, R.int(0, 99));
    G.fx.flare(_w, 5, d.col, 0.25, 3); G.audio.play('strike', { pos: _w, vol: 1 });
  },
  stomp(e) {
    const G = e.G, P = e.group.position, d = MINIS.asedio; _w.set(P.x, 0.3, P.z);
    e.hz.wave(P.x, P.z, { speed: 12, max: 18, dmg: 17, color: d.col, width: 1.1 }); G.fx.explosion(_w, 1.1, { color: [1, 0.55, 0.25], shake: 0.7 }); G.fx.chunks(_w, 6, 0.8, [0.45, 0.42, 0.38]);
    G.audio.play('bigBoom', { pos: _w, vol: 0.9 }); G.physics.shove(_w, 6, 10);
  },
  pack(e, n) {
    const G = e.G, P = e.group.position, d = MINIS.alfa;
    for (let i = 0; i < n; i++) { const a = R.range(0, TAU); for (let t = 0; t < 6; t++) { const x = P.x + Math.cos(a + t) * 4, z = P.z + Math.sin(a + t) * 4; if (G.world.isFree(x, z, 0.8)) { G.enemies.spawn('leaper', 0, { at: { x, z }, weak: true, quiet: true }); break; } } }
    G.audio.play('howl', { pos: P, vol: 1, pitch: 1.3 }); G.fx.shockwave(P.x, P.z, 8, d.col, 0.6); G.ui.hint('¡El ALFA llama a la manada!', 2.4);
  },
};

/* ───────────── convertir un enemigo en mini jefe ───────────── */
export function makeMini(G, e, id) {
  const d = MINIS[id]; if (!d || !e) return e;
  if (G.bestiary) G.bestiary.mark(id);                                                          // bestiario
  const M = e.M, f = d.f, P = e.group.position;
  Object.assign(e, { mini: id, title: d.name, subtitle: d.sub, label: cap(d.name), phaseLabel: 'MINI JEFE', accent: d.accent, accent2: d.accent2, mphase: 1, stunImmune: true, dm: 1 });
  e.group.scale.setScalar((e.S || 1) * f); if (d.base === 'medusa') e.S *= f;                 // la medusa usa S para el largo de sus tentáculos
  e.cy *= f; e.radius *= f; e.maxHp = e.hp = Math.round(e.maxHp * d.hp); e.score = Math.round(e.score * 6);
  e.hz = new Hazards(G, e); e.mk = { ring: 5, brood: 8, storm: 3, mortar: 4.5, stomp: 7, laser: 5, slam: 9, prev: e.state, act: null, t: 0 };
  DECOR[id](e);
  // los brillos del modelo original se calculan con medidas fijas: se agrandan con el mini jefe (posición relativa y tamaño)
  const sg = e.setGlow.bind(e); e.glowRaw = sg;
  e.setGlow = (x, y, z, s, c, a) => sg(P.x + (x - P.x) * f, P.y + (y - P.y) * f, P.z + (z - P.z) * f, s * f, c, a);
  if (e.slide) { const sl = e.slide.bind(e), rk = Math.min(1.35, f); e.slide = (dt, dx, dz, s, rad, lim) => sl(dt, dx, dz, s, rad * rk, lim); }
  if (d.base === 'leaper') {
    const la = e.launch.bind(e), ld = e.land.bind(e);
    e.launch = (head) => {                                             // cae a 3.4 m de ti (no encima: es enorme)
      la(head); _v.set(e.target.x - head.x, 0, e.target.z - head.z); const l = _v.length() || 1; if (l < 3.4) { e.target.x = head.x + (_v.x / l) * 3.4; e.target.z = head.z + (_v.z / l) * 3.4; }
      const q = { x: e.target.x, z: e.target.z }; G.world.resolve(q, 1.0); e.target.x = q.x; e.target.z = q.z; e.hs = Math.hypot(e.target.x - e.start.x, e.target.z - e.start.z) / e.T; e.hmax *= 1.25;
    };
    e.land = () => {
      ld(); e.hz.wave(P.x, P.z, { speed: 14, max: e.mphase > 1 ? 12 : 9, dmg: 13, color: d.col, width: 0.9 }); G.fx.chunks(_w.set(P.x, 0.3, P.z), 4, 0.6, [0.45, 0.4, 0.5]);
      if (!e.mk.chained) { e.mk.chain = Math.random() < (e.mphase > 1 ? 0.75 : 0.45); e.mk.chained = e.mk.chain; } else e.mk.chained = false;
      if (e.mk.chain) tip(e, 'double', '¡El ALFA encadena otro salto! No te quedes quieto', 2.4);
    };
  }
  // anillo de color en el piso (la medusa vuela: no lleva)
  if (d.base !== 'medusa') { e.floor = new THREE.Mesh(GEO().floor, ringMat(d.col)); e.floor.position.y = 0.06 / ((e.S || 1) * f); e.floor.renderOrder = 6; e.group.add(e.floor); }
  e.auraIdx = M.allocGlow();
  const up = e.update.bind(e);
  e.update = (dt) => {
    up(dt); if (e.dead) return; e.hz.update(dt);
    if (e.mphase === 1 && e.hp < e.maxHp * 0.5) {                                                     // furia: ataques más seguidos
      e.mphase = 2; e.phaseLabel = 'FURIA'; e.fury = true; if (G.ui.boss === e && G.ui.el.bossBar) G.ui.el.bossBar.classList.add('fury');   // 5.3: la barra late en rojo
      G.ui.toast('¡FURIA!', 1.6, d.name + ' se enfurece'); G.ui.flash(d.accent, 0.18); G.audio.play(id === 'alfa' ? 'howl' : id === 'reina' ? 'screech' : 'rumble', { pos: P, vol: 1 });
      G.fx.shockwave(P.x, P.z, 9, d.col, 0.6); for (const key of ['ring', 'brood', 'mortar', 'stomp', 'laser', 'slam']) e.mk[key] = Math.min(e.mk[key], 2.5); e.mk.storm = 1.5;
    }
    if (dt > 0) AI[id](e, dt);
    if (e.auraIdx >= 0) { const c = e.center(_t), pk = 0.85 + 0.15 * Math.sin(e.age * 4 + e.seed); M.glow.set(e.auraIdx, c.x, c.y, c.z, e.radius * 3.4 * pk, d.col[0], d.col[1], d.col[2], e.mphase > 1 ? 0.34 : 0.22, 0); }
    if (e.floor) e.floor.material.opacity = (e.mphase > 1 ? 0.75 : 0.5) * (0.8 + 0.2 * Math.sin(e.age * 5));
  };
  const od = e.onDeath.bind(e);
  e.onDeath = () => { od(); e.hz.clear(); if (e.floor) e.floor.material.dispose(); const o = M.list.find((x) => x !== e && !x.dead && (x.type === 'boss' || x.mini)); G.ui.bossBar(!!o, o); };
  const df = e.deathFx ? e.deathFx.bind(e) : null;
  e.deathFx = (p) => {
    if (df) df(p); G.fx.explosion(p, 2.2, { color: d.col, shake: 0.7 }); G.fx.shockwave(p.x, p.z, 11, d.col, 0.8); G.fx.ring(p, 0.8, 9, d.col, 0.7);
    G.fx.sparks(p, 40, { speed: 9, color: d.col, size: 0.1, life: 1.1, grav: 7 }); G.audio.play('bigBoom', { pos: p, vol: 1 });
    G.cine = Math.max(G.cine || 0, 0.7); G.timeScale = Math.min(G.timeScale, 0.4);
    const nw = G.progress.on && !G.progress.tot['m_' + id]; G.stats.bossDown(e); G.progress.onMini(id); const nm = G.progress.miniCount ? G.progress.miniCount() : 0;   // 5.4: la primera vez cuenta para tu colección
    G.ui.toast('¡MINI JEFE DERROTADO!', 2.4, d.name + ' · premio asegurado' + (nw ? ' · NUEVO ' + nm + '/' + Object.keys(MINIS).length : '')); if (G.voice) G.voice.say('Mini jefe derrotado', { urgent: true });
  };
  // presentación: columna de luz y onda en la compuerta por donde entra
  G.fx.beam(P.x, 0.2, P.z, P.x, 40, P.z, 1.0, d.col, 1.0, 1); G.fx.shockwave(P.x, P.z, 7, d.col, 0.7);
  G.ui.bossBar(true, e); G.stats.bossFight(e); G.ui.toast(d.name, 2.6, 'MINI JEFE · ' + d.sub); G.ui.hint(d.tip, 5.5);
  if (G.voice) G.voice.say('Mini jefe. ' + d.say, { urgent: true }); G.audio.play('boss', { vol: 0.7 });
  return e;
}
