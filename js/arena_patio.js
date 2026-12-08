// arena_patio.js — arena "Patio Urbano" (la original): patio de contenedores con cancha de básquet, autos,
// paradas de autobús, jardineras, pilones de luz, pedestal con holograma y edificios alrededor.
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import { deg, polar } from './util.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';

const { rotTan, rotRad, at } = K;
export const STYLE = { floorTint: 0xb8bcc8, outer: true, outerTint: 0x70747f, fog: 0.0072, paint: 'Pintando el patio…' };

// Disposición de los objetos (la comparte la física y el piso pintado). Ángulo 0 = norte (-Z), positivo hacia el este.
// Lo diseñado a mano va primero; la cobertura extra (jardineras, barreras, bancas) se reparte con semilla fija y SIN encimarse.
const KK = CFG.ARENA_R / 32;                          // la arena creció respecto al diseño base: lo del borde se aleja y se agregan más cosas
const cont = (a, r, c, y = 0, add = 0) => { const [x, z] = at(a, r); return { x, z, y, rot: rotTan(a) + add, c }; };
// patios de contenedores: dos filas y uno apilado (ángulo central, color A, color B)
const YARDS = [[34, '#b3402a', '#1f7d86'], [103, '#c9992a', '#8c2b24'], [257, '#cfd5de', '#b3402a'], [326, '#1f7d86', '#c9992a']];
const carsAt = (a0, offs, r = CFG.ARENA_R - 2.9) => offs.map((k, i) => { const a = a0 + k / KK, [x, z] = at(a, r); return { x, z, rot: rotRad(a) + (i % 2 ? 0.05 : -0.04), c: K.CAR_COLORS[(Math.round(a0) + i * 3) % K.CAR_COLORS.length] }; });
const MOVERS = [{ z: -8.2, cx: 0, amp: 5.2, spd: 0.42, ph: 0 }, { z: 9.6, cx: 0, amp: 5.2, spd: 0.36, ph: Math.PI }, { z: -17.0, cx: 0, amp: 7.2, spd: 0.30, ph: 1.7 }, { z: 17.0, cx: 0, amp: 5.8, spd: 0.27, ph: 4.2 },
  { z: -27.0, cx: 0, amp: 9.0, spd: 0.24, ph: 2.6 }, { z: 26.0, cx: 0, amp: 8.4, spd: 0.22, ph: 5.0 }];

const baseContainers = [
  { x: -13.8, z: -5.0, y: 0, rot: 0, c: '#b3402a' }, { x: 13.8, z: 6.0, y: 0, rot: 0, c: '#1f7d86' },
  { x: -13.8, z: 8.4, y: 0, rot: 0, c: '#c9992a' }, { x: 13.8, z: -9.2, y: 0, rot: 0, c: '#cfd5de' },
  { x: 13.8, z: 6.0, y: 2.6, rot: 0.05, c: '#8c2b24' },
  ...YARDS.flatMap(([a0, c1, c2]) => { const o = cont(a0 + 7.2 / KK, 27.8 * KK, c1); return [cont(a0 - 7.9 / KK, 25.0 * KK, c1), cont(a0 + 7.9 / KK, 25.0 * KK, c2), cont(a0 - 7.2 / KK, 27.8 * KK, c2), o, { ...o, y: 2.6, rot: o.rot + 0.04, c: c2 }]; }),
];
const baseBarriers = [{ x: -3.6, z: 5.6, rot: 0.35 }, { x: 3.6, z: 5.6, rot: -0.35 }, { x: -9.8, z: 0.5, rot: Math.PI / 2 }, { x: 9.8, z: -1.0, rot: Math.PI / 2 }, { x: -4.8, z: -6.0, rot: 0.45 }, { x: 4.8, z: -6.0, rot: -0.45 }];
const baseBenches = [{ x: -10.4, z: -2.6, rot: Math.PI / 2 }, { x: 10.4, z: 3.0, rot: -Math.PI / 2 }, { x: -8.4, z: 15.2, rot: 0.2 }, { x: 8.3, z: -15.0, rot: -0.2 }];
const basePlanters = [{ x: -12.2, z: -11.6 }, { x: 11.6, z: -14.9 }, { x: -12.0, z: 13.6 }, { x: 12.6, z: 13.2 }];
const cars = [...carsAt(159, [-11.7, -3.9, 3.9, 11.7]), ...carsAt(201, [-11.7, -3.9, 3.9, 11.7])];
const lamps = [...[20, 65, 110, 155, 205, 250, 295, 340].map((a) => polar(a, 19.4)), ...[34, 52, 84, 103, 120, 159, 201, 240, 257, 276, 308, 326].map((a) => polar(a, 30.0)), ...[23, 34, 45, 91, 103, 114, 159, 201, 246, 257, 269, 315, 326, 337].map((a) => polar(a, CFG.ARENA_R - 1.2))];
// pilones de luz (puntos de referencia en la arena grande): color por sector
const PYLONS = [[34, 0], [103, 1], [159, 0], [201, 1], [257, 0], [326, 1]].map(([a, k]) => ({ x: at(a, 25.5)[0], z: at(a, 25.5)[1], k, a }));

// huellas de todo lo fijo, para que lo que se reparte después no se encime
const FOOT = [{ k: 'c', x: 0, z: 14.1, r: 0.3 }, { k: 'c', x: 0, z: -14.1, r: 0.3 }, { k: 'c', x: 0, z: 0, r: 1.7 }];
for (const c of baseContainers) if (!c.y) FOOT.push({ k: 'b', x: c.x, z: c.z, hx: 1.3, hz: 3.1, rot: c.rot });
for (const b of baseBarriers) FOOT.push({ k: 'b', x: b.x, z: b.z, hx: 0.4, hz: 1.55, rot: b.rot });
for (const b of baseBenches) FOOT.push({ k: 'b', x: b.x, z: b.z, hx: 1.0, hz: 0.35, rot: b.rot });
for (const p of basePlanters) FOOT.push({ k: 'c', x: p.x, z: p.z, r: 1.85 });
for (const c of cars) FOOT.push({ k: 'b', x: c.x, z: c.z, hx: 1.0, hz: 2.25, rot: c.rot });
for (const [x, z] of lamps) FOOT.push({ k: 'c', x, z, r: 0.35 });
for (const p of PYLONS) FOOT.push({ k: 'c', x: p.x, z: p.z, r: 0.8 });
for (const m of MOVERS) FOOT.push({ k: 'b', x: m.cx, z: m.z, hx: m.amp + 1.3, hz: 0.9, rot: 0 });
const scatter = K.scatterer(515, FOOT, { clear: (x, z) => Math.abs(x) < 9.2 && Math.abs(z) < 15.4 });   // la cancha se queda despejada
const rng = scatter.rng;
const CT_COLS = ['#b3402a', '#1f7d86', '#c9992a', '#cfd5de', '#8c2b24', '#2e6a9e', '#5a7a2a', '#7a3a8a'];
const newConts = scatter(9, { rMin: 14, rMax: 33, margin: 1.0, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 1.5; return { item: { x, z, y: 0, rot, c: CT_COLS[Math.floor(rng() * CT_COLS.length)] }, shape: { k: 'b', x, z, hx: 1.3, hz: 3.1, rot } }; } });
newConts.slice(0, 4).forEach((c) => newConts.push({ ...c, y: 2.6, rot: c.rot + 0.05, c: CT_COLS[(CT_COLS.indexOf(c.c) + 3) % CT_COLS.length] }));    // algunos quedan apilados
const newPlanters = scatter(14, { rMin: 17, rMax: 37, margin: 1.2, make: (x, z) => ({ item: { x, z }, shape: { k: 'c', x, z, r: 1.85 } }) });
const newBarriers = scatter(36, { rMin: 11, rMax: 38, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 1.6; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const newBenches = scatter(13, { rMin: 15, rMax: 36, margin: 0.8, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.5; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.0, hz: 0.35, rot } }; } });
// paradas de autobús con vidrios que se rompen (escenario destructible)
const shelters = scatter(4, { rMin: 17, rMax: 34, margin: 1.4, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.6; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.95, hz: 0.9, rot } }; } });

export const LAYOUT = {
  hoops: [{ s: -1, rimZ: -11.4, rimY: 3.05 }, { s: 1, rimZ: 11.4, rimY: 3.05 }],
  containers: [...baseContainers, ...newConts],
  pylons: PYLONS,
  barriers: [...baseBarriers, ...newBarriers],
  benches: [...baseBenches, ...newBenches],
  planters: [...basePlanters, ...newPlanters],
  cars, lamps, movers: MOVERS, shelters,
  signs: [[34, 'SECTOR A', 'CARGA · ISC', 188], [103, 'SECTOR B', 'TecNM Pachuca', 318], [159, 'ESTACIONAMIENTO', 'ZONA VR', 28], [201, 'ESTACIONAMIENTO', 'HORA AZUL', 150], [257, 'SECTOR C', 'GRAFICACIÓN', 188], [326, 'SECTOR D', 'PATIO URBANO', 318]],
  pedestal: { x: 0, z: 0, r: 1.5 },
  // objetos con física: los primeros rodean la cancha (diseño a mano); los demás se reparten solos
  props: {
    ball: [[0, 0.5, 6.6], [-2.4, 0.5, 2.5], [1.8, 0.5, -3.0], [6.4, 0.5, 5.0], [-3.6, 0.5, -1.2], [2.2, 0.5, 12.4], [-7.8, 0.5, -8.6], [5.0, 0.5, 7.6]],
    crate: [[-8.6, 0.4, 4.0], [-8.6, 1.22, 4.0], [8.5, 0.4, -5.5], [8.5, 1.22, -5.5], [-6, 0.4, 11.5], [6.5, 0.4, 11.2], [-7, 0.4, -11], [7.5, 0.4, -11.5]],
    barrel: [[-6.4, 0.48, 3.0], [6.3, 0.48, -3.4], [-5.6, 0.48, -9.6], [5.8, 0.48, 9.0], [0, 0.48, -9.5], [-1.5, 0.48, 12.6]],
    cone: [[-2.5, 0.35, 11], [2.5, 0.35, 11], [-2.5, 0.35, -11], [2.5, 0.35, -11], [-7.6, 0.35, 0], [7.6, 0.35, 0]],
  },
};

export const decal = (B, px) => TX.makeFloorDecal(B.DECAL, px, CFG.ARENA_R, { gates: GATES, cars: LAYOUT.cars, containers: LAYOUT.containers });

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow } = B;
  K.wallRing(B, { style: 'fence' });
  K.buildings(B, [[-165, 52], [-141, 63], [-124, 56], [-96, 50], [-74, 67], [-56, 63], [-32, 59], [-15, 60], [7, 69], [24, 68], [43, 61], [62, 53], [84, 65], [102, 58], [120, 67], [136, 51], [153, 62], [170, 62]].map(([a, r]) => [a, r + 14]));

  /* ───────────── Cancha: aros de básquet ───────────── */
  const rimTorus = new THREE.TorusGeometry(0.3, 0.022, 8, 24).rotateX(Math.PI / 2);
  for (const h of LAYOUT.hoops) {
    const s = h.s, poleZ = s * 14.1, bbZ = s * 12.15;
    addPart(box(0.17, 3.7, 0.17), 'metalMid', mat4(0, 1.85, poleZ));
    addPart(box(0.1, 0.1, 2.0), 'metalMid', mat4(0, 3.35, (poleZ + bbZ) / 2));
    addPart(box(1.8, 1.05, 0.05), 'glass', mat4(0, 3.55, bbZ));
    for (const [w, hh, dx, dy] of [[1.8, 0.05, 0, 0.5], [1.8, 0.05, 0, -0.5], [0.05, 1.05, 0.875, 0], [0.05, 1.05, -0.875, 0]]) addPart(box(w, hh, 0.07), 'white', mat4(dx, 3.55 + dy, bbZ));
    for (const [w, hh, dx, dy] of [[0.59, 0.03, 0, 0.225], [0.59, 0.03, 0, -0.225], [0.03, 0.45, 0.28, 0], [0.03, 0.45, -0.28, 0]]) addPart(box(w, hh, 0.02), 'white', mat4(dx, 3.43 + dy, bbZ - s * 0.035));
    addPart(rimTorus, 'orange', mat4(0, h.rimY, h.rimZ));
    { const edgeZ = h.rimZ + s * 0.3, len = Math.abs(bbZ - edgeZ); addPart(box(0.06, 0.04, len), 'orange', mat4(0, h.rimY, (bbZ + edgeZ) / 2)); }
    world.hoops.push({ x: 0, y: h.rimY, z: h.rimZ, r: 0.3, s, bbZ });
    world.colliders.push({ k: 'c', x: 0, z: poleZ, r: 0.25, h: 3.7 });
  }
  const netMat = new THREE.MeshBasicMaterial({ color: 0xe8eef8, wireframe: true, transparent: true, opacity: 0.55, fog: true });   // redes (malla transparente)
  for (const h of LAYOUT.hoops) { const net = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.46, 12, 3, true), netMat); net.position.set(0, h.rimY - 0.23, h.rimZ); group.add(net); }

  /* ───────────── Contenedores (instanciado, acanalados) + murales ───────────── */
  {
    const ct = TX.makeContainer(); ct.repeat.set(6, 1);
    const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.62, metalness: 0.55 });
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.44, 2.59, 6.06), cm, LAYOUT.containers.length);
    LAYOUT.containers.forEach((c, i) => {
      inst.setMatrixAt(i, mat4(c.x, c.y + 1.295, c.z, c.rot)); inst.setColorAt(i, new THREE.Color(c.c));
      if (c.y === 0) world.colliders.push({ k: 'b', x: c.x, z: c.z, hx: 1.22, hz: 3.03, rot: c.rot, h: LAYOUT.containers.some((o) => o.y > 0 && o.x === c.x && o.z === c.z) ? 5.2 : 2.6 });
    });
    inst.castShadow = inst.receiveShadow = true; group.add(inst); world.containers = inst;
    const murals = [
      { x: -12.56, z: -5.0, ry: Math.PI / 2, words: ['PATIO', 'URBANO · ZONA 0'], hue: 188, w: 4.6, h: 1.9, y: 1.45 },
      { x: 12.56, z: -9.2, ry: -Math.PI / 2, words: ['VR', 'ISC · TecNM Pachuca'], hue: 318, w: 4.2, h: 1.9, y: 1.35 },
      { x: -12.56, z: 8.4, ry: Math.PI / 2, words: ['HORA', 'AZUL'], hue: 28, w: 4.2, h: 1.9, y: 1.4 },
    ];
    YARDS.forEach(([a0], yi) => {                       // un mural en la cara interior de un contenedor de cada patio
      const [mx, mz] = at(a0 - 7.1 / KK, 25.0 * KK - 1.245), words = [['PUERTO', 'NORTE · ISC'], ['HORA', 'AZUL · VR'], ['TecNM', 'PACHUCA'], ['ZONA', 'GRAFICACIÓN']][yi];
      murals.push({ x: mx, z: mz, ry: -deg(a0 - 7.1 / KK), words, hue: [188, 28, 318, 150][yi], w: 4.6, h: 1.9, y: 1.4 });
    });
    for (const m of murals) {
      const t = TX.makeMural(m.words, m.hue), mm = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }));
      mm.position.set(m.x, m.y, m.z); mm.rotation.y = m.ry; mm.receiveShadow = true; group.add(mm);
    }
  }

  K.barriers(B, LAYOUT.barriers);
  K.benches(B, LAYOUT.benches);
  K.cars(B, LAYOUT.cars);

  /* ───────────── Paradas de autobús con vidrios rompibles ───────────── */
  {
    const list = [];
    for (const sh of LAYOUT.shelters) {
      const c = Math.cos(sh.rot), s = Math.sin(sh.rot), P = (lx, lz) => [sh.x + lx * c + lz * s, sh.z - lx * s + lz * c];
      for (const [lx, lz] of [[-1.85, -0.8], [1.85, -0.8], [-1.85, 0.75], [1.85, 0.75]]) { const [x, z] = P(lx, lz); addPart(cyl(0.06, 0.06, 2.45, 8), 'metalMid', mat4(x, 1.225, z)); world.colliders.push({ k: 'c', x, z, r: 0.08, h: 2.45 }); }
      const [rx, rz] = P(0, 0); addPart(box(3.95, 0.1, 1.8), 'metalDark', mat4(rx, 2.48, rz, sh.rot)); addPart(box(3.9, 0.05, 0.06), 'neon', mat4(...[P(0, 0.88)[0], 2.44, P(0, 0.88)[1]], sh.rot));
      const [bx2, bz2] = P(0, -0.45); addPart(box(2.4, 0.08, 0.45), 'wood', mat4(bx2, 0.48, bz2, sh.rot)); addPart(box(2.4, 0.42, 0.06), 'metalDark', mat4(bx2, 0.24, bz2, sh.rot)); world.colliders.push({ k: 'b', x: bx2, z: bz2, hx: 1.2, hz: 0.24, rot: sh.rot, h: 0.52 });
      const [px2, pz2] = P(1.2, -0.76); addPart(box(0.9, 1.3, 0.05), 'teal', mat4(px2, 1.2, pz2, sh.rot));
      for (const [lx, lz, w, ry] of [[0, -0.78, 3.6, 0], [-1.82, -0.05, 1.45, Math.PI / 2], [1.82, -0.05, 1.45, Math.PI / 2]]) { const [x, z] = P(lx, lz); list.push({ x, z, rot: sh.rot + ry, w }); }
    }
    K.panes(B, list);
  }

  K.signs(B, LAYOUT.signs);
  K.planters(B, LAYOUT.planters, { trees: true, wallBushes: 70 });
  K.lamps(B, LAYOUT.lamps, { style: 'street' });

  /* ───────────── Pilones de luz: puntos de referencia en la arena grande (cobertura alta + radar visual) ───────────── */
  {
    const hues = [[0.2, 0.9, 1.0], [1.0, 0.3, 0.8]];
    for (const p of LAYOUT.pylons) {
      const c = hues[p.k], nm = p.k ? 'pink' : 'neon';
      addPart(cyl(0.95, 1.1, 0.7, 14), 'metalDark', mat4(p.x, 0.35, p.z)); addPart(cyl(0.34, 0.5, 9.4, 10), 'metalMid', mat4(p.x, 5.4, p.z));
      for (let k = 0; k < 4; k++) addPart(new THREE.TorusGeometry(0.46 - k * 0.025, 0.05, 6, 20).rotateX(Math.PI / 2), nm, mat4(p.x, 1.6 + k * 2.1, p.z));
      addPart(cyl(0.14, 0.4, 1.5, 8), nm, mat4(p.x, 10.9, p.z)); addPart(new THREE.OctahedronGeometry(0.55, 0), nm, mat4(p.x, 12.0, p.z, 0, 1, 1.5, 1));
      world.colliders.push({ k: 'c', x: p.x, z: p.z, r: 1.0, h: 10 });
      glow.add(p.x, 12.0, p.z, 5.0, c[0], c[1], c[2], 0.7, 0, p.a, 0.8); glow.add(p.x, 12.0, p.z, 1.2, 1, 1, 1, 0.95, 1, p.a, 0.8);
      glow.add(p.x, 5.4, p.z, 3.4, c[0], c[1], c[2], 0.22, 0);
    }
  }

  /* ───────────── Pedestal central + holograma (objeto con movimiento) ───────────── */
  {
    const P = LAYOUT.pedestal;
    addPart(cyl(1.5, 1.62, 0.5, 40), 'metalDark', mat4(P.x, 0.25, P.z));
    addPart(new THREE.TorusGeometry(1.28, 0.055, 8, 48).rotateX(Math.PI / 2), 'neon', mat4(P.x, 0.52, P.z));
    addPart(cyl(0.98, 0.98, 0.03, 40), 'glass', mat4(P.x, 0.515, P.z));
    world.colliders.push({ k: 'c', x: P.x, z: P.z, r: 1.62, h: 0.5 });
    const holoMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.85, 1.0), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const rings = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.75 + i * 0.22, 0.012 + i * 0.002, 6, 56), holoMat); m.position.set(P.x, 1.95, P.z); group.add(m); return m; });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.0, 1.0), wireframe: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    core.position.set(P.x, 1.95, P.z); group.add(core);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.9, 8, 20, 1, true), new THREE.MeshBasicMaterial({ map: TX.makeBeam(), color: new THREE.Color(0.2, 0.7, 1.0), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.set(P.x, 4.5, P.z); beam.rotation.x = Math.PI; group.add(beam);
    glow.add(P.x, 1.95, P.z, 2.6, 0.2, 0.75, 1.0, 0.85, 0, 0, -0.35);
    world.anim.push((t) => {
      rings[0].rotation.set(t * 0.9, t * 0.4, 0); rings[1].rotation.set(Math.PI / 2 + t * 0.5, t * 0.8, 0); rings[2].rotation.set(t * 0.3, 0.5, t * 0.7);
      core.rotation.set(t * 0.6, t * 0.9, 0); const k = 1 + 0.06 * Math.sin(t * 2.4); core.scale.setScalar(k);
      beam.material.opacity = 0.18 + 0.05 * Math.sin(t * 1.3);
    });
  }
}
