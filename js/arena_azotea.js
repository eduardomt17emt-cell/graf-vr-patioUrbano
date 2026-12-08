// arena_azotea.js — arena "Azotea": el techo de un rascacielos de noche. Bordes al vacío con pretil y barandal de vidrio,
// helipuerto en el centro, cuartos de máquinas, tinacos, antenas con balizas, paneles solares, aires acondicionados con
// ventiladores que giran, una terraza con vidrios rompibles y viento (rachas visibles, manga de viento y sonido).
// Abajo se ve la ciudad y la fachada del propio edificio; alrededor, otros rascacielos más altos y más bajos.
import * as THREE from 'three';
import { CFG, GATES } from './config.js';
import { TAU, polar } from './util.js';
import * as TX from './textures.js';
import * as K from './arenakit.js';

const { rotTan, at } = K;
export const STYLE = { floorTint: 0xc3c8d2, outer: false, fog: 0.0056, paint: 'Pintando la azotea…', tile: 2.6 };
const AR = CFG.ARENA_R;
export const WIND = { dir: new THREE.Vector3(1, 0, 0.32).normalize(), speed: 13 };

// lo fijo (diseñado a mano por sectores: los carriles de las puertas quedan libres)
const HELI = [0, -6];
const ROOMS = [{ a: -93, r: 22, w: 7.6, d: 5.0, h: 4.4, name: 'ESCALERA A' }, { a: 93, r: 24, w: 6.6, d: 5.0, h: 4.0, name: 'ELEVADORES' }].map((o) => { const [x, z] = at(o.a, o.r); return { ...o, x, z, rot: rotTan(o.a) }; });
const TANKS = [[31, 26], [-31, 27.5], [-152, 25]].map(([a, r]) => { const [x, z] = at(a, r); return { x, z }; });
const MASTS = [[31, 35.5, 15.5], [-152, 34, 13.5], [152, 35.5, 11]].map(([a, r, h], i) => { const [x, z] = at(a, r); return { x, z, h, i }; });
const SOLAR = [{ a: -31, r: 34, n: 3 }, { a: -93, r: 33, n: 3 }].map((o) => { const [x, z] = at(o.a, o.r); return { ...o, x, z, rot: rotTan(o.a) }; });
const LOUNGE = (() => { const [x, z] = at(152, 25); return { x, z, rot: rotTan(152) }; })();
const SOCK = [6.5, -14];                                                   // manga de viento junto al helipuerto
const MOVERS = [{ z: -25, cx: 0, amp: 6.5, spd: 0.3, ph: 0.6, c: '#e0b020' }, { z: 21, cx: -2, amp: 5, spd: 0.26, ph: 3.4, c: '#2a8fd0' }];

const FOOT = [{ k: 'c', x: HELI[0], z: HELI[1], r: 7.6 }, { k: 'c', x: CFG.START[0], z: CFG.START[1], r: 3.2 }, { k: 'c', x: SOCK[0], z: SOCK[1], r: 0.8 }];
for (const o of ROOMS) FOOT.push({ k: 'b', x: o.x, z: o.z, hx: o.w / 2 + 0.6, hz: o.d / 2 + 0.6, rot: o.rot });
for (const t of TANKS) FOOT.push({ k: 'c', x: t.x, z: t.z, r: 2.4 });
for (const m of MASTS) FOOT.push({ k: 'c', x: m.x, z: m.z, r: 1.6 });
for (const s of SOLAR) FOOT.push({ k: 'b', x: s.x, z: s.z, hx: 4.2, hz: 3.8, rot: s.rot });
FOOT.push({ k: 'b', x: LOUNGE.x, z: LOUNGE.z, hx: 6.2, hz: 4.6, rot: LOUNGE.rot });
for (const m of MOVERS) FOOT.push({ k: 'b', x: m.cx, z: m.z, hx: m.amp + 1.3, hz: 0.9, rot: 0 });
const scatter = K.scatterer(4848, FOOT), rng = scatter.rng;
const acUnits = scatter(13, { rMin: 9, rMax: AR - 4, margin: 1.0, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 0.4; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.35, hz: 0.85, rot } }; } });
const ducts = scatter(5, { rMin: 12, rMax: AR - 6, margin: 1.2, make: (x, z, a) => { const rot = rotTan(a) + (rng() < 0.5 ? Math.PI / 2 : 0), len = 5 + rng() * 4; return { item: { x, z, rot, len }, shape: { k: 'b', x, z, hx: 0.55, hz: len / 2 + 0.4, rot } }; } });
const barriers = scatter(12, { rMin: 10, rMax: AR - 5, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (rng() - 0.5) * 1.4; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const vents = scatter(10, { rMin: 8, rMax: AR - 3, margin: 0.8, make: (x, z) => ({ item: { x, z }, shape: { k: 'c', x, z, r: 0.6 } }) });

export const LAYOUT = {
  movers: MOVERS, helipad: HELI, rooms: ROOMS, tanks: TANKS, masts: MASTS, solar: SOLAR, lounge: LOUNGE, ac: acUnits, ducts, barriers, vents,
  lamps: [20, 44, 80, 104, 140, 164, -20, -44, -80, -104, -140, -164].map((a) => polar(a, AR - 1.8)),
  signs: [[31, 'HOTEL ZÉNIT', 'AZOTEA · NIVEL 48', 200], [-93, 'HELIPUERTO', 'SOLO PERSONAL', 28], [152, 'TERRAZA', 'MIRADOR NOCTURNO', 318]],
  props: {},
};

export const decal = (B, px) => TX.makeRoofDecal(B.DECAL, px, AR, {
  gates: GATES, helipad: HELI, drains: [[-6, 18], [16, -6], [-12, -18], [24, 12], [-26, 12], [8, 30]],
  walks: [[ROOMS[0].x + 3, ROOMS[0].z, HELI[0] - 7.5, HELI[1] + 1], [ROOMS[1].x - 3, ROOMS[1].z, HELI[0] + 7.5, HELI[1] + 1], [0, 1.6, 0, 6.5]],
});

export function build(B) {
  const { group, world, mat4, addPart, box, cyl, glow, palMat } = B;
  K.wallRing(B, { style: 'glass', wallH: 1.15, railCols: [[0.25, 0.85, 1.0], [0.25, 0.85, 1.0]] });
  K.edgeFacade(B, { depth: 160 });
  // ciudad abajo y rascacielos alrededor (unos más altos que nosotros, otros más bajos: se ven sus techos)
  const city = TX.makeCityGround(1024); city.repeat.set(9, 9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: city, color: 0xbfc8d8 }));
  ground.position.y = -160; ground.name = 'ciudad_abajo'; group.add(ground);
  const ring = []; for (let i = 0; i < 18; i++) { const a = -180 + i * 20 + (i % 2 ? 5 : -4); ring.push([a, 80 + (i * 37 % 5) * 16]); }
  K.buildings(B, ring, { baseY: -160, seed: 4141, w: [22, 40], d: [18, 34], h: [118, 222] });
  K.buildings(B, [[-120, 170], [-60, 190], [10, 175], [70, 200], [140, 180], [200, 190]].map(([a, r]) => [a, r]), { baseY: -160, seed: 99, w: [30, 52], d: [26, 44], h: [150, 260] });

  /* — helipuerto: luces de borde (verdes) que parpadean despacio — */
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, x = HELI[0] + Math.sin(a) * 7.55, z = HELI[1] - Math.cos(a) * 7.55; addPart(cyl(0.12, 0.14, 0.06, 8), 'metalDark', mat4(x, 0.03, z)); glow.add(x, 0.12, z, 0.7, 0.3, 1.0, 0.45, 0.85, 1, k * 0.12, 0.45); }

  /* — cuartos de máquinas (escalera y elevadores) con puerta, rejilla, antena parabólica y baliza — */
  for (const o of ROOMS) {
    const c = Math.cos(o.rot), s = Math.sin(o.rot), P = (lx, lz) => [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
    addPart(box(o.w, o.h, o.d), 'concrete', mat4(o.x, o.h / 2, o.z, o.rot)); addPart(box(o.w + 0.3, 0.22, o.d + 0.3), 'metalDark', mat4(o.x, o.h + 0.11, o.z, o.rot));
    const [dx, dz] = P(-o.w * 0.18, o.d / 2 + 0.02); addPart(box(1.15, 2.2, 0.08), 'metalMid', mat4(dx, 1.1, dz, o.rot)); addPart(box(0.5, 0.18, 0.05), 'eyeCyan', mat4(...[P(-o.w * 0.18, o.d / 2 + 0.07)[0], 2.45, P(-o.w * 0.18, o.d / 2 + 0.07)[1]], o.rot));
    const [gx, gz] = P(o.w * 0.25, o.d / 2 + 0.02); addPart(box(1.6, 1.0, 0.06), 'metalDark', mat4(gx, 2.4, gz, o.rot));
    const [sx, sz] = P(o.w * 0.28, 0); addPart(new THREE.SphereGeometry(0.75, 14, 8, 0, TAU, 0, Math.PI / 2.6).rotateX(-1.05), 'white', mat4(sx, o.h + 1.15, sz, o.rot + 0.6)); addPart(cyl(0.05, 0.07, 1.0, 6), 'metalMid', mat4(sx, o.h + 0.55, sz));
    world.colliders.push({ k: 'b', x: o.x, z: o.z, hx: o.w / 2, hz: o.d / 2, rot: o.rot, h: o.h + 0.2 });
    const [bx, bz] = P(-o.w / 2 + 0.4, -o.d / 2 + 0.4); glow.add(bx, o.h + 0.5, bz, 1.4, 1.0, 0.14, 0.1, 1.0, 0, o.x * 0.1, 0.6); addPart(cyl(0.08, 0.08, 0.5, 6), 'eyeRed', mat4(bx, o.h + 0.35, bz));
    const lab = TX.makeMural([o.name, 'AZOTEA'], o.name.startsWith('E') ? 200 : 28, 512, 256), [lx, lz] = P(0, o.d / 2 + 0.03);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: lab, emissive: 0xffffff, emissiveMap: lab, emissiveIntensity: 0.5, roughness: 0.7 })); m.position.set(lx + s * 0.0, 3.4, lz); m.rotation.y = o.rot; group.add(m);
  }

  /* — tinacos sobre patas — */
  for (const t of TANKS) {
    addPart(cyl(1.65, 1.65, 3.0, 22), 'metalLight', mat4(t.x, 2.6, t.z)); addPart(cyl(1.72, 1.72, 0.12, 22), 'metalDark', mat4(t.x, 4.12, t.z)); addPart(new THREE.ConeGeometry(1.72, 0.6, 22), 'metalMid', mat4(t.x, 4.48, t.z));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5; addPart(box(0.14, 1.1, 0.14), 'metalDark', mat4(t.x + Math.cos(a) * 1.25, 0.55, t.z + Math.sin(a) * 1.25)); }
    world.colliders.push({ k: 'c', x: t.x, z: t.z, r: 1.7, h: 4.8 });
  }

  /* — antenas de celosía con balizas rojas — */
  for (const m of MASTS) {
    addPart(cyl(0.9, 0.9, 0.4, 10), 'concrete', mat4(m.x, 0.2, m.z));
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3, ox = Math.cos(a) * 0.38, oz = Math.sin(a) * 0.38; addPart(box(0.07, m.h, 0.07), 'metalMid', mat4(m.x + ox, m.h / 2, m.z + oz)); }
    for (let y = 1.2; y < m.h; y += 1.4) addPart(new THREE.TorusGeometry(0.42, 0.025, 4, 12).rotateX(Math.PI / 2), 'metalMid', mat4(m.x, y, m.z));
    for (let k = 0; k < 3; k++) addPart(box(0.2, 1.1, 0.06), 'white', mat4(m.x + Math.cos(k * 2.1) * 0.55, m.h * 0.72, m.z + Math.sin(k * 2.1) * 0.55, -k * 2.1));
    world.colliders.push({ k: 'c', x: m.x, z: m.z, r: 0.9, h: m.h });
    glow.add(m.x, m.h + 0.3, m.z, 2.2, 1.0, 0.1, 0.08, 1.0, 0, m.i * 0.7, 0.55); glow.add(m.x, m.h + 0.3, m.z, 0.5, 1.0, 0.6, 0.5, 1.0, 1, m.i * 0.7, 0.55);
    glow.add(m.x, m.h * 0.55, m.z, 1.2, 1.0, 0.1, 0.08, 0.9, 0, m.i * 0.7 + 0.5, 0.55);
  }

  /* — paneles solares (cobertura baja, inclinados hacia el sur) — */
  for (const s of SOLAR) {
    const c = Math.cos(s.rot), sn = Math.sin(s.rot);
    for (let k = 0; k < s.n; k++) {
      const off = (k - (s.n - 1) / 2) * 2.5, x = s.x + sn * off, z = s.z + c * off;
      addPart(box(7.0, 0.06, 1.7), 'glass', mat4(x, 0.95, z, s.rot, 1, 1, 1, 0.42)); addPart(box(7.1, 0.1, 0.08), 'metalMid', mat4(x, 0.62, z + 0.0, s.rot));
      for (const lx of [-3.2, 0, 3.2]) addPart(box(0.08, 0.9, 0.08), 'metalDark', mat4(x + c * lx, 0.45, z - sn * lx, s.rot));
      world.colliders.push({ k: 'b', x, z, hx: 3.55, hz: 0.8, rot: s.rot, h: 1.25 });
    }
  }

  /* — aires acondicionados: caja con rejilla y ventilador que gira — */
  const fanG = new THREE.BoxGeometry(1.1, 0.04, 0.16); const fanG2 = fanG.clone().rotateY(Math.PI / 2); const fans = new THREE.InstancedMesh(TX.paint(mergeFan(fanG, fanG2), 'metalDark'), palMat, acUnits.length); fans.name = 'ventiladores'; group.add(fans);
  const fanM = [];
  acUnits.forEach((u, i) => {
    const c = Math.cos(u.rot), s = Math.sin(u.rot);
    addPart(box(2.6, 1.35, 1.55), 'metalLight', mat4(u.x, 0.78, u.z, u.rot)); addPart(box(2.7, 0.12, 1.65), 'metalMid', mat4(u.x, 0.06, u.z, u.rot));
    addPart(box(2.4, 0.06, 1.35), 'metalMid', mat4(u.x, 1.49, u.z, u.rot)); addPart(new THREE.TorusGeometry(0.58, 0.05, 6, 20).rotateX(Math.PI / 2), 'metalDark', mat4(u.x - c * 0.55, 1.52, u.z + s * 0.55));
    for (let k = -3; k <= 3; k++) addPart(box(0.03, 0.9, 0.02), 'metalDark', mat4(u.x + c * k * 0.18 + s * 0.79, 0.8, u.z - s * k * 0.18 + c * 0.79, u.rot));
    world.colliders.push({ k: 'b', x: u.x, z: u.z, hx: 1.3, hz: 0.78, rot: u.rot, h: 1.55 });
    fanM.push([u.x - c * 0.55, 1.55, u.z + s * 0.55, (i * 1.7) % TAU, 7 + (i % 4)]);
  });
  const fq = new THREE.Quaternion(), fv = new THREE.Vector3(), fs = new THREE.Vector3(1, 1, 1), fm = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  world.anim.push((t) => { fanM.forEach(([x, y, z, a0, sp], i) => { fq.setFromAxisAngle(up, a0 + t * sp); fans.setMatrixAt(i, fm.compose(fv.set(x, y, z), fq, fs)); }); fans.instanceMatrix.needsUpdate = true; });

  /* — ductos de ventilación (cobertura baja y larga) y extractores — */
  for (const d of ducts) {
    addPart(box(0.95, 0.95, d.len), 'metalLight', mat4(d.x, 0.62, d.z, d.rot)); for (const k of [-0.5, 0, 0.5]) { const c = Math.cos(d.rot), s = Math.sin(d.rot), o = k * (d.len - 0.4); addPart(box(1.05, 1.05, 0.12), 'metalMid', mat4(d.x + s * o, 0.62, d.z + c * o, d.rot)); addPart(box(0.12, 0.15, 0.12), 'metalDark', mat4(d.x + s * o, 0.07, d.z + c * o)); }
    world.colliders.push({ k: 'b', x: d.x, z: d.z, hx: 0.5, hz: d.len / 2, rot: d.rot, h: 1.1 });
  }
  for (const v of vents) { addPart(cyl(0.45, 0.5, 0.9, 12), 'metalMid', mat4(v.x, 0.45, v.z)); addPart(new THREE.ConeGeometry(0.62, 0.35, 12), 'metalDark', mat4(v.x, 1.05, v.z)); world.colliders.push({ k: 'c', x: v.x, z: v.z, r: 0.5, h: 1.2 }); }
  K.barriers(B, barriers, { color: 0xd8b04a });

  /* — terraza mirador: vidrios rompibles contra el viento, bancas, jardineras y foquitos colgantes — */
  {
    const L = LOUNGE, c = Math.cos(L.rot), s = Math.sin(L.rot), P = (lx, lz) => [L.x + lx * c + lz * s, L.z - lx * s + lz * c], list = [];
    for (const lx of [-4.6, -1.55, 1.55, 4.6]) { const [x, z] = P(lx, -3.6); list.push({ x, z, rot: L.rot, w: 2.95, h: 1.8, y: 1.0 }); }
    for (const lz of [-2.0, 0.6]) for (const k of [-1, 1]) { const [x, z] = P(k * 6.1, lz); list.push({ x, z, rot: L.rot + Math.PI / 2, w: 2.5, h: 1.8, y: 1.0 }); }
    K.panes(B, list);
    for (const [lx, lz] of [[-6.1, -3.6], [6.1, -3.6], [-6.1, 2.0], [6.1, 2.0], [-3.1, -3.6], [0, -3.6], [3.1, -3.6]]) { const [x, z] = P(lx, lz); addPart(box(0.12, 2.0, 0.12), 'metalDark', mat4(x, 1.0, z, L.rot)); world.colliders.push({ k: 'c', x, z, r: 0.1, h: 2 }); }
    K.benches(B, [[-2.5, -1.6, 0], [2.5, -1.6, 0], [0, 1.8, Math.PI]].map(([lx, lz, r]) => { const [x, z] = P(lx, lz); return { x, z, rot: L.rot + r }; }));
    K.planters(B, [[-4.6, 1.6], [4.6, 1.6]].map(([lx, lz]) => { const [x, z] = P(lx, lz); return { x, z }; }), { trees: true });
    addPart(new THREE.BoxGeometry(12.6, 0.05, 7.6), 'wood', mat4(...[P(0, -0.6)[0], 0.025, P(0, -0.6)[1]], L.rot));       // piso de madera
    for (let k = 0; k <= 12; k++) { const u = k / 12, lx = -6 + u * 12, sag = Math.sin(u * Math.PI) * 0.5, [x, z] = P(lx, -0.8); glow.add(x, 2.75 - sag, z, 0.55, 1.0, 0.78, 0.45, 0.95, 1, k * 0.21, 0.25); }
    for (const k of [-1, 1]) { const [x, z] = P(k * 6.1, -0.8); addPart(cyl(0.05, 0.05, 2.9, 6), 'metalDark', mat4(x, 1.45, z)); }
  }

  /* — manga de viento (se orienta y ondea con el viento) — */
  {
    addPart(cyl(0.06, 0.08, 5.2, 8), 'metalMid', mat4(SOCK[0], 2.6, SOCK[1])); addPart(cyl(0.3, 0.3, 0.2, 10), 'concrete', mat4(SOCK[0], 0.1, SOCK[1]));
    world.colliders.push({ k: 'c', x: SOCK[0], z: SOCK[1], r: 0.25, h: 5 });
    const st = TX.makeStripe('#ff6a1a', '#f4f4f4'); st.repeat.set(1, 5);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 2.2, 14, 4, true).rotateZ(Math.PI / 2).translate(1.1, 0, 0), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.8 }));
    const piv = new THREE.Group(); piv.position.set(SOCK[0], 5.0, SOCK[1]); piv.add(sock); group.add(piv); sock.castShadow = true;
    const yaw = Math.atan2(-WIND.dir.z, WIND.dir.x);
    world.anim.push((t) => { piv.rotation.set(0, yaw + Math.sin(t * 1.7) * 0.18, -0.12 + Math.sin(t * 2.3) * 0.08); sock.scale.set(1, 1 + Math.sin(t * 9) * 0.04, 1); });
  }

  /* — rachas de viento visibles (líneas tenues que cruzan la azotea, en la GPU) — */
  {
    const N = 220, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uW: { value: WIND.dir.clone() }, uS: { value: WIND.speed } },
      vertexShader: `attribute vec4 iSeed; uniform float uT, uS; uniform vec3 uC, uW; varying float vA; varying vec2 vUv;
        void main(){ vec3 box = vec3(60.0, 10.0, 60.0); float life = fract(iSeed.w * 7.0 + uT * (0.18 + iSeed.w * 0.12));
          vec3 p = (iSeed.xyz - 0.5) * box + uW * (life - 0.5) * uS * 4.0; p.y = 0.6 + iSeed.y * 8.0 + sin(uT * 1.3 + iSeed.x * 20.0) * 0.4;
          p.xz = mod(p.xz - uC.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + uC.xz;
          vec4 mv = viewMatrix * vec4(p, 1.0); vec4 mv2 = viewMatrix * vec4(p + uW, 1.0); vec2 dir = normalize(mv2.xy - mv.xy + 1e-5);
          float len = 1.5 + iSeed.z * 3.5, wd = 0.012 + 0.002 * max(0.0, -mv.z);
          mv.xy += vec2(dir.y, -dir.x) * position.x * wd + dir * position.y * len; vUv = position.xy + 0.5;
          vA = sin(life * 3.14159) * (0.4 + 0.6 * iSeed.x); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; varying vec2 vUv; void main(){ float a = (1.0 - abs(vUv.x * 2.0 - 1.0)) * sin(vUv.y * 3.14159); gl_FragColor = vec4(vec3(0.62, 0.76, 0.95) * a * vA * 0.16, 1.0); }',
    });
    const streaks = new THREE.Mesh(g, mat); streaks.frustumCulled = false; streaks.renderOrder = 6; streaks.name = 'viento'; group.add(streaks);
    world.anim.push((t) => { mat.uniforms.uT.value = t; if (world._cam) mat.uniforms.uC.value.copy(world._cam); });
    world.wind = { streaks, mat, dir: WIND.dir, speed: WIND.speed };
  }

  K.signs(B, LAYOUT.signs);
  K.lamps(B, LAYOUT.lamps, { style: 'flood', color: [0.75, 0.88, 1.0], poolR: 6.5, h: 6.8 });
}

function mergeFan(a, b) {
  const g = new THREE.BufferGeometry(), pa = [...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array], na = [...a.toNonIndexed().attributes.normal.array, ...b.toNonIndexed().attributes.normal.array];
  g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); return g;
}
