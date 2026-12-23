// gfxfx.js — efectos gráficos de la versión 4.8 (lo que luce en Graficación):
//   70 DISOLUCIÓN: los enemigos se deshacen con un borde brillante al morir (shader con ruido por fragmento)
//   71 MARCAS DE IMPACTO: agujeros de bala y quemaduras de explosión que se desvanecen (instancias con su propio shader)
//   72 SOMBRAS FALSAS: manchas redondas bajo los enemigos cuando las sombras están apagadas
//   73 BRILLO Y COLOR DE CINE: bloom + corrección de color por arena (solo PC con calidad ALTA)
//   74 NIVEL DE DETALLE (LOD): los enemigos lejanos usan un modelo simplificado (agrupación de vértices) y no proyectan sombra
//   75 FUEGOS ARTIFICIALES al ganar (los charcos con ondas de lluvia ya están en atmos.js)
//   76 PATAS CON CINEMÁTICA INVERSA para la Matriarca: cada pata apoya el pie en el suelo y da pasos
//   97 TEMA DE TEMPORADA: foquitos navideños, cempasúchil y papel picado, o los colores patrios (solo visual)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ARENA, CFG } from './config.js';
import { merge, rod, sp } from './enemybase.js';
import { papelTex, papelSway } from './papel.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);
const R = (a, b) => a + Math.random() * (b - a);

/* ───── 70 · material de disolución (una copia por enemigo que muere; todas comparten el mismo programa) ───── */
function dissolveMat(base, edge) {
  const m = base.clone(); m.transparent = false; m.userData.dis = { value: 0 }; m.userData.edge = { value: new THREE.Color(...edge) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDis = m.userData.dis; sh.uniforms.uEdge = m.userData.edge;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDisP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDisP; uniform float uDis; uniform vec3 uEdge;
float dh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(dh(i), dh(i+vec3(1,0,0)), f.x), mix(dh(i+vec3(0,1,0)), dh(i+vec3(1,1,0)), f.x), f.y), mix(mix(dh(i+vec3(0,0,1)), dh(i+vec3(1,0,1)), f.x), mix(dh(i+vec3(0,1,1)), dh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float dN = dn(vDisP * 3.1) * 0.65 + dn(vDisP * 9.0) * 0.35; if (dN < uDis) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float dE = 1.0 - smoothstep(0.0, 0.07, dN - uDis); totalEmissiveRadiance += uEdge * dE * 4.0 * step(0.001, uDis);`);
  };
  m.customProgramCacheKey = () => 'disolver48';
  return m;
}

/* ───── 74 · simplificación por agrupación de vértices (rápida; conserva los colores de la paleta) ───── */
const NO_LOD = new Set(['medusa', 'weaver', 'pulsar', 'swarm', 'phantom', 'mole', 'bomber', 'warden', 'magnet']);
const lodD = (G) => (G.renderer.xr.isPresenting || G.touch || G.isPhone ? 27 : 40);
function clusterLOD(geo, cell) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, n = P.count, pos = [], nor = [], uv = [], q = (v) => Math.round(v / cell) * cell;
  if (geo.index || n % 3) return null;
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], key = (p) => p[0] + ',' + p[1] + ',' + p[2];
  for (let i = 0; i < n; i += 3) {
    a[0] = q(P.getX(i)); a[1] = q(P.getY(i)); a[2] = q(P.getZ(i)); b[0] = q(P.getX(i + 1)); b[1] = q(P.getY(i + 1)); b[2] = q(P.getZ(i + 1)); c[0] = q(P.getX(i + 2)); c[1] = q(P.getY(i + 2)); c[2] = q(P.getZ(i + 2));
    const ka = key(a), kb = key(b), kc = key(c); if (ka === kb || kb === kc || ka === kc) continue;
    for (const [j, v] of [[i, a], [i + 1, b], [i + 2, c]]) { pos.push(v[0], v[1], v[2]); if (N) nor.push(N.getX(j), N.getY(j), N.getZ(j)); if (U) uv.push(U.getX(j), U.getY(j)); }
  }
  if (pos.length / 3 > n * 0.8 || pos.length < 9) return null;                     // no valió la pena (ya era sencillo) o se deshizo
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere(); return g;
}

/* ───── 73 · corrección de color por arena (lift / gain / saturación / viñeta) ───── */
const BLOOM_K = 0.6;                                                                       // 5.2: el brillo de cine se bajó a 60 %
const GRADE = {
  patio: { tint: [1.0, 0.98, 1.04], lift: [0.0, 0.004, 0.012], sat: 1.08, vig: 0.32, bloom: 0.55 },
  azotea: { tint: [1.02, 1.0, 1.06], lift: [0.006, 0.004, 0.016], sat: 1.04, vig: 0.28, bloom: 0.5 },
  estacionamiento: { tint: [0.96, 1.04, 0.98], lift: [0.0, 0.01, 0.004], sat: 0.95, vig: 0.4, bloom: 0.65 },
  tianguis: { tint: [1.07, 1.0, 0.94], lift: [0.012, 0.004, 0.0], sat: 1.16, vig: 0.34, bloom: 0.75 },
  ferroviario: { tint: [1.05, 1.0, 0.95], lift: [0.008, 0.004, 0.0], sat: 0.98, vig: 0.36, bloom: 0.55 },
  subestacion: { tint: [0.95, 1.01, 1.08], lift: [0.0, 0.006, 0.016], sat: 1.02, vig: 0.38, bloom: 0.8 },
};
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uSat: { value: 1 }, uVig: { value: 0.3 }, uCb: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uTint; uniform vec3 uLift; uniform float uSat; uniform float uVig; uniform float uCb; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb * uTint + uLift; float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat);
  vec2 d = vUv - 0.5; col *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(d, d) * 2.2); gl_FragColor = vec4(col, c.a); }`,
};

export class GfxFx {
  constructor(G) {
    this.G = G; G.gfx = this; this.dying = []; this.lodT = 0; this.blobT = 0; this.ik = new Map(); this.fw = [];
    this.marks(); this.blobs(); this.hookDeaths(); this.hookImpacts(); this.season();
  }

  /* ════════ 70 · disolución ════════ */
  hookDeaths() {
    const G = this.G, E = G.enemies, rm = E.remove.bind(E);
    E.remove = (e) => {
      const ik = this.ik.get(e); if (ik) { G.scene.remove(ik.group); this.ik.delete(e); }
      rm(e);
      try {
        if (!e.dead || e.type === 'boss' || G.settings.quality === 'baja' || this.dying.length >= 12 || !e.meshes || !e.meshes.length || G.state === 'menu') return;
        const col = e.gateColor || e.deathColor || [1, 0.55, 0.2], mats = new Map();
        e.group.traverse((o) => { const b0 = o.isMesh && (o.userData.mat || o.material), b = b0 === E.flashW || b0 === E.flashC ? E.mat : b0; if (o.isMesh && b && b.isMeshStandardMaterial) { if (!mats.has(b)) mats.set(b, dissolveMat(b, col)); o.material = mats.get(b); o.castShadow = false; } else if (o.isMesh || o.isPoints || o.isSprite) o.visible = false; });
        if (!mats.size) return; e.group.visible = true; G.scene.add(e.group); this.dying.push({ e, t: 0, mats: [...mats.values()], y0: e.group.position.y });
      } catch (er) { G.report('disolución', er); }
    };
  }
  tickDying(dt) {
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i]; d.t += dt; const k = Math.min(1, d.t / 0.75);
      for (const m of d.mats) m.userData.dis.value = 0.05 + k * 1.0; d.e.group.position.y = d.y0 - k * k * 0.15;
      if (k >= 1 || this.G.state === 'menu') { this.G.scene.remove(d.e.group); for (const m of d.mats) m.dispose(); this.dying.splice(i, 1); }
    }
  }

  /* ════════ 71 · marcas de impacto ════════ */
  marks() {
    const N = this.MN = 160, geo = new THREE.PlaneGeometry(1, 1), fade = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), kind = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    geo.setAttribute('aFade', fade); geo.setAttribute('aKind', kind);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute float aFade; attribute float aKind; varying vec2 vUv; varying float vF; varying float vK; void main(){ vUv = uv; vF = aFade; vK = aKind; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; varying float vF; varying float vK;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 d = vUv - 0.5; float r = length(d) * 2.0; if (r > 1.0 || vF <= 0.0) discard;
  float ang = atan(d.y, d.x); float jag = 0.85 + 0.15 * h(vec2(floor(ang * 6.0), vK));
  vec3 col; float a;
  if (vK < 0.5) { float hole = 1.0 - smoothstep(0.18, 0.28, r); float ring = (1.0 - smoothstep(0.3, 0.9 * jag, r)) * 0.55; a = max(hole, ring); col = mix(vec3(0.05), vec3(0.02), hole);
    col += vec3(1.0, 0.45, 0.1) * (1.0 - smoothstep(0.15, 0.4, r)) * smoothstep(0.85, 1.0, vF) * 2.0; }
  else { a = (1.0 - smoothstep(0.2, 1.0 * jag, r)) * 0.85; col = vec3(0.03, 0.025, 0.02); col += vec3(1.0, 0.35, 0.05) * (1.0 - smoothstep(0.0, 0.5, r)) * smoothstep(0.9, 1.0, vF) * 1.5; }
  gl_FragColor = vec4(col, a * min(1.0, vF * 2.5)); }` });
    const im = this.markMesh = new THREE.InstancedMesh(geo, mat, N); im.frustumCulled = false; im.count = N; im.renderOrder = 2;
    for (let i = 0; i < N; i++) { im.setMatrixAt(i, _m.makeScale(0, 0, 0)); } im.instanceMatrix.needsUpdate = true;
    this.mI = 0; this.mLife = new Float32Array(N); this.mDur = new Float32Array(N); this.fadeA = fade; this.G.scene.add(im);
  }
  addMark(p, n, size, kind, dur = 12) {
    if (!p || !n || this.G.settings.quality === 'baja' && kind === 0 && Math.random() < 0.6) return;
    const i = this.mI = (this.mI + 1) % this.MN; _v.set(n.x, n.y, n.z).normalize(); _q.setFromUnitVectors(_z, _v); const rot = new THREE.Quaternion().setFromAxisAngle(_z, Math.random() * 6.28); _q.multiply(rot);
    _m.compose(_w.set(p.x + _v.x * 0.012, p.y + _v.y * 0.012, p.z + _v.z * 0.012), _q, _s.set(size, size, size)); this.markMesh.setMatrixAt(i, _m); this.markMesh.instanceMatrix.needsUpdate = true;
    this.mLife[i] = dur; this.mDur[i] = dur; this.fadeA.array[i] = 1; this.markMesh.geometry.attributes.aKind.array[i] = kind; this.markMesh.geometry.attributes.aKind.needsUpdate = true; this.fadeA.needsUpdate = true;
  }
  tickMarks(dt) {
    let ch = false; for (let i = 0; i < this.MN; i++) if (this.mLife[i] > 0) { this.mLife[i] -= dt; this.fadeA.array[i] = Math.max(0, this.mLife[i] / this.mDur[i]); ch = true; if (this.mLife[i] <= 0) { this.markMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.markMesh.instanceMatrix.needsUpdate = true; } }
    if (ch) this.fadeA.needsUpdate = true;
  }
  hookImpacts() {
    const G = this.G, B = G.bolts, imp = B.impact.bind(B), Ph = G.physics, ex = Ph.explode.bind(Ph);
    B.impact = (p, n, c) => { imp(p, n, c); try { this.addMark(p, n, R(0.14, 0.2), 0, 14); } catch (e) { G.report('marcas', e); } };
    Ph.explode = (pos, radius, ...rest) => { const r = ex(pos, radius, ...rest); try { if (pos.y < 3.2) { const h = G.world.raycast(_w.set(pos.x, pos.y + 0.5, pos.z), _v.set(0, -1, 0), 5, this._ro || (this._ro = {})); if (h >= 0) this.addMark(_s.set(pos.x, pos.y + 0.5 - h, pos.z), _up, Math.min(5, radius * 0.9), 1, 20); } } catch (e) { G.report('quemaduras', e); } return r; };
  }

  /* ════════ 72 · sombras falsas ════════ */
  blobs() {
    const N = 48, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const im = this.blob = new THREE.InstancedMesh(geo, mat, N); im.count = 0; im.frustumCulled = false; im.renderOrder = 1; this.G.scene.add(im); this.blobH = new Map();
  }
  tickBlobs(dt) {
    const G = this.G, im = this.blob, on = G.settings.shadows === 'no' && G.state !== 'menu'; if (!on) { im.count = 0; return; }
    this.blobT -= dt; const re = this.blobT <= 0; if (re) this.blobT = 0.2; let n = 0;
    for (const e of G.enemies.list) {
      if (n >= 48 || e.dead || !e.group.visible) continue; const P = e.group.position, r = Math.min(9, (e.radius || 0.5) * 1.5);
      let gy = this.blobH.get(e); if (re || gy === undefined) { const h = G.world.raycast(_w.set(P.x, P.y + 0.6, P.z), _v.set(0, -1, 0), 40, this._bo || (this._bo = {})); gy = h >= 0 ? P.y + 0.6 - h : 0; this.blobH.set(e, gy); }
      const hgt = Math.max(0, P.y - gy), k = Math.max(0.35, 1 - hgt / 12); _m.compose(_w.set(P.x, gy + 0.03, P.z), _q.identity(), _s.set(r * k, 1, r * k)); im.setMatrixAt(n++, _m);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (re && this.blobH.size > 80) this.blobH.clear();
  }

  /* ════════ 74 · LOD ════════ */
  tickLOD(dt) {
    this.lodT -= dt; if (this.lodT > 0) return; this.lodT = 0.25; const G = this.G, H = G.head, cache = this.lodCache || (this.lodCache = new WeakMap());
    for (const e of G.enemies.list) {
      // 5.3: las piezas delgadas y brillantes (jaula de la medusa, patas, anillos) se volvían manchas sólidas que brillaban de lejos:
      // esos enemigos no usan el modelo simplificado, y en PC el cambio ocurre más lejos (en el visor y el teléfono sigue a 27 m)
      if (e.type === 'boss' || e.dead || !e.meshes || NO_LOD.has(e.type) || e.mini) continue; const P = e.group.position, d = Math.hypot(P.x - H.x, P.z - H.z), D = lodD(G), far = e._far ? d > D - 5 : d > D;
      if (far === !!e._far) continue; e._far = far;
      for (const m of e.meshes) {
        if (!m.geometry) continue;
        if (far) { let lo = cache.get(m.geometry); if (lo === undefined) { lo = null; try { lo = clusterLOD(m.geometry, 0.07 * Math.max(1, (e.group.scale.x || 1))); } catch (er) { G.report('LOD', er); } cache.set(m.geometry, lo); if (lo) cache.set(lo, null); } if (lo) { m.userData.geo0 = m.geometry; m.geometry = lo; } m.userData.sh0 = m.castShadow; m.castShadow = false; }
        else { if (m.userData.geo0) { m.geometry = m.userData.geo0; m.userData.geo0 = null; } if (m.userData.sh0 !== undefined) m.castShadow = m.userData.sh0; }
      }
    }
  }

  /* ════════ 75 · fuegos artificiales ════════ */
  fireworks(n = 8) {
    const G = this.G, A = CFG.ARENA_R || 40, cols = [[1, 0.3, 0.2], [0.3, 1, 0.4], [0.3, 0.6, 1], [1, 0.85, 0.2], [1, 0.3, 0.9], [0.3, 1, 1]];
    for (let i = 0; i < n; i++) setTimeout(() => {
      const a = Math.random() * 6.28, r = R(A * 0.3, A * 0.75), p = new THREE.Vector3(Math.cos(a) * r, 0.5, Math.sin(a) * r), top = R(18, 30), c = cols[i % cols.length];
      this.fw.push({ p, v: R(22, 28), top, c, t: 0 }); try { G.audio.play('ui', { pos: p, vol: 0.5, pitch: 0.6 }); } catch (e) { /* sin audio */ }
    }, i * 420 + Math.random() * 200);
  }
  tickFireworks(dt) {
    const G = this.G, F = G.fx;
    for (let i = this.fw.length - 1; i >= 0; i--) {
      const f = this.fw[i]; f.t += dt; f.p.y += f.v * dt; F.sparks(f.p, 1, { speed: 0.6, color: [1, 0.8, 0.5], size: 0.08, life: 0.5, grav: 3 });
      if (f.p.y >= f.top) {
        F.sparks(f.p, 90, { speed: 13, color: f.c, size: 0.18, life: 1.6, grav: 4, drag: 1.4 }); F.sparks(f.p, 30, { speed: 6, color: [1, 1, 1], size: 0.1, life: 1.0, grav: 3 }); F.flare(f.p, 6, f.c, 0.25);
        try { G.audio.play('boom', { pos: f.p, vol: 0.6 }); } catch (e) { /* sin audio */ } this.fw.splice(i, 1);
      }
    }
  }

  /* ════════ 76 · patas con cinemática inversa (Matriarca) ════════ */
  tickIK(dt) {
    const G = this.G;
    for (const e of G.enemies.list) if (e.title === 'MATRIARCA' && e.legsA && !this.ik.has(e)) this.makeIK(e);
    for (const [e, ik] of this.ik) { if (e.dead || !G.enemies.list.includes(e)) { G.scene.remove(ik.group); this.ik.delete(e); continue; } this.solveIK(e, ik, dt); }
  }
  makeIK(e) {
    const mat = e.M.mat, thigh = merge([rod(0, 0, 0, 0, 1, 0, 0.3, 0.22, 'metalMid', 7)]), shin = merge([rod(0, 0, 0, 0, 1, 0, 0.22, 0.07, 'metalDark', 6)]), knee = merge([sp(0.36, 'metalDark'), sp(0.22, 'teal', 0, 0.2, 0)]);
    const group = new THREE.Group(), T = new THREE.InstancedMesh(thigh, mat, 8), Sh = new THREE.InstancedMesh(shin, mat, 8), K = new THREE.InstancedMesh(knee, mat, 8);
    for (const m of [T, Sh, K]) { m.frustumCulled = false; m.castShadow = true; group.add(m); }
    const legs = []; for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, k = i % 4, hz = -0.7 + 0.47 * k, fz = k === 0 ? -1.3 : k === 3 ? 1.1 : 0; legs.push({ hip: [side * 0.85, 1.75, hz], rest: [side * 4.0, 0, hz * 2.1 + fz], side, grp: (k + (side > 0 ? 1 : 0)) % 2, foot: null, from: new THREE.Vector3(), to: new THREE.Vector3(), st: 1 }); }
    e.legsA.visible = false; e.legsB.visible = false; this.G.scene.add(group); this.ik.set(e, { group, T, Sh, K, legs, L1: Math.hypot(1.75, 1.55, 0.35), L2: Math.hypot(1.4, 3.3, 0.6) });
  }
  solveIK(e, ik, dt) {
    const S = e.group.scale.x, P = e.group.position, vis = e.group.visible && !e.buried && P.y > -1.5; ik.group.visible = vis; if (!vis) return;
    const L1 = ik.L1 * S, L2 = ik.L2 * S, hip = new THREE.Vector3(), want = new THREE.Vector3(), up = new THREE.Vector3(), knee = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
    const stepping = [0, 0]; for (const l of ik.legs) if (l.st < 1) stepping[l.grp]++;
    ik.legs.forEach((l, i) => {
      e.l2w(l.hip[0], l.hip[1], l.hip[2], hip); e.l2w(l.rest[0], l.rest[1], l.rest[2], want); want.y = Math.max(0, P.y < 0.5 ? 0 : P.y - 0.2);
      if (!l.foot) l.foot = want.clone();
      if (l.st < 1) { l.st = Math.min(1, l.st + dt / 0.2); l.foot.lerpVectors(l.from, l.to, l.st); l.foot.y = l.to.y + Math.sin(l.st * Math.PI) * 0.9 * S; }
      else if (l.foot.distanceTo(want) > 1.25 * S && stepping[1 - l.grp] === 0) { l.from.copy(l.foot); l.to.copy(want).addScaledVector(_v.set(want.x - l.foot.x, 0, want.z - l.foot.z).normalize(), 0.5 * S); l.st = 0; stepping[l.grp]++; }
      else if (l.foot.distanceTo(want) > 3 * S) l.foot.copy(want);           // saltos y caídas: el pie se pone directo
      // dos huesos: rodilla hacia arriba y hacia afuera del cuerpo
      dir.subVectors(l.foot, hip); let D = dir.length(); D = Math.min(D, (L1 + L2) * 0.999); dir.normalize();
      side.set(l.foot.x - P.x, 0, l.foot.z - P.z).normalize(); up.set(0, 1, 0).addScaledVector(side, 0.6).normalize(); up.addScaledVector(dir, -up.dot(dir)).normalize();
      const a = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), h = Math.sqrt(Math.max(0, L1 * L1 - (a * L1) * (a * L1)));
      knee.copy(hip).addScaledVector(dir, a * L1).addScaledVector(up, h);
      const foot = _w.copy(hip).addScaledVector(dir, D);
      this.bone(ik.T, i, hip, knee, S); this.bone(ik.Sh, i, knee, foot, S); _m.compose(knee, _q.identity(), _s.set(S, S, S)); ik.K.setMatrixAt(i, _m);
    });
    ik.T.instanceMatrix.needsUpdate = ik.Sh.instanceMatrix.needsUpdate = ik.K.instanceMatrix.needsUpdate = true;
  }
  bone(im, i, a, b, S) { _v.subVectors(b, a); const len = _v.length(); _q.setFromUnitVectors(_up, _v.divideScalar(len || 1)); _m.compose(a, _q, _s.set(S, len, S)); im.setMatrixAt(i, _m); }

  /* ════════ 97 · tema de temporada ════════ */
  season() {
    const G = this.G, S = G.settings, forced = new URLSearchParams(location.search).get('season');
    if (this.deco) { G.scene.remove(this.deco); this.deco.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.deco = null; }
    let s = forced || S.season || 'auto';
    if (s === 'auto') { const d = new Date(), m = d.getMonth() + 1, day = d.getDate(); s = m === 12 || (m === 1 && day <= 6) ? 'navidad' : (m === 10 && day >= 25) || (m === 11 && day <= 3) ? 'muertos' : m === 9 ? 'patrias' : 'no'; }
    this.seasonNow = s; document.body.dataset.season = s; if (s === 'no') return;
    const g = this.deco = new THREE.Group(), A = (CFG.ARENA_R || 44) * 0.82, H = 6.5;
    const pal = s === 'navidad' ? [0xff3030, 0x30ff60, 0xffd040, 0x40a0ff] : s === 'muertos' ? [0xff8a00, 0xff2d9a, 0x9b30ff, 0xffd400, 0x00c8a0] : [0x0a8a3a, 0xffffff, 0xd8202a];
    // cuerdas con foquitos (navidad) o papel picado (muertos / patrias) colgadas entre postes alrededor de la arena
    const posts = 14, bulbs = [], flags = [];
    for (let i = 0; i < posts; i++) {
      const a0 = (i / posts) * Math.PI * 2, a1 = ((i + 1) / posts) * Math.PI * 2, p0 = new THREE.Vector3(Math.cos(a0) * A, H, Math.sin(a0) * A), p1 = new THREE.Vector3(Math.cos(a1) * A, H, Math.sin(a1) * A);
      for (let k = 1; k < 12; k++) { const t = k / 12, p = new THREE.Vector3().lerpVectors(p0, p1, t); p.y -= Math.sin(t * Math.PI) * 1.2; (s === 'navidad' ? bulbs : flags).push([p, pal[(i * 11 + k) % pal.length], a0 + (a1 - a0) * t]); }
    }
    if (bulbs.length) {
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length);
      bulbs.forEach(([p, c], i) => { im.setMatrixAt(i, _m.makeTranslation(p.x, p.y, p.z)); im.setColorAt(i, new THREE.Color(c).multiplyScalar(1.35)); }); g.add(im); this.bulbs = { im, list: bulbs };
      // árbol de luces en el centro alto (cono de foquitos con estrella)
      const tree = new THREE.Group(), tb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), 90);
      for (let i = 0; i < 90; i++) { const t = i / 90, r = (1 - t) * 2.6, a = t * 40; tb.setMatrixAt(i, _m.makeTranslation(Math.cos(a) * r, t * 7, Math.sin(a) * r)); tb.setColorAt(i, new THREE.Color(pal[i % pal.length]).multiplyScalar(1.3)); }
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe070).multiplyScalar(1.6), toneMapped: false })); star.position.y = 7.4; tree.add(tb, star);
      const ang = Math.random() * 6.28; tree.position.set(Math.cos(ang) * A * 0.92, 0, Math.sin(ang) * A * 0.92); g.add(tree); this.star = star;
    }
    if (flags.length) {
      const geo = new THREE.PlaneGeometry(0.55, 0.7, 1, 1), mat = papelSway(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaMap: papelTex(), alphaTest: 0.5 }), 0.7, this._pw || (this._pw = { value: 0 })), im = new THREE.InstancedMesh(geo, mat, flags.length);
      flags.forEach(([p, c, a], i) => { _q.setFromAxisAngle(_up, -a); _m.compose(_w.set(p.x, p.y - 0.35, p.z), _q, _s.set(1, 1, 1)); im.setMatrixAt(i, _m); im.setColorAt(i, new THREE.Color(c)); }); g.add(im);
    }
    if (s === 'muertos') {                                                    // pétalos de cempasúchil en el suelo
      const n = 600, im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff8a00, roughness: 0.8, emissive: 0x401800 }), n);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * A * 0.95; _q.setFromAxisAngle(_up, Math.random() * 6.28); _m.compose(_w.set(Math.cos(a) * r, 0.025, Math.sin(a) * r), _q, _s.set(1, 1, 1)); im.setMatrixAt(i, _m); } g.add(im);
    }
    if (s === 'navidad') { g.add(this.snow = this.makeSnow()); this.snowU = this.snow.material.uniforms; }   // (los uniformes aparte: el laboratorio y la realidad mixta cambian materiales)                              // 5.2: nevada suave en la temporada navideña
    else this.snow = null;
    G.scene.add(g);
  }
  // copos: cuadritos de cara a la cámara en una caja que sigue al jugador (como la lluvia), con vaivén y caída lenta
  makeSnow() {
    const N = 1800, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
    g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: 1 } },
      vertexShader: `attribute vec4 iSeed; uniform float uT, uA; uniform vec3 uC; varying vec2 vUv; varying float vA;
        void main(){ vec3 box = vec3(40.0, 18.0, 40.0); float sp = 0.8 + iSeed.w * 0.9;
          vec3 p = vec3(iSeed.x * box.x, mod(iSeed.y * box.y - uT * sp, box.y), iSeed.z * box.z);
          p.x += sin(uT * 0.7 + iSeed.w * 20.0) * 0.55; p.z += cos(uT * 0.55 + iSeed.x * 17.0) * 0.55;
          p.xz = mod(p.xz - uC.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + uC.xz;
          vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z;
          mv.xy += position.xy * (0.06 + iSeed.w * 0.055); vUv = position.xy + 0.5;
          vA = uA * (0.55 + 0.45 * iSeed.x) * smoothstep(0.0, 1.0, p.y) * smoothstep(0.35, 1.4, d) * (1.0 - smoothstep(20.0, 28.0, d));
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float r = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(0.86, 0.91, 1.0, a * 0.85); }' });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 9; m.name = 'nieve'; return m;
  }

  /* ════════ 73 · brillo y color de cine ════════ */
  wantPost() { const G = this.G, S = G.settings; return !G.renderer.xr.isPresenting && !G.touch && !G.isPhone && S.quality === 'alta' && S.post !== false && !this.postBroken; }
  render() {
    const G = this.G, rd = G.renderer;
    if (!this.wantPost()) { if (G.lab && G.lab.on && G.lab.split && !rd.xr.isPresenting) G.lab.renderSplit(); else rd.render(G.scene, G.camera); return; }   // laboratorio: pantalla dividida
    try {
      if (!this.comp) {
        const c = this.comp = new EffectComposer(rd), gr = GRADE[ARENA.id] || GRADE.patio; c.addPass(new RenderPass(G.scene, G.camera));
        // 105 · sombras de contacto (oclusión ambiental GTAO): oscurece rincones, bajo los autos, pies de muros y enemigos
        try { const ao = this.ao = new GTAOPass(G.scene, G.camera, innerWidth, innerHeight); ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 10, distanceFallOff: 1 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); ao.blendIntensity = 0.8; c.addPass(ao); } catch (e) { this.ao = null; G.report('sombras de contacto', e); }
        this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), gr.bloom * BLOOM_K, 0.32, 1.0); c.addPass(this.bloom);   // 5.2: umbral 1.0 (solo lo que de verdad brilla) y radio menor
        const gp = this.grade = new ShaderPass(GradeShader); gp.uniforms.uTint.value.set(...gr.tint); gp.uniforms.uLift.value.set(...gr.lift); gp.uniforms.uSat.value = gr.sat; gp.uniforms.uVig.value = gr.vig; c.addPass(gp); c.addPass(new OutputPass());
      }
      const sz = rd.getSize(_v), pr = rd.getPixelRatio(); if (sz.x !== this.cw || sz.y !== this.ch || pr !== this.cpr) { this.cw = sz.x; this.ch = sz.y; this.cpr = pr; this.comp.setPixelRatio(pr); this.comp.setSize(sz.x, sz.y); }
      this.bloom.strength = (GRADE[ARENA.id] || GRADE.patio).bloom * BLOOM_K * (G.settings.calm ? 0.4 : 1); if (this.ao) this.ao.enabled = G.settings.ao !== false && (!navigator.webdriver || /[?&]ao=1/.test(location.search));   // (en las pruebas automáticas se apaga por lentitud del navegador sin GPU)
      this.comp.render();
    } catch (e) { this.postBroken = true; G.report('brillo de cine', e); rd.render(G.scene, G.camera); }
  }

  update(rdt, gdt) {
    const G = this.G;
    if (this._pw) this._pw.value += rdt;                                              // vaivén del papel picado de temporada
    try { this.tickDying(rdt); } catch (e) { G.report('disolución', e); }
    try { this.tickMarks(gdt || (G.state === 'menu' ? rdt : 0)); } catch (e) { G.report('marcas', e); }
    try { this.tickBlobs(rdt); } catch (e) { G.report('sombras falsas', e); }
    try { this.tickLOD(rdt); } catch (e) { G.report('LOD', e); }
    try { this.tickFireworks(rdt); } catch (e) { G.report('fuegos artificiales', e); }
    try { this.tickIK(gdt); } catch (e) { G.report('patas IK', e); }
    if (this.bulbs && Math.random() < rdt * 3) { const { im, list } = this.bulbs, i = (Math.random() * list.length) | 0; im.setColorAt(i, new THREE.Color(list[i][1]).multiplyScalar(Math.random() < 0.5 ? 0.3 : 1.35)); im.instanceColor.needsUpdate = true; }
    if (this.star) this.star.rotation.y += rdt;
    if (this.snow && this.snowU) { const sn = this.snow, U = this.snowU, A = G.atmos, q = G.settings || {}; sn.visible = !G.mr && !(A && A.r > 0.08) && q.weather !== false;
      if (sn.visible) { U.uT.value += rdt; U.uC.value.copy(G.head); sn.geometry.instanceCount = q.particles === 'low' ? 600 : q.particles === 'mid' ? 1100 : 1800; } }
  }
}
