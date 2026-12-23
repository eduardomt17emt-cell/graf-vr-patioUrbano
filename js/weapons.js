// weapons.js — un arma en cada mano (VR) o las dos alternando (PC). Armas que se desbloquean por oleada (arsenal.js),
// con calor (sobrecalentamiento), munición para las especiales, mejoras del taller y vibración distinta para cada una.
// En VR: clic en la palanca de cada control cambia el arma de esa mano (también tocando los iconos de la muñeca).
// En PC: teclas 1–9 o la rueda del ratón.
// LANZADISCOS: el disco rebota en paredes y piso y, al pegarle a un enemigo, salta hacia el siguiente.
// LANZALLAMAS: cono de fuego continuo de corto alcance que quema a todos los que toca (y prende los barriles).
// ESPADA: en VR corta con el movimiento real del brazo (la velocidad de la punta da el daño) y desvía esferas enemigas;
// en PC y teléfono cada clic es un tajo en abanico frente a la cámara. ARCO: en VR se sostiene con una mano y la otra
// jala la cuerda (más tensión = más daño); en PC y teléfono se mantiene el gatillo para tensar y se suelta para disparar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from './config.js';
import * as TX from './textures.js';
import { clamp, R } from './util.js';
import { WEAPONS, WBY, WIDS, weaponGeometries, COSTS, WORKSHOP } from './arsenal.js';
import { addRim } from './rim.js';

const COLORS = [[1.0, 0.36, 0.85], [0.3, 0.92, 1.0]], HALF = Math.PI / 2;      // izquierda magenta, derecha cian
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3(), _m2 = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, -1);
const BLADE_Y = 0.026, BLADE_Z = -0.13, BLADE_L = 0.95, NOCK_Z = 0.14, TIP_Y = 0.515;
// distancia de un punto p al segmento a–b
function segDist(a, b, p) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-9 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = a.x + abx * t - p.x, y = a.y + aby * t - p.y, z = a.z + abz * t - p.z; return Math.sqrt(x * x + y * y + z * z);
}

// Estela del corte: cinta de luz que sigue a la hoja de la espada y se desvanece en ~0.15 s
class Trail {
  constructor(scene, color) {
    this.N = 14; this.life = 0.15; this.pts = []; this.color = color;
    const g = new THREE.BufferGeometry(), N = this.N;
    this.pos = new Float32Array(N * 2 * 3); this.col = new Float32Array(N * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.mesh.name = 'estela_espada'; scene.add(this.mesh);
  }
  push(a, b, k, t) {   // reutiliza los puntos que caducan en vez de crear vectores nuevos en cada cuadro
    const P = this.pts.length >= this.N ? this.pts.pop() : (this.free && this.free.pop()) || { a: new THREE.Vector3(), b: new THREE.Vector3() };
    P.a.copy(a); P.b.copy(b); P.k = k; P.t = t; this.pts.unshift(P);
  }
  clear() { (this.free || (this.free = [])).push(...this.pts); this.pts.length = 0; this.mesh.geometry.setDrawRange(0, 0); this.mesh.visible = false; }
  update(t) {
    while (this.pts.length && t - this.pts[this.pts.length - 1].t > this.life) (this.free || (this.free = [])).push(this.pts.pop());
    const n = this.pts.length, g = this.mesh.geometry; this.mesh.visible = n >= 2; if (n < 2) { g.setDrawRange(0, 0); return; }
    const c = this.color;
    for (let i = 0; i < n; i++) {
      const P = this.pts[i], f = P.k * Math.max(0, 1 - (t - P.t) / this.life) * (1 - i / this.N), j = i * 6;
      this.pos[j] = P.a.x; this.pos[j + 1] = P.a.y; this.pos[j + 2] = P.a.z; this.pos[j + 3] = P.b.x; this.pos[j + 4] = P.b.y; this.pos[j + 5] = P.b.z;
      this.col[j] = c[0] * f * 0.35; this.col[j + 1] = c[1] * f * 0.35; this.col[j + 2] = c[2] * f * 0.35; this.col[j + 3] = (c[0] * 0.5 + 0.5) * f; this.col[j + 4] = (c[1] * 0.5 + 0.5) * f; this.col[j + 5] = (c[2] * 0.5 + 0.5) * f;
    }
    g.attributes.position.addUpdateRange(0, n * 6); g.attributes.position.needsUpdate = true; g.attributes.color.addUpdateRange(0, n * 6); g.attributes.color.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 6);
  }
}

// Guante simple: aparece en lugar del arma cuando la mano agarra un objeto (VR)
function gloveGeometry() {
  const P = [];
  const add = (geo, pal, x, y, z) => { geo = geo.clone(); geo.translate(x, y, z); TX.paint(geo, pal); const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); P.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(box(0.075, 0.04, 0.1), 'metalDark', 0, 0, 0); add(box(0.08, 0.012, 0.09), 'metalMid', 0, 0.022, 0);
  for (let i = 0; i < 4; i++) add(box(0.016, 0.02, 0.07), 'metalMid', -0.027 + i * 0.018, -0.002, -0.085);
  add(box(0.02, 0.02, 0.06), 'metalMid', 0.045, 0, -0.03); add(new THREE.TorusGeometry(0.04, 0.006, 6, 16), 'neon', 0, 0, 0.06);
  return mergeGeometries(P, false);
}

// APARIENCIA: colores de las armas y de los guantes; cada uno (menos el primero) se desbloquea con un logro
export const SKINS_W = [
  { id: 'std', name: 'ESTÁNDAR', tint: [1, 1, 1] },
  { id: 'sigilo', name: 'SIGILO', tint: [0.4, 0.44, 0.52], need: 'k100' },
  { id: 'jade', name: 'JADE', tint: [0.62, 1.15, 0.78], need: 'shotgun' },
  { id: 'magma', name: 'MAGMA', tint: [1.3, 0.58, 0.42], need: 'titan' },
  { id: 'cromo', name: 'CROMO', tint: [1.38, 1.4, 1.48], need: 'mechanic' },
  { id: 'oro', name: 'ORO', tint: [1.4, 1.08, 0.42], need: 'win' },
  { id: 'c7', name: 'CENTRAL C7', tint: [0.5, 1.05, 1.42], need: 'histfin' },
  // 5.4
  { id: 'bronce', name: 'BRONCE', tint: [1.28, 0.84, 0.55], need: 'dorado' },
  { id: 'neon', name: 'NEÓN', tint: [1.45, 0.55, 1.18], need: 'hacker' },
  { id: 'fantasma', name: 'FANTASMA', tint: [0.78, 0.74, 1.45], need: 'hist8' },
];
// guantes: color de cada mano (mira láser, destello del disparo, medidor de calor) y tinte del guante
export const SKINS_G = [
  { id: 'clasico', name: 'CLÁSICO', c: [[1.0, 0.36, 0.85], [0.3, 0.92, 1.0]], tint: [1, 1, 1] },
  { id: 'fuego', name: 'FUEGO', c: [[1.0, 0.42, 0.12], [1.0, 0.82, 0.2]], tint: [1.25, 0.7, 0.5], need: 'combo5' },
  { id: 'toxico', name: 'TÓXICO', c: [[0.55, 1.0, 0.25], [0.2, 1.0, 0.7]], tint: [0.7, 1.15, 0.7], need: 'elites' },
  { id: 'hielo', name: 'HIELO', c: [[0.55, 0.8, 1.0], [0.88, 0.96, 1.0]], tint: [0.85, 1.0, 1.3], need: 'k1000' },
  { id: 'real', name: 'REAL', c: [[1.0, 0.8, 0.25], [0.72, 0.42, 1.0]], tint: [1.3, 1.05, 0.55], need: 'allbosses' },
  // 5.4
  { id: 'espejo', name: 'ESPEJO', c: [[0.86, 0.95, 1.0], [0.55, 0.85, 1.0]], tint: [1.25, 1.3, 1.4], need: 'espejo' },
  { id: 'sobrecarga', name: 'SOBRECARGA', c: [[1.0, 0.3, 0.72], [1.0, 0.86, 0.3]], tint: [1.3, 0.75, 1.0], need: 'minis' },
];

export class Weapons {
  constructor(G) {
    this.G = G; const geos = weaponGeometries(), ggeo = gloveGeometry(); this.geos = geos; this.ggeo = ggeo;
    this.wMat = G.world.palMat.clone(); this.gMat = G.world.palMat.clone();                        // materiales propios para poder teñirlos (apariencia)
    this.rim = { value: new THREE.Color(0.16, 0.22, 0.34) }; addRim(this.wMat, this.rim, 'armas', 0.45); addRim(this.gMat, this.rim, 'guantes', 0.45);   // 5.2: contorno para que las armas se lean de noche
    this.w = [0, 1].map((i) => {
      const group = new THREE.Group(), meshes = {};
      for (const id of WIDS) { const m = new THREE.Mesh(geos[id], this.wMat); m.castShadow = false; m.visible = id === 'pistol'; group.add(m); meshes[id] = m; }
      const glove = new THREE.Mesh(ggeo, this.gMat); glove.visible = false;
      const c = COLORS[i].slice();
      const heatMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false, fog: false });
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.13), heatMat); gauge.position.set(0, 0.096, -0.05); group.add(gauge);
      const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.034, -0.26); group.add(muzzle);
      // hoja de la espada: núcleo blanco y halo del color del arma (crecen con la mejora de alcance)
      const sc = WBY.sword.color, bladeGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5);
      const core = new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.86, 0.9), toneMapped: false, fog: false }));
      const halo = new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(sc[0], sc[1], sc[2]), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      core.scale.set(0.012, 0.026, BLADE_L); halo.scale.set(0.042, 0.07, BLADE_L + 0.02); for (const b of [core, halo]) { b.position.set(0, BLADE_Y, BLADE_Z); b.castShadow = false; meshes.sword.add(b); }
      // cuerda y flecha del arco
      const bc = WBY.bow.color, sGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, TIP_Y, NOCK_Z), new THREE.Vector3(0, 0, NOCK_Z), new THREE.Vector3(0, -TIP_Y, NOCK_Z)]);
      const string = new THREE.Line(sGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.85, 0.75, 1), toneMapped: false, fog: false })); string.frustumCulled = false; meshes.bow.add(string);
      const arrow = new THREE.Group(), shaft = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.78).translate(0, 0, -0.39), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 1), toneMapped: false, fog: false }));
      const aglow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.8).translate(0, 0, -0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(bc[0], bc[1], bc[2]), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      arrow.add(shaft, aglow); arrow.visible = false; meshes.bow.add(arrow);
      return { i, group, meshes, glove, gauge, heatMat, muzzle, heat: 0, lock: 0, cd: 0, venting: 0, recoil: 0, glow: 0, color: c, wid: 'pistol', burst: 0, burstT: 0, ray: 0, rayHits: [], rayEnd: new THREE.Vector3(), shots: 0,
        blade: [core, halo], tipPrev: new THREE.Vector3(), basePrev: new THREE.Vector3(), tipSp: 0, swingOn: false, swingHit: false, swHit: new Map(), waveCd: 0, swing: 0, swingDir: 1, string, arrow, draw: null, drawing: false, trail: new Trail(G.scene, sc) };
    });
    this.alt = 1; this.ventCd = 0;
    G.camera.add(this.w[0].group, this.w[1].group);
    // FUNDAS EN EL CUERPO (VR): cadera izquierda, cadera derecha y espalda (sobre el hombro). Se ve un "fantasma" del arma guardada.
    this.hol = ['hipL', 'hipR', 'back'].map((key) => {
      const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.85, 1), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, fog: false }), ghosts = {};
      for (const id of WIDS) { const m = new THREE.Mesh(geos[id], mat); m.visible = false; m.rotation.x = key === 'back' ? HALF : -HALF; if (id === 'bow') m.rotation.set(0, HALF, 0); g.add(m); ghosts[id] = m; }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 6, 24), mat); ring.rotation.x = key === 'back' ? 0 : HALF; g.add(ring);
      g.visible = false; g.name = 'funda_' + key; G.scene.add(g);
      return { key, g, mat, ghosts, ring, id: null, pos: new THREE.Vector3(), near: [false, false], r: key === 'back' ? 0.25 : 0.2 };
    });
    this.holBlock = [false, false];
    this.base = [new THREE.Vector3(-0.21, -0.2, -0.47), new THREE.Vector3(0.21, -0.2, -0.47)];
    this.mount(false);
    this.resetUpgrades();
  }

  resetUpgrades() {
    this.dmgMult = 1; this.coolMult = 1; this.rateMult = 1; this.pierce = 0; this.explosive = 0; this.ventCd = 0;
    this.unlocked = new Set(['pistol']); this.ammo = {}; this.lv = {}; for (const W of WEAPONS) { this.ammo[W.id] = 0; this.lv[W.id] = { dmg: 0, rate: 0, speed: 0, pierce: 0, special: 0 }; }
    for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; w.burst = 0; w.ray = 0; w.shots = 0; this.endDraw(w); w.swing = 0; w.swHit.clear(); w.trail.clear(); this.setWeapon(w, 'pistol'); }
    if (this.hol) for (const h of this.hol) h.id = null;
  }
  // copia para "continuar desde la oleada"
  snapshot() { return { unlocked: [...this.unlocked], ammo: { ...this.ammo }, lv: JSON.parse(JSON.stringify(this.lv)), sel: this.w.map((w) => w.wid), hol: this.hol.map((h) => h.id) }; }
  restore(s) { if (!s) return; this.unlocked = new Set(s.unlocked); Object.assign(this.ammo, s.ammo); this.lv = JSON.parse(JSON.stringify(s.lv)); this.w.forEach((w, i) => this.setWeapon(w, this.usable(s.sel[i]) ? s.sel[i] : 'pistol')); if (s.hol) this.hol.forEach((h, i) => { h.id = s.hol[i] && this.unlocked.has(s.hol[i]) ? s.hol[i] : null; }); }
  // Refrigerante recogido: enfría las dos armas al instante
  coolDown() { for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; } this.ventCd = 0; this.G.ui.toast('ARMAS REFRIGERADAS', 0.8); }

  /* ───── armas: desbloqueo, selección, munición ───── */
  unlock(id, quiet = false, mute = false) {
    const G = this.G, W = WBY[id]; if (!W || this.unlocked.has(id)) return false;
    if (G.mods && G.mods.has('shotgun') && id !== 'shotgun') return false;                                     // modificador SOLO ESCOPETA
    this.unlocked.add(id); this.ammo[id] = Math.min(W.ammoMax || 0, (this.ammo[id] || 0) + (W.ammoStart || 0)); this.autoHolster(id);
    if (!quiet) {
      G.ui.toast('NUEVA ARMA', 2.4, W.name); G.audio.play('equip', { vol: 1 }); if (G.voice && !mute) G.voice.say('Nueva arma: ' + W.name.toLowerCase()); G.input.pattern(-1, [[0.5, 60, 0], [0.8, 90, 140]]);
      const vr = G.renderer.xr.isPresenting; G.ui.hint(W.name + ': ' + W.desc + (vr ? ' · Clic en la palanca o toca la muñeca para cambiar' : G.touch ? ' · Tócala en la barra de abajo' : ' · Tecla ' + ((WIDS.indexOf(id) + 1) % 10) + ' o rueda del ratón'), 7);
      this.w.forEach((w) => { if (!vr || w.i === (G.settings.lefty ? 0 : 1)) this.setWeapon(w, id); });
    }
    if (this.unlocked.size === WEAPONS.length) G.progress.onUnlockAll();
    return true;
  }
  // un arma nueva ocupa una funda libre: la espada en la cadera de la mano libre, el arco en la espalda y las demás en la otra cadera
  autoHolster(id) {
    if (!this.hol) return; const lefty = this.G.settings.lefty, off = lefty ? 'hipR' : 'hipL', dom = lefty ? 'hipL' : 'hipR', H = (k) => this.hol.find((h) => h.key === k);
    const order = id === 'sword' ? [off, dom] : id === 'bow' ? ['back', off, dom] : [dom, off];                    // la espalda se reserva para el arco
    for (const k of order) { const h = H(k); if (!h.id) { h.id = id; return; } }
  }
  unlockUpTo(n) { for (const W of WEAPONS) if (W.unlock <= n) { this.unlock(W.id, true); this.ammo[W.id] = W.ammoMax || 0; } }
  usable(id) { return this.unlocked.has(id) && (!(WBY[id] && WBY[id].ammoMax) || this.ammo[id] > 0); }
  // apariencia elegida (si todavía está bloqueada se usa la primera)
  skinsFor(ach) { return [...SKINS_W.map((s) => s.need === ach && 'armas ' + s.name), ...SKINS_G.map((s) => s.need === ach && 'guantes ' + s.name)].filter(Boolean); }
  skinOk(s) { return !s.need || !!(this.G.progress && this.G.progress.got[s.need]); }
  skins() { const S = this.G.settings || {}, w = SKINS_W.find((s) => s.id === S.skinW), g = SKINS_G.find((s) => s.id === S.skinG); return { w: w && this.skinOk(w) ? w : SKINS_W[0], g: g && this.skinOk(g) ? g : SKINS_G[0] }; }
  applySkin() {
    const { w, g } = this.skins(); this.wMat.color.setRGB(...w.tint); this.gMat.color.setRGB(...g.tint);
    this.w.forEach((h, i) => { h.color[0] = g.c[i][0]; h.color[1] = g.c[i][1]; h.color[2] = g.c[i][2]; h.heatMat.color.setRGB(...g.c[i]); });
  }
  // modelo para ver la apariencia en el menú: pistola en medio y un guante a cada lado con el color de su mano
  previewModel() {
    const g = new THREE.Group(), gun = new THREE.Mesh(this.geos.pistol, this.wMat); gun.rotation.y = Math.PI / 2; gun.scale.setScalar(2.2); g.add(gun);
    this.w.forEach((h, i) => {
      const gl = new THREE.Mesh(this.ggeo, this.gMat); gl.scale.setScalar(2.4); gl.position.set(i ? 0.42 : -0.42, -0.05, 0.1); gl.rotation.set(-0.5, i ? -0.5 : 0.5, 0); g.add(gl);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(...h.color), toneMapped: false })); ring.position.copy(gl.position); ring.rotation.x = Math.PI / 2; g.add(ring);
    });
    return g;
  }
  setWeapon(w, id) {
    if (w.wid === 'bow' && id !== 'bow') this.endDraw(w); if (id !== 'sword') w.trail.clear();
    w.wid = id; for (const k in w.meshes) w.meshes[k].visible = k === id; const W = WBY[id]; w.muzzle.position.set(...W.muzzle); w.burst = 0; w.ray = 0; w.cd = Math.max(w.cd, 0.12); w.gauge.visible = !!W.heat; w.swingOn = false; w.tipSp = 0; w.fresh = true;
  }
  select(i, id) {
    const G = this.G; if (!this.usable(id)) { if (this.unlocked.has(id)) { G.audio.play('lock'); G.ui.toast('SIN MUNICIÓN', 0.8, WBY[id].name); } return false; }
    const ws = i < 0 ? this.w : [this.w[i]]; let ch = false; for (const w of ws) if (w.wid !== id) { this.setWeapon(w, id); ch = true; }
    if (ch) { G.audio.play('equip', { vol: 0.6 }); G.input.feel(i, 'equip'); } return ch;
  }
  cycle(i, dir = 1) {
    const cur = this.w[i < 0 ? 1 : i].wid; let k = WIDS.indexOf(cur);
    for (let n = 0; n < WIDS.length; n++) { k = (k + dir + WIDS.length) % WIDS.length; if (this.usable(WIDS[k])) return this.select(i, WIDS[k]); }
    return false;
  }
  addAmmo(id, n) { const W = WBY[id]; if (!W || !W.ammoMax) return 0; const a = this.ammo[id]; this.ammo[id] = Math.min(W.ammoMax, a + n); return this.ammo[id] - a; }
  // caja de munición: rellena las armas especiales desbloqueadas
  hasAmmoWeapons() { for (const id of this.unlocked) if (WBY[id] && WBY[id].ammoMax) return true; return false; }
  ammoBox() { let got = 0; for (const W of WEAPONS) if (W.ammoMax && this.unlocked.has(W.id)) got += this.addAmmo(W.id, W.ammoBox); return got; }

  /* ───── mejoras del taller ───── */
  level(id, k) { return this.lv[id] ? this.lv[id][k] : 0; }
  cost(id, k) { const l = this.level(id, k); return l >= 5 ? Infinity : COSTS[l]; }
  minCost() { let m = Infinity; for (const id of this.unlocked) for (const k of WORKSHOP) m = Math.min(m, this.cost(id, k)); return m; }
  buy(id, k) { const G = this.G, c = this.cost(id, k); if (!(G.scrap >= c)) return false; G.scrap -= c; this.lv[id][k]++; G.progress.onWorkshop(this.lv[id][k]); return true; }
  // valores con las mejoras (del taller y de las cartas)
  stat(id) {
    const W = WBY[id], L = this.lv[id];
    return { dmg: W.dmg * this.dmgMult * (1 + 0.15 * L.dmg), rate: W.rate / this.rateMult / (1 + 0.1 * L.rate), speed: (W.speed || 0) * (1 + 0.15 * L.speed), range: (W.range || CFG.RANGE) * (id === 'ray' ? 1 + 0.15 * L.speed : id === 'flamer' ? 1 + 0.12 * L.speed : 1),
      pierce: this.pierce + (id === 'launcher' || id === 'ray' || id === 'sword' || id === 'flamer' ? 0 : id === 'disc' ? Math.floor(L.dmg / 3) : L.pierce), bounce: id === 'disc' ? W.bounce + L.pierce : 0, cone: (W.cone || 0) * (1 + 0.12 * L.pierce), reach: id === 'sword' ? 1 + 0.1 * L.speed : 1, reflect: id === 'sword' ? 1 + 0.4 * L.pierce : 1, radius: (W.radius || 0) * (1 + 0.1 * L.pierce), chain: (W.chain || 0) + (id === 'ray' ? L.pierce : 0), sp: L.special };
  }

  /* En VR las armas cuelgan de los controles; en PC, de la cámara */
  mount(vr) {
    const G = this.G; this.vr = vr;
    for (const w of this.w) {
      w.group.parent && w.group.parent.remove(w.group); w.glove.parent && w.glove.parent.remove(w.glove); w.glove.visible = false;
      if (!vr) { G.camera.add(w.group); w.group.position.copy(this.base[w.i]); w.group.rotation.set(0.02, w.i ? 0.03 : -0.03, 0); w.group.visible = true; }
    }
    if (vr) this.attachVR();
  }
  mountAR() {                                                                    // realidad aumentada en el teléfono: el arma va pegada a la cámara (como en el teléfono normal)
    const G = this.G; this.vr = true;
    for (const w of this.w) { w.group.parent && w.group.parent.remove(w.group); w.glove.parent && w.glove.parent.remove(w.glove); w.glove.visible = false;
      if (w.i === 1) { G.camera.add(w.group); w.group.position.copy(this.base[1]); w.group.rotation.set(0.02, 0.03, 0); w.group.visible = true; } else w.group.visible = false; }
  }
  attachVR() {
    const G = this.G, inp = G.input;
    for (const w of this.w) {
      const o = inp.map[w.i === 0 ? 'left' : 'right']; w.group.parent && w.group.parent.remove(w.group); w.glove.parent && w.glove.parent.remove(w.glove);
      if (o >= 0) { inp.ctrl[o].add(w.group, w.glove); w.group.position.set(...CFG.VR_GUN_OFFSET); w.group.rotation.set(CFG.VR_GUN_TILT, 0, 0); w.group.visible = true; w.glove.position.set(0, -0.025, 0.07); } else w.group.visible = false;
    }
  }

  vent() {
    const G = this.G; if (this.ventCd > 0) { return false; }
    this.ventCd = 2.6; for (const w of this.w) { w.venting = 0.65; w.lock = 0; w.burst = 0; }
    G.audio.play('vent'); G.input.hapticBoth(0.3, 120); G.ui.toast('VENTILANDO', 0.7); return true;
  }

  update(dt, rdt, s) {
    const G = this.G, vr = G.renderer.xr.isPresenting;
    if (vr !== this.vr) this.mount(vr); else if (vr && !G.arPhone) this.attachVR_ifChanged();
    this.ventCd = Math.max(0, this.ventCd - dt);
    if (G.mods && G.mods.has('shotgun')) this.ammo.shotgun = WBY.shotgun.ammoMax;                              // SOLO ESCOPETA: munición sin fin
    if (s.vent) this.vent();
    const active = G.state === 'playing' && G.player.alive;
    // cambio de arma: PC (teclas 1–9 / rueda: las dos manos) · VR (clic en la palanca de cada mano)
    if (active) {
      if (!vr) { if (s.weapon >= 0) this.select(-1, WIDS[s.weapon]); if (s.cycle[1]) this.cycle(-1, s.cycle[1]); }
      else for (let i = 0; i < 2; i++) if (s.cycle[i]) this.cycle(i, 1);
    }
    for (const w of this.w) {
      w.cd -= dt; w.lock -= dt; w.recoil = Math.max(0, w.recoil - dt * 7); w.glow = Math.max(0, w.glow - dt * 6); w.ray = Math.max(0, w.ray - dt);
      if (w.venting > 0) { w.venting -= dt; w.heat = Math.max(0, w.heat - dt * 160); }
      else { w.heat = Math.max(0, w.heat - CFG.HEAT_COOL * this.coolMult * dt * (w.lock > 0 ? 0.7 : 1)); }
      if (WBY[w.wid].ammoMax && this.ammo[w.wid] <= 0 && w.burst <= 0) { this.setWeapon(w, 'pistol'); if (active) { G.ui.toast('SIN MUNICIÓN', 0.9, 'Busca cajas de munición'); G.audio.play('lock'); } }
      // medidor de calor: color y longitud
      const k = clamp(w.heat / 100, 0, 1); w.gauge.scale.z = 0.08 + 0.92 * k; w.gauge.position.z = 0.015 - 0.065 * w.gauge.scale.z;
      w.heatMat.color.setRGB(w.color[0] * (1 - k) + k * 1.0, w.color[1] * (1 - k) + k * 0.25, w.color[2] * (1 - k) + k * 0.12);
      if (w.lock > 0) w.heatMat.color.setRGB(1, 0.1 + 0.6 * (Math.sin(G.rtime * 30) > 0), 0.05);
      // retroceso (más fuerte en escopeta y granadas)
      const kick = w.wid === 'shotgun' || w.wid === 'launcher' ? 1.8 : 1;
      if (!vr) { w.group.position.copy(this.base[w.i]); w.group.position.z += w.recoil * 0.05 * kick; w.group.position.y += w.recoil * 0.012 * kick + Math.sin(G.player.bob * 2.0 + w.i) * 0.003 * (Math.hypot(G.player.vel.x, G.player.vel.z) / CFG.WALK); w.group.rotation.set(0.02 + w.recoil * 0.12 * kick, w.i ? 0.03 : -0.03, 0); this.posePC(w, dt); }
      else { w.group.rotation.x = CFG.VR_GUN_TILT + w.recoil * 0.1 * kick; w.group.position.z = CFG.VR_GUN_OFFSET[2] + w.recoil * 0.025 * kick; w.meshes.bow.scale.setScalar(1); w.meshes.sword.rotation.set(0, 0, 0); }
      // si la mano está agarrando un objeto, oculta el arma
      const h = G.physics.hands[w.i]; const grabbing = !!(h.prop || h.pulling);
      const Hn = G.input.hands[w.i], held = Hn.present && !Hn.isHand;                             // con las manos (sin control) no se dibuja el arma
      w.group.visible = vr ? (held && !grabbing && !w.drawing) : (G.state !== 'menu' && !(G.story && G.story.inCut()) && !(w.i === 1 && grabbing) && !(w.i === 0 && this.w[1].wid === 'bow'));   // 5.2: en las escenas de historia no se ven las pistolas
      w.glove.visible = vr && held && (grabbing || w.drawing);
      if (w.wid === 'sword') { const L = BLADE_L * this.stat('sword').reach, on = w.group.visible && w.lock <= 0; w.blade[0].scale.z = L; w.blade[1].scale.z = L + 0.02; w.blade[1].material.opacity = 0.32 + 0.1 * Math.sin(G.rtime * 40 + w.i) + Math.min(0.3, w.tipSp * 0.03); for (const b of w.blade) b.visible = on; }
      // ráfaga del rifle en curso (sigue aunque se suelte el gatillo) y rayo visible
      if (w.burst > 0 && active) { w.burstT -= dt; if (w.burstT <= 0) this.rifleShot(w); }
    }
    // mira láser (solo en VR)
    for (const w of this.w) {
      if (vr && active && w.group.visible && w.wid === 'bow' && w.draw) { this.bowRay(w, _o, _d); G.bolts.sight(w.i, _o, _d, WBY.bow.color, 0.35 + 0.65 * w.draw.p); }
      else if (vr && active && w.group.visible && w.wid !== 'sword' && w.wid !== 'bow') { this.aim(w.i, _o, _d); G.bolts.sight(w.i, _o, _d, w.lock > 0 ? [1, 0.2, 0.15] : (WBY[w.wid].color || w.color), w.venting > 0 ? 0.2 : 1); } else G.bolts.hideSight(w.i);
    }
    { const o = G.player.overT > 0 ? 0.6 + 0.4 * Math.sin(G.rtime * 10) : 0; this.rim.value.setRGB(0.16 + o * 0.7, 0.22 - o * 0.1, 0.34 + o * 0.15); }   // 5.4: armas en rosa durante la SOBRECARGA
    if (active) G.player.drawTeleport();
    if (active) for (const w of this.w) if (w.wid === 'launcher' && w.group.visible && w.lock <= 0 && this.ammo.launcher > 0) this.grenadeArc(w);   // 5.3: arco de la granada
    // espada: la hoja se revisa cada cuadro (corta y desvía aunque no se apriete nada)
    for (const w of this.w) { if (w.wid === 'sword' && w.group.visible && active) this.swordTick(w, rdt, vr); else { w.swingOn = false; w.tipSp = 0; w.fresh = true; } w.trail.update(G.rtime); w.waveCd -= rdt; }
    if (!active) { for (const w of this.w) this.endDraw(w); return; }
    // arco: tensar con la otra mano (VR) o manteniendo el gatillo (PC / teléfono)
    if (vr) for (const w of this.w) { if (w.wid === 'bow' && w.group.visible) this.bowVR(w, s); else this.endDraw(w); }
    else { this.endDraw(this.w[0]); if (this.w[1].wid === 'bow') this.bowPC(this.w[1], s, dt); else this.endDraw(this.w[1]); }
    // disparo
    if (vr) { for (let i = 0; i < 2; i++) if (s.fire[i] && !this.w[i].drawing && !this.w[i].justDrew) this.tryFire(i, s.firePressed[i]); for (const w of this.w) if (!s.fire[w.i]) w.justDrew = false; }
    else if (s.fire[1] && this.w[1].wid !== 'bow') { const first = s.firePressed[1]; const i = this.alt; if (this.tryFire(i, first)) this.alt = 1 - i; else if (this.w[1 - i].cd <= 0 && this.w[1 - i].lock <= 0 && this.w[1 - i].burst <= 0) { if (this.tryFire(1 - i, first)) this.alt = i; } }
    for (const w of this.w) if (w.ray > 0) this.drawRay(w);                                          // arco eléctrico mientras dura el disparo del rayo
  }
  attachVR_ifChanged() { const G = this.G, inp = G.input; const key = inp.map.left + ',' + inp.map.right; if (key !== this._key) { this._key = key; this.attachVR(); } }

  /* origen/dirección de disparo de cada mano */
  aim(i, o, d) {
    const G = this.G, vr = G.renderer.xr.isPresenting, w = this.w[i];
    w.muzzle.getWorldPosition(_m);
    if (vr) { const H = G.input.hands[i]; o.copy(_m); d.copy(G.twoHandDir && G.twoHandI === i ? G.twoHandDir : H.dir); }   // rifle a dos manos: apunta de una mano a la otra
    else { G.camera.getWorldPosition(o); G.camera.getWorldDirection(d); }   // PC: dispara desde la cámara hacia el centro de la mira (precisión de FPS); el trazador sale del arma
    return _m;
  }
  spread(d, s) { d.x += R.range(-1, 1) * s; d.y += R.range(-1, 1) * s; d.z += R.range(-1, 1) * s; return d.normalize(); }
  heatUp(w, amount) {
    const G = this.G; w.heat += amount * (G.player.overT > 0 ? 0.6 : 1);   // 5.4: con SOBRECARGA se calienta menos
    if (w.heat >= 100) { w.heat = 100; w.lock = CFG.HEAT_LOCK * G.perks.lockMult; w.burst = 0; w.ray = 0; G.abilities.onOverheat(); G.audio.play('overheat'); G.input.haptic(w.i, 0.7, 150); G.ui.toast('SOBRECALENTADO', 0.8); G.fx.puff(w.muzzle.getWorldPosition(_e), 0.5, 0.9, [0.5, 0.52, 0.56], 1.2); }
  }

  tryFire(i, pressed) {
    const G = this.G, w = this.w[i];
    if (w.venting > 0) return false;
    if (w.lock > 0) { if (pressed) { G.audio.play('lock'); G.input.haptic(i, 0.15, 25); } return false; }
    if (w.cd > 0 || w.burst > 0) return false;
    const id = w.wid, S = this.stat(id); w.cd = S.rate;
    if (id === 'shotgun') return this.shotgun(w, S);
    if (id === 'rifle') { if (this.ammo.rifle <= 0) return false; w.burst = 3 + (S.sp >= 1) + (S.sp >= 3) + (S.sp >= 5); w.burstT = 0; this.rifleShot(w); return true; }
    if (id === 'launcher') return this.launcher(w, S);
    if (id === 'ray') return this.rayShot(w, S);
    if (id === 'disc') return this.discShot(w, S);
    if (id === 'sniper') return this.sniperShot(w, S);
    if (id === 'flamer') return this.flamer(w, S);
    if (id === 'sword') { if (G.renderer.xr.isPresenting) { w.cd = 0; return false; } return this.swordSwing(w, S); }
    if (id === 'bow') { w.cd = 0; if (pressed && G.renderer.xr.isPresenting && !this._bowHint) { this._bowHint = 1; G.ui.hint('ARCO: acerca la otra mano a la cuerda, aprieta su gatillo y jala hacia atrás. Suelta para disparar.', 6); } return false; }
    return this.pistol(w, S);
  }
  /* ───── FUNDAS (VR) ─────
     Lleva la mano a la cadera o detrás del hombro y aprieta el botón de agarre: sacas el arma guardada y la que tenías
     se queda en la funda. Con la funda vacía, guardas el arma y la mano vuelve a la pistola. Se llama antes que las manos
     físicas para que ese mismo agarre no tome un objeto. */
  holsters(s, playing, vr) {
    const G = this.G, on = vr && playing && G.settings.holsters !== false && G.player.alive;
    for (const h of this.hol) h.g.visible = false;
    if (!on) { this.holBlock[0] = this.holBlock[1] = false; return; }
    G.camera.getWorldPosition(_c); G.camera.getWorldDirection(_d); _d.y = 0; if (_d.lengthSq() < 1e-6) _d.set(0, 0, -1); _d.normalize();
    const rx = -_d.z, rz = _d.x, yaw = Math.atan2(-_d.x, -_d.z), hipY = Math.max(0.45, _c.y - 0.62);
    for (const h of this.hol) {
      if (h.key === 'back') h.pos.set(_c.x - _d.x * 0.16, _c.y - 0.1, _c.z - _d.z * 0.16);
      else { const sg = h.key === 'hipR' ? 1 : -1; h.pos.set(_c.x + rx * 0.2 * sg + _d.x * 0.03, hipY, _c.z + rz * 0.2 * sg + _d.z * 0.03); }
      h.g.position.copy(h.pos); h.g.rotation.set(0, yaw, 0);
    }
    for (let i = 0; i < 2; i++) {
      const H = G.input.hands[i], w = this.w[i], ph = G.physics.hands[i];
      if (this.holBlock[i]) { if (s.grab[i]) { s.grab[i] = false; s.grabPressed[i] = false; } else this.holBlock[i] = false; }
      let best = null, bd = 1e9;
      if (H.present && !H.isHand && !ph.prop && !ph.pulling && !w.drawing) for (const h of this.hol) { const d = H.pos.distanceTo(h.pos); if (d < h.r && d < bd) { bd = d; best = h; } }
      for (const h of this.hol) { const was = h.near[i]; h.near[i] = h === best; if (h.near[i] && !was) G.input.haptic(i, 0.18, 18); }
      if (best && s.grabPressed[i]) { s.grab[i] = false; s.grabPressed[i] = false; this.holBlock[i] = true; this.useHolster(i, best); }
    }
    // fantasma del arma guardada: se ve al acercar una mano
    for (const h of this.hol) {
      let k = 0; for (let i = 0; i < 2; i++) { const H = G.input.hands[i]; if (H.present && !H.isHand) k = Math.max(k, clamp(1 - (H.pos.distanceTo(h.pos) - h.r) / 0.3, 0, 1)); }
      if (k <= 0.02) continue; const hot = h.near[0] || h.near[1];
      h.g.visible = true; h.mat.opacity = hot ? 0.75 : 0.12 + 0.3 * k; h.mat.color.setRGB(hot ? 1 : 0.45, hot ? 0.95 : 0.85, hot ? 0.5 : 1);
      for (const id in h.ghosts) h.ghosts[id].visible = id === h.id; h.ring.visible = true; h.ring.scale.setScalar(hot ? 1.25 : 1);
    }
  }
  useHolster(i, h) {
    const G = this.G, w = this.w[i], cur = w.wid, st = h.id;
    if (st && st !== cur) {
      if (!this.usable(st)) { G.audio.play('lock'); G.ui.toast('SIN MUNICIÓN', 0.9, WBY[st].name); return; }
      this.setWeapon(w, st); h.id = cur === 'pistol' ? null : cur; G.ui.toast(WBY[st].short, 0.7, h.id ? 'Guardaste ' + WBY[h.id].short.toLowerCase() : '');
    } else if (!st && cur !== 'pistol') { h.id = cur; this.setWeapon(w, 'pistol'); G.ui.toast('ARMA GUARDADA', 0.7, WBY[cur].short); }
    else { G.input.haptic(i, 0.1, 15); return; }
    G.audio.play('equip', { vol: 0.8 }); G.input.pattern(i, [[0.45, 40, 0], [0.3, 30, 70]]);
  }

  /* ───── ESPADA DE ENERGÍA ───── */
  // posición de la hoja en el mundo: base (a) y punta (b)
  blade(w, a, b) { const m = w.meshes.sword, L = BLADE_L * this.stat('sword').reach; m.updateWorldMatrix(true, false); a.set(0, BLADE_Y, BLADE_Z); b.set(0, BLADE_Y, BLADE_Z - L); m.localToWorld(a); m.localToWorld(b); }
  // cada cuadro: velocidad de la punta, estela, golpes por movimiento (VR) y desvío de esferas (VR y PC)
  swordTick(w, rdt, vr) {
    const G = this.G, E = G.enemies, S = this.stat('sword'); this.blade(w, _a, _b);
    if (w.fresh || rdt <= 1e-4) { w.fresh = false; w.tipPrev.copy(_b); w.basePrev.copy(_a); w.tipSp = 0; return; }
    const sp = Math.min(40, _b.distanceTo(w.tipPrev) / rdt); w.tipSp += (sp - w.tipSp) * 0.5;
    const swinging = vr ? sp > 2.2 : w.swing > 0.05;
    if (swinging || (vr && sp > 1.3)) w.trail.push(_a, _b, vr ? clamp((sp - 1.3) / 4, 0.2, 1) : 1, G.rtime);
    if (vr && w.lock <= 0) {
      // inicio de un corte: cuenta como "disparo" para la precisión
      if (sp > 2.6 && !w.swingOn) { w.swingOn = true; w.swingHit = false; G.stats.shot('sword'); G.player.stats.shots++; G.audio.play('slash', { pos: _b, vol: clamp(sp / 7, 0.35, 1), pitch: clamp(0.8 + sp / 14, 0.85, 1.4) }); G.input.haptic(w.i, 0.18, 20); }
      else if (sp < 1.4) w.swingOn = false;
      if (sp > 2.2) {
        const mult = clamp(sp / 5, 0.6, 2.2);
        _t.copy(_b).sub(w.tipPrev).normalize();                                           // dirección del tajo
        for (const e of [...E.list]) {
          if (e.dead || !e.hittable || (e.spawnT && e.state === 'spawn') || (w.swHit.get(e) || 0) > G.rtime) continue;
          let best = null;
          for (let k = 0; k <= 2 && !best; k++) {                                         // barrido entre la hoja anterior y la actual
            _pa.lerpVectors(w.basePrev, _a, k / 2); _pb.lerpVectors(w.tipPrev, _b, k / 2);
            for (const sph of e.spheres()) if (sph.r > 0 && segDist(_pa, _pb, sph.c) < sph.r + 0.05 && (!best || sph.weak || sph.zone === 'head')) best = sph;
          }
          if (best) this.swordHit(w, e, best, S.dmg * mult, _t, sp);
        }
        // onda de corte (taller): un tajo muy rápido lanza energía hacia donde apunta la hoja
        if (S.sp > 0 && sp > 6 && w.waveCd <= 0) { w.waveCd = 0.7; _d.copy(_b).sub(_a).normalize(); this.slashWave(w, S, _a, _d, _b); }
      }
    }
    // esferas enemigas que tocan la hoja: se desvían (también con la hoja quieta)
    for (const o of E.orbs) {
      if (o.dead || o.reflected) continue;
      if (Math.min(segDist(_a, _b, o.pos), segDist(w.basePrev, w.tipPrev, o.pos)) < o.r + 0.12) { _d.copy(_b).sub(w.tipPrev); if (_d.lengthSq() < 1e-6) _d.copy(_b).sub(_a); this.deflect(w, o, S, null); }
    }
    w.tipPrev.copy(_b); w.basePrev.copy(_a);
  }
  swordHit(w, e, sph, dmg, dir, sp) {
    const G = this.G, E = G.enemies, p = sph.c.clone();
    w.swHit.set(e, G.rtime + 0.3 / Math.max(0.5, this.rateMult * (1 + 0.1 * this.lv.sword.rate)));
    if (!w.swingHit) { w.swingHit = true; G.stats.hit('sword'); G.player.stats.hits++; }
    E.damage(e, dmg, p, { kind: 'bullet', zone: sph.zone, mult: sph.mult, weak: sph.weak, part: sph.part, dir, hand: w.i, wid: 'sword', melee: true });
    if (!e.dead && e.type !== 'boss' && !e.stunImmune) e.stun = Math.max(e.stun || 0, 0.12 + Math.min(0.25, sp * 0.02));            // tambaleo
    const c = WBY.sword.color; G.fx.sparks(p, 12, { speed: 5, color: [1, 0.85, 0.9], dir: dir, spread: 0.9, life: 0.35, size: 0.05, grav: 6 }); G.fx.flare(p, 0.7, c, 0.1, 3);
    G.audio.play('saberHit', { pos: p, vol: 0.9 }); G.input.feel(w.i, 'swordHit', clamp(0.6 + sp * 0.07, 0.6, 1.2));
  }
  // PC / teléfono: un tajo en abanico frente a la cámara
  swordSwing(w, S) {
    const G = this.G, E = G.enemies, i = w.i; w.swing = 1; w.swingDir = -w.swingDir; w.swingHit = false; w.recoil = 0; G.stats.shot('sword'); G.player.stats.shots++;
    G.camera.getWorldPosition(_o); G.camera.getWorldDirection(_d);
    const reach = S.range * S.reach + 0.35, cosA = Math.cos(1.1);
    G.audio.play('slash', { pos: _o, vol: 0.9, pitch: 0.95 + Math.random() * 0.15 }); G.input.haptic(i, 0.3, 30);
    const hits = [];
    for (const e of E.list) {
      if (e.dead || !e.hittable || (e.spawnT && e.state === 'spawn')) continue;
      let best = null, bd = -2;
      for (const sph of e.spheres()) {
        if (sph.r <= 0) continue; _t.copy(sph.c).sub(_o); const dist = _t.length() - sph.r; if (dist > reach) continue;
        _t.normalize(); const dt = _t.dot(_d) + (sph.weak || sph.zone === 'head' ? 0.08 : 0); if ((dt < cosA && dist > 0.9) || dt < 0) continue;
        if (dt > bd) { bd = dt; best = sph; }
      }
      if (best) hits.push([e, best]);
    }
    for (const [e, sph] of hits) this.swordHit(w, e, sph, S.dmg * 1.3, _d, 6);
    for (const o of E.orbs) { if (o.dead || o.reflected) continue; _t.copy(o.pos).sub(_o); const dist = _t.length(); if (dist < reach + 0.9 && _t.normalize().dot(_d) > 0.35) this.deflect(w, o, S, _d); }
    if (S.sp > 0) { this.blade(w, _a, _b); this.slashWave(w, S, _o, _d, _b); }
    return true;
  }
  slashWave(w, S, o, d, muz) {
    const G = this.G, lv = S.sp, c = WBY.sword.color;
    G.bolts.fire(o, d, muz, c, w.i, 1, { wid: 'sword', speed: 42, range: 10 + 3 * lv, pierce: 1 + (lv >= 3) + (lv >= 5), dmg: S.dmg * (0.25 + 0.1 * lv), big: true, noAssist: true });
    G.fx.flare(muz, 0.5, c, 0.08, 3);
  }
  // desvía una esfera enemiga: vuelve hacia quien la lanzó (o al enemigo más cercano al frente) y le hace daño
  deflect(w, o, S, aimDir) {
    const G = this.G, E = G.enemies; G.camera.getWorldPosition(_c);
    let tgt = o.srcE && !o.srcE.dead && o.srcE.hittable ? o.srcE : null;
    if (!tgt) { const fwd = aimDir ? aimDir : _e.copy(o.pos).sub(_c).normalize(); tgt = E.nearest(o.pos, 45, (e) => e.hittable && !e.dead && e.center(_n).sub(o.pos).normalize().dot(fwd) > 0.3); }
    if (tgt) tgt.center(_n).sub(o.pos).normalize(); else if (aimDir) _n.copy(aimDir); else _n.copy(o.vel).negate().normalize();
    E.reflect(o, _n, Math.max(16, o.vel.length() * 1.35), Math.max(25, (o.dmg || 10) * 3) * S.reflect, w.i);
    G.audio.play('reflect', { pos: o.pos, vol: 0.9 }); G.input.haptic(w.i, 0.8, 45); G.fx.flare(o.pos, 1.0, WBY.sword.color, 0.12, 3); G.fx.ring(o.pos, 0.1, 0.9, WBY.sword.color, 0.2);
    G.score.add(15, o.pos, 'DESVÍO'); G.progress.onDeflect && G.progress.onDeflect();
  }
  // pose en PC: la espada en guardia y el tajo animado; el arco ladeado y tensado
  posePC(w, dt) {
    const sw = w.meshes.sword, bw = w.meshes.bow; w.swing = Math.max(0, w.swing - dt / 0.24);
    if (w.wid === 'sword') {
      const sd = w.i ? 1 : -1; let rx = 0.55, ry = 0.1 * sd, rz = -0.35 * sd;
      if (w.swing > 0) { const t = 1 - w.swing, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, a = (1.3 - 2.6 * e) * w.swingDir; rx = 0.55 - 1.25 * Math.sin(Math.PI * Math.min(1, t * 1.3)); ry = a * 0.9; rz = -a * 0.55; w.group.position.x -= a * 0.07; }
      sw.rotation.set(rx, ry, rz);
    } else sw.rotation.set(0, 0, 0);
    if (w.wid === 'bow') {
      const p = w.draw ? w.draw.p : 0; bw.scale.setScalar(0.62); bw.rotation.set(0, -0.08, -0.32); w.group.position.set(0.1 - 0.02 * p, -0.13, -0.58 + 0.05 * p);
      this.setString(w, _t.set(0, 0, NOCK_Z + 0.5 * p), p > 0.01);
    } else bw.scale.setScalar(1);
  }

  /* ───── ARCO DE ENERGÍA ───── */
  setString(w, mid, nocked) {
    const a = w.string.geometry.attributes.position; a.setXYZ(1, mid.x, mid.y, mid.z); a.needsUpdate = true;
    w.arrow.visible = nocked; if (!nocked) return;
    _e.set(0, 0, 0).sub(mid); const L = _e.length(); if (L < 1e-4) return; _e.divideScalar(L);
    w.arrow.position.copy(mid); w.arrow.quaternion.setFromUnitVectors(_z, _e);
  }
  // dirección de la flecha en VR: de la mano que jala hacia el puño del arco
  bowRay(w, o, d) { const H = this.G.input.hands[w.draw.by]; w.meshes.bow.updateWorldMatrix(true, false); w.meshes.bow.getWorldPosition(o); d.copy(o).sub(H.pos); if (d.lengthSq() < 1e-6) w.meshes.bow.getWorldDirection(d).negate(); d.normalize(); return o; }
  endDraw(w) {
    if (w.draw) { const o = this.w[w.draw.by]; if (o && o !== w) { o.drawing = false; o.justDrew = true; } w.draw = null; }
    if (w.string) this.setString(w, _t.set(0, 0, NOCK_Z), false);
  }
  bowVR(w, s) {
    const G = this.G, j = 1 - w.i, other = this.w[j], H = G.input.hands[j], bow = w.meshes.bow;
    bow.updateWorldMatrix(true, false);
    if (!w.draw) {
      if (!s.firePressed[j] || !H.present || other.drawing || (other.wid === 'bow' && other.draw) || w.cd > 0 || w.venting > 0) { this.setString(w, _t.set(0, 0, NOCK_Z), false); return; }
      _t.set(0, 0, NOCK_Z); bow.localToWorld(_t); if (H.pos.distanceTo(_t) > 0.32) return;
      w.draw = { by: j, p: 0, tick: 0 }; other.drawing = true; G.audio.play('bowDraw', { pos: _t, vol: 0.6 }); G.input.haptic(j, 0.25, 30);
    }
    if (!H.present || !s.fire[j]) { const p = w.draw.p; if (p > 0.12) { this.bowRay(w, _o, _d); this.fireArrow(w, p, _o, _d, _o.clone()); } this.endDraw(w); return; }
    // cuánto se jaló: distancia de la mano a la cuerda en reposo, hacia atrás
    _t.copy(H.pos); bow.worldToLocal(_t); const pull = Math.max(0, _t.z - NOCK_Z), p = clamp((pull - 0.04) / 0.5, 0, 1);
    const lim = Math.min(0.62, Math.hypot(_t.x, _t.y, _t.z - NOCK_Z)); if (lim > 0) { _e.set(_t.x, _t.y, _t.z - NOCK_Z).setLength(Math.min(lim, 0.62)); _t.set(_e.x * 0.5, _e.y * 0.5, NOCK_Z + Math.max(0, _e.z)); }
    this.setString(w, _t, true);
    const step = Math.floor(p * 6); if (step > w.draw.tick) { w.draw.tick = step; G.input.haptic(j, 0.12 + 0.1 * step, 18); G.input.haptic(w.i, 0.06 + 0.05 * step, 14); if (step % 2 === 0) G.audio.play('bowDraw', { vol: 0.35, pitch: 0.9 + 0.08 * step }); } else if (step < w.draw.tick) w.draw.tick = step;
    w.draw.p = p; if (p >= 1) G.input.haptic(j, 0.08, 10);
  }
  bowPC(w, s, dt) {
    const G = this.G;
    if (!w.draw) { if (!s.fire[1] || w.cd > 0 || w.venting > 0) return; w.draw = { by: w.i, p: 0, tick: 0 }; G.audio.play('bowDraw', { vol: 0.5 }); }
    if (s.fire[1]) { const T = 0.85 / (1 + 0.1 * this.lv.bow.rate) / this.rateMult; w.draw.p = Math.min(1, w.draw.p + dt / T); const step = Math.floor(w.draw.p * 4); if (step > w.draw.tick) { w.draw.tick = step; G.input.haptic(1, 0.15 + 0.1 * step, 20); } return; }
    const p = w.draw.p; w.draw = null;
    if (p > 0.12) { const muz = w.meshes.bow.getWorldPosition(new THREE.Vector3()); this.aim(1, _o, _d); this.fireArrow(w, p, _o, _d, muz); }
  }
  fireArrow(w, p, o, d, muz) {
    const G = this.G, W = WBY.bow, S = this.stat('bow'), full = p >= 0.95, n = 1 + (full ? (S.sp >= 1) + (S.sp >= 3) + (S.sp >= 5) : 0);
    w.cd = W.rate / this.rateMult; w.recoil = 0.6; G.player.stats.shots++; G.stats.shot('bow', n);
    G.audio.play('bowShot', { pos: muz, vol: 0.6 + 0.4 * p, pitch: 0.9 + 0.2 * p }); G.input.pattern(w.i, [[0.5 + 0.4 * p, 60, 0]]); if (G.renderer.xr.isPresenting) G.input.haptic(1 - w.i, 0.6 * p + 0.2, 50);
    G.fx.flare(muz, 0.3 + 0.4 * p, W.color, 0.08, 3);
    const hz = Math.hypot(d.x, d.z) || 1;
    for (let k = 0; k < n; k++) {
      const off = k === 0 ? 0 : (k % 2 ? 1 : -1) * 0.045 * Math.ceil(k / 2); _n.set(d.x - (d.z / hz) * off, d.y, d.z + (d.x / hz) * off).normalize();
      G.bolts.fire(o, _n, muz, W.color, w.i, 1, { wid: 'bow', arrow: true, speed: S.speed * (0.35 + 0.65 * p), range: S.range, grav: W.grav * (1.3 - 0.8 * p), pierce: S.pierce + (full ? 1 : 0), dmg: S.dmg * (0.2 + 0.8 * p) * (k ? 0.6 : 1), big: full, noAssist: k > 0 });
    }
  }

  muzzleFx(muz, c, size = 0.34) { const G = this.G; G.fx.flare(muz, size, c, 0.07, 3); G.fx.lightFlash(muz, c, 7, 0.07); }

  pistol(w, S) {
    const G = this.G, i = w.i; this.heatUp(w, CFG.HEAT_PER_SHOT); w.recoil = 1; w.glow = 1; G.player.stats.shots++; G.stats.shot('pistol', 1 + G.perks.multishot);
    const muz = this.aim(i, _o, _d).clone(); this.spread(_d, 0.0025 + (w.heat / 100) * 0.011);
    // disparo cargado (taller): cada N tiros
    w.shots++; const charged = S.sp > 0 && w.shots % Math.max(2, 7 - S.sp) === 0;
    G.audio.play(charged ? 'shootBig' : 'shoot', { pos: muz, vol: charged ? 0.8 : 0.85, pitch: i === 0 ? 0.9 : 1.0 }); G.input.feel(i, charged ? 'pistolCharged' : 'pistol');
    const c = w.color; this.muzzleFx(muz, c, charged ? 0.6 : 0.34);
    G.bolts.fire(_o, _d, muz, c, i, charged ? 2.5 : 1, { wid: 'pistol', speed: S.speed, pierce: S.pierce, dmg: S.dmg, big: charged, boom: charged ? 1.6 : 0, boomDmg: 12 + 8 * S.sp });
    for (let k = 1; k <= G.perks.multishot; k++) {                                       // cañón múltiple (carta): balas extra con poca dispersión
      const sgn = k % 2 ? 1 : -1, off = 0.03 * Math.ceil(k / 2) * sgn, hz = Math.hypot(_d.x, _d.z) || 1; _n.set(_d.x - (_d.z / hz) * off, _d.y + 0.004 * k, _d.z + (_d.x / hz) * off).normalize(); G.bolts.fire(_o, _n, muz, c, i, 0.6, { wid: 'pistol', speed: S.speed, pierce: S.pierce, dmg: S.dmg });
    }
    return true;
  }
  shotgun(w, S) {
    const G = this.G, i = w.i, W = WBY.shotgun; if (this.ammo.shotgun <= 0) return false; this.ammo.shotgun--;
    this.heatUp(w, W.heat); w.recoil = 1.4; w.glow = 1; const muz = this.aim(i, _o, _d).clone(), n = W.pellets + G.perks.multishot * 2; G.player.stats.shots++; G.stats.shot('shotgun', n);
    G.audio.play('shotgun', { pos: muz, vol: 1 }); G.input.feel(i, 'shotgun'); this.muzzleFx(muz, W.color, 0.45); G.fx.puff(muz, 0.35, 0.6, [0.45, 0.45, 0.5], 0.3);
    const up = Math.abs(_d.y) > 0.95 ? _c.set(1, 0, 0) : _c.set(0, 1, 0), rt = _t.crossVectors(_d, up).normalize(), u2 = _e.crossVectors(rt, _d).normalize();
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = W.spread * Math.sqrt(Math.random());
      _n.copy(_d).addScaledVector(rt, Math.cos(a) * r).addScaledVector(u2, Math.sin(a) * r).normalize();
      G.bolts.fire(_o, _n, muz, W.color, i, 1, { wid: 'shotgun', speed: S.speed, range: W.range, pierce: S.pierce, dmg: S.dmg, falloff: W.falloff, burn: S.sp * 0.2, noAssist: true, small: true });
    }
    return true;
  }
  rifleShot(w) {
    const G = this.G, i = w.i, W = WBY.rifle, S = this.stat('rifle'); if (this.ammo.rifle <= 0 || w.lock > 0 || w.venting > 0) { w.burst = 0; return; }
    this.ammo.rifle--; w.burst--; w.burstT = W.burstGap; this.heatUp(w, W.heat); w.recoil = 0.8; w.glow = 1; G.player.stats.shots++; G.stats.shot('rifle');
    const muz = this.aim(i, _o, _d).clone(); this.spread(_d, W.spread + (w.heat / 100) * 0.004);
    G.audio.play('rifle', { pos: muz, vol: 0.8, pitch: 1 + 0.05 * w.burst }); G.input.feel(i, 'rifle'); this.muzzleFx(muz, W.color, 0.3);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'rifle', speed: S.speed, range: S.range, pierce: S.pierce, dmg: S.dmg });
  }
  // 66 · RIFLE DE PRECISIÓN: un tiro lento, sin dispersión, que atraviesa a varios (con la mira, aún más preciso)
  sniperShot(w, S) {
    const G = this.G, i = w.i, W = WBY.sniper; if (this.ammo.sniper <= 0) { G.audio.play('lock'); return false; }
    this.ammo.sniper--; this.heatUp(w, W.heat); w.recoil = 1.6; w.glow = 1; G.player.stats.shots++; G.stats.shot('sniper');
    const muz = this.aim(i, _o, _d).clone(); if (!G.zoomFov && !G.renderer.xr.isPresenting) this.spread(_d, 0.004);
    G.audio.play('shootBig', { pos: muz, vol: 1, pitch: 0.55 }); G.input.feel(i, 'sniper'); this.muzzleFx(muz, W.color, 0.7); if (G.fx.shakeAmt !== undefined && !G.renderer.xr.isPresenting) G.fx.shakeAmt = Math.max(G.fx.shakeAmt, 0.05);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'sniper', speed: S.speed, range: S.range, pierce: S.pierce + 2, dmg: S.dmg, big: true, boom: S.sp ? 0.9 + 0.35 * S.sp : 0, boomDmg: 20 + 12 * S.sp, noAssist: !!G.zoomFov });
    return true;
  }
  launcher(w, S) {
    const G = this.G, i = w.i, W = WBY.launcher; if (this.ammo.launcher <= 0) return false; this.ammo.launcher--;
    this.heatUp(w, W.heat); w.recoil = 1.5; w.glow = 1; G.player.stats.shots++; G.stats.shot('launcher');
    const muz = this.aim(i, _o, _d).clone(); this.spread(_d, W.spread); _d.y += 0.07; _d.normalize();                  // un poco hacia arriba: arco natural
    G.audio.play('launcher', { pos: muz, vol: 1 }); G.input.feel(i, 'launcher'); this.muzzleFx(muz, W.color, 0.42); G.fx.puff(muz, 0.5, 0.9, [0.4, 0.4, 0.44], 0.4);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'launcher', speed: S.speed, range: W.range, grav: W.grav, dmg: S.dmg, boom: S.radius, boomDmg: S.dmg, cluster: S.sp, noAssist: true, grenade: true });
    return true;
  }
  // 5.3: vista previa del arco de la granada (línea punteada hasta donde cae y círculo del radio de la explosión)
  grenadeArc(w) {
    const G = this.G, W = WBY.launcher, S = this.stat('launcher'), str = G.fx.streaks, c = W.color, vr = G.renderer.xr.isPresenting;
    const muz = this.aim(w.i, _o, _d); _d.y += 0.07; _d.normalize(); const sp = S.speed || W.speed, g = W.grav, dt = 0.045, a = vr ? 0.45 : 0.6, pts = this._arcP || (this._arcP = []);
    let px = _o.x, py = _o.y, pz = _o.z, vx = _d.x * sp, vy = _d.y * sp, vz = _d.z * sp, n = 0, hit = false; pts.length = 0; pts.push(px, py, pz);
    for (let k = 0; k < 70 && !hit; k++) {                                                               // trayectoria real (la de la bala: sale de la mira)
      let nx = px + vx * dt, ny = py + vy * dt, nz = pz + vz * dt; vy -= g * dt;
      if (ny <= 0.05) { const f = (py - 0.05) / Math.max(1e-4, py - ny); nx = px + (nx - px) * f; ny = 0.05; nz = pz + (nz - pz) * f; hit = true; }
      if (k > 1) { _t.set(nx - px, ny - py, nz - pz); const L = _t.length(); _t.divideScalar(L || 1); _m2.set(px, py, pz); const tw = G.world.raycast(_m2, _t, L, this._arcO || (this._arcO = {})); if (tw >= 0) { nx = px + _t.x * tw; ny = py + _t.y * tw; nz = pz + _t.z * tw; hit = true; } }   // choca con muros y cajas
      pts.push(nx, ny, nz); px = nx; py = ny; pz = nz; n++; if (Math.hypot(px - _o.x, pz - _o.z) > W.range) break;
    }
    if (!hit) return;
    const ox = muz.x - _o.x, oy = muz.y - _o.y, oz = muz.z - _o.z;                                        // se dibuja saliendo del cañón y se junta con la real
    for (let k = 0; k < n; k++) {
      if (k & 1) continue; const u0 = Math.min(1, k / (n * 0.6)), u1 = Math.min(1, (k + 1) / (n * 0.6)), b0 = 1 - u0, b1 = 1 - u1, A = k * 3, B = A + 3;
      str.add(pts[A] + ox * b0, pts[A + 1] + oy * b0, pts[A + 2] + oz * b0, pts[B] + ox * b1, pts[B + 1] + oy * b1, pts[B + 2] + oz * b1, 0.034, c[0], c[1], c[2], a * (0.5 + 0.5 * u0), 1, 2.0);
    }
    const lx = px, lz = pz, ly = py + 0.07, r = S.radius || W.radius, seg = 24, pk = 0.85 + 0.15 * Math.sin(G.rtime * 6); this._arc = { lx, lz };
    for (let k = 0; k < seg; k += 2) { const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2; str.add(lx + Math.cos(a0) * r, ly, lz + Math.sin(a0) * r, lx + Math.cos(a1) * r, ly, lz + Math.sin(a1) * r, 0.075, c[0], c[1], c[2], a * pk, 1, 2.0); }
    str.add(lx - 0.35, ly, lz, lx + 0.35, ly, lz, 0.05, 1, 1, 1, a, 1, 2.0); str.add(lx, ly, lz - 0.35, lx, ly, lz + 0.35, 0.05, 1, 1, 1, a, 1, 2.0);
  }
  // lanzadiscos: un disco que rebota (ver bolts.js: bounce / home)
  discShot(w, S) {
    const G = this.G, i = w.i, W = WBY.disc; if (this.ammo.disc <= 0) return false; this.ammo.disc--;
    this.heatUp(w, W.heat); w.recoil = 1.1; w.glow = 1; G.player.stats.shots++; G.stats.shot('disc');
    const muz = this.aim(i, _o, _d).clone();
    G.audio.play('disc', { pos: muz, vol: 0.9 }); G.input.feel(i, 'disc'); this.muzzleFx(muz, W.color, 0.38);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'disc', speed: S.speed, range: S.range, pierce: S.pierce, dmg: S.dmg, bounce: S.bounce, home: S.sp * 1.6, disc: true });
    return true;
  }
  // lanzallamas: no dispara balas; cada 0.05 s quema lo que esté dentro del cono (si no hay pared de por medio)
  flamer(w, S) {
    const G = this.G, i = w.i, W = WBY.flamer, E = G.enemies; if (this.ammo.flamer <= 0) return false; this.ammo.flamer--;
    this.heatUp(w, W.heat); w.recoil = 0.15; w.glow = 1; w.shots++; if (w.shots % 5 === 0) { G.player.stats.shots++; G.stats.shot('flamer'); }
    const muz = this.aim(i, _o, _d).clone(), L = S.range, cosC = Math.cos(S.cone), q = G.fx.add;
    if (!G.renderer.xr.isPresenting) { _t.copy(_o).addScaledVector(_d, Math.max(4, L)); _d.copy(_t).sub(muz).normalize(); }      // PC: el chorro va hacia la mira
    // llamas: partículas que salen disparadas, crecen y suben un poco
    const n = Math.max(2, Math.round(5 * (G.fxK || 1))), sp = 13;
    for (let k = 0; k < n; k++) {
      const jx = R.range(-1, 1) * S.cone * 0.8, jy = R.range(-1, 1) * S.cone * 0.6, jz = R.range(-1, 1) * S.cone * 0.8, v = sp * R.range(0.75, 1.1), hot = Math.random() < 0.35;
      q.emit(muz.x, muz.y, muz.z, (_d.x + jx) * v, (_d.y + jy) * v, (_d.z + jz) * v, L / sp * R.range(0.8, 1.15), 0.12, R.range(0.7, 1.1), 1, hot ? 0.85 : 0.5, hot ? 0.4 : 0.12, 0.85, -2.5, 1.2, 0);
    }
    if (w.shots % 4 === 0) { _t.copy(muz).addScaledVector(_d, L * 0.9); G.fx.puff(_t, 0.5, 0.9, [0.2, 0.18, 0.17], 1.2); }
    if (G.burnWebs && w.shots % 3 === 0) for (const f of [0.45, 0.8]) { _t.copy(muz).addScaledVector(_d, L * f); if (_t.y < 1.2) G.burnWebs(_t.x, _t.z, 0.9); }   // 5.3: el chorro quema telarañas
    G.audio.play('flame', { pos: muz, vol: 0.6 }); if (w.shots % 3 === 0) G.input.feel(i, 'flamer');
    if (w.shots % 2 === 0) G.fx.lightFlash(_t.copy(muz).addScaledVector(_d, 1.5), W.color, 6, 0.08);
    // daño: enemigos dentro del cono y con línea de vista
    let hitAny = false;
    for (const e of E.list) {
      if (e.dead || !e.hittable) continue; const c = e.center(_c), vx = c.x - muz.x, vy = c.y - muz.y, vz = c.z - muz.z, dist = Math.hypot(vx, vy, vz), r = e.radius || 0.6;
      if (dist > L + r || dist < 1e-3) continue; const along = (vx * _d.x + vy * _d.y + vz * _d.z);
      if (along <= 0) continue; if (along / dist < cosC && Math.sqrt(Math.max(0, dist * dist - along * along)) > Math.tan(S.cone) * along + r) continue;
      _n.set(vx / dist, vy / dist, vz / dist); const tw = G.world.raycast(muz, _n, dist, this._wo || (this._wo = {})); if (tw >= 0 && tw < dist - r) continue;
      const k = 1 - 0.45 * clamp(dist / L, 0, 1);
      E.damage(e, S.dmg * k, c.clone(), { kind: 'flame', dir: _d, hand: i, wid: 'flamer' }); hitAny = true;
      if (!e.dead && !e.isOrb) { const napalm = 1 + 0.4 * S.sp; e.burn = Math.max(e.burn || 0, 2.2 * napalm); e.burnDps = Math.max(e.burnDps || 0, W.burnDps * napalm); }
    }
    if (hitAny && w.shots % 5 === 0) { G.player.stats.hits++; G.stats.hit('flamer'); G.ui.hitMarker(false); }
    // los barriles y objetos dentro del cono se calientan
    for (const p of G.physics.props) { if (p.dead || p.held) continue; const b = p.body.position, vx = b.x - muz.x, vy = b.y - muz.y, vz = b.z - muz.z, dist = Math.hypot(vx, vy, vz); if (dist > L || dist < 0.2) continue; if ((vx * _d.x + vy * _d.y + vz * _d.z) / dist < cosC) continue; G.physics.damageProp(p, S.dmg * 0.6, _t.set(b.x, b.y, b.z)); }
    return true;
  }
  // rayo: impacto instantáneo que salta a enemigos cercanos (arco eléctrico visible mientras se dispara)
  rayShot(w, S) {
    const G = this.G, i = w.i, W = WBY.ray, E = G.enemies; if (this.ammo.ray <= 0) return false; this.ammo.ray--;
    this.heatUp(w, W.heat); w.recoil = 0.25; w.glow = 1; w.ray = 0.14; G.player.stats.shots++; G.stats.shot('ray');
    this.aim(i, _o, _d); const vr = G.renderer.xr.isPresenting, tw = G.world.raycast(_o, _d, S.range, this._wo || (this._wo = {}));
    const he = E.raycast(_o, _d, tw >= 0 ? tw : S.range, null, vr ? 0.3 : 0.18); w.rayHits.length = 0;
    G.audio.play('zap', { pos: _m, vol: 0.7 }); G.input.feel(i, 'ray');
    if (he && !he.e.isOrb) {
      const e = he.e; e.center(_c); G.player.stats.hits++; G.stats.hit('ray');
      E.damage(e, S.dmg, _c.clone(), { kind: 'bullet', zone: he.zone, mult: he.mult, part: he.part, dir: _d, hand: i, wid: 'ray' }); w.rayHits.push(e);
      if (S.sp && !e.dead && !e.stunImmune && e.type !== 'boss' && Math.random() < 0.15 * S.sp) e.stun = Math.max(e.stun || 0, 0.8);
      const hit = new Set([e]); let cur = e;                                                          // cadena
      for (let k = 0; k < S.chain; k++) { const from = cur.center(new THREE.Vector3()), nx = E.nearest(from, W.chainR, (o) => !hit.has(o) && o.hittable && !o.dead); if (!nx) break; hit.add(nx); E.damage(nx, S.dmg * W.chainK, nx.center(new THREE.Vector3()), { kind: 'ability', color: '#9fe8ff', wid: 'ray' }); w.rayHits.push(nx); cur = nx; }
    } else if (he && he.e.isOrb) { w.rayEnd.copy(he.e.pos); E.damage(he.e, S.dmg, he.e.pos, { kind: 'bullet', wid: 'ray' }); }
    else { const t = tw >= 0 ? tw : S.range; w.rayEnd.copy(_o).addScaledVector(_d, t); if (tw >= 0) G.fx.sparks(w.rayEnd, 3, { speed: 3, color: W.color, size: 0.04, life: 0.25, grav: 4 }); }
    return true;
  }
  drawRay(w) {
    const G = this.G, W = WBY.ray, a = w.muzzle.getWorldPosition(new THREE.Vector3()), muz = a.clone();
    const pts = w.rayHits.filter((e) => !e.dead).map((e) => e.center(new THREE.Vector3())); if (!pts.length) pts.push(w.rayEnd);
    for (const p of pts) { G.fx.arc(a, p, 0.05, W.color, 0.95, 7, 0.22, w.i * 3); G.fx.arc(a, p, 0.018, [1, 1, 1], 1, 7, 0.12, w.i * 3 + 1); a.copy(p); }
    G.fx.flare(muz, 0.25, W.color, 0.05, 3);
  }
}
