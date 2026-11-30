// vrui.js — interfaz dentro de VR: panel de muñeca (vida, puntaje, radar), menús flotantes con rayo láser,
// mensajes en el aire, barra del jefe y viñeta de daño. Todo se dibuja en canvas 2D y se muestra como texturas.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp } from './util.js';
import { fmt, roundRect, wrapText, drawRadar } from './hudutil.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const FONT = '"Segoe UI", system-ui, Arial, sans-serif';

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
  return { cv, c: cv.getContext('2d'), tx };
}
const basic = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, fog: false, ...extra });

export class VRUI {
  constructor(G, ui) {
    this.G = G; this.ui = ui; const scene = G.scene;
    this.dirty = true; this.def = null; this.boxes = []; this.hover = -1; this.hoverHand = -1; this.flash = 0; this.t = 0; this.wristT = 0; this.bossT = 0; this.openT = 0;

    /* panel de menús (1.6 × 1.3 m, 1024 × 832) */
    this.mp = canvasTex(1024, 960);
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), basic(this.mp.tx, { depthTest: false })); this.panel.renderOrder = 1000; this.panel.visible = false; scene.add(this.panel);
    this.panelYaw = 0;

    /* láseres */
    const lg = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.lasers = [0, 1].map((i) => { const m = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: i ? 0x7fe9ff : 0xff7ae0, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 1001; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.dots = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 1002; m.visible = false; scene.add(m); return m; });

    /* panel de muñeca (0.20 × 0.125 m, 512 × 320) */
    this.wr = canvasTex(512, 320);
    this.wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), basic(this.wr.tx, { side: THREE.DoubleSide })); this.wrist.renderOrder = 900; this.wrist.visible = false; this.wristParent = null;

    /* mensajes en el aire */
    this.tt = canvasTex(1024, 256); this.toastS = new THREE.Sprite(basic(this.tt.tx, { depthTest: false })); this.toastS.scale.set(2.0, 0.5, 1); this.toastS.renderOrder = 999; this.toastS.visible = false; scene.add(this.toastS); this.toastT = 0; this.toastDur = 1;
    this.ht = canvasTex(1024, 128); this.hintS = new THREE.Sprite(basic(this.ht.tx, { depthTest: false })); this.hintS.scale.set(1.7, 0.2125, 1); this.hintS.renderOrder = 999; this.hintS.visible = false; scene.add(this.hintS); this.hintT = 0;

    /* barra del jefe (sobre el jefe) */
    this.bb = canvasTex(512, 96); this.bossS = new THREE.Sprite(basic(this.bb.tx, { depthTest: false })); this.bossS.scale.set(2.4, 0.45, 1); this.bossS.renderOrder = 998; this.bossS.visible = false; scene.add(this.bossS); this.boss = null;

    /* viñeta de daño: esfera interior pegada a la cabeza */
    this.vig = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; uniform float uA; void main(){ float a = acos(clamp(-vP.z, -1.0, 1.0)); float k = smoothstep(0.38, 0.82, a); gl_FragColor = vec4(vec3(1.0, 0.07, 0.1) * k * uA, 1.0); }',
    })); this.vig.renderOrder = 997; this.vig.frustumCulled = false; this.vig.visible = false; G.camera.add(this.vig);
  }

  /* ───── mensajes ───── */
  toast(text, secs, sub) {
    const c = this.tt.c; c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${text.length > 16 ? 84 : 110}px ${FONT}`; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = 'rgba(0,10,30,.85)'; c.strokeText(text, 512, sub ? 100 : 128);
    c.shadowColor = '#38d4ff'; c.shadowBlur = 30; c.fillStyle = '#ffffff'; c.fillText(text, 512, sub ? 100 : 128); c.shadowBlur = 0;
    if (sub) { c.font = `700 40px ${FONT}`; c.lineWidth = 8; c.strokeText(sub, 512, 202); c.fillStyle = '#ffd27a'; c.fillText(sub, 512, 202); }
    this.tt.tx.needsUpdate = true; this.toastT = secs; this.toastDur = secs; this.toastS.userData.placed = false;
  }
  hint(text, secs) {
    const c = this.ht.c; c.clearRect(0, 0, 1024, 128); c.fillStyle = 'rgba(5,12,30,.78)'; roundRect(c, 4, 14, 1016, 100, 24); c.fill(); c.strokeStyle = 'rgba(120,200,255,.5)'; c.lineWidth = 3; c.stroke();
    c.font = `600 38px ${FONT}`; c.fillStyle = '#d9ecff'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(text.length > 70 ? text.slice(0, 68) + '…' : text, 512, 66, 960);
    this.ht.tx.needsUpdate = true; this.hintT = secs; this.hintS.userData.placed = false;
  }
  bossBar(show, boss) { this.boss = show ? boss : null; if (!show) this.bossS.visible = false; this.bossT = 0; }

  /* ───── menús ───── */
  openMenu(def) { this.def = def; this.dirty = true; this.hover = -1; this.openT = 0; this.placePanel(true); }
  closeMenu() { this.def = null; this.panel.visible = false; for (const l of this.lasers) l.visible = false; for (const d of this.dots) d.visible = false; }

  placePanel(snap) {
    const G = this.G; G.camera.getWorldDirection(_v); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize(); const yaw = Math.atan2(_v.x, _v.z);
    if (snap) this.panelYaw = yaw; else { let d = yaw - this.panelYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.55) this.panelYaw += d * 0.08; }
    const dir = _w.set(Math.sin(this.panelYaw), 0, Math.cos(this.panelYaw)); this.panel.position.set(G.head.x + dir.x * 1.7, clamp(G.head.y - 0.05, 0.9, 1.9), G.head.z + dir.z * 1.7);
    this.panel.rotation.set(0, this.panelYaw + Math.PI, 0);
  }

  layout(def) {
    const c = this.mp.c, W = 1024, boxes = []; let y = 0; const str = (v) => (typeof v === 'function' ? v() : v);
    const L = { title: 0, lines: [], stats: null, cards: [], items: [] };
    y = 116; L.title = 84;
    for (const ln of def.lines || []) { const o = typeof ln === 'string' ? { t: ln } : ln, big = o.cls === 'big', rank = o.cls === 'rank', small = o.cls === 'small'; const fs = rank ? 120 : big ? 40 : small ? 22 : 30; c.font = `${rank || big ? 900 : 500} ${fs}px ${FONT}`; c.textAlign = 'center'; const h = rank ? 130 : (Math.ceil(c.measureText(o.t).width / 880) * (fs + 8)); L.lines.push({ t: o.t, y: y + fs, fs, big, rank, small }); y += h + 6; }
    if (def.stats) { L.stats = { y, items: def.stats }; y += Math.ceil(def.stats.length / 3) * 92 + 8; }
    if (def.cards && def.cards.length) { const n = def.cards.length, gap = n > 3 ? 14 : 22, cw = Math.min(300, Math.floor((W - 56 - (n - 1) * gap) / n)), x0 = (W - (n * cw + (n - 1) * gap)) / 2; def.cards.forEach((cd, i) => { const b = { x: x0 + i * (cw + gap), y, w: cw, h: 380, card: cd, i, onClick: cd.onClick, small: n > 3 }; boxes.push(b); L.cards.push(b); }); y += 400; }
    for (const it of def.items || []) {
      if (it.dec) { const bw = 96, bh = 76, tot = 560; const x0 = (W - tot) / 2; boxes.push({ x: x0, y, w: bw, h: bh, onClick: () => { it.dec(); this.dirty = true; this.ui.refresh(); }, step: '−' }); boxes.push({ x: x0 + tot - bw, y, w: bw, h: bh, onClick: () => { it.inc(); this.dirty = true; this.ui.refresh(); }, step: '+' }); L.items.push({ y, h: bh, label: str(it.label), step: true, x0, tot }); y += bh + 14; }
      else { const b = { x: (W - 560) / 2, y, w: 560, h: 82, onClick: it.onClick, label: str(it.label), primary: !!it.primary, item: it }; boxes.push(b); L.items.push(b); y += 96; }
    }
    this.L = L; this.boxes = boxes; this.layoutDef = def;
  }

  drawMenu() {
    const def = this.def, c = this.mp.c, W = 1024, H = 960; this.layout(def); const L = this.L, str = (v) => (typeof v === 'function' ? v() : v);
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(18,34,70,.96)'); g.addColorStop(1, 'rgba(6,10,24,.97)'); c.fillStyle = g; roundRect(c, 6, 6, W - 12, H - 12, 44); c.fill();
    c.strokeStyle = 'rgba(120,210,255,.7)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(255,122,26,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(70, 112); c.lineTo(W - 70, 112); c.stroke();
    c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = `900 ${def.title.length > 14 ? 58 : 70}px ${FONT}`; c.shadowColor = '#38d4ff'; c.shadowBlur = 24; c.fillStyle = '#fff'; c.fillText(def.title, W / 2, 92); c.shadowBlur = 0;
    for (const l of L.lines) { c.font = `${l.rank || l.big ? 900 : 500} ${l.fs}px ${FONT}`; c.fillStyle = l.rank ? '#ff7a1a' : l.big ? '#ffe36a' : '#cfe0ff'; if (l.rank) { c.shadowColor = '#ff7a1a'; c.shadowBlur = 30; } wrapText(c, l.t, W / 2, l.y, 880, l.fs + 8, 'center'); c.shadowBlur = 0; }
    if (L.stats) L.stats.items.forEach(([k, v], i) => { const x = 62 + (i % 3) * 318, y = L.stats.y + Math.floor(i / 3) * 92; c.fillStyle = 'rgba(255,255,255,.07)'; roundRect(c, x, y, 300, 82, 14); c.fill(); c.textAlign = 'left'; c.font = `600 22px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText(k, x + 16, y + 30); c.font = `900 36px ${FONT}`; c.fillStyle = '#fff'; c.fillText(String(v), x + 16, y + 68); });
    this.boxes.forEach((b, idx) => {
      const hov = idx === this.hover;
      if (b.card) {
        const cd = b.card, sm = b.small, col = cd.col || '#38d4ff';
        c.fillStyle = hov ? 'rgba(60,110,200,.8)' : 'rgba(30,60,120,.6)'; roundRect(c, b.x, b.y, b.w, b.h, 22); c.fill(); c.strokeStyle = hov ? '#ff9a3a' : col; c.lineWidth = hov ? 6 : 3.5; c.stroke();
        c.fillStyle = col; c.globalAlpha = 0.9; roundRect(c, b.x + 14, b.y + 12, b.w - 28, 7, 3.5); c.fill(); c.globalAlpha = 1;
        c.textAlign = 'left'; c.font = `800 ${sm ? 17 : 20}px ${FONT}`; c.fillStyle = col; c.fillText((cd.rname ? cd.rname + ' · ' : '') + (cd.tag || 'MEJORA'), b.x + 16, b.y + 50, b.w - 60);
        c.font = `900 ${sm ? 28 : 34}px ${FONT}`; c.fillStyle = '#fff'; const th = wrapText(c, cd.title, b.x + 16, b.y + 96, b.w - 32, sm ? 32 : 40);
        c.font = `500 ${sm ? 21 : 25}px ${FONT}`; c.fillStyle = '#c4d4f0'; wrapText(c, cd.desc, b.x + 16, b.y + 96 + th + (sm ? 16 : 22), b.w - 32, sm ? 27 : 32);
        c.textAlign = 'left'; c.font = `800 ${sm ? 17 : 20}px ${FONT}`; c.fillStyle = '#ffd27a'; const lvl = cd.lv > 1 ? 'NIVEL ' + cd.lv + ' / ' + cd.max : cd.max > 1 && cd.max < 90 ? 'hasta nivel ' + cd.max : ''; if (lvl) c.fillText(lvl, b.x + 16, b.y + b.h - 18);
        c.textAlign = 'right'; c.font = `900 28px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText(String(b.i + 1), b.x + b.w - 16, b.y + 52);
      } else if (b.step) {
        c.fillStyle = hov ? 'rgba(80,140,240,.85)' : 'rgba(40,80,150,.6)'; roundRect(c, b.x, b.y, b.w, b.h, 18); c.fill(); c.textAlign = 'center'; c.font = `900 52px ${FONT}`; c.fillStyle = '#fff'; c.fillText(b.step, b.x + b.w / 2, b.y + 56);
      } else {
        const lbl = str(b.item.label); c.fillStyle = b.primary ? (hov ? '#ffc060' : '#ff9a2a') : (hov ? 'rgba(80,140,240,.85)' : 'rgba(40,80,150,.6)'); roundRect(c, b.x, b.y, b.w, b.h, 22); c.fill();
        if (hov) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); } c.textAlign = 'center'; c.font = `800 34px ${FONT}`; c.fillStyle = b.primary ? '#1b0d02' : '#fff'; c.fillText(lbl, b.x + b.w / 2, b.y + 54);
      }
    });
    for (const it of L.items) if (it.step) { c.textAlign = 'center'; c.font = `700 32px ${FONT}`; c.fillStyle = '#dce8ff'; c.fillText(it.label, 512, it.y + 50); }
    if (def.foot) { c.textAlign = 'center'; c.font = `500 22px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText(def.foot, W / 2, H - 28); }
    this.mp.tx.needsUpdate = true; this.dirty = false;
  }

  /* ───── panel de muñeca ───── */
  attachWrist() {
    const G = this.G, inp = G.input, o = inp.map.left; this.wrist.parent && this.wrist.parent.remove(this.wrist);
    if (o >= 0) { inp.ctrl[o].add(this.wrist); this.wrist.position.set(0, 0.075, 0.115); this.wrist.rotation.set(-Math.PI / 2 + 0.55, 0, 0); this.wrist.visible = true; } else this.wrist.visible = false;
  }
  drawWrist() {
    const G = this.G, c = this.wr.c, P = G.player, S = G.score; c.clearRect(0, 0, 512, 320);
    c.fillStyle = 'rgba(6,12,28,.88)'; roundRect(c, 3, 3, 506, 314, 22); c.fill(); c.strokeStyle = 'rgba(120,210,255,.8)'; c.lineWidth = 3; c.stroke();
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = `800 18px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText('OLEADA', 20, 34); c.font = `900 44px ${FONT}`; c.fillStyle = '#fff'; c.fillText(String(G.wave), 20, 78);
    c.font = `700 17px ${FONT}`; c.fillStyle = '#38d4ff'; const left = G.waves.phase === 'intro' ? 'PREPÁRATE' : G.waves.phase === 'fight' ? G.waves.remaining() + ' enemigos' : ''; c.fillText(left, 20, 102);
    c.font = `900 38px ${FONT}`; c.fillStyle = '#ffe36a'; c.fillText(fmt(S.value), 20, 150); c.font = `800 22px ${FONT}`; c.fillStyle = '#ff9a3a'; c.fillText(S.combo > 0 ? '×' + S.mult + '  COMBO ' + S.combo : '', 20, 178);
    const bar = (x, y, w, h, f, col, bg = 'rgba(255,255,255,.14)') => { c.fillStyle = bg; roundRect(c, x, y, w, h, h / 2); c.fill(); c.fillStyle = col; roundRect(c, x, y, Math.max(h, w * clamp(f, 0, 1)), h, h / 2); c.fill(); };
    c.font = `800 15px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText('VIDA', 20, 208); bar(20, 214, 270, 20, P.hp / P.hpMax, P.hp < 30 ? '#ff3d4a' : '#3ee88a'); if (P.shield > 0) bar(20, 238, 270, 9, P.shield / P.shieldMax, '#5aa0ff');
    c.fillText('TIEMPO BALA', 20, 268); bar(20, 274, 270, 12, P.energy / 100, P.slow ? '#e0a8ff' : '#9d6bff'); c.fillText('ESQUIVAR', 20, 304); bar(150, 292, 140, 10, 1 - P.dashCd / (CFG.DASH_CD * P.dashCdMult), '#38d4ff');
    c.font = `900 26px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(String(Math.ceil(P.hp)), 292, 208);
    drawRadar(c, 398, 112, 94, G, this.t);
    c.textAlign = 'center'; c.font = `800 15px ${FONT}`; c.fillStyle = '#93a6c8'; c.fillText('PISTOLAS', 398, 232);
    G.weapons.w.forEach((w, i) => { bar(318 + i * 90, 244, 76, 14, w.heat / 100, w.lock > 0 ? '#ff3d4a' : i ? '#38d4ff' : '#ff5ad9'); });
    c.font = `700 14px ${FONT}`; c.fillStyle = '#7e90b0'; c.fillText('Y = pausa', 398, 296);
    this.wr.tx.needsUpdate = true;
  }

  /* ───── por cuadro ───── */
  update(rdt, s) {
    const G = this.G, vr = G.renderer.xr.isPresenting; this.t += rdt;
    this.vig.visible = vr; if (vr) this.vig.material.uniforms.uA.value = clamp(G.fx.hurt * 0.85 + (G.player.hp < 30 && G.player.alive ? 0.12 + 0.06 * Math.sin(this.t * 6) : 0), 0, 0.9);
    if (!vr) { this.panel.visible = false; this.wrist.visible = false; this.toastS.visible = this.hintS.visible = this.bossS.visible = false; for (const l of this.lasers) l.visible = false; for (const d of this.dots) d.visible = false; return; }
    if (this.wristKey !== G.input.map.left) { this.wristKey = G.input.map.left; this.attachWrist(); }
    this.wrist.visible = G.input.map.left >= 0 && G.state !== 'menu' && !this.def;
    if (this.wrist.visible && (this.wristT -= rdt) <= 0) { this.wristT = 0.1; this.drawWrist(); }

    // mensajes
    G.camera.getWorldDirection(_v); _v.y = 0; _v.normalize();
    if (this.toastT > 0) {
      this.toastT -= rdt; const S = this.toastS; if (!S.userData.placed) { S.userData.placed = true; S.position.set(G.head.x + _v.x * 3.0, G.head.y + 0.35, G.head.z + _v.z * 3.0); }
      const k = 1 - this.toastT / this.toastDur; S.visible = this.toastT > 0; S.material.opacity = k < 0.1 ? k / 0.1 : k > 0.8 ? clamp((1 - k) / 0.2, 0, 1) : 1; S.scale.setScalar(1).multiply(_w.set(2.0, 0.5, 1)); S.position.y += rdt * 0.03;
    } else this.toastS.visible = false;
    if (this.hintT > 0) {
      this.hintT -= rdt; const S = this.hintS; if (!S.userData.placed) { S.userData.placed = true; S.position.set(G.head.x + _v.x * 2.4, G.head.y - 0.42, G.head.z + _v.z * 2.4); }
      S.visible = true; S.material.opacity = clamp(this.hintT / 0.5, 0, 1);
    } else this.hintS.visible = false;

    // barra del jefe
    if (this.boss && !this.boss.dead) {
      const b = this.boss, S = this.bossS; S.visible = true; S.position.set(b.group.position.x, b.group.position.y + 2.7, b.group.position.z);
      if ((this.bossT -= rdt) <= 0) {
        this.bossT = 0.12; const c = this.bb.c; c.clearRect(0, 0, 512, 96); c.fillStyle = 'rgba(6,10,24,.8)'; roundRect(c, 2, 2, 508, 92, 18); c.fill(); c.strokeStyle = b.accent || '#b996ff'; c.lineWidth = 3; c.stroke();
        c.textAlign = 'center'; c.font = `800 20px ${FONT}`; c.fillStyle = '#fff'; c.fillText(b.title || 'JEFE', 256, 28); c.fillStyle = 'rgba(255,255,255,.14)'; roundRect(c, 22, 38, 468, 22, 11); c.fill(); c.fillStyle = b.accent || '#b06bff'; roundRect(c, 22, 38, Math.max(22, 468 * clamp(b.hp / b.maxHp, 0, 1)), 22, 11); c.fill();
        const pp = b.pips() || [], pw = pp.length ? Math.min(70, (440 - 12 * (pp.length - 1)) / pp.length) : 0, x0 = 256 - (pw * pp.length + 12 * (pp.length - 1)) / 2;
        pp.forEach((alive, i) => { c.fillStyle = alive ? '#4fe0ff' : '#35435e'; roundRect(c, x0 + i * (pw + 12), 72, pw, 10, 5); c.fill(); }); this.bb.tx.needsUpdate = true;
      }
    } else this.bossS.visible = false;

    // menú flotante con láser
    if (this.def) {
      this.openT += rdt; this.placePanel(false); this.panel.visible = true; this.panel.updateMatrixWorld(true);
      if (this.dirty || this.layoutDef !== this.def) this.drawMenu();
      this.pointer(s);
    } else for (const l of this.lasers) l.visible = false;
  }

  pointer(s) {
    const G = this.G, inv = _m.copy(this.panel.matrixWorld).invert(); let newHover = -1, hoverHand = -1;
    for (let i = 0; i < 2; i++) {
      const H = G.input.hands[i], laser = this.lasers[i], dot = this.dots[i]; if (!H.present) { laser.visible = false; dot.visible = false; continue; }
      _o.copy(H.pos).applyMatrix4(inv); _d.copy(H.dir).transformDirection(inv); let len = 3.0, hit = false, px = 0, py = 0;
      if (_d.z < -1e-4 || _d.z > 1e-4) {
        const t = -_o.z / _d.z;
        if (t > 0.05 && t < 6) { const x = _o.x + _d.x * t, y = _o.y + _d.y * t; if (Math.abs(x) <= 0.8 && Math.abs(y) <= 0.75) { hit = true; len = t; px = (x / 1.6 + 0.5) * 1024; py = (0.5 - y / 1.5) * 960; } }
      }
      laser.visible = true; laser.position.copy(H.pos); laser.quaternion.copy(H.quat); laser.scale.set(1, 1, len);
      dot.visible = hit; if (hit) { dot.position.copy(H.pos).addScaledVector(H.dir, len); let idx = -1; this.boxes.forEach((b, k) => { if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) idx = k; }); if (idx >= 0 && (newHover < 0 || s.fire[i])) { newHover = idx; hoverHand = i; } }
      if (hit && s.firePressed[i] && this.openT > 0.35) { const idx = this.boxes.findIndex((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h); if (idx >= 0) { G.audio.play('click'); G.input.haptic(i, 0.45, 40); this.boxes[idx].onClick(); this.dirty = true; return; } }
    }
    if (newHover !== this.hover) { this.hover = newHover; this.dirty = true; if (newHover >= 0) { G.audio.play('ui', { vol: 0.35 }); G.input.haptic(hoverHand, 0.15, 15); } }
  }
}
