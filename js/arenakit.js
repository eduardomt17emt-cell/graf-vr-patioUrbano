// arenakit.js — piezas de escenario que comparten las arenas: muro perimetral, edificios, autos (destructibles),
// barreras, bancas, vidrios rompibles, lámparas, letreros luminosos y jardineras.
// Cada función recibe B, el "taller" que arma world.js (grupo, materiales, mat4, addPart, glow…) y agrega lo suyo:
// mallas al grupo, piezas al decor (una sola malla al final), colisionadores y referencias en world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, GATES } from './config.js';
import { seeded, TAU, deg, polar, shapeOverlap } from './util.js';
import * as TX from './textures.js';

export const rotTan = (a) => Math.PI / 2 - deg(a);        // giro Y para que el LARGO del objeto quede tangente al círculo
export const rotRad = (a) => Math.PI - deg(a);            // giro Y para que el LARGO quede radial (frente hacia el centro con -Z local)
export const at = (a, r) => polar(a, r);
export const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
export const gateAng = () => GATES.map((g) => (g.a + 360) % 360);
export const nearGate = (a, tol) => gateAng().some((g) => angDiff(a, g) < tol);
export const CAR_COLORS = ['orange', 'teal', 'red', 'white', 'purple', 'yellow', 'blue', 'green'];

// Reparte n cosas con semilla fija SIN encimarse con lo que ya está en FOOT (huellas) ni tapar los carriles de las puertas
export function scatterer(seed, FOOT, { clear = null } = {}) {
  const rng = seeded(seed);
  const scatter = (n, { rMin, rMax, make, margin = 0.8, laneTol = 11, laneFrom = 13, tries = 500 }) => {
    const out = [], sector = 360 / n, a0 = rng() * 360;
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < tries; t++) {
        const a = (a0 + i * sector + (rng() - 0.5) * sector * 0.95 + 720) % 360, r = rMin + rng() * (rMax - rMin);
        if (r > laneFrom && nearGate(a, laneTol)) continue;
        const [x, z] = at(a, r); if (clear && clear(x, z)) continue;
        const o = make(x, z, a, rng); if (!FOOT.every((f) => shapeOverlap(o.shape, f, margin) <= 0)) continue;
        FOOT.push(o.shape); out.push(o.item); break;
      }
    }
    return out;
  };
  scatter.rng = rng; return scatter;
}

/* ───────────── Muro perimetral (con huecos en las puertas): malla ciclónica, barandal de vidrio o de cables ───────────── */
export function wallRing(B, { style = 'fence', wallH = 1.05, rail = true, railCols = [[1.0, 0.28, 0.78], [0.2, 0.85, 1.0]], gap = 4.4, segK = 90 / 32 } = {}) {
  const { group, mat4, addPart, cyl, concreteMat } = B, KK = CFG.ARENA_R / 32;
  const segN = Math.round(segK * 32 * KK), WR = CFG.WALL_R, segLen = (TAU * WR) / segN, angOf = (i) => (i + 0.5) / segN * 360;
  const segs = []; for (let i = 0; i < segN; i++) { const a = angOf(i); if (GATES.some((g) => angDiff(a, g.a < 0 ? g.a + 360 : g.a) < gap)) continue; segs.push(a); }
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(segLen * 1.03, wallH, 0.42), concreteMat, segs.length);
  let topMesh = null;
  if (style === 'fence') {
    const fenceTex = TX.makeFence(); fenceTex.repeat.set(segLen / 0.55, 2.4 / 0.55);
    const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, alphaTest: 0.45, transparent: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.8, alphaToCoverage: true, color: 0xcfd6e2 });
    topMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(segLen * 1.01, 2.4), fenceMat, segs.length);
  } else if (style === 'glass') {
    const gm = new THREE.MeshStandardMaterial({ color: 0x9fd2ff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.22, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide });
    topMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(segLen * 0.97, 1.05, 0.03), gm, segs.length); topMesh.renderOrder = 4;
  }
  segs.forEach((a, i) => {
    const ar = deg(a), x = Math.sin(ar) * WR, z = -Math.cos(ar) * WR, ah = ar + TAU / segN / 2;
    wallMesh.setMatrixAt(i, mat4(x, wallH / 2, z, -ar));
    if (style === 'fence') { topMesh.setMatrixAt(i, mat4(x, wallH + 1.2, z, -ar)); addPart(cyl(0.045, 0.045, 3.5, 6), 'metalMid', mat4(Math.sin(ah) * WR, 1.75, -Math.cos(ah) * WR)); }
    else if (style === 'glass') { topMesh.setMatrixAt(i, mat4(x, wallH + 0.55, z, -ar)); addPart(cyl(0.035, 0.035, 1.15, 6), 'metalMid', mat4(Math.sin(ah) * WR, wallH + 0.57, -Math.cos(ah) * WR)); addPart(new THREE.BoxGeometry(segLen * 1.02, 0.06, 0.08), 'metalMid', mat4(x, wallH + 1.12, z, -ar)); }
    else if (style === 'cable') {
      addPart(new THREE.BoxGeometry(0.1, 1.05, 0.1), 'metalDark', mat4(Math.sin(ah) * WR, wallH + 0.52, -Math.cos(ah) * WR, -ar));
      for (const y of [0.3, 0.62, 0.94]) addPart(new THREE.BoxGeometry(segLen * 1.02, 0.025, 0.025), 'metalMid', mat4(x, wallH + y, z, -ar));
    }
  });
  wallMesh.castShadow = wallMesh.receiveShadow = true; group.add(wallMesh);
  if (topMesh) { topMesh.castShadow = false; topMesh.receiveShadow = false; group.add(topMesh); }
  if (rail) {                                      // riel de neón en el borde interior (por sectores): se ve de lejos y delimita la arena
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(segLen * 0.98, 0.07, 0.07), new THREE.MeshBasicMaterial({ toneMapped: false }), segs.length);
    segs.forEach((a, i) => { const ar = deg(a), x = Math.sin(ar) * (WR - 0.24), z = -Math.cos(ar) * (WR - 0.24); m.setMatrixAt(i, mat4(x, wallH + 0.04, z, -ar)); m.setColorAt(i, new THREE.Color().setRGB(...railCols[Math.floor(a / 30) % railCols.length])); });
    group.add(m);
  }
  return segs;
}

/* ───────────── Edificios alrededor (ventanas iluminadas): una malla para fachadas y otra para techos ───────────── */
export function buildings(B, specs, { baseY = 0, seed = 2026, w = [19, 34], d = [14, 23], h = [20, 54], beacons = true } = {}) {
  const { group, world, glow } = B;
  const fac = world._facade || (world._facade = TX.makeFacade());
  const wallMat = world.facadeMat || new THREE.MeshStandardMaterial({ map: fac.map, emissiveMap: fac.emissive, emissive: 0xffffff, emissiveIntensity: 1.15, vertexColors: true, roughness: 0.82, metalness: 0.05 }); world.facadeMat = wallMat;
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 0.95 });
  const pos = [], nor = [], uvs = [], col = [], roofPos = [], roofNor = [], idx = [], roofIdx = [];
  const R = seeded(seed), lights = [];
  specs.forEach(([a, r, hh]) => {
    const bw = R.range(w[0], w[1]), bd = R.range(d[0], d[1]), bh = hh || R.range(h[0], h[1]), ar = deg(a), cx = Math.sin(ar) * r, cz = -Math.cos(ar) * r, yaw = -ar;
    const tint = [R.range(0.8, 1.15), R.range(0.8, 1.1), R.range(0.9, 1.25)], u0 = R(), v0 = R();
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
    const corners = [[-bw / 2, bd / 2], [bw / 2, bd / 2], [bw / 2, -bd / 2], [-bw / 2, -bd / 2]], y0 = baseY, y1 = baseY + bh;
    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f], [bx, bz] = corners[(f + 1) % 4], A = P(ax, az), Bq = P(bx, bz), len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / len, nz = (bx - ax) / len, nw = P(nx, nz), n0 = P(0, 0), N = [nw[0] - n0[0], nw[1] - n0[1]];
      const base = pos.length / 3, uu = len / 6.4, vv = bh / 12.8;
      pos.push(A[0], y0, A[1], Bq[0], y0, Bq[1], Bq[0], y1, Bq[1], A[0], y1, A[1]);
      for (let k = 0; k < 4; k++) { nor.push(N[0], 0, N[1]); col.push(tint[0], tint[1], tint[2]); }
      uvs.push(u0, v0, u0 + uu, v0, u0 + uu, v0 + vv, u0, v0 + vv); idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const rb = roofPos.length / 3; for (const q of corners.map(([lx, lz]) => P(lx, lz))) { roofPos.push(q[0], y1, q[1]); roofNor.push(0, 1, 0); }
    roofIdx.push(rb, rb + 1, rb + 2, rb, rb + 2, rb + 3); lights.push([cx, y1 + 2.2, cz]);
  });
  const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g1.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g1.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g1.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g1.setIndex(idx);
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(roofNor, 3)); g2.setIndex(roofIdx);
  const bwM = new THREE.Mesh(g1, wallMat); bwM.name = 'edificios'; bwM.castShadow = false; bwM.receiveShadow = false;
  const brM = new THREE.Mesh(g2, roofMat); brM.name = 'techos_edificios'; group.add(bwM, brM);
  if (beacons) lights.forEach(([x, y, z], i) => { glow.add(x, y, z, 1.7, 1.0, 0.12, 0.1, 1.0, 0, i * 0.37, 0.7); glow.add(x, y, z, 0.4, 1.0, 0.5, 0.45, 1.0, 1, i * 0.37, 0.7); });   // luces de aviso (rojas, parpadeantes)
  return lights;
}

/* ───────────── Autos estacionados (se pueden destruir; todos comparten una malla) ───────────── */
export function cars(B, list) {
  const { group, world, palMat, mat4, glow, box, cyl } = B;
  world.cars = world.cars || [];
  const wheelG = cyl(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2);
  const geos = [], ranges = [];
  const glassI = new THREE.InstancedMesh(TX.paint(box(1.62, 0.3, 1.95), 'glass'), palMat, list.length); glassI.castShadow = true; group.add(glassI); world.carGlass = glassI;
  list.forEach((car, ci) => {
    const parts = [], put = (g, nm, lx, ly, lz) => { let q = g.clone(); q.applyMatrix4(mat4(lx, ly, lz)); TX.paint(q, nm); q = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); parts.push(q); };
    put(box(1.86, 0.55, 4.3), car.c, 0, 0.62, 0); put(box(1.58, 0.46, 2.2), car.c, 0, 1.14, 0.25); put(box(1.5, 0.05, 1.7), car.c, 0, 1.4, 0.25);
    put(box(1.9, 0.2, 0.14), 'metalDark', 0, 0.42, -2.18); put(box(1.9, 0.2, 0.14), 'metalDark', 0, 0.42, 2.18);
    for (const sx of [-1, 1]) { put(box(0.42, 0.14, 0.06), 'lamp', sx * 0.6, 0.72, -2.16); put(box(0.4, 0.12, 0.06), 'eyeRed', sx * 0.62, 0.76, 2.16); for (const sz of [-1.36, 1.36]) put(wheelG, 'rubber', sx * 0.93, 0.34, sz); }
    const cg = mergeGeometries(parts, false); cg.applyMatrix4(mat4(car.x, 0, car.z, car.rot)); geos.push(cg);
    const mesh = carProxy(ci);
    const gm = mat4(car.x, 0, car.z, car.rot).multiply(mat4(0, 1.16, 0.25)); glassI.setMatrixAt(ci, gm);
    const col = { k: 'b', x: car.x, z: car.z, hx: 0.96, hz: 2.16, rot: car.rot, h: 1.45 }; world.colliders.push(col);
    const c = Math.cos(car.rot), s = Math.sin(car.rot), lights = [-0.6, 0.6].map((sx) => glow.add(car.x + sx * c - 2.3 * s, 0.75, car.z - sx * s - 2.3 * c, 1.1, 1.0, 0.9, 0.7, 0.6, 0));   // faros
    world.cars.push({ i: ci, x: car.x, z: car.z, rot: car.rot, mesh, glassM: gm, col, lights });
  });
  // rendimiento: todos los autos son UNA sola malla (antes una por auto). Cada auto guarda su tramo de vértices;
  // al "ocultarlo" (cuando explota) se colapsan sus vértices y al reiniciar se restauran.
  if (!geos.length) return;
  const all = mergeGeometries(geos, false), posA = all.attributes.position, orig = posA.array.slice(); let off = 0;
  geos.forEach((g, ci) => { ranges[ci] = [off * 3, g.attributes.position.count * 3]; off += g.attributes.position.count; g.dispose(); });
  posA.setUsage(THREE.DynamicDrawUsage);
  const carsMesh = new THREE.Mesh(all, palMat); carsMesh.name = 'autos'; carsMesh.castShadow = carsMesh.receiveShadow = true; group.add(carsMesh);
  world.carsMesh = carsMesh;
  function carProxy(ci) {
    let vis = true;
    return { isCarProxy: true, get visible() { return vis; }, set visible(v) {
      v = !!v; if (v === vis) return; vis = v; const r = ranges[ci]; if (!r) return; const a = posA.array, [s0, n] = r;
      if (v) a.set(orig.subarray(s0, s0 + n), s0); else a.fill(0, s0, s0 + n);
      posA.addUpdateRange ? posA.addUpdateRange(s0, n) : 0; posA.needsUpdate = true;
    } };
  }
}

/* ───────────── Barreras de concreto (tipo New Jersey) ───────────── */
export function barriers(B, list, { color = 0xc4c8d2 } = {}) {
  const { group, world, mat4, concrete } = B;
  const sh = new THREE.Shape(); sh.moveTo(-0.32, 0); sh.lineTo(0.32, 0); sh.lineTo(0.32, 0.18); sh.lineTo(0.12, 0.62); sh.lineTo(0.09, 0.82); sh.lineTo(-0.09, 0.82); sh.lineTo(-0.12, 0.62); sh.lineTo(-0.32, 0.18); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false }); geo.translate(0, 0, -1.5);
  const uvA = geo.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 0.9, uvA.getY(i) * 0.9);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.95, color }), list.length);
  list.forEach((b, i) => { inst.setMatrixAt(i, mat4(b.x, 0, b.z, b.rot)); world.colliders.push({ k: 'b', x: b.x, z: b.z, hx: 0.34, hz: 1.5, rot: b.rot, h: 0.82 }); });
  inst.castShadow = inst.receiveShadow = true; group.add(inst); return inst;
}

/* ───────────── Bancas ───────────── */
export function benches(B, list) {
  const { world, mat4, addPart, box } = B;
  for (const b of list) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), P = (lx, ly, lz) => [b.x + lx * c + lz * s, ly, b.z - lx * s + lz * c];
    const parts = [[box(1.9, 0.07, 0.5), 'wood', 0.46, 0], [box(1.9, 0.5, 0.06), 'wood', 0.8, -0.22], [box(0.08, 0.46, 0.5), 'metalDark', 0.23, -0.8], [box(0.08, 0.46, 0.5), 'metalDark', 0.23, 0.8]];
    parts.forEach(([g, nm, y, lx], i) => { const p = i < 2 ? P(0, y, i === 1 ? -0.22 : 0) : P(lx, y, 0); addPart(g, nm, mat4(p[0], p[1], p[2], b.rot)); });
    world.colliders.push({ k: 'b', x: b.x, z: b.z, hx: 0.97, hz: 0.3, rot: b.rot, h: 0.9 });
  }
}

/* ───────────── Vidrios rompibles (paradas, terrazas, casetas): {x, z, rot, w, y?, h?} ───────────── */
export function panes(B, list) {
  const { group, world, mat4 } = B;
  world.panes = world.panes || [];
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8d8ff, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.28, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
  const paneI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2.05, 0.04), glassMat, list.length); paneI.renderOrder = 4; group.add(paneI); world.paneMesh = paneI;
  list.forEach((p, k) => {
    const m = mat4(p.x, p.y || 1.12, p.z, p.rot, p.w, (p.h || 2.05) / 2.05, 1); paneI.setMatrixAt(k, m);
    const col = { k: 'b', x: p.x, z: p.z, hx: p.w / 2, hz: 0.05, rot: p.rot, h: (p.y || 1.12) + (p.h || 2.05) / 2 }; world.colliders.push(col); world.panes.push({ i: k, x: p.x, z: p.z, rot: p.rot, w: p.w, m, col });
  });
}

/* ───────────── Lámparas con charco de luz y destellos ─────────────
   estilo 'street': poste con brazo hacia el centro (patio) · 'tube': poste con tubo fluorescente · 'flood': reflectores dobles */
export function lamps(B, list, { style = 'street', color = [1.0, 0.62, 0.3], poolR = 5.2, h = 6.3, column = false } = {}) {
  const { group, world, mat4, addPart, box, cyl, glow } = B;
  world.lampGlow = world.lampGlow || [];
  const poolMat = new THREE.MeshBasicMaterial({ map: TX.makeGlow(256), color: new THREE.Color(...color), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(poolR, 40).rotateX(-Math.PI / 2), poolMat, list.length);
  list.forEach(([x, z, yaw0], i) => {
    const dl = Math.hypot(x, z) || 1, dx = -x / dl, dz = -z / dl, yaw = yaw0 !== undefined ? yaw0 : Math.atan2(dx, dz);   // el brazo apunta al centro
    if (style === 'street') {
      addPart(cyl(0.075, 0.1, h, 8), 'metalDark', mat4(x, h / 2, z));
      addPart(box(0.07, 0.07, 1.75), 'metalDark', mat4(x + dx * 0.78, h - 0.08, z + dz * 0.78, yaw));
      const hx = x + dx * 1.6, hz = z + dz * 1.6;
      addPart(box(0.34, 0.1, 0.66), 'metalDark', mat4(hx, h - 0.03, hz, yaw)); addPart(box(0.24, 0.04, 0.52), 'lamp', mat4(hx, h - 0.1, hz, yaw));
      world.colliders.push({ k: 'c', x, z, r: 0.16, h });
      pools.setMatrixAt(i, mat4(hx, 0.012, hz));
      world.lampGlow.push([glow.add(hx, h - 0.2, hz, 2.4, color[0], color[1], color[2], 0.9, 0), 0.9], [glow.add(hx, h - 0.2, hz, 0.55, 1.0, 0.92, 0.75, 1.0, 1), 1.0]);
    } else if (style === 'tube') {
      if (column) { addPart(box(0.62, h, 0.62), 'concrete', mat4(x, h / 2, z, yaw)); addPart(box(0.7, 0.9, 0.7), 'yellow', mat4(x, 0.45, z, yaw)); } else addPart(box(0.22, h, 0.22), 'metalDark', mat4(x, h / 2, z, yaw));   // columna de concreto con franja amarilla abajo
      const tx = Math.cos(yaw), tz = -Math.sin(yaw);                                         // tubo atravesado (tangente)
      addPart(box(2.6, 0.12, 0.26), 'metalDark', mat4(x, h + 0.05, z, yaw)); addPart(box(2.4, 0.07, 0.12), 'neon', mat4(x, h - 0.03, z, yaw));
      world.colliders.push({ k: 'c', x, z, r: column ? 0.42 : 0.2, h });
      pools.setMatrixAt(i, mat4(x, 0.012, z, yaw, 1.35, 1, 0.75));
      world.lampGlow.push([glow.add(x, h - 0.1, z, 2.2, color[0], color[1], color[2], 0.8, 0), 0.8], [glow.add(x + tx * 0.8, h - 0.06, z + tz * 0.8, 0.5, 0.9, 1, 1, 1.0, 1), 1.0], [glow.add(x - tx * 0.8, h - 0.06, z - tz * 0.8, 0.5, 0.9, 1, 1, 1.0, 1), 1.0]);
    } else {                                                                                   // 'flood': mástil con dos reflectores hacia el centro
      addPart(cyl(0.11, 0.15, h, 8), 'metalDark', mat4(x, h / 2, z));
      addPart(box(1.5, 0.1, 0.12), 'metalDark', mat4(x, h, z, yaw));
      const tx = Math.cos(yaw), tz = -Math.sin(yaw);
      for (const k of [-1, 1]) { const fx = x + tx * 0.62 * k + dx * 0.25, fz = z + tz * 0.62 * k + dz * 0.25; addPart(box(0.5, 0.36, 0.22), 'metalDark', mat4(fx, h + 0.05, fz, yaw, 1, 1, 1, -0.5)); addPart(box(0.42, 0.28, 0.04), 'lamp', mat4(fx + dx * 0.11, h, fz + dz * 0.11, yaw, 1, 1, 1, -0.5)); }
      world.colliders.push({ k: 'c', x, z, r: 0.2, h });
      const px = x + dx * 4.5, pz = z + dz * 4.5; pools.setMatrixAt(i, mat4(px, 0.012, pz));
      world.lampGlow.push([glow.add(x + dx * 0.4, h, z + dz * 0.4, 2.8, color[0], color[1], color[2], 0.85, 0), 0.85], [glow.add(x + dx * 0.4, h, z + dz * 0.4, 0.7, 1, 0.97, 0.9, 1.0, 1), 1.0]);
    }
  });
  group.add(pools); world.lampPools = pools;
  moths(B, list.map(([x, z]) => { const dl = Math.hypot(x, z) || 1, dx = -x / dl, dz = -z / dl, k = style === 'street' ? 1.6 : style === 'flood' ? 0.4 : 0; return [x + dx * k, h - 0.25, z + dz * k]; }));
}

/* 5.2 · polillas: unos puntitos de luz que revolotean alrededor de cada farola (se apagan con el apagón) */
function moths(B, heads) {
  const { group, world } = B, PER = 6, N = heads.length * PER; if (!N) return;
  const g = new THREE.InstancedBufferGeometry(), C = new Float32Array(N * 3), S = new Float32Array(N * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  heads.forEach((p, i) => { for (let k = 0; k < PER; k++) { const j = i * PER + k; C.set(p, j * 3); for (let q = 0; q < 4; q++) S[j * 4 + q] = Math.random(); } });
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = N;
  const prev = world.moths; const U = prev ? world.mothsU : { uT: { value: 0 }, uOn: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: U,
    vertexShader: `attribute vec3 iC; attribute vec4 iS; uniform float uT, uOn; varying vec2 vUv; varying float vA;
      void main(){ float t = uT * (1.1 + iS.x * 1.4) + iS.y * 40.0;
        vec3 p = iC + vec3(sin(t) * 0.42 * (0.5 + iS.z) + sin(t * 2.3 + iS.w * 9.0) * 0.12, sin(t * 1.7 + iS.x * 7.0) * 0.22 - 0.08, cos(t * 0.9) * 0.42 * (0.5 + iS.w) + cos(t * 3.1) * 0.1);
        vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * 0.035; vUv = position.xy + 0.5;
        vA = uOn * (1.0 - smoothstep(24.0, 38.0, -mv.z)) * (0.55 + 0.45 * sin(t * 9.0)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float r = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, r)) * vA; gl_FragColor = vec4(vec3(1.0, 0.88, 0.66) * a, 1.0); }' });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 8; m.name = 'polillas'; group.add(m);
  if (!prev) { world.moths = m; world.mothsU = U; world.anim.push((t) => { U.uT.value = t; }); } else world.mothsMore = (world.mothsMore || []).concat(m);
}

/* ───────────── Carteles luminosos sobre el muro (de cara al centro): [ángulo, texto 1, texto 2, tono] ───────────── */
export function signs(B, list, { y = 8.4, r = CFG.WALL_R - 0.55 } = {}) {
  const { group, mat4, addPart, box, cyl, glow } = B;
  for (const [a, t1, t2, hue] of list) {
    const A = deg(a), [sx, sz] = at(a, r), tx = Math.cos(A), tz = Math.sin(A), tex = TX.makeMural([t1, t2], hue, 1280, 512), SC = 1.32;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10 * SC, 4 * SC), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85 }));
    m.position.set(sx, y, sz); m.rotation.y = -A; group.add(m);
    for (const k of [-1, 1]) addPart(cyl(0.12, 0.16, y + 2.8, 8), 'metalDark', mat4(sx + tx * 6.7 * k, (y + 2.8) / 2, sz + tz * 6.7 * k));
    addPart(box(13.9, 0.2, 0.34), 'neon', mat4(sx, y - 2.8, sz, -A)); addPart(box(13.9, 0.2, 0.34), 'neon', mat4(sx, y + 2.8, sz, -A));
    const c = new THREE.Color().setHSL(hue / 360, 1, 0.55); glow.add(sx - Math.sin(A) * 0.6, y, sz + Math.cos(A) * 0.6, 9.5, c.r, c.g, c.b, 0.34, 0);
  }
}

/* ───────────── Jardineras con pasto, arbustos y árboles ───────────── */
export function planters(B, list, { trees = true, wallBushes = 0 } = {}) {
  const { group, world, mat4, addPart, cyl, concreteMat, rnd } = B;
  const grass = TX.makeGrass(); grass.repeat.set(2, 2);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.78, 0.58, 28), concreteMat, list.length);
  const gm = new THREE.InstancedMesh(new THREE.CircleGeometry(1.6, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 1, metalness: 0 }), list.length);
  const foliage = [], bushes = [];
  list.forEach((p, i) => {
    pm.setMatrixAt(i, mat4(p.x, 0.29, p.z)); gm.setMatrixAt(i, mat4(p.x, 0.585, p.z));
    world.colliders.push({ k: 'c', x: p.x, z: p.z, r: 1.78, h: 0.58 });
    if (trees) {
      addPart(cyl(0.2, 0.3, 4.2, 8), 'wood', mat4(p.x, 2.65, p.z));
      const br = rnd.range(0, 6);
      for (let k = 0; k < 7; k++) { const a = br + (k / 7) * TAU + rnd.range(-0.3, 0.3), rr = k === 0 ? 0 : rnd.range(0.8, 1.5), sc = rnd.range(1.0, 1.75); foliage.push([p.x + Math.cos(a) * rr, 5.2 + rnd.range(-0.5, 1.4), p.z + Math.sin(a) * rr, sc]); }
    }
    for (let k = 0; k < 9; k++) { const a = rnd.range(0, TAU), rr = rnd.range(0.4, 1.25), sc = rnd.range(0.36, 0.7); bushes.push([p.x + Math.cos(a) * rr, 0.75 + sc * 0.2, p.z + Math.sin(a) * rr, sc]); }
  });
  for (let i = 0; i < wallBushes; i++) { const a = rnd.range(0, 360); if (GATES.some((g) => angDiff(a, g.a < 0 ? g.a + 360 : g.a) < 8)) continue; const r = CFG.WALL_R - 1.15, ar = deg(a), sc = rnd.range(0.5, 1.0); bushes.push([Math.sin(ar) * r, sc * 0.55, -Math.cos(ar) * r, sc]); }   // arbustos pegados al muro
  pm.castShadow = pm.receiveShadow = true; gm.receiveShadow = true; group.add(pm, gm);
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const mkInst = (items, pals, flatY) => {
    const im = new THREE.InstancedMesh(ico.clone(), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), items.length);
    items.forEach(([x, y, z, s], i) => { im.setMatrixAt(i, mat4(x, y, z, rnd.range(0, 6), s, s * (flatY || 0.85), s)); const c = new THREE.Color(rnd.pick(pals)); c.offsetHSL(rnd.range(-0.02, 0.02), 0, rnd.range(-0.03, 0.03)); im.setColorAt(i, c); });
    im.castShadow = true; im.receiveShadow = true; group.add(im); return im;
  };
  if (foliage.length) world.foliage = mkInst(foliage, ['#1c4b3c', '#245d44', '#2f6b4a'], 0.8);
  world.bushes = mkInst(bushes, ['#173d2c', '#1f5238', '#2c6a40'], 0.85);
}

/* ───────────── Fachada del propio edificio bajo el borde (azotea y estacionamiento: se ve al asomarse) ───────────── */
export function edgeFacade(B, { depth = 14, r = CFG.WALL_R + 2, mat = null } = {}) {
  const { group, world } = B;
  const fac = world._facade || (world._facade = TX.makeFacade());
  const m = mat || new THREE.MeshStandardMaterial({ map: fac.map, emissiveMap: fac.emissive, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  const g = new THREE.CylinderGeometry(r, r, depth, 96, 1, true); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (TAU * r) / 6.4, uv.getY(i) * depth / 12.8);
  const mesh = new THREE.Mesh(g, m); mesh.position.y = -depth / 2 - 0.02; mesh.name = 'fachada_propia'; group.add(mesh);
  // losa (canto del techo) para que el borde no se vea de papel
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.6, 96, 1, true), B.concreteMat); lip.position.y = -0.3; group.add(lip);
  return mesh;
}
