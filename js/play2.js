// play2.js — juego nuevo de la versión 4.8 (G.play2):
//   95 GALERÍA DE TIRO: 60 s de blancos que se mueven, combo y récord.
//   57 PALANCAS en la arena (con la mano en VR, mirando + E en PC, acercándote en el teléfono): BOMBARDEO y REFLECTORES.
//   68 PELIGROS: transformador que descarga, alarma de auto que distrae, grúa con bloque que barre.
//   60 OBJETIVOS en algunas oleadas: defender el generador, desactivar bombas o capturar una zona.
//   56 GRANADAS de mano (G en PC, botón en el teléfono; en VR: dos toques al agarre = quitar el seguro, suelta para lanzar).
//   55 ESCUDO de energía en la mano libre (VR: aprieta el agarre con la mano frente a la cara).
//   53 RIFLE A DOS MANOS (VR: agarra con la otra mano frente al arma larga: apunta entre ambas manos, más estable).
//   66 MIRA del rifle de precisión: zoom en PC (clic derecho / C) y teléfono (botón MIRA); en VR la lente muestra la imagen ampliada.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, R, TAU } from './util.js';
import { ENEMY_NAMES } from './waves.js';
import { ELITES } from './elites.js';
import { grenadeGeometry } from './arsenal.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);
const GKEY = 'pu_galeria';
const LONG = new Set(['rifle', 'sniper', 'shotgun', 'launcher', 'ray', 'flamer', 'disc']);
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const fmtT = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

export class Play2 {
  constructor(G) {
    this.G = G; G.play2 = this; this.nades = []; this.nadeN = 3; this.obj = null; this.lev = []; this.hz = []; this.shield = { e: 100, broken: 0, on: false, mesh: null }; this.two = null; this.tapT = [-9, -9]; this.heldNade = [null, null];
    this.el = document.getElementById('objective') || Object.assign(document.createElement('div'), { id: 'objective' }); if (!this.el.parentNode) document.body.appendChild(this.el);
    this.scopeEl = document.getElementById('scope') || Object.assign(document.createElement('div'), { id: 'scope' }); if (!this.scopeEl.parentNode) document.body.appendChild(this.scopeEl);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.6, metalness: 0.5 });
    try { this.buildArena(); } catch (e) { G.report('palancas y peligros', e); }
    try { this.hookDamage(); this.hookWaves(); this.hookImpacts(); } catch (e) { G.report('juego 4.8', e); }
    try { this.buildScope(); } catch (e) { G.report('mira del rifle', e); }
  }

  onRunStart() {                                                       // al empezar una partida: todo limpio
    this.endObj(null); this.nadeN = 3; this.spotT = 0; this.scopeOn = false; this.two = null; this.G.twoHandDir = null;
    for (const n of this.nades) this.G.scene.remove(n.mesh); this.nades.length = 0; this.heldNade = [null, null];
    for (const L of this.lev) L.cd = 0; for (const h of this.hz) { if (h.k === 'tr') { h.t = 14; h.charge = 0; } if (h.k === 'al') { h.on = 0; h.cd = 0; } }
    this.shield.e = 100; this.shield.broken = 0;
  }

  /* ═════════════ arena: palancas y peligros ═════════════ */
  spot(a, r, rad = 1) { const p = { x: Math.cos(a) * r, z: Math.sin(a) * r }; this.G.world.resolve(p, rad); return p; }
  // 5.4: como spot, pero prueba varios lugares y se queda con uno sin cajas ni barriles encima (los objetos que se mueven no los ve resolve)
  clearSpot(r0, r1, rad = 1, clear = 2.2) {
    const props = (this.G.physics && this.G.physics.props) || []; let p = null;
    for (let i = 0; i < 14; i++) { p = this.spot(R.range(0, TAU), R.range(r0, r1), rad); if (!props.some((q) => !q.dead && q.body && Math.hypot(q.body.position.x - p.x, q.body.position.z - p.z) < clear)) return p; }
    return p;
  }
  light(color) { return new THREE.MeshBasicMaterial({ color, toneMapped: false }); }
  buildArena() {
    const G = this.G, S = G.scene, AR = CFG.ARENA_R;
    // 57 · palancas
    [['strike', 'BOMBARDEO', 0.5, 0xff5a3a], ['spot', 'REFLECTORES', 0.5 + Math.PI, 0x7fe9ff]].forEach(([k, name, a, col]) => {
      const p = this.spot(a, Math.min(9, AR * 0.22)), g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = -a + Math.PI / 2;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.35), this.mat); base.position.y = 0.5; g.add(base);
      const arm = new THREE.Group(); arm.position.set(0, 1.0, 0); g.add(arm); const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), this.mat); stick.position.y = 0.27; arm.add(stick);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), this.light(col)); knob.position.y = 0.55; arm.add(knob); arm.rotation.x = -0.6;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.light(0x44ff66)); lamp.position.set(0, 0.85, -0.19); g.add(lamp);
      S.add(g); this.lev.push({ k, name, g, arm, knob, lamp, cd: 0, max: k === 'strike' ? 50 : 40, col });
    });
    // 68 · transformador
    { const p = this.spot(2.1, AR * 0.38, 1.2), g = new THREE.Group(); g.position.set(p.x, 0, p.z);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.9), new THREE.MeshStandardMaterial({ color: 0x5a6b55, roughness: 0.7, metalness: 0.4 })); box.position.y = 0.8; g.add(box);
      for (let i = -1; i <= 1; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.45, 8), this.light(0xd8e6ff)); c.position.set(i * 0.35, 1.8, 0); g.add(c); }
      const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), this.light(0xffd000)); warn.position.set(0, 1.0, 0.46); g.add(warn); S.add(g);
      this.hz.push({ k: 'tr', g, x: p.x, z: p.z, t: 14, charge: 0 }); }
    // 68 · alarmas de auto (poste con torreta de luces)
    [3.6, 5.5].forEach((a) => { const p = this.spot(a, AR * 0.32, 0.8), g = new THREE.Group(); g.position.set(p.x, 0, p.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6), this.mat); post.position.y = 0.75; g.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.25), this.mat); box.position.y = 1.55; g.add(box);
      const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.light(0xff2a2a)), l2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.light(0x2a6cff)); l1.position.set(-0.1, 1.72, 0); l2.position.set(0.1, 1.72, 0); g.add(l1, l2); S.add(g);
      this.hz.push({ k: 'al', g, x: p.x, z: p.z, l1, l2, on: 0, cd: 0 }); });
    // 68 · grúa: torre en la orilla con brazo que gira de un lado a otro y un bloque colgando
    { const a = 1.0, p = { x: Math.cos(a) * (AR - 5), z: Math.sin(a) * (AR - 5) }, g = new THREE.Group(); g.position.set(p.x, 0, p.z);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.9, 12, 0.9), new THREE.MeshStandardMaterial({ color: 0xd8a21a, roughness: 0.6, metalness: 0.3 })); tower.position.y = 6; g.add(tower);
      const arm = new THREE.Group(); arm.position.y = 12; g.add(arm); const beam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 16), tower.material); beam.position.z = -7; arm.add(beam);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 10.4, 4), this.mat); cable.position.set(0, -5.2, -14); arm.add(cable);
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.9 })); block.position.set(0, -10.7, -14); arm.add(block); block.castShadow = true; S.add(g);
      this.hz.push({ k: 'cr', g, arm, block, a0: Math.atan2(-p.x, -p.z), ph: 0, hitT: new WeakMap(), pHit: 0 }); }
  }

  /* daño extra para enemigos marcados por los reflectores o distraídos por una alarma */
  hookDamage() {
    const G = this.G, E = G.enemies, orig = E.damage.bind(E);
    E.damage = (e, amount, point, info = {}) => { let k = 1; if (e && e._spot > G.rtime) k += 0.3; if (e && e._alarm > G.rtime) k += 0.4; return orig(e, amount * k, point, info); };
  }
  hookWaves() {
    const G = this.G, W = G.waves, nx = W._next.bind(W);
    W._next = (...a) => { const r = nx(...a); try { this.onWave(); } catch (e) { G.report('objetivos', e); } return r; };
  }
  hookImpacts() {                                                     // un disparo que pega junto a la alarma o al transformador los activa
    const G = this.G, B = G.bolts; if (!B || !B.impact) return; const oi = B.impact.bind(B);
    B.impact = (p, n, c, ...rest) => { const r = oi(p, n, c, ...rest); try { if (p) this.near(p.x, p.z, 1.6); } catch (e) { /* */ } return r; };
    const P = G.physics, oe = P.explode.bind(P);
    P.explode = (pos, radius, dmg, opts) => { const r = oe(pos, radius, dmg, opts); try { if (pos) this.near(pos.x, pos.z, radius + 1.5); } catch (e) { /* */ } return r; };
  }
  near(x, z, r) {
    if (this.G.state !== 'playing' || this.G.gallery) return;
    for (const h of this.hz) { if (Math.hypot(h.x - x, h.z - z) > r) continue; if (h.k === 'al' && !h.on && h.cd <= 0) this.alarm(h); else if (h.k === 'tr' && h.t > 2 && !h.charge) h.t = 0.01; }
  }

  /* ═════════════ cada cuadro ═════════════ */
  preTick(dt, s) {
    const G = this.G; if (!s) return; const vr = G.renderer.xr.isPresenting, W = G.weapons, mainI = vr && G.settings.lefty ? 0 : 1, hold = W && W.w[mainI] && W.w[mainI].wid;
    // 66 · mira con zoom (PC: clic derecho o C · teléfono: botón MIRA)
    let zoom = false;
    if (!vr && hold === 'sniper' && G.state === 'playing') {
      if (G.touch) { if (s.scope) this.scopeOn = !this.scopeOn; zoom = !!this.scopeOn; }
      else { const I = G.input; zoom = !!(I.mouse.right || I.keys.has('KeyC')); if (zoom) { s.grab[1] = false; s.grabPressed[1] = false; if (I.prev && I.prev.grab) I.prev.grab[1] = false; } }
    } else this.scopeOn = false;
    if (zoom) { G.zoomFov = 18; s.lookDX *= 0.3; s.lookDY *= 0.3; } else G.zoomFov = 0;
    this.scopeEl.classList.toggle('on', zoom); if (zoom) this.scopeInfo();
    const sb = document.querySelector('.tb-scope'); if (sb) sb.style.display = G.touch && hold === 'sniper' && G.state === 'playing' ? 'flex' : 'none';
    if (G.state !== 'playing') return;
    // 56 · granadas en PC y teléfono
    if ((!vr || G.arPhone) && (s.nade || (!G.touch && G.input.pressed('KeyG')))) this.throwDesk();
    if (vr && !G.arPhone) this.vrHands(dt, s);
  }

  // 5.3: con la mira del rifle de precisión se ve qué tienes en la cruz: nombre, élite, vida, distancia y si es punto débil
  scopeInfo() {
    const G = this.G; let el = this.scopeTxt; if (!el) { el = this.scopeTxt = document.createElement('div'); el.className = 'scopeinfo'; this.scopeEl.appendChild(el); }
    if ((this._sT = (this._sT || 0) + 1) % 3) return;                                                     // cada 3 cuadros basta
    const o = G.camera.getWorldPosition(new THREE.Vector3()), d = G.camera.getWorldDirection(new THREE.Vector3()), h = G.enemies.raycast(o, d, 220, null, 0);
    if (!h || !h.e || h.e.isOrb) { el.textContent = ''; el.className = 'scopeinfo'; return; }
    const e = h.e, nm = e.title || ENEMY_NAMES[e.type] || e.type || '', hp = Math.max(0, Math.round((e.hp / (e.maxHp || 1)) * 100));
    el.textContent = nm.toUpperCase() + (e.elite && ELITES[e.elite] ? ' · ÉLITE ' + ELITES[e.elite].name : '') + ' · ' + hp + '% · ' + Math.round(h.t) + ' m' + (h.weak ? ' · PUNTO DÉBIL' : '');
    el.className = 'scopeinfo' + (h.weak ? ' weak' : '');
  }
  vrHands(dt, s) {
    const G = this.G, I = G.input, H = I.hands, mi = G.settings.lefty ? 0 : 1, oi = 1 - mi, W = G.weapons;
    // 53 · dos manos
    const main = H[mi], off = H[oi], long = LONG.has(W.w[mi].wid);
    if (main.present && off.present && !main.isHand && !off.isHand) {
      if (!this.two && s.grabPressed[oi] && long) { _v.copy(main.pos).addScaledVector(main.dir, 0.28); if (off.pos.distanceTo(_v) < 0.24) { this.two = { dir: main.dir.clone() }; G.input.haptic(oi, 0.4, 30); if (!this._twoTip) { this._twoTip = 1; G.ui.hint('RIFLE A DOS MANOS: apuntas entre ambas manos, mucho más estable', 3); } } }
      if (this.two && (!s.grab[oi] || !long || off.pos.distanceTo(main.pos) > 0.85)) { this.two = null; G.twoHandDir = null; W.w[mi].group.rotation.set(CFG.VR_GUN_TILT, 0, 0); }
      if (this.two) {
        _v.copy(off.pos).sub(main.pos).normalize(); this.two.dir.lerp(_v, 1 - Math.exp(-dt * 30)).normalize(); G.twoHandDir = this.two.dir; G.twoHandI = mi;
        const g = W.w[mi].group; if (g.parent) { _m.lookAt(main.pos, _w.copy(main.pos).add(this.two.dir), _up); _q.setFromRotationMatrix(_m); g.parent.getWorldQuaternion(g.quaternion).invert().multiply(_q); }
      }
    } else if (this.two) { this.two = null; G.twoHandDir = null; }
    // 56 · granadas en VR: dos toques al agarre sacan una granada; al soltar el agarre se lanza con la velocidad de la mano
    for (let i = 0; i < 2; i++) {
      if (!H[i].present || H[i].isHand) continue;
      if (s.grabPressed[i] && !(this.two && i === oi)) { if (G.rtime - this.tapT[i] < 0.35 && !this.heldNade[i]) { this.pullPin(i); this.tapT[i] = -9; } else this.tapT[i] = G.rtime; }
      const n = this.heldNade[i]; if (n) { n.pos.copy(H[i].pos); n.mesh.position.copy(n.pos); if (!s.grab[i]) { n.held = false; n.vel.copy(H[i].vel).multiplyScalar(1.35); n.vel.y += 1; this.heldNade[i] = null; G.audio.play('dash', { pos: n.pos, vol: 0.4, pitch: 1.6 }); } }
    }
    // 55 · escudo en la mano libre: agarre sostenido con la mano frente a la cara
    const sh = this.shield, hd = G.head, up = off.present && !off.isHand && s.grab[oi] && !this.two && !this.heldNade[oi] && off.pos.y > hd.y - 0.5 && Math.hypot(off.pos.x - hd.x, off.pos.z - hd.z) < 0.6;
    sh.on = !!up && sh.broken <= 0 && sh.e > 5; if (!sh.mesh) this.makeShield();
    const ctrl = I.map[oi === 0 ? 'left' : 'right']; if (ctrl >= 0 && sh.mesh.parent !== I.ctrl[ctrl]) I.ctrl[ctrl].add(sh.mesh);
    sh.mesh.visible = sh.on; sh.mesh.material.opacity = 0.25 + 0.35 * (sh.e / 100);
    if (sh.on) {
      if (!this._shTip) { this._shTip = 1; G.ui.hint('ESCUDO: bloquea las esferas enemigas; se gasta con cada golpe y se recarga solo', 3.5); }
      _w.copy(off.pos).addScaledVector(off.dir, 0.12);
      for (const o of G.enemies.orbs) { if (o.dead || o.reflected) continue; if (o.pos.distanceTo(_w) < 0.42 + (o.r || 0.2)) { G.enemies.destroyOrb(o); sh.e -= 22; G.input.haptic(oi, 0.6, 40); G.audio.play('shieldHit', { pos: _w, vol: 0.8 }); G.fx.sparks(_w, 8, { speed: 4, color: [0.4, 0.85, 1], size: 0.05, life: 0.3, grav: 0 }); if (sh.e <= 0) { sh.e = 0; sh.broken = 3; G.ui.toast('ESCUDO AGOTADO', 1); } } }
    }
  }
  makeShield() {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.3, 6), new THREE.MeshBasicMaterial({ color: 0x5fd8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.position.set(0, 0.02, -0.1); m.visible = false; m.renderOrder = 5; this.shield.mesh = m;
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.3, 6), new THREE.MeshBasicMaterial({ color: 0xbff4ff, side: THREE.DoubleSide, toneMapped: false })); m.add(rim);
  }

  update(dt) {
    const G = this.G; if (!G.scene) return;
    try { this.tickNades(dt); } catch (e) { G.report('granadas', e); }
    const sh = this.shield; if (sh.broken > 0) sh.broken -= dt; else if (!sh.on) sh.e = Math.min(100, sh.e + dt * 12);
    try { this.scopeRender(); } catch (e) { G.report('lente del rifle', e); this.scopeBroken = true; }
    if (G.state !== 'playing') { this.el.classList.toggle('on', !!(this.obj || G.gallery) && G.state === 'paused'); return; }
    if (G.gallery) { try { this.galleryTick(dt); } catch (e) { G.report('galería de tiro', e); } return; }
    try { this.tickLevers(dt); this.tickHazards(dt); this.tickObjective(dt); } catch (e) { G.report('arena 4.8', e); }
  }

  /* ═════════════ 56 · granadas ═════════════ */
  newNade(pos) {
    const G = this.G; this.ngeo = this.ngeo || grenadeGeometry(); const mesh = new THREE.Mesh(this.ngeo, G.weapons.wMat); mesh.position.copy(pos); mesh.scale.setScalar(1.4); G.scene.add(mesh);
    const n = { pos: pos.clone(), vel: new THREE.Vector3(), fuse: 3, mesh, held: false, blink: 0 }; this.nades.push(n); return n;
  }
  canNade() {
    const G = this.G; if (this.nadeN <= 0) { G.ui.toast('SIN GRANADAS', 0.8, 'Recibes 3 al empezar cada oleada'); G.audio.play('lock'); return false; }
    this.nadeN--; G.ui.toast('GRANADA', 0.7, 'Quedan ' + this.nadeN); return true;
  }
  throwDesk() {
    const G = this.G; if (!this.canNade()) return; const d = G.camera.getWorldDirection(new THREE.Vector3());
    const n = this.newNade(_v.copy(G.head).addScaledVector(d, 0.6).add(_w.set(0, -0.15, 0))); n.vel.copy(d).multiplyScalar(17).add(_w.set(0, 4, 0)); n.fuse = 1.8;
    G.audio.play('dash', { pos: n.pos, vol: 0.5, pitch: 1.6 }); if (!this._nTip) { this._nTip = 1; G.ui.hint('GRANADA: explota a los 2 segundos o al caer junto a un enemigo', 3); }
  }
  pullPin(i) {
    const G = this.G; if (!this.canNade()) return; const n = this.newNade(G.input.hands[i].pos); n.held = true; this.heldNade[i] = n;
    G.audio.play('lock', { pos: n.pos, vol: 0.7, pitch: 1.8 }); G.input.haptic(i, 0.5, 40); if (!this._nTipVR) { this._nTipVR = 1; G.ui.hint('Seguro fuera: lanza moviendo el brazo y suelta el agarre. Tienes 3 segundos.', 3.5); }
  }
  tickNades(dt) {
    const G = this.G, E = G.enemies;
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i]; n.fuse -= G.state === 'playing' ? dt : 0; n.blink += dt;
      if (!n.held) {
        n.vel.y -= 14 * dt; n.pos.addScaledVector(n.vel, dt); const p = { x: n.pos.x, z: n.pos.z }; G.world.resolve(p, 0.12); if (p.x !== n.pos.x || p.z !== n.pos.z) { n.vel.x *= -0.4; n.vel.z *= -0.4; n.pos.x = p.x; n.pos.z = p.z; }
        if (n.pos.y < 0.08) { n.pos.y = 0.08; n.vel.y *= -0.35; n.vel.x *= 0.6; n.vel.z *= 0.6; if (Math.abs(n.vel.y) > 1) G.audio.play('hit', { pos: n.pos, vol: 0.3, pitch: 1.5 }); }
        if (n.fuse < 1.6) for (const e of E.list) if (!e.dead && e.hittable && e.type !== 'target' && e.center(_w).distanceTo(n.pos) < (e.radius || 0.6) + 0.5) { n.fuse = 0; break; }
        n.mesh.position.copy(n.pos); n.mesh.rotation.x += dt * 8;
      }
      if (n.blink > (n.fuse < 1 ? 0.12 : 0.3)) { n.blink = 0; G.fx.flare(n.pos, 0.25, [1, 0.3, 0.2], 0.08); }
      if (n.fuse <= 0) {
        this.nades.splice(i, 1); G.scene.remove(n.mesh); for (let h = 0; h < 2; h++) if (this.heldNade[h] === n) this.heldNade[h] = null;
        if (G.state === 'playing') G.physics.explode(n.pos.clone(), 4.6, 95, { playerScale: 0.45, big: true, wid: 'nade' });
      }
    }
  }

  /* ═════════════ 57 · palancas ═════════════ */
  tickLevers(dt) {
    const G = this.G, s = G.input.s || {}, vr = G.renderer.xr.isPresenting;
    for (const L of this.lev) {
      L.cd = Math.max(0, L.cd - dt); L.lamp.material.color.setHex(L.cd > 0 ? 0xff3322 : 0x44ff66); L.arm.rotation.x += ((L.cd > L.max - 1.2 ? 0.6 : -0.6) - L.arm.rotation.x) * Math.min(1, dt * 8);
      if (L.cd > 0) continue; L.knob.getWorldPosition(_w); let pull = false;
      if (vr) { for (let i = 0; i < 2; i++) { const H = G.input.hands[i]; if (H.present && H.pos.distanceTo(_w) < 0.3 && (s.grabPressed && s.grabPressed[i] || s.firePressed && s.firePressed[i])) pull = true; } }
      else {
        const d = Math.hypot(G.head.x - _w.x, G.head.z - _w.z);
        if (G.touch) { if (d < 1.6) pull = true; }
        else if (d < 3) { G.camera.getWorldDirection(_v); const to = _w.clone().sub(G.head).normalize(); if (_v.dot(to) > 0.9) { if (!L.tip || G.rtime - L.tip > 6) { L.tip = G.rtime; G.ui.hint('Palanca de ' + L.name + ': agarrar (E) para jalarla', 2); } if (s.grabPressed && s.grabPressed[1]) pull = true; } }
      }
      if (pull) this.pull(L);
    }
  }
  pull(L) {
    const G = this.G; L.cd = L.max; G.audio.play('equip', { pos: L.g.position, vol: 1 }); G.input.hapticBoth && G.input.hapticBoth(0.5, 60);
    if (L.k === 'strike') {
      const T = G.enemies.list.filter((e) => !e.dead && e.hittable && e.type !== 'target').sort(() => Math.random() - 0.5).slice(0, 6);
      if (!T.length) { G.ui.toast('BOMBARDEO', 1.2, 'No hay blancos: la palanca se recarga'); L.cd = 5; return; }
      G.ui.toast('¡BOMBARDEO EN CAMINO!', 1.6, T.length + ' blancos marcados'); G.voice && G.voice.say('Bombardeo en camino', {});
      T.forEach((e, k) => { const p = e.center(new THREE.Vector3()); p.y = 0.4; G.fx.mark(p.x, p.z, 2.8, 1.4 + k * 0.15, [1, 0.3, 0.2]);
        G.enemies.delayed.push({ t: 1.4 + k * 0.15, fn: () => { if (!e.dead) e.center(p); p.y = 0.4; G.fx.beam(p.x, 30, p.z, p.x, 0, p.z, 0.4, [1, 0.6, 0.3], 0.35, 1); G.physics.explode(p, 3.4, e.type === 'boss' ? 260 : 150, { playerScale: 0.35, big: true }); } }); });
    } else {
      G.ui.toast('¡REFLECTORES!', 1.6, 'Los enemigos iluminados reciben +30% de daño'); this.spotT = 12;
    }
  }

  /* ═════════════ 68 · peligros ═════════════ */
  alarm(h) { const G = this.G; h.on = 7; h.cd = 22; G.ui.toast('¡ALARMA!', 1.2, 'Los enemigos cercanos se distraen: +40% de daño'); G.audio.play('charge', { pos: _w.set(h.x, 1.5, h.z), dur: 1.4, vol: 1, pitch: 1.6 }); }
  tickHazards(dt) {
    const G = this.G, E = G.enemies, playing = G.waves.phase === 'fight' || E.list.length > 0, Pl = G.player, hd = G.head;
    if (this.spotT > 0) {                                                   // reflectores: 3 haces siguen a los enemigos más cercanos
      this.spotT -= dt; const T = E.list.filter((e) => !e.dead && e.type !== 'target').sort((a, b) => a.group.position.distanceToSquared(hd) - b.group.position.distanceToSquared(hd)).slice(0, 3);
      this.beamT = (this.beamT || 0) - dt; for (const e of T) { e._spot = G.rtime + 0.3; if (this.beamT <= 0) { const p = e.group.position; G.fx.beam(p.x, 24, p.z, p.x, 0.1, p.z, 0.9, [0.6, 0.9, 1], 0.14, 1); } } if (this.beamT <= 0) this.beamT = 0.1;
    }
    for (const h of this.hz) {
      if (h.k === 'tr') {                                                    // transformador: avisa 2 s y descarga en 5 m
        if (!playing) continue; h.t -= dt;
        if (h.t <= 0 && !h.charge) { h.charge = 2; G.fx.mark(h.x, h.z, 5, 2, [0.5, 0.8, 1]); G.audio.play('charge', { pos: _w.set(h.x, 1.5, h.z), dur: 2, vol: 0.9 }); }
        if (h.charge > 0) {
          h.charge -= dt; if (Math.random() < dt * 20) { _w.set(h.x + R.range(-0.5, 0.5), 1.9, h.z + R.range(-0.4, 0.4)); G.fx.arc(_w, _v.set(h.x + R.range(-1.5, 1.5), 0.1, h.z + R.range(-1.5, 1.5)), 0.03, [0.6, 0.85, 1], 1, 6, 0.4, Math.random() * 9); }
          if (h.charge <= 0) {
            h.charge = 0; h.t = R.range(20, 28); _w.set(h.x, 1.6, h.z); G.fx.shockwave(h.x, h.z, 5, [0.5, 0.85, 1], 0.5); G.audio.play('bigBoom', { pos: _w, vol: 0.8, pitch: 1.4 });
            for (const e of [...E.list]) { if (e.dead || !e.hittable || e.type === 'target') continue; const p = e.center(_v); if (Math.hypot(p.x - h.x, p.z - h.z) < 5) { G.fx.arc(_w, p, 0.05, [0.6, 0.9, 1], 1, 7, 0.5, 3); E.damage(e, e.type === 'boss' ? 120 : 90, p.clone(), { kind: 'ability', color: '#8fe9ff' }); } }
            if (Math.hypot(hd.x - h.x, hd.z - h.z) < 5 && Pl.alive) Pl.hurt(15, _w);
          }
        }
      } else if (h.k === 'al') {
        h.cd = Math.max(0, h.cd - dt); if (h.on > 0) {
          h.on -= dt; const f = Math.sin(G.rtime * 14) > 0; h.l1.visible = f; h.l2.visible = !f; if (Math.random() < dt * 2) G.audio.play('lock', { pos: _w.set(h.x, 1.6, h.z), vol: 0.6, pitch: f ? 1.5 : 1.2 });
          for (const e of E.list) if (!e.dead && e.type !== 'boss' && Math.hypot(e.group.position.x - h.x, e.group.position.z - h.z) < 14) e._alarm = G.rtime + 0.3;
          if (h.on <= 0) h.l1.visible = h.l2.visible = true;
        }
      } else if (h.k === 'cr') {                                             // grúa: el brazo barre de un lado a otro; el bloque golpea a quien toca
        h.ph += dt * (playing ? 0.22 : 0.08); h.arm.rotation.y = h.a0 + Math.sin(h.ph) * 1.1 - Math.PI;   // (el brazo apunta a -z)
        h.block.getWorldPosition(_w); const fast = Math.abs(Math.cos(h.ph)) > 0.6;
        if (fast && Math.random() < dt * 6) G.fx.mark(_w.x, _w.z, 1.2, 0.5, [1, 0.8, 0.2]);
        for (const e of E.list) { if (e.dead || !e.hittable || e.type === 'boss' || e.type === 'target') continue; const p = e.group.position; if (Math.hypot(p.x - _w.x, p.z - _w.z) < 1.3 + (e.radius || 0.5) * 0.5 && (h.hitT.get(e) || 0) < G.rtime) { h.hitT.set(e, G.rtime + 1.5); E.damage(e, 220, e.center(new THREE.Vector3()), { kind: 'ability', color: '#ffd34d' }); G.audio.play('boom', { pos: _w, vol: 0.7 }); } }
        if (Pl.alive && Math.hypot(hd.x - _w.x, hd.z - _w.z) < 1.2 && h.pHit < G.rtime) { h.pHit = G.rtime + 2; Pl.hurt(18, _w.clone()); const dx = hd.x - _w.x, dz = hd.z - _w.z, l = Math.hypot(dx, dz) || 1; G.rig.position.x += (dx / l) * 1.4; G.rig.position.z += (dz / l) * 1.4; }
      }
    }
  }

  /* ═════════════ 60 · objetivos ═════════════ */
  onWave() {
    const G = this.G, W = G.waves, n = G.wave; this.nadeN = 3; this.endObj(null);
    if (G.demo || G.rush || G.gallery || G.endless || (G.story && G.story.active) || (G.tutorial && G.tutorial.on) || W.bossWave || n < 3 || n % 4 !== 3 || (G.events && G.events.cur === 'blitz')) return;
    const kinds = ['gen', 'bombs', 'zone', 'hack'], k = kinds[((n - 3) / 4) % 4 | 0];                        // 5.4: + HACKEO
    setTimeout(() => { if (G.state === 'playing' && G.wave === n && !this.obj) this.startObj(k, n); }, 3200);
  }
  startObj(k, n) {
    const G = this.G, S = G.scene, o = { k, wave: n, meshes: [], t: 0 }; this.obj = o;
    if (k === 'gen') {
      const p = this.clearSpot(2.5, 3.5, 1.2); o.p = p; o.hp = 100;
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 1.6, 12), this.mat); body.position.y = 0.8; g.add(body);
      o.core = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 20), this.light(0x7fe9ff)); o.core.position.y = 1.7; o.core.rotation.x = Math.PI / 2; g.add(o.core); S.add(g); o.meshes.push(g);
      G.ui.toast('OBJETIVO: DEFIENDE EL GENERADOR', 2.8, 'Que no se le acerquen los enemigos · +1,500 si sobrevive');
    } else if (k === 'bombs') {
      o.left = 75; o.b = [0, 1, 2].map((i) => { const p = this.spot(R.range(0, TAU), R.range(8, Math.min(20, CFG.ARENA_R * 0.5)), 0.6); const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), this.light(0xff3322)); m.position.set(p.x, 0.2, p.z); S.add(m); o.meshes.push(m); return { p, m, prog: 0, done: false }; });
      G.ui.toast('OBJETIVO: DESACTIVA 3 BOMBAS', 2.8, 'Quédate junto a cada una 2.5 s · tienes 75 s');
    } else if (k === 'hack') {                                                                        // 5.4: HACKEO — una terminal que hay que proteger 20 s
      const p = this.clearSpot(7, Math.min(13, CFG.ARENA_R * 0.35), 1.0); o.p = p; o.prog = 0; o.hp = 100;
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.6), this.mat); base.position.y = 0.65; g.add(base);
      o.scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), this.light(0x46e0ff)); o.scr.position.set(0, 1.0, -0.31); o.scr.rotation.y = Math.PI; g.add(o.scr); const sc2 = new THREE.Mesh(o.scr.geometry, o.scr.material); sc2.position.set(0, 1.0, 0.31); g.add(sc2); const band = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.62), this.light(0x46e0ff)); band.position.y = 0.25; g.add(band);   // pantalla por los dos lados y franja cian
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), this.mat); ant.position.set(0.3, 1.75, 0); g.add(ant); o.tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), this.light(0xff4fa0)); o.tip.position.set(0.3, 2.22, 0); g.add(o.tip);
      o.ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.85, 48), new THREE.MeshBasicMaterial({ color: 0x46e0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55, toneMapped: false })); o.ring.rotation.x = -Math.PI / 2; o.ring.position.y = 0.05; g.add(o.ring);
      S.add(g); o.meshes.push(g); G.ui.toast('OBJETIVO: HACKEO', 2.8, 'Quédate cerca de la terminal 20 s y no dejes que la ataquen · +2,000');
    } else {
      const p = this.spot(R.range(0, TAU), R.range(10, Math.min(16, CFG.ARENA_R * 0.4)), 0.5); o.p = p; o.prog = 0;
      const m = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.3, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, side: THREE.DoubleSide, transparent: true, opacity: 0.8, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.05, p.z); S.add(m); o.meshes.push(m); o.ring = m;
      G.ui.toast('OBJETIVO: CAPTURA LA ZONA', 2.8, 'Quédate dentro 15 s sin enemigos en ella · +1,800');
    }
    G.audio.play('equip', { vol: 0.8 }); G.voice && G.voice.say('Nuevo objetivo', {});
  }
  endObj(win, msg) {
    const G = this.G, o = this.obj; if (!o) return; this.obj = null; for (const m of o.meshes) G.scene.remove(m); this.el.classList.remove('on');
    if (win === true) { G.ui.toast('OBJETIVO CUMPLIDO', 2, msg || ''); G.audio.play('pickup', { vol: 1 }); } else if (win === false) { G.ui.toast('OBJETIVO PERDIDO', 2, msg || ''); G.audio.play('lock', { vol: 1 }); }
  }
  tickObjective(dt) {
    const G = this.G, o = this.obj; if (!o) { this.el.classList.remove('on'); return; } const hd = G.head, E = G.enemies, W = G.waves; o.t += dt;
    if (G.wave !== o.wave) { this.endObj(null); return; } let txt = '';
    if (o.k === 'gen') {
      let n = 0; for (const e of E.list) if (!e.dead && e.type !== 'boss' && Math.hypot(e.group.position.x - o.p.x, e.group.position.z - o.p.z) < 3.4) n++;
      o.hp -= Math.min(3, n) * 7 * dt; o.core.rotation.z += dt * 2; o.core.material.color.setHex(n ? 0xff5533 : 0x7fe9ff); if (n && Math.random() < dt * 8) G.fx.sparks(_w.set(o.p.x, 1.7, o.p.z), 4, { speed: 3, color: [1, 0.5, 0.3], size: 0.05, life: 0.4, grav: 6 });
      if (o.hp <= 0) { G.physics.explode(new THREE.Vector3(o.p.x, 1, o.p.z), 5, 30, { playerScale: 0.6 }); this.endObj(false, 'El generador explotó'); return; }
      txt = 'GENERADOR ' + Math.max(0, Math.round(o.hp)) + '%' + (n ? ' · ¡LO ATACAN!' : '');
      if (W.phase === 'clear') { G.score.add(1500, null, 'GENERADOR A SALVO'); this.endObj(true, '+1,500'); return; }
    } else if (o.k === 'bombs') {
      o.left -= dt; let done = 0;
      for (const b of o.b) { if (b.done) { done++; continue; } const d = Math.hypot(hd.x - b.p.x, hd.z - b.p.z); b.m.visible = Math.sin(G.rtime * (o.left < 15 ? 18 : 8)) > -0.3;
        if (d < 1.7) { b.prog += dt; if (Math.random() < dt * 10) G.fx.sparks(_w.set(b.p.x, 0.4, b.p.z), 2, { speed: 2, color: [0.5, 1, 0.6], size: 0.04, life: 0.3, grav: 4 }); if (b.prog >= 2.5) { b.done = true; b.m.material = this.light(0x44ff66); G.score.add(600, _w.set(b.p.x, 0.8, b.p.z), 'BOMBA DESACTIVADA'); G.audio.play('pickup', { vol: 0.9 }); } } else b.prog = Math.max(0, b.prog - dt * 0.5); }
      if (done === 3) { G.score.add(600, null, 'TODAS LAS BOMBAS'); this.endObj(true, '+2,400 en total'); return; }
      if (o.left <= 0) { for (const b of o.b) if (!b.done) G.physics.explode(new THREE.Vector3(b.p.x, 0.5, b.p.z), 5, 40, { playerScale: 0.8 }); this.endObj(false, 'Se acabó el tiempo'); return; }
      const near = o.b.find((b) => !b.done && b.prog > 0); txt = 'BOMBAS ' + done + '/3 · ' + fmtT(o.left) + (near ? ' · DESACTIVANDO ' + Math.round((near.prog / 2.5) * 100) + '%' : '');
    } else if (o.k === 'hack') {
      const near = Math.hypot(hd.x - o.p.x, hd.z - o.p.z) < 5.7; let n = 0; for (const e of E.list) if (!e.dead && e.type !== 'boss' && Math.hypot(e.group.position.x - o.p.x, e.group.position.z - o.p.z) < 3.2) n++;
      if (near && !n) o.prog += dt; o.hp -= Math.min(3, n) * 6 * dt; o.scr.material.color.setHex(n ? 0xff5533 : near ? 0x46ff8a : 0x46e0ff); o.ring.material.color.setHex(n ? 0xff4433 : near ? 0x44ff66 : 0x46e0ff);
      o.tip.visible = Math.sin(G.rtime * 9) > 0; if (near && !n && Math.random() < dt * 14) G.fx.sparks(_w.set(o.p.x, 1.05, o.p.z), 1, { speed: 1.2, color: [0.3, 1, 0.6], size: 0.04, life: 0.4, grav: -1 });
      if (o.hp <= 0) { G.physics.explode(new THREE.Vector3(o.p.x, 1, o.p.z), 4, 20, { playerScale: 0.5 }); this.endObj(false, 'Destruyeron la terminal'); return; }
      if (o.prog >= 20) { G.score.add(2000, null, 'HACKEO COMPLETO'); this.endObj(true, '+2,000'); if (G.progress) G.progress.unlock('hacker'); return; }
      txt = 'HACKEO ' + Math.round((o.prog / 20) * 100) + '% · TERMINAL ' + Math.max(0, Math.round(o.hp)) + '%' + (n ? ' · ¡LA ATACAN!' : near ? ' · DESCIFRANDO' : ' · ACÉRCATE A LA TERMINAL');
      if (W.phase === 'clear') { if (o.prog >= 10) { G.score.add(1000, null, 'HACKEO PARCIAL'); this.endObj(true, '+1,000 (la oleada terminó a medio hackeo)'); } else this.endObj(false, 'La oleada terminó antes del hackeo'); return; }
    } else {
      const inside = Math.hypot(hd.x - o.p.x, hd.z - o.p.z) < 3.1, foe = E.list.some((e) => !e.dead && e.type !== 'boss' && Math.hypot(e.group.position.x - o.p.x, e.group.position.z - o.p.z) < 3.2);
      if (inside && !foe) o.prog += dt; o.ring.material.color.setHex(foe ? 0xff4433 : inside ? 0x44ff66 : 0xffd34d);
      if (o.prog >= 15) { G.score.add(1800, null, 'ZONA CAPTURADA'); this.endObj(true, '+1,800'); return; }
      txt = 'ZONA ' + Math.round((o.prog / 15) * 100) + '%' + (foe ? ' · HAY ENEMIGOS DENTRO' : inside ? ' · CAPTURANDO' : ' · VE A LA ZONA AMARILLA');
      if (W.phase === 'clear') { this.endObj(false, 'La oleada terminó antes de capturarla'); return; }
    }
    this.showText(txt);
  }
  showText(txt) {
    const G = this.G; if (this.el.textContent !== txt) this.el.textContent = txt; this.el.classList.add('on');
    if (G.renderer.xr.isPresenting) { this.vrT = (this.vrT || 0) - 1 / 60; if (this.vrT <= 0 || this.vrTxt !== txt.split(' · ')[0]) { this.vrT = 2.5; this.vrTxt = txt.split(' · ')[0]; G.ui.vr.hint(txt, 2.6); } }
  }

  /* ═════════════ 95 · galería de tiro ═════════════ */
  startGallery() {
    const G = this.G; G.ui.hideMenu(); if (!G.beginRun) { G.ui.toast('GALERÍA NO DISPONIBLE', 1.5); return; }
    G.beginRun({ demo: true }); G.waves.reset(); G.enemies.clearAll(); G.weapons.unlockUpTo(20);
    let best = 0; try { best = +localStorage.getItem(GKEY) || 0; } catch (e) { /* */ }
    G.gallery = { t: 60, score: 0, combo: 0, hits: 0, crits: 0, lost: 0, spawn: 0, best, shots0: G.player.stats.shots, hit: (e) => this.galleryHit(e), miss: () => this.galleryMiss() };
    G.ui.toast('GALERÍA DE TIRO', 2.6, '60 segundos · el centro de la diana vale más · no dejes escapar blancos'); G.voice && G.voice.say('Galería de tiro. Sesenta segundos', {});
  }
  galleryHit(e) {
    const G = this.G, g = G.gallery; if (!g) return; const d = e.group.position.distanceTo(G.head), pts = Math.round((100 + (e.crit ? 150 : 0) + d * 6) * (1 + Math.min(1, g.combo * 0.1)));
    g.score += pts; g.combo++; g.hits++; if (e.crit) g.crits++; G.fx.popup('+' + pts + (e.crit ? ' ¡CENTRO!' : ''), _w.copy(e.group.position).add(_v.set(0, 2.1, 0)), e.crit ? '#ffe36a' : '#9ff', 1); G.audio.play('pickup', { vol: 0.5, pitch: 1 + Math.min(0.8, g.combo * 0.05) });
  }
  galleryMiss() { const g = this.G.gallery; if (!g) return; g.lost++; if (g.combo >= 3) this.G.ui.toast('COMBO PERDIDO', 0.6); g.combo = 0; }
  galleryTick(dt) {
    const G = this.G, g = G.gallery, E = G.enemies; g.t -= dt; g.spawn -= dt;
    const alive = E.list.filter((e) => !e.dead && e.type === 'target').length, k = 1 - g.t / 60;
    if (g.spawn <= 0 && alive < 3 + Math.round(k * 3) && g.t > 1) {
      g.spawn = 0.45; G.camera.getWorldDirection(_v); const yaw = Math.atan2(_v.z, _v.x) + R.range(-1.1, 1.1), r = R.range(8, 14 + k * 14);
      const p = { x: G.head.x + Math.cos(yaw) * r, z: G.head.z + Math.sin(yaw) * r }; const lim = CFG.ARENA_R - 3, rr = Math.hypot(p.x, p.z); if (rr > lim) { p.x *= lim / rr; p.z *= lim / rr; } G.world.resolve(p, 0.6);
      const side = yaw + Math.PI / 2, e = E.spawn('target', 0, { at: p, span: R.chance(0.25 + k * 0.5) ? R.range(1, 3.5) : 0, speed: R.range(0.8, 1.6 + k * 1.5), life: 6 - k * 2.5, ax: Math.cos(side), az: Math.sin(side), y: R.chance(0.2) ? R.range(0.5, 2) : 0, quiet: true });
      if (e) G.audio.play('deploy', { pos: _w.set(p.x, 1, p.z), vol: 0.3, pitch: 1.6 });
    }
    const acc = G.player.stats.shots - g.shots0 > 0 ? Math.round((g.hits / Math.max(1, G.player.stats.shots - g.shots0)) * 100) : 0;
    this.showText('GALERÍA · ' + fmtT(g.t) + ' · ' + fmt(g.score) + ' pts' + (g.combo >= 2 ? ' · COMBO ×' + (1 + Math.min(1, g.combo * 0.1)).toFixed(1) : '') + ' · récord ' + fmt(g.best));
    if (g.t <= 0) this.endGallery(acc);
  }
  endGallery(acc) {
    const G = this.G, g = G.gallery; if (!g) return; G.gallery = null; this.el.classList.remove('on');
    for (const e of [...G.enemies.list]) if (e.type === 'target') { e.expired = true; G.enemies.vanish(e); }
    const rec = g.score > g.best; if (rec) try { localStorage.setItem(GKEY, String(g.score)); } catch (e) { /* */ }
    G.state = 'over'; G.input.unlock && G.input.unlock(); G.audio.play(rec ? 'boss' : 'equip', { vol: 0.8 }); if (rec && G.gfx) G.gfx.fireworks(6);
    G.ui.showMenu({ title: 'GALERÍA DE TIRO', lines: [{ t: fmt(g.score) + ' PUNTOS' + (rec ? ' · ¡NUEVO RÉCORD!' : ''), cls: 'big' }, g.hits + ' blancos · ' + g.crits + ' al centro · ' + g.lost + ' escaparon · puntería ' + acc + '%', 'Récord: ' + fmt(Math.max(g.best, g.score))],
      items: [{ label: 'OTRA VEZ', primary: true, onClick: () => this.startGallery() }, { label: 'MENÚ PRINCIPAL', onClick: () => G.toMenu() }], primary: () => this.startGallery() });
  }

  /* ═════════════ 66 · lente del rifle en VR ═════════════ */
  buildScope() {
    const G = this.G; this.rt = new THREE.WebGLRenderTarget(256, 256); this.scam = new THREE.PerspectiveCamera(7, 1, 0.1, 400);
    const lensMat = new THREE.MeshBasicMaterial({ map: this.rt.texture, toneMapped: false }), geo = new THREE.CircleGeometry(0.02, 20);
    for (const w of G.weapons.w) { const m = w.meshes.sniper; if (!m) continue; const lens = new THREE.Mesh(geo, lensMat); lens.position.set(0, 0.11, -0.016); m.add(lens);
      const cross = new THREE.Mesh(new THREE.RingGeometry(0.0185, 0.02, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })); cross.position.set(0, 0.11, -0.0155); m.add(cross); }
    this.frame = 0;
  }
  scopeRender() {
    const G = this.G, r = G.renderer; if (!this.rt || this.scopeBroken || !r.xr.isPresenting || G.state !== 'playing') return;
    const w = G.weapons.w.find((x) => x.wid === 'sniper' && x.meshes.sniper.visible); if (!w || (this.frame++ & 1)) return;
    const m = w.meshes.sniper; m.updateWorldMatrix(true, false); this.scam.position.set(0, 0.11, -0.25).applyMatrix4(m.matrixWorld); m.getWorldQuaternion(this.scam.quaternion);
    const xr = r.xr.enabled, prev = r.getRenderTarget(), sm = r.shadowMap.autoUpdate; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    try { r.setRenderTarget(this.rt); r.clear(); r.render(G.scene, this.scam); } finally { r.setRenderTarget(prev); r.xr.enabled = xr; r.shadowMap.autoUpdate = sm; }
  }
}
