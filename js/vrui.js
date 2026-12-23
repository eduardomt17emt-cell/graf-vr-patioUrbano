// vrui.js — interfaz dentro de VR: panel de muñeca (vida, puntaje, radar), menús flotantes con rayo láser, mensajes en el aire,
// barra del jefe (fija arriba de la vista, sigue la mirada con suavidad), indicador de daño direccional, destellos y
// viñeta de comodidad al moverse/girar. Todo se dibuja en canvas 2D y se muestra como texturas.
import * as THREE from 'three';
import { drawIcon, iconFor } from './icons.js';
import { CFG } from './config.js';
import { clamp, damp } from './util.js';
import { fmt, roundRect, wrapText, drawRadar } from './hudutil.js';
import { WEAPONS, WBY } from './arsenal.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Color();
const FONT = '"Segoe UI", system-ui, Arial, sans-serif';
const PHASE_RGB = [null, null, '#ff9a2a', '#ff3d4a'];

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
  return { cv, c: cv.getContext('2d'), tx };
}
const basic = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, fog: false, ...extra });
const str = (v) => (typeof v === 'function' ? v() : v);
const SPH_V = 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

export class VRUI {
  constructor(G, ui) {
    this.G = G; this.ui = ui; const scene = G.scene;
    this.dirty = true; this.def = null; this.boxes = []; this.hover = -1; this.flashK = 0; this.t = 0; this.wristT = 0; this.bossT = 0; this.openT = 0; this.comfort = 0;

    /* panel de menús (1.6 × 1.5 m, 1024 × 960) */
    this.mp = canvasTex(1024, 960);
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), basic(this.mp.tx, { depthTest: false })); this.panel.renderOrder = 1000; this.panel.visible = false; scene.add(this.panel);
    this.panelYaw = 0;

    /* láseres */
    const lg = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.lasers = [0, 1].map((i) => { const m = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: i ? 0x7fe9ff : 0xff7ae0, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 1001; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.dots = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.visible = false; scene.add(m); return m; });

    /* panel de muñeca (0.22 × 0.172 m, 512 × 400) — va en la mano NO dominante; abajo, las armas de cada mano (se eligen tocándolas con la otra mano) */
    this.wr = canvasTex(512, 400); this.WW = 0.22; this.WH = 0.172; this.pokeT = 0; this.slots = [];
    this.wrist = new THREE.Mesh(new THREE.PlaneGeometry(this.WW, this.WH), basic(this.wr.tx, { side: THREE.DoubleSide })); this.wrist.renderOrder = 900; this.wrist.visible = false;

    /* mensajes en el aire */
    this.tt = canvasTex(1024, 256); this.toastS = new THREE.Sprite(basic(this.tt.tx, { depthTest: false })); this.toastS.scale.set(2.0, 0.5, 1); this.toastS.renderOrder = 999; this.toastS.visible = false; scene.add(this.toastS); this.toastT = 0; this.toastDur = 1;
    this.ht = canvasTex(1024, 256); this.hintS = new THREE.Sprite(basic(this.ht.tx, { depthTest: false })); this.hintS.scale.set(1.7, 0.425, 1); this.hintS.renderOrder = 999; this.hintS.visible = false; scene.add(this.hintS); this.hintT = 0;
    this.at = canvasTex(768, 160); this.achS = new THREE.Sprite(basic(this.at.tx, { depthTest: false })); this.achS.scale.set(1.2, 0.25, 1); this.achS.renderOrder = 999; this.achS.visible = false; scene.add(this.achS); this.achT = 0;

    /* barra del jefe: arriba de la vista, a 3.2 m (sigue la mirada con retraso, sin pegarse a la cabeza) */
    this.bb = canvasTex(1024, 176); this.bossM = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.292), basic(this.bb.tx, { depthTest: false })); this.bossM.renderOrder = 998; this.bossM.visible = false; scene.add(this.bossM); this.boss = null; this.bossYaw = 0;

    /* viñeta aditiva pegada a la cabeza: daño (rojo), arcos de dirección del golpe y destellos suaves */
    this.dirs = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 0)); this.dirI = 0; this.flashC = new THREE.Vector3();
    this.vig = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uA: { value: 0 }, uD: { value: this.dirs }, uF: { value: this.flashC } },
      vertexShader: SPH_V,
      fragmentShader: `varying vec3 vP; uniform float uA; uniform vec4 uD[4]; uniform vec3 uF;
        void main(){ float a = acos(clamp(-vP.z, -1.0, 1.0)); float k = smoothstep(0.38, 0.82, a); vec3 col = vec3(1.0, 0.07, 0.1) * k * uA;
          vec2 sp = normalize(vP.xy + vec2(1e-5)); float band = smoothstep(0.36, 0.66, a) * (1.0 - smoothstep(1.2, 1.6, a));
          for (int i = 0; i < 4; i++) { float m = max(0.0, dot(sp, uD[i].xy)); col += mix(vec3(1.0, 0.1, 0.12), vec3(1.0, 0.7, 0.15), uD[i].w) * pow(m, 9.0) * band * uD[i].z; }
          col += uF * (0.3 + 0.7 * k); gl_FragColor = vec4(col, 1.0); }`,
    })); this.vig.renderOrder = 997; this.vig.frustumCulled = false; this.vig.visible = false; G.camera.add(this.vig);
    /* viñeta de comodidad (oscurece los bordes al moverse o girar rápido) */
    this.dark = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, fog: false, uniforms: { uK: { value: 0 }, uR0: { value: 0.5 }, uR1: { value: 1.0 } },
      vertexShader: SPH_V, fragmentShader: 'varying vec3 vP; uniform float uK, uR0, uR1; void main(){ float a = acos(clamp(-vP.z, -1.0, 1.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(uR0, uR1, a) * uK); }',
    })); this.dark.renderOrder = 996; this.dark.frustumCulled = false; this.dark.visible = false; G.camera.add(this.dark);
  }

  /* ───── mensajes ───── */
  toast(text, secs, sub) {
    const c = this.tt.c; c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${text.length > 16 ? 84 : 110}px ${FONT}`; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = 'rgba(0,10,30,.85)'; c.strokeText(text, 512, sub ? 100 : 128, 1000);
    c.shadowColor = '#38d4ff'; c.shadowBlur = 30; c.fillStyle = '#ffffff'; c.fillText(text, 512, sub ? 100 : 128, 1000); c.shadowBlur = 0;
    if (sub) { c.font = `700 40px ${FONT}`; c.lineWidth = 8; c.strokeText(sub, 512, 202, 1000); c.fillStyle = '#ffd27a'; c.fillText(sub, 512, 202, 1000); }
    this.tt.tx.needsUpdate = true; this.toastT = secs; this.toastDur = secs; this.toastS.userData.placed = false;
  }
  // 5.3: tarjeta de jefe en el visor (presentación con punto débil, o DERROTADO con la franja que tacha el nombre)
  bossCard(k, label, name, sub, foot, acc = '#ff5a3c', secs = 3) {
    const c = this.tt.c, out = k === 'outro'; c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.18, 'rgba(2,6,16,.82)'); g.addColorStop(0.82, 'rgba(2,6,16,.82)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 1024, 256);
    c.fillStyle = acc; c.fillRect(140, 30, 744, 3); c.fillRect(140, 223, 744, 3);
    c.font = `800 26px ${FONT}`; c.fillStyle = acc; c.fillText(label.split('').join(' '), 512, 56, 900);
    c.font = `900 ${name.length > 10 ? 74 : 92}px ${FONT}`; c.shadowColor = acc; c.shadowBlur = 26; c.fillStyle = out ? 'rgba(255,255,255,.6)' : '#fff'; c.fillText(name, 512, 118, 960); c.shadowBlur = 0;
    if (out) { const w = Math.min(960, c.measureText(name).width) + 40; c.fillStyle = acc; c.shadowColor = acc; c.shadowBlur = 16; c.fillRect(512 - w / 2, 114, w, 10); c.shadowBlur = 0; }
    c.font = `${out ? 900 : 700} ${out ? 40 : 32}px ${FONT}`; c.fillStyle = out ? '#fff' : '#d6e2f5'; c.fillText(out ? 'D E R R O T A D O' : sub, 512, 172, 960);
    if (foot) { c.font = `700 24px ${FONT}`; c.fillStyle = out ? '#c9d8f2' : '#ffd27a'; c.fillText(foot, 512, 204, 960); }
    this.tt.tx.needsUpdate = true; this.toastT = secs; this.toastDur = secs; this.toastS.userData.placed = false;
  }
  // aviso en el visor: el texto se acomoda en hasta 4 renglones (antes era uno solo y los mensajes largos se cortaban con «…»)
  hint(text, secs) {
    const c = this.ht.c, L = []; c.clearRect(0, 0, 1024, 256); c.font = `600 36px ${FONT}`;
    let ln = ''; for (const w of String(text).split(/\s+/)) { const t = ln ? ln + ' ' + w : w; if (c.measureText(t).width > 940 && ln) { L.push(ln); ln = w; } else ln = t; } if (ln) L.push(ln);
    if (L.length > 4) { L.length = 4; L[3] = L[3].replace(/\s*\S*$/, '') + '…'; }
    const lh = 44, h = L.length * lh + 34, y0 = Math.round((256 - h) / 2);
    c.fillStyle = 'rgba(5,12,30,.8)'; roundRect(c, 4, y0, 1016, h, 24); c.fill(); c.strokeStyle = 'rgba(120,200,255,.5)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#d9ecff'; c.textBaseline = 'middle'; c.textAlign = 'center'; L.forEach((l, k) => c.fillText(l, 512, y0 + 17 + lh * (k + 0.5), 980));
    this.ht.tx.needsUpdate = true; this.hintT = Math.max(secs || 4, 1.6 + L.length * 1.4); this.hintS.userData.placed = false;
  }
  achievement(a) {
    const c = this.at.c; c.clearRect(0, 0, 768, 160); c.fillStyle = 'rgba(8,14,32,.9)'; roundRect(c, 4, 4, 760, 152, 30); c.fill(); c.strokeStyle = a.c; c.lineWidth = 4; c.stroke();
    badge(c, 82, 80, 52, a.g, a.c, true); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `800 24px ${FONT}`; c.fillStyle = '#ffd27a'; c.fillText('LOGRO DESBLOQUEADO', 156, 52);
    c.font = `900 40px ${FONT}`; c.fillStyle = '#fff'; c.fillText(a.title, 156, 96, 590); c.font = `500 22px ${FONT}`; c.fillStyle = '#b9cae6'; c.fillText(a.desc, 156, 130, 590);
    this.at.tx.needsUpdate = true; this.achT = 3.4; this.achS.userData.placed = false;
  }
  bossBar(show, boss) { this.boss = show ? boss : null; if (!show) this.bossM.visible = false; else if (!this.bossM.visible) this.bossYaw = this.yawNow(); this.bossT = 0; }
  // dirección del golpe: ang = 0 al frente (arriba de la vista), +π/2 a la derecha
  damageFrom(ang, k, warn) { const d = this.dirs[this.dirI = (this.dirI + 1) % 4]; d.set(Math.sin(ang), Math.cos(ang), k, warn ? 1 : 0); }
  flash(css, a) { _c.set(css); this.flashC.set(_c.r, _c.g, _c.b).multiplyScalar(a * 0.8); this.flashK = 1; }
  yawNow() { this.G.camera.getWorldDirection(_v); return Math.atan2(_v.x, _v.z); }

  /* ───── menús ───── */
  // 111 · menús más grandes (ajuste 100 / 130 / 160 %) y un poco más cerca para leerlos sin esfuerzo
  applyScale() { const k = (this.G.settings && this.G.settings.vrMenu) || 1.3; this.panel.scale.setScalar(k); this.panelDist = 1.6 + 0.25 * (k - 1); }
  openMenu(def) { this.def = def; this.dirty = true; this.hover = -1; this.openT = 0; this.applyScale(); this.placePanel(true); }
  closeMenu() { this.def = null; this.panel.visible = false; for (const l of this.lasers) l.visible = false; for (const d of this.dots) d.visible = false; }

  placePanel(snap) {
    const G = this.G; G.camera.getWorldDirection(_v); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize(); const yaw = Math.atan2(_v.x, _v.z);
    if (snap) this.panelYaw = yaw; else { let d = yaw - this.panelYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.55) this.panelYaw += d * 0.08; }
    const dir = _w.set(Math.sin(this.panelYaw), 0, Math.cos(this.panelYaw)); this.panel.position.set(G.head.x + dir.x * (this.panelDist || 1.7), clamp(G.head.y - 0.05, 0.9, 2.4), G.head.z + dir.z * (this.panelDist || 1.7));
    this.panel.rotation.set(0, this.panelYaw + Math.PI, 0);
  }

  layout(def) {                                                                         // si el menú no cabe en el panel, se achica el texto y los botones (hasta 3 veces) en lugar de cortarse abajo
    const lim = 944 - (str(def.foot) ? 40 : 0);
    for (const k of [1, 0.86, 0.75, 0.66]) { this._layout(def, k, lim); let b = 0; for (const x of this.boxes) b = Math.max(b, x.y + x.h); if (b <= lim) break; }
  }
  _layout(def, k, lim) {
    const c = this.mp.c, W = 1024, boxes = [], kb = Math.max(0.78, k); let y = 116;
    const L = { lines: [], stats: null, badges: null, rows: null, items: [], view: null };
    if (def.view) { L.view = { y, h: 320 }; y += 332; }          // hueco para el visor 3D (bestiario)
    for (const ln of def.lines || []) { if (ln && ln.vr === false) continue; const o = typeof ln === 'string' ? { t: ln } : ln, t = str(o.t), big = o.cls === 'big', rank = o.cls === 'rank', small = o.cls === 'small'; const fs = Math.round((rank ? 120 : big ? 40 : small ? 22 : 28) * k); c.font = `${rank || big ? 900 : 500} ${fs}px ${FONT}`; const h = rank ? Math.round(130 * k) : (Math.ceil(c.measureText(t).width / 820) * (fs + 8)); L.lines.push({ t, y: y + fs, fs, big, rank, small, color: o.color }); y += h + Math.round(6 * k); }
    if (def.stats) { L.stats = { y, items: def.stats }; y += Math.ceil(def.stats.length / 3) * 88 + 8; }
    if (def.badges) { const B = str(def.badges); L.badges = { y, items: B }; y += Math.ceil(B.length / 2) * 118 + 6; }
    if (def.rows) { const R = str(def.rows); L.rows = { y, R }; y += 42 * (Math.max(1, R.data.length) + 1) + 12; }
    if (def.cards && def.cards.length) {                                                // (cardCols: varias filas de tarjetas, p. ej. los 6 capítulos en 3 × 2)
      const N = def.cards.length, cols = def.cardCols || N, rows = Math.ceil(N / cols), n = Math.min(N, cols), gap = n > 3 ? 14 : 22, cw = Math.min(300, Math.floor((W - 56 - (n - 1) * gap) / n)), x0 = (W - (n * cw + (n - 1) * gap)) / 2, ch = Math.round((def.cardH || 380) * k);
      def.cards.forEach((cd, i) => { const r = Math.floor(i / cols), cI = i % cols, last = r === rows - 1 && N % cols ? (cols - (N % cols)) * (cw + gap) / 2 : 0; boxes.push({ x: x0 + last + cI * (cw + gap), y: y + r * (ch + 12), w: cw, h: ch, card: cd, i, onClick: cd.onClick, small: n > 3 || !!def.cardCols }); }); y += rows * (ch + 12) + 8;
    }
    const items = (def.items || []).filter((it) => !it.input && it.vr !== false), grid = !!def.grid;
    const rows = grid ? Math.ceil(items.length / 2) : items.length, gap = Math.round((grid ? 12 : 14) * kb), fit = rows ? Math.floor((lim - y) / rows) - gap : 99;   // si no caben, los botones se hacen más bajos
    items.forEach((it, k) => {
      const col = grid ? k % 2 : 0, cw = grid ? 452 : 560, lone = grid && k === items.length - 1 && k % 2 === 0, x0 = lone ? (W - 452) / 2 : grid ? 48 + col * 476 : (W - 560) / 2, bh = Math.max(Math.round(54 * kb), Math.min(grid ? 72 : 80, fit));
      if (it.dec) { const bw = grid ? 70 : 96; boxes.push({ x: x0, y, w: bw, h: bh, onClick: () => { it.dec(); this.dirty = true; this.ui.refresh(); }, step: '−' }); boxes.push({ x: x0 + cw - bw, y, w: bw, h: bh, onClick: () => { it.inc(); this.dirty = true; this.ui.refresh(); }, step: '+' }); L.items.push({ y, h: bh, label: str(it.label), step: true, x0, cw }); }
      else { const b = { x: x0, y, w: cw, h: bh, onClick: it.onClick, label: str(it.label), primary: !!it.primary, dim: !!it.dim, item: it }; boxes.push(b); }
      if (!grid || col === 1 || k === items.length - 1) y += bh + gap;
    });
    this.L = L; this.boxes = boxes; this.layoutDef = def;
  }

  drawMenu() {
    const def = this.def, c = this.mp.c, W = 1024, H = 960; this.layout(def); const L = this.L;
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(18,34,70,.96)'); g.addColorStop(1, 'rgba(6,10,24,.97)'); c.fillStyle = g; roundRect(c, 6, 6, W - 12, H - 12, 44); c.fill();
    c.strokeStyle = 'rgba(120,210,255,.7)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(255,122,26,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(70, 112); c.lineTo(W - 70, 112); c.stroke();
    const title = str(def.title); c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = `900 ${title.length > 14 ? 58 : 70}px ${FONT}`; c.shadowColor = '#38d4ff'; c.shadowBlur = 24; c.fillStyle = '#fff'; c.fillText(title, W / 2, 92, 960); c.shadowBlur = 0;
    if (L.view) { c.fillStyle = 'rgba(56,212,255,.09)'; roundRect(c, W / 2 - 168, L.view.y - 6, 336, 332, 26); c.fill(); }
    if (L.view && def.viewDraw && def.view.width) c.drawImage(def.view, W / 2 - 160, L.view.y, 320, 320);   // (un lienzo 2D, p. ej. el retrato de un personaje, se dibuja aquí mismo)
    for (const l of L.lines) { c.font = `${l.rank || l.big ? 900 : 500} ${l.fs}px ${FONT}`; c.fillStyle = l.color || (l.rank ? '#ff7a1a' : l.big ? '#ffe36a' : l.small ? '#93a6c8' : '#cfe0ff'); if (l.rank) { c.shadowColor = '#ff7a1a'; c.shadowBlur = 30; } wrapText(c, l.t, W / 2, l.y, 880, l.fs + 8, 'center'); c.shadowBlur = 0; }
    if (L.stats) L.stats.items.forEach(([k, v], i) => { const x = 62 + (i % 3) * 318, y = L.stats.y + Math.floor(i / 3) * 88; c.fillStyle = 'rgba(255,255,255,.07)'; roundRect(c, x, y, 300, 78, 14); c.fill(); c.textAlign = 'left'; c.font = `600 21px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText(k, x + 16, y + 28, 270); c.font = `900 34px ${FONT}`; c.fillStyle = '#fff'; c.fillText(String(v), x + 16, y + 66, 270); });
    if (L.badges) L.badges.items.forEach((a, i) => {
      const x = 44 + (i % 2) * 476, y = L.badges.y + Math.floor(i / 2) * 118; c.fillStyle = a.got ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.035)'; roundRect(c, x, y, 460, 108, 18); c.fill();
      badge(c, x + 56, y + 54, 38, a.got ? a.g : '?', a.got ? a.c : '#3a4660', a.got); c.textAlign = 'left'; c.font = `800 26px ${FONT}`; c.fillStyle = a.got ? '#fff' : '#8090ad'; c.fillText(a.title, x + 108, y + 40, 340);
      c.font = `500 19px ${FONT}`; c.fillStyle = a.got ? '#b9cae6' : '#6d7c98'; wrapText(c, a.desc, x + 108, y + 68, 340, 22);
    });
    if (L.rows) {
      const { R } = L.rows, x0 = 72, tw = 880, sum = R.cols.reduce((s, k) => s + k.w, 0); let y = L.rows.y + 30;
      const cell = (txt, i, fy, bold, col) => { let x = x0; for (let j = 0; j < i; j++) x += R.cols[j].w / sum * tw; const w = R.cols[i].w / sum * tw, a = R.cols[i].a || 'left'; c.textAlign = a; c.font = `${bold ? 800 : 600} 26px ${FONT}`; c.fillStyle = col; c.fillText(String(txt), a === 'right' ? x + w - 8 : a === 'center' ? x + w / 2 : x + 8, fy, w - 12); };
      R.cols.forEach((k, i) => cell(k.t, i, y, true, '#93a6c8')); y += 42;
      if (!R.data.length) { c.textAlign = 'center'; c.font = `500 26px ${FONT}`; c.fillStyle = '#7e90b0'; c.fillText(R.empty || 'Sin registros todavía', W / 2, y); }
      R.data.forEach((row, r) => { if (r === R.hl) { c.fillStyle = 'rgba(255,154,42,.22)'; roundRect(c, x0 - 8, y - 30, tw + 16, 40, 10); c.fill(); } row.forEach((v, i) => cell(v, i, y, i === 0 || r === R.hl, r === R.hl ? '#ffd27a' : '#e1ebff')); y += 42; });
    }
    this.boxes.forEach((b, idx) => {
      const hov = idx === this.hover;
      if (b.card) {
        const cd = b.card, sm = b.small, col = cd.col || '#38d4ff';
        c.globalAlpha = cd.off ? 0.55 : 1; c.fillStyle = hov ? 'rgba(60,110,200,.8)' : 'rgba(30,60,120,.6)'; roundRect(c, b.x, b.y, b.w, b.h, 22); c.fill(); c.strokeStyle = hov ? '#ff9a3a' : col; c.lineWidth = hov ? 6 : 3.5; c.stroke();
        c.fillStyle = col; c.globalAlpha *= 0.9; roundRect(c, b.x + 14, b.y + 12, b.w - 28, 7, 3.5); c.fill(); c.globalAlpha = cd.off ? 0.55 : 1;
        if (iconFor(cd.tag)) { const is = Math.round(Math.min(b.w, b.h) * 0.34); c.globalAlpha *= 0.16; drawIcon(c, cd.tag, b.x + b.w - is - 12, b.y + b.h - is - 12, is, col, 1.6); c.globalAlpha = cd.off ? 0.55 : 1; }   // 5.2: ícono de la categoría como marca de agua
        c.textAlign = 'left'; c.font = `800 ${sm ? 17 : 20}px ${FONT}`; c.fillStyle = col; c.fillText((cd.rname ? cd.rname + ' · ' : '') + (cd.tag || 'MEJORA'), b.x + 16, b.y + 50, b.w - 60);
        let fs = sm ? 28 : 34; c.font = `900 ${fs}px ${FONT}`; const longW = () => Math.max(...String(cd.title).split(' ').map((w) => c.measureText(w).width)); while (fs > 18 && longW() > b.w - 32) { fs -= 2; c.font = `900 ${fs}px ${FONT}`; }   // una palabra larga achica la letra en vez de salirse
        c.fillStyle = '#fff'; const th = wrapText(c, cd.title, b.x + 16, b.y + 96, b.w - 32, Math.round(fs * 1.17));
        c.font = `500 ${sm ? 21 : 25}px ${FONT}`; c.fillStyle = '#c4d4f0';
        { const lh = sm ? 27 : 32, y0 = b.y + 96 + th + (sm ? 16 : 22), /* 5.3: si no cabe ni un renglón, la descripción no se dibuja */ room = Math.floor((b.y + b.h - (sm ? 40 : 46) - y0) / lh) + 1, W2 = b.w - 32, L = [];   // la descripción usa solo los renglones que caben sobre el pie
          let ln = ''; for (const w of String(cd.desc || '').split(' ')) { const tt = ln ? ln + ' ' + w : w; if (c.measureText(tt).width > W2 && ln) { L.push(ln); ln = w; } else ln = tt; } if (ln) L.push(ln);
          if (room < 1) L.length = 0; else if (L.length > room) { L.length = room; L[room - 1] = L[room - 1].replace(/\s*\S*$/, '') + '…'; } c.textAlign = 'left'; L.forEach((t, i) => c.fillText(t, b.x + 16, y0 + i * lh)); }
        c.textAlign = 'left'; c.font = `800 ${sm ? 17 : 20}px ${FONT}`; c.fillStyle = '#ffd27a'; const lvl = cd.foot || (cd.lv > 1 ? 'NIVEL ' + cd.lv + ' / ' + cd.max : cd.max > 1 && cd.max < 90 ? 'hasta nivel ' + cd.max : ''); if (lvl) c.fillText(lvl, b.x + 16, b.y + b.h - 18, b.w - 30);
        c.textAlign = 'right'; c.font = `900 28px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText(String(b.i + 1), b.x + b.w - 16, b.y + 52); c.globalAlpha = 1;
      } else if (b.step) {
        c.fillStyle = hov ? 'rgba(80,140,240,.85)' : 'rgba(40,80,150,.6)'; roundRect(c, b.x, b.y, b.w, b.h, 18); c.fill(); c.textAlign = 'center'; c.font = `900 50px ${FONT}`; c.fillStyle = '#fff'; c.fillText(b.step, b.x + b.w / 2, b.y + b.h / 2 + 17);
      } else {
        const lbl = str(b.item.label); c.fillStyle = b.primary ? (hov ? '#ffc060' : '#ff9a2a') : (hov ? 'rgba(80,140,240,.85)' : b.dim ? 'rgba(40,60,100,.45)' : 'rgba(40,80,150,.6)'); roundRect(c, b.x, b.y, b.w, b.h, 20); c.fill();
        if (hov) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); } c.textAlign = 'center'; c.font = `800 ${b.w < 500 ? 27 : 32}px ${FONT}`; c.fillStyle = b.primary ? '#1b0d02' : '#fff'; c.fillText(lbl, b.x + b.w / 2, b.y + b.h / 2 + 11, b.w - 24);
      }
    });
    for (const it of L.items) if (it.step) { c.textAlign = 'center'; c.font = `700 ${it.cw < 500 ? 25 : 30}px ${FONT}`; c.fillStyle = '#dce8ff'; c.fillText(it.label, it.x0 + it.cw / 2, it.y + it.h / 2 + 10, it.cw - 170); }
    const foot = str(def.foot); if (foot) { c.textAlign = 'center'; c.font = `500 22px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText(foot, W / 2, H - 28, 960); }
    this.mp.tx.needsUpdate = true; this.dirty = false;
  }

  /* ───── panel de muñeca (mano no dominante) ───── */
  wristHand() { return this.G.settings.lefty ? 'right' : 'left'; }
  attachWrist() {
    const G = this.G, inp = G.input, o = inp.map[this.wristHand()]; this.wrist.parent && this.wrist.parent.remove(this.wrist);
    if (o >= 0) { inp.ctrl[o].add(this.wrist); this.wrist.position.set(0, 0.085, 0.13); this.wrist.rotation.set(-Math.PI / 2 + 0.55, 0, 0); this.wrist.visible = true; } else this.wrist.visible = false;
  }
  drawWrist() {
    const G = this.G, c = this.wr.c, P = G.player, S = G.score; c.clearRect(0, 0, 512, 400);
    c.fillStyle = 'rgba(6,12,28,.88)'; roundRect(c, 3, 3, 506, 394, 22); c.fill(); c.strokeStyle = 'rgba(120,210,255,.8)'; c.lineWidth = 3; c.stroke();
    const Wp = G.weapons, noHud = G.mods && G.mods.has('nohud') && G.state !== 'menu';                              // modificador SIN HUD: solo quedan las armas
    if (noHud) { c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = `900 40px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText('SIN HUD', 256, 150); c.font = `700 17px ${FONT}`; c.fillText('Modificador activo: puntos ×' + (G.modMult || 1).toFixed(2), 256, 190); } else {
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = `800 18px ${FONT}`; c.fillStyle = '#93a6c8'; const SY = G.story && G.story.active && G.story.step ? G.story : null; c.fillText(SY ? 'CAP. ' + SY.ch.n + ' · MISIÓN ' + (SY.stepI + 1) + '/' + SY.ch.steps.length : 'OLEADA' + (G.demo ? '  · DEMO' : ''), 20, 34, 270); c.font = `900 44px ${FONT}`; c.fillStyle = '#fff'; c.fillText(G.tutorial && G.tutorial.on ? '–' : String(G.wave), 20, 78);
    c.font = `700 17px ${FONT}`; c.fillStyle = '#38d4ff'; const left = G.tutorial && G.tutorial.on ? 'TUTORIAL ' + Math.min(G.tutorial.STEPS.length, Math.max(1, G.tutorial.i + 1)) + '/' + G.tutorial.STEPS.length : G.waves.phase === 'intro' ? 'PREPÁRATE' : G.waves.phase === 'fight' ? G.waves.remaining() + ' enemigos' : ''; c.fillText(SY && G.waves.phase !== 'intro' ? SY.goalText(SY.step) : left, 20, 102, 280);   // 5.2: en la historia, la meta de la misión
    c.font = `900 38px ${FONT}`; c.fillStyle = '#ffe36a'; c.fillText(fmt(S.value), 20, 150); c.font = `800 22px ${FONT}`; c.fillStyle = '#ff9a3a'; c.fillText(S.combo > 0 ? '×' + S.mult + '  COMBO ' + S.combo : '', 20, 178);
    const bar = (x, y, w, h, f, col, bg = 'rgba(255,255,255,.14)') => { c.fillStyle = bg; roundRect(c, x, y, w, h, h / 2); c.fill(); c.fillStyle = col; roundRect(c, x, y, Math.max(h, w * clamp(f, 0, 1)), h, h / 2); c.fill(); };
    c.font = `800 15px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText('VIDA', 20, 208); bar(20, 214, 270, 20, P.hp / P.hpMax, P.hp < 30 ? '#ff3d4a' : '#3ee88a'); if (P.shield > 0) bar(20, 238, 270, 9, P.shield / P.shieldMax, '#5aa0ff');
    c.fillStyle = '#93a6c8'; c.fillText('TIEMPO BALA', 20, 268); bar(20, 274, 270, 12, P.energy / 100, P.slow ? '#e0a8ff' : '#9d6bff'); c.fillStyle = '#93a6c8'; c.fillText('ESQUIVA', 20, 304); bar(92, 294, 56, 10, 1 - P.dashCd / (CFG.DASH_CD * P.dashCdMult), '#38d4ff');
    const pr = (P.pulse || 0) >= 100; c.fillStyle = pr ? '#8fe9ff' : '#93a6c8'; c.fillText('PULSO', 160, 304); bar(218, 294, 72, 10, (P.pulse || 0) / 100, pr ? (Math.sin(this.t * 10) > 0 ? '#ffffff' : '#8fe9ff') : '#2a8cff');
    c.font = `900 26px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(String(Math.ceil(P.hp)), 292, 208);
    drawRadar(c, 398, 112, 94, G, this.t);
    // calor y munición de cada mano
    c.textAlign = 'center';
    Wp.w.forEach((w, i) => { const W = WBY[w.wid], x = 318 + i * 90; c.font = `800 13px ${FONT}`; c.fillStyle = i ? '#7fe9ff' : '#ff8ae6'; c.fillText(W.short, x + 38, 230, 84); bar(x, 238, 76, 12, w.heat / 100, w.lock > 0 ? '#ff3d4a' : i ? '#38d4ff' : '#ff5ad9'); c.font = `700 13px ${FONT}`; c.fillStyle = '#dce8ff'; c.fillText(W.ammoMax ? String(Wp.ammo[w.wid]) : '∞', x + 38, 266); });
    c.font = `800 15px ${FONT}`; c.fillStyle = '#ffcf6a'; c.fillText('CHATARRA ' + fmt(G.scrap), 398, 288);
    const bf = P.overT > 0 ? 'SOBRECARGA ' + Math.ceil(P.overT) + ' s' : P.adrOn ? 'ADRENALINA' : P.counterT > 0 ? 'CONTRAATAQUE' : '';   // 5.4: efectos activos también en la muñeca
    c.font = `700 13px ${FONT}`; c.fillStyle = bf ? '#ff7ad0' : '#7e90b0'; const ev = G.events.cur; c.fillText(bf && !(G.settings.fps && G.fpsText) ? bf : G.settings.fps && G.fpsText ? G.fpsText.split(' · ').slice(0, 3).join(' · ') : ev === 'blitz' ? 'RELÁMPAGO ' + Math.ceil(G.events.blitzT) + ' s' : ev ? G.events.name() : (G.settings.lefty ? 'B = pausa' : 'Y = pausa'), 398, 304, 186);
    }
    // armas por mano (toca un icono con la otra mano para elegir)
    this.slots.length = 0; c.textAlign = 'center';
    for (let i = 0; i < 2; i++) {
      const y = 316 + i * 40, sel = Wp.w[i].wid; c.font = `900 13px ${FONT}`; c.fillStyle = i ? '#7fe9ff' : '#ff8ae6'; c.fillText(i ? 'DER' : 'IZQ', 26, y + 23);
      const nW = WEAPONS.length, sw = Math.min(85, (456 - (nW - 1) * 4) / nW);                      // con más armas, iconos más angostos
      WEAPONS.forEach((W, k) => { const x = 50 + k * (sw + 4), un = Wp.unlocked.has(W.id), on = sel === W.id, ok = Wp.usable(W.id); c.globalAlpha = un ? (ok ? 1 : 0.5) : 0.28; c.fillStyle = on ? (i ? 'rgba(56,212,255,.55)' : 'rgba(255,90,217,.5)') : 'rgba(255,255,255,.1)'; roundRect(c, x, y, sw, 34, 9); c.fill(); if (on) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
        c.font = `800 ${sw < 70 ? 12 : 13}px ${FONT}`; c.fillStyle = '#fff'; c.fillText(un ? (sw < 70 ? W.tag || W.short : W.short) : (sw < 70 ? '' : 'OL. ') + W.unlock, x + sw / 2, y + 22, sw - 5); c.globalAlpha = 1; if (un) this.slots.push({ x, y, w: sw, h: 34, hand: i, id: W.id }); });
    }
    this.wr.tx.needsUpdate = true;
  }
  // tocar con la punta del otro control un icono del panel de muñeca = elegir esa arma para esa mano
  poke(rdt) {
    const G = this.G; this.pokeT -= rdt; if (this.pokeT > 0 || !this.wrist.visible || G.state !== 'playing') return;
    const other = G.input.hands[this.wristHand() === 'left' ? 1 : 0]; if (!other.present) return;
    _o.copy(other.pos); this.wrist.worldToLocal(_o); if (Math.abs(_o.z) > 0.035) return;
    const px = (_o.x / this.WW + 0.5) * 512, py = (0.5 - _o.y / this.WH) * 400;
    for (const sl of this.slots) if (px >= sl.x && px <= sl.x + sl.w && py >= sl.y && py <= sl.y + sl.h) { this.pokeT = 0.45; if (G.weapons.select(sl.hand, sl.id)) { this.wristT = 0; G.input.hapticBoth(0.35, 40); } return; }
  }

  drawBoss() {
    const b = this.boss, c = this.bb.c, W = 1024, H = 176, ph = (b.mini ? b.mphase : b.phase) || 1, col = PHASE_RGB[ph] || b.accent || '#b06bff', f = clamp(b.hp / b.maxHp, 0, 1); c.clearRect(0, 0, W, H);
    const fury = !!b.fury, pk = fury ? 0.5 + 0.5 * Math.sin(this.G.rtime * 9) : 0;                                   // 5.3: FURIA FINAL: borde rojo que late
    c.fillStyle = 'rgba(6,10,24,.82)'; roundRect(c, 4, 4, W - 8, H - 8, 26); c.fill(); c.strokeStyle = fury ? 'rgba(255,' + Math.round(60 + 60 * pk) + ',40,1)' : col; c.lineWidth = fury ? 6 + 4 * pk : 4; c.stroke();
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = `900 44px ${FONT}`; c.fillStyle = '#fff'; c.shadowColor = col; c.shadowBlur = 18; c.fillText(b.title || 'JEFE', 30, 56); c.shadowBlur = 0;
    const tw = c.measureText(b.title || 'JEFE').width; c.font = `600 22px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.62)'; c.fillText(b.subtitle || '', 30 + tw + 18, 54, Math.max(60, W - 260 - tw));
    c.textAlign = 'right'; c.font = `900 38px ${FONT}`; c.fillStyle = col; c.fillText(b.phaseLabel || 'FASE ' + ph, W - 30, 56);
    const x0 = 30, bw = W - 60, gap = 12, sw = (bw - 2 * gap) / 3;
    for (let i = 0; i < 3; i++) { const x = x0 + i * (sw + gap), k = clamp((f - i / 3) * 3, 0, 1); c.fillStyle = 'rgba(255,255,255,.12)'; roundRect(c, x, 78, sw, 38, 10); c.fill(); if (k > 0) { c.fillStyle = col; roundRect(c, x, 78, Math.max(14, sw * k), 38, 10); c.fill(); } }
    if (!b.mini && b.type === 'boss' && !fury) { c.fillStyle = '#ff5a3c'; c.fillRect(x0 + sw * 0.6 - 2, 72, 4, 50); }   // marca del 20 % (FURIA FINAL)
    const pp = b.pips() || [], pw = pp.length ? Math.min(90, (bw - 14 * (pp.length - 1)) / pp.length) : 0, px = W / 2 - (pw * pp.length + 14 * (pp.length - 1)) / 2;
    pp.forEach((alive, i) => { c.fillStyle = alive ? '#4fe0ff' : '#35435e'; roundRect(c, px + i * (pw + 14), 132, pw, 14, 7); c.fill(); });
    this.bb.tx.needsUpdate = true;
  }

  /* ───── por cuadro ───── */
  update(rdt, s) {
    const G = this.G, vr = G.renderer.xr.isPresenting; this.t += rdt;
    this.vig.visible = this.dark.visible = vr;
    if (!vr) { this.panel.visible = false; this.wrist.visible = false; this.toastS.visible = this.hintS.visible = this.achS.visible = this.bossM.visible = false; for (const l of this.lasers) l.visible = false; for (const d of this.dots) d.visible = false; return; }
    // viñetas
    const P = G.player; this.vig.material.uniforms.uA.value = clamp(G.fx.hurt * 0.85 + (P.hp < 30 && P.alive ? 0.12 + 0.06 * Math.sin(this.t * 6) : 0), 0, 0.9);
    for (const d of this.dirs) d.z = Math.max(0, d.z - rdt * 1.15);
    this.flashK = Math.max(0, this.flashK - rdt * 1.8); if (this.flashK <= 0) this.flashC.set(0, 0, 0); else this.flashC.multiplyScalar(Math.pow(0.1, rdt * 1.8));
    const vk = { suave: 0.65, fuerte: 1 }[G.settings.vignette] || 0, moving = G.state === 'playing' ? clamp(Math.hypot(P.vel.x, P.vel.z) / CFG.WALK * 0.75 + Math.abs(P.turnRate || 0) / 140 + (P.dashT > 0 ? 1 : 0), 0, 1) : 0;
    this.comfort = damp(this.comfort, vk * moving, moving * vk > this.comfort ? 10 : 3.5, rdt); const du = this.dark.material.uniforms; du.uK.value = this.comfort * 0.92; du.uR0.value = G.settings.vignette === 'fuerte' ? 0.36 : 0.5; du.uR1.value = G.settings.vignette === 'fuerte' ? 0.8 : 0.98;
    this.blink = Math.max(0, (this.blink || 0) - rdt / 0.2); if (this.blink > 0) { const b = Math.min(1, this.blink * 1.6); du.uK.value = Math.max(du.uK.value, b); du.uR0.value += (-1 - du.uR0.value) * b; du.uR1.value += (0.02 - du.uR1.value) * b; }   // parpadeo del teletransporte
    this.dark.visible = this.comfort > 0.01 || this.blink > 0;
    // muñeca
    const wh = this.wristHand(), key = wh + G.input.map[wh]; if (this.wristKey !== key) { this.wristKey = key; this.attachWrist(); }
    this.wrist.visible = G.input.map[wh] >= 0 && G.state !== 'menu' && !this.def;
    if (this.wrist.visible && (this.wristT -= rdt) <= 0) { this.wristT = 0.1; this.drawWrist(); }
    if (this.wrist.visible) { this.wrist.updateMatrixWorld(true); this.poke(rdt); }

    // mensajes (aparecen frente a la mirada y se quedan quietos)
    G.camera.getWorldDirection(_v); _v.y = 0; _v.normalize();
    if (this.toastT > 0) {
      this.toastT -= rdt; const S = this.toastS; if (!S.userData.placed) { S.userData.placed = true; S.position.set(G.head.x + _v.x * 3.0, G.head.y + 0.35, G.head.z + _v.z * 3.0); }
      const k = 1 - this.toastT / this.toastDur; S.visible = this.toastT > 0; S.material.opacity = k < 0.1 ? k / 0.1 : k > 0.8 ? clamp((1 - k) / 0.2, 0, 1) : 1; S.position.y += rdt * 0.03;
    } else this.toastS.visible = false;
    if (this.hintT > 0) {
      this.hintT -= rdt; const S = this.hintS; if (!S.userData.placed) { S.userData.placed = true; S.position.set(G.head.x + _v.x * 2.4, G.head.y - 0.42, G.head.z + _v.z * 2.4); }
      S.visible = true; S.material.opacity = clamp(this.hintT / 0.5, 0, 1);
    } else this.hintS.visible = false;
    if (this.achT > 0) {
      this.achT -= rdt; const S = this.achS; if (!S.userData.placed) { S.userData.placed = true; S.position.set(G.head.x + _v.x * 2.4, G.head.y - 0.78, G.head.z + _v.z * 2.4); }
      S.visible = true; S.material.opacity = clamp(Math.min(this.achT / 0.4, (3.4 - this.achT) / 0.25), 0, 1);
    } else this.achS.visible = false;

    // barra del jefe arriba de la vista
    if (this.boss && !this.boss.dead && !this.def) {
      const M = this.bossM; let d = this.yawNow() - this.bossYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.35) this.bossYaw += d * Math.min(1, rdt * 3);
      M.position.set(G.head.x + Math.sin(this.bossYaw) * 3.2, G.head.y + 1.0, G.head.z + Math.cos(this.bossYaw) * 3.2); M.lookAt(G.head.x, G.head.y + 0.25, G.head.z); M.visible = true;
      if ((this.bossT -= rdt) <= 0) { this.bossT = 0.12; this.drawBoss(); }
    } else this.bossM.visible = false;

    // menú flotante con láser
    if (this.def) {
      this.openT += rdt; this.placePanel(false); this.panel.visible = true; this.panel.updateMatrixWorld(true);
      if (this.dirty || this.layoutDef !== this.def) this.drawMenu();
      this.pointer(s);
    } else { for (const l of this.lasers) l.visible = false; for (const d of this.dots) d.visible = false; }
  }

  pointer(s) {
    const G = this.G, inv = _m.copy(this.panel.matrixWorld).invert(); let newHover = -1, hoverHand = -1;
    for (let i = 0; i < 2; i++) {
      const H = G.input.hands[i], laser = this.lasers[i], dot = this.dots[i]; if (!H.present) { laser.visible = false; dot.visible = false; continue; }
      _o.copy(H.pos).applyMatrix4(inv); _d.copy(H.dir).transformDirection(inv); let len = 3.0, hit = false, px = 0, py = 0;
      if (_d.z < -1e-4 || _d.z > 1e-4) {
        const t = -_o.z / _d.z;
        if (t > 0.05 && t < 6) { const x = _o.x + _d.x * t, y = _o.y + _d.y * t; if (Math.abs(x) <= 0.8 && Math.abs(y) <= 0.75) { hit = true; len = t * this.panel.scale.x; px = (x / 1.6 + 0.5) * 1024; py = (0.5 - y / 1.5) * 960; } }
      }
      laser.visible = true; laser.position.copy(H.pos); laser.quaternion.copy(H.quat); laser.scale.set(1, 1, len);
      dot.visible = hit; if (hit) { dot.position.copy(H.pos).addScaledVector(H.dir, len); let idx = -1; this.boxes.forEach((b, k) => { if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) idx = k; }); if (idx >= 0 && (newHover < 0 || s.fire[i])) { newHover = idx; hoverHand = i; } }
      if (hit && s.firePressed[i] && this.openT > 0.35) { const idx = this.boxes.findIndex((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h); if (idx >= 0) { G.audio.play('click'); G.input.haptic(i, 0.45, 40); this.boxes[idx].onClick(); this.dirty = true; return; } }
    }
    if (newHover !== this.hover) { this.hover = newHover; this.dirty = true; if (newHover >= 0) { G.audio.play('hover', { vol: 0.5, pitch: 0.9 + 0.04 * (newHover % 6) }); G.input.haptic(hoverHand, 0.2, 18); } }
  }
}

// insignia hexagonal con texto (logros)
export function badge(c, x, y, r, text, col, got) {
  c.save(); c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath();
  const g = c.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, got ? col : '#2a3348'); g.addColorStop(1, got ? 'rgba(10,16,34,1)' : '#151b2b'); c.fillStyle = g; c.fill(); c.lineWidth = Math.max(2, r * 0.09); c.strokeStyle = got ? col : '#46526e'; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${Math.round(r * (String(text).length > 1 ? 0.62 : 0.85))}px ${FONT}`; c.fillStyle = got ? '#fff' : '#6d7c98'; c.fillText(String(text), x, y + r * 0.04); c.restore(); c.textBaseline = 'alphabetic';
}
