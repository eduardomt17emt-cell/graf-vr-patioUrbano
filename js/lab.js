// lab.js — LABORATORIO GRÁFICO (versión 5.1): sobre la escena real del juego (congelada, con la cámara libre del
// modo foto) muestra cómo se dibuja: malla de alambre, normales, profundidad, solo luz y sin luz; y capas que se
// encienden encima: ejes y transformaciones (con la matriz del modelo), formas de colisión, la cámara del mapa de
// sombras, proyección ortográfica, sombras, niebla, luz del entorno HDR y luces. Cada opción trae una explicación
// corta con el tema de Graficación que muestra, y un panel con lo que la GPU dibuja en ese cuadro.
// En computadora y teléfono usa la cámara libre del modo foto y un panel HTML; en el visor (5.1) se abre desde la pausa:
// la escena queda congelada a tu alrededor, las opciones salen en el panel flotante y la proyección ortográfica no aplica.
import * as THREE from 'three';
import { CFG } from './config.js';

const _sz = new THREE.Vector2(), _f = new THREE.Vector3();
const MODES = [
  { id: 'final', name: 'IMAGEN FINAL', info: 'Lo que ves al jugar: materiales PBR (color, rugosidad y metal), luz del entorno HDR, niebla, mapa de sombras y tonemapping ACES. Las demás vistas separan esas piezas.' },
  { id: 'wire', name: 'MALLA DE ALAMBRE', info: 'Todo objeto 3D es una malla de triángulos (vértices unidos por aristas). Aquí se ven solo las aristas: más triángulos dan más detalle pero más trabajo para la GPU.' },
  { id: 'normal', name: 'NORMALES', info: 'El color muestra hacia dónde mira cada cara (su vector normal): rojo = eje X, verde = eje Y, azul = eje Z, vistos desde la cámara. La iluminación se calcula con estas normales.' },
  { id: 'depth', name: 'PROFUNDIDAD', info: 'El búfer de profundidad (Z-buffer): blanco = cerca de la cámara, negro = lejos (60 m o más). Con él la GPU decide qué objeto tapa a cuál, píxel por píxel.' },
  { id: 'clay', name: 'SOLO LUZ (PBR)', info: 'Todos los materiales en gris mate con sombreado físico (PBR): sin colores ni texturas quedan solo la forma, la luz, el sombreado y las sombras. Así se revisa la iluminación de una escena.' },
  { id: 'flat', name: 'SOMBREADO PLANO', info: 'Sombreado plano: cada triángulo usa una sola normal, así que toda su cara tiene el mismo tono y se notan las facetas. Es lo más barato; el sombreado suave interpola las normales de los vértices.' },
  { id: 'lambert', name: 'LAMBERT', info: 'Modelo de Lambert: solo luz difusa (la intensidad depende del ángulo entre la normal y la luz, N·L). No hay brillos: es como un material de gis o papel.' },
  { id: 'phong', name: 'PHONG', info: 'Modelo de Phong: luz difusa más un brillo especular que depende de hacia dónde miras (el reflejo de la luz). Compáralo con LAMBERT: aparecen puntos brillantes en las superficies.' },
  { id: 'albedo', name: 'SIN LUZ', info: 'Solo el color y las texturas de cada material, sin luces ni sombras (como MeshBasicMaterial). Compárala con SOLO LUZ: la imagen final es la mezcla de las dos.' },
  { id: 'uv', name: 'COORDENADAS UV', info: 'Coordenadas de textura: cada vértice dice qué punto de la imagen le toca (U = rojo, V = verde) y el tablero muestra cómo se estira la textura sobre la cara. Cuadros parejos = textura bien repartida; cuadros alargados = textura estirada.' },
  { id: 'over', name: 'SOBREDIBUJO', info: 'Cuántas veces se pinta cada píxel en este cuadro (sin prueba de profundidad): oscuro = una vez, naranja y blanco = muchas capas encimadas. En el Quest la GPU tiene un límite de píxeles por segundo; por eso se evitan muchas transparencias grandes una sobre otra. (No cuenta partículas ni letreros.)' },
];
const LAYERS = [
  { id: 'axes', name: 'EJES Y TRANSFORMACIONES', info: 'Cada objeto tiene su propio sistema de coordenadas (local) dentro del mundo: rojo = X, verde = Y, azul = Z. Su posición, rotación y escala forman la matriz del modelo (4×4) que la GPU aplica a cada vértice. Abajo ves la del enemigo al que apuntas.' },
  { id: 'cols', name: 'FORMAS DE COLISIÓN', info: 'La física no usa los modelos detallados sino formas simples: cajas y cilindros del escenario (amarillo) y la caja que envuelve a cada enemigo (cian). Revisar si dos cajas se tocan es mucho más rápido que revisar miles de triángulos.' },
  { id: 'shcam', name: 'CÁMARA DE LA SOMBRA', info: 'Para las sombras, la escena se dibuja también desde la luna hacia una textura de profundidad (mapa de sombras). Este volumen es lo que ve esa cámara ortográfica; lo que queda fuera no proyecta sombra.' },
  { id: 'ortho', name: 'PROYECCIÓN ORTOGRÁFICA', info: 'Vista desde arriba con proyección ortográfica: las líneas paralelas no se juntan y las cosas no se ven más chicas con la distancia, como en un plano. El juego usa proyección en perspectiva. (Aquí se quita la niebla: a 70 m taparía todo el mapa.)' },
  { id: 'shadows', name: 'SOMBRAS', on: true, info: 'Apágalas para ver cuánto aportan: sin el mapa de sombras los objetos parecen flotar porque no hay contacto visual con el piso.' },
  { id: 'fog', name: 'NIEBLA', on: true, info: 'La niebla mezcla el color de cada píxel con el del cielo según su distancia: da profundidad y esconde dónde termina el mundo.' },
  { id: 'env', name: 'LUZ DEL ENTORNO (HDR)', on: true, info: 'Una imagen HDR de 360° ilumina y se refleja en los materiales (iluminación basada en imagen). Sin ella solo quedan las luces directas y todo se ve más plano.' },
  { id: 'acne', name: 'SIN SESGO (ACNÉ)', info: 'Sin sesgo (bias) cada superficie se compara contra su propia profundidad guardada en el mapa de sombras y, por la falta de precisión, se sombrea a sí misma en franjas: el «acné de sombra». El juego usa un pequeño sesgo (bias y normal bias) para evitarlo.' },
  { id: 'lights', name: 'LUCES DIRECTAS', on: true, info: 'La luna (luz direccional) y las luces de apoyo. Al apagarlas solo queda la luz del entorno: desaparecen los brillos y las sombras.' },
];

export class Lab {
  constructor(G) { this.G = G; G.lab = this; this.on = false; this.mode = 'final'; this.L = {}; this.saved = null; this.cache = new Map(); this.helpers = []; this.edited = new Map(); this.sel = null; }

  // desde la portada: arranca una demostración en la oleada 9, deja que lleguen enemigos y entra al laboratorio
  fromCover() {
    const G = this.G; G.startDemo({ wave: 9 }); const god = G.godMode; G.godMode = true;
    for (let i = 0; i < 240 && !(G.enemies.list.filter((e) => !e.dead).length >= 4); i++) G.tick(1 / 30);
    for (let i = 0; i < 30; i++) G.tick(1 / 30);
    G.godMode = god; G.pause(); this.open();
  }

  open() {
    const G = this.G; if (this.on || G.mr) return; const vr = G.renderer.xr.isPresenting;
    if (!vr) { if (!G.capture.photo) G.capture.startPhoto(); if (!G.capture.photo) return; }
    const S = G.settings;
    this.on = true; this.inVR = vr; this.infoTxt = MODES[0].info; this.saved = { post: S.post, bg: G.scene.background, fog: G.scene.fog, env: G.scene.environment, shadow: G.renderer.shadowMap.enabled, lights: [], hidden: [], moonPos: G.world.lights && G.world.lights.moon ? G.world.lights.moon.position.clone() : null, sh: G.world.lights && G.world.lights.moon ? { size: G.world.lights.moon.shadow.mapSize.x, bias: G.world.lights.moon.shadow.bias, nb: G.world.lights.moon.shadow.normalBias } : null };
    S.post = false;                                                                     // el posprocesado (sombras de contacto) se apaga mientras: cada vista se dibuja directo
    G.scene.traverse((o) => { if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) this.saved.lights.push([o, o.visible]); });
    this.L = {}; for (const l of LAYERS) this.L[l.id] = !!l.on;
    if (!this.ov) {                                                                       // los materiales de cada vista se crean una sola vez (al abrir otra vez se reutilizan)
    this.depthMat = new THREE.ShaderMaterial({
      uniforms: { far: { value: 60 } }, side: THREE.DoubleSide,
      vertexShader: 'varying float vZ;\n#include <common>\nvoid main() {\n#include <begin_vertex>\n#include <project_vertex>\n  vZ = -mvPosition.z;\n}',
      fragmentShader: 'uniform float far; varying float vZ;\nvoid main() { float d = 1.0 - clamp(vZ / far, 0.0, 1.0); gl_FragColor = vec4(vec3(pow(d, 1.5)), 1.0); }',
    });
    const D = THREE.DoubleSide;
    this.uvMat = new THREE.ShaderMaterial({
      side: D,
      vertexShader: 'varying vec2 vUv;\n#include <common>\nvoid main() {\n  vUv = uv;\n#include <begin_vertex>\n#include <project_vertex>\n}',
      fragmentShader: 'varying vec2 vUv;\nvoid main() { vec2 f = fract(vUv); vec2 g = floor(vUv * 8.0); float c = mod(g.x + g.y, 2.0); gl_FragColor = vec4(vec3(f, 0.25) * (0.55 + 0.45 * c), 1.0); }',
    });
    const over = (side) => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.042, 0.017, 0.006), blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side });
    this.ov = { wire: new THREE.MeshBasicMaterial({ color: 0x7fe9ff, wireframe: true, fog: false, side: D }), normal: new THREE.MeshNormalMaterial({ side: D }), depth: this.depthMat, clay: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, side: D }), flat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, flatShading: true, side: D }), lambert: new THREE.MeshLambertMaterial({ color: 0xffffff, side: D }), phong: new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0xffffff, shininess: 70, side: D }), uv: this.uvMat, over: over(THREE.FrontSide), overD: over(D) };
    }
    if (vr) { this.rig0 = { p: G.rig.position.clone(), r: G.rig.rotation.clone() }; this.def = this.vrMenu(); G.ui.push(this.def); } else this.buildPanel();
    this.setMode('final', true); this.applyLayers();
    if (!vr) { this._key = (e) => { if (!this.on) return; const n = e.key === '0' ? 10 : e.key === '-' ? 11 : +e.key; if (n >= 1 && n <= MODES.length) { this.setMode(MODES[n - 1].id); e.preventDefault(); } }; addEventListener('keydown', this._key); }
    G.audio.play('ui');
  }

  // fromPhoto = true cuando el modo foto se está cerrando por su cuenta (ESC o su botón SALIR)
  close(fromPhoto = false) {
    const G = this.G; if (!this.on) return; this.on = false;
    this.setMode('final', true); this.L = {}; this.applyLayers(); this.restoreTransforms();
    const s = this.saved; if (s.moonPos && G.world.lights.moon) G.world.lights.moon.position.copy(s.moonPos); this.dropSunArrow();
    G.settings.post = s.post; G.scene.background = s.bg; G.scene.fog = s.fog; G.scene.environment = s.env;
    if (G.renderer.shadowMap.enabled !== s.shadow) { G.renderer.shadowMap.enabled = s.shadow; this.dirtyMaterials(); }
    for (const [l, v] of s.lights) l.visible = v;
    this.restoreProjection(); if (this._key) { removeEventListener('keydown', this._key); this._key = null; }
    this.setSplit(false); this.dropMini();
    if (this.saved && this.saved.sh && G.world.lights.moon && G.world.lights.moon.shadow.mapSize.x !== this.saved.sh.size) this.shadowRes(this.saved.sh.size, true);
    if (this.far0) { G.camera.far = this.far0; G.camera.updateProjectionMatrix(); this.far0 = 0; }   // (el campo de visión lo regresa el modo foto)
    if (this.rig0) { G.rig.position.copy(this.rig0.p); G.rig.rotation.copy(this.rig0.r); G.rig.updateMatrixWorld(true); this.rig0 = null; }   // en el visor: regresas a donde estabas
    this.tourOn = false; document.body.classList.remove('labtour'); if (this._tourStop) { G.renderer.domElement.removeEventListener('mousedown', this._tourStop); this._tourStop = null; } if (this._tourKey) { removeEventListener('keydown', this._tourKey); this._tourKey = null; }
    for (const m of Object.values(this.ov)) m.dispose(); for (const m of this.cache.values()) m.dispose(); this.cache.clear();
    if (this.panel) { this.panel.remove(); this.panel = null; } document.body.classList.remove('labmode');
    if (this.inVR) { if (G.ui.menu === this.def) G.ui.back(); this.def = null; } else if (!fromPhoto) G.capture.endPhoto();
  }

  // menú del visor: las vistas, las capas (sin la proyección ortográfica: en el visor la proyección la pone cada ojo) y las estadísticas
  vrMenu() {
    const stop = () => { if (this.tourOn) this.tour(false); };
    const items = MODES.map((m) => ({ label: () => (this.mode === m.id ? '▶ ' : '') + m.name, onClick: () => { stop(); this.setMode(m.id); this.G.ui.refresh(); } }));
    for (const l of LAYERS) if (l.id !== 'ortho') items.push({ label: () => l.name + '  ' + (this.L[l.id] ? 'SÍ' : 'NO'), onClick: () => { stop(); this.toggle(l.id); this.G.ui.refresh(); } });
    if (this.G.world.lights && this.G.world.lights.moon) items.push({ label: () => 'SOMBRA  ' + this.G.world.lights.moon.shadow.mapSize.x + ' px', onClick: () => { this.shadowResNext(); this.G.ui.refresh(); } });
    items.push({ label: () => 'VISTA DESDE ARRIBA  ' + (this.mini && this.mini.on ? 'SÍ' : 'NO'), onClick: () => { this.setMini(!(this.mini && this.mini.on)); this.G.ui.refresh(); } });
    if (this.G.world.lights && this.G.world.lights.moon) {
      const step = (da, de) => { const o = this.sunGet(); this.sunSet(o.az + da, o.el + de); };
      items.push({ label: () => 'LUNA: DIRECCIÓN ' + this.sunGet().az + '°', dec: () => step(-15, 0), inc: () => step(15, 0) }, { label: () => 'LUNA: ALTURA ' + this.sunGet().el + '°', dec: () => step(0, -8), inc: () => step(0, 8) });
    }
    items.push({ label: () => 'RECORRIDO DE VISTAS  ' + (this.tourOn ? 'SÍ' : 'NO'), onClick: () => { this.tour(!this.tourOn); this.G.ui.refresh(); } });
    items.push({ label: 'SALIR DEL LABORATORIO', primary: true, onClick: () => this.close() });
    return { title: 'LABORATORIO GRÁFICO', grid: true, lines: [{ t: () => this.infoTxt }, { t: () => this.statsLine(), cls: 'small' }, { t: 'Palanca izquierda: recorrer la escena congelada · derecha: girar · al salir regresas a tu lugar', cls: 'small' }], items, back: () => this.close() };
  }
  fpsTxt() { return this.ft ? Math.round(1 / this.ft) + ' cuadros/s (' + (this.ft * 1000).toFixed(1) + ' ms)' : '…'; }
  statsLine() { const I = this.G.renderer.info; return this.fpsTxt() + ' · la GPU dibuja ' + I.render.calls + ' llamadas · ' + I.render.triangles.toLocaleString('es-MX') + ' triángulos' + (I.render.lines ? ' · ' + I.render.lines.toLocaleString('es-MX') + ' líneas' : '') + ' · ' + (I.programs ? I.programs.length : '?') + ' shaders (las dos vistas de los ojos y el mapa de sombras)'; }

  /* ───── vistas (materiales que reemplazan a los de la escena) ───── */
  setMode(id, quiet = false) {
    const G = this.G, sc = G.scene, s = this.saved; this.mode = id;
    // deshacer la vista anterior
    for (const [o, m, ic] of this.swapped || []) { o.material = m; if (ic) o.instanceColor = ic; } this.swapped = null;
    for (const [o, v] of s.hidden) o.visible = v; s.hidden = [];
    sc.background = s.bg;
    if (id !== 'final') {
      // se reemplaza el material de cada malla (no uno general para toda la escena): así los menús y avisos del visor, que se
      // dibujan encima de todo (sin prueba de profundidad), y las ayudas del laboratorio se quedan como están
      const ui = (o) => o.userData.lab || [].concat(o.material).some((m) => m && m.depthTest === false);
      sc.traverse((o) => { if (!o.visible || !o.material || ui(o)) return; const m = o.material; if (o.isSprite || o.isPoints || (!Array.isArray(m) && m.blending === THREE.AdditiveBlending)) { s.hidden.push([o, true]); o.visible = false; } });   // brillos, letreros y partículas no tienen forma real
      this.swapped = [];
      sc.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.material || ui(o)) return;
        const pick = (m) => (id === 'albedo' ? (m.isShaderMaterial ? m : this.basicOf(m)) : id === 'over' ? (m && m.side === THREE.DoubleSide ? this.ov.overD : this.ov.over) : this.ov[id]);   // el sobredibujo respeta si la cara se ve por los dos lados
        // las mallas instanciadas (árboles, autos, fachadas) traen un color por copia que three.js aplica con cualquier material: se quita mientras
        const ic = id !== 'albedo' && o.isInstancedMesh && o.instanceColor ? o.instanceColor : null; if (ic) o.instanceColor = null;
        this.swapped.push([o, o.material, ic]); o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
      });
      if (id === 'normal' || id === 'depth' || id === 'wire' || id === 'over') sc.background = new THREE.Color(id === 'wire' ? 0x02060e : 0x000000);
    }
    this.info((MODES.find((m) => m.id === id) || MODES[0]).info);
    if (this.panel) for (const b of this.panel.querySelectorAll('[data-mode]')) b.classList.toggle('on', b.dataset.mode === id);
    if (this.split) { const d = document.getElementById('labSplit'); if (d) d.querySelector('.r').textContent = (MODES.find((m) => m.id === id) || MODES[0]).name; }
    if (!quiet) G.audio.play('ui', { vol: 0.5 });
  }
  basicOf(m) {
    let b = this.cache.get(m); if (b) return b;
    b = new THREE.MeshBasicMaterial({ color: m.color ? m.color.clone() : 0xffffff, map: m.map || null, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest || 0, vertexColors: !!m.vertexColors, depthWrite: m.depthWrite, fog: false });
    if (m.emissive && m.emissiveIntensity > 0.5 && m.emissive.getHex() !== 0) b.color.copy(m.emissive);    // lo que brilla por sí mismo conserva su color
    this.cache.set(m, b); return b;
  }
  dirtyMaterials() { this.G.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); }); }

  /* ───── capas que se encienden encima ───── */
  toggle(id, quiet = false) { this.L[id] = !this.L[id]; this.applyLayers(); this.info(LAYERS.find((l) => l.id === id).info); if (!quiet) this.G.audio.play('ui', { vol: 0.5 }); this.paintButtons(); }
  applyLayers() {
    const G = this.G, W = G.world, L = this.L, s = this.saved;
    for (const h of this.helpers) { h.parent && h.parent.remove(h); if (h.geometry) h.geometry.dispose(); if (h.material) [].concat(h.material).forEach((m) => m.dispose()); } this.helpers = [];
    const add = (h, parent = G.scene) => { h.userData.lab = true; parent.add(h); this.helpers.push(h); return h; };
    if (L.axes) {
      // cuadrícula de 2 m y ejes del mundo y de cada enemigo, dibujados encima de todo para que no los tape el escenario
      const top = (h) => { [].concat(h.material).forEach((m) => { m.depthTest = false; m.transparent = true; }); h.renderOrder = 990; return h; };
      const R = CFG.ARENA_R, grid = add(new THREE.GridHelper(R * 2, Math.round(R), 0x8fe9ff, 0x3a78b0)); grid.position.y = 0.04; grid.material.transparent = true; grid.material.opacity = 0.5;
      const wa = add(top(new THREE.AxesHelper(9))); wa.position.y = 0.1;
      for (const e of G.enemies.list) if (!e.dead && e.group) add(top(new THREE.AxesHelper(1.6 / Math.max(0.2, e.group.scale.x || 1))), e.group);
    }
    if (L.cols) {
      const pts = [], P = (x, y, z) => pts.push(x, y, z);
      for (const c of W.colliders || []) {
        if (c.k === 'b') {
          const co = Math.cos(c.rot || 0), si = Math.sin(c.rot || 0), cor = [[-c.hx, -c.hz], [c.hx, -c.hz], [c.hx, c.hz], [-c.hx, c.hz]].map(([a, b]) => [c.x + a * co + b * si, c.z - a * si + b * co]);
          for (let i = 0; i < 4; i++) { const [ax, az] = cor[i], [bx, bz] = cor[(i + 1) % 4]; P(ax, 0.02, az); P(bx, 0.02, bz); P(ax, c.h, az); P(bx, c.h, bz); P(ax, 0.02, az); P(ax, c.h, az); }
        } else if (c.k === 'c') {
          const n = 14; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; for (const y of [0.02, c.h || 1]) { P(c.x + Math.cos(a0) * c.r, y, c.z + Math.sin(a0) * c.r); P(c.x + Math.cos(a1) * c.r, y, c.z + Math.sin(a1) * c.r); } if (i % 4 === 0) { P(c.x + Math.cos(a0) * c.r, 0.02, c.z + Math.sin(a0) * c.r); P(c.x + Math.cos(a0) * c.r, c.h || 1, c.z + Math.sin(a0) * c.r); } }
        }
      }
      if (pts.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffd23a, fog: false }))); }
      for (const e of G.enemies.list) if (!e.dead && e.group) { const b = new THREE.Box3().setFromObject(e.group); if (!b.isEmpty()) add(new THREE.Box3Helper(b, 0x38e8ff)); }
    }
    const moon = W.lights && W.lights.moon;
    if (L.shcam && moon) { moon.shadow.camera.updateProjectionMatrix(); const h = add(new THREE.CameraHelper(moon.shadow.camera)); h.update(); }
    // interruptores de la escena
    const wantSh = s.shadow && L.shadows !== false && (this.on ? L.shadows : true); if (G.renderer.shadowMap.enabled !== !!wantSh) { G.renderer.shadowMap.enabled = !!wantSh; this.dirtyMaterials(); }
    G.scene.fog = this.on && (!L.fog || L.ortho) ? null : s.fog; G.scene.environment = this.on && !L.env ? null : s.env;   // en la vista de arriba no hay niebla: desde 70 m taparía el mapa
    for (const [l, v] of s.lights) l.visible = this.on && !L.lights ? false : v;
    if (moon && s.sh) { moon.shadow.bias = this.on && L.acne ? 0 : s.sh.bias; moon.shadow.normalBias = this.on && L.acne ? 0 : s.sh.nb; }
    if (this.on && L.ortho) this.setOrtho(); else this.restoreProjection();
  }

  /* ───── proyección ortográfica desde arriba ───── */
  setOrtho() {
    const G = this.G, P = G.capture.photo; if (!P) return;
    if (!this.orthoSaved) this.orthoSaved = { y: P.y, pitch: P.pitch, yaw: P.yaw, x: G.rig.position.x, z: G.rig.position.z };
    P.y = 70; P.pitch = -Math.PI / 2 + 1e-4; G.rig.position.set(0, 0, 0); this.orthoOn = true; this.orthoMatrix();
  }
  orthoMatrix() { const G = this.G, c = G.camera, R = CFG.ARENA_R * 1.08, a = innerWidth / Math.max(1, innerHeight); c.projectionMatrix.makeOrthographic(-R * a, R * a, R, -R, 0.1, 300); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  restoreProjection() {
    if (!this.orthoOn) return; const G = this.G, P = G.capture.photo, o = this.orthoSaved; this.orthoOn = false;
    if (P && o) { P.y = o.y; P.pitch = o.pitch; P.yaw = o.yaw; G.rig.position.set(o.x, 0, o.z); } this.orthoSaved = null; G.camera.updateProjectionMatrix();
  }

  /* ───── cada cuadro (lo llama el bucle del juego mientras está abierto) ───── */
  update(rdt = 1 / 60) {
    if (!this.on) return; const G = this.G; if (this.tourOn) this.tourStep(rdt);
    if (rdt > 0 && rdt < 0.5) this.ft = this.ft ? this.ft * 0.94 + rdt * 0.06 : rdt;               // tiempo por cuadro (promedio): cuánto cuesta dibujar esta vista
    if (this.inVR) {                                                                      // en el visor: si se salió del menú (botón B, continuar o fin de la sesión) se deja la escena como estaba
      if (G.ui.menu !== this.def || !G.renderer.xr.isPresenting || G.state !== 'paused') { this.def = null; this.close(); return; }
      this.vrMove(rdt);
      if (this.mini && this.mini.on) { this.miniPlace(); if ((this._t || 0) % 3 === 0) this.miniRender(); }
      if ((this._t = (this._t || 0) + 1) % 36 === 0) G.ui.refresh(); return;
    }
    if (this.orthoOn) this.orthoMatrix();                                                // el modo foto vuelve a fijar la cámara: se reaplica la proyección
    if ((this._t = (this._t || 0) + 1) % 12 !== 0 || !this.panel) return;
    const I = G.renderer.info, cv = G.renderer.domElement; let meshes = 0, lights = 0; G.scene.traverse((o) => { if (o.visible) { if (o.isMesh || o.isInstancedMesh) meshes++; if (o.isLight) lights++; } });
    let txt = 'Cuadros por segundo ' + this.fpsTxt() + '\nLlamadas de dibujo  ' + I.render.calls + '\nTriángulos          ' + I.render.triangles.toLocaleString('es-MX') + (I.render.lines ? '\nLíneas              ' + I.render.lines.toLocaleString('es-MX') : '') + '\nMallas visibles     ' + meshes + '\nLuces               ' + lights + '\nProgramas (shaders) ' + (I.programs ? I.programs.length : '?') + '\nGeometrías          ' + I.memory.geometries + '\nTexturas            ' + I.memory.textures + '\nResolución          ' + cv.width + '×' + cv.height;
    if (this.L.axes || this.sel) { const e = this.sel && !this.sel.dead ? this.sel : this.aimed(); if (e) { const g = e.group, M = g.matrixWorld.elements, f = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2); txt += '\n\n' + (e.title || e.name || e.type || 'enemigo').toUpperCase() + '\nposición  ' + [g.position.x, g.position.y, g.position.z].map((v) => v.toFixed(1)).join(', ') + '\nrotación Y ' + Math.round(THREE.MathUtils.radToDeg(g.rotation.y)) + '°   escala ' + g.scale.x.toFixed(2) + '\nmatriz del modelo M:\n' + [0, 1, 2, 3].map((r) => '[' + [0, 4, 8, 12].map((c) => f(M[c + r])).join(' ') + ' ]').join('\n'); }
      // la cámara: matriz de vista V (mundo → cámara) y de proyección P (cámara → pantalla); en pantalla = P · V · M · vértice
      const c = G.camera, V = c.matrixWorldInverse.elements, Pm = c.projectionMatrix.elements, f2 = (v) => (v >= 0 ? ' ' : '') + (v !== 0 && Math.abs(v) < 0.095 ? v.toFixed(3) : v.toFixed(2)), mt = (E) => [0, 1, 2, 3].map((r) => '[' + [0, 4, 8, 12].map((k) => f2(E[k + r])).join(' ') + ' ]').join('\n');
      txt += '\n\nCÁMARA  ' + (this.orthoOn ? 'ortográfica · cerca 0.1 · lejos 300' : 'perspectiva ' + Math.round(c.fov) + '° · cerca ' + c.near.toFixed(2) + ' · lejos ' + Math.round(c.far)) + '\nmatriz de vista V:\n' + mt(V) + '\nmatriz de proyección P:\n' + mt(Pm) + '\nen pantalla = P · V · M · vértice';
    }
    this.panel.querySelector('.lstats').textContent = txt;
  }
  // enemigo más cercano al centro de la vista
  aimed() {
    const G = this.G, cam = G.camera, d = new THREE.Vector3(), p = new THREE.Vector3(), cp = new THREE.Vector3(); cam.getWorldDirection(d); cam.getWorldPosition(cp); let best = null, bs = 0.5;
    for (const e of G.enemies.list) { if (e.dead || !e.group) continue; e.group.getWorldPosition(p); p.sub(cp); const l = p.length(); if (l < 0.5) continue; const s = p.dot(d) / l; if (s > 1 - bs * 0.2 && (!best || s > best.s)) best = { e, s }; }
    if (best) return best.e;
    let near = null, nd = 1e9; for (const e of G.enemies.list) { if (e.dead || !e.group) continue; e.group.getWorldPosition(p); const l = p.distanceTo(cp); if (l < nd) { nd = l; near = e; } }   // si no apuntas a ninguno: el más cercano
    return near;
  }

  /* ───── recorrido automático: la cámara gira alrededor de la arena y pasa por las vistas (para proyectar en el salón) ───── */
  tour(on) {
    const G = this.G, P = G.capture.photo; if (!P && !this.inVR) return; this.tourOn = !!on; this._tourClick = true; setTimeout(() => { this._tourClick = false; }, 0);
    const b = this.panel && this.panel.querySelector('.ltour'); if (b) { b.classList.toggle('on', this.tourOn); b.textContent = this.tourOn ? '■ DETENER RECORRIDO' : '▶ RECORRIDO AUTOMÁTICO (para proyectar)'; }
    if (!this.inVR) document.body.classList.toggle('labtour', this.tourOn);
    if (this.tourOn) { if (this.L.ortho) this.toggle('ortho'); this.tourT = 0; this.tourI = -1; this.tourA = Math.atan2(G.rig.position.x, G.rig.position.z) || 0; }
    else this.setMode('final', true);
  }
  tourStep(rdt) {
    const G = this.G, P = G.capture.photo; if (!P && !this.inVR) { this.tourOn = false; return; }
    const STEPS = [['final', null], ['wire', null], ['normal', null], ['depth', null], ['clay', 'shcam'], ['flat', null], ['lambert', null], ['phong', null], ['albedo', null], ['uv', null], ['over', null], ['final', 'cols'], ['final', 'axes']];
    this.tourT -= rdt; if (this.tourT <= 0) {
      this.tourT = 7; this.tourI = (this.tourI + 1) % STEPS.length; const [m, layer] = STEPS[this.tourI];
      for (const l of ['shcam', 'cols', 'axes']) if (this.L[l] && l !== layer) this.toggle(l, true);
      this.setMode(m, true); if (layer && !this.L[layer]) this.toggle(layer, true);
      if (layer) this.info(LAYERS.find((l) => l.id === layer).info);
    }
    if (this.inVR || !P) return;                                                          // en el visor la cámara es tu cabeza: solo cambian las vistas (moverla marearía)
    const R = CFG.ARENA_R * 0.62; this.tourA += rdt * 0.09;                                   // una vuelta completa cada ~70 s
    G.rig.position.set(Math.sin(this.tourA) * R, 0, Math.cos(this.tourA) * R); P.y = 7 + Math.sin(this.tourA * 2) * 2.5;
    P.yaw = this.tourA; P.pitch = -Math.atan2(P.y - 1.5, R);                                  // siempre mirando al centro
  }

  /* ───── transformar un objeto (traslación, rotación y escala → matriz del modelo) ───── */
  pick() {
    const G = this.G, e = this.aimed(); if (!e || !e.group) { this.info('Apunta la cámara hacia un enemigo (que quede al centro de la pantalla) y vuelve a tocar el botón.'); return; }
    this.sel = e; const g = e.group; if (!this.edited.has(g)) this.edited.set(g, { p: g.position.clone(), r: g.rotation.clone(), s: g.scale.clone() });
    if (this.selAx) { this.selAx.parent && this.selAx.parent.remove(this.selAx); this.selAx.geometry.dispose(); this.selAx.material.dispose(); }
    const ax = this.selAx = new THREE.AxesHelper(2.2 / Math.max(0.2, g.scale.x || 1)); ax.material.depthTest = false; ax.material.transparent = true; ax.renderOrder = 991; ax.userData.lab = true; g.add(ax);
    const o = this.edited.get(g), box = this.panel.querySelector('.ltr .lsl'); box.hidden = false; box.innerHTML = '';
    const rows = [['tx', 'Traslación X', -4, 4, 0.05, 0, 'm'], ['ty', 'Traslación Y', -1, 4, 0.05, 0, 'm'], ['tz', 'Traslación Z', -4, 4, 0.05, 0, 'm'], ['rx', 'Rotación X', -180, 180, 1, 0, '°'], ['ry', 'Rotación Y', -180, 180, 1, 0, '°'], ['rz', 'Rotación Z', -180, 180, 1, 0, '°'], ['sc', 'Escala', 0.25, 3, 0.05, 1, '×']];
    this.tr = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, sc: 1 };
    const apply = () => { const t = this.tr, d = THREE.MathUtils.degToRad; g.position.set(o.p.x + t.tx, o.p.y + t.ty, o.p.z + t.tz); g.rotation.set(o.r.x + d(t.rx), o.r.y + d(t.ry), o.r.z + d(t.rz)); g.scale.copy(o.s).multiplyScalar(t.sc); g.updateMatrixWorld(true); };
    for (const [k, name, mn, mx, st, v, u] of rows) {
      const r = document.createElement('label'); r.innerHTML = '<span></span><input type="range"><em></em>'; const [sp, inp, em] = r.children; sp.textContent = name;
      Object.assign(inp, { min: mn, max: mx, step: st, value: v }); const show = () => { em.textContent = (+inp.value).toFixed(u === '°' ? 0 : 2) + ' ' + u; };
      inp.oninput = () => { this.tr[k] = +inp.value; show(); apply(); }; show(); box.appendChild(r);
    }
    const rb = document.createElement('button'); rb.textContent = 'RESTAURAR'; rb.onclick = () => { for (const inp of box.querySelectorAll('input')) { inp.value = inp.min === '0.25' ? 1 : 0; inp.oninput(); } }; box.appendChild(rb);
    this.info('La matriz del modelo M = T · R · S: primero se escala, luego se rota y al final se traslada cada vértice. Mueve los controles y mira abajo cómo cambian sus números: la última columna es la traslación y el bloque 3×3 de arriba guarda la rotación y la escala.');
    // la cámara se acerca al objeto (6 m, un poco arriba) y el panel baja hasta los controles
    const P = G.capture.photo; if (P && !this.orthoOn) { const c = new THREE.Vector3(); new THREE.Box3().setFromObject(g).getCenter(c); const cp = new THREE.Vector3(); G.camera.getWorldPosition(cp); const d = c.clone().sub(cp).setY(0); if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize(); G.rig.position.set(c.x - d.x * 6, 0, c.z - d.z * 6); P.y = Math.max(1.2, c.y + 2.2); P.yaw = Math.atan2(-d.x, -d.z); P.pitch = -Math.atan2(P.y - c.y, 6); }
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    this.G.audio.play('ui');
  }
  restoreTransforms() {
    for (const [g, o] of this.edited) { g.position.copy(o.p); g.rotation.copy(o.r); g.scale.copy(o.s); g.updateMatrixWorld(true); } this.edited.clear(); this.sel = null;
    if (this.selAx) { this.selAx.parent && this.selAx.parent.remove(this.selAx); this.selAx.geometry.dispose(); this.selAx.material.dispose(); this.selAx = null; }
  }

  /* ───── resolución del mapa de sombras (para ver los bordes escalonados) ───── */
  shadowRes(n, quiet) {
    const m = this.G.world.lights.moon; if (!m) return; m.shadow.mapSize.set(n, n); if (m.shadow.map) { m.shadow.map.dispose(); m.shadow.map = null; }
    if (quiet) return; const cm = Math.round(CFG.ARENA_R * 2 / n * 100);
    this.info('El mapa de sombras es una imagen de profundidad vista desde la luna. Con menos píxeles cada uno cubre más piso y el borde de las sombras se ve escalonado; con más se ven nítidas pero gastan más memoria y tiempo de GPU. Ahora: ' + n + ' × ' + n + ' px, cada píxel cubre unos ' + cm + ' cm de la arena' + (n < 2048 ? ' (también sale algo de acné: el sesgo está calculado para 2048). Baja la luna y acércate a una sombra para verlo mejor.' : '.'));
    const b = this.panel && this.panel.querySelector('.lshres'); if (b) b.textContent = 'RESOLUCIÓN DE SOMBRA  ' + n + ' px';
  }
  shadowResNext() { const m = this.G.world.lights.moon; if (!m) return; const L = [2048, 1024, 512, 256], k = L.indexOf(m.shadow.mapSize.x); this.shadowRes(L[(k + 1) % L.length]); this.G.audio.play('ui', { vol: 0.5 }); }

  /* ───── visor: palanca izquierda para recorrer la escena congelada, derecha para girar ───── */
  vrMove(rdt) {
    const G = this.G, s = G.input.s, rig = G.rig; if (!s || G.mr) return; const d2r = THREE.MathUtils.degToRad;
    if (s.turnSnap) G.player.rotateAroundHead(d2r(G.settings.snapDeg || 30) * s.turnSnap);
    if (s.turnSmooth) G.player.rotateAroundHead(-d2r(s.turnSmooth * (G.settings.turnSpeed || 120)) * rdt);
    const mx = s.move.x, mz = s.move.z, m = Math.min(1, Math.hypot(mx, mz)); if (m < 0.05) return;
    G.camera.getWorldDirection(_f); _f.y = 0; if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize();
    const sp = (s.sprint ? 7 : 3.2) * m * rdt, rx = -_f.z, rz = _f.x, k = 1 / Math.max(1e-3, Math.hypot(mx, mz));
    rig.position.x += (_f.x * -mz + rx * mx) * k * sp; rig.position.z += (_f.z * -mz + rz * mx) * k * sp;
    const lim = CFG.ARENA_R + 6, dd = Math.hypot(rig.position.x, rig.position.z); if (dd > lim) { rig.position.x *= lim / dd; rig.position.z *= lim / dd; }
    rig.updateMatrixWorld(true);
  }

  photoTag() { const name = (MODES.find((m) => m.id === this.mode) || MODES[0]).name; return { text: 'LABORATORIO GRÁFICO · ' + (this.split ? 'IMAGEN FINAL | ' + name : name), split: this.split ? this.splitX || 0.5 : 0, right: name }; }

  /* ───── visor: maqueta desde arriba (cámara ortográfica dibujada en una textura, junto al panel) ───── */
  setMini(on) {
    const G = this.G; on = !!on;
    if (on && !this.mini) {
      const R = CFG.ARENA_R * 1.06, rt = new THREE.WebGLRenderTarget(640, 640, { type: THREE.HalfFloatType }), cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 200);
      cam.position.set(0, 90, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const grp = new THREE.Group(); grp.userData.lab = true;
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.78), new THREE.MeshBasicMaterial({ color: 0x0b1630, depthTest: false })); frame.position.y = -0.04; frame.renderOrder = 996;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false, toneMapped: false, color: new THREE.Color(5, 5, 5) })); scr.renderOrder = 997;   // la noche vista desde arriba queda muy oscura: se aclara 5 veces para que el mapa se lea (el panel se dibuja encima si se cruzan)
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#9fe9ff'; c.font = '800 23px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('VISTA DESDE ARRIBA · ORTOGRÁFICA', 256, 40, 500);
      const lt = new THREE.CanvasTexture(cv); lt.colorSpace = THREE.SRGBColorSpace; const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.078), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthTest: false })); lbl.position.y = -0.36; lbl.renderOrder = 998;
      for (const m of [frame, scr, lbl]) { m.userData.lab = true; grp.add(m); }
      grp.rotation.order = 'YXZ';                                                               // como maqueta sobre una mesa: frente a ti, a la altura de la cintura e inclinada hacia arriba
      // marcador de dónde estás tú (solo se ve en la maqueta)
      const me = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), new THREE.MeshBasicMaterial({ color: 0x38d4ff, depthTest: false, toneMapped: false })); me.rotation.x = -Math.PI / 2; me.renderOrder = 999; me.visible = false; me.userData.lab = true; G.scene.add(me);
      this.mini = { rt, cam, grp, me, on: false };
    }
    if (!this.mini) return;
    this.mini.on = on;
    if (on) { G.scene.add(this.mini.grp); this.miniPlace(); } else if (this.mini.grp.parent) this.mini.grp.parent.remove(this.mini.grp);
    if (on) { this.miniRender(); this.info('Vista desde arriba: una segunda cámara, ortográfica, dibuja la arena en una textura (render-to-texture) que se pega en esta maqueta (mira hacia abajo). En la proyección ortográfica las cosas no se hacen chicas con la distancia; tus ojos usan perspectiva. El punto azul eres tú.'); }
  }
  miniPlace() {
    const G = this.G, M = this.mini, V = G.ui.vr, yaw = V && V.panelYaw !== undefined ? V.panelYaw : 0, dx = Math.sin(yaw), dz = Math.cos(yaw);
    M.grp.position.set(G.head.x + dx * 0.55, Math.max(0.3, G.head.y - 0.78), G.head.z + dz * 0.55); M.grp.rotation.set(-1.05, yaw + Math.PI, 0);
    if (M.yaw !== yaw) { M.yaw = yaw; M.cam.up.set(dx, 0, dz); M.cam.position.set(0, 90, 0); M.cam.lookAt(0, 0, 0); M.cam.updateMatrixWorld(); }   // el mapa gira para que «adelante» quede arriba
  }
  miniRender() {
    const G = this.G, r = G.renderer, M = this.mini, sc = G.scene, P = G.ui.vr && G.ui.vr.panel; if (!M) return; M.grp.visible = false;
    M.me.position.set(G.head.x, 0.4, G.head.z); M.me.visible = true; const pv = P ? P.visible : false; if (P) P.visible = false;
    const fog = sc.fog, xr = r.xr.enabled, prev = r.getRenderTarget(), sm = r.shadowMap.autoUpdate; sc.fog = null; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    try { r.setRenderTarget(M.rt); r.clear(); r.render(sc, M.cam); }
    finally { r.setRenderTarget(prev); r.xr.enabled = xr; r.shadowMap.autoUpdate = sm; sc.fog = fog; M.me.visible = false; M.grp.visible = true; if (P) P.visible = pv; }
  }
  dropMini() {
    const M = this.mini; if (!M) return; if (M.grp.parent) M.grp.parent.remove(M.grp); if (M.me.parent) M.me.parent.remove(M.me);
    M.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map && o.material.map !== M.rt.texture) o.material.map.dispose(); o.material.dispose(); } });
    M.me.geometry.dispose(); M.me.material.dispose(); M.rt.dispose(); this.mini = null;
  }

  /* ───── pantalla dividida: a la izquierda la imagen final, a la derecha la vista elegida (la línea se arrastra) ───── */
  setSplit(on) {
    this.split = !!on; const G = this.G; let d = document.getElementById('labSplit');
    if (this.split && !d) {
      d = document.createElement('div'); d.id = 'labSplit'; d.innerHTML = '<i></i><b class="l">IMAGEN FINAL</b><b class="r"></b>'; document.body.appendChild(d);
      const move = (x) => { this.splitX = Math.min(0.92, Math.max(0.08, x / innerWidth)); d.style.left = (this.splitX * 100) + '%'; };
      d.onmousedown = (e) => { e.stopPropagation(); e.preventDefault(); const mm = (ev) => move(ev.clientX), mu = () => { removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); }; addEventListener('mousemove', mm); addEventListener('mouseup', mu); };
      d.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true }); d.addEventListener('touchmove', (e) => { e.stopPropagation(); if (e.touches[0]) move(e.touches[0].clientX); }, { passive: true });
      move((this.splitX || 0.5) * innerWidth);
    }
    if (!this.split && d) d.remove();
    if (d) d.querySelector('.r').textContent = (MODES.find((m) => m.id === this.mode) || MODES[0]).name;
    const b = this.panel && this.panel.querySelector('.lsplit'); if (b) { b.classList.toggle('on', this.split); }
    if (this.split) this.info('Pantalla dividida: a la izquierda la imagen final y a la derecha la vista elegida, en el mismo cuadro. Arrastra la línea para comparar. (La GPU dibuja la escena dos veces, una por lado, con recorte o «scissor».)');
  }
  renderSplit() {
    const G = this.G, rd = G.renderer, sc = G.scene, cam = G.camera, s = this.saved, v = rd.getSize(_sz), w = v.x, h = v.y, cut = Math.round(w * (this.splitX || 0.5));
    rd.setScissorTest(true);
    rd.setScissor(cut, 0, w - cut, h); rd.render(sc, cam);                                     // derecha: la vista del laboratorio
    // izquierda: se ponen un momento los materiales originales y se dibuja solo esa mitad
    const sw = this.swapped || [], back = sw.map(([o]) => [o, o.material, o.instanceColor]), bg = sc.background;
    for (const [o, m, ic] of sw) { o.material = m; if (ic) o.instanceColor = ic; } for (const [o] of s.hidden) o.visible = true; sc.background = s.bg;
    try { rd.setScissor(0, 0, cut, h); rd.render(sc, cam); }
    finally { for (const [o, m, ic] of back) { o.material = m; o.instanceColor = ic; } for (const [o] of s.hidden) o.visible = false; sc.background = bg; rd.setScissorTest(false); }
  }

  /* ───── cámara: campo de visión y plano lejano (pirámide de visión) ───── */
  buildCam(box) {
    const G = this.G, c = G.camera; this.far0 = c.far; const ins = {};
    const rows = [['fov', 'Campo de visión', 20, 120, 1, Math.round(c.fov), '°'], ['far', 'Plano lejano', 4, 300, 1, Math.min(300, Math.round(c.far)), 'm']];
    const apply = () => { c.fov = +ins.fov.value; c.far = +ins.far.value >= 300 ? this.far0 : +ins.far.value; c.updateProjectionMatrix(); if (this.orthoOn) this.orthoMatrix();
      this.info('La cámara solo dibuja lo que cae dentro de su pirámide de visión (frustum): un ángulo (campo de visión) y dos planos, el cercano y el lejano. Lo que queda más lejos que el plano lejano se recorta. Con un campo de visión grande caben más cosas pero se deforman las orillas, como un gran angular. Ahora: ' + Math.round(c.fov) + '° y ' + (c.far >= this.far0 ? 'sin límite (' + Math.round(this.far0) + ' m)' : Math.round(c.far) + ' m') + '.'); };
    for (const [k, name, mn, mx, st, v, u] of rows) {
      const r = document.createElement('label'); r.innerHTML = '<span></span><input type="range"><em></em>'; const [sp, inp, em] = r.children; sp.textContent = name; ins[k] = inp;
      Object.assign(inp, { min: mn, max: mx, step: st, value: v }); const show = () => { em.textContent = k === 'far' && +inp.value >= 300 ? 'todo' : inp.value + ' ' + u; };
      inp.oninput = () => { show(); apply(); }; show(); box.appendChild(r);
    }
    const rb = document.createElement('button'); rb.textContent = 'CÁMARA NORMAL'; rb.onclick = () => { ins.fov.value = this.G.capture.photo ? Math.round(this.G.capture.photo.fov) : 75; ins.far.value = 300; for (const i of Object.values(ins)) i.oninput(); }; box.appendChild(rb);
  }

  /* ───── luz principal (la luna): dirección y altura ───── */
  sunGet() { const m = this.G.world.lights.moon, d = m.position.clone().sub(m.target.position).normalize(); return { az: Math.round((THREE.MathUtils.radToDeg(Math.atan2(-d.x, -d.z)) + 360) % 360), el: Math.round(THREE.MathUtils.radToDeg(Math.asin(d.y))) }; }
  sunSet(az, el) {
    const G = this.G, m = G.world.lights.moon, r = THREE.MathUtils.degToRad; el = THREE.MathUtils.clamp(el, 4, 88); az = ((az % 360) + 360) % 360;
    const d = new THREE.Vector3(-Math.sin(r(az)) * Math.cos(r(el)), Math.sin(r(el)), -Math.cos(r(az)) * Math.cos(r(el)));
    m.position.copy(m.target.position).addScaledVector(d, 60); m.updateMatrixWorld();
    // flecha amarilla en el centro de la arena: apunta hacia donde viene la luz (el vector L de N·L)
    if (!this.sunArrow) { const A = this.sunArrow = new THREE.ArrowHelper(d, new THREE.Vector3(0, 0.15, 0), 9, 0xffd23a, 1.6, 0.8); A.userData.lab = true; A.traverse((o) => { o.userData.lab = true; if (o.material) { o.material.depthTest = false; o.material.transparent = true; o.material.fog = false; } o.renderOrder = 992; }); G.scene.add(A); }
    this.sunArrow.setDirection(d);
    this.info('Luz direccional (la luna): todos sus rayos llegan paralelos desde la dirección L (flecha amarilla). Cada cara se ilumina según N·L: de frente a la luz es más clara y de lado se oscurece. Al bajar la luz las sombras se alargan, y la cámara ortográfica del mapa de sombras gira con ella (apaga LUZ DEL ENTORNO para verla sola). L = (' + d.x.toFixed(2) + ', ' + d.y.toFixed(2) + ', ' + d.z.toFixed(2) + ')');
    return { az, el };
  }
  dropSunArrow() { const A = this.sunArrow; if (!A) return; A.parent && A.parent.remove(A); A.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.sunArrow = null; }
  buildSun(box) {
    const st = this.sunGet(), rows = [['az', 'Dirección', 0, 359, 1], ['el', 'Altura', 4, 88, 1]], ins = {};
    for (const [k, name, mn, mx, stp] of rows) {
      const r = document.createElement('label'); r.innerHTML = '<span></span><input type="range"><em></em>'; const [sp, inp, em] = r.children; sp.textContent = name; ins[k] = inp;
      Object.assign(inp, { min: mn, max: mx, step: stp, value: st[k] }); const show = () => { em.textContent = Math.round(+inp.value) + ' °'; };
      inp.oninput = () => { this.sunSet(+ins.az.value, +ins.el.value); show(); }; show(); box.appendChild(r);
    }
    const rb = document.createElement('button'); rb.textContent = 'LUZ ORIGINAL'; rb.onclick = () => { const s0 = this.saved.moonPos; if (!s0) return; this.G.world.lights.moon.position.copy(s0); const o = this.sunGet(); ins.az.value = o.az; ins.el.value = o.el; for (const i of Object.values(ins)) i.oninput(); this.dropSunArrow(); this.info('La luna regresó a su lugar original.'); }; box.appendChild(rb);
  }

  /* ───── panel ───── */
  buildPanel() {
    const p = this.panel = document.createElement('div'); p.id = 'labPanel'; document.body.classList.add('labmode');
    p.innerHTML = '<h3>LABORATORIO GRÁFICO</h3><small>Vistas <kbd>1</kbd>…<kbd>0</kbd> <kbd>−</kbd> · la cámara se mueve como en el modo foto</small><div class="lmodes"></div><button class="ltour">▶ RECORRIDO AUTOMÁTICO (para proyectar)</button><button class="lsplit">◧ PANTALLA DIVIDIDA (comparar con la imagen final)</button><b class="lsub">CAPAS</b><div class="llayers"></div><p class="linfo"></p><b class="lsub">CÁMARA (FRUSTUM)</b><div class="lsl lcam"></div><b class="lsub">LUZ PRINCIPAL (LUNA)</b><div class="lsl lsun"></div><b class="lsub">TRANSFORMAR UN OBJETO</b><div class="ltr"><button class="lpick">ELEGIR EL ENEMIGO AL QUE APUNTAS</button><div class="lsl" hidden></div></div><pre class="lstats"></pre><button class="lexit">SALIR DEL LABORATORIO</button>';
    const md = p.querySelector('.lmodes'), ly = p.querySelector('.llayers');
    MODES.forEach((m, i) => { const b = document.createElement('button'); b.dataset.mode = m.id; b.innerHTML = '<kbd>' + (i < 9 ? i + 1 : i === 9 ? '0' : '−') + '</kbd>' + m.name; b.onclick = () => this.setMode(m.id); md.appendChild(b); });
    for (const l of LAYERS) { const b = document.createElement('button'); b.dataset.layer = l.id; b.textContent = l.name; b.onclick = () => this.toggle(l.id); ly.appendChild(b); }
    if (this.G.world.lights && this.G.world.lights.moon) { const b = document.createElement('button'); b.className = 'lshres'; b.textContent = 'RESOLUCIÓN DE SOMBRA  ' + this.G.world.lights.moon.shadow.mapSize.x + ' px'; b.onclick = () => this.shadowResNext(); ly.appendChild(b); }
    this.buildCam(p.querySelector('.lcam'));
    if (this.G.world.lights && this.G.world.lights.moon) this.buildSun(p.querySelector('.lsun'));
    p.querySelector('.lexit').onclick = () => this.close();
    p.querySelector('.lpick').onclick = () => this.pick();
    p.querySelector('.ltour').onclick = () => this.tour(!this.tourOn);
    p.querySelector('.lsplit').onclick = () => this.setSplit(!this.split);
    const stopTour = () => { if (this.tourOn && !this._tourClick) this.tour(false); }; p.addEventListener('click', stopTour, true); this.G.renderer.domElement.addEventListener('mousedown', this._tourStop = stopTour); addEventListener('keydown', this._tourKey = stopTour);
    for (const ev of ['mousedown', 'wheel', 'touchstart']) p.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });     // usar el panel no mueve la cámara
    document.body.appendChild(p); this.paintButtons();
  }
  paintButtons() { if (!this.panel) return; for (const b of this.panel.querySelectorAll('[data-layer]')) b.classList.toggle('on', !!this.L[b.dataset.layer]); }
  info(t) { this.infoTxt = t; if (this.panel) this.panel.querySelector('.linfo').textContent = t; }
}
export const LAB_MODES = MODES, LAB_LAYERS = LAYERS;
