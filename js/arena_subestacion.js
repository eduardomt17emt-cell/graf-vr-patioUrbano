// arena_subestacion.js — arena "Subestación eléctrica" (101): el patio de alta tensión de la ciudad, de noche.
// Cuatro transformadores gigantes con aletas y aisladores (sirven de cubierta), dos pórticos de barras colectoras
// con cables encima, filas de interruptores, un mástil de relevo al centro con baliza roja y arcos eléctricos
// que saltan entre los aisladores (líneas que se redibujan solas: geometría dinámica). Afuera, torres de alta
// tensión de celosía unidas por cables. Requisitos de la práctica: piso con textura (el mismo PBR, con grava,
// malla de tierra de cobre y losas de concreto), cielo con foto 360° (resplandor cian) y su propio límite: malla
// ciclónica con riel amarillo/cian (además del cilindro invisible de world.js).
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';

const { at, rotTan, angDiff } = K;
export const STYLE = { floorTint: 0xa9adb5, outer: true, outerTint: 0x55595f, fog: 0.007, paint: 'Tendiendo la malla de tierra…', tile: 2.6, skyGlow: [0.05, 0.16, 0.26], glow: 640 };
const AR = CFG.ARENA_R;
const gateA = GATES.map((g) => (g.a + 360) % 360);
const inLane = (x, z, tol) => { const a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360; return Math.hypot(x, z) > 8 && gateA.some((g) => angDiff(a, g) < tol); };

// transformadores (entre las puertas): [ángulo, radio]
export const TRANSFORMERS = [30, 150, 210, 330].map((a) => { const [x, z] = at(a, 24); return { x, z, rot: rotTan(a) }; });
// pórticos de barras colectoras (tangentes, a los lados): cada uno con 2 patas
export const GANTRIES = [90, 270].map((a) => { const [x, z] = at(a, 31); return { x, z, rot: rotTan(a), a }; });
// filas de interruptores bajo los pórticos
const BREAKERS = []; for (const g of GANTRIES) for (const k of [-1, 0, 1]) { const tx = Math.cos(g.rot), tz = -Math.sin(g.rot); BREAKERS.push([g.x + tx * k * 4.2, g.z + tz * k * 4.2]); }
export const MAST = [0, -6];                                                      // mástil de relevo al centro
const LAMPS = [0, 60, 120, 180, 240, 300].map((a) => at(a + 30, CFG.WALL_R - 2.2));

const FOOT = [{ k: 'c', x: CFG.START[0], z: CFG.START[1], r: 3.5 }, { k: 'c', x: MAST[0], z: MAST[1], r: 3.2 }];
for (const t of TRANSFORMERS) FOOT.push({ k: 'b', x: t.x, z: t.z, hx: 3.6, hz: 2.4, rot: t.rot });
for (const g of GANTRIES) FOOT.push({ k: 'b', x: g.x, z: g.z, hx: 8, hz: 2.2, rot: g.rot });
for (const [x, z] of LAMPS) FOOT.push({ k: 'c', x, z, r: 0.6 });
const scatter = K.scatterer(7171, FOOT), rng = scatter.rng;
const barriers = scatter(9, { rMin: 9, rMax: AR - 4, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.7; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const reels = scatter(6, { rMin: 10, rMax: AR - 5, margin: 0.9, make: (x, z) => ({ item: { x, z, rot: rng() * 3 }, shape: { k: 'c', x, z, r: 1.0 } }) });
const cabinets = scatter(6, { rMin: 9, rMax: AR - 6, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a); return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.9, hz: 0.5, rot } }; } });

export const LAYOUT = {
  transformers: TRANSFORMERS, gantries: GANTRIES, mast: MAST, barriers, reels, cabinets,
  signs: [[0, 'SUBESTACIÓN NORTE', 'COMISIÓN DE ENERGÍA · 230 kV', 195], [120, 'PELIGRO', 'ALTA TENSIÓN', 8], [240, 'NO TOCAR', 'EQUIPO ENERGIZADO', 50]],
  props: {},
};

export const decal = (B, px) => TX.makeSubstationDecal(B.DECAL, px, AR, { gates: GATES, pads: TRANSFORMERS.map((t) => [t.x, t.z, t.rot]), mast: MAST, gantries: GANTRIES.map((g) => [g.x, g.z, g.rot]) });

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow, rnd } = B;
  K.wallRing(B, { style: 'fence', wallH: 1.0, railCols: [[1.0, 0.8, 0.15], [0.25, 0.9, 1.0]] });
  K.buildings(B, [[-160, 70], [-120, 74], [-80, 68], [-40, 76], [20, 70], [60, 74], [100, 68], [140, 72], [175, 76]], { seed: 7272, w: [20, 30], d: [14, 20], h: [10, 22] });
  K.buildings(B, [[-150, 110], [-90, 104], [-30, 112], [30, 106], [90, 112], [150, 104]], { seed: 7373, w: [18, 26], d: [14, 20], h: [30, 56] });

  const tips = [];                                                                 // puntas de los aisladores (de ahí saltan los arcos)
  // un aislador: pila de discos de cerámica con remate brillante
  const insulator = (x, y, z, n = 6, col = 'white') => { for (let k = 0; k < n; k++) addPart(cyl(0.2, 0.2, 0.07, 10), col, mat4(x, y + k * 0.16, z)); addPart(cyl(0.06, 0.06, n * 0.16, 8), 'metalDark', mat4(x, y + n * 0.08, z)); return y + n * 0.16; };

  /* — transformadores: tanque con aletas de enfriamiento, tres boquillas con aisladores y un tablero — */
  for (const t of TRANSFORMERS) {
    const { x, z, rot } = t, tx = Math.cos(rot), tz = -Math.sin(rot), nx = Math.sin(rot), nz = Math.cos(rot);
    addPart(box(7.4, 0.3, 4.8), 'concrete', mat4(x, 0.15, z, rot));                                        // losa
    addPart(box(6.2, 3.4, 3.0), 'metalMid', mat4(x, 2.0, z, rot));                                          // tanque
    addPart(box(6.4, 0.2, 3.2), 'metalDark', mat4(x, 3.8, z, rot));
    for (let k = -5; k <= 5; k++) for (const s of [-1, 1]) addPart(box(0.08, 2.8, 0.7), 'metalLight', mat4(x + tx * k * 0.55 + nx * s * 1.85, 1.9, z + tz * k * 0.55 + nz * s * 1.85, rot));   // aletas
    addPart(cyl(0.7, 0.7, 4.4, 16).rotateZ(Math.PI / 2), 'metalLight', mat4(x, 4.5, z, rot));               // tanque conservador
    for (const k of [-1, 0, 1]) { const bx = x + tx * k * 1.9, bz = z + tz * k * 1.9; const top = insulator(bx, 3.9, bz, 7, k ? 'white' : 'bone'); tips.push([bx, top + 0.1, bz]); glow.add(bx, top + 0.12, bz, 0.5, 0.45, 0.9, 1, 0.9, 1, k * 1.3 + x, 0.6); }
    addPart(box(1.2, 1.6, 0.4), 'yellow', mat4(x + nx * 1.7, 1.3, z + nz * 1.7, rot)); glow.add(x + nx * 1.92, 1.6, z + nz * 1.92, 0.25, 0.3, 1, 0.4, 1, 1, x, 0.5);    // tablero con foco verde
    world.colliders.push({ k: 'b', x, z, hx: 3.1, hz: 1.9, rot, h: 4.4 });
  }

  /* — pórticos de barras colectoras: patas de celosía, viga, tres conductores y aisladores colgantes — */
  for (const g of GANTRIES) {
    const { x, z, rot } = g, tx = Math.cos(rot), tz = -Math.sin(rot), H = 9;
    for (const s of [-1, 1]) {
      const lx = x + tx * s * 7.5, lz = z + tz * s * 7.5;
      for (const [ox, oz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) addPart(box(0.12, H, 0.12), 'metalLight', mat4(lx + ox, H / 2, lz + oz, rot));
      for (let y = 1; y < H; y += 1.5) { addPart(box(1.0, 0.06, 0.06), 'metalLight', mat4(lx, y, lz, rot)); addPart(box(0.06, 0.06, 1.0), 'metalLight', mat4(lx, y + 0.75, lz, rot)); }
      addPart(box(1.4, 0.4, 1.4), 'concrete', mat4(lx, 0.2, lz, rot)); world.colliders.push({ k: 'c', x: lx, z: lz, r: 0.75, h: H });
    }
    addPart(box(16, 0.6, 0.6), 'metalLight', mat4(x, H, z, rot));
    for (const k of [-1, 0, 1]) {
      const ox = Math.sin(rot) * k * 1.2, oz = Math.cos(rot) * k * 1.2;
      addPart(cyl(0.05, 0.05, 15, 6).rotateZ(Math.PI / 2), 'chrome', mat4(x + ox, H - 1.6, z + oz, rot));
      for (const s of [-1, 1]) { const ix = x + tx * s * 6.6 + ox, iz = z + tz * s * 6.6 + oz; for (let q = 0; q < 5; q++) addPart(cyl(0.16, 0.16, 0.06, 10), 'white', mat4(ix, H - 0.3 - q * 0.26, iz)); }
    }
  }
  /* — interruptores: columnas con aisladores y caja de mando — */
  for (const [x, z] of BREAKERS) {
    addPart(box(1.2, 0.25, 1.2), 'concrete', mat4(x, 0.12, z)); addPart(box(0.5, 1.4, 0.5), 'metalMid', mat4(x, 0.95, z));
    const top = insulator(x, 1.7, z, 8); glow.add(x, top + 0.1, z, 0.35, 0.5, 0.95, 1, 0.8, 1, x + z, 0.4); tips.push([x, top, z]);
    world.colliders.push({ k: 'c', x, z, r: 0.55, h: 3 });
  }

  /* — mástil de relevo al centro: celosía de 16 m, plataforma, antenas y baliza roja — */
  {
    const [mx, mz] = MAST, H = 16;
    addPart(cyl(2.6, 2.8, 0.3, 24), 'concrete', mat4(mx, 0.15, mz));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; addPart(box(0.14, H, 0.14), 'red', mat4(mx + Math.cos(a) * 0.9, H / 2, mz + Math.sin(a) * 0.9)); }
    for (let y = 1.2; y < H; y += 1.6) { addPart(cyl(0.95, 0.95, 0.07, 3), k3(y) ? 'white' : 'red', mat4(mx, y, mz)); }
    addPart(cyl(1.6, 1.6, 0.12, 12), 'metalDark', mat4(mx, 8, mz)); addPart(cyl(0.6, 0.6, 1.2, 10), 'metalMid', mat4(mx, H + 0.6, mz));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; addPart(cyl(0.35, 0.35, 0.12, 12).rotateX(Math.PI / 2), 'white', mat4(mx + Math.cos(a) * 0.9, 12, mz + Math.sin(a) * 0.9, -a)); }
    world.colliders.push({ k: 'c', x: mx, z: mz, r: 1.15, h: H });
    glow.add(mx, H + 1.4, mz, 2.2, 1, 0.12, 0.1, 1, 0, 0, 0.9); glow.add(mx, H + 1.4, mz, 0.6, 1, 0.5, 0.45, 1, 1, 0, 0.9); glow.add(mx, 8.2, mz, 1.2, 0.3, 0.9, 1, 0.7, 0, 1, 0.5);
    tips.push([mx, H + 1.2, mz]);
    function k3(y) { return Math.round(y / 1.6) % 2 === 0; }
  }

  /* — gabinetes, carretes y barreras — */
  for (const c of cabinets) { addPart(box(1.6, 1.9, 0.8), 'metalLight', mat4(c.x, 0.95, c.z, c.rot)); addPart(box(0.5, 0.35, 0.05), 'yellow', mat4(c.x + Math.sin(c.rot) * 0.42, 1.4, c.z + Math.cos(c.rot) * 0.42, c.rot)); world.colliders.push({ k: 'b', x: c.x, z: c.z, hx: 0.8, hz: 0.4, rot: c.rot, h: 1.9 }); }
  for (const r of reels) {
    for (const s of [-1, 1]) addPart(cyl(0.95, 0.95, 0.1, 18).rotateZ(Math.PI / 2), 'wood', mat4(r.x, 0.95, r.z, r.rot, 1, 1, 1).multiply(new THREE.Matrix4().makeTranslation(s * 0.55, 0, 0)));
    addPart(cyl(0.6, 0.6, 1.1, 14).rotateZ(Math.PI / 2), rnd.pick(['black', 'teal', 'orange']), mat4(r.x, 0.95, r.z, r.rot));
    world.colliders.push({ k: 'c', x: r.x, z: r.z, r: 0.95, h: 1.9 });
  }
  K.barriers(B, barriers, { color: 0xe6c94a });
  K.lamps(B, LAMPS, { style: 'flood', color: [0.75, 0.88, 1.0], poolR: 6, h: 9.5 });
  K.signs(B, LAYOUT.signs);

  /* — afuera: torres de alta tensión de celosía y los cables que las unen (catenarias) — */
  const towers = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 45 + 22.5, [x, z] = at(a, CFG.WALL_R + 16), H = 26, yaw = rotTan(a);
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) addPart(box(0.22, H, 0.22), 'metalLight', mat4(x + ox * 0.6, H / 2, z + oz * 0.6, yaw, 1, 1, 1, ox * 0.03, -oz * 0.03));
    for (let y = 2; y < H; y += 3) addPart(box(2.2 - y * 0.03, 0.1, 2.2 - y * 0.03), 'metalLight', mat4(x, y, z, yaw));
    for (const y of [H - 6, H - 2]) addPart(box(9, 0.3, 0.4), 'metalLight', mat4(x, y, z, yaw));
    glow.add(x, H + 0.6, z, 1.3, 1, 0.15, 0.1, 1, 0, i, 0.8); towers.push([x, z, yaw, H]);
  }
  const wire = new THREE.MeshBasicMaterial({ color: 0x1a1e26 });
  for (let i = 0; i < towers.length; i++) {
    const [x1, z1, , H] = towers[i], [x2, z2] = towers[(i + 1) % towers.length];
    for (const dy of [-6, -2]) for (const s of [-4, 4]) {
      const pts = []; for (let k = 0; k <= 12; k++) { const f = k / 12; pts.push(new THREE.Vector3(x1 + (x2 - x1) * f, H + dy - Math.sin(f * Math.PI) * 3.2, z1 + (z2 - z1) * f + s * 0.0)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.05, 4), wire); group.add(m);
    }
  }

  /* — arcos eléctricos: rayos zigzag que saltan entre aisladores cercanos (se redibujan cada pocos cuadros) — */
  const MAXB = 4, SEG = 10, pos = new Float32Array(MAXB * SEG * 2 * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const arcMat = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const arcs = new THREE.LineSegments(geo, arcMat); arcs.frustumCulled = false; arcs.name = 'arcos'; group.add(arcs); geo.setDrawRange(0, 0);
  const pairs = []; for (let i = 0; i < tips.length; i++) for (let j = i + 1; j < tips.length; j++) { const d = Math.hypot(tips[i][0] - tips[j][0], tips[i][2] - tips[j][2]); if (d > 1 && d < 5) pairs.push([i, j]); }
  const flash = glow.add(0, -50, 0, 3.2, 0.55, 0.9, 1, 0, 0); let nextT = 0, until = 0;
  world.anim.push((t) => {
    if (t < until) { if (((t * 30) | 0) % 2) return; } else if (t > nextT) { nextT = t + 0.6 + Math.random() * 2.6; until = t + 0.12 + Math.random() * 0.25; } else { geo.setDrawRange(0, 0); glow.setAlpha(flash, 0); return; }
    let n = 0; const used = Math.min(MAXB, 1 + (Math.random() * 3 | 0));
    for (let b = 0; b < used && pairs.length; b++) {
      const [i, j] = pairs[(Math.random() * pairs.length) | 0], A = tips[i], Bp = tips[j];
      let px = A[0], py = A[1], pz = A[2];
      for (let s = 1; s <= SEG; s++) {
        const f = s / SEG, jit = s === SEG ? 0 : 0.35, nx = A[0] + (Bp[0] - A[0]) * f + (Math.random() - 0.5) * jit, ny = A[1] + (Bp[1] - A[1]) * f + Math.sin(f * Math.PI) * 0.6 + (Math.random() - 0.5) * jit, nz = A[2] + (Bp[2] - A[2]) * f + (Math.random() - 0.5) * jit;
        pos.set([px, py, pz, nx, ny, nz], n * 6); n++; px = nx; py = ny; pz = nz;
      }
      if (b === 0) { glow.setPos(flash, (A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2 + 0.3, (A[2] + Bp[2]) / 2); glow.setAlpha(flash, 0.8); }
    }
    geo.attributes.position.needsUpdate = true; geo.setDrawRange(0, n * 2);
  });
  world.arcTips = tips;
}
