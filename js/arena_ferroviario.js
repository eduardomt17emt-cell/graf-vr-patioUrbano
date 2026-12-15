// arena_ferroviario.js — arena "Patio ferroviario": un patio de maniobras de carga de noche. Cuatro vías cruzan la arena
// con vagones parados (sirven de cubierta), una locomotora con el faro encendido, dos carros de vía que van y vienen,
// una grúa de pórtico que cruza todo el patio, una tornamesa al centro, semáforos de vía y reflectores.
// Alrededor, bodegas, un tanque de agua y la ciudad. Requisitos de la práctica: piso con textura (el mismo PBR, con
// balasto, durmientes y marcas pintadas), cielo con foto 360° (con resplandor ámbar de los reflectores) y su propio
// límite: malla ciclónica con riel ámbar/verde (además del cilindro invisible de world.js).
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';

const { at, rotTan, angDiff } = K;
export const STYLE = { floorTint: 0xb3aa9b, outer: true, outerTint: 0x5f5c58, fog: 0.0066, paint: 'Tendiendo las vías…', tile: 2.8, skyGlow: [0.22, 0.13, 0.03], glow: 520 };
const AR = CFG.ARENA_R;
export const TRACKS = [-30, -15, 15, 30];                                        // vías (a lo largo de x)
const TURN = [0, -4];                                                            // tornamesa al centro
const gateA = GATES.map((g) => (g.a + 360) % 360);
const angOf = (x, z) => (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;
const inLane = (x, z, tol) => Math.hypot(x, z) > 8 && gateA.some((g) => angDiff(angOf(x, z), g) < tol);
const nearStart = (x, z, d) => Math.hypot(x - CFG.START[0], z - CFG.START[1]) < d;
const halfLen = (z) => Math.sqrt(Math.max(0, (AR - 1.2) ** 2 - z * z));

// carros de vía (plataformas móviles): van y vienen sobre las vías interiores
const MOVERS = [{ z: -15, cx: -15, amp: 9, spd: 0.22, ph: 0.8, c: '#e0b020' }, { z: 15, cx: 15, amp: 9, spd: 0.2, ph: 3.1, c: '#c0392b' }];
const onMover = (x, z, pad) => MOVERS.some((m) => Math.abs(z - m.z) < 2 && Math.abs(x - m.cx) < m.amp + pad);

// vagones parados (puestos a mano): dejan libres los carriles de las puertas, el arranque y el trayecto de los carros de vía
const CARS = [[-30, -22.5], [-30, -11.6], [-30, 11.6], [-30, 22.5], [-15, 11], [15, -11], [30, -22.5], [30, -11.6], [30, 11.6], [30, 22.5]]
  .filter(([z, x]) => !inLane(x - 4.6, z, 9) && !inLane(x + 4.6, z, 9) && !nearStart(x, z, 9) && !onMover(x, z, 5))
  .map(([z, x], i) => ({ x, z, c: ['red', 'orange', 'teal', 'metalMid', 'crimson', 'green', 'blue', 'orange', 'red', 'teal'][i], kind: i === 2 || i === 7 ? 'tank' : 'box' }));
// la locomotora: el vagón más al este de la vía norte (con faro hacia el centro)
{ const north = CARS.filter((c) => c.z === -30).sort((a, b) => b.x - a.x)[0]; if (north) { north.kind = 'loco'; north.c = 'yellow'; } }
// grúa de pórtico: dos marcos (patas) a los lados y una viga que cruza el patio
const CRANE = { x: 24, z0: -7.2, z1: -0.8, h: 12.5 };
// semáforos de vía junto a las vías
const SIGNALS = [[-34, -27.6], [34, -27.6], [-34, 27.6], [34, 27.6], [-4, -12.6], [4, 12.6], [-36, -12.6], [36, 12.6]].filter(([x, z]) => !inLane(x, z, 6)).map(([x, z], i) => [x, z, i]);
// topes al final de las vías exteriores
const BUMPERS = [];
for (const z of [-30, 30]) for (const s of [-1, 1]) { const x = s * (halfLen(z) - 1.4); if (!inLane(x, z, 9)) BUMPERS.push([x, z, s]); }
const LAMPS = [30, 90, 150, 210, 270, 330].map((a) => at(a, CFG.WALL_R - 2.2));

const FOOT = [{ k: 'c', x: CFG.START[0], z: CFG.START[1], r: 3.5 }, { k: 'c', x: TURN[0], z: TURN[1], r: 5.6 }];
for (const z of TRACKS) FOOT.push({ k: 'b', x: 0, z, hx: AR, hz: 1.7, rot: 0 });               // nada encima de las vías
for (const c of CARS) FOOT.push({ k: 'b', x: c.x, z: c.z, hx: 4.6, hz: 1.5, rot: 0 });
for (const s of [-1, 1]) for (const z of [CRANE.z0, CRANE.z1]) FOOT.push({ k: 'c', x: s * CRANE.x, z, r: 1.4 });
for (const [x, z] of SIGNALS) FOOT.push({ k: 'c', x, z, r: 0.6 });
for (const [x, z] of LAMPS) FOOT.push({ k: 'c', x, z, r: 0.6 });
const scatter = K.scatterer(5151, FOOT), rng = scatter.rng;
const barriers = scatter(10, { rMin: 9, rMax: AR - 4, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.7; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const pallets = scatter(8, { rMin: 9, rMax: AR - 4, margin: 0.8, make: (x, z) => { const rot = rng() * 3, n = 1 + Math.floor(rng() * 3); return { item: { x, z, rot, n }, shape: { k: 'b', x, z, hx: 0.75, hz: 0.75, rot } }; } });
const reels = scatter(5, { rMin: 10, rMax: AR - 5, margin: 0.9, make: (x, z) => ({ item: { x, z, rot: rng() * 3 }, shape: { k: 'c', x, z, r: 1.0 } }) });

export const LAYOUT = {
  movers: MOVERS, tracks: TRACKS, cars: CARS, crane: CRANE, signals: SIGNALS, turntable: TURN, barriers, pallets, reels,
  signs: [[30, 'PATIO FERROVIARIO', 'ESTACIÓN 7 · CARGA', 36], [-30, 'CUIDADO', 'PASO DE TRENES', 0], [150, 'FERROCARRIL', 'DEL NORTE', 205]],
  props: {},
};

export const decal = (B, px) => TX.makeYardDecal(B.DECAL, px, AR, { gates: GATES, tracks: TRACKS.map((z) => [z, halfLen(z)]), turn: TURN, cars: CARS.map((c) => [c.x, c.z]) });

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow, rnd } = B;
  K.wallRing(B, { style: 'fence', wallH: 0.95, railCols: [[1.0, 0.68, 0.16], [0.35, 1.0, 0.45]] });
  // bodegas y naves industriales alrededor (bajas y anchas) y algunos edificios atrás
  K.buildings(B, [[-160, 68], [-128, 70], [-98, 66], [-66, 72], [-36, 68], [-6, 74], [24, 66], [54, 72], [84, 67], [114, 73], [142, 66], [172, 71]], { seed: 6161, w: [22, 34], d: [14, 20], h: [8, 16] });
  K.buildings(B, [[-145, 104], [-80, 110], [-20, 104], [40, 112], [100, 104], [165, 110]], { seed: 6262, w: [18, 26], d: [14, 20], h: [26, 48] });

  /* — vías: rieles (geometría unida) y durmientes (una malla instanciada) — */
  const sleepers = [];
  for (const z of TRACKS) {
    const L = halfLen(z);
    for (const s of [-1, 1]) { addPart(box(L * 2, 0.13, 0.09), 'chrome', mat4(0, 0.17, z + s * 0.72)); addPart(box(L * 2, 0.04, 0.2), 'metalDark', mat4(0, 0.1, z + s * 0.72)); }
    for (let x = -L + 0.4; x <= L - 0.4; x += 0.72) sleepers.push([x, z]);
  }
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.1, 2.5), new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 0.95 }), sleepers.length);
  sleepers.forEach(([x, z], i) => sl.setMatrixAt(i, mat4(x, 0.05, z, (rnd() - 0.5) * 0.05)));
  sl.receiveShadow = true; sl.name = 'durmientes'; group.add(sl);

  /* — vagones: caja con costillas, puertas corredizas, techo y bogies; tanques; y la locomotora — */
  const bogie = (x, z) => { for (const dx of [-0.75, 0.75]) for (const s of [-1, 1]) addPart(cyl(0.38, 0.38, 0.14, 12), 'rubber', mat4(x + dx, 0.42, z + s * 0.72, 0, 1, 1, 1, Math.PI / 2)); addPart(box(2.3, 0.3, 1.6), 'metalDark', mat4(x, 0.62, z)); };
  for (const c of CARS) {
    const { x, z } = c;
    bogie(x - 3.2, z); bogie(x + 3.2, z);
    addPart(box(9.2, 0.22, 2.7), 'metalDark', mat4(x, 0.88, z));                                   // chasis
    if (c.kind === 'box') {
      addPart(box(9.0, 3.0, 2.8), c.c, mat4(x, 2.5, z));
      addPart(new THREE.CylinderGeometry(1.42, 1.42, 9.0, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.18, 1), c.c, mat4(x, 4.0, z));   // techo curvo
      for (let k = -4; k <= 4; k++) if (k !== 0) for (const s of [-1, 1]) addPart(box(0.1, 3.0, 0.06), 'metalDark', mat4(x + k * 1.0, 2.5, z + s * 1.42));   // costillas
      for (const s of [-1, 1]) { addPart(box(2.2, 2.6, 0.08), 'metalMid', mat4(x, 2.4, z + s * 1.46)); addPart(box(2.3, 0.08, 0.14), 'metalLight', mat4(x, 3.75, z + s * 1.48)); }   // puertas y su riel
      world.colliders.push({ k: 'b', x, z, hx: 4.5, hz: 1.42, rot: 0, h: 4.1 });
    } else if (c.kind === 'tank') {
      addPart(cyl(1.35, 1.35, 8.6, 18).rotateZ(Math.PI / 2), c.c === 'metalMid' ? 'white' : 'black', mat4(x, 2.35, z));
      for (const s of [-1, 1]) addPart(new THREE.SphereGeometry(1.35, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-s * Math.PI / 2), 'black', mat4(x + s * 4.3, 2.35, z));
      addPart(cyl(0.45, 0.5, 0.5, 12), 'metalMid', mat4(x, 3.85, z)); addPart(box(8.8, 0.08, 0.5), 'yellow', mat4(x, 3.68, z));
      for (const k of [-2, 0, 2]) addPart(cyl(1.4, 1.4, 0.12, 18).rotateZ(Math.PI / 2), 'metalDark', mat4(x + k * 1.6, 2.35, z));   // cinchos
      world.colliders.push({ k: 'b', x, z, hx: 4.6, hz: 1.35, rot: 0, h: 3.8 });
    } else {                                                                                          // locomotora
      const f = x < 0 ? 1 : -1;                                                                       // el frente mira al centro
      addPart(box(6.4, 2.6, 2.7), 'yellow', mat4(x - f * 1.2, 2.3, z));                                // cofre del motor
      addPart(box(2.6, 3.6, 2.9), 'yellow', mat4(x + f * 3.2, 2.8, z));                                // cabina
      addPart(box(2.7, 0.18, 3.0), 'metalDark', mat4(x + f * 3.2, 4.7, z));
      for (const s of [-1, 1]) addPart(box(1.6, 0.9, 0.06), 'glass', mat4(x + f * 3.2, 3.6, z + s * 1.46));
      addPart(box(0.06, 0.9, 2.2), 'glass', mat4(x + f * 4.52, 3.6, z));
      for (const s of [-1, 1]) addPart(box(9.0, 0.16, 0.06), 'red', mat4(x, 1.55, z + s * 1.38));       // franja roja
      addPart(cyl(0.32, 0.36, 0.9, 10), 'metalDark', mat4(x - f * 2.6, 4.0, z));                       // escape
      addPart(box(0.4, 0.4, 2.6), 'metalDark', mat4(x + f * 4.7, 1.15, z));                            // defensa
      const hx = x + f * 4.62;
      glow.add(hx, 4.5, z, 2.6, 1.0, 0.92, 0.7, 0.95, 0); glow.add(hx, 4.5, z, 0.6, 1, 1, 0.95, 1.0, 1);           // faro
      for (const s of [-1, 1]) glow.add(hx, 1.6, z + s * 0.9, 0.45, 1.0, 0.25, 0.12, 0.9, 1, s, 0.4);           // luces de abajo
      world.colliders.push({ k: 'b', x, z, hx: 4.7, hz: 1.45, rot: 0, h: 4.8 });
    }
  }

  /* — topes al final de las vías — */
  for (const [x, z, s] of BUMPERS) {
    addPart(box(0.5, 1.1, 2.4), 'red', mat4(x, 0.75, z)); for (const k of [-1, 1]) addPart(box(0.3, 0.3, 0.3), 'yellow', mat4(x - s * 0.35, 1.0, z + k * 0.75));
    world.colliders.push({ k: 'b', x, z, hx: 0.3, hz: 1.2, rot: 0, h: 1.3 }); glow.add(x, 1.5, z, 0.5, 1, 0.15, 0.1, 1, 1, x, 0.8);
  }

  /* — tornamesa al centro: foso, puente con rieles y caseta de mando (es piso: se camina encima) — */
  const [tx, tz] = TURN;
  addPart(cyl(5.4, 5.4, 0.08, 40), 'metalDark', mat4(tx, 0.04, tz));
  addPart(cyl(5.15, 5.15, 0.1, 40), 'concrete', mat4(tx, 0.06, tz));
  const bridge = new THREE.Group(); bridge.position.set(tx, 0, tz);
  const bm = new THREE.MeshStandardMaterial({ color: 0x3d4552, roughness: 0.6, metalness: 0.6 }), rm = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.3, metalness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.14, 2.4), bm); deck.position.y = 0.13; bridge.add(deck);
  for (const s of [-1, 1]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 0.09), rm); rl.position.set(0, 0.26, s * 0.72); bridge.add(rl); }
  deck.receiveShadow = true; group.add(bridge);
  world.anim.push((t) => { bridge.rotation.y = Math.sin(t * 0.05) * 1.3; });
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; glow.add(tx + Math.cos(a) * 5.3, 0.12, tz + Math.sin(a) * 5.3, 0.35, 1.0, 0.7, 0.2, 0.9, 1, k * 0.5, 0.5); }

  /* — grúa de pórtico: dos marcos de patas, viga que cruza, carro con gancho que va y viene — */
  const { x: cx, z0, z1, h } = CRANE, zc = (z0 + z1) / 2;
  for (const s of [-1, 1]) {
    for (const z of [z0, z1]) { addPart(box(0.7, h, 0.7), 'yellow', mat4(s * cx, h / 2, z)); addPart(box(1.4, 0.5, 1.4), 'metalDark', mat4(s * cx, 0.25, z)); world.colliders.push({ k: 'c', x: s * cx, z, r: 0.5, h }); }
    addPart(box(0.5, 0.5, z1 - z0 + 0.7), 'yellow', mat4(s * cx, h * 0.5, zc)); addPart(box(0.5, 0.5, z1 - z0 + 0.7), 'yellow', mat4(s * cx, h - 0.6, zc));
    for (const k of [0, 1]) addPart(box(0.16, Math.hypot(h * 0.5, z1 - z0), 0.16), 'yellow', mat4(s * cx, h * 0.25 + k * h * 0.5 - 0.3, zc, 0, 1, 1, 1, (k ? 1 : -1) * Math.atan2(z1 - z0, h * 0.5)));
    addPart(box(2.0, 1.6, 2.0), 'metalMid', mat4(s * cx, h + 0.9, zc)); glow.add(s * cx, h + 1.9, zc, 1.3, 1, 0.12, 0.1, 1, 0, s, 0.7);
  }
  for (const z of [z0, z1]) addPart(box(cx * 2 + 0.7, 0.9, 0.5), 'yellow', mat4(0, h, z));
  for (let k = -11; k <= 11; k++) addPart(box(0.12, 0.85, z1 - z0), 'metalDark', mat4(k * 2.1, h, zc));
  const trolley = new THREE.Group(); group.add(trolley);
  const tm = new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.5, metalness: 0.7 });
  const tb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, z1 - z0 + 0.6), tm); tb.position.y = h + 0.95; trolley.add(tb);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6, 6), tm); cable.position.y = h - 3; trolley.add(cable);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.09, 8, 16, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0xe6b81f, roughness: 0.4, metalness: 0.7 })); hook.position.y = h - 6.2; trolley.add(hook);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.4), new THREE.MeshStandardMaterial({ color: 0xe6b81f, roughness: 0.4, metalness: 0.6 })); block.position.y = h - 5.7; trolley.add(block);
  trolley.position.z = zc; const tGlow = glow.add(0, h - 0.2, zc, 1.0, 1, 0.65, 0.2, 0.9, 1, 0, 1.2);
  world.anim.push((t) => { const x = Math.sin(t * 0.09) * (cx - 3); trolley.position.x = x; hook.rotation.z = Math.sin(t * 1.3) * 0.06; glow.setPos(tGlow, x, h - 0.2, zc); });

  /* — semáforos de vía (cambian de rojo a verde) — */
  const sigLights = [], sigState = [];
  for (const [x, z, i] of SIGNALS) {
    addPart(cyl(0.08, 0.1, 4.2, 8), 'metalDark', mat4(x, 2.1, z)); addPart(box(0.55, 1.3, 0.4), 'black', mat4(x, 3.9, z)); addPart(box(0.7, 0.06, 0.5), 'metalDark', mat4(x, 4.58, z));
    world.colliders.push({ k: 'c', x, z, r: 0.18, h: 4.2 });
    const fz = z + (z < 0 ? 0.22 : -0.22);
    sigLights.push([glow.add(x, 4.2, fz, 0.6, 1, 0.12, 0.08, 1, 1), glow.add(x, 3.6, fz, 0.6, 0.15, 1, 0.35, 1, 1), i]);
  }
  world.anim.push((t) => { for (const [r, g, i] of sigLights) { const red = Math.sin(t * 0.25 + i * 1.7) > 0; if (red !== sigState[i]) { sigState[i] = red; glow.setAlpha(r, red ? 1 : 0.06); glow.setAlpha(g, red ? 0.06 : 1); } } });

  /* — tarimas apiladas, carretes de cable y barreras — */
  for (const p of pallets) {
    for (let k = 0; k < p.n; k++) { addPart(box(1.3, 0.16, 1.3), 'wood', mat4(p.x, 0.08 + k * 0.42, p.z, p.rot)); addPart(box(1.1, 0.24, 1.1), k % 2 ? 'orange' : 'metalLight', mat4(p.x, 0.28 + k * 0.42, p.z, p.rot + 0.05)); }
    world.colliders.push({ k: 'b', x: p.x, z: p.z, hx: 0.65, hz: 0.65, rot: p.rot, h: p.n * 0.42 });
  }
  for (const r of reels) {
    for (const s of [-1, 1]) addPart(cyl(0.95, 0.95, 0.1, 18).rotateZ(Math.PI / 2), 'wood', mat4(r.x, 0.95, r.z, r.rot, 1, 1, 1).multiply(new THREE.Matrix4().makeTranslation(s * 0.55, 0, 0)));
    addPart(cyl(0.6, 0.6, 1.1, 14).rotateZ(Math.PI / 2), rnd.pick(['black', 'orange', 'teal']), mat4(r.x, 0.95, r.z, r.rot));
    world.colliders.push({ k: 'c', x: r.x, z: r.z, r: 0.95, h: 1.9 });
  }
  K.barriers(B, barriers, { color: 0xd8c27a });
  K.lamps(B, LAMPS, { style: 'flood', color: [1.0, 0.78, 0.45], poolR: 6, h: 9.5 });
  K.signs(B, LAYOUT.signs);

  /* — fuera del muro: tanque de agua elevado y postes de catenaria — */
  {
    const [wx, wz] = at(205, CFG.WALL_R + 9);
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; addPart(cyl(0.18, 0.22, 12, 8), 'metalDark', mat4(wx + Math.cos(a) * 2.4, 6, wz + Math.sin(a) * 2.4)); }
    addPart(cyl(3.4, 3.4, 4.2, 20), 'metalLight', mat4(wx, 14.1, wz)); addPart(cyl(0.4, 3.6, 1.6, 20), 'metalMid', mat4(wx, 17.0, wz));
    glow.add(wx, 18.1, wz, 1.4, 1, 0.12, 0.1, 1, 0, 2, 0.7);
  }
  for (let i = 0; i < 24; i++) { const a = i * 15 + 7; if (gateA.some((g) => angDiff(a, g) < 7)) continue; const [x, z] = at(a, CFG.WALL_R + 5 + (i % 2) * 4); glow.add(x, 2.2 + (i % 3), z, 2.0, ...[[1, 0.7, 0.3], [0.4, 0.8, 1], [1, 0.5, 0.2]][i % 3], 0.45, 0); }
}
