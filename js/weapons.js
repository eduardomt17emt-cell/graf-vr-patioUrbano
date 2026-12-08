// weapons.js — dos pistolas de plasma (una por mano), con barra de calor, ventilación y mejoras. Cada disparo lanza una
// bala de plasma que se ve volar (bolts.js). En PC se alternan al hacer clic; en VR cada gatillo dispara su pistola.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from './config.js';
import * as TX from './textures.js';
import { clamp, R } from './util.js';

const COLORS = [[1.0, 0.36, 0.85], [0.3, 0.92, 1.0]];      // izquierda magenta, derecha cian
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion();

function pistolGeometry() {
  const P = [];
  const add = (geo, pal, x, y, z, rx = 0, ry = 0) => { geo = geo.clone(); geo.rotateX(rx); geo.rotateY(ry); geo.translate(x, y, z); TX.paint(geo, pal); const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); P.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(box(0.046, 0.066, 0.21), 'metalMid', 0, 0.03, -0.05);
  add(box(0.05, 0.02, 0.2), 'metalDark', 0, 0.066, -0.05);
  add(box(0.02, 0.014, 0.13), 'metalLight', 0, 0.081, -0.05);
  add(new THREE.CylinderGeometry(0.0175, 0.0175, 0.1, 12).rotateX(Math.PI / 2), 'metalDark', 0, 0.034, -0.2);
  add(new THREE.TorusGeometry(0.021, 0.0045, 6, 14), 'neon', 0, 0.034, -0.215);
  add(box(0.04, 0.115, 0.056), 'rubber', 0, -0.048, 0.035, 0.2);
  add(box(0.005, 0.045, 0.11), 'orange', 0.0255, 0.03, -0.05); add(box(0.005, 0.045, 0.11), 'orange', -0.0255, 0.03, -0.05);
  add(box(0.012, 0.012, 0.012), 'metalLight', 0, 0.093, -0.14);
  return mergeGeometries(P, false);
}

// Guante simple: aparece en lugar de la pistola cuando la mano agarra un objeto (VR)
function gloveGeometry() {
  const P = [];
  const add = (geo, pal, x, y, z) => { geo = geo.clone(); geo.translate(x, y, z); TX.paint(geo, pal); const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); P.push(g); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(box(0.075, 0.04, 0.1), 'metalDark', 0, 0, 0); add(box(0.08, 0.012, 0.09), 'metalMid', 0, 0.022, 0);
  for (let i = 0; i < 4; i++) add(box(0.016, 0.02, 0.07), 'metalMid', -0.027 + i * 0.018, -0.002, -0.085);
  add(box(0.02, 0.02, 0.06), 'metalMid', 0.045, 0, -0.03); add(new THREE.TorusGeometry(0.04, 0.006, 6, 16), 'neon', 0, 0, 0.06);
  return mergeGeometries(P, false);
}

export class Weapons {
  constructor(G) {
    this.G = G; const geo = pistolGeometry(), ggeo = gloveGeometry();
    this.w = [0, 1].map((i) => {
      const group = new THREE.Group(); const mesh = new THREE.Mesh(geo, G.world.palMat); mesh.castShadow = false; group.add(mesh);
      const glove = new THREE.Mesh(ggeo, G.world.palMat); glove.visible = false;
      const c = COLORS[i];
      const heatMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false, fog: false });
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.13), heatMat); gauge.position.set(0, 0.096, -0.05); group.add(gauge);
      const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.034, -0.26); group.add(muzzle);
      return { i, group, glove, gauge, heatMat, muzzle, heat: 0, lock: 0, cd: 0, venting: 0, recoil: 0, glow: 0, color: c };
    });
    this.alt = 1; this.ventCd = 0; this.targets = [];
    // pistolas de escritorio (hijas de la cámara)
    G.camera.add(this.w[0].group, this.w[1].group);
    this.base = [new THREE.Vector3(-0.21, -0.2, -0.47), new THREE.Vector3(0.21, -0.2, -0.47)];
    this.mount(false);
    this.dmgMult = 1; this.coolMult = 1; this.rateMult = 1; this.pierce = 0; this.explosive = 0;
  }

  resetUpgrades() { this.dmgMult = 1; this.coolMult = 1; this.rateMult = 1; this.pierce = 0; this.explosive = 0; this.ventCd = 0; for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; } }
  // Refrigerante recogido: enfría las dos pistolas al instante
  coolDown() { for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; } this.ventCd = 0; this.G.ui.toast('ARMAS REFRIGERADAS', 0.8); }

  /* En VR las pistolas cuelgan de los controles; en PC, de la cámara */
  mount(vr) {
    const G = this.G; this.vr = vr;
    for (const w of this.w) {
      w.group.parent && w.group.parent.remove(w.group); w.glove.parent && w.glove.parent.remove(w.glove); w.glove.visible = false;
      if (!vr) { G.camera.add(w.group); w.group.position.copy(this.base[w.i]); w.group.rotation.set(0.02, w.i ? 0.03 : -0.03, 0); w.group.visible = true; }
    }
    if (vr) this.attachVR();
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
    this.ventCd = 2.6; for (const w of this.w) { w.venting = 0.65; w.lock = 0; }
    G.audio.play('vent'); G.input.hapticBoth(0.3, 120); G.ui.toast('VENTILANDO', 0.7); return true;
  }

  update(dt, rdt, s) {
    const G = this.G, vr = G.renderer.xr.isPresenting;
    if (vr !== this.vr) this.mount(vr); else if (vr) this.attachVR_ifChanged();
    this.ventCd = Math.max(0, this.ventCd - dt);
    if (s.vent) this.vent();
    const active = G.state === 'playing' && G.player.alive;
    for (const w of this.w) {
      w.cd -= dt; w.lock -= dt; w.recoil = Math.max(0, w.recoil - dt * 7); w.glow = Math.max(0, w.glow - dt * 6);
      if (w.venting > 0) { w.venting -= dt; w.heat = Math.max(0, w.heat - dt * 160); }
      else { w.heat = Math.max(0, w.heat - CFG.HEAT_COOL * this.coolMult * dt * (w.lock > 0 ? 0.7 : 1)); }
      // medidor de calor: color y longitud
      const k = clamp(w.heat / 100, 0, 1); w.gauge.scale.z = 0.08 + 0.92 * k; w.gauge.position.z = 0.015 - 0.065 * w.gauge.scale.z;
      w.heatMat.color.setRGB(w.color[0] * (1 - k) + k * 1.0, w.color[1] * (1 - k) + k * 0.25, w.color[2] * (1 - k) + k * 0.12);
      if (w.lock > 0) w.heatMat.color.setRGB(1, 0.1 + 0.6 * (Math.sin(G.rtime * 30) > 0), 0.05);
      // animación de retroceso (PC)
      if (!vr) { w.group.position.copy(this.base[w.i]); w.group.position.z += w.recoil * 0.05; w.group.position.y += w.recoil * 0.012 + Math.sin(G.player.bob * 2.0 + w.i) * 0.003 * (Math.hypot(G.player.vel.x, G.player.vel.z) / CFG.WALK); w.group.rotation.x = 0.02 + w.recoil * 0.12; }
      else { w.group.rotation.x = CFG.VR_GUN_TILT + w.recoil * 0.1; w.group.position.z = CFG.VR_GUN_OFFSET[2] + w.recoil * 0.025; }
      // si la mano está agarrando un objeto, oculta la pistola
      const h = G.physics.hands[w.i]; const grabbing = !!(h.prop || h.pulling);
      w.group.visible = vr ? (G.input.hands[w.i].present && !grabbing) : (G.state !== 'menu' && !(w.i === 1 && grabbing));
      w.glove.visible = vr && G.input.hands[w.i].present && grabbing;
    }
    // mira láser (solo en VR): ayuda a apuntar ahora que las balas tardan en llegar
    for (const w of this.w) { if (vr && active && w.group.visible) { this.aim(w.i, _o, _d); G.bolts.sight(w.i, _o, _d, w.lock > 0 ? [1, 0.2, 0.15] : w.color, w.venting > 0 ? 0.2 : 1); } else G.bolts.hideSight(w.i); }
    if (!active) return;
    // disparo
    for (let i = 0; i < 2; i++) {
      if (vr) { if (s.fire[i]) this.tryFire(i, s.firePressed[i]); }
    }
    if (!vr && s.fire[1]) { const first = s.firePressed[1]; const i = this.alt; if (this.tryFire(i, first)) this.alt = 1 - i; else if (this.w[1 - i].cd <= 0 && this.w[1 - i].lock <= 0) { if (this.tryFire(1 - i, first)) this.alt = i; } }
  }
  attachVR_ifChanged() { const G = this.G, inp = G.input; const key = inp.map.left + ',' + inp.map.right; if (key !== this._key) { this._key = key; this.attachVR(); } }

  /* origen/dirección de disparo de cada mano */
  aim(i, o, d) {
    const G = this.G, vr = G.renderer.xr.isPresenting, w = this.w[i];
    w.muzzle.getWorldPosition(_m);
    if (vr) { const H = G.input.hands[i]; o.copy(_m); d.copy(H.dir); }
    else { // PC: dispara desde la cámara hacia el centro de la mira (precisión de FPS); el trazador sale del arma
      G.camera.getWorldPosition(o); G.camera.getWorldDirection(d);
    }
    return _m;
  }

  tryFire(i, pressed) {
    const G = this.G, w = this.w[i];
    if (w.venting > 0) return false;
    if (w.lock > 0) { if (pressed) { G.audio.play('lock'); G.input.haptic(i, 0.15, 25); } return false; }
    if (w.cd > 0) return false;
    w.cd = CFG.FIRE_RATE / this.rateMult; w.heat += CFG.HEAT_PER_SHOT; w.recoil = 1; w.glow = 1; G.player.stats.shots++; G.stats.shot('pistol', 1 + G.perks.multishot);
    if (w.heat >= 100) { w.heat = 100; w.lock = CFG.HEAT_LOCK * G.perks.lockMult; G.abilities.onOverheat(); G.audio.play('overheat'); G.input.haptic(i, 0.7, 150); G.ui.toast('SOBRECALENTADO', 0.8); G.fx.puff(w.muzzle.getWorldPosition(_e), 0.5, 0.9, [0.5, 0.52, 0.56], 1.2); }
    const muz = this.aim(i, _o, _d).clone(), spread = 0.0025 + (w.heat / 100) * 0.011;
    _d.x += R.range(-1, 1) * spread; _d.y += R.range(-1, 1) * spread; _d.z += R.range(-1, 1) * spread; _d.normalize();
    G.audio.play('shoot', { pos: muz, vol: 0.85, pitch: i === 0 ? 0.9 : 1.0 }); G.input.haptic(i, 0.32, 28);
    const c = w.color; G.fx.flare(muz, 0.34, c, 0.07, 3); G.fx.lightFlash(muz, c, 7, 0.07);
    G.bolts.fire(_o, _d, muz, c, i);
    for (let k = 1; k <= G.perks.multishot; k++) {                                       // cañón múltiple: balas extra con poca dispersión
      const sgn = k % 2 ? 1 : -1, off = 0.03 * Math.ceil(k / 2) * sgn, hz = Math.hypot(_d.x, _d.z) || 1; _n.set(_d.x - (_d.z / hz) * off, _d.y + 0.004 * k, _d.z + (_d.x / hz) * off).normalize(); G.bolts.fire(_o, _n, muz, c, i, 0.6);
    }
    return true;
  }
}
