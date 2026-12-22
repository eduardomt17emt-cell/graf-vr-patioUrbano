// world.js — lo común a todas las arenas, a la hora azul: cielo (techo), iluminación, piso con textura (PBR + pintura
// + charcos), portales de aparición, límite invisible (cilindro), motas, aviones y la API del escenario (choques y rayos).
// Lo propio de cada arena (muros, edificios, obstáculos, lámparas…) vive en js/arena_<id>.js y se descarga solo la elegida.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, GATES, ARENA } from './config.js';
import { seeded, TAU, deg, polar, damp } from './util.js';
import * as TX from './textures.js';
import { createSky } from './sky.js';
import { Billboards } from './billboards.js';

export const SKY_YAW = Math.PI / 2;                          // el centro de la foto mira al norte (-Z)
export const MOON_DIR = new THREE.Vector3(-Math.sin(52 * Math.PI / 180) * Math.cos(38 * Math.PI / 180), Math.sin(38 * Math.PI / 180), -Math.cos(52 * Math.PI / 180) * Math.cos(38 * Math.PI / 180)).normalize();   // azimut -52° (izq.), elevación 38°
export const WARM_DIR = new THREE.Vector3(0.56, 0.20, -0.80).normalize();   // farola principal de la foto (derecha-frente)

// Disposición de la arena elegida (la llena su módulo: la usa la física y el piso pintado)
export const LAYOUT = {};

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
  const world = { group, colliders: [], gates: [], hoops: [], anim: [], lights: {}, hdrLoaded: false, cars: [], panes: [], arena: ARENA };
  const rnd = seeded(1234);
  const arenaP = import('./arena_' + ARENA.id + '.js');                    // el módulo de la arena elegida se baja junto con las texturas
  // todas las descargas empiezan a la vez (antes iban una tras otra); el avance se mide en bytes
  const NET = { 'assets/textures/sky/hora_azul_4k.webp': 334864, 'assets/textures/ground/piso_color.jpg': 345869, 'assets/textures/ground/piso_normal.jpg': 384256, 'assets/textures/ground/piso_rugosidad.webp': 166048, 'assets/hdr/hora_azul_512.hdr': 346724 }, got = {};
  const onBytes = (u, g, t) => { if (t) NET[u] = t; got[u] = g; const tot = Object.values(NET).reduce((a, b) => a + b, 0), have = Object.keys(NET).reduce((a, k) => a + Math.min(got[k] || 0, NET[k]), 0); const f = 0.6 * have / tot; progress(f, building ? null : 'Descargando texturas e iluminación…'); };
  let building = false;                                                       // (cuando empieza la construcción, las descargas que faltan solo mueven la barra)
  const skyP = fetchTexture('assets/textures/sky/hora_azul_4k.webp', onBytes), floorP = Promise.all(['piso_color.jpg', 'piso_normal.jpg', 'piso_rugosidad.webp'].map((n) => fetchTexture('assets/textures/ground/' + n, onBytes)));

  /* ───────────── Cielo (techo): foto 360° + estrellas + luna ───────────── */
  const skyTex = await skyP;
  skyTex.colorSpace = THREE.SRGBColorSpace; skyTex.wrapS = THREE.RepeatWrapping; skyTex.anisotropy = 4; skyTex.generateMipmaps = true; skyTex.minFilter = THREE.LinearMipmapLinearFilter;
  const sky = createSky(skyTex, TX.makeMoon(), MOON_DIR, SKY_YAW);
  scene.add(sky.mesh); world.sky = sky;

  // Iluminación de ambiente (IBL) a partir del HDR liviano de la práctica 3D
  // 107 · se baja primero el HDR de 512 (4 veces más liviano) para empezar antes; en computadora con calidad ALTA, después se cambia por el de 1k sin pausar
  const H512 = 'assets/hdr/hora_azul_512.hdr', H1K = 'assets/hdr/hora_azul_1k.hdr';
  const loadEnv = (url, track) => new Promise((res) => {
    new RGBELoader().load(url, (hdr) => { if (track) onBytes(url, NET[url], 0);
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(renderer), old = scene.environment;
      scene.environment = pm.fromEquirectangular(hdr).texture; if (old && old !== scene.environment) old.dispose();
      scene.environmentRotation.set(0, SKY_YAW, 0);
      scene.environmentIntensity = 1.0;
      hdr.dispose(); pm.dispose(); world.hdrLoaded = true; res(true);
    }, (e) => { if (track && e && e.loaded) onBytes(url, e.loaded, e.total || 0); }, () => res(false));
  });
  const hdrPromise = loadEnv(H512, true);
  world.upgradeEnv = () => { if (world.envHi) return; world.envHi = true; loadEnv(H1K, false); };

  const mod = await arenaP, ST = mod.STYLE || {};
  scene.fog = new THREE.FogExp2(0x103c6c, ST.fog || 0.0072);
  scene.background = new THREE.Color(0x0a2a60);

  /* ───────────── Luces ───────────── */
  const moon = new THREE.DirectionalLight(0xa9c3ff, 1.55);
  moon.position.copy(MOON_DIR).multiplyScalar(60); moon.target.position.set(0, 0, 0);
  moon.castShadow = true; moon.shadow.mapSize.set(quality.shadow, quality.shadow);
  const SR = CFG.ARENA_R; Object.assign(moon.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 5, far: 150 });
  moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05; moon.shadow.radius = 2.5;
  scene.add(moon, moon.target);
  const warm = new THREE.DirectionalLight(0xffa760, 0.55); warm.position.copy(WARM_DIR).multiplyScalar(40); scene.add(warm);
  const fillBack = new THREE.DirectionalLight(0x5f86d6, 0.28); fillBack.position.set(0, 12, 30); scene.add(fillBack);    // desde atrás: da lectura a los enemigos
  // luces puntuales "de efecto" (destello de disparo / explosión): cantidad fija para no recompilar shaders
  const fx = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 9, 2); l.position.set(0, -50, 0); scene.add(l); return l; });
  Object.assign(world.lights, { moon, warm, fillBack, fx });

  /* ───────────── Piso con textura (PBR) ───────────── */
  const TILE = 3.2;
  const [pc, pn, pr] = await floorP; building = true; progress(0.62, ST.paint || 'Pintando el piso…'); await new Promise((r) => setTimeout(r, 0));
  for (const t of [pc, pn, pr]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = quality.aniso; }
  pc.colorSpace = THREE.SRGBColorSpace; pn.colorSpace = THREE.NoColorSpace; pr.colorSpace = THREE.NoColorSpace;
  const floorMat = new THREE.MeshStandardMaterial({ map: pc, normalMap: pn, roughnessMap: pr, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.25, 1.25), color: ST.floorTint || 0xb8bcc8 });
  const FL = CFG.WALL_R + 2.0;
  const floorGeo = new THREE.CircleGeometry(FL, 128).rotateX(-Math.PI / 2);
  const worldUV = (geo, scale) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / scale, -p.getZ(i) / scale); uv.needsUpdate = true; };
  worldUV(floorGeo, ST.tile || TILE);
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.name = 'piso'; floor.receiveShadow = true; group.add(floor);
  if (ST.outer !== false) {                                                // la calle alrededor (en el patio): se ve sobre el muro
    const outerGeo = new THREE.RingGeometry(FL - 0.2, 320, 96, 1).rotateX(-Math.PI / 2); worldUV(outerGeo, TILE * 1.6);
    const outerMat = floorMat.clone(); outerMat.color.set(ST.outerTint || 0x70747f);
    const outer = new THREE.Mesh(outerGeo, outerMat); outer.position.y = -0.02; outer.receiveShadow = true; group.add(outer);
  }

  const DECAL = (FL - 0.2) * 2;
  const decalPx = quality.decal || 3072;                          // en el Quest y en BAJA se pinta a 2048 (carga más rápida, casi igual de nítido)
  const B0 = { DECAL, FL, quality };
  Object.assign(LAYOUT, mod.LAYOUT || {});
  const decalMat = new THREE.MeshStandardMaterial({ map: mod.decal(B0, decalPx), transparent: true, roughness: 0.78, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(DECAL, DECAL).rotateX(-Math.PI / 2), decalMat); decal.position.y = 0.004; decal.receiveShadow = true; decal.name = 'pintura_piso'; group.add(decal);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x0b1424, roughness: 0.14, metalness: 0.0, alphaMap: TX.makePuddleMask(DECAL, 1536, CFG.ARENA_R, CFG.START[1]), transparent: true, opacity: 0.86, depthWrite: false, envMapIntensity: 1.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  // 5.2: los charcos reflejaban la luz cálida baja como una bola de luz fija en la pantalla (con el brillo de cine se veía como un foco);
  // se baja solo el brillo directo de las luces: el reflejo de la ciudad (mapa de entorno) queda igual de nítido
  puddleMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n\treflectedLight.directSpecular *= 0.12;'); };
  puddleMat.customProgramCacheKey = () => 'charcos512';
  const puddles = new THREE.Mesh(new THREE.PlaneGeometry(DECAL, DECAL).rotateX(-Math.PI / 2), puddleMat); puddles.position.y = 0.007; puddles.name = 'charcos'; group.add(puddles);
  world.puddles = puddles; world.floorMat = floorMat; world.decalSize = DECAL;

  progress(0.7, 'Construyendo la ciudad…'); await new Promise((r) => setTimeout(r, 0));
  /* ───────────── Materiales de apoyo ───────────── */
  const pal = TX.makePalette();
  const palMat = new THREE.MeshStandardMaterial({ map: pal.map, emissiveMap: pal.emissive, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.5, metalness: 0.45 });   // 5.2: antes 2.0 (ojos y neones de los enemigos se quemaban)
  world.palMat = palMat; world.palette = pal;
  const concrete = TX.makeConcrete(5); concrete.repeat.set(2, 1);
  const concreteMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.92, metalness: 0 });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { E.set(rx, ry, rz); Q.setFromEuler(E); return new THREE.Matrix4().compose(V.set(x, y, z), Q, S.set(sx, sy, sz)); };
  const decor = [];
  const addPart = (geo, name, m) => { let g = geo.clone(); g.applyMatrix4(m); TX.paint(g, name); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); decor.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);

  /* ───────────── Lo propio de la arena elegida (muros, edificios, obstáculos, lámparas…) ───────────── */
  const glow = new Billboards(ST.glow || 320); glow.mat.uniforms.uK.value = 0.5; world.glow = glow; world.skyGlow = ST.skyGlow || null; group.add(glow.mesh); world.lampGlow = [];   // 5.2: halos de farolas a la mitad (lavaban la imagen)
  const B = { THREE, TX, world, group, scene, renderer, quality, rnd, palMat, pal, concrete, concreteMat, mat4, addPart, box, cyl, glow, DECAL, FL, floorMat, progress };
  await mod.build(B);
  atlasPlanes(group);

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
    // rendimiento: los arcos y los anillos del piso de todas las puertas se dibujan de una vez (instancias) en vez de uno por puerta
    const arches = new THREE.InstancedMesh(gateGeo, arcMat, GATES.length); arches.name = 'arcos_portales';
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(1.1, 1.5, 48).rotateX(-Math.PI / 2), ringMat, GATES.length); rings.name = 'anillos_portales';
    world.gateRings = rings; world.gateRingCol = new THREE.Color(0.25, 0.9, 1.0);
    GATES.forEach((g, i) => {
      const [x, z] = polar(g.a, g.r + 3.0), ar = deg(g.a), yaw = -ar;
      arches.setMatrixAt(i, mat4(x, 1.95, z, yaw));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), fillMat(i)); fill.position.set(x, 1.95, z); fill.rotation.y = yaw; fill.visible = false; group.add(fill);
      addPart(box(0.5, 4.1, 0.6), 'metalDark', mat4(x + Math.cos(ar) * 2.05, 2.05, z + Math.sin(ar) * 2.05, yaw));
      addPart(box(0.5, 4.1, 0.6), 'metalDark', mat4(x - Math.cos(ar) * 2.05, 2.05, z - Math.sin(ar) * 2.05, yaw));
      addPart(box(4.6, 0.4, 0.6), 'metalDark', mat4(x, 4.1, z, yaw));
      const gi = glow.add(x, 1.95, z, 3.4, 0.2, 0.8, 1.0, 0.0, 0);
      const [fx2, fz2] = polar(g.a, g.r - 0.6); rings.setMatrixAt(i, mat4(fx2, 0.02, fz2, 0)); rings.setColorAt(i, world.gateRingCol.clone().multiplyScalar(0.55));   // (aditivo: el color hace de opacidad)
      world.gates.push({ i, x: fx2, z: fz2, outX: x, outZ: z, ang: g.a, fill, glowIdx: gi, flash: 0, ringF: -1 });
      world.colliders.push({ k: 'c', x: x + Math.cos(ar) * 2.05, z: z + Math.sin(ar) * 2.05, r: 0.34, h: 4.1 }, { k: 'c', x: x - Math.cos(ar) * 2.05, z: z - Math.sin(ar) * 2.05, r: 0.34, h: 4.1 });
    });
    arches.computeBoundingSphere(); rings.computeBoundingSphere(); group.add(arches, rings);
  }

  progress(0.82, 'Uniendo geometría…'); await new Promise((r) => setTimeout(r, 0));
  /* ───────────── Todo el "decor" en una sola malla ───────────── */
  {
    const merged = mergeGeometries(decor, false);
    const dm = new THREE.Mesh(merged, palMat); dm.name = 'mobiliario_urbano'; dm.castShadow = true; dm.receiveShadow = true; group.add(dm);
  }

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
    for (let pass = 0; pass < (world.mr ? 0 : 2); pass++) for (const c of world.colliders) {   // (en realidad mixta no hay obstáculos: es tu cuarto)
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
    for (const c of (world.mr ? [] : world.colliders)) {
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
  const _rc = new THREE.Color();
  world.flashGate = (i, v = 1) => { const g = world.gates[i]; if (g) g.flash = Math.max(g.flash, v); };
  world.update = (t, dt, camPos, playerPos) => {
    world._cam = camPos; sky.mesh.position.copy(camPos); sky.uniforms.uTime.value = t;
    for (const f of world.anim) f(t, dt);
    glow.update(t); world.planes.update(t);
    world.motes.uniforms.uT.value = t; world.motes.uniforms.uC.value.copy(camPos);
    world.field.uniforms.uT.value = t; world.field.uniforms.uP.value.copy(playerPos);
    world.field.uniforms.uPulse.value = damp(world.field.uniforms.uPulse.value, 0, 3, dt);
    for (const g of world.gates) {
      g.flash = Math.max(0, g.flash - dt * 0.9);
      const f = g.flash; g.fill.visible = f > 0.01; g.fill.material.uniforms.uT.value = t; g.fill.material.uniforms.uA.value = Math.min(1, f * 1.4);
      glow.setAlpha(g.glowIdx, f * 0.9);
      const rf = Math.round((0.35 + 0.65 * f) * 100) / 100; if (rf !== g.ringF) { g.ringF = rf; world.gateRings.setColorAt(g.i, _rc.copy(world.gateRingCol).multiplyScalar(rf)); world.gateRings.instanceColor.needsUpdate = true; }
    }
  };
  return world;
}

/* ───────────── Rendimiento: murales y carteles en un solo atlas ─────────────
   Cada mural/cartel era una malla con su propia textura (una llamada de dibujo cada uno). Aquí se juntan
   los que tienen el mismo material (misma intensidad de brillo) en una textura grande y una sola malla. */
function atlasPlanes(group) {
  const pick = group.children.filter((m) => m.isMesh && m.geometry && m.geometry.type === 'PlaneGeometry' && m.material && m.material.isMeshStandardMaterial && m.material.map && m.material.map === m.material.emissiveMap && m.material.map.image && m.material.map.image.width);
  const byKey = new Map();
  for (const m of pick) { const M = m.material, k = [M.emissiveIntensity, M.roughness, M.metalness].join('|'); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(m); }
  const AW = 2048, MAXW = 1024, PAD = 8;
  for (const list of byKey.values()) {
    if (list.length < 2) continue;
    // empaque por filas (cada imagen a lo más 1024 px de ancho, conservando su proporción)
    const cells = []; let x = 0, y = 0, rowH = 0;
    for (const m of list) {
      const img = m.material.map.image, sc = Math.min(1, MAXW / img.width), w = Math.round(img.width * sc), h = Math.round(img.height * sc);
      if (x + w + PAD > AW) { x = 0; y += rowH + PAD; rowH = 0; }
      cells.push({ m, img, x: x + PAD / 2, y: y + PAD / 2, w, h }); x += w + PAD; rowH = Math.max(rowH, h);
    }
    let AH = 64; while (AH < y + rowH + PAD) AH *= 2; if (AH > 4096) continue;          // (si no cabe, se dejan como estaban)
    const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const cx = cv.getContext('2d'); cx.fillStyle = '#10141c'; cx.fillRect(0, 0, AW, AH);
    for (const c of cells) { cx.drawImage(c.img, c.x - PAD / 2, c.y - PAD / 2, c.w + PAD, c.h + PAD); cx.drawImage(c.img, c.x, c.y, c.w, c.h); }   // (el borde repetido evita que se mezclen al alejarse)
    const src = list[0].material.map, tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = src.colorSpace; tex.anisotropy = src.anisotropy; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.minFilter = src.minFilter; tex.magFilter = src.magFilter; tex.generateMipmaps = src.generateMipmaps;
    const geos = [];
    for (const c of cells) {
      const g = c.m.geometry.clone(); c.m.updateMatrix(); g.applyMatrix4(c.m.matrix); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (c.x + uv.getX(i) * c.w) / AW, 1 - (c.y + (1 - uv.getY(i)) * c.h) / AH);
      geos.push(g);
    }
    const M0 = list[0].material, mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: M0.emissiveIntensity, roughness: M0.roughness, metalness: M0.metalness });
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat); mesh.name = 'murales_y_carteles'; mesh.receiveShadow = list.some((m) => m.receiveShadow);
    for (const c of cells) { group.remove(c.m); c.m.geometry.dispose(); c.m.material.map.dispose(); c.m.material.dispose(); }
    geos.forEach((g) => g.dispose()); group.add(mesh);
  }
}
