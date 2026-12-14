// weapons.js — un arma en cada mano (VR) o las dos alternando (PC). Cinco armas que se desbloquean por oleada (arsenal.js),
// con calor (sobrecalentamiento), munición para las especiales, mejoras del taller y vibración distinta para cada una.
// En VR: clic en la palanca de cada control cambia el arma de esa mano (también tocando los iconos de la muñeca).
// En PC: teclas 1–5 o la rueda del ratón.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from './config.js';
import * as TX from './textures.js';
import { clamp, R } from './util.js';
import { WEAPONS, WBY, WIDS, weaponGeometries, COSTS, WORKSHOP } from './arsenal.js';

const COLORS = [[1.0, 0.36, 0.85], [0.3, 0.92, 1.0]];      // izquierda magenta, derecha cian
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3();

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

export class Weapons {
  constructor(G) {
    this.G = G; const geos = weaponGeometries(), ggeo = gloveGeometry();
    this.w = [0, 1].map((i) => {
      const group = new THREE.Group(), meshes = {};
      for (const id of WIDS) { const m = new THREE.Mesh(geos[id], G.world.palMat); m.castShadow = false; m.visible = id === 'pistol'; group.add(m); meshes[id] = m; }
      const glove = new THREE.Mesh(ggeo, G.world.palMat); glove.visible = false;
      const c = COLORS[i];
      const heatMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false, fog: false });
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.13), heatMat); gauge.position.set(0, 0.096, -0.05); group.add(gauge);
      const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.034, -0.26); group.add(muzzle);
      return { i, group, meshes, glove, gauge, heatMat, muzzle, heat: 0, lock: 0, cd: 0, venting: 0, recoil: 0, glow: 0, color: c, wid: 'pistol', burst: 0, burstT: 0, ray: 0, rayHits: [], rayEnd: new THREE.Vector3(), shots: 0 };
    });
    this.alt = 1; this.ventCd = 0;
    G.camera.add(this.w[0].group, this.w[1].group);
    this.base = [new THREE.Vector3(-0.21, -0.2, -0.47), new THREE.Vector3(0.21, -0.2, -0.47)];
    this.mount(false);
    this.resetUpgrades();
  }

  resetUpgrades() {
    this.dmgMult = 1; this.coolMult = 1; this.rateMult = 1; this.pierce = 0; this.explosive = 0; this.ventCd = 0;
    this.unlocked = new Set(['pistol']); this.ammo = {}; this.lv = {}; for (const W of WEAPONS) { this.ammo[W.id] = 0; this.lv[W.id] = { dmg: 0, rate: 0, speed: 0, pierce: 0, special: 0 }; }
    for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; w.burst = 0; w.ray = 0; w.shots = 0; this.setWeapon(w, 'pistol'); }
  }
  // copia para "continuar desde la oleada"
  snapshot() { return { unlocked: [...this.unlocked], ammo: { ...this.ammo }, lv: JSON.parse(JSON.stringify(this.lv)), sel: this.w.map((w) => w.wid) }; }
  restore(s) { if (!s) return; this.unlocked = new Set(s.unlocked); Object.assign(this.ammo, s.ammo); this.lv = JSON.parse(JSON.stringify(s.lv)); this.w.forEach((w, i) => this.setWeapon(w, this.usable(s.sel[i]) ? s.sel[i] : 'pistol')); }
  // Refrigerante recogido: enfría las dos armas al instante
  coolDown() { for (const w of this.w) { w.heat = 0; w.lock = 0; w.venting = 0; } this.ventCd = 0; this.G.ui.toast('ARMAS REFRIGERADAS', 0.8); }

  /* ───── armas: desbloqueo, selección, munición ───── */
  unlock(id, quiet = false, mute = false) {
    const G = this.G, W = WBY[id]; if (!W || this.unlocked.has(id)) return false;
    this.unlocked.add(id); this.ammo[id] = Math.min(W.ammoMax || 0, (this.ammo[id] || 0) + (W.ammoStart || 0));
    if (!quiet) {
      G.ui.toast('NUEVA ARMA', 2.4, W.name); G.audio.play('equip', { vol: 1 }); if (G.voice && !mute) G.voice.say('Nueva arma: ' + W.name.toLowerCase()); G.input.pattern(-1, [[0.5, 60, 0], [0.8, 90, 140]]);
      const vr = G.renderer.xr.isPresenting; G.ui.hint(W.name + ': ' + W.desc + (vr ? ' · Clic en la palanca o toca la muñeca para cambiar' : G.touch ? ' · Tócala en la barra de abajo' : ' · Tecla ' + (WIDS.indexOf(id) + 1) + ' o rueda del ratón'), 7);
      this.w.forEach((w) => { if (!vr || w.i === (G.settings.lefty ? 0 : 1)) this.setWeapon(w, id); });
    }
    if (this.unlocked.size === WEAPONS.length) G.progress.onUnlockAll();
    return true;
  }
  unlockUpTo(n) { for (const W of WEAPONS) if (W.unlock <= n) { this.unlock(W.id, true); this.ammo[W.id] = W.ammoMax || 0; } }
  usable(id) { return this.unlocked.has(id) && (id === 'pistol' || this.ammo[id] > 0); }
  setWeapon(w, id) { w.wid = id; for (const k in w.meshes) w.meshes[k].visible = k === id; const W = WBY[id]; w.muzzle.position.set(...W.muzzle); w.burst = 0; w.ray = 0; w.cd = Math.max(w.cd, 0.12); }
  select(i, id) {
    const G = this.G; if (!this.usable(id)) { if (this.unlocked.has(id)) { G.audio.play('lock'); G.ui.toast('SIN MUNICIÓN', 0.8, WBY[id].name); } return false; }
    const ws = i < 0 ? this.w : [this.w[i]]; let ch = false; for (const w of ws) if (w.wid !== id) { this.setWeapon(w, id); ch = true; }
    if (ch) { G.audio.play('equip', { vol: 0.6 }); G.input.haptic(i, 0.35, 40); } return ch;
  }
  cycle(i, dir = 1) {
    const cur = this.w[i < 0 ? 1 : i].wid; let k = WIDS.indexOf(cur);
    for (let n = 0; n < WIDS.length; n++) { k = (k + dir + WIDS.length) % WIDS.length; if (this.usable(WIDS[k])) return this.select(i, WIDS[k]); }
    return false;
  }
  addAmmo(id, n) { const W = WBY[id]; if (!W || !W.ammoMax) return 0; const a = this.ammo[id]; this.ammo[id] = Math.min(W.ammoMax, a + n); return this.ammo[id] - a; }
  // caja de munición: rellena las armas especiales desbloqueadas
  ammoBox() { let got = 0; for (const W of WEAPONS) if (W.ammoMax && this.unlocked.has(W.id)) got += this.addAmmo(W.id, W.ammoBox); return got; }

  /* ───── mejoras del taller ───── */
  level(id, k) { return this.lv[id] ? this.lv[id][k] : 0; }
  cost(id, k) { const l = this.level(id, k); return l >= 5 ? Infinity : COSTS[l]; }
  minCost() { let m = Infinity; for (const id of this.unlocked) for (const k of WORKSHOP) m = Math.min(m, this.cost(id, k)); return m; }
  buy(id, k) { const G = this.G, c = this.cost(id, k); if (!(G.scrap >= c)) return false; G.scrap -= c; this.lv[id][k]++; G.progress.onWorkshop(this.lv[id][k]); return true; }
  // valores con las mejoras (del taller y de las cartas)
  stat(id) {
    const W = WBY[id], L = this.lv[id];
    return { dmg: W.dmg * this.dmgMult * (1 + 0.15 * L.dmg), rate: W.rate / this.rateMult / (1 + 0.1 * L.rate), speed: (W.speed || 0) * (1 + 0.15 * L.speed), range: (W.range || CFG.RANGE) * (id === 'ray' ? 1 + 0.15 * L.speed : 1),
      pierce: this.pierce + (id === 'launcher' || id === 'ray' ? 0 : L.pierce), radius: (W.radius || 0) * (1 + 0.1 * L.pierce), chain: (W.chain || 0) + (id === 'ray' ? L.pierce : 0), sp: L.special };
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
    if (vr !== this.vr) this.mount(vr); else if (vr) this.attachVR_ifChanged();
    this.ventCd = Math.max(0, this.ventCd - dt);
    if (s.vent) this.vent();
    const active = G.state === 'playing' && G.player.alive;
    // cambio de arma: PC (teclas 1–5 / rueda: las dos manos) · VR (clic en la palanca de cada mano)
    if (active) {
      if (!vr) { if (s.weapon >= 0) this.select(-1, WIDS[s.weapon]); if (s.cycle[1]) this.cycle(-1, s.cycle[1]); }
      else for (let i = 0; i < 2; i++) if (s.cycle[i]) this.cycle(i, 1);
    }
    for (const w of this.w) {
      w.cd -= dt; w.lock -= dt; w.recoil = Math.max(0, w.recoil - dt * 7); w.glow = Math.max(0, w.glow - dt * 6); w.ray = Math.max(0, w.ray - dt);
      if (w.venting > 0) { w.venting -= dt; w.heat = Math.max(0, w.heat - dt * 160); }
      else { w.heat = Math.max(0, w.heat - CFG.HEAT_COOL * this.coolMult * dt * (w.lock > 0 ? 0.7 : 1)); }
      if (w.wid !== 'pistol' && this.ammo[w.wid] <= 0 && w.burst <= 0) { this.setWeapon(w, 'pistol'); if (active) { G.ui.toast('SIN MUNICIÓN', 0.9, 'Busca cajas de munición'); G.audio.play('lock'); } }
      // medidor de calor: color y longitud
      const k = clamp(w.heat / 100, 0, 1); w.gauge.scale.z = 0.08 + 0.92 * k; w.gauge.position.z = 0.015 - 0.065 * w.gauge.scale.z;
      w.heatMat.color.setRGB(w.color[0] * (1 - k) + k * 1.0, w.color[1] * (1 - k) + k * 0.25, w.color[2] * (1 - k) + k * 0.12);
      if (w.lock > 0) w.heatMat.color.setRGB(1, 0.1 + 0.6 * (Math.sin(G.rtime * 30) > 0), 0.05);
      // retroceso (más fuerte en escopeta y granadas)
      const kick = w.wid === 'shotgun' || w.wid === 'launcher' ? 1.8 : 1;
      if (!vr) { w.group.position.copy(this.base[w.i]); w.group.position.z += w.recoil * 0.05 * kick; w.group.position.y += w.recoil * 0.012 * kick + Math.sin(G.player.bob * 2.0 + w.i) * 0.003 * (Math.hypot(G.player.vel.x, G.player.vel.z) / CFG.WALK); w.group.rotation.x = 0.02 + w.recoil * 0.12 * kick; }
      else { w.group.rotation.x = CFG.VR_GUN_TILT + w.recoil * 0.1 * kick; w.group.position.z = CFG.VR_GUN_OFFSET[2] + w.recoil * 0.025 * kick; }
      // si la mano está agarrando un objeto, oculta el arma
      const h = G.physics.hands[w.i]; const grabbing = !!(h.prop || h.pulling);
      const Hn = G.input.hands[w.i], held = Hn.present && !Hn.isHand;                             // con las manos (sin control) no se dibuja el arma
      w.group.visible = vr ? (held && !grabbing) : (G.state !== 'menu' && !(w.i === 1 && grabbing));
      w.glove.visible = vr && held && grabbing;
      // ráfaga del rifle en curso (sigue aunque se suelte el gatillo) y rayo visible
      if (w.burst > 0 && active) { w.burstT -= dt; if (w.burstT <= 0) this.rifleShot(w); }
    }
    // mira láser (solo en VR)
    for (const w of this.w) { if (vr && active && w.group.visible) { this.aim(w.i, _o, _d); G.bolts.sight(w.i, _o, _d, w.lock > 0 ? [1, 0.2, 0.15] : (WBY[w.wid].color || w.color), w.venting > 0 ? 0.2 : 1); } else G.bolts.hideSight(w.i); }
    if (!active) return;
    // disparo
    if (vr) { for (let i = 0; i < 2; i++) if (s.fire[i]) this.tryFire(i, s.firePressed[i]); }
    else if (s.fire[1]) { const first = s.firePressed[1]; const i = this.alt; if (this.tryFire(i, first)) this.alt = 1 - i; else if (this.w[1 - i].cd <= 0 && this.w[1 - i].lock <= 0 && this.w[1 - i].burst <= 0) { if (this.tryFire(1 - i, first)) this.alt = i; } }
    for (const w of this.w) if (w.ray > 0) this.drawRay(w);                                          // arco eléctrico mientras dura el disparo del rayo
  }
  attachVR_ifChanged() { const G = this.G, inp = G.input; const key = inp.map.left + ',' + inp.map.right; if (key !== this._key) { this._key = key; this.attachVR(); } }

  /* origen/dirección de disparo de cada mano */
  aim(i, o, d) {
    const G = this.G, vr = G.renderer.xr.isPresenting, w = this.w[i];
    w.muzzle.getWorldPosition(_m);
    if (vr) { const H = G.input.hands[i]; o.copy(_m); d.copy(H.dir); }
    else { G.camera.getWorldPosition(o); G.camera.getWorldDirection(d); }   // PC: dispara desde la cámara hacia el centro de la mira (precisión de FPS); el trazador sale del arma
    return _m;
  }
  spread(d, s) { d.x += R.range(-1, 1) * s; d.y += R.range(-1, 1) * s; d.z += R.range(-1, 1) * s; return d.normalize(); }
  heatUp(w, amount) {
    const G = this.G; w.heat += amount;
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
    return this.pistol(w, S);
  }
  muzzleFx(muz, c, size = 0.34) { const G = this.G; G.fx.flare(muz, size, c, 0.07, 3); G.fx.lightFlash(muz, c, 7, 0.07); }

  pistol(w, S) {
    const G = this.G, i = w.i; this.heatUp(w, CFG.HEAT_PER_SHOT); w.recoil = 1; w.glow = 1; G.player.stats.shots++; G.stats.shot('pistol', 1 + G.perks.multishot);
    const muz = this.aim(i, _o, _d).clone(); this.spread(_d, 0.0025 + (w.heat / 100) * 0.011);
    // disparo cargado (taller): cada N tiros
    w.shots++; const charged = S.sp > 0 && w.shots % Math.max(2, 7 - S.sp) === 0;
    G.audio.play(charged ? 'shootBig' : 'shoot', { pos: muz, vol: charged ? 0.8 : 0.85, pitch: i === 0 ? 0.9 : 1.0 }); G.input.haptic(i, charged ? 0.6 : 0.32, charged ? 50 : 28);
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
    G.audio.play('shotgun', { pos: muz, vol: 1 }); G.input.pattern(i, [[1, 70, 0], [0.4, 60, 80]]); this.muzzleFx(muz, W.color, 0.45); G.fx.puff(muz, 0.35, 0.6, [0.45, 0.45, 0.5], 0.3);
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
    G.audio.play('rifle', { pos: muz, vol: 0.8, pitch: 1 + 0.05 * w.burst }); G.input.haptic(i, 0.45, 22); this.muzzleFx(muz, W.color, 0.3);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'rifle', speed: S.speed, range: S.range, pierce: S.pierce, dmg: S.dmg });
  }
  launcher(w, S) {
    const G = this.G, i = w.i, W = WBY.launcher; if (this.ammo.launcher <= 0) return false; this.ammo.launcher--;
    this.heatUp(w, W.heat); w.recoil = 1.5; w.glow = 1; G.player.stats.shots++; G.stats.shot('launcher');
    const muz = this.aim(i, _o, _d).clone(); this.spread(_d, W.spread); _d.y += 0.07; _d.normalize();                  // un poco hacia arriba: arco natural
    G.audio.play('launcher', { pos: muz, vol: 1 }); G.input.pattern(i, [[0.85, 90, 0], [0.3, 60, 120]]); this.muzzleFx(muz, W.color, 0.42); G.fx.puff(muz, 0.5, 0.9, [0.4, 0.4, 0.44], 0.4);
    G.bolts.fire(_o, _d, muz, W.color, i, 1, { wid: 'launcher', speed: S.speed, range: W.range, grav: W.grav, dmg: S.dmg, boom: S.radius, boomDmg: S.dmg, cluster: S.sp, noAssist: true, grenade: true });
    return true;
  }
  // rayo: impacto instantáneo que salta a enemigos cercanos (arco eléctrico visible mientras se dispara)
  rayShot(w, S) {
    const G = this.G, i = w.i, W = WBY.ray, E = G.enemies; if (this.ammo.ray <= 0) return false; this.ammo.ray--;
    this.heatUp(w, W.heat); w.recoil = 0.25; w.glow = 1; w.ray = 0.14; G.player.stats.shots++; G.stats.shot('ray');
    this.aim(i, _o, _d); const vr = G.renderer.xr.isPresenting, tw = G.world.raycast(_o, _d, S.range, this._wo || (this._wo = {}));
    const he = E.raycast(_o, _d, tw >= 0 ? tw : S.range, null, vr ? 0.3 : 0.18); w.rayHits.length = 0;
    G.audio.play('zap', { pos: _m, vol: 0.7 }); G.input.haptic(i, 0.24, 70);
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
