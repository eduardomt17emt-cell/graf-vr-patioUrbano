// world.js — escenario "Patio Urbano" a la hora azul: cielo, piso con textura, límites invisibles,
// cancha, contenedores, edificios, lámparas, portales de aparición, objetos fijos y en movimiento.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, GATES } from './config.js';
import { seeded, TAU, deg, polar, damp, shapeOverlap } from './util.js';
import * as TX from './textures.js';
import { createSky } from './sky.js';
import { Billboards } from './billboards.js';

export const SKY_YAW = Math.PI / 2;                          // el centro de la foto mira al norte (-Z)
export const MOON_DIR = new THREE.Vector3(-Math.sin(52 * Math.PI / 180) * Math.cos(38 * Math.PI / 180), Math.sin(38 * Math.PI / 180), -Math.cos(52 * Math.PI / 180) * Math.cos(38 * Math.PI / 180)).normalize();   // azimut -52° (izq.), elevación 38°
export const WARM_DIR = new THREE.Vector3(0.56, 0.20, -0.80).normalize();   // farola principal de la foto (derecha-frente)

// Disposición de los objetos (la comparte la física y el piso pintado). Ángulo 0 = norte (-Z), positivo hacia el este.
// Lo diseñado a mano va primero; la cobertura extra (jardineras, barreras, bancas) se reparte con semilla fija y SIN encimarse.
const KK = CFG.ARENA_R / 32;                          // la arena creció respecto al diseño base: lo del borde se aleja y se agregan más cosas
const rotTan = (a) => Math.PI / 2 - deg(a);        // giro Y para que el LARGO del objeto quede tangente al círculo
const rotRad = (a) => Math.PI - deg(a);            // giro Y para que el LARGO quede radial (frente hacia el centro con -Z local)
const at = (a, r) => polar(a, r);
const cont = (a, r, c, y = 0, add = 0) => { const [x, z] = at(a, r); return { x, z, y, rot: rotTan(a) + add, c }; };
// patios de contenedores: dos filas y uno apilado (ángulo central, color A, color B)
const YARDS = [[34, '#b3402a', '#1f7d86'], [103, '#c9992a', '#8c2b24'], [257, '#cfd5de', '#b3402a'], [326, '#1f7d86', '#c9992a']];
const CAR_COLORS = ['orange', 'teal', 'red', 'white', 'purple', 'yellow', 'blue', 'green'];
const carsAt = (a0, offs, r = CFG.ARENA_R - 2.9) => offs.map((k, i) => { const a = a0 + k / KK, [x, z] = at(a, r); return { x, z, rot: rotRad(a) + (i % 2 ? 0.05 : -0.04), c: CAR_COLORS[(Math.round(a0) + i * 3) % CAR_COLORS.length] }; });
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
const gateAng = GATES.map((g) => (g.a + 360) % 360);
const nearGate = (a, tol) => gateAng.some((g) => Math.abs(((a - g + 540) % 360) - 180) < tol);
const scatterRng = seeded(515);
function scatter(n, { rMin, rMax, make, margin = 0.8, laneTol = 11, laneFrom = 13, tries = 500 }) {
  const out = [], sector = 360 / n, a0 = scatterRng() * 360;
  for (let i = 0; i < n; i++) {
    for (let t = 0; t < tries; t++) {
      const a = (a0 + i * sector + (scatterRng() - 0.5) * sector * 0.95 + 720) % 360, r = rMin + scatterRng() * (rMax - rMin);
      if (r > laneFrom && nearGate(a, laneTol)) continue;
      const [x, z] = at(a, r); if (Math.abs(x) < 9.2 && Math.abs(z) < 15.4) continue;          // la cancha se queda despejada
      const o = make(x, z, a); if (!FOOT.every((f) => shapeOverlap(o.shape, f, margin) <= 0)) continue;
      FOOT.push(o.shape); out.push(o.item); break;
    }
  }
  return out;
}
const CT_COLS = ['#b3402a', '#1f7d86', '#c9992a', '#cfd5de', '#8c2b24', '#2e6a9e', '#5a7a2a', '#7a3a8a'];
const newConts = scatter(9, { rMin: 14, rMax: 33, margin: 1.0, make: (x, z, a) => { const rot = rotTan(a) + (scatterRng() - 0.5) * 1.5; return { item: { x, z, y: 0, rot, c: CT_COLS[Math.floor(scatterRng() * CT_COLS.length)] }, shape: { k: 'b', x, z, hx: 1.3, hz: 3.1, rot } }; } });
newConts.slice(0, 4).forEach((c) => newConts.push({ ...c, y: 2.6, rot: c.rot + 0.05, c: CT_COLS[(CT_COLS.indexOf(c.c) + 3) % CT_COLS.length] }));    // algunos quedan apilados
const newPlanters = scatter(14, { rMin: 17, rMax: 37, margin: 1.2, make: (x, z) => ({ item: { x, z }, shape: { k: 'c', x, z, r: 1.85 } }) });
const newBarriers = scatter(36, { rMin: 11, rMax: 38, margin: 0.9, make: (x, z, a) => { const rot = rotTan(a) + (scatterRng() - 0.5) * 1.6; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 0.4, hz: 1.55, rot } }; } });
const newBenches = scatter(13, { rMin: 15, rMax: 36, margin: 0.8, make: (x, z, a) => { const rot = rotTan(a) + (scatterRng() - 0.5) * 0.5; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.0, hz: 0.35, rot } }; } });
// paradas de autobús con vidrios que se rompen (escenario destructible)
const shelters = scatter(4, { rMin: 17, rMax: 34, margin: 1.4, make: (x, z, a) => { const rot = rotTan(a) + (scatterRng() - 0.5) * 0.6; return { item: { x, z, rot }, shape: { k: 'b', x, z, hx: 1.95, hz: 0.9, rot } }; } });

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
};

// descarga con avance real (bytes recibidos) y crea la textura desde el blob descargado
function fetchTexture(url, onBytes) {
  return fetch(url).then(async (r) => {
    if (!r.ok) throw new Error('No se pudo cargar ' + url); const total = +r.headers.get('content-length') || 0, chunks = []; let got = 0;
    if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; onBytes(url, got, total); } }
    else { const b = await r.arrayBuffer(); chunks.push(new Uint8Array(b)); got = b.byteLength; onBytes(url, got, total || got); }
    const u = URL.createObjectURL(new Blob(chunks, { type: 'image/jpeg' }));
    return new Promise((res, rej) => new THREE.TextureLoader().load(u, (t) => { URL.revokeObjectURL(u); res(t); }, undefined, rej));
  });
}

export async function buildWorld(ctx) {
  const { scene, renderer, quality } = ctx, progress = ctx.progress || (() => {});
  const group = new THREE.Group(); group.name = 'escenario'; scene.add(group);
  const world = { group, colliders: [], gates: [], hoops: [], anim: [], lights: {}, hdrLoaded: false };
  const rnd = seeded(1234);
  // todas las descargas empiezan a la vez (antes iban una tras otra); el avance se mide en bytes
  const NET = { 'assets/textures/sky/hora_azul_4k.jpg': 650519, 'assets/textures/ground/piso_color.jpg': 345869, 'assets/textures/ground/piso_normal.jpg': 384256, 'assets/textures/ground/piso_rugosidad.jpg': 244786, 'assets/hdr/hora_azul_1k.hdr': 1405996 }, got = {};
  const onBytes = (u, g, t) => { if (t) NET[u] = t; got[u] = g; const tot = Object.values(NET).reduce((a, b) => a + b, 0), have = Object.keys(NET).reduce((a, k) => a + Math.min(got[k] || 0, NET[k]), 0); const f = 0.6 * have / tot; progress(f, building ? null : 'Descargando texturas e iluminación…'); };
  let building = false;                                                       // (cuando empieza la construcción, las descargas que faltan solo mueven la barra)
  const skyP = fetchTexture('assets/textures/sky/hora_azul_4k.jpg', onBytes), floorP = Promise.all(['piso_color', 'piso_normal', 'piso_rugosidad'].map((n) => fetchTexture('assets/textures/ground/' + n + '.jpg', onBytes)));

  /* ───────────── Cielo (techo): foto 360° + estrellas + luna ───────────── */
  const skyTex = await skyP;
  skyTex.colorSpace = THREE.SRGBColorSpace; skyTex.wrapS = THREE.RepeatWrapping; skyTex.anisotropy = 4; skyTex.generateMipmaps = true; skyTex.minFilter = THREE.LinearMipmapLinearFilter;
  const sky = createSky(skyTex, TX.makeMoon(), MOON_DIR, SKY_YAW);
  scene.add(sky.mesh); world.sky = sky;

  // Iluminación de ambiente (IBL) a partir del HDR liviano de la práctica 3D
  const hdrPromise = new Promise((res) => {
    new RGBELoader().load('assets/hdr/hora_azul_1k.hdr', (hdr) => { onBytes('assets/hdr/hora_azul_1k.hdr', NET['assets/hdr/hora_azul_1k.hdr'], 0);
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(hdr).texture;
      scene.environmentRotation.set(0, SKY_YAW, 0);
      scene.environmentIntensity = 1.0;
      hdr.dispose(); pm.dispose(); world.hdrLoaded = true; res(true);
    }, (e) => { if (e && e.loaded) onBytes('assets/hdr/hora_azul_1k.hdr', e.loaded, e.total || 0); }, () => res(false));
  });

  scene.fog = new THREE.FogExp2(0x103c6c, 0.0072);
  scene.background = new THREE.Color(0x0a2a60);

  /* ───────────── Luces ───────────── */
  const moon = new THREE.DirectionalLight(0xa9c3ff, 1.55);
  moon.position.copy(MOON_DIR).multiplyScalar(60); moon.target.position.set(0, 0, 0);
  moon.castShadow = true; moon.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(moon.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 5, far: 150 });
  moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05; moon.shadow.radius = 2.5;
  scene.add(moon, moon.target);
  const warm = new THREE.DirectionalLight(0xffa760, 0.55); warm.position.copy(WARM_DIR).multiplyScalar(40); scene.add(warm);
  const fillBack = new THREE.DirectionalLight(0x5f86d6, 0.28); fillBack.position.set(0, 12, 30); scene.add(fillBack);    // desde atrás: da lectura a los enemigos
  // luces puntuales "de efecto" (destello de disparo / explosión): cantidad fija para no recompilar shaders
  const fx = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 9, 2); l.position.set(0, -50, 0); scene.add(l); return l; });
  Object.assign(world.lights, { moon, warm, fillBack, fx });

  /* ───────────── Piso con textura (PBR) ───────────── */
  const TILE = 3.2;
  const [pc, pn, pr] = await floorP; building = true; progress(0.62, 'Pintando el patio…'); await new Promise((r) => setTimeout(r, 0));
  for (const t of [pc, pn, pr]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = quality.aniso; }
  pc.colorSpace = THREE.SRGBColorSpace; pn.colorSpace = THREE.NoColorSpace; pr.colorSpace = THREE.NoColorSpace;
  const floorMat = new THREE.MeshStandardMaterial({ map: pc, normalMap: pn, roughnessMap: pr, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.25, 1.25), color: 0xb8bcc8 });
  const FL = CFG.WALL_R + 2.0;
  const floorGeo = new THREE.CircleGeometry(FL, 128).rotateX(-Math.PI / 2);
  const worldUV = (geo, scale) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / scale, -p.getZ(i) / scale); uv.needsUpdate = true; };
  worldUV(floorGeo, TILE);
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.name = 'piso'; floor.receiveShadow = true; group.add(floor);
  const outerGeo = new THREE.RingGeometry(FL - 0.2, 320, 96, 1).rotateX(-Math.PI / 2); worldUV(outerGeo, TILE * 1.6);
  const outerMat = floorMat.clone(); outerMat.color.set(0x70747f);
  const outer = new THREE.Mesh(outerGeo, outerMat); outer.position.y = -0.02; outer.receiveShadow = true; group.add(outer);

  const DECAL = (FL - 0.2) * 2;
  const decalPx = quality.decal || 3072;                          // en el Quest y en BAJA se pinta a 2048 (carga más rápida, casi igual de nítido)
  const decalMat = new THREE.MeshStandardMaterial({ map: TX.makeFloorDecal(DECAL, decalPx, CFG.ARENA_R, { gates: GATES, cars: LAYOUT.cars, containers: LAYOUT.containers }), transparent: true, roughness: 0.78, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(DECAL, DECAL).rotateX(-Math.PI / 2), decalMat); decal.position.y = 0.004; decal.receiveShadow = true; decal.name = 'pintura_piso'; group.add(decal);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x0b1424, roughness: 0.14, metalness: 0.0, alphaMap: TX.makePuddleMask(DECAL, 1536, CFG.ARENA_R, CFG.START[1]), transparent: true, opacity: 0.86, depthWrite: false, envMapIntensity: 1.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const puddles = new THREE.Mesh(new THREE.PlaneGeometry(DECAL, DECAL).rotateX(-Math.PI / 2), puddleMat); puddles.position.y = 0.007; puddles.name = 'charcos'; group.add(puddles);
  world.puddles = puddles; world.floorMat = floorMat; world.decalSize = DECAL;

  progress(0.7, 'Construyendo la ciudad…'); await new Promise((r) => setTimeout(r, 0));
  /* ───────────── Materiales de apoyo ───────────── */
  const pal = TX.makePalette();
  const palMat = new THREE.MeshStandardMaterial({ map: pal.map, emissiveMap: pal.emissive, emissive: 0xffffff, emissiveIntensity: 2.0, roughness: 0.5, metalness: 0.45 });
  world.palMat = palMat; world.palette = pal;
  const concrete = TX.makeConcrete(5); concrete.repeat.set(2, 1);
  const concreteMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.92, metalness: 0 });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { E.set(rx, ry, rz); Q.setFromEuler(E); return new THREE.Matrix4().compose(V.set(x, y, z), Q, S.set(sx, sy, sz)); };
  const decor = [];
  const addPart = (geo, name, m) => { let g = geo.clone(); g.applyMatrix4(m); TX.paint(g, name); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); decor.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);

  /* ───────────── Muro perimetral + malla ciclónica (con huecos en los portales) ───────────── */
  const segN = Math.round(90 * KK), WR = CFG.WALL_R, segLen = (TAU * WR) / segN;
  const angOf = (i) => (i + 0.5) / segN * 360;
  const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const wallSegs = [];
  for (let i = 0; i < segN; i++) { const a = angOf(i); if (GATES.some((g) => angDiff(a, g.a < 0 ? g.a + 360 : g.a) < 4.4)) continue; wallSegs.push(a); }
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(segLen * 1.03, 1.05, 0.42), concreteMat, wallSegs.length);
  const fenceTex = TX.makeFence(); fenceTex.repeat.set(segLen / 0.55, 2.4 / 0.55);
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, alphaTest: 0.45, transparent: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.8, alphaToCoverage: true, color: 0xcfd6e2 });
  const fenceMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(segLen * 1.01, 2.4), fenceMat, wallSegs.length);
  wallSegs.forEach((a, i) => {
    const ar = deg(a), x = Math.sin(ar) * WR, z = -Math.cos(ar) * WR;
    wallMesh.setMatrixAt(i, mat4(x, 0.525, z, -ar)); fenceMesh.setMatrixAt(i, mat4(x, 1.05 + 1.2, z, -ar));
    addPart(cyl(0.045, 0.045, 3.5, 6), 'metalMid', mat4(Math.sin(ar + TAU / segN / 2) * WR, 1.75, -Math.cos(ar + TAU / segN / 2) * WR));
  });
  wallMesh.castShadow = wallMesh.receiveShadow = true; fenceMesh.castShadow = false; fenceMesh.receiveShadow = false;
  group.add(wallMesh, fenceMesh);
  // riel de neón en el borde interior del muro (cian / magenta por sectores): se ve de lejos y delimita la arena
  {
    const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(segLen * 0.98, 0.07, 0.07), new THREE.MeshBasicMaterial({ toneMapped: false }), wallSegs.length);
    wallSegs.forEach((a, i) => { const ar = deg(a), x = Math.sin(ar) * (WR - 0.24), z = -Math.cos(ar) * (WR - 0.24); rail.setMatrixAt(i, mat4(x, 1.09, z, -ar)); rail.setColorAt(i, new THREE.Color().setRGB(...(Math.floor(a / 30) % 2 ? [0.2, 0.85, 1.0] : [1.0, 0.28, 0.78]))); });
    group.add(rail);
  }

  /* ───────────── Edificios alrededor (ventanas iluminadas) ───────────── */
  {
    const fac = TX.makeFacade();
    const wallMat = new THREE.MeshStandardMaterial({ map: fac.map, emissiveMap: fac.emissive, emissive: 0xffffff, emissiveIntensity: 1.35, vertexColors: true, roughness: 0.82, metalness: 0.05 }); world.facadeMat = wallMat;
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 0.95 });
    const pos = [], nor = [], uvs = [], col = [], roofPos = [], roofNor = [], idx = [], roofIdx = [];
    const R = seeded(2026), lights = [];
    const specs = [[-165, 52], [-141, 63], [-124, 56], [-96, 50], [-74, 67], [-56, 63], [-32, 59], [-15, 60], [7, 69], [24, 68], [43, 61], [62, 53], [84, 65], [102, 58], [120, 67], [136, 51], [153, 62], [170, 62]].map(([a, r]) => [a, r + 14]);
    specs.forEach(([a, r], bi) => {
      const w = R.range(19, 34), d = R.range(14, 23), h = R.range(20, 54), ar = deg(a), cx = Math.sin(ar) * r, cz = -Math.cos(ar) * r, yaw = -ar;
      const tint = [R.range(0.8, 1.15), R.range(0.8, 1.1), R.range(0.9, 1.25)], u0 = R(), v0 = R();
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];          // rotación Y
      const corners = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
      for (let f = 0; f < 4; f++) {
        const [ax, az] = corners[f], [bx, bz] = corners[(f + 1) % 4];
        const A = P(ax, az), B = P(bx, bz), len = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / len, nz = (bx - ax) / len, nw = P(nx, nz), n0 = P(0, 0), N = [nw[0] - n0[0], nw[1] - n0[1]];
        const base = pos.length / 3, uu = len / 6.4, vv = h / 12.8;
        pos.push(A[0], 0, A[1], B[0], 0, B[1], B[0], h, B[1], A[0], h, A[1]);
        for (let k = 0; k < 4; k++) { nor.push(N[0], 0, N[1]); col.push(tint[0], tint[1], tint[2]); }
        uvs.push(u0, v0, u0 + uu, v0, u0 + uu, v0 + vv, u0, v0 + vv);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const rb = roofPos.length / 3, rc = corners.map(([lx, lz]) => P(lx, lz));
      for (const q of rc) { roofPos.push(q[0], h, q[1]); roofNor.push(0, 1, 0); }
      roofIdx.push(rb, rb + 1, rb + 2, rb, rb + 2, rb + 3);
      lights.push([cx, h + 2.2, cz]);
    });
    const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g1.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g1.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g1.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g1.setIndex(idx);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(roofNor, 3)); g2.setIndex(roofIdx);
    const bw = new THREE.Mesh(g1, wallMat); bw.name = 'edificios'; bw.castShadow = false; bw.receiveShadow = false;
    const br = new THREE.Mesh(g2, roofMat); br.name = 'techos_edificios'; group.add(bw, br);
    world.towerLights = lights;
  }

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
  // redes (malla transparente)
  const netMat = new THREE.MeshBasicMaterial({ color: 0xe8eef8, wireframe: true, transparent: true, opacity: 0.55, fog: true });
  for (const h of LAYOUT.hoops) { const net = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.46, 12, 3, true), netMat); net.position.set(0, h.rimY - 0.23, h.rimZ); group.add(net); }

  /* ───────────── Contenedores (instanciado, acanalados) ───────────── */
  {
    const ct = TX.makeContainer(); ct.repeat.set(6, 1);
    const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.62, metalness: 0.55 });
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.44, 2.59, 6.06), cm, LAYOUT.containers.length);
    LAYOUT.containers.forEach((c, i) => {
      inst.setMatrixAt(i, mat4(c.x, c.y + 1.295, c.z, c.rot)); inst.setColorAt(i, new THREE.Color(c.c));
      if (c.y === 0) world.colliders.push({ k: 'b', x: c.x, z: c.z, hx: 1.22, hz: 3.03, rot: c.rot, h: LAYOUT.containers.some((o) => o.y > 0 && o.x === c.x && o.z === c.z) ? 5.2 : 2.6 });
    });
    inst.castShadow = inst.receiveShadow = true; group.add(inst); world.containers = inst;
    // murales sobre los contenedores (de cara al jugador)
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

  /* ───────────── Barreras de concreto (tipo New Jersey) ───────────── */
  {
    const sh = new THREE.Shape(); sh.moveTo(-0.32, 0); sh.lineTo(0.32, 0); sh.lineTo(0.32, 0.18); sh.lineTo(0.12, 0.62); sh.lineTo(0.09, 0.82); sh.lineTo(-0.09, 0.82); sh.lineTo(-0.12, 0.62); sh.lineTo(-0.32, 0.18); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: false }); geo.translate(0, 0, -1.5);
    const uvA = geo.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 0.9, uvA.getY(i) * 0.9);
    const bm = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.95, color: 0xc4c8d2 });
    const inst = new THREE.InstancedMesh(geo, bm, LAYOUT.barriers.length);
    LAYOUT.barriers.forEach((b, i) => { inst.setMatrixAt(i, mat4(b.x, 0, b.z, b.rot)); world.colliders.push({ k: 'b', x: b.x, z: b.z, hx: 0.34, hz: 1.5, rot: b.rot, h: 0.82 }); });
    inst.castShadow = inst.receiveShadow = true; group.add(inst);
  }

  /* ───────────── Bancas ───────────── */
  for (const b of LAYOUT.benches) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), at = (lx, ly, lz) => [b.x + lx * c + lz * s, ly, b.z - lx * s + lz * c];
    const parts = [[box(1.9, 0.07, 0.5), 'wood', 0.46, 0], [box(1.9, 0.5, 0.06), 'wood', 0.8, -0.22], [box(0.08, 0.46, 0.5), 'metalDark', 0.23, -0.8], [box(0.08, 0.46, 0.5), 'metalDark', 0.23, 0.8]];
    parts.forEach(([g, nm, y, lx], i) => { const p = i < 2 ? at(0, y, i === 1 ? -0.22 : 0) : at(lx, y, 0); addPart(g, nm, mat4(p[0], p[1], p[2], b.rot)); });
    world.colliders.push({ k: 'b', x: b.x, z: b.z, hx: 0.97, hz: 0.3, rot: b.rot, h: 0.9 });
  }

  /* ───────────── Autos estacionados (cada uno es su propia malla: se pueden destruir) ───────────── */
  world.cars = []; world.panes = [];
  {
    const wheelG = cyl(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2);
    const glassI = new THREE.InstancedMesh(TX.paint(box(1.62, 0.3, 1.95), 'glass'), palMat, LAYOUT.cars.length); glassI.castShadow = true; group.add(glassI); world.carGlass = glassI;
    LAYOUT.cars.forEach((car, ci) => {
      const parts = [], put = (g, nm, lx, ly, lz) => { let q = g.clone(); q.applyMatrix4(mat4(lx, ly, lz)); TX.paint(q, nm); q = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); parts.push(q); };
      put(box(1.86, 0.55, 4.3), car.c, 0, 0.62, 0); put(box(1.58, 0.46, 2.2), car.c, 0, 1.14, 0.25); put(box(1.5, 0.05, 1.7), car.c, 0, 1.4, 0.25);
      put(box(1.9, 0.2, 0.14), 'metalDark', 0, 0.42, -2.18); put(box(1.9, 0.2, 0.14), 'metalDark', 0, 0.42, 2.18);
      for (const sx of [-1, 1]) { put(box(0.42, 0.14, 0.06), 'lamp', sx * 0.6, 0.72, -2.16); put(box(0.4, 0.12, 0.06), 'eyeRed', sx * 0.62, 0.76, 2.16); for (const sz of [-1.36, 1.36]) put(wheelG, 'rubber', sx * 0.93, 0.34, sz); }
      const mesh = new THREE.Mesh(mergeGeometries(parts, false), palMat); mesh.position.set(car.x, 0, car.z); mesh.rotation.y = car.rot; mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'auto_' + ci; group.add(mesh);
      const gm = mat4(car.x, 0, car.z, car.rot).multiply(mat4(0, 1.16, 0.25)); glassI.setMatrixAt(ci, gm);
      const col = { k: 'b', x: car.x, z: car.z, hx: 0.96, hz: 2.16, rot: car.rot, h: 1.45 }; world.colliders.push(col);
      world.cars.push({ i: ci, x: car.x, z: car.z, rot: car.rot, mesh, glassM: gm, col });
    });
  }

  /* ───────────── Paradas de autobús con vidrios rompibles ───────────── */
  {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8d8ff, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.28, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
    const panes = []; LAYOUT.shelters.forEach((sh) => { panes.push([sh, 0, -0.78, 3.6, 0], [sh, -1.82, -0.05, 1.45, Math.PI / 2], [sh, 1.82, -0.05, 1.45, Math.PI / 2]); });
    const paneI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2.05, 0.04), glassMat, panes.length); paneI.renderOrder = 4; group.add(paneI); world.paneMesh = paneI;
    for (const sh of LAYOUT.shelters) {
      const c = Math.cos(sh.rot), s = Math.sin(sh.rot), P = (lx, lz) => [sh.x + lx * c + lz * s, sh.z - lx * s + lz * c];
      for (const [lx, lz] of [[-1.85, -0.8], [1.85, -0.8], [-1.85, 0.75], [1.85, 0.75]]) { const [x, z] = P(lx, lz); addPart(cyl(0.06, 0.06, 2.45, 8), 'metalMid', mat4(x, 1.225, z)); world.colliders.push({ k: 'c', x, z, r: 0.08, h: 2.45 }); }
      const [rx, rz] = P(0, 0); addPart(box(3.95, 0.1, 1.8), 'metalDark', mat4(rx, 2.48, rz, sh.rot)); addPart(box(3.9, 0.05, 0.06), 'neon', mat4(...[P(0, 0.88)[0], 2.44, P(0, 0.88)[1]], sh.rot));
      const [bx2, bz2] = P(0, -0.45); addPart(box(2.4, 0.08, 0.45), 'wood', mat4(bx2, 0.48, bz2, sh.rot)); addPart(box(2.4, 0.42, 0.06), 'metalDark', mat4(bx2, 0.24, bz2, sh.rot)); world.colliders.push({ k: 'b', x: bx2, z: bz2, hx: 1.2, hz: 0.24, rot: sh.rot, h: 0.52 });
      const [px2, pz2] = P(1.2, -0.76); addPart(box(0.9, 1.3, 0.05), 'teal', mat4(px2, 1.2, pz2, sh.rot));
    }
    panes.forEach(([sh, lx, lz, w, ry], k) => {
      const c = Math.cos(sh.rot), s = Math.sin(sh.rot), x = sh.x + lx * c + lz * s, z = sh.z - lx * s + lz * c, rot = sh.rot + ry, m = mat4(x, 1.12, z, rot, w, 1, 1); paneI.setMatrixAt(k, m);
      const col = { k: 'b', x, z, hx: w / 2, hz: 0.05, rot, h: 2.15 }; world.colliders.push(col); world.panes.push({ i: k, x, z, rot, w, m, col });
    });
  }

  /* ───────────── Carteles luminosos sobre el muro (de cara al centro) ───────────── */
  const signGlow = [];
  for (const [a, t1, t2, hue] of LAYOUT.signs) {
    const A = deg(a), [sx, sz] = at(a, CFG.WALL_R - 0.55), tx = Math.cos(A), tz = Math.sin(A), tex = TX.makeMural([t1, t2], hue, 1280, 512), SC = 1.32;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10 * SC, 4 * SC), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85 }));
    m.position.set(sx, 8.4, sz); m.rotation.y = -A; group.add(m);
    for (const k of [-1, 1]) addPart(cyl(0.12, 0.16, 11.2, 8), 'metalDark', mat4(sx + tx * 6.7 * k, 5.6, sz + tz * 6.7 * k));
    addPart(box(13.9, 0.2, 0.34), 'neon', mat4(sx, 5.6, sz, -A)); addPart(box(13.9, 0.2, 0.34), 'neon', mat4(sx, 11.2, sz, -A));
    signGlow.push([sx - Math.sin(A) * 0.6, 8.4, sz + Math.cos(A) * 0.6, hue]);
  }

  /* ───────────── Jardineras con pasto verde oscuro, arbustos y árboles ───────────── */
  {
    const grass = TX.makeGrass(); grass.repeat.set(2, 2);
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.78, 0.58, 28), concreteMat, LAYOUT.planters.length);
    const gm = new THREE.InstancedMesh(new THREE.CircleGeometry(1.6, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 1, metalness: 0 }), LAYOUT.planters.length);
    const trunkG = [], foliage = [], bushes = [];
    LAYOUT.planters.forEach((p, i) => {
      pm.setMatrixAt(i, mat4(p.x, 0.29, p.z)); gm.setMatrixAt(i, mat4(p.x, 0.585, p.z));
      world.colliders.push({ k: 'c', x: p.x, z: p.z, r: 1.78, h: 0.58 });
      addPart(cyl(0.2, 0.3, 4.2, 8), 'wood', mat4(p.x, 2.65, p.z));
      const br = rnd.range(0, 6);
      for (let k = 0; k < 7; k++) {
        const a = br + (k / 7) * TAU + rnd.range(-0.3, 0.3), rr = k === 0 ? 0 : rnd.range(0.8, 1.5), sc = rnd.range(1.0, 1.75);
        foliage.push([p.x + Math.cos(a) * rr, 5.2 + rnd.range(-0.5, 1.4), p.z + Math.sin(a) * rr, sc]);
      }
      for (let k = 0; k < 9; k++) { const a = rnd.range(0, TAU), rr = rnd.range(0.4, 1.25), sc = rnd.range(0.36, 0.7); bushes.push([p.x + Math.cos(a) * rr, 0.75 + sc * 0.2, p.z + Math.sin(a) * rr, sc]); }
    });
    // arbustos extra pegados al muro
    for (let i = 0; i < 70; i++) { const a = rnd.range(0, 360); if (GATES.some((g) => angDiff(a, g.a < 0 ? g.a + 360 : g.a) < 8)) continue; const r = WR - 1.15, ar = deg(a), sc = rnd.range(0.5, 1.0); bushes.push([Math.sin(ar) * r, sc * 0.55, -Math.cos(ar) * r, sc]); }
    pm.castShadow = pm.receiveShadow = true; gm.receiveShadow = true; group.add(pm, gm);
    const ico = new THREE.IcosahedronGeometry(1, 1);
    const mkInst = (list, pals, flatY) => {
      const g = ico.clone(); const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: false, vertexColors: false });
      const im = new THREE.InstancedMesh(g, m, list.length);
      list.forEach(([x, y, z, s], i) => { im.setMatrixAt(i, mat4(x, y, z, rnd.range(0, 6), s, s * (flatY || 0.85), s)); const c = new THREE.Color(rnd.pick(pals)); c.offsetHSL(rnd.range(-0.02, 0.02), 0, rnd.range(-0.03, 0.03)); im.setColorAt(i, c); });
      im.castShadow = true; im.receiveShadow = true; group.add(im); return im;
    };
    world.foliage = mkInst(foliage, ['#1c4b3c', '#245d44', '#2f6b4a'], 0.8);
    world.bushes = mkInst(bushes, ['#173d2c', '#1f5238', '#2c6a40'], 0.85);
  }

  /* ───────────── Lámparas con charcos de luz y destellos ───────────── */
  const glow = new Billboards(220); world.glow = glow; group.add(glow.mesh); world.lampGlow = [];
  {
    const poolG = new THREE.CircleGeometry(5.2, 40).rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({ map: TX.makeGlow(256), color: new THREE.Color(1.0, 0.62, 0.3), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const pools = new THREE.InstancedMesh(poolG, poolMat, LAYOUT.lamps.length);
    LAYOUT.lamps.forEach(([x, z], i) => {
      const dl = Math.hypot(x, z), dx = -x / dl, dz = -z / dl, yaw = Math.atan2(dx, dz);   // el brazo apunta al centro
      addPart(cyl(0.075, 0.1, 6.3, 8), 'metalDark', mat4(x, 3.15, z));
      addPart(box(0.07, 0.07, 1.75), 'metalDark', mat4(x + dx * 0.78, 6.22, z + dz * 0.78, yaw));
      const hx = x + dx * 1.6, hz = z + dz * 1.6;
      addPart(box(0.34, 0.1, 0.66), 'metalDark', mat4(hx, 6.27, hz, yaw));
      addPart(box(0.24, 0.04, 0.52), 'lamp', mat4(hx, 6.2, hz, yaw));
      world.colliders.push({ k: 'c', x, z, r: 0.16, h: 6.3 });
      pools.setMatrixAt(i, mat4(hx, 0.012, hz));
      world.lampGlow.push([glow.add(hx, 6.1, hz, 2.4, 1.0, 0.62, 0.30, 0.9, 0), 0.9], [glow.add(hx, 6.1, hz, 0.55, 1.0, 0.92, 0.75, 1.0, 1), 1.0]);
    });
    group.add(pools); world.lampPools = pools;
  }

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

  /* ───────────── Portales de aparición (puertas de enemigos) ───────────── */
  {
    const arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.9, 1.0), toneMapped: false, fog: false });
    const gateGeo = new THREE.TorusGeometry(1.85, 0.085, 10, 56);
    const fillMat = (i) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(0.2, 0.9, 1.0) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT, uA; uniform vec3 uC;
        void main(){ float r = length(vUv); if (r > 1.0) discard; float a = atan(vUv.y, vUv.x);
          float sw = 0.5 + 0.5 * sin(a * 6.0 + uT * 4.0 + r * 10.0 - uT * 6.0); float ring = smoothstep(0.55, 1.0, r);
          gl_FragColor = vec4(uC * (0.25 + 0.75 * sw) * (0.25 + ring) * uA, 1.0); }`,
    });
    GATES.forEach((g, i) => {
      const [x, z] = polar(g.a, g.r + 3.0), ar = deg(g.a), yaw = -ar;
      const arch = new THREE.Mesh(gateGeo, arcMat); arch.position.set(x, 1.95, z); arch.rotation.y = yaw; group.add(arch);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), fillMat(i)); fill.position.set(x, 1.95, z); fill.rotation.y = yaw; fill.visible = false; group.add(fill);
      addPart(box(0.5, 4.1, 0.6), 'metalDark', mat4(x + Math.cos(ar) * 2.05, 2.05, z + Math.sin(ar) * 2.05, yaw));
      addPart(box(0.5, 4.1, 0.6), 'metalDark', mat4(x - Math.cos(ar) * 2.05, 2.05, z - Math.sin(ar) * 2.05, yaw));
      addPart(box(4.6, 0.4, 0.6), 'metalDark', mat4(x, 4.1, z, yaw));
      const gi = glow.add(x, 1.95, z, 3.4, 0.2, 0.8, 1.0, 0.0, 0);
      const fl = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.9, 1.0), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      const [fx2, fz2] = polar(g.a, g.r - 0.6); fl.position.set(fx2, 0.02, fz2); group.add(fl);
      world.gates.push({ i, x: fx2, z: fz2, outX: x, outZ: z, ang: g.a, fill, glowIdx: gi, flash: 0, ring: fl });
      world.colliders.push({ k: 'c', x: x + Math.cos(ar) * 2.05, z: z + Math.sin(ar) * 2.05, r: 0.34, h: 4.1 }, { k: 'c', x: x - Math.cos(ar) * 2.05, z: z - Math.sin(ar) * 2.05, r: 0.34, h: 4.1 });
    });
  }

  progress(0.82, 'Uniendo geometría…'); await new Promise((r) => setTimeout(r, 0));
  /* ───────────── Todo el "decor" en una sola malla ───────────── */
  {
    const merged = mergeGeometries(decor, false);
    const dm = new THREE.Mesh(merged, palMat); dm.name = 'mobiliario_urbano'; dm.castShadow = true; dm.receiveShadow = true; group.add(dm);
  }

  for (const [gx, gy, gz, hue] of signGlow) { const c = new THREE.Color().setHSL(hue / 360, 1, 0.55); glow.add(gx, gy, gz, 9.5, c.r, c.g, c.b, 0.34, 0); }
  for (const car of LAYOUT.cars) { const c = Math.cos(car.rot), s = Math.sin(car.rot); for (const sx of [-0.6, 0.6]) glow.add(car.x + sx * c - 2.3 * s, 0.75, car.z - sx * s - 2.3 * c, 1.1, 1.0, 0.9, 0.7, 0.6, 0); }

  /* ───────────── Luces de aviso en las azoteas (rojas, parpadeantes) ───────────── */
  world.towerLights.forEach(([x, y, z], i) => { glow.add(x, y, z, 1.7, 1.0, 0.12, 0.1, 1.0, 0, i * 0.37, 0.7); glow.add(x, y, z, 0.4, 1.0, 0.5, 0.45, 1.0, 1, i * 0.37, 0.7); });

  /* ───────────── Límite invisible (cilindro) con campo de fuerza al acercarse ───────────── */
  {
    const fieldMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uP: { value: new THREE.Vector3() }, uT: { value: 0 }, uR: { value: CFG.ARENA_R }, uPulse: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform vec3 uP; uniform float uT, uR, uPulse;
        void main(){
          float dist = distance(vW, uP);
          float near = smoothstep(5.0, 0.3, dist);
          float ang = atan(vW.z, vW.x);
          vec2 g = vec2(ang * uR / 1.2, vW.y / 1.2);
          vec2 f = abs(fract(g) - 0.5);
          float line = smoothstep(0.42, 0.5, max(f.x, f.y));
          float wave = 0.5 + 0.5 * sin(dist * 2.5 - uT * 5.0);
          float a = (line * 0.95 + 0.10) * near * (0.55 + 0.45 * wave) + uPulse * (line * 0.8 + 0.15);
          gl_FragColor = vec4(vec3(0.15, 0.65, 1.0) * a * 1.5, 1.0);
        }`,
    });
    const field = new THREE.Mesh(new THREE.CylinderGeometry(CFG.ARENA_R + 0.25, CFG.ARENA_R + 0.25, 6.5, 168, 1, true), fieldMat);
    field.position.y = 3.25; field.frustumCulled = false; field.name = 'limite_invisible_cilindro'; field.renderOrder = 20; group.add(field);
    world.field = fieldMat;
  }

  /* ───────────── Motas de polvo / bruma en el aire (GPU) ───────────── */
  {
    const N = quality.motes, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const mm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec4 iSeed; uniform float uT; uniform vec3 uC; varying float vA; varying vec2 vUv;
        void main(){ vec3 box = vec3(30.0, 9.0, 30.0);
          vec3 p = (iSeed.xyz - 0.5) * box + vec3(sin(uT * 0.15 + iSeed.w * 30.0) * 0.8, uT * (0.04 + iSeed.w * 0.05), cos(uT * 0.12 + iSeed.w * 20.0) * 0.8);
          p = mod(p - uC + box * 0.5, box) - box * 0.5 + uC; p.y = mod(p.y, 9.0) + 0.1;
          float tw = 0.5 + 0.5 * sin(uT * (0.8 + iSeed.w * 2.0) + iSeed.x * 40.0);
          vA = tw * (0.35 + 0.65 * iSeed.w); vUv = position.xy * 2.0;
          vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * (0.025 + iSeed.w * 0.04); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; varying vec2 vUv; void main(){ float d = length(vUv); if (d > 1.0) discard; gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * (1.0 - d) * vA * 0.9, 1.0); }',
    });
    const motes = new THREE.Mesh(g, mm); motes.frustumCulled = false; motes.renderOrder = 5; group.add(motes); world.motes = mm; world.motesMesh = motes;
  }

  /* ───────────── Aviones lejanos (luces que cruzan el cielo) ───────────── */
  {
    const planes = new Billboards(12, { renderOrder: 3 }); group.add(planes.mesh); world.planes = planes;
    const defs = [[0, 340, 0.55, 0.026, 0.0], [2.4, 300, 0.7, -0.019, 0.5], [4.4, 380, 0.45, 0.014, 0.25]];
    defs.forEach((d, i) => { planes.add(0, 0, 0, 5.0, 1, 0.2, 0.2, 1, 1, i * 0.3, 1.1); planes.add(0, 0, 0, 4.2, 0.3, 1, 0.4, 0.9, 1, i * 0.3 + 0.5, 0.9); });
    world.anim.push((t) => {
      defs.forEach(([a0, r, el, w], i) => {
        const a = a0 + t * w, y = Math.sin(el) * r, rr = Math.cos(el) * r, x = Math.sin(a) * rr, z = -Math.cos(a) * rr;
        planes.setPos(i * 2, x, y, z); planes.setPos(i * 2 + 1, x + 4, y - 0.5, z);
      });
    });
  }

  await hdrPromise; progress(0.88, 'Preparando física, armas y enemigos…');

  /* ───────────── API ───────────── */
  world.resolve = (p, rad) => {                                    // empuja (x,z) fuera de los obstáculos y dentro del cilindro
    for (let pass = 0; pass < 2; pass++) for (const c of world.colliders) {
      if (c.k === 'c') {
        const dx = p.x - c.x, dz = p.z - c.z, rr = rad + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-4; p.x = c.x + (dx / d) * rr; p.z = c.z + (dz / d) * rr; }
      } else {
        const cs = Math.cos(c.rot), sn = Math.sin(c.rot), dx = p.x - c.x, dz = p.z - c.z;
        const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
        const cx = Math.max(-c.hx, Math.min(c.hx, lx)), cz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ox = lx - cx, oz = lz - cz, d2 = ox * ox + oz * oz;
        if (d2 < rad * rad) {
          let px, pz;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); px = (ox / d) * rad - ox; pz = (oz / d) * rad - oz; }
          else { const ex = c.hx - Math.abs(lx), ez = c.hz - Math.abs(lz); if (ex < ez) { px = Math.sign(lx || 1) * (ex + rad); pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * (ez + rad); } }
          p.x += px * cs + pz * sn; p.z += -px * sn + pz * cs;
        }
      }
    }
    const lim = CFG.ARENA_R - rad, d = Math.hypot(p.x, p.z);
    if (d > lim) { p.x *= lim / d; p.z *= lim / d; return true; }
    return false;
  };
  // Rayo contra el escenario (suelo + obstáculos con altura). Devuelve distancia o -1; out = {nx,ny,nz,c}
  world.raycast = (o, d, maxD, out) => {
    let best = maxD, nx = 0, ny = 0, nz = 0, hit = null;
    if (d.y < -1e-5) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; ny = 1; hit = 'suelo'; } }
    for (const c of world.colliders) {
      if (c.k === 'c') {
        const ox = o.x - c.x, oz = o.z - c.z, a = d.x * d.x + d.z * d.z; if (a < 1e-9) continue;
        const b = ox * d.x + oz * d.z, cc = ox * ox + oz * oz - c.r * c.r, disc = b * b - a * cc; if (disc < 0) continue;
        const t = (-b - Math.sqrt(disc)) / a; if (t < 0 || t >= best) continue;
        const y = o.y + d.y * t; if (y < 0 || y > c.h) continue;
        best = t; hit = c; const hx = ox + d.x * t, hz = oz + d.z * t, l = Math.hypot(hx, hz) || 1; nx = hx / l; ny = 0; nz = hz / l;
      } else {
        const cs = Math.cos(c.rot), sn = Math.sin(c.rot), rx = o.x - c.x, rz = o.z - c.z;
        const lx = rx * cs - rz * sn, lz = rx * sn + rz * cs, dx = d.x * cs - d.z * sn, dz = d.x * sn + d.z * cs;
        let t0 = 0, t1 = best, ax = 0, az = 0, ay = 0, ok = true;
        const slab = (p, dd, lo, hi, axis) => {
          if (Math.abs(dd) < 1e-9) { if (p < lo || p > hi) ok = false; return; }
          let ta = (lo - p) / dd, tb = (hi - p) / dd, sg = -1; if (ta > tb) { const q = ta; ta = tb; tb = q; sg = 1; }
          if (ta > t0) { t0 = ta; ax = 0; az = 0; ay = 0; if (axis === 0) ax = sg; else if (axis === 1) az = sg; else ay = sg; }
          if (tb < t1) t1 = tb;
        };
        slab(lx, dx, -c.hx, c.hx, 0); slab(lz, dz, -c.hz, c.hz, 1); slab(o.y, d.y, 0, c.h, 2);
        if (!ok || t0 > t1 || t0 <= 0 || t0 >= best) continue;
        best = t0; hit = c; nx = ax * cs + az * sn; nz = -ax * sn + az * cs; ny = ay;
      }
    }
    if (hit === null) return -1;
    if (out) { out.nx = nx; out.ny = ny; out.nz = nz; out.c = hit; }
    return best;
  };
  world.isFree = (x, z, r = 0.6) => { const p = { x, z }; world.resolve(p, r); return Math.abs(p.x - x) < 1e-3 && Math.abs(p.z - z) < 1e-3; };
  world.randomSpot = (minR = 2, maxR = CFG.ARENA_R - 2, r = 0.6, avoid = null, avoidD = 0) => {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * TAU, d = minR + Math.random() * (maxR - minR), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!world.isFree(x, z, r)) continue;
      if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < avoidD) continue;
      return [x, z];
    }
    return [0, 6];
  };
  world.flashGate = (i, v = 1) => { const g = world.gates[i]; if (g) g.flash = Math.max(g.flash, v); };
  world.update = (t, dt, camPos, playerPos) => {
    sky.mesh.position.copy(camPos); sky.uniforms.uTime.value = t;
    for (const f of world.anim) f(t, dt);
    glow.update(t); world.planes.update(t);
    world.motes.uniforms.uT.value = t; world.motes.uniforms.uC.value.copy(camPos);
    world.field.uniforms.uT.value = t; world.field.uniforms.uP.value.copy(playerPos);
    world.field.uniforms.uPulse.value = damp(world.field.uniforms.uPulse.value, 0, 3, dt);
    for (const g of world.gates) {
      g.flash = Math.max(0, g.flash - dt * 0.9);
      const f = g.flash; g.fill.visible = f > 0.01; g.fill.material.uniforms.uT.value = t; g.fill.material.uniforms.uA.value = Math.min(1, f * 1.4);
      glow.setAlpha(g.glowIdx, f * 0.9); g.ring.material.opacity = 0.35 + 0.65 * f;
    }
  };
  return world;
}
