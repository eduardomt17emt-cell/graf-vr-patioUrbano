// arena_estacionamiento.js — arena "Estacionamiento": el último piso (a cielo abierto) de un estacionamiento de varios
// niveles. Filas de cajones con autos destructibles, columnas de concreto con tubos fluorescentes, rampas hacia los
// niveles de abajo (por ahí suben las máquinas), torres de elevadores, casetas de cobro y topes.
// Alrededor se ve la calle 14 m abajo y los edificios de la ciudad.
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import { seeded, deg } from './util.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';

const { at, angDiff } = K;
export const STYLE = { floorTint: 0x9fa4ae, outer: false, fog: 0.0066, paint: 'Pintando los cajones…' };
const AR = CFG.ARENA_R, DROP = 14;                                       // el piso de la calle está 14 m abajo
const ROWS = [-31, -13, 13, 31];                                          // filas dobles de cajones (a lo largo de x)
const gateA = GATES.map((g) => (g.a + 360) % 360);
const angOf = (x, z) => (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;      // 0 = norte (-Z), positivo hacia el este
const inLane = (x, z, tol = 12) => Math.hypot(x, z) > 6 && gateA.some((g) => angDiff(angOf(x, z), g) < tol);
const nearStart = (x, z, d) => Math.hypot(x - CFG.START[0], z - CFG.START[1]) < d;

// cajones: se descartan los que se salen del círculo, los de los carriles de las puertas y los del arranque
const STALLS = [];
for (const zc of ROWS) for (const s of [-1, 1]) for (let x = -41.6; x <= 41.6; x += 2.6) {
  const z = zc + s * 2.6;
  if (Math.hypot(Math.abs(x) + 1.3, Math.abs(z) + 2.6) > AR - 2.2) continue;               // el cajón completo cabe dentro
  if (inLane(x, z) || nearStart(x, z, 7)) continue;
  STALLS.push({ x, z, rot: s > 0 ? 0 : Math.PI, row: zc });
}
STALLS.forEach((st, i) => { st.blue = Math.abs(st.row) === 13 && Math.abs(st.x) < 6 && (i % 3 === 0); });
const R0 = seeded(4646), carStalls = STALLS.filter((st) => !st.blue && R0() < 0.3).slice(0, 15);
const CARS = carStalls.map((st, i) => ({ x: st.x + (R0() - 0.5) * 0.2, z: st.z + (R0() - 0.5) * 0.3, rot: st.rot + (R0() - 0.5) * 0.06, c: K.CAR_COLORS[(i * 5 + 2) % K.CAR_COLORS.length] }));
// columnas con tubos de luz sobre el eje de cada fila (cada 3 cajones)
const COLS = []; for (const zc of ROWS) for (let x = -39; x <= 39; x += 7.8) { if (Math.hypot(Math.abs(x), Math.abs(zc)) > AR - 3 || inLane(x, zc, 9) || nearStart(x, zc, 6)) continue; COLS.push([x, zc, 0]); }
const KIOSKS = [[-9.5, -3.6], [9.5, -3.6]];
const MOVERS = [{ z: -22, cx: 0, amp: 12, spd: 0.24, ph: 0.4, c: '#e0b020' }, { z: 22, cx: 0, amp: 12, spd: 0.21, ph: 2.9, c: '#20b080' }];

const FOOT = [{ k: 'c', x: CFG.START[0], z: CFG.START[1], r: 3.5 }];
for (const st of STALLS) FOOT.push({ k: 'b', x: st.x, z: st.z, hx: 1.3, hz: 2.6, rot: st.rot });
for (const [x, z] of COLS) FOOT.push({ k: 'c', x, z, r: 0.6 });
for (const [x, z] of KIOSKS) FOOT.push({ k: 'c', x, z, r: 1.4 });
for (const m of MOVERS) FOOT.push({ k: 'b', x: m.cx, z: m.z, hx: m.amp + 1.4, hz: 1.0, rot: 0 });
const scatter = K.scatterer(2323, FOOT), rng = scatter.rng;
const barriers = scatter(14, { rMin: 7, rMax: AR - 4, margin: 0.9, make: (x, z) => { const rot = (rng() < 0.6 ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.5; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const planters = scatter(5, { rMin: 30, rMax: AR - 4, margin: 1.2, laneTol: 14, make: (x, z) => ({ item: { x, z }, shape: { k: 'c', x, z, r: 1.85 } }) });

export const LAYOUT = {
  movers: MOVERS, stalls: STALLS, cars: CARS, columns: COLS, kiosks: KIOSKS, barriers, planters,
  signs: [[60, 'PARKING 24 H', 'NIVEL 5 · AZOTEA', 200], [-120, 'SALIDA', 'RAMPA OESTE', 150], [120, 'CAJA', 'PAGO AUTOMÁTICO', 28]],
  props: {},
};

export const decal = (B, px) => TX.makeParkingDecal(B.DECAL, px, AR, {
  gates: GATES, stalls: STALLS, logo: [0, -6],
  lanes: [[-36, -22, 36, -22], [36, 22, -36, 22]],
  bumps: [[-14, -22, Math.PI / 2], [14, -22, Math.PI / 2], [-14, 22, Math.PI / 2], [14, 22, Math.PI / 2]],
});

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow, floorMat } = B;
  K.wallRing(B, { style: 'cable', wallH: 1.1, railCols: [[1.0, 0.72, 0.2], [1.0, 0.72, 0.2]] });
  const gf = TX.makeGarageFacade(); gf.map.repeat.set(0.2, 1); gf.emissive.repeat.copy(gf.map.repeat);          // (la fachada ya trae UV en tramos de 6.4 m: un mosaico = 32 m)
  K.edgeFacade(B, { depth: DROP, mat: new THREE.MeshStandardMaterial({ map: gf.map, emissiveMap: gf.emissive, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.9, side: THREE.DoubleSide }) });
  // la calle allá abajo (asfalto oscuro con luces) y la ciudad alrededor
  const street = new THREE.Mesh(new THREE.RingGeometry(CFG.WALL_R + 1.8, 420, 96, 1).rotateX(-Math.PI / 2), floorMat.clone()); street.material.color.set(0x4b4f57);
  { const p = street.geometry.attributes.position, uv = street.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, -p.getZ(i) / 5); }
  street.position.y = -DROP; street.receiveShadow = true; street.name = 'calle'; group.add(street);
  for (let i = 0; i < 28; i++) { const a = i * (360 / 28) + 6, [x, z] = at(a, CFG.WALL_R + 9); glow.add(x, -DROP + 6.2, z, 3.2, 1.0, 0.6, 0.28, 0.8, 0); }
  K.buildings(B, [[-170, 84], [-145, 98], [-120, 80], [-96, 92], [-70, 86], [-45, 100], [-20, 82], [5, 95], [30, 86], [55, 99], [80, 84], [104, 96], [130, 82], [155, 94]], { baseY: -DROP, seed: 7171, w: [20, 34], d: [16, 26], h: [26, 70] });

  /* — rampas (visuales) que bajan desde las puertas este y oeste hacia el nivel de abajo — */
  for (const g of GATES.filter((q) => Math.abs(Math.abs(q.a) - 90) < 1)) {
    const A = deg(g.a), ux = Math.sin(A), uz = -Math.cos(A), L = 26, drop = 6, tilt = Math.atan2(drop, L), len = Math.hypot(L, drop), r0 = CFG.WALL_R - 0.4;
    const cx = ux * (r0 + L / 2), cz = uz * (r0 + L / 2), yaw = -A;
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, len), B.concreteMat); ramp.position.set(cx, -drop / 2 - 0.2, cz); ramp.rotation.set(0, 0, 0); ramp.rotateY(yaw); ramp.rotateX(-tilt); ramp.receiveShadow = true; group.add(ramp);
    for (const k of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, len), B.concreteMat); w.position.set(cx + Math.cos(A) * 3.7 * k, -drop / 2 + 0.3, cz + Math.sin(A) * 3.7 * k); w.rotateY(yaw); w.rotateX(-tilt); group.add(w); }
    for (const t of [0.3, 0.65, 1.0]) { const r = r0 + L * t, y = -drop * t; addPart(cyl(0.45, 0.45, DROP + y, 10), 'concrete', mat4(ux * r, (y - DROP) / 2 - 0.2, uz * r)); }
    for (let k = 0; k < 6; k++) { const r = r0 + 2 + k * 4.2, y = -drop * (r - r0) / L; for (const s of [-1, 1]) glow.add(ux * r + Math.cos(A) * 3.4 * s, y + 0.9, uz * r + Math.sin(A) * 3.4 * s, 0.6, 1.0, 0.75, 0.3, 0.9, 1, k * 0.2, 0.6); }
  }

  /* — torres de elevadores (afuera del muro, al norte y al sur) — */
  for (const a of [0, 180]) {
    const A = deg(a), r = CFG.WALL_R + 3.8, x = Math.sin(A) * r, z = -Math.cos(A) * r, H = DROP + 9;
    addPart(box(6.4, H, 6.4), 'concrete', mat4(x, H / 2 - DROP, z, -A)); addPart(box(6.8, 0.4, 6.8), 'metalDark', mat4(x, 9.2, z, -A));
    const fx = x - Math.sin(A) * 3.22, fz = z + Math.cos(A) * 3.22;
    addPart(box(2.4, 2.6, 0.1), 'metalLight', mat4(fx, 1.3, fz, -A)); addPart(box(0.06, 2.6, 0.12), 'metalDark', mat4(fx, 1.3, fz, -A));
    const lab = TX.makeMural(['P', 'ELEVADORES'], 210, 512, 512), m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshStandardMaterial({ map: lab, emissive: 0xffffff, emissiveMap: lab, emissiveIntensity: 0.8, roughness: 0.6 }));
    m.position.set(fx - Math.sin(A) * 0.03, 5.6, fz + Math.cos(A) * 0.03); m.rotation.y = -A; group.add(m);
    glow.add(fx - Math.sin(A) * 0.4, 2.9, fz + Math.cos(A) * 0.4, 2.2, 0.75, 0.9, 1.0, 0.6, 0); glow.add(x, 9.8, z, 1.6, 1.0, 0.12, 0.1, 1.0, 0, a * 0.01, 0.6);
  }

  /* — autos estacionados (destructibles), topes de llanta y casetas de cobro — */
  K.cars(B, CARS);
  for (const st of STALLS) { const c = Math.cos(st.rot), s = Math.sin(st.rot), back = 2.05; addPart(box(1.7, 0.14, 0.24), 'yellow', mat4(st.x - s * back, 0.07, st.z - c * back, st.rot)); }   // tope al fondo del cajón
  for (const [x, z] of KIOSKS) {
    const rot = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    addPart(box(1.3, 1.9, 0.9), 'metalLight', mat4(x, 0.95, z, rot)); addPart(box(1.45, 0.12, 1.05), 'yellow', mat4(x, 1.96, z, rot)); addPart(box(0.7, 0.45, 0.04), 'eyeCyan', mat4(x - Math.sin(rot) * 0.47, 1.35, z - Math.cos(rot) * 0.47, rot));
    addPart(box(1.6, 0.25, 1.2), 'concrete', mat4(x, 0.12, z, rot)); world.colliders.push({ k: 'b', x, z, hx: 0.7, hz: 0.55, rot, h: 2.0 });
    glow.add(x - Math.sin(rot) * 0.6, 1.35, z - Math.cos(rot) * 0.6, 1.1, 0.4, 0.9, 1.0, 0.7, 0);
    // pluma de la caseta (barrera que sube y baja)
    const arm = new THREE.Mesh(TX.paint(new THREE.BoxGeometry(3.6, 0.1, 0.1).translate(1.8, 0, 0), 'red'), B.palMat), piv = new THREE.Group(); piv.position.set(x + (x < 0 ? 0.7 : -0.7), 1.15, z + 1.1); piv.rotation.y = x < 0 ? 0 : Math.PI; piv.add(arm); group.add(piv);
    const ph = x < 0 ? 0 : 2.4; world.anim.push((t) => { const k = Math.max(0, Math.sin(t * 0.35 + ph)); arm.rotation.z = Math.min(1.2, k * 1.6); });
  }
  K.barriers(B, barriers, { color: 0xd9a63a });
  K.planters(B, planters, { trees: true });
  K.signs(B, LAYOUT.signs);
  K.lamps(B, COLS, { style: 'tube', color: [0.72, 0.92, 1.0], poolR: 4.6, h: 4.3, column: true });
}
