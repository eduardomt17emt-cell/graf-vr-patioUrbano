// arena_tianguis.js — arena "Tianguis nocturno": una plaza de adoquín tomada por un mercado de noche.
// Puestos con lonas de colores en dos anillos, pasillos con series de foquitos y papel picado, un kiosco al centro,
// carritos de comida, bancas y jardineras. Alrededor, la calle y las casas de la colonia.
// Requisitos de la práctica: piso con textura (el mismo PBR, con adoquín y huellas pintadas), cielo con foto 360°
// (con un resplandor rosado de las luces del mercado en el horizonte) y su propio límite: un barandal con malla.
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import { seeded, TAU } from './util.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';
import { papelTex, papelSway } from './papel.js';

const { at, rotTan, rotRad, nearGate } = K;
export const STYLE = { floorTint: 0xc8b6a4, outer: true, outerTint: 0x6d6a6e, fog: 0.0064, paint: 'Tendiendo los puestos…', tile: 2.4, skyGlow: [0.2, 0.06, 0.14], glow: 720 };
const AR = CFG.ARENA_R, KIOSK = [0, -6];
const LONAS = [0xff3d8b, 0x2fb8ff, 0xffc928, 0x55d66b, 0xff7a2a, 0x9b5cff, 0xe8e8ee];
const GOODS = ['orange', 'red', 'lime', 'yellow', 'green', 'hot', 'purple', 'white', 'teal'];

// puestos: tres anillos, de frente al pasillo, sin tapar los carriles de las puertas ni el arranque
const STALLS = [];
for (const [r, step] of [[16.5, 13], [27.5, 9.2], [36.5, 7.4]]) {
  for (let a = step / 2; a < 360; a += step) {
    if (nearGate(a, 11 + 120 / r)) continue;
    const [x, z] = at(a, r); if (Math.hypot(x - CFG.START[0], z - CFG.START[1]) < 6) continue;
    STALLS.push({ x, z, rot: rotRad(a), a, r });
  }
}
const R0 = seeded(9090);
STALLS.forEach((st, i) => { st.lona = LONAS[(i * 3 + Math.floor(R0() * 2)) % LONAS.length]; });
// carritos de comida en los pasillos
const CARTS = [[22, 9], [74, 22], [146, 22], [214, 9], [286, 22], [332, 32]].map(([a, r]) => { const [x, z] = at(a, r); return { x, z, rot: rotRad(a), c: ['red', 'yellow', 'teal', 'orange', 'white', 'green'][Math.round(a) % 6] }; });

// postes de las series de foquitos (anillos entre los puestos) y faroles
const POSTS = []; for (const [r, n] of [[22, 14], [32, 18]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 360; if (nearGate(a, 7)) continue; const [x, z] = at(a, r); POSTS.push({ x, z, a, r, n }); }
const LAMPS = [30, 90, 150, 210, 270, 330].map((a) => at(a, 41.2)).concat([36, 108, 180 + 36, 252, 324].map((a) => at(a, 11.5)));
const FOOT = [{ k: 'c', x: CFG.START[0], z: CFG.START[1], r: 3.5 }, { k: 'c', x: KIOSK[0], z: KIOSK[1], r: 6.3 }];
for (const p of POSTS) FOOT.push({ k: 'c', x: p.x, z: p.z, r: 0.4 });
for (const [x, z] of LAMPS) FOOT.push({ k: 'c', x, z, r: 0.5 });
for (const st of STALLS) FOOT.push({ k: 'b', x: st.x, z: st.z, hx: 1.7, hz: 1.25, rot: st.rot });
for (const c of CARTS) FOOT.push({ k: 'b', x: c.x, z: c.z, hx: 1.0, hz: 0.7, rot: c.rot });
const scatter = K.scatterer(4242, FOOT), rng = scatter.rng;
const benches = scatter(10, { rMin: 9, rMax: AR - 4, margin: 0.8, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.4; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.0, hz: 0.35, rot } }; } });
const planters = scatter(6, { rMin: 20, rMax: AR - 4, margin: 1.2, laneTol: 14, make: (x, z) => ({ item: { x, z }, shape: { k: 'c', x, z, r: 1.85 } }) });
const barriers = scatter(8, { rMin: 10, rMax: AR - 5, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.8; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });

export const LAYOUT = {
  stalls: STALLS, carts: CARTS, benches, planters, barriers, kiosk: KIOSK,
  signs: [[40, 'TIANGUIS', 'NOCTURNO', 330], [-40, 'ANTOJITOS', 'TACOS · ELOTES', 28], [180, 'PLAZA', 'DE LA COLONIA', 190]],
  props: {},
};

export const decal = (B, px) => TX.makeMarketDecal(B.DECAL, px, AR, { gates: GATES, stalls: STALLS, kiosk: KIOSK, carts: CARTS.map((c) => [c.x, c.z]) });

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow, rnd } = B;
  // límite: barandal de concreto con malla y riel rosa/cian
  K.wallRing(B, { style: 'fence', wallH: 0.9, railCols: [[1.0, 0.3, 0.62], [0.25, 0.85, 1.0]] });
  // casas y edificios bajos de la colonia
  K.buildings(B, [[-165, 66], [-140, 72], [-115, 64], [-90, 70], [-62, 66], [-36, 74], [-10, 64], [16, 70], [42, 66], [68, 73], [95, 65], [122, 71], [150, 66], [178, 72]], { seed: 3131, w: [16, 26], d: [12, 18], h: [9, 24] });

  /* — puestos: mesa con mercancía, 4 postes y lona inclinada (una malla instanciada con color por puesto) — */
  const lona = new THREE.InstancedMesh(new THREE.BoxGeometry(3.5, 0.05, 2.7), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 }), STALLS.length);
  lona.name = 'lonas';
  STALLS.forEach((st, i) => {
    const c = Math.cos(st.rot), s = Math.sin(st.rot), P = (lx, lz) => [st.x + lx * c + lz * s, st.z - lx * s + lz * c];
    addPart(box(3.0, 0.08, 1.2), 'wood', mat4(st.x, 0.86, st.z, st.rot));                                    // tablón
    for (const [lx, lz] of [[-1.35, -0.5], [1.35, -0.5], [-1.35, 0.5], [1.35, 0.5]]) { const [px, pz] = P(lx, lz); addPart(box(0.06, 0.84, 0.06), 'metalMid', mat4(px, 0.42, pz, st.rot)); }
    for (const [lx, lz, h] of [[-1.6, -1.2, 2.35], [1.6, -1.2, 2.35], [-1.6, 1.2, 2.05], [1.6, 1.2, 2.05]]) { const [px, pz] = P(lx, lz); addPart(cyl(0.035, 0.035, h, 6), 'metalLight', mat4(px, h / 2, pz)); }
    lona.setMatrixAt(i, mat4(st.x, 2.24, st.z, st.rot, 1, 1, 1, -0.11)); lona.setColorAt(i, new THREE.Color(st.lona));
    // mercancía: montones de frutas o cajas de colores
    for (let k = 0; k < 6; k++) { const [gx, gz] = P(-1.15 + k * 0.46, rnd.range(-0.25, 0.25)), sz = rnd.range(0.2, 0.34); addPart(k % 2 ? box(sz, sz * 0.8, sz) : new THREE.SphereGeometry(sz * 0.55, 8, 6), rnd.pick(GOODS), mat4(gx, 0.9 + sz * 0.4, gz, rnd.range(0, 3))); }
    world.colliders.push({ k: 'b', x: st.x, z: st.z, hx: 1.5, hz: 0.62, rot: st.rot, h: 1.0 });
    // un foco colgando bajo la lona
    const [fx, fz] = P(0, 0.2); glow.add(fx, 1.95, fz, 1.3, 1.0, 0.82, 0.5, 0.8, 0);
  });
  lona.castShadow = true; lona.receiveShadow = true; group.add(lona);

  /* — series de foquitos y papel picado sobre los pasillos (catenarias entre postes) — */
  const PW = { value: 0 }, papel = [], PAPEL_COL = [0xff3d8b, 0x2fb8ff, 0xffd02a, 0x55e06b, 0xff8a2a, 0xb06cff];
  const string = (ax, az, bx, bz, y0, sag, n, picado) => {
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = y0 - sag * 4 * t * (1 - t);
      if (k % 3 === 0) glow.add(x, y - 0.05, z, 0.42, 1.0, 0.78 - (k % 4) * 0.1, 0.4 + (k % 3) * 0.15, 0.95, 1, k * 0.37, 0.15);
      if (picado && k > 0 && k < n) papel.push([x, y - 0.24, z, Math.atan2(bx - ax, bz - az) + Math.PI / 2, PAPEL_COL[(((k + Math.round(ax)) % PAPEL_COL.length) + PAPEL_COL.length) % PAPEL_COL.length]]);
    }
  };
  // postes de las series: en anillos, entre los puestos
  for (const { x, z } of POSTS) { addPart(cyl(0.06, 0.08, 4.4, 6), 'wood', mat4(x, 2.2, z)); world.colliders.push({ k: 'c', x, z, r: 0.12, h: 4.4 }); }
  for (let i = 0; i < POSTS.length; i++) {
    const p = POSTS[i], q = POSTS.find((o, j) => j > i && o.r === p.r && Math.abs(((o.a - p.a + 540) % 360) - 180) < 360 / p.n * 1.6);
    if (q) string(p.x, p.z, q.x, q.z, 4.3, 0.55, 12, true);
  }
  // del kiosco hacia el anillo interior (como rayos de una sombrilla)
  for (const p of POSTS.filter((o) => o.r === 22)) { const ka = Math.atan2(p.x - KIOSK[0], p.z - KIOSK[1]); string(KIOSK[0] + Math.sin(ka) * 2.9, KIOSK[1] + Math.cos(ka) * 2.9, p.x, p.z, 4.7, 0.7, 16, true); }
  const pp = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.42), papelSway(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.32, alphaMap: papelTex(), alphaTest: 0.5 }), 0.42, PW), papel.length);
  papel.forEach(([x, y, z, yaw, c], i) => { pp.setMatrixAt(i, mat4(x, y, z, yaw + (i % 3 - 1) * 0.15)); pp.setColorAt(i, new THREE.Color(c)); });
  pp.name = 'papel_picado'; group.add(pp); world.anim.push((t) => { PW.value = t; });   // 5.2: recortes y vaivén con el viento

  /* — kiosco al centro: base, 8 columnas, techo de lámina roja y foco — */
  const [kx, kz] = KIOSK;
  addPart(cyl(3.6, 3.8, 0.5, 8), 'concrete', mat4(kx, 0.25, kz, Math.PI / 8));
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; addPart(cyl(0.12, 0.14, 3.2, 8), 'white', mat4(kx + Math.cos(a) * 3.2, 2.1, kz + Math.sin(a) * 3.2)); addPart(box(0.1, 0.9, 2.4), 'metalDark', mat4(kx + Math.cos(a + TAU / 16) * 3.1, 0.95, kz + Math.sin(a + TAU / 16) * 3.1, -a - TAU / 16)); }
  addPart(cyl(3.75, 3.75, 0.3, 8), 'white', mat4(kx, 3.8, kz, Math.PI / 8));
  addPart(cyl(0.2, 4.2, 1.9, 8), 'red', mat4(kx, 4.9, kz, Math.PI / 8));
  addPart(cyl(0.12, 0.12, 0.9, 6), 'gold', mat4(kx, 6.2, kz));
  world.colliders.push({ k: 'c', x: kx, z: kz, r: 3.7, h: 3.6 });
  glow.add(kx, 3.4, kz, 4.5, 1.0, 0.72, 0.45, 0.7, 0); glow.add(kx, 6.75, kz, 0.9, 1.0, 0.2, 0.5, 1.0, 1, 0, 0.5);
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; glow.add(kx + Math.cos(a) * 3.7, 3.55, kz + Math.sin(a) * 3.7, 0.5, 1.0, 0.85, 0.55, 1.0, 1, k * 0.4, 0.2); }

  /* — carritos de comida (con sombrilla y vapor de luz) — */
  for (const ct of CARTS) {
    const c = Math.cos(ct.rot), s = Math.sin(ct.rot), P = (lx, lz) => [ct.x + lx * c + lz * s, ct.z - lx * s + lz * c];
    addPart(box(1.8, 0.9, 1.0), ct.c, mat4(ct.x, 0.75, ct.z, ct.rot)); addPart(box(1.9, 0.08, 1.1), 'metalLight', mat4(ct.x, 1.24, ct.z, ct.rot));
    for (const k of [-1, 1]) { const [wx, wz] = P(0.62 * k, 0.52); addPart(cyl(0.28, 0.28, 0.08, 14), 'rubber', mat4(wx, 0.28, wz, ct.rot, 1, 1, 1, Math.PI / 2)); }
    addPart(cyl(0.03, 0.03, 1.4, 6), 'metalMid', mat4(ct.x, 1.95, ct.z)); addPart(cyl(0.02, 1.25, 0.45, 10), rnd.pick(['red', 'yellow', 'teal', 'orange']), mat4(ct.x, 2.65, ct.z));
    world.colliders.push({ k: 'b', x: ct.x, z: ct.z, hx: 0.95, hz: 0.55, rot: ct.rot, h: 1.3 });
    glow.add(ct.x, 1.45, ct.z, 1.6, 1.0, 0.62, 0.28, 0.7, 0); glow.add(ct.x, 1.9, ct.z, 0.9, 1.0, 0.9, 0.85, 0.25, 0, 0, 0.3);
  }

  K.benches(B, benches);
  K.planters(B, planters, { trees: true, wallBushes: 14 });
  K.barriers(B, barriers, { color: 0xd0b8a0 });
  K.lamps(B, LAMPS, { style: 'street', color: [1.0, 0.66, 0.38], poolR: 4.8, h: 5.6 });
  K.signs(B, LAYOUT.signs);
  // luces de la colonia al otro lado del barandal (ventanas y anuncios a ras de calle)
  for (let i = 0; i < 30; i++) { const a = i * 12 + 4; if (nearGate(a, 6)) continue; const [x, z] = at(a, CFG.WALL_R + 6 + (i % 3) * 3); glow.add(x, 2.5 + (i % 2), z, 2.2, ...[[1, 0.3, 0.6], [0.3, 0.8, 1], [1, 0.75, 0.3]][i % 3], 0.5, 0); }
}
